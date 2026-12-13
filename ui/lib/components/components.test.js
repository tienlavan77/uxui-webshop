import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createButton } from "./button/button.js";
import { createBadge } from "./badge/badge.js";
import { createInput } from "./input/input.js";
import { createCard, createCardContent, createCardHeader, createCardTitle } from "./card/card.js";
import * as publicApi from "../index.js";

class TestElement extends EventTarget {
  constructor(tagName) {
    super();
    this.tagName = tagName.toUpperCase();
    this.attributes = new Map();
    this.dataset = {};
    this.children = [];
    this.className = "";
    this.classList = { add: (...names) => { this.className = [this.className, ...names].filter(Boolean).join(" "); } };
    this.textContent = "";
  }
  setAttribute(name, value) { this.attributes.set(name, String(value)); }
  removeAttribute(name) { this.attributes.delete(name); }
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  append(...children) { this.children.push(...children); }
}

const documentStub = {
  createElement: (tagName) => new TestElement(tagName),
  createTextNode: (value) => ({ textContent: String(value) }),
};

describe("core UI components", () => {
  beforeEach(() => { globalThis.document = documentStub; });
  afterEach(() => { delete globalThis.document; });

  it("creates button variants and loading state", () => {
    const button = createButton({ children: "Save", variant: "outline", size: "lg", loading: true, loadingLabel: "Saving…" });
    expect(button.tagName).toBe("BUTTON");
    expect(button.className).toContain("border");
    expect(button.className).toContain("h-11");
    expect(button.getAttribute("disabled")).toBe("");
    expect(button.getAttribute("aria-busy")).toBe("true");
    expect(button.textContent).toBe("Saving…");
  });

  it("handles button clicks and cleanup", () => {
    let clicks = 0;
    const button = createButton({ onClick: () => { clicks += 1; } });
    button.dispatchEvent(new Event("click"));
    button.destroy();
    button.dispatchEvent(new Event("click"));
    expect(clicks).toBe(1);
  });

  it("creates semantic badge variants", () => {
    const badge = createBadge({ children: "Operational", variant: "success", role: "status" });
    expect(badge.tagName).toBe("SPAN");
    expect(badge.className).toContain("bg-success");
    expect(badge.getAttribute("role")).toBe("status");
  });

  it("creates accessible validated input", () => {
    const input = createInput({ id: "email", type: "email", label: "Email address", required: true, invalid: true, describedBy: "email-error" });
    expect(input.tagName).toBe("INPUT");
    expect(input.getAttribute("type")).toBe("email");
    expect(input.getAttribute("aria-label")).toBe("Email address");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.getAttribute("aria-describedby")).toBe("email-error");
    expect(input.getAttribute("required")).toBe("");
  });

  it("composes card root and subcomponents", () => {
    const title = createCardTitle({ children: "Account" });
    const header = createCardHeader({ children: title });
    const content = createCardContent({ children: "Settings" });
    const card = createCard({ as: "article", children: [header, content] });
    expect(card.tagName).toBe("ARTICLE");
    expect(card.className).toContain("bg-card");
    expect(header.children[0]).toBe(title);
    expect(title.tagName).toBe("H3");
    expect(content.textContent).toBe("Settings");
  });

  it("exports all public components", () => {
    for (const name of ["createButton", "createBadge", "createInput", "createCard", "createCardHeader", "createCardTitle", "createCardDescription", "createCardContent", "createCardFooter"]) {
      expect(publicApi[name]).toBeTypeOf("function");
    }
  });
});
