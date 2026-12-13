import { createElement } from "../../core/dom.js";
import { listen } from "../../core/events.js";
import { createCleanupScope } from "../../core/lifecycle.js";

export function createDropdown({ trigger = "Menu", items = [], className = "" } = {}) {
  const scope = createCleanupScope();
  const root = createElement("div", { className: ["relative inline-block", className].filter(Boolean).join(" ") });
  const triggerElement = typeof trigger === "object" ? trigger : createElement("button", { className: "inline-flex items-center rounded-md border border-border px-3 py-2 text-sm hover:bg-accent", attributes: { type: "button" }, text: trigger });
  triggerElement.setAttribute("aria-haspopup", "menu"); triggerElement.setAttribute("aria-expanded", "false");
  const menu = createElement("div", { className: "absolute right-0 z-20 mt-2 hidden min-w-40 rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-popover", attributes: { role: "menu", tabindex: "-1" } });
  const entries = items.map((item) => { const button = createElement("button", { className: ["flex w-full items-center rounded-sm px-2 py-1.5 text-left text-sm hover:bg-accent", item.destructive ? "text-destructive" : "", item.disabled ? "pointer-events-none opacity-50" : ""].filter(Boolean).join(" "), attributes: { type: "button", role: "menuitem", disabled: !!item.disabled }, text: item.label }); if (!item.disabled) scope.add(listen(button, "click", () => { item.onSelect?.(item); close(); }, { signal: scope.signal })); menu.append(button); return button; });
  root.append(triggerElement, menu);
  let openState = false;
  const focusable = () => entries.filter((entry) => !entry.disabled);
  const open = () => { openState = true; menu.classList.remove("hidden"); triggerElement.setAttribute("aria-expanded", "true"); focusable()[0]?.focus(); };
  const close = () => { openState = false; menu.classList.add("hidden"); triggerElement.setAttribute("aria-expanded", "false"); };
  const toggle = () => openState ? close() : open();
  scope.add(listen(triggerElement, "click", toggle, { signal: scope.signal }));
  scope.add(listen(document, "click", (event) => { if (openState && !root.contains(event.target)) close(); }, { signal: scope.signal }));
  scope.add(listen(document, "keydown", (event) => { if (!openState) return; if (event.key === "Escape") { close(); triggerElement.focus(); } if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) { event.preventDefault(); const list = focusable(); const index = list.indexOf(document.activeElement); const next = event.key === "Home" ? 0 : event.key === "End" ? list.length - 1 : (index + (event.key === "ArrowDown" ? 1 : -1) + list.length) % list.length; list[next]?.focus(); } }, { signal: scope.signal }));
  return { element: root, open, close, toggle, destroy: scope.destroy };
}
