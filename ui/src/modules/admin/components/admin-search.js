/** Search existing admin routes locally; no upstream requests or business data search. */
import { createElement, createInput, createCleanupScope, listen } from "@lib";
import { createIcon } from "../../../shared/icon.js";

export function createAdminSearch({ sections }) {
  const scope = createCleanupScope();
  const input = createInput({ type: "search", ariaLabel: "Tìm mục quản trị", placeholder: "Tìm kiếm…", className: "admin-search-input" });
  const results = createElement("div", { className: "absolute left-0 top-full z-40 mt-2 w-64 rounded-md border border-border bg-card p-2", attributes: { hidden: "" } });
  const root = createElement("div", { className: "admin-search relative min-w-0", children: [
    createElement("span", { className: "pointer-events-none absolute left-3 top-2.5 text-muted-foreground", children: createIcon("search") }), input, results,
  ] });
  const normalize = (value) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").toLowerCase();
  scope.add(listen(input, "input", () => {
    const query = normalize(input.value.trim());
    results.hidden = !query;
    const flat = sections.flatMap((section) => section.items ? [[section.items[0][0], section.title, section.items[0][2]], ...section.items] : [[section.href, section.label, section.icon]]);
    const matches = flat.filter(([, label]) => normalize(label).includes(query));
    results.replaceChildren(...matches.map(([href, label]) => createElement("a", { className: "block rounded-md px-3 py-2 text-sm hover:bg-muted", attributes: { href }, text: label })));
    if (!matches.length) results.append(createElement("p", { className: "px-3 py-2 text-sm text-muted-foreground", text: "Không tìm thấy mục phù hợp." }));
  }));
  scope.add(listen(root, "keydown", (event) => {
    if (event.key === "Escape") { results.hidden = true; input.focus(); event.stopPropagation(); }
    if (event.key === "ArrowDown" && event.target === input && !results.hidden) { event.preventDefault(); results.querySelector("a")?.focus(); }
    if (event.key === "Enter" && event.target === input && !results.hidden) { event.preventDefault(); results.querySelector("a")?.click(); }
  }));
  scope.add(listen(results, "click", () => { results.hidden = true; input.value = ""; }));
  scope.add(listen(document, "click", (event) => { if (!root.contains(event.target)) results.hidden = true; }));
  scope.add(listen(root, "focusout", (event) => { if (!root.contains(event.relatedTarget)) results.hidden = true; }));
  scope.add(input.destroy);
  return { element: root, destroy: scope.destroy };
}
