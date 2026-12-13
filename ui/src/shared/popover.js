/** Accessible disclosure panel shared by toolbar controls; owns dismissal and cleanup. */
import { createElement, createCleanupScope, listen } from "@lib";

let sequence = 0;
export function createPopover({ trigger, content, label }) {
  const scope = createCleanupScope();
  const id = `popover-${++sequence}`;
  const panel = createElement("section", {
    className: "admin-popover absolute right-0 top-full z-40 mt-3 overflow-hidden rounded-lg border border-border bg-card text-card-foreground shadow-card",
    attributes: { id, "aria-label": label, hidden: "" }, children: content,
  });
  trigger.setAttribute("aria-expanded", "false");
  trigger.setAttribute("aria-controls", id);
  const root = createElement("div", { className: "relative", children: [trigger, panel] });
  const close = () => { panel.hidden = true; trigger.setAttribute("aria-expanded", "false"); };
  scope.add(listen(trigger, "click", () => {
    const open = panel.hidden;
    if (open) document.dispatchEvent(new CustomEvent("webshop:popover-open", { detail: id }));
    panel.hidden = !open;
    trigger.setAttribute("aria-expanded", String(open));
  }));
  scope.add(listen(document, "webshop:popover-open", (event) => { if (event.detail !== id) close(); }));
  scope.add(listen(document, "click", (event) => { if (!root.contains(event.target)) close(); }));
  scope.add(listen(root, "focusout", (event) => { if (!root.contains(event.relatedTarget)) close(); }));
  scope.add(listen(root, "keydown", (event) => {
    if (event.key === "Escape" && !panel.hidden) { event.stopPropagation(); close(); trigger.focus(); }
  }));
  scope.add(trigger.destroy);
  return { element: root, close, destroy: scope.destroy };
}
