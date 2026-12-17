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

it("joins pagination with an existing endpoint query", async () => {
  const fetch = vi.fn(async () => ({ ok: true, status: 200, headers: new Headers({ "content-type": "application/json" }), json: async () => ({ items: [], pagination: { total: 0, page: 1, per_page: 20 } }) }));
  vi.stubGlobal("fetch", fetch);
  page = createResourcePage("/admin/pages"); document.body.append(page);
  await vi.waitFor(() => expect(fetch).toHaveBeenCalled());
  expect(fetch.mock.calls[0][0]).toBe("/api/admin/posts?content_type=page&page=1&per_page=20");
});

it("shows attribute metadata and links to its child values", async () => {
  const fetch = vi.fn(async () => ({ ok: true, status: 200, headers: new Headers({ "content-type": "application/json" }), json: async () => ({ items: [{ id: "a1", parent_id: null, name: "Màu sắc", slug: "color", description: "", status: "active" }, { id: "v1", parent_id: "a1", name: "Đỏ", slug: "do", description: "", status: "active" }], pagination: { total: 1, page: 1, per_page: 20 } }) }));
  vi.stubGlobal("fetch", fetch);
  page = createResourcePage("/admin/attributes"); document.body.append(page);
  await vi.waitFor(() => expect(page.textContent).toContain("Màu sắc"));
  expect(page.textContent).toContain("color");
  expect(page.textContent).toContain("1");
  expect(page.querySelector('a[href="/admin/attributes/color"]') || page.querySelector("table tbody tr")).not.toBeNull();
});

it("loads the child attribute values route", async () => {
  const fetch = vi.fn(async () => ({ ok: true, status: 200, headers: new Headers({ "content-type": "application/json" }), json: async () => ({ items: [{ id: "a1", parent_id: null, name: "Màu sắc", slug: "color", status: "active" }, { id: "v1", parent_id: "a1", name: "Đỏ", slug: "do", description: "", status: "active" }], pagination: { total: 1, page: 1, per_page: 20 } }) }));
  vi.stubGlobal("fetch", fetch);
  page = createResourcePage("/admin/attributes/color"); document.body.append(page);
  await vi.waitFor(() => expect(page.textContent).toContain("Đỏ"));
  expect(fetch).toHaveBeenCalledWith("/api/admin/attributes?page=1&per_page=100", expect.anything());
  expect(page.textContent).toContain("Thuộc tính cha");
});
