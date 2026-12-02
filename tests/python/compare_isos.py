from __future__ import annotations

import json
import re
import struct
import sys
from io import BytesIO
from pathlib import Path
from typing import Any, Final

import numpy as np
from PIL import Image
from uppercut_iso9660 import IsoImage, ps2_summary

RAW_IDENTICAL_PATHS: Final[tuple[str, ...]] = (
    "bltr_001.00",
    "athena.ini",
    "main.js",
    "fonts/m6x11plus.ttf",
    "textures/pads_sheet.png",
    "sounds/silence.adp",
)

# Quantizer/resampler differences between Pillow (Lanczos + FASTOCTREE) and
# browser Canvas 2D (bicubic high + greedy bucket quantizer) are expected on
# multi-color gradients and float shader swirl.
ATLAS_MEAN_ABS_TOLERANCE: Final[dict[str, float]] = {
    "textures/jokers.png": 6.0,
    "textures/bg_swirl.png": 3.0,
    "textures/enhancers.png": 1.0,
}
DEFAULT_ATLAS_MEAN_ABS_TOLERANCE: Final[float] = 2.0


def _read_all_files(image: IsoImage) -> dict[str, bytes]:
    files: dict[str, bytes] = {}

    def walk(iso_dir: str) -> None:
        for entry in image.listdir(iso_dir):
            rel = f"{iso_dir}/{entry.name}" if iso_dir else entry.name
            if entry.is_dir:
                walk(rel)
            else:
                files[rel.lower()] = image.read_file(rel)

    walk("")
    return files


def _parse_balatro_data_js(raw_bytes: bytes) -> dict[str, Any]:
    text = raw_bytes.decode("utf-8")
    parsed: dict[str, Any] = {}
    pattern = re.compile(r"export const ([A-Z_]+) = (.*?);", re.S)
    for match in pattern.finditer(text):
        name = match.group(1)
        rhs = match.group(2).strip()
        if rhs.startswith("JSON.parse(") and rhs.endswith(")"):
            inner: str = json.loads(rhs[len("JSON.parse(") : -1])
            parsed[name] = json.loads(inner)
        else:
            parsed[name] = json.loads(rhs)
    return parsed


def _png_chunks(raw: bytes) -> dict[bytes, bytes]:
    if raw[:8] != b"\x89PNG\r\n\x1a\n":
        raise AssertionError("Invalid PNG signature")
    chunks: dict[bytes, bytes] = {}
    pos = 8
    while pos < len(raw):
        length = struct.unpack(">I", raw[pos : pos + 4])[0]
        tag = raw[pos + 4 : pos + 8]
        data = raw[pos + 8 : pos + 8 + length]
        chunks[tag] = data
        pos += 12 + length
    return chunks


def _decode_spu2_adpcm(adp_bytes: bytes) -> tuple[int, int, int, list[int], np.ndarray]:
    if len(adp_bytes) < 16 or adp_bytes[:4] != b"APCM":
        raise AssertionError("Invalid APCM header")
    version = adp_bytes[4]
    loop_flag = adp_bytes[5]
    pitch = struct.unpack("<I", adp_bytes[8:12])[0]
    sample_count = struct.unpack("<I", adp_bytes[12:16])[0]
    flags: list[int] = []
    samples: list[int] = []
    for off in range(16, len(adp_bytes), 16):
        shift = adp_bytes[off] & 0x0F
        flag = adp_bytes[off + 1]
        flags.append(flag)
        scale = 1 << max(0, 12 - shift)
        for byte in adp_bytes[off + 2 : off + 16]:
            for nib in (byte & 0x0F, (byte >> 4) & 0x0F):
                signed = nib - 16 if nib >= 8 else nib
                samples.append(signed * scale)
    return version, loop_flag, pitch, flags, np.array(samples[:sample_count], dtype=np.float64)


def compare_isos(py_iso_path: Path, web_iso_path: Path) -> None:
    """Verify structural, data, texture, and audio parity between Python and Web ISOs."""
    with (
        IsoImage(py_iso_path, strict=True) as py_img,
        IsoImage(web_iso_path, strict=True) as web_img,
    ):
        py_summary = ps2_summary(py_img)
        web_summary = ps2_summary(web_img)
        if py_summary["serial"] != web_summary["serial"]:
            raise AssertionError(
                f"Serial mismatch: py={py_summary['serial']!r} vs web={web_summary['serial']!r}"
            )
        if py_summary["boot_executable"] != web_summary["boot_executable"]:
            raise AssertionError(
                f"Boot ELF mismatch: py={py_summary['boot_executable']!r} "
                f"vs web={web_summary['boot_executable']!r}"
            )
        py_files = _read_all_files(py_img)
        web_files = _read_all_files(web_img)

    py_paths = sorted(py_files.keys())
    web_paths = sorted(web_files.keys())
    if py_paths != web_paths:
        missing_in_web = sorted(set(py_paths) - set(web_paths))
        missing_in_py = sorted(set(web_paths) - set(py_paths))
        raise AssertionError(
            f"ISO file list mismatch: missing_in_web={missing_in_web}, "
            f"missing_in_py={missing_in_py}"
        )

    for rel in RAW_IDENTICAL_PATHS:
        if py_files[rel] != web_files[rel]:
            raise AssertionError(
                f"Raw asset mismatch for {rel}: "
                f"py={len(py_files[rel])}B vs web={len(web_files[rel])}B"
            )

    if py_files["system.cnf"].replace(b"\r\n", b"\n") != web_files["system.cnf"].replace(
        b"\r\n", b"\n"
    ):
        raise AssertionError("SYSTEM.CNF content mismatch after line-ending normalization")

    py_data = _parse_balatro_data_js(py_files["balatro_data.js"])
    web_data = _parse_balatro_data_js(web_files["balatro_data.js"])
    if py_data != web_data:
        diff_keys = [
            k for k in sorted(set(py_data) | set(web_data)) if py_data.get(k) != web_data.get(k)
        ]
        raise AssertionError(f"balatro_data.js semantic mismatch in exports: {diff_keys}")

    texture_paths = [
        p for p in py_paths if p.startswith("textures/") and p != "textures/pads_sheet.png"
    ]
    for tex_path in texture_paths:
        py_chunks = _png_chunks(py_files[tex_path])
        web_chunks = _png_chunks(web_files[tex_path])
        for label, chunks in (("py", py_chunks), ("web", web_chunks)):
            if len(chunks.get(b"PLTE", b"")) != 768:
                raise AssertionError(f"{tex_path} ({label}): expected 768-byte PLTE chunk")
            if len(chunks.get(b"tRNS", b"")) != 256:
                raise AssertionError(f"{tex_path} ({label}): expected 256-byte tRNS chunk")

        with (
            Image.open(BytesIO(py_files[tex_path])) as im_py,
            Image.open(BytesIO(web_files[tex_path])) as im_web,
        ):
            if im_py.mode != "P" or im_web.mode != "P":
                raise AssertionError(
                    f"{tex_path}: expected indexed 'P' mode, got py={im_py.mode}, web={im_web.mode}"
                )
            if im_py.size != im_web.size:
                raise AssertionError(
                    f"{tex_path}: dimension mismatch py={im_py.size} vs web={im_web.size}"
                )
            arr_py = np.array(im_py.convert("RGBA"), dtype=np.int16)
            arr_web = np.array(im_web.convert("RGBA"), dtype=np.int16)
            mean_abs = float(np.mean(np.abs(arr_py - arr_web)))
            tol = ATLAS_MEAN_ABS_TOLERANCE.get(tex_path, DEFAULT_ATLAS_MEAN_ABS_TOLERANCE)
            if mean_abs > tol:
                raise AssertionError(
                    f"{tex_path}: mean absolute RGBA diff {mean_abs:.2f} "
                    f"exceeds tolerance {tol:.2f}"
                )

            if tex_path == "textures/enhancers.png":
                # Glass card tile is at col=5, row=1 (tile size 36x48).
                glass_py = arr_py[48 + 10 : 48 + 20, 5 * 36 + 10 : 5 * 36 + 20, 3]
                glass_web = arr_web[48 + 10 : 48 + 20, 5 * 36 + 10 : 5 * 36 + 20, 3]
                if not (120 <= int(np.median(glass_py)) <= 165):
                    raise AssertionError(
                        f"py enhancers.png lost Glass soft alpha: {glass_py[0, 0]}"
                    )
                if not (120 <= int(np.median(glass_web)) <= 165):
                    raise AssertionError(
                        f"web enhancers.png lost Glass soft alpha: {glass_web[0, 0]}"
                    )

    sound_paths = [p for p in py_paths if p.startswith("sounds/") and p != "sounds/silence.adp"]
    for snd_path in sound_paths:
        v_py, loop_py, pitch_py, flags_py, pcm_py = _decode_spu2_adpcm(py_files[snd_path])
        v_web, loop_web, pitch_web, flags_web, pcm_web = _decode_spu2_adpcm(web_files[snd_path])
        if (v_py, loop_py, pitch_py) != (v_web, loop_web, pitch_web):
            raise AssertionError(
                f"{snd_path}: APCM header mismatch py={(v_py, loop_py, pitch_py)} "
                f"vs web={(v_web, loop_web, pitch_web)}"
            )
        if flags_py[0] != flags_web[0] or flags_py[-1] != flags_web[-1]:
            raise AssertionError(
                f"{snd_path}: block loop flags mismatch py=({flags_py[0]},..,{flags_py[-1]}) "
                f"vs web=({flags_web[0]},..,{flags_web[-1]})"
            )
        if abs(len(pcm_py) - len(pcm_web)) > 2048:
            raise AssertionError(
                f"{snd_path}: sample length divergence py={len(pcm_py)} vs web={len(pcm_web)}"
            )
        rms_py = float(np.sqrt(np.mean(pcm_py**2)))
        rms_web = float(np.sqrt(np.mean(pcm_web**2)))
        if rms_py < 500 or rms_web < 500:
            raise AssertionError(
                f"{snd_path}: decoded audio unexpectedly silent ({rms_py:.1f}, {rms_web:.1f})"
            )
        rel_rms_diff = abs(rms_py - rms_web) / max(rms_py, rms_web)
        if rel_rms_diff > 0.20:
            raise AssertionError(
                f"{snd_path}: RMS amplitude mismatch py={rms_py:.1f} vs web={rms_web:.1f}"
            )

    print(
        f"ISO parity OK: {len(py_paths)} files, {len(texture_paths)} atlases, "
        f"{len(sound_paths) + 1} audio streams match."
    )


def main(argv: list[str] | None = None) -> int:
    args = sys.argv[1:] if argv is None else argv
    if len(args) != 2:
        print("Usage: compare_isos.py <py.iso> <web.iso>", file=sys.stderr)
        return 2
    compare_isos(Path(args[0]), Path(args[1]))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
