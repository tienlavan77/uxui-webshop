import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { createElement, appendChildren } from "./dom.js";
import { setAttributes, setProperties, setDataset } from "./attributes.js";
import { listen, delegate } from "./events.js";
import { createCleanupScope, onCleanup } from "./lifecycle.js";

class FakeElement extends EventTarget {
  constructor(tagName) {
    super();
    this.tagName = tagName.toUpperCase();
    this.attributes = new Map();
    this.dataset = {};
    this.children = [];
    this.className = "";
    this.classList = { add: (...names) => { this.className = [this.className, ...names].filter(Boolean).join(" "); } };
    this.textContent = "";
    this.parentElement = null;
  }
  setAttribute(name, value) { this.attributes.set(name, String(value)); }
  removeAttribute(name) { this.attributes.delete(name); }
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  append(...children) { for (const child of children) { child.parentElement = this; this.children.push(child); } }
  contains(node) { return node === this || this.children.includes(node); }
  closest(selector) { return selector === ".action" && this.className.split(" ").includes("action") ? this : null; }
}

const fakeDocument = {
  createElement: (tagName) => new FakeElement(tagName),
  createTextNode: (value) => ({ textContent: value, parentElement: null }),
};

describe("core DOM utilities", () => {
  beforeEach(() => { globalThis.document = fakeDocument; });
  afterEach(() => { delete globalThis.document; });

  it("creates elements with safe text, classes, attributes and children", () => {
    const child = createElement("span", { text: "child", classList: ["label"] });
    const element = createElement("button", {
      className: "primary",
      attributes: { type: "button", disabled: true },
      dataset: { testId: "save" },
      children: ["Save ", child],
    });
    expect(element.tagName).toBe("BUTTON");
    expect(element.className).toBe("primary");
    expect(element.getAttribute("disabled")).toBe("");
    expect(element.dataset.testId).toBe("save");
    expect(element.children).toHaveLength(2);
  });

  it("appends multiple native and text children", () => {
    const parent = createElement("div");
    appendChildren(parent, "hello", 42, createElement("i"));
    expect(parent.children).toHaveLength(3);
  });
});

describe("attribute and property utilities", () => {
  it("removes falsey attributes and sets properties independently", () => {
    const element = new FakeElement("input");
    setAttributes(element, { id: "name", hidden: false, required: true });
    setProperties(element, { value: "Forgerust", tabIndex: 0 });
    setDataset(element, { state: "ready", removed: null });
    expect(element.getAttribute("id")).toBe("name");
    expect(element.getAttribute("hidden")).toBeNull();
    expect(element.getAttribute("required")).toBe("");
    expect(element.value).toBe("Forgerust");
    expect(element.dataset.state).toBe("ready");
    expect(element.dataset.removed).toBeUndefined();
  });
});

describe("event and lifecycle utilities", () => {
  it("cleans a listener exactly once", () => {
    const target = new EventTarget();
    let count = 0;
    const cleanup = listen(target, "ping", () => { count += 1; });
    target.dispatchEvent(new Event("ping"));
    cleanup();
    cleanup();
    target.dispatchEvent(new Event("ping"));
    expect(count).toBe(1);
  });

  it("delegates to the closest matching element", () => {
    const button = new FakeElement("button");
    button.className = "action";
    const parent = {
      addEventListener(_type, handler) { this.handler = handler; },
      removeEventListener() { this.handler = undefined; },
      contains(element) { return element === button; },
    };
    let matched;
    const cleanup = delegate(parent, "click", ".action", (_event, element) => { matched = element; });
    parent.handler({ target: button });
    cleanup();
    expect(matched).toBe(button);
  });

  it("runs lifecycle cleanups in reverse order and supports late cleanup", () => {
    const scope = createCleanupScope();
    const calls = [];
    onCleanup(scope, () => calls.push("first"));
    scope.add(() => calls.push("second"));
    scope.destroy();
    scope.cleanup();
    expect(calls).toEqual(["second", "first"]);
    scope.add(() => calls.push("late"));
    expect(calls).toEqual(["second", "first", "late"]);
  });
});
