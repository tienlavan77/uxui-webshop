import { createElement } from "../../core/dom.js";
import { listen } from "../../core/events.js";
import { createCleanupScope } from "../../core/lifecycle.js";

export function createDialog({ title, description, content, children, className = "", closeOnBackdrop = true, onOpen, onClose } = {}) {
  const scope = createCleanupScope();
  const titleId = `dialog-title-${Math.random().toString(36).slice(2)}`;
  const descriptionId = `dialog-description-${Math.random().toString(36).slice(2)}`;
  const dialog = createElement("dialog", { className: ["w-[calc(100%-2rem)] max-w-lg rounded-lg border border-border bg-card p-0 text-card-foreground shadow-popover backdrop:bg-black/50", className].filter(Boolean).join(" "), attributes: { "aria-labelledby": title ? titleId : null, "aria-describedby": description ? descriptionId : null } });
  const shell = createElement("div", { className: "p-6" });
  if (title) shell.append(createElement("h2", { className: "text-lg font-light", attributes: { id: titleId }, text: title }));
  if (description) shell.append(createElement("p", { className: "mt-2 text-sm text-muted-foreground", attributes: { id: descriptionId }, text: description }));
  if (content) shell.append(content);
  if (children) shell.append(...(Array.isArray(children) ? children : [children]));
  dialog.append(shell);
  let previousFocus;
  const open = () => { previousFocus = document.activeElement; if (!dialog.open) dialog.showModal(); queueMicrotask(() => (dialog.querySelector("button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])") ?? dialog).focus()); onOpen?.(); };
  const close = () => { if (dialog.open) dialog.close(); previousFocus?.focus?.(); onClose?.(); };
  scope.add(listen(dialog, "cancel", (event) => { event.preventDefault(); close(); }, { signal: scope.signal }));
  scope.add(listen(dialog, "click", (event) => { if (closeOnBackdrop && event.target === dialog) close(); }, { signal: scope.signal }));
  dialog.closeDialog = close; dialog.destroy = scope.destroy;
  return { element: dialog, open, close, destroy: scope.destroy };
}

export const createDialogTitle = ({ children = "", className = "" } = {}) => createElement("h2", { className: ["text-lg font-light", className].filter(Boolean).join(" "), text: children });
export const createDialogDescription = ({ children = "", className = "" } = {}) => createElement("p", { className: ["text-sm text-muted-foreground", className].filter(Boolean).join(" "), text: children });
export const createDialogContent = ({ children, className = "" } = {}) => createElement("div", { className: ["mt-4", className].filter(Boolean).join(" "), children });
