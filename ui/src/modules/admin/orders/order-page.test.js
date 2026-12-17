// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { createOrderPage } from "./order-page.js";

let page;
afterEach(() => {
  page?.destroy();
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  delete HTMLDialogElement.prototype.showModal;
  delete HTMLDialogElement.prototype.close;
});

it.each([["row", true], ["view button", false]])("shows order amounts and payments when opening with %s", async (target, hasPayments) => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
  const order = { id: "12", currency_code: "VND", order_status: "pending" };
  const items = [
    { id: "1", product_name: "Áo", quantity: "2.0000", unit_price: "150000.0000", line_total: "300000.0000" },
    { id: "2", product_name: "Mẫu miễn phí", quantity: "1", unit_price: "0", line_total: "0" },
  ];
  const fetch = vi.fn(async (url) => ({
    ok: true, status: 200, headers: new Headers({ "content-type": "application/json" }),
    json: async () => url.endsWith("/12")
      ? { ...order, items, subtotal_amount: "300000", discount_amount: "10000", shipping_amount: "20000",
        fee_amount: "5000", tax_amount: "30000", total_amount: "345000", refunded_amount: "0",
        payment_status: hasPayments ? "paid" : "unpaid",
        payments: hasPayments ? [{ id: "9", method_title: "Chuyển khoản", transaction_id: "TX-9", amount: "345000", currency_code: "VND", status: "paid", paid_at: "2026-12-17T10:00:00Z" }] : [],
      }
      : { items: [order], pagination: { total: 1 } },
  }));
  vi.stubGlobal("fetch", fetch);
  page = createOrderPage();
  document.body.append(page);
  await vi.waitFor(() => expect(page.querySelector('tr[data-row-key="12"]')).not.toBeNull());
  const orderRow = page.querySelector('tr[data-row-key="12"]');
  const header = page.querySelector("thead");
  (target === "row" ? orderRow : orderRow.querySelector('[aria-label="Xem sản phẩm"]')).click();
  await vi.waitFor(() => expect(page.querySelector("dialog tbody tr[data-row-key]")).not.toBeNull());
  const modal = page.querySelector("dialog");
  expect(modal.open).toBe(true);
  expect([...modal.querySelectorAll("th")].map((cell) => cell.textContent))
    .toEqual(["Sản phẩm", "Số lượng", "Đơn giá", "Thành tiền"]);
  const cells = modal.querySelectorAll("tbody tr:first-child td");
  expect([...cells].map((cell) => cell.textContent)).toEqual(["Áo", "2", "150.000 ₫", "300.000 ₫"]);
  for (const cell of [...cells].slice(1)) expect(cell.classList.contains("text-right")).toBe(true);
  expect(modal.querySelector("tbody tr:last-child").textContent).toContain("0 ₫");
  const summary = Object.fromEntries([...modal.querySelectorAll("dl > div")].map((line) => [line.querySelector("dt").textContent, line.querySelector("dd").textContent]));
  expect(summary).toEqual({ "Tạm tính": "300.000 ₫", "Giảm giá": "10.000 ₫", "Phí vận chuyển": "20.000 ₫", "Phí khác": "5.000 ₫", "Thuế (VAT)": "30.000 ₫", "Tổng thanh toán": "345.000 ₫", "Đã hoàn tiền": "0 ₫" });
  expect(modal.textContent).toContain(hasPayments ? "Trạng thái: Đã thanh toán" : "Trạng thái: Chưa thanh toán");
  if (hasPayments) {
    expect(modal.textContent).toContain("Chuyển khoản");
    expect(modal.textContent).toContain("Mã giao dịch: TX-9");
    expect(modal.textContent).toContain("Ngày thanh toán: 17/12/2026");
  } else expect(modal.textContent).toContain("Chưa có giao dịch thanh toán.");
  expect(fetch.mock.calls.map(([url]) => url)).toEqual([
    "/api/admin/orders/stats", "/api/admin/orders?page=1&per_page=20", "/api/admin/orders/12",
  ]);
  expect(page.querySelector('tr[data-row-key="12"]')).toBe(orderRow);
  expect(page.querySelector("thead")).toBe(header);
  [...modal.querySelectorAll("button")].find((button) => button.textContent === "Đóng").click();
  expect(modal.open).toBe(false);
});
