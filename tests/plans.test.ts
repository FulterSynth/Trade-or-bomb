import { describe, expect, it } from 'vitest';
import { COW, newPen, type Pen } from '../src/animals';
import { noCrops } from '../src/crops';
import { DAY } from '../src/daytime';
import { feedFrom, founders } from '../src/folk';
import { BAKED_FISH, BREAD, FISH, FLOUR, GRAIN, type Items, LOG, MEAT, noItems, PALM_LOG, POTATO, setThings, totalOf, WHEAT } from '../src/items';
import { type Away, catchUp } from '../src/offline';
import { hydrateAway } from '../src/offline.worker';
import { Town, type TownData } from '../src/people';
import { chainOf, madeByAll, countMade, dayAt, decodePlanOf, decodePlansOf, decodeTally, encodePlanOf, encodeTally, leftOfPeriod, LIMITED, madeBy, madeOn, noTally, type Plan, planLeft } from '../src/plans';
import { cellIndex } from '../src/routes';
import { NO_STORES, type StoreData } from '../src/stores';
import { applyWork, FEEDER, FIELD_SOWN, type FreeWork, PASTURE, workAnchor, ZONE_CELLS, type ZoneGrid, zoneIndex } from '../src/zones';
import { awayStores, fuelledTally } from './fit';

// Production plans: the most a working building makes of each thing in a day or a week of the game.

const hall = { key: '27_13', col: 1000, row: 500 };
const FLAT = () => 1;
/** The sea to the east, for a port. */
const COAST = (col: number) => (col < 1003 ? 1 : 0);
const ANCHOR = zoneIndex(hall, 1003, 503);
/** Server seconds: ten minutes into a day of the country that is the first of its week. */
const T0 = (() => {
  let t = 1_800_000_000;
  t += leftOfPeriod(hall.col, t, true) + 600;
  return Math.round(t);
})();
const TODAY = dayAt(hall.col, T0);

const plan = (week: boolean, ...max: [number, number][]): Plan => ({ week, max: new Map(max) });
const at = (dc: number, dr: number) => cellIndex(dc, dr);

function place(kind: FreeWork, cells: [number, number, number][] = []): ZoneGrid {
  const zones = applyWork(null, hall, 1003, 503, 3, 2, kind === 'port' ? 3 : 2, kind === 'port' ? COAST : FLAT, kind)!;
  zones[ANCHOR] = workAnchor(kind, true, kind === 'port' ? 3 : 2);
  for (const [dc, dr, what] of cells) zones[at(dc, dr)] = what;
  return zones;
}

function lying(...what: [number, number, number, number][]): Items {
  const items = noItems();
  for (const [kind, n, dc, dr] of what) setThings(items, at(dc, dr), kind, n);
  return items;
}

interface Start {
  zones: ZoneGrid;
  plan?: Plan;
  items?: Items;
  staff?: number;
  stores?: Partial<StoreData>;
  crops?: TownData['crops'];
  pen?: Pen;
  code?: (col: number) => number;
  grown?: (col: number, row: number) => number;
}

function run(o: Start) {
  const state = { zones: o.zones, items: o.items ?? noItems(), plan: o.plan, now: T0 * 1000, made: '' };
  const plans = () => ({ plans: new Map(state.plan ? [[ANCHOR, state.plan]] : []), made: fuelledTally(ANCHOR, ANCHOR + 1, ANCHOR + 2) });
  const herds = o.pen ? { plans: new Map([[ANCHOR, { species: COW, keep: 2 }]]), state: { pens: new Map([[ANCHOR, o.pen]]), caught: [], orders: [], wounds: [] } } : null;
  const data = (): TownData => ({
    zones: state.zones,
    jobs: { work: o.staff ?? 4 },
    founded: (T0 - 3600) * 1000,
    staff: new Map([[ANCHOR, o.staff ?? 4]]),
    items: state.items,
    mixed: true,
    crops: o.crops,
    stores: { ...NO_STORES, ...o.stores } as StoreData,
    herds,
    plans: plans(),
  });
  const town: Town = new Town(
    hall,
    true,
    o.code ?? FLAT,
    (changes) => {
      state.zones = state.zones.slice();
      for (const { index, to } of changes) state.zones[index] = to;
      town.sync(data(), 0);
    },
    o.grown ? { grown: o.grown, felled: () => {} } : undefined,
    { onItems: (next) => void (state.items = next.slice()), onMade: (text) => void (state.made = text) },
  );
  town.sync(data(), 0);
  const go = (seconds: number) => {
    for (let k = 0; k < seconds * 5; k++) town.advance((state.now += 200));
  };
  const made = (kind: number, week = false) => madeBy(town.tally, dayAt(hall.col, state.now / 1000), ANCHOR, kind, week);
  const set = (next?: Plan) => {
    state.plan = next;
    town.sync(data(), 0);
  };
  return { town, state, go, made, set };
}

const OVENS = { ovens: new Map([[ANCHOR, 'p777000']]) };

describe('a plan and what was made', () => {
  it('are kept as text', () => {
    const p = plan(true, [BREAD, 20], [FISH, 0]);
    expect(encodePlanOf(p)).toBe('w.11-20.13-0');
    expect(decodePlanOf('w.11-20.13-0')).toEqual(p);
    expect(encodePlanOf(plan(true))).toBe('w');
    expect(encodePlanOf(plan(false))).toBeNull();
    for (const bad of ['x', 'd.', 'd.1-', 5, null]) expect(decodePlanOf(bad)).toBeNull();
    expect([...decodePlansOf({ a7: 'd.1-2', b: 'd', a8: '?' }).keys()]).toEqual([7]);
    const t = noTally();
    countMade(t, 9, 512, BREAD, 3);
    countMade(t, 9, 40, FLOUR);
    expect(encodeTally(t)).toBe('9|512:11-3-3;40:10-1-1');
    expect(decodeTally(encodeTally(t))).toEqual(t);
    expect(decodeTally('')).toBeNull();
    expect(decodeTally('0|')).toEqual(noTally());
  });

  it('start afresh with a new day and a new week', () => {
    const t = noTally();
    countMade(t, 14, 1, BREAD, 5);
    expect(planLeft(plan(false, [BREAD, 8]), t, 14, 1, BREAD)).toBe(3);
    expect(planLeft(plan(false, [BREAD, 8]), t, 15, 1, BREAD)).toBe(8);
    expect(planLeft(plan(true, [BREAD, 8]), t, 20, 1, BREAD)).toBe(3);
    expect(planLeft(plan(true, [BREAD, 8]), t, 21, 1, BREAD)).toBe(8);
    expect(planLeft(plan(true, [BREAD, 8]), t, 14, 1, FLOUR)).toBe(Infinity);
    countMade(t, 16, 1, BREAD, 2);
    expect([madeBy(t, 16, 1, BREAD, false), madeBy(t, 16, 1, BREAD, true)]).toEqual([2, 7]);
    countMade(t, 21, 1, BREAD);
    expect([madeBy(t, 21, 1, BREAD, false), madeBy(t, 21, 1, BREAD, true)]).toEqual([1, 1]);
  });

  it('know what a thing is made from, and what the whole country made of it', () => {
    expect(chainOf(BREAD, false)).toEqual([FLOUR, WHEAT]);
    expect(chainOf(BREAD, true)).toEqual([FLOUR, GRAIN, WHEAT]);
    expect(chainOf(FLOUR, true)).toEqual([GRAIN, WHEAT]);
    expect(chainOf(GRAIN, true)).toEqual([WHEAT]);
    expect(chainOf(BAKED_FISH, true)).toEqual([FISH]);
    expect(chainOf(WHEAT, true)).toEqual([]);
    expect(chainOf(LOG, true)).toEqual([]);
    const t = noTally();
    countMade(t, 14, 1, WHEAT, 5);
    countMade(t, 15, 1, WHEAT, 2);
    countMade(t, 15, 9, WHEAT, 3);
    expect([madeByAll(t, 15, WHEAT, false), madeByAll(t, 15, WHEAT, true), madeByAll(t, 16, WHEAT, false)]).toEqual([5, 10, 0]);
  });

  it('days last four hours, weeks seven of them', () => {
    expect(leftOfPeriod(hall.col, T0, false)).toBeCloseTo(DAY - 600, 0);
    expect(leftOfPeriod(hall.col, T0, true)).toBeCloseTo(7 * DAY - 600, 0);
  });
});

describe('a planned building while watched', () => {
  const flour = () => lying([FLOUR, 3, 1, 3], [FLOUR, 3, 1, 4], [FLOUR, 3, 1, 5], [FISH, 3, 0, 5]);

  it('bakes no more than planned, whoever is at it, and the rest of its things freely', () => {
    const { state, go, made, set } = run({ zones: place('bakery'), plan: plan(false, [BREAD, 2]), items: flour(), stores: OVENS });
    go(900);
    expect(made(BREAD)).toBe(2);
    expect(totalOf(state.items, BREAD)).toBe(2);
    expect(totalOf(state.items, FLOUR)).toBe(7);
    expect(totalOf(state.items, FISH)).toBe(0);
    expect(decodeTally(state.made)!.made.get(ANCHOR)!.get(BREAD)).toEqual([2, 2]);
    // One more is let.
    set(plan(false, [BREAD, 3]));
    go(400);
    expect(made(BREAD)).toBe(3);
  });

  it('makes nothing of what is planned at 0', () => {
    const { state, go } = run({ zones: place('bakery'), plan: plan(false, [BREAD, 0]), items: flour(), stores: OVENS });
    go(500);
    expect(totalOf(state.items, FLOUR)).toBe(9);
  });

  it('fishes, and counts, without a plan too', () => {
    const { go, made, set } = run({ zones: place('port'), code: COAST });
    go(400);
    const n = made(FISH);
    expect(n).toBeGreaterThan(1);
    set(plan(true, [FISH, n + 1]));
    go(600);
    expect(made(FISH, true)).toBeGreaterThanOrEqual(n + 1);
    // Those already at sea when it was set may not go over it either.
    expect(made(FISH, true)).toBe(n + 1);
  });

  it('goes on the next day', () => {
    const one = run({ zones: place('mill'), plan: plan(false, [FLOUR, 1]), items: lying([WHEAT, 3, 1, 3], [WHEAT, 3, 1, 4]), stores: { ovens: new Map([[ANCHOR, 'p700000']]) } });
    one.go(400);
    expect(one.made(FLOUR)).toBe(1);
    one.go(DAY - 600 - 400 + 400);
    expect(one.made(FLOUR)).toBe(1);
    expect(one.made(FLOUR, true)).toBe(2);
  });

  it('cuts no more sheaves than planned, and carries out just as much meat', () => {
    const crops = noCrops();
    const bed = at(6, 6);
    crops.units[bed] = 18;
    crops.plants[bed] = 9;
    const zones = place('farm', [[6, 6, FIELD_SOWN]]);
    const { made, go } = run({ zones, plan: plan(false, [WHEAT, 2]), crops, stores: { fields: new Map([[bed, ANCHOR]]) } });
    go(400);
    expect(made(WHEAT)).toBe(2);
    const pen = (): Pen => ({ ...newPen(COW), adults: 6, feed: 27 });
    const grass: [number, number, number][] = [[6, 3, PASTURE], [7, 3, PASTURE], [8, 3, PASTURE], [7, 4, FEEDER]];
    const cows = run({ zones: place('farm', grass), plan: plan(false, [MEAT, 7]), pen: pen(), staff: 2 });
    cows.go(900);
    // Two cows give 12: five wait at the pasture, and no third one is slaughtered.
    expect(cows.made(MEAT)).toBe(7);
    expect(totalOf(cows.state.items, MEAT)).toBe(7);
    const kept = () => cows.town.penAt(ANCHOR)!;
    expect([kept().adults, kept().meat]).toEqual([4, 5]);
    cows.set(plan(false, [MEAT, 9]));
    cows.go(200);
    expect(cows.made(MEAT)).toBe(9);
    expect(kept().meat).toBe(3);
  });

  it('fells only the logs planned', () => {
    const ties = new Map<number, number>();
    for (let dc = 6; dc <= 9; dc++) for (let dr = 6; dr <= 9; dr++) ties.set(at(dc, dr), ANCHOR);
    const { town, go, made } = run({ zones: place('sawmill'), plan: plan(false, [LOG, 2]), stores: { fields: ties }, grown: (c, r) => (c >= 1006 && c <= 1009 && r >= 506 && r <= 509 ? 1 : 0), staff: 3 });
    go(1200);
    expect(made(LOG)).toBe(2);
    expect([...town.woodsRound(ANCHOR)]).toEqual([LOG]);
  });
});

describe('a planned building while nobody watches', () => {
  function away(zones: ZoneGrid, p: Plan | undefined, seconds: number, more: Partial<Away> = {}) {
    const grown = more.grown ?? new Uint8Array(33 * 33 * 5);
    const input: Away = {
      zones,
      felled: null,
      items: null,
      staff: new Map([[ANCHOR, 4]]),
      jobs: { work: 4 },
      people: 10,
      seed: 1,
      flat: () => true,
      door: at(0, 2),
      mixed: true,
      start: T0,
      stores: { ...awayStores(), ...OVENS },
      plans: { col: hall.col, plans: p ? [[ANCHOR, p]] : [], made: fuelledTally(ANCHOR, ANCHOR + 1, ANCHOR + 2) },
      ...more,
      grown,
    };
    return catchUp(input, seconds);
  }
  const store = lying([FLOUR, 27, 1, 3], [FLOUR, 27, 1, 4], [FISH, 3, 0, 5]);

  it('makes as much as planned each day', () => {
    const today = away(place('bakery'), plan(false, [BREAD, 4]), 3 * 3600, { items: store });
    expect(today.report.bread).toBe(4);
    expect(today.report.bakedFish).toBe(3);
    expect(today.changed.made).toBe(true);
    expect(madeBy(today.made!, TODAY, ANCHOR, BREAD, false)).toBe(4);
    // Another two midnights pass.
    expect(away(place('bakery'), plan(false, [BREAD, 4]), 2 * DAY + 3600, { items: store }).report.bread).toBe(12);
    expect(away(place('bakery'), plan(true, [BREAD, 4]), 2 * DAY + 3600, { items: store }).report.bread).toBe(4);
    expect(away(place('bakery'), undefined, 2 * DAY + 3600, { items: store }).report.bread).toBeGreaterThan(12);
  });

  it('starts afresh on a new day whatever else happens right at midnight', () => {
    // A boss of a building looks round every five minutes, at midnight too.
    const plans: Away['plans'] = { col: hall.col, plans: [[ANCHOR, plan(false, [BREAD, 4])], [ANCHOR + 1, { ...plan(false), boss: LIMITED }]], made: fuelledTally(ANCHOR, ANCHOR + 1, ANCHOR + 2) };
    expect(away(place('bakery'), undefined, 2 * DAY + 3600, { items: store, plans }).report.bread).toBe(12);
  });

  it('counts what was made before, and with the people asleep at night', () => {
    const made = fuelledTally(ANCHOR, ANCHOR + 1, ANCHOR + 2);
    countMade(made, TODAY, ANCHOR, BREAD, 3);
    expect(away(place('bakery'), undefined, 3600, { items: store, plans: { col: hall.col, plans: [[ANCHOR, plan(false, [BREAD, 4])]], made } }).report.bread).toBe(1);
    expect(away(place('bakery'), plan(false, [BREAD, 4]), 2 * DAY + 3 * 3600, { items: store, night: { col: hall.col, from: 0 } }).report.bread).toBe(12);
  });

  it('threshes, cuts and digs no more than planned', () => {
    const crops = noCrops();
    const [a, b] = [at(6, 6), at(7, 6)];
    crops.units[a] = crops.units[b] = 18;
    crops.plants[a] = crops.plants[b] = 9;
    crops.potato[b] = 1;
    const zones = place('farm', [[6, 6, FIELD_SOWN], [7, 6, FIELD_SOWN]]);
    const stores = { ...awayStores(), ...OVENS, fields: new Map([[a, ANCHOR], [b, ANCHOR]]) };
    const { report } = away(zones, plan(false, [WHEAT, 5], [POTATO, 1], [GRAIN, 2]), 2 * 3600, { crops, stores });
    expect([report.wheat, report.potato, report.grain]).toEqual([5, 1, 2]);
  });

  it('carries out just as much meat, and the rest of it on the next day', () => {
    const zones = place('farm', [[6, 3, PASTURE], [7, 3, PASTURE], [8, 3, PASTURE], [7, 4, FEEDER]]);
    const after = (seconds: number) =>
      away(zones, plan(false, [MEAT, 7]), seconds, { herds: { pens: [[ANCHOR, { species: COW, keep: 2 }, { ...newPen(COW), adults: 6 }, false]], caught: [], wild: [], land: 0 } });
    const today = after(3 * 3600);
    expect([today.report.meat, totalOf(today.items, MEAT), today.herds!.pens.get(ANCHOR)!.meat]).toEqual([7, 7, 5]);
    expect(madeBy(today.made!, TODAY, ANCHOR, MEAT, false)).toBe(7);
    // 5 left over and 2 of a third cow.
    const next = after(DAY + 3600);
    expect([next.report.meat, next.herds!.pens.get(ANCHOR)!.meat, next.herds!.pens.get(ANCHOR)!.adults]).toEqual([14, 4, 3]);
  });

  it('is told apart by wood, and goes through the worker', () => {
    const grown = new Uint8Array(33 * 33 * 5);
    const ties = new Map<number, number>();
    for (let dc = 6; dc <= 9; dc++) for (let dr = 6; dr <= 9; dr++) (grown[at(dc, dr)] = 1), ties.set(at(dc, dr), ANCHOR);
    const after = away(place('sawmill'), plan(false, [LOG, 1], [PALM_LOG, 3]), 3 * 3600, { grown, stores: { ...awayStores(), fields: ties }, woodAt: (dc) => (dc < 8 ? LOG : PALM_LOG) });
    expect(totalOf(after.items, LOG)).toBe(1);
    expect(totalOf(after.items, PALM_LOG)).toBe(3);
    const plans = { col: 5, plans: [], made: noTally() };
    expect(hydrateAway({ flatMask: new Uint8Array(ZONE_CELLS), reachCode: new Uint8Array(0), plans } as never).plans).toBe(plans);
  });

  it('is run by the steward too, who bakes for the eaters and never more than planned', () => {
    const steward = { jobs: { work: 4, steward: 1 } as never, items: store };
    const f = founders(T0 - 4000);
    feedFrom(f, null, T0 - 4000);
    const day = (p: Plan) => away(place('bakery'), p, 3 * 3600, { ...steward, folk: f, key: hall.key, ruins: true }).report.bread;
    expect(day(plan(false, [BREAD, 2]))).toBe(2);
    expect(day(plan(false, [BREAD, 90]))).toBeGreaterThan(2);
    expect(day(plan(false, [BREAD, 90]))).toBeLessThan(20);
    // Nobody eats: nothing to bake.
    expect(away(place('bakery'), plan(false, [BREAD, 4]), DAY, steward).report.bread).toBe(0);
  });
});

describe('madeOn', () => {
  it('sums what every building made that day, and nothing of another day', () => {
    const t = noTally();
    countMade(t, 5, 10, 3, 2);
    countMade(t, 5, 20, 3);
    countMade(t, 5, 20, 7, 4);
    expect([...madeOn(t, 5)]).toEqual([[3, 3], [7, 4]]);
    expect(madeOn(t, 6).size).toBe(0);
  });
});
