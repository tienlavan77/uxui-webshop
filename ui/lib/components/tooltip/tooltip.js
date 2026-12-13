import { createElement } from "../../core/dom.js";
import { listen } from "../../core/events.js";
import { createCleanupScope } from "../../core/lifecycle.js";

export function createTooltip({ trigger, content = "", side = "top", delay = 300, hideDelay = 0, disabled = false, className = "" } = {}) {
  const scope = createCleanupScope();
  const id = `tooltip-${Math.random().toString(36).slice(2)}`;
  const root = createElement("span", { className: "relative inline-flex" });
  const triggerElement = typeof trigger === "object" ? trigger : createElement("button", { attributes: { type: "button" }, text: trigger });
  const tooltip = createElement("span", { className: ["pointer-events-none absolute z-30 whitespace-nowrap rounded-md bg-primary px-2 py-1 text-xs text-primary-foreground opacity-0 transition-opacity", side === "bottom" ? "left-1/2 top-full mt-2 -translate-x-1/2" : side === "left" ? "right-full top-1/2 mr-2 -translate-y-1/2" : side === "right" ? "left-full top-1/2 ml-2 -translate-y-1/2" : "bottom-full left-1/2 mb-2 -translate-x-1/2", className].filter(Boolean).join(" "), attributes: { id, role: "tooltip", hidden: true }, ...(Array.isArray(content) ? { children: content } : { text: content }) });
  root.append(triggerElement, tooltip);
  let showTimer; let hideTimer; let visible = false;
  const show = () => { if (disabled) return; clearTimeout(hideTimer); clearTimeout(showTimer); showTimer = setTimeout(() => { visible = true; tooltip.hidden = false; tooltip.classList.add("opacity-100"); tooltip.classList.remove("opacity-0"); triggerElement.setAttribute("aria-describedby", id); }, delay); };
  const hide = () => { clearTimeout(showTimer); clearTimeout(hideTimer); hideTimer = setTimeout(() => { visible = false; tooltip.hidden = true; tooltip.classList.remove("opacity-100"); tooltip.classList.add("opacity-0"); triggerElement.removeAttribute("aria-describedby"); }, hideDelay); };
  const toggle = () => visible ? hide() : show();
  scope.add(listen(triggerElement, "mouseenter", show, { signal: scope.signal }));
  scope.add(listen(triggerElement, "mouseleave", hide, { signal: scope.signal }));
  scope.add(listen(triggerElement, "focus", show, { signal: scope.signal }));
  scope.add(listen(triggerElement, "blur", hide, { signal: scope.signal }));
  scope.add(listen(triggerElement, "keydown", (event) => { if (event.key === "Escape") hide(); }, { signal: scope.signal }));
  scope.add(() => { clearTimeout(showTimer); clearTimeout(hideTimer); });
  return { element: root, show, hide, toggle, destroy: scope.destroy };
}
