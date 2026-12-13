/** Shared authentication page shell: half-width logo, theme switch and home link. */
import { createButton, createElement, getResolvedTheme, setTheme } from "@lib";
import { createBrandLogo } from "../../../shared/brand-logo.js";

export function createAuthLayout({ title, description, form, footer }) {
  const toggle = createButton({ variant: "outline", size: "sm", children: "Sáng / tối", ariaLabel: "Đổi giao diện sáng tối", onClick: () => setTheme(getResolvedTheme() === "dark" ? "light" : "dark") });
  const card = createElement("div", { className: "w-full rounded-[6px] border border-border bg-card p-6 sm:p-8", children: [
    createElement("div", { className: "mb-6 text-center", children: [createElement("h1", { className: "text-2xl font-light", text: title }), createElement("p", { className: "mt-2 text-sm text-muted-foreground", text: description })] }),
    form, footer,
  ] });
  const page = createElement("section", { className: "relative flex min-h-screen items-center justify-center bg-background px-4 py-20", children: [
    createElement("div", { className: "absolute right-4 top-4", children: toggle }),
    createElement("div", { className: "flex w-full max-w-md flex-col items-center gap-6", children: [
      createBrandLogo({ className: "w-1/2 justify-center" }), card,
      createElement("a", { className: "text-sm text-muted-foreground hover:text-foreground", attributes: { href: "/" }, text: "← Trở về trang chủ" }),
    ] }),
  ] });
  page.destroy = () => { form.destroy?.(); toggle.destroy(); };
  return page;
}

export function createAuthFooter({ text, href, label }) {
  return createElement("p", { className: "mt-6 text-center text-sm text-muted-foreground", children: [text, " ", createElement("a", { className: "text-primary hover:underline", attributes: { href }, text: label })] });
}
