/** Browser History router: owns page cleanup and cancellation of stale route requests. */
import { createCleanupScope, listen, createElement } from "@lib";
import { createLoginPage, createRegisterPage, createForgotPasswordPage } from "../modules/auth/index.js";
import { createAdminPage } from "../modules/admin/index.js";
import { auth, safeNext } from "../services/auth.js";

export function createRouter(mount) {
  const scope = createCleanupScope();
  let page;
  let pending;
  const navigate = (path, replace = false) => {
    history[replace ? "replaceState" : "pushState"](null, "", path);
    void render();
  };
  const render = async () => {
    pending?.abort();
    pending = new AbortController();
    const signal = pending.signal;
    page?.destroy?.();
    page = undefined;
    const path = location.pathname;
    const admin = path === "/admin" || path.startsWith("/admin/");
    if (path === "/login" || admin) {
      let user = null;
      try { user = await auth.session({ signal }); }
      catch {
        if (signal.aborted) return;
        // Any unverifiable session must remain outside the admin application.
      }
      if (signal.aborted) return;
      if (admin && !user) { navigate(`/login?next=${encodeURIComponent(path + location.search)}`, true); return; }
      if (path === "/login" && user) { navigate(safeNext(new URLSearchParams(location.search).get("next")), true); return; }
      if (admin) { page = createAdminPage({ user, onLogout: async () => { await auth.logout(); navigate("/login", true); } }); }
      else {
        document.title = "Đăng nhập | Webshop";
        page = createLoginPage({ onLogin: async (credentials, options) => {
          await auth.login(credentials, options);
          if (!options.signal.aborted) navigate(safeNext(new URLSearchParams(location.search).get("next")), true);
        } });
      }
    } else if (path === "/register") {
      document.title = "Đăng ký | Webshop";
      page = createRegisterPage({ onRegister: auth.register });
    } else if (path === "/forgot-password") {
      document.title = "Quên mật khẩu | Webshop";
      page = createForgotPasswordPage();
    } else {
      document.title = "Webshop";
      page = createElement("section", { className: "flex min-h-screen items-center justify-center gap-6", children: [
        createElement("a", { attributes: { href: "/login" }, text: "Đăng nhập" }),
        createElement("a", { attributes: { href: "/admin" }, text: "Quản trị" }),
      ] });
    }
    mount.replaceChildren(page);
  };
  scope.add(listen(document, "click", (event) => {
    const link = event.target.closest?.("a");
    if (!link || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || link.target || link.hasAttribute("download")) return;
    const url = new URL(link.href);
    if (url.origin !== location.origin || url.hash) return;
    if (!["/", "/login", "/register", "/forgot-password"].includes(url.pathname) && url.pathname !== "/admin" && !url.pathname.startsWith("/admin/")) return;
    event.preventDefault(); navigate(url.pathname + url.search);
  }));
  scope.add(listen(window, "popstate", () => void render()));
  scope.add(() => { pending?.abort(); page?.destroy?.(); });
  void render();
  return { destroy: scope.destroy };
}
