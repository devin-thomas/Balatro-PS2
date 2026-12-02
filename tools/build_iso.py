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
import zlib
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
    s = re.sub(r"\{(?:[A-Za-z][^}]*)?\}", "", str(s or ""))
    s = s.replace("{", "(").replace("}", ")")
    if not keep_accents:
        s = strip_accents(s)
    return re.sub(r"  +", " ", s).strip()


def parse_unlock_map(content):
    result = {}
    entry_pat = re.compile(r"^\s{12}([jv]_[a-z0-9_]+)\s*=\s*\{(.*?)^\s{12}\},", re.M | re.S)
    for em in entry_pat.finditer(content):
        k = em.group(1)
        um = re.search(r"unlock\s*=\s*\{(.*?)\n\s+\}", em.group(2), re.S)
        if not um:
            continue
        raw_lines = re.findall(r"\"([^\"]*)\"", um.group(1))
        lines = []
        for raw in raw_lines:
            if "#2#" in raw:
                continue
            cl = clean_loc_line(raw, keep_accents=True)
            if cl:
                lines.append(cl)
        if lines and k not in result:
            result[k] = lines
    return result


def parse_challenge_loc(content):
    names = {}
    cm = re.search(r"challenge_names\s*=\s*\{(.*?)\n\s*\}", content, re.S)
    if cm:
        for m in re.finditer(r'(c_[a-z0-9_]+)\s*=\s*"([^"]+)"', cm.group(1)):
            names[m.group(1)] = clean_loc_line(m.group(2), keep_accents=True)

    rules = {}
    rm = re.search(r"v_text\s*=\s*\{(.*?)\n\s{8}\},", content, re.S)
    if rm:
        for m in re.finditer(r"(ch_[cm]_[a-zA-Z0-9_]+)\s*=\s*\{(.*?)\n\s+\},", rm.group(1), re.S):
            rk = m.group(1)
            raw_lines = re.findall(r'"([^"]*)"', m.group(2))
            lines = [clean_loc_line(x, keep_accents=True) for x in raw_lines if clean_loc_line(x, keep_accents=True)]
            if lines:
                rules[rk] = lines
    return names, rules


def resolve_unlock_vars(lines, uc_str):
    if not lines:
        return []
    val = ""
    if uc_str:
        for pat in [r"count\s*=\s*(\d+)", r"chips\s*=\s*(\d+)", r"n_rounds\s*=\s*(\d+)", r"ante\s*=\s*(\d+)", r"tarot_count\s*=\s*(\d+)", r"planet_count\s*=\s*(\d+)", r"extra\s*=\s*(\d+)"]:
            mm = re.search(pat, uc_str)
            if mm:
                val = mm.group(1)
                break
        if not val:
            sm = re.search(r"extra\s*=\s*'([^']+)'", uc_str)
            if sm:
                val = sm.group(1)
    return [ln.replace("#1#", val) for ln in lines]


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
    HAND_EN = {
        "Flush Five": "Flush Five",
        "Flush House": "Flush House",
        "Five of a Kind": "Five of a Kind",
        "Straight Flush": "Straight Flush",
        "Four of a Kind": "Four of a Kind",
        "Full House": "Full House",
        "Flush": "Flush",
        "Straight": "Straight",
        "Three of a Kind": "Three of a Kind",
        "Two Pair": "Two Pair",
        "Pair": "Pair",
        "High Card": "High Card",
    }
    SUIT_PT = {
        "Hearts": "Copas",
        "Diamonds": "Ouros",
        "Spades": "Espadas",
        "Clubs": "Paus",
    }
    SUIT_EN = {
        "Hearts": "Hearts",
        "Diamonds": "Diamonds",
        "Spades": "Spades",
        "Clubs": "Clubs",
    }
    ENH_PT = {k: v["name"] for k, v in pt_enhanced.items()}
    ENH_EN = {
        "m_bonus": "Bonus Card", "m_mult": "Mult Card", "m_wild": "Wild Card",
        "m_glass": "Glass Card", "m_steel": "Steel Card", "m_stone": "Stone Card",
        "m_gold": "Gold Card", "m_lucky": "Lucky Card",
    }

    jokers_list = []
    tarots_list = []
    planets_list = []
    spectrals_list = []
    vouchers_list = []
    decks_list = []
    boosters_list = []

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

        def resolve_vars(c_set_type, cfg_obj, item_key, is_en):
            hand_map = HAND_EN if is_en else HAND_PT
            suit_map = SUIT_EN if is_en else SUIT_PT
            enh_map = ENH_EN if is_en else ENH_PT
            v1, v2, v3, v4 = "", "", "", ""
            ex = cfg_obj.get("extra") if isinstance(cfg_obj, dict) else None
            if c_set_type == "Joker":
                if "mult" in cfg_obj and cfg_obj["mult"] > 0:
                    v1 = str(cfg_obj["mult"])
                elif "t_mult" in cfg_obj:
                    v1 = str(cfg_obj["t_mult"])
                    v2 = hand_map.get(cfg_obj.get("type", "Pair"), cfg_obj.get("type", "Pair"))
                elif "t_chips" in cfg_obj:
                    v1 = str(cfg_obj["t_chips"])
                    v2 = hand_map.get(cfg_obj.get("type", "Pair"), cfg_obj.get("type", "Pair"))
                elif "Xmult" in cfg_obj and "type" in cfg_obj:
                    v1 = str(cfg_obj["Xmult"])
                    v2 = hand_map.get(cfg_obj.get("type", "Pair"), cfg_obj.get("type", "Pair"))
                elif isinstance(ex, dict):
                    if "s_mult" in ex:
                        v1 = str(ex["s_mult"])
                        v2 = suit_map.get(ex.get("suit", "Hearts"), "Hearts")
                    elif "mult" in ex and "size" in ex:
                        v1, v2 = str(ex["mult"]), str(ex["size"])
                    elif "mult" in ex and "d_remaining" in ex:
                        v1, v2 = str(ex["mult"]), str(ex["d_remaining"])
                    elif "mult" in ex and "chips" in ex:
                        v1, v2 = str(ex["mult"]), str(ex["chips"])
                    elif "mult" in ex and "odds" in ex:
                        v1, v2, v3 = str(ex["mult"]), "1", str(ex["odds"])
                    elif "Xmult" in ex and "odds" in ex:
                        if item_key == "j_bloodstone":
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
                        if item_key == "j_castle":
                            v1, v2, v3 = str(ex["chip_mod"]), suit_map["Spades"], str(ex["chips"])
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
                        v1, v2 = str(ex["dollars"]), hand_map.get(ex["poker_hand"], "High Card")
                    elif "mult" in ex and "dollars" in ex:
                        v1, v2, v3 = str(ex["mult"]), str(ex["dollars"]), "0"
                    elif "hand_add" in ex:
                        v1, v2, v3 = str(ex["hand_add"]), str(ex["discard_sub"]), "0"
                    elif "poker_hand" in ex:
                        v1 = hand_map.get(ex["poker_hand"], "Straight Flush")
                elif ex is not None:
                    if item_key in ("j_8_ball", "j_space", "j_business", "j_hallucination"):
                        v1, v2 = "1", str(ex)
                    elif item_key == "j_blackboard":
                        v1, v2, v3 = str(ex), suit_map["Spades"], suit_map["Clubs"]
                    elif item_key == "j_trousers":
                        v1, v2, v3 = str(ex), hand_map["Two Pair"], "0"
                    elif item_key == "j_ancient":
                        v1, v2 = str(ex), suit_map["Spades"]
                    elif item_key == "j_mail":
                        v1, v2 = str(ex), "Ace" if is_en else "Ás"
                    elif item_key == "j_idol":
                        v1, v2, v3 = str(ex), "Ace" if is_en else "Ás", suit_map["Spades"]
                    elif item_key == "j_ramen":
                        v1, v2 = str(cfg_obj.get("Xmult", 2)), str(ex)
                    elif item_key == "j_popcorn":
                        v1, v2 = str(cfg_obj.get("mult", 20)), str(ex)
                    elif item_key in (
                        "j_constellation", "j_vampire", "j_hologram", "j_obelisk", "j_lucky_cat",
                        "j_glass", "j_campfire", "j_throwback", "j_hit_the_road", "j_madness",
                        "j_steel_joker", "j_caino",
                    ):
                        v1, v2 = str(ex), str(cfg_obj.get("Xmult", 1))
                    else:
                        v1, v2, v3 = str(ex), "0", "0"
                elif "h_size" in cfg_obj:
                    v1, v2 = str(cfg_obj.get("d_size", cfg_obj["h_size"])), str(cfg_obj["h_size"])
                elif "d_size" in cfg_obj:
                    v1 = str(cfg_obj["d_size"])
                else:
                    v1, v2 = "1", "0"
            elif c_set_type in ("Tarot", "Spectral"):
                if "max_highlighted" in cfg_obj:
                    v1 = str(cfg_obj["max_highlighted"])
                    mod_c = cfg_obj.get("mod_conv", "")
                    if mod_c in enh_map:
                        v2 = enh_map[mod_c]
                    elif "suit_conv" in cfg_obj:
                        v2 = suit_map.get(cfg_obj["suit_conv"], cfg_obj["suit_conv"])
                    elif "extra" in cfg_obj:
                        v2 = str(cfg_obj["extra"])
                elif "planets" in cfg_obj:
                    v1 = str(cfg_obj["planets"])
                elif "tarots" in cfg_obj:
                    v1 = str(cfg_obj["tarots"])
                elif isinstance(ex, dict):
                    v1 = str(ex.get("destroy", 5))
                    v2 = str(ex.get("dollars", 20))
                elif ex is not None:
                    if item_key == "c_wheel_of_fortune":
                        v1, v2 = "1", str(ex)
                    else:
                        v1 = str(ex)
            elif c_set_type == "Voucher":
                v1 = str(cfg_obj.get("extra_disp", cfg_obj.get("extra", 1)))
            elif c_set_type == "Back":
                if item_key == "b_black":
                    v1, v2 = "1", "1"
                elif item_key in ("b_blue", "b_red"):
                    v1 = "1"
                elif item_key == "b_yellow":
                    v1 = "10"
                elif item_key == "b_green":
                    v1, v2 = "2", "1"
                elif item_key == "b_painted":
                    v1, v2 = "2", "-1"
                elif item_key == "b_plasma":
                    v1 = "2"
                elif item_key == "b_magic":
                    v1, v2 = ("Crystal Ball", "The Fool") if is_en else ("Bola de Cristal", "O Tolo")
                elif item_key == "b_nebula":
                    v1, v2 = ("Telescope", "-1") if is_en else ("Telescópio", "-1")
                elif item_key == "b_anaglyph":
                    v1 = "Double Tag" if is_en else "Marca Dupla"
            elif c_set_type == "Booster":
                v1 = str(cfg_obj.get("choose", 1))
                v2 = str(cfg_obj.get("extra", 3))
            elif c_set_type == "Tag":
                if item_key == "tag_orbital":
                    v1 = "Poker Hand" if is_en else "Mão de Pôquer"
                    v2 = "3"
                elif item_key == "tag_juggle":
                    v1 = "3"
                elif item_key == "tag_investment":
                    v1 = "25"
                elif item_key == "tag_economy":
                    v1 = "40"
                elif item_key == "tag_skip":
                    v1, v2 = "5", "0"
                elif item_key == "tag_top_up":
                    v1 = "2"
                elif item_key == "tag_garbage":
                    v1, v2 = "1", "0"
                elif item_key == "tag_handy":
                    v1, v2 = "1", "0"
                else:
                    v1, v2 = "1", "0"
            return {"1": v1, "2": v2, "3": v3, "4": v4}

        def apply_vars(lines_list, vmap):
            out_l = []
            for ln in lines_list:
                s = ln
                for pk, pv in vmap.items():
                    s = s.replace(f"#{pk}#", pv)
                s = re.sub(r"#\d+#", "1", s)
                if s:
                    out_l.append(s)
            return out_l

        def format_desc(pt_entry, c_set_type):
            if not pt_entry:
                return [en_name]
            return apply_vars(pt_entry["text"], resolve_vars(c_set_type, cfg, key, False))

        if c_set == "Joker":
            pt_e = pt_jokers.get(key, {"name": strip_accents(en_name), "text": [strip_accents(en_name)]})
            packed_idx = (pos_y - 1 if pos_y > 9 else pos_y) * 10 + pos_x
            jokers_list.append({
                "id": key,
                "order": order,
                "name": pt_e["name"],
                "en_name": en_name,
                "desc": format_desc(pt_e, "Joker"),
                "rarity": rarity,
                "cost": cost,
                "sheet": 0,
                "gx": packed_idx % 15,
                "gy": packed_idx // 15,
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
            pt_e = pt_spectrals.get(key, {"name": strip_accents(en_name), "text": [strip_accents(en_name)]})
            spectrals_list.append({
                "id": key,
                "order": order,
                "name": pt_e["name"],
                "desc": format_desc(pt_e, "Spectral"),
                "cost": cost,
                "gx": pos_x,
                "gy": pos_y,
                "hidden": key in ("c_soul", "c_black_hole"),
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
                "back_gx": pos_x,
                "back_gy": pos_y,
                "config": cfg,
            })
        elif c_set == "Booster":
            if key == "p_undiscovered":
                continue
            loc_key = re.sub(r"_\d+$", "", key)
            boosters_list.append({
                "id": key,
                "loc_key": loc_key,
                "order": order,
                "name": en_name,
                "cost": cost,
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
    boosters_list.sort(key=lambda x: x["order"])

    tags_list = []
    tags_m = re.search(r"self\.P_TAGS\s*=\s*\{(.*?)self\.P_SEALS", game_lua, re.S)
    if tags_m:
        for line in tags_m.group(1).splitlines():
            m = re.match(r"^\s*(tag_[a-z0-9_]+)\s*=\s*\{(.*)\},?$", line.strip())
            if not m or m.group(1) == "tag_undiscovered":
                continue
            tkey, tprops = m.group(1), m.group(2)
            nm = re.search(r"name\s*=\s*['\"]([^'\"]+)['\"]", tprops)
            om = re.search(r"order\s*=\s*(\d+)", tprops)
            pm = re.search(r"pos\s*=\s*\{\s*x\s*=\s*(\d+)\s*,\s*y\s*=\s*(\d+)\s*\}", tprops)
            tags_list.append({
                "id": tkey,
                "order": int(om.group(1)) if om else 99,
                "name": nm.group(1) if nm else tkey,
                "gx": int(pm.group(1)) if pm else 0,
                "gy": int(pm.group(2)) if pm else 0,
                "config": {},
            })
        tags_list.sort(key=lambda x: x["order"])

    stakes_list = []
    stakes_m = re.search(r"self\.P_STAKES\s*=\s*\{(.*?)self\.P_BLINDS", game_lua, re.S)
    if stakes_m:
        for line in stakes_m.group(1).splitlines():
            m = re.match(r"^\s*(stake_[a-z0-9_]+)\s*=\s*\{(.*)\},?$", line.strip())
            if not m:
                continue
            skey, sprops = m.group(1), m.group(2)
            nm = re.search(r"name\s*=\s*['\"]([^'\"]+)['\"]", sprops)
            om = re.search(r"stake_level\s*=\s*(\d+)", sprops)
            pm = re.search(r"pos\s*=\s*\{\s*x\s*=\s*(\d+)\s*,\s*y\s*=\s*(\d+)\s*\}", sprops)
            stakes_list.append({
                "id": skey,
                "level": int(om.group(1)) if om else 1,
                "name": nm.group(1) if nm else skey,
                "gx": int(pm.group(1)) if pm else 0,
                "gy": int(pm.group(2)) if pm else 0,
                "config": {},
            })
        stakes_list.sort(key=lambda x: x["level"])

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

    en_loc = parse_lua_loc_content(en_text, keep_accents=True)
    pt_loc_acc = parse_lua_loc_content(pt_text, keep_accents=True)
    en_unlock = parse_unlock_map(en_text)
    pt_unlock = parse_unlock_map(pt_text)
    en_ch_names, en_ch_rules = parse_challenge_loc(en_text)
    pt_ch_names, pt_ch_rules = parse_challenge_loc(pt_text)

    unlock_cond_map = {}
    for line in centers_block.splitlines():
        line_s = line.strip()
        m_uc = re.match(r"^([jv]_[a-z0-9_]+)\s*=.*unlock_condition\s*=\s*(\{.*?\})\s*[},]", line_s)
        if m_uc:
            unlock_cond_map[m_uc.group(1)] = m_uc.group(2)

    poker_hands_by_id = {}
    for h in poker_hands_data:
        h["name_en"] = h["id"]
        poker_hands_by_id[h["id"]] = h

    custom_overrides = {
        "bl_small": {
            "name": "Small Blind",
            "name_en": "Small Blind",
            "desc": ["Blind inicial da aposta", "Sem efeito negativo"],
            "desc_en": ["Opening Ante Blind", "No negative effect"],
        },
        "bl_big": {
            "name": "Big Blind",
            "name_en": "Big Blind",
            "desc": ["Blind intermediário", "Sem efeito negativo"],
            "desc_en": ["Middle Ante Blind", "No negative effect"],
        },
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
        ("POKER_HANDS", poker_hands_data, ""),
        ("DECKS", decks_list, "Back"),
        ("BLINDS", blinds_list, "Blind"),
        ("JOKERS", jokers_list, "Joker"),
        ("TAROTS", tarots_list, "Tarot"),
        ("PLANETS", planets_list, "Planet"),
        ("SPECTRALS", spectrals_list, "Spectral"),
        ("VOUCHERS", vouchers_list, "Voucher"),
        ("BOOSTERS", boosters_list, "Booster"),
        ("TAGS", tags_list, "Tag"),
        ("STAKES", stakes_list, "Stake"),
    ]

    out_parts = []
    for var_name, arr, sec_type in sections:
        for item in arr:
            item_id = item.get("id", "")
            loc_id = item.get("loc_key", item_id)
            if var_name == "POKER_HANDS":
                item["name_en"] = item_id
                continue
            if var_name in ("JOKERS", "VOUCHERS") and item_id in en_unlock:
                uc_str = unlock_cond_map.get(item_id, "")
                item["unlock_en"] = resolve_unlock_vars(en_unlock[item_id], uc_str)
                item["unlock"] = resolve_unlock_vars(pt_unlock.get(item_id, en_unlock[item_id]), uc_str)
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
            cfg_item = item.get("config", {})
            var_map_pt = resolve_vars(sec_type, cfg_item, item_id, False)
            var_map_en = resolve_vars(sec_type, cfg_item, item_id, True)
            if sec_type == "Blind":
                var_map_pt["1"] = "Mão mais jogada"
                var_map_en["1"] = "Most played hand"
            if loc_id in pt_loc_acc:
                pt_name_acc, pt_lines_acc = pt_loc_acc[loc_id]
                if pt_name_acc:
                    item["name"] = pt_name_acc
                if pt_lines_acc:
                    resolved_pt = apply_vars(pt_lines_acc, var_map_pt)
                    if resolved_pt:
                        item["desc"] = resolved_pt
            if loc_id in en_loc:
                en_name_loc, en_lines = en_loc[loc_id]
                item["name_en"] = en_name_loc
                resolved_en = apply_vars(en_lines, var_map_en)
                item["desc_en"] = resolved_en if resolved_en else item.get("desc", [])
            else:
                item["name_en"] = item.get("name", "")
                item["desc_en"] = item.get("desc", [])
        if len(arr) >= 20:
            compact = json.dumps(arr, separators=(",", ":"), ensure_ascii=False)
            out_parts.append(f"export const {var_name} = JSON.parse({json.dumps(compact, ensure_ascii=False)});")
        else:
            out_parts.append(f"export const {var_name} = {json.dumps(arr, indent=2, ensure_ascii=False)};")

    challenge_ids = [
        "c_omelette_1", "c_city_1", "c_rich_1", "c_knife_1", "c_xray_1",
        "c_mad_world_1", "c_luxury_1", "c_non_perishable_1", "c_medusa_1", "c_double_nothing_1",
        "c_typecast_1", "c_inflation_1", "c_bram_poker_1", "c_fragile_1", "c_monolith_1",
        "c_blast_off_1", "c_five_card_1", "c_golden_needle_1", "c_cruelty_1", "c_jokerless_1",
    ]
    challenges_out = [
        {
            "id": cid,
            "name": pt_ch_names.get(cid, en_ch_names.get(cid, cid)),
            "name_en": en_ch_names.get(cid, cid),
        }
        for cid in challenge_ids
    ]
    out_parts.append(f"export const CHALLENGES = {json.dumps(challenges_out, indent=2, ensure_ascii=False)};")

    challenge_rules_out = {}
    for rk in sorted(set(en_ch_rules.keys()) | set(pt_ch_rules.keys())):
        challenge_rules_out[rk] = {
            "pt": pt_ch_rules.get(rk, en_ch_rules.get(rk, [rk])),
            "en": en_ch_rules.get(rk, [rk]),
        }
    out_parts.append(f"export const CHALLENGE_RULES = {json.dumps(challenge_rules_out, indent=2, ensure_ascii=False)};")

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


def write_indexed_png_256(dst_path, idx_2d, plte_768, trns_256):
    h, w = idx_2d.shape
    raw_rows = b"".join(b"\x00" + idx_2d[y].tobytes() for y in range(h))

    def png_chunk(tag, data):
        return (
            struct.pack(">I", len(data))
            + tag
            + data
            + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
        )

    ihdr = struct.pack(">IIBBBBB", w, h, 8, 3, 0, 0, 0)
    png_bytes = (
        b"\x89PNG\r\n\x1a\n"
        + png_chunk(b"IHDR", ihdr)
        + png_chunk(b"PLTE", plte_768)
        + png_chunk(b"tRNS", trns_256)
        + png_chunk(b"IDAT", zlib.compress(raw_rows, level=6))
        + png_chunk(b"IEND", b"")
    )
    with open(dst_path, "wb") as f:
        f.write(png_bytes)


def save_paletted_png(rgba_img, dst_path):
    arr = np.array(rgba_img.convert("RGBA"), dtype=np.uint8)
    h, w, _ = arr.shape
    alpha = arr[:, :, 3]
    transparent_mask = alpha < 8
    arr_clean = arr.copy()
    arr_clean[transparent_mask] = [0, 0, 0, 0]

    plte = bytearray(256 * 3)
    trns = bytearray(256)
    out_idx = np.zeros((h, w), dtype=np.uint8)

    non_trans = arr_clean[~transparent_mask]
    if len(non_trans) > 0:
        # Fast exact check when unique non-transparent RGBA values <= 255
        packed = (
            non_trans[:, 0].astype(np.uint32)
            | (non_trans[:, 1].astype(np.uint32) << 8)
            | (non_trans[:, 2].astype(np.uint32) << 16)
            | (non_trans[:, 3].astype(np.uint32) << 24)
        )
        uniq, inv = np.unique(packed, return_inverse=True)
        if len(uniq) <= 255:
            for k, val in enumerate(uniq):
                ci = k + 1
                plte[ci * 3] = int(val & 0xFF)
                plte[ci * 3 + 1] = int((val >> 8) & 0xFF)
                plte[ci * 3 + 2] = int((val >> 16) & 0xFF)
                trns[ci] = int((val >> 24) & 0xFF)
            out_idx[~transparent_mask] = (inv + 1).astype(np.uint8)
        else:
            # Quantize only non-transparent pixels in 4-channel RGBA (preserves semi-transparent Glass alpha)
            n_px = len(non_trans)
            strip = Image.fromarray(non_trans.reshape(1, n_px, 4), "RGBA")
            q_strip = strip.quantize(colors=255, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
            q_pal = q_strip.getpalette("RGBA") or []
            n_pal = min(255, len(q_pal) // 4)
            for k in range(n_pal):
                ci = k + 1
                plte[ci * 3 : ci * 3 + 3] = bytes(q_pal[k * 4 : k * 4 + 3])
                trns[ci] = q_pal[k * 4 + 3]
            q_idx = np.frombuffer(q_strip.tobytes(), dtype=np.uint8)
            out_idx[~transparent_mask] = np.minimum(255, q_idx + 1).astype(np.uint8)

    write_indexed_png_256(dst_path, out_idx, bytes(plte), bytes(trns))


def sharpen_card_tile(tile_rgba, tw, th, preserve_alpha=False):
    resized = tile_rgba.resize((tw, th), Image.Resampling.BILINEAR)
    r, g, b, a = resized.split()
    rgb = Image.merge("RGB", (r, g, b)).filter(ImageFilter.UnsharpMask(radius=0.65, percent=145, threshold=2))
    r2, g2, b2 = rgb.split()
    a_raw = np.array(a)
    if preserve_alpha and np.any((a_raw > 16) & (a_raw < 235)):
        a_arr = np.where(a_raw < 12, 0, a_raw).astype(np.uint8)
    else:
        a_arr = np.where(a_raw >= 96, 255, 0).astype(np.uint8)
    return Image.merge("RGBA", (r2, g2, b2, Image.fromarray(a_arr)))


def save_resized_grid(src_img, cols, rows, dst_path, tw, th, sharpen=False, preserve_alpha=False, paletted=True):
    if not sharpen:
        resized = src_img.resize((cols * tw, rows * th), Image.Resampling.NEAREST)
        if paletted:
            save_paletted_png(resized, dst_path)
        else:
            resized.save(dst_path)
        return
    src_tw = src_img.width // cols
    src_th = src_img.height // rows
    dst_img = Image.new("RGBA", (cols * tw, rows * th), (0, 0, 0, 0))
    for ry in range(rows):
        for cx in range(cols):
            tile = src_img.crop((cx * src_tw, ry * src_th, (cx + 1) * src_tw, (ry + 1) * src_th))
            dst_img.paste(sharpen_card_tile(tile, tw, th, preserve_alpha=preserve_alpha), (cx * tw, ry * th))
    if paletted:
        save_paletted_png(dst_img, dst_path)
    else:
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
    TILE_W, TILE_H = 36, 48
    JOKER_W, JOKER_H = 34, 50
    SHOP_W, SHOP_H = 38, 52
    TAROT_W, TAROT_H = 32, 42
    DECK_W, DECK_H = 50, 68
    BLIND_W = 44

    enh_src = archive.open_image("resources/textures/1x/Enhancers.png")
    deck_src = archive.open_image("resources/textures/1x/8BitDeck.png")
    deck_hc_src = (
        archive.open_image("resources/textures/1x/8BitDeck_opt2.png")
        if archive.exists("resources/textures/1x/8BitDeck_opt2.png")
        else deck_src
    )

    def build_deck_atlas_pair(src_img, out_0_name, out_1_name):
        def make_crisp_card_tile(col, row):
            tile = src_img.crop((col * 71, row * 95, (col + 1) * 71, (row + 1) * 95)).copy()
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

        d0 = Image.new("RGBA", (7 * DECK_W, 4 * DECK_H), (0, 0, 0, 0))
        d1 = Image.new("RGBA", (7 * DECK_W, 4 * DECK_H), (0, 0, 0, 0))
        for r in range(4):
            for c in range(7):
                d0.paste(make_crisp_card_tile(c, r), (c * DECK_W, r * DECK_H))
            for c in range(7, 13):
                d1.paste(make_crisp_card_tile(c, r), ((c - 7) * DECK_W, r * DECK_H))

        back_coords = [(0, 0), (0, 2), (2, 2), (5, 0)]
        for r_idx, (bx, by) in enumerate(back_coords):
            btile = enh_src.crop((bx * 71, by * 95, (bx + 1) * 71, (by + 1) * 95))
            d1.paste(sharpen_card_tile(btile, DECK_W, DECK_H), (6 * DECK_W, r_idx * DECK_H))

        save_paletted_png(d0, os.path.join(tex_out_dir, out_0_name))
        save_paletted_png(d1, os.path.join(tex_out_dir, out_1_name))

    build_deck_atlas_pair(deck_src, "deck_0.png", "deck_1.png")
    build_deck_atlas_pair(deck_hc_src, "deck_hc_0.png", "deck_hc_1.png")

    save_resized_grid(enh_src, 7, 5, os.path.join(tex_out_dir, "enhancers.png"), TILE_W, TILE_H, True, preserve_alpha=True)
    tarots_path = os.path.join(tex_out_dir, "tarots.png")
    tarots_src = archive.open_image("resources/textures/1x/Tarots.png")
    tarots_img = Image.new("RGBA", (10 * TAROT_W, 6 * TAROT_H), (0, 0, 0, 0))
    for ry in range(6):
        for cx in range(10):
            tile = tarots_src.crop((cx * 71, ry * 95, (cx + 1) * 71, (ry + 1) * 95))
            tarots_img.paste(sharpen_card_tile(tile, TAROT_W, TAROT_H), (cx * TAROT_W, ry * TAROT_H))
    soul_crystal_src = enh_src.crop((0 * 71, 1 * 95, 1 * 71, 2 * 95))
    tarots_img.paste(sharpen_card_tile(soul_crystal_src, TAROT_W, TAROT_H), (9 * TAROT_W, 5 * TAROT_H))
    save_paletted_png(tarots_img, tarots_path)
    save_resized_grid(archive.open_image("resources/textures/1x/Vouchers.png"), 9, 4, os.path.join(tex_out_dir, "vouchers.png"), SHOP_W, SHOP_H, True)
    save_resized_grid(archive.open_image("resources/textures/1x/boosters.png"), 4, 9, os.path.join(tex_out_dir, "boosters.png"), SHOP_W, SHOP_H, True)
    save_resized_grid(archive.open_image("resources/textures/1x/tags.png"), 6, 5, os.path.join(tex_out_dir, "tags.png"), 34, 34, False)
    save_resized_grid(archive.open_image("resources/textures/1x/stickers.png"), 5, 3, os.path.join(tex_out_dir, "stickers.png"), JOKER_W, JOKER_H, True)
    save_resized_grid(archive.open_image("resources/textures/1x/chips.png"), 5, 2, os.path.join(tex_out_dir, "chips.png"), 32, 32, False)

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
        if orig_y == 9:
            continue
        for orig_x in range(10):
            packed_idx = (orig_y - 1 if orig_y > 9 else orig_y) * 10 + orig_x
            if packed_idx >= 150:
                continue
            tile = jokers_src.crop((orig_x * 71, orig_y * 95, (orig_x + 1) * 71, (orig_y + 1) * 95)).copy()
            if (orig_x, orig_y) in soul_overlays:
                sx, sy = soul_overlays[(orig_x, orig_y)]
                soul_tile = jokers_src.crop((sx * 71, sy * 95, (sx + 1) * 71, (sy + 1) * 95))
                tile.alpha_composite(soul_tile, (0, 0))
            dst_col = packed_idx % 15
            dst_row = packed_idx // 15
            jokers_packed.paste(sharpen_card_tile(tile, JOKER_W, JOKER_H), (dst_col * JOKER_W, dst_row * JOKER_H))
    save_paletted_png(jokers_packed, os.path.join(tex_out_dir, "jokers.png"))

    logo_img = archive.open_image("resources/textures/1x/balatro.png").resize((260, 168), Image.Resampling.BILINEAR)
    save_paletted_png(logo_img, os.path.join(tex_out_dir, "logo.png"))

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
    save_paletted_png(blinds_dst, os.path.join(tex_out_dir, "blinds.png"))

    bg_atlas = Image.new("RGBA", (256, 256), (0, 0, 0, 255))
    q_title = render_balatro_shader_quadrant(128, (254, 95, 85), (0, 157, 255), (22, 30, 38), 2.1, 0.55, 14.2, 18.5)
    q_felt  = render_balatro_shader_quadrant(128, (66, 146, 110), (38, 92, 68), (19, 48, 36), 1.95, 0.35, 21.6, 11.0)
    q_boss  = render_balatro_shader_quadrant(128, (175, 50, 64), (82, 28, 58), (26, 12, 24), 2.10, 0.62, 31.4, 24.0)
    q_shop  = render_balatro_shader_quadrant(128, (54, 118, 98), (30, 68, 60), (16, 36, 34), 1.95, 0.35, 9.8, 15.0)
    bg_atlas.paste(q_title, (0, 0))
    bg_atlas.paste(q_felt, (128, 0))
    bg_atlas.paste(q_boss, (0, 128))
    bg_atlas.paste(q_shop, (128, 128))
    save_paletted_png(bg_atlas, os.path.join(tex_out_dir, "bg_swirl.png"))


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
