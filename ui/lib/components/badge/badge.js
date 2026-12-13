import { createElement } from "../../core/dom.js";

const variants = {
  default: "bg-primary text-primary-foreground",
  secondary: "bg-secondary text-secondary-foreground",
  outline: "border border-border text-foreground",
  destructive: "bg-destructive text-destructive-foreground",
  success: "bg-success text-success-foreground",
  warning: "bg-warning text-warning-foreground",
  info: "bg-info text-info-foreground",
};

export function createBadge({ children = "Badge", variant = "default", className = "", role } = {}) {
  return createElement("span", {
    className: [
      "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-light transition-colors",
      variants[variant] ?? variants.default,
      className,
    ].filter(Boolean).join(" "),
    attributes: { role },
    ...(Array.isArray(children) ? { children } : { text: children }),
  });
}
