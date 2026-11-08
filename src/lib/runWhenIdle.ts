type IdleHandle = ReturnType<typeof setTimeout>;

export function runWhenIdle(task: () => void): { cancel: () => void } {
  const idle =
    typeof globalThis.requestIdleCallback === "function"
      ? globalThis.requestIdleCallback.bind(globalThis)
      : null;
  const cancelIdle =
    typeof globalThis.cancelIdleCallback === "function"
      ? globalThis.cancelIdleCallback.bind(globalThis)
      : null;

  if (idle && cancelIdle) {
    const id = idle(() => task(), { timeout: 250 });
    return { cancel: () => cancelIdle(id) };
  }

  const id = setTimeout(task, 0) as IdleHandle;
  return { cancel: () => clearTimeout(id) };
}
