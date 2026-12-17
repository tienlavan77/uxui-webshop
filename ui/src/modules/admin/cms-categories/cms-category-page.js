import { sizeAdminColumns } from "../components/table-columns.js";
import { createButton, createCard, createCleanupScope, createDataTable, createDialog, createElement, createPagination, createSelect, listen } from "@lib";
import { createIcon } from "../../../shared/icon.js";
import { deleteCmsCategory, listCmsCategories, loadCategoryParents, saveCmsCategory } from "./cms-category-api.js";
import { createCmsCategoryForm } from "./cms-category-form.js";

export function createCmsCategoryPage({ type = "category" } = {}) {
  const isTag = type === "tag" || type === "product_tag";
  const title = isTag ? (type === "product_tag" ? "Tag sản phẩm" : "Tag bài viết") : "Danh mục CMS";
  const noun = isTag ? "tag" : "danh mục";
  const scope = createCleanupScope();
  let items = []; let total = 0; let pageNumber = 1;
  let retryPage = 1;
  let loading = false; let mutating = false; let pending; let parentRequest; let editor; let editorSequence = 0; let parentItems = [];
  const perPage = 20;
  const status = createElement("p", { className: "text-sm text-muted-foreground", attributes: { role: "status" } });
  const error = createElement("p", { className: "text-sm text-destructive", attributes: { role: "alert" } });
  const retry = createButton({ size: "sm", variant: "outline", children: "Thử lại", onClick: () => void load(retryPage) });
  retry.hidden = true;
  const message = createElement("div", { className: "flex items-center gap-3", children: [error, retry] });
  message.hidden = true;
  const filterState = { parent_id: "", status: "" };
  const wrapFilter = (select) => { const wrapper = createElement("div", { className: "relative w-40 shrink-0" }); select.classList.add("appearance-none", "pr-8"); wrapper.append(select, createElement("span", { className: "pointer-events-none absolute inset-y-0 right-2 flex items-center text-muted-foreground", children: [createIcon("chevronDown", "h-4 w-4")] })); wrapper.destroy = select.destroy; return wrapper; };
  const parentSelect = createSelect({ id: "cms-category-parent-filter", label: "Lọc theo danh mục cha", options: [{ value: "", label: "Tất cả danh mục cha" }], className: "w-full", onChange: (event) => { filterState.parent_id = event.target.value; pageNumber = 1; void load(1); } });
  const statusSelect = createSelect({ id: "cms-category-status-filter", label: "Lọc theo trạng thái", options: [{ value: "", label: "Tất cả trạng thái" }, { value: "active", label: "Hoạt động" }, { value: "inactive", label: "Ngừng hoạt động" }], className: "w-full", onChange: (event) => { filterState.status = event.target.value; pageNumber = 1; void load(1); } });
  const filters = createElement("div", { className: "flex shrink-0 items-center gap-2", children: [wrapFilter(parentSelect), wrapFilter(statusSelect)] });
  const table = createDataTable({
    ariaLabel: title, emptyMessage: `Chưa có ${noun}.`,
    onRowClick: (row) => void openEditor(row),
    columns: sizeAdminColumns([
      { id: "id", header: "ID" }, { id: "name", header: isTag ? "Tên tag" : "Tên danh mục" }, { id: "slug", header: "Slug" },
      { id: "parent_id", header: "Danh mục cha", accessor: (row) => row.parent_id == null ? "—" : items.find((item) => String(item.id) === String(row.parent_id))?.name ?? `#${row.parent_id}` },
      { id: "featured_image_id", header: "ID ảnh", accessor: (row) => row.featured_image_id ?? "—" },
      { id: "status", header: "Trạng thái", cell: ({ value }) => createElement("span", { className: value === "active" ? "text-success" : "text-muted-foreground", text: ({ active: "Hoạt động", inactive: "Ngừng hoạt động" })[value] ?? value ?? "—" }) },
      { id: "actions", header: "Thao tác", cell: ({ row }) => createElement("div", { className: "flex items-center gap-2", children: [
        actionButton("edit", "Sửa", row), actionButton("trash", "Xóa", row),
      ] }) },
    ]),
  });
  function actionButton(action, label, row) {
    const button = createButton({ size: "sm", variant: "outline", ariaLabel: `${label} ${row.name}`, children: [createIcon(action)], className: action === "trash" ? "text-destructive" : "" });
    button.dataset.action = action;
    button.dataset.id = String(row.id);
    return button;
  }
  const add = createButton({ size: "sm", className: "h-6 px-1.5 text-[10px]", children: "Thêm mới", onClick: () => void openEditor() });
  const loadPage = (target) => void load(target);
  const topPagination = createPagination({ onPageChange: loadPage });
  const bottomPagination = createPagination({ onPageChange: loadPage });
  const modalBody = createElement("div", { className: "mt-4", attributes: { "aria-live": "polite" } });
  const modal = createDialog({ title: `Thêm ${title.toLowerCase()}`, content: modalBody, closeOnBackdrop: false, onClose: () => {
    editorSequence += 1; parentRequest?.abort(); editor?.destroy(); editor = null;
  } });
  const page = createElement("section", { className: "space-y-5", children: [
    createElement("h1", { className: "text-2xl font-medium", text: title }),
    createElement("p", { className: "text-sm text-muted-foreground", text: isTag ? `Quản lý ${title.toLowerCase()} và phân loại nội dung.` : "Quản lý danh mục và phân cấp nội dung CMS." }),
      createElement("div", { className: "flex flex-wrap items-center justify-between gap-3", children: [createElement("div", { className: "flex shrink-0 items-center gap-2", children: [filters, add] }),
      createElement("div", { className: "flex flex-wrap items-center gap-3", children: [status, topPagination.element] }),
    ] }),
    message,
    createCard({ className: "overflow-x-auto p-4", children: table.element }),
    createElement("div", { className: "flex flex-wrap items-center justify-end gap-3", children: [bottomPagination.element] }), modal.element,
  ] });
  function syncControls() {
    const busy = loading || mutating;
    add.disabled = busy;
    table.element.querySelectorAll("button").forEach((button) => { button.disabled = busy; });
    table.element.setAttribute("aria-busy", String(busy));
    table.element.querySelector("tbody").setAttribute("aria-busy", String(busy));
    topPagination.setState({ page: pageNumber, total }); bottomPagination.setState({ page: pageNumber, total });
  }
  function showError(failure, canRetry = false) {
    error.textContent = failure.status === 409 ? "Danh mục đang được sử dụng hoặc xung đột dữ liệu. Vui lòng kiểm tra lại." : failure.message;
    retry.hidden = !canRetry; message.hidden = false;
  }
  async function load(target) {
    if (mutating) return;
    pending?.abort(); pending = new AbortController(); const signal = pending.signal;
    retryPage = target;
    loading = true; message.hidden = true; syncControls();
    try {
    const result = await listCmsCategories({ page: target, perPage, parentId: filterState.parent_id, signal, type });
      if (!scope.active || signal.aborted) return;
      const filtered = filterState.status ? result.items.filter((item) => item.status === filterState.status) : result.items;
      items = filtered; total = filterState.status ? filtered.length : Number(result.pagination.total); pageNumber = target;
      const knownParents = result.items.filter((item) => item.parent_id == null);
      parentSelect.querySelectorAll("option:not(:first-child)").forEach((option) => option.remove());
      knownParents.forEach((item) => parentSelect.append(new Option(item.name ?? String(item.id), String(item.id))));
      table.setData(items);
    } catch (failure) { if (scope.active && !signal.aborted) showError(failure, true); }
    finally { if (scope.active && !signal.aborted) { loading = false; syncControls(); } }
  }
  async function openEditor(value) {
    if (loading || mutating) return;
    editor?.destroy(); editor = null;
    const sequence = ++editorSequence;
    parentRequest?.abort(); parentRequest = new AbortController(); const signal = parentRequest.signal;
    modal.element.querySelector("h2").textContent = `${value ? "Sửa" : "Thêm"} ${title.toLowerCase()}`;
    modalBody.replaceChildren(); modalBody.setAttribute("aria-busy", "true");
    modal.open();
    try {
      const parents = await loadCategoryParents(signal, type);
      parentItems = parents;
      if (!scope.active || signal.aborted || sequence !== editorSequence) return;
      editor = createCmsCategoryForm({ value, parents, isTag, onCancel: modal.close, onSave: async (values) => {
        mutating = true; message.hidden = true; syncControls();
        try {
          const canonical = await saveCmsCategory({ id: value?.id, values, signal: scope.signal, type });
          if (!scope.active) return;
          if (value) {
            items = items.map((item) => String(item.id) === String(value.id) ? canonical : item);
            table.updateRow(value.id, canonical);
          } else {
            total += 1;
            if (items.length < perPage) { items.push(canonical); table.addRow(canonical); }
          }
          // Parent names elsewhere in the current page also depend on a renamed category.
          table.element.querySelectorAll("tbody tr[data-row-key]").forEach((row) => {
            const item = items.find((entry) => String(entry.id) === row.dataset.rowKey);
            if (item?.parent_id != null && String(item.parent_id) === String(canonical.id)) row.cells[3].textContent = canonical.name;
          });
          modal.close();
        } finally { if (scope.active) { mutating = false; syncControls(); } }
      } });
      modalBody.replaceChildren(editor);
      editor.querySelector("input")?.focus();
    } catch (failure) {
      if (scope.active && !signal.aborted) modalBody.replaceChildren(
        createElement("p", { className: "text-sm text-destructive", attributes: { role: "alert" }, text: failure.message }),
        createButton({ size: "sm", variant: "outline", children: "Thử lại", onClick: () => void openEditor(value) }),
        createButton({ size: "sm", variant: "ghost", children: "Hủy", onClick: modal.close }),
      );
    } finally { if (sequence === editorSequence) modalBody.setAttribute("aria-busy", "false"); }
  }
  scope.add(listen(modal.element, "cancel", (event) => {
    if (mutating) { event.preventDefault(); event.stopImmediatePropagation(); }
  }, { capture: true }));
  scope.add(listen(table.element, "click", async (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button || loading || mutating) return;
    const item = items.find((row) => String(row.id) === button.dataset.id);
    if (!item) return;
    if (button.dataset.action === "edit") { void openEditor(item); return; }
    if (!window.confirm(`Xóa danh mục “${item.name}”? Chỉ có thể xóa danh mục thỏa điều kiện của máy chủ.`)) return;
    mutating = true; message.hidden = true; syncControls();
    try {
      await deleteCmsCategory(item.id, scope.signal);
      if (!scope.active) return;
      items = items.filter((row) => String(row.id) !== String(item.id));
      total = Math.max(0, total - 1); table.removeRow(item.id);
      if (!items.length && pageNumber > 1) { mutating = false; await load(Math.max(1, pageNumber - 1)); }
    } catch (failure) { if (scope.active && failure.name !== "AbortError") showError(failure); }
    finally { if (scope.active) { mutating = false; syncControls(); } }
  }));
  scope.add(() => { pending?.abort(); parentRequest?.abort(); editor?.destroy(); modal.destroy(); table.destroy(); add.destroy(); retry.destroy(); topPagination.destroy(); bottomPagination.destroy(); parentSelect.destroy(); statusSelect.destroy(); });
  page.destroy = scope.destroy;
  void load(1);
  return page;
}
