/** Shared validated async form for registration and password recovery. */
import { createButton, createElement, createForm, createFormField, createInput, createCleanupScope } from "@lib";
import { createPasswordInput } from "../../../shared/password-input.js";

export function createAccountForm({ fields, submitLabel, onSubmit, successMessage }) {
  const scope = createCleanupScope();
  const controls = fields.map((field) => {
    const options = { ...field, id: `auth-${field.name}`, required: true };
    const password = field.type === "password" ? createPasswordInput(options) : null;
    const input = password?.input ?? createInput(options);
    const wrapper = createFormField({ control: input, label: field.label });
    if (password) { wrapper.append(password.element); password.element.prepend(input); }
    scope.add(password?.destroy ?? input.destroy);
    return { input, wrapper, field };
  });
  const message = createElement("p", { className: "text-sm text-destructive", attributes: { role: "alert", id: "auth-form-message" } });
  const submit = createButton({ type: "submit", children: submitLabel, className: "w-full" });
  let busy = false;
  const form = createForm({ className: "space-y-5", novalidate: true, children: [...controls.map(({ wrapper }) => wrapper), message, submit], onSubmit: async () => {
    if (busy || !scope.active) return;
    message.textContent = "";
    const values = {};
    for (const { input, field } of controls) {
      input.removeAttribute("aria-invalid"); input.removeAttribute("aria-describedby");
      values[field.name] = field.type === "password" ? input.value : input.value.trim();
    }
    const invalid = controls.find(({ input, field }) => !values[field.name] || !input.checkValidity() || (field.name === "confirm_password" && input.value !== values.password));
    if (invalid) {
      invalid.input.setAttribute("aria-invalid", "true"); invalid.input.setAttribute("aria-describedby", message.id);
      message.textContent = invalid.field.name === "confirm_password" ? "Mật khẩu xác nhận không khớp." : `Vui lòng nhập ${invalid.field.label.toLowerCase()} hợp lệ.`;
      invalid.input.focus(); return;
    }
    busy = true; submit.disabled = true; submit.textContent = "Đang gửi…"; form.setAttribute("aria-busy", "true");
    try {
      const { confirm_password, ...payload } = values;
      await onSubmit(payload, { signal: scope.signal });
      if (!scope.active) return;
      message.className = "text-sm text-foreground"; message.setAttribute("role", "status"); message.textContent = successMessage;
      controls.filter(({ field }) => field.type === "password").forEach(({ input }) => { input.value = ""; });
    } catch (error) {
      if (scope.active) { message.className = "text-sm text-destructive"; message.setAttribute("role", "alert"); message.textContent = error.message; }
    } finally {
      if (scope.active) { busy = false; submit.disabled = false; submit.textContent = submitLabel; form.setAttribute("aria-busy", "false"); }
    }
  } });
  scope.add(form.destroy); scope.add(submit.destroy); form.destroy = scope.destroy;
  return form;
}
