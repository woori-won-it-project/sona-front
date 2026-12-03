import { describe, expect, it } from 'vitest';
import { kstDate, kstParts } from './serverTime';

describe('server time in KST (#113)', () => {
  it('converts zoned server times to Korean time', () => {
    expect(kstParts('2026-12-03T05:48:01Z')).toEqual({
      year: '2026',
      month: '12',
      day: '03',
      hour: '14',
      minute: '48',
    });
    expect(kstDate('2026-12-02T15:30:00Z')).toBe('2026-12-03');
    expect(kstDate('2026-12-02T23:30:00+09:00')).toBe('2026-12-02');
  });

  it('reads times without a zone as written and rejects other text', () => {
    expect(kstDate('2026-12-02T23:30:00')).toBe('2026-12-02');
    expect(kstParts('2026-12-02T23:30:00.123456').hour).toBe('23');
    expect(kstParts(null)).toBeNull();
    expect(kstDate('어제')).toBeNull();
  });
});
