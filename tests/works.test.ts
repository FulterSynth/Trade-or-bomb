import { describe, expect, it } from 'vitest';
import { doorwayOf, frontOf } from '../src/buildings';
import { costOf, planSites, siteChanges } from '../src/sites';
import { decodeStores, inputBindsOf, setInputBindsInMap } from '../src/stores';
import { applyWork, decodeZones, encodeZones, layoutOf, workAnchor, WORK_PART_N, WORK_PART_W, type ZoneGrid, zoneIndex } from '../src/zones';

// Mills and bakeries of any size from 1 × 1 to 3 × 3, their door on any
// side.

const hall = { key: '27_13', col: 1000, row: 500 };
const at = (col: number, row: number) => zoneIndex(hall, col, row);
const FLAT = () => 1;

describe('mills and bakeries of any size on the map', () => {
  it('take 1 × 1 to 9 × 9 cells, their door on any side, and read back from the grid alone', () => {
    let zones: ZoneGrid | null = null;
    zones = applyWork(zones, hall, 1003, 501, 3, 1, 1, FLAT, 'mill');
    zones = applyWork(zones, hall, 1003, 502, 1, 3, 0, FLAT, 'bakery');
    zones = applyWork(zones, hall, 1004, 502, 2, 2, 3, FLAT, 'mill');
    zones = applyWork(zones, hall, 996, 501, 1, 1, 2, FLAT, 'bakery');
    expect(zones).not.toBeNull();
    // Not bigger than 9 × 9, not over another building.
    expect(applyWork(zones, hall, 990, 490, 10, 1, 2, FLAT, 'mill')).toBeNull();
    expect(applyWork(zones, hall, 1005, 503, 1, 1, 2, FLAT, 'mill')).toBeNull();
    expect(zones![at(1003, 501)]).toBe(workAnchor('mill', false, 1));
    expect(zones![at(1004, 501)]).toBe(WORK_PART_W);
    expect(zones![at(1003, 503)]).toBe(WORK_PART_N);
    const text = encodeZones(zones!);
    expect(decodeZones(text)).toEqual(zones);
    const shapes = layoutOf(zones).buildings.map((b) => [b.kind, b.dc, b.dr, b.w, b.h, b.door, b.planned]);
    expect(shapes).toEqual([
      ['bakery', -4, 1, 1, 1, 2, true],
      ['mill', 3, 1, 3, 1, 1, true],
      ['bakery', 3, 2, 1, 3, 0, true],
      ['mill', 4, 2, 2, 2, 3, true],
    ]);
  });

  it('cost a thing a cell, and turn from planned to built', () => {
    expect(costOf('mill', 2, 2)).toEqual(costOf('mill', 2, 2));
    expect(costOf('mill', 1, 1).reduce((n, [, k]) => n + k, 0)).toBe(1);
    expect(costOf('bakery', 3, 3).reduce((n, [, k]) => n + k, 0)).toBe(9);
    // The old 2 × 2 take what they took.
    expect(costOf('mill', 2, 2).reduce((n, [, k]) => n + k, 0)).toBe(4);
    const zones = applyWork(null, hall, 1003, 501, 3, 2, 1, FLAT, 'bakery')!;
    const site = planSites(zones, layoutOf(zones), 0, () => false, () => 0, 1).find((s) => s.kind === 'bakery')!;
    expect(site.need.filter((k) => k)).toHaveLength(6);
    const [change] = siteChanges(zones, site);
    expect(change).toEqual({ index: at(1003, 501), from: workAnchor('bakery', false, 1), to: workAnchor('bakery', true, 1) });
    zones[change.index] = change.to;
    expect(layoutOf(zones).buildings[0]).toMatchObject({ kind: 'bakery', planned: false, w: 3, h: 2, door: 1 });
  });

  it('have their door where it was put: people come and go on that side', () => {
    const zones = applyWork(null, hall, 1003, 501, 2, 2, 1, FLAT, 'mill')!;
    const b = layoutOf(zones).buildings[0];
    const [fx, fy] = frontOf(b);
    const [ix] = doorwayOf(b);
    // East wall: in front of it to the east, inside to the west of that, half way down.
    expect(fx).toBeGreaterThan(ix);
    expect(fy).toBeCloseTo(b.dr + 1, 5);
    expect(fx).toBeLessThan(b.dc + b.w);
  });

  it('keep the input tie of a small one in the corner slots, clear of the cells next to it', () => {
    const binds = new Map<number, number>();
    const anchor = at(1003, 501);
    expect(setInputBindsInMap(binds, anchor, [{ kind: 'store', id: 3 }], false)).toBe(true);
    expect(binds.has(anchor + 1)).toBe(false);
    expect(inputBindsOf(anchor, binds, false)).toEqual([{ kind: 'store', id: 3 }]);
    // Another building's own tie next to it is not taken for its input.
    const other = new Map([[anchor + 1, 5]]);
    expect(inputBindsOf(anchor, other, false)).toEqual([]);
  });
});

describe('farms and fishing piers of any size', () => {
  // Water (code 0) west of column 1000, flat land (code 1) from it east.
  const code = (col: number) => (col < 1000 ? 0 : 1);

  it('a farm takes 1 × 1 to 3 × 3 cells with its door on any side, and costs as the old 2 × 3 did', () => {
    const zones = applyWork(null, hall, 1003, 501, 3, 1, 0, FLAT, 'farm')!;
    expect(zones).not.toBeNull();
    expect(decodeZones(encodeZones(zones))).toEqual(zones);
    const [b] = layoutOf(zones).buildings;
    expect(b).toMatchObject({ kind: 'farm', w: 3, h: 1, door: 0, planned: true });
    expect(frontOf(b)[1]).toBeLessThan(b.dr + 0.1);
    expect(costOf('farm', 2, 3)).toEqual([
      [costOf('farm', 2, 3)[0][0], 4],
      [costOf('farm', 2, 3)[1][0], 2],
    ]);
    expect(costOf('farm', 1, 1).reduce((n, [, k]) => n + k, 0)).toBe(1);
    const site = planSites(zones, layoutOf(zones), 0, () => false, () => 0, 1).find((s) => s.kind === 'farm')!;
    const [change] = siteChanges(zones, site);
    expect(change.to).toBe(workAnchor('farm', true, 0));
  });

  it('a pier stands on water, one side made fast to the shore, and keeps that side as its shore', () => {
    // Columns 997-999 are water; 1000 on is land. A pier 3 × 1 along the shore's normal, made fast on the east.
    expect(applyWork(null, hall, 997, 505, 3, 1, 1, code, 'port')).not.toBeNull();
    // Made fast on the west: open water there, so it does not fit.
    expect(applyWork(null, hall, 997, 505, 3, 1, 3, code, 'port')).toBeNull();
    // Not on land.
    expect(applyWork(null, hall, 999, 505, 2, 1, 1, code, 'port')).toBeNull();
    const zones = applyWork(null, hall, 998, 505, 2, 3, 1, code, 'port')!;
    const [b] = layoutOf(zones).buildings;
    expect(b).toMatchObject({ kind: 'port', w: 2, h: 3, shore: 1, planned: true });
    expect(b.door).toBeUndefined();
    // Its people stand on the pier, towards the shore, in front of the hut at its far (west) end.
    const [fx] = frontOf(b);
    expect(fx).toBeGreaterThan(b.dc + 0.9);
    expect(fx).toBeLessThan(b.dc + b.w);
    expect(costOf('port', 2, 4).reduce((n, [, k]) => n + k, 0)).toBe(8);
    expect(costOf('port', 2, 3).reduce((n, [, k]) => n + k, 0)).toBe(6);
  });
});

describe('workplaces of any size', () => {
  it('puts a door where the wall was tapped: at a cell, or between two', async () => {
    const { doorNear } = await import('../src/buildings');
    // A 3 × 2: a tap near the south wall of its middle cell, in the middle of the side.
    expect(doorNear(3, 2, 1.5, 1.9)).toEqual({ side: 2, pos: undefined });
    // On its west cell by the south wall: half a cell along.
    expect(doorNear(3, 2, 0.45, 1.8)).toEqual({ side: 2, pos: 1 });
    // Where its first two cells meet on the north wall: between them.
    expect(doorNear(3, 2, 1.05, 0.1)).toEqual({ side: 0, pos: 2 });
    // By the east wall of its lower cell (a 2-cell side: the middle is between the cells).
    expect(doorNear(3, 2, 2.9, 1.5)).toEqual({ side: 1, pos: 3 });
    expect(doorNear(3, 2, 2.9, 1.0)).toEqual({ side: 1, pos: undefined });
  });

  it('lets people in through the door where it was put', () => {
    const b = { kind: 'bakery' as const, dc: 0, dr: 0, w: 3, h: 3, door: 2 };
    expect(frontOf(b)[0]).toBeCloseTo(1.5);
    expect(frontOf({ ...b, doorPos: 1 })[0]).toBeCloseTo(0.5);
    expect(frontOf({ ...b, doorPos: 4 })[0]).toBeCloseTo(2);
    expect(doorwayOf({ ...b, door: 1, doorPos: 5 })[1]).toBeCloseTo(2.5);
    // A place that does not fit its side: the middle.
    expect(frontOf({ ...b, w: 1, doorPos: 5 })[0]).toBeCloseTo(0.5);
  });

  it('reads doors as kept', () => {
    expect([...(decodeStores({ d: { a40: 4, a41: 18, a42: 0, a43: 17 } }).doors ?? [])]).toEqual([[40, 4], [43, 17]]);
  });

  it('knows that a country still keeps what was once built in its buildings, and takes no notice of it', () => {
    expect(decodeStores({ w: { a40: 6 }, o: { a41: 3 }, x: { a42: 1 }, v: { a43: 'a' } }).old).toBe(true);
    expect(decodeStores({ d: { a40: 4 } }).old).toBeFalsy();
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
