import { createIcon } from "../../../shared/icon.js";
/** Reusable summary metric for the admin dashboard. */
import { createCard, createElement } from "@lib";

export function createStatCard({ label, value, change, symbol }) {
  return createCard({ className: "admin-metric p-6", children: [
    createElement("div", { className: "flex items-center justify-between text-muted-foreground", children: [
      createElement("p", { className: "text-sm", text: label }),
      createElement("span", { className: "flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary", children: createIcon(symbol) }),
    ] }),
    createElement("p", { className: "mt-4 text-3xl font-light tracking-tight", text: value }),
    createElement("p", { className: "mt-3 text-xs text-muted-foreground", children: [createElement("span", { className: "font-light text-success", text: change }), " so với tháng trước"] }),
  ] });
}
