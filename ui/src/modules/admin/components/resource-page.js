/** Read-only admin resource views using the documented paginated webshop API. */
import { createButton, createCard, createDataTable, createElement } from "@lib";
import { request } from "../../../services/auth.js";

const resources = {
  "/admin/products": ["Sản phẩm", "/api/admin/products", [["id", "ID"], ["name", "Tên sản phẩm"], ["product_code", "Mã sản phẩm"], ["status", "Trạng thái"]]],
  "/admin/orders": ["Đơn hàng", "/api/admin/orders", [["id", "ID"], ["customer_email", "Email khách hàng"], ["status", "Trạng thái"], ["currency_code", "Tiền tệ"]]],
  "/admin/customers": ["Tài khoản", "/api/admin/users", [["id", "ID"], ["username", "Tài khoản"], ["email", "Email"], ["account_status", "Trạng thái"]]],
  "/admin/articles": ["Bài viết", "/api/admin/posts", [["id", "ID"], ["title", "Tiêu đề"], ["slug", "Slug"], ["status", "Trạng thái"]]],
};

export function createResourcePage(path) {
  const config = resources[path];
  if (!config) return null;
  const [title, endpoint, columns] = config;
  let pending;
  let disposed = false;
  let pageNumber = 1;
  let total = 0;
  const status = createElement("p", { className: "text-sm text-muted-foreground", attributes: { role: "status" } });
  const table = createDataTable({ columns: columns.map(([id, header]) => ({ id, header })), emptyMessage: "Chưa có dữ liệu.", ariaLabel: title });
  const previous = createButton({ children: "Trang trước", variant: "outline", size: "sm", onClick: () => { pageNumber--; void load(); } });
  const next = createButton({ children: "Trang sau", variant: "outline", size: "sm", onClick: () => { pageNumber++; void load(); } });
  const retry = createButton({ children: "Tải lại", variant: "outline", size: "sm", onClick: () => void load() });
  const page = createCard({ className: "space-y-5 p-6", children: [
    createElement("div", { className: "flex items-center justify-between gap-3", children: [createElement("h1", { className: "text-2xl font-light", text: title }), retry] }),
    status,
    createElement("div", { className: "overflow-x-auto", children: table.element }),
    createElement("div", { className: "flex justify-end gap-3", children: [previous, next] }),
  ] });
  async function load() {
    pending?.abort(); pending = new AbortController();
    const signal = pending.signal;
    previous.disabled = true; next.disabled = true; retry.disabled = true;
    status.setAttribute("role", "status");
    status.textContent = "Đang tải dữ liệu từ webshop…";
    table.setLoading(true);
    try {
      const result = await request(`${endpoint}?page=${pageNumber}&per_page=20`, { signal });
      if (disposed || signal.aborted) return;
      if (!Array.isArray(result.items) || !result.pagination) throw new Error("Phản hồi dữ liệu chưa đúng định dạng phân trang.");
      total = Number(result.pagination.total);
      table.setData(result.items);
      status.textContent = `Trang ${pageNumber} · ${total} bản ghi`;
      previous.disabled = pageNumber <= 1;
      next.disabled = pageNumber * 20 >= total;
    } catch (error) {
      if (disposed || signal.aborted) return;
      table.setData([]);
      status.textContent = error.message;
      status.setAttribute("role", "alert");
    } finally {
      if (!disposed && !signal.aborted) { table.setLoading(false); retry.disabled = false; }
    }
  }
  page.destroy = () => { disposed = true; pending?.abort(); table.destroy(); previous.destroy(); next.destroy(); retry.destroy(); };
  void load();
  return page;
}

/** Display only safe profile fields from the authenticated self endpoint. */
export function createProfilePage(user) {
  const page = createCard({ className: "space-y-5 p-6", children: [createElement("h1", { className: "text-2xl font-light", text: "Hồ sơ của tôi" })] });
  const data = user?.user ?? user ?? {};
  page.append(createElement("dl", { className: "space-y-4", children: [["username", "Tài khoản"], ["email", "Email"], ["id", "ID"]].map(([field, label]) => createElement("div", { children: [
    createElement("dt", { className: "text-sm text-muted-foreground", text: label }),
    createElement("dd", { className: "mt-1 font-light", text: String(data[field] ?? "—") }),
  ] })) }));
  return page;
}
