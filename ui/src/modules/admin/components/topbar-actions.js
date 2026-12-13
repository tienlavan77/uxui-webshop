/** Admin toolbar components: demonstration inbox/notifications, locale and account access. */
import { createButton, createElement, createCleanupScope, listen } from "@lib";
import { createIcon } from "../../../shared/icon.js";
import { createPopover } from "../../../shared/popover.js";

const heading = (title, subtitle) => createElement("div", {
  className: "border-b border-border px-5 py-4",
  children: [createElement("h2", { className: "font-light", text: title }), createElement("p", { className: "mt-1 text-xs text-muted-foreground", text: subtitle })],
});
const iconButton = (icon, label, badge) => createButton({
  variant: "ghost", size: "icon", ariaLabel: label, className: "relative shrink-0",
  children: [createIcon(icon), badge ? createElement("span", {
    className: "absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-light text-primary-foreground",
    text: badge, attributes: { "aria-hidden": "true" },
  }) : null],
});

export function createNotifications() {
  const scope = createCleanupScope();
  const trigger = iconButton("bell", "Thông báo, 3 chưa đọc", "3");
  const list = createElement("div", { className: "divide-y divide-border" });
  const records = [
    ["orders", "Đơn hàng mới #WS-1024", "Một đơn hàng vừa được tạo.", "2 phút trước"],
    ["products", "Sản phẩm sắp hết hàng", "Kiểm tra tồn kho cho Túi Everyday.", "15 phút trước"],
    ["articles", "Bài viết đã cập nhật", "Nội dung mới đã sẵn sàng để xem.", "1 giờ trước"],
  ];
  records.forEach(([icon, title, description, time]) => list.append(createElement("article", {
    className: "flex gap-3 px-5 py-4", children: [
      createElement("span", { className: "flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary", children: createIcon(icon) }),
      createElement("div", { children: [createElement("p", { className: "text-sm font-light", text: title }), createElement("p", { className: "mt-1 text-xs text-muted-foreground", text: description }), createElement("p", { className: "mt-2 text-[11px] text-muted-foreground", text: time })] }),
    ],
  })));
  const read = createButton({ children: "Đánh dấu tất cả đã đọc", variant: "ghost", className: "w-full", onClick: () => {
    trigger.querySelector("span")?.remove();
    trigger.setAttribute("aria-label", "Thông báo, không có chưa đọc");
    read.textContent = "Đã đọc tất cả";
    read.disabled = true;
  } });
  scope.add(read.destroy);
  const popover = createPopover({ trigger, label: "Thông báo", content: [heading("Thông báo", "3 cập nhật · Dữ liệu minh họa"), list, read] });
  scope.add(popover.destroy);
  return { element: popover.element, destroy: scope.destroy };
}

export function createInbox() {
  const scope = createCleanupScope();
  const messages = [
    ["MA", "Minh Anh", "Mình muốn hỏi về thời gian giao hàng.", "5 phút"],
    ["HN", "Hoàng Nam", "Bạn kiểm tra giúp mình đơn hàng nhé.", "20 phút"],
  ];
  const detail = createElement("p", { className: "border-t border-border px-5 py-4 text-sm", attributes: { hidden: "", role: "status" } });
  const buttons = messages.map(([initials, name, text, time]) => {
    const button = createButton({ variant: "ghost", className: "h-auto w-full justify-start whitespace-normal rounded-none px-5 py-4 text-left", children: [
      createElement("span", { className: "flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-info/10 text-xs text-info", text: initials }),
      createElement("span", { className: "min-w-0 flex-1", children: [
        createElement("span", { className: "flex items-center justify-between gap-3 text-sm", children: [name, createElement("span", { className: "text-[10px] font-light text-muted-foreground", text: time })] }),
        createElement("span", { className: "mt-1 block truncate text-xs font-light text-muted-foreground", text }),
      ] }),
    ], onClick: () => { detail.hidden = false; detail.textContent = `${name}: ${text}`; } });
    scope.add(button.destroy);
    return button;
  });
  const popover = createPopover({ trigger: iconButton("mail", "Tin nhắn", "2"), label: "Hộp thư", content: [heading("Hộp thư", "Tin nhắn minh họa · Chưa kết nối API"), ...buttons, detail] });
  scope.add(popover.destroy);
  return { element: popover.element, destroy: scope.destroy };
}

export function createLanguagePicker() {
  const scope = createCleanupScope();
  let preference = "vi";
  try { preference = window.localStorage.getItem("webshop-language") === "en" ? "en" : "vi"; } catch { /* Storage is optional. */ }
  const select = createElement("select", { className: "w-full rounded-md border border-input bg-background px-3 py-2 text-sm", attributes: { id: "admin-language" }, children: [
    createElement("option", { text: "Tiếng Việt", attributes: { value: "vi" } }),
    createElement("option", { text: "English", attributes: { value: "en" } }),
  ] });
  select.value = preference;
  const trigger = iconButton("globe", `Ngôn ngữ: ${preference === "vi" ? "Tiếng Việt" : "English"}`);
  scope.add(listen(select, "change", () => {
    try { window.localStorage.setItem("webshop-language", select.value); } catch { /* Keep the selection for this visit. */ }
    trigger.setAttribute("aria-label", `Ngôn ngữ: ${select.value === "vi" ? "Tiếng Việt" : "English"}`);
  }));
  const popover = createPopover({ trigger, label: "Ngôn ngữ", content: [heading("Ngôn ngữ", "Tùy chọn hiển thị"), createElement("div", { className: "space-y-3 p-5", children: [
    createElement("label", { className: "text-sm", attributes: { for: "admin-language" }, text: "Ngôn ngữ ưu tiên" }), select,
    createElement("p", { className: "text-xs text-muted-foreground", text: "Lưu tùy chọn. Bản dịch tiếng Anh toàn bộ giao diện sẽ được bổ sung sau." }),
  ] })] });
  scope.add(popover.destroy);
  return { element: popover.element, destroy: scope.destroy };
}

export function createProfileMenu({ user, onLogout } = {}) {
  const trigger = iconButton("user", "Tài khoản người dùng");
  const popover = createPopover({ trigger, label: "Hồ sơ người dùng", content: [
    heading("Tài khoản", user ? (user.username ?? user.user?.username ?? "Đã đăng nhập") : "Bạn chưa đăng nhập"),
    createElement("div", { className: "space-y-1 p-3", children: [
      createElement("a", { className: "flex items-center gap-3 rounded-md px-3 py-3 text-sm hover:bg-muted", attributes: { href: user ? "/admin/profile" : "/login?next=%2Fadmin" }, children: [createIcon("user"), user ? "Hồ sơ của tôi" : "Đăng nhập để xem hồ sơ"] }),
      createElement("a", { className: "flex items-center gap-3 rounded-md px-3 py-3 text-sm hover:bg-muted", attributes: { href: "/admin/settings" }, children: [createIcon("settings"), "Cài đặt"] }),
    ] }),
    createElement("p", { className: "border-t border-border px-5 py-3 text-xs text-muted-foreground", text: "Thông tin hồ sơ sẽ lấy từ phiên đăng nhập." }),
  ] });
  if (user && onLogout) {
    const status = createElement("p", { className: "px-5 text-xs text-destructive", attributes: { role: "alert" } });
    const logout = createButton({ children: "Đăng xuất", variant: "ghost", className: "w-full", onClick: async () => {
      logout.disabled = true;
      try { await onLogout(); } catch (error) { status.textContent = error.message; logout.disabled = false; }
    } });
    popover.element.querySelector("section").append(status, logout);
    const destroy = popover.destroy;
    popover.destroy = () => { logout.destroy(); destroy(); };
  }
  return popover;
}

export function createTopbarActions(options = {}) {
  const parts = [createNotifications(), createInbox(), createLanguagePicker(), createProfileMenu(options)];
  return {
    element: createElement("div", { className: "flex items-center gap-1 sm:gap-2", children: parts.map((part) => part.element) }),
    destroy: () => parts.forEach((part) => part.destroy()),
  };
}
