"""Exercise the real shopui binary in isolated roots, with a fake service adapter and health server."""
import hashlib
import http.server
import json
import os
from pathlib import Path
import subprocess
import tempfile
import threading


def digest(path):
    """Hash fixture files exactly as the CLI does."""
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main():
    """Verify install, short command, update, rollback, corruption rejection and data preservation."""
    binary = Path(os.environ.get('SHOPUI_TEST_BINARY', 'server/target/debug/shopui')).resolve()
    target = subprocess.check_output(['rustc', '-vV'], text=True).split('host: ')[1].splitlines()[0]
    with tempfile.TemporaryDirectory(prefix='shopui-acceptance-', dir=os.environ.get('SHOPUI_TEST_TMPDIR')) as temp:
        base = Path(temp).resolve()
        home = base / 'home'
        root = home / 'ssd mount/shopui'
        home.mkdir()
        fake_bin = base / 'tools'
        fake_bin.mkdir()
        control = fake_bin / 'systemctl'
        control.write_text('#!/bin/sh\nexit 0\n')
        control.chmod(0o755)
        env = dict(os.environ, HOME=str(home), PATH=str(fake_bin) + ':' + os.environ['PATH'])

        def invoke(*args, success=True):
            """Run the real CLI, retaining diagnostics on unexpected exit codes."""
            result = subprocess.run([str(binary), *args], env=env, capture_output=True, text=True)
            assert (result.returncode == 0) == success, result.stderr + result.stdout
            return result

        def artifact(version):
            """Create a verified local release with an executable CLI and minimal UI build."""
            source = base / version
            (source / 'ui/dist').mkdir(parents=True)
            (source / 'ui/dist/index.html').write_text('<main>demo</main>')
            (source / 'shopui').write_bytes(binary.read_bytes())
            (source / 'shopui').chmod(0o755)
            subprocess.run(['strip', '--strip-debug', str(source / 'shopui')], check=True)
            (source / 'webshop-ui-server').write_bytes(b'placeholder fixture')
            (source / 'webshop-ui-server').chmod(0o755)
            manifest = {'version': version, 'target': target, 'files': []}
            for file in sorted(source.rglob('*')):
                if file.is_file():
                    manifest['files'].append({'path': file.relative_to(source).as_posix(), 'bytes': file.stat().st_size, 'sha256': digest(file)})
            (source / 'manifest.json').write_text(json.dumps(manifest))
            (source / 'manifest.json.sha256').write_text(digest(source / 'manifest.json') + '  manifest.json\n')
            return source

        first, second, third = [artifact(v) for v in ('v0.1.0', 'v0.2.0', 'v0.3.0')]
        invoke('install', '--dir', str(root), '--release', str(first))
        assert (home / '.local/bin/shopui').is_symlink()
        bound = subprocess.run([str(home / '.local/bin/shopui'), 'status'], env=env, capture_output=True, text=True)
        assert bound.returncode == 0 and str(root) in bound.stdout
        assert (root / 'config/ui.env').stat().st_mode & 0o777 == 0o600
        (root / 'data/pages/article.html').write_text('persistent article')

        class Health(http.server.BaseHTTPRequestHandler):
            """Declare v0.3.0 unhealthy to exercise automatic rollback."""
            def log_message(self, *_):
                """Keep acceptance output free of HTTP noise."""
            def do_GET(self):
                """Simulate readiness belonging to the currently active release."""
                self.send_response(503 if (root / 'current').resolve().name == 'v0.3.0' else 200)
                self.end_headers()
                self.wfile.write(json.dumps({'status': 'ok', 'version': (root / 'current').resolve().name}).encode())

        server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Health)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            config = root / 'config/ui.env'
            config.write_text(f'UI_SERVER_ADDR=127.0.0.1:{server.server_port}\nKEEP_ME=secret-value\n')
            original_config = config.read_bytes()
            invoke('service', '--dir', str(root))
            unit = next((home / '.config/systemd/user').glob('shopui-*.service'))
            assert str(root) in unit.read_text()
            invoke('update', '--dir', str(root), '--release', str(second))
            assert (root / 'current').resolve().name == 'v0.2.0'
            assert (root / 'previous').resolve().name == 'v0.1.0'
            invoke('health', '--dir', str(root))
            invoke('update', '--dir', str(root), '--release', str(third), success=False)
            assert (root / 'current').resolve().name == 'v0.2.0'
            invoke('rollback', '--dir', str(root))
            assert (root / 'current').resolve().name == 'v0.1.0'
            assert config.read_bytes() == original_config
            assert (root / 'data/pages/article.html').read_text() == 'persistent article'
            (second / 'shopui').write_text('tampered')
            invoke('install', '--dir', str(base / 'bad'), '--release', str(second), '--no-bind', success=False)
            print('CLI acceptance passed: install/bind/discovery/service/update/health/rollback/corruption/data preservation.')
        finally:
            server.shutdown()


if __name__ == '__main__':
    main()
