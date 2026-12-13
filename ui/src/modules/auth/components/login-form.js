/**
 * Login form component for the UI server session flow.
 * It validates fields locally and delegates authentication to the caller.
 */
import { createPasswordInput } from "../../../shared/password-input.js";
import { createButton, createElement, createInput, createCleanupScope, createForm, createFormField } from "@lib";

/** Create an accessible login form with async submit state. */
export function createLoginForm({ onSubmit } = {}) {
  const scope = createCleanupScope();
  const username = createInput({
    id: "login-username",
    name: "username",
    label: "Tài khoản",
    autocomplete: "username",
    required: true,
    placeholder: "Nhập tài khoản",
  });
  const passwordControl = createPasswordInput({
    id: "login-password",
    name: "password",
    type: "password",
    label: "Mật khẩu",
    autocomplete: "current-password",
    required: true,
    placeholder: "Nhập mật khẩu",
  });
  const password = passwordControl.input;
  const passwordField = createFormField({ control: password, label: "Mật khẩu" });
  passwordField.append(passwordControl.element);
  passwordControl.element.prepend(password);
  const message = createElement("p", {
    className: "min-h-5 text-sm text-destructive",
    attributes: { role: "alert", "aria-live": "polite" },
  });
  const submit = createButton({ children: "Đăng nhập", type: "submit", className: "w-full" });
  let handleSubmit;
  const form = createForm({
    className: "space-y-5",
    novalidate: true,
    onSubmit: () => handleSubmit(),
    children: [
      createFormField({ control: username, label: "Tài khoản" }),
      passwordField,
      createElement("div", { className: "text-right", children: createElement("a", { className: "text-sm text-primary hover:underline", attributes: { href: "/forgot-password" }, text: "Quên mật khẩu?" }) }),
      message,
      submit,
    ],
  });
  const destroyForm = form.destroy;
  scope.add(destroyForm);
  scope.add(username.destroy);
  scope.add(passwordControl.destroy);
  scope.add(submit.destroy);
  message.id = "login-message";

  let submitting = false;
  const setMessage = (text = "") => { message.textContent = text; };
  const setSubmitting = (value) => {
    submitting = value;
    submit.disabled = value;
    submit.setAttribute("aria-busy", String(value));
    submit.textContent = value ? "Đang đăng nhập…" : "Đăng nhập";
  };
  const validate = () => {
    const invalid = [];
    if (!username.value.trim()) invalid.push(username);
    if (!password.value) invalid.push(password);
    [username, password].forEach((field) => { field.removeAttribute("aria-invalid"); field.removeAttribute("aria-describedby"); });
    invalid.forEach((field) => { field.setAttribute("aria-invalid", "true"); field.setAttribute("aria-describedby", message.id); });
    if (invalid[0]) { invalid[0].focus(); setMessage("Vui lòng nhập đủ thông tin."); return false; }
    return true;
  };

  handleSubmit = async () => {
    if (submitting || !validate()) return;
    setMessage("");
    setSubmitting(true);
    try {
      if (!onSubmit) throw new Error("Đăng nhập hiện chưa khả dụng. Vui lòng thử lại sau.");
      await onSubmit({ username: username.value.trim(), password: password.value }, { signal: scope.signal });
    } catch (error) {
      if (scope.active) setMessage(error instanceof Error ? error.message : "Đăng nhập không thành công.");
    } finally {
      if (scope.active) setSubmitting(false);
    }
  };
  form.destroy = scope.destroy;
  return form;
}
