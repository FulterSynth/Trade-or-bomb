import { describe, expect, it } from 'vitest';
import { doorwayOf, frontOf } from '../src/buildings';
import { REACH_CELLS } from '../src/gather';
import { FLOUR, type Items, noItems, setThings, totalOf, WHEAT } from '../src/items';
import { catchUp } from '../src/offline';
import { Town, type TownData } from '../src/people';
import { cellIndex } from '../src/routes';
import { costOf, planSites, siteChanges } from '../src/sites';
import { WORK_GROUND, yardCells } from '../src/stock';
import { decodeStores, inputBindsOf, NO_STORES, setInputBindsInMap } from '../src/stores';
import { GRIND_WHEAT } from '../src/work';
import { applyWork, applyWorkshop, decodeZones, encodeZones, layoutOf, workAnchor, WORK_PART_N, WORK_PART_W, type ZoneGrid, zoneIndex } from '../src/zones';

// Mills and bakeries of any size from 1 × 1 to 3 × 3, their door on any
// side, and cells inside them marked for what they make.

const hall = { key: '27_13', col: 1000, row: 500 };
const T0 = 1_800_000_000_000;
const OLD = T0 - 3_600_000;
const at = (col: number, row: number) => zoneIndex(hall, col, row);
const FLAT = () => 1;

describe('mills and bakeries of any size on the map', () => {
  it('take 1 × 1 to 3 × 3 cells, their door on any side, and read back from the grid alone', () => {
    let zones: ZoneGrid | null = null;
    zones = applyWork(zones, hall, 1003, 501, 3, 1, 1, FLAT, 'mill');
    zones = applyWork(zones, hall, 1003, 502, 1, 3, 0, FLAT, 'bakery');
    zones = applyWork(zones, hall, 1004, 502, 2, 2, 3, FLAT, 'mill');
    zones = applyWork(zones, hall, 996, 501, 1, 1, 2, FLAT, 'bakery');
    expect(zones).not.toBeNull();
    // Not bigger than 3 × 3, not over another building.
    expect(applyWork(zones, hall, 990, 490, 4, 1, 2, FLAT, 'mill')).toBeNull();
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

  it('read their store cells from the server, a mask of their cells', () => {
    const stores = decodeStores({ w: { a40: 6, a41: 0, a42: 999, b: 3 } });
    expect([...(stores.yards ?? [])]).toEqual([[40, 6]]);
    const zones = applyWork(null, hall, 1003, 501, 3, 1, 2, FLAT, 'mill')!;
    zones[at(1003, 501)] = workAnchor('mill', true, 2);
    const layout = layoutOf(zones);
    const cells = yardCells(layout.buildings, new Map([[at(1003, 501), 6]]));
    expect(cells.get(at(1003, 501))).toEqual([at(1004, 501), at(1005, 501)]);
    // All of it is no store (nowhere left to work), and the old 2 × 2 have none.
    expect(yardCells(layout.buildings, new Map([[at(1003, 501), 7]])).size).toBe(0);
    const old = applyWorkshop(null, hall, 1003, 501, FLAT, 'mill')!;
    expect(yardCells(layoutOf(old).buildings, new Map([[at(1003, 501), 2]])).size).toBe(0);
  });
});

describe('a mill that keeps its flour inside', () => {
  /** A built 3 × 1 mill at (1003, 501), its door to the south, its two east cells its store. */
  const millZones = (): ZoneGrid => {
    const zones = applyWork(null, hall, 1003, 501, 3, 1, 2, FLAT, 'mill')!;
    zones[at(1003, 501)] = workAnchor('mill', true, 2);
    return zones;
  };
  const MILL_AT = at(1003, 501);
  const YARD = new Map([[MILL_AT, 6]]);
  /** Millstones on its west cell: a miller works there. */
  const STONES = new Map([[MILL_AT, 1]]);
  const lying = (kind: number, n: number, dc: number, dr: number): Items => {
    const items = noItems();
    setThings(items, cellIndex(dc, dr), kind, n);
    return items;
  };

  it('a miller lays the flour round the mill even where store cells inside it were once marked', () => {
    let kept = lying(WHEAT, 4, -6, 4);
    const data = (): TownData => ({
      zones: millZones(),
      jobs: { work: 1 },
      founded: OLD,
      staff: new Map([[MILL_AT, 1]]),
      items: kept,
      mixed: true,
      // Its millstones on its west cell (see fit.ts).
      stores: { ...NO_STORES, yards: YARD, ovens: STONES },
    });
    const town = new Town(hall, true, FLAT, () => {}, undefined, {
      onItems: (next) => {
        kept = next.slice();
      },
    });
    town.sync(data(), 0);
    let now = T0;
    for (let k = 0; k < 3 * (GRIND_WHEAT + 40) * 10; k++) {
      now += 100;
      town.advance(now);
    }
    const flour = totalOf(kept, FLOUR);
    expect(flour).toBeGreaterThanOrEqual(2);
    const store = [at(1004, 501), at(1005, 501)];
    let inside = 0;
    for (const i of store) for (let k = 0; k < 27; k++) if (kept[i * 27 + k] === FLOUR) inside++;
    expect(inside).toBe(0);
    expect(town.view(now).things.ground[store[0]]).not.toBe(WORK_GROUND);
  });

  it('and so while nobody watches', () => {
    const after = catchUp(
      {
        zones: millZones(),
        felled: null,
        items: lying(WHEAT, 6, -6, 4),
        staff: new Map([[MILL_AT, 1]]),
        jobs: { work: 1 },
        people: 2,
        seed: 7,
        grown: new Uint8Array(REACH_CELLS),
        flat: () => true,
        door: cellIndex(0, 2),
        mixed: true,
        stores: { ids: new Uint8Array(1089), quotas: new Map(), yards: YARD, ovens: STONES },
      },
      2 * 3600,
    );
    expect(totalOf(after.items, WHEAT)).toBe(0);
    expect(totalOf(after.items, FLOUR)).toBe(6);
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

describe('ovens in a bakery of any size', () => {
  it('are kept as a mask of its cells, and it takes a baker at each', async () => {
    const { ovensOf, slotsOf, cellCount } = await import('../src/stores');
    const stores = decodeStores({ o: { a40: 0b100101, a41: 600, b42: 3 } });
    expect(stores.ovens).toEqual(new Map([[40, 0b100101]]));
    const zones = applyWork(null, hall, 1003, 501, 3, 2, 1, FLAT, 'bakery')!;
    const [b] = layoutOf(zones).buildings;
    const ovens = new Map([[b.anchor, 0b100101]]);
    expect(ovensOf(b, ovens)).toBe(0b100101);
    expect(slotsOf(b, { ovens })).toBe(3);
    expect(slotsOf(b, { ovens: new Map([[b.anchor, 0b111111]]) })).toBe(6);
    expect(cellCount(0b111111111)).toBe(9);
    // None built: it stands empty, nobody bakes there.
    expect(slotsOf(b, { ovens: new Map() })).toBe(0);
    // A mill's millstones count as a bakery's ovens: a miller at each.
    expect(slotsOf({ ...b, kind: 'mill' }, { ovens: new Map([[b.anchor, 0b111111]]) })).toBe(6);
    // The old 2 × 2 have nothing built in them till they are made of any size (see modernized): nobody works there.
    expect(slotsOf({ ...b, kind: 'mill', door: undefined, free: undefined }, { ovens: new Map([[b.anchor, 0b111111]]) })).toBe(0);
    // A farm's threshing floors, a pier's fishing places and a sawmill's sawhorses are kept apart (w): a worker at each.
    expect(slotsOf({ ...b, kind: 'farm' }, { yards: new Map([[b.anchor, 0b11]]) })).toBe(2);
    expect(slotsOf({ ...b, kind: 'farm' }, { ovens: new Map([[b.anchor, 0b11]]) })).toBe(0);
    expect(slotsOf({ kind: 'sawmill', anchor: 7, w: 2, h: 2 }, { yards: new Map([[7, 0b1111]]) })).toBe(4);
    expect(slotsOf({ ...b, kind: 'port', door: undefined }, { yards: new Map([[b.anchor, 0b1]]) })).toBe(1);
  });

  it('let the steward put a baker at each oven, no more', async () => {
    const { planSteward } = await import('../src/steward');
    const base = { living: 20, hungry: 3, food: 0, logs: 10, stone: 10, hasStoreRoom: true, looseItems: 0, foodSites: 0, homeSites: 0, otherSites: 0, needLogs: false, needStone: false, gatherCells: 0, salvageCells: 0 };
    const six = planSteward({ ...base, adults: 20, workplaces: [{ anchor: 100, kind: 'bakery', active: true, yardFull: false, urgency: 3, slots: 6 }] });
    expect(six.staff.get(100)).toBe(6);
    const one = planSteward({ ...base, adults: 20, workplaces: [{ anchor: 100, kind: 'bakery', active: true, yardFull: false, urgency: 3, slots: 1 }] });
    expect(one.staff.get(100)).toBe(1);
  });
});

describe('Building inside a workplace of any size', () => {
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

  it('reads doors and pens as kept', async () => {
    const { pensOf } = await import('../src/stores');
    const stores = decodeStores({ d: { a40: 4, a41: 9, a42: 0 }, o: { a40: 3 } });
    expect([...(stores.doors ?? [])]).toEqual([[40, 4]]);
    expect(pensOf({ kind: 'farm', anchor: 40, door: 2 }, stores.ovens)).toBe(3);
    // The old farm has no pens, a bakery's mask is its ovens.
    expect(pensOf({ kind: 'farm', anchor: 40 }, stores.ovens)).toBe(0);
    expect(pensOf({ kind: 'bakery', anchor: 40, door: 2 }, stores.ovens)).toBe(0);
  });

  it('keeps a farm grain on its store cells', () => {
    const grid = applyWork(null, hall, hall.col + 3, hall.row + 3, 2, 2, 2, () => 1, 'farm')!;
    const farm = layoutOf(grid).buildings.find((b) => b.kind === 'farm')!;
    expect(farm).toBeTruthy();
    const built = { ...farm, planned: false };
    expect(yardCells([built], new Map([[farm.anchor, 0b0011]])).get(farm.anchor)).toEqual(farm.cells.slice(0, 2));
  });
});
