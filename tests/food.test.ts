import { describe, expect, it } from 'vitest';
import { REACH_CELLS } from '../src/gather';
import { ANY_STONE, BAKED_FISH, BAKED_POTATO, BREAD, FISH, FLOUR, POTATO, type Items, LOG, noItems, setThings, totalOf, WHEAT } from '../src/items';
import { catchUp } from '../src/offline';
import { Town, type TownData } from '../src/people';
import { cellIndex } from '../src/routes';
import { COSTS, materialsOf, planSites, siteChanges } from '../src/sites';
import { BAKE_BREAD, GRIND_WHEAT } from '../src/work';
import { NO_STORES } from '../src/stores';
import { awayStores, fitGrid, ovensFor } from './fit';
import {
  applySawmill,
  applyWorkshop,
  BAKERY,
  BAKERY_PLAN,
  decodeZones,
  encodeZones,
  layoutOf,
  MILL,
  MILL_PLAN,
  SAWMILL_PLAN,
  withoutFarm,
  type ZoneGrid,
  zoneIndex,
} from '../src/zones';

// Mills grind sheaves of wheat into sacks of flour, bakeries bake the flour
// into loaves of bread: a worker fetches one thing, takes it in, and lays
// what it makes down by the building.

const hall = { key: '27_13', col: 1000, row: 500 };
const T0 = 1_800_000_000_000;
const OLD = T0 - 3_600_000;
const at = (col: number, row: number) => zoneIndex(hall, col, row);
const FLAT = () => 1;

function run(town: Town, from: number, seconds: number, each?: (now: number) => void): number {
  let now = from;
  for (let k = 0; k < seconds * 10; k++) {
    now += 100;
    town.advance(now);
    each?.(now);
  }
  return now;
}

/** A built mill at (1003, 501) and a built bakery at (996, 501). */
function shopZones(): ZoneGrid {
  let zones = applyWorkshop(null, hall, 1003, 501, FLAT, 'mill')!;
  zones = applyWorkshop(zones, hall, 996, 501, FLAT, 'bakery')!;
  zones[at(1003, 501)] = MILL;
  zones[at(996, 501)] = BAKERY;
  // Made of any size, so that millstones and ovens are built in them (see fit.ts).
  return fitGrid(zones);
}
const MILL_AT = at(1003, 501);
const BAKERY_AT = at(996, 501);

function lying(...piles: [number, number, number, number][]): Items {
  const items = noItems();
  for (const [kind, n, dc, dr] of piles) setThings(items, cellIndex(dc, dr), kind, n);
  return items;
}

describe('mills and bakeries on the map', () => {
  it('are planned like a sawmill, stored as capitals and read back', () => {
    const zones = applyWorkshop(null, hall, 1003, 501, FLAT, 'mill')!;
    expect(zones[MILL_AT]).toBe(MILL_PLAN);
    const both = applyWorkshop(zones, hall, 996, 501, FLAT, 'bakery')!;
    expect(both[BAKERY_AT]).toBe(BAKERY_PLAN);
    // Not over another building.
    expect(applyWorkshop(both, hall, 1004, 502, FLAT, 'bakery')).toBeNull();
    const text = encodeZones(both);
    expect(text).toContain('A');
    expect(text).toContain('C');
    expect(decodeZones(text)).toEqual(both);
    const layout = layoutOf(both);
    expect(layout.buildings.map((b) => [b.kind, b.planned, b.w, b.h])).toEqual([
      ['bakery', true, 2, 2],
      ['mill', true, 2, 2],
    ]);
    // A planned one can be called off.
    expect(layoutOf(withoutFarm(both, MILL_AT)).buildings.map((b) => b.kind)).toEqual(['bakery']);
    // A sawmill still plans as it did.
    expect(applySawmill(null, hall, 1003, 501, FLAT)![MILL_AT]).toBe(SAWMILL_PLAN);
  });

  it('are built of logs and stone, a thing a cell', () => {
    expect(COSTS.mill.reduce((n, [, k]) => n + k, 0)).toBe(4);
    expect(COSTS.bakery.reduce((n, [, k]) => n + k, 0)).toBe(4);
    expect(materialsOf('mill', 2, 2).filter((k) => k === ANY_STONE)).toHaveLength(3);
    const zones = applyWorkshop(null, hall, 1003, 501, FLAT, 'mill')!;
    const sites = planSites(zones, layoutOf(zones), 0, () => false, () => 0, 1);
    const site = sites.find((s) => s.kind === 'mill')!;
    expect(site.need.filter((k) => k)).toHaveLength(4);
    expect(siteChanges(zones, site)).toEqual([{ index: MILL_AT, from: MILL_PLAN, to: MILL }]);
  });
});

describe('millers and bakers', () => {
  function shopTown(items: Items, staff: Map<number, number>, work: number) {
    let kept = items;
    const data = (): TownData => ({ zones: shopZones(), jobs: { work }, founded: OLD, staff, items: kept, mixed: true, stores: { ...NO_STORES, ovens: ovensFor(shopZones()) } });
    const town: Town = new Town(hall, true, FLAT, () => {}, undefined, {
      onItems: (next) => {
        kept = next.slice();
      },
    });
    town.sync(data(), 0);
    return town;
  }
  const count = (town: Town, kind: number) => {
    const { kept, loose } = town.stores();
    return (kept[kind] ?? 0) + (loose[kind] ?? 0);
  };

  it('a miller fetches sheaves, grinds each into a sack of flour and lays it by the mill', () => {
    const town = shopTown(lying([WHEAT, 5, -6, 4]), new Map([[MILL_AT, 1]]), 1);
    const loads = new Set<number>();
    run(town, T0, 3 * (GRIND_WHEAT + 40), (now) => {
      for (const p of town.view(now).walkers) if (p.load) loads.add(p.load);
    });
    expect(loads.has(WHEAT) && loads.has(FLOUR)).toBe(true);
    const flour = count(town, FLOUR);
    expect(flour).toBeGreaterThanOrEqual(2);
    expect(count(town, WHEAT) + flour).toBeLessThanOrEqual(5);
    expect(town.yardCount(MILL_AT)).toBe(flour);
  });

  it('a baker bakes flour into bread; with nothing to make it of, nothing is made', () => {
    const town = shopTown(lying([FLOUR, 3, -6, 4]), new Map([[BAKERY_AT, 1]]), 1);
    run(town, T0, 3 * (BAKE_BREAD + 40));
    expect(count(town, BREAD)).toBe(3);
    expect(count(town, FLOUR)).toBe(0);
    const idle = shopTown(lying([LOG, 3, -6, 4]), new Map([[MILL_AT, 2]]), 2);
    run(idle, T0, 200);
    expect(count(idle, FLOUR)).toBe(0);
    expect(count(idle, LOG)).toBe(3);
  });

  it('a baker bakes raw fish and potatoes in the oven too', () => {
    const town = shopTown(lying([FISH, 2, -6, 4], [POTATO, 2, -6, 5]), new Map([[BAKERY_AT, 1]]), 1);
    run(town, T0, 4 * (BAKE_BREAD + 40));
    expect(count(town, BAKED_FISH)).toBe(2);
    expect(count(town, BAKED_POTATO)).toBe(2);
    expect(count(town, FISH) + count(town, POTATO)).toBe(0);
  });

  it('bakeries bake fish and potatoes while nobody watches', () => {
    const after = catchUp(
      {
        zones: shopZones(),
        felled: null,
        items: lying([FISH, 3, -6, 4], [POTATO, 3, -6, 5], [FLOUR, 2, -6, 6]),
        staff: new Map([[BAKERY_AT, 1]]),
        jobs: { work: 1 },
        people: 4,
        seed: 7,
        grown: new Uint8Array(REACH_CELLS),
        flat: () => true,
        door: cellIndex(0, 2),
        mixed: true,
        stores: awayStores(shopZones()),
      },
      2 * 3600,
    );
    expect(totalOf(after.items, FISH) + totalOf(after.items, POTATO) + totalOf(after.items, FLOUR)).toBe(0);
    expect(totalOf(after.items, BAKED_FISH)).toBe(3);
    expect(totalOf(after.items, BAKED_POTATO)).toBe(3);
    expect(totalOf(after.items, BREAD)).toBe(2);
  });

  it('the work of mills and bakeries goes on while nobody watches', () => {
    const after = catchUp(
      {
        zones: shopZones(),
        felled: null,
        items: lying([WHEAT, 9, -6, 4], [WHEAT, 3, -6, 5]),
        staff: new Map([
          [MILL_AT, 2],
          [BAKERY_AT, 1],
        ]),
        jobs: { work: 3 },
        people: 4,
        seed: 7,
        grown: new Uint8Array(REACH_CELLS),
        flat: () => true,
        door: cellIndex(0, 2),
        mixed: true,
        stores: awayStores(shopZones()),
      },
      3 * 3600,
    );
    // Every sheaf ground, every sack baked: twelve loaves, a stack and a bit by the bakery.
    expect(totalOf(after.items, WHEAT)).toBe(0);
    expect(totalOf(after.items, FLOUR)).toBe(0);
    expect(totalOf(after.items, BREAD)).toBe(12);
    expect(after.changed.items).toBe(true);
  });
});
