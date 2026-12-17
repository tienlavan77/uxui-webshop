// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { createAdminPage } from "./index.js";

let page;
afterEach(() => { page?.destroy(); document.body.replaceChildren(); });

it("navigates admin sections without reloading and restores the dashboard on back", () => {
  history.replaceState(null, "", "/admin");
  page = createAdminPage();
  document.body.append(page);
  expect(page.querySelector("h1").textContent).toBe("Tổng quan cửa hàng");
  expect(page.querySelector("table")).not.toBeNull();
  page.querySelector('a[href="/admin/products"]').click();
  expect(location.pathname).toBe("/admin/products");
  expect(page.querySelector("h1").textContent).toBe("Sản phẩm");
  expect(page.querySelector('[aria-current="page"]').getAttribute("href")).toBe("/admin/products");
  history.replaceState(null, "", "/admin");
  window.dispatchEvent(new PopStateEvent("popstate"));
  expect(page.querySelector("h1").textContent).toBe("Tổng quan cửa hàng");
});

it("collapses the desktop sidebar and shows the current page in the header", () => {
  history.replaceState(null, "", "/admin");
  page = createAdminPage(); document.body.append(page);
  const menu = page.querySelector('[aria-controls="admin-sidebar"]');
  menu.click();
  expect(page.classList.contains("admin-collapsed")).toBe(true);
  expect(menu.getAttribute("aria-expanded")).toBe("false");
  menu.click();
  expect(page.classList.contains("admin-collapsed")).toBe(false);
  expect(page.querySelector('input[type="search"]')).not.toBeNull();
  page.querySelector('a[href="/admin/products"]').click();
  expect(location.pathname).toBe("/admin/products");
  expect(page.querySelector(".admin-header-title").textContent).toBe("Sản phẩm");
  expect(page.querySelector("#admin-content h1")).toBeNull();
});
