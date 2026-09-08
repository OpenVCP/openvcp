#!/usr/bin/env python3
"""
openvcp-observability - metrics ingestion + serving endpoint.
Receives metrics pushed by the openvcp-agent (host) and serves them to the
OpenVCP Manager / frontend. MVP using stdlib only; can be swapped for a
Prometheus + OpenTelemetry stack later.
"""
import json
import threading
from collections import deque
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

METRICS = deque(maxlen=2000)
LOCK = threading.Lock()


class Handler(BaseHTTPRequestHandler):
    def _send(self, code, payload):
        body = json.dumps(payload).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        if self.path == "/ingest":
            try:
                length = int(self.headers.get("Content-Length", 0))
                m = json.loads(self.rfile.read(length) or b"{}")
                m["ts"] = datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")
                with LOCK:
                    METRICS.append(m)
                self._send(200, {"status": "ok"})
            except Exception as exc:  # noqa: BLE001
                self._send(400, {"error": str(exc)})
        else:
            self._send(404, {"error": "not found"})

    def do_GET(self):
        if self.path == "/api/v1/metrics/latest":
            with LOCK:
                latest = list(METRICS)[-1] if METRICS else {}
            self._send(200, {"data": latest})
        elif self.path == "/api/v1/metrics":
            with LOCK:
                data = list(METRICS)
            self._send(200, {"data": data})
        else:
            self._send(404, {"error": "not found"})

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    server = ThreadingHTTPServer(("0.0.0.0", 8080), Handler)
    print("openvcp-observability listening on :8080", flush=True)
    server.serve_forever()
