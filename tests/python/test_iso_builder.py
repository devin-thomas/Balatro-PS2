from __future__ import annotations

import hashlib
import json
import re
import struct
import subprocess
import sys
from pathlib import Path
from typing import Any

import numpy as np
import pytest
from PIL import Image
from uppercut_iso9660 import IsoImage, find_ps2_boot
from uppercut_ps2_disc_logo import LOGO_BYTES
from uppercut_ps2_disc_logo import check as check_ps2_logo
from uppercut_subprocess_runner import CommandError, RunResult

TOOLS_DIR = Path(__file__).resolve().parents[2] / "tools"
if str(TOOLS_DIR) not in sys.path:
    sys.path.insert(0, str(TOOLS_DIR))

import build_iso  # noqa: E402
import qa_pcsx2  # noqa: E402

SYNTHETIC_EN_US: str = """return {
    descriptions = {
        Joker = {
            j_synthetic = {
                name = "Test Joker",
                text = {
                    "{C:mult}+#1#{} Mult",
                },
                unlock = {
                    "Play {C:attention}#1#{} hands",
                },
            },
        },
        Tarot = {
            c_synthetic_tarot = {
                name = "Test Tarot",
                text = {
                    "Enhances {C:attention}#1#{} selected",
                    "cards into {C:attention}#2#s{}",
                },
            },
        },
        Planet = {
            c_synthetic_planet = {
                name = "Test Planet",
                text = {
                    "Levels up Pair",
                },
            },
        },
        Spectral = {
            c_synthetic_spectral = {
                name = "Test Spectral",
                text = {
                    "Adds {C:attention}#1#{} chips",
                },
            },
        },
        Voucher = {
            v_synthetic = {
                name = "Test Voucher",
                text = {
                    "+#1# hand size",
                },
                unlock = {
                    "Reach Ante {C:attention}#1#{}",
                },
            },
        },
        Back = {
            b_red = {
                name = "Red Deck",
                text = {
                    "+#1# discard every round",
                },
            },
        },
        Booster = {
            p_arcana_normal = {
                name = "Arcana Pack",
                text = {
                    "Choose {C:attention}#1#{} of up to {C:attention}#2#{} cards",
                },
            },
        },
        Tag = {
            tag_skip = {
                name = "Speed Tag",
                text = {
                    "Gives {C:money}$#1#{} per skipped blind",
                },
            },
        },
        Stake = {
            stake_white = {
                name = "White Stake",
                text = {
                    "Base Difficulty",
                },
            },
        },
        Blind = {
            bl_club = {
                name = "The Club",
                text = {
                    "All Club cards",
                    "are debuffed",
                },
            },
        },
    },
    misc = {
        challenge_names = {
            c_omelette_1 = "The Omelette",
        },
        v_text = {
            ch_c_no_shop_jokers = {
                "Jokers no longer appear in the shop",
            },
            ch_m_dollars = {
                "Start with $#1#",
            },
        },
    },
}
"""

SYNTHETIC_GAME_LUA: str = "\n".join(
    [
        "function Game:init_item_prototypes()",
        "    self.P_CENTERS = {",
        (
            '        j_synthetic = {order = 1, set = "Joker", name = "Test Joker", '
            "cost = 4, rarity = 1, pos = {x = 0, y = 0}, config = {mult = 4}, "
            "unlock_condition = {extra = 12}},"
        ),
        (
            '        c_synthetic_tarot = {order = 1, set = "Tarot", name = "Test Tarot", '
            'cost = 3, pos = {x = 0, y = 0}, config = {max_highlighted = 2, mod_conv = "m_glass"}},'
        ),
        (
            '        c_synthetic_planet = {order = 1, set = "Planet", name = "Test Planet", '
            'cost = 3, pos = {x = 0, y = 0}, config = {hand_type = "Pair"}},'
        ),
        (
            '        c_synthetic_spectral = {order = 1, set = "Spectral", name = "Test Spectral", '
            "cost = 4, pos = {x = 0, y = 0}, config = {extra = 5}},"
        ),
        (
            '        v_synthetic = {order = 1, set = "Voucher", name = "Test Voucher", '
            "cost = 10, pos = {x = 0, y = 0}, config = {extra = 1}, "
            "unlock_condition = {ante = 4}},"
        ),
        (
            '        b_red = {order = 1, set = "Back", name = "Red Deck", '
            "pos = {x = 0, y = 0}, config = {discards = 1}},"
        ),
        (
            '        p_arcana_normal_1 = {order = 1, set = "Booster", name = "Arcana Pack", '
            "cost = 4, pos = {x = 0, y = 0}, config = {choose = 1, extra = 3}},"
        ),
        "    }",
        "    self.P_CENTER_POOLS = {}",
        "    self.P_TAGS = {",
        '        tag_skip = {order = 1, name = "Speed Tag", pos = {x = 0, y = 0}},',
        "    }",
        "    self.P_SEALS = {}",
        "    self.P_STAKES = {",
        '        stake_white = {stake_level = 1, name = "White Stake", pos = {x = 0, y = 0}},',
        "    }",
        "    self.P_BLINDS = {",
        '        bl_small = {name = "Small Blind", dollars = 3, mult = 1, pos = {x = 0, y = 0}},',
        '        bl_big = {name = "Big Blind", dollars = 4, mult = 1.5, pos = {x = 0, y = 1}},',
        (
            '        bl_club = {name = "The Club", dollars = 5, mult = 2, '
            "pos = {x = 0, y = 2}, suit = 'Clubs'},"
        ),
        "    }",
        "    self.b_undiscovered = {}",
        "end",
        "",
    ]
)


def _parse_exported_js(js_text: str) -> dict[str, Any]:
    parsed: dict[str, Any] = {}
    for line in js_text.splitlines():
        if not line.startswith("export const "):
            continue
    pattern = re.compile(r"export const ([A-Z_]+) = (.*?);", re.S)
    for m in pattern.finditer(js_text):
        name = m.group(1)
        rhs = m.group(2).strip()
        if rhs.startswith("JSON.parse(") and rhs.endswith(")"):
            inner_json_str: str = json.loads(rhs[len("JSON.parse(") : -1])
            parsed[name] = json.loads(inner_json_str)
        else:
            parsed[name] = json.loads(rhs)
    return parsed


def _assert_no_forbidden_keys(obj: object) -> None:
    forbidden = {"name_en", "desc_en", "unlock_en", "en_name", "hand_pt", "pt"}
    if isinstance(obj, dict):
        overlap = forbidden.intersection(obj.keys())
        assert not overlap, f"Unexpected Portuguese/duplicate keys: {overlap}"
        for val in obj.values():
            _assert_no_forbidden_keys(val)
    elif isinstance(obj, list):
        for item in obj:
            _assert_no_forbidden_keys(item)


def _write_synthetic_balatro_dir(root: Path) -> Path:
    (root / "localization").mkdir(parents=True, exist_ok=True)
    (root / "localization" / "en-us.lua").write_text(SYNTHETIC_EN_US, encoding="utf-8")
    (root / "game.lua").write_text(SYNTHETIC_GAME_LUA, encoding="utf-8")

    (root / "resources" / "fonts").mkdir(parents=True, exist_ok=True)
    (root / "resources" / "fonts" / "m6x11plus.ttf").write_bytes(b"TTF-DUMMY")

    tex_1x = root / "resources" / "textures" / "1x"
    tex_2x = root / "resources" / "textures" / "2x"
    tex_1x.mkdir(parents=True, exist_ok=True)
    tex_2x.mkdir(parents=True, exist_ok=True)

    specs_1x: dict[str, tuple[int, int]] = {
        "Enhancers.png": (7 * 71, 5 * 95),
        "8BitDeck.png": (13 * 71, 4 * 95),
        "Tarots.png": (10 * 71, 6 * 95),
        "Vouchers.png": (9 * 71, 4 * 95),
        "boosters.png": (4 * 71, 9 * 95),
        "tags.png": (6 * 34, 5 * 34),
        "stickers.png": (5 * 71, 3 * 95),
        "chips.png": (5 * 32, 2 * 32),
        "Jokers.png": (10 * 71, 16 * 95),
        "balatro.png": (260, 168),
    }
    for fname, (w, h) in specs_1x.items():
        img = Image.new("RGBA", (w, h), (40, 120, 200, 255))
        img.putpixel((0, 0), (0, 0, 0, 0))
        img.save(tex_1x / fname)

    Image.new("RGBA", (68, 31 * 68), (220, 80, 90, 255)).save(tex_2x / "BlindChips.png")
    Image.new("RGBA", (58, 58), (250, 200, 40, 255)).save(tex_2x / "chips.png")
    return root


def _write_synthetic_runtime(tmp_path: Path) -> tuple[Path, Path]:
    runtime_dir = tmp_path / "runtime"
    runtime_dir.mkdir(parents=True, exist_ok=True)
    (runtime_dir / "athena.elf").write_bytes(b"\x7fELF" + b"\x00" * 60)
    (runtime_dir / "athena.ini").write_text('default_script = "main.js"\n', encoding="utf-8")
    (runtime_dir / "SYSTEM.CNF").write_text(
        "BOOT2 = cdrom0:\\BLTR_001.00;1\nVER = 1.00\nVMODE = NTSC\n",
        encoding="utf-8",
    )
    Image.new("RGBA", (64, 32), (255, 255, 255, 255)).save(runtime_dir / "pads_sheet.png")

    src_js_dir = tmp_path / "src_js"
    src_js_dir.mkdir(parents=True, exist_ok=True)
    (src_js_dir / "main.js").write_text("// synthetic quickjs entry\n", encoding="utf-8")
    return runtime_dir, src_js_dir


def test_generate_balatro_data_js_english_only(tmp_path: Path) -> None:
    src_dir = _write_synthetic_balatro_dir(tmp_path / "balatro")
    out_js = tmp_path / "balatro_data.js"

    with build_iso.BalatroArchive(src_dir) as archive:
        build_iso.generate_balatro_data_js(archive, out_js)

    data = _parse_exported_js(out_js.read_text(encoding="utf-8"))
    _assert_no_forbidden_keys(data)

    assert data["JOKERS"][0]["name"] == "Test Joker"
    assert data["JOKERS"][0]["desc"] == ["+4 Mult"]
    assert data["JOKERS"][0]["unlock"] == ["Play 12 hands"]

    assert data["TAROTS"][0]["desc"] == [
        "Enhances 2 selected",
        "cards into Glass Cards",
    ]
    assert data["PLANETS"][0]["desc"] == [
        "(lvl.1) Level up Pair",
        "+1 Mult and +15 Chips",
    ]
    assert data["VOUCHERS"][0]["unlock"] == ["Reach Ante 4"]
    assert data["BLINDS"][0]["name"] == "Small Blind"
    assert data["BLINDS"][0]["desc"] == ["Opening Ante Blind", "No negative effect"]
    assert data["CHALLENGES"][0] == {"id": "c_omelette_1", "name": "The Omelette"}
    assert data["CHALLENGE_RULES"] == {
        "ch_c_no_shop_jokers": ["Jokers no longer appear in the shop"],
        "ch_m_dollars": ["Start with $#1#"],
    }
    assert data["ENHANCEMENTS"]["m_bonus"]["name"] == "Bonus Card"


def test_generate_balatro_data_js_malformed_game_lua_raises(tmp_path: Path) -> None:
    src_dir = tmp_path / "bad_balatro"
    (src_dir / "localization").mkdir(parents=True)
    (src_dir / "localization" / "en-us.lua").write_text(SYNTHETIC_EN_US, encoding="utf-8")
    (src_dir / "game.lua").write_text("-- missing P_CENTERS", encoding="utf-8")

    with build_iso.BalatroArchive(src_dir) as archive, pytest.raises(ValueError, match="P_CENTERS"):
        build_iso.generate_balatro_data_js(archive, tmp_path / "out.js")

    (src_dir / "game.lua").write_text(
        "self.P_CENTERS = {}\nself.P_CENTER_POOLS = {}\n-- missing P_BLINDS\n",
        encoding="utf-8",
    )
    with build_iso.BalatroArchive(src_dir) as archive, pytest.raises(ValueError, match="P_BLINDS"):
        build_iso.generate_balatro_data_js(archive, tmp_path / "out.js")


def test_save_paletted_png_256_and_soft_alpha(tmp_path: Path) -> None:
    img = Image.new("RGBA", (4, 4), (0, 0, 0, 0))
    img.putpixel((1, 1), (220, 40, 60, 255))
    img.putpixel((2, 2), (180, 210, 255, 141))

    out_png = tmp_path / "glass.png"
    build_iso.save_paletted_png(img, out_png)

    raw = out_png.read_bytes()
    chunks: dict[bytes, int] = {}
    pos = 8
    while pos < len(raw):
        length = struct.unpack(">I", raw[pos : pos + 4])[0]
        tag = raw[pos + 4 : pos + 8]
        chunks[tag] = length
        pos += 12 + length

    assert chunks[b"PLTE"] == 768
    assert chunks[b"tRNS"] == 256

    with Image.open(out_png) as reopened:
        assert reopened.mode == "P"
        rgba = np.array(reopened.convert("RGBA"))
        assert int(rgba[0, 0, 3]) == 0
        assert int(rgba[1, 1, 3]) == 255
        assert int(rgba[2, 2, 3]) == 141

    # Also verify >255 color quantization path keeps 256-entry PLTE + tRNS.
    big = Image.new("RGBA", (20, 20), (0, 0, 0, 0))
    for y in range(20):
        for x in range(20):
            alpha = 141 if (x + y) % 2 == 0 else 255
            big.putpixel((x, y), ((x * 12) % 256, (y * 12) % 256, ((x + y) * 6) % 256, alpha))
    big_png = tmp_path / "quantized.png"
    build_iso.save_paletted_png(big, big_png)
    with Image.open(big_png) as reopened_big:
        assert reopened_big.mode == "P"
        pal = reopened_big.getpalette()
        assert pal is not None and len(pal) == 768
        trns = reopened_big.info.get("transparency")
        assert isinstance(trns, bytes) and len(trns) == 256


def test_create_ps2_iso_and_boot_elf_no_duplicate(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    src_dir = _write_synthetic_balatro_dir(tmp_path / "balatro")
    runtime_dir, src_js_dir = _write_synthetic_runtime(tmp_path)
    out_iso = tmp_path / "test.iso"

    def fake_build_sounds(
        _archive: build_iso.BalatroArchive,
        snd_out_dir: str | Path,
        *,
        timeout: float = 120.0,
    ) -> None:
        del timeout
        build_iso.encode_pcm_to_adp(
            np.zeros(28 * 4, dtype=np.int32),
            12000,
            Path(snd_out_dir) / "silence.adp",
            loop=False,
        )

    monkeypatch.setattr(build_iso, "build_sounds", fake_build_sounds)

    summary = build_iso.build_iso(
        build_iso.BuildOptions(
            source=src_dir,
            output=out_iso,
            inject_logo=False,
            verify=True,
            disc_dir=tmp_path / "disc",
            runtime_dir=runtime_dir,
            src_js_dir=src_js_dir,
        )
    )
    assert summary.verified is True
    assert summary.boot_elf == "BLTR_001.00"
    assert summary.serial == "BLTR-00100"

    with IsoImage(out_iso, strict=True) as disc:
        boot = find_ps2_boot(disc, check_elf=True, expected_serial="BLTR-00100")
        assert boot.elf_name == "BLTR_001.00"
        root_names = {entry.name.upper() for entry in disc.listdir()}
        assert "BLTR_001.00" in root_names
        assert "ATHENA.ELF" not in root_names

    override_iso = tmp_path / "override.iso"
    summary_ov = build_iso.build_iso(
        build_iso.BuildOptions(
            source=src_dir,
            output=override_iso,
            elf_name="SLUS_299.01",
            inject_logo=False,
            verify=True,
            disc_dir=tmp_path / "disc_ov",
            runtime_dir=runtime_dir,
            src_js_dir=src_js_dir,
        )
    )
    assert summary_ov.serial == "SLUS-29901"
    with IsoImage(override_iso, strict=True) as disc_ov:
        boot_ov = find_ps2_boot(disc_ov, check_elf=True, expected_serial="SLUS-29901")
        assert boot_ov.elf_name == "SLUS_299.01"


def test_ps2_disc_logo_inject_and_check_via_build_iso(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    src_dir = _write_synthetic_balatro_dir(tmp_path / "balatro")
    runtime_dir, src_js_dir = _write_synthetic_runtime(tmp_path)
    out_iso = tmp_path / "logo.iso"

    synthetic_logo = (bytes(range(256)) * ((LOGO_BYTES // 256) + 1))[:LOGO_BYTES]
    logo_path = tmp_path / "synthetic_logo.raw"
    logo_path.write_bytes(synthetic_logo)

    monkeypatch.setattr(
        build_iso,
        "build_sounds",
        lambda _a, snd_dir, timeout=120.0: build_iso.encode_pcm_to_adp(
            np.zeros(28 * 4, dtype=np.int32),
            12000,
            Path(snd_dir) / "silence.adp",
        ),
    )

    summary = build_iso.build_iso(
        build_iso.BuildOptions(
            source=src_dir,
            output=out_iso,
            inject_logo=True,
            logo_path=logo_path,
            verify=True,
            disc_dir=tmp_path / "disc_logo",
            runtime_dir=runtime_dir,
            src_js_dir=src_js_dir,
        )
    )
    assert summary.logo_status.startswith("injected (BLTR-00100")

    report = check_ps2_logo(out_iso)
    assert report.serial == "BLTR-00100"
    assert not report.empty
    assert report.sha256 == hashlib.sha256(synthetic_logo).hexdigest()


def test_subprocess_runner_failure_handling(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def fake_run(
        argv: list[str],
        *,
        timeout: float | None = None,
        no_window: bool = False,
        check: bool = False,
    ) -> RunResult:
        del timeout, no_window, check
        return RunResult(
            argv=tuple(argv),
            exit_code=1,
            stop_reason="exited",
            duration=0.05,
            stdout=b"",
            stderr=b"ffmpeg decode error tail",
            stdout_tail=b"",
            stderr_tail=b"ffmpeg decode error tail",
            truncated=False,
            pid=1234,
        )

    monkeypatch.setattr(build_iso, "run_subprocess", fake_run)
    with pytest.raises(CommandError, match="ffmpeg decode error tail"):
        build_iso.encode_ps2_adpcm_bytes(
            b"not-real-ogg",
            tmp_path / "out.adp",
            scratch_dir=tmp_path,
        )


def test_qa_pcsx2_inspect_iso_and_contact_sheet(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    src_dir = _write_synthetic_balatro_dir(tmp_path / "balatro")
    runtime_dir, src_js_dir = _write_synthetic_runtime(tmp_path)
    out_iso = tmp_path / "qa.iso"

    monkeypatch.setattr(
        build_iso,
        "build_sounds",
        lambda _a, snd_dir, timeout=120.0: build_iso.encode_pcm_to_adp(
            np.zeros(28 * 4, dtype=np.int32),
            12000,
            Path(snd_dir) / "silence.adp",
        ),
    )

    build_iso.build_iso(
        build_iso.BuildOptions(
            source=src_dir,
            output=out_iso,
            inject_logo=False,
            verify=True,
            disc_dir=tmp_path / "disc_qa",
            runtime_dir=runtime_dir,
            src_js_dir=src_js_dir,
        )
    )

    info = qa_pcsx2.inspect_iso(out_iso, check_logo=True)
    assert info["serial"] == "BLTR-00100"
    assert info["boot_executable"] == "BLTR_001.00"
    assert isinstance(info["logo"], dict)
    assert info["logo"]["empty"] is True

    shot_a = tmp_path / "shot_a.png"
    shot_b = tmp_path / "shot_b.png"
    Image.new("RGB", (64, 48), (10, 40, 120)).save(shot_a)
    Image.new("RGB", (64, 48), (120, 40, 10)).save(shot_b)

    sheet_out = tmp_path / "sheet.png"
    saved = qa_pcsx2.build_contact_sheet(
        (shot_a, shot_b),
        sheet_out,
        cols=2,
        title="QA Sheet",
        labels=("Frame A", "Frame B"),
    )
    assert saved.is_file()


def test_mypy_rejects_incomplete_exhaustiveness(tmp_path: Path) -> None:
    bad_file = tmp_path / "neg_exhaustive.py"
    bad_file.write_text(
        "\n".join(
            [
                "from typing import Literal, assert_never",
                "",
                'Mode = Literal["alpha", "beta"]',
                "",
                "def handle(mode: Mode) -> int:",
                '    if mode == "alpha":',
                "        return 1",
                "    assert_never(mode)",
                "",
            ]
        ),
        encoding="utf-8",
    )
    proc = subprocess.run(
        [sys.executable, "-m", "mypy", "--strict", str(bad_file)],
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc.returncode != 0
    combined = proc.stdout + proc.stderr
    assert "assert_never" in combined
