import { request } from "../../../services/auth.js";

const endpoint = "/api/admin/terms";
export const termType = "category";

export async function listCmsCategories({ page = 1, perPage = 20, parentId = "", signal, type = termType } = {}) {
  const query = new URLSearchParams({ term_type: type, page: String(page), per_page: String(perPage) });
  if (parentId) query.set("parent_id", parentId);
  const result = await request(`${endpoint}?${query}`, { signal });
  if (!Array.isArray(result?.items) || !Number.isFinite(Number(result?.pagination?.total))) {
    throw new Error("Dữ liệu danh mục từ máy chủ chưa hợp lệ.");
  }
  return result;
}

export async function loadCategoryParents(signal, type = termType) {
  const items = [];
  for (let page = 1; ; page += 1) {
    const result = await listCmsCategories({ page, perPage: 100, signal, type });
    items.push(...result.items);
    if (items.length >= Number(result.pagination.total)) return items;
    if (!result.items.length) throw new Error("Không thể đọc đầy đủ danh mục cha.");
  }
}

export async function saveCmsCategory({ id, values, signal, type = termType }) {
  const path = id == null ? endpoint : `${endpoint}/${encodeURIComponent(id)}`;
  const result = await request(path, { method: id == null ? "POST" : "PUT", body: JSON.stringify({ ...values, term_type: type }), signal });
  let canonical = result?.item ?? result?.term ?? result;
  if (canonical?.id == null && id != null) {
    const detail = await request(path, { signal });
    canonical = detail?.item ?? detail?.term ?? detail;
  }
  if (canonical?.id == null) throw new Error("Máy chủ đã nhận thao tác nhưng chưa trả danh mục đã lưu. Hãy kiểm tra danh sách trước khi thử lại.");
  return canonical;
}

export const deleteCmsCategory = (id, signal) => request(`${endpoint}/${encodeURIComponent(id)}`, { method: "DELETE", signal });
