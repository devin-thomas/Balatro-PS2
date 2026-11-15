import io
import json
import os
import re
import shutil
import struct
import subprocess
import sys
import tempfile
import unicodedata
import wave
import zipfile
import numpy as np
import pycdlib
from PIL import Image, ImageFilter

REPO_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RUNTIME_DIR = os.path.join(REPO_DIR, "runtime")
SRC_JS_DIR = os.path.join(REPO_DIR, "src")
BUILD_DISC_DIR = os.path.join(REPO_DIR, "build", "disc")
DEFAULT_ISO_OUT = os.path.join(REPO_DIR, "Balatro_PS2.iso")


class BalatroArchive:
    def __init__(self, path):
        self.path = path
        self.is_dir = os.path.isdir(path)
        self.zf = None if self.is_dir else zipfile.ZipFile(path, "r")

    def read_bytes(self, rel_path):
        norm = rel_path.replace("\\", "/")
        if self.is_dir:
            full = os.path.join(self.path, *norm.split("/"))
            with open(full, "rb") as f:
                return f.read()
        return self.zf.read(norm)

    def read_text(self, rel_path):
        return self.read_bytes(rel_path).decode("utf-8", errors="replace")

    def open_image(self, rel_path):
        data = self.read_bytes(rel_path)
        return Image.open(io.BytesIO(data)).convert("RGBA")

    def exists(self, rel_path):
        norm = rel_path.replace("\\", "/")
        if self.is_dir:
            return os.path.exists(os.path.join(self.path, *norm.split("/")))
        return norm in self.zf.namelist()

    def close(self):
        if self.zf is not None:
            self.zf.close()


def locate_balatro_source(cli_arg=None):
    candidates = []
    if cli_arg:
        candidates.append(cli_arg)
    candidates.extend([
        os.path.join(REPO_DIR, "Balatro.exe"),
        os.path.join(REPO_DIR, "Balatro.love"),
        os.path.join(REPO_DIR, "balatro_src"),
        os.path.join(os.path.dirname(REPO_DIR), "Balatro.exe"),
        os.path.join(os.path.dirname(REPO_DIR), "balatro_src"),
        r"C:\Program Files (x86)\Steam\steamapps\common\Balatro\Balatro.exe",
        r"C:\Program Files\Steam\steamapps\common\Balatro\Balatro.exe",
        r"D:\SteamLibrary\steamapps\common\Balatro\Balatro.exe",
        r"E:\SteamLibrary\steamapps\common\Balatro\Balatro.exe",
        r"F:\SteamLibrary\steamapps\common\Balatro\Balatro.exe",
    ])
    vdf_paths = [
        r"C:\Program Files (x86)\Steam\steamapps\libraryfolders.vdf",
        r"C:\Program Files\Steam\steamapps\libraryfolders.vdf",
    ]
    for vdf in vdf_paths:
        if os.path.exists(vdf):
            try:
                with open(vdf, "r", encoding="utf-8", errors="ignore") as f:
                    for m in re.finditer(r'"path"\s+"([^"]+)"', f.read()):
                        lib_dir = m.group(1).replace("\\\\", "\\")
                        candidates.append(os.path.join(lib_dir, "steamapps", "common", "Balatro", "Balatro.exe"))
            except Exception:
                pass
    for c in candidates:
        if c and os.path.exists(c):
            return c
    return None


def strip_accents(s):
    if not s:
        return ""
    return "".join(c for c in unicodedata.normalize("NFD", str(s)) if unicodedata.category(c) != "Mn")


def clean_loc_line(s, keep_accents=True):
    s = re.sub(r"\{[^}]*\}", "", s)
    if not keep_accents:
        s = strip_accents(s)
    return s.strip()


def parse_lua_loc_content(content, keep_accents=True):
    result = {}
    pat = re.compile(
        r"\b([a-z]+_[a-z0-9_]+)\s*=\s*\{\s*name\s*=\s*\"([^\"]+)\"(?:,\s*text\s*=\s*\{((?:\s*\"[^\"]*\"\s*,?)+)\s*\})?",
        re.DOTALL,
    )
    for m in pat.finditer(content):
        k = m.group(1)
        name = clean_loc_line(m.group(2), keep_accents=keep_accents)
        tblock = m.group(3) or ""
        raw_lines = re.findall(r"\"([^\"]*)\"", tblock)
        lines = [clean_loc_line(x, keep_accents=keep_accents) for x in raw_lines if clean_loc_line(x, keep_accents=keep_accents)]
        if k not in result or (lines and not result[k][1]):
            result[k] = (name, lines)
    return result


def parse_pt_section(pt_text, section_name):
    pattern = rf"^\s{{8}}{section_name}=\{{\n(.*?)^\s{{8}}\}},"
    m = re.search(pattern, pt_text, re.M | re.S)
    if not m:
        return {}
    block = m.group(1)
    entries = {}
    item_pat = re.compile(r"^\s{12}([a-zA-Z0-9_]+)=\{\n(.*?)^\s{12}\},", re.M | re.S)
    for im in item_pat.finditer(block):
        key = im.group(1)
        body = im.group(2)
        nm = re.search(r'name="([^"]*)"', body)
        name = strip_accents(nm.group(1)) if nm else key
        tm = re.search(r"text=\{\n(.*?)\n\s{16}\}", body, re.S)
        lines = []
        if tm:
            for lm in re.finditer(r'"([^"]*)"', tm.group(1)):
                cleaned = clean_loc_line(lm.group(1), keep_accents=False)
                if cleaned:
                    lines.append(cleaned)
        entries[key] = {"name": name, "text": lines}
    return entries


def parse_lua_num(val_str):
    try:
        if "/" in val_str:
            a, b = val_str.split("/")
            return round(float(a) / float(b), 2)
        if "." in val_str:
            return float(val_str)
        return int(val_str)
    except Exception:
        return val_str.strip("'\"")


def generate_balatro_data_js(archive, dst_js_path):
    pt_text = archive.read_text("localization/pt_BR.lua")
    en_text = archive.read_text("localization/en-us.lua")
    game_lua = archive.read_text("game.lua")

    pt_jokers = parse_pt_section(pt_text, "Joker")
    pt_tarots = parse_pt_section(pt_text, "Tarot")
    pt_planets = parse_pt_section(pt_text, "Planet")
    pt_spectrals = parse_pt_section(pt_text, "Spectral")
    pt_vouchers = parse_pt_section(pt_text, "Voucher")
    pt_backs = parse_pt_section(pt_text, "Back")
    pt_blinds = parse_pt_section(pt_text, "Blind")
    pt_enhanced = parse_pt_section(pt_text, "Enhanced")

    HAND_PT = {
        "Flush Five": "Flush Five",
        "Flush House": "Flush House",
        "Five of a Kind": "Quina",
        "Straight Flush": "Straight Flush",
        "Four of a Kind": "Quadra",
        "Full House": "Full House",
        "Flush": "Flush",
        "Straight": "Sequencia",
        "Three of a Kind": "Trinca",
        "Two Pair": "Dois Pares",
        "Pair": "Par",
        "High Card": "Carta Alta",
    }
    SUIT_PT = {
        "Hearts": "Copas",
        "Diamonds": "Ouros",
        "Spades": "Espadas",
        "Clubs": "Paus",
    }

    jokers_list = []
    tarots_list = []
    planets_list = []
    spectrals_list = []
    vouchers_list = []
    decks_list = []

    centers_m = re.search(r"self\.P_CENTERS\s*=\s*\{(.*?)self\.P_CENTER_POOLS", game_lua, re.S)
    centers_block = centers_m.group(1)

    for line in centers_block.splitlines():
        line_s = line.strip()
        m = re.match(r"^([a-z0-9_]+)\s*=\s*\{(.*)\},?$", line_s)
        if not m:
            continue
        key = m.group(1)
        props = m.group(2)

        set_m = re.search(r'set\s*=\s*[\'"]([^\'"]+)[\'"]', props)
        if not set_m:
            continue
        c_set = set_m.group(1)

        name_m = re.search(r'name\s*=\s*[\'"]([^\'"]+)[\'"]', props)
        en_name = name_m.group(1) if name_m else key

        order_m = re.search(r"order\s*=\s*(\d+)", props)
        order = int(order_m.group(1)) if order_m else 999

        cost_m = re.search(r"cost\s*=\s*(\d+)", props)
        cost = int(cost_m.group(1)) if cost_m else 4

        rarity_m = re.search(r"rarity\s*=\s*(\d+)", props)
        rarity = int(rarity_m.group(1)) if rarity_m else 1

        pos_m = re.search(r"pos\s*=\s*\{\s*x\s*=\s*(\d+)\s*,\s*y\s*=\s*(\d+)\s*\}", props)
        pos_x = int(pos_m.group(1)) if pos_m else 0
        pos_y = int(pos_m.group(2)) if pos_m else 0

        cfg = {}
        cfg_m = re.search(r"config\s*=\s*\{(.*)\}", props)
        if cfg_m:
            cbody = cfg_m.group(1)
            extra_m = re.search(r"extra\s*=\s*\{([^}]*)\}", cbody)
            if extra_m:
                extra_dict = {}
                for kv in re.finditer(r"([a-zA-Z0-9_]+)\s*=\s*([^\s,}]+)", extra_m.group(1)):
                    extra_dict[kv.group(1)] = parse_lua_num(kv.group(2))
                cfg["extra"] = extra_dict
                cbody_clean = cbody[: extra_m.start()] + cbody[extra_m.end() :]
            else:
                cbody_clean = cbody
            for kv in re.finditer(r'([a-zA-Z0-9_]+)\s*=\s*([\'"][^\'"]+[\'"]|[^\s,}]+)', cbody_clean):
                k_c, v_c = kv.group(1), kv.group(2)
                if k_c not in cfg:
                    cfg[k_c] = parse_lua_num(v_c)

        def format_desc(pt_entry, c_set_type):
            if not pt_entry:
                return [en_name]
            raw_lines = pt_entry["text"]
            v1, v2, v3, v4 = "", "", "", ""
            ex = cfg.get("extra")
            if c_set_type == "Joker":
                if "mult" in cfg and cfg["mult"] > 0:
                    v1 = str(cfg["mult"])
                elif "t_mult" in cfg:
                    v1 = str(cfg["t_mult"])
                    v2 = HAND_PT.get(cfg.get("type", "Pair"), cfg.get("type", "Par"))
                elif "t_chips" in cfg:
                    v1 = str(cfg["t_chips"])
                    v2 = HAND_PT.get(cfg.get("type", "Pair"), cfg.get("type", "Par"))
                elif "Xmult" in cfg and "type" in cfg:
                    v1 = str(cfg["Xmult"])
                    v2 = HAND_PT.get(cfg.get("type", "Pair"), cfg.get("type", "Par"))
                elif isinstance(ex, dict):
                    if "s_mult" in ex:
                        v1 = str(ex["s_mult"])
                        v2 = SUIT_PT.get(ex.get("suit", "Hearts"), "Copas")
                    elif "mult" in ex and "size" in ex:
                        v1, v2 = str(ex["mult"]), str(ex["size"])
                    elif "mult" in ex and "d_remaining" in ex:
                        v1, v2 = str(ex["mult"]), str(ex["d_remaining"])
                    elif "mult" in ex and "chips" in ex:
                        v1, v2 = str(ex["mult"]), str(ex["chips"])
                    elif "mult" in ex and "odds" in ex:
                        v1, v2, v3 = str(ex["mult"]), "1", str(ex["odds"])
                    elif "Xmult" in ex and "odds" in ex:
                        if key == "j_bloodstone":
                            v1, v2, v3 = "1", str(ex["odds"]), str(ex["Xmult"])
                        else:
                            v1, v2, v3 = str(ex["Xmult"]), "1", str(ex["odds"])
                    elif "Xmult" in ex and "every" in ex:
                        v1, v2, v3 = str(ex["Xmult"]), str(ex["every"] + 1), str(ex["every"])
                    elif "Xmult" in ex:
                        v1 = str(ex["Xmult"])
                    elif "xmult" in ex:
                        v1, v2, v3, v4 = str(ex["xmult"]), str(ex.get("discards", 23)), str(ex.get("discards", 23)), "1"
                    elif "chips" in ex and "chip_mod" in ex:
                        if key == "j_castle":
                            v1, v2, v3 = str(ex["chip_mod"]), "Espadas", str(ex["chips"])
                        else:
                            v1, v2 = str(ex["chips"]), str(ex["chip_mod"])
                    elif "chip_mod" in ex and "h_size" in ex:
                        v1, v2 = str(ex["chip_mod"]), str(ex["h_size"])
                    elif "h_size" in ex and "h_mod" in ex:
                        v1, v2 = str(ex["h_size"]), str(ex["h_mod"])
                    elif "h_size" in ex and "h_plays" in ex:
                        v1, v2 = str(ex["h_size"]), str(abs(int(ex["h_plays"])))
                    elif "dollars" in ex and "faces" in ex:
                        v1, v2 = str(ex["dollars"]), str(ex["faces"])
                    elif "dollars" in ex and "odds" in ex:
                        v1, v2, v3 = str(ex["dollars"]), "1", str(ex["odds"])
                    elif "dollars" in ex and "increase" in ex:
                        v1, v2 = str(ex["dollars"]), str(ex["increase"])
                    elif "dollars" in ex and "poker_hand" in ex:
                        v1, v2 = str(ex["dollars"]), HAND_PT.get(ex["poker_hand"], "Carta Alta")
                    elif "mult" in ex and "dollars" in ex:
                        v1, v2, v3 = str(ex["mult"]), str(ex["dollars"]), "0"
                    elif "hand_add" in ex:
                        v1, v2, v3 = str(ex["hand_add"]), str(ex["discard_sub"]), "0"
                    elif "poker_hand" in ex:
                        v1 = HAND_PT.get(ex["poker_hand"], "Straight Flush")
                elif ex is not None:
                    if key in ("j_8_ball", "j_space", "j_business", "j_hallucination"):
                        v1, v2 = "1", str(ex)
                    elif key == "j_blackboard":
                        v1, v2, v3 = str(ex), "Espadas", "Paus"
                    elif key == "j_trousers":
                        v1, v2, v3 = str(ex), "Dois Pares", "0"
                    elif key == "j_ancient":
                        v1, v2 = str(ex), "Espadas"
                    elif key == "j_mail":
                        v1, v2 = str(ex), "As"
                    elif key == "j_idol":
                        v1, v2, v3 = str(ex), "As", "Espadas"
                    elif key == "j_ramen":
                        v1, v2 = str(cfg.get("Xmult", 2)), str(ex)
                    elif key == "j_popcorn":
                        v1, v2 = str(cfg.get("mult", 20)), str(ex)
                    elif key in (
                        "j_constellation", "j_vampire", "j_hologram", "j_obelisk", "j_lucky_cat",
                        "j_glass", "j_campfire", "j_throwback", "j_hit_the_road", "j_madness",
                        "j_steel_joker", "j_caino",
                    ):
                        v1, v2 = str(ex), str(cfg.get("Xmult", 1))
                    else:
                        v1, v2, v3 = str(ex), "0", "0"
                elif "h_size" in cfg:
                    v1, v2 = str(cfg.get("d_size", cfg["h_size"])), str(cfg["h_size"])
                elif "d_size" in cfg:
                    v1 = str(cfg["d_size"])
                else:
                    v1, v2 = "1", "0"
            elif c_set_type in ("Tarot", "Spectral"):
                if "max_highlighted" in cfg:
                    v1 = str(cfg["max_highlighted"])
                    mod_c = cfg.get("mod_conv", "")
                    if mod_c in pt_enhanced:
                        v2 = pt_enhanced[mod_c]["name"]
                    elif "suit_conv" in cfg:
                        v2 = SUIT_PT.get(cfg["suit_conv"], cfg["suit_conv"])
                    elif "extra" in cfg:
                        v2 = str(cfg["extra"])
                elif "planets" in cfg:
                    v1 = str(cfg["planets"])
                elif "tarots" in cfg:
                    v1 = str(cfg["tarots"])
                elif isinstance(ex, dict):
                    v1 = str(ex.get("destroy", 5))
                    v2 = str(ex.get("dollars", 20))
                elif ex is not None:
                    if key == "c_wheel_of_fortune":
                        v1, v2 = "1", str(ex)
                    else:
                        v1 = str(ex)
            elif c_set_type == "Planet":
                ht = cfg.get("hand_type", "Pair")
                v1 = "1"
                v2 = HAND_PT.get(ht, ht)
                v3, v4 = "2", "15"
            elif c_set_type == "Voucher":
                v1 = str(cfg.get("extra_disp", cfg.get("extra", 1)))
            elif c_set_type == "Back":
                if key == "b_black":
                    v1, v2 = "1", "1"
                elif key in ("b_blue", "b_red"):
                    v1 = "1"
                elif key == "b_yellow":
                    v1 = "10"
                elif key == "b_green":
                    v1, v2 = "2", "1"
                elif key == "b_painted":
                    v1, v2 = "2", "-1"
                elif key == "b_plasma":
                    v1 = "2"
                elif key == "b_magic":
                    v1, v2 = "Bola de Cristal", "O Tolo"
                elif key == "b_nebula":
                    v1, v2 = "Telescopio", "-1"
                elif key == "b_anaglyph":
                    v1 = "Marca Dupla"

            res = []
            for ln in raw_lines:
                ln_r = ln.replace("#1#", str(v1)).replace("#2#", str(v2)).replace("#3#", str(v3)).replace("#4#", str(v4))
                res.append(ln_r)
            return res

        if c_set == "Joker":
            pt_e = pt_jokers.get(key, {"name": strip_accents(en_name), "text": [strip_accents(en_name)]})
            jokers_list.append({
                "id": key,
                "order": order,
                "name": pt_e["name"],
                "en_name": en_name,
                "desc": format_desc(pt_e, "Joker"),
                "rarity": rarity,
                "cost": cost,
                "sheet": 0 if pos_y < 8 else 1,
                "gx": pos_x,
                "gy": pos_y if pos_y < 8 else (pos_y - 8),
                "config": cfg,
            })
        elif c_set == "Tarot":
            pt_e = pt_tarots.get(key, {"name": strip_accents(en_name), "text": [strip_accents(en_name)]})
            tarots_list.append({
                "id": key,
                "order": order,
                "name": pt_e["name"],
                "desc": format_desc(pt_e, "Tarot"),
                "cost": cost,
                "gx": pos_x,
                "gy": pos_y,
                "config": cfg,
            })
        elif c_set == "Planet":
            ht = cfg.get("hand_type", "Pair")
            pt_e = pt_planets.get(key, {"name": strip_accents(en_name), "text": []})
            planets_list.append({
                "id": key,
                "order": order,
                "name": pt_e["name"],
                "hand_type": ht,
                "hand_pt": HAND_PT.get(ht, ht),
                "desc": [f"Sobe nivel de {HAND_PT.get(ht, ht)}", "Aumenta Fichas e Multi base"],
                "cost": cost,
                "gx": pos_x,
                "gy": pos_y,
            })
        elif c_set == "Spectral":
            if key in ("c_soul", "c_black_hole"):
                continue
            pt_e = pt_spectrals.get(key, {"name": strip_accents(en_name), "text": [strip_accents(en_name)]})
            spectrals_list.append({
                "id": key,
                "order": order,
                "name": pt_e["name"],
                "desc": format_desc(pt_e, "Spectral"),
                "cost": cost,
                "gx": pos_x,
                "gy": pos_y,
                "config": cfg,
            })
        elif c_set == "Voucher":
            pt_e = pt_vouchers.get(key, {"name": strip_accents(en_name), "text": [strip_accents(en_name)]})
            vouchers_list.append({
                "id": key,
                "order": order,
                "name": pt_e["name"],
                "desc": format_desc(pt_e, "Voucher"),
                "cost": cost,
                "gx": pos_x,
                "gy": pos_y,
                "config": cfg,
            })
        elif c_set == "Back":
            if key == "b_challenge":
                continue
            pt_e = pt_backs.get(key, {"name": strip_accents(en_name), "text": [strip_accents(en_name)]})
            decks_list.append({
                "id": key,
                "order": order,
                "name": pt_e["name"],
                "desc": format_desc(pt_e, "Back"),
                "gx": pos_x,
                "gy": pos_y,
                "config": cfg,
            })

    jokers_list.sort(key=lambda x: x["order"])
    tarots_list.sort(key=lambda x: x["order"])
    planets_list.sort(key=lambda x: x["order"])
    spectrals_list.sort(key=lambda x: x["order"])
    vouchers_list.sort(key=lambda x: x["order"])
    decks_list.sort(key=lambda x: x["order"])

    blinds_m = re.search(r"self\.P_BLINDS\s*=\s*\{(.*?)self\.b_undiscovered", game_lua, re.S)
    blinds_block = blinds_m.group(1)
    blinds_list = []
    for line in blinds_block.splitlines():
        line_s = line.strip()
        m = re.match(r"^([a-z0-9_]+)\s*=\s*\{(.*)\},?$", line_s)
        if not m:
            continue
        key = m.group(1)
        props = m.group(2)
        name_m = re.search(r'name\s*=\s*[\'"]([^\'"]+)[\'"]', props)
        en_name = name_m.group(1) if name_m else key
        dollars_m = re.search(r"dollars\s*=\s*(\d+)", props)
        dollars = int(dollars_m.group(1)) if dollars_m else 5
        mult_m = re.search(r"mult\s*=\s*([0-9.]+)", props)
        mult = float(mult_m.group(1)) if mult_m else 2.0
        pos_m = re.search(r"pos\s*=\s*\{\s*x\s*=\s*(\d+)\s*,\s*y\s*=\s*(\d+)\s*\}", props)
        orig_row = int(pos_m.group(2)) if pos_m else 0
        gx = orig_row % 8
        gy = orig_row // 8
        pt_b = pt_blinds.get(key, {"name": strip_accents(en_name), "text": []})
        desc_lines = [ln.replace("#1#", "Mao mais jogada") for ln in pt_b["text"]]
        if not desc_lines:
            if key == "bl_small":
                desc_lines = ["Blind inicial da aposta", "Sem efeito negativo"]
            elif key == "bl_big":
                desc_lines = ["Blind intermediario", "Sem efeito negativo"]
        suit_debuff = None
        sd_m = re.search(r"suit\s*=\s*'([^']+)'", props)
        if sd_m:
            suit_debuff = sd_m.group(1)
        face_debuff = "is_face" in props
        blinds_list.append({
            "id": key,
            "name": pt_b["name"],
            "desc": desc_lines,
            "dollars": dollars,
            "mult": mult,
            "gx": gx,
            "gy": gy,
            "is_boss": key not in ("bl_small", "bl_big"),
            "showdown": "showdown = true" in props,
            "suit_debuff": suit_debuff,
            "face_debuff": face_debuff,
        })

    poker_hands_data = [
        {"id": "Flush Five",      "name": "Flush Five",     "chips": 160, "mult": 16, "l_chips": 50, "l_mult": 3},
        {"id": "Flush House",     "name": "Flush House",    "chips": 140, "mult": 14, "l_chips": 40, "l_mult": 4},
        {"id": "Five of a Kind",  "name": "Quina",          "chips": 120, "mult": 12, "l_chips": 35, "l_mult": 3},
        {"id": "Straight Flush",  "name": "Straight Flush", "chips": 100, "mult": 8,  "l_chips": 40, "l_mult": 4},
        {"id": "Four of a Kind",  "name": "Quadra",         "chips": 60,  "mult": 7,  "l_chips": 30, "l_mult": 3},
        {"id": "Full House",      "name": "Full House",     "chips": 40,  "mult": 4,  "l_chips": 25, "l_mult": 2},
        {"id": "Flush",           "name": "Flush",          "chips": 35,  "mult": 4,  "l_chips": 15, "l_mult": 2},
        {"id": "Straight",        "name": "Sequência",      "chips": 30,  "mult": 4,  "l_chips": 30, "l_mult": 3},
        {"id": "Three of a Kind", "name": "Trinca",         "chips": 30,  "mult": 3,  "l_chips": 20, "l_mult": 2},
        {"id": "Two Pair",        "name": "Dois Pares",     "chips": 20,  "mult": 2,  "l_chips": 20, "l_mult": 1},
        {"id": "Pair",            "name": "Par",            "chips": 10,  "mult": 2,  "l_chips": 15, "l_mult": 1},
        {"id": "High Card",       "name": "Carta Alta",     "chips": 5,   "mult": 1,  "l_chips": 10, "l_mult": 1},
    ]

    en_loc = parse_lua_loc_content(en_text, keep_accents=False)
    pt_loc_acc = parse_lua_loc_content(pt_text, keep_accents=True)
    pt_loc_ascii = parse_lua_loc_content(pt_text, keep_accents=False)

    poker_hands_by_id = {}
    for h in poker_hands_data:
        h["name_en"] = h["id"]
        poker_hands_by_id[h["id"]] = h

    custom_overrides = {
        "bl_wheel": {
            "name": "A Roda",
            "name_en": "The Wheel",
            "desc": ["1 em 7 cartas são", "compradas viradas para baixo"],
            "desc_en": ["1 in 7 cards get", "drawn face down"],
        },
        "j_arrowhead": {
            "name": "Ponta de Flecha",
            "name_en": "Arrowhead",
            "desc": ["Cartas jogadas com", "naipe de Espadas dão", "+50 Fichas quando pontuadas"],
            "desc_en": ["Played cards with", "Spade suit give", "+50 Chips when scored"],
        },
        "j_onyx_agate": {
            "name": "Ágata Ônix",
            "name_en": "Onyx Agate",
            "desc": ["Cartas jogadas com", "naipe de Paus dão", "+7 Multi quando pontuadas"],
            "desc_en": ["Played cards with", "Club suit give", "+7 Mult when scored"],
        },
        "j_glass": {
            "name": "Curinga de Vidro",
            "name_en": "Glass Joker",
            "desc": ["Este Curinga ganha X0.75 Multi", "para cada Carta de Vidro", "destruída (No momento X1 Multi)"],
            "desc_en": ["This Joker gains X0.75 Mult", "for every Glass Card", "that is destroyed"],
        },
        "j_drivers_license": {
            "name": "Carteira de Habilitação",
            "name_en": "Driver's License",
            "desc": ["X3 Multi se você tiver", "pelo menos 16 cartas", "aprimoradas no baralho"],
            "desc_en": ["X3 Mult if you have", "at least 16 Enhanced", "cards in your full deck"],
        },
        "j_diet_cola": {
            "name": "Cola Diet",
            "name_en": "Diet Cola",
            "desc": ["Venda esta carta para", "criar uma Marca Dupla", "grátis"],
            "desc_en": ["Sell this card to", "create a free", "Double Tag"],
        },
        "c_cryptid": {
            "name": "Criptídeo",
            "name_en": "Cryptid",
            "desc": ["Cria 2 cópias de", "1 carta selecionada", "na sua mão"],
            "desc_en": ["Create 2 copies of", "1 selected card", "in your hand"],
        },
    }

    sections = [
        ("POKER_HANDS", poker_hands_data),
        ("DECKS", decks_list),
        ("BLINDS", blinds_list),
        ("JOKERS", jokers_list),
        ("TAROTS", tarots_list),
        ("PLANETS", planets_list),
        ("SPECTRALS", spectrals_list),
        ("VOUCHERS", vouchers_list),
    ]

    out_parts = []
    for var_name, arr in sections:
        for item in arr:
            item_id = item.get("id", "")
            if var_name == "POKER_HANDS":
                item["name_en"] = item_id
                continue
            if item_id in custom_overrides:
                ov = custom_overrides[item_id]
                item["name"] = ov["name"]
                item["name_en"] = ov["name_en"]
                item["desc"] = ov["desc"]
                item["desc_en"] = ov["desc_en"]
                continue
            if var_name == "PLANETS":
                ht = item.get("hand_type", "Pair")
                ph = poker_hands_by_id.get(ht, {"name": ht, "name_en": ht, "l_mult": 1, "l_chips": 10})
                if item_id in pt_loc_acc and pt_loc_acc[item_id][0]:
                    item["name"] = pt_loc_acc[item_id][0]
                if item_id in en_loc and en_loc[item_id][0]:
                    item["name_en"] = en_loc[item_id][0]
                item["desc"] = [
                    "(nv.1) Sobe o nível de " + ph["name"],
                    "+" + str(ph["l_mult"]) + " Multi e +" + str(ph["l_chips"]) + " Fichas",
                ]
                item["desc_en"] = [
                    "(lvl.1) Level up " + ph["name_en"],
                    "+" + str(ph["l_mult"]) + " Mult and +" + str(ph["l_chips"]) + " Chips",
                ]
                continue
            if item_id == "b_zodiac":
                item["name"] = "Baralho do Zodíaco"
                item["desc"] = [
                    "Comece a tentativa com",
                    "Mercador de Tarô, Mercador",
                    "de Planetas e Excesso",
                ]
                item["name_en"] = "Zodiac Deck"
                item["desc_en"] = [
                    "Start run with",
                    "Tarot Merchant, Planet",
                    "Merchant, and Overstock",
                ]
                continue
            pt_lines_resolved = [strip_accents(x) for x in item.get("desc", [])]
            pt_tpl_ascii = pt_loc_ascii.get(item_id, ("", []))[1]
            var_map = {}
            if len(pt_tpl_ascii) == len(pt_lines_resolved):
                for tpl_l, res_l in zip(pt_tpl_ascii, pt_lines_resolved):
                    phs = re.findall(r"#(\d+)#", tpl_l)
                    if phs:
                        regex_pat = re.escape(tpl_l)
                        for ph in phs:
                            regex_pat = regex_pat.replace(re.escape(f"#{ph}#"), r"(.+?)", 1)
                        m_val = re.match("^" + regex_pat + "$", res_l)
                        if m_val:
                            for idx_ph, ph in enumerate(phs):
                                var_map[ph] = m_val.group(idx_ph + 1)
            cfg = item.get("config", {})
            if isinstance(cfg, dict) and "1" not in var_map:
                for ck in [
                    "extra", "mult", "chips", "t_mult", "t_chips", "Xmult", "x_mult",
                    "d_size", "h_size", "hands", "discards", "dollars", "max_highlighted",
                ]:
                    if ck in cfg and isinstance(cfg[ck], (int, float)):
                        var_map["1"] = str(cfg[ck])
                        break
            if item_id in pt_loc_acc:
                pt_name_acc, pt_lines_acc = pt_loc_acc[item_id]
                if pt_name_acc:
                    item["name"] = pt_name_acc
                if pt_lines_acc:
                    resolved_pt = []
                    for pl in pt_lines_acc:
                        for ph_k, ph_v in var_map.items():
                            pl = pl.replace(f"#{ph_k}#", ph_v)
                        pl = re.sub(r"#\d+#", "1", pl)
                        if pl:
                            resolved_pt.append(pl)
                    if resolved_pt:
                        item["desc"] = resolved_pt
            if item_id in en_loc:
                en_name_loc, en_lines = en_loc[item_id]
                item["name_en"] = en_name_loc
                resolved_en = []
                for el in en_lines:
                    for ph_k, ph_v in var_map.items():
                        el = el.replace(f"#{ph_k}#", ph_v)
                    el = re.sub(r"#\d+#", "1", el)
                    if el:
                        resolved_en.append(el)
                item["desc_en"] = resolved_en if resolved_en else pt_lines_resolved
            else:
                item["name_en"] = item.get("name", "")
                item["desc_en"] = item.get("desc", [])
        out_parts.append(f"export const {var_name} = {json.dumps(arr, indent=2, ensure_ascii=False)};")

    enhancements_obj = {
        "m_bonus": {"id": "m_bonus", "name": "Carta Bônus", "name_en": "Bonus Card", "gx": 1, "gy": 1},
        "m_mult": {"id": "m_mult", "name": "Carta Multi", "name_en": "Mult Card", "gx": 2, "gy": 1},
        "m_wild": {"id": "m_wild", "name": "Carta Naipe Livre", "name_en": "Wild Card", "gx": 3, "gy": 1},
        "m_glass": {"id": "m_glass", "name": "Carta de Vidro", "name_en": "Glass Card", "gx": 5, "gy": 1},
        "m_steel": {"id": "m_steel", "name": "Carta de Aço", "name_en": "Steel Card", "gx": 6, "gy": 1},
        "m_stone": {"id": "m_stone", "name": "Carta de Pedra", "name_en": "Stone Card", "gx": 5, "gy": 0},
        "m_gold": {"id": "m_gold", "name": "Carta Dourada", "name_en": "Gold Card", "gx": 6, "gy": 0},
        "m_lucky": {"id": "m_lucky", "name": "Carta da Sorte", "name_en": "Lucky Card", "gx": 4, "gy": 1},
    }
    out_parts.append(f"export const ENHANCEMENTS = {json.dumps(enhancements_obj, indent=2, ensure_ascii=False)};")

    with open(dst_js_path, "w", encoding="utf-8") as f:
        f.write("\n".join(out_parts) + "\n")


def sharpen_card_tile(tile_rgba, tw, th):
    resized = tile_rgba.resize((tw, th), Image.Resampling.BILINEAR)
    r, g, b, a = resized.split()
    rgb = Image.merge("RGB", (r, g, b)).filter(ImageFilter.UnsharpMask(radius=0.65, percent=145, threshold=2))
    r2, g2, b2 = rgb.split()
    a_arr = np.where(np.array(a) >= 96, 255, 0).astype(np.uint8)
    return Image.merge("RGBA", (r2, g2, b2, Image.fromarray(a_arr)))


def save_resized_grid(src_img, cols, rows, dst_path, tw, th, sharpen=False):
    if not sharpen:
        resized = src_img.resize((cols * tw, rows * th), Image.Resampling.NEAREST)
        resized.save(dst_path)
        return
    src_tw = src_img.width // cols
    src_th = src_img.height // rows
    dst_img = Image.new("RGBA", (cols * tw, rows * th), (0, 0, 0, 0))
    for ry in range(rows):
        for cx in range(cols):
            tile = src_img.crop((cx * src_tw, ry * src_th, (cx + 1) * src_tw, (ry + 1) * src_th))
            dst_img.paste(sharpen_card_tile(tile, tw, th), (cx * tw, ry * th))
    dst_img.save(dst_path)


def render_balatro_shader_quadrant(size, c1, c2, c3, contrast, spin_amount, time_val, spin_time_val):
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    diag = float(np.hypot(size, size))
    uv_x = (xx - 0.5 * size) / diag
    uv_y = (yy - 0.5 * size) / diag
    uv_len = np.hypot(uv_x, uv_y)
    speed = (spin_time_val * 0.5 * 0.2) + 302.2
    new_angle = np.arctan2(uv_y, uv_x) + speed - 0.5 * 20.0 * (spin_amount * uv_len + (1.0 - spin_amount))
    uv_x = uv_len * np.cos(new_angle) * 30.0
    uv_y = uv_len * np.sin(new_angle) * 30.0
    spd = time_val * 2.0
    uv2_x = uv_x + uv_y
    uv2_y = uv_x + uv_y
    for _ in range(5):
        mx = np.maximum(uv_x, uv_y)
        s_mx = np.sin(mx)
        uv2_x = uv2_x + s_mx + uv_x
        uv2_y = uv2_y + s_mx + uv_y
        uv_x = uv_x + 0.5 * np.cos(5.1123314 + 0.353 * uv2_y + spd * 0.131121)
        uv_y = uv_y + 0.5 * np.sin(uv2_x - 0.113 * spd)
        d = np.cos(uv_x + uv_y) - np.sin(uv_x * 0.711 - uv_y)
        uv_x = uv_x - d
        uv_y = uv_y - d
    contrast_mod = 0.25 * contrast + 0.5 * spin_amount + 1.2
    paint_res = np.clip(np.hypot(uv_x, uv_y) * 0.035 * contrast_mod, 0.0, 2.0)
    c1p = np.maximum(0.0, 1.0 - contrast_mod * np.abs(1.0 - paint_res))
    c2p = np.maximum(0.0, 1.0 - contrast_mod * np.abs(paint_res))
    c3p = 1.0 - np.minimum(1.0, c1p + c2p)
    base_w = 0.3 / contrast
    rem_w = 1.0 - base_w
    out = np.zeros((size, size, 4), dtype=np.uint8)
    for ch in range(3):
        val = base_w * c1[ch] + rem_w * (c1[ch] * c1p + c2[ch] * c2p + c3[ch] * c3p)
        out[:, :, ch] = np.clip(val, 0, 255).astype(np.uint8)
    out[:, :, 3] = 255
    return Image.fromarray(out, "RGBA")


def build_textures(archive, tex_out_dir):
    TILE_W, TILE_H = 25, 34
    JOKER_W, JOKER_H = 34, 50
    SHOP_W, SHOP_H = 38, 52
    TAROT_W, TAROT_H = 32, 42
    DECK_W, DECK_H = 50, 68
    BLIND_W = 44

    enh_src = archive.open_image("resources/textures/1x/Enhancers.png")
    deck_src = archive.open_image("resources/textures/1x/8BitDeck.png")

    def make_crisp_card_tile(col, row):
        tile = deck_src.crop((col * 71, row * 95, (col + 1) * 71, (row + 1) * 95)).copy()
        arr = np.array(tile)
        tl = tile.crop((5, 6, 15, 26))
        br = tile.crop((56, 69, 66, 89))
        arr[6:26, 5:15] = [0, 0, 0, 0]
        arr[69:89, 56:66] = [0, 0, 0, 0]
        if col in (9, 10, 11):
            inner = tile.crop((17, 11, 54, 84)).resize((26, 52), Image.Resampling.NEAREST)
            card_img = Image.new("RGBA", (DECK_W, DECK_H), (0, 0, 0, 0))
            card_img.alpha_composite(inner, (12, 8))
        else:
            card_img = Image.fromarray(arr).resize((DECK_W, DECK_H), Image.Resampling.NEAREST)
        card_img.alpha_composite(tl, (2, 3))
        card_img.alpha_composite(br, (DECK_W - 12, DECK_H - 23))
        return card_img

    deck_0_img = Image.new("RGBA", (7 * DECK_W, 4 * DECK_H), (0, 0, 0, 0))
    deck_1_img = Image.new("RGBA", (7 * DECK_W, 4 * DECK_H), (0, 0, 0, 0))
    for r in range(4):
        for c in range(7):
            deck_0_img.paste(make_crisp_card_tile(c, r), (c * DECK_W, r * DECK_H))
        for c in range(7, 13):
            deck_1_img.paste(make_crisp_card_tile(c, r), ((c - 7) * DECK_W, r * DECK_H))

    back_coords = [(0, 0), (0, 2), (2, 2), (5, 0)]
    for r_idx, (bx, by) in enumerate(back_coords):
        btile = enh_src.crop((bx * 71, by * 95, (bx + 1) * 71, (by + 1) * 95))
        deck_1_img.paste(sharpen_card_tile(btile, DECK_W, DECK_H), (6 * DECK_W, r_idx * DECK_H))

    deck_0_img.save(os.path.join(tex_out_dir, "deck_0.png"))
    deck_1_img.save(os.path.join(tex_out_dir, "deck_1.png"))

    save_resized_grid(enh_src, 7, 5, os.path.join(tex_out_dir, "enhancers.png"), TILE_W, TILE_H, True)
    save_resized_grid(archive.open_image("resources/textures/1x/Tarots.png"), 10, 7, os.path.join(tex_out_dir, "tarots.png"), TAROT_W, TAROT_H, True)
    save_resized_grid(archive.open_image("resources/textures/1x/Vouchers.png"), 9, 4, os.path.join(tex_out_dir, "vouchers.png"), SHOP_W, SHOP_H, True)
    save_resized_grid(archive.open_image("resources/textures/1x/boosters.png"), 4, 9, os.path.join(tex_out_dir, "boosters.png"), SHOP_W, SHOP_H, True)

    jokers_src = archive.open_image("resources/textures/1x/Jokers.png")
    soul_overlays = {
        (0, 0): (0, 9),
        (4, 12): (2, 9),
        (3, 8): (3, 9),
        (4, 8): (4, 9),
        (5, 8): (5, 9),
        (6, 8): (6, 9),
        (7, 8): (7, 9),
    }
    jokers_packed = Image.new("RGBA", (15 * JOKER_W, 10 * JOKER_H), (0, 0, 0, 0))
    for orig_y in range(16):
        for orig_x in range(10):
            flat_idx = orig_y * 10 + orig_x
            if flat_idx >= 150:
                continue
            tile = jokers_src.crop((orig_x * 71, orig_y * 95, (orig_x + 1) * 71, (orig_y + 1) * 95)).copy()
            if (orig_x, orig_y) in soul_overlays:
                sx, sy = soul_overlays[(orig_x, orig_y)]
                soul_tile = jokers_src.crop((sx * 71, sy * 95, (sx + 1) * 71, (sy + 1) * 95))
                tile.alpha_composite(soul_tile, (0, 0))
            dst_col = flat_idx % 15
            dst_row = flat_idx // 15
            jokers_packed.paste(sharpen_card_tile(tile, JOKER_W, JOKER_H), (dst_col * JOKER_W, dst_row * JOKER_H))
    jokers_packed.save(os.path.join(tex_out_dir, "jokers.png"))

    logo_img = archive.open_image("resources/textures/1x/balatro.png")
    logo_img.resize((260, 168), Image.Resampling.BILINEAR).save(os.path.join(tex_out_dir, "logo.png"))

    blinds_src_2x = archive.open_image("resources/textures/2x/BlindChips.png")
    blinds_dst = Image.new("RGBA", (8 * BLIND_W, 4 * BLIND_W), (0, 0, 0, 0))
    for row in range(31):
        tile = blinds_src_2x.crop((0, row * 68, 68, (row + 1) * 68))
        resized = tile.resize((BLIND_W, BLIND_W), Image.Resampling.LANCZOS)
        r, g, b, a = resized.split()
        rgb = Image.merge("RGB", (r, g, b)).filter(ImageFilter.UnsharpMask(radius=0.7, percent=150, threshold=2))
        r2, g2, b2 = rgb.split()
        a_arr = np.where(np.array(a) >= 90, 255, 0).astype(np.uint8)
        sharp_blind = Image.merge("RGBA", (r2, g2, b2, Image.fromarray(a_arr)))
        blinds_dst.paste(sharp_blind, ((row % 8) * BLIND_W, (row // 8) * BLIND_W))

    chips_2x = archive.open_image("resources/textures/2x/chips.png")
    chip_tile = chips_2x.crop((0, 0, 58, 58)).resize((BLIND_W, BLIND_W), Image.Resampling.LANCZOS)
    cr, cg, cb, ca = chip_tile.split()
    crgb = Image.merge("RGB", (cr, cg, cb)).filter(ImageFilter.UnsharpMask(radius=0.7, percent=140, threshold=2))
    cr2, cg2, cb2 = crgb.split()
    ca_arr = np.where(np.array(ca) >= 90, 255, 0).astype(np.uint8)
    blinds_dst.paste(Image.merge("RGBA", (cr2, cg2, cb2, Image.fromarray(ca_arr))), (7 * BLIND_W, 3 * BLIND_W))
    blinds_dst.save(os.path.join(tex_out_dir, "blinds.png"))

    bg_atlas = Image.new("RGBA", (256, 256), (0, 0, 0, 255))
    q_title = render_balatro_shader_quadrant(128, (254, 95, 85), (0, 157, 255), (22, 30, 38), 2.1, 0.55, 14.2, 18.5)
    q_felt  = render_balatro_shader_quadrant(128, (66, 146, 110), (38, 92, 68), (19, 48, 36), 1.95, 0.35, 21.6, 11.0)
    q_boss  = render_balatro_shader_quadrant(128, (175, 50, 64), (82, 28, 58), (26, 12, 24), 2.10, 0.62, 31.4, 24.0)
    q_shop  = render_balatro_shader_quadrant(128, (54, 118, 98), (30, 68, 60), (16, 36, 34), 1.95, 0.35, 9.8, 15.0)
    bg_atlas.paste(q_title, (0, 0))
    bg_atlas.paste(q_felt, (128, 0))
    bg_atlas.paste(q_boss, (0, 128))
    bg_atlas.paste(q_shop, (128, 128))
    bg_atlas.save(os.path.join(tex_out_dir, "bg_swirl.png"))


def encode_pcm_to_adp(pcm, sr, adp_path, loop=False):
    block_group = 28 * 4
    rem = len(pcm) % block_group
    if rem != 0:
        pcm = np.pad(pcm, (0, block_group - rem), mode="constant")
    num_blocks = len(pcm) // 28
    pitch = (int(sr) * 4096) // 48000
    blocks = bytearray()
    for b_idx in range(num_blocks):
        chunk = pcm[b_idx * 28 : (b_idx + 1) * 28]
        max_abs = int(np.max(np.abs(chunk)))
        shift = 12
        for s in range(12, -1, -1):
            if (max_abs >> (12 - s)) <= 7:
                shift = s
                break
        scale = 1 << (12 - shift)
        nibbles = np.clip(np.round(chunk / float(scale)), -8, 7).astype(np.int32) & 0x0F
        block = bytearray(16)
        block[0] = shift & 0x0F
        if loop:
            if b_idx == 0:
                block[1] = 0x06
            elif b_idx == num_blocks - 1:
                block[1] = 0x03
            else:
                block[1] = 0x02
        else:
            block[1] = 0x02 if b_idx == 0 else 0x00
        for i in range(14):
            block[2 + i] = int(nibbles[2 * i]) | (int(nibbles[2 * i + 1]) << 4)
        blocks.extend(block)
    if not loop:
        for _ in range(4):
            term = bytearray(16)
            term[0] = 0x0C
            term[1] = 0x01
            blocks.extend(term)
    total_chunks = len(blocks) // 16
    header = struct.pack("<4sBBHII", b"APCM", 1, 1 if loop else 0, 0, pitch, total_chunks * 28)
    with open(adp_path, "wb") as f:
        f.write(header)
        f.write(blocks)


def encode_ps2_adpcm_bytes(ogg_bytes, adp_path, sample_rate=22050, max_sec=None, loop=False, volume=0.65):
    with tempfile.NamedTemporaryFile(suffix=".ogg", delete=False) as tf:
        tf.write(ogg_bytes)
        tmp_ogg = tf.name
    tmp_wav = tmp_ogg + ".wav"
    try:
        cmd = ["ffmpeg", "-y", "-i", tmp_ogg]
        if max_sec is not None:
            cmd += ["-t", str(max_sec)]
        cmd += [
            "-acodec", "pcm_s16le", "-ar", str(sample_rate), "-ac", "1",
            "-af", f"volume={volume}",
            tmp_wav,
        ]
        subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        with wave.open(tmp_wav, "rb") as w:
            sr = w.getframerate()
            raw = w.readframes(w.getnframes())
    finally:
        if os.path.exists(tmp_ogg):
            os.remove(tmp_ogg)
        if os.path.exists(tmp_wav):
            os.remove(tmp_wav)
    pcm = np.frombuffer(raw, dtype=np.int16).astype(np.int32)
    if loop and len(pcm) > sr:
        fade_len = min(sr // 4, len(pcm) // 8)
        fade_in = np.linspace(0.0, 1.0, fade_len)
        fade_out = np.linspace(1.0, 0.0, fade_len)
        pcm[:fade_len] = np.round(pcm[:fade_len] * fade_in).astype(np.int32)
        pcm[-fade_len:] = np.round(pcm[-fade_len:] * fade_out).astype(np.int32)
    encode_pcm_to_adp(pcm, sr, adp_path, loop=loop)


def build_sounds(archive, snd_out_dir):
    sfx_list = [
        "button", "cancel", "card1", "card3", "cardSlide1", "cardFan2",
        "chips1", "chips2", "coin1", "coin3", "crumple1", "foil1",
        "generic1", "glass1", "highlight1", "highlight2", "holo1",
        "multhit1", "multhit2", "negative", "other1", "paper1",
        "polychrome1", "slice1", "tarot1", "tarot2", "timpani",
        "whoosh", "whoosh1", "win",
    ]
    for sfx in sfx_list:
        rel = f"resources/sounds/{sfx}.ogg"
        if archive.exists(rel):
            encode_ps2_adpcm_bytes(
                archive.read_bytes(rel),
                os.path.join(snd_out_dir, f"{sfx}.adp"),
                sample_rate=16000,
                loop=False,
                volume=0.65,
            )
    encode_ps2_adpcm_bytes(
        archive.read_bytes("resources/sounds/music1.ogg"),
        os.path.join(snd_out_dir, "music1.adp"),
        sample_rate=12000,
        max_sec=64,
        loop=True,
        volume=0.48,
    )
    encode_ps2_adpcm_bytes(
        archive.read_bytes("resources/sounds/music4.ogg"),
        os.path.join(snd_out_dir, "music4.adp"),
        sample_rate=12000,
        max_sec=52,
        loop=True,
        volume=0.48,
    )
    encode_pcm_to_adp(
        np.zeros(28 * 4, dtype=np.int32),
        12000,
        os.path.join(snd_out_dir, "silence.adp"),
        loop=False,
    )


def create_ps2_iso(disc_dir, iso_path):
    iso = pycdlib.PyCdlib()
    iso.new(
        interchange_level=3,
        joliet=3,
        rock_ridge="1.09",
        vol_ident="BALATRO_PS2",
        sys_ident="PLAYSTATION",
    )
    sub_dirs = ["fonts", "sounds", "textures"]
    for rel_dir in sub_dirs:
        iso.add_directory(iso_path="/" + rel_dir.upper(), rr_name=rel_dir, joliet_path="/" + rel_dir)

    for fname in sorted(os.listdir(disc_dir)):
        fpath = os.path.join(disc_dir, fname)
        if os.path.isfile(fpath):
            iso.add_fp(
                open(fpath, "rb"),
                os.path.getsize(fpath),
                iso_path="/" + fname.upper() + ";1",
                rr_name=fname,
                joliet_path="/" + fname,
            )
    for rel_dir in sub_dirs:
        sub_path = os.path.join(disc_dir, rel_dir)
        for fname in sorted(os.listdir(sub_path)):
            fpath = os.path.join(sub_path, fname)
            if os.path.isfile(fpath):
                iso.add_fp(
                    open(fpath, "rb"),
                    os.path.getsize(fpath),
                    iso_path="/" + rel_dir.upper() + "/" + fname.upper() + ";1",
                    rr_name=fname,
                    joliet_path="/" + rel_dir + "/" + fname,
                )
    iso.write(iso_path)
    iso.close()


def main():
    cli_src = sys.argv[1] if len(sys.argv) > 1 else None
    cli_out = sys.argv[2] if len(sys.argv) > 2 else DEFAULT_ISO_OUT

    src_path = locate_balatro_source(cli_src)
    if not src_path:
        print("ERROR: Could not find Balatro.exe.")
        print("Place your legal copy of Balatro.exe in this folder or pass its path:")
        print('  python tools/build_iso.py "C:\\Program Files (x86)\\Steam\\steamapps\\common\\Balatro\\Balatro.exe"')
        sys.exit(1)

    print(f"[1/5] Opening Balatro source: {src_path}")
    if os.path.exists(BUILD_DISC_DIR):
        shutil.rmtree(BUILD_DISC_DIR)
    for sub in ["fonts", "sounds", "textures"]:
        os.makedirs(os.path.join(BUILD_DISC_DIR, sub), exist_ok=True)

    shutil.copy2(os.path.join(RUNTIME_DIR, "athena.elf"), os.path.join(BUILD_DISC_DIR, "BALATRO.ELF"))
    shutil.copy2(os.path.join(RUNTIME_DIR, "athena.elf"), os.path.join(BUILD_DISC_DIR, "athena.elf"))
    shutil.copy2(os.path.join(RUNTIME_DIR, "athena.ini"), os.path.join(BUILD_DISC_DIR, "athena.ini"))
    shutil.copy2(os.path.join(RUNTIME_DIR, "SYSTEM.CNF"), os.path.join(BUILD_DISC_DIR, "SYSTEM.CNF"))
    shutil.copy2(os.path.join(RUNTIME_DIR, "pads_sheet.png"), os.path.join(BUILD_DISC_DIR, "textures", "pads_sheet.png"))
    shutil.copy2(os.path.join(SRC_JS_DIR, "main.js"), os.path.join(BUILD_DISC_DIR, "main.js"))

    archive = BalatroArchive(src_path)
    try:
        with open(os.path.join(BUILD_DISC_DIR, "fonts", "m6x11plus.ttf"), "wb") as f:
            f.write(archive.read_bytes("resources/fonts/m6x11plus.ttf"))

        print("[2/5] Parsing game.lua and localization tables (PT-BR / EN-US)...")
        generate_balatro_data_js(archive, os.path.join(BUILD_DISC_DIR, "balatro_data.js"))

        print("[3/5] Building PS2 GS texture atlases and shader swirl...")
        build_textures(archive, os.path.join(BUILD_DISC_DIR, "textures"))

        print("[4/5] Encoding SPU2 hardware ADPCM audio streams...")
        build_sounds(archive, os.path.join(BUILD_DISC_DIR, "sounds"))
    finally:
        archive.close()

    print(f"[5/5] Mastering PlayStation 2 ISO-9660 image: {cli_out}")
    create_ps2_iso(BUILD_DISC_DIR, cli_out)
    print(f"Done! Created {cli_out} ({os.path.getsize(cli_out) // 1024} KB)")


if __name__ == "__main__":
    main()
