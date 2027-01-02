import { CORE_CELLS } from '../src/cells';
import { describe, expect, it } from 'vitest';
import {
  decodeItems,
  encodeItems,
  FIR_LOG,
  type Items,
  kindsOn,
  LOG,
  noItems,
  PALM_SAPLING,
  SEED,
  setThings,
  STACK,
  STONE,
  STORE_STACK,
  thingsOn,
  totalOf,
  WHEAT,
  WOOD,
} from '../src/items';
import { catchUp } from '../src/offline';
import { PERSON_RADIUS, Town, type TownData } from '../src/people';
import { cellAt, cellIndex } from '../src/routes';
import { OPEN_GROUND, SHARE_COST, Stock, STORE_GROUND, THING_RADIUS } from '../src/stock';
import { storeIds } from '../src/stores';
import { applyFarm, applyZones, footprint, layoutOf, WAREHOUSE, ZONE_CELLS, type ZoneGrid, zoneIndex } from '../src/zones';

// A warehouse's cell holds up to STORE_STACK (27) things of any kinds together
// (nine piles of three, two side by side below, one on top), once the server keeps such cells:
// the same kind stacked first, an empty cell next, and only then a cell shared
// with other kinds.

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

/** Warehouse ground on a rectangle of map cells. */
const store = (col0: number, row0: number, col1: number, row1: number, zones: ZoneGrid | null = null) =>
  applyZones(zones, hall, { col0, row0, col1, row1 }, WAREHOUSE, false, code)!;

/** A town whose finished sites and moved things go straight into its data, as the database would have them. */
function liveTown(zones: ZoneGrid, jobs: TownData['jobs'], items: Items, mixed: boolean) {
  const state = { zones, items, stored: [] as string[] };
  const data = (): TownData => ({ zones: state.zones, jobs, founded: OLD, items, mixed });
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
    { grown: () => 0, felled: () => {} },
    {
      onItems: (next) => {
        state.items = next;
        state.stored.push(encodeItems(next));
      },
    },
  );
  town.sync(data(), 0);
  return { town, state };
}

describe('things of several kinds on a cell', () => {
  it('are stored as runs of a kind joined by a dash, and a cell of one kind as it always was', () => {
    const items = noItems();
    items.set([LOG, LOG, LOG, FIR_LOG, FIR_LOG], 0);
    setThings(items, 1, STONE, STACK);
    items.set([SEED, WHEAT, PALM_SAPLING], 2 * STACK);
    const text = encodeItems(items);
    expect(text.slice(0, 15)).toBe('c-2aL-L-Lg-m-1e');
    expect(text).toHaveLength(CORE_CELLS - 3 + 15);
    expect(decodeItems(text)).toEqual(items);
    expect(kindsOn(items, 0)).toEqual([
      { kind: LOG, n: 3 },
      { kind: FIR_LOG, n: 2 },
    ]);
    // A string from before reads the same.
    const old = noItems();
    setThings(old, 7, SEED, 4);
    expect(encodeItems(old)).toBe(`${'0'.repeat(7)}j${'0'.repeat(CORE_CELLS - 8)}`);
    expect(decodeItems(encodeItems(old))).toEqual(old);
    // A dash only between two runs.
    const rest = '0'.repeat(CORE_CELLS - 1);
    expect(decodeItems(`c-${rest}`)).toBeNull();
    expect(decodeItems(`-c${rest}`)).toBeNull();
    expect(decodeItems(`c--2a${rest}`)).toBeNull();
    expect(decodeItems(`${rest}c-`)).toBeNull();
    // STACK (27) things a cell at most: more read as STACK.
    expect(thingsOn(decodeItems(`L-L${rest}`)!, 0)).toBe(18);
    expect(thingsOn(decodeItems(`L-L-L-L${rest}`)!, 0)).toBe(STACK);
  });

  it('lie together on a warehouse’s cell only once the server keeps such cells, nine 2+1 piles of three', () => {
    const zones = store(1004, 504, 1005, 504);
    const [a, b] = [at(1004, 504), at(1005, 504)];
    const stock = new Stock();
    stock.lay(zones, () => true, []);
    stock.layStores(storeIds(zones, null), new Map());
    expect(stock.ground[a]).toBe(STORE_GROUND);
    stock.put(a, LOG);
    // One kind a cell, as before.
    expect(stock.room(a, STONE, 0)).toBe(0);
    expect(stock.put(a, STONE)).toBe(false);
    stock.mixing = true;
    expect(stock.room(a, STONE, 0)).toBe(STORE_STACK - 1);
    for (const kind of [STONE, FIR_LOG]) expect(stock.put(a, kind)).toBe(true);
    expect([...stock.items.subarray(a * STACK, a * STACK + 3)]).toEqual([LOG, STONE, FIR_LOG]);
    // The three of pile 0 lie at its middle (the picture lays them out two below, one on top), in the cell's back-left third.
    const spots = [0, 1, 2].map((k) => [stock.px[a * STACK + k], stock.py[a * STACK + k]]);
    const [ac, ar] = cellAt(a);
    for (const [x, y] of spots) {
      expect(x).toBeCloseTo(spots[0][0], 5);
      expect(y).toBeCloseTo(spots[0][1], 5);
    }
    expect(spots[0][0] - ac).toBeLessThan(1 / 3);
    expect(spots[0][1] - ar).toBeLessThan(1 / 3);
    // Pile 1 sits to the right of pile 0 in the 3×3 grid, a third of the cell over.
    expect(stock.put(a, SEED)).toBe(true);
    expect(stock.px[a * STACK + 3] - spots[0][0]).toBeCloseTo(0.3, 5);
    expect(stock.py[a * STACK + 3]).toBeCloseTo(spots[0][1], 5);
    // Take back the seed, then check selective take on [LOG, STONE, FIR_LOG].
    expect(stock.take(a, SEED)).toBe(SEED);
    // What is asked for is what is taken: a stone, then any log (the last of them), then whatever is last.
    expect(stock.take(a, STONE)).toBe(STONE);
    expect(stock.take(a, WOOD)).toBe(FIR_LOG);
    expect(stock.take(a, WHEAT)).toBe(0);
    expect([...stock.items.subarray(a * STACK, a * STACK + 2)]).toEqual([LOG, 0]);
    // Fill a cell completely to STORE_STACK (27) and verify it rejects the 28th.
    while (stock.count(b) < STORE_STACK) expect(stock.put(b, LOG)).toBe(true);
    expect(stock.put(b, SEED)).toBe(false);
    expect(stock.room(b, WHEAT, 0)).toBe(0);
    while (stock.count(b) > 0) stock.take(b);
    // Held for someone: a thing of a kind, and a place for one.
    stock.put(a, SEED);
    expect(stock.claim(a, SEED)).toBe(SEED);
    expect(stock.free(a, SEED)).toBe(0);
    expect(stock.free(a, LOG)).toBe(1);
    expect(stock.claim(a, SEED)).toBe(0);
    stock.unclaim(a, SEED);
    expect(stock.free(a, SEED)).toBe(1);
    stock.hold(b, STONE);
    stock.hold(b, SEED);
    expect(stock.room(b, LOG, 0)).toBe(STORE_STACK - 2);
    // Open ground never takes two kinds.
    const open = at(1000, 506);
    expect(stock.put(open, LOG)).toBe(true);
    expect(stock.room(open, STONE, 0)).toBe(0);
    expect(stock.put(open, STONE)).toBe(false);
  });

  /** Every two things lying loose anywhere: how near the nearest two are. */
  const nearest = (stock: { count(i: number): number; ground: Uint8Array; px: Float32Array; py: Float32Array }) => {
    const all: [number, number][] = [];
    for (let i = 0; i < ZONE_CELLS; i++) if (stock.ground[i] === OPEN_GROUND) for (let k = 0; k < stock.count(i); k++) all.push([stock.px[i * STACK + k], stock.py[i * STACK + k]]);
    let min = Infinity;
    all.forEach(([x, y], a) => all.slice(0, a).forEach(([u, v]) => (min = Math.min(min, Math.hypot(x - u, y - v)))));
    return min;
  };
  const rest = (stock: Stock) => {
    for (let n = 0; n < 200; n++) stock.settle(() => 0);
  };

  it('lie on open ground each by itself, clear of each other', () => {
    const stock = new Stock();
    stock.lay(null, () => true, []);
    const open = at(1000, 506);
    const [dc, dr] = cellAt(open);
    // All put down at one spot: the first lies there, the others beside it.
    for (let k = 0; k < 3; k++) expect(stock.put(open, LOG, dc + 0.5, dr + 0.4)).toBe(true);
    expect(stock.put(open, LOG)).toBe(false);
    expect(stock.px[open * STACK]).toBeCloseTo(dc + 0.5, 5);
    expect(stock.py[open * STACK]).toBeCloseTo(dr + 0.4, 5);
    expect(nearest(stock)).toBeGreaterThanOrEqual(2 * THING_RADIUS - 1e-5);
    // Nobody saw these put down: as clear of each other, three to a cell over a whole patch.
    const items = noItems();
    for (let c = 995; c < 1005; c++) for (let r = 504; r < 510; r++) setThings(items, at(c, r), LOG, 3);
    stock.items = items;
    expect(nearest(stock)).toBeGreaterThanOrEqual(2 * THING_RADIUS - 1e-5);
    // Kept in one pile by a page from before: they push each other apart.
    for (const k of [0, 1, 2]) stock.setSpot(open, k, dc + 0.5, dr + 0.5, 0);
    expect(nearest(stock)).toBe(0);
    rest(stock);
    expect(nearest(stock)).toBeGreaterThan(2 * THING_RADIUS - 0.005);
  });

  it('are pushed along by people, into each other and over into the next cell', () => {
    const stock = new Stock();
    stock.lay(null, () => true, []);
    const open = at(1000, 506);
    const [dc, dr] = cellAt(open);
    const next = cellIndex(dc + 1, dr);
    stock.put(open, LOG, dc + 0.5, dr + 0.5);
    stock.put(next, LOG, dc + 1.3, dr + 0.5);
    let crossed = false;
    for (let step = 0; step < 50; step++) {
      const x = dc + step * 0.02;
      crossed = stock.shove(x, dr + 0.5, PERSON_RADIUS, 1, 0, () => 0).crossed || crossed;
      crossed = stock.settle(() => 0) || crossed;
      for (const i of [open, next]) for (let k = 0; k < stock.count(i); k++) expect(stock.px[i * STACK + k] - x).toBeGreaterThan(PERSON_RADIUS + THING_RADIUS - 0.03);
    }
    rest(stock);
    expect(crossed).toBe(true);
    expect(stock.count(open)).toBe(0);
    expect(stock.count(next)).toBe(2);
    // The one ahead was pushed on by the one behind it.
    expect(Math.max(stock.px[next * STACK], stock.px[next * STACK + 1])).toBeGreaterThan(dc + 1.35);
    expect(nearest(stock)).toBeGreaterThan(2 * THING_RADIUS - 0.005);
  });

  it('stop at a building, and hold back whoever walks into them there', () => {
    const stock = new Stock();
    const open = at(1000, 506);
    const [dc, dr] = cellAt(open);
    const wall = cellIndex(dc + 1, dr);
    stock.lay(null, (i) => i !== wall, []);
    stock.put(open, LOG, dc + 0.95, dr + 0.5);
    expect(stock.px[open * STACK]).toBeCloseTo(dc + 1 - THING_RADIUS, 5);
    const hit = stock.shove(dc + 0.8, dr + 0.5, PERSON_RADIUS, 1, 0, () => 0);
    expect(hit.crossed).toBe(false);
    expect(stock.px[open * STACK]).toBeCloseTo(dc + 1 - THING_RADIUS, 5);
    expect(hit.bx).toBeCloseTo(-PERSON_RADIUS, 4);
    // Built beside one lying at the very edge: it is pushed off the wall.
    const south = cellIndex(dc, dr + 1);
    stock.setSpot(open, 0, dc + 0.5, dr + 0.99, 0);
    stock.lay(null, (i) => i !== wall && i !== south, []);
    rest(stock);
    expect(stock.py[open * STACK]).toBeCloseTo(dr + 1 - THING_RADIUS, 5);
  });

  it('stay clear of each other and of people while a town carries them about', () => {
    const zones = store(994, 504, 995, 504);
    const lots: [number, number, number, number][] = [];
    for (let c = 998; c < 1003; c++) for (let r = 504; r < 508; r++) lots.push([LOG, 3, c, r]);
    const { town } = liveTown(zones, { transport: 4 }, lying(...lots), true);
    let seen = 0;
    let deep = 0;
    run(town, T0, 200, (now) => {
      const { things, walkers, items } = town.view(now);
      expect(nearest(things as Stock)).toBeGreaterThan(2 * THING_RADIUS - 0.08);
      for (const w of walkers) {
        if (w.inside || w.alpha < 0.05) continue;
        for (let i = 0; i < ZONE_CELLS; i++) {
          if (things.ground[i] !== OPEN_GROUND) continue;
          for (let k = 0; items[i * STACK + k]; k++) {
            seen++;
            if (Math.hypot(things.px[i * STACK + k] - w.x, things.py[i * STACK + k] - w.y) < PERSON_RADIUS + THING_RADIUS - 0.08) deep++;
          }
        }
      }
    });
    expect(seen).toBeGreaterThan(0);
    expect(deep).toBe(0);
  });

  it('go where their kind lies, then to an empty cell, and share a cell only when that is much nearer', () => {
    // Three cells in a row, then one far off.
    const zones = store(996, 504, 998, 504, store(996, 510, 996, 510));
    const [a, b, c, far] = [at(996, 504), at(997, 504), at(998, 504), at(996, 510)];
    const stock = new Stock();
    stock.mixing = true;
    stock.lay(zones, () => true, []);
    stock.layStores(storeIds(zones, null), new Map());
    stock.put(a, LOG);
    stock.put(c, STONE);
    const [x, y] = [996.5 - hall.col, 504.5 - hall.row];
    const nearest = (kind: number) => stock.storeNear(x, y, kind, () => 0);
    expect(nearest(LOG)).toBe(a);
    expect(nearest(STONE)).toBe(c);
    // Seed: the empty cell next door, not a share of the logs' cell.
    expect(nearest(SEED)).toBe(b);
    for (let k = 0; k < STORE_STACK; k++) stock.put(b, WHEAT);
    // With no empty cell near, it shares the nearest: the empty one is more than SHARE_COST further.
    expect(510 - 504).toBeGreaterThan(SHARE_COST);
    expect(nearest(SEED)).toBe(a);
    // With every near cell full, it goes to the far one.
    for (const i of [a, c]) while (stock.count(i) < STORE_STACK) stock.put(i, LOG);
    expect(nearest(SEED)).toBe(far);
  });

  it('keep the room kept for a kind to it, a place at a time, the rest to anything', () => {
    const zones = store(1004, 504, 1005, 504);
    const [a, b] = [at(1004, 504), at(1005, 504)];
    const ids = storeIds(zones, null);
    const stock = new Stock();
    stock.mixing = true;
    stock.lay(zones, () => true, []);
    // 2 cells * STORE_STACK places total: 2 for logs, 1 for stone, rest for anything.
    const freePlaces = 2 * STORE_STACK - 3;
    stock.layStores(ids, new Map([[ids[a], new Map([[LOG, 2], [STONE, 1]])]]));
    const fill = (kind: number) => {
      let n = 0;
      for (const i of [a, b]) {
        while (stock.room(i, kind, 0) > 0) {
          expect(stock.put(i, kind)).toBe(true);
          n++;
        }
      }
      return n;
    };
    expect(fill(SEED)).toBe(freePlaces);
    expect(fill(LOG)).toBe(2);
    expect(fill(STONE)).toBe(1);
    expect(fill(WHEAT)).toBe(0);
    // A stone taken away: its place waits for stone.
    stock.take(a, STONE) || stock.take(b, STONE);
    expect(fill(SEED)).toBe(0);
    expect(fill(STONE)).toBe(1);
    const use = stock.storeUse(ids[a]);
    expect(use.count[SEED]).toBe(freePlaces);
    expect(use.count[LOG]).toBe(2);
    expect(use.count[STONE]).toBe(1);
  });

  it('carriers fill a warehouse with things of every kind, two kinds to a cell when there is no other room', () => {
    const zones = store(994, 504, 995, 504);
    const warehouse = [at(994, 504), at(995, 504)];
    // 2 warehouse cells = 6 places total: 2 logs, 2 stone, 2 seed.
    const piles: [number, number, number, number][] = [
      [LOG, 2, 1004, 504],
      [STONE, 2, 1005, 505],
      [SEED, 2, 996, 495],
    ];
    const kept = (mixed: boolean) => {
      const { town, state } = liveTown(zones, { transport: 2 }, lying(...piles), mixed);
      let lost = 0;
      run(town, T0, 500, (now) => {
        const view = town.view(now);
        if (totalOf(view.items) + view.walkers.filter((w) => w.load).length !== 6) lost++;
      });
      expect(lost).toBe(0);
      expect([...state.items]).toEqual([...town.view(T0).items]);
      return { items: state.items, stored: state.stored };
    };
    // One kind a cell: two kinds take the two cells, and the third finds no room.
    const one = kept(false);
    expect(warehouse.every((i) => kindsOn(one.items, i).length === 1)).toBe(true);
    expect(warehouse.reduce((n, i) => n + thingsOn(one.items, i), 0)).toBeLessThan(6);
    expect(one.stored.every((text) => !text.includes('-'))).toBe(true);
    // Kinds together: all of it is in.
    const all = kept(true);
    expect(warehouse.reduce((n, i) => n + thingsOn(all.items, i), 0)).toBe(6);
    expect(totalOf(all.items, SEED)).toBe(2);
    expect(warehouse.some((i) => kindsOn(all.items, i).length === 2)).toBe(true);
    expect(all.stored.at(-1)!.includes('-')).toBe(true);
  });

  it('builders fetch the logs and the stone for a farm from one cell holding both', () => {
    let zones = applyFarm(null, hall, 990, 502, true, code)!;
    zones = store(995, 506, 997, 506, zones);
    const cell = at(995, 506);
    const items = noItems();
    // Mixed cell holds 1 log + 2 stone (3 items max); remaining logs on adjacent warehouse cells.
    items.set([LOG, STONE, STONE], cell * STACK);
    items.set([LOG, LOG, LOG], at(996, 506) * STACK);
    items.set([STONE], at(997, 506) * STACK);
    const { town, state } = liveTown(zones, { build: 2 }, items, true);
    run(town, T0, 400);
    expect(layoutOf(state.zones).buildings.find((b) => b.kind === 'farm')?.planned).toBe(false);
    // All 4 logs and 2 stones used; 1 stone left.
    expect(totalOf(state.items, LOG)).toBe(0);
    expect(totalOf(state.items, STONE)).toBe(1);
    for (const i of footprint(at(990, 502), 3, 2)!) expect(thingsOn(state.items, i)).toBe(0);
  });

  it('over time away too, carriers fill a warehouse two kinds to a cell when there is no other room', () => {
    const zones = store(994, 504, 995, 504);
    const warehouse = [at(994, 504), at(995, 504)];
    const away = (mixed: boolean) =>
      catchUp(
        {
          zones,
          felled: null,
          items: lying([LOG, 2, 1004, 504], [STONE, 2, 1005, 505], [SEED, 2, 996, 495]),
          staff: null,
          jobs: { transport: 2 },
          people: 4,
          seed: 1,
          grown: new Uint8Array(ZONE_CELLS),
          flat: (i) => i >= 0,
          door: cellIndex(0, 2),
          stores: { ids: storeIds(zones, null), quotas: new Map() },
          mixed,
        },
        3600,
      );
    const one = away(false);
    expect(warehouse.every((i) => kindsOn(one.items, i).length === 1)).toBe(true);
    expect(warehouse.reduce((n, i) => n + thingsOn(one.items, i), 0)).toBeLessThan(6);
    expect(totalOf(one.items)).toBe(6);
    const all = away(true);
    expect(warehouse.reduce((n, i) => n + thingsOn(all.items, i), 0)).toBe(6);
    expect(warehouse.some((i) => kindsOn(all.items, i).length === 2)).toBe(true);
    expect(totalOf(all.items)).toBe(6);
  });
});
