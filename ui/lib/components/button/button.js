import { createElement } from "../../core/dom.js";
import { listen } from "../../core/events.js";
import { createCleanupScope } from "../../core/lifecycle.js";

const variants = {
  default: "bg-primary text-primary-foreground hover:bg-[var(--primary-hover)]",
  secondary: "bg-secondary text-secondary-foreground hover:bg-accent",
  outline: "border border-border bg-background hover:border-primary hover:bg-accent",
  ghost: "hover:bg-accent hover:text-accent-foreground",
  destructive: "bg-destructive text-destructive-foreground hover:opacity-90",
  link: "text-primary underline-offset-4 hover:underline",
};

const sizes = {
  sm: "h-8 rounded-md px-3 text-xs",
  default: "h-10 rounded-md px-4 py-2 text-sm",
  lg: "h-11 rounded-md px-8",
  icon: "h-10 w-10 rounded-md",
};

function contentOptions(children) {
  return Array.isArray(children) ? { children } : { text: children ?? "Button" };
}

export function createButton(options = {}) {
  const {
    children = "Button",
    variant = "default",
    size = "default",
    type = "button",
    disabled = false,
    loading = false,
    loadingLabel = "Loading…",
    className = "",
    onClick,
    ariaLabel,
  } = options;

  const scope = createCleanupScope();
  const element = createElement("button", {
    className: [
      "inline-flex items-center justify-center gap-2 whitespace-nowrap font-light transition-colors disabled:pointer-events-none disabled:opacity-50",
      variants[variant] ?? variants.default,
      sizes[size] ?? sizes.default,
      className,
    ].filter(Boolean).join(" "),
    attributes: {
      type,
      disabled: disabled || loading,
      "aria-busy": loading ? "true" : null,
      "aria-label": ariaLabel,
    },
    ...contentOptions(loading ? loadingLabel : children),
  });

  if (typeof onClick === "function") {
    scope.add(listen(element, "click", onClick, { signal: scope.signal }));
  }
  element.destroy = scope.destroy;
  return element;
}
