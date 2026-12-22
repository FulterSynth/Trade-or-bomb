import { describe, expect, it } from 'vitest';
import { REACH_CELLS, UNBUILD } from '../src/gather';
import { FIR_LOG, type Items, LOG, noItems, STACK, STONE, totalOf } from '../src/items';
import { catchUp } from '../src/offline';
import { Town, type TownData } from '../src/people';
import { cellIndex } from '../src/routes';
import { givesBack, planSites, siteChanges } from '../src/sites';
import { encodeStoreys, storeysOf } from '../src/storeys';
import { NO_STORES, type StoreData } from '../src/stores';
import { applyWork, applyZones, layoutOf, RESIDENTIAL, withHome, type ZoneGrid, zoneIndex } from '../src/zones';

// Built working buildings and homes of several storeys pulled down by
// builders: a home from the top down, everything they were built of back.

const hall = { key: '27_13', col: 1000, row: 500 };
const T0 = 1_800_000_000_000;
const OLD = T0 - 3_600_000;
const at = (col: number, row: number) => zoneIndex(hall, col, row);
const FLAT = () => 1;
/** Water east of the hall from column 1006. */
const SHORE = (col: number) => (col >= 1006 ? 0 : 1);

function bakery(): ZoneGrid {
  const zones = applyWork(null, hall, 1003, 503, 2, 2, 2, FLAT, 'bakery')!;
  zones[at(1003, 503)] += 4;
  return zones;
}

function home(): ZoneGrid {
  const zones = applyZones(null, hall, { col0: 994, row0: 505, col1: 995, row1: 505 }, RESIDENTIAL, false, FLAT);
  return withHome(zones, at(994, 505), 2, 1, 2);
}

function mark(zones: ZoneGrid): Uint8Array {
  const marks = new Uint8Array(REACH_CELLS);
  for (const b of layoutOf(zones).buildings) for (const i of b.cells) marks[i] = UNBUILD;
  return marks;
}

/** A town whose browser runs it: what it stores comes back to it, as from the database. */
function run(start: ZoneGrid, marks: Uint8Array, extra: Partial<TownData> = {}, code: (col: number, row: number) => number = FLAT) {
  const state = { zones: start, marks, items: noItems() as Items, stores: (extra.stores ?? NO_STORES) as StoreData, floors: [] as number[], now: T0 };
  let version = 0;
  const data = (): TownData => ({ jobs: { build: 2, work: 1 }, founded: OLD, ...extra, zones: state.zones, items: state.items, gather: state.marks, stores: state.stores });
  const town: Town = new Town(
    hall,
    true,
    code,
    (changes) => {
      state.zones = state.zones.slice();
      for (const { index, to } of changes) state.zones[index] = to;
      town.sync(data(), ++version);
    },
    undefined,
    {
      onItems: (next) => void (state.items = next.slice()),
      onGather: (next) => {
        state.marks = next.slice();
        town.sync(data(), ++version);
      },
      onStorey: (anchor, by) => {
        const { built } = storeysOf(state.stores.storeys, anchor);
        const storeys = new Map(state.stores.storeys);
        const text = encodeStoreys({ built: built + by, wanted: built + by });
        if (text) storeys.set(anchor, text);
        else storeys.delete(anchor);
        state.floors.push(built + by);
        state.stores = { ...state.stores, storeys };
        town.sync(data(), ++version);
      },
    },
  );
  town.sync(data(), version);
  const until = (done: () => boolean, steps = 6000) => {
    for (let k = 0; k < steps && !done(); k++) town.advance((state.now += 100));
  };
  const set = (next: Uint8Array) => {
    state.marks = next;
    town.sync(data(), ++version);
  };
  return { town, state, until, set };
}

describe('pulling buildings down', () => {
  it('plans a working building as one site that gives back all it took', () => {
    const zones = bakery();
    const [b] = layoutOf(zones).buildings;
    expect(givesBack(b, null).sort()).toEqual([LOG, LOG, STONE, STONE].sort());
    const looks = new Uint8Array(zones.length);
    looks[b.anchor] = 2;
    expect(givesBack(b, looks)).toEqual([FIR_LOG, FIR_LOG, FIR_LOG, FIR_LOG]);
    const marks = mark(zones);
    const [site] = planSites(zones, layoutOf(zones), 0, () => false, () => 0, 1, [], null, null, (i) => marks[i] === UNBUILD);
    expect([site.kind, site.anchor, site.seconds]).toEqual(['unbuild', b.anchor, 60]);
    expect(siteChanges(zones, site).map((c) => c.to)).toEqual([0, 0, 0, 0]);
  });

  it('the builders take a bakery apart; its baker leaves at once and stays away', () => {
    const zones = bakery();
    const anchor = at(1003, 503);
    const stores: StoreData = { ...NO_STORES, ovens: new Map([[anchor, 1]]) };
    const t = run(zones, new Uint8Array(REACH_CELLS), { stores, staff: new Map([[anchor, 1]]) });
    t.until(() => t.town.workersAt(anchor) === 1);
    expect(t.town.workersAt(anchor)).toBe(1);
    t.set(mark(zones));
    t.until(() => false, 30);
    expect(t.town.workersAt(anchor)).toBe(0);
    expect(t.state.zones[anchor]).not.toBe(0);
    t.until(() => !t.state.zones[anchor]);
    expect(layoutOf(t.state.zones).buildings).toEqual([]);
    expect(t.state.marks.some((v) => v)).toBe(false);
    expect([totalOf(t.state.items, LOG), totalOf(t.state.items, STONE)]).toEqual([2, 2]);
  });

  it('called off, the building stands and its worker comes back', () => {
    const zones = bakery();
    const anchor = at(1003, 503);
    const t = run(zones, mark(zones), { stores: { ...NO_STORES, ovens: new Map([[anchor, 1]]) }, staff: new Map([[anchor, 1]]) });
    t.until(() => (t.town.razing(anchor) ?? 0) > 0);
    t.set(new Uint8Array(REACH_CELLS));
    t.until(() => t.town.workersAt(anchor) === 1);
    expect(t.town.workersAt(anchor)).toBe(1);
    t.until(() => false, 1500);
    expect(layoutOf(t.state.zones).buildings.length).toBe(1);
  });

  it('a home of three storeys comes down a storey at a time from the top', () => {
    const zones = home();
    const anchor = at(994, 505);
    const t = run(zones, mark(zones), { stores: { ...NO_STORES, storeys: new Map([[anchor, '33']]) } });
    t.until(() => t.state.floors.length === 1);
    expect(t.state.zones[anchor]).not.toBe(0);
    expect(totalOf(t.state.items, FIR_LOG)).toBe(2);
    t.until(() => !t.state.zones[anchor]);
    expect(t.state.floors).toEqual([2, 1]);
    expect(layoutOf(t.state.zones).buildings).toEqual([]);
    expect(totalOf(t.state.items, FIR_LOG)).toBe(6);
  });

  it('a pier gives its logs and stones back on the shore, and nobody is left on the water', () => {
    const zones = applyWork(null, hall, 1006, 500, 3, 2, 3, SHORE, 'port')!;
    zones[at(1006, 500)] += 4;
    const [b] = layoutOf(zones).buildings;
    expect(b.kind).toBe('port');
    const t = run(zones, mark(zones), {}, SHORE);
    t.until(() => !t.state.zones[b.anchor], 12000);
    expect(t.state.zones[b.anchor]).toBe(0);
    expect(totalOf(t.state.items, LOG) + totalOf(t.state.items, STONE)).toBe(6);
    for (const i of b.cells) expect(t.state.items[i * STACK]).toBe(0);
    t.until(() => false, 1200);
    for (const p of t.town.snapshot()) expect(hall.col + p.x).toBeLessThan(1006.5);
  });

  it('while nobody watches too', () => {
    let zones = bakery();
    const h = home();
    zones = zones.map((v, i) => v || h[i]);
    const anchor = at(994, 505);
    const after = catchUp(
      {
        zones,
        felled: null,
        items: noItems(),
        staff: new Map([[at(1003, 503), 1]]),
        jobs: { build: 2 },
        people: 3,
        seed: 7,
        grown: new Uint8Array(REACH_CELLS),
        flat: () => true,
        door: cellIndex(0, 2),
        mixed: true,
        gather: mark(zones),
        stores: { ids: new Uint8Array(zones.length), quotas: new Map(), storeys: new Map([[anchor, '33']]) },
      },
      3600,
    );
    expect(layoutOf(after.zones).buildings).toEqual([]);
    expect(after.gather?.some((v) => v)).toBe(false);
    expect(after.storeys?.has(anchor)).toBe(false);
    expect([totalOf(after.items, FIR_LOG), totalOf(after.items, LOG), totalOf(after.items, STONE)]).toEqual([6, 2, 2]);
  });
});
