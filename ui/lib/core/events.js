/** Attach one listener and return an idempotent cleanup function. */
export function listen(target, type, handler, options) {
  if (!target || typeof target.addEventListener !== "function") {
    throw new TypeError("listen expects an EventTarget.");
  }
  if (typeof handler !== "function") {
    throw new TypeError("listen expects a function handler.");
  }

  target.addEventListener(type, handler, options);
  let active = true;

  return () => {
    if (!active) return;
    active = false;
    target.removeEventListener(type, handler, options);
  };
}

/** Attach a delegated listener using the closest matching descendant. */
export function delegate(target, type, selector, handler, options) {
  if (typeof selector !== "string" || selector.length === 0) {
    throw new TypeError("delegate expects a non-empty CSS selector.");
  }

  return listen(target, type, (event) => {
    const origin = event.target;
    const match = origin?.closest?.(selector);
    if (match && target.contains?.(match)) {
      handler(event, match);
    }
  }, options);
}

/** Combine multiple listener cleanups into one idempotent function. */
export function combineCleanups(...cleanups) {
  let active = true;
  return () => {
    if (!active) return;
    active = false;
    for (const cleanup of cleanups) {
      if (typeof cleanup === "function") cleanup();
    }
  };
}
