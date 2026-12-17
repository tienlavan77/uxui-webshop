import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDataTable } from "./data-table/data-table.js";
import { createSidebar } from "./sidebar/sidebar.js";

class E extends EventTarget { constructor(tag) { super(); this.tagName = tag.toUpperCase(); this.style = {}; this.attributes = new Map(); this.children = []; this.className = ""; this.classList = { toggle: () => {}, add: () => {}, remove: () => {} }; this.checked = false; } setAttribute(k,v){this.attributes.set(k,String(v));} removeAttribute(k){this.attributes.delete(k);} getAttribute(k){return this.attributes.get(k)??null;} replaceChildren(...v){this.children = [...v];} append(...v){this.children.push(...v);} prepend(...v){this.children.unshift(...v);} }
const doc = { createElement: (tag) => new E(tag), createTextNode: (v) => ({ textContent: String(v) }) };
describe("data table and sidebar", () => { beforeEach(() => { globalThis.document = doc; }); afterEach(() => { delete globalThis.document; });
  it("renders table rows and exposes selection state", () => { const table = createDataTable({ columns: [{ id: "name", header: "Name", accessor: "name", sortable: true }], data: [{ id: "a", name: "Alpha" }], selectable: true, rowKey: (row) => row.id }); expect(table.element.tagName).toBe("TABLE"); expect(table.element.children).toHaveLength(2); table.setSelectedKeys(["a"]); expect(table.getSelectedKeys()).toEqual(["a"]); table.setLoading(true); expect(table.element.children[1].getAttribute("aria-busy")).toBe("true"); });
  it("renders nested sidebar and controls active/collapsed state", () => { const sidebar = createSidebar({ activeId: "home", items: [{ id: "home", label: "Home", href: "/" }, { id: "projects", label: "Projects", children: [{ id: "all", label: "All", href: "/projects" }] }] }); expect(sidebar.element.tagName).toBe("ASIDE"); sidebar.setActive("all"); sidebar.setCollapsed(true); sidebar.toggle(); sidebar.destroy(); });
});
