import { createElement } from "../../core/dom.js";
import { listen } from "../../core/events.js";
import { createCleanupScope } from "../../core/lifecycle.js";

export function createForm({ children, id, name, method, action, onSubmit, onInvalid, validate, novalidate = false, className = "" } = {}) {
  const scope = createCleanupScope();
  const form = createElement("form", { className, attributes: { id, name, method, action, novalidate }, children });
  const getValues = () => { const data = new FormData(form); return Object.fromEntries(data.entries()); };
  const submit = () => { form.requestSubmit?.(); };
  const reset = () => form.reset();
  scope.add(listen(form, "submit", (event) => { event.preventDefault(); const values = getValues(); const result = validate?.(values, form); if (result && result !== true) { onInvalid?.(result, form); return; } onSubmit?.(values, event, form); }, { signal: scope.signal }));
  form.getValues = getValues; form.submitForm = submit; form.resetForm = reset; form.destroy = scope.destroy;
  return form;
}

export function createFormField({ control, label, description, error, className = "" } = {}) {
  const root = createElement("div", { className: ["space-y-2", className].filter(Boolean).join(" ") });
  if (label) { const id = control?.getAttribute?.("id"); root.append(createElement("label", { className: "text-sm font-light", attributes: { for: id }, text: label })); }
  if (control) root.append(control);
  if (description) root.append(createElement("p", { className: "text-sm text-muted-foreground", text: description }));
  if (error) root.append(createElement("p", { className: "text-sm text-destructive", attributes: { role: "alert" }, text: error }));
  return root;
}
