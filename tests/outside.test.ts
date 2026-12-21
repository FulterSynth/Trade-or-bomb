import { describe, expect, it } from 'vitest';
import { REACH_CELLS } from '../src/gather';
import { FLOUR, type Items, noItems, setThings, totalOf, WHEAT } from '../src/items';
import { catchUp } from '../src/offline';
import { Town, type TownData } from '../src/people';
import { cellAt, cellIndex } from '../src/routes';
import { NO_GROUND } from '../src/stock';
import { decodeStores, NO_STORES, outsideCells, outsideOf, OUTSIDE_PENS, ringOf, slotsOf, spotCount, spotPoints } from '../src/stores';
import { GRIND_WHEAT } from '../src/work';
import { applyWork, layoutOf, workAnchor, type ZoneGrid, zoneIndex } from '../src/zones';

// Work places (and a farm's pens) built right next to a working building,
// outside its walls, as well as inside it.

const hall = { key: '27_13', col: 1000, row: 500 };
const T0 = 1_800_000_000_000;
const OLD = T0 - 3_600_000;
const at = (col: number, row: number) => zoneIndex(hall, col, row);
const FLAT = () => 1;

/** The bit of the cell (c, r) from a building's north-west cell among the cells round it. */
const bitOf = (w: number, h: number, c: number, r: number) => 1 << ringOf(w, h).findIndex(([x, y]) => x === c && y === r);

describe('the cells round a working building', () => {
  it('go round it row by row, corners too', () => {
    expect(ringOf(1, 1)).toHaveLength(8);
    expect(ringOf(2, 2)).toHaveLength(12);
    expect(ringOf(3, 3)).toHaveLength(16);
    expect(ringOf(3, 2)[0]).toEqual([-1, -1]);
    expect(ringOf(3, 2)[ringOf(3, 2).length - 1]).toEqual([3, 2]);
    for (const [c, r] of ringOf(3, 2)) expect(c < 0 || r < 0 || c >= 3 || r >= 2).toBe(true);
  });

  it('are read back from the server with a farm pens apart, and only for a building with insides', () => {
    const zones = applyWork(null, hall, 1003, 501, 2, 2, 2, FLAT, 'farm')!;
    zones[at(1003, 501)] = workAnchor('farm', true, 2);
    const [farm] = layoutOf(zones).buildings;
    const spots = bitOf(2, 2, -1, 0) | bitOf(2, 2, 2, 1);
    const pens = bitOf(2, 2, 0, 2);
    const stores = decodeStores({ x: { [`a${farm.anchor}`]: spots + pens * OUTSIDE_PENS, a5: 0, bad: 3 } });
    expect(stores.outside?.size).toBe(1);
    expect(outsideOf(farm, stores)).toEqual({ spots, pens });
    expect(spotCount(farm, stores)).toBe(2);
    expect(slotsOf(farm, stores)).toBe(2);
    expect(slotsOf(farm, { ...stores, yards: new Map([[farm.anchor, 0b1]]) })).toBe(3);
    expect(outsideCells([farm], stores).sort((a, b) => a - b)).toEqual([at(1002, 501), at(1003, 503), at(1005, 502)].sort((a, b) => a - b));
    // Planned, nothing round it yet.
    expect(outsideOf({ ...farm, planned: true }, stores)).toEqual({ spots: 0, pens: 0 });
  });

  it('give its workers their places: those inside first, then those round it', () => {
    const zones = applyWork(null, hall, 1003, 501, 2, 1, 2, FLAT, 'bakery')!;
    zones[at(1003, 501)] = workAnchor('bakery', true, 2);
    const [bakery] = layoutOf(zones).buildings;
    const stores = { ...NO_STORES, ovens: new Map([[bakery.anchor, 0b10]]), outside: new Map([[bakery.anchor, bitOf(2, 1, -1, 0)]]) };
    expect(spotPoints(bakery, stores)).toEqual([
      { x: 1.5, y: 0.5, outside: false },
      { x: -0.5, y: 0.5, outside: true },
    ]);
    expect(slotsOf(bakery, stores)).toBe(2);
  });
});

describe('a mill with millstones built round it', () => {
  /** A built 1 × 1 mill at (1003, 501), its door to the south, millstones to its west and east. */
  const millZones = (): ZoneGrid => {
    const zones = applyWork(null, hall, 1003, 501, 1, 1, 2, FLAT, 'mill')!;
    zones[at(1003, 501)] = workAnchor('mill', true, 2);
    return zones;
  };
  const MILL_AT = at(1003, 501);
  const ROUND = new Map([[MILL_AT, bitOf(1, 1, -1, 0) | bitOf(1, 1, 1, 0)]]);
  const lying = (kind: number, n: number, dc: number, dr: number): Items => {
    const items = noItems();
    setThings(items, cellIndex(dc, dr), kind, n);
    return items;
  };

  it('grinds with a miller at each, out of doors, and lays nothing on them', () => {
    let kept = lying(WHEAT, 6, -6, 4);
    const data = (): TownData => ({
      zones: millZones(),
      jobs: { work: 3 },
      founded: OLD,
      staff: new Map([[MILL_AT, 3]]),
      items: kept,
      mixed: true,
      stores: { ...NO_STORES, outside: ROUND },
    });
    const town = new Town(hall, true, FLAT, () => {}, undefined, {
      onItems: (next) => {
        kept = next.slice();
      },
    });
    town.sync(data(), 0);
    const west = at(1002, 501);
    const east = at(1004, 501);
    expect(town.view(T0).things.ground[west]).toBe(NO_GROUND);
    expect(town.view(T0).things.ground[east]).toBe(NO_GROUND);
    // Where its millers stand: by each millstone, out of doors.
    const spots = [west, east].map((i) => cellAt(i)).map(([dc, dr]) => [dc + 0.5, dr + 0.9]);
    const seen = new Set<number>();
    let now = T0;
    for (let k = 0; k < 3 * (GRIND_WHEAT + 40) * 10; k++) {
      now += 100;
      town.advance(now);
      if (k % 10) continue;
      for (const w of town.view(now).walkers) spots.forEach(([x, y], s) => Math.hypot(w.x - x, w.y - y) < 0.05 && seen.add(s));
    }
    expect(seen.size).toBe(2);
    expect(totalOf(kept, FLOUR)).toBeGreaterThanOrEqual(2);
    for (const i of [west, east]) for (let k = 0; k < 27; k++) expect(kept[i * 27 + k]).not.toBe(FLOUR);
  });

  it('and so while nobody watches, with as many millers as millstones', () => {
    const after = catchUp(
      {
        zones: millZones(),
        felled: null,
        items: lying(WHEAT, 6, -6, 4),
        staff: new Map([[MILL_AT, 3]]),
        jobs: { work: 3 },
        people: 4,
        seed: 7,
        grown: new Uint8Array(REACH_CELLS),
        flat: () => true,
        door: cellIndex(0, 2),
        mixed: true,
        stores: { ids: new Uint8Array(1089), quotas: new Map(), outside: ROUND },
      },
      2 * 3600,
    );
    expect(totalOf(after.items, WHEAT)).toBe(0);
    expect(totalOf(after.items, FLOUR)).toBe(6);
    for (const i of [at(1002, 501), at(1004, 501)]) for (let k = 0; k < 27; k++) expect(after.items[i * 27 + k]).not.toBe(FLOUR);
  });
});
