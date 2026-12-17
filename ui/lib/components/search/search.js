import { createElement } from "../../core/dom.js";
import { listen } from "../../core/events.js";
import { createCleanupScope } from "../../core/lifecycle.js";

function searchIcon() {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  for (const [name, value] of Object.entries({ viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": "1.6", "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true", class: "h-4 w-4" })) svg.setAttribute(name, value);
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", "M21 21l-5-5 M18 10a8 8 0 1 0-16 0 8 8 0 0 0 16 0");
  svg.append(path);
  return svg;
}

export function createSearch({ id, ariaLabel = "Tìm kiếm", placeholder = "Tìm kiếm…", value = "", className = "", onSearch } = {}) {
  const scope = createCleanupScope();
  const input = createElement("input", { className: ["h-8 w-44 rounded-md border border-input bg-background px-3 pr-9 text-sm text-foreground outline-none placeholder:text-muted-foreground", className].filter(Boolean).join(" "), attributes: { id, type: "search", placeholder, "aria-label": ariaLabel }, properties: { value } });
  const button = createElement("button", { className: "absolute right-1 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md border-0 bg-transparent p-0 text-muted-foreground hover:bg-accent hover:text-foreground", attributes: { type: "button", "aria-label": ariaLabel, title: ariaLabel }, children: [searchIcon()] });
  const submit = () => onSearch?.(input.value.trim(), input);
  scope.add(listen(button, "click", submit, { signal: scope.signal }));
  scope.add(listen(input, "keydown", (event) => { if (event.key === "Enter") { event.preventDefault(); submit(); } }, { signal: scope.signal }));
  const element = createElement("div", { className: "relative", children: [input, button] });
  return { element, input, button, getValue: () => input.value, setValue: (next) => { input.value = next ?? ""; }, destroy: scope.destroy };
}
