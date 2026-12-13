/** Password recovery UI; never claims an email was sent without backend support. */
import { createAccountForm } from "./components/account-form.js";
import { createAuthLayout, createAuthFooter } from "./components/auth-layout.js";

export function createForgotPasswordPage({ onRecover } = {}) {
  return createAuthLayout({ title: "Quên mật khẩu", description: "Nhập email của bạn để yêu cầu khôi phục mật khẩu.",
    form: createAccountForm({ fields: [{ name: "email", type: "email", label: "Email", autocomplete: "email" }], submitLabel: "Gửi yêu cầu", successMessage: "Nếu email hợp lệ, hướng dẫn khôi phục sẽ được gửi đến bạn.",
      onSubmit: onRecover ?? (async () => { throw new Error("Khôi phục mật khẩu hiện chưa khả dụng. Vui lòng liên hệ quản trị viên."); }),
    }), footer: createAuthFooter({ text: "Nhớ mật khẩu?", href: "/login", label: "Quay lại đăng nhập" }),
  });
}
