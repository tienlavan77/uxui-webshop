// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { createResourcePage } from "../components/resource-page.js";

let page;
afterEach(() => { page?.destroy(); document.body.replaceChildren(); vi.unstubAllGlobals(); delete HTMLDialogElement.prototype.showModal; delete HTMLDialogElement.prototype.close; });

it.each([["/admin/tags", "tag", "Tag bài viết"], ["/admin/product-tags", "product_tag", "Tag sản phẩm"]])("loads and edits %s using the correct term type", async (path, type, title) => {
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", { configurable: true, value() { this.setAttribute("open", ""); } });
  Object.defineProperty(HTMLDialogElement.prototype, "close", { configurable: true, value() { this.removeAttribute("open"); } });
  const item = { id: "19", name: "Khuyến mãi", slug: "khuyen-mai", status: "active", parent_id: null };
  const fetch = vi.fn(async (_url, options) => ({ ok: true, status: 200, headers: new Headers({ "content-type": "application/json" }), json: async () => options.method === "PUT" ? { ...item, name: "Tên chuẩn" } : { items: [item], pagination: { total: 1, page: 1, per_page: 20 } } }));
  vi.stubGlobal("fetch", fetch);
  page = createResourcePage(path); document.body.append(page);
  await vi.waitFor(() => expect(page.querySelector("tbody tr[data-row-key]")).not.toBeNull());
  expect(page.querySelector("h1").textContent).toBe(title);
  expect(fetch.mock.calls[0][0]).toBe(`/api/admin/terms?term_type=${type}&page=1&per_page=20`);
  expect(page.querySelectorAll("select")).toHaveLength(2);
  expect(page.querySelectorAll('[aria-label="Trang sau"]')).toHaveLength(2);
  const header = page.querySelector("thead");
  page.querySelector("tbody tr").click();
  await vi.waitFor(() => expect(page.querySelector("form")).not.toBeNull());
  expect(page.querySelector("dialog h2").textContent).toBe(`Sửa ${title.toLowerCase()}`);
  page.querySelector("form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  await vi.waitFor(() => expect(page.querySelector("tbody").textContent).toContain("Tên chuẩn"));
  const mutation = fetch.mock.calls.find(([, options]) => options.method === "PUT");
  expect(mutation[0]).toBe("/api/admin/terms/19");
  expect(JSON.parse(mutation[1].body).term_type).toBe(type);
  expect(page.querySelector("thead")).toBe(header);
});
