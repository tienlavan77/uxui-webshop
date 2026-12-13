// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { createLoginForm } from "./index.js";
import { auth, safeNext } from "../../services/auth.js";
let form;
afterEach(() => { form?.destroy(); document.body.replaceChildren(); vi.unstubAllGlobals(); });
it.each(["https://evil.test", "//evil.test", "/\\evil.test", "/%2f%2fevil", "/login?next=/login", "/foo/../login"])("rejects unsafe return path %s", (path) => expect(safeNext(path)).toBe("/"));
it("preserves safe internal route and query", () => expect(safeNext("/admin/orders?page=2")).toBe("/admin/orders?page=2"));
it("validates fields, blocks repeated submits, clears stale errors and aborts on unmount", async () => {
  let finish;
  const submit = vi.fn(() => new Promise((resolve) => { finish = resolve; }));
  form = createLoginForm({ onSubmit: submit }); document.body.append(form);
  const send = () => form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  send(); expect(submit).not.toHaveBeenCalled();
  const [username, password] = form.querySelectorAll("input");
  expect(document.activeElement).toBe(username);
  username.value = " admin "; password.value = " secret ";
  send(); send(); expect(submit).toHaveBeenCalledTimes(1);
  expect(submit.mock.calls[0][0]).toEqual({ username: "admin", password: " secret " });
  expect(username.hasAttribute("aria-describedby")).toBe(false);
  expect(form.querySelector('button[type="submit"]').disabled).toBe(true);
  const signal = submit.mock.calls[0][1].signal;
  form.destroy(); expect(signal.aborted).toBe(true);
  finish(); await Promise.resolve();
});
it("normalizes a network failure and never calls webshop directly", async () => {
  const fetch = vi.fn().mockRejectedValue(new TypeError("network")); vi.stubGlobal("fetch", fetch);
  await expect(auth.login({ username: "admin", password: "secret" })).rejects.toThrow("Không thể kết nối");
  expect(fetch.mock.calls[0][0]).toBe("/api/auth/login");
  expect(fetch.mock.calls[0][1].credentials).toBe("same-origin");
});

it("reveals and conceals the password without submitting or changing its value", () => {
  const submit = vi.fn();
  form = createLoginForm({ onSubmit: submit }); document.body.append(form);
  const password = form.querySelector('[name="password"]'); password.value = ' secret ';
  const toggle = form.querySelector('[aria-controls="login-password"]');
  toggle.click(); expect(password.type).toBe('text'); expect(toggle.getAttribute('aria-pressed')).toBe('true');
  toggle.click(); expect(password.type).toBe('password'); expect(password.value).toBe(' secret ');
  expect(submit).not.toHaveBeenCalled();
});
