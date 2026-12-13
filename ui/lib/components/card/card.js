import { createElement } from "../../core/dom.js";

function contentOptions(children) {
  if (Array.isArray(children)) return { children };
  if (children && typeof children === "object") return { children: [children] };
  return { text: children ?? "" };
}

export function createCard({ children, className = "", as = "div" } = {}) {
  return createElement(as, {
    className: ["rounded-xl border border-border bg-card text-card-foreground shadow-card", className].filter(Boolean).join(" "),
    children,
  });
}

export function createCardHeader({ children, className = "" } = {}) {
  return createElement("div", { className: ["flex flex-col space-y-1.5 p-6", className].filter(Boolean).join(" "), ...contentOptions(children) });
}

export function createCardTitle({ children = "", className = "", level = 3 } = {}) {
  return createElement(`h${Math.min(6, Math.max(1, level))}`, { className: ["text-2xl font-light leading-none tracking-tight", className].filter(Boolean).join(" "), ...contentOptions(children) });
}

export function createCardDescription({ children = "", className = "" } = {}) {
  return createElement("p", { className: ["text-sm text-muted-foreground", className].filter(Boolean).join(" "), ...contentOptions(children) });
}

export function createCardContent({ children, className = "" } = {}) {
  return createElement("div", { className: ["p-6 pt-0", className].filter(Boolean).join(" "), ...contentOptions(children) });
}

export function createCardFooter({ children, className = "" } = {}) {
  return createElement("div", { className: ["flex items-center p-6 pt-0", className].filter(Boolean).join(" "), ...contentOptions(children) });
}
