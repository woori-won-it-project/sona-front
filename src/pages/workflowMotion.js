export function workflowMotionAllowed() {
  return !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

export async function closeWorkflowDialog(dialog, onClosed) {
  if (!dialog?.open) return;
  dialog.close();
  // Read the computed style so the native exit transition is available immediately.
  const opacity = getComputedStyle(dialog).opacity;
  if (opacity !== '0') {
    await Promise.allSettled(dialog.getAnimations().map((animation) => animation.finished));
  }
  if (dialog.isConnected && !dialog.open) onClosed();
}
