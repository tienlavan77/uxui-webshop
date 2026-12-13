/**
 * Shared Webshop brand mark used by public and authenticated screens.
 * The component is presentation-only and has no application dependencies.
 */
import { createElement } from "@lib";

/** Create the accessible Webshop logo link. */
export function createBrandLogo({ href = "/", className = "" } = {}) {
  return createElement("a", {
    className: `flex items-center gap-2 text-xl font-light tracking-tight ${className}`,
    attributes: { href, "aria-label": "Webshop - Trang chủ" },
    children: [
      createElement("span", {
        className: "inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-sm font-light text-primary-foreground",
        text: "W",
        attributes: { "aria-hidden": "true" },
      }),
      createElement("span", { text: "Webshop" }),
    ],
  });
}
