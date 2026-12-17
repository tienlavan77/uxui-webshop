// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createResourcePage } from "../components/resource-page.js";

const initial = [
  { id: "9007199254740993", name: "Áo", slug: "ao", parent_id: null, status: "active", featured_image_id: "18" },
  { id: "2", name: "Áo nam", slug: "ao-nam", parent_id: "9007199254740993", status: "active" },
];
let page;
const json = (value, status = 200) => ({ ok: status < 400, status, headers: new Headers({ "content-type": "application/json" }), json: async () => structuredClone(value) });
const collection = (items = initial, total = items.length) => ({ items, pagination: { page: 1, per_page: 20, total } });
const row = (id) => [...page.querySelectorAll("tr[data-row-key]")].find((element) => element.dataset.rowKey === id);
async function mount(fetch) {
  vi.stubGlobal("fetch", fetch);
  page = createResourcePage("/admin/product-categories"); document.body.append(page);
  await vi.waitFor(() => expect(row(initial[0].id)).toBeTruthy());
}
async function edit() {
  row(initial[0].id).querySelector('[data-action="edit"]').click();
  await vi.waitFor(() => expect(page.querySelector('dialog input[name="name"]')).toBeTruthy());
}
function submit() { page.querySelector("form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); }
beforeEach(() => {
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", { configurable: true, value() { this.setAttribute("open", ""); } });
  Object.defineProperty(HTMLDialogElement.prototype, "close", { configurable: true, value() { this.removeAttribute("open"); } });
});
afterEach(() => { page?.destroy(); document.body.replaceChildren(); delete HTMLDialogElement.prototype.showModal; delete HTMLDialogElement.prototype.close; vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it("reads product_category terms and paginates with the documented query", async () => {
  const fetch = vi.fn(async () => json(collection(initial, 25)));
  await mount(fetch);
  expect(fetch.mock.calls[0][0]).toBe("/api/admin/terms?term_type=product_category&page=1&per_page=20");
  expect(row("2").cells[3].textContent).toBe("Áo");
  page.querySelector('[aria-label="Trang sau"]').click();
  await vi.waitFor(() => expect(fetch.mock.calls[1][0]).toBe("/api/admin/terms?term_type=product_category&page=2&per_page=20"));
});

it("opens a native modal, excludes descendants, and reconciles only the edited row", async () => {
  const canonical = { ...initial[0], name: "Áo chuẩn hóa" };
  const fetch = vi.fn(async (_url, options) => json(options.method === "PUT" ? canonical : collection()));
  await mount(fetch);
  const sibling = row("2");
  const header = page.querySelector("thead");
  await edit();
  expect(page.querySelector("dialog").open).toBe(true);
  expect([...page.querySelector('[name="parent_id"]').options].map((option) => option.value)).toEqual([""]);
  page.querySelector('[name="name"]').value = "Tên gửi đi";
  submit();
  await vi.waitFor(() => expect(row(initial[0].id).textContent).toContain("Áo chuẩn hóa"));
  expect(row("2")).toBe(sibling);
  expect(row("2").cells[3].textContent).toBe("Áo chuẩn hóa");
  expect(page.querySelector("thead")).toBe(header);
  expect(page.querySelector("dialog").open).toBe(false);
  const [url, options] = fetch.mock.calls.find(([, options]) => options.method === "PUT");
  expect(url).toBe(`/api/admin/terms/${initial[0].id}`);
  expect(JSON.parse(options.body)).toEqual({ term_type: "product_category", name: "Tên gửi đi", slug: "ao", parent_id: null, featured_image_id: "18", status: "active" });
  expect(fetch).toHaveBeenCalledTimes(3); // list + parent choices + update; no list refetch
});

it("adds a canonical category without recreating existing rows", async () => {
  const canonical = { id: "3", name: "Quần chuẩn", slug: "quan", parent_id: null, status: "active" };
  const fetch = vi.fn(async (_url, options) => json(options.method === "POST" ? canonical : collection()));
  await mount(fetch);
  const existing = row(initial[0].id);
  [...page.querySelectorAll("button")].find((button) => button.textContent === "Thêm mới").click();
  await vi.waitFor(() => expect(page.querySelector("form")).toBeTruthy());
  page.querySelector('[name="name"]').value = "Quần";
  page.querySelector('[name="slug"]').value = "quan";
  submit();
  await vi.waitFor(() => expect(row("3")?.textContent).toContain("Quần chuẩn"));
  expect(row(initial[0].id)).toBe(existing);
  expect(page.textContent).toContain("3 bản ghi");
  expect(fetch).toHaveBeenCalledTimes(3);
});

it("deletes only the target row after confirmation without refetching", async () => {
  vi.spyOn(window, "confirm").mockReturnValue(true);
  const fetch = vi.fn(async (_url, options) => options.method === "DELETE" ? json(null, 204) : json(collection()));
  await mount(fetch);
  const existing = row(initial[0].id);
  row("2").querySelector('[data-action="trash"]').click();
  await vi.waitFor(() => expect(row("2")).toBeUndefined());
  expect(row(initial[0].id)).toBe(existing);
  expect(page.textContent).toContain("1 bản ghi");
  expect(fetch).toHaveBeenCalledTimes(2);
});

it("preserves form values and rows on API errors and allows saving again", async () => {
  let failed = true;
  const fetch = vi.fn(async (_url, options) => options.method === "PUT" ? (failed ? json({}, 400) : json({ ...initial[0], name: "Đã sửa" })) : json(collection()));
  await mount(fetch); const existing = row(initial[0].id);
  await edit();
  page.querySelector('[name="name"]').value = "Giữ nội dung";
  submit();
  await vi.waitFor(() => expect(page.querySelector('dialog [role="alert"]').textContent).toContain("chưa hợp lệ"));
  expect(page.querySelector('[name="name"]').value).toBe("Giữ nội dung");
  expect(row(initial[0].id)).toBe(existing);
  failed = false; submit();
  await vi.waitFor(() => expect(row(initial[0].id).textContent).toContain("Đã sửa"));
});

it("keeps previous rows after a pagination failure and retries the failed page", async () => {
  let failed = false;
  const fetch = vi.fn(async (url) => url.includes("page=2&") && !failed ? json({}, 500) : json(collection(initial, 25)));
  await mount(fetch); const existing = row(initial[0].id);
  page.querySelector('[aria-label="Trang sau"]').click();
  await vi.waitFor(() => expect(page.querySelector('[role="alert"]').textContent).toContain("khả dụng"));
  expect(row(initial[0].id)).toBe(existing);
  failed = true;
  [...page.querySelectorAll("button")].find((button) => button.textContent === "Thử lại").click();
  await vi.waitFor(() => expect(page.textContent).toContain("Trang 2 · 25"));
  expect(fetch.mock.calls.at(-1)[0]).toContain("page=2&");
});

it("reads the saved resource when PUT returns 204 instead of assuming the payload is canonical", async () => {
  const fetch = vi.fn(async (url, options) => {
    if (options.method === "PUT") return json(null, 204);
    if (url === `/api/admin/terms/${initial[0].id}`) return json({ ...initial[0], name: "Tên từ máy chủ" });
    return json(collection());
  });
  await mount(fetch); const sibling = row("2");
  await edit(); submit();
  await vi.waitFor(() => expect(row(initial[0].id).textContent).toContain("Tên từ máy chủ"));
  expect(row("2")).toBe(sibling);
  expect(fetch).toHaveBeenCalledTimes(4);
});

it("ignores a pending collection response after destroying the page", async () => {
  let resolve;
  const fetch = vi.fn(() => new Promise((done) => { resolve = done; }));
  vi.stubGlobal("fetch", fetch);
  page = createResourcePage("/admin/product-categories"); document.body.append(page);
  const signal = fetch.mock.calls[0][1].signal;
  page.destroy();
  resolve(json(collection()));
  await new Promise((done) => setTimeout(done, 0));
  expect(signal.aborted).toBe(true);
  expect(row(initial[0].id)).toBeUndefined();
});
