import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTooltip } from "./tooltip/tooltip.js";
import { createToast, createToastManager } from "./toast/toast.js";
import { createForm, createFormField } from "./form/form.js";

class E extends EventTarget {
  constructor(tag) { super(); this.tagName = tag.toUpperCase(); this.attributes = new Map(); this.children = []; this.className = ""; this.classList = { add: (...v) => { this.className += ` ${v.join(" ")}`; }, remove: (...v) => { this.className = this.className.split(" ").filter((x) => !v.includes(x)).join(" "); } }; this.hidden = false; }
  setAttribute(k, v) { this.attributes.set(k, String(v)); }
  removeAttribute(k) { this.attributes.delete(k); }
  getAttribute(k) { return this.attributes.get(k) ?? null; }
  append(...v) { this.children.push(...v); }
  remove() { this.removed = true; }
  contains(node) { return this === node || this.children.includes(node); }
  focus() { globalThis.document.activeElement = this; }
}
const doc = { activeElement: null, body: new E("body"), createElement: (tag) => new E(tag), createTextNode: (v) => ({ textContent: v }) };

describe("NS-007 components", () => {
  beforeEach(() => { globalThis.document = doc; globalThis.FormData = class { constructor() {} entries() { return [["name", "Forgerust"]][Symbol.iterator](); } }; });
  afterEach(() => { delete globalThis.document; });
  it("shows tooltip and wires describedby", () => { const trigger = new E("button"); const tooltip = createTooltip({ trigger, content: "Help", delay: 0 }); tooltip.show(); return new Promise((resolve) => setTimeout(() => { expect(trigger.getAttribute("aria-describedby")).toMatch(/^tooltip-/); tooltip.destroy(); resolve(); }, 5)); });
  it("creates accessible toast and dismisses once", () => { let count = 0; const toast = createToast({ title: "Saved", variant: "success", duration: 0, onDismiss: () => { count += 1; } }); expect(toast.element.getAttribute("role")).toBe("status"); toast.dismiss(); toast.dismiss(); expect(count).toBe(1); });
  it("manages toast queue", () => { const manager = createToastManager({ container: new E("div"), maxVisible: 1 }); const first = manager.show({ title: "One", duration: 0 }); const second = manager.show({ title: "Two", duration: 0 }); expect(manager.element.children).toHaveLength(1); manager.dismiss(first); expect(manager.element.children).toHaveLength(2); manager.dismiss(second); manager.destroy(); });
  it("creates form controller and accessible field", () => { const control = new E("input"); control.setAttribute("id", "email"); const field = createFormField({ control, label: "Email", error: "Invalid" }); expect(field.children[0].getAttribute("for")).toBe("email"); expect(field.children[2].getAttribute("role")).toBe("alert"); const form = createForm({ children: control }); expect(form.getValues()).toEqual({ name: "Forgerust" }); });
});
