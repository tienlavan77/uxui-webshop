// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { createSettingsPage } from "./settings-page.js";
let page;
afterEach(() => { page?.destroy(); document.body.replaceChildren(); vi.unstubAllGlobals(); });
const settings = { "site.name": "Shop", "shop.tax_code": "001234", "shop.currency": "VND", "shop.address": { address_line: "", address_line_2: "", ward: "", province: "", country_code: "VN", postal_code: "" } };
const schema = Object.keys(settings).map((key) => ({ key, editable: true, required: key === "site.name", choices: key === "shop.currency" ? ["VND", "USD"] : undefined, configured: true, valid: true }));
function setup(reject = false) {
  const fetch = vi.fn(async (url, options) => {
    const patch = options.method === "PATCH";
    return { ok: !(patch && reject), status: patch && reject ? 400 : 200, headers: new Headers({ "content-type": "application/json" }), json: async () => patch ? reject ? { error: { errors: [{ key: "site.name", message: "Tên không hợp lệ" }] } } : { settings: { "site.name": "Tên chuẩn" } } : url.endsWith("schema") ? schema : settings };
  });
  vi.stubGlobal("fetch", fetch); page = createSettingsPage(); document.body.append(page); return fetch;
}
it("sends only changed dotted keys and applies canonical response without replacing inputs", async () => {
  const fetch = setup();
  await vi.waitFor(() => expect(page.querySelector("#setting-site-name")).not.toBeNull());
  const name = page.querySelector("#setting-site-name");
  expect(page.querySelector("#setting-shop-tax_code").value).toBe("001234");
  expect(page.querySelectorAll("form h2")).toHaveLength(6);
  expect(page.querySelector('button[type="submit"]').disabled).toBe(true);
  name.value = " Tên mới "; name.dispatchEvent(new Event("input", { bubbles: true }));
  page.querySelector("form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  await vi.waitFor(() => expect(name.value).toBe("Tên chuẩn"));
  expect(JSON.parse(fetch.mock.calls.find(([, options]) => options.method === "PATCH")[1].body)).toEqual({ settings: { "site.name": " Tên mới " } });
  expect(page.querySelector("#setting-site-name")).toBe(name);
  expect(fetch).toHaveBeenCalledTimes(3);
});
it("maps field errors and preserves user input on batch validation failure", async () => {
  setup(true);
  await vi.waitFor(() => expect(page.querySelector("#setting-site-name")).not.toBeNull());
  const name = page.querySelector("#setting-site-name"); name.value = "Giữ nguyên"; name.dispatchEvent(new Event("input", { bubbles: true }));
  page.querySelector("form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  await vi.waitFor(() => expect(name.getAttribute("aria-invalid")).toBe("true"));
  expect(name.value).toBe("Giữ nguyên"); expect(page.textContent).toContain("Tên không hợp lệ");
});
it("submits the complete address including empty fields", async () => {
  const fetch = setup();
  await vi.waitFor(() => expect(page.querySelector("#setting-shop-address-province")).not.toBeNull());
  const province = page.querySelector("#setting-shop-address-province"); province.value = "Hồ Chí Minh"; province.dispatchEvent(new Event("input", { bubbles: true }));
  page.querySelector("form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  await vi.waitFor(() => expect(fetch.mock.calls.some(([, options]) => options.method === "PATCH")).toBe(true));
  expect(JSON.parse(fetch.mock.calls.find(([, options]) => options.method === "PATCH")[1].body)).toEqual({ settings: { "shop.address": { ...settings["shop.address"], province: "Hồ Chí Minh" } } });
});
it("saves number of decimals as a JSON integer", async () => {
  const extended = { ...settings, "shop.number_of_decimals": 0 };
  const fetch = vi.fn(async (url, options) => ({ ok: true, status: 200, headers: new Headers({ "content-type": "application/json" }), json: async () => options.method === "PATCH" ? { settings: { "shop.number_of_decimals": 2 } } : url.endsWith("schema") ? [...schema, { key: "shop.number_of_decimals", editable: true }] : extended }));
  vi.stubGlobal("fetch", fetch); page = createSettingsPage(); document.body.append(page);
  await vi.waitFor(() => expect(page.querySelector("#setting-shop-number_of_decimals")).not.toBeNull());
  const control = page.querySelector("#setting-shop-number_of_decimals"); control.value = "2"; control.dispatchEvent(new Event("input", { bubbles: true }));
  page.querySelector("form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  await vi.waitFor(() => expect(fetch.mock.calls.some(([, options]) => options.method === "PATCH")).toBe(true));
  expect(JSON.parse(fetch.mock.calls.find(([, options]) => options.method === "PATCH")[1].body)).toEqual({ settings: { "shop.number_of_decimals": 2 } });
});
