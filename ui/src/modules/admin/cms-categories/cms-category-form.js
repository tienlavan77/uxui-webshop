import { createButton, createElement, createForm, createFormField, createInput, createSelect } from "@lib";

// Exclude the current category and its descendants from the parent selector.
function parentOptions(items, value) {
  const excluded = new Set(value ? [String(value.id)] : []);
  let changed = true;
  while (changed) {
    changed = false;
    for (const item of items) {
      if (excluded.has(String(item.parent_id)) && !excluded.has(String(item.id))) {
        excluded.add(String(item.id)); changed = true;
      }
    }
  }
  return [{ value: "", label: "Không có danh mục cha" }, ...items.filter((item) => !excluded.has(String(item.id))).map((item) => ({ value: String(item.id), label: `${item.name} · #${item.id}` }))];
}

export function createCmsCategoryForm({ value, parents, isTag = false, onSave, onCancel }) {
  const controls = [];
  const field = (control, label) => { controls.push(control); return createFormField({ control, label }); };
  const statusOptions = [{ value: "active", label: "Hoạt động" }, { value: "inactive", label: "Ngừng hoạt động" }];
  if (value?.status && !statusOptions.some((option) => option.value === value.status)) statusOptions.push({ value: value.status, label: value.status });
  const error = createElement("p", { className: "text-sm text-destructive", attributes: { role: "alert" } });
  const save = createButton({ type: "submit", size: "sm", children: isTag ? "Lưu tag" : "Lưu danh mục" });
  const cancel = createButton({ size: "sm", variant: "outline", children: "Hủy", onClick: onCancel });
  let saving = false;
  const form = createForm({ className: "space-y-4", children: [
    field(createInput({ id: "category-name", name: "name", required: true, value: value?.name ?? "" }), isTag ? "Tên tag" : "Tên danh mục"),
    field(createInput({ id: "category-slug", name: "slug", required: true, value: value?.slug ?? "" }), "Slug"),
    field(createSelect({ id: "category-parent", name: "parent_id", value: String(value?.parent_id ?? ""), options: parentOptions(parents, value) }), "Danh mục cha"),
    field(createInput({ id: "category-image", name: "featured_image_id", value: value?.featured_image_id ?? "", placeholder: "ID ảnh trong thư viện media" }), "Ảnh đại diện (ID media)"),
    field(createSelect({ id: "category-status", name: "status", value: value?.status ?? "active", options: statusOptions }), "Trạng thái"),
    error,
    createElement("div", { className: "flex justify-end gap-2", children: [cancel, save] }),
  ], onSubmit: async (values) => {
    if (saving) return;
    saving = true;
    error.textContent = "";
    form.setAttribute("aria-busy", "true");
    controls.forEach((control) => { control.disabled = true; });
    save.disabled = true; cancel.disabled = true;
    try {
      await onSave({ name: values.name.trim(), slug: values.slug.trim(), parent_id: values.parent_id || null, featured_image_id: values.featured_image_id.trim() || null, status: values.status });
    } catch (failure) { if (failure.name !== "AbortError") error.textContent = failure.message; }
    finally {
      saving = false; form.setAttribute("aria-busy", "false");
      controls.forEach((control) => { control.disabled = false; });
      save.disabled = false; cancel.disabled = false;
    }
  } });
  const destroyForm = form.destroy;
  form.destroy = () => { destroyForm(); controls.forEach((control) => control.destroy?.()); save.destroy(); cancel.destroy(); };
  return form;
}
