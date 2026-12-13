import { setAttributes, setDataset, setProperties } from "./attributes.js";

function appendChild(element, child) {
  if (child === null || child === undefined || child === false) return;
  if (Array.isArray(child)) {
    child.forEach((nested) => appendChild(element, nested));
  } else if (typeof child === "string" || typeof child === "number") {
    element.append(document.createTextNode(String(child)));
  } else {
    element.append(child);
  }
}

/** Create a native element from a small, explicit options object. */
export function createElement(tagName, options = {}) {
  if (typeof document === "undefined") {
    throw new Error("createElement requires a browser document.");
  }
  if (typeof tagName !== "string" || tagName.trim() === "") {
    throw new TypeError("createElement expects a tag name.");
  }

  const element = document.createElement(tagName);
  const { className, classList, attributes, properties, dataset, text, children } = options;

  if (className) element.className = className;
  if (classList) element.classList.add(...classList.filter(Boolean));
  if (attributes) setAttributes(element, attributes);
  if (properties) setProperties(element, properties);
  if (dataset) setDataset(element, dataset);
  if (text !== undefined && text !== null) element.textContent = String(text);
  if (children !== undefined) appendChild(element, children);

  return element;
}

/** Append a safe mix of native nodes, strings, numbers and arrays. */
export function appendChildren(parent, ...children) {
  if (!parent || typeof parent.append !== "function") {
    throw new TypeError("appendChildren expects a parent element.");
  }
  children.forEach((child) => appendChild(parent, child));
  return parent;
}
