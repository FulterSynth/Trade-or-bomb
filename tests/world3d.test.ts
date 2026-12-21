import { describe, expect, it } from 'vitest';
import { GRID_COLS } from '../src/config';
import { emptySolids, worldCell } from '../src/world3d';

describe('3D scene lists', () => {
  it('numbers cells across the date line the same', () => {
    expect(worldCell(-1, 5)).toBe(worldCell(GRID_COLS - 1, 5));
    expect(worldCell(GRID_COLS + 2, 5)).toBe(worldCell(2, 5));
    expect(worldCell(3, 1)).toBe(GRID_COLS + 3);
  });

  it('starts with nothing lying about, built, busy or kept clear', () => {
    const s = emptySolids();
    expect(s.things).toEqual([]);
    expect(s.sites).toEqual([]);
    expect(s.busy.size).toBe(0);
    expect(s.clear.size).toBe(0);
  });
});
