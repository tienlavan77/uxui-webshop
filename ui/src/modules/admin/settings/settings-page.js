import { configureNumberFormat } from "../../../services/number-format.js";
import { createButton, createCard, createCleanupScope, createDialog, createElement, createForm, createFormField, createInput, createPagination, createSelect, listen } from "@lib";
import { request } from "../../../services/auth.js";
import { loadSettings, saveSettings } from "./settings-api.js";
import { addressFields, groups } from "./settings-fields.js";

export function createSettingsPage() {
  const scope = createCleanupScope();
  const fields = new Map();
  let baseline = {}; let saving = false; let mediaPending; let pickerPagination;
  const notice = createElement("p", { className: "text-sm text-muted-foreground", attributes: { role: "status" } });
  const failure = createElement("p", { className: "text-sm text-destructive", attributes: { role: "alert" } });
  const body = createElement("div", { className: "space-y-5", attributes: { "aria-busy": "true" } });
  const retry = createButton({ variant: "outline", size: "sm", children: "Thử lại", onClick: () => void load() });
  retry.hidden = true;
  const save = createButton({ type: "submit", children: "Lưu thay đổi", disabled: true });
  const pickerBody = createElement("div", { className: "mt-4 space-y-4" });
  const picker = createDialog({ title: "Chọn ảnh từ media", content: pickerBody, onClose: () => { mediaPending?.abort(); pickerPagination?.destroy(); } });
  const form = createForm({ className: "space-y-5", children: [body, notice, failure, retry, createElement("div", { className: "flex justify-end", children: [save] })], onSubmit: () => void submit() });
  const page = createElement("section", { className: "shop-settings-page w-full max-w-3xl space-y-5", children: [
    createElement("h1", { className: "text-2xl font-medium", text: "Cấu hình cửa hàng" }),
    createElement("p", { className: "text-sm text-muted-foreground", text: "Quản lý thông tin website, địa phương và thông tin cửa hàng." }),
    form, picker.element,
  ] });
  const track = (control) => { if (control.destroy) scope.add(control.destroy); return control; };

  function inputFor(key, label, type, max, value, definition = {}) {
    const id = `setting-${key.replaceAll(".", "-")}`;
    const choiceLabels = { "": "Không dùng", " ": "Khoảng trắng", ".": "Dấu chấm (.)", ",": "Dấu phẩy (,)", left: "Trước số tiền (₫1.234)", right: "Sau số tiền (1.234₫)", left_space: "Trước, có khoảng trắng (₫ 1.234)", right_space: "Sau, có khoảng trắng (1.234 ₫)" };
    const options = definition.choices?.map((choice) => ({ value: String(choice), label: choiceLabels[choice] ?? String(choice) })) ?? [];
    let control;
    if (type === "select" || (type === "timezone" && options.length)) {
      control = track(createSelect({ id, label, options: key.endsWith("_separator") ? options : [{ value: "", label: "Chọn…" }, ...options], value: value ?? "" }));
      if (value && !options.some((option) => option.value === value)) control.append(new Option(value, value, true, true));
    } else if (type === "textarea") {
      control = createElement("textarea", { className: "min-h-24 w-full rounded-md border border-input bg-background px-3 py-2 text-sm", attributes: { id }, properties: { value: value ?? "" } });
    } else control = track(createInput({ id, type: type === "timezone" ? "text" : type, value: value ?? "", ariaLabel: label }));
    if (max || definition.max_length) control.maxLength = definition.max_length ?? max;
    control.required = Boolean(definition.required || key === "site.name");
    control.disabled = definition.editable === false;
    if (type === "number") { control.min = "0"; control.max = "4"; control.step = "1"; }
    if (type === "url") control.pattern = "https?://.*";
    if (type === "timezone") {
      const list = createElement("datalist", { attributes: { id: `${id}-choices` } });
      let zones = ["Asia/Ho_Chi_Minh", "UTC"];
      try { zones = [...new Set([...zones, ...Intl.supportedValuesOf("timeZone")])]; } catch { /* Native input accepts any valid IANA zone. */ }
      zones.forEach((zone) => list.append(new Option(zone, zone)));
      control.setAttribute("list", list.id); body.append(list);
    }
    return control;
  }

  function build(settings, schema) {
    configureNumberFormat(settings);
    baseline = structuredClone(settings);
    baseline["shop.address"] = Object.fromEntries(addressFields.map(([name]) => [name, settings["shop.address"]?.[name] ?? ""]));
    body.replaceChildren(); fields.clear();
    const definitions = new Map(schema.map((definition) => [definition.key, definition]));
    for (const [group, title, entries] of groups) {
      const content = createElement("div", { className: "space-y-4" });
      for (const [key, label, type, max] of entries) {
        const definition = definitions.get(key);
        const error = createElement("p", { className: "text-sm text-destructive", attributes: { id: `error-${key}`, role: "alert" } });
        const value = settings[key];
        let field;
        if (type === "address") {
          const controls = Object.fromEntries(addressFields.map(([name, title, limit]) => [name, inputFor(`${key}.${name}`, title, "text", limit, value?.[name], { ...definition, required: false, max_length: definition?.constraints?.max_lengths?.[name] ?? limit })]));
          const addressBody = createElement("div", { className: "space-y-3", children: addressFields.map(([name, title]) => createFormField({ control: controls[name], label: title, className: "shop-setting-row" })) });
          field = { read: () => Object.fromEntries(addressFields.map(([name]) => [name, controls[name].value])), write: (next) => addressFields.forEach(([name]) => { controls[name].value = next?.[name] ?? ""; }), controls: Object.values(controls) };
          content.append(createElement("fieldset", { className: "space-y-3 md:col-span-2", children: [createElement("legend", { className: "text-sm", text: label }), addressBody, error] }));
        } else if (type === "media") {
          let mediaId = value == null ? null : String(value);
          const preview = createElement("img", { className: "h-16 max-w-48 object-contain", attributes: { alt: label } });
          const caption = createElement("p", { className: "text-xs text-muted-foreground" });
          const show = () => { preview.hidden = !mediaId; if (mediaId) preview.src = `/api/media/${encodeURIComponent(mediaId)}/file`; else preview.removeAttribute("src"); caption.textContent = mediaId ? `Media #${mediaId}` : "Chưa chọn ảnh"; };
          const choose = track(createButton({ size: "sm", variant: "outline", children: "Chọn ảnh", disabled: !definition || definition.editable === false, onClick: () => void openMedia((id) => { mediaId = id; show(); changed(); }) }));
          const remove = track(createButton({ size: "sm", variant: "outline", children: "Gỡ ảnh", disabled: !definition || definition.editable === false, onClick: () => { mediaId = null; show(); changed(); } }));
          field = { read: () => mediaId, write: (next) => { mediaId = next == null ? null : String(next); show(); }, controls: [choose, remove] };
          show(); content.append(createElement("div", { className: "space-y-2", children: [createElement("p", { className: "text-sm", text: label }), preview, caption, createElement("div", { className: "flex gap-2", children: [choose, remove] }), error] }));
        } else {
          const control = inputFor(key, label, type, max, value, definition ?? {});
          field = { read: () => type === "number" && control.value !== "" ? Number(control.value) : control.value, write: (next) => { control.value = next ?? ""; }, controls: [control] };
          control.setAttribute("aria-describedby", error.id);
          content.append(createFormField({ control, label, className: "shop-setting-row", description: type === "timezone" ? "Ví dụ: Asia/Ho_Chi_Minh" : undefined }));
          content.lastChild.append(error);
        }
        field.definition = definition; field.error = error; fields.set(key, field);
        if (!definition) field.controls.forEach((control) => { control.disabled = true; });
        if (definition?.valid === false) error.textContent = definition.error || "Cấu hình chưa hợp lệ.";
        if (definition?.configured === false) content.append(createElement("p", { className: "text-xs text-muted-foreground md:col-span-2", text: `${label}: chưa lưu cấu hình, đang dùng giá trị mặc định nếu có.` }));
      }
      const notes = group === "contact" || group === "identity" ? "Thông tin liên hệ và doanh nghiệp được công khai." : group === "commerce" || group === "units" ? "Thay đổi mặc định không tự quy đổi giá hoặc dữ liệu sản phẩm và đơn hàng đã có." : "";
      body.append(createCard({ className: "space-y-4 p-5", children: [createElement("h2", { className: "text-base font-medium", text: title }), content, ...(notes ? [createElement("p", { className: "text-xs text-muted-foreground", text: notes })] : [])] }));
    }
    body.setAttribute("aria-busy", "false"); changed();
  }
  function dirty() {
    return Object.fromEntries([...fields].filter(([key, field]) => field.definition?.editable !== false && field.definition && JSON.stringify(field.read()) !== JSON.stringify(baseline[key] ?? (field.controls[0]?.tagName === "BUTTON" ? null : key === "shop.address" ? {} : ""))).map(([key, field]) => [key, field.read()]));
  }
  function changed() { save.disabled = saving || !Object.keys(dirty()).length; }
  scope.add(listen(form, "input", changed)); scope.add(listen(form, "change", changed));
  async function load() {
    retry.hidden = true; failure.textContent = ""; body.setAttribute("aria-busy", "true");
    try { const [settings, schema] = await loadSettings(scope.signal); if (!scope.active) return; if (!Array.isArray(schema)) throw new Error("Schema cấu hình không hợp lệ."); build(settings, schema); }
    catch (error) { if (scope.active) { failure.textContent = error.message; retry.hidden = false; body.setAttribute("aria-busy", "false"); } }
  }
  async function submit() {
    if (saving || !form.reportValidity()) return;
    const patch = dirty(); if (!Object.keys(patch).length) return;
    const thousand = patch["shop.thousand_separator"] ?? baseline["shop.thousand_separator"];
    const decimal = patch["shop.decimal_separator"] ?? baseline["shop.decimal_separator"];
    if (thousand !== undefined && decimal !== undefined && thousand === decimal) {
      failure.textContent = "Dấu phân cách hàng nghìn và dấu thập phân không được trùng nhau.";
      return;
    }
    saving = true; changed(); failure.textContent = ""; notice.textContent = ""; form.setAttribute("aria-busy", "true");
    fields.forEach((field) => { field.error.textContent = ""; field.controls.forEach((control) => control.removeAttribute("aria-invalid")); });
    // Lock editing during submission so canonical responses never overwrite newer input.
    const states = [...fields.values()].flatMap((field) => field.controls.map((control) => [control, control.disabled]));
    states.forEach(([control]) => { control.disabled = true; });
    try {
      const result = await saveSettings(patch, scope.signal); if (!scope.active) return;
      for (const key of Object.keys(patch)) {
        if (!Object.hasOwn(result?.settings ?? {}, key)) throw new Error("Phản hồi lưu cấu hình chưa đầy đủ.");
      }
      for (const [key, value] of Object.entries(result.settings)) { baseline[key] = key === "shop.address" ? Object.fromEntries(addressFields.map(([name]) => [name, value?.[name] ?? ""])) : structuredClone(value); fields.get(key)?.write(value); }
      configureNumberFormat(result.settings);
      notice.textContent = "Đã lưu thay đổi.";
    } catch (error) {
      if (!scope.active) return;
      failure.textContent = error.message;
      for (const detail of error.details ?? []) { const field = fields.get(detail.key) ?? fields.get(detail.key?.startsWith("shop.address.") ? "shop.address" : ""); if (field) { field.error.textContent = detail.message; field.controls.forEach((control) => control.setAttribute("aria-invalid", "true")); } }
    } finally { if (scope.active) { saving = false; states.forEach(([control, disabled]) => { control.disabled = disabled; }); form.setAttribute("aria-busy", "false"); changed(); } }
  }
  async function openMedia(select, target = 1) {
    mediaPending?.abort(); mediaPending = new AbortController(); const signal = mediaPending.signal;
    pickerPagination?.destroy(); pickerBody.replaceChildren(); pickerBody.setAttribute("aria-busy", "true"); picker.open();
    const close = track(createButton({ size: "sm", variant: "outline", children: "Đóng", onClick: picker.close })); pickerBody.append(close);
    try {
      const result = await request(`/api/admin/media?page=${target}&per_page=20`, { signal }); if (!scope.active || signal.aborted) return;
      const list = createElement("div", { className: "grid gap-3 sm:grid-cols-3" });
      for (const media of result.items ?? []) {
        if (media.status !== "active" || media.deleted || !media.mime_type?.startsWith("image/")) continue;
        const label = media.title || media.file_name || `Media #${media.id}`;
        const button = track(createButton({ variant: "outline", className: "h-auto flex-col p-3", ariaLabel: `Chọn ${label}`, children: [createElement("img", { className: "h-20 w-full object-contain", attributes: { src: `/api/media/${encodeURIComponent(media.id)}/file`, alt: label, loading: "lazy" } }), createElement("span", { className: "max-w-full break-words text-xs", text: label })], onClick: () => { select(String(media.id)); picker.close(); } })); list.append(button);
      }
      if (!list.childElementCount) list.append(createElement("p", { className: "text-sm text-muted-foreground", text: "Không có ảnh phù hợp trong trang này." }));
      pickerPagination = createPagination({ page: target, total: result.pagination?.total ?? 0, onPageChange: (next) => void openMedia(select, next) });
      pickerBody.replaceChildren(list, pickerPagination.element, close);
    } catch (error) { if (!signal.aborted && scope.active) pickerBody.prepend(createElement("p", { className: "text-sm text-destructive", attributes: { role: "alert" }, text: error.message })); }
    finally { if (!signal.aborted) pickerBody.setAttribute("aria-busy", "false"); }
  }
  scope.add(() => { mediaPending?.abort(); pickerPagination?.destroy(); picker.destroy(); form.destroy(); save.destroy(); retry.destroy(); });
  page.destroy = scope.destroy; void load(); return page;
}
