import { CORE_CELLS } from '../src/cells';
import { describe, expect, it } from 'vitest';
import { bedsOf } from '../src/beds';
import { REACH_CELLS } from '../src/gather';
import {
  accepts,
  amountOf,
  decodeItems,
  encodeItems,
  FIR_LOG,
  type Items,
  LOG,
  noItems,
  PALM_LOG,
  SEED,
  setThings,
  STONE,
  totalOf,
  WOOD,
} from '../src/items';
import { catchUp } from '../src/offline';
import { Town, type TownData } from '../src/people';
import { cellIndex, middle } from '../src/routes';
import { woodOfLogs } from '../src/sites';
import { Stock } from '../src/stock';
import { BROADLEAF, FIR, PALM, SNOWY_FIR, treeKindOf, woodOfTree } from '../src/trees';
import {
  applySawmill,
  applyZones,
  HOME,
  HOME_BIG,
  HOME_OF_WOOD,
  HOME_PART,
  homeKind,
  homeSize,
  homeWood,
  inZone,
  isHome,
  layoutOf,
  RESIDENTIAL,
  SAWMILL,
  treeMask,
  withHome,
  ZONE_CELLS,
  type ZoneGrid,
  zoneIndex,
} from '../src/zones';
import { awayStores } from './fit';

// Logs of three woods: a tree gives the log of its kind (oak from broadleaf
// trees, fir from firs, palm from palms), buildings take logs of any wood,
// and a home is of the wood most of its logs were, which shows in its look.

const hall = { key: '27_13', col: 1000, row: 500 };
const T0 = 1_800_000_000_000;
const OLD = T0 - 3_600_000;
const at = (col: number, row: number) => zoneIndex(hall, col, row);
/** Tundra everywhere (its trees are snowy firs), desert (palms), and grass far to the south (broadleaf trees). */
const TUNDRA = () => 3;
const DESERT = () => 2;

function run(town: Town, from: number, seconds: number, each?: (now: number) => void): number {
  let now = from;
  for (let k = 0; k < seconds * 10; k++) {
    now += 100;
    town.advance(now);
    each?.(now);
  }
  return now;
}

function lying(...piles: [number, number, number, number][]): Items {
  const items = noItems();
  for (const [kind, n, col, row] of piles) setThings(items, at(col, row), kind, n);
  return items;
}

const total = (items: Items, kind: number) => totalOf(items, kind);
const homesOf = (zones: ZoneGrid) => layoutOf(zones).buildings.filter((b) => b.kind === 'home');

describe('logs of three woods', () => {
  it('are stored a letter a cell as before, and the later kinds as how many and a letter', () => {
    const items = noItems();
    setThings(items, 0, FIR_LOG, 1);
    setThings(items, 1, PALM_LOG, 9);
    setThings(items, 2, LOG, 7);
    setThings(items, 5, STONE, 2);
    const text = encodeItems(items);
    expect(text.slice(0, 8)).toBe('1a9bA00t');
    expect(text).toHaveLength(CORE_CELLS + 2);
    expect(decodeItems(text)).toEqual(items);
    // Without the later kinds the string is what older versions stored.
    const old = noItems();
    setThings(old, 3, SEED, 4);
    expect(encodeItems(old)).toHaveLength(CORE_CELLS);
    expect(decodeItems(encodeItems(old))).toEqual(old);
    // Anything else is no string of things: a cell too many or too few, a count with no kind after it.
    expect(decodeItems(`${text}0`)).toBeNull();
    expect(decodeItems(text.slice(0, -1))).toBeNull();
    expect(decodeItems(`${'0'.repeat(CORE_CELLS - 1)}1`)).toBeNull();
    expect(decodeItems(`1z${'0'.repeat(CORE_CELLS - 1)}`)).toBeNull();
    // A kind a newer version knows (the twentieth) reads as nothing, and so do the numbers that stand for any log, sapling or stone.
    const newer = decodeItems(`3l${text.slice(2)}`);
    expect(newer?.[0]).toBe(0);
    expect(newer?.slice(1)).toEqual(items.slice(1));
  });

  it('come from trees by their kind, and buildings take any of them', () => {
    expect(woodOfTree(BROADLEAF)).toBe(LOG);
    expect(woodOfTree(FIR)).toBe(FIR_LOG);
    expect(woodOfTree(SNOWY_FIR)).toBe(FIR_LOG);
    expect(woodOfTree(PALM)).toBe(PALM_LOG);
    // The tundra grows snowy firs, the desert palms.
    for (let k = 0; k < 4; k++) {
      expect(treeKindOf(1000, 500, 3, k)).toBe(SNOWY_FIR);
      expect(treeKindOf(1000, 500, 2, k)).toBe(PALM);
    }
    for (const kind of [LOG, FIR_LOG, PALM_LOG]) expect(accepts(WOOD, kind)).toBe(true);
    expect(accepts(WOOD, STONE)).toBe(false);
    expect(accepts(WOOD, 0)).toBe(false);
    expect(accepts(LOG, FIR_LOG)).toBe(false);
    expect(amountOf([0, 2, 5, 0, 1, 3, 4], WOOD)).toBe(2 + 3 + 4);
    expect(amountOf([0, 2, 5, 0, 1, 3, 4], STONE)).toBe(1);
  });

  it('lie on a building site’s cell that waits for wood, and are fetched as wood, the nearest first', () => {
    const stock = new Stock();
    stock.items = lying([PALM_LOG, 2, 990, 503], [FIR_LOG, 1, 1003, 503], [STONE, 4, 1002, 503]);
    stock.lay(null, () => true, []);
    const site = { cells: [at(1004, 503), at(1005, 503)], need: [WOOD, STONE] };
    stock.laySites([site]);
    const [wood, stone] = site.cells;
    for (const kind of [LOG, FIR_LOG, PALM_LOG]) expect(stock.room(wood, kind, 0)).toBe(1);
    expect(stock.room(wood, STONE, 0)).toBe(0);
    expect(stock.room(stone, FIR_LOG, 0)).toBe(0);
    const [x, y] = middle(wood);
    expect(stock.freeNear(x, y, WOOD)).toBe(at(1003, 503));
    expect(stock.freeCount(WOOD)).toBe(3);
    stock.put(wood, PALM_LOG);
    expect(stock.stocked(wood)).toBe(true);
    expect(stock.extra(wood)).toBe(0);
  });
});

describe('homes of a wood', () => {
  it('are stored as a kind of their own, shape and wood, and stand on residential ground', () => {
    for (const [w, h] of [
      [1, 1],
      [2, 1],
      [1, 2],
      [2, 2],
    ]) {
      expect(homeSize(homeKind(w, h))).toEqual([w, h]);
      for (const wood of [1, 2, 3]) {
        const kind = homeKind(w, h, wood);
        expect(kind).toBeGreaterThanOrEqual(HOME_OF_WOOD);
        expect(homeSize(kind)).toEqual([w, h]);
        expect(homeWood(kind)).toBe(wood);
        expect(isHome(kind)).toBe(true);
        expect(inZone(kind, RESIDENTIAL)).toBe(true);
      }
    }
    expect(homeKind(2, 2)).toBe(HOME_BIG);
    expect(homeWood(HOME)).toBe(0);
    expect(homeWood(HOME_PART)).toBe(0);
    // Read back from the grid with its wood; trees are gone from under it.
    let grid = applyZones(null, hall, { col0: 1004, row0: 503, col1: 1005, row1: 504 }, RESIDENTIAL, false, () => 1)!;
    grid = withHome(grid, at(1004, 503), 2, 2, 2);
    const [home] = homesOf(grid);
    expect(home).toMatchObject({ w: 2, h: 2, wood: 2 });
    expect(treeMask(grid)[at(1005, 504)]).toBe(0);
  });

  it('are of the wood most of their logs were, on a tie the first', () => {
    expect(woodOfLogs([FIR_LOG, FIR_LOG, LOG, PALM_LOG])).toBe(2);
    expect(woodOfLogs([PALM_LOG, LOG])).toBe(3);
    expect(woodOfLogs([LOG, STONE, STONE])).toBe(1);
    expect(woodOfLogs([STONE])).toBe(0);
    expect(woodOfLogs([])).toBe(0);
  });

  /** A town on one plot with a tree on it (tundra: a snowy fir), the home there built by one builder, live. */
  function plotTown(woods: boolean) {
    const zones = applyZones(null, hall, { col0: 1004, row0: 496, col1: 1004, row1: 496 }, RESIDENTIAL, false, TUNDRA)!;
    const state = { zones, felled: new Uint8Array(ZONE_CELLS), carried: new Set<number>() };
    const data = (): TownData => ({ zones: state.zones, jobs: { build: 1 }, founded: OLD, felled: state.felled, items: noItems(), woods });
    const town: Town = new Town(
      hall,
      true,
      TUNDRA,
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
    run(town, T0, 260, (now) => {
      for (const p of town.view(now).walkers) if (p.load) state.carried.add(p.load);
    });
    return state;
  }

  it('go up of the fir felled on their plot, live', () => {
    const state = plotTown(true);
    expect(state.felled[at(1004, 496)]).toBe(1);
    const [home] = homesOf(state.zones);
    expect(home).toMatchObject({ w: 1, h: 1, wood: 2 });
    expect(state.zones[at(1004, 496)]).toBe(homeKind(1, 1, 2));
    // The builder carried a fir log, nothing else.
    expect([...state.carried]).toEqual([FIR_LOG]);
  });

  it('are of no wood, and every log oak, until the server keeps logs of every wood', () => {
    const state = plotTown(false);
    const [home] = homesOf(state.zones);
    expect(home).toMatchObject({ w: 1, h: 1, wood: 0 });
    expect(state.zones[at(1004, 496)]).toBe(HOME);
    expect([...state.carried]).toEqual([LOG]);
  });
});

describe('time away', () => {
  function away(zones: ZoneGrid, jobs: TownData['jobs'], seconds: number, items: Items | null, land: () => number, grown: Uint8Array, woods = true) {
    return catchUp(
      {
        zones,
        felled: null,
        items,
        staff: null,
        jobs,
        people: 4,
        seed: 7,
        grown,
        flat: () => true,
        door: cellIndex(0, 2),
        woodAt: woods ? (dc, dr, k) => woodOfTree(treeKindOf(hall.col + dc, hall.row + dr, land(), k)) : undefined,
      },
      seconds,
    );
  }
  /** Trees on a few cells: `n` each. */
  const trees = (n: number, ...cells: [number, number][]) => {
    const grown = new Uint8Array(REACH_CELLS);
    for (const [col, row] of cells) grown[at(col, row)] = n;
    return grown;
  };

  it('a home goes up of the palms felled on its plot, and its beds of the rest of their logs', () => {
    const plot = applyZones(null, hall, { col0: 1004, row0: 503, col1: 1005, row1: 503 }, RESIDENTIAL, false, DESERT)!;
    const after = away(plot, { build: 2 }, 3600, null, DESERT, trees(2, [1004, 503], [1005, 503]));
    const [home] = homesOf(after.zones);
    expect(home).toMatchObject({ w: 2, h: 1, wood: 3 });
    expect(total(after.items, PALM_LOG)).toBe(0);
    expect(bedsOf(after.beds?.get(home.anchor), 2, 1)).toEqual([3, 3]);
    expect(total(after.items, LOG)).toBe(0);
    // Without logs of every wood kept: oak logs, and a home of no wood.
    const old = away(plot, { build: 2 }, 3600, null, DESERT, trees(2, [1004, 503], [1005, 503]), false);
    expect(homesOf(old.zones)[0]).toMatchObject({ wood: 0 });
    expect(total(old.items, LOG)).toBe(0);
  });

  it('a home takes logs of any wood, and is of the wood most of them were', () => {
    const plot = applyZones(null, hall, { col0: 1004, row0: 503, col1: 1005, row1: 504 }, RESIDENTIAL, false, TUNDRA)!;
    // Four people: one home of 2 × 2 cells, four logs; fir ones lie nearest.
    const items = lying([FIR_LOG, 3, 1003, 503], [LOG, 4, 996, 503]);
    const after = away(plot, { build: 2 }, 3600, items, TUNDRA, new Uint8Array(REACH_CELLS));
    const [home] = homesOf(after.zones);
    expect(home).toMatchObject({ w: 2, h: 2, wood: 2 });
    expect(total(after.items, FIR_LOG)).toBe(0);
    // One of its beds waits for a log.
    expect(total(after.items, LOG)).toBe(0);
    expect(bedsOf(after.beds?.get(home.anchor), 4, 1).sort()).toEqual([0, 1, 1, 1]);
  });

  it('a sawmill’s workers lay down the logs of the trees they fell', () => {
    const zones = applySawmill(null, hall, 1003, 505, TUNDRA)!;
    // Built already, with a worker at its sawhorses.
    const built = zones.slice();
    built[at(1003, 505)] = SAWMILL;
    const after = catchUp(
      {
        zones: built,
        felled: null,
        items: null,
        staff: new Map([[at(1003, 505), 1]]),
        // Its work zone marked (see fit.ts).
        stores: awayStores(built),
        jobs: { work: 1 },
        people: 4,
        seed: 7,
        grown: trees(1, [1001, 505], [1002, 506]),
        flat: () => true,
        door: cellIndex(0, 2),
        woodAt: (dc, dr, k) => woodOfTree(treeKindOf(hall.col + dc, hall.row + dr, 3, k)),
      },
      3600,
    );
    expect(total(after.items, FIR_LOG)).toBe(2);
    expect(total(after.items, LOG)).toBe(0);
  });
});
