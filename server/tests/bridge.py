"""Isolated HTTP acceptance for Rust UI bridge using disposable Redis and a mock webshop.
Run after cargo build: python3 server/tests/bridge.py. Never calls the real webshop.
"""
import http.server
import json
import os
import socket
import subprocess
import tempfile
import threading
import time
import urllib.request
import urllib.error
from pathlib import Path


def port():
    """Reserve a temporary loopback port for an isolated test service."""
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        return sock.getsockname()[1]


calls = []


class Webshop(http.server.BaseHTTPRequestHandler):
    """Minimal documented auth/me contract with intentionally short access lifetime."""

    def log_message(self, *_):
        """Suppress request logs so no credentials appear in test output."""

    def reply(self, status, data=None):
        """Send a JSON payload or an empty HTTP response."""
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self.end_headers()
        if data is not None:
            self.wfile.write(json.dumps(data).encode())

    def do_POST(self):
        """Verify forwarded login/refresh/logout request payloads."""
        body = json.loads(self.rfile.read(int(self.headers.get('Content-Length', 0))) or '{}')
        calls.append(self.path)
        if self.path == '/api/auth/register':
            assert set(body) == {'username', 'email', 'password'}
            if body['username'] == 'exists':
                return self.reply(409)
            return self.reply(201, {'id': 1, 'access_token': 'must-not-leak'})
        if self.path == '/api/auth/login' and body.get('password') != 'correct':
            return self.reply(401)
        if self.path == '/api/auth/logout':
            assert body['refresh_token'] in ('refresh-one', 'refresh-two')
            return self.reply(204)
        if self.path == '/api/auth/refresh':
            assert body['refresh_token'] == 'refresh-one'
        return self.reply(200, {
            'access_token': 'access-two' if self.path.endswith('refresh') else 'access-one',
            'refresh_token': 'refresh-two' if self.path.endswith('refresh') else 'refresh-one',
            'token_type': 'Bearer', 'expires_in': 3600 if self.path.endswith('refresh') else 1,
            'refresh_expires_in': 3600,
        })

    def do_GET(self):
        """Assert the UI injects a token but never its cookie into webshop requests."""
        calls.append(self.path)
        if self.path == '/api/posts':
            assert self.headers.get('Authorization') is None
            return self.reply(200, {'items': [], 'pagination': {'total': 0}})
        assert self.headers.get('Authorization') == 'Bearer access-two'
        assert self.headers.get('Cookie') is None
        self.reply(200, {'id': '1', 'username': 'admin'})


def run():
    """Exercise session security, token rotation and local revocation with real Redis."""
    rp, wp, up = port(), port(), port()
    backend = http.server.ThreadingHTTPServer(('127.0.0.1', wp), Webshop)
    threading.Thread(target=backend.serve_forever, daemon=True).start()
    redis = None
    ui = None
    with tempfile.TemporaryDirectory(prefix='webshop-bridge-') as temp:
        try:
            redis = subprocess.Popen(['redis-server', '--port', str(rp), '--bind', '127.0.0.1', '--save', '', '--appendonly', 'no', '--dir', temp], stdout=subprocess.DEVNULL)
            env = dict(os.environ, REDIS_URL=f'redis://127.0.0.1:{rp}/', WEBSHOP_URL=f'http://127.0.0.1:{wp}', UI_SERVER_ADDR=f'127.0.0.1:{up}', UI_ORIGINS=f'http://127.0.0.1:{up}', UI_COOKIE_SECURE='false')
            binary = Path('server/target/debug/webshop-ui-server').resolve()
            ui = subprocess.Popen([str(binary)], env=env, stdout=subprocess.DEVNULL)
            origin = f'http://127.0.0.1:{up}'

            def request(path, body=None, cookie=None, source=origin):
                """Make one UI request and retain statuses for negative test cases."""
                headers = {'Origin': source}
                if cookie:
                    headers['Cookie'] = cookie
                if body is not None:
                    headers['Content-Type'] = 'application/json'
                req = urllib.request.Request(origin + path, data=json.dumps(body).encode() if body is not None else None, headers=headers)
                try:
                    return urllib.request.urlopen(req, timeout=3)
                except urllib.error.HTTPError as error:
                    return error

            for _ in range(100):
                try:
                    if request('/health').status == 200:
                        break
                except OSError:
                    time.sleep(.1)
            else:
                raise AssertionError('UI server startup failed')
            assert request('/api/me').status == 401
            assert request('/api/posts').status == 200
            registered = request('/api/auth/register', {'username': 'new', 'email': 'a@example.com', 'password': 'correct'})
            assert registered.status == 204 and registered.read() == b''
            assert registered.headers.get('Set-Cookie') is None
            assert request('/api/auth/register', {'username': 'exists', 'email': 'a@example.com', 'password': 'correct'}).status == 409
            assert request('/api/auth/register', {'username': 'new', 'email': 'a@example.com', 'password': 'correct'}, source='https://evil.test').status == 403
            assert request('/api/auth/login', {'username': 'admin', 'password': 'correct'}, source='https://evil.test').status == 403
            assert request('/api/auth/login', {'username': 'admin', 'password': 'wrong'}).status == 401
            logged = request('/api/auth/login', {'username': 'admin', 'password': 'correct'})
            assert logged.status == 204
            assert logged.read() == b''
            cookie = logged.headers['Set-Cookie'].split(';')[0]
            assert 'HttpOnly' in logged.headers['Set-Cookie']
            assert 'access-one' not in cookie and 'refresh-one' not in cookie
            me = request('/api/me', cookie=cookie)
            assert me.status == 200
            assert json.loads(me.read())['username'] == 'admin'
            assert '/api/auth/refresh' in calls
            assert request('/api/auth/refresh', {'refresh_token': 'fake'}, cookie=cookie).status == 404
            assert request('/api/not-in-contract', cookie=cookie).status == 404
            rotated = request('/api/auth/login', {'username': 'admin', 'password': 'correct'}, cookie=cookie)
            assert rotated.status == 204
            assert request('/api/me', cookie=cookie).status == 401
            cookie = rotated.headers['Set-Cookie'].split(';')[0]
            assert request('/api/auth/logout', {}, cookie=cookie).status == 204
            assert request('/api/me', cookie=cookie).status == 401
            assert '/api/auth/logout' in calls
            assert request('/api/me', cookie='webshop_session=bad').status == 401
            print('Bridge acceptance passed: origin, credentials, opaque session, refresh, proxy, logout, revocation.')
        finally:
            for process in (ui, redis):
                if process:
                    process.terminate()
                    process.wait(timeout=5)
            backend.shutdown()


if __name__ == '__main__':
    run()
