from __future__ import annotations

import socket
import sys
import threading
import urllib.request
from pathlib import Path

TOOLS_DIR = Path(__file__).resolve().parents[2] / "tools"
if str(TOOLS_DIR) not in sys.path:
    sys.path.insert(0, str(TOOLS_DIR))

import serve_web  # noqa: E402


def test_serve_web_serves_html_and_js_mime() -> None:
    running = serve_web.create_server(serve_web.REPO_ROOT, port=0, allow_fallback_port=False)
    thread = threading.Thread(target=running.server.serve_forever, daemon=True)
    thread.start()
    try:
        with urllib.request.urlopen(running.url, timeout=5) as resp:
            assert resp.status == 200
            assert "text/html" in (resp.headers.get("Content-Type") or "")
            assert resp.headers.get("Cache-Control") == "no-store"
            html = resp.read().decode("utf-8")
            assert "BALATRO PS2 - WEB ISO BUILDER" in html

        with urllib.request.urlopen(f"{running.url}web/app.js", timeout=5) as js_resp:
            assert js_resp.status == 200
            assert "text/javascript" in (js_resp.headers.get("Content-Type") or "")
    finally:
        running.server.shutdown()
        running.server.server_close()
        thread.join(timeout=5)


def test_serve_web_falls_back_when_default_port_is_busy() -> None:
    blocker = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    blocker.bind((serve_web.DEFAULT_HOST, 0))
    blocker.listen(1)
    busy_port = int(blocker.getsockname()[1])
    try:
        running = serve_web.create_server(
            serve_web.REPO_ROOT,
            host=serve_web.DEFAULT_HOST,
            port=busy_port,
            allow_fallback_port=True,
        )
        try:
            assert running.port != busy_port
            assert running.port > 0
        finally:
            running.server.server_close()
    finally:
        blocker.close()
