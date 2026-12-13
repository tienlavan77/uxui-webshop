import { createElement } from "../../core/dom.js";
import { listen } from "../../core/events.js";
import { createCleanupScope } from "../../core/lifecycle.js";

export function createSelect({ id, name, label, options = [], value, placeholder, disabled = false, required = false, invalid = false, describedBy, className = "", onChange } = {}) {
  const scope = createCleanupScope();
  const select = createElement("select", { className: ["flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", invalid ? "border-destructive" : "", className].filter(Boolean).join(" "), attributes: { id, name, disabled, required, "aria-label": label, "aria-describedby": describedBy, "aria-invalid": invalid ? "true" : null } });
  if (placeholder) select.append(createElement("option", { attributes: { value: "", disabled: true }, text: placeholder }));
  for (const option of options) select.append(createElement("option", { attributes: { value: option.value, disabled: !!option.disabled }, properties: { selected: option.value === value }, text: option.label }));
  if (value !== undefined) select.value = value;
  if (typeof onChange === "function") scope.add(listen(select, "change", onChange, { signal: scope.signal }));
  select.destroy = scope.destroy;
  return select;
}
