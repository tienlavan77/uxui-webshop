/** Login page composes the reusable authentication layout and login form. */
import { createLoginForm } from "./components/login-form.js";
import { createAuthLayout, createAuthFooter } from "./components/auth-layout.js";

export function createLoginPage({ onLogin } = {}) {
  return createAuthLayout({ title: "Đăng nhập", description: "Đăng nhập để tiếp tục mua sắm.",
    form: createLoginForm({ onSubmit: onLogin }),
    footer: createAuthFooter({ text: "Chưa có tài khoản?", href: "/register", label: "Đăng ký" }),
  });
}
