"""Small tests for installation integrity and local Studio boundaries."""
import base64
import http.client
import io
import json
import subprocess
import sys
import tempfile
import threading
import time
import unittest
import uuid
from pathlib import Path

from generate import checked_image
from prepare import verify
from serve import Handler, HOST, ORIGIN, LocalServer, SingleJob, unpack


def echo(send, payload):
    # Deliberate transport fixture. No model behavior or quality is tested here.
    send.send_bytes(base64.b64decode(payload["garment"].split(",")[1]))
    send.close()


class StudioTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = LocalServer(("127.0.0.1", 0), Handler)
        cls.server.job = SingleJob(target=echo)
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.image = (Path(__file__).resolve().parents[1] / "dist/icon-192.png").read_bytes()
        payload = "data:image/png;base64," + base64.b64encode(cls.image).decode()
        cls.valid = dict(person=payload, garment=payload, category="tops", steps=20)

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.server.job.clear()

    def call(self, method, path, data=None, key="", host=HOST, origin=ORIGIN):
        conn = http.client.HTTPConnection(*self.server.server_address, timeout=10)
        conn.request(method, path, json.dumps(data), {"Host": host, "Origin": origin,
                     "X-DrapeFree": key, "Content-Type": "application/json"})
        res = conn.getresponse()
        self.assertIsNone(res.getheader("Access-Control-Allow-Origin"))
        body = res.read()
        conn.close()
        return res.status, body

    def test_model_worker_cannot_open_sockets(self):
        subprocess.run([sys.executable, "-c", """
from isolation import isolate_inference
import errno, socket, threading

isolate_inference()
blocked = []
def check():
    for family in (socket.AF_INET, socket.AF_INET6, socket.AF_UNIX):
        try:
            socket.socket(family).close()
        except PermissionError as error:
            if error.errno == errno.EPERM:
                blocked.append(family)
check()
worker = threading.Thread(target=check)
worker.start()
worker.join()
assert len(blocked) == 6, blocked
"""], cwd=Path(__file__).resolve().parent, check=True)

    def test_checksums_and_image_validation(self):
        with tempfile.TemporaryDirectory() as folder:
            f = Path(folder)/"broken"
            f.write_bytes(b"not weights")
            self.assertRaises(ValueError, verify, f, "0"*64)
        self.assertRaises(OSError, checked_image, io.BytesIO(b"invalid"))
        self.assertRaises(ValueError, unpack, "https://example.com")
        with unpack(self.valid["person"]) as image:
            self.assertEqual(image.mode, "RGB")
            self.assertEqual(image.size, (192, 192))

    def test_access_and_inputs(self):
        key = str(uuid.uuid4())
        self.assertEqual(self.call("GET", "/")[0], 200)
        self.assertEqual(self.call("GET", "/../studio/serve.py")[0], 404)
        self.assertEqual(self.call("GET", "/", host="example.org")[0], 403)
        self.assertEqual(self.call("POST", "/studio/start", self.valid, key, origin="https://example.org")[0], 403)
        self.assertEqual(self.call("POST", "/studio/start", self.valid)[0], 403)
        self.assertEqual(self.call("POST", "/studio/start", dict(self.valid, steps=999), key)[0], 400)
        self.assertEqual(self.call("POST", "/studio/start", dict(self.valid, person="bad"), key)[0], 400)

    def test_single_use_and_cancel(self):
        key = str(uuid.uuid4())
        self.assertEqual(self.call("POST", "/studio/start", self.valid, key)[0], 202)
        self.assertEqual(self.call("POST", "/studio/start", self.valid, key)[0], 409)
        self.assertEqual(self.call("POST", "/studio/poll", {}, str(uuid.uuid4()))[0], 404)
        for _ in range(100):
            status, body = self.call("POST", "/studio/poll", {}, key)
            if status != 202:
                break
            time.sleep(.1)
        self.assertEqual(status, 200)
        self.assertTrue(body == self.image)
        self.assertEqual(self.call("POST", "/studio/poll", {}, key)[0], 404)
        self.assertEqual(self.call("POST", "/studio/start", self.valid, key)[0], 202)
        self.assertEqual(self.call("POST", "/studio/cancel", {}, key)[0], 204)
        self.assertIsNone(self.server.job.process)


if __name__ == "__main__":
    unittest.main()
