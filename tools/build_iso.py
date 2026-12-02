from __future__ import annotations

import argparse
import contextlib
import io
import json
import re
import shutil
import struct
import tempfile
import uuid
import wave
import zipfile
from collections.abc import Iterator
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Final

import numpy as np
import numpy.typing as npt
import pycdlib
from PIL import Image, ImageFilter
from uppercut_iso9660 import (
    IsoImage,
    Ps2Boot,
    boot_elf_name,
    find_ps2_boot,
    parse_system_cnf,
    serial_from_elf_name,
)
from uppercut_pixel_art_sheets import save_indexed
from uppercut_ps2_disc_logo import check as check_ps2_logo
from uppercut_ps2_disc_logo import default_logo_path, load_logo
from uppercut_ps2_disc_logo import inject as inject_ps2_logo
from uppercut_scratch_runs import ConfigError, load_config
from uppercut_subprocess_runner import run as run_subprocess

REPO_PATH: Final[Path] = Path(__file__).resolve().parent.parent
RUNTIME_DIR: Final[Path] = REPO_PATH / "runtime"
SRC_JS_DIR: Final[Path] = REPO_PATH / "src"
BUILD_DISC_DIR: Final[Path] = REPO_PATH / "build" / "disc"
DEFAULT_ISO_OUT: Final[Path] = REPO_PATH / "Balatro_PS2.iso"
DEFAULT_FFMPEG_TIMEOUT_S: Final[float] = 120.0

HAND_EN: Final[dict[str, str]] = {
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

SUIT_EN: Final[dict[str, str]] = {
    "Hearts": "Hearts",
    "Diamonds": "Diamonds",
    "Spades": "Spades",
    "Clubs": "Clubs",
}

ENH_EN: Final[dict[str, str]] = {
    "m_bonus": "Bonus Card",
    "m_mult": "Mult Card",
    "m_wild": "Wild Card",
    "m_glass": "Glass Card",
    "m_steel": "Steel Card",
    "m_stone": "Stone Card",
    "m_gold": "Gold Card",
    "m_lucky": "Lucky Card",
}

CHALLENGE_IDS: Final[tuple[str, ...]] = (
    "c_omelette_1",
    "c_city_1",
    "c_rich_1",
    "c_knife_1",
    "c_xray_1",
    "c_mad_world_1",
    "c_luxury_1",
    "c_non_perishable_1",
    "c_medusa_1",
    "c_double_nothing_1",
    "c_typecast_1",
    "c_inflation_1",
    "c_bram_poker_1",
    "c_fragile_1",
    "c_monolith_1",
    "c_blast_off_1",
    "c_five_card_1",
    "c_golden_needle_1",
    "c_cruelty_1",
    "c_jokerless_1",
)

SFX_NAMES: Final[tuple[str, ...]] = (
    "button",
    "cancel",
    "card1",
    "card3",
    "cardSlide1",
    "cardFan2",
    "chips1",
    "chips2",
    "coin1",
    "crumple1",
    "foil1",
    "generic1",
    "glass1",
    "highlight1",
    "highlight2",
    "holo1",
    "multhit1",
    "multhit2",
    "negative",
    "other1",
    "paper1",
    "polychrome1",
    "slice1",
    "tarot1",
    "timpani",
    "whoosh",
    "win",
)


@dataclass(frozen=True)
class LocEntry:
    """Localized name and description lines from ``en-us.lua``."""

    name: str
    text: tuple[str, ...]


@dataclass(frozen=True)
class PokerHandDef:
    """Base poker hand definition."""

    id: str
    chips: int
    mult: int
    l_chips: int
    l_mult: int


@dataclass(frozen=True)
class BuildOptions:
    """Options controlling PS2 ISO generation and verification."""

    source: Path
    output: Path
    elf_name: str | None = None
    inject_logo: bool | None = None
    logo_path: Path | None = None
    verify: bool = True
    ffmpeg_timeout: float = DEFAULT_FFMPEG_TIMEOUT_S
    disc_dir: Path = BUILD_DISC_DIR
    runtime_dir: Path = RUNTIME_DIR
    src_js_dir: Path = SRC_JS_DIR


@dataclass(frozen=True)
class IsoBuildSummary:
    """Summary of a completed PS2 ISO build."""

    iso_path: Path
    boot_elf: str
    serial: str | None
    iso_size_bytes: int
    logo_status: str
    verified: bool


POKER_HAND_DEFS: Final[tuple[PokerHandDef, ...]] = (
    PokerHandDef("Flush Five", 160, 16, 50, 3),
    PokerHandDef("Flush House", 140, 14, 40, 4),
    PokerHandDef("Five of a Kind", 120, 12, 35, 3),
    PokerHandDef("Straight Flush", 100, 8, 40, 4),
    PokerHandDef("Four of a Kind", 60, 7, 30, 3),
    PokerHandDef("Full House", 40, 4, 25, 2),
    PokerHandDef("Flush", 35, 4, 15, 2),
    PokerHandDef("Straight", 30, 4, 30, 3),
    PokerHandDef("Three of a Kind", 30, 3, 20, 2),
    PokerHandDef("Two Pair", 20, 2, 20, 1),
    PokerHandDef("Pair", 10, 2, 15, 1),
    PokerHandDef("High Card", 5, 1, 10, 1),
)

ENGLISH_OVERRIDES: Final[dict[str, tuple[str, list[str]]]] = {
    "bl_small": ("Small Blind", ["Opening Ante Blind", "No negative effect"]),
    "bl_big": ("Big Blind", ["Middle Ante Blind", "No negative effect"]),
    "bl_wheel": ("The Wheel", ["1 in 7 cards get", "drawn face down"]),
    "j_arrowhead": ("Arrowhead", ["Played cards with", "Spade suit give", "+50 Chips when scored"]),
    "j_onyx_agate": ("Onyx Agate", ["Played cards with", "Club suit give", "+7 Mult when scored"]),
    "j_glass": (
        "Glass Joker",
        ["This Joker gains X0.75 Mult", "for every Glass Card", "that is destroyed"],
    ),
    "j_drivers_license": (
        "Driver's License",
        ["X3 Mult if you have", "at least 16 Enhanced", "cards in your full deck"],
    ),
    "j_diet_cola": ("Diet Cola", ["Sell this card to", "create a free", "Double Tag"]),
    "c_cryptid": ("Cryptid", ["Create 2 copies of", "1 selected card", "in your hand"]),
    "b_zodiac": (
        "Zodiac Deck",
        ["Start run with", "Tarot Merchant, Planet", "Merchant, and Overstock"],
    ),
}

ENHANCEMENT_COORDS: Final[dict[str, tuple[int, int]]] = {
    "m_bonus": (1, 1),
    "m_mult": (2, 1),
    "m_wild": (3, 1),
    "m_glass": (5, 1),
    "m_steel": (6, 1),
    "m_stone": (5, 0),
    "m_gold": (6, 0),
    "m_lucky": (4, 1),
}


class BalatroArchive:
    """Reader over either an unpacked Balatro directory or a ``.exe``/``.love`` zip."""

    def __init__(self, path: str | Path) -> None:
        self.path: Path = Path(path)
        self.is_dir: bool = self.path.is_dir()
        self._zf: zipfile.ZipFile | None = None if self.is_dir else zipfile.ZipFile(self.path, "r")
        self._names: frozenset[str] = (
            frozenset(self._zf.namelist()) if self._zf is not None else frozenset()
        )

    def __enter__(self) -> BalatroArchive:
        return self

    def __exit__(self, *_args: object) -> None:
        self.close()

    def read_bytes(self, rel_path: str) -> bytes:
        norm = rel_path.replace("\\", "/")
        if self._zf is not None:
            return self._zf.read(norm)
        full = self.path.joinpath(*norm.split("/"))
        return full.read_bytes()

    def read_text(self, rel_path: str) -> str:
        return self.read_bytes(rel_path).decode("utf-8", errors="replace")

    def open_image(self, rel_path: str) -> Image.Image:
        data = self.read_bytes(rel_path)
        with Image.open(io.BytesIO(data)) as img:
            return img.convert("RGBA")

    def exists(self, rel_path: str) -> bool:
        norm = rel_path.replace("\\", "/")
        if self._zf is not None:
            return norm in self._names
        return self.path.joinpath(*norm.split("/")).exists()

    def close(self) -> None:
        if self._zf is not None:
            self._zf.close()
            self._zf = None


def locate_balatro_source(cli_arg: str | Path | None = None) -> Path | None:
    """Locate ``Balatro.exe``, ``Balatro.love``, or an unpacked Balatro directory."""
    if cli_arg is not None:
        explicit = Path(cli_arg)
        return explicit if explicit.exists() else None

    candidates: list[Path] = [
        REPO_PATH / "Balatro.exe",
        REPO_PATH / "Balatro.love",
        REPO_PATH / "balatro_src",
        REPO_PATH.parent / "Balatro.exe",
        REPO_PATH.parent / "balatro_src",
        Path(r"C:\Program Files (x86)\Steam\steamapps\common\Balatro\Balatro.exe"),
        Path(r"C:\Program Files\Steam\steamapps\common\Balatro\Balatro.exe"),
        Path(r"D:\SteamLibrary\steamapps\common\Balatro\Balatro.exe"),
        Path(r"E:\SteamLibrary\steamapps\common\Balatro\Balatro.exe"),
        Path(r"F:\SteamLibrary\steamapps\common\Balatro\Balatro.exe"),
    ]
    vdf_paths = (
        Path(r"C:\Program Files (x86)\Steam\steamapps\libraryfolders.vdf"),
        Path(r"C:\Program Files\Steam\steamapps\libraryfolders.vdf"),
    )
    for vdf in vdf_paths:
        if not vdf.exists():
            continue
        try:
            text = vdf.read_text(encoding="utf-8", errors="ignore")
        except OSError:
            continue
        for m in re.finditer(r'"path"\s+"([^"]+)"', text):
            lib_dir = Path(m.group(1).replace("\\\\", "\\"))
            candidates.append(lib_dir / "steamapps" / "common" / "Balatro" / "Balatro.exe")

    for candidate in candidates:
        if candidate.exists():
            return candidate
    return None


def clean_loc_line(raw: str | None) -> str:
    """Strip Balatro formatting tags such as ``{C:mult}`` and collapse whitespace."""
    s = re.sub(r"\{(?:[A-Za-z][^}]*)?\}", "", str(raw or ""))
    s = s.replace("{", "(").replace("}", ")")
    return re.sub(r"  +", " ", s).strip()


def parse_unlock_map(content: str) -> dict[str, list[str]]:
    """Parse ``unlock = { ... }`` blocks from ``localization/en-us.lua``."""
    result: dict[str, list[str]] = {}
    entry_pat = re.compile(r"^\s{12}([jv]_[a-z0-9_]+)\s*=\s*\{(.*?)^\s{12}\},", re.M | re.S)
    for em in entry_pat.finditer(content):
        key = em.group(1)
        um = re.search(r"unlock\s*=\s*\{(.*?)\n\s+\}", em.group(2), re.S)
        if not um:
            continue
        raw_lines = re.findall(r'"([^"]*)"', um.group(1))
        lines: list[str] = []
        for raw in raw_lines:
            if "#2#" in raw:
                continue
            cl = clean_loc_line(raw)
            if cl:
                lines.append(cl)
        if lines and key not in result:
            result[key] = lines
    return result


def parse_challenge_loc(content: str) -> tuple[dict[str, str], dict[str, list[str]]]:
    """Parse challenge names and rule lines from ``localization/en-us.lua``."""
    names: dict[str, str] = {}
    cm = re.search(r"challenge_names\s*=\s*\{(.*?)\n\s*\}", content, re.S)
    if cm:
        for m in re.finditer(r'(c_[a-z0-9_]+)\s*=\s*"([^"]+)"', cm.group(1)):
            names[m.group(1)] = clean_loc_line(m.group(2))

    rules: dict[str, list[str]] = {}
    rm = re.search(r"v_text\s*=\s*\{(.*?)\n\s{8}\},", content, re.S)
    if rm:
        for m in re.finditer(r"(ch_[cm]_[a-zA-Z0-9_]+)\s*=\s*\{(.*?)\n\s+\},", rm.group(1), re.S):
            rk = m.group(1)
            raw_lines = re.findall(r'"([^"]*)"', m.group(2))
            lines = [clean_loc_line(x) for x in raw_lines if clean_loc_line(x)]
            if lines:
                rules[rk] = lines
    return names, rules


def resolve_unlock_vars(lines: list[str], uc_str: str) -> list[str]:
    """Substitute ``#1#`` placeholder in unlock condition strings."""
    if not lines:
        return []
    val = ""
    if uc_str:
        patterns = (
            r"count\s*=\s*(\d+)",
            r"chips\s*=\s*(\d+)",
            r"n_rounds\s*=\s*(\d+)",
            r"ante\s*=\s*(\d+)",
            r"tarot_count\s*=\s*(\d+)",
            r"planet_count\s*=\s*(\d+)",
            r"extra\s*=\s*(\d+)",
        )
        for pat in patterns:
            mm = re.search(pat, uc_str)
            if mm:
                val = mm.group(1)
                break
        if not val:
            sm = re.search(r"extra\s*=\s*'([^']+)'", uc_str)
            if sm:
                val = sm.group(1)
    return [ln.replace("#1#", val) for ln in lines]


def parse_lua_loc_content(content: str) -> dict[str, LocEntry]:
    """Parse item ``name`` and ``text`` entries from ``localization/en-us.lua``."""
    result: dict[str, LocEntry] = {}
    pat = re.compile(
        r'\b([a-z]+_[a-z0-9_]+)\s*=\s*\{\s*name\s*=\s*"([^"]+)"(?:,\s*text\s*=\s*\{((?:\s*"[^"]*"\s*,?)+)\s*\})?',
        re.DOTALL,
    )
    for m in pat.finditer(content):
        key = m.group(1)
        name = clean_loc_line(m.group(2))
        tblock = m.group(3) or ""
        raw_lines = re.findall(r'"([^"]*)"', tblock)
        lines = tuple(clean_loc_line(x) for x in raw_lines if clean_loc_line(x))
        if key not in result or (lines and not result[key].text):
            result[key] = LocEntry(name=name, text=lines)
    return result


def parse_lua_num(val_str: str) -> int | float | str:
    """Convert a Lua literal token into ``int``, ``float``, or ``str``."""
    try:
        if "/" in val_str:
            a, b = val_str.split("/", 1)
            return round(float(a) / float(b), 2)
        if "." in val_str:
            return float(val_str)
        return int(val_str)
    except ValueError:
        return val_str.strip("'\"")


def _num_gt_zero(mapping: dict[str, Any], key: str) -> bool:
    val = mapping.get(key)
    return isinstance(val, (int, float)) and val > 0


def resolve_vars(c_set_type: str, cfg_obj: dict[str, Any], item_key: str) -> dict[str, str]:
    """Resolve ``#1#..#4#`` template variables in English using item config."""
    v1, v2, v3, v4 = "", "", "", ""
    ex = cfg_obj.get("extra")
    if c_set_type == "Joker":
        if _num_gt_zero(cfg_obj, "mult"):
            v1 = str(cfg_obj["mult"])
        elif "t_mult" in cfg_obj:
            v1 = str(cfg_obj["t_mult"])
            hand = str(cfg_obj.get("type", "Pair"))
            v2 = HAND_EN.get(hand, hand)
        elif "t_chips" in cfg_obj:
            v1 = str(cfg_obj["t_chips"])
            hand = str(cfg_obj.get("type", "Pair"))
            v2 = HAND_EN.get(hand, hand)
        elif "Xmult" in cfg_obj and "type" in cfg_obj:
            v1 = str(cfg_obj["Xmult"])
            hand = str(cfg_obj.get("type", "Pair"))
            v2 = HAND_EN.get(hand, hand)
        elif isinstance(ex, dict):
            if "s_mult" in ex:
                v1 = str(ex["s_mult"])
                v2 = SUIT_EN.get(str(ex.get("suit", "Hearts")), "Hearts")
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
                every = int(ex["every"])
                v1, v2, v3 = str(ex["Xmult"]), str(every + 1), str(every)
            elif "Xmult" in ex:
                v1 = str(ex["Xmult"])
            elif "xmult" in ex:
                disc = str(ex.get("discards", 23))
                v1, v2, v3, v4 = str(ex["xmult"]), disc, disc, "1"
            elif "chips" in ex and "chip_mod" in ex:
                if item_key == "j_castle":
                    v1, v2, v3 = str(ex["chip_mod"]), SUIT_EN["Spades"], str(ex["chips"])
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
                v1 = str(ex["dollars"])
                v2 = HAND_EN.get(str(ex["poker_hand"]), "High Card")
            elif "mult" in ex and "dollars" in ex:
                v1, v2, v3 = str(ex["mult"]), str(ex["dollars"]), "0"
            elif "hand_add" in ex:
                v1, v2, v3 = str(ex["hand_add"]), str(ex["discard_sub"]), "0"
            elif "poker_hand" in ex:
                v1 = HAND_EN.get(str(ex["poker_hand"]), "Straight Flush")
        elif ex is not None:
            if item_key in ("j_8_ball", "j_space", "j_business", "j_hallucination"):
                v1, v2 = "1", str(ex)
            elif item_key == "j_blackboard":
                v1, v2, v3 = str(ex), SUIT_EN["Spades"], SUIT_EN["Clubs"]
            elif item_key == "j_trousers":
                v1, v2, v3 = str(ex), HAND_EN["Two Pair"], "0"
            elif item_key == "j_ancient":
                v1, v2 = str(ex), SUIT_EN["Spades"]
            elif item_key == "j_mail":
                v1, v2 = str(ex), "Ace"
            elif item_key == "j_idol":
                v1, v2, v3 = str(ex), "Ace", SUIT_EN["Spades"]
            elif item_key == "j_ramen":
                v1, v2 = str(cfg_obj.get("Xmult", 2)), str(ex)
            elif item_key == "j_popcorn":
                v1, v2 = str(cfg_obj.get("mult", 20)), str(ex)
            elif item_key in (
                "j_constellation",
                "j_vampire",
                "j_hologram",
                "j_obelisk",
                "j_lucky_cat",
                "j_glass",
                "j_campfire",
                "j_throwback",
                "j_hit_the_road",
                "j_madness",
                "j_steel_joker",
                "j_caino",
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
            mod_c = str(cfg_obj.get("mod_conv", ""))
            if mod_c in ENH_EN:
                v2 = ENH_EN[mod_c]
            elif "suit_conv" in cfg_obj:
                suit_conv = str(cfg_obj["suit_conv"])
                v2 = SUIT_EN.get(suit_conv, suit_conv)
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
            v1, v2 = "Crystal Ball", "The Fool"
        elif item_key == "b_nebula":
            v1, v2 = "Telescope", "-1"
        elif item_key == "b_anaglyph":
            v1 = "Double Tag"
    elif c_set_type == "Booster":
        v1 = str(cfg_obj.get("choose", 1))
        v2 = str(cfg_obj.get("extra", 3))
    elif c_set_type == "Tag":
        if item_key == "tag_orbital":
            v1, v2 = "Poker Hand", "3"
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
        else:
            v1, v2 = "1", "0"
    elif c_set_type == "Blind":
        v1 = "Most played hand"
    return {"1": v1, "2": v2, "3": v3, "4": v4}


def apply_vars(lines_list: tuple[str, ...] | list[str], vmap: dict[str, str]) -> list[str]:
    """Replace ``#1#..#4#`` tokens in localization lines."""
    out_l: list[str] = []
    for ln in lines_list:
        s = ln
        for pk, pv in vmap.items():
            s = s.replace(f"#{pk}#", pv)
        s = re.sub(r"#\d+#", "1", s)
        if s:
            out_l.append(s)
    return out_l


def _parse_config_block(props: str) -> dict[str, Any]:
    cfg: dict[str, Any] = {}
    cfg_m = re.search(r"config\s*=\s*\{(.*)\}", props)
    if not cfg_m:
        return cfg
    cbody = cfg_m.group(1)
    extra_m = re.search(r"extra\s*=\s*\{([^}]*)\}", cbody)
    if extra_m:
        extra_dict: dict[str, int | float | str] = {}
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
    return cfg


def generate_balatro_data_js(archive: BalatroArchive, dst_js_path: str | Path) -> None:
    """Parse ``localization/en-us.lua`` and ``game.lua`` into English-only ``balatro_data.js``."""
    en_text = archive.read_text("localization/en-us.lua")
    game_lua = archive.read_text("game.lua")

    centers_m = re.search(r"self\.P_CENTERS\s*=\s*\{(.*?)self\.P_CENTER_POOLS", game_lua, re.S)
    if centers_m is None:
        raise ValueError("Could not find self.P_CENTERS block in game.lua")
    centers_block = centers_m.group(1)

    blinds_m = re.search(r"self\.P_BLINDS\s*=\s*\{(.*?)self\.b_undiscovered", game_lua, re.S)
    if blinds_m is None:
        raise ValueError("Could not find self.P_BLINDS block in game.lua")
    blinds_block = blinds_m.group(1)

    en_loc = parse_lua_loc_content(en_text)
    en_unlock = parse_unlock_map(en_text)
    en_ch_names, en_ch_rules = parse_challenge_loc(en_text)

    jokers_list: list[dict[str, Any]] = []
    tarots_list: list[dict[str, Any]] = []
    planets_list: list[dict[str, Any]] = []
    spectrals_list: list[dict[str, Any]] = []
    vouchers_list: list[dict[str, Any]] = []
    decks_list: list[dict[str, Any]] = []
    boosters_list: list[dict[str, Any]] = []

    for line in centers_block.splitlines():
        m = re.match(r"^([a-z0-9_]+)\s*=\s*\{(.*)\},?$", line.strip())
        if not m:
            continue
        key = m.group(1)
        props = m.group(2)

        set_m = re.search(r'set\s*=\s*[\'"]([^\'"]+)[\'"]', props)
        if not set_m:
            continue
        c_set = set_m.group(1)

        name_m = re.search(r'name\s*=\s*[\'"]([^\'"]+)[\'"]', props)
        fallback_name = name_m.group(1) if name_m else key

        order_m = re.search(r"order\s*=\s*(\d+)", props)
        order = int(order_m.group(1)) if order_m else 999

        cost_m = re.search(r"cost\s*=\s*(\d+)", props)
        cost = int(cost_m.group(1)) if cost_m else 4

        rarity_m = re.search(r"rarity\s*=\s*(\d+)", props)
        rarity = int(rarity_m.group(1)) if rarity_m else 1

        pos_m = re.search(r"pos\s*=\s*\{\s*x\s*=\s*(\d+)\s*,\s*y\s*=\s*(\d+)\s*\}", props)
        pos_x = int(pos_m.group(1)) if pos_m else 0
        pos_y = int(pos_m.group(2)) if pos_m else 0

        cfg = _parse_config_block(props)

        if c_set == "Joker":
            packed_idx = (pos_y - 1 if pos_y > 9 else pos_y) * 10 + pos_x
            jokers_list.append(
                {
                    "id": key,
                    "order": order,
                    "name": fallback_name,
                    "desc": [fallback_name],
                    "rarity": rarity,
                    "cost": cost,
                    "sheet": 0,
                    "gx": packed_idx % 15,
                    "gy": packed_idx // 15,
                    "config": cfg,
                }
            )
        elif c_set == "Tarot":
            tarots_list.append(
                {
                    "id": key,
                    "order": order,
                    "name": fallback_name,
                    "desc": [fallback_name],
                    "cost": cost,
                    "gx": pos_x,
                    "gy": pos_y,
                    "config": cfg,
                }
            )
        elif c_set == "Planet":
            ht = str(cfg.get("hand_type", "Pair"))
            planets_list.append(
                {
                    "id": key,
                    "order": order,
                    "name": fallback_name,
                    "hand_type": ht,
                    "desc": [f"(lvl.1) Level up {ht}", "Increases base Chips and Mult"],
                    "cost": cost,
                    "gx": pos_x,
                    "gy": pos_y,
                }
            )
        elif c_set == "Spectral":
            spectrals_list.append(
                {
                    "id": key,
                    "order": order,
                    "name": fallback_name,
                    "desc": [fallback_name],
                    "cost": cost,
                    "gx": pos_x,
                    "gy": pos_y,
                    "hidden": key in ("c_soul", "c_black_hole"),
                    "config": cfg,
                }
            )
        elif c_set == "Voucher":
            vouchers_list.append(
                {
                    "id": key,
                    "order": order,
                    "name": fallback_name,
                    "desc": [fallback_name],
                    "cost": cost,
                    "gx": pos_x,
                    "gy": pos_y,
                    "config": cfg,
                }
            )
        elif c_set == "Back":
            if key == "b_challenge":
                continue
            decks_list.append(
                {
                    "id": key,
                    "order": order,
                    "name": fallback_name,
                    "desc": [fallback_name],
                    "gx": pos_x,
                    "gy": pos_y,
                    "back_gx": pos_x,
                    "back_gy": pos_y,
                    "config": cfg,
                }
            )
        elif c_set == "Booster":
            if key == "p_undiscovered":
                continue
            loc_key = re.sub(r"_\d+$", "", key)
            boosters_list.append(
                {
                    "id": key,
                    "loc_key": loc_key,
                    "order": order,
                    "name": fallback_name,
                    "desc": [fallback_name],
                    "cost": cost,
                    "gx": pos_x,
                    "gy": pos_y,
                    "config": cfg,
                }
            )

    for arr in (
        jokers_list,
        tarots_list,
        planets_list,
        spectrals_list,
        vouchers_list,
        decks_list,
        boosters_list,
    ):
        arr.sort(key=lambda x: int(x["order"]))

    tags_list: list[dict[str, Any]] = []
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
            tags_list.append(
                {
                    "id": tkey,
                    "order": int(om.group(1)) if om else 99,
                    "name": nm.group(1) if nm else tkey,
                    "desc": [nm.group(1) if nm else tkey],
                    "gx": int(pm.group(1)) if pm else 0,
                    "gy": int(pm.group(2)) if pm else 0,
                    "config": {},
                }
            )
        tags_list.sort(key=lambda x: int(x["order"]))

    stakes_list: list[dict[str, Any]] = []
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
            stakes_list.append(
                {
                    "id": skey,
                    "level": int(om.group(1)) if om else 1,
                    "name": nm.group(1) if nm else skey,
                    "desc": [nm.group(1) if nm else skey],
                    "gx": int(pm.group(1)) if pm else 0,
                    "gy": int(pm.group(2)) if pm else 0,
                    "config": {},
                }
            )
        stakes_list.sort(key=lambda x: int(x["level"]))

    blinds_list: list[dict[str, Any]] = []
    for line in blinds_block.splitlines():
        m = re.match(r"^([a-z0-9_]+)\s*=\s*\{(.*)\},?$", line.strip())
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
        suit_debuff: str | None = None
        sd_m = re.search(r"suit\s*=\s*'([^']+)'", props)
        if sd_m:
            suit_debuff = sd_m.group(1)
        blinds_list.append(
            {
                "id": key,
                "name": en_name,
                "desc": [],
                "dollars": dollars,
                "mult": mult,
                "gx": gx,
                "gy": gy,
                "is_boss": key not in ("bl_small", "bl_big"),
                "showdown": "showdown = true" in props,
                "suit_debuff": suit_debuff,
                "face_debuff": "is_face" in props,
            }
        )

    poker_hands_data: list[dict[str, Any]] = [
        {
            "id": ph.id,
            "name": ph.id,
            "chips": ph.chips,
            "mult": ph.mult,
            "l_chips": ph.l_chips,
            "l_mult": ph.l_mult,
        }
        for ph in POKER_HAND_DEFS
    ]
    poker_hands_by_id: dict[str, dict[str, Any]] = {h["id"]: h for h in poker_hands_data}

    unlock_cond_map: dict[str, str] = {}
    for line in centers_block.splitlines():
        m_uc = re.match(
            r"^([jv]_[a-z0-9_]+)\s*=.*unlock_condition\s*=\s*(\{.*?\})\s*[},]",
            line.strip(),
        )
        if m_uc:
            unlock_cond_map[m_uc.group(1)] = m_uc.group(2)

    sections: list[tuple[str, list[dict[str, Any]], str]] = [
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

    out_parts: list[str] = []
    for var_name, arr, sec_type in sections:
        for item in arr:
            item_id = str(item.get("id", ""))
            loc_id = str(item.get("loc_key", item_id))
            if var_name == "POKER_HANDS":
                continue
            if var_name in ("JOKERS", "VOUCHERS") and item_id in en_unlock:
                uc_str = unlock_cond_map.get(item_id, "")
                item["unlock"] = resolve_unlock_vars(en_unlock[item_id], uc_str)
            if item_id in ENGLISH_OVERRIDES:
                ov_name, ov_desc = ENGLISH_OVERRIDES[item_id]
                item["name"] = ov_name
                item["desc"] = list(ov_desc)
                continue
            if var_name == "PLANETS":
                ht = str(item.get("hand_type", "Pair"))
                ph = poker_hands_by_id.get(ht, {"name": ht, "l_mult": 1, "l_chips": 10})
                if item_id in en_loc and en_loc[item_id].name:
                    item["name"] = en_loc[item_id].name
                item["desc"] = [
                    f"(lvl.1) Level up {ph['name']}",
                    f"+{ph['l_mult']} Mult and +{ph['l_chips']} Chips",
                ]
                continue

            cfg_item_raw = item.get("config", {})
            cfg_item: dict[str, Any] = cfg_item_raw if isinstance(cfg_item_raw, dict) else {}
            var_map = resolve_vars(sec_type, cfg_item, item_id)
            if loc_id in en_loc:
                entry = en_loc[loc_id]
                if entry.name:
                    item["name"] = entry.name
                if entry.text:
                    resolved = apply_vars(entry.text, var_map)
                    if resolved:
                        item["desc"] = resolved
        if len(arr) >= 20:
            compact = json.dumps(arr, separators=(",", ":"), ensure_ascii=False)
            out_parts.append(
                f"export const {var_name} = JSON.parse({json.dumps(compact, ensure_ascii=False)});"
            )
        else:
            out_parts.append(
                f"export const {var_name} = {json.dumps(arr, indent=2, ensure_ascii=False)};"
            )

    challenges_out = [{"id": cid, "name": en_ch_names.get(cid, cid)} for cid in CHALLENGE_IDS]
    out_parts.append(
        f"export const CHALLENGES = {json.dumps(challenges_out, indent=2, ensure_ascii=False)};"
    )

    challenge_rules_out: dict[str, list[str]] = {
        rk: en_ch_rules[rk] for rk in sorted(en_ch_rules.keys())
    }
    rules_json = json.dumps(challenge_rules_out, indent=2, ensure_ascii=False)
    out_parts.append(f"export const CHALLENGE_RULES = {rules_json};")

    enhancements_obj: dict[str, dict[str, Any]] = {
        eid: {
            "id": eid,
            "name": ENH_EN[eid],
            "gx": gx,
            "gy": gy,
        }
        for eid, (gx, gy) in ENHANCEMENT_COORDS.items()
    }
    enh_json = json.dumps(enhancements_obj, indent=2, ensure_ascii=False)
    out_parts.append(f"export const ENHANCEMENTS = {enh_json};")

    Path(dst_js_path).write_text("\n".join(out_parts) + "\n", encoding="utf-8", newline="\n")


def save_paletted_png(rgba_img: Image.Image, dst_path: str | Path) -> None:
    """Save an RGBA image as a 256-entry indexed PNG (``GS_PSM_T8``) preserving soft alpha.

    AthenaEnv's ``athena_load_png`` requires a full 256-entry ``PLTE`` (768 bytes)
    and ``tRNS`` (256 bytes); ``save_indexed(..., size=256)`` writes both chunks
    verbatim without stripping trailing opaque entries.
    """
    arr: npt.NDArray[np.uint8] = np.array(rgba_img.convert("RGBA"), dtype=np.uint8)
    h, w, _ = arr.shape
    alpha = arr[:, :, 3]
    transparent_mask = alpha < 8
    arr_clean = arr.copy()
    arr_clean[transparent_mask] = [0, 0, 0, 0]

    palette: list[tuple[int, int, int]] = [(0, 0, 0)] * 256
    trns = bytearray(256)
    out_idx: npt.NDArray[np.uint8] = np.zeros((h, w), dtype=np.uint8)

    non_trans = arr_clean[~transparent_mask]
    if len(non_trans) > 0:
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
                iv = int(val)
                palette[ci] = (iv & 0xFF, (iv >> 8) & 0xFF, (iv >> 16) & 0xFF)
                trns[ci] = (iv >> 24) & 0xFF
            out_idx[~transparent_mask] = (inv + 1).astype(np.uint8)
        else:
            n_px = len(non_trans)
            strip = Image.fromarray(non_trans.reshape(1, n_px, 4), "RGBA")
            q_strip = strip.quantize(
                colors=255,
                method=Image.Quantize.FASTOCTREE,
                dither=Image.Dither.NONE,
            )
            q_pal = q_strip.getpalette("RGBA") or []
            n_pal = min(255, len(q_pal) // 4)
            for k in range(n_pal):
                ci = k + 1
                palette[ci] = (q_pal[k * 4], q_pal[k * 4 + 1], q_pal[k * 4 + 2])
                trns[ci] = q_pal[k * 4 + 3]
            q_idx = np.frombuffer(q_strip.tobytes(), dtype=np.uint8)
            out_idx[~transparent_mask] = np.minimum(255, q_idx + 1).astype(np.uint8)

    idx_img = Image.fromarray(out_idx, mode="P")
    save_indexed(idx_img, palette, Path(dst_path), transparency=bytes(trns), size=256)


def sharpen_card_tile(
    tile_rgba: Image.Image,
    tw: int,
    th: int,
    preserve_alpha: bool = False,
) -> Image.Image:
    """Resize and unsharp-mask a sprite tile while optionally preserving soft alpha."""
    resized = tile_rgba.resize((tw, th), Image.Resampling.BILINEAR)
    r, g, b, a = resized.split()
    rgb = Image.merge("RGB", (r, g, b)).filter(
        ImageFilter.UnsharpMask(radius=0.65, percent=145, threshold=2)
    )
    r2, g2, b2 = rgb.split()
    a_raw = np.array(a)
    if preserve_alpha and np.any((a_raw > 16) & (a_raw < 235)):
        a_arr = np.where(a_raw < 12, 0, a_raw).astype(np.uint8)
    else:
        a_arr = np.where(a_raw >= 96, 255, 0).astype(np.uint8)
    return Image.merge("RGBA", (r2, g2, b2, Image.fromarray(a_arr)))


def save_resized_grid(
    src_img: Image.Image,
    cols: int,
    rows: int,
    dst_path: str | Path,
    tw: int,
    th: int,
    sharpen: bool = False,
    preserve_alpha: bool = False,
    paletted: bool = True,
) -> None:
    """Resize a uniform sprite sheet grid and save as indexed or RGBA PNG."""
    dst = Path(dst_path)
    if not sharpen:
        resized = src_img.resize((cols * tw, rows * th), Image.Resampling.NEAREST)
        if paletted:
            save_paletted_png(resized, dst)
        else:
            resized.save(dst)
        return
    src_tw = src_img.width // cols
    src_th = src_img.height // rows
    dst_img = Image.new("RGBA", (cols * tw, rows * th), (0, 0, 0, 0))
    for ry in range(rows):
        for cx in range(cols):
            tile = src_img.crop((cx * src_tw, ry * src_th, (cx + 1) * src_tw, (ry + 1) * src_th))
            dst_img.paste(
                sharpen_card_tile(tile, tw, th, preserve_alpha=preserve_alpha),
                (cx * tw, ry * th),
            )
    if paletted:
        save_paletted_png(dst_img, dst)
    else:
        dst_img.save(dst)


def render_balatro_shader_quadrant(
    size: int,
    c1: tuple[int, int, int],
    c2: tuple[int, int, int],
    c3: tuple[int, int, int],
    contrast: float,
    spin_amount: float,
    time_val: float,
    spin_time_val: float,
) -> Image.Image:
    """Render one pre-baked background swirl quadrant matching Balatro's shader."""
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    diag = float(np.hypot(size, size))
    uv_x = (xx - 0.5 * size) / diag
    uv_y = (yy - 0.5 * size) / diag
    uv_len = np.hypot(uv_x, uv_y)
    speed = (spin_time_val * 0.5 * 0.2) + 302.2
    new_angle = (
        np.arctan2(uv_y, uv_x) + speed - 0.5 * 20.0 * (spin_amount * uv_len + (1.0 - spin_amount))
    )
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


def build_textures(archive: BalatroArchive, tex_out_dir: str | Path) -> None:
    """Convert Balatro sprite atlases into PS2 GS T8 indexed PNG sheets."""
    out_dir = Path(tex_out_dir)
    tile_w, tile_h = 36, 48
    joker_w, joker_h = 34, 50
    shop_w, shop_h = 38, 52
    tarot_w, tarot_h = 32, 42
    deck_w, deck_h = 50, 68
    blind_w = 44

    enh_src = archive.open_image("resources/textures/1x/Enhancers.png")
    deck_src = archive.open_image("resources/textures/1x/8BitDeck.png")
    deck_hc_src = (
        archive.open_image("resources/textures/1x/8BitDeck_opt2.png")
        if archive.exists("resources/textures/1x/8BitDeck_opt2.png")
        else deck_src
    )

    def build_deck_atlas_pair(src_img: Image.Image, out_0_name: str, out_1_name: str) -> None:
        def make_crisp_card_tile(col: int, row: int) -> Image.Image:
            tile = src_img.crop((col * 71, row * 95, (col + 1) * 71, (row + 1) * 95)).copy()
            arr = np.array(tile)
            tl = tile.crop((5, 6, 15, 26))
            br = tile.crop((56, 69, 66, 89))
            arr[6:26, 5:15] = [0, 0, 0, 0]
            arr[69:89, 56:66] = [0, 0, 0, 0]
            if col in (9, 10, 11):
                inner = tile.crop((17, 11, 54, 84)).resize((26, 52), Image.Resampling.NEAREST)
                card_img = Image.new("RGBA", (deck_w, deck_h), (0, 0, 0, 0))
                card_img.alpha_composite(inner, (12, 8))
            else:
                card_img = Image.fromarray(arr).resize((deck_w, deck_h), Image.Resampling.NEAREST)
            card_img.alpha_composite(tl, (2, 3))
            card_img.alpha_composite(br, (deck_w - 12, deck_h - 23))
            return card_img

        d0 = Image.new("RGBA", (7 * deck_w, 4 * deck_h), (0, 0, 0, 0))
        d1 = Image.new("RGBA", (7 * deck_w, 4 * deck_h), (0, 0, 0, 0))
        for r in range(4):
            for c in range(7):
                d0.paste(make_crisp_card_tile(c, r), (c * deck_w, r * deck_h))
            for c in range(7, 13):
                d1.paste(make_crisp_card_tile(c, r), ((c - 7) * deck_w, r * deck_h))

        back_coords = ((0, 0), (0, 2), (2, 2), (5, 0))
        for r_idx, (bx, by) in enumerate(back_coords):
            btile = enh_src.crop((bx * 71, by * 95, (bx + 1) * 71, (by + 1) * 95))
            d1.paste(sharpen_card_tile(btile, deck_w, deck_h), (6 * deck_w, r_idx * deck_h))

        save_paletted_png(d0, out_dir / out_0_name)
        save_paletted_png(d1, out_dir / out_1_name)

    build_deck_atlas_pair(deck_src, "deck_0.png", "deck_1.png")
    build_deck_atlas_pair(deck_hc_src, "deck_hc_0.png", "deck_hc_1.png")

    save_resized_grid(
        enh_src,
        7,
        5,
        out_dir / "enhancers.png",
        tile_w,
        tile_h,
        sharpen=True,
        preserve_alpha=True,
    )

    tarots_src = archive.open_image("resources/textures/1x/Tarots.png")
    tarots_img = Image.new("RGBA", (10 * tarot_w, 6 * tarot_h), (0, 0, 0, 0))
    for ry in range(6):
        for cx in range(10):
            tile = tarots_src.crop((cx * 71, ry * 95, (cx + 1) * 71, (ry + 1) * 95))
            sharpened = sharpen_card_tile(tile, tarot_w, tarot_h)
            tarots_img.paste(sharpened, (cx * tarot_w, ry * tarot_h))
    soul_crystal_src = enh_src.crop((0, 95, 71, 190))
    tarots_img.paste(
        sharpen_card_tile(soul_crystal_src, tarot_w, tarot_h),
        (9 * tarot_w, 5 * tarot_h),
    )
    save_paletted_png(tarots_img, out_dir / "tarots.png")

    save_resized_grid(
        archive.open_image("resources/textures/1x/Vouchers.png"),
        9,
        4,
        out_dir / "vouchers.png",
        shop_w,
        shop_h,
        sharpen=True,
    )
    save_resized_grid(
        archive.open_image("resources/textures/1x/boosters.png"),
        4,
        9,
        out_dir / "boosters.png",
        shop_w,
        shop_h,
        sharpen=True,
    )
    save_resized_grid(
        archive.open_image("resources/textures/1x/tags.png"),
        6,
        5,
        out_dir / "tags.png",
        34,
        34,
        sharpen=False,
    )
    save_resized_grid(
        archive.open_image("resources/textures/1x/stickers.png"),
        5,
        3,
        out_dir / "stickers.png",
        joker_w,
        joker_h,
        sharpen=True,
    )
    save_resized_grid(
        archive.open_image("resources/textures/1x/chips.png"),
        5,
        2,
        out_dir / "chips.png",
        32,
        32,
        sharpen=False,
    )

    jokers_src = archive.open_image("resources/textures/1x/Jokers.png")
    soul_overlays: dict[tuple[int, int], tuple[int, int]] = {
        (0, 0): (0, 9),
        (4, 12): (2, 9),
        (3, 8): (3, 9),
        (4, 8): (4, 9),
        (5, 8): (5, 9),
        (6, 8): (6, 9),
        (7, 8): (7, 9),
    }
    jokers_packed = Image.new("RGBA", (15 * joker_w, 10 * joker_h), (0, 0, 0, 0))
    for orig_y in range(16):
        if orig_y == 9:
            continue
        for orig_x in range(10):
            packed_idx = (orig_y - 1 if orig_y > 9 else orig_y) * 10 + orig_x
            if packed_idx >= 150:
                continue
            tile = jokers_src.crop(
                (orig_x * 71, orig_y * 95, (orig_x + 1) * 71, (orig_y + 1) * 95)
            ).copy()
            if (orig_x, orig_y) in soul_overlays:
                sx, sy = soul_overlays[(orig_x, orig_y)]
                soul_tile = jokers_src.crop((sx * 71, sy * 95, (sx + 1) * 71, (sy + 1) * 95))
                tile.alpha_composite(soul_tile, (0, 0))
            dst_col = packed_idx % 15
            dst_row = packed_idx // 15
            jokers_packed.paste(
                sharpen_card_tile(tile, joker_w, joker_h),
                (dst_col * joker_w, dst_row * joker_h),
            )
    save_paletted_png(jokers_packed, out_dir / "jokers.png")

    logo_img = archive.open_image("resources/textures/1x/balatro.png").resize(
        (260, 168), Image.Resampling.BILINEAR
    )
    save_paletted_png(logo_img, out_dir / "logo.png")

    blinds_src_2x = archive.open_image("resources/textures/2x/BlindChips.png")
    blinds_dst = Image.new("RGBA", (8 * blind_w, 4 * blind_w), (0, 0, 0, 0))
    for row in range(31):
        tile = blinds_src_2x.crop((0, row * 68, 68, (row + 1) * 68))
        resized = tile.resize((blind_w, blind_w), Image.Resampling.LANCZOS)
        r, g, b, a = resized.split()
        rgb = Image.merge("RGB", (r, g, b)).filter(
            ImageFilter.UnsharpMask(radius=0.7, percent=150, threshold=2)
        )
        r2, g2, b2 = rgb.split()
        a_arr = np.where(np.array(a) >= 90, 255, 0).astype(np.uint8)
        sharp_blind = Image.merge("RGBA", (r2, g2, b2, Image.fromarray(a_arr)))
        blinds_dst.paste(sharp_blind, ((row % 8) * blind_w, (row // 8) * blind_w))

    chips_2x = archive.open_image("resources/textures/2x/chips.png")
    chip_tile = chips_2x.crop((0, 0, 58, 58)).resize((blind_w, blind_w), Image.Resampling.LANCZOS)
    cr, cg, cb, ca = chip_tile.split()
    crgb = Image.merge("RGB", (cr, cg, cb)).filter(
        ImageFilter.UnsharpMask(radius=0.7, percent=140, threshold=2)
    )
    cr2, cg2, cb2 = crgb.split()
    ca_arr = np.where(np.array(ca) >= 90, 255, 0).astype(np.uint8)
    blinds_dst.paste(
        Image.merge("RGBA", (cr2, cg2, cb2, Image.fromarray(ca_arr))),
        (7 * blind_w, 3 * blind_w),
    )
    save_paletted_png(blinds_dst, out_dir / "blinds.png")

    bg_atlas = Image.new("RGBA", (256, 256), (0, 0, 0, 255))
    q_title = render_balatro_shader_quadrant(
        128, (254, 95, 85), (0, 157, 255), (22, 30, 38), 2.1, 0.55, 14.2, 18.5
    )
    q_felt = render_balatro_shader_quadrant(
        128, (66, 146, 110), (38, 92, 68), (19, 48, 36), 1.95, 0.35, 21.6, 11.0
    )
    q_boss = render_balatro_shader_quadrant(
        128, (175, 50, 64), (82, 28, 58), (26, 12, 24), 2.10, 0.62, 31.4, 24.0
    )
    q_shop = render_balatro_shader_quadrant(
        128, (54, 118, 98), (30, 68, 60), (16, 36, 34), 1.95, 0.35, 9.8, 15.0
    )
    bg_atlas.paste(q_title, (0, 0))
    bg_atlas.paste(q_felt, (128, 0))
    bg_atlas.paste(q_boss, (0, 128))
    bg_atlas.paste(q_shop, (128, 128))
    save_paletted_png(bg_atlas, out_dir / "bg_swirl.png")


def encode_pcm_to_adp(
    pcm: npt.NDArray[np.int32],
    sr: int,
    adp_path: str | Path,
    loop: bool = False,
) -> None:
    """Encode signed 16-bit mono PCM samples into PS2 SPU2 ADPCM (``.adp``)."""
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
    Path(adp_path).write_bytes(header + bytes(blocks))


@contextlib.contextmanager
def _scratch_session(repo_dir: Path = REPO_PATH) -> Iterator[Path]:
    try:
        cfg = load_config(start=repo_dir)
        with cfg.session() as run_dir:
            yield run_dir
        return
    except (ConfigError, OSError):
        pass
    with tempfile.TemporaryDirectory(prefix="balatro-ps2-") as td:
        yield Path(td)


def encode_ps2_adpcm_bytes(
    ogg_bytes: bytes,
    adp_path: str | Path,
    sample_rate: int = 22050,
    max_sec: int | None = None,
    loop: bool = False,
    volume: float = 0.65,
    *,
    scratch_dir: Path | None = None,
    timeout: float = DEFAULT_FFMPEG_TIMEOUT_S,
) -> None:
    """Transcode Ogg Vorbis bytes via ``ffmpeg`` into a PS2 ``.adp`` stream."""
    with contextlib.ExitStack() as stack:
        work_dir = (
            scratch_dir
            if scratch_dir is not None
            else stack.enter_context(_scratch_session(REPO_PATH))
        )
        token = uuid.uuid4().hex
        tmp_ogg = work_dir / f"{token}.ogg"
        tmp_wav = work_dir / f"{token}.wav"
        try:
            tmp_ogg.write_bytes(ogg_bytes)
            cmd: list[str] = ["ffmpeg", "-y", "-i", str(tmp_ogg)]
            if max_sec is not None:
                cmd.extend(["-t", str(max_sec)])
            cmd.extend(
                [
                    "-acodec",
                    "pcm_s16le",
                    "-ar",
                    str(sample_rate),
                    "-ac",
                    "1",
                    "-af",
                    f"volume={volume}",
                    str(tmp_wav),
                ]
            )
            result = run_subprocess(cmd, timeout=timeout, no_window=True, check=False)
            result.check_returncode(tail=2000)
            with wave.open(str(tmp_wav), "rb") as w:
                sr = w.getframerate()
                raw = w.readframes(w.getnframes())
        finally:
            tmp_ogg.unlink(missing_ok=True)
            tmp_wav.unlink(missing_ok=True)

    pcm = np.frombuffer(raw, dtype=np.int16).astype(np.int32)
    if loop and len(pcm) > sr:
        fade_len = min(sr // 4, len(pcm) // 8)
        fade_in = np.linspace(0.0, 1.0, fade_len)
        fade_out = np.linspace(1.0, 0.0, fade_len)
        pcm[:fade_len] = np.round(pcm[:fade_len] * fade_in).astype(np.int32)
        pcm[-fade_len:] = np.round(pcm[-fade_len:] * fade_out).astype(np.int32)
    encode_pcm_to_adp(pcm, sr, adp_path, loop=loop)


def build_sounds(
    archive: BalatroArchive,
    snd_out_dir: str | Path,
    *,
    timeout: float = DEFAULT_FFMPEG_TIMEOUT_S,
) -> None:
    """Convert all active SFX and music streams used by ``src/ui/renderer.js``."""
    out_dir = Path(snd_out_dir)
    with _scratch_session(REPO_PATH) as work_dir:
        for sfx in SFX_NAMES:
            rel = f"resources/sounds/{sfx}.ogg"
            if archive.exists(rel):
                encode_ps2_adpcm_bytes(
                    archive.read_bytes(rel),
                    out_dir / f"{sfx}.adp",
                    sample_rate=16000,
                    loop=False,
                    volume=0.65,
                    scratch_dir=work_dir,
                    timeout=timeout,
                )
        encode_ps2_adpcm_bytes(
            archive.read_bytes("resources/sounds/music1.ogg"),
            out_dir / "music1.adp",
            sample_rate=12000,
            max_sec=64,
            loop=True,
            volume=0.48,
            scratch_dir=work_dir,
            timeout=timeout,
        )
        encode_ps2_adpcm_bytes(
            archive.read_bytes("resources/sounds/music4.ogg"),
            out_dir / "music4.adp",
            sample_rate=12000,
            max_sec=52,
            loop=True,
            volume=0.48,
            scratch_dir=work_dir,
            timeout=timeout,
        )
    encode_pcm_to_adp(
        np.zeros(28 * 4, dtype=np.int32),
        12000,
        out_dir / "silence.adp",
        loop=False,
    )


def normalize_elf_name(name: str) -> str:
    """Normalize a PS2 boot ELF filename to uppercase root form (e.g. ``BLTR_001.00``)."""
    cleaned = name.strip()
    if cleaned.lower().startswith("cdrom0:\\") or cleaned.lower().startswith("cdrom0:/"):
        cleaned = cleaned[8:]
    if cleaned.endswith(";1"):
        cleaned = cleaned[:-2]
    cleaned = cleaned.upper()
    if not cleaned or any(ch in cleaned for ch in ("/", "\\", ";", " ")):
        raise ValueError(f"Invalid PS2 root ELF filename: {name!r}")
    return cleaned


def resolve_boot_elf_name(runtime_dir: Path, elf_name_override: str | None = None) -> str:
    """Resolve the PS2 boot ELF filename from ``--elf-name`` or ``runtime/SYSTEM.CNF``."""
    if elf_name_override is not None:
        return normalize_elf_name(elf_name_override)
    cnf_path = runtime_dir / "SYSTEM.CNF"
    cnf = parse_system_cnf(cnf_path.read_bytes())
    boot2_values = cnf.values("BOOT2")
    if len(boot2_values) != 1:
        raise ValueError(
            f"{cnf_path} must define exactly one BOOT2 line (found {len(boot2_values)})"
        )
    return boot_elf_name(boot2_values[0])


def render_system_cnf(template_bytes: bytes, elf_name: str) -> bytes:
    """Render ``SYSTEM.CNF`` pointing ``BOOT2`` to ``cdrom0:\\{elf_name};1``."""
    norm_elf = normalize_elf_name(elf_name)
    lines = template_bytes.decode("latin-1").replace("\r\n", "\n").replace("\r", "\n").splitlines()
    out_lines: list[str] = []
    replaced = False
    for line in lines:
        if re.match(r"^\s*BOOT2\s*=", line, re.IGNORECASE):
            out_lines.append(f"BOOT2 = cdrom0:\\{norm_elf};1")
            replaced = True
        elif line.strip():
            out_lines.append(line.strip())
    if not replaced:
        out_lines.insert(0, f"BOOT2 = cdrom0:\\{norm_elf};1")
    return ("\n".join(out_lines) + "\n").encode("latin-1")


def create_ps2_iso(disc_dir: str | Path, iso_path: str | Path) -> None:
    """Master a PlayStation 2 ISO-9660 image from ``disc_dir``."""
    disc_root = Path(disc_dir)
    out_iso = Path(iso_path)
    out_iso.parent.mkdir(parents=True, exist_ok=True)

    iso = pycdlib.PyCdlib()
    iso.new(
        interchange_level=3,
        joliet=3,
        rock_ridge="1.09",
        vol_ident="BALATRO_PS2",
        sys_ident="PLAYSTATION",
    )
    sub_dirs = ("fonts", "sounds", "textures")
    for rel_dir in sub_dirs:
        if (disc_root / rel_dir).is_dir():
            iso.add_directory(
                iso_path="/" + rel_dir.upper(),
                rr_name=rel_dir,
                joliet_path="/" + rel_dir,
            )

    with contextlib.ExitStack() as stack:
        for fpath in sorted(disc_root.iterdir()):
            if fpath.is_file():
                fh = stack.enter_context(fpath.open("rb"))
                iso.add_fp(
                    fh,
                    fpath.stat().st_size,
                    iso_path="/" + fpath.name.upper() + ";1",
                    rr_name=fpath.name,
                    joliet_path="/" + fpath.name,
                )
        for rel_dir in sub_dirs:
            sub_path = disc_root / rel_dir
            if not sub_path.is_dir():
                continue
            for fpath in sorted(sub_path.iterdir()):
                if fpath.is_file():
                    fh = stack.enter_context(fpath.open("rb"))
                    iso.add_fp(
                        fh,
                        fpath.stat().st_size,
                        iso_path="/" + rel_dir.upper() + "/" + fpath.name.upper() + ";1",
                        rr_name=fpath.name,
                        joliet_path="/" + rel_dir + "/" + fpath.name,
                    )
        iso.write(str(out_iso))
        iso.close()


def verify_ps2_iso(iso_path: Path, expected_serial: str | None = None) -> Ps2Boot:
    """Validate ISO-9660 structure and PS2 boot metadata using ``uppercut-iso9660``."""
    with IsoImage(iso_path, strict=True) as disc:
        return find_ps2_boot(disc, check_elf=True, expected_serial=expected_serial)


def _apply_ps2_logo(
    iso_path: Path,
    elf_name: str,
    *,
    inject_logo: bool | None,
    logo_path: Path | None,
) -> str:
    if inject_logo is False:
        return "skipped (--no-logo)"

    serial = serial_from_elf_name(elf_name)
    explicit = inject_logo is True or logo_path is not None
    candidate = logo_path if logo_path is not None else default_logo_path()

    if explicit:
        logo_bytes = load_logo(candidate)
        injected_serial = inject_ps2_logo(iso_path, logo_bytes)
        report = check_ps2_logo(iso_path)
        return f"injected ({injected_serial}, sha256={report.sha256[:12]})"

    if candidate.is_file() and serial is not None:
        logo_bytes = load_logo(candidate)
        injected_serial = inject_ps2_logo(iso_path, logo_bytes)
        report = check_ps2_logo(iso_path)
        return f"injected ({injected_serial}, sha256={report.sha256[:12]})"

    return f"skipped (no local logo at {candidate})"


def build_iso(options: BuildOptions) -> IsoBuildSummary:
    """Run the full Balatro-PS2 disc staging, asset build, mastering, and verification."""
    disc_dir = options.disc_dir
    if disc_dir.exists():
        shutil.rmtree(disc_dir)
    for sub in ("fonts", "sounds", "textures"):
        (disc_dir / sub).mkdir(parents=True, exist_ok=True)

    elf_name = resolve_boot_elf_name(options.runtime_dir, options.elf_name)
    shutil.copy2(options.runtime_dir / "athena.elf", disc_dir / elf_name)
    shutil.copy2(options.runtime_dir / "athena.ini", disc_dir / "athena.ini")
    system_cnf_bytes = render_system_cnf(
        (options.runtime_dir / "SYSTEM.CNF").read_bytes(),
        elf_name,
    )
    (disc_dir / "SYSTEM.CNF").write_bytes(system_cnf_bytes)
    shutil.copy2(
        options.runtime_dir / "pads_sheet.png",
        disc_dir / "textures" / "pads_sheet.png",
    )
    shutil.copy2(options.src_js_dir / "main.js", disc_dir / "main.js")

    print(f"[1/5] Opening Balatro source: {options.source}")
    with BalatroArchive(options.source) as archive:
        (disc_dir / "fonts" / "m6x11plus.ttf").write_bytes(
            archive.read_bytes("resources/fonts/m6x11plus.ttf")
        )

        print("[2/5] Parsing game.lua and localization/en-us.lua...")
        generate_balatro_data_js(archive, disc_dir / "balatro_data.js")

        print("[3/5] Building PS2 GS texture atlases and shader swirl...")
        build_textures(archive, disc_dir / "textures")

        print("[4/5] Encoding SPU2 hardware ADPCM audio streams...")
        build_sounds(archive, disc_dir / "sounds", timeout=options.ffmpeg_timeout)

    print(f"[5/5] Mastering PlayStation 2 ISO-9660 image: {options.output}")
    create_ps2_iso(disc_dir, options.output)

    expected_serial = serial_from_elf_name(elf_name)
    verified = False
    if options.verify:
        boot = verify_ps2_iso(options.output, expected_serial=expected_serial)
        verified = True
        print(
            f"Verified PS2 ISO: boot={boot.elf_name}, "
            f"serial={boot.serial or 'none'}, elf_bytes={boot.entry.size}"
        )

    logo_status = _apply_ps2_logo(
        options.output,
        elf_name,
        inject_logo=options.inject_logo,
        logo_path=options.logo_path,
    )
    print(f"PS2 disc logo: {logo_status}")

    iso_size = options.output.stat().st_size
    return IsoBuildSummary(
        iso_path=options.output,
        boot_elf=elf_name,
        serial=expected_serial,
        iso_size_bytes=iso_size,
        logo_status=logo_status,
        verified=verified,
    )


def build_arg_parser() -> argparse.ArgumentParser:
    """Create the CLI argument parser for ``tools/build_iso.py``."""
    parser = argparse.ArgumentParser(
        description=(
            "Build an English-only Balatro-PS2 ISO-9660 image from a user-owned copy of Balatro."
        ),
    )
    parser.add_argument(
        "source",
        nargs="?",
        default=None,
        help=(
            "Path to Balatro.exe, Balatro.love, or extracted Balatro directory "
            "(auto-discovered if omitted)."
        ),
    )
    parser.add_argument(
        "output",
        nargs="?",
        default=str(DEFAULT_ISO_OUT),
        help=f"Output ISO path (default: {DEFAULT_ISO_OUT}).",
    )
    parser.add_argument(
        "--elf-name",
        default=None,
        help=(
            "Override PS2 boot ELF name (default: BOOT2 from runtime/SYSTEM.CNF, e.g. BLTR_001.00)."
        ),
    )
    logo_group = parser.add_mutually_exclusive_group()
    logo_group.add_argument(
        "--inject-logo",
        action="store_true",
        help=(
            "Inject an encrypted PS2 boot logo into sectors 0-11 "
            "(requires --logo-path or PS2LOGO/default path)."
        ),
    )
    logo_group.add_argument(
        "--no-logo",
        action="store_true",
        help="Skip PS2 boot logo injection even if a local logo file exists.",
    )
    parser.add_argument(
        "--logo-path",
        type=Path,
        default=None,
        help="Path to a user-supplied raw PS2 logo file (384x64).",
    )
    parser.add_argument(
        "--no-verify",
        action="store_true",
        help="Skip strict ISO-9660 / PS2 boot verification after writing the ISO.",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    """CLI entrypoint for building the Balatro-PS2 ISO."""
    parser = build_arg_parser()
    args = parser.parse_args(argv)

    src_path = locate_balatro_source(args.source)
    if src_path is None:
        print("ERROR: Could not find Balatro.exe.")
        print("Place your legal copy of Balatro.exe in this folder or pass its path:")
        print(
            "  python tools/build_iso.py "
            '"C:\\Program Files (x86)\\Steam\\steamapps\\common\\Balatro\\Balatro.exe"'
        )
        return 1

    inject_flag: bool | None = None
    if args.inject_logo:
        inject_flag = True
    elif args.no_logo:
        inject_flag = False

    options = BuildOptions(
        source=src_path,
        output=Path(args.output),
        elf_name=args.elf_name,
        inject_logo=inject_flag,
        logo_path=args.logo_path,
        verify=not args.no_verify,
    )
    summary = build_iso(options)
    print(f"Done! Created {summary.iso_path} ({summary.iso_size_bytes // 1024} KB)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
