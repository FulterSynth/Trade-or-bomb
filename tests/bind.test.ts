import { describe, expect, it } from 'vitest';
import { noCrops } from '../src/crops';
import { FLOUR, LOG, type Items, noItems, SEED, setThings, STACK, STONE, STORE_STACK, thingsOn, totalOf, WHEAT } from '../src/items';
import { catchUp } from '../src/offline';
import { Town, type TownData } from '../src/people';
import { cellIndex } from '../src/routes';
import { Stock } from '../src/stock';
import {
  applyInputBind,
  decodeStores,
  diffBindChanges,
  inputBindChanges,
  inputBindOf,
  inputBindsOf,
  MAX_STORES,
  NO_STORES,
  outBindsOf,
  setInputBindsInMap,
  setOutBindsInMap,
  storeIds,
} from '../src/stores';
import { applySawmill, applyWork, applyWorkshop, applyZones, FIELD_SOWN, layoutOf, MILL, SAWMILL, WAREHOUSE, workAnchor, ZONE_CELLS, type ZoneGrid, zoneIndex } from '../src/zones';
import { fitGrid, ovensFor, sawTies } from './fit';

// A working building tied to a warehouse: what lies in its yard is carried
// only there, and that warehouse takes nothing else.

const hall = { key: '27_13', col: 1000, row: 500 };
const code = () => 1;
const T0 = 1_800_000_000_000;
const OLD = T0 - 3_600_000;
const at = (col: number, row: number) => zoneIndex(hall, col, row);

const store = (col0: number, row0: number, col1: number, row1: number, zones: ZoneGrid | null) =>
  applyZones(zones, hall, { col0, row0, col1, row1 }, WAREHOUSE, false, code)!;

/** A built sawmill at (990, 495), a warehouse right by the hall (A, number 1) and one far west near the sawmill (B, number 2). */
function town0(): { zones: ZoneGrid; mill: number; near: number[]; far: number[] } {
  let zones = applySawmill(null, hall, 990, 495, code)!;
  const mill = at(990, 495);
  zones[mill] = SAWMILL;
  zones = store(1003, 500, 1003, 501, zones);
  zones = store(986, 500, 986, 501, zones);
  const ids = storeIds(zones, null);
  const near = [at(1003, 500), at(1003, 501)];
  const far = [at(986, 500), at(986, 501)];
  expect(ids[near[0]]).not.toBe(ids[far[0]]);
  return { zones, mill, near, far };
}

function run(town: Town, from: number, seconds: number): number {
  let now = from;
  for (let k = 0; k < seconds * 10; k++) {
    now += 100;
    town.advance(now);
  }
  return now;
}

function liveTown(zones: ZoneGrid, items: Items, stores: TownData['stores'], jobs: TownData['jobs'] = { transport: 3 }, staff: TownData['staff'] = null) {
  const state = { items };
  const data = (): TownData => ({ zones, jobs, staff, founded: OLD, items: state.items, stores });
  const town: Town = new Town(hall, true, code, () => {}, { grown: () => 0, felled: () => {} }, {
    onItems: (next) => {
      state.items = next;
    },
  });
  town.sync(data(), 0);
  return { town, state };
}

const onCells = (items: Items, cells: number[]) => cells.reduce((n, i) => n + thingsOn(items, i), 0);

describe('a working building tied to a warehouse', () => {
  it('is read from stores/.../b, anything else left out', () => {
    const data = decodeStores({ b: { a120: 3, a7: 0, x5: 2, a99999: 1, a8: 'z' } });
    expect([...data.binds]).toEqual([[120, 3]]);
    expect(decodeStores(null).binds.size).toBe(0);
    expect(NO_STORES.binds.size).toBe(0);
  });

  it('sends what lies in its yard only to its warehouse, which takes nothing else', () => {
    const { zones, mill, far } = town0();
    const ids = storeIds(zones, null);
    const stock = new Stock();
    stock.lay(zones, () => true, []);
    const b = layoutOf(zones).buildings.find((x) => x.anchor === mill)!;
    stock.layStores(ids, new Map(), new Map([[mill, ids[far[0]]]]), layoutOf(zones).buildings);
    const yard = at(990, 498);
    expect(stock.needOf(yard)).toEqual(new Set([ids[far[0]]]));
    expect(stock.needOf(at(1000, 510))).toBeNull();
    expect(stock.needFrom(b)).toEqual(new Set([ids[far[0]]]));
    // The far warehouse takes from the yard only; the near one anything but.
    expect(stock.admits(far[0], stock.needOf(yard))).toBe(true);
    expect(stock.admits(at(1003, 500), stock.needOf(yard))).toBe(false);
    expect(stock.admits(far[0], 0)).toBe(false);
    expect(stock.admits(at(1003, 500), 0)).toBe(true);
    // A tie to a warehouse that is not there counts for nothing.
    stock.layStores(ids, new Map(), new Map([[mill, 9]]), layoutOf(zones).buildings);
    expect(stock.needOf(yard)).toBeNull();
    expect(stock.admits(far[0], 0)).toBe(true);
  });

  it('carriers take logs from the sawmill to its warehouse, and other things elsewhere', () => {
    const { zones, mill, near, far } = town0();
    const ids = storeIds(zones, null);
    const items = noItems();
    setThings(items, at(990, 498), LOG, 4);
    setThings(items, at(995, 505), STONE, 3);
    const plain = liveTown(zones, items.slice(), { cells: null, quotas: new Map(), binds: new Map() });
    run(plain.town, T0, 400);
    // Untied: the logs go wherever is nearest, and the stone goes to the nearest too.
    expect(onCells(plain.state.items, near) + onCells(plain.state.items, far)).toBe(7);
    const tied = liveTown(zones, items.slice(), { cells: null, quotas: new Map(), binds: new Map([[mill, ids[near[0]]]]) });
    run(tied.town, T0, 400);
    // Tied to the near warehouse (far from the sawmill): every log there, the stone in the other one.
    expect(totalOf(tied.state.items, LOG)).toBe(4);
    for (const i of near) expect(thingsOn(tied.state.items, i) === 0 || tied.state.items[i * STACK] === LOG).toBe(true);
    expect(onCells(tied.state.items, near)).toBe(4);
    expect(onCells(tied.state.items, far)).toBe(3);
  });

  it('over time away, carriers keep to the tie too', () => {
    const { zones, mill, near, far } = town0();
    const ids = storeIds(zones, null);
    const items = noItems();
    setThings(items, at(990, 498), LOG, 4);
    setThings(items, at(995, 505), STONE, 3);
    const after = catchUp(
      {
        zones,
        felled: null,
        items,
        staff: null,
        jobs: { transport: 2 },
        people: 4,
        seed: 1,
        grown: new Uint8Array(ZONE_CELLS),
        flat: (i) => i >= 0,
        door: cellIndex(0, 2),
        stores: { ids, quotas: new Map(), binds: new Map([[mill, ids[near[0]]]]) },
      },
      3600,
    );
    expect(onCells(after.items, near)).toBe(4);
    expect(totalOf(after.items, LOG)).toBe(4);
    expect(onCells(after.items, far)).toBe(3);
  });

  it('encodes and decodes workshop input binds within existing RTDB rules (1..35)', () => {
    const anchor = at(994, 495);
    const farmAnchor = at(990, 500);
    const binds = new Map<number, number>();
    applyInputBind(binds, anchor, { kind: 'store', id: 2 });
    expect(inputBindOf(anchor, binds)).toEqual({ kind: 'store', id: 2 });

    applyInputBind(binds, anchor, { kind: 'building', anchor: farmAnchor });
    expect(inputBindOf(anchor, binds)).toEqual({ kind: 'building', anchor: farmAnchor });
    for (const val of binds.values()) {
      expect(Number.isInteger(val) && val >= 1 && val <= MAX_STORES).toBe(true);
    }

    const dbPatch = inputBindChanges('stores/u/h/b', anchor, { kind: 'building', anchor: farmAnchor });
    expect(Object.keys(dbPatch).length).toBe(3);
    for (const v of Object.values(dbPatch)) {
      if (v !== null) expect(typeof v === 'number' && v >= 1 && v <= MAX_STORES).toBe(true);
    }

    applyInputBind(binds, anchor, null);
    expect(inputBindOf(anchor, binds)).toBeNull();
  });

  it('respects mill input binds both offline and live, and marks working mills active', () => {
    let zones = applyWorkshop(null, hall, 995, 495, code, 'mill')!;
    const millAnchor = at(995, 495);
    zones[millAnchor] = MILL;
    // Made of any size with millstones in it (see fit.ts): its input ties are kept in the corner slots then.
    zones = fitGrid(zones);
    zones = store(992, 495, 992, 495, zones); // Store A (empty)
    zones = store(1003, 500, 1003, 500, zones); // Store B (has wheat)
    const ids = storeIds(zones, null);
    const storeA = at(992, 495);
    const storeB = at(1003, 500);
    const idA = ids[storeA];
    const idB = ids[storeB];
    expect(idA).not.toBe(idB);

    const items = noItems();
    setThings(items, storeB, WHEAT, 3);

    // Mill bound to empty Store A: offline simulation must NOT take wheat from Store B.
    const bindsA = new Map<number, number>();
    setInputBindsInMap(bindsA, millAnchor, [{ kind: 'store', id: idA }], false);
    const blocked = catchUp(
      {
        zones,
        felled: null,
        items: items.slice(),
        staff: new Map([[millAnchor, 1]]),
        jobs: { work: 1 },
        people: 2,
        seed: 1,
        grown: new Uint8Array(ZONE_CELLS),
        flat: (i) => i >= 0,
        door: cellIndex(0, 2),
        stores: { ids, quotas: new Map(), binds: bindsA, ovens: ovensFor(zones) },
      },
      1800,
    );
    expect(blocked.report.flour).toBe(0);
    expect(totalOf(blocked.items, WHEAT)).toBe(3);

    // Mill bound to Store B: grinds wheat into flour offline.
    const bindsB = new Map<number, number>();
    setInputBindsInMap(bindsB, millAnchor, [{ kind: 'store', id: idB }], false);
    const ok = catchUp(
      {
        zones,
        felled: null,
        items: items.slice(),
        staff: new Map([[millAnchor, 1]]),
        jobs: { work: 1 },
        people: 2,
        seed: 1,
        grown: new Uint8Array(ZONE_CELLS),
        flat: (i) => i >= 0,
        door: cellIndex(0, 2),
        stores: { ids, quotas: new Map(), binds: bindsB, ovens: ovensFor(zones) },
      },
      1800,
    );
    expect(ok.report.flour).toBeGreaterThanOrEqual(1);
    expect(totalOf(ok.items, FLOUR)).toBeGreaterThanOrEqual(1);

    // Live simulation: while miller is inside grinding, post.working becomes true.
    const live = liveTown(zones, items.slice(), { cells: null, quotas: new Map(), binds: bindsB, ovens: ovensFor(zones) }, { work: 1 }, new Map([[millAnchor, 1]]));
    let sawWorking = false;
    let t = T0;
    for (let step = 0; step < 600; step++) {
      t += 200;
      live.town.advance(t);
      const post = live.town.view(t).posts.find((p) => p.anchor === millAnchor);
      if (post?.working) {
        sawWorking = true;
        break;
      }
    }
    expect(sawWorking).toBe(true);
  });

  it('reports full bound warehouse bottlenecks in offline catchUp', () => {
    let zones = applyWorkshop(null, hall, 995, 495, code, 'mill')!;
    const millAnchor = at(995, 495);
    zones[millAnchor] = MILL;
    zones = store(992, 495, 992, 495, zones);
    const ids = storeIds(zones, null);
    const storeCell = at(992, 495);
    const storeId = ids[storeCell];

    const items = noItems();
    // Fill the 1-cell bound warehouse completely with stone, and fill the mill's yard with flour.
    setThings(items, storeCell, STONE, STACK);
    const b = layoutOf(zones).buildings.find((x) => x.anchor === millAnchor)!;
    for (let dr = b.dr - 2; dr < b.dr + b.h + 2; dr++) {
      for (let dc = b.dc - 2; dc < b.dc + b.w + 2; dc++) {
        const i = cellIndex(dc, dr);
        if (i >= 0 && zones[i] === 0 && i !== cellIndex(0, 2)) setThings(items, i, FLOUR, STACK);
      }
    }
    const after = catchUp(
      {
        zones,
        felled: null,
        items,
        staff: new Map([[millAnchor, 1]]),
        jobs: { transport: 1, work: 1 },
        people: 2,
        seed: 1,
        grown: new Uint8Array(ZONE_CELLS),
        flat: (i) => i >= 0,
        door: cellIndex(0, 2),
        stores: { ids, quotas: new Map(), binds: new Map([[millAnchor, storeId]]) },
      },
      600,
    );
    expect(after.report.blockedStores).toContain(storeId);
  });

  it('encodes and decodes multiple output warehouses and multiple input sources within RTDB 1..35 rules', () => {
    const millAnchor = at(995, 495);
    const farm1 = at(990, 495);
    const farm2 = at(990, 502);
    const binds = new Map<number, number>();
    expect(setOutBindsInMap(binds, millAnchor, [1, 2, 5])).toBe(true);
    expect(
      setInputBindsInMap(binds, millAnchor, [
        { kind: 'building', anchor: farm1 },
        { kind: 'building', anchor: farm2 },
        { kind: 'store', id: 3 },
      ]),
    ).toBe(true);

    // Every encoded slot must satisfy Firebase RTDB rules: key a0..a1088, int value 1..35.
    const diff = diffBindChanges('stores/u/h/b', null, binds);
    const rawObj: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(diff)) {
      const slot = k.split('/').pop()!;
      expect(slot).toMatch(/^a(0|[1-9][0-9]*)$/);
      expect(typeof v).toBe('number');
      expect(Number.isInteger(v)).toBe(true);
      expect(v as number).toBeGreaterThanOrEqual(1);
      expect(v as number).toBeLessThanOrEqual(MAX_STORES);
      rawObj[slot] = v;
    }

    const decoded = decodeStores({ b: rawObj }).binds;
    expect(outBindsOf(millAnchor, decoded)).toEqual([1, 2, 5]);
    expect(inputBindsOf(millAnchor, decoded)).toEqual([
      { kind: 'building', anchor: farm1 },
      { kind: 'building', anchor: farm2 },
      { kind: 'store', id: 3 },
    ]);
  });

  it('spills over to a second bound warehouse when the first bound warehouse is full', () => {
    const { zones, mill, near, far } = town0();
    const ids = storeIds(zones, null);
    const s1 = ids[near[0]];
    const s2 = ids[far[0]];
    const binds = new Map<number, number>();
    setOutBindsInMap(binds, mill, [s1, s2]);

    const items = noItems();
    // Fill every cell of warehouse s1 to STORE_STACK (3) with stone, and put 2 logs in the sawmill yard.
    for (const c of near) setThings(items, c, STONE, STORE_STACK);
    setThings(items, at(990, 498), LOG, 2);

    const after = catchUp(
      {
        zones,
        felled: null,
        items,
        staff: new Map(),
        jobs: { transport: 2, work: 0 },
        people: 2,
        seed: 1,
        grown: new Uint8Array(ZONE_CELLS),
        flat: (i) => i >= 0,
        door: cellIndex(0, 2),
        stores: { ids, quotas: new Map(), binds },
      },
      1800,
    );
    // Warehouse s1 was full, so carriers carried the sawmill's logs into warehouse s2.
    expect(far.reduce((n, i) => n + thingsOn(after.items, i), 0)).toBe(2);
    expect(after.report.blockedStores).toEqual([]);
  });

  it('counts what lies about as something to carry only while a warehouse has room for it', () => {
    const { zones, near, far } = town0();
    const ids = storeIds(zones, null);
    const stock = new Stock();
    stock.lay(zones, () => true, []);
    stock.layStores(ids, new Map(), new Map(), layoutOf(zones).buildings);
    const items = noItems();
    setThings(items, at(995, 505), LOG, 3);
    setThings(items, at(995, 507), LOG, 3);
    stock.items = items;
    expect(stock.toBring(() => 0)).toBe(6);
    const all = [...near, ...far];
    for (const i of all) setThings(items, i, LOG, STORE_STACK);
    stock.items = items;
    expect(stock.toBring(() => 0)).toBe(0);
    setThings(items, all[0], LOG, STORE_STACK - 2);
    stock.items = items;
    expect(stock.toBring(() => 0)).toBe(2);
  });

  it('splits legacy 9-item open-ground piles into 3-item piles on rebalance without losing items', () => {
    const { zones, near } = town0();
    const ids = storeIds(zones, null);
    const stock = new Stock();
    stock.lay(zones, () => true, []);
    stock.layStores(ids, new Map(), new Map(), layoutOf(zones).buildings);
    const items = noItems();
    // Legacy save: 9 logs on a single open-ground cell, and 27 logs on a warehouse cell.
    const openCell = at(995, 505);
    setThings(items, openCell, LOG, 9);
    setThings(items, near[0], STONE, STORE_STACK);
    stock.items = items;
    expect(stock.rebalance(() => 0)).toBe(true);
    expect(totalOf(stock.items, LOG)).toBe(9);
    expect(totalOf(stock.items, STONE)).toBe(STORE_STACK);
    expect(stock.count(near[0])).toBe(STORE_STACK);
    for (let i = 0; i < ZONE_CELLS; i++) {
      expect(stock.count(i)).toBeLessThanOrEqual(stock.cap(i));
    }
  });

  describe('its workers carry what they make straight there', () => {
    /** The town's sawmill tied to warehouse B, trees west of it, and nobody to carry for them. */
    const tiedMill = (items: Items = noItems()) => {
      const { zones, mill, far } = town0();
      const ids = storeIds(zones, null);
      const grown = new Uint8Array(ZONE_CELLS);
      grown[at(988, 495)] = 2;
      grown[at(988, 496)] = 2;
      return { zones, far, grown, items, staff: new Map([[mill, 2]]), stores: { ids, cells: null, quotas: new Map(), binds: new Map([[mill, ids[far[0]]]]), fields: sawTies(zones) } };
    };
    const away = (t: ReturnType<typeof tiedMill>, seconds: number) =>
      catchUp({ zones: t.zones, felled: null, items: t.items, staff: t.staff, jobs: { work: 2 }, people: 2, seed: 1, grown: t.grown, flat: (i) => i >= 0, door: cellIndex(0, 2), stores: t.stores }, seconds);
    const live = (t: ReturnType<typeof tiedMill>) => {
      const state = { items: t.items, felled: new Uint8Array(ZONE_CELLS) };
      const data = (): TownData => ({ zones: t.zones, jobs: { work: 4 }, staff: t.staff, founded: OLD, items: state.items, stores: t.stores });
      const town: Town = new Town(hall, true, code, () => {}, { grown: (col, row) => t.grown[at(col, row)] ?? 0, felled: (i) => void state.felled[i]++ }, {
        onItems: (next) => {
          state.items = next;
        },
      });
      town.sync(data(), 0);
      return { town, state };
    };

    it('over time away', () => {
      const t = tiedMill();
      const after = away(t, 3600);
      expect(totalOf(after.items, LOG)).toBe(4);
      expect(onCells(after.items, t.far)).toBe(4);
    });

    it('live', () => {
      const t = tiedMill();
      const { town, state } = live(t);
      let now = T0;
      for (let k = 0; k < 12; k++) {
        now = run(town, now, 100);
        // Never a log anywhere but in the warehouse.
        expect(totalOf(state.items, LOG)).toBe(onCells(state.items, t.far));
      }
      expect(onCells(state.items, t.far)).toBeGreaterThanOrEqual(4);
    });

    it('and with no room left there the work waits, nothing laid on the ground', () => {
      const full = noItems();
      const { far } = tiedMill();
      for (const i of far) setThings(full, i, STONE, STORE_STACK);
      const after = away(tiedMill(full.slice()), 3600);
      expect(totalOf(after.items, LOG)).toBe(0);
      expect(after.report.blockedStores).toHaveLength(1);
      const t = tiedMill(full.slice());
      const { town, state } = live(t);
      run(town, T0, 500);
      expect(totalOf(state.items, LOG)).toBe(0);
      expect(state.felled.some((n) => n > 0)).toBe(false);
      expect(town.yardFull([...t.staff.keys()][0])).toBe(true);
    });

    it('a farm’s sheaves and seed too, live and over time away', () => {
      let zones = applyWork(null, hall, 990, 495, 2, 2, 2, code, 'farm')!;
      const farm = at(990, 495);
      zones[farm] = workAnchor('farm', true, 2);
      zones = store(986, 500, 986, 501, zones);
      const bed = at(990, 499);
      const ids = storeIds(zones, null);
      const barn = [at(986, 500), at(986, 501)];
      const make = () => {
        const z = zones.slice();
        z[bed] = FIELD_SOWN;
        const crops = noCrops();
        crops.plants[bed] = 2;
        crops.growth[bed] = 1;
        crops.units[bed] = 4;
        return { z, crops };
      };
      const stores = { ids, cells: null, quotas: new Map(), binds: new Map([[farm, ids[barn[0]]]]), fields: new Map([[bed, farm]]) };
      const staff = new Map([[farm, 1]]);
      const one = make();
      const after = catchUp({ zones: one.z, felled: null, items: noItems(), crops: one.crops, staff, jobs: { work: 1 }, people: 1, seed: 1, grown: new Uint8Array(ZONE_CELLS), flat: (i) => i >= 0, door: cellIndex(0, 2), stores }, 400);
      expect(onCells(after.items, barn)).toBe(totalOf(after.items, WHEAT) + totalOf(after.items, SEED));
      expect(totalOf(after.items, WHEAT)).toBe(2);
      const two = make();
      const state = { items: noItems() };
      const town = new Town(hall, true, code, () => {}, { grown: () => 0, felled: () => {} }, { onItems: (next) => void (state.items = next) });
      town.sync({ zones: two.z, jobs: { work: 4 }, staff, founded: OLD, items: state.items, crops: two.crops, stores }, 0);
      let now = T0;
      for (let k = 0; k < 20; k++) {
        now = run(town, now, 20);
        expect(totalOf(state.items, WHEAT) + totalOf(state.items, SEED)).toBe(onCells(state.items, barn));
      }
      expect(onCells(state.items, barn)).toBeGreaterThanOrEqual(2);
    });
  });
});
