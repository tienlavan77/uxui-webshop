// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { createRouter } from "./router.js";

let router;
afterEach(() => { router?.destroy(); document.body.replaceChildren(); vi.unstubAllGlobals(); });
const response = (status, body = null) => ({ ok: status >= 200 && status < 300, status, headers: new Headers({ 'content-type': 'application/json' }), json: async () => body });

it("redirects protected routes to login, submits through the UI server and returns to next", async () => {
  history.replaceState(null, "", "/admin/orders");
  let loggedIn = false;
  const fetch = vi.fn(async (path) => {
    if (path === '/api/auth/login') { loggedIn = true; return response(204); }
    return loggedIn ? response(200, { username: 'admin' }) : response(401);
  });
  vi.stubGlobal('fetch', fetch);
  const mount = document.createElement('main'); document.body.append(mount);
  router = createRouter(mount);
  await vi.waitFor(() => expect(mount.querySelector('form')).not.toBeNull());
  expect(location.pathname).toBe('/login');
  expect(new URLSearchParams(location.search).get('next')).toBe('/admin/orders');
  const [user, password] = mount.querySelectorAll('input'); user.value = 'admin'; password.value = 'secret';
  mount.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  await vi.waitFor(() => expect(location.pathname).toBe('/admin/orders'));
  await vi.waitFor(() => expect(mount.querySelector('h1')?.textContent).toBe('Đơn hàng'));
});

it("skips login for a valid session and replaces an unsafe next with home", async () => {
  history.replaceState(null, "", "/login?next=https://evil.test");
  vi.stubGlobal('fetch', vi.fn(async () => response(200, { username: 'admin' })));
  const mount = document.createElement('main'); document.body.append(mount);
  router = createRouter(mount);
  await vi.waitFor(() => expect(location.pathname).toBe('/'));
  expect(mount.querySelector('form')).toBeNull();
});

it("does not mount stale login UI after navigating away during a session request", async () => {
  history.replaceState(null, "", "/login");
  let finish;
  vi.stubGlobal('fetch', vi.fn(() => new Promise((resolve) => { finish = resolve; })));
  const mount = document.createElement('main'); document.body.append(mount);
  router = createRouter(mount);
  history.replaceState(null, "", "/"); window.dispatchEvent(new PopStateEvent('popstate'));
  finish(response(401));
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(location.pathname).toBe('/'); expect(mount.querySelector('form')).toBeNull();
});


it.each([401, 403, 500, 503, 'network'])("redirects an unverifiable admin session (%s) to login", async (failure) => {
  history.replaceState(null, "", "/admin/products?page=2");
  vi.stubGlobal('fetch', vi.fn(async () => {
    if (failure === 'network') throw new TypeError('Network unavailable');
    return response(failure);
  }));
  const mount = document.createElement('main'); document.body.append(mount);
  router = createRouter(mount);
  await vi.waitFor(() => expect(mount.querySelector('form')).not.toBeNull());
  expect(location.pathname).toBe('/login');
  expect(new URLSearchParams(location.search).get('next')).toBe('/admin/products?page=2');
  expect(mount.querySelector('.admin-app')).toBeNull();
});
