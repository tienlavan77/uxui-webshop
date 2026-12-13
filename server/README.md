# Rust UI server: webshop session and API bridge

Axum serves the built UI, stores access/refresh tokens exclusively in Redis,
and forwards documented webshop routes with each user's bearer token. No SQL
connection is used by this server. Backend contract: `docs/webshop-backend/`.

## Development

Run from the project root. Start Redis separately. Copy `.env.example` to a
local `.env` and export the variables (Cargo does not load `.env` automatically).
Nếu không export `.env`, mặc định development vẫn cho phép Vite ở localhost
và dùng cookie không `Secure`; production bắt buộc cấu hình rõ các biến bên dưới.
Only source a local environment file you trust:

```bash
set -a
. ./.env
set +a
cargo run --locked --manifest-path server/Cargo.toml
```

Run `npm run dev` in another terminal. Vite forwards `/api` to Rust on port
3030; retain the browser Origin header for CSRF checks. Add the exact Vite
origin to `UI_ORIGINS` if using another host or port.

- `POST /api/auth/login`: documented `{username,password}`; returns 204 and an
  HttpOnly session cookie, never tokens.
- `GET /api/me`: checks the Redis session and retrieves the current webshop user.
- `POST /api/auth/logout`: revokes the refresh token upstream, deletes Redis
  session and expires cookie. Upstream failure does not keep the local session.
- Remaining API paths: allowlisted by method and path from `api-crud.md`.
  Public read routes do not require a UI session or forward user tokens.
  Auth token endpoints are not available through the generic proxy.
- Expiring access tokens rotate under a Redis lock; concurrent refresh receives
  409 and can be retried. Session lifetime is capped at 30 days and never extended
  beyond the original refresh/session deadline.
- Writes require an exact configured Origin, including login/logout. This is
  the initial same-origin CSRF policy; do not enable permissive CORS.
- `/login`, `/admin` and admin deep links serve the built shell. Missing assets
  and unknown API routes return errors rather than the application HTML.

## Production

```bash
npm ci
npm run build
cargo build --locked --release --manifest-path server/Cargo.toml
./server/target/release/webshop-ui-server
```

Configure `UI_COOKIE_SECURE=true`, `UI_ORIGINS=https://your-domain.example`,
`WEBSHOP_URL`, `REDIS_URL` and `UI_DIST_DIR` in the service environment. Bind
Rust to loopback behind HTTPS reverse proxy. Redis must be private and use
suitable authentication, persistence and access controls. Do not commit secrets.
No Node.js process is needed in production.

## Validation

```bash
cargo fmt --manifest-path server/Cargo.toml --check
cargo test --locked --manifest-path server/Cargo.toml
cargo build --locked --manifest-path server/Cargo.toml
python3 server/tests/bridge.py
npm run check
```

The acceptance script starts disposable Redis and a mock webshop on random
loopback ports. It tests login rejection/success, origin protection, opaque
cookies, token refresh, proxy and logout without accessing real webshop data.

## Remaining work

Production rate limits should be set on login and proxy at the reverse proxy
or equivalent service layer. Article template rendering and generated page
storage are separate plan steps, not part of this auth/proxy implementation.
Inbox/notification/translation APIs are not documented by webshop and remain
UI previews. Dashboard metrics remain explicitly marked demonstration data.

## shopui CLI

Build once on the development machine:

```bash
cargo build --locked --manifest-path server/Cargo.toml --bin shopui
server/target/debug/shopui --help
server/target/debug/shopui release --version v0.1.0 --package
```

This builds Vite and both Rust binaries and writes `releases/v0.1.0/` plus a
Linux GNU archive and SHA-256 file. Target is the full Rust compiler triple. Initial support is Linux GNU x86_64 or
native aarch64; GitHub CI publishes x86_64 built on Ubuntu 22.04. No cross-build
or musl artifacts are claimed. Do not install a different target/ABI.

On the VPS, from the desired installation directory:

```bash
./shopui-linux-x86_64 install --dir "$PWD" --version v0.1.0
```

Or install from an already verified local artifact:

```bash
./shopui install --dir /home/user/shopui --release ./releases/v0.1.0
```

Install registers `~/.local/bin/shopui`, refusing to replace another
installation's command. Ensure `~/.local/bin` is in PATH. With `--no-bind`, run `<root>/bin/shopui bind` later. Config is created at `config/ui.env` with
mode 0600; edit it for the real domain, Redis and upstream before starting.

```bash
shopui service
# Run the systemctl --user enable --now command printed by shopui service.
shopui status
shopui health
shopui update
shopui rollback
shopui restart
shopui releases
```

Updates and rollback require the configured systemd user service; failure to
restart or become healthy restores the original current link. Enable user
lingering with your system administrator if the service must survive logout.
`shopui service` writes only a user unit; it does not elevate privileges.
Config and data/pages survive updates. The CLI path tracks current/shopui so
updates also update the installed CLI. Failed candidates remain available for
inspection; no automatic destructive pruning is performed.

Checksums detect corruption; signing keys are not configured yet. Release
artifacts are currently trusted through HTTPS and control of the GitHub repo,
not through an independent publisher signature. GitHub workflow is added but
has not been run/published by this task. No release is uploaded without a tag.

`/health` now reports the running release version in JSON; `/ready` checks
Redis and webshop. CLI health requires the expected current version and
readiness, so an unrelated process on the configured port cannot pass activation.

CLI integration acceptance:

```bash
python3 server/tests/cli_release.py
```


### Publish GitHub bằng một lệnh

Từ source root, sau khi commit mọi thay đổi:

```bash
shopui release --version v0.1.1 --publish
```

CLI yêu cầu working tree sạch, remote đúng repository và `gh auth status`; nó
tạo tag, push branch/tag atomic, tạo GitHub Release và upload artifact. Không tự
commit hoặc force push. Nếu chỉ muốn build local dùng `--package` (không publish).
