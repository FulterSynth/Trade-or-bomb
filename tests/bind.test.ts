import { describe, expect, it } from 'vitest';
import { LOG, type Items, noItems, setThings, STONE, thingsOn, totalOf } from '../src/items';
import { catchUp } from '../src/offline';
import { Town, type TownData } from '../src/people';
import { cellIndex } from '../src/routes';
import { Stock } from '../src/stock';
import { decodeStores, NO_STORES, storeIds } from '../src/stores';
import { applySawmill, applyZones, layoutOf, SAWMILL, WAREHOUSE, ZONE_CELLS, type ZoneGrid, zoneIndex } from '../src/zones';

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

function liveTown(zones: ZoneGrid, items: Items, stores: TownData['stores']) {
  const state = { items };
  const data = (): TownData => ({ zones, jobs: { transport: 3 }, founded: OLD, items: state.items, stores });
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
    expect(stock.needOf(yard)).toBe(ids[far[0]]);
    expect(stock.needOf(at(1000, 510))).toBe(0);
    expect(stock.needFrom(b)).toBe(ids[far[0]]);
    // The far warehouse takes from the yard only; the near one anything but.
    expect(stock.admits(far[0], stock.needOf(yard))).toBe(true);
    expect(stock.admits(at(1003, 500), stock.needOf(yard))).toBe(false);
    expect(stock.admits(far[0], 0)).toBe(false);
    expect(stock.admits(at(1003, 500), 0)).toBe(true);
    // A tie to a warehouse that is not there counts for nothing.
    stock.layStores(ids, new Map(), new Map([[mill, 9]]), layoutOf(zones).buildings);
    expect(stock.needOf(yard)).toBe(0);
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
    for (const i of near) expect(thingsOn(tied.state.items, i) === 0 || tied.state.items[i * 9] === LOG).toBe(true);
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
});
