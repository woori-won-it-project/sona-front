export function workflowMotionAllowed() {
  return !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}
