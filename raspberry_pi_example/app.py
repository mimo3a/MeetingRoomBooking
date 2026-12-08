#!/usr/bin/env python3
"""
KNX-Weboberfläche – Einstiegspunkt.

Start:  python3 app.py   ->  http://<pi-adresse>:8080

Endpunkte:
  GET  /frontend/     index.html
  GET  /frontend/...  CSS und JavaScript
  GET  /api/config    Gruppenadressen für die Anzeige
  GET  /api/state     aktueller Zustand als JSON
  GET  /events        Live-Updates (Server-Sent Events)
  POST /api/send      {"value": 0|1}
"""

import json
import mimetypes
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import config
from backend.knx import KnxClient
from backend.state import State

FRONTEND_DIR = Path(__file__).resolve().parent / "frontend"

state = State()
knx = KnxClient(state, config.KNXD_URL, config.SEND_GA, config.STATUS_GA, config.KNXTOOL)


class Handler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass  # Zugriffslog unterdrücken (schont den Pi)

    # -- Hilfsfunktionen ----------------------------------------------------

    def _send_body(self, code, body, content_type):
        self.send_response(code)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _json(self, code, obj):
        self._send_body(code, json.dumps(obj).encode(), "application/json")

    def _static(self, relpath):
        file = (FRONTEND_DIR / relpath).resolve()
        # Schutz gegen Pfade wie /frontend/../config.py
        if FRONTEND_DIR not in file.parents or not file.is_file():
            self.send_error(404)
            return
        ctype = mimetypes.guess_type(file.name)[0] or "application/octet-stream"
        if ctype.startswith("text/") or ctype.endswith("javascript"):
            ctype += "; charset=utf-8"
        self._send_body(200, file.read_bytes(), ctype)

    # -- Routen -------------------------------------------------------------

    def do_GET(self):
        path = self.path.split("?", 1)[0]
        if path == "/":
            self._static("index.html")
        elif path.startswith("/frontend/"):
            self._static(path[len("/frontend/"):])
        elif path == "/api/config":
            self._json(200, {"send_ga": config.SEND_GA, "status_ga": config.STATUS_GA})
        elif path == "/api/state":
            self._json(200, state.snapshot()[1])
        elif path == "/events":
            self._events()
        else:
            self.send_error(404)

    def do_POST(self):
        if self.path != "/api/send":
            self.send_error(404)
            return
        try:
            length = int(self.headers.get("Content-Length", 0))
            value = int(json.loads(self.rfile.read(length))["value"])
            if value not in (0, 1):
                raise ValueError
        except Exception:
            self._json(400, {"ok": False, "error": "value muss 0 oder 1 sein"})
            return
        ok, err = knx.send(value)
        self._json(200 if ok else 502, {"ok": ok, "error": err})

    def _events(self):
        """Server-Sent Events: schickt jede Zustandsänderung sofort an den Browser."""
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        seen, current = state.snapshot()
        try:
            self.wfile.write(f"data: {json.dumps(current)}\n\n".encode())
            self.wfile.flush()
            while True:
                changed, seen, current = state.wait_for_change(seen, timeout=15)
                msg = f"data: {json.dumps(current)}\n\n" if changed else ": ping\n\n"
                self.wfile.write(msg.encode())
                self.wfile.flush()
        except (BrokenPipeError, ConnectionResetError):
            pass


def main():
    knx.start()
    server = ThreadingHTTPServer(("0.0.0.0", config.HTTP_PORT), Handler)
    server.daemon_threads = True
    print(f"KNX-Weboberfläche erreichbar unter: {config.IP_ADDRESS}:{config.HTTP_PORT}\n"
          f"(senden: {config.SEND_GA}, Status: {config.STATUS_GA}, knxd: {config.KNXD_URL})",
          flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
