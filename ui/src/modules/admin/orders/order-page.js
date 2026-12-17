import { formatMoney, formatNumber } from "../../../services/number-format.js";
import { createButton, createCard, createCleanupScope, createDataTable, createDialog, createElement, createForm, createFormField, createInput, createPagination, createSelect } from "@lib";
import { createIcon } from "../../../shared/icon.js";
import { request } from "../../../services/auth.js";
import { sizeAdminColumns } from "../components/table-columns.js";

const labels = { draft: "Nháp", pending: "Chờ xử lý", processing: "Đang xử lý", "on-hold": "Tạm giữ", paid: "Đã thanh toán", shipped: "Đã giao", completed: "Hoàn tất", canceled: "Đã hủy", cancelled: "Đã hủy" };
const statusChoices = [["", "All"], ["processing", "Processing"], ["on-hold", "On hold"], ["completed", "Completed"]];
const customerOf = (row) => {
  const customer = row.customer ?? row.user ?? {};
  const first = customer.first_name ?? customer.firstName ?? row.customer_first_name ?? row.first_name ?? "";
  const last = customer.last_name ?? customer.lastName ?? row.customer_last_name ?? row.last_name ?? "";
  const fullName = [first, last].filter(Boolean).join(" ").trim();
  return { name: fullName || customer.name || customer.display_name || row.customer_name || row.user?.display_name || "—", email: customer.email ?? row.customer_email ?? row.email ?? "—" };
};
const dateOf = (row) => {
  const value = row.place_at ?? row.created_at ?? row.order_date ?? row.createdAt;
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" }).format(date);
};
const totalOf = (row) => row.grand_total ?? row.total ?? row.total_amount ?? row.amount ?? "—";
const formatQuantity = (value) => formatNumber(value, { decimals: 4, trim: true });

const paymentLabels = {
  unpaid: "Chưa thanh toán", partially_paid: "Thanh toán một phần", paid: "Đã thanh toán",
  partially_refunded: "Hoàn tiền một phần", refunded: "Đã hoàn tiền",
  pending: "Chờ xử lý", failed: "Thất bại", canceled: "Đã hủy", cancelled: "Đã hủy",
};

function createOrderSummary(order, currency) {
  const amounts = [
    ["Tạm tính", "subtotal_amount"], ["Giảm giá", "discount_amount"],
    ["Phí vận chuyển", "shipping_amount"], ["Phí khác", "fee_amount"],
    ["Thuế (VAT)", "tax_amount"], ["Tổng thanh toán", "total_amount"],
    ["Đã hoàn tiền", "refunded_amount"],
  ];
  return createElement("section", { className: "space-y-3 border-t border-border pt-4", children: [
    createElement("h3", { className: "text-sm font-medium", text: "Tổng tiền đơn hàng" }),
    createElement("dl", { className: "ml-auto w-full space-y-2 sm:max-w-sm", children: amounts.map(([label, key]) =>
      createElement("div", { className: `flex justify-between gap-4 text-sm${key === "total_amount" ? " border-t border-border pt-2 font-medium" : ""}`, children: [
        createElement("dt", { text: label }), createElement("dd", { className: "text-right", text: formatMoney(order[key], currency) }),
      ] }),
    ) }),
  ] });
}

function createOrderPayments(order, currency) {
  const payments = Array.isArray(order.payments) ? order.payments : [];
  return createElement("section", { className: "space-y-3 border-t border-border pt-4", children: [
    createElement("h3", { className: "text-sm font-medium", text: "Thanh toán" }),
    createElement("p", { className: "text-sm", text: `Trạng thái: ${paymentLabels[order.payment_status] ?? order.payment_status ?? "—"}` }),
    ...(payments.length ? payments.map((payment) => createElement("div", { className: "flex flex-wrap items-start justify-between gap-3 rounded-md border border-border p-3 text-sm", children: [
      createElement("div", { className: "min-w-0 space-y-1 break-words", children: [
        createElement("p", { text: payment.method_title || payment.method_code || "—" }),
        createElement("p", { className: "text-xs text-muted-foreground", text: `Mã giao dịch: ${payment.transaction_id || "—"}` }),
        createElement("p", { className: "text-xs text-muted-foreground", text: `Ngày thanh toán: ${dateOf({ order_date: payment.paid_at })}` }),
      ] }),
      createElement("div", { className: "space-y-1 text-right", children: [
        createElement("p", { text: formatMoney(payment.amount, payment.currency_code ?? currency) }),
        createElement("p", { className: "text-xs text-muted-foreground", text: paymentLabels[payment.status] ?? payment.status ?? "—" }),
      ] }),
    ] })) : [createElement("p", { className: "text-sm text-muted-foreground", text: "Chưa có giao dịch thanh toán." })]),
  ] });
}

export function createOrderPage() {
  const scope = createCleanupScope(); let rows = []; let total = 0; let pageNumber = 1; let pending; let loading = false; let mutating = false; let detailPending;
  const status = createElement("p", { className: "sr-only", attributes: { role: "status" } });
  const error = createElement("p", { className: "text-sm text-destructive", attributes: { role: "alert" } });
  const message = createElement("div", { className: "flex items-center gap-3", children: [error] }); message.hidden = true;
  let selectedStatus = ""; let searchTerm = ""; let counts = {};
  const statusBadges = statusChoices.map(([value, label]) => createButton({ size: "sm", variant: "outline", className: "h-7 rounded-md px-2.5 text-xs", children: `${label} (0)`, onClick: () => { selectedStatus = value; statusBadges.forEach((badge, index) => badge.classList.toggle("border-primary", statusChoices[index][0] === selectedStatus)); void load(1); } }));
  const filter = createElement("div", { className: "flex flex-wrap items-center gap-2", children: statusBadges });
  const modalBody = createElement("div", { className: "mt-4", attributes: { "aria-live": "polite" } });
  const modal = createDialog({ title: "Chi tiết đơn hàng", content: modalBody, className: "order-detail-dialog", closeOnBackdrop: false, onClose: () => detailPending?.abort() });
  const addButton = createButton({ size: "sm", className: "h-6 shrink-0 px-1.5 text-[10px]", children: "Thêm mới", onClick: () => openNewOrder() });
  filter.append(addButton);
  const iconButton = (icon, label, onClick, variant = "outline") => createButton({ size: "sm", variant, ariaLabel: label, title: label, children: [createIcon(icon)], onClick });
  const table = createDataTable({ ariaLabel: "Danh sách đơn hàng", emptyMessage: "Chưa có đơn hàng.", onRowClick: (row) => void viewItems(row), columns: sizeAdminColumns([
    { id: "id", header: "ID" }, { id: "customer", header: "Khách hàng", accessor: customerOf, cell: ({ value }) => createElement("div", { className: "space-y-0.5", children: [createElement("div", { text: value.name }), createElement("div", { className: "text-xs text-muted-foreground break-words", text: value.email })] }) }, { id: "date", header: "Ngày", accessor: dateOf }, { id: "total", header: "Tổng tiền", className: "text-right", headerClassName: "text-right", accessor: (row) => formatMoney(totalOf(row), row.currency_code ?? row.currency ?? "VND") }, { id: "status", header: "Trạng thái", accessor: (row) => { const value = row.order_status ?? row.status; return labels[value] ?? value ?? "—"; } },
    { id: "actions", header: "Thao tác", width: "16%", cell: ({ row }) => createElement("div", { className: "flex items-center gap-2", children: [iconButton("eye", "Xem sản phẩm", () => void viewItems(row)), iconButton("edit", "Chỉnh sửa", () => void editOrder(row)), iconButton("trash", "Hủy đơn hàng", () => void cancelOrder(row), "destructive")] }) },
  ]) });
  const loadPage = (target) => void load(target);
  const topPagination = createPagination({ onPageChange: loadPage });
  const bottomPagination = createPagination({ onPageChange: loadPage });
  const page = createElement("section", { className: "space-y-5", children: [
    createElement("h1", { className: "text-2xl font-medium", text: "Đơn hàng" }),
    createElement("p", { className: "text-sm text-muted-foreground", text: "Quản lý đơn hàng và sản phẩm trong từng đơn." }),
    createElement("div", { className: "flex flex-wrap items-center justify-between gap-3", children: [createElement("div", { className: "flex items-center gap-2", children: [filter] }), createElement("div", { className: "flex flex-1 items-center justify-end gap-1", children: [topPagination.element] }), createElement("div", { className: "flex items-center gap-3", children: [status] })] }), message,
    createCard({ className: "overflow-x-auto p-4", children: table.element }),
    createElement("div", { className: "flex items-center justify-end gap-1", children: [bottomPagination.element] }), modal.element,
  ] });
  function sync() { topPagination.setState({ page: pageNumber, total }); bottomPagination.setState({ page: pageNumber, total }); }
  async function loadCounts() { try { const result = await request("/api/admin/orders/stats"); counts = Object.fromEntries(Object.entries(result.by_status ?? {}).map(([key, value]) => [key, Number(value.count ?? 0)])); statusBadges.forEach((badge, index) => { const value = statusChoices[index][0]; badge.textContent = `${statusChoices[index][1]} (${value ? counts[value] ?? 0 : Object.values(counts).reduce((sum, count) => sum + count, 0)})`; }); } catch { /* counts are supplemental; keep zero badges */ } }
  async function load(target) { pending?.abort(); pending = new AbortController(); const signal = pending.signal; loading = true; message.hidden = true; sync(); table.setLoading(true); try { const query = new URLSearchParams({ page: String(target), per_page: "20" }); if (selectedStatus) query.set("status", selectedStatus); const result = await request(`/api/admin/orders?${query}`, { signal }); if (!scope.active || signal.aborted) return; rows = result.items ?? []; total = Number(result.pagination?.total ?? rows.length); pageNumber = target; const visible = searchTerm ? rows.filter((row) => JSON.stringify(row).toLowerCase().includes(searchTerm)) : rows; table.setData(visible); } catch (failure) { if (!signal.aborted) { error.textContent = failure.message; message.hidden = false; } } finally { if (scope.active && !signal.aborted) { loading = false; table.setLoading(false); sync(); } } }
  async function openNewOrder() { detailPending?.abort(); modal.element.querySelector("h2").textContent = "Thêm đơn hàng"; const requestId = crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`; const email = createInput({ id: "new-order-email", name: "customer_email", label: "Email khách hàng", required: true }); const currency = createInput({ id: "new-order-currency", name: "currency_code", value: "VND", label: "Loại tiền", required: true }); const items = createElement("textarea", { className: "min-h-24 w-full rounded-md border border-input bg-background px-3 py-2 text-sm", attributes: { id: "new-order-items", name: "items", placeholder: "variant_id:quantity, mỗi dòng một sản phẩm", required: true } }); const notice = createElement("p", { className: "text-sm text-destructive", attributes: { role: "alert" } }); const form = createForm({ className: "space-y-4", children: [createFormField({ control: email, label: "Email khách hàng" }), createFormField({ control: currency, label: "Loại tiền" }), createFormField({ control: items, label: "Sản phẩm" }), notice, createElement("div", { className: "flex justify-end gap-2", children: [createButton({ type: "button", variant: "outline", children: "Hủy", onClick: modal.close }), createButton({ type: "submit", children: "Tạo đơn" })] })], onSubmit: async (values) => { try { const parsed = values.items.split("\\n").map((line) => line.trim()).filter(Boolean).map((line) => { const [variant_id, quantity] = line.split(":").map((part) => part.trim()); if (!variant_id || !quantity) throw new Error("Mỗi dòng sản phẩm cần có variant_id:quantity."); return { variant_id, quantity }; }); await request("/api/admin/orders", { method: "POST", body: JSON.stringify({ request_id: requestId, user_id: null, customer_email: values.customer_email, currency_code: values.currency_code, items: parsed, customer_note: null }) }); modal.close(); void load(pageNumber); } catch (failure) { notice.textContent = failure.message; } } }); modalBody.replaceChildren(form); modal.open(); }
  async function viewItems(row) { detailPending?.abort(); detailPending = new AbortController(); const signal = detailPending.signal; modal.element.querySelector("h2").textContent = `Chi tiết đơn hàng #${row.id}`; modalBody.textContent = "Đang tải…"; modal.open(); try { const result = await request(`/api/admin/orders/${encodeURIComponent(row.id)}`, { signal }); if (!scope.active || signal.aborted) return; const list = result.items; const currency = result.currency_code ?? row.currency_code ?? row.currency ?? "VND"; const itemTable = createDataTable({ ariaLabel: "Sản phẩm trong đơn", emptyMessage: "Đơn hàng không có sản phẩm.", columns: [{ id: "name", header: "Sản phẩm", width: "50%", accessor: (item) => item.product_name ?? item.name ?? item.variant_name ?? item.variant_id }, { id: "quantity", header: "Số lượng", width: "15%", className: "text-right", headerClassName: "text-right", accessor: (item) => formatQuantity(item.quantity) }, { id: "unit_price", header: "Đơn giá", width: "17.5%", className: "text-right", headerClassName: "text-right", accessor: (item) => formatMoney(item.unit_price ?? item.price ?? item.unit_amount, currency) }, { id: "total", header: "Thành tiền", width: "17.5%", className: "text-right", headerClassName: "text-right", accessor: (item) => formatMoney(item.total ?? item.line_total ?? item.amount, currency) }], data: Array.isArray(list) ? list : [] }); const close = createButton({ size: "sm", variant: "outline", children: "Đóng", onClick: modal.close }); modalBody.replaceChildren(createElement("div", { className: "space-y-4", children: [createElement("div", { className: "w-full overflow-x-auto", children: itemTable.element }), createOrderSummary(result, currency), createOrderPayments(result, currency), ...["items", "payments"].filter((kind) => Number(result.related_pagination?.[kind]?.total ?? 0) > (result[kind]?.length ?? 0)).map((kind) => createElement("p", { className: "text-xs text-muted-foreground", text: `Đang hiển thị ${result[kind]?.length ?? 0}/${result.related_pagination[kind].total} ${kind === "items" ? "sản phẩm" : "giao dịch"}.` })), createElement("div", { className: "flex justify-end", children: [close] })] })); } catch (failure) { if (!scope.active || signal.aborted) return; const close = createButton({ size: "sm", variant: "outline", children: "Đóng", onClick: modal.close }); modalBody.replaceChildren(createElement("div", { className: "space-y-4", children: [createElement("p", { className: "text-sm text-destructive", attributes: { role: "alert" }, text: failure.message }), createElement("div", { className: "flex justify-end", children: [close] })] })); } }
  async function editOrder(row) { detailPending?.abort(); const currentStatus = row.order_status ?? row.status ?? ""; modal.element.querySelector("h2").textContent = `Chỉnh sửa đơn #${row.id}`; const select = createSelect({ id: "order-edit-status", label: "Trạng thái", value: currentStatus, options: Object.entries(labels).map(([value, label]) => ({ value, label })) }); const notice = createElement("p", { className: "text-sm text-destructive", attributes: { role: "alert" } }); const save = createButton({ size: "sm", children: "Lưu trạng thái", onClick: async () => { save.disabled = true; try { await request(`/api/admin/orders/${encodeURIComponent(row.id)}/transition`, { method: "POST", body: JSON.stringify({ expected_status: currentStatus, status: select.value }) }); const next = { ...row, order_status: select.value, status: select.value }; rows = rows.map((item) => String(item.id) === String(row.id) ? next : item); table.updateRow(row.id, next); modal.close(); } catch (failure) { notice.textContent = failure.message; } finally { save.disabled = false; } } }); modalBody.replaceChildren(createElement("div", { className: "space-y-4", children: [select, notice, createElement("div", { className: "flex justify-end", children: [save] })] })); modal.open(); }
  async function cancelOrder(row) { if (!window.confirm(`Hủy đơn hàng #${row.id}?`)) return; const currentStatus = row.order_status ?? row.status; mutating = true; sync(); try { await request(`/api/admin/orders/${encodeURIComponent(row.id)}/transition`, { method: "POST", body: JSON.stringify({ expected_status: currentStatus, status: "canceled" }) }); const next = { ...row, order_status: "canceled", status: "canceled" }; rows = rows.map((item) => String(item.id) === String(row.id) ? next : item); table.updateRow(row.id, next); } catch (failure) { error.textContent = failure.message; message.hidden = false; } finally { mutating = false; sync(); } }
  scope.add(() => { pending?.abort(); detailPending?.abort(); table.destroy(); topPagination.destroy(); bottomPagination.destroy(); statusBadges.forEach((badge) => badge.destroy()); addButton.destroy(); modal.destroy(); }); page.destroy = scope.destroy; void loadCounts(); void load(1); return page;
}
