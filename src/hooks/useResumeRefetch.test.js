import { describe, expect, it, vi } from 'vitest';
import { onResume } from './useResumeRefetch';

function fakeWindow() {
  const doc = new EventTarget();
  doc.visibilityState = 'visible';
  const win = new EventTarget();
  win.document = doc;
  return { win, doc };
}

describe('onResume', () => {
  it('calls back once when the tab returns, the network reconnects, or the window is focused', () => {
    vi.useFakeTimers();
    try {
      const { win, doc } = fakeWindow();
      const callback = vi.fn();
      const stop = onResume(callback, win);

      doc.dispatchEvent(new Event('visibilitychange'));
      win.dispatchEvent(new Event('focus'));
      expect(callback).toHaveBeenCalledTimes(1);

      vi.advanceTimersByTime(600);
      win.dispatchEvent(new Event('online'));
      expect(callback).toHaveBeenCalledTimes(2);

      vi.advanceTimersByTime(600);
      doc.visibilityState = 'hidden';
      doc.dispatchEvent(new Event('visibilitychange'));
      expect(callback).toHaveBeenCalledTimes(2);

      stop();
      doc.visibilityState = 'visible';
      vi.advanceTimersByTime(600);
      win.dispatchEvent(new Event('focus'));
      expect(callback).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });
});
