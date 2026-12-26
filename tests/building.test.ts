import { describe, expect, it } from 'vitest';
import { ANY_STONE, type Items, LOG, noItems, SANDSTONE, SEED, setThings, STONE, thingsOn, totalOf, WOOD } from '../src/items';
import { catchUp } from '../src/offline';
import { BUILDING, Town, type TownData } from '../src/people';
import { cellAt, cellIndex } from '../src/routes';
import { costOf, materialsOf, planSites } from '../src/sites';
import { OPEN_GROUND, SITE_GROUND, Stock } from '../src/stock';
import { REACH_CELLS } from '../src/gather';
import { applyFarm, applySawmill, applyZones, footprint, layoutOf, RESIDENTIAL, WAREHOUSE, ZONE_CELLS, type ZoneGrid, zoneIndex } from '../src/zones';

// Buildings are put up from logs and stone: builders bring a thing to each
// cell of a building site, then build, and the building takes them up.

const hall = { key: '27_13', col: 1000, row: 500 };
// Flat land with a sea east of column 1008.
const code = (col: number) => (col < 1008 ? 1 : 0);
const T0 = 1_800_000_000_000;
const OLD = T0 - 3_600_000;
const at = (col: number, row: number) => zoneIndex(hall, col, row);

function run(town: Town, from: number, seconds: number, each?: (now: number) => void): number {
  let now = from;
  for (let k = 0; k < seconds * 10; k++) {
    now += 100;
    town.advance(now);
    each?.(now);
  }
  return now;
}

/** Things lying about: per entry a kind, how many, and the map cell they lie on. */
function lying(...piles: [number, number, number, number][]): Items {
  const items = noItems();
  for (const [kind, n, col, row] of piles) setThings(items, at(col, row), kind, n);
  return items;
}

const total = (items: Items, kind: number) => totalOf(items, kind);

/**
 * A town whose finished sites and moved things go straight into its data,
 * as the database would have them, and what it stored, in order (things
 * with how many logs there were then).
 */
function liveTown(zones: ZoneGrid, jobs: TownData['jobs'], items: Items) {
  const state = { zones, items, stored: [] as string[], more: {} as Partial<TownData> };
  let version = 0;
  const data = (): TownData => ({ zones: state.zones, jobs, founded: OLD, items, ...state.more });
  const town: Town = new Town(
    hall,
    true,
    code,
    (changes) => {
      const next = state.zones.slice();
      for (const { index, from, to } of changes) {
        expect(next[index]).toBe(from);
        next[index] = to;
      }
      state.zones = next;
      state.stored.push('zones');
      town.sync(data(), version);
    },
    undefined,
    {
      onItems: (next) => {
        state.items = next;
        state.stored.push(`items:${total(next, LOG)}`);
      },
    },
  );
  town.sync(data(), version);
  return {
    town,
    state,
    resync: (more: Partial<TownData>) => {
      state.more = { ...state.more, ...more };
      town.sync(data(), ++version);
    },
  };
}

/** Two plots side by side: the four founders get one home of 2 × 1 there. */
const PAIR = applyZones(null, hall, { col0: 1004, row0: 503, col1: 1005, row1: 503 }, RESIDENTIAL, false, code);
const homesOf = (zones: ZoneGrid) => layoutOf(zones).buildings.filter((b) => b.kind === 'home');

describe('what buildings take', () => {
  it('a home a log a cell, a farm four logs and two stones, a sawmill two logs and two stones; road and fields nothing', () => {
    expect(costOf('home', 1, 1)).toEqual([[WOOD, 1]]);
    expect(costOf('home', 2, 2)).toEqual([[WOOD, 4]]);
    expect(costOf('farm', 3, 2)).toEqual([
      [WOOD, 4],
      [ANY_STONE, 2],
    ]);
    expect(costOf('sawmill', 2, 2)).toEqual([
      [WOOD, 2],
      [ANY_STONE, 2],
    ]);
    expect(costOf('road', 1, 1)).toEqual([]);
    expect(costOf('field', 1, 1)).toEqual([]);
    // A thing a cell, logs (of any wood) first.
    expect(materialsOf('farm', 2, 3)).toEqual([WOOD, WOOD, WOOD, WOOD, ANY_STONE, ANY_STONE]);
    expect(materialsOf('sawmill', 2, 2)).toEqual([WOOD, WOOD, ANY_STONE, ANY_STONE]);
    expect(materialsOf('home', 2, 1)).toEqual([WOOD, WOOD]);
    // Planned sites say what goes on each of their cells.
    const zones = applyFarm(PAIR, hall, 990, 502, true, code)!;
    const layout = layoutOf(zones);
    const sites = planSites(zones, layout, 4, () => true, () => 0, 7);
    const farm = sites.find((s) => s.kind === 'farm')!;
    expect(farm.cells).toEqual(footprint(at(990, 502), 3, 2));
    expect(farm.need).toEqual([WOOD, WOOD, WOOD, WOOD, ANY_STONE, ANY_STONE]);
    const home = sites.find((s) => s.kind === 'home')!;
    expect(home.need).toEqual([WOOD, WOOD]);
  });

  it('a building site’s cell takes only its own thing, one, and nobody takes it away or puts anything else there', () => {
    const stock = new Stock();
    stock.items = lying([LOG, 3, 995, 503]);
    stock.lay(null, () => true, []);
    const site = { cells: [at(996, 503), at(997, 503)], need: [LOG, STONE] };
    stock.laySites([site]);
    const [log, stone] = site.cells;
    expect(stock.ground[log]).toBe(SITE_GROUND);
    expect(stock.room(log, LOG, 0)).toBe(1);
    expect(stock.room(log, SEED, 0)).toBe(0);
    expect(stock.room(stone, LOG, 0)).toBe(0);
    expect(stock.room(stone, STONE, 0)).toBe(1);
    // Nothing goes down there by chance, and what lies there is not for the taking.
    const trees = () => 0;
    expect(stock.dropNear(996.5 - 1000, 3.5, LOG, trees, (i) => i !== at(995, 503))).not.toBe(log);
    stock.put(log, LOG);
    expect(stock.stocked(log)).toBe(true);
    expect(stock.waiting(stone)).toBe(true);
    expect(stock.room(log, LOG, 0)).toBe(0);
    expect(stock.extra(log)).toBe(0);
    expect(stock.freeNear(-4, 3, LOG)).toBe(at(995, 503));
    stock.take(at(995, 503));
    stock.take(at(995, 503));
    stock.take(at(995, 503));
    expect(stock.freeNear(-4, 3, LOG)).toBe(-1);
    expect(stock.looseNear(-4, 3)).toBe(-1);
    expect(stock.totals().sites[LOG]).toBe(1);
    // A second log there is one too many: it is to be cleared off.
    stock.put(log, LOG);
    expect(stock.extra(log)).toBe(1);
    // No longer a site: the cell is open ground again, and what lies there is loose.
    stock.laySites([]);
    expect(stock.ground[log]).toBe(OPEN_GROUND);
    expect(stock.looseNear(-4, 3)).toBe(log);
  });
});

describe('builders', () => {
  it('build nothing while there is nothing to build with', () => {
    const { town, state } = liveTown(PAIR, { build: 2 }, noItems());
    run(town, T0, 180);
    expect(homesOf(state.zones)).toHaveLength(0);
    expect(town.view(T0).homeSites.every((s) => s.progress === 0)).toBe(true);
    expect(town.materials(at(1004, 503))).toEqual([{ kind: WOOD, need: 2, have: 0 }]);
  });

  it('carry a log to each cell of a home from the warehouse, then build it, and the logs are used up', () => {
    const zones = applyZones(PAIR, hall, { col0: 994, row0: 503, col1: 995, row1: 503 }, WAREHOUSE, false, code);
    const store = at(994, 503);
    const { town, state } = liveTown(zones, { build: 1 }, lying([LOG, 5, 994, 503]));
    const home = [at(1004, 503), at(1005, 503)];
    let carrying = 0;
    let builtWith = -1;
    run(town, T0, 240, () => {
      if (town.snapshot().some((p) => p.job === BUILDING && p.load === LOG)) carrying++;
      if (builtWith < 0 && homesOf(state.zones).length) builtWith = total(state.items, LOG);
    });
    expect(carrying).toBeGreaterThan(20);
    expect(homesOf(state.zones)).toEqual([expect.objectContaining({ w: 2, h: 1 })]);
    // Two of the five went into the home, and what was used up was stored right before the home was.
    expect(builtWith).toBe(3);
    expect(thingsOn(state.items, store)).toBe(3);
    expect(home.every((i) => !thingsOn(state.items, i))).toBe(true);
    expect(state.stored[state.stored.indexOf('zones') - 1]).toBe('items:3');
    expect(town.materials(at(1004, 503))).toBeNull();
  });

  it('wait for stone to build a farm, and build it once there is some', () => {
    const zones = applyFarm(null, hall, 990, 502, true, code)!;
    const farm = at(990, 502);
    const { town, state, resync } = liveTown(zones, { build: 2 }, lying([LOG, 9, 994, 506]));
    let now = run(town, T0, 200);
    // The logs are there, the stone is not: it waits.
    expect(layoutOf(state.zones).buildings[0].planned).toBe(true);
    expect(town.materials(farm)).toEqual([
      { kind: WOOD, need: 4, have: 4 },
      { kind: ANY_STONE, need: 2, have: 0 },
    ]);
    // A stone and a sandstone turn up (the page took up the stored things again): any stone will do.
    const items = state.items.slice();
    setThings(items, at(994, 507), STONE, 1);
    setThings(items, at(994, 508), SANDSTONE, 1);
    resync({ items, itemsEpoch: 1 });
    now = run(town, now, 200);
    expect(layoutOf(state.zones).buildings[0].planned).toBe(false);
    expect(total(state.items, LOG)).toBe(5);
    expect(total(state.items, STONE)).toBe(0);
    expect(total(state.items, SANDSTONE)).toBe(0);
    // Nothing is left lying on the farm.
    for (const i of footprint(farm, 3, 2)!) expect(thingsOn(state.items, i)).toBe(0);
  });

  it('put a log from a tree felled on a home’s own plot straight into it', () => {
    // One plot, with a tree on it: a 1 × 1 home goes up there for one of the founders.
    const zones = applyZones(null, hall, { col0: 1004, row0: 496, col1: 1004, row1: 496 }, RESIDENTIAL, false, code);
    const plot = at(1004, 496);
    const state = { zones, felled: new Uint8Array(ZONE_CELLS) };
    const data = (): TownData => ({ zones: state.zones, jobs: { build: 1 }, founded: OLD, felled: state.felled, items: noItems() });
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
      {
        grown: (col, row) => (col === 1004 && row === 496 ? 1 : 0),
        felled: (index) => {
          const next = state.felled.slice();
          next[index]++;
          state.felled = next;
          town.sync(data(), 0);
        },
      },
    );
    town.sync(data(), 0);
    let onPlot = false;
    run(town, T0, 260, () => {
      if (town.itemsAt(plot)) onPlot = true;
    });
    expect(state.felled[plot]).toBe(1);
    expect(onPlot).toBe(true);
    expect(homesOf(state.zones)).toHaveLength(1);
    // Its log went into it: none lies about.
    expect(total(town.view(T0).items, LOG)).toBe(0);
  });
});

/** The town after `seconds` without anyone watching. */
function away(zones: ZoneGrid, jobs: TownData['jobs'], seconds: number, items: Items | null) {
  return catchUp(
    {
      zones,
      felled: null,
      items,
      staff: null,
      jobs,
      people: 4,
      seed: 7,
      grown: new Uint8Array(REACH_CELLS),
      flat: (i) => code(hall.col + cellAt(i)[0]) === 1,
      door: cellIndex(0, 2),
    },
    seconds,
  );
}

/** Two single plots by the town hall and the pair further out: the founders get a home of 2 × 1 and two of one cell. */
const MIXED = [998, 1001].reduce((z, col) => applyZones(z, hall, { col0: col, row0: 504, col1: col, row1: 504 }, RESIDENTIAL, false, code), PAIR as ZoneGrid);

describe('big homes first', () => {
  it('go up before smaller ones nearer by, at home and while away', () => {
    const items = () => lying([LOG, 9, 995, 503]);
    const { town, state } = liveTown(MIXED, { build: 2 }, items());
    let first: number[] = [];
    run(town, T0, 600, () => {
      if (!first.length) first = homesOf(state.zones).map((b) => b.w * b.h);
    });
    expect(first).toEqual([2]);
    expect(homesOf(state.zones).map((b) => b.w * b.h).sort()).toEqual([1, 1, 2]);
    let seconds = 0;
    let built: number[] = [];
    while (!built.length && seconds < 600) built = homesOf(away(MIXED, { build: 1 }, (seconds += 5), items()).zones).map((b) => b.w * b.h);
    expect(built).toEqual([2]);
  });
});

describe('time away', () => {
  it('builds nothing without the things it takes', () => {
    const after = away(PAIR, { build: 2 }, 3600, null);
    expect(homesOf(after.zones)).toHaveLength(0);
    expect(after.changed.zones).toBe(false);
  });

  it('brings the logs from where they lie, builds, and uses them up; the walk takes its time', () => {
    const items = lying([LOG, 3, 990, 503]);
    const quick = away(PAIR, { build: 1 }, 25, items);
    // Fifteen cells away and back for each of the two logs: not done in under half a minute.
    expect(homesOf(quick.zones)).toHaveLength(0);
    const after = away(PAIR, { build: 1 }, 600, items);
    expect(homesOf(after.zones)).toHaveLength(1);
    // Two logs went into the home, and the third into the first of its beds.
    expect(total(after.items, LOG)).toBe(0);
    expect(after.changed.items).toBe(true);
    // The farm and the sawmill take stone as well.
    let zones = applyFarm(null, hall, 990, 502, true, code)!;
    zones = applySawmill(zones, hall, 1003, 505, code)!;
    const stocked = lying([LOG, 9, 995, 506], [STONE, 3, 996, 506]);
    const built = away(zones, { build: 2 }, 3600, stocked);
    // Stone for one of the two only: one is built, and the other waits with what it has.
    const done = layoutOf(built.zones).buildings.filter((b) => !b.planned);
    expect(done).toHaveLength(1);
    expect(total(built.items, STONE)).toBe(1);
    expect(total(built.items, LOG)).toBe(9 - (done[0].kind === 'farm' ? 4 : 2));
  });
});
