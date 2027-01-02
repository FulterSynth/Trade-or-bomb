import { pastBorder } from '../src/cells';
import { afterEach, describe, expect, it } from 'vitest';
import { frontOf } from '../src/buildings';
import { GRID_COLS, TERRITORY_R2 } from '../src/config';
import { GROUND_STACK, type Items, kindOn, LOG, noItems, SEED, setThings, STACK, STONE, thingsOn, totalOf, WHEAT } from '../src/items';
import { type Crops, decodeCrops, GROW_SECONDS, noCrops } from '../src/crops';
import { type GatherGrid, REACH_CELLS, reachAt, reachOf } from '../src/gather';
import { CHUNK_CELLS, chunkId, decodeChunk, inChunk, WAY_CELLS, WAY_DOOMED, WAY_PLAN, WAY_ROAD, wayAtCell, type WayChunks, wayPlanned, wayLeft, wayOf, zoneOf } from '../src/ways';
import type { Point } from '../src/buildings';
import { type CaughtUp, catchUp } from '../src/offline';
import { runOfflineAsync } from '../src/offline-runner';
import { BUILD_ROAD, CHOP_TREE, setCrowd, Town, type TownData } from '../src/people';
import { UNBUILD_ROAD } from '../src/work';
import { cellAt, cellIndex, COST_ITEMS, groundOf, route, underHall } from '../src/routes';
import { STORE_GROUND } from '../src/stock';
import { CLEARING } from '../src/trees';
import {
  applyFarm,
  applyFields,
  applyRoads,
  applySawmill,
  applySow,
  applyZones,
  farmWorked,
  FIELD,
  FIELD_SOWN,
  FIELD_TILLED,
  FIELD_TO_SOW,
  gapTo,
  isHome,
  layoutOf,
  RESIDENTIAL,
  ROAD,
  ROAD_PLAN,
  SAWMILL,
  WAREHOUSE,
  ZONE_CELLS,
  isRoad,
  zoneCount,
  type ZoneGrid,
  zoneIndex,
} from '../src/zones';
import { NO_STORES } from '../src/stores';
import { awayStores, fitGrid, sawTies } from './fit';

const hall = { key: '27_13', col: 1000, row: 500 };
// Flat land with a sea east of column 1008.
const code = (col: number) => (col < 1008 ? 1 : 0);
const T0 = 1_800_000_000_000;
const OLD = T0 - 3_600_000;
/** Trees: three on every cell east of column 1003 and north of row 500, inside the territory. */
const woodsGrown = (col: number, row: number) => (col >= 1003 && row <= 499 ? 3 : 0);

function run(town: Town, from: number, seconds: number, each?: (now: number) => void): number {
  let now = from;
  for (let k = 0; k < seconds * 10; k++) {
    now += 100;
    town.advance(now);
    each?.(now);
  }
  return now;
}

/** A town whose finished work, felled trees and things moved go straight into its data, as the database would have them. */
function liveTown(
  zones: ZoneGrid,
  jobs: TownData['jobs'],
  over: { items?: Items; staff?: Map<number, number>; felled?: Uint8Array; crops?: Crops; gather?: GatherGrid; ways?: WayChunks } = {},
) {
  const state = {
    // Its working buildings with work places built in them (see fit.ts).
    zones: fitGrid(zones),
    felled: over.felled ?? new Uint8Array(ZONE_CELLS),
    items: over.items ?? noItems(),
    staff: over.staff ?? new Map<number, number>(),
    jobs,
    cut: [] as number[],
    reported: 0,
    ways: (over.ways ?? null) as WayChunks | null,
    waysStored: 0,
    gather: (over.gather ?? null) as GatherGrid | null,
    gatherStored: 0,
  };
  let version = 0;
  const data = (): TownData => ({
    zones: state.zones,
    jobs: state.jobs,
    founded: OLD,
    felled: state.felled,
    staff: state.staff,
    items: over.items ?? null,
    crops: over.crops,
    gather: state.gather,
    ways: state.ways,
    stores: { ...NO_STORES, fields: sawTies(state.zones) },
  });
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
      town.sync(data(), version);
    },
    {
      grown: woodsGrown,
      felled: (index, grown) => {
        expect(state.felled[index]).toBeLessThan(grown);
        const next = state.felled.slice();
        next[index]++;
        state.felled = next;
        state.cut.push(index);
        town.sync(data(), version);
      },
    },
    {
      onItems: (items) => {
        state.items = items;
        state.reported++;
      },
      onWays: (chunk, text) => {
        const next = new Map(state.ways ?? []);
        const read = text === null ? null : decodeChunk(text);
        if (read) next.set(chunk, read);
        else next.delete(chunk);
        state.ways = next.size ? next : null;
        state.waysStored++;
        town.sync(data(), version);
      },
      onGather: (marks) => {
        state.gather = marks;
        state.gatherStored++;
        town.sync(data(), version);
      },
    },
  );
  town.sync(data(), version);
  return { town, state, resync: () => town.sync(data(), ++version) };
}

/** Road past the border planned on cells (with the trees standing on each), or laid already, chunk by chunk as stored. */
function planWays(cells: { col: number; row: number; trees?: number; laid?: boolean }[]): WayChunks {
  const ways = new Map<number, Uint8Array>();
  for (const { col, row, trees, laid } of cells) {
    const id = chunkId(col, row);
    if (!ways.has(id)) ways.set(id, new Uint8Array(CHUNK_CELLS));
    ways.get(id)![inChunk(col, row)] = laid ? WAY_ROAD : wayPlanned(trees ?? 0);
  }
  return ways;
}

/** Things of a kind (logs unless said) lying about in a town now, and how many of them its people carry. */
function count(town: Town, kind = LOG): { lying: number; carried: number; cells: number[] } {
  const view = town.view(T0);
  let lying = 0;
  const cells: number[] = [];
  let bad = 0;
  for (let i = 0; i < ZONE_CELLS; i++) {
    const n = thingsOn(view.items, i);
    if (!n) continue;
    if (n > STACK) bad++;
    const here = view.items.subarray(i * STACK, i * STACK + n).filter((v) => v === kind).length;
    if (!here) continue;
    lying += here;
    cells.push(i);
  }
  if (bad) expect(bad, 'cells with more than a stack').toBe(0);
  return { lying, carried: view.walkers.filter((w) => w.load === kind).length, cells };
}

const at = (col: number, row: number) => zoneIndex(hall, col, row);
/** The map cell of a cell of the hall's square. */
const colRow = (i: number): [number, number] => {
  const [dc, dr] = cellAt(i);
  return [hall.col + dc, hall.row + dr];
};

afterEach(() => setCrowd(null));

describe('things on the ground', () => {
  it('builders fell the trees where a home is to stand, build it of four of their logs, and leave the rest lying close by', () => {
    // Four plots in the woods: room for the four founders' home of 2 × 2.
    const zones = applyZones(null, hall, { col0: 1004, row0: 496, col1: 1005, row1: 497 }, RESIDENTIAL, false, code);
    const site = [at(1004, 496), at(1005, 496), at(1004, 497), at(1005, 497)];
    const { town, state } = liveTown(zones, { build: 2 });
    // The trees on the plots stand until they are felled.
    expect(site.every((i) => town.treesAt(i) === 3)).toBe(true);
    let felledFirst = true;
    let worst = 0;
    // Twelve trees of three minutes each, two builders (one a cell at a time), then the home.
    run(town, T0, 6 * CHOP_TREE + 600, () => {
      const things = count(town);
      worst = Math.max(worst, things.lying + things.carried - state.cut.length);
      // Nothing is built while a tree still stands there.
      if (zoneCount(state.zones, RESIDENTIAL) < 4 && site.some((i) => state.felled[i] < 3)) felledFirst = false;
    });
    expect(felledFirst).toBe(true);
    // No log is ever made up.
    expect(worst).toBe(0);
    expect(site.map((i) => state.felled[i])).toEqual([3, 3, 3, 3]);
    expect(layoutOf(state.zones).buildings.some((b) => b.kind === 'home' && b.w === 2 && b.h === 2)).toBe(true);
    // The home took a log a cell: eight of the twelve are left.
    const { lying, carried, cells } = count(town);
    expect(lying + carried).toBe(8);
    // The logs lie close by: off the home, off the trees, a few cells away at most.
    for (const i of cells) {
      expect(isHome(state.zones[i])).toBe(false);
      expect(town.treesAt(i)).toBe(0);
      const [dc, dr] = cellAt(i);
      expect(Math.max(Math.abs(dc - 4.5), Math.abs(dr + 3.5))).toBeLessThan(6);
    }
  });

  it('builders fell the trees on warehouse ground, and the logs lie there: nobody keeps moving them about', () => {
    // A warehouse marked in the woods, and builders only (nobody to carry things).
    const zones = applyZones(null, hall, { col0: 1004, row0: 496, col1: 1005, row1: 496 }, WAREHOUSE, false, code);
    const store = [at(1004, 496), at(1005, 496)];
    const { town, state } = liveTown(zones, { build: 2 });
    expect(store.every((i) => town.treesAt(i) === 3)).toBe(true);
    let now = run(town, T0, 3 * CHOP_TREE + 240);
    expect(store.map((i) => state.felled[i])).toEqual([3, 3]);
    const settled = count(town);
    expect(settled.lying).toBe(6);
    expect(settled.carried).toBe(0);
    // From then on the logs stay where they were put down, on the warehouse among them.
    const before = town.view(now).items.slice();
    let moves = 0;
    now = run(town, now, 120, () => {
      if (count(town).carried) moves++;
    });
    expect(moves).toBe(0);
    expect([...town.view(now).items]).toEqual([...before]);
    expect(store.some((i) => thingsOn(before, i) > 0)).toBe(true);
  });

  it('carriers take the logs lying about to the warehouse, one at a time, three to a cell', () => {
    let zones = applyZones(null, hall, { col0: 994, row0: 504, col1: 995, row1: 505 }, WAREHOUSE, false, code);
    zones = applyZones(zones, hall, { col0: 994, row0: 504, col1: 994, row1: 504 }, WAREHOUSE, false, code);
    const items = noItems();
    setThings(items, at(1004, 504), LOG, 2);
    setThings(items, at(1005, 505), LOG, 2);
    setThings(items, at(996, 495), LOG, 1);
    const { town, state } = liveTown(zones, { transport: 2 }, { items });
    let most = 0;
    let lost = 0;
    run(town, T0, 400, () => {
      const things = count(town);
      most = Math.max(most, things.carried);
      if (things.lying + things.carried !== 5) lost++;
    });
    expect(lost).toBe(0);
    expect(most).toBeGreaterThan(0);
    const { lying, carried, cells } = count(town);
    expect(carried).toBe(0);
    expect(lying).toBe(5);
    // All five logs fit on one warehouse cell (9 piles × 3 = 27 per cell).
    expect(cells.every((i) => state.zones[i] === WAREHOUSE)).toBe(true);
    expect(cells).toHaveLength(1);
    // The owner's browser reported the things moved, and what it reported is what lies there.
    expect(state.reported).toBeGreaterThan(0);
    expect([...state.items]).toEqual([...town.view(T0).items]);
  });

  it('a sawmill lays its logs down by it, and its work waits while there is no room left there', () => {
    const zones = applySawmill(null, hall, 1003, 501, code)!;
    const anchor = at(1003, 501);
    zones[anchor] = SAWMILL;
    const mill = layoutOf(zones).buildings[0];
    // Its yard cleared of trees already, and full of logs but for two places.
    const felled = new Uint8Array(ZONE_CELLS);
    for (let i = 0; i < ZONE_CELLS; i++) {
      const gap = gapTo(mill, i);
      if (gap >= 1 && gap <= 2) felled[i] = 3;
    }
    const town0 = liveTown(zones, null, { felled }).town;
    const items = noItems();
    let left = 2;
    const door = cellIndex(Math.floor(frontOf(mill)[0]), mill.dr + mill.h);
    for (let i = 0; i < ZONE_CELLS; i++) {
      const gap = gapTo(mill, i);
      if (gap < 1 || gap > 2 || town0.treesAt(i) > 0 || zones[i] !== 0 || i === door || underHall(...cellAt(i))) continue;
      setThings(items, i, LOG, GROUND_STACK - Math.min(left, 1));
      left -= Math.min(left, 1);
    }
    const before = totalOf(items);
    const { town, state, resync } = liveTown(zones, { work: 2 }, { items, staff: new Map([[anchor, 2]]), felled });
    let now = run(town, T0, CHOP_TREE + 240);
    // Two trees felled, their logs laid down by the sawmill, and nothing more.
    expect(state.cut).toHaveLength(2);
    const lying = count(town).lying;
    expect(lying).toBe(before + 2);
    now = run(town, now, 120);
    expect(state.cut).toHaveLength(2);
    // Carriers and a warehouse: logs go, and the work goes on.
    state.zones = applyZones(state.zones, hall, { col0: 994, row0: 504, col1: 997, row1: 507 }, WAREHOUSE, false, code);
    state.jobs = { transport: 2, work: 2 };
    resync();
    run(town, now, 3 * CHOP_TREE + 300);
    expect(state.cut.length).toBeGreaterThan(4);
    const after = count(town);
    expect(after.lying + after.carried).toBe(before + state.cut.length);
    expect(after.cells.filter((i) => state.zones[i] === WAREHOUSE).length).toBeGreaterThan(0);
  });

  it('a sawmill in thick woods first clears its own yard of trees, so its work never gets stuck', () => {
    // Deep in the woods: trees on every cell round it (the sawmill's own cells were cleared by its builders).
    const zones = applySawmill(null, hall, 1004, 495, code)!;
    const anchor = at(1004, 495);
    zones[anchor] = SAWMILL;
    const mill = layoutOf(zones).buildings[0];
    const yard: number[] = [];
    for (let i = 0; i < ZONE_CELLS; i++) {
      const gap = gapTo(mill, i);
      if (gap >= 1 && gap <= 2 && zones[i] === 0 && woodsGrown(...colRow(i)) > 0) yard.push(i);
    }
    expect(yard.length).toBeGreaterThan(8);
    const { town, state } = liveTown(zones, { work: 2 }, { staff: new Map([[anchor, 2]]) });
    let lost = 0;
    run(town, T0, 6 * CHOP_TREE + 300, () => {
      const things = count(town);
      if (things.lying + things.carried !== state.cut.length) lost++;
    });
    expect(lost).toBe(0);
    expect(state.cut.length).toBeGreaterThan(10);
    // Some of its yard is clear of trees now, and logs lie there.
    const clear = yard.filter((i) => town.treesAt(i) === 0);
    expect(clear.length).toBeGreaterThan(0);
    expect(clear.some((i) => town.itemsAt(i) > 0)).toBe(true);
    expect(town.posts()[0].stalled).toBe(false);
  });

  it('people go round things lying on the ground when there is a way round', () => {
    const items = noItems();
    // A wall of logs from row -6 to row 6 at column 5, but for a gap at row 3.
    for (let dr = -6; dr <= 6; dr++) if (dr !== 3) setThings(items, cellIndex(5, dr), LOG, 3);
    const ground = groundOf(hall, null, code, () => 0, (i) => thingsOn(items, i));
    expect(ground.cost[cellIndex(5, 0)]).toBe(COST_ITEMS);
    const cost = Uint8Array.from({ length: WAY_CELLS }, (_, w) => (zoneOf(w) < 0 ? 0 : ground.cost[zoneOf(w)]));
    const cells = route(cost, wayOf(cellIndex(3, 0)), wayOf(cellIndex(7, 0)))!.map(zoneOf);
    expect(cells.some((i) => i === cellIndex(5, 3))).toBe(true);
    expect(cells.some((i) => thingsOn(items, i) > 0)).toBe(false);
  });

  it('a farm’s workers till its marked fields, felling the trees on them first, and sow those marked to sow with seed fetched from where it lies', () => {
    let zones = applyFarm(null, hall, 1003, 501, true, code)!;
    const anchor = at(1003, 501);
    zones[anchor] = farmWorked(zones[anchor] + 2, false);
    // Fields north of it, in the woods.
    zones = applyFields(zones, hall, { col0: 1003, row0: 499, col1: 1005, row1: 500 }, anchor, false, code);
    expect(zoneCount(zones, FIELD)).toBe(6);
    // Three sacks of seed lie west of the town hall (no wild wheat grows this far north to gather more).
    const items = noItems();
    setThings(items, at(996, 503), SEED, 3);
    const { town, state, resync } = liveTown(zones, { work: 2 }, { staff: new Map([[anchor, 2]]), items });
    expect(town.wildCount).toBe(0);
    // Nine trees on three wooded field cells, a worker a cell at a time.
    let now = run(town, T0, 6 * CHOP_TREE + 360);
    expect(zoneCount(state.zones, FIELD_TILLED)).toBe(6);
    // The three wooded field cells had their trees felled, and the logs lie about.
    expect(state.cut).toHaveLength(9);
    expect(count(town).lying + count(town).carried).toBe(9);
    // Nothing is marked to sow yet: the seed stays where it lies.
    expect(count(town, SEED).lying).toBe(3);
    state.zones = applySow(state.zones, hall, { col0: 1003, row0: 499, col1: 1004, row1: 500 }, anchor, false);
    expect(zoneCount(state.zones, FIELD_TO_SOW)).toBe(4);
    resync();
    now = run(town, now, 140);
    // Three sacks for four cells: three are sown, one waits for seed.
    expect(zoneCount(state.zones, FIELD_SOWN)).toBe(3);
    expect(zoneCount(state.zones, FIELD_TO_SOW)).toBe(1);
    expect(zoneCount(state.zones, FIELD_TILLED)).toBe(2);
    expect(count(town, SEED).lying + count(town, SEED).carried).toBe(0);
  });

  it('sown wheat ripens, its sheaves and then a seed a plant are cut and laid by the farm, and the seed sows the beds again', () => {
    let zones = applyFarm(null, hall, 990, 502, true, code)!;
    const farm = at(990, 502);
    zones[farm] = farmWorked(zones[farm] + 2, false);
    zones = applyFields(zones, hall, { col0: 990, row0: 504, col1: 992, row1: 504 }, farm, false, code);
    const fields = [990, 991, 992].map((col) => at(col, 504));
    // Three beds of two plants each, nearly ripe.
    const crops = noCrops();
    for (const i of fields) {
      zones[i] = FIELD_SOWN;
      crops.growth[i] = 1 - 20 / GROW_SECONDS;
      crops.plants[i] = 2;
    }
    const { town, state } = liveTown(zones, { work: 2 }, { staff: new Map([[farm, 2]]), crops });
    // So far north the land is poor: a sheaf a bed, and a seed back from each plant.
    expect(fields.every((i) => town.fertilityAt(i) < 0.5)).toBe(true);
    let now = run(town, T0, 15);
    expect(fields.every((i) => town.cropState.units[i] === 0 && town.cropState.growth[i] > 0.99)).toBe(true);
    /** Seeds lying about or carried, left to cut on ripe beds (they come last), and the plants of the beds growing. */
    const seeds = () => {
      const seed = count(town, SEED);
      let inBeds = 0;
      for (const i of fields) {
        if (state.zones[i] !== FIELD_SOWN) continue;
        const c = town.cropState;
        inBeds += c.units[i] > 0 ? Math.min(c.units[i], c.plants[i]) : Math.max(1, c.plants[i]);
      }
      return seed.lying + seed.carried + inBeds;
    };
    let seedKept = true;
    let ripe = 0;
    now = run(town, now, 180, () => {
      if (seeds() !== 6) seedKept = false;
      ripe = Math.max(ripe, ...fields.map((i) => town.cropState.units[i]));
    });
    expect(ripe).toBe(3);
    expect(seedKept).toBe(true);
    // All three were cut: a sheaf each lies by the farm, and the beds are sown again with the six seeds.
    const wheat = count(town, WHEAT);
    expect(wheat.lying + wheat.carried).toBe(3);
    const mill = layoutOf(state.zones).buildings.find((b) => b.kind === 'farm')!;
    expect(wheat.cells.every((i) => gapTo(mill, i) <= 2)).toBe(true);
    expect(zoneCount(state.zones, FIELD_SOWN)).toBe(3);
    const plants = fields.map((i) => town.cropState.plants[i]);
    expect(plants.reduce((a, b) => a + b, 0)).toBe(6);
    expect(plants.every((n) => n >= 1)).toBe(true);
    expect(count(town, SEED).lying + count(town, SEED).carried).toBe(0);
    run(town, now, 10);
  });

  it('a bed takes nine plants: workers carrying seed sow the beds marked to sow first, then more into those still short', () => {
    let zones = applyFarm(null, hall, 990, 502, true, code)!;
    const farm = at(990, 502);
    zones[farm] = farmWorked(zones[farm] + 2, false);
    zones = applyFields(zones, hall, { col0: 990, row0: 504, col1: 991, row1: 504 }, farm, false, code);
    const beds = [at(990, 504), at(991, 504)];
    for (const i of beds) zones[i] = FIELD_TO_SOW;
    const items = noItems();
    setThings(items, at(995, 503), SEED, 9);
    setThings(items, at(995, 504), SEED, 4);
    const { town, state } = liveTown(zones, { work: 3 }, { staff: new Map([[farm, 3]]), items });
    run(town, T0, 240);
    // Thirteen seeds: both beds sown, no more than nine plants a bed; none lost.
    expect(beds.every((i) => state.zones[i] === FIELD_SOWN)).toBe(true);
    const plants = beds.map((i) => town.cropState.plants[i]);
    expect(plants[0] + plants[1]).toBe(13);
    expect(Math.max(...plants)).toBeLessThanOrEqual(9);
    expect(count(town, SEED).lying + count(town, SEED).carried).toBe(0);
  });

  it('workers in no working building’s slot fell the trees marked to gather, and only those, and leave the logs close by', () => {
    const gather = new Uint8Array(ZONE_CELLS);
    const marked = [at(1004, 496), at(1005, 496), at(1004, 497)];
    for (const i of marked) gather[i] = LOG;
    const { town, state } = liveTown(new Uint8Array(ZONE_CELLS), { work: 2 }, { gather });
    expect(town.freeWorkers()).toBe(0);
    let now = run(town, T0, 5);
    expect(town.freeWorkers()).toBe(2);
    // Three minutes a tree: a felling under way shows how far along it is, over the tree.
    let shown = 0;
    let most = 0;
    now = run(town, now, 6 * CHOP_TREE + 240, (t) => {
      const felling = town.view(t).felling;
      shown = Math.max(shown, felling.size);
      for (const { share, trees } of felling.values()) {
        most = Math.max(most, share);
        expect(trees).toBeGreaterThan(0);
      }
    });
    expect(shown).toBeGreaterThan(0);
    expect(shown).toBeLessThanOrEqual(2);
    expect(most).toBeGreaterThan(0.95);
    expect(most).toBeLessThanOrEqual(1);
    // All nine trees of the marked cells are down, and no other tree.
    expect(state.cut.length).toBe(9);
    expect(state.cut.every((i) => marked.includes(i))).toBe(true);
    expect(marked.every((i) => town.treesAt(i) === 0)).toBe(true);
    expect(town.treesAt(at(1006, 496))).toBe(3);
    // Done once: each mark went as its cell's trees were down, and that was stored.
    expect(state.gather?.some((v) => v !== 0)).toBe(false);
    expect(state.gatherStored).toBeGreaterThan(0);
    // Every log lies close to where it was felled.
    const { lying, carried, cells } = count(town);
    expect(lying + carried).toBe(9);
    for (const i of cells) {
      const [col, row] = colRow(i);
      expect(Math.hypot(col - 1004.5, row - 496.5)).toBeLessThan(5);
    }
    void now;
  });

  it('workers in no slot walk past the border to fell the trees marked there, and bring the logs home', () => {
    const gather = new Uint8Array(REACH_CELLS);
    const out = [reachOf(hall, 1005, 482), reachOf(hall, 1006, 482)];
    for (const g of out) gather[g] = LOG;
    const { town, state } = liveTown(new Uint8Array(ZONE_CELLS), { work: 2 }, { gather, felled: new Uint8Array(REACH_CELLS) });
    expect(out.every((g) => town.resourceAt(g).trees === 3)).toBe(true);
    let now = run(town, T0, 5);
    let seen = 0;
    now = run(town, now, 4 * CHOP_TREE + 600, (t) => {
      // The axe at work past the border shows over the tree there too.
      for (const cell of town.view(t).felling.keys()) if (Math.floor(cell / GRID_COLS) === 482) seen++;
    });
    expect(seen).toBeGreaterThan(0);
    expect(state.cut.length).toBe(6);
    expect(state.cut.every((g) => out.includes(g))).toBe(true);
    expect(out.every((g) => town.treesAt(g) === 0 && state.felled[g] === 3)).toBe(true);
    expect(state.gather?.some((v) => v !== 0)).toBe(false);
    // Every log is home: lying in the territory, or on its way there.
    const { lying, carried, cells } = count(town);
    expect(lying + carried).toBe(6);
    expect(lying).toBeGreaterThan(0);
    for (const i of cells) {
      const [dc, dr] = cellAt(i);
      expect(dc * dc + dr * dr).toBeLessThanOrEqual(TERRITORY_R2);
    }
    void now;
  });

  it('a worker gathers a marked cell whole before starting on the next', () => {
    const gather = new Uint8Array(ZONE_CELLS);
    const marked = [at(1004, 496), at(1006, 496)];
    for (const i of marked) gather[i] = LOG;
    const { town, state } = liveTown(new Uint8Array(ZONE_CELLS), { work: 1 }, { gather });
    run(town, T0, 6 * CHOP_TREE + 240);
    expect(state.cut).toHaveLength(6);
    // Three trees of one cell, then three of the other.
    expect(new Set(state.cut.slice(0, 3)).size).toBe(1);
    expect(new Set(state.cut.slice(3)).size).toBe(1);
    expect(state.cut[0]).not.toBe(state.cut[3]);
  });

  it('a tree half felled stays half felled: whoever comes back to it carries on, and the page keeps it', () => {
    const gather = new Uint8Array(ZONE_CELLS);
    const cell = at(1004, 496);
    gather[cell] = LOG;
    const { town, state, resync } = liveTown(new Uint8Array(ZONE_CELLS), { work: 1 }, { gather });
    const [col, row] = colRow(cell);
    const felling = (t: number) => town.view(t).felling.get(row * GRID_COLS + col)?.share ?? 0;
    let now = T0;
    for (let k = 0; k < 4000 && felling(now) < 0.5; k++) now = run(town, now, 0.1);
    const half = felling(now);
    expect(half).toBeGreaterThanOrEqual(0.5);
    expect(state.cut).toHaveLength(0);
    // Off to carry things for a while: the work done on the tree stays.
    state.jobs = { transport: 1 };
    resync();
    now = run(town, now, 30);
    expect(felling(now)).toBeCloseTo(half, 5);
    // The page keeps it too, and takes it up again when it opens.
    const saved = town.state()!;
    expect(saved.felling).toEqual([[cell, expect.closeTo(half * CHOP_TREE, 1)]]);
    const again = new Town(hall, true, code, () => {}, { grown: woodsGrown, felled: () => {} }, { saved: () => saved });
    again.sync({ zones: state.zones, jobs: state.jobs, founded: OLD, felled: state.felled, items: null, gather: state.gather, clock: saved.at - 1000, ready: true }, 0);
    again.advance(saved.at + 100);
    again.advance(saved.at + 200);
    expect(again.view(saved.at + 200).felling.get(row * GRID_COLS + col)?.share).toBeCloseTo(half, 2);
    // Back to work: the rest of the tree, not a whole one again.
    state.jobs = { work: 1 };
    resync();
    now = run(town, now, (1 - half) * CHOP_TREE + 40);
    expect(state.cut).toEqual([cell]);
  });

  it('workers in no slot gather the wild wheat marked a tuft at a time, a seed each, until none is left: it does not grow back, and the marks go', () => {
    // A steppe town far enough south for wild wheat.
    const south = { key: '1880_376', col: 67699, row: 13567 };
    let town!: Town;
    const probe = { zones: new Uint8Array(ZONE_CELLS), jobs: { work: 2 }, founded: OLD, felled: new Uint8Array(ZONE_CELLS), items: null, staff: null } satisfies TownData;
    let data: TownData = probe;
    // What is gathered goes into the data, as the database would have it.
    const taken: number[] = [];
    const felled = (index: number, grown: number) => {
      const next = (data.felled ?? new Uint8Array(ZONE_CELLS)).slice();
      if (next[index] >= grown) return;
      next[index]++;
      taken.push(index);
      data = { ...data, felled: next };
      town.sync(data, 0);
    };
    town = new Town(south, true, () => 1, () => {}, { grown: () => 0, felled }, {
      onGather: (grid) => {
        data = { ...data, gather: grid };
        town.sync(data, 0);
      },
    });
    town.sync(probe, 0);
    const wild: number[] = [];
    for (let i = 0; i < ZONE_CELLS && wild.length < 2; i++) if (town.resourceAt(i).wild && Math.hypot(...cellAt(i)) < 10) wild.push(i);
    expect(wild.length).toBe(2);
    const tufts = wild.map((i) => town.resourceAt(i).tufts);
    expect(tufts.every((n) => n >= 3 && n <= 4)).toBe(true);
    const gather = new Uint8Array(ZONE_CELLS);
    for (const i of wild) gather[i] = SEED;
    data = { ...probe, gather };
    town.sync(data, 0);
    const seedsNow = (now: number) => {
      const view = town.view(now);
      let seeds = view.walkers.filter((w) => w.load === SEED).length;
      seeds += totalOf(view.items, SEED);
      return seeds;
    };
    let now = run(town, T0, 240);
    // Every tuft gathered, a seed each, and the wild wheat gone with its marks.
    expect(seedsNow(now)).toBe(tufts[0] + tufts[1]);
    expect(wild.map((i) => taken.filter((j) => j === i).length)).toEqual(tufts);
    expect(wild.every((i) => !town.resourceAt(i).wild && town.resourceAt(i).tufts === 0)).toBe(true);
    expect(wild.every((i) => !data.gather![i])).toBe(true);
    // Nothing grows back.
    now = run(town, now, 300);
    expect(wild.every((i) => !town.resourceAt(i).wild)).toBe(true);
    expect(seedsNow(now)).toBe(tufts[0] + tufts[1]);
  });

  it('a cell with a tree and wild wheat marked once gives both: the tree first, then a seed from each tuft, and its mark goes', () => {
    const south = { key: '1880_376', col: 67699, row: 13567 };
    // One tree on every cell, wild wheat wherever the land has it.
    const marks: GatherGrid[] = [];
    let town!: Town;
    const probe = { zones: new Uint8Array(ZONE_CELLS), jobs: { work: 1 }, founded: OLD, felled: new Uint8Array(ZONE_CELLS), items: null, staff: null } satisfies TownData;
    let data: TownData = probe;
    // What is felled goes into the data, as the database would have it.
    const felled = (index: number, grown: number) => {
      const next = (data.felled ?? new Uint8Array(ZONE_CELLS)).slice();
      if (next[index] >= grown) return;
      next[index]++;
      data = { ...data, felled: next };
      town.sync(data, 0);
    };
    town = new Town(south, true, () => 1, () => {}, { grown: () => 1, felled }, {
      onGather: (grid) => {
        marks.push(grid);
        data = { ...data, gather: grid };
        town.sync(data, 0);
      },
    });
    town.sync(probe, 0);
    let cell = -1;
    for (let i = 0; i < ZONE_CELLS && cell < 0; i++) {
      const res = town.resourceAt(i);
      if (res.wild && res.trees > 0 && Math.hypot(...cellAt(i)) < 10) cell = i;
    }
    expect(cell).toBeGreaterThanOrEqual(0);
    const gather = new Uint8Array(ZONE_CELLS);
    gather[cell] = LOG;
    data = { ...probe, gather };
    town.sync(data, 0);
    const tufts = town.resourceAt(cell).tufts;
    expect(tufts).toBeGreaterThanOrEqual(1);
    expect(tufts).toBeLessThanOrEqual(3);
    // Nothing to gather from the wild wheat while the tree stands among it.
    expect(town.resourceAt(cell).ready).toBe(false);
    const now = run(town, T0, CHOP_TREE + 180);
    // The tree is down, every tuft of the wild wheat gathered, and the mark has gone (seed next once the tree was down).
    expect(town.treesAt(cell)).toBe(0);
    expect(town.resourceAt(cell).wild).toBe(false);
    expect(data.felled![cell]).toBe(1 + tufts);
    expect(marks.some((g) => g[cell] === SEED)).toBe(true);
    expect(marks[marks.length - 1][cell]).toBe(0);
    const view = town.view(now);
    const carried = (kind: number) => view.walkers.filter((w) => w.load === kind).length;
    let logs = carried(LOG);
    let seeds = carried(SEED);
    logs += totalOf(view.items, LOG);
    seeds += totalOf(view.items, SEED);
    expect([logs, seeds]).toEqual([1, tufts]);
  });

  it('builders fell the trees on road planned past the border, carry the logs home, and lay it a cell a minute', () => {
    // North of the hall out of the country (17 to 22 cells away), and two cells of it in the woods.
    const open = [17, 18, 19, 20, 21, 22].map((n) => ({ col: 1000, row: 500 - n }));
    const wooded = [1004, 1005].map((col) => ({ col, row: 482, trees: 3 }));
    const { town, state } = liveTown(new Uint8Array(ZONE_CELLS), { build: 2 }, { ways: planWays([...open, ...wooded]) });
    let farthest = 0;
    let laying = 0;
    let felling = 0;
    // Six trees of three minutes each and eight cells of a minute each, for two builders.
    run(town, T0, 3 * CHOP_TREE + 4 * BUILD_ROAD + 600, (t) => {
      for (const p of town.snapshot()) farthest = Math.max(farthest, -p.y);
      const view = town.view(t);
      laying = Math.max(laying, view.wayProgress.size);
      felling = Math.max(felling, view.felling.size);
    });
    // The work showed as it went.
    expect(laying).toBeGreaterThan(0);
    expect(felling).toBeGreaterThan(0);
    // People went out of the country.
    expect(farthest).toBeGreaterThan(18);
    // The six trees on it are down, stored with the road, and their logs lie at home.
    expect(state.waysStored).toBeGreaterThan(0);
    for (const { col, row } of wooded) expect(wayLeft(wayAtCell(state.ways, col, row))).toBe(0);
    const { lying, carried, cells } = count(town);
    expect(lying + carried).toBe(6);
    for (const i of cells) {
      const [dc, dr] = cellAt(i);
      expect(dc * dc + dr * dr).toBeLessThanOrEqual(TERRITORY_R2);
    }
    // All of it was laid.
    expect([...open, ...wooded].every(({ col, row }) => wayAtCell(state.ways, col, row) === WAY_ROAD)).toBe(true);
  });

  it('road past the border half laid stays half laid when the page opens again', () => {
    const road = [17, 18, 19].map((n) => ({ col: 1000, row: 500 - n }));
    const { town, state } = liveTown(new Uint8Array(ZONE_CELLS), { build: 1 }, { ways: planWays(road) });
    const shown = (t: Town, now: number) => Math.max(0, ...t.view(now).wayProgress.values());
    let now = T0;
    for (let k = 0; k < 4000 && shown(town, now) < 0.5; k++) now = run(town, now, 0.1);
    const half = shown(town, now);
    expect(half).toBeGreaterThanOrEqual(0.5);
    expect(half).toBeLessThan(0.6);
    const saved = town.state()!;
    expect(saved.outLaid).toHaveLength(1);
    const again = new Town(hall, true, code, () => {}, { grown: woodsGrown, felled: () => {} }, { saved: () => saved });
    again.sync({ zones: state.zones, jobs: state.jobs, founded: OLD, felled: state.felled, items: null, ways: state.ways, clock: saved.at - 1000, ready: true }, 0);
    again.advance(saved.at + 100);
    again.advance(saved.at + 200);
    expect(shown(again, saved.at + 200)).toBeCloseTo(half, 2);
  });

  it('road goes on as far as it is planned: builders clear it and lay it all the way', () => {
    // From the border straight north to 70 cells from the hall, far past where people walk off the road.
    const road: { col: number; row: number; trees?: number }[] = [];
    for (let dr = 17; dr <= 70; dr++) road.push({ col: 1000, row: 500 - dr });
    // Woods on it near home and far out: the logs from both are carried back.
    road[30 - 17].trees = 3;
    road[60 - 17].trees = 2;
    road[61 - 17].trees = 1;
    const { town, state } = liveTown(new Uint8Array(ZONE_CELLS), { build: 3 }, { ways: planWays(road) });
    let farthest = 0;
    run(town, T0, 2400, () => {
      for (const p of town.snapshot()) farthest = Math.max(farthest, -p.y);
    });
    expect(farthest).toBeGreaterThan(65);
    expect(road.every(({ col, row }) => wayAtCell(state.ways, col, row) === WAY_ROAD)).toBe(true);
    // Every log was carried back, those from far out too.
    const { lying, carried } = count(town);
    expect(lying + carried).toBe(6);
  });

  it('road past the border marked to take up stands till builders have taken it apart, from its far end home', () => {
    const road: { col: number; row: number; laid: boolean }[] = [];
    for (let dr = 17; dr <= 50; dr++) road.push({ col: 1000, row: 500 - dr, laid: true });
    const ways = planWays(road);
    for (const chunk of ways.values()) chunk.forEach((v, k) => v === WAY_ROAD && (chunk[k] = WAY_DOOMED));
    // A piece nobody can get to goes at once.
    const lone = planWays([{ col: 1000, row: 420, laid: true }]);
    for (const [id, chunk] of lone) {
      const into = (ways as Map<number, Uint8Array>).get(id) ?? new Uint8Array(CHUNK_CELLS);
      into[chunk.findIndex((v) => v !== 0)] = WAY_DOOMED;
      (ways as Map<number, Uint8Array>).set(id, into);
    }
    const { town, state } = liveTown(new Uint8Array(ZONE_CELLS), { build: 2 }, { ways });
    const left = () => road.filter(({ col, row }) => wayAtCell(state.ways, col, row) !== 0);
    let now = run(town, T0, UNBUILD_ROAD / 2);
    expect(left()).toHaveLength(road.length);
    let working = 0;
    for (let k = 0; k < 3000 && left().length; k++) {
      now = run(town, now, 1);
      working = Math.max(working, town.view(now).wayProgress.size);
      // What is left still joins on to home (a cell the second builder is at may stand past a gap).
      const rows = left().map(({ row }) => 500 - row);
      if (rows.length > 2) expect(Math.max(...rows) - 16 - rows.length).toBeLessThanOrEqual(1);
    }
    expect(left()).toHaveLength(0);
    expect(wayAtCell(state.ways, 1000, 420)).toBe(0);
    expect(working).toBeGreaterThan(0);
    // Two builders, half a minute a cell, and the walks.
    expect(now - T0).toBeGreaterThan((road.length / 2) * UNBUILD_ROAD * 1000);
    now = run(town, now, 60);
    for (const p of town.snapshot()) expect(Math.hypot(p.x, p.y)).toBeLessThan(Math.sqrt(TERRITORY_R2) + 17);
  });

  it('people out on road that is taken away come home', () => {
    // Laid as far as 50 cells out, and planned on from there.
    const road: { col: number; row: number; laid: boolean }[] = [];
    for (let dr = 17; dr <= 70; dr++) road.push({ col: 1000, row: 500 - dr, laid: dr < 50 });
    const { town, state, resync } = liveTown(new Uint8Array(ZONE_CELLS), { build: 3 }, { ways: planWays(road) });
    let now = T0;
    const out = () => Math.max(...town.snapshot().map((p) => -p.y));
    for (let k = 0; k < 600 && out() < 50; k++) now = run(town, now, 1);
    expect(out()).toBeGreaterThanOrEqual(50);
    state.ways = null;
    resync();
    now = run(town, now, 30);
    for (const p of town.snapshot()) expect(Math.hypot(p.x, p.y)).toBeLessThan(Math.sqrt(TERRITORY_R2) + 17);
  });

  it('builders clear the trees off planned road, and then lay it, a cell a minute', () => {
    const road: { col: number; row: number }[] = [];
    for (let col = 1003; col <= 1006; col++) road.push({ col, row: 498 });
    const zones = applyRoads(null, hall, road, false, code).grid;
    const { town, state } = liveTown(zones, { build: 2 });
    let laidFirst = false;
    // Twelve trees of three minutes each, two builders (one a cell): no cell is road while a tree stands on it.
    run(town, T0, 6 * CHOP_TREE + 2 * BUILD_ROAD + 300, () => {
      for (const { col, row } of road) if (state.zones[at(col, row)] === ROAD && state.felled[at(col, row)] < 3) laidFirst = true;
    });
    expect(laidFirst).toBe(false);
    expect(road.every(({ col, row }) => state.felled[at(col, row)] === 3)).toBe(true);
    expect(zoneCount(state.zones, ROAD)).toBe(4);
    expect(zoneCount(state.zones, ROAD_PLAN)).toBe(0);
  });
});

describe('time away', () => {
  /** What a town left alone for `seconds` gets done, from the start. */
  function away(
    zones: ZoneGrid,
    jobs: TownData['jobs'],
    seconds: number,
    over: { items?: Items; staff?: Map<number, number>; people?: number; gather?: GatherGrid; wild?: Uint8Array } = {},
  ) {
    const grown = new Uint8Array(REACH_CELLS);
    for (let i = 0; i < REACH_CELLS; i++) {
      const [dc, dr] = reachAt(i);
      grown[i] = pastBorder(null, i) || dc * dc + dr * dr <= TERRITORY_R2 ? woodsGrown(hall.col + dc, hall.row + dr) : 0;
    }
    const fitted = fitGrid(zones);
    return catchUp(
      {
        zones: fitted,
        felled: null,
        items: over.items ?? null,
        staff: over.staff ?? null,
        stores: awayStores(zones),
        jobs,
        people: over.people ?? 4,
        seed: 7,
        grown,
        flat: (i) => code(hall.col + cellAt(i)[0]) === 1,
        door: cellIndex(0, 2),
        gather: over.gather ?? null,
        wild: over.wild,
      },
      seconds,
    );
  }
  const total = (items: Items) => totalOf(items);
  const kindTotal = (items: Items, kind: number) => totalOf(items, kind);

  it('a sawmill fells while its yard has room, and carriers stack the logs in the warehouse', () => {
    let zones = applySawmill(null, hall, 1003, 501, code)!;
    const anchor = at(1003, 501);
    zones[anchor] = SAWMILL;
    zones = applyZones(zones, hall, { col0: 994, row0: 504, col1: 997, row1: 507 }, WAREHOUSE, false, code);
    const after = away(zones, { transport: 1, work: 2 }, 3600, { staff: new Map([[anchor, 2]]) });
    const felled = after.felled.reduce((n, v) => n + v, 0);
    // Two workers, three minutes a tree: at most forty in an hour.
    expect(felled).toBeGreaterThan(30);
    expect(felled).toBeLessThanOrEqual((2 * 3600) / CHOP_TREE);
    // Every log is somewhere, most of them in the warehouse.
    expect(total(after.items)).toBe(felled);
    let kept = 0;
    for (let i = 0; i < ZONE_CELLS; i++) if (after.zones[i] === WAREHOUSE) kept += thingsOn(after.items, i);
    expect(kept).toBeGreaterThan(felled / 2);
    expect(after.changed).toEqual({ zones: false, felled: true, items: true, crops: false, ways: false, gather: false, loot: false, mined: false, grove: false, dug: false, folk: false, meals: false, herds: false, made: false });
  });

  it('with no room anywhere the sawmill stops, and the reckoning ends early', () => {
    const zones = applySawmill(null, hall, 1003, 501, code)!;
    const anchor = at(1003, 501);
    zones[anchor] = SAWMILL;
    const after = away(zones, { work: 3 }, 7 * 24 * 3600, { staff: new Map([[anchor, 3]]) });
    expect(after.seconds).toBeLessThan(24 * 3600);
    const mill = layoutOf(zones).buildings[0];
    for (let i = 0; i < ZONE_CELLS; i++) {
      if (!thingsOn(after.items, i)) continue;
      const gap = gapTo(mill, i);
      expect(gap >= 1 && gap <= 2).toBe(true);
    }
  });

  it('builders clear and build homes, farm workers till, sow, cut and sow again, and builders lay the planned road', () => {
    let zones = applyZones(null, hall, { col0: 1004, row0: 496, col1: 1005, row1: 497 }, RESIDENTIAL, false, code);
    zones = applyFarm(zones, hall, 990, 502, true, code)!;
    const farm = at(990, 502);
    zones = applyFields(zones, hall, { col0: 990, row0: 504, col1: 992, row1: 505 }, farm, false, code);
    // Three of the six already tilled, and marked to sow.
    for (let col = 990; col <= 992; col++) zones[at(col, 504)] = FIELD_TILLED;
    zones = applySow(zones, hall, { col0: 990, row0: 504, col1: 992, row1: 504 }, farm, false);
    expect(zoneCount(zones, FIELD_TO_SOW)).toBe(3);
    const road = [];
    for (let col = 993; col <= 999; col++) road.push({ col, row: 507 });
    zones = applyRoads(zones, hall, road, false, code).grid;
    // Three sacks of seed lie by the town hall, and two stones for the farm.
    const items = noItems();
    setThings(items, at(996, 503), SEED, 3);
    setThings(items, at(996, 505), STONE, 2);
    // The farm is still to be built: builders build it, and then its workers work its fields.
    const after = away(zones, { build: 2, work: 2 }, 6 * GROW_SECONDS, { staff: new Map([[farm, 2]]), items });
    expect(layoutOf(after.zones).buildings.some((b) => b.kind === 'home' && b.w === 2 && b.h === 2)).toBe(true);
    expect(layoutOf(after.zones).buildings.find((b) => b.kind === 'farm')!.planned).toBe(false);
    expect(zoneCount(after.zones, FIELD)).toBe(0);
    expect(zoneCount(after.zones, FIELD_TILLED)).toBe(3);
    // The three were sown, cut and sown again, over and over (a plant a bed, GROW_SECONDS a harvest).
    expect(zoneCount(after.zones, FIELD_SOWN) + zoneCount(after.zones, FIELD_TO_SOW)).toBe(3);
    expect(kindTotal(after.items, WHEAT)).toBeGreaterThanOrEqual(12);
    // Seed is never lost: what lies about, what is left to cut on ripe beds, and the plants of those growing.
    let inBeds = 0;
    for (let i = 0; i < ZONE_CELLS; i++) {
      if (after.zones[i] !== FIELD_SOWN) continue;
      inBeds += after.crops.units[i] > 0 ? Math.min(after.crops.units[i], after.crops.plants[i]) : after.crops.plants[i];
    }
    expect(kindTotal(after.items, SEED) + inBeds).toBe(3);
    expect(after.changed.crops).toBe(true);
    expect(zoneCount(after.zones, ROAD)).toBe(7);
    // The home's twelve trees gave twelve logs: four went into the home, four into its beds and four into the farm, with the two stones.
    expect(kindTotal(after.items, LOG)).toBe(0);
    expect(kindTotal(after.items, STONE)).toBe(0);
  });

  it('workers in no slot go past the border for the trees marked there, and carry the logs home', () => {
    const gather = new Uint8Array(REACH_CELLS);
    // North of the territory, a cell and a half past its border.
    const out = [reachOf(hall, 1005, 482), reachOf(hall, 1006, 482)];
    expect(out.every((g) => pastBorder(null, g))).toBe(true);
    for (const g of out) gather[g] = LOG;
    const after = away(new Uint8Array(ZONE_CELLS), { work: 2 }, 3600, { gather });
    expect(after.felled.length).toBe(REACH_CELLS);
    for (let g = 0; g < REACH_CELLS; g++) if (after.felled[g]) expect(out).toContain(g);
    expect(out.reduce((n, g) => n + after.felled[g], 0)).toBe(6);
    expect(after.changed.gather).toBe(true);
    expect(after.gather?.some((v) => v !== 0)).toBe(false);
    // The logs lie at home, within the territory.
    expect(kindTotal(after.items, LOG)).toBe(6);
    for (let i = 0; i < ZONE_CELLS; i++) {
      if (!thingsOn(after.items, i)) continue;
      const [dc, dr] = cellAt(i);
      expect(dc * dc + dr * dr).toBeLessThanOrEqual(TERRITORY_R2);
    }
  });

  it('workers in no slot fell the marked trees and gather seed from marked wild wheat, putting it down nearby', () => {
    const gather = new Uint8Array(ZONE_CELLS);
    const trees = [at(1004, 496), at(1005, 496)];
    for (const i of trees) gather[i] = LOG;
    const wild = new Uint8Array(ZONE_CELLS);
    const wilds = [at(992, 503), at(993, 503)];
    // One tuft of wild wheat on one cell, three on the other.
    wilds.forEach((i, k) => {
      wild[i] = k ? 3 : 1;
      gather[i] = SEED;
    });
    const after = away(new Uint8Array(ZONE_CELLS), { work: 2 }, 3600, { gather, wild });
    // The six trees of the marked cells are down, and every tuft gathered (counted with them), and nothing else.
    for (let i = 0; i < ZONE_CELLS; i++) if (after.felled[i]) expect([...trees, ...wilds]).toContain(i);
    expect(trees.reduce((n, i) => n + after.felled[i], 0)).toBe(6);
    expect(wilds.map((i) => after.felled[i])).toEqual([1, 3]);
    expect(after.changed.felled).toBe(true);
    expect(kindTotal(after.items, LOG)).toBe(6);
    // A seed from each tuft: the marks were done, and none is left.
    expect(kindTotal(after.items, SEED)).toBe(4);
    expect(after.changed.gather).toBe(true);
    expect(after.gather?.some((v) => v !== 0)).toBe(false);
    // All of it lies near where it was got.
    for (let i = 0; i < ZONE_CELLS; i++) {
      if (!thingsOn(after.items, i)) continue;
      const [col, row] = colRow(i);
      const near = kindOn(after.items, i) === LOG ? Math.hypot(col - 1004.5, row - 496) : Math.hypot(col - 992.5, row - 503);
      expect(near).toBeLessThan(6);
    }
    // Without workers to spare, nothing is gathered.
    const none = away(new Uint8Array(ZONE_CELLS), { transport: 2 }, 3600, { gather, wild });
    expect(total(none.items)).toBe(0);
  });

  it('only builders lay road over the time away, a minute a cell', () => {
    const road = [];
    for (let col = 993; col <= 999; col++) road.push({ col, row: 507 });
    const zones = applyRoads(null, hall, road, false, code).grid;
    // Nobody to build: it stays a plan, however long the people are away.
    const none = away(zones, { transport: 2, work: 2 }, 3600);
    expect(zoneCount(none.zones, ROAD_PLAN)).toBe(7);
    expect(none.changed.zones).toBe(false);
    // One builder lays a cell a minute or so, the nearest the town hall first.
    const some = away(zones, { build: 1 }, 4 * BUILD_ROAD);
    const laid = zoneCount(some.zones, ROAD);
    expect(laid).toBeGreaterThanOrEqual(2);
    expect(laid).toBeLessThanOrEqual(4);
    const all = away(zones, { build: 1 }, 3600);
    expect(zoneCount(all.zones, ROAD)).toBe(7);
  });

  it('builders take up road past the border marked so over the time away, half a minute a cell', () => {
    const cells: Point[] = [20, 19, 18, 17].map((n) => [0, -n]);
    const ways = { cells, values: Uint8Array.from(cells, () => WAY_DOOMED), home: new Uint8Array(4).fill(1) };
    const run = (seconds: number) =>
      catchUp({ zones: new Uint8Array(ZONE_CELLS), felled: null, items: null, staff: null, jobs: { build: 1 }, people: 2, seed: 7, grown: new Uint8Array(ZONE_CELLS), flat: () => true, door: cellIndex(0, 2), ways }, seconds);
    expect([...run(2.5 * UNBUILD_ROAD).ways!.values].filter((v) => v === WAY_DOOMED).length).toBeGreaterThan(0);
    const after = run(1200);
    expect([...after.ways!.values]).toEqual([0, 0, 0, 0]);
    expect(after.report?.roadsBuilt ?? 0).toBe(0);
  });

  it('builders fell the trees on road past the border, carrying the logs home from near it, and lay it', () => {
    // Near the border (logs carried home), and on to 60 cells from the hall (wood left by the road).
    const cells: Point[] = [];
    const values: number[] = [];
    const home: number[] = [];
    for (let n = 17; n <= 60; n++) {
      cells.push([0, -n]);
      values.push(n === 50 ? wayPlanned(2) : WAY_PLAN);
      home.push(n <= 32 ? 1 : 0);
    }
    for (const dc of [4, 5]) {
      cells.splice(2, 0, [dc, -18]);
      values.splice(2, 0, wayPlanned(3));
      home.splice(2, 0, 1);
    }
    const ways = { cells, values: Uint8Array.from(values), home: Uint8Array.from(home) };
    const after = catchUp(
      {
        zones: new Uint8Array(ZONE_CELLS),
        felled: null,
        items: null,
        staff: null,
        jobs: { build: 2 },
        people: 4,
        seed: 7,
        grown: new Uint8Array(ZONE_CELLS),
        flat: () => true,
        door: cellIndex(0, 2),
        ways,
      },
      3600,
    );
    expect(after.changed.ways).toBe(true);
    expect([...after.ways!.values].every((v) => v === WAY_ROAD)).toBe(true);
    expect(after.ways!.cells).toBe(cells);
    expect(kindTotal(after.items, LOG)).toBe(6);
    for (let i = 0; i < ZONE_CELLS; i++) {
      if (!thingsOn(after.items, i)) continue;
      const [dc, dr] = cellAt(i);
      expect(dc * dc + dr * dr).toBeLessThanOrEqual(TERRITORY_R2);
    }
    // The road the player planned stays as it was given.
    expect(ways.values[0]).toBe(WAY_PLAN);
  });

  it('a big country a week away is reckoned in well under half a second', () => {
    let zones = applySawmill(null, hall, 1003, 501, code)!;
    const anchor = at(1003, 501);
    zones[anchor] = SAWMILL;
    zones = applyZones(zones, hall, { col0: 990, row0: 504, col1: 997, row1: 508 }, WAREHOUSE, false, code);
    zones = applyZones(zones, hall, { col0: 988, row0: 494, col1: 995, row1: 499 }, RESIDENTIAL, false, code);
    const t = performance.now();
    const after = away(zones, { transport: 150, build: 150, work: 3 }, 7 * 24 * 3600, { staff: new Map([[anchor, 3]]), people: 400 });
    expect(performance.now() - t).toBeLessThan(500);
    expect(after.changed.zones).toBe(true);
  });

  it('the owner’s browser catches up on the time since the country was last stored, once everything has loaded', () => {
    const zones = applyZones(null, hall, { col0: 1004, row0: 496, col1: 1005, row1: 497 }, RESIDENTIAL, false, code);
    let caught: ReturnType<typeof catchUp> | null = null;
    let clocks = 0;
    const town = new Town(hall, true, code, () => {}, { grown: woodsGrown, felled: () => {} }, { onCatchUp: (a) => (caught = a), onClock: () => clocks++ });
    const data: TownData = { zones, jobs: { build: 2 }, founded: OLD, felled: null, items: null, staff: null, clock: T0 - 3_600_000, ready: false };
    town.sync(data, 0);
    run(town, T0, 5);
    expect(caught).toBeNull();
    town.sync({ ...data, ready: true }, 0);
    run(town, T0 + 5000, 1);
    expect(caught).not.toBeNull();
    expect(clocks).toBe(1);
    expect(caught!.changed.zones).toBe(true);
    // Once the home stands, nothing is left to do: a long gap (a hidden tab) changes nothing.
    town.sync({ ...data, zones: caught!.zones, felled: caught!.felled, items: caught!.items, ready: true }, 0);
    caught = null;
    run(town, T0 + 600_000, 1);
    expect(caught).toBeNull();
    // With road planned, the next long gap lays it.
    const road = [];
    for (let col = 993; col <= 996; col++) road.push({ col, row: 507 });
    town.sync({ ...data, zones: applyRoads(zones, hall, road, false, code).grid, ready: true }, 0);
    run(town, T0 + 1_800_000, 1);
    expect(caught).not.toBeNull();
  });

  it('road drawn while a long time away is still being worked out is kept, in the town and in what gets stored', async () => {
    const zones = applyZones(null, hall, { col0: 1004, row0: 496, col1: 1005, row1: 497 }, RESIDENTIAL, false, code);
    let caught: CaughtUp | null = null;
    let go: (() => void) | null = null;
    const town = new Town(hall, true, code, () => {}, { grown: woodsGrown, felled: () => {} }, {
      onCatchUp: (a) => (caught = a),
      // Worked out elsewhere (a Web Worker), done only when let go.
      catchUpAsync: (away, seconds) => new Promise<CaughtUp>((done) => (go = () => done(runOfflineAsync(away, seconds)))),
    });
    const data: TownData = { zones, jobs: { build: 2 }, founded: OLD, felled: null, items: null, staff: null, clock: T0 - 3_600_000, ready: true };
    town.sync(data, 0);
    run(town, T0, 1);
    expect(go).not.toBeNull();
    // Meanwhile the player draws road, and the database has it.
    const road = [];
    for (let col = 993; col <= 996; col++) road.push({ col, row: 507 });
    const drawn = applyRoads(zones, hall, road, false, code).grid;
    town.sync({ ...data, zones: drawn }, 0);
    go!();
    await new Promise((done) => setTimeout(done, 0));
    expect(caught).not.toBeNull();
    const after = caught! as CaughtUp;
    expect(after.changed.zones).toBe(true);
    // The homes got built meanwhile, and the road is still there to be laid.
    expect(zoneCount(after.zones, RESIDENTIAL)).toBe(0);
    for (const { col, row } of road) expect(isRoad(after.zones[at(col, row)])).toBe(true);
    // Only the cells the time away changed are stored, over what the database has.
    expect(after.zoneEdits!.length).toBeGreaterThan(0);
    for (const { index } of after.zoneEdits!) expect(drawn[index]).not.toBe(ROAD_PLAN);
  });

  it('the owner’s browser clears and lays road far past the border over the time away, and stores it chunk by chunk', () => {
    // 17 to 80 cells north of the hall, through woods near the border and far out.
    const road: { col: number; row: number; trees?: number }[] = [];
    for (let dr = 17; dr <= 80; dr++) road.push({ col: 1000, row: 500 - dr });
    road[20 - 17].trees = 3;
    road[70 - 17].trees = 2;
    let caught: CaughtUp | null = null;
    const town = new Town(hall, true, code, () => {}, { grown: woodsGrown, felled: () => {} }, { onCatchUp: (a) => (caught = a) });
    const data: TownData = { zones: new Uint8Array(ZONE_CELLS), jobs: { build: 2 }, founded: OLD, felled: null, items: null, staff: null, clock: T0 - 7_200_000, ready: true, ways: planWays(road) };
    town.sync(data, 0);
    run(town, T0, 1);
    expect(caught).not.toBeNull();
    const after = caught! as CaughtUp;
    expect(after.changed.ways).toBe(true);
    const stored = new Map<number, Uint8Array>();
    for (const [id, text] of after.wayChunks!) stored.set(id, decodeChunk(text)!);
    expect(stored.size).toBe(3);
    expect(road.every(({ col, row }) => wayAtCell(stored, col, row) === WAY_ROAD)).toBe(true);
    // Logs came home from every tree on it, near the border and far out.
    expect(kindTotal(after.items, LOG)).toBe(5);
  });
});

describe('the owner’s people while the page is closed', () => {
  /** A farm whose three sown fields nobody works (the wheat just grows), homes to build, and its fields. */
  function country(): { zones: ZoneGrid; fields: number[] } {
    let zones = applyFarm(null, hall, 990, 502, true, code)!;
    const farm = at(990, 502);
    zones[farm] = farmWorked(zones[farm] + 2, false);
    zones = applyFields(zones, hall, { col0: 990, row0: 504, col1: 992, row1: 504 }, farm, false, code);
    const fields = [990, 991, 992].map((col) => at(col, 504));
    for (const i of fields) zones[i] = FIELD_SOWN;
    zones = applyZones(zones, hall, { col0: 995, row0: 503, col1: 996, row1: 504 }, RESIDENTIAL, false, code);
    return { zones, fields };
  }
  /** Logs for the home, lying by the town hall. */
  const logs = noItems();
  setThings(logs, at(996, 501), LOG, 9);
  const data = (zones: ZoneGrid, clock: number): TownData => ({ zones, jobs: { build: 2, transport: 1 }, founded: OLD, felled: null, items: logs, staff: null, clock, ready: true });

  it('live through a short time away step by step, from where the page left them', () => {
    const { zones, fields } = country();
    const town = new Town(hall, true, code, () => {});
    town.sync(data(zones, T0), 0);
    let now = run(town, T0, 30);
    const saved = town.state()!;
    // Closed for 45 seconds, then opened again.
    now += 45_000;
    let away = 0;
    let coarse = 0;
    const again = new Town(hall, true, code, () => {}, undefined, { saved: () => saved, onAway: (s) => (away = s), onCatchUp: () => coarse++ });
    again.sync(data(zones, saved.at - 5000), 0);
    again.advance(now);
    again.advance(now + 100);
    expect(away).toBeCloseTo(45.1, 1);
    expect(coarse).toBe(0);
    // The wheat grew all that while, from just as far along as it was...
    const kept = decodeCrops(saved.crops)!;
    for (const [i, g] of saved.growth!) kept.growth[i] = g;
    for (const i of fields) expect(again.cropState.growth[i] - kept.growth[i]).toBeCloseTo(45.1 / GROW_SECONDS, 3);
    // ...and everyone went on with what they were at: hardly anyone is where the page left them.
    expect(again.count).toBe(saved.people.length);
    const moved = again.snapshot().filter((p) => {
      const [x, y] = saved.people[p.id];
      return Math.hypot(p.x - x, p.y - y) > 0.5;
    });
    expect(moved.length).toBeGreaterThanOrEqual(saved.people.length / 2);
  });

  it('live through a gap of a few seconds between two steps (a hidden tab) in full', () => {
    const { zones, fields } = country();
    const town = new Town(hall, true, code, () => {});
    town.sync(data(zones, T0), 0);
    let now = run(town, T0, 5);
    const before = town.cropState.growth[fields[0]];
    town.advance((now += 10_000));
    expect(town.cropState.growth[fields[0]] - before).toBeCloseTo(10 / GROW_SECONDS, 4);
  });

  it('a long time away is reckoned in broad strokes before its last minutes are lived step by step', () => {
    const { zones, fields } = country();
    let away = 0;
    let coarse: CaughtUp | null = null;
    let done = 0;
    const town = new Town(hall, true, code, () => done++, undefined, { onAway: (s) => (away = s), onCatchUp: (a) => (coarse ??= a) });
    // Away longer than the wheat takes to ripen.
    const gone = GROW_SECONDS + 3600;
    town.sync(data(zones, T0 - gone * 1000), 0);
    run(town, T0, 0.2);
    expect(away).toBeCloseTo(gone + 0.1, 0);
    // All of it less the last two minutes in broad strokes: the homes stand and the wheat is ripe...
    expect(coarse!.away).toBeCloseTo(gone - 120 + 0.1, 0);
    expect(coarse!.changed.zones).toBe(true);
    expect(fields.every((i) => town.cropState.units[i] > 0)).toBe(true);
    // ...and the builders, with nothing left to build, did not build the same homes again meanwhile.
    expect(done).toBe(0);
  });
});

describe('crowds', () => {
  it('hundreds of people step along quickly', () => {
    setCrowd(400);
    let zones = applyZones(null, hall, { col0: 988, row0: 494, col1: 995, row1: 499 }, RESIDENTIAL, false, code);
    zones = applyZones(zones, hall, { col0: 990, row0: 504, col1: 997, row1: 508 }, WAREHOUSE, false, code);
    const sawmill = applySawmill(zones, hall, 1003, 501, code)!;
    sawmill[at(1003, 501)] = SAWMILL;
    const { town } = liveTown(sawmill, { transport: 100, build: 100, work: 3 }, { staff: new Map([[at(1003, 501), 3]]) });
    let now = run(town, T0, 20);
    expect(town.count).toBe(400);
    const t = performance.now();
    now = run(town, now, 20);
    const perStep = (performance.now() - t) / 200;
    console.log(`400 people: ${perStep.toFixed(2)} ms a step`);
    expect(perStep).toBeLessThan(8);
    // Nobody out of doors stands on anybody (in a crowded town hall they may, hidden under its roof).
    const drawn = town.drawn();
    const inside = town.snapshot().map((p) => p.inside);
    let overlaps = 0;
    for (let a = 0; a < drawn.length; a++) {
      if (inside[a]) continue;
      for (let b = a + 1; b < drawn.length; b++) if (!inside[b] && Math.hypot(drawn[a][0] - drawn[b][0], drawn[a][1] - drawn[b][1]) < 0.05) overlaps++;
    }
    expect(overlaps).toBeLessThan(30);
  });
});

void CLEARING;
void STORE_GROUND;
