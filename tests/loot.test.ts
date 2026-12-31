import { describe, expect, it } from 'vitest';
import { type Items, noItems, SPEAR, SWORD, thingsOn, totalOf } from '../src/items';
import { Town, type TownData } from '../src/people';
import { cellIndex } from '../src/routes';
import { NO_STORES, type StoreData } from '../src/stores';
import { WAREHOUSE, ZONE_CELLS } from '../src/zones';

// Weapons of the killed lie by the hall, and the city's people carry them in.

const hall = { key: '27_13', col: 1000, row: 500 };
const T0 = 1_800_000_000;

function after(seconds: number, transport: number): Items {
  const zones = new Uint8Array(ZONE_CELLS);
  const store = [cellIndex(-5, 4), cellIndex(-4, 4)];
  for (const i of store) zones[i] = WAREHOUSE;
  const state = { items: noItems() };
  const data: TownData = { zones, jobs: { transport }, founded: (T0 - 3600) * 1000, staff: new Map(), items: state.items, mixed: true, stores: { ...NO_STORES } as StoreData };
  const town = new Town(hall, true, () => 1, () => {}, undefined, { onItems: (next) => void (state.items = next.slice()) });
  town.sync(data, 0);
  town.advance(T0 * 1000);
  town.dropArms({ [SWORD]: 2, [SPEAR]: 2 });
  state.items = town.itemsNow().slice();
  for (let k = 1; k < seconds * 5; k++) town.advance(T0 * 1000 + k * 200);
  return state.items;
}

describe('weapons of the killed', () => {
  it('lie outside the warehouses till carriers bring them there', () => {
    const inStore = (items: Items) => [cellIndex(-5, 4), cellIndex(-4, 4)].reduce((n, i) => n + thingsOn(items, i), 0);
    const lying = after(1, 0);
    expect([totalOf(lying, SWORD), totalOf(lying, SPEAR), inStore(lying)]).toEqual([2, 2, 0]);
    const brought = after(150, 3);
    expect([totalOf(brought, SWORD), totalOf(brought, SPEAR), inStore(brought)]).toEqual([2, 2, 4]);
  });
});
