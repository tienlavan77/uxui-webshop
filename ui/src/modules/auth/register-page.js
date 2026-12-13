/** Account registration page using the documented webshop registration fields. */
import { createAccountForm } from "./components/account-form.js";
import { createAuthLayout, createAuthFooter } from "./components/auth-layout.js";

export function createRegisterPage({ onRegister }) {
  return createAuthLayout({ title: "Tạo tài khoản", description: "Đăng ký để bắt đầu mua sắm cùng Webshop.",
    form: createAccountForm({ onSubmit: onRegister, submitLabel: "Đăng ký", successMessage: "Tạo tài khoản thành công. Bạn có thể đăng nhập.", fields: [
      { name: "username", label: "Tài khoản", autocomplete: "username" },
      { name: "email", label: "Email", type: "email", autocomplete: "email" },
      { name: "password", label: "Mật khẩu", type: "password", autocomplete: "new-password" },
      { name: "confirm_password", label: "Xác nhận mật khẩu", type: "password", autocomplete: "new-password" },
    ] }), footer: createAuthFooter({ text: "Đã có tài khoản?", href: "/login", label: "Đăng nhập" }),
  });
}
