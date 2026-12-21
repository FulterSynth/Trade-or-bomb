import { describe, expect, it } from 'vitest';
import { GRID_COLS } from '../src/config';
import { emptySolids, worldCell } from '../src/world3d';
import { plantSpots, SOWN, TILLED, TO_SOW } from '../src/art';
import { START_PITCH, START_YAW } from '../src/camera';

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
    expect(s.yards).toEqual([]);
    expect(s.busy.size).toBe(0);
    expect(s.clear.size).toBe(0);
  });
});

describe('wheat standing on its fields', () => {
  const field = (stage: number, more = {}) => ({ x: 0, y: 0, stage, progress: 0, ...more });

  it('has nothing on tilled ground, one shoot once sowing starts', () => {
    expect(plantSpots(field(TILLED))).toEqual([]);
    expect(plantSpots(field(TO_SOW))).toEqual([]);
    expect(plantSpots(field(TO_SOW, { progress: 0.3 }))).toEqual([[0.18, 0.2, 0]]);
  });

  it('grows a plant a seed, three rows of three, and cuts them as the sheaves go', () => {
    const young = plantSpots(field(SOWN, { growth: 0.5, plants: 9 }));
    expect(young).toHaveLength(9);
    expect(new Set(young.map(([, , k]) => k))).toEqual(new Set([1]));
    const ripe = plantSpots(field(SOWN, { growth: 1, plants: 9, units: 4 }));
    expect(ripe).toHaveLength(4);
    expect(ripe.every(([, , k]) => k === 3)).toBe(true);
    for (const [x, y] of young) {
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(1);
      expect(y).toBeGreaterThan(0);
      expect(y).toBeLessThan(1);
    }
  });
});

describe('the view from close up', () => {
  it('is isometric: tilted about 35° and turned a corner on', () => {
    expect((START_PITCH * 180) / Math.PI).toBeCloseTo(35.26, 1);
    expect((START_YAW * 180) / Math.PI).toBe(45);
  });
});
