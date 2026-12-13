// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createTopbarActions } from "./topbar-actions.js";
let actions;
beforeEach(() => {
  const entries = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, value),
    clear: () => entries.clear(),
  });
});
afterEach(() => { actions?.destroy(); document.body.replaceChildren(); window.localStorage.clear(); vi.unstubAllGlobals(); });
it("opens one panel, dismisses with Escape and marks notifications read", () => {
  actions = createTopbarActions(); document.body.append(actions.element);
  const [notifications, inbox] = actions.element.querySelectorAll('button[aria-controls]');
  notifications.click();
  expect(notifications.getAttribute('aria-expanded')).toBe('true');
  const read = [...actions.element.querySelectorAll('button')].find((button) => button.textContent.includes('Đánh dấu'));
  read.click(); expect(notifications.getAttribute('aria-label')).toContain('không có chưa đọc');
  inbox.click(); expect(notifications.getAttribute('aria-expanded')).toBe('false');
  inbox.focus(); inbox.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  expect(inbox.getAttribute('aria-expanded')).toBe('false');
  expect(document.activeElement).toBe(inbox);
});
it("saves a language preference and keeps profile honest about session state", () => {
  actions = createTopbarActions(); document.body.append(actions.element);
  const select = actions.element.querySelector('select'); select.value = 'en'; select.dispatchEvent(new Event('change'));
  expect(window.localStorage.getItem('webshop-language')).toBe('en');
  expect(actions.element.textContent).toContain('Bạn chưa đăng nhập');
  actions.destroy();
  const trigger = actions.element.querySelector('button'); trigger.click();
  expect(trigger.getAttribute('aria-expanded')).toBe('false');
});
