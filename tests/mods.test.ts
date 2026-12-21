import { describe, expect, it } from 'vitest';
import { MOD_RING, modFits, modOf, MODS, modsOf, readMods, speedFrom, withMod } from '../src/mods';
import { baseMasks, decodeStores, NO_STORES, slotsOf, speedOf, spotPoints } from '../src/stores';
import { costOf } from '../src/sites';
import { applyWork, decodeZones, encodeZones, layoutOf, workAnchor, zoneIndex } from '../src/zones';

// Work modifications: each building kind has its own, some take two workers,
// some none and speed the whole building up; which stands where is kept a
// character a cell.

const hall = { key: '27_13', col: 1000, row: 500 };
const at = (col: number, row: number) => zoneIndex(hall, col, row);
const FLAT = () => 1;

describe('work modifications', () => {
  it('lists each kind its own, the first inside and the first out of doors stored as 0', () => {
    for (const kind of ['mill', 'bakery', 'farm', 'sawmill', 'port']) {
      const all = modsOf(kind);
      expect(all.length).toBeGreaterThanOrEqual(4);
      expect(modOf(kind, '0', false)).toBe(MODS[kind].inside);
      expect(modOf(kind, '0', true)).toBe(MODS[kind].outside);
      expect(modOf(kind, undefined, false)).toBe(MODS[kind].inside);
      // Each has a character of its own.
      expect(new Set(MODS[kind].more.map((m) => m.id)).size).toBe(MODS[kind].more.length);
    }
    // Millstones stand under the roof, a windmill out of doors, a water wheel on the water.
    expect(modFits(MODS.mill.inside, true, false)).toBe(false);
    expect(modFits(MODS.mill.outside, false, false)).toBe(false);
    const wheel = modOf('mill', 'a', true)!;
    expect(modFits(wheel, true, false)).toBe(false);
    expect(modFits(wheel, true, true)).toBe(true);
    expect(modFits(wheel, false, false)).toBe(false);
  });

  it('reads and writes a character a cell', () => {
    expect(withMod('', 2, 'b')).toBe('00b');
    expect(withMod('00b', 2, '0')).toBe('');
    expect(withMod('', MOD_RING + 1, 'a')).toBe('0000000000a');
    expect(readMods('00b')).toBe('00b');
    expect(readMods('00B')).toBe('');
    expect(readMods('0'.repeat(26))).toBe('');
    const stores = decodeStores({ v: { a5: '0a', a7: 'XY', a8: 3 } });
    expect([...stores.mods!]).toEqual([[5, '0a']]);
  });

  it('gives workers, speed and work places by what is built', () => {
    // A 3 × 1 bakery: an oven, a big oven for two and a kneading trough inside, a clay oven out of doors.
    let grid = applyWork(null, hall, 1003, 501, 3, 1, 2, FLAT, 'bakery')!;
    grid[at(1003, 501)] = workAnchor('bakery', true, 2);
    grid = decodeZones(encodeZones(grid))!;
    const [b] = layoutOf(grid).buildings;
    expect(b).toMatchObject({ kind: 'bakery', w: 3, h: 1, door: 2 });
    const none = { ...NO_STORES };
    expect(slotsOf(b, none)).toBe(0);
    expect(speedOf(b, none)).toBe(1);
    const stores = { ...NO_STORES, ovens: new Map([[b.anchor, 0b111]]), outside: new Map([[b.anchor, 1]]), mods: new Map([[b.anchor, '0ab']]) };
    // 1 + 2 + 0 inside, 1 out of doors.
    expect(slotsOf(b, stores)).toBe(4);
    // All at the usual speed, a quarter faster for the trough.
    expect(speedOf(b, stores)).toBeCloseTo(1.25);
    const points = spotPoints(b, stores);
    expect(points).toHaveLength(4);
    expect(points.filter((p) => p.outside)).toHaveLength(1);
    // The two at the big oven stand either side of it.
    expect(points[1].y).toBe(points[2].y);
    expect(points[1].x).toBeLessThan(points[2].x);
    // Only the first kinds are drawn with the building.
    const base = baseMasks(b, stores);
    expect(base.inside).toBe(0b001);
    expect(base.outside).toBe(1);
    expect(base.more.map((m) => m.mod.name)).toEqual(['Велика піч', 'Діжа']);
  });

  it('averages its workers speeds and caps the helpers', () => {
    const mill = MODS.mill;
    expect(speedFrom([mill.inside, mill.outside])).toBeCloseTo(1.25);
    const bin = modOf('mill', 'c', false)!;
    expect(speedFrom([mill.inside, bin, bin, bin, bin, bin])).toBeCloseTo(2);
  });

  it('builds a sawmill of any size, a thing a cell', () => {
    let grid = applyWork(null, hall, 1003, 501, 1, 1, 1, FLAT, 'sawmill')!;
    expect(layoutOf(grid).buildings[0]).toMatchObject({ kind: 'sawmill', w: 1, h: 1, door: 1, planned: true });
    grid = applyWork(null, hall, 1003, 501, 3, 3, 0, FLAT, 'sawmill')!;
    expect(layoutOf(decodeZones(encodeZones(grid))!).buildings[0]).toMatchObject({ kind: 'sawmill', w: 3, h: 3, door: 0 });
    expect(costOf('sawmill', 2, 2).reduce((n, [, k]) => n + k, 0)).toBe(4);
    expect(costOf('sawmill', 3, 3).reduce((n, [, k]) => n + k, 0)).toBe(9);
    expect(costOf('sawmill', 1, 1)).toHaveLength(1);
  });
});
