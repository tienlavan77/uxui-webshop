import { createElement } from "../../core/dom.js";
import { listen } from "../../core/events.js";
import { createCleanupScope } from "../../core/lifecycle.js";

export function createInput(options = {}) {
  const {
    type = "text",
    id,
    name,
    value,
    placeholder,
    disabled = false,
    required = false,
    readOnly = false,
    autocomplete,
    label,
    ariaLabel,
    describedBy,
    invalid = false,
    errorMessage,
    className = "",
    onInput,
    onChange,
  } = options;

  const scope = createCleanupScope();
  const element = createElement("input", {
    className: [
      "flex h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50",
      invalid ? "border-destructive" : "",
      className,
    ].filter(Boolean).join(" "),
    attributes: {
      type,
      id,
      name,
      placeholder,
      disabled,
      required,
      readonly: readOnly,
      autocomplete,
      "aria-label": ariaLabel ?? label,
      "aria-describedby": describedBy,
      "aria-invalid": invalid ? "true" : null,
      title: invalid && errorMessage ? errorMessage : null,
    },
    properties: { value: value ?? "" },
  });

  if (typeof onInput === "function") scope.add(listen(element, "input", onInput, { signal: scope.signal }));
  if (typeof onChange === "function") scope.add(listen(element, "change", onChange, { signal: scope.signal }));
  element.destroy = scope.destroy;
  return element;
}
