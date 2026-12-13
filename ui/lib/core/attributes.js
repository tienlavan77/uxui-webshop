/**
 * Set HTML attributes without treating falsey values as missing by accident.
 * null/undefined remove an attribute; booleans use the native presence form.
 */
export function setAttributes(element, attributes = {}) {
  if (!element || typeof element.setAttribute !== "function") {
    throw new TypeError("setAttributes expects an Element-like object.");
  }

  for (const [name, value] of Object.entries(attributes)) {
    if (value === null || value === undefined || value === false) {
      element.removeAttribute(name);
    } else if (value === true) {
      element.setAttribute(name, "");
    } else {
      element.setAttribute(name, String(value));
    }
  }

  return element;
}

/** Set DOM properties explicitly, including values that are not attributes. */
export function setProperties(element, properties = {}) {
  if (!element || typeof element !== "object") {
    throw new TypeError("setProperties expects an object-like element.");
  }

  for (const [name, value] of Object.entries(properties)) {
    element[name] = value;
  }

  return element;
}

/** Update data-* attributes from a plain object. */
export function setDataset(element, dataset = {}) {
  if (!element?.dataset) {
    throw new TypeError("setDataset expects an element with a dataset.");
  }

  for (const [name, value] of Object.entries(dataset)) {
    if (value === null || value === undefined) {
      delete element.dataset[name];
    } else {
      element.dataset[name] = String(value);
    }
  }

  return element;
}
