import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDialog } from "./dialog/dialog.js";
import { createDropdown } from "./dropdown/dropdown.js";
import { createSelect } from "./select/select.js";
import { createTabs } from "./tabs/tabs.js";

class E extends EventTarget {
  constructor(tag) { super(); this.tagName = tag.toUpperCase(); this.attributes = new Map(); this.children = []; this.className = ""; this.classList = { add: (...v) => { this.className += ` ${v.join(" ")}`; }, remove: (...v) => { this.className = this.className.split(" ").filter((x) => !v.includes(x)).join(" "); } }; this.hidden = false; this.open = false; }
  setAttribute(k, v) { this.attributes.set(k, String(v)); }
  removeAttribute(k) { this.attributes.delete(k); }
  getAttribute(k) { return this.attributes.get(k) ?? null; }
  append(...v) { this.children.push(...v); }
  contains(node) { return this === node || this.children.includes(node); }
  focus() { globalThis.document.activeElement = this; }
  querySelector() { return null; }
  showModal() { this.open = true; }
  close() { this.open = false; }
}
const doc = { activeElement: null, createElement: (tag) => new E(tag), createTextNode: (v) => ({ textContent: v }), addEventListener() {}, removeEventListener() {} };

describe("interactive components", () => {
  beforeEach(() => { globalThis.document = doc; globalThis.queueMicrotask = (fn) => fn(); });
  afterEach(() => { delete globalThis.document; });
  it("creates dialog controller with accessible relationships", () => { const dialog = createDialog({ title: "Confirm", description: "Are you sure?" }); expect(dialog.element.tagName).toBe("DIALOG"); expect(dialog.element.getAttribute("aria-labelledby")).toMatch(/^dialog-title-/); expect(dialog.open).toBeTypeOf("function"); });
  it("creates dropdown menu items and exposes controls", () => { const dropdown = createDropdown({ items: [{ label: "Edit" }, { label: "Disabled", disabled: true }] }); expect(dropdown.element.children[1].getAttribute("role")).toBe("menu"); dropdown.open(); expect(dropdown.element.children[1].className).not.toContain("hidden"); dropdown.close(); });
  it("creates native select with validation attributes", () => { const select = createSelect({ label: "Environment", required: true, invalid: true, options: [{ value: "prod", label: "Production" }] }); expect(select.tagName).toBe("SELECT"); expect(select.getAttribute("aria-label")).toBe("Environment"); expect(select.getAttribute("aria-invalid")).toBe("true"); });
  it("creates tabs with ARIA relationships and selected value", () => { const tabs = createTabs({ value: "one", tabs: [{ value: "one", label: "One", panel: "First" }, { value: "two", label: "Two", panel: "Second" }] }); expect(tabs.value).toBe("one"); expect(tabs.element.children[0].getAttribute("role")).toBe("tablist"); tabs.select("two"); expect(tabs.value).toBe("two"); });
});
