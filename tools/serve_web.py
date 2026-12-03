from __future__ import annotations

import argparse
import functools
import http.server
import threading
import webbrowser
from dataclasses import dataclass
from pathlib import Path
from typing import Final

REPO_ROOT: Final[Path] = Path(__file__).resolve().parent.parent
DEFAULT_HOST: Final[str] = "127.0.0.1"
DEFAULT_PORT: Final[int] = 8080

EXTRA_MIME_TYPES: Final[dict[str, str]] = {
    ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".html": "text/html; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".elf": "application/octet-stream",
    ".ini": "text/plain; charset=utf-8",
    ".cnf": "text/plain; charset=utf-8",
}


class WebBuilderHandler(http.server.SimpleHTTPRequestHandler):
    """Static file handler with guaranteed ES-module MIME types and no caching."""

    extensions_map: dict[str, str] = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        **EXTRA_MIME_TYPES,
    }
    quiet: bool = True

    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, format: str, *args: object) -> None:
        if not self.quiet:
            super().log_message(format, *args)


@dataclass(frozen=True)
class RunningWebServer:
    """Handle to a running local Web ISO Builder HTTP server."""

    server: http.server.ThreadingHTTPServer
    host: str
    port: int

    @property
    def url(self) -> str:
        return f"http://{self.host}:{self.port}/"


def create_server(
    root: Path = REPO_ROOT,
    *,
    host: str = DEFAULT_HOST,
    port: int = DEFAULT_PORT,
    allow_fallback_port: bool = True,
    verbose: bool = False,
) -> RunningWebServer:
    """Create and bind the local Web ISO Builder HTTP server."""

    class ConfiguredHandler(WebBuilderHandler):
        quiet = not verbose

    handler_cls = functools.partial(ConfiguredHandler, directory=str(root))
    try:
        httpd = http.server.ThreadingHTTPServer((host, port), handler_cls)
    except OSError:
        if not allow_fallback_port or port == 0:
            raise
        httpd = http.server.ThreadingHTTPServer((host, 0), handler_cls)

    bound_port = int(httpd.server_address[1])
    return RunningWebServer(server=httpd, host=host, port=bound_port)


def build_arg_parser() -> argparse.ArgumentParser:
    """Build the CLI argument parser for ``tools/serve_web.py``."""
    parser = argparse.ArgumentParser(
        description=(
            "Start the Balatro PS2 Web ISO Builder locally using only Python's standard library."
        ),
    )
    parser.add_argument(
        "--port",
        type=int,
        default=None,
        help=f"Port to listen on (default: {DEFAULT_PORT}, falling back to a free port if busy).",
    )
    parser.add_argument(
        "--no-open",
        action="store_true",
        help="Do not open the page automatically in the default browser.",
    )
    parser.add_argument(
        "--verbose",
        action="store_true",
        help="Print HTTP request logs to the terminal.",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    """CLI entrypoint for launching the Balatro PS2 Web ISO Builder."""
    parser = build_arg_parser()
    args = parser.parse_args(argv)

    explicit_port: int | None = args.port
    port = DEFAULT_PORT if explicit_port is None else explicit_port
    if not (0 <= port <= 65535):
        parser.error(f"Port must be between 0 and 65535 (got {port}).")

    running = create_server(
        REPO_ROOT,
        host=DEFAULT_HOST,
        port=port,
        allow_fallback_port=explicit_port is None,
        verbose=bool(args.verbose),
    )

    print("Balatro PS2 Web ISO Builder")
    print(f"Open in your browser: {running.url}")
    print("Keep this window open while building Balatro_PS2.iso.")
    print("Press Ctrl+C to stop.")

    if not args.no_open:
        threading.Timer(0.35, webbrowser.open, args=(running.url,)).start()

    try:
        running.server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")
    finally:
        running.server.server_close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
