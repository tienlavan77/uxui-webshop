import { createResourcePage, createProfilePage } from "./components/resource-page.js";
import "./styles/admin.css";
import { createIcon } from "../../shared/icon.js";
/** Admin SPA shell: responsive navigation, header and module view lifecycle. */
import { createButton, createCleanupScope, createElement, createSearch, getResolvedTheme, listen, setTheme } from "@lib";
import { createBrandLogo } from "../../shared/brand-logo.js";
import { createTopbarActions } from "./components/topbar-actions.js";
import { createDashboardPage } from "./dashboard-page.js";

const sections = [
  { href: "/admin", label: "Tổng quan", icon: "dashboard" },
  { title: "CMS", items: [["/admin/articles", "Bài viết", "articles"], ["/admin/pages", "Trang", "page"], ["/admin/landing-pages", "Trang landing", "landing"], ["/admin/media", "Media", "media"], ["/admin/categories", "Danh mục", "category"], ["/admin/tags", "Tag", "tag"], ["/admin/comments", "Bình luận", "comments"]] },
  { title: "Cửa hàng", items: [["/admin/store/settings", "Cấu hình", "settings"], ["/admin/store/vat", "VAT", "vat"], ["/admin/store/shipping", "Giao nhận", "truck"], ["/admin/store/payments", "Phương thức thanh toán", "payment"]] },
  { title: "Sản phẩm", items: [["/admin/products", "Danh sách", "products"], ["/admin/attributes", "Thuộc tính", "attributes"], ["/admin/product-categories", "Danh mục", "category"], ["/admin/product-tags", "Tag", "tag"], ["/admin/reviews", "Đánh giá", "review"]] },
  { title: "Đơn hàng", items: [["/admin/orders", "Danh sách", "orders"], ["/admin/coupons", "Coupons", "coupon"]] },
  { title: "Người dùng", items: [["/admin/customers", "Danh sách", "customers"], ["/admin/customers/new", "Thêm mới", "userAdd"]] },
  { title: "Cấu hình", items: [["/admin/settings/status", "Status", "status"], ["/admin/settings/template", "Template", "template"], ["/admin/settings", "Setting", "settings"]] },
];

export function createAdminPage({ user, onLogout } = {}) {
  const scope = createCleanupScope();
  const content = createElement("div", { className: "mx-auto w-full max-w-[1500px] p-5 md:p-8", attributes: { id: "admin-content", tabindex: "-1" } });
  const sidebar = createElement("aside", {
    className: "admin-sidebar fixed inset-y-0 left-0 z-30 flex w-52 -translate-x-full flex-col border-r border-border bg-card transition-transform lg:translate-x-0",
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

  const links = [];
  const navChildren = [];
  const createLink = ([href, label, icon]) => {
    const link = createElement("a", { className: "admin-nav-link flex items-center gap-2 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground", attributes: { href, title: label }, children: [createIcon(icon), createElement("span", { className: "admin-nav-label", text: label })] });
    links.push(link); return link;
  };
  navChildren.push(createLink([sections[0].href, sections[0].label, sections[0].icon]));
  sections.slice(1).forEach((group) => {
    navChildren.push(createElement("div", { className: "admin-nav-heading px-3 pb-2 pt-4 text-[10px] font-light uppercase tracking-widest text-muted-foreground", text: group.title }));
    group.items.forEach((item) => navChildren.push(createLink(item)));
  });
  sidebar.append(
    createElement("nav", { className: "space-y-1 px-3 pt-4", attributes: { "aria-label": "Điều hướng quản trị" }, children: navChildren }),
    createElement("div", { className: "admin-sidebar-footer mt-auto border-t border-border p-4 text-xs text-muted-foreground", text: "Webshop · Giao diện quản trị" }),
  );
  let themeIcon = createIcon(getResolvedTheme() === "dark" ? "sun" : "moon");
  const theme = createButton({ children: [themeIcon], ariaLabel: "Đổi giao diện sáng tối", title: "Đổi giao diện sáng tối", variant: "ghost", size: "icon", onClick: () => setTheme(getResolvedTheme() === "dark" ? "light" : "dark") });
  scope.add(listen(document, "native-shadcn:theme-change", (event) => {
    const next = createIcon(event.detail?.resolvedTheme === "dark" ? "sun" : "moon");
    themeIcon.replaceWith(next);
    themeIcon = next;
  }));
  scope.add(theme.destroy);
  const actions = createTopbarActions({ user, onLogout });
  scope.add(actions.destroy);
  const headerTitle = createElement("div", { className: "admin-header-title min-w-0 truncate text-sm font-medium text-foreground sm:text-base", text: "Tổng quan" });
  const headerSearch = createSearch({ id: "admin-header-search", ariaLabel: "Tìm trang quản trị", placeholder: "Tìm trang…", className: "admin-header-search hidden w-44 md:block", onSearch: (value) => {
    const query = value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").toLowerCase();
    if (!query) return;
    const match = sections.flatMap((section) => section.items ? section.items.map(([href, label]) => [href, label]) : [[section.href, section.label]])
      .find(([, label]) => label.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").toLowerCase().includes(query));
    if (match) { history.pushState(null, "", match[0]); render(); content.focus(); }
  } });
  scope.add(headerSearch.destroy);
  const header = createElement("header", { className: "admin-topbar fixed inset-x-0 top-0 z-40 flex h-14 items-center justify-between gap-2 border-b border-border bg-card px-2 sm:px-5 md:px-6", children: [
    createElement("div", { className: "flex min-w-0 items-center gap-2 sm:gap-3", children: [createBrandLogo({ href: "/admin", className: "admin-header-logo hidden sm:flex" }), menu, headerTitle] }),
    createElement("div", { className: "flex min-w-0 items-center gap-2 sm:gap-3", children: [headerSearch.element, theme, createElement("a", { className: "hidden text-sm text-muted-foreground hover:text-foreground xl:block", attributes: { href: "/" }, text: "Xem cửa hàng ↗" }), actions.element] }),
  ] });
  let view;
  const pageTitle = (path) => {
    if (path === "/admin/profile") return "Hồ sơ của tôi";
    const exact = links.find((link) => link.getAttribute("href") === path);
    if (exact) return exact.textContent;
    if (path.startsWith("/admin/articles")) return "Bài viết";
    if (path.startsWith("/admin/pages")) return "Trang";
    if (path.startsWith("/admin/attributes")) return "Thuộc tính";
    return path === "/admin" ? "Tổng quan" : "Quản trị";
  };
  const render = () => {
    view?.destroy?.();
    const path = location.pathname.replace(/\/$/, "");
    const section = path === "/admin/profile" ? [path, "Hồ sơ của tôi"] : links.map((link) => [link.getAttribute("href"), link.textContent]).find(([href]) => href === path || (href === "/admin/attributes" && path.startsWith("/admin/attributes/")));
    links.forEach((link) => {
      const href = link.getAttribute("href");
      const active = href === path || (href === "/admin/attributes" && path.startsWith("/admin/attributes/"));
      link.classList.toggle("bg-primary", active);
      link.classList.toggle("text-primary-foreground", active);
      link.classList.toggle("text-muted-foreground", !active);
      if (active) link.setAttribute("aria-current", "page"); else link.removeAttribute("aria-current");
    });
    const currentTitle = pageTitle(path);
    headerTitle.textContent = currentTitle;
    document.title = `${currentTitle} | Webshop Admin`;
    view = path === "/admin" ? createDashboardPage() : path === "/admin/profile" ? createProfilePage(user) : createResourcePage(path) ?? createElement("section", {
      className: "space-y-5",
      children: [
        createElement("div", { className: "space-y-1", children: [
          createElement("h1", { className: "text-2xl font-medium", text: section?.[1] ?? "Không tìm thấy trang" }),
        ] }),
        createElement("div", { className: "rounded-md border border-border bg-card p-8", children: [createElement("p", { className: "text-muted-foreground", text: section ? "Module này sẽ được triển khai sau khi kết nối API webshop." : "Đường dẫn quản trị không tồn tại." })] }),
      ],
    });
    const heading = view.querySelector("h1");
    if (heading) {
      heading.className = "truncate text-sm font-medium sm:text-base";
      headerTitle.replaceChildren(heading);
      document.title = `${heading.textContent} | Webshop Admin`;
    }
    content.replaceChildren(view);
    toggleMenu(false);
  };
  const page = createElement("section", { className: "admin-app min-h-screen bg-background pt-14 text-foreground", children: [scrim, sidebar, createElement("div", { className: "admin-workspace lg:pl-52", children: [header, content] })] });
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
