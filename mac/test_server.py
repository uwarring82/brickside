"""Offline unit and localhost integration tests. No credentials, models or microphone."""
import base64
import http.client
import io
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import threading
import unittest
from unittest.mock import patch
import wave

import server


MODEL = "tiny-local:latest"
TAG = {"name": MODEL, "details": {"format": "gguf"}}
PLAN = {"text": "Ein blaues Baumhaus im Park", "lang": "de", "role": "architect", "current": None}
ANSWER = {"kind": "treehouse", "color": "blue", "lot": 2, "reply": "Welche Farbe gefällt dir?"}


def mock_ollama(path, data=None, timeout=None):
    if path == "/api/status":
        return {"cloud": {"disabled": True}}
    if path == "/api/tags":
        return {"models": [TAG]}
    if path == "/api/chat":
        return {"done": True, "done_reason": "stop",
                "message": {"role": "assistant", "content": json.dumps(ANSWER)}}
    raise AssertionError(path)


def audio(frames=1600, rate=16000, channels=1, width=2):
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setparams((channels, width, rate, frames, "NONE", ""))
        w.writeframes(bytes(frames * width * channels))
    return {"lang": "de", "audio": base64.b64encode(buf.getvalue()).decode("ascii")}


class Planning(unittest.TestCase):
    def test_strict_input(self):
        server.check_plan(dict(PLAN, text="a" * 480, current={"lot": 1, "color": "pink", "kind": "ice"}))
        for update in ({"lang": "it"}, {"role": "system"}, {"text": "\x00"}, {"text": "   "},
                       {"text": "a" * 481}, {"text": []}, {"text": "\udc00"},
                       {"current": ANSWER}, {"current": {}}, {"model": "other"}):
            with self.subTest(update=update), self.assertRaises(ValueError):
                server.check_plan(dict(PLAN, **update))

    def test_all_deep_cove_lots(self):
        for lot in range(12):
            answer = dict(ANSWER, lot=lot, kind="3315", color="original")
            self.assertEqual(server.validate_answer(json.dumps(answer)), answer)

    def test_choice_and_text_validation(self):
        for update in ({"kind": "casino"}, {"color": "red"}, {"lot": True},
                       {"lot": 1.0}, {"lot": []}, {"lot": -1}, {"lot": 12},
                       {"reply": None}, {"reply": "x" * 181}, {"reply": " "},
                       {"reply": "<b>hello</b>"}, {"reply": "foo.example"},
                       {"reply": "https://example.org"}, {"reply": "hi@example.org"},
                       {"reply": "Hi\u202e"}, {"action": "place"}):
            with self.subTest(update=update), self.assertRaises(ValueError):
                server.validate_answer(json.dumps(dict(ANSWER, **update)))
        nulls = {"kind": None, "color": None, "lot": None, "reply": "Was magst du?"}
        self.assertEqual(server.validate_answer(json.dumps(nulls)), nulls)
        for malformed in ('{"lot":0,"lot":2}', 'null', '[1]', '{"n":NaN}'):
            with self.assertRaises(ValueError):
                server.parse_json(malformed)

    def test_model_selection(self):
        with patch.object(server, "ollama", side_effect=mock_ollama) as api:
            for name in ("tiny:cloud", "tiny:4b-cloud", "local/path", "other.host:443/name", "a@b", ""):
                self.assertFalse(server.installed_model(name))
            api.assert_not_called()
            self.assertTrue(server.installed_model("tiny-local"))
            self.assertFalse(server.installed_model("other"))

    def test_cloud_disabled_and_local_weights_required_before_text(self):
        for responses in ([{}], [{"cloud": {"disabled": False}}],
                          [{"cloud": {"disabled": True}}, {"models": []}],
                          [{"cloud": {"disabled": True}}, {"models": [dict(TAG, remote_host="remote")]}],
                          [{"cloud": {"disabled": True}}, {"models": [dict(TAG, remote_model="remote")]}],
                          [{"cloud": {"disabled": True}}, {"models": [dict(TAG, details={})]}]):
            with patch.object(server, "ollama", side_effect=responses) as api:
                with self.assertRaises(server.Unavailable):
                    server.plan(PLAN, MODEL)
                for call in api.call_args_list:
                    self.assertIn(call.args[0], ("/api/status", "/api/tags"))
                    self.assertEqual(len(call.args), 1)

    def test_turn_is_structured_local_and_stateless(self):
        with patch.object(server, "ollama", side_effect=mock_ollama) as api:
            self.assertEqual(server.plan(PLAN, MODEL), ANSWER)
            self.assertEqual(server.plan(dict(PLAN, lang="en", role="builder", text="garden"), MODEL), ANSWER)
        sent = api.call_args.args[1]
        self.assertEqual(sent["format"], server.SCHEMA)
        self.assertFalse(sent["stream"])
        self.assertNotIn("tools", sent)
        self.assertEqual([m["role"] for m in sent["messages"]], ["system", "user"])
        self.assertIn("English", sent["messages"][0]["content"])
        self.assertNotIn(PLAN["text"], str(sent))
        self.assertEqual(json.loads(sent["messages"][1]["content"]), {"text": "garden", "current": None})

    def test_failed_or_untrusted_output(self):
        good = mock_ollama("/api/chat")
        for update in ({"done": False}, {"done_reason": "length"}, {"remote_model": "cloud"},
                       {"message": {"role": "assistant", "content": "<html>"}},
                       {"message": dict(good["message"], tool_calls=[{}])}):
            with patch.object(server, "installed_model", return_value=True), \
                    patch.object(server, "ollama", return_value=dict(good, **update)), \
                    self.assertRaises(server.Unavailable):
                server.plan(PLAN, MODEL)

    def test_http_does_not_follow_redirects(self):
        with patch.object(http.client, "HTTPConnection") as conn:
            conn.return_value.getresponse.return_value.status = 302
            self.assertFalse(server.installed_model(MODEL))
            conn.assert_called_once_with("127.0.0.1", 11434, timeout=2)
            conn.return_value.request.assert_called_once_with("GET", "/api/status")


class Speech(unittest.TestCase):
    def test_audio_boundary(self):
        self.assertEqual(len(server.decode_wav(audio(240000))), 480044)
        empty = audio(0)
        short = audio()
        for bad in (empty, audio(240001), audio(rate=8000), audio(width=1), audio(channels=2),
                    dict(short, lang="zz"), dict(short, audio="!"), dict(short, audio=short["audio"][:-4]),
                    dict(short, audio=short["audio"] + "AAAA"), dict(short, path="bad")):
            with self.assertRaises(ValueError):
                server.decode_wav(bad)

    def test_cli_stdin_only(self):
        note = audio()
        with patch.object(subprocess, "run") as run:
            run.return_value.stdout = b"  Park\nbitte!  "
            result = server.listen(note, sys.executable, Path(__file__))
            self.assertEqual(result, {"text": "Park bitte!"})
            self.assertEqual(run.call_args.args[0][-2:], ["-f", "-"])
            self.assertEqual(run.call_args.kwargs["input"], server.decode_wav(note))
            self.assertNotIn("shell", run.call_args.kwargs)
            run.return_value.stdout = b"https://untrusted.example"
            with self.assertRaises(server.Unavailable):
                server.listen(note, sys.executable, Path(__file__))
            run.side_effect = subprocess.TimeoutExpired("whisper", 30)
            with self.assertRaises(server.Unavailable):
                server.listen(note, sys.executable, Path(__file__))


class LocalHTTP(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = server.LocalServer(MODEL, port=0)
        cls.thread = threading.Thread(target=cls.app.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.app.shutdown()
        cls.thread.join()
        cls.app.server_close()

    def request(self, method="GET", path="/", body=None, **headers):
        conn = http.client.HTTPConnection(server.HOST, self.app.server_port, timeout=3)
        try:
            conn.request(method, path, body=body, headers=headers)
            res = conn.getresponse()
            self.assertIsNone(res.getheader("Access-Control-Allow-Origin"))
            self.assertEqual(res.getheader("Cache-Control"), "no-store")
            self.response_headers = res.headers
            return res.status, res.read(), res.getheader("Location")
        finally:
            conn.close()

    def post(self, data, path="/api/plan", **headers):
        origin = "http://" + self.app.authority
        defaults = {"Origin": origin, "Content-Type": "application/json"}
        return self.request("POST", path, json.dumps(data), **{**defaults, **headers})

    def test_static_only_allowed_files(self):
        self.assertEqual(self.request(), (302, b"", "/05/"))
        with tempfile.TemporaryDirectory() as tmp, patch.object(server, "ROOT", Path(tmp).resolve()):
            (server.ROOT / "05").mkdir()
            (server.ROOT / "05/index.html").write_text("lake")
            self.assertEqual(self.request(path="/05/")[:2], (200, b"lake"))
            (server.ROOT / "04").mkdir()
            (server.ROOT / "04/index.html").write_text("spoken")
            self.assertEqual(self.request(path="/04/")[:2], (200, b"spoken"))
            (server.ROOT / "03").mkdir()
            (server.ROOT / "03/index.html").write_text("game")
            (server.ROOT / "03/leak.js").symlink_to(Path(__file__).resolve())
            self.assertEqual(self.request(path="/03/")[:2], (200, b"game"))
            for path in ("/03/leak.js", "/03/../mac/server.py", "/03/%2e%2e/mac/server.py",
                         "/lib/", "/mac/server.py", "/.git/config", "/01/", "/03/.hidden.js"):
                self.assertEqual(self.request(path=path)[0], 404)

    def test_spoken_lines(self):
        path = "/04/audio/mila-hallo.mp3"
        with tempfile.TemporaryDirectory() as tmp, patch.object(server, "ROOT", Path(tmp).resolve()):
            folder = server.ROOT / "04/audio"
            folder.mkdir(parents=True)
            data = b"0123456789"
            (folder / "mila-hallo.mp3").write_bytes(data)
            self.assertEqual(self.request(path=path)[:2], (200, data))
            self.assertEqual(self.request("HEAD", path)[:2], (200, b""))
            self.assertEqual(self.response_headers["Content-Length"], "10")
            self.assertEqual(self.response_headers["Content-Type"], "audio/mpeg")
            self.assertEqual(self.response_headers["Accept-Ranges"], "bytes")
            self.assertEqual(self.request(path=path, Origin="https://other.invalid")[0], 403)
            (folder / "leak.mp3").symlink_to(Path(__file__).resolve())
            self.assertEqual(self.request(path="/04/audio/leak.mp3")[0], 404)
            for outside in ("03/audio", "04", "lib"):
                d = server.ROOT / outside
                d.mkdir(parents=True, exist_ok=True)
                (d / "bad.mp3").write_bytes(data)
                self.assertEqual(self.request(path=f"/{outside}/bad.mp3")[0], 404)

    def test_mp3_single_byte_ranges(self):
        path = "/04/audio/bo-hallo.mp3"
        with tempfile.TemporaryDirectory() as tmp, patch.object(server, "ROOT", Path(tmp).resolve()):
            folder = server.ROOT / "04/audio"
            folder.mkdir(parents=True)
            data = b"0123456789"
            (folder / "bo-hallo.mp3").write_bytes(data)
            for query, first, last in (("0-1", 0, 1), ("5-", 5, 9), ("-3", 7, 9),
                                       ("4-4", 4, 4), ("0-90", 0, 9), ("-90", 0, 9)):
                with self.subTest(query=query):
                    self.assertEqual(self.request(path=path, Range=f"bytes={query}")[:2],
                                     (206, data[first:last + 1]))
                    self.assertEqual(self.response_headers["Content-Type"], "audio/mpeg")
                    self.assertEqual(self.response_headers["Content-Range"], f"bytes {first}-{last}/10")
                    self.assertEqual(self.response_headers["Content-Length"], str(last - first + 1))
                    self.assertEqual(self.response_headers["Accept-Ranges"], "bytes")
            for query in ("10-", "3-1", "-0", "x", "-", "0-1,4-5", "9" * 100 + "-"):
                with self.subTest(query=query):
                    self.assertEqual(self.request(path=path, Range=f"bytes={query}")[:2], (416, b""))
                    self.assertEqual(self.response_headers["Content-Range"], "bytes */10")

    def test_host_and_origin(self):
        self.assertEqual(self.request(Host="other.local")[0], 403)
        self.assertEqual(self.request("POST", "/api/plan", body="{}")[0], 403)
        for origin in ("null", "http://localhost:8765", "https://" + self.app.authority,
                       "http://" + self.app.authority + ".example"):
            self.assertEqual(self.post(PLAN, Origin=origin)[0], 403)
        self.assertEqual(self.post(PLAN, **{"Sec-Fetch-Site": "cross-site"})[0], 403)
        self.assertNotEqual(self.request("OPTIONS", "/api/plan")[0], 200)

    def test_bad_request(self):
        self.assertEqual(self.post(PLAN, **{"Content-Type": "text/plain"})[0], 415)
        self.assertEqual(self.post("", path="/api/pull")[0], 404)
        self.assertEqual(self.post("x" * 8192)[0], 413)
        self.assertEqual(self.post({"text": "x"})[0], 400)
        self.assertEqual(self.post(audio(rate=8000), path="/api/listen")[0], 400)

    def test_end_to_end_with_fake_local_engines(self):
        class FakeDaemon(server.BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass

            def do_GET(self):
                raw = json.dumps(mock_ollama(self.path)).encode()
                self.send_response(200)
                self.send_header("Content-Length", str(len(raw)))
                self.end_headers()
                self.wfile.write(raw)

            def do_POST(self):
                self.server.received = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
                self.do_GET()

        with server.ThreadingHTTPServer(("127.0.0.1", 0), FakeDaemon) as daemon:
            thread = threading.Thread(target=daemon.serve_forever, daemon=True)
            thread.start()
            try:
                with patch.object(server, "OLLAMA_PORT", daemon.server_port):
                    status, raw, _ = self.post(PLAN)
                    self.assertEqual(status, 200)
                    self.assertEqual(json.loads(raw), ANSWER)
                    self.assertEqual(daemon.received["model"], MODEL)
                    self.assertEqual(daemon.received["format"], server.SCHEMA)
            finally:
                daemon.shutdown()
                thread.join()

        with tempfile.TemporaryDirectory() as tmp:
            cli = Path(tmp) / "whisper-cli"
            cli.write_text("#!/bin/sh\ntest \"$8\" = - || exit 1\ntest \"$(head -c 4)\" = RIFF || exit 1\nprintf Garten\n")
            cli.chmod(0o700)
            with patch.object(self.app, "cli", str(cli)), patch.object(self.app, "weights", Path(__file__)):
                status, raw, _ = self.post(audio(), path="/api/listen")
                self.assertEqual(status, 200)
                self.assertEqual(json.loads(raw), {"text": "Garten"})
                self.assertEqual(list(Path(tmp).iterdir()), [cli])

    def test_json_routes(self):
        with patch.object(server, "ollama", side_effect=mock_ollama):
            status, body, _ = self.request(path="/api/status")
            self.assertEqual(status, 200)
            self.assertEqual(json.loads(body), {"model": True, "voice": False})
            status, body, _ = self.post(PLAN)
            self.assertEqual(status, 200)
            self.assertEqual(json.loads(body), ANSWER)
            self.assertEqual(self.post(audio(), path="/api/listen")[0], 503)
        with patch.object(server, "ollama", side_effect=server.Unavailable):
            self.assertFalse(json.loads(self.request(path="/api/status")[1])["model"])
            status, body, _ = self.post(PLAN)
            self.assertEqual(status, 503)
            self.assertNotIn(PLAN["text"], body.decode())
        with self.app.worker:
            self.assertEqual(self.post(PLAN)[0], 429)


if __name__ == "__main__":
    unittest.main()
