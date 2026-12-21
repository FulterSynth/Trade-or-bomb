import { describe, expect, it } from 'vitest';
import { chosen, encodeWindows, readWindows, windowsOf } from '../src/windows';

describe('windows', () => {
  it('keeps what a player set, and only that', () => {
    expect(readWindows('0123')).toBe('0123');
    expect(readWindows('0124')).toBeNull();
    expect(readWindows('012')).toBeNull();
    expect(encodeWindows([0, 1, 5, -1])).toBe('0130');
  });

  it('gives working buildings none unless set', () => {
    expect(windowsOf(null, 12345, 2, 2, 2, true)).toEqual([0, 0, 0, 0]);
    expect(windowsOf('0302', 12345, 2, 2, 2, true)).toEqual([0, 3, 0, 2]);
  });

  it('fits no more than one window on a wall of one cell', () => {
    expect(windowsOf('3333', 1, 1, 2, 2)).toEqual([1, 3, 1, 3]);
  });

  it('lets the people of a home choose, the same every time, some with none', () => {
    let none = 0;
    for (let seed = 0; seed < 300; seed++) {
      const plan = chosen(seed, 2);
      expect(chosen(seed, 2)).toEqual(plan);
      if (plan.every((n) => n === 0)) none++;
      else expect(plan[2]).toBeGreaterThan(0);
    }
    expect(none).toBeGreaterThan(50);
    expect(none).toBeLessThan(200);
  });
});
