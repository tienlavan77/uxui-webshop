import { createElement } from "../../core/dom.js";
import { listen } from "../../core/events.js";
import { createCleanupScope } from "../../core/lifecycle.js";

export function createToast({ title, description, variant = "default", duration = 5000, dismissible = true, onDismiss } = {}) {
  const scope = createCleanupScope();
  const assertive = variant === "destructive";
  const toast = createElement("article", { className: ["pointer-events-auto w-full max-w-sm rounded-lg border border-border bg-card p-4 text-card-foreground shadow-popover", variant === "success" ? "border-success" : variant === "warning" ? "border-warning" : variant === "destructive" ? "border-destructive" : ""].filter(Boolean).join(" "), attributes: { role: assertive ? "alert" : "status", "aria-live": assertive ? "assertive" : "polite" } });
  const content = createElement("div", { className: "pr-6" });
  if (title) content.append(createElement("h3", { className: "font-light", text: title }));
  if (description) content.append(createElement("p", { className: "mt-1 text-sm text-muted-foreground", text: description }));
  toast.append(content);
  let dismissed = false; let timer;
  const dismiss = () => { if (dismissed) return; dismissed = true; clearTimeout(timer); toast.remove?.(); onDismiss?.(); };
  if (dismissible) { const close = createElement("button", { className: "absolute right-2 top-2 rounded p-1 text-muted-foreground hover:bg-accent", attributes: { type: "button", "aria-label": "Dismiss notification" }, text: "×" }); toast.classList.add("relative"); toast.append(close); scope.add(listen(close, "click", dismiss, { signal: scope.signal })); }
  if (duration > 0) timer = setTimeout(dismiss, duration);
  scope.add(() => clearTimeout(timer));
  return { element: toast, dismiss, destroy: () => { dismiss(); scope.destroy(); } };
}

export function createToastManager({ container, position = "bottom-right", maxVisible = 5 } = {}) {
  const owned = !container;
  const host = container ?? createElement("div");
  if (owned) { host.className = `fixed z-50 flex gap-3 p-4 ${position.includes("top") ? "top-0" : "bottom-0"} ${position.includes("left") ? "left-0 flex-col" : position.includes("center") ? "left-1/2 -translate-x-1/2 flex-col" : "right-0 flex-col"}`; document.body?.append(host); }
  const active = new Map(); const queue = [];
  const pump = () => { while (active.size < maxVisible && queue.length) { const { id, options } = queue.shift(); const toast = createToast({ ...options, onDismiss: () => { active.delete(id); options.onDismiss?.(); pump(); } }); active.set(id, toast); host.append(toast.element); } };
  const show = (options = {}) => { const id = `toast-${Math.random().toString(36).slice(2)}`; queue.push({ id, options }); pump(); return id; };
  const dismiss = (id) => { active.get(id)?.dismiss(); const index = queue.findIndex((item) => item.id === id); if (index >= 0) queue.splice(index, 1); pump(); };
  const dismissAll = () => { [...active.values()].forEach((toast) => toast.dismiss()); queue.length = 0; };
  const destroy = () => { dismissAll(); if (owned) host.remove?.(); };
  return { element: host, show, dismiss, dismissAll, destroy };
}
