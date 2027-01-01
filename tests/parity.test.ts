import { describe, expect, it } from 'vitest';
import { REACH_CELLS } from '../src/gather';
import { FLOUR, type Items, LOG, noItems, setThings, totalOf } from '../src/items';
import type { CaughtUp } from '../src/offline';
import { Town, type TownData } from '../src/people';
import { cellIndex } from '../src/routes';
import { NO_STORES, type StoreData } from '../src/stores';
import { FLOODED } from '../src/underground';
import { applyWork, applyZones, type FreeWork, WAREHOUSE, workAnchor, ZONE_CELLS, type ZoneGrid } from '../src/zones';
import { fuelledTally, sawTies } from './fit';

// The same country lived through with the page open and with it closed: its
// people get as much done either way. Whatever they learn to do while watched
// (people.ts) they have to do just so while nobody looks (offline.ts).

const hall = { key: '27_13', col: 1000, row: 500 };
const T0 = 1_800_000_000;
const at = (dc: number, dr: number) => cellIndex(dc, dr);

interface Scene {
  kind: FreeWork;
  /** Where its north-west cell is. */
  cell: [number, number];
  workers: number;
  carriers: number;
  inside?: string;
  items?: Items;
  /** Wild trees on a cell (from the hall). */
  trees?: (dc: number, dr: number) => number;
}

/** One warehouse, one working building of 2 × 2 cells, and ten people who are neither hungry nor asleep. */
function country(s: Scene) {
  let zones: ZoneGrid = applyWork(null, hall, hall.col + s.cell[0], hall.row + s.cell[1], 2, 2, 2, () => 1, s.kind)!;
  const anchor = at(...s.cell);
  zones[anchor] = workAnchor(s.kind, true, 2);
  zones = applyZones(zones, hall, { col0: hall.col - 10, row0: hall.row + 5, col1: hall.col - 5, row1: hall.row + 9 }, WAREHOUSE, false, () => 1)!;
  const ids = Uint8Array.from({ length: ZONE_CELLS }, (_, i) => (zones[i] === WAREHOUSE ? 1 : 0));
  const grown = Array.from({ length: 10 }, (_, k) => T0 - 30 * 3600 + k);
  const fed = grown.map(() => T0 + 30 * 3600);
  let data: TownData = {
    zones,
    jobs: { work: s.workers, transport: s.carriers },
    founded: (T0 - 90_000) * 1000,
    clock: T0 * 1000,
    folk: { first: 0, born: grown, fed },
    meals: { first: 0, fed } as TownData['meals'],
    staff: new Map([[anchor, s.workers]]),
    items: s.items ?? noItems(),
    mixed: true,
    woods: true,
    felled: new Uint8Array(REACH_CELLS),
    plans: { plans: new Map(), made: fuelledTally(anchor, anchor + 1) },
    stores: { ...NO_STORES, cells: ids, fields: s.kind === 'sawmill' ? sawTies(zones) : new Map(), ovens: new Map(s.inside ? [[anchor, s.inside]] : []) } as StoreData,
  };
  const town = new Town(
    hall,
    true,
    () => 1,
    () => {},
    { grown: (col, row) => s.trees?.(col - hall.col, row - hall.row) ?? 0, felled: (i) => void (data = { ...data, felled: data.felled!.map((n, k) => (k === i ? n + 1 : n)) }) },
    {
      onItems: (items) => void (data = { ...data, items: items.slice() }),
      onMine: (mine, state) => void (data = { ...data, stores: { ...data.stores!, ovens: new Map([[mine, state]]) } }),
    },
  );
  town.sync(data, 0);
  town.advance(T0 * 1000);
  return { town, now: () => data, step: (ms: number) => (town.sync(data, 0), town.advance(ms)) };
}

/** Things of `kind` there are (any kind in a list) after `seconds`, with the page open and with it closed. */
function both(s: Scene, seconds: number, ...kinds: number[]): [watched: number, away: number] {
  const open = country(s);
  for (let t = 1; t <= seconds; t++) open.step((T0 + t) * 1000);
  const shut = country(s).town as unknown as { catchUp(seconds: number, from: number): CaughtUp };
  const after = shut.catchUp(seconds, T0);
  const count = (items: Items) => kinds.reduce((n, kind) => n + totalOf(items, kind), 0);
  return [count(open.town.itemsNow()), count(after.items)];
}

/** Within a tenth of one another, or the couple of things people are just carrying. */
function alike([watched, away]: [number, number]): void {
  expect(watched).toBeGreaterThan(5);
  expect(Math.abs(away - watched)).toBeLessThanOrEqual(Math.max(5, watched * 0.1));
}

describe('people get as much done with the page closed as with it open', () => {
  it('felling trees and carrying the logs', () => {
    alike(both({ kind: 'sawmill', cell: [-6, -4], workers: 4, carriers: 3, trees: (dc, dr) => (dc < -3 && dr < 3 ? 3 : 0) }, 3600, 1, LOG, 5, 6));
  });

  it('baking', () => {
    const items = noItems();
    for (let k = 0; k < 18; k++) setThings(items, at(-10 + (k % 6), 5 + Math.floor(k / 6)), FLOUR, 9);
    alike(both({ kind: 'bakery', cell: [5, 4], workers: 4, carriers: 2, inside: 'p7777', items }, 2400, 11));
  });

  it('pumping a flooded mine dry, everyone together, and digging on', () => {
    const scene: Scene = { kind: 'mine', cell: [5, 4], workers: 4, carriers: 2, inside: FLOODED };
    alike(both(scene, 1800, 4, 12, 24, 25));
  });
});
