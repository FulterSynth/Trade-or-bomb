import { describe, expect, it } from 'vitest';
import { decodeCrops, encodeCrops, GROW_SECONDS, noCrops, PLANTS, POTATO_YIELD } from '../src/crops';
import { BAKED_POTATO, noItems, POTATO, SEED, setThings, totalOf, WHEAT } from '../src/items';
import { catchUp } from '../src/offline';
import { Town, type TownData } from '../src/people';
import { cellIndex } from '../src/routes';
import { NO_STORES } from '../src/stores';
import { applyFarm, applyWork, farmWorked, FIELD_SOWN, FIELD_TILLED, FIELD_TO_SOW, ZONE_CELLS, type ZoneGrid } from '../src/zones';
import { awayStores, fitGrid, ovensFor } from './fit';

// Potatoes planted on a farm's beds: the player picks them for a bed, each
// one planted gives two, and bakers leave those yet to be planted.

const T0 = 1_800_000_000_000;
const OLD = T0 - 3_600_000;
const hall = { key: '1_1', col: 1000, row: 500 };
const code = () => 1;
const at = cellIndex;
const BED = at(-5, 6);

/** A farm with one bed marked to sow, and a bakery with an oven if asked. */
function country(bakery = false): { zones: ZoneGrid; farm: number; shop: number } {
  let zones = applyFarm(null, hall, hall.col - 5, hall.row + 4, true, code)!;
  const farm = at(-5, 4);
  zones[farm] = farmWorked(zones[farm] + 2, false);
  let shop = -1;
  if (bakery) {
    zones = applyWork(zones, hall, hall.col + 4, hall.row + 4, 2, 2, 2, code, 'bakery')!;
    shop = at(4, 4);
    zones[shop] += 4;
  }
  zones = fitGrid(zones);
  zones[BED] = FIELD_TO_SOW;
  return { zones, farm, shop };
}

function live(potatoes: number, bakery = false) {
  const c = country(bakery);
  const items = noItems();
  setThings(items, at(-2, 5), POTATO, Math.min(9, potatoes));
  if (potatoes > 9) setThings(items, at(-1, 5), POTATO, potatoes - 9);
  const staff = new Map([[c.farm, 2]]);
  if (bakery) staff.set(c.shop, 1);
  const state = { zones: c.zones };
  const data = (): TownData => ({ zones: state.zones, jobs: { work: bakery ? 3 : 2 }, founded: OLD, staff, items, mixed: true, crops: null, stores: { ...NO_STORES, ovens: ovensFor(c.zones) ?? new Map() } });
  const town: Town = new Town(hall, true, code, (changes) => {
    state.zones = state.zones.slice();
    for (const { index, to } of changes) state.zones[index] = to;
    town.sync(data(), 0);
  });
  town.sync(data(), 0);
  let now = T0;
  const run = (seconds: number, until = () => false) => {
    for (let k = 0; k < seconds * 10 && !until(); k++) town.advance((now += 100));
    const view = town.view(now);
    return (kind: number) => totalOf(view.items, kind) + view.walkers.filter((w) => w.load === kind).length;
  };
  return { town, state, run };
}

describe('potatoes on beds', () => {
  it('are kept through the database string, with what is sown next, any number of plants', () => {
    const zones = new Uint8Array(ZONE_CELLS);
    const crops = noCrops();
    let i = 0;
    for (const potato of [0, 1])
      for (const next of [0, 1])
        for (let n = 1; n <= PLANTS; n++) {
          zones[i] = FIELD_SOWN;
          crops.plants[i] = n;
          crops.potato[i] = potato;
          crops.next[i] = next;
          crops.units[i] = n % 2 ? 0 : 18;
          i++;
        }
    zones[i] = FIELD_TO_SOW;
    crops.next[i] = 1;
    // Not a field: nothing is kept.
    crops.next[i + 1] = 1;
    const text = encodeCrops(crops, zones);
    expect(text).toMatch(/^[0-9a-z]+$/);
    const back = decodeCrops(text)!;
    expect(back.plants).toEqual(crops.plants);
    expect(back.potato).toEqual(crops.potato);
    expect(back.units).toEqual(crops.units);
    expect([...back.next.slice(0, i + 2)]).toEqual([...crops.next.slice(0, i + 1), 0]);
  });

  it('are planted by the farm’s workers, and one planted gives two', () => {
    const { town, state, run } = live(PLANTS);
    town.sowNext([BED], true);
    let count = run(1500, () => town.cropState.plants[BED] === PLANTS);
    expect(state.zones[BED]).toBe(FIELD_SOWN);
    expect(town.cropState.potato[BED]).toBe(1);
    expect(town.cropState.plants[BED]).toBe(PLANTS);
    expect(count(POTATO)).toBe(0);
    town.cropState.growth[BED] = 0.99999;
    run(2);
    expect(town.cropState.units[BED]).toBe(PLANTS * POTATO_YIELD);
    count = run(1500, () => state.zones[BED] === FIELD_TO_SOW);
    expect(count(POTATO)).toBe(PLANTS * POTATO_YIELD);
    expect(count(WHEAT) + count(SEED)).toBe(0);
    // The bed is planted with potatoes again.
    run(1500, () => town.cropState.plants[BED] === PLANTS);
    expect(town.cropState.potato[BED]).toBe(1);
  });

  it('are not planted on a bed marked for wheat', () => {
    const { state, run } = live(PLANTS);
    const count = run(200);
    expect(state.zones[BED]).toBe(FIELD_TO_SOW);
    expect(count(POTATO)).toBe(PLANTS);
  });

  it('ripen and are dug before the bed is sown with the wheat picked meanwhile', () => {
    const { town, state, run } = live(PLANTS);
    // Potatoes planted first, wheat picked while they grow.
    town.sowNext([BED], true);
    run(300, () => state.zones[BED] === FIELD_SOWN);
    town.sowNext([BED], false);
    expect(town.cropState.potato[BED]).toBe(1);
    town.cropState.growth[BED] = 0.99999;
    run(1200, () => state.zones[BED] === FIELD_TO_SOW);
    const count = run(200);
    expect(count(POTATO)).toBeGreaterThan(PLANTS);
    expect(state.zones[BED]).toBe(FIELD_TO_SOW);
  });

  it('that are yet to be planted are not baked', () => {
    const { town, run } = live(PLANTS + 2, true);
    town.sowNext([BED], true);
    const count = run(1500, () => town.cropState.plants[BED] === PLANTS);
    expect(town.cropState.plants[BED]).toBe(PLANTS);
    expect(count(BAKED_POTATO)).toBeLessThanOrEqual(2);
  });

  it('are planted, ripen and are dug while the player is away', () => {
    const c = country();
    const items = noItems();
    setThings(items, at(-2, 5), POTATO, PLANTS);
    const crops = noCrops();
    crops.next[BED] = 1;
    const after = catchUp(
      {
        zones: c.zones, felled: new Uint8Array(ZONE_CELLS), items, staff: new Map([[c.farm, 2]]), jobs: { work: 2 }, people: 4, seed: 1,
        grown: new Uint8Array(ZONE_CELLS), flat: () => true, door: at(0, 2), crops, stores: awayStores(c.zones), mixed: true,
      },
      GROW_SECONDS + 3600,
    );
    expect(after.report.potato).toBe(PLANTS * POTATO_YIELD);
    expect(after.crops.potato[BED]).toBe(1);
    expect(after.crops.plants[BED]).toBe(PLANTS);
    expect(totalOf(after.items, POTATO)).toBe(PLANTS);
    expect(after.zones[BED]).not.toBe(FIELD_TILLED);
  });
});
