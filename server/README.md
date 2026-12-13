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
