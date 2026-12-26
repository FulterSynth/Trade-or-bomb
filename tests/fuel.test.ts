import { describe, expect, it } from 'vitest';
import { DAY } from '../src/daytime';
import { COAL_BURNS, LOG_BURNS, STOKE_BELOW } from '../src/fuel';
import { BREAD, COAL, FLOUR, type Items, LOG, noItems, setThings, totalOf, WOOD } from '../src/items';
import { crewOf, FAMINE, marketOf, type MarketInput, type Shop, signOf, troubleOf } from '../src/market';
import { type Away, catchUp } from '../src/offline';
import { Town, type TownData } from '../src/people';
import { decodeTally, encodeTally, noTally, type Tally } from '../src/plans';
import { cellIndex } from '../src/routes';
import { NO_STORES, type StoreData } from '../src/stores';
import { BAKE_BREAD } from '../src/work';
import { applyWork, type ZoneGrid, zoneIndex } from '../src/zones';
import { awayStores } from './fit';

// What ovens burn: a log lasts ten minutes of baking, a lump of coal thirty.

const hall = { key: '27_13', col: 1000, row: 500 };
const T0 = 1_800_000_000;
const FLAT = () => 1;
const ANCHOR = zoneIndex(hall, 1003, 503);
/** One oven, in the north-west corner of a bakery of 2 × 2. */
const OVENS = { ovens: new Map([[ANCHOR, 'p7000']]) };

function bakery(): ZoneGrid {
  const zones = applyWork(null, hall, 1003, 503, 2, 2, 2, FLAT, 'bakery')!;
  zones[ANCHOR] += 4;
  return zones;
}
function lying(...what: [number, number, number, number][]): Items {
  const items = noItems();
  for (const [kind, n, dc, dr] of what) setThings(items, cellIndex(dc, dr), kind, n);
  return items;
}
const withFuel = (seconds: number): Tally => ({ ...noTally(), fuel: new Map([[ANCHOR, seconds]]) });
const flour: [number, number, number, number] = [FLOUR, 27, 1, 4];

function watch(items: Items, seconds: number, o: { made?: Tally; staff?: number; trees?: boolean; plans?: null } = {}) {
  const staff = o.staff ?? 1;
  let felled = 0;
  const state = { items };
  const grown = (col: number, row: number) => (o.trees && col === 1007 && row === 505 ? 3 : 0);
  const data: TownData = {
    zones: bakery(), jobs: { work: staff }, founded: (T0 - 3600) * 1000, staff: new Map([[ANCHOR, staff]]), items, mixed: true,
    stores: { ...NO_STORES, ...OVENS } as StoreData,
    ...(o.plans === null ? {} : { plans: { plans: new Map(), made: o.made ?? null } }),
  };
  const town = new Town(hall, true, FLAT, () => {}, { grown, felled: () => void felled++ } as unknown as ConstructorParameters<typeof Town>[4], { onItems: (next) => void (state.items = next.slice()) });
  town.sync(data, 0);
  let most = 0;
  for (let k = 0; k < seconds * 5; k++) {
    town.advance(T0 * 1000 + k * 200);
    most = Math.max(most, town.ovenFuel(ANCHOR, 0) ?? 0);
  }
  return { town, most, felled, items: state.items, bread: town.tally.made.get(ANCHOR)?.get(BREAD)?.[1] ?? 0, fuel: town.ovenFuel(ANCHOR, 0) };
}

function leave(items: Items, seconds: number, more: Partial<Away> = {}, made = noTally()) {
  return catchUp(
    {
      zones: bakery(), felled: null, items, staff: new Map([[ANCHOR, 1]]), jobs: { work: 1 }, people: 4, seed: 1, flat: () => true, door: cellIndex(0, 2), mixed: true, start: T0,
      stores: { ...awayStores(), ...OVENS }, plans: { col: hall.col, plans: [], made }, grown: new Uint8Array(33 * 33 * 5), ...more,
    },
    seconds,
  );
}

describe('the fuel in an oven', () => {
  it('is kept with what was made, over days and beside what is made', () => {
    const t: Tally = { day: 3, made: new Map([[ANCHOR, new Map([[BREAD, [2, 5]]])]]), fuel: new Map([[ANCHOR, 510], [ANCHOR + 1, 1800]]) };
    expect(decodeTally(encodeTally(t))).toEqual(t);
    // What the server takes (see plans/.../t in the rules).
    expect(encodeTally(t)).toMatch(/^[0-9]{1,9}[|][0-9:;,-]*$/);
  });
});

describe('ovens while watched', () => {
  it('bake nothing without fuel, and as before where the server keeps none', () => {
    const cold = watch(lying(flour), 900);
    expect([cold.bread, cold.fuel]).toEqual([0, 0]);
    expect(totalOf(cold.items, FLOUR)).toBe(27);
    expect(watch(lying(flour), 900, { plans: null }).fuel).toBeNull();
  });
  it('are brought a log by their baker, which lasts ten minutes of baking', () => {
    const it = watch(lying(flour, [LOG, 1, 1, 5]), 2400);
    expect(it.most).toBe(LOG_BURNS);
    expect(totalOf(it.items, LOG)).toBe(0);
    expect([it.bread, it.fuel]).toEqual([6, LOG_BURNS - 6 * BAKE_BREAD]);
  });
  it('take coal first, which lasts thirty', () => {
    const it = watch(lying(flour, [LOG, 3, 1, 5], [COAL, 1, 0, 6]), 600);
    expect(it.most).toBe(COAL_BURNS);
    expect([totalOf(it.items, LOG), totalOf(it.items, COAL)]).toEqual([3, 0]);
    expect(it.bread).toBeGreaterThan(2);
  });
  it('have more brought before they go cold, by one baker of several', () => {
    const it = watch(lying(flour, [LOG, 9, 1, 5]), 2400, { staff: 3, made: withFuel(STOKE_BELOW - 1) });
    expect(it.bread).toBeGreaterThan(15);
    // No more is brought than is burnt.
    expect(it.most).toBeLessThan(LOG_BURNS + STOKE_BELOW);
    expect(it.fuel! + it.bread * BAKE_BREAD).toBe(STOKE_BELOW - 1 + (9 - totalOf(it.items, LOG)) * LOG_BURNS);
  });
  it('are left alone with nothing to bake', () => {
    const it = watch(lying([LOG, 3, 1, 5]), 600);
    expect([it.fuel, totalOf(it.items, LOG)]).toEqual([0, 3]);
  });
  it('have a tree felled for them when there is nothing to burn', () => {
    const it = watch(lying(flour), 900, { trees: true });
    expect(it.felled).toBe(1);
    expect(it.bread).toBeGreaterThan(2);
  });
});

describe('ovens while nobody watches', () => {
  it('bake as long as there is fuel', () => {
    expect(leave(lying(flour), 4 * 3600).report.bread).toBe(0);
    const log = leave(lying(flour, [LOG, 1, 1, 5]), 4 * 3600);
    expect(log.report.bread).toBe(6);
    expect(log.made!.fuel!.get(ANCHOR)).toBe(LOG_BURNS - 6 * BAKE_BREAD);
    expect(log.changed.made).toBe(true);
    const coal = leave(lying(flour, [LOG, 2, 1, 5], [COAL, 1, 0, 6]), 25 * 60);
    expect([totalOf(coal.items, LOG), totalOf(coal.items, COAL)]).toEqual([2, 0]);
    expect(leave(lying(flour, [COAL, 1, 0, 6]), 4 * 3600).report.bread).toBe(20);
  });
  it('burn no more than was brought, whenever the player comes back', () => {
    for (const seconds of [300, 700, 1500, 3100]) {
      const it = leave(lying(flour, [LOG, 9, 1, 5]), seconds, { staff: new Map([[ANCHOR, 3]]), jobs: { work: 3 } });
      expect((it.made!.fuel?.get(ANCHOR) ?? 0) + it.report.bread * BAKE_BREAD).toBe((9 - totalOf(it.items, LOG)) * LOG_BURNS);
      expect(totalOf(it.items, FLOUR) + it.report.bread).toBe(27);
    }
  });
  it('have a tree felled for them when there is nothing to burn', () => {
    const grown = new Uint8Array(33 * 33 * 5);
    grown[cellIndex(7, 5)] = 3;
    const it = leave(lying(flour), 3600, { grown });
    expect(it.report.logs).toBeGreaterThan(0);
    expect(it.report.bread).toBe(Math.floor((it.report.logs * LOG_BURNS) / BAKE_BREAD) - Math.floor((it.made!.fuel?.get(ANCHOR) ?? 0) / BAKE_BREAD));
    expect(it.felled[cellIndex(7, 5)]).toBe(it.report.logs);
  });
});

describe('the demand for fuel', () => {
  const things = (...of: [number, number][]) => of.reduce<number[]>((all, [kind, n]) => ((all[kind] = n), all), []);
  const shop = (anchor: number, kind: Shop['kind'], makes: number[], more: Partial<Shop> = {}): Shop => ({ anchor, kind, led: true, makes, allows: () => Infinity, slots: 4, chores: false, ...more });
  const input = (more: Partial<MarketInput>): MarketInput => ({ people: 30, hungry: 0, meals: 4 / 3, rest: 1, work: DAY * 0.6, have: [], sites: [], trade: [], feed: 0, sow: 0, shops: [], ...more });
  const oven = shop(1, 'bakery', [BREAD], { fuel: 0 });

  it('asks for logs, and for coal where there is any', () => {
    // Eighty loaves and half a day more: 100 bakes.
    const saw = shop(2, 'sawmill', [LOG]);
    const logs = marketOf(input({ have: things([FLOUR, 90]), shops: [oven, saw] }));
    expect(logs.goods.get(WOOD)!.asks).toContainEqual({ who: 1, n: 15 });
    expect(logs.tasks.get(2)!.left.get(LOG)).toBeGreaterThanOrEqual(15);
    expect(logs.tasks.get(2)!.fuels).toBe(true);
    const some = marketOf(input({ have: things([FLOUR, 90], [COAL, 2]), shops: [oven, saw] }));
    expect(some.goods.get(WOOD)!.asks).toContainEqual({ who: 1, n: 9 });
    const mine = marketOf(input({ have: things([FLOUR, 90]), shops: [oven, shop(3, 'mine', [COAL])] }));
    expect(mine.goods.get(COAL)!.asks).toContainEqual({ who: 1, n: 5 });
    expect(mine.tasks.get(3)!.left.get(COAL)).toBeGreaterThanOrEqual(5);
  });
  it('says so when there is nothing to burn', () => {
    const none = marketOf(input({ have: things([FLOUR, 90]), shops: [oven] }));
    expect(none.fuelShort).toBe(3);
    expect(none.tasks.get(1)).toMatchObject({ cold: true, hands: 1 });
    expect(signOf({ kind: 'bakery', stalled: false, trouble: troubleOf(none, oven, 1) })!.text).toBe('Немає палива');
    const fine = marketOf(input({ have: things([FLOUR, 90], [LOG, 3]), shops: [oven] }));
    expect([fine.fuelShort, fine.tasks.get(1)!.cold]).toEqual([0, undefined]);
    expect(marketOf(input({ have: things([FLOUR, 90]), shops: [shop(1, 'bakery', [BREAD])] })).fuelShort).toBe(0);
  });
  it('keeps those who bring it at that in a famine', () => {
    const saw = shop(2, 'sawmill', [LOG]);
    const posts = [{ anchor: 1, kind: 'bakery' as const, want: 0, boss: false }, { anchor: 2, kind: 'sawmill' as const, want: 2, boss: false }];
    const chores = { carry: 0, build: 0, gather: 0, heaped: false };
    const crew = (have: number[]) => {
      const market = marketOf(input({ have, shops: [oven, saw] }));
      return crewOf([0, 1, 1, 2, 1, 0], posts, market.tasks, new Map(), 0, chores, 0, new Map(), FAMINE / 2).wants.get(2);
    };
    expect(crew(things([FLOUR, 90]))).toBe(2);
    expect(crew(things([FLOUR, 90], [LOG, 200]))).toBeLessThan(2);
  });
});
