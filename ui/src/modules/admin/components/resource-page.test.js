// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { createResourcePage } from "./resource-page.js";
let page;
afterEach(() => { page?.destroy(); document.body.replaceChildren(); vi.unstubAllGlobals(); });
it("reads the documented product Page and paginates without any write", async () => {
  const fetch = vi.fn(async () => ({ ok: true, status: 200, headers: new Headers({ 'content-type': 'application/json' }), json: async () => ({ items: [{ id: '1', name: 'Áo Linen', product_code: 'P1', status: 'published' }], pagination: { total: 25, page: 1, per_page: 20 } }) }));
  vi.stubGlobal('fetch', fetch);
  page = createResourcePage('/admin/products'); document.body.append(page);
  await vi.waitFor(() => expect(page.textContent).toContain('Áo Linen'));
  const next = [...page.querySelectorAll('button')].find((button) => button.textContent === 'Trang sau');
  next.click();
  await vi.waitFor(() => expect(fetch.mock.calls[1][0]).toBe('/api/admin/products?page=2&per_page=20'));
});
it("shows permission failures without leaving old rows visible", async () => {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 403 })));
  page = createResourcePage('/admin/orders'); document.body.append(page);
  await vi.waitFor(() => expect(page.querySelector('[role="alert"]').textContent).toContain('không có quyền'));
  expect(page.querySelectorAll('tbody tr')).toHaveLength(1);
});
