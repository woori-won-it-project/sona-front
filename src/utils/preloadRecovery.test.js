import { describe, expect, it, vi } from 'vitest';
import {
  PRELOAD_RELOAD_KEY,
  PRELOAD_RELOAD_WINDOW_MS,
  reloadOnceAfterPreloadError,
} from './preloadRecovery';

function memoryStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

describe('vite:preloadError recovery (#113)', () => {
  it('reloads only once, then lets the error through', () => {
    const storage = memoryStorage();
    const reload = vi.fn();
    const event = { preventDefault: vi.fn() };

    expect(reloadOnceAfterPreloadError(event, { storage, reload, now: 1_000 })).toBe(true);
    expect(reloadOnceAfterPreloadError(event, { storage, reload, now: 2_000 })).toBe(false);

    expect(reload).toHaveBeenCalledTimes(1);
    expect(event.preventDefault).toHaveBeenCalledTimes(1);
    expect(storage.getItem(PRELOAD_RELOAD_KEY)).toBe('1000');
  });

  it('may reload again for a later deploy, but not without storage', () => {
    const storage = memoryStorage();
    const reload = vi.fn();
    reloadOnceAfterPreloadError(null, { storage, reload, now: 1_000 });
    expect(
      reloadOnceAfterPreloadError(null, {
        storage,
        reload,
        now: 1_000 + PRELOAD_RELOAD_WINDOW_MS,
      }),
    ).toBe(true);

    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
    };
    expect(reloadOnceAfterPreloadError(null, { storage: broken, reload })).toBe(false);
    expect(reload).toHaveBeenCalledTimes(2);
  });
});
