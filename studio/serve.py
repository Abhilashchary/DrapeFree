"""Optional single-user Studio. Strict loopback, one disposable child per job."""
import base64
import io
import json
import mimetypes
import multiprocessing
import os
import re
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from generate import checked_image, run
from isolation import isolate_inference

HOST = "127.0.0.1:4174"
DIST = Path(__file__).resolve().parents[1] / "dist"
ORIGIN = "http://" + HOST
MAX_BODY = 15 * 1024 * 1024
CATEGORIES = ("tops", "bottoms", "one-pieces")
mimetypes.add_type("text/javascript", ".mjs")
mimetypes.add_type("application/wasm", ".wasm")


def unpack(value):
    if not isinstance(value, str) or not value.startswith(("data:image/jpeg;base64,", "data:image/png;base64,")):
        raise ValueError("Use JPG or PNG")
    data = base64.b64decode(value.split(",", 1)[1], validate=True)
    return checked_image(io.BytesIO(data))


def generate(send, payload):
    try:
        isolate_inference()
        image = run(unpack(payload["person"]), unpack(payload["garment"]), payload["category"], payload["steps"], 42)
        buf = io.BytesIO()
        image.save(buf, format="PNG")
        send.send_bytes(buf.getvalue())
    except Exception as exc:
        # Avoid logging submitted bytes, paths or decoded image data.
        print("Studio inference failed:", type(exc).__name__, flush=True)
        send.send_bytes(b"")
    finally:
        send.close()


class SingleJob:
    def __init__(self, target=generate):
        self.target = target
        self.process = self.receive = self.key = None
        self.updated = 0
        self.lock = threading.Lock()

    def clear(self):
        if self.process:
            if self.process.is_alive():
                self.process.terminate()
            self.process.join(timeout=3)
            if self.process.is_alive():
                self.process.kill()
                self.process.join()
            self.receive.close()
        self.key = self.process = self.receive = None

    def expire(self):
        with self.lock:
            if self.process and time.monotonic() - self.updated > 300:
                self.clear()

    def request(self, action, key, payload):
        with self.lock:
            if action == "start":
                if self.process:
                    return 409, b""
                if not isinstance(payload, dict) or payload.get("category") not in CATEGORIES or payload.get("steps") not in (20, 30, 50):
                    return 400, b""
                try:
                    for name in ("person", "garment"):
                        with unpack(payload[name]) as image:
                            if max(image.size) > 1600:
                                return 400, b""
                except (KeyError, OSError, ValueError, TypeError):
                    return 400, b""
                ctx = multiprocessing.get_context("spawn")
                self.receive, send = ctx.Pipe(duplex=False)
                self.process = ctx.Process(target=self.target, args=(send, payload), daemon=True)
                self.process.start()
                send.close()
                self.key = key
                self.updated = time.monotonic()
                return 202, b""
            if self.key != key or not self.process:
                return 404, b""
            if action == "cancel":
                self.clear()
                return 204, b""
            self.updated = time.monotonic()
            if not self.receive.poll() and self.process.is_alive():
                return 202, b""
            try:
                result = self.receive.recv_bytes(12 * 1024 * 1024)
            except (EOFError, OSError):
                result = b""
            self.clear()
            return (200 if result else 500), result


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def response(self, status, body=b"", content_type="text/plain"):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.end_headers()
        if body:
            self.wfile.write(body)

    def do_GET(self):
        if self.headers.get("Host") != HOST:
            return self.response(403)
        path = self.path.split("?", 1)[0]
        path = "index.html" if path == "/" else path[1:]
        if not re.fullmatch(r"[a-zA-Z0-9_./-]+", path) or ".." in path:
            return self.response(404)
        file = (DIST / path).resolve()
        if not file.is_relative_to(DIST) or not file.is_file():
            return self.response(404)
        self.response(200, file.read_bytes(), mimetypes.guess_type(file)[0] or "application/octet-stream")

    def do_POST(self):
        key = self.headers.get("X-DrapeFree", "")
        if (self.headers.get("Host") != HOST or self.headers.get("Origin") != ORIGIN
                or self.headers.get("Content-Type") != "application/json"
                or not re.fullmatch("[a-f0-9-]{36}", key) or self.headers.get("Transfer-Encoding")):
            return self.response(403)
        if self.path not in ("/studio/start", "/studio/poll", "/studio/cancel"):
            return self.response(404)
        try:
            self.connection.settimeout(15)
            size = int(self.headers.get("Content-Length", "-1"))
            if not 0 < size <= MAX_BODY:
                return self.response(413)
            data = json.loads(self.rfile.read(size))
        except (ValueError, OSError, RecursionError):
            return self.response(400)
        status, body = self.server.job.request(self.path.split("/")[-1], key, data)
        self.response(status, body, "image/png" if body else "text/plain")


class LocalServer(ThreadingHTTPServer):
    def service_actions(self):
        self.job.expire()


if __name__ == "__main__":
    os.environ.setdefault("OMP_NUM_THREADS", str(min(6, os.cpu_count() or 1)))
    if not (DIST / "index.html").is_file():
        raise SystemExit("Run npm run build first")
    with LocalServer(("127.0.0.1", 4174), Handler) as server:
        server.job = SingleJob()
        print("Local Studio at", ORIGIN, flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
        finally:
            with server.job.lock:
                server.job.clear()
