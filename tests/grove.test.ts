import { CORE_CELLS } from '../src/cells';
import { describe, expect, it } from 'vitest';
import { REACH_CELLS } from '../src/gather';
import { GRID_COLS } from '../src/config';
import { cutMask, cutTree, decodeDug, decodeGrove, encodeDug, encodeGrove, GROW_TREE, GROWN, type Grove, noGrove, OLD_MAX_CUT, saplingsLeft, stageOf, thirdsCut } from '../src/grove';
import { accepts, amountOf, FIR_LOG, FIR_SAPLING, isSapling, type Items, noItems, OAK_SAPLING, PALM_SAPLING, SAPLING, setThings, totalOf, woodIndex } from '../src/items';
import { catchUp } from '../src/offline';
import { Town, type TownData } from '../src/people';
import { cellIndex } from '../src/routes';
import { treeKindOf, woodOfTree } from '../src/trees';
import { applySawmill, applyZones, gapTo, SAWMILL, sawReach, layoutOf, WAREHOUSE, ZONE_CELLS, type ZoneGrid, zoneIndex } from '../src/zones';
import { NO_STORES } from '../src/stores';
import { awayStores, sawTies } from './fit';

// Forestry: a sawmill's foresters dig saplings under wild trees (which stand
// on), plant them on open ground round the sawmill, and once a planted tree
// has grown, fell it for a log and plant a sapling of it in its place.

const hall = { key: '27_13', col: 1000, row: 500 };
const T0 = 1_800_000_000_000;
const OLD = T0 - 3_600_000;
const at = (col: number, row: number) => zoneIndex(hall, col, row);
/** Tundra everywhere: its trees are snowy firs, which give fir logs and fir saplings. */
const TUNDRA = () => 3;
const firAt = (dc: number, dr: number, k: number) => woodOfTree(treeKindOf(hall.col + dc, hall.row + dr, 3, k));

function run(town: Town, from: number, seconds: number, each?: (now: number) => void): number {
  let now = from;
  for (let k = 0; k < seconds * 10; k++) {
    now += 100;
    town.advance(now);
    each?.(now);
  }
  return now;
}

const total = (items: Items, kind: number) => totalOf(items, kind);

/** A built sawmill at (1003, 505), two cells wide. */
function millZones(): ZoneGrid {
  const zones = applySawmill(null, hall, 1003, 505, TUNDRA)!;
  zones[at(1003, 505)] = SAWMILL;
  return zones;
}
const MILL = at(1003, 505);
const millReach = (zones: ZoneGrid) => sawReach(zones, layoutOf(zones).buildings.find((b) => b.kind === 'sawmill')!, sawTies(zones));
const planted = (g: Grove, cells: number[]) => cells.filter((i) => g.wood[i]);

describe('saplings and the grove', () => {
  it('saplings are things of three woods, and SAPLING takes any of them', () => {
    expect([OAK_SAPLING, FIR_SAPLING, PALM_SAPLING].map(woodIndex)).toEqual([1, 2, 3]);
    expect(isSapling(FIR_SAPLING) && !isSapling(FIR_LOG)).toBe(true);
    expect(accepts(SAPLING, PALM_SAPLING) && !accepts(SAPLING, FIR_LOG)).toBe(true);
    const counts: number[] = [];
    counts[OAK_SAPLING] = 2;
    counts[FIR_SAPLING] = 3;
    counts[FIR_LOG] = 9;
    expect(amountOf(counts, SAPLING)).toBe(5);
  });

  it('what was planted is stored a character a cell: the wood and how far it has grown', () => {
    const g = noGrove();
    g.wood[0] = 1;
    g.growth[0] = 0;
    g.wood[1] = 2;
    g.growth[1] = 0.5;
    g.wood[2] = 3;
    g.growth[2] = 1;
    const text = encodeGrove(g);
    expect(text.length).toBe(CORE_CELLS);
    expect(text.slice(0, 4)).toBe('1fu0');
    const back = decodeGrove(text)!;
    expect([...back.wood.slice(0, 3)]).toEqual([1, 2, 3]);
    expect(stageOf(back.growth[1])).toBe(4);
    expect(back.growth[2]).toBe(1);
    expect(stageOf(0.999)).toBe(GROWN - 1);
    expect(decodeGrove('1'.repeat(CORE_CELLS - 1) + 'v')).toBeNull();
    expect(decodeGrove('1')).toBeNull();
  });

  it('saplings dug are stored a digit a cell, the cells past the border only once any was dug there', () => {
    const dug = new Uint8Array(REACH_CELLS);
    dug[5] = 2;
    expect(encodeDug(dug).length).toBe(CORE_CELLS);
    dug[REACH_CELLS - 1] = 1;
    const text = encodeDug(dug);
    expect(text.length).toBe(REACH_CELLS);
    expect([...decodeDug(text)!]).toEqual([...dug]);
    expect(decodeDug('d'.repeat(CORE_CELLS))).toBeNull();
    // Up to twelve a cell: base 36.
    dug[7] = 12;
    expect(encodeDug(dug)[7]).toBe('c');
    expect(decodeDug(encodeDug(dug))![7]).toBe(12);
    // A tree gives three saplings, a third of its crown each.
    expect(saplingsLeft(3, 1)).toBe(8);
    expect(saplingsLeft(1, 2)).toBe(1);
    expect(saplingsLeft(1, 3)).toBe(0);
    // Felled trees give none: the cut ones are the first, felled last.
    expect(saplingsLeft(1, 4)).toBe(0);
    // Until the server keeps more, no more than four a cell.
    expect(saplingsLeft(4, 3, OLD_MAX_CUT)).toBe(1);
  });

  it('a sapling takes a random third of a crown, the same for everyone; three take it all', () => {
    expect(cutTree(0)).toBe(0);
    expect(cutTree(2)).toBe(0);
    expect(cutTree(3)).toBe(1);
    // Two trees standing, four saplings taken: the first is bare, the second lost a third.
    expect(thirdsCut(4, 0, 2)).toBe(3);
    expect(thirdsCut(4, 1, 2)).toBe(1);
    expect(thirdsCut(4, 2, 2)).toBe(0);
    const seen = new Set<number>();
    for (let col = 0; col < 60; col++) {
      const one = cutMask(col, 7, 0, 1);
      const two = cutMask(col, 7, 0, 2);
      expect([1, 2, 4]).toContain(one);
      // The second third is cut beside the first: the first stays cut.
      expect(two & one).toBe(one);
      expect([3, 5, 6]).toContain(two);
      expect(cutMask(col, 7, 0, 3)).toBe(7);
      expect(cutMask(col, 7, 0, 1)).toBe(one);
      seen.add(one);
    }
    expect(seen.size).toBe(3);
  });
});

describe('foresters', () => {
  /** A town with a built sawmill and one forester; wild trees (snowy firs) where `trees` says. */
  function millTown(trees: (col: number, row: number) => number, grove: Grove | undefined, zones = millZones()) {
    const state = {
      zones,
      felled: new Uint8Array(REACH_CELLS),
      dug: new Uint8Array(REACH_CELLS),
      digs: [] as number[],
      carried: new Set<number>(),
    };
    const data = (): TownData => ({
      zones: state.zones,
      jobs: { work: 1 },
      founded: OLD,
      felled: state.felled,
      staff: new Map([[MILL, 1]]),
      // Its work zone marked (see fit.ts).
      stores: { ...NO_STORES, fields: sawTies(state.zones) },
      items: noItems(),
      woods: true,
      grove,
      dug: grove ? state.dug : undefined,
      saplings: true,
    });
    const town: Town = new Town(hall, true, TUNDRA, () => {}, {
      grown: trees,
      felled: (index) => {
        const next = state.felled.slice();
        next[index]++;
        state.felled = next;
        town.sync(data(), 0);
      },
      dug: (index) => {
        state.digs.push(index);
        const next = state.dug.slice();
        next[index]++;
        state.dug = next;
        town.sync(data(), 0);
      },
    });
    town.sync(data(), 0);
    return { town, state, data };
  }

  it('take three saplings from a wild tree further off, a third of its crown each, leave its trunk standing and plant them by the sawmill', () => {
    // A fir seven cells east: past the sawmill's reach, so nobody fells it.
    const { town, state } = millTown((col, row) => (col === 1010 && row === 505 ? 1 : 0), noGrove());
    run(town, T0, 900, (now) => {
      for (const p of town.view(now).walkers) if (p.load) state.carried.add(p.load);
    });
    expect(state.digs).toEqual([at(1010, 505), at(1010, 505), at(1010, 505)]);
    expect(state.felled[at(1010, 505)]).toBe(0);
    expect(state.carried.has(FIR_SAPLING)).toBe(true);
    const trees = planted(town.groveState, millReach(state.zones));
    expect(trees.length).toBe(3);
    expect(trees.every((i) => town.groveState.wood[i] === 2)).toBe(true);
    // No more saplings there: the one tree gave its three, and its bare trunk stands on.
    expect(town.resourceAt(at(1010, 505)).trees).toBe(1);
    expect(town.saplingsAt(at(1010, 505))).toBe(0);
  });

  it('fell a grown planted tree for a log of its wood, and plant one of it again where it stood', () => {
    const grove = noGrove();
    const cell = at(1006, 508);
    grove.wood[cell] = 2;
    grove.growth[cell] = 1;
    const { town, state } = millTown(() => 0, grove);
    expect(millReach(state.zones)).toContain(cell);
    // While it is being felled, a bar over it shows how far along (no wild trees there).
    let bar = 0;
    run(town, T0, 300, (now) => {
      const view = town.view(now);
      for (const p of view.walkers) if (p.load) state.carried.add(p.load);
      const felling = view.felling.get(508 * GRID_COLS + 1006);
      if (felling) {
        expect(felling.trees).toBe(0);
        bar = Math.max(bar, felling.share);
      }
    });
    expect(bar).toBeGreaterThan(0.5);
    expect(state.carried.has(FIR_LOG)).toBe(true);
    expect(town.groveState.wood[cell]).toBe(2);
    expect(town.groveState.growth[cell]).toBeLessThan(0.2);
    expect(town.plantedAt(cell)).toMatchObject({ wood: 2 });
    // Its second sapling goes into the ground beside it.
    run(town, T0 + 300, 600);
    expect(planted(town.groveState, millReach(state.zones)).length).toBe(2);
  });

  it('plant nothing while the server keeps no grove', () => {
    const { town, state } = millTown((col, row) => (col === 1010 && row === 505 ? 1 : 0), undefined);
    run(town, T0, 300);
    expect(state.digs).toEqual([]);
    expect(planted(town.groveState, millReach(state.zones))).toEqual([]);
  });

  it('lose a planted tree where something is marked over it', () => {
    const grove = noGrove();
    const cell = at(1006, 508);
    grove.wood[cell] = 1;
    grove.growth[cell] = 0.5;
    const { town, state, data } = millTown(() => 0, grove);
    state.zones = applyZones(state.zones, hall, { col0: 1006, row0: 508, col1: 1006, row1: 508 }, WAREHOUSE, false, TUNDRA)!;
    town.sync(data(), 0);
    expect(town.groveState.wood[cell]).toBe(0);
  });
});

describe('saplings in a warehouse', () => {
  const STORE = at(1000, 509);
  const wild = [at(1007, 503), at(1007, 504), at(1007, 505)];
  /** The sawmill, a warehouse with five fir saplings in it, and wild trees in the sawmill's zone. */
  const zones = () => applyZones(millZones(), hall, { col0: 1000, row0: 509, col1: 1000, row1: 509 }, WAREHOUSE, false, TUNDRA)!;
  const items = () => {
    const out = noItems();
    setThings(out, STORE, FIR_SAPLING, 5);
    return out;
  };
  const ids = () => {
    const out = new Uint8Array(ZONE_CELLS);
    out[STORE] = 1;
    return out;
  };

  function live(bound: boolean, reach = 4, trees = wild) {
    const grid = zones();
    const things = items();
    let felled = 0;
    const town: Town = new Town(hall, true, TUNDRA, () => {}, { grown: (col, row) => (trees.includes(at(col, row)) ? 1 : 0), felled: () => felled++ });
    town.sync(
      {
        zones: grid,
        jobs: { work: 1 },
        founded: OLD,
        felled: new Uint8Array(REACH_CELLS),
        staff: new Map([[MILL, 1]]),
        stores: { ...NO_STORES, cells: ids(), fields: sawTies(grid, reach), ...(bound ? { binds: new Map([[MILL, 1]]) } : {}) },
        items: things,
        woods: true,
        grove: noGrove(),
        dug: new Uint8Array(REACH_CELLS),
        saplings: true,
      },
      0,
    );
    return { town, grid, felled: () => felled };
  }

  it('are fetched and planted in the zone before the trees there are felled', () => {
    const { town, felled } = live(false);
    let before = -1;
    run(town, T0, 1500, () => {
      if (before < 0 && felled()) before = town.groveState.wood.filter((w) => w).length;
    });
    // All five were in the ground by the time the first tree fell.
    expect(before).toBe(5);
  });

  it('are planted close to a sawmill tied to a warehouse too, but not right by its walls', () => {
    // Its zone is no deeper than the yard, where a sawmill that is not tied lays its logs.
    const loose = live(false, 2, []);
    run(loose.town, T0, 900);
    expect(loose.town.groveState.wood.some((w) => w > 0)).toBe(false);
    const tied = live(true, 2, []);
    run(tied.town, T0, 900);
    const mill = layoutOf(tied.grid).buildings.find((b) => b.kind === 'sawmill')!;
    const cells = [...tied.town.groveState.wood.keys()].filter((i) => tied.town.groveState.wood[i]);
    expect(cells.length).toBe(5);
    expect(cells.every((i) => gapTo(mill, i) === 2)).toBe(true);
  });

  it('are planted first while nobody watches too', () => {
    const grid = zones();
    const grown = new Uint8Array(REACH_CELLS);
    for (const i of wild) grown[i] = 1;
    const after = catchUp(
      {
        zones: grid,
        felled: null,
        items: items(),
        staff: new Map([[MILL, 1]]),
        stores: { ...awayStores(grid), ids: ids() },
        jobs: { work: 1 },
        people: 4,
        seed: 7,
        grown,
        flat: () => true,
        door: cellIndex(0, 2),
        woodAt: firAt,
        grove: noGrove(),
        dug: new Uint8Array(REACH_CELLS),
        saplings: true,
      },
      600,
    );
    expect(planted(after.grove!, millReach(grid)).length).toBe(5);
    expect(total(after.items, FIR_SAPLING)).toBe(0);
  });
});

describe('foresters while nobody watches', () => {
  function away(grown: Uint8Array, grove: Grove | null | undefined, dug: Uint8Array | undefined, seconds: number) {
    return catchUp(
      {
        zones: millZones(),
        felled: null,
        items: null,
        staff: new Map([[MILL, 1]]),
        stores: awayStores(millZones()),
        jobs: { work: 1 },
        people: 4,
        seed: 7,
        grown,
        flat: () => true,
        door: cellIndex(0, 2),
        woodAt: firAt,
        grove,
        dug,
        saplings: true,
      },
      seconds,
    );
  }
  const firs = () => {
    const grown = new Uint8Array(REACH_CELLS);
    grown[at(1010, 505)] = 2;
    return grown;
  };

  it('dig saplings, plant them, and fell the trees once grown, planting again', () => {
    const after = away(firs(), noGrove(), new Uint8Array(REACH_CELLS), GROW_TREE + 3600);
    // Saplings from both firs, a third of a crown each: their trunks stand on.
    expect(after.dug![at(1010, 505)]).toBe(6);
    expect(after.felled[at(1010, 505)]).toBe(0);
    const trees = planted(after.grove!, millReach(after.zones));
    expect(trees.length + total(after.items, FIR_SAPLING)).toBe(12);
    expect(trees.length).toBeGreaterThan(6);
    expect(trees.every((i) => after.grove!.wood[i] === 2)).toBe(true);
    // Grown in time, felled, and planted again: growing anew, with the second sapling of each planted besides.
    expect(total(after.items, FIR_LOG)).toBe(6);
    expect(trees.every((i) => after.grove!.growth[i] < 1)).toBe(true);
    expect(after.changed.grove && after.changed.dug).toBe(true);
  });

  it('get no second sapling of a felled tree where there is no ground for it', () => {
    const grove = noGrove();
    for (const i of millReach(millZones())) {
      grove.wood[i] = 2;
      grove.growth[i] = 1;
    }
    const before = planted(grove, millReach(millZones())).length;
    const after = away(new Uint8Array(REACH_CELLS), grove, new Uint8Array(REACH_CELLS), 3600);
    expect(total(after.items, FIR_LOG)).toBeGreaterThan(0);
    expect(total(after.items, FIR_SAPLING)).toBe(0);
    expect(planted(after.grove!, millReach(after.zones)).length).toBe(before);
  });

  it('plant nothing where the server keeps no grove', () => {
    const after = away(firs(), undefined, undefined, GROW_TREE + 3600);
    expect(after.grove).toBeNull();
    expect(after.dug).toBeNull();
    expect(total(after.items, FIR_LOG)).toBe(0);
  });

  it('take a sapling lying about before digging one', () => {
    const items = noItems();
    setThings(items, at(1001, 509), PALM_SAPLING, 1);
    const after = catchUp(
      {
        zones: millZones(),
        felled: null,
        items,
        staff: new Map([[MILL, 1]]),
        stores: awayStores(millZones()),
        jobs: { work: 1 },
        people: 4,
        seed: 7,
        grown: new Uint8Array(REACH_CELLS),
        flat: () => true,
        door: cellIndex(0, 2),
        woodAt: firAt,
        grove: noGrove(),
        dug: new Uint8Array(REACH_CELLS),
      },
      600,
    );
    const trees = planted(after.grove!, millReach(after.zones));
    expect(trees.map((i) => after.grove!.wood[i])).toEqual([3]);
    expect(total(after.items, PALM_SAPLING)).toBe(0);
  });
});
