/**
 * Create a local lifecycle scope for components with listeners/resources.
 * Cleanup callbacks run once in reverse registration order.
 */
export function createCleanupScope() {
  const controller = new AbortController();
  const cleanups = [];
  let active = true;

  const cleanup = () => {
    if (!active) return;
    active = false;
    controller.abort();
    for (let index = cleanups.length - 1; index >= 0; index -= 1) {
      cleanups[index]();
    }
    cleanups.length = 0;
  };

  return {
    signal: controller.signal,
    get active() { return active; },
    add(disposable) {
      if (typeof disposable !== "function") {
        throw new TypeError("Cleanup must be a function.");
      }
      if (!active) {
        disposable();
        return disposable;
      }
      cleanups.push(disposable);
      return disposable;
    },
    cleanup,
    destroy: cleanup,
  };
}

/** Register a cleanup against an existing scope and return the scope. */
export function onCleanup(scope, disposable) {
  if (!scope || typeof scope.add !== "function") {
    throw new TypeError("onCleanup expects a cleanup scope.");
  }
  scope.add(disposable);
  return scope;
}
