import { sizeAdminColumns } from "./table-columns.js";
/** Read-only admin resource views using the documented paginated webshop API. */
import { createButton, createCard, createDataTable, createDialog, createElement, createForm, createFormField, createInput, createPagination, createSelect } from "@lib";
import { request } from "../../../services/auth.js";
import { createIcon } from "../../../shared/icon.js";

import { createProductCategoryPage } from "../product-categories/product-category-page.js";
import { createCmsCategoryPage } from "../cms-categories/cms-category-page.js";
import { createSettingsPage } from "../settings/settings-page.js";
import { createOrderPage } from "../orders/order-page.js";
import { createProductEditPage, createProductPage } from "../products/product-page.js";
import { createUserEditPage, createUserPage } from "../users/user-page.js";

const resources = {
  "/admin/products": ["Sản phẩm", "/api/admin/products", [["id", "ID"], ["name", "Tên sản phẩm"], ["product_code", "Mã sản phẩm"], ["status", "Trạng thái"]]],
  "/admin/orders": ["Đơn hàng", "/api/admin/orders", [["id", "ID"], ["customer_email", "Email khách hàng"], ["status", "Trạng thái"], ["currency_code", "Tiền tệ"]]],
  "/admin/customers": ["Tài khoản", "/api/admin/users", [["id", "ID"], ["username", "Tài khoản"], ["email", "Email"], ["account_status", "Trạng thái"]]],
  "/admin/articles": ["Bài viết", "/api/admin/posts?content_type=post", [["id", "ID"], ["title", "Tiêu đề"], ["slug", "Slug"], ["status", "Trạng thái"]]],
  "/admin/pages": ["Trang", "/api/admin/posts?content_type=page", [["id", "ID"], ["title", "Tiêu đề"], ["slug", "Slug"], ["status", "Trạng thái"]]],
  "/admin/media": ["Media", "/api/admin/media", [["id", "ID"], ["title", "Tiêu đề"], ["mime_type", "Loại file"], ["status", "Trạng thái"]]],
  "/admin/categories": ["Danh mục", "/api/admin/terms?term_type=category", [["id", "ID"], ["name", "Tên"], ["slug", "Slug"], ["status", "Trạng thái"]]],
  "/admin/tags": ["Tag", "/api/admin/terms?term_type=tag", [["id", "ID"], ["name", "Tên"], ["slug", "Slug"], ["status", "Trạng thái"]]],
  "/admin/comments": ["Bình luận", "/api/admin/comments", [["id", "ID"], ["content", "Nội dung"], ["status", "Trạng thái"], ["created_at", "Ngày tạo"]]],
  "/admin/attributes": ["Thuộc tính", "/api/admin/attributes", [
    ["id", "ID"],
    ["name", "Tên"],
    { id: "slug", header: "Slug", accessor: (row) => row.slug ?? row.code ?? "—" },
    ["status", "Trạng thái"],
    { id: "values_count", header: "Số thuộc tính con", accessor: (row) => row.values_count ?? row.value_count ?? row.children_count ?? row.child_count ?? (Array.isArray(row.values) ? row.values.length : "—"), cell: ({ value, row }) => createElement("a", {
      className: "text-primary hover:underline",
      attributes: { href: `/admin/attributes/${encodeURIComponent(attributeSlug(row))}`, "aria-label": `Mở thuộc tính con của ${row.name ?? row.id}` },
      text: String(value),
    }) },
  ]],
  "/admin/orders": ["Đơn hàng", "/api/admin/orders", [["id", "ID"], ["customer_email", "Email khách hàng"], ["status", "Trạng thái"], ["currency_code", "Tiền tệ"]]],
  "/admin/settings/status": ["Status", "/api/admin/settings", [["key", "Key"], ["data", "Giá trị"]]],
};

function route(path) { history.pushState(null, "", path); window.dispatchEvent(new PopStateEvent("popstate")); }
function attributeSlug(row) { return row.slug ?? row.code ?? row.id; }
const attributeParentIds = new Map();
function attributePath(row) {
  const slug = attributeSlug(row);
  attributeParentIds.set(String(slug), String(row.id));
  return `/admin/attributes/${encodeURIComponent(slug)}`;
}
function normalizeAttribute(row) {
  if (!row || typeof row !== "object") return row;
  return {
    ...row,
    parent_id: row.parent_id ?? row.parentId ?? row.parent_attribute_id ?? row.parentAttributeId ?? null,
    slug: row.slug ?? row.code ?? row.key ?? row.id,
  };
}
function loadAttributes({ signal, parentId } = {}) {
  const query = parentId == null
    ? "page=1&per_page=100"
    : `parent_id=${encodeURIComponent(parentId)}&page=1&per_page=100`;
  return request(`/api/admin/attributes?${query}`, { signal }).then((result) => {
    const items = Array.isArray(result)
      ? result
      : result.items ?? result.data?.items ?? result.data ?? result.attributes ?? [];
    return (Array.isArray(items) ? items : []).map(normalizeAttribute);
  });
}

function attributeEditor({ parentId, value, child, onSaved }) {
  const editing = Boolean(value);
  const message = createElement("p", { className: "text-sm text-muted-foreground", attributes: { role: "status" } });
  const name = createInput({ name: "name", required: true, value: value?.name ?? "", placeholder: child ? "Tên thuộc tính con" : "Tên thuộc tính" });
  const slug = createInput({ name: "slug", required: true, value: value?.slug ?? value?.code ?? "", placeholder: "slug" });
  const description = createElement("textarea", { className: "min-h-24 w-full rounded-md border border-input bg-background px-3 py-2 text-sm", attributes: { name: "description", placeholder: "Mô tả" }, text: value?.description ?? "" });
  const status = createElement("input", { className: "mt-0.5 h-4 w-4 shrink-0 rounded border border-input", attributes: { name: "status", type: "checkbox", value: "active" }, properties: { checked: value?.status === "active" || !value } });
  const statusField = createElement("label", { className: "flex items-start gap-2 text-sm font-light", children: [status, createElement("span", { text: "Đang hoạt động" })] });
  const form = createForm({ className: "space-y-4", children: [
    createFormField({ control: name, label: "Tên" }),
    createFormField({ control: slug, label: "Slug" }),
    createFormField({ control: description, label: "Mô tả" }),
    statusField, message,
    createElement("div", { className: "flex justify-end gap-2", children: [createButton({ type: "button", variant: "outline", children: "Hủy", onClick: () => onSaved?.(false) }), createButton({ type: "submit", children: editing ? "Lưu thay đổi" : (child ? "Thêm thuộc tính con" : "Thêm thuộc tính") })] }),
  ], onSubmit: async (values) => {
    message.textContent = "Đang lưu…";
    try {
      const endpoint = editing ? `/api/admin/attributes/${encodeURIComponent(value.id)}` : "/api/admin/attributes";
      const payload = {
        parent_id: child ? String(parentId) : null,
        name: values.name,
        slug: values.slug,
        description: values.description ?? "",
        status: values.status ? "active" : "inactive",
      };
      await request(endpoint, { method: editing ? "PUT" : "POST", body: JSON.stringify(payload) });
      onSaved?.(true);
    } catch (error) { message.textContent = error.message; message.setAttribute("role", "alert"); }
  } });
  return form;
}

function createPageHeading({ eyebrow, title, description } = {}) {
  return createElement("div", { className: "space-y-1", children: [
    createElement("h1", { className: "text-2xl font-medium", text: title }),
    description ? createElement("p", { className: "text-sm text-muted-foreground", text: description }) : null,
  ].filter(Boolean) });
}

function createAttributePage(path) {
  const childMatch = path.match(/^\/admin\/attributes\/([^/]+)(?:\/([^/]+)\/edit)?$/);
  const isParent = path === "/admin/attributes";
  if (!isParent && !childMatch) return null;
  const parentSlug = childMatch?.[1];
  const childSlug = childMatch?.[2];
  let pending; let disposed = false; let parent; let values = []; let table;
  const status = createElement("p", { className: "text-sm text-muted-foreground", attributes: { role: "status" } });
  const list = createElement("div");
  const content = createElement("div", { className: "space-y-5" });
  const heading = createPageHeading({ title: isParent ? "Danh sách thuộc tính" : `Thuộc tính con · ${parentSlug}`, description: isParent ? "Quản lý các thuộc tính dùng cho sản phẩm." : "Danh sách giá trị thuộc tính của node cha." });
  const headingTitle = heading.querySelector("h1");
  const modalContent = createElement("div", { className: "mt-4" });
  const modal = createDialog({ title: "Form thuộc tính", content: modalContent });
  const modalTitle = modal.element.querySelector("h2");
  const openEditor = (value, child) => {
    const title = child ? (value ? "Sửa thuộc tính con" : "Thêm thuộc tính con") : (value ? "Sửa thuộc tính" : "Thêm thuộc tính");
    modalTitle.textContent = title;
    modalContent.replaceChildren(attributeEditor({ parentId: parent?.id, value, child, onSaved: (saved) => { if (saved) { modal.close(); void load(); } else modal.close(); } }));
    try { modal.open(); } catch (error) { modal.element.setAttribute("open", ""); }
  };
  const addButton = createButton({ size: "sm", children: isParent ? "Thêm thuộc tính" : "Thêm thuộc tính con", onClick: () => openEditor(null, !isParent) });
  const parentLink = !isParent ? createElement("a", { className: "text-sm text-muted-foreground hover:text-foreground", attributes: { href: "/admin/attributes" }, text: "← Thuộc tính cha" }) : null;
  const page = createElement("div", { className: "space-y-5", children: [
    heading,
    createElement("div", { className: "flex items-center justify-between gap-3", children: [
      addButton,
      parentLink,
    ].filter(Boolean) }),
    createCard({ className: "space-y-5 p-6", children: content }),
  ] });
  page.append(modal.element);
  const render = () => {
    content.replaceChildren(
      createElement("div", { className: "flex flex-wrap items-center justify-between gap-3", children: [
        createElement("p", { className: "text-sm text-muted-foreground", attributes: { role: "status" }, text: status.textContent }),
      ] }),
      list,
    );
  };
  async function load() {
    pending?.abort(); pending = new AbortController(); const signal = pending.signal; status.textContent = "";
    try {
      const parentIdFromRoute = attributeParentIds.get(String(parentSlug));
      const attributes = isParent || !parentIdFromRoute ? await loadAttributes({ signal }) : [];
      if (isParent) {
        parent = null;
        const childCounts = new Map();
        attributes.forEach((item) => { if (item.parent_id != null) childCounts.set(String(item.parent_id), (childCounts.get(String(item.parent_id)) ?? 0) + 1); });
        values = attributes.filter((item) => item.parent_id == null).map((item) => ({
          ...item,
          // The API already returns this aggregate. Only fall back to counting
          // rows when older responses do not include it.
          values_count: item.children_count ?? item.values_count ?? item.value_count ?? item.child_count ?? childCounts.get(String(item.id)) ?? 0,
        }));
      } else {
        parent = parentIdFromRoute
          ? { id: parentIdFromRoute, name: parentSlug, slug: parentSlug }
          : attributes.find((item) => String(attributeSlug(item)) === String(parentSlug))
            ?? attributes.find((item) => String(item.id) === String(parentSlug))
            ?? { id: parentSlug, name: parentSlug, slug: parentSlug };
        values = await loadAttributes({ signal, parentId: parent.id });
      }
      if (!isParent && parent?.name) headingTitle.textContent = `Thuộc tính con · ${parent.name}`;
      if (!page.dataset.ready) { render(); page.dataset.ready = "true"; }
      const actions = { id: "actions", header: "Thao tác", cell: ({ row }) => createElement("div", { className: "flex gap-2", children: [createButton({ size: "sm", variant: "outline", children: "Sửa", onClick: (event) => { event.stopPropagation(); openEditor(row, !isParent); } }), createButton({ size: "sm", variant: "destructive", children: "Xóa", onClick: async (event) => { event.stopPropagation(); if (!window.confirm("Xóa bản ghi này?")) return; const endpoint = `/api/admin/attributes/${encodeURIComponent(row.id)}`; await request(endpoint, { method: "DELETE" });
      table?.removeRow(row.id); values = values.filter((item) => String(item.id) !== String(row.id)); status.textContent = `${values.length} bản ghi`; } })] }) };
      const columns = isParent ? [["id", "ID"], ["name", "Tên"], { id: "slug", header: "Slug", accessor: attributeSlug }, ["description", "Mô tả"], ["status", "Trạng thái"], { id: "values_count", header: "Số thuộc tính con", accessor: (row) => row.children_count ?? row.values_count ?? row.value_count ?? row.child_count ?? "—", cell: ({ value }) => String(value) }, actions] : [["id", "ID"], ["name", "Tên"], ["slug", "Slug"], ["description", "Mô tả"], ["status", "Trạng thái"], actions];
      table?.destroy?.(); table = createDataTable({ columns: sizeAdminColumns(columns.map((column) => Array.isArray(column) ? { id: column[0], header: column[1] } : column)), data: values, emptyMessage: "Chưa có dữ liệu.", ariaLabel: isParent ? "Danh sách thuộc tính" : "Danh sách thuộc tính con", onRowClick: isParent ? (row) => route(attributePath(row)) : undefined });
      list.replaceChildren(createElement("div", { className: "overflow-x-auto", children: table.element })); status.textContent = `${values.length} bản ghi`;
    } catch (error) { if (!signal.aborted && !disposed) { status.textContent = error.message; status.setAttribute("role", "alert"); } }
  }
  page.destroy = () => { disposed = true; pending?.abort(); table?.destroy?.(); modal.destroy(); addButton.destroy?.(); };
  void load(); return page;
}

function postEditPath(row) {
  const type = row.content_type === "page" ? "pages" : "articles";
  return `/admin/${type}/${encodeURIComponent(row.id)}/edit`;
}

function textFromContent(value) {
  if (typeof value === "string") return value;
  if (!value || typeof value !== "object") return "";
  for (const key of ["body", "html", "body_html", "content", "text", "value"]) {
    if (typeof value[key] === "string") return value[key];
  }
  if (value.data) return textFromContent(value.data);
  return "";
}

function normalizePostDetail(result) {
  const post = result?.post ?? result?.item ?? result ?? {};
  const content = result?.content ?? post.content ?? result?.data?.content ?? {};
  return {
    ...post,
    title: post.title ?? result?.title ?? "",
    slug: post.slug ?? result?.slug ?? "",
    excerpt: post.excerpt ?? content.excerpt ?? "",
    body: post.body ?? textFromContent(content) ?? textFromContent(post.content),
  };
}

function createPostEditPage(path) {
  const match = path.match(/^\/admin\/(articles|pages)\/(new|[^/]+)\/edit$/) || path.match(/^\/admin\/(articles|pages)\/new$/);
  if (!match) return null;
  const contentType = match[1] === "pages" ? "page" : "post";
  const isNew = match[2] === "new" || path.endsWith("/new");
  const postId = isNew ? null : decodeURIComponent(match[2]);
  let pending;
  let disposed = false;
  const status = createElement("p", { className: "text-sm text-muted-foreground", attributes: { role: "status" } });
  const formRoot = createElement("div", { className: "space-y-4" });
  const page = createElement("div", { className: "space-y-5", children: [
    createPageHeading({ title: contentType === "page" ? "Chỉnh sửa trang" : "Chỉnh sửa bài viết", description: "Cập nhật thông tin và nội dung hiển thị." }),
    createCard({ className: "space-y-5 p-6", children: [
      createElement("a", { className: "text-sm text-muted-foreground hover:text-foreground", attributes: { href: `/admin/${match[1]}` }, text: `← ${contentType === "page" ? "Danh sách trang" : "Danh sách bài viết"}` }),
      status,
      formRoot,
    ] }),
  ] });

  function renderEditor(post) {
    const title = createInput({ name: "title", id: `post-title-${postId}`, required: true, value: post.title ?? "", label: "Tiêu đề" });
    const slug = createInput({ name: "slug", id: `post-slug-${postId}`, required: true, value: post.slug ?? "", label: "Slug" });
    const excerpt = createElement("textarea", { className: "min-h-24 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground", attributes: { id: `post-excerpt-${postId}`, name: "excerpt", placeholder: "Tóm tắt" }, text: post.excerpt ?? "" });
    const body = createElement("textarea", { className: "min-h-64 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground", attributes: { id: `post-body-${postId}`, name: "body", placeholder: "Nội dung" }, text: post.body ?? post.content ?? "" });
    const message = createElement("p", { className: "text-sm text-muted-foreground", attributes: { role: "status" } });
    const form = createForm({ className: "space-y-4", children: [
      createFormField({ control: title, label: "Tiêu đề" }),
      createFormField({ control: slug, label: "Slug" }),
      createFormField({ control: excerpt, label: "Tóm tắt" }),
      createFormField({ control: body, label: "Nội dung" }),
      message,
      createElement("div", { className: "flex justify-end gap-2", children: [
        createElement("a", { className: "inline-flex h-10 items-center rounded-md border border-border px-4 text-sm hover:bg-muted", attributes: { href: `/admin/${match[1]}` }, text: "Hủy" }),
        createButton({ type: "submit", children: "Lưu thay đổi" }),
      ] }),
    ], onSubmit: async (values) => {
      message.textContent = "Đang lưu…";
      try {
        const metadata = { content_type: contentType, title: values.title, slug: values.slug, excerpt: values.excerpt || null, body: values.body };
        if (isNew) {
          await request("/api/admin/posts", { method: "POST", body: JSON.stringify(metadata) });
        } else {
          await request(`/api/admin/posts/${encodeURIComponent(postId)}`, { method: "PATCH", body: JSON.stringify({ title: values.title, slug: values.slug, excerpt: values.excerpt || null }) });
          await request(`/api/admin/posts/${encodeURIComponent(postId)}/content/vi`, { method: "PUT", body: JSON.stringify({ body: values.body }) });
        }
        message.textContent = "Đã lưu thay đổi.";
      } catch (error) { message.textContent = error.message; message.setAttribute("role", "alert"); }
    } });
    formRoot.replaceChildren(form);
  }

  async function load() {
    pending?.abort(); pending = new AbortController(); const signal = pending.signal;
    status.textContent = "Đang tải dữ liệu…";
    try {
      if (isNew) { renderEditor({}); status.textContent = ""; return; }
      const result = await request(`/api/admin/posts/${encodeURIComponent(postId)}?language=vi`, { signal });
      if (disposed || signal.aborted) return;
      renderEditor(normalizePostDetail(result));
      status.textContent = "";
    } catch (error) {
      if (!disposed && !signal.aborted) { status.textContent = error.message; status.setAttribute("role", "alert"); }
    }
  }
  page.destroy = () => { disposed = true; pending?.abort(); };
  void load();
  return page;
}

export function createResourcePage(path) {
  if (path === "/admin/customers") return createUserPage();
  const userEditPage = createUserEditPage(path);
  if (userEditPage) return userEditPage;
  if (path === "/admin/products") return createProductPage();
  const productEditPage = createProductEditPage(path);
  if (productEditPage) return productEditPage;
  if (path === "/admin/store/settings") return createSettingsPage();
  if (path === "/admin/orders") return createOrderPage();
  if (path === "/admin/orders") return createOrderPage();
  if (path === "/admin/product-categories") return createProductCategoryPage();
  if (path === "/admin/categories") return createCmsCategoryPage();
  if (path === "/admin/tags") return createCmsCategoryPage({ type: "tag" });
  if (path === "/admin/product-tags") return createCmsCategoryPage({ type: "product_tag" });
  const postEditPage = createPostEditPage(path);
  if (postEditPage) return postEditPage;
  const attributePage = createAttributePage(path);
  if (attributePage) return attributePage;
  const config = resources[path];
  if (!config) return null;
  const [title, endpoint, columns] = config;
  let pending;
  let disposed = false;
  let pageNumber = 1;
  let total = 0;
  const status = createElement("p", { className: "text-sm text-muted-foreground", attributes: { role: "status" } });
  const isPostList = path === "/admin/articles" || path === "/admin/pages";
  const postColumns = isPostList ? [
    { id: "category", header: "Danh mục", accessor: (row) => row.category?.name ?? row.category_name ?? row.category ?? "—", cell: ({ value }) => String(value) },
    { id: "actions", header: "Thao tác", cell: ({ row }) => createElement("div", { className: "flex gap-2", children: [
      createButton({ size: "sm", variant: "outline", ariaLabel: "Sửa", children: [createIcon("edit"), createElement("span", { className: "sr-only", text: "Sửa" })], onClick: (event) => { event.stopPropagation(); history.pushState(null, "", postEditPath({ ...row, content_type: path === "/admin/pages" ? "page" : "post" })); window.dispatchEvent(new PopStateEvent("popstate")); } }),
      createButton({ size: "sm", variant: "destructive", ariaLabel: "Xóa", children: [createIcon("trash"), createElement("span", { className: "sr-only", text: "Xóa" })], onClick: async (event) => { event.stopPropagation(); if (!window.confirm("Xóa bản ghi này?")) return; await request(`/api/admin/posts/${encodeURIComponent(row.id)}`, { method: "DELETE" });
        table.removeRow(row.id); total = Math.max(0, total - 1); status.textContent = `Trang ${pageNumber} · ${total} bản ghi`; syncBottomPagination(); } }),
    ] }) },
  ] : [];
  const filterState = { status: "", category: "" };
  const wrapFilter = (select) => {
    if (!select) return null;
    const wrapper = createElement("div", { className: "relative w-40 shrink-0" });
    select.classList.add("appearance-none", "pr-8");
    wrapper.append(select, createElement("span", { className: "pointer-events-none absolute inset-y-0 right-2 flex items-center text-muted-foreground", children: [createIcon("chevronDown", "h-4 w-4")] }));
    wrapper.destroy = select.destroy;
    return wrapper;
  };
  const statusSelect = isPostList ? createSelect({ id: "post-status-filter", label: "Lọc theo trạng thái", options: [
    { value: "", label: "Tất cả trạng thái" }, { value: "draft", label: "Bản nháp" }, { value: "published", label: "Đã xuất bản" }, { value: "private", label: "Riêng tư" }, { value: "trash", label: "Thùng rác" },
  ], className: "w-full", onChange: (event) => { filterState.status = event.target.value; pageNumber = 1; void load(); } }) : null;
  const categorySelect = isPostList ? createSelect({ id: "post-category-filter", label: "Lọc theo danh mục", options: [{ value: "", label: "Tất cả danh mục" }], className: "w-full", onChange: (event) => { filterState.category = event.target.value; pageNumber = 1; void load(); } }) : null;
  const statusFilter = wrapFilter(statusSelect);
  const categoryFilter = wrapFilter(categorySelect);
  const filters = isPostList ? createElement("div", { className: "flex shrink-0 items-center gap-2", children: [statusFilter, categoryFilter].filter(Boolean) }) : null;
  const table = createDataTable({ columns: sizeAdminColumns([...columns, ...postColumns].map((column) => {
    if (Array.isArray(column)) return { id: column[0], header: column[1] };
    return column;
  })), emptyMessage: "Chưa có dữ liệu.", ariaLabel: title, onRowClick: isPostList ? (row) => {
    history.pushState(null, "", postEditPath({ ...row, content_type: path === "/admin/pages" ? "page" : "post" }));
    window.dispatchEvent(new PopStateEvent("popstate"));
  } : undefined });
  const loadPage = (target) => { pageNumber = target; void load(); };
  const topPagination = createPagination({ onPageChange: loadPage });
  const bottomPagination = createPagination({ onPageChange: loadPage });
  const back = /^\/admin\/attributes\/[^/]+(?:\/[^/]+\/edit)?$/.test(path) ? createElement("a", { className: "text-sm text-muted-foreground hover:text-foreground", attributes: { href: "/admin/attributes" }, text: "← Quay lại thuộc tính" }) : null;
  const addButton = isPostList ? createButton({ size: "sm", children: "Thêm mới", className: "h-6 shrink-0 px-1.5 text-[10px]", onClick: () => { history.pushState(null, "", `/admin/${path === "/admin/pages" ? "pages" : "articles"}/new`); window.dispatchEvent(new PopStateEvent("popstate")); } }) : null;
  const page = createElement("div", { className: "space-y-5", children: [
    createElement("div", { className: "space-y-1", children: [
      createElement("h1", { className: "text-2xl font-medium", text: title }),
      createElement("p", { className: "text-sm text-muted-foreground", text: `Quản lý dữ liệu ${title.toLowerCase()} từ webshop.` }),
    ] }),
    createElement("div", { className: "flex min-w-0 flex-nowrap items-center justify-between gap-3 overflow-x-auto", children: [
      createElement("div", { className: "flex shrink-0 items-center gap-2", children: [filters, addButton].filter(Boolean) }),
      createElement("div", { className: "flex flex-wrap items-center justify-end gap-3", children: [status, topPagination.element] }),
    ] }),
    createCard({ className: "space-y-5 p-6", children: [
      createElement("div", { className: "overflow-x-auto", children: table.element }),
    ].filter(Boolean) }),
    createElement("div", { className: "flex flex-wrap items-center justify-end gap-3", children: [bottomPagination.element] }),
  ] });
  async function load() {
    pending?.abort(); pending = new AbortController();
    const signal = pending.signal;
    topPagination.setState({ page: pageNumber, total }); bottomPagination.setState({ page: pageNumber, total });
    status.setAttribute("role", "status");
    status.textContent = "";
    table.setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(pageNumber), per_page: "20" });
      if (isPostList && filterState.status) params.set("status", filterState.status);
      if (isPostList && filterState.category) params.set("category_id", filterState.category);
      const separator = endpoint.includes("?") ? "&" : "?";
      const result = await request(`${endpoint}${separator}${params.toString()}`, { signal });
      if (disposed || signal.aborted) return;
      if (!Array.isArray(result.items) || !result.pagination) throw new Error("Phản hồi dữ liệu chưa đúng định dạng phân trang.");
      total = Number(result.pagination.total);
      table.setData(result.items);

    } catch (error) {
      if (disposed || signal.aborted) return;
      table.setData([]);
      status.textContent = error.message;
      status.setAttribute("role", "alert");
    } finally {
      if (!disposed && !signal.aborted) { table.setLoading(false); topPagination.setState({ page: pageNumber, total }); bottomPagination.setState({ page: pageNumber, total }); }
    }
  }
  page.destroy = () => { disposed = true; pending?.abort(); table.destroy(); topPagination.destroy(); bottomPagination.destroy(); statusSelect?.destroy?.(); categorySelect?.destroy?.(); };
  void load();
  if (categoryFilter) {
    queueMicrotask(() => request("/api/admin/terms?term_type=category&page=1&per_page=100").then((result) => {
      const items = result?.items ?? [];
      items.forEach((item) => categorySelect?.append(new Option(item.name ?? item.title ?? String(item.id), String(item.id))));
    }).catch(() => {}));
  }
  return page;
}

/** Display only safe profile fields from the authenticated self endpoint. */
export function createProfilePage(user) {
  const card = createCard({ className: "space-y-5 p-6" });
  const page = createElement("div", { className: "space-y-5", children: [createPageHeading({ title: "Hồ sơ của tôi", description: "Thông tin tài khoản đang đăng nhập." }), card] });
  const data = user?.user ?? user ?? {};
  card.append(createElement("dl", { className: "space-y-4", children: [["username", "Tài khoản"], ["email", "Email"], ["id", "ID"]].map(([field, label]) => createElement("div", { children: [
    createElement("dt", { className: "text-sm text-muted-foreground", text: label }),
    createElement("dd", { className: "mt-1 font-light", text: String(data[field] ?? "—") }),
  ] })) }));
  return page;
}
