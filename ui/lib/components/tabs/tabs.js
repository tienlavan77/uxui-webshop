import { createElement } from "../../core/dom.js";
import { listen } from "../../core/events.js";
import { createCleanupScope } from "../../core/lifecycle.js";

export function createTabs({ tabs = [], value, activation = "automatic", onChange, className = "" } = {}) {
  const scope = createCleanupScope();
  const root = createElement("div", { className });
  const list = createElement("div", { className: "inline-flex h-10 items-center justify-center rounded-md bg-muted p-1 text-muted-foreground", attributes: { role: "tablist" } });
  const panels = createElement("div", { className: "mt-4" });
  const activeValue = value ?? tabs.find((tab) => !tab.disabled)?.value;
  const tabButtons = []; const panelElements = [];
  const select = (nextValue, focus = false) => { const target = tabs.find((tab) => tab.value === nextValue && !tab.disabled); if (!target) return; tabs.forEach((tab, index) => { const selected = tab.value === target.value; tabButtons[index].setAttribute("aria-selected", String(selected)); tabButtons[index].setAttribute("tabindex", selected ? "0" : "-1"); panelElements[index].hidden = !selected; }); if (focus) tabButtons[tabs.indexOf(target)].focus(); onChange?.(target.value); };
  tabs.forEach((tab, index) => { const tabId = `tab-${Math.random().toString(36).slice(2)}`; const panelId = `${tabId}-panel`; const button = createElement("button", { className: "inline-flex items-center justify-center rounded-sm px-3 py-1.5 text-sm font-light transition-all disabled:pointer-events-none disabled:opacity-50", attributes: { type: "button", role: "tab", id: tabId, "aria-controls": panelId, "aria-selected": String(tab.value === activeValue), tabindex: tab.value === activeValue ? "0" : "-1", disabled: !!tab.disabled }, text: tab.label }); const panel = createElement("div", { attributes: { role: "tabpanel", id: panelId, "aria-labelledby": tabId, tabindex: "0" }, children: tab.panel }); scope.add(listen(button, "click", () => select(tab.value), { signal: scope.signal })); tabButtons.push(button); panelElements.push(panel); list.append(button); panels.append(panel); });
  scope.add(listen(list, "keydown", (event) => { const enabled = tabButtons.filter((button) => !button.disabled); const index = enabled.indexOf(document.activeElement); if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(event.key)) return; event.preventDefault(); const next = event.key === "Home" ? 0 : event.key === "End" ? enabled.length - 1 : (index + (event.key === "ArrowRight" ? 1 : -1) + enabled.length) % enabled.length; const button = enabled[next]; if (activation === "automatic") select(tabs[tabButtons.indexOf(button)].value, true); else button.focus(); }, { signal: scope.signal }));
  root.append(list, panels); select(activeValue); return { element: root, select, get value() { return tabs.find((tab, index) => tabButtons[index].getAttribute("aria-selected") === "true")?.value; }, destroy: scope.destroy };
}
