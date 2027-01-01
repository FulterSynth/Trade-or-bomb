import { joyAt } from '../src/mood';
import { describe, expect, it } from 'vitest';
import { censusOf, feedFrom, type Folk, founders, housedAt, reckonBirths } from '../src/folk';
import { REACH_CELLS } from '../src/gather';
import { ANY_STONE, BAKED_FISH, BREAD, FISH, type Items, POTATO, LOG as WOOD_LOG, noItems, setThings, STONE, totalOf, WOOD } from '../src/items';
import { catchUp } from '../src/offline';
import { Town, type TownData } from '../src/people';
import { cellAt, cellIndex, groundOf } from '../src/routes';
import { COSTS, materialsOf, planSites, siteChanges } from '../src/sites';
import { CATCH_FISH } from '../src/work';
import {
  applyPort,
  decodeZones,
  encodeZones,
  HOME,
  layoutOf,
  PORT,
  PORT_PLAN,
  withoutFarm,
  ZONE_CELLS,
  type ZoneGrid,
  zoneIndex,
} from '../src/zones';
import { NO_STORES } from '../src/stores';
import { awayStores, fitGrid } from './fit';

// A port stands on the water, one end made fast to the shore: its pier is
// walked on, and its workers catch fish there and lay it on the shore. Fish
// is eaten as bread is.

const hall = { key: '27_13', col: 1000, row: 500 };
/** Land west of column 1006 (and north of row 495), sea from there on. */
const code = (col: number, row: number) => (col < 1006 || row < 495 ? 1 : 0);
const flatAt = (i: number) => cellAt(i)[0] < 6 || cellAt(i)[1] < -5;
const T0 = 1_800_000_000_000;
const NOW = T0 / 1000;
const OLD = T0 - 3_600_000;
const HOUR = 3600;
const at = (col: number, row: number) => zoneIndex(hall, col, row);
const PORT_AT = at(1006, 501);
/** Made fast to the shore at its west end. */
const WEST = 3;

function run(town: Town, from: number, seconds: number, each?: (now: number) => void): number {
  let now = from;
  for (let k = 0; k < seconds * 10; k++) {
    now += 100;
    town.advance(now);
    each?.(now);
  }
  return now;
}

/** A built port at (1006, 501), on the water: its west end at the shore, its pier out to the east. */
function portZones(): ZoneGrid {
  const zones = applyPort(null, hall, 1006, 501, WEST, code)!;
  zones[PORT_AT] = PORT + WEST;
  return zones;
}

function lying(kind: number, n: number, dc: number, dr: number): Items {
  const items = noItems();
  setThings(items, cellIndex(dc, dr), kind, n);
  return items;
}

describe('ports on the map', () => {
  it('stand on the water with one end at the shore, any way round, stored as capitals', () => {
    const wide = applyPort(null, hall, 1006, 501, WEST, code)!;
    expect(wide[PORT_AT]).toBe(PORT_PLAN + WEST);
    // Made fast to the shore to the north, out south over the water.
    const both = applyPort(wide, hall, 1010, 495, 0, code)!;
    expect(both[at(1010, 495)]).toBe(PORT_PLAN);
    // Not on land, not partly on land, not away from the shore, not the wrong way round, not over another port.
    expect(applyPort(null, hall, 1001, 504, WEST, code)).toBeNull();
    expect(applyPort(null, hall, 1009, 504, WEST, code)).toBeNull();
    expect(applyPort(null, hall, 1003, 504, 1, code)).toBeNull();
    expect(applyPort(null, hall, 1002, 504, WEST, code)).toBeNull();
    expect(applyPort(null, hall, 1005, 501, WEST, code)).toBeNull();
    expect(applyPort(null, hall, 1006, 504, 1, code)).toBeNull();
    expect(applyPort(both, hall, 1006, 502, WEST, code)).toBeNull();
    const text = encodeZones(both);
    expect(text).toContain('H');
    expect(text).toContain('E');
    expect(decodeZones(text)).toEqual(both);
    expect(layoutOf(both).buildings.map((b) => [b.kind, b.planned, b.w, b.h])).toEqual([
      ['port', true, 2, 4],
      ['port', true, 4, 2],
    ]);
    expect(layoutOf(both).buildings.map((b) => b.shore)).toEqual([0, WEST]);
    expect(layoutOf(withoutFarm(both, PORT_AT)).buildings.map((b) => b.h)).toEqual([4]);
  });

  it('are built of logs and stone, a thing a cell, and their pier is walked on as road', () => {
    expect(COSTS.port).toEqual([
      [WOOD, 6],
      [ANY_STONE, 2],
    ]);
    expect(materialsOf('port', 4, 2).every((k) => k)).toBe(true);
    const zones = applyPort(null, hall, 1006, 501, WEST, code)!;
    const site = planSites(zones, layoutOf(zones), 0, flatAt, () => 0, 1).find((s) => s.kind === 'port')!;
    expect(site.need.filter((k) => k)).toHaveLength(8);
    expect(siteChanges(zones, site)).toEqual([{ index: PORT_AT, from: PORT_PLAN + WEST, to: PORT + WEST }]);
    const ground = groundOf(hall, portZones(), code);
    // The pier as cheap to walk as road, end to end; the water round it stays out of reach.
    expect(ground.cost[PORT_AT]).toBe(ground.cost[at(1009, 502)]);
    expect(ground.cost[at(1008, 502)]).toBeLessThan(groundOf(hall, null, code).cost[at(1004, 502)]);
    expect(ground.cost[at(1010, 502)]).toBe(0);
    expect(ground.cost[at(1006, 503)]).toBe(0);
  });
});

describe('port builders', () => {
  it('carry logs and stone out onto the water and build the deck', () => {
    const state = {
      zones: applyPort(null, hall, 1006, 501, WEST, code)!,
      items: lying(WOOD_LOG, 9, 2, 4),
    };
    setThings(state.items, cellIndex(3, 4), STONE, 2);
    const data = (): TownData => ({
      zones: state.zones,
      jobs: { build: 3 },
      founded: OLD,
      items: state.items,
    });
    const town: Town = new Town(
      hall,
      true,
      code,
      (changes) => {
        const next = state.zones.slice();
        for (const { index, to } of changes) next[index] = to;
        state.zones = next;
        town.sync(data(), 0);
      },
      undefined,
      {
        onItems: (next) => {
          state.items = next.slice();
        },
      },
    );
    town.sync(data(), 0);
    run(town, T0, 900);
    expect(layoutOf(state.zones).buildings.map((b) => [b.kind, b.planned])).toEqual([['port', false]]);
    expect(totalOf(state.items, WOOD_LOG)).toBe(3);
    expect(totalOf(state.items, STONE)).toBe(0);
  });
});

describe('fishers', () => {
  function portTown(staff: Map<number, number>, work: number) {
    let kept: Items | null = null;
    const data = (): TownData => ({
      // A pier of any size on the old port's cells, with fishing places on it (see fit.ts).
      zones: fitGrid(portZones()),
      jobs: { work },
      founded: OLD,
      staff,
      items: kept,
      mixed: true,
      stores: NO_STORES,
    });
    const town: Town = new Town(hall, true, code, () => {}, undefined, {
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

  it('walk out on the deck, catch fish and lay it on the shore by the port', () => {
    const town = portTown(new Map([[PORT_AT, 2]]), 2);
    const loads = new Set<number>();
    let onDeck = false;
    run(town, T0, 2 * (CATCH_FISH + 60), (now) => {
      for (const p of town.view(now).walkers) {
        if (p.load) loads.add(p.load);
        if (p.x >= 7 && p.y >= 1 && p.y <= 3) onDeck = true;
      }
    });
    expect(loads.has(FISH)).toBe(true);
    expect(onDeck).toBe(true);
    const fish = count(town, FISH);
    expect(fish).toBeGreaterThanOrEqual(2);
    expect(town.yardCount(PORT_AT)).toBe(fish);
    // Raw fish is no food: it waits for a bakery's oven.
    expect(town.raw).toBe(fish);
    expect(town.bread).toBe(0);
  });

  it('fish on while nobody watches', () => {
    const after = catchUp(
      {
        zones: fitGrid(portZones()),
        felled: null,
        items: null,
        staff: new Map([[PORT_AT, 1]]),
        stores: awayStores(),
        jobs: { work: 1 },
        people: 4,
        seed: 7,
        grown: new Uint8Array(REACH_CELLS),
        flat: flatAt,
        door: cellIndex(0, 2),
        mixed: true,
      },
      2 * HOUR,
    );
    const fish = totalOf(after.items, FISH);
    // A fish every three minutes or a little more, walking to the shore and back.
    expect(fish).toBeGreaterThanOrEqual(25);
    expect(fish).toBeLessThanOrEqual(40);
    expect(after.changed.items).toBe(true);
  });
});

describe('baked fish as food', () => {
  const homes = (): ZoneGrid => {
    const zones: ZoneGrid = new Uint8Array(ZONE_CELLS);
    for (const [col, row] of [
      [994, 504],
      [996, 504],
      [994, 506],
      [996, 506],
    ])
      zones[zoneIndex(hall, col, row)] = HOME;
    return zones;
  };
  const fed = (until: number): Folk => feedFrom(founders(NOW), null, until);
  const away = (items: Items, seconds: number) =>
    catchUp(
      {
        zones: homes(),
        felled: null,
        items,
        staff: null,
        jobs: { transport: 0 },
        people: 4,
        seed: 7,
        grown: new Uint8Array(REACH_CELLS),
        flat: () => true,
        door: cellIndex(0, 2),
        folk: fed(NOW + HOUR),
        key: hall.key,
        start: NOW,
        ruins: true,
      },
      seconds,
    );

  it('the hungry eat baked fish as they eat bread, as everyone else reckons it', () => {
    const items = lying(BAKED_FISH, 5, -6, 3);
    setThings(items, cellIndex(-5, 3), BREAD, 3);
    const after = away(items, 30 * HOUR);
    expect(after.changed.meals).toBe(true);
    expect(totalOf(after.items, BAKED_FISH) + totalOf(after.items, BREAD)).toBeLessThan(8);
    const reckoned = fed(NOW + HOUR);
    const food = { bread: 8, ate: 0 };
    reckonBirths(reckoned, hall.key, NOW, NOW + 30 * HOUR, 4, 4, (f, t) => joyAt(f, hall.key, t, housedAt(f, hall.key, t, 4), { kinds: Math.min(1, food.bread) }), food);
    expect(censusOf(reckoned, hall.key, NOW + 30 * HOUR)).toEqual(censusOf(after.folk!, hall.key, NOW + 30 * HOUR));
    expect(food.bread).toBe(totalOf(after.items, BAKED_FISH) + totalOf(after.items, BREAD));
  });

  it('nobody eats raw fish or raw potatoes', () => {
    const items = lying(FISH, 5, -6, 3);
    setThings(items, cellIndex(-5, 3), POTATO, 3);
    const after = away(items, 30 * HOUR);
    expect(totalOf(after.items, FISH)).toBe(5);
    expect(totalOf(after.items, POTATO)).toBe(3);
  });
});
