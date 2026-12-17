import { createElement } from "../../core/dom.js";
import { createCleanupScope } from "../../core/lifecycle.js";

const icons = { first: "M5 4v16 M19 6l-8 6 8 6", previous: "M15 6l-8 6 8 6", next: "M9 6l8 6-8 6", last: "M19 4v16 M5 6l8 6-8 6" };
const labels = { first: "Trang đầu", previous: "Trang trước", next: "Trang sau", last: "Trang cuối" };
function icon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.6");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", "h-4 w-4 shrink-0");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", icons[name]);
  svg.append(path);
  return svg;
}
export function createPagination({ page = 1, total = 0, pageSize = 20, onPageChange, className = "" } = {}) {
  const scope = createCleanupScope(); let current = Math.max(1, Number(page) || 1); let totalCount = Number(total) || 0; let last = Math.max(1, Math.ceil(totalCount / pageSize)); const buttons = {};
  const currentPage = createElement("span", { className: "inline-flex h-8 min-w-8 items-center justify-center rounded-md border border-border px-2 text-xs", attributes: { "aria-label": "Trang hiện tại" } });
  const summary = createElement("span", { className: "sr-only", attributes: { "aria-live": "polite" } });
  const go = (target) => { const next = Math.min(last, Math.max(1, target)); if (next === current) return; current = next; render(); onPageChange?.(current); };
  Object.keys(icons).forEach((name) => { buttons[name] = createElement("button", { className: "inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-background text-sm transition-colors hover:border-primary hover:bg-accent disabled:pointer-events-none disabled:opacity-50", attributes: { type: "button", "aria-label": labels[name] }, children: [icon(name), createElement("span", { className: "sr-only", text: labels[name] })] }); buttons[name].addEventListener("click", () => go(name === "first" ? 1 : name === "previous" ? current - 1 : name === "next" ? current + 1 : last), { signal: scope.signal }); });
  const element = createElement("nav", { className: ["flex items-center justify-end gap-1", className].filter(Boolean).join(" "), attributes: { "aria-label": "Phân trang" }, children: [summary, buttons.first, buttons.previous, currentPage, buttons.next, buttons.last] });
  function render() { currentPage.textContent = String(current); summary.textContent = `Trang ${current} · ${totalCount} bản ghi`; buttons.first.disabled = current <= 1; buttons.previous.disabled = current <= 1; buttons.next.disabled = current >= last; buttons.last.disabled = current >= last; }
  render();
  return { element, setState(next = {}) { if (next.page !== undefined) current = Math.max(1, Number(next.page) || 1); if (next.total !== undefined) { totalCount = Number(next.total) || 0; last = Math.max(1, Math.ceil(totalCount / pageSize)); } render(); }, destroy: scope.destroy };
}
