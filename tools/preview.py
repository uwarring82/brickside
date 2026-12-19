"""Loopback-only preview of the static game. Run from any directory."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys


class Preview(ThreadingHTTPServer):
    # Older Python versions queue only five requests, fewer than the
    # parallel connections a browser can open for game modules.
    request_queue_size = 32


class Handler(SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8125
    root = Path(__file__).resolve().parents[1]
    with Preview(('127.0.0.1', port), partial(Handler, directory=root)) as server:
        print(f'Brickside · http://127.0.0.1:{server.server_port}/', flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
