/** Revenue comparison rendered with native SVG, without chart dependencies. */
import { createCard, createElement } from "@lib";

export function createRevenueChart() {
  const chart = createElement("div", { className: "mt-6 overflow-x-auto" });
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 640 230");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", "Doanh thu minh họa theo tháng, không phải dữ liệu thực tế");
  svg.setAttribute("class", "w-full min-w-[400px]");
  const add = (tag, attrs, text) => {
    const node = document.createElementNS(ns, tag);
    Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, value));
    if (text) node.textContent = text;
    svg.append(node);
  };
  [20, 70, 120, 170].forEach((y, i) => {
    add("line", { x1: 40, x2: 620, y1: y, y2: y, stroke: "var(--border)", "stroke-dasharray": "4 5" });
    add("text", { x: 0, y: y + 4, fill: "var(--muted-foreground)", "font-size": 10 }, `${(3 - i) * 50}tr`);
  });
  const values = [60, 88, 72, 115, 93, 140, 110, 150];
  values.forEach((value, i) => {
    const x = 65 + i * 70;
    add("rect", { x, y: 180 - value, width: 14, height: value, rx: 3, fill: "var(--primary)" });
    add("rect", { x: x + 20, y: 180 - value * .6, width: 14, height: value * .6, rx: 3, fill: "var(--info)", opacity: .6 });
    add("text", { x: x + 12, y: 208, fill: "var(--muted-foreground)", "font-size": 11, "text-anchor": "middle" }, `T${i + 1}`);
  });
  chart.append(svg);
  return createCard({ className: "p-6", children: [
    createElement("h2", { className: "text-lg font-light", text: "Tổng quan doanh thu" }),
    createElement("p", { className: "mt-1 text-sm text-muted-foreground", text: "Theo dõi hiệu quả kinh doanh theo tháng" }),
    createElement("div", { className: "mt-5 flex items-baseline gap-3", children: [
      createElement("span", { className: "text-3xl font-light tracking-tight", text: "128.500.000 ₫" }),
      createElement("span", { className: "rounded-full bg-success/10 px-2 py-1 text-xs font-light text-success", text: "+12,8%" }),
    ] }),
    chart,
    createElement("div", { className: "flex gap-5 text-xs text-muted-foreground", children: [
      createElement("span", { className: "flex items-center gap-2", children: [createElement("span", { className: "h-2 w-2 rounded-full bg-primary" }), "Doanh thu"] }),
      createElement("span", { className: "flex items-center gap-2", children: [createElement("span", { className: "h-2 w-2 rounded-full bg-info" }), "Lợi nhuận"] }),
    ] }),
  ] });
}
