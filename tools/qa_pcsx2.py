from __future__ import annotations

import argparse
import json
from dataclasses import dataclass
from pathlib import Path
from typing import Final, Literal, assert_never

from uppercut_contact_sheet import contact_sheet, save_image, tiles_from_paths
from uppercut_iso9660 import IsoError, IsoImage, ps2_summary
from uppercut_pcsx2_pine import PineClient, PineError
from uppercut_ps2_disc_logo import check as check_ps2_logo
from uppercut_windows_window_capture import (
    UnsupportedPlatformError,
    WindowCaptureError,
    capture_window,
    find_window,
)

DEFAULT_PINE_HOST: Final[str] = "127.0.0.1"
DEFAULT_PINE_PORT: Final[int] = 28011
DEFAULT_PINE_TIMEOUT: Final[float] = 2.0
DEFAULT_WINDOW_TITLE: Final[str] = "PCSX2"

CommandKind = Literal["inspect-iso", "probe-pine", "capture", "sheet"]


@dataclass(frozen=True)
class InspectIsoArgs:
    """Arguments for inspecting a built PS2 ISO."""

    kind: Literal["inspect-iso"]
    iso_path: Path
    check_logo: bool


@dataclass(frozen=True)
class ProbePineArgs:
    """Arguments for probing a running PCSX2 PINE server."""

    kind: Literal["probe-pine"]
    transport: Literal["tcp", "unix"]
    host: str
    port: int
    socket_path: Path | None
    timeout: float


@dataclass(frozen=True)
class CaptureArgs:
    """Arguments for capturing a PCSX2 window screenshot on Windows."""

    kind: Literal["capture"]
    title: str
    out_path: Path
    client_only: bool


@dataclass(frozen=True)
class SheetArgs:
    """Arguments for building a labeled contact sheet from PNG screenshots."""

    kind: Literal["sheet"]
    images: tuple[Path, ...]
    out_path: Path
    cols: int
    title: str | None
    labels: tuple[str, ...] | None


ParsedCommand = InspectIsoArgs | ProbePineArgs | CaptureArgs | SheetArgs


def inspect_iso(iso_path: Path, *, check_logo: bool = False) -> dict[str, object]:
    """Return PS2 boot metadata and optional disc logo verification for ``iso_path``."""
    with IsoImage(iso_path, strict=True) as image:
        summary = dict(ps2_summary(image))
    if check_logo:
        try:
            report = check_ps2_logo(iso_path)
            summary["logo"] = {
                "serial": report.serial,
                "key": report.key,
                "sha256": report.sha256,
                "empty": report.empty,
            }
        except ValueError as exc:
            summary["logo"] = {"error": str(exc)}
    return summary


def probe_pine(
    *,
    transport: Literal["tcp", "unix"] = "tcp",
    host: str = DEFAULT_PINE_HOST,
    port: int = DEFAULT_PINE_PORT,
    socket_path: Path | None = None,
    timeout: float = DEFAULT_PINE_TIMEOUT,
) -> dict[str, str]:
    """Query identity and status from a running PCSX2 PINE endpoint."""
    client = (
        PineClient.tcp(host=host, port=port, timeout=timeout)
        if transport == "tcp"
        else PineClient.unix(path=socket_path, slot=port, timeout=timeout)
    )
    try:
        return client.identity()
    finally:
        client.close()


def capture_pcsx2_window(
    out_path: Path,
    *,
    title: str = DEFAULT_WINDOW_TITLE,
    client_only: bool = True,
) -> Path:
    """Capture a window matching ``title`` and save a PNG file to ``out_path``."""
    win = find_window(title=title, prefer_largest=True)
    cap = capture_window(win, client_only=client_only)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    return cap.save(out_path, fmt="png")


def build_contact_sheet(
    images: tuple[Path, ...],
    out_path: Path,
    *,
    cols: int = 4,
    title: str | None = None,
    labels: tuple[str, ...] | None = None,
) -> Path:
    """Arrange screenshot paths into a labeled contact sheet image."""
    if labels is not None and len(labels) != len(images):
        raise ValueError(f"Expected {len(images)} labels to match input images, got {len(labels)}")
    tiles = tiles_from_paths(list(images), labels=list(labels) if labels is not None else None)
    sheet_img = contact_sheet(tiles, cols=cols, title=title)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    return save_image(sheet_img, out_path)


def _dispatch(cmd: ParsedCommand) -> int:
    match cmd:
        case InspectIsoArgs(iso_path=iso_path, check_logo=check_logo):
            try:
                summary = inspect_iso(iso_path, check_logo=check_logo)
            except (IsoError, OSError) as exc:
                print(f"ERROR: Failed to inspect ISO {iso_path}: {exc}")
                return 1
            print(json.dumps(summary, indent=2))
            return 0
        case ProbePineArgs(
            transport=transport,
            host=host,
            port=port,
            socket_path=socket_path,
            timeout=timeout,
        ):
            try:
                info = probe_pine(
                    transport=transport,
                    host=host,
                    port=port,
                    socket_path=socket_path,
                    timeout=timeout,
                )
            except PineError as exc:
                print(f"ERROR: PINE probe failed: {exc}")
                return 1
            print(json.dumps(info, indent=2))
            return 0
        case CaptureArgs(title=title, out_path=out_path, client_only=client_only):
            try:
                saved = capture_pcsx2_window(out_path, title=title, client_only=client_only)
            except (WindowCaptureError, UnsupportedPlatformError, OSError) as exc:
                print(f"ERROR: Window capture failed: {exc}")
                return 1
            print(f"Saved capture to {saved}")
            return 0
        case SheetArgs(images=images, out_path=out_path, cols=cols, title=title, labels=labels):
            try:
                saved = build_contact_sheet(
                    images,
                    out_path,
                    cols=cols,
                    title=title,
                    labels=labels,
                )
            except (ValueError, OSError) as exc:
                print(f"ERROR: Failed to build contact sheet: {exc}")
                return 1
            print(f"Saved contact sheet to {saved}")
            return 0
        case _:
            assert_never(cmd)


def build_arg_parser() -> argparse.ArgumentParser:
    """Create the CLI argument parser for ``tools/qa_pcsx2.py``."""
    parser = argparse.ArgumentParser(
        description=(
            "Inspect Balatro-PS2 ISOs, probe PCSX2 PINE, capture windows, "
            "or build QA contact sheets."
        ),
    )
    sub = parser.add_subparsers(dest="command", required=True)

    p_iso = sub.add_parser(
        "inspect-iso",
        help="Inspect PS2 ISO boot metadata via uppercut-iso9660.",
    )
    p_iso.add_argument("iso_path", type=Path, help="Path to a cooked PS2 ISO-9660 file.")
    p_iso.add_argument(
        "--check-logo",
        action="store_true",
        help="Also inspect sectors 0-11 using uppercut-ps2-disc-logo.",
    )

    p_pine = sub.add_parser("probe-pine", help="Probe a running PCSX2 PINE session.")
    p_pine.add_argument("--transport", choices=("tcp", "unix"), default="tcp")
    p_pine.add_argument("--host", default=DEFAULT_PINE_HOST)
    p_pine.add_argument("--port", type=int, default=DEFAULT_PINE_PORT)
    p_pine.add_argument("--socket-path", type=Path, default=None)
    p_pine.add_argument("--timeout", type=float, default=DEFAULT_PINE_TIMEOUT)

    p_cap = sub.add_parser("capture", help="Capture a PCSX2 window screenshot (Windows only).")
    p_cap.add_argument("--title", default=DEFAULT_WINDOW_TITLE)
    p_cap.add_argument("--out", type=Path, required=True, help="Output PNG path.")
    p_cap.add_argument(
        "--full-window",
        action="store_true",
        help="Include window title bar/frame instead of client area only.",
    )

    p_sheet = sub.add_parser("sheet", help="Assemble labeled PNG screenshots into a contact sheet.")
    p_sheet.add_argument("images", nargs="+", type=Path, help="Input image paths.")
    p_sheet.add_argument("--out", type=Path, required=True, help="Output contact sheet path.")
    p_sheet.add_argument("--cols", type=int, default=4)
    p_sheet.add_argument("--title", default=None)
    p_sheet.add_argument(
        "--labels",
        nargs="*",
        default=None,
        help="Optional labels matching the input image count.",
    )
    return parser


def _parse_command(ns: argparse.Namespace) -> ParsedCommand:
    kind: CommandKind = ns.command
    if kind == "inspect-iso":
        return InspectIsoArgs(
            kind="inspect-iso",
            iso_path=ns.iso_path,
            check_logo=bool(ns.check_logo),
        )
    if kind == "probe-pine":
        transport: Literal["tcp", "unix"] = "unix" if ns.transport == "unix" else "tcp"
        return ProbePineArgs(
            kind="probe-pine",
            transport=transport,
            host=str(ns.host),
            port=int(ns.port),
            socket_path=ns.socket_path,
            timeout=float(ns.timeout),
        )
    if kind == "capture":
        return CaptureArgs(
            kind="capture",
            title=str(ns.title),
            out_path=ns.out,
            client_only=not bool(ns.full_window),
        )
    if kind == "sheet":
        return SheetArgs(
            kind="sheet",
            images=tuple(ns.images),
            out_path=ns.out,
            cols=int(ns.cols),
            title=ns.title,
            labels=tuple(ns.labels) if ns.labels is not None else None,
        )
    assert_never(kind)


def main(argv: list[str] | None = None) -> int:
    """CLI entrypoint for PCSX2 and ISO QA helpers."""
    parser = build_arg_parser()
    ns = parser.parse_args(argv)
    cmd = _parse_command(ns)
    return _dispatch(cmd)


if __name__ == "__main__":
    raise SystemExit(main())
