import { CORE_CELLS } from '../src/cells';
import { describe, expect, it } from 'vitest';
import { CELL_DEG, TERRITORY_R2 } from '../src/config';
import { cutKind, decodeCrops, encodeCrops, fertility, MAX_FERTILITY, MIN_FERTILITY, noCrops, PLANTS, unitsOf, wheatOf } from '../src/crops';
import { kindOn, LOG, SEED, STORE_STACK, thingsOn, WHEAT } from '../src/items';
import { Town, type TownData } from '../src/people';
import { cellAt } from '../src/routes';
import { Stock } from '../src/stock';
import { NO_STORES, decodeStores, encodeStoreCells, newStoreId, storeCells, storeIds } from '../src/stores';
import { wildWheat } from '../src/trees';
import { applyFarm, applyFields, applySow, farmWorked, FIELD_SOWN, FIELD_TILLED, FIELD_TO_SOW, WAREHOUSE, ZONE_CELLS, zoneCount, type ZoneGrid, zoneIndex } from '../src/zones';
import { fitGrid } from './fit';

const rowAt = (lat: number) => Math.floor((90 - lat) / CELL_DEG);
const colAt = (lon: number) => Math.floor((lon + 180) / CELL_DEG);
const T0 = 1_800_000_000_000;
const OLD = T0 - 3_600_000;

describe('wheat', () => {
  it('keeps what grows on the sown beds, and how many plants, through the database string', () => {
    const zones = new Uint8Array(ZONE_CELLS);
    const crops = noCrops();
    zones[10] = FIELD_SOWN;
    crops.growth[10] = 0.5;
    crops.plants[10] = 7;
    zones[11] = FIELD_SOWN;
    crops.growth[11] = 1;
    crops.units[11] = 20;
    crops.plants[11] = 9;
    // Not sown (any more): stored as nothing.
    crops.growth[12] = 0.7;
    crops.plants[12] = 3;
    const text = encodeCrops(crops, zones);
    expect(text).toHaveLength(2 * CORE_CELLS);
    expect(text.slice(20, 26)).toBe('57t900');
    const back = decodeCrops(text)!;
    expect(back.growth[10]).toBeCloseTo(4 / 9);
    expect(back.plants[10]).toBe(7);
    expect(back.units[11]).toBe(20);
    expect(back.plants[11]).toBe(9);
    expect(back.growth[12]).toBe(0);
    expect(back.plants[12]).toBe(0);
    expect(decodeCrops('00'.repeat(CORE_CELLS - 1) + 'A9')).toBeNull();
    expect(decodeCrops('00'.repeat(CORE_CELLS - 1) + '05')).toBeNull();
    expect(decodeCrops(5)).toBeNull();
    // The older form, a character a cell, reads as one plant a bed.
    const old = decodeCrops('0'.repeat(10) + '5c' + '0'.repeat(CORE_CELLS - 12))!;
    expect(old.growth[10]).toBeCloseTo(4 / 9);
    expect(old.plants[10]).toBe(1);
    expect(old.units[11]).toBe(3);
    expect(old.plants[11]).toBe(1);
    expect(decodeCrops('0'.repeat(CORE_CELLS - 1) + 'g')).toBeNull();
  });

  it('gives more on good land: grassland by water in a mild climate beats the cold north, tundra and desert', () => {
    const lat = 48;
    const row = rowAt(lat);
    const col = colAt(30);
    const grass = () => 1;
    const sea = (c: number) => (c > col + 1 ? 0 : 1);
    const byWater = fertility(col, row, sea);
    const dry = fertility(col, row, grass);
    expect(byWater).toBeGreaterThan(dry);
    // Far north the same grassland gives less.
    expect(fertility(col, rowAt(64), grass)).toBeLessThan(dry);
    // Tundra and desert give little; an oasis helps the desert.
    expect(fertility(col, row, () => 3)).toBeLessThan(dry);
    const desert = fertility(col, row, () => 2);
    expect(desert).toBeLessThan(0.7);
    expect(fertility(col, row, (c) => (c > col + 1 ? 0 : 2))).toBeGreaterThan(desert);
    for (const f of [byWater, dry, desert]) {
      expect(f).toBeGreaterThanOrEqual(MIN_FERTILITY);
      expect(f).toBeLessThanOrEqual(MAX_FERTILITY);
    }
    // A bed of nine gives a sheaf a plant on ordinary land, more on good land, fewer on poor, and a seed back from every plant.
    expect(wheatOf(PLANTS, 1)).toBe(9);
    expect(wheatOf(PLANTS, MIN_FERTILITY)).toBe(2);
    expect(wheatOf(PLANTS, MAX_FERTILITY)).toBe(16);
    expect(wheatOf(1, MIN_FERTILITY)).toBe(1);
    expect(unitsOf(PLANTS, 1)).toBe(18);
    expect(unitsOf(3, 1)).toBe(6);
    // The sheaves are cut first, the seed last.
    expect(cutKind(18, 9)).toBe(WHEAT);
    expect(cutKind(10, 9)).toBe(WHEAT);
    expect(cutKind(9, 9)).toBe(SEED);
    expect(cutKind(1, 9)).toBe(SEED);
  });

  it('grows wild on some of the grassland of mild lands, and nowhere in the far north or on other land', () => {
    let wild = 0;
    const n = 200;
    const row0 = rowAt(50);
    const col0 = colAt(10);
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (wildWheat(col0 + c, row0 + r, 1, 0)) wild++;
    const share = wild / (n * n);
    expect(share).toBeGreaterThan(0.02);
    expect(share).toBeLessThan(0.1);
    let elsewhere = 0;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (wildWheat(col0 + c, row0 + r, 2, 0) || wildWheat(col0 + c, row0 + r, 0, 0) || wildWheat(col0 + c, row0 + r, 1, 3)) elsewhere++;
        if (wildWheat(col0 + c, rowAt(70) + r, 1, 0)) elsewhere++;
      }
    }
    expect(elsewhere).toBe(0);
  });

  it('a farm’s workers gather seed from wild wheat to sow, and sow from the seed lying nearest when there is some', () => {
    // A hall on open grassland at 48° N with wild wheat in its territory.
    const code = () => 1;
    let hall = { key: '1_1', col: colAt(30), row: rowAt(48) };
    const wildIn = (h: typeof hall) => {
      let n = 0;
      for (let i = 0; i < ZONE_CELLS; i++) {
        const [dc, dr] = cellAt(i);
        if (dc * dc + dr * dr <= TERRITORY_R2 && Math.abs(dc) + Math.abs(dr) > 4 && wildWheat(h.col + dc, h.row + dr, 1, 0)) n++;
      }
      return n;
    };
    for (let k = 0; wildIn(hall) < 4 && k < 200; k++) hall = { ...hall, col: hall.col + 37 };
    expect(wildIn(hall)).toBeGreaterThanOrEqual(4);
    const at = (dc: number, dr: number) => zoneIndex(hall, hall.col + dc, hall.row + dr);
    let zones = applyFarm(null, hall, hall.col - 5, hall.row + 4, true, code)!;
    const farm = at(-5, 4);
    zones[farm] = farmWorked(zones[farm] + 2, false);
    zones = applyFields(zones, hall, { col0: hall.col - 5, row0: hall.row + 6, col1: hall.col - 4, row1: hall.row + 6 }, farm, false, code);
    for (const i of [at(-5, 6), at(-4, 6)]) zones[i] = FIELD_TILLED;
    zones = applySow(zones, hall, { col0: hall.col - 5, row0: hall.row + 6, col1: hall.col - 4, row1: hall.row + 6 }, farm, false);
    expect(zoneCount(zones, FIELD_TO_SOW)).toBe(2);
    // Made of any size with threshing floors built in it (see fit.ts).
    const state = { zones: fitGrid(zones) };
    const data = (): TownData => ({ zones: state.zones, jobs: { work: 2 }, founded: OLD, staff: new Map([[farm, 2]]), items: null, stores: NO_STORES });
    const town: Town = new Town(hall, true, code, (changes) => {
      const next = state.zones.slice();
      for (const { index, from, to } of changes) {
        expect(next[index]).toBe(from);
        next[index] = to;
      }
      state.zones = next;
      town.sync(data(), 0);
    });
    town.sync(data(), 0);
    const wildBefore = town.wildCount;
    expect(wildBefore).toBeGreaterThanOrEqual(4);
    let now = T0;
    for (let k = 0; k < 1200 && zoneCount(state.zones, FIELD_SOWN) < 2; k++) town.advance((now += 100));
    expect(zoneCount(state.zones, FIELD_SOWN)).toBe(2);
    // The tufts of wild wheat they gathered are gone.
    expect(town.wildCount).toBeLessThan(wildBefore);
    // Wheat on better land than the cold north: three sheaves or more a cell here.
    expect(town.fertilityAt(at(-5, 6))).toBeGreaterThan(0.8);
  });
});

describe('warehouses', () => {
  /** Zones with warehouse ground on cells, and nothing else. */
  const ground = (cells: number[]): ZoneGrid => {
    const zones = new Uint8Array(ZONE_CELLS);
    for (const i of cells) zones[i] = WAREHOUSE;
    return zones;
  };
  const hall = { col: 1000, row: 500 };
  const at = (dc: number, dr: number) => zoneIndex(hall, hall.col + dc, hall.row + dr);

  it('a new warehouse marked right next to another stays its own, and ground marked before numbers gets them by patch', () => {
    const a = [at(4, 4), at(5, 4)];
    const b = [at(6, 4), at(7, 4)];
    const loose = [at(-6, -6), at(-6, -5)];
    const zones = ground([...a, ...b, ...loose]);
    // Stored: a is warehouse 1, b (touching it) warehouse 2.
    const stored = new Uint8Array(ZONE_CELLS);
    for (const i of a) stored[i] = 1;
    for (const i of b) stored[i] = 2;
    const ids = storeIds(zones, stored);
    expect(a.map((i) => ids[i])).toEqual([1, 1]);
    expect(b.map((i) => ids[i])).toEqual([2, 2]);
    // The patch marked before warehouses had numbers is one more warehouse.
    expect(loose.map((i) => ids[i])).toEqual([3, 3]);
    expect(storeCells(ids).size).toBe(3);
    expect(newStoreId(ids)).toBe(4);
    // Nothing stored: each patch that touches together is one warehouse.
    const old = storeIds(zones, null);
    expect(new Set([...a, ...b].map((i) => old[i])).size).toBe(1);
    // Read back as stored.
    // Room kept in places (p), or in whole cells as before (k): places win.
    const back = decodeStores({ cells: encodeStoreCells(ids), q: { '1': { k1: 1, k18: 3 }, '0': { k1: 2 }, z: { k3: 2.7 }, '2': { p1: 5, k3: 1, p3: 4, k1: 0 } } });
    expect(back.cells![a[0]]).toBe(1);
    expect(back.quotas.get(1)).toEqual(new Map([[LOG, STORE_STACK]]));
    expect(back.quotas.get(35)).toEqual(new Map([[WHEAT, 2 * STORE_STACK]]));
    expect(back.quotas.get(2)).toEqual(new Map([[LOG, 5], [WHEAT, 4]]));
    expect(back.quotas.has(0)).toBe(false);
    expect(decodeStores({ cells: 'nonsense' }).cells).toBeNull();
  });

  it('room kept for a kind of thing goes to it alone, the rest to anything', () => {
    const cells = [at(4, 4), at(5, 4), at(6, 4), at(7, 4)];
    const zones = ground(cells);
    const stock = new Stock();
    stock.lay(zones, () => true, []);
    const ids = new Uint8Array(ZONE_CELLS);
    for (const i of cells) ids[i] = 1;
    // Room for 3 logs (a cell), and for 4 wheat (two cells): one cell for anything.
    stock.layStores(ids, new Map([[1, new Map([[LOG, STORE_STACK], [WHEAT, STORE_STACK + 1]])]]));
    const fill = (kind: number) => {
      let n = 0;
      for (const i of cells) {
        while (stock.room(i, kind, 0) > 0) {
          stock.put(i, kind);
          n++;
        }
      }
      return n;
    };
    // Logs take their own cell and the free one, and no more.
    expect(fill(LOG)).toBe(2 * STORE_STACK);
    expect(fill(SEED)).toBe(0);
    // Wheat still has its two cells.
    expect(fill(WHEAT)).toBe(2 * STORE_STACK);
    const use = stock.storeUse(1);
    expect(use.cells).toBe(4);
    expect(use.count[LOG]).toBe(2 * STORE_STACK);
    expect(use.count[WHEAT]).toBe(2 * STORE_STACK);
    // Without kept room, the first kind fills the lot.
    const open = new Stock();
    open.lay(zones, () => true, []);
    open.layStores(ids, new Map());
    let logs = 0;
    for (const i of cells) while (open.room(i, LOG, 0) > 0 && open.put(i, LOG)) logs++;
    expect(logs).toBe(4 * STORE_STACK);
    for (const i of cells) expect(kindOn(open.items, i) === LOG && thingsOn(open.items, i) === STORE_STACK).toBe(true);
  });
});
