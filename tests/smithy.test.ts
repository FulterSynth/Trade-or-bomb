import { describe, expect, it } from 'vitest';
import { BOW, COAL, IRON, IRON_ORE, decodeItems, encodeItems, type Items, LOG, noItems, setThings, SPEAR, STONE, SWORD, totalOf } from '../src/items';
import { type MarketInput, marketOf, type Shop } from '../src/market';
import { type Away, catchUp } from '../src/offline';
import { type Estate, type Leaders, ordersOf } from '../src/orders';
import { Town, type TownData } from '../src/people';
import { ALONE, decodeTally, encodeTally, noTally, type Plan, type Tally } from '../src/plans';
import { costOf, planSites, siteChanges } from '../src/sites';
import { cellIndex } from '../src/routes';
import { addPart, FORGED, FORGED_MOST, partsIn, WEAPON_HARM } from '../src/smithy';
import { NO_STORES, type StoreData } from '../src/stores';
import { noCrops } from '../src/crops';
import { applyWork, decodeZones, encodeZones, layoutOf, type ZoneGrid, zoneIndex, ZONE_KINDS } from '../src/zones';
import { awayStores } from './fit';

// Smithies: iron of ore and coal in a smelter, swords of iron, spears and bows without.

const hall = { key: '27_13', col: 1000, row: 500 };
const T0 = 1_800_000_000;
const FLAT = () => 1;
const ANCHOR = zoneIndex(hall, 1003, 503);
/** One smelter, in the north-west corner of a smithy of 2 × 2. */
const SMELTER = new Map([[ANCHOR, 'p7000']]);

const planned = (w = 2, h = 2, door = 2): ZoneGrid => applyWork(null, hall, 1003, 503, w, h, door, FLAT, 'smithy')!;
function smithy(): ZoneGrid {
  const zones = planned();
  zones[ANCHOR] += 4;
  return zones;
}
/** Things round the smithy: ore, coal, logs, stones. */
function lying(ore: number, coal: number, logs: number, stones: number): Items {
  const items = noItems();
  for (const [kind, n, dc, dr] of [[IRON_ORE, ore, 1, 4], [COAL, coal, 1, 5], [LOG, logs, 0, 5], [STONE, stones, 0, 6]] as const) if (n) setThings(items, cellIndex(dc, dr), kind, n);
  return items;
}
const only = (...list: [number, number][]): Plan => ({ week: false, max: new Map([...FORGED.map((kind): [number, number] => [kind, 0]), ...list]) });
const counts = (items: Items) => FORGED.map((kind) => totalOf(items, kind));

function watch(items: Items, seconds: number, o: { staff?: number; smelter?: boolean; plan?: Plan; made?: Tally } = {}) {
  const staff = o.staff ?? 1;
  const state = { items };
  const data: TownData = {
    zones: smithy(), jobs: { work: staff }, founded: (T0 - 3600) * 1000, staff: new Map([[ANCHOR, staff]]), items, mixed: true,
    stores: { ...NO_STORES, ...(o.smelter === false ? {} : { ovens: SMELTER }) } as StoreData,
    plans: { plans: new Map(o.plan ? [[ANCHOR, o.plan]] : []), made: o.made ?? null },
  };
  const town = new Town(hall, true, FLAT, () => {}, undefined, { onItems: (next) => void (state.items = next.slice()) });
  town.sync(data, 0);
  for (let k = 0; k < seconds * 5; k++) {
    town.advance(T0 * 1000 + k * 200);
  }
  return { town, items: state.items, parts: town.smithyParts(ANCHOR) };
}

function leave(items: Items, seconds: number, o: { staff?: number; smelter?: boolean; plan?: Plan; made?: Tally } = {}, more: Partial<Away> = {}) {
  const staff = o.staff ?? 1;
  return catchUp(
    {
      zones: smithy(), felled: null, items, staff: new Map([[ANCHOR, staff]]), jobs: { work: staff }, people: 4, seed: 1, flat: () => true, door: cellIndex(0, 2), mixed: true, start: T0,
      stores: { ...awayStores(), ...(o.smelter === false ? {} : { ovens: SMELTER }) }, plans: { col: hall.col, plans: o.plan ? [[ANCHOR, o.plan]] : [], made: o.made ?? noTally() }, grown: new Uint8Array(33 * 33 * 5), ...more,
    },
    seconds,
  );
}

describe('a smithy', () => {
  it('is planned in any size, stored, read back and built', () => {
    for (let door = 0; door < 4; door++) {
      const back = decodeZones(encodeZones(planned(3, 1, door)))!;
      expect(layoutOf(back).buildings).toMatchObject([{ kind: 'smithy', w: 3, h: 1, door, planned: true }]);
      expect(Math.max(...back)).toBeLessThan(ZONE_KINDS);
    }
    const grid = planned();
    const [site] = planSites(grid, layoutOf(grid), 0, () => true, () => 0, 1);
    expect(site).toMatchObject({ kind: 'smithy', w: 2, h: 2 });
    expect(site.need.length).toBe(costOf('smithy', 2, 2).reduce((n, [, k]) => n + k, 0));
    for (const c of siteChanges(grid, site)) grid[c.index] = c.to;
    expect(layoutOf(grid).buildings).toMatchObject([{ kind: 'smithy', planned: false }]);
  });

  it('keeps iron and weapons as other things are kept, and what lies ready with what was made', () => {
    const items = noItems();
    FORGED.forEach((kind, k) => setThings(items, 5 + k, kind, k + 1));
    expect([...decodeItems(encodeItems(items))!]).toEqual([...items]);
    expect(encodeItems(items)).toMatch(/1v2w3x4y/);
    const t: Tally = { day: 3, made: new Map([[ANCHOR, new Map([[SWORD, [2, 5]]])]]), parts: new Map([[ANCHOR, [2, 1]]]) };
    expect(decodeTally(encodeTally(t))).toEqual(t);
    expect(encodeTally(t)).toMatch(/^[0-9]{1,9}[|][0-9:;,-]*$/);
    addPart(t, ANCHOR, COAL, -2);
    addPart(t, ANCHOR, LOG, -1);
    expect([partsIn(t, ANCHOR, COAL), t.parts!.size]).toEqual([0, 0]);
  });

  it('gives weapons that do harm as was agreed', () => {
    expect([WEAPON_HARM[SPEAR].harm, WEAPON_HARM[BOW].harm, WEAPON_HARM[SWORD].harm]).toEqual([15, 30, 25]);
    expect(WEAPON_HARM[BOW].reach).toBeGreaterThan(1);
  });
});

for (const [name, work] of [
  ['while watched', (items: Items, seconds: number, o = {}) => { const it = watch(items, seconds, o); return { items: it.items, parts: it.parts }; }],
  ['while nobody watches', (items: Items, seconds: number, o = {}) => { const it = leave(items, seconds, o); return { items: it.items!, parts: it.made?.parts?.get(ANCHOR) ?? [0, 0] }; }],
] as [string, (items: Items, seconds: number, o?: Parameters<typeof watch>[2]) => { items: Items; parts: readonly number[] }][]) {
  describe(`smiths ${name}`, () => {
    it('make spears and bows without a smelter, but no iron', () => {
      const it = work(lying(3, 3, 4, 2), 2400, { smelter: false });
      const [iron, sword, spear, bow] = counts(it.items);
      expect([iron, sword]).toEqual([0, 0]);
      expect(spear).toBeGreaterThan(0);
      expect(bow).toBeGreaterThan(0);
      // A log each, and a stone a spear; nothing is lost.
      expect(totalOf(it.items, LOG) + it.parts[1] + spear + bow).toBe(4);
      expect(totalOf(it.items, STONE) + spear).toBe(2);
      expect([totalOf(it.items, IRON_ORE), totalOf(it.items, COAL)]).toEqual([3, 3]);
    });

    it('melt ore with coal, and forge swords of the iron and logs', () => {
      const it = work(lying(3, 3, 3, 0), 3600, { plan: only([IRON, 9], [SWORD, 9]) });
      expect(counts(it.items)).toEqual([0, 3, 0, 0]);
      expect([IRON_ORE, COAL, LOG].map((kind) => totalOf(it.items, kind))).toEqual([0, 0, 0]);
      expect([...it.parts]).toEqual([0, 0]);
    });

    it('make no iron without coal, and leave the ore', () => {
      const it = work(lying(3, 0, 0, 0), 1200);
      expect([totalOf(it.items, IRON_ORE), totalOf(it.items, IRON)]).toEqual([3, 0]);
    });

    it('work several at a time, and lose nothing', () => {
      const it = work(lying(6, 6, 9, 6), 1800, { staff: 4 });
      const [iron, sword, spear, bow] = counts(it.items);
      expect(iron + sword + totalOf(it.items, IRON_ORE)).toBeGreaterThanOrEqual(5);
      expect(iron + sword + totalOf(it.items, IRON_ORE)).toBeLessThanOrEqual(6);
      expect(sword + spear + bow).toBeGreaterThan(5);
    });

    it('make no more than the plan says', () => {
      const it = work(lying(0, 0, 9, 9), 2400, { plan: only([SPEAR, 2]) });
      expect(counts(it.items)).toEqual([0, 0, 2, 0]);
    });

    it('stop at a warehouse cell of each where nobody said how many', () => {
      const items = lying(0, 0, 9, 0);
      setThings(items, cellIndex(-4, 6), BOW, 9);
      setThings(items, cellIndex(-5, 6), BOW, 9);
      setThings(items, cellIndex(-6, 6), BOW, 8);
      const it = work(items, 1800, { smelter: false });
      expect(totalOf(it.items, BOW)).toBe(FORGED_MOST);
    });
  });
}

describe('the demand for weapons', () => {
  const shop = (anchor: number, kind: Shop['kind'], makes: number[], more: Partial<Shop> = {}): Shop => ({ anchor, kind, led: true, makes, allows: () => Infinity, slots: 2, chores: false, ...more });
  const input = (more: Partial<MarketInput>): MarketInput => ({ people: 0, hungry: 0, meals: 1, rest: 0.5, work: 9600, have: [], sites: [], trade: [], feed: 0, sow: 0, shops: [], ...more });
  it('goes back to the ore, the coal and the logs, and is one a soldier at the least', () => {
    const m = marketOf(input({ soldiers: 10, shops: [shop(1, 'smithy', [...FORGED], { fire: 1 }), shop(2, 'mine', [IRON_ORE, COAL, STONE])] }));
    expect(m.goods.get(SWORD)!.need).toBe(10);
    expect(m.goods.get(IRON)!.need).toBeGreaterThanOrEqual(10);
    expect(m.goods.get(IRON_ORE)!.need).toBeGreaterThanOrEqual(10);
    expect(m.goods.get(COAL)!.need).toBeGreaterThanOrEqual(10);
  });
  it('is not there without a smithy', () => {
    const m = marketOf(input({ soldiers: 10, shops: [shop(2, 'mine', [IRON_ORE, COAL, STONE])] }));
    expect(m.goods.get(SWORD)?.need ?? 0).toBe(0);
  });
});

describe('the leader of a smithy', () => {
  const zones = smithy();
  const estate = (more: Partial<Estate>): Estate => ({ zones, layout: layoutOf(zones), ties: null, ovens: null, doomed: null, crops: noCrops(), people: 5, nights: false, have: [], sow: 0, fishers: () => 0, pens: () => [], ...more });
  const leaders: Leaders = { led: () => true, plan: () => ({ week: false, max: new Map(), ...({ limits: ALONE } as object) }) as Plan, day: 1, tasks: new Map(), clear: () => -1, doors: new Set() };
  const smelters = (e: Estate) => ordersOf(e, leaders).filter((o) => o.kind === 'oven');
  it('orders a smelter once there is ore, and only one', () => {
    expect(smelters(estate({}))).toEqual([]);
    const have: number[] = [];
    have[IRON_ORE] = 1;
    expect(smelters(estate({ have }))).toMatchObject([{ kind: 'oven', anchor: ANCHOR }]);
    expect(smelters(estate({ have, ovens: SMELTER }))).toEqual([]);
  });
});
