// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { createRegisterPage, createForgotPasswordPage } from "./index.js";
let page;
afterEach(() => { page?.destroy(); document.body.replaceChildren(); });
it("validates password confirmation and submits only the registration contract", async () => {
  const register = vi.fn().mockResolvedValue(null);
  page = createRegisterPage({ onRegister: register }); document.body.append(page);
  const [username, email, password, confirm] = page.querySelectorAll('input');
  username.value = ' admin '; email.value = 'admin@example.com'; password.value = ' secret '; confirm.value = 'wrong';
  const form = page.querySelector('form');
  form.dispatchEvent(new Event('submit', { cancelable: true }));
  expect(register).not.toHaveBeenCalled(); expect(page.textContent).toContain('không khớp');
  confirm.value = ' secret '; form.dispatchEvent(new Event('submit', { cancelable: true }));
  expect(register.mock.calls[0][0]).toEqual({ username: 'admin', email: 'admin@example.com', password: ' secret ' });
  await vi.waitFor(() => expect(page.textContent).toContain('Tạo tài khoản thành công'));
  expect(password.value).toBe('');
  expect(page.querySelector('a[aria-label="Webshop - Trang chủ"]').classList.contains('w-1/2')).toBe(true);
});
it("does not claim to send a recovery email without an API", async () => {
  page = createForgotPasswordPage(); document.body.append(page);
  page.querySelector('input').value = 'user@example.com';
  page.querySelector('form').dispatchEvent(new Event('submit', { cancelable: true }));
  await vi.waitFor(() => expect(page.querySelector('[role="alert"]').textContent).toContain('chưa khả dụng'));
  expect(page.querySelector('a[href="/login"]')).not.toBeNull();
});
