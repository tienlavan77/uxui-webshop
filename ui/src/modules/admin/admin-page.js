import { createResourcePage, createProfilePage } from "./components/resource-page.js";
import "./styles/admin.css";
import { createIcon } from "../../shared/icon.js";
/** Admin SPA shell: responsive navigation, header and module view lifecycle. */
import { createButton, createCleanupScope, createElement, listen, setTheme } from "@lib";
import { createBrandLogo } from "../../shared/brand-logo.js";
import { createAdminSearch } from "./components/admin-search.js";
import { createTopbarActions } from "./components/topbar-actions.js";
import { createDashboardPage } from "./dashboard-page.js";

const sections = [
  ["/admin", "Tổng quan", "dashboard"],
  ["/admin/products", "Sản phẩm", "products"],
  ["/admin/orders", "Đơn hàng", "orders"],
  ["/admin/customers", "Tài khoản", "customers"],
  ["/admin/articles", "Bài viết", "articles"],
  ["/admin/settings", "Cài đặt", "settings"],
];

export function createAdminPage({ user, onLogout } = {}) {
  const scope = createCleanupScope();
  const content = createElement("div", { className: "mx-auto w-full max-w-[1500px] p-5 md:p-8", attributes: { id: "admin-content", tabindex: "-1" } });
  const sidebar = createElement("aside", {
    className: "admin-sidebar fixed inset-y-0 left-0 z-30 flex w-56 -translate-x-full flex-col border-r border-border bg-card transition-transform lg:translate-x-0",
    attributes: { id: "admin-sidebar", "aria-label": "Menu quản trị", inert: window.innerWidth < 1024 ? "" : null },
  });
  const scrim = createElement("button", { className: "fixed inset-0 z-20 hidden bg-black/50 lg:hidden", attributes: { type: "button", "aria-label": "Đóng menu" } });
  let collapsed = false;
  const toggleMenu = (open) => {
    sidebar.classList.toggle("-translate-x-full", !open);
    sidebar.toggleAttribute("inert", !open && window.innerWidth < 1024);
    scrim.classList.toggle("hidden", !open);
    menu.setAttribute("aria-expanded", String(window.innerWidth >= 1024 ? !collapsed : open));
  };
  const menu = createButton({ children: [createIcon("menu")], variant: "ghost", size: "icon", ariaLabel: "Mở menu quản trị", onClick: () => {
    if (window.innerWidth >= 1024) {
      collapsed = !collapsed;
      page.classList.toggle("admin-collapsed", collapsed);
      menu.setAttribute("aria-expanded", String(!collapsed));
      menu.setAttribute("aria-label", collapsed ? "Mở rộng sidebar" : "Thu gọn sidebar");
    } else toggleMenu(menu.getAttribute("aria-expanded") !== "true");
  } });
  menu.setAttribute("aria-controls", "admin-sidebar");
  menu.setAttribute("aria-expanded", "false");
  scope.add(menu.destroy);
  scope.add(listen(scrim, "click", () => toggleMenu(false)));
  scope.add(listen(window, "resize", () => toggleMenu(false)));
  scope.add(listen(document, "keydown", (event) => { if (event.key === "Escape") { toggleMenu(false); menu.focus(); } }));

  const links = sections.map(([href, label, icon]) => createElement("a", {
    className: "admin-nav-link flex items-center gap-3 rounded-lg px-4 py-3 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
    attributes: { href, title: label },
    children: [createIcon(icon), createElement("span", { className: "admin-nav-label", text: label })],
  }));
  sidebar.append(
    createElement("div", { className: "admin-brand flex h-14 items-center border-b border-border px-6", children: createBrandLogo({ href: "/admin" }) }),
    createElement("div", { className: "admin-nav-heading px-7 pb-3 pt-7 text-[10px] font-light uppercase tracking-widest text-muted-foreground", text: "Quản lý cửa hàng" }),
    createElement("nav", { className: "space-y-1 px-3", attributes: { "aria-label": "Điều hướng quản trị" }, children: links }),
    createElement("div", { className: "admin-sidebar-footer mt-auto border-t border-border p-6 text-xs text-muted-foreground", text: "Webshop · Giao diện quản trị" }),
  );
  const theme = createButton({ children: [createIcon("moon")], ariaLabel: "Đổi giao diện sáng tối", variant: "ghost", size: "icon", onClick: () => setTheme(document.documentElement.classList.contains("dark") ? "light" : "dark") });
  scope.add(theme.destroy);
  const actions = createTopbarActions({ user, onLogout });
  scope.add(actions.destroy);
  const search = createAdminSearch({ sections });
  scope.add(search.destroy);
  const header = createElement("header", { className: "admin-topbar sticky top-0 z-10 flex h-14 items-center justify-between gap-2 border-b border-border bg-card px-2 sm:px-5 md:px-6", children: [
    createElement("div", { className: "flex min-w-0 items-center gap-2", children: [menu, search.element] }),
    createElement("div", { className: "flex items-center gap-3", children: [theme, createElement("a", { className: "hidden text-sm text-muted-foreground hover:text-foreground xl:block", attributes: { href: "/" }, text: "Xem cửa hàng ↗" }), actions.element] }),
  ] });
  let view;
  const render = () => {
    view?.destroy?.();
    const path = location.pathname.replace(/\/$/, "");
    const section = path === "/admin/profile" ? [path, "Hồ sơ của tôi"] : sections.find(([href]) => href === path);
    links.forEach((link) => {
      const active = link.getAttribute("href") === path;
      link.classList.toggle("bg-primary", active);
      link.classList.toggle("text-primary-foreground", active);
      link.classList.toggle("text-muted-foreground", !active);
      if (active) link.setAttribute("aria-current", "page"); else link.removeAttribute("aria-current");
    });
    document.title = `${section?.[1] ?? "Không tìm thấy"} | Webshop Admin`;
    view = path === "/admin" ? createDashboardPage() : path === "/admin/profile" ? createProfilePage(user) : createResourcePage(path) ?? createElement("section", {
      className: "rounded-lg border border-border bg-card p-8",
      children: [createElement("h1", { className: "text-2xl font-light", text: section?.[1] ?? "Không tìm thấy trang" }), createElement("p", { className: "mt-3 text-muted-foreground", text: section ? "Module này sẽ được triển khai sau khi kết nối API webshop." : "Đường dẫn quản trị không tồn tại." })],
    });
    content.replaceChildren(view);
    toggleMenu(false);
  };
  const page = createElement("section", { className: "admin-app min-h-screen bg-background text-foreground", children: [scrim, sidebar, createElement("div", { className: "admin-workspace lg:pl-56", children: [header, content] })] });
  scope.add(listen(page, "click", (event) => {
    const link = event.target.closest("a");
    if (!link || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || link.target || link.hasAttribute("download")) return;
    const url = new URL(link.href);
    if (url.origin !== location.origin || !(url.pathname === "/admin" || url.pathname.startsWith("/admin/"))) return;
    event.preventDefault();
    history.pushState(null, "", url);
    render();
    content.focus();
  }));
  scope.add(listen(window, "popstate", () => { if (location.pathname === "/admin" || location.pathname.startsWith("/admin/")) render(); }));
  scope.add(() => view?.destroy?.());
  render();
  page.destroy = scope.destroy;
  return page;
}
