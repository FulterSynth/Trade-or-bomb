import { describe, expect, it } from 'vitest';
import { type Crops, decodeCrops, noCrops } from '../src/crops';
import { DAY } from '../src/daytime';
import { feedFrom, founders } from '../src/folk';
import { BAKED_FISH, BREAD, FISH, FLOUR, FOODS, GRAIN, ITEM_OF, type Items, KNOWN_ITEMS, LOG, MEAT, noItems, PALM_LOG, setThings, STRAW, totalOf, WHEAT, WOOD } from '../src/items';
import { BUILD, CARRY, choresOf, type Crew, crewOf, foodLacks, type Hired, type Idle, KEEP_HIRED, LEND_AFTER, type MarketInput, marketOf, type Shop, shareOut, signOf, SPARE, type Task, troubleOf } from '../src/market';
import { LACK_AGAIN_MS, lackText, lackTimes, readLackTimes } from '../src/events';
import { type Away, catchUp } from '../src/offline';
import { Town, type TownData } from '../src/people';
import { BOSS } from '../src/work';
import { ALONE, allowed, countMade, dayAt, decodePlanOf, encodePlanOf, leftOfPeriod, LIMITED, madeBy, noTally, type Plan } from '../src/plans';
import { cellIndex } from '../src/routes';
import { NO_STORES, type StoreData } from '../src/stores';
import { applyWork, FIELD_SOWN, FIELD_TO_SOW, type FreeWork, workAnchor, type ZoneGrid, zoneIndex } from '../src/zones';
import { awayStores, fuelledTally } from './fit';

// Demand and supply, and the bosses of working buildings.

const shop = (anchor: number, kind: Shop['kind'], makes: number[], more: Partial<Shop> = {}): Shop => ({ anchor, kind, led: true, makes, allows: () => Infinity, slots: 2, chores: false, ...more });
const BAKES = FOODS;
const things = (...list: [number, number][]) => {
  const out: number[] = [];
  for (const [kind, n] of list) out[kind] = n;
  return out;
};
const input = (more: Partial<MarketInput>): MarketInput => ({ people: 0, hungry: 0, meals: 1, rest: 0.5, work: 9600, have: [], sites: [], trade: [], feed: 0, sow: 0, shops: [], ...more });

describe('sharing out', () => {
  it('goes evenly, and past those with no more room', () => {
    expect(shareOut(7, [Infinity, Infinity, Infinity])).toEqual([3, 2, 2]);
    expect(shareOut(10, [1, Infinity, 3])).toEqual([1, 6, 3]);
    expect(shareOut(10, [1, 2])).toEqual([1, 2]);
    expect(shareOut(5, [])).toEqual([]);
    expect(shareOut(5, [0, 0])).toEqual([0, 0]);
  });
});

describe('demand', () => {
  it('goes from the eaters back to the field', () => {
    const farm = shop(1, 'farm', [WHEAT]);
    const m = marketOf(input({ people: 10, have: things([BREAD, 3], [FLOUR, 2], [WHEAT, 1]), shops: [farm, shop(2, 'mill', [FLOUR]), shop(3, 'bakery', [...BAKES]), shop(4, 'bakery', [...BAKES])] }));
    // Five meals to the end of the day and ten kept; three are there.
    expect(m.goods.get(BREAD)).toMatchObject({ need: 15, have: 3, left: 12, asks: [{ who: 'people', n: 5 }, { who: 'store', n: 10 }] });
    const flour = m.goods.get(FLOUR)!;
    expect(flour.asks).toEqual([{ who: 3, n: 6 }, { who: 4, n: 6 }, { who: 'store', n: 5 }]);
    expect(flour.left).toBe(15);
    expect(m.goods.get(WHEAT)!.asks[0]).toEqual({ who: 2, n: 15 });
    expect(m.tasks.get(1)!.left.get(WHEAT)).toBe(m.goods.get(WHEAT)!.left);
    for (const g of m.goods.values()) expect(g.need).toBe(g.asks.reduce((n, a) => n + a.n, 0));
  });

  it('for food is met by whatever there is to bake, evenly', () => {
    const m = marketOf(input({ people: 10, rest: 0, have: things([FLOUR, 20], [FISH, 3]), shops: [shop(3, 'bakery', [...BAKES])] }));
    expect(m.tasks.get(3)!.left.get(BAKED_FISH)).toBe(3);
    expect(m.tasks.get(3)!.left.get(BREAD)).toBe(7);
  });

  it('keeps some of every dish that can be made, though none of it is there, but has no animal killed for that alone', () => {
    const shops = [shop(1, 'farm', [WHEAT, MEAT]), shop(2, 'port', [FISH]), shop(3, 'bakery', [...BAKES])];
    const m = marketOf(input({ people: 20, have: things([BREAD, 200]), shops }));
    expect(m.tasks.get(3)!.left.get(BAKED_FISH)).toBe(2);
    expect(m.tasks.get(2)!.left.get(FISH)).toBeGreaterThan(0);
    expect(m.tasks.get(1)!.left.get(MEAT) ?? 0).toBe(0);
    expect(marketOf(input({ people: 20, have: things([BREAD, 200]), shops: [shops[2]] })).tasks.get(3)!.left.get(BAKED_FISH) ?? 0).toBe(0);
  });

  it('leaves out what is switched off, and asks no more of a building than its player lets it', () => {
    const off = shop(3, 'bakery', [...BAKES], { allows: (kind) => (kind === BREAD ? 0 : Infinity) });
    const few = shop(4, 'bakery', [...BAKES], { led: false, allows: () => 2 });
    const m = marketOf(input({ people: 10, rest: 0, have: things([FLOUR, 50]), shops: [off, few, shop(5, 'bakery', [...BAKES])] }));
    expect([3, 4, 5].map((k) => m.tasks.get(k)!.left.get(BREAD) ?? 0)).toEqual([0, 2, 8]);
  });

  it('for straw is met by threshing', () => {
    const m = marketOf(input({ feed: 20, rest: 0.5, have: things([WHEAT, 4]), shops: [shop(1, 'farm', [WHEAT, GRAIN])] }));
    expect(m.goods.get(STRAW)).toMatchObject({ need: 20, left: 20, asks: [{ who: 'feed', n: 10 }, { who: 'store', n: 10 }] });
    expect(m.tasks.get(1)!.left.get(GRAIN)).toBe(20);
    expect(m.goods.get(WHEAT)!.left).toBe(16);
  });

  it('for logs is of any wood but where one is asked for', () => {
    const m = marketOf(input({ sites: [[WOOD, 6], [PALM_LOG, 2]], have: things([LOG, 1]), shops: [shop(1, 'sawmill', [LOG, PALM_LOG], { slots: 999 })] }));
    const logs = m.goods.get(WOOD)!;
    expect([logs.need, logs.have, logs.left]).toEqual([20, 1, 19]);
    expect(m.tasks.get(1)!.left.get(LOG)! + m.tasks.get(1)!.left.get(PALM_LOG)!).toBe(19);
    expect(m.tasks.get(1)!.left.get(PALM_LOG)).toBeGreaterThan(m.tasks.get(1)!.left.get(LOG)!);
  });

  it('with nobody to meet it is still seen', () => {
    const m = marketOf(input({ people: 10, rest: 0 }));
    expect(m.goods.get(BREAD)!.left).toBe(10);
    expect(m.goods.get(FLOUR)!.need).toBe(0);
  });
});

describe('beds and ovens for everyone', () => {
  // A day of the game: sixteen hours of ten minutes up, four thirds of a meal each.
  const larder = (more: Partial<Parameters<typeof foodLacks>[0]>) => ({ people: 20, meals: 4 / 3, work: 9600, ready: 0, raw: 0, beds: [9, 9, 9], ovens: 1, fishers: 0, meat: 0, ...more });
  it('are missing by what a day of beds and ovens gives', () => {
    expect(foodLacks(larder({}))).toEqual({ beds: 0, ovens: 0 });
    expect(foodLacks(larder({ beds: [9] }))).toEqual({ beds: 2, ovens: 0 });
    expect(foodLacks(larder({ beds: [], ovens: 0 }))).toEqual({ beds: 3, ovens: 1 });
    // One oven is enough for eighty people.
    expect(foodLacks(larder({ people: 80, beds: Array(12).fill(9) }))).toEqual({ beds: 0, ovens: 0 });
    expect(foodLacks(larder({ people: 81, beds: Array(12).fill(9) }))).toEqual({ beds: 0, ovens: 1 });
    // Poor land takes more of them.
    expect(foodLacks(larder({ beds: [3, 3, 3] })).beds).toBe(6);
  });
  it('are not while there is food for a day, or fish and meat instead', () => {
    expect(foodLacks(larder({ beds: [], ovens: 0, ready: 27 }))).toEqual({ beds: 0, ovens: 0 });
    // Flour still has to be baked.
    expect(foodLacks(larder({ beds: [], ovens: 0, raw: 27 }))).toEqual({ beds: 0, ovens: 1 });
    expect(foodLacks(larder({ beds: [], fishers: 1 })).beds).toBe(0);
    expect(foodLacks(larder({ beds: [9], meat: 18 })).beds).toBe(0);
    expect(foodLacks(larder({ meals: 0, beds: [], ovens: 0 }))).toEqual({ beds: 0, ovens: 0 });
  });
  it('are for the animals too, whom fish and meat do not feed', () => {
    expect(foodLacks(larder({ feed: 18 }))).toEqual({ beds: 2, ovens: 0 });
    expect(foodLacks(larder({ feed: 18, fodder: 18 })).beds).toBe(0);
    // People have enough, the animals nothing.
    expect(foodLacks(larder({ ready: 27, beds: [], feed: 10 })).beds).toBe(2);
    expect(foodLacks(larder({ beds: [], meat: 100, feed: 10 })).beds).toBe(2);
  });
  it('are told of in the log, as new only once', () => {
    const first = lackTimes({}, { beds: 2, ovens: 0 }, 1000);
    expect(first).toEqual({ beds: { since: 1000, last: 1000 } });
    const gone = lackTimes(first, { beds: 0, ovens: 1 }, 5000);
    expect(gone.ovens).toEqual({ since: 5000, last: 5000 });
    expect(lackTimes(gone, { beds: 1, ovens: 0 }, 9000).beds).toEqual({ since: 1000, last: 9000 });
    const later = 5000 + LACK_AGAIN_MS;
    expect(lackTimes(gone, { beds: 1, ovens: 0 }, later).beds).toEqual({ since: later, last: later });
    expect(readLackTimes(JSON.stringify(first))).toEqual(first);
    for (const text of [null, '', 'null', '7', '{"beds":3}']) expect(readLackTimes(text)).toEqual({});
    expect(lackText('beds', 3)).toBe('Бракує грядок: ще 3');
    expect(lackText('ovens', 1)).toBe('Бракує печей: ще 1');
  });
});

describe('whether there is anything to do', () => {
  const busy = (s: Shop, have: number[] = []) => marketOf(input({ people: 10, have, shops: [s] })).tasks.get(s.anchor)!;
  it('goes by what there is to work with, and by the demand where somebody leads', () => {
    const own = { led: false };
    expect(busy(shop(1, 'bakery', [...BAKES], own)).busy).toBe(false);
    expect(busy(shop(1, 'bakery', [...BAKES], own), things([FLOUR, 1])).busy).toBe(true);
    expect(busy(shop(1, 'bakery', [...BAKES], { ...own, allows: () => 0 }), things([FLOUR, 1])).busy).toBe(false);
    // Left to themselves they bake on; a boss has them stop.
    expect(busy(shop(1, 'bakery', [...BAKES], own), things([FLOUR, 9], [BREAD, 90])).busy).toBe(true);
    expect(busy(shop(1, 'bakery', [...BAKES]), things([FLOUR, 9], [BREAD, 90])).busy).toBe(false);
    // A field still growing needs nobody, unless there is something to till or plant.
    const green = { ripe: () => false };
    expect(busy(shop(1, 'farm', [WHEAT], { ...own, ...green }))).toMatchObject({ busy: false, hands: 0, lacks: 0 });
    expect(busy(shop(1, 'farm', [WHEAT], { ...own, ...green, chores: true }))).toMatchObject({ busy: true, hands: 1 });
    expect(busy(shop(1, 'sawmill', [LOG], { ...green, tends: true }))).toMatchObject({ busy: true, hands: 0 });
    expect(busy(shop(1, 'port', [FISH], own)).busy).toBe(true);
  });
});

describe('what is wrong at a building', () => {
  const at = (have: number[], more: Partial<Shop> = {}, hands = 1) => {
    const s = shop(3, 'bakery', [...BAKES], more);
    return troubleOf(marketOf(input({ people: 10, have, shops: [s] })), s, hands);
  };
  it('is told in turn', () => {
    expect(at(things([FLOUR, 50]))).toBeNull();
    expect(at(things([FLOUR, 50]), {}, 0)).toEqual({ why: 'hands', n: 1 });
    expect(at(things())).toEqual({ why: 'input', kind: FLOUR });
    expect(at(things([FLOUR, 50]), { slots: 0 })).toEqual({ why: 'oven' });
    expect(at(things([BREAD, 90]))).toEqual({ why: 'glut', kind: BREAD });
    expect(at(things([BREAD, 20]))).toBeNull();
  });
  it('is said in words by the sign over it', () => {
    const says = (trouble: Parameters<typeof signOf>[0]['trouble'], more = {}) => signOf({ kind: 'bakery', stalled: false, trouble, ...more });
    expect(says(null)).toBeNull();
    expect(says({ why: 'input', kind: FLOUR })).toMatchObject({ text: 'Бракує борошна', thing: FLOUR, yellow: false });
    expect(says({ why: 'glut', kind: BREAD })).toMatchObject({ text: 'Забагато хліба', thing: BREAD, yellow: true });
    // Logs of every wood are counted together.
    expect(says({ why: 'glut', kind: LOG })?.text).toBe('Забагато колод');
    expect(says({ why: 'hands', n: 2 })).toMatchObject({ text: 'Бракує людей: 2', people: true });
    expect(says({ why: 'oven' })?.text).toBe('Немає печі');
    expect(says({ why: 'oven' }, { kind: 'mill' })?.text).toBe('Немає жорен');
    // No room to put things down comes first.
    expect(says({ why: 'glut', kind: BREAD }, { stalled: true })?.text).toBe('Немає місця');
    for (const kind of [...KNOWN_ITEMS, WOOD]) expect(ITEM_OF[kind]).toBeTruthy();
  });
});

describe('a boss', () => {
  const task = (hands: number): Task => ({ left: new Map(), day: new Map(), total: hands, hands, lacks: 0, unbuilt: false, busy: hands > 0 });
  const post = (anchor: number, want: number, boss = true) => ({ anchor, kind: 'mill' as const, want, boss });
  const crew = (jobs: Crew['jobs'], posts: ReturnType<typeof post>[], hands: [number, number][], hired: Hired = new Map(), t = 0) => crewOf(jobs, posts, new Map(hands.map(([a, n]) => [a, task(n)])), hired, t);

  it('takes on only those with no job, and one of the workers is it', () => {
    const c = crew([2, 1, 1, 1, 0, 0], [post(1, 1), post(2, 0, false)], [[1, 5]]);
    expect(c.jobs).toEqual([0, 1, 1, 3, 0, 0]);
    expect(c.wants.get(1)).toBe(3);
    expect(c.missing.get(1)).toBe(2);
    expect([...c.bosses]).toEqual([1]);
    // Nobody free: no more than the player's own.
    expect(crew([0, 3, 3, 1, 0, 0], [post(1, 1)], [[1, 5]]).wants.get(1)).toBe(1);
    expect(crew([0, 3, 3, 0, 0, 0], [post(1, 0)], [[1, 5]]).bosses.size).toBe(0);
  });

  it('is found in an empty building before others get more', () => {
    const c = crew([2, 0, 0, 1, 0, 0], [post(1, 1), post(2, 0)], [[1, 5], [2, 0]]);
    expect([c.wants.get(1), c.wants.get(2)]).toEqual([2, 1]);
  });

  it('lets people go only when they were not needed for a while', () => {
    const hired: Hired = new Map();
    const n = (hands: number, t: number) => crew([5, 0, 0, 1, 0, 0], [post(1, 1)], [[1, hands]], hired, t).hired.get(1) ?? 0;
    expect(n(4, 0)).toBe(3);
    expect(n(1, 10)).toBe(3);
    expect(n(4, 20)).toBe(3);
    expect(n(1, 30)).toBe(3);
    expect(n(1, 29 + KEEP_HIRED)).toBe(3);
    expect(n(1, 30 + KEEP_HIRED)).toBe(0);
  });

  it('borrows workers who have nothing to do, and gives them back', () => {
    const idle = new Map<number, number>();
    const hired: Hired = new Map();
    const at = (jobs: Crew['jobs'], hands: [number, number][], t: number, marks = 0) =>
      crewOf(jobs, [post(1, 1), post(2, 2, false), post(3, 1)], new Map(hands.map(([a, n]) => [a, task(n)])), hired, t, null, marks, idle);
    const jobs: Crew['jobs'] = [1, 1, 1, 6, 0, 0];
    // Two of six workers have no building: they come first, then the one with no job.
    let c = at(jobs, [[1, 5], [2, 1], [3, 0]], 0);
    expect(c.jobs).toEqual([0, 1, 1, 7, 0, 0]);
    expect([c.wants.get(1), c.wants.get(2), c.lent.get(SPARE), c.missing.get(1)]).toEqual([4, 2, 2, 1]);
    // While they gather what is marked they are left to it.
    expect(at(jobs, [[1, 5], [2, 1], [3, 0]], 0, 9).lent.size).toBe(0);
    // Nothing to do in building 2 for a while: one goes to help. The boss of building 3 stays.
    expect(at(jobs, [[1, 5], [2, 0], [3, 0]], 10).wants.get(2)).toBe(2);
    c = at(jobs, [[1, 5], [2, 0], [3, 0]], 10 + LEND_AFTER);
    expect([c.wants.get(1), c.wants.get(2), c.wants.get(3), c.lent.get(2)]).toEqual([5, 1, 1, 1]);
    // Work again: back at once.
    expect(at(jobs, [[1, 5], [2, 1], [3, 0]], 11 + LEND_AFTER).wants.get(2)).toBe(2);
  });

  it('or the steward takes on people for the whole city, and no more than there is work for', () => {
    const chores = { carry: 2, build: 1, gather: 1, heaped: false };
    const led = (jobs: Crew['jobs'], more = chores) => crewOf(jobs, [post(1, 1, false), post(2, 0, false)], new Map([[1, task(2)], [2, task(0)]]), new Map(), 0, more);
    const c = led([9, 1, 0, 1, 1, 0]);
    // One more to building 1, one to carry, one to build and one to gather; nobody to building 2, which has nothing to do.
    expect(c.jobs).toEqual([5, 2, 1, 3, 1, 0]);
    expect([c.wants.get(1), c.wants.get(2)]).toEqual([2, 0]);
    // With two there, one is put in charge.
    expect([...c.bosses]).toEqual([1]);
    expect([...c.led].sort()).toEqual([1, 2]);
    // The player's own stay where they were put, and the lone one free carries only when a lot lies about.
    expect(led([0, 1, 4, 1, 1, 0]).jobs).toEqual([0, 1, 4, 1, 1, 0]);
    expect(led([1, 0, 0, 1, 1, 0]).hired.get(CARRY)).toBe(1);
    expect(crewOf([1, 0, 0, 0, 1, 0], [post(1, 0, false)], new Map([[1, task(1)]]), new Map(), 0, chores).wants.get(1)).toBe(1);
    expect(crewOf([1, 0, 0, 0, 1, 0], [post(1, 0, false)], new Map([[1, task(1)]]), new Map(), 0, { ...chores, heaped: true }).wants.get(1)).toBe(0);
    expect(led([1, 1, 0, 1, 1, 0]).hired.get(CARRY)).toBe(1);
    expect(led([1, 2, 0, 1, 1, 0]).hired.get(BUILD)).toBe(1);
    // Where many work one of them is put in charge, and stays while anybody works there; a boss of the player's is not the steward's.
    const idle: Idle = new Map();
    const put = (hands: number, boss = false) => [...crewOf([9, 0, 0, 0, 1, 0], [post(1, 0, boss)], new Map([[1, task(hands)]]), new Map(), 0, chores, 0, idle).appointed];
    expect([put(1), put(2), put(1), put(0), put(1), put(3, true)]).toEqual([[], [1], [1], [], [], []]);
    // Whoever is left over goes where there is something to do that nobody is asked for.
    expect(crewOf([9, 0, 0, 0, 1, 0], [post(1, 0, false)], new Map([[1, { ...task(0), busy: true }]]), new Map(), 0, chores).wants.get(1)).toBe(1);
    expect(choresOf(10, 0, false, 0, 0)).toMatchObject({ carry: 0, build: 0, gather: 0, heaped: false });
    expect(choresOf(10, 40, false, 1, 3)).toEqual({ carry: 3, build: 2, gather: 2, heaped: true, most: { carry: 10, build: 6, gather: 3 } });
  });

  it('is kept in the plan, with how they take the player\'s numbers', () => {
    const p: Plan = { week: false, max: new Map([[BREAD, 5], [BAKED_FISH, 0]]), boss: LIMITED };
    expect(encodePlanOf(p)).toBe('d.11-5.15-0.99-1');
    expect(decodePlanOf(encodePlanOf(p))).toEqual(p);
    expect(decodePlanOf('d.99-2')).toEqual({ week: false, max: new Map(), boss: ALONE });
    const t = noTally();
    countMade(t, 9, 1, BREAD, 2);
    expect(allowed(p, t, 9, 1, BREAD)).toBe(3);
    expect(allowed({ ...p, boss: ALONE }, t, 9, 1, BREAD)).toBe(Infinity);
    expect(allowed({ ...p, boss: ALONE }, t, 9, 1, BAKED_FISH)).toBe(0);
  });
});

const hall = { key: '27_13', col: 1000, row: 500 };
const ANCHOR = zoneIndex(hall, 1003, 503);
const T0 = (() => {
  const t = 1_800_000_000;
  return Math.round(t + leftOfPeriod(hall.col, t, true) + 600);
})();
const at = (dc: number, dr: number) => cellIndex(dc, dr);
function place(kind: FreeWork): ZoneGrid {
  const zones = applyWork(null, hall, 1003, 503, 3, 2, 2, () => 1, kind)!;
  zones[ANCHOR] = workAnchor(kind, true, 2);
  return zones;
}
function lying(...what: [number, number, number, number][]): Items {
  const items = noItems();
  for (const [kind, n, dc, dr] of what) setThings(items, at(dc, dr), kind, n);
  return items;
}
const OVENS = { ovens: new Map([[ANCHOR, 'p777000']]) };
const fedFolk = () => {
  const f = founders(T0 - 4000);
  feedFrom(f, null, T0 - 4000);
  return f;
};

describe('a building with a boss while watched', () => {
  function run(plan: Plan | undefined, items: Items, staff = 0, work = 0, steward = 0) {
    const state = { zones: place('bakery'), items, plan, now: T0 * 1000 };
    let plans = { plans: new Map(plan ? [[ANCHOR, plan]] : []), made: fuelledTally(ANCHOR, ANCHOR + 1, ANCHOR + 2) };
    const folk = fedFolk();
    const data = (): TownData => ({
      zones: state.zones,
      jobs: { work, steward },
      founded: (T0 - 4000) * 1000,
      folk,
      meals: { first: folk.first, fed: folk.fed! } as TownData['meals'],
      staff: new Map([[ANCHOR, staff]]),
      items: state.items,
      mixed: true,
      stores: { ...NO_STORES, ...OVENS } as StoreData,
      plans,
    });
    const town = new Town(hall, true, () => 1, () => {}, undefined, { onItems: (next) => void (state.items = next.slice()) });
    town.sync(data(), 0);
    return {
      town,
      state,
      set(next: Plan) {
        plans = { plans: new Map([[ANCHOR, next]]), made: fuelledTally(ANCHOR, ANCHOR + 1, ANCHOR + 2) };
        town.sync(data(), 0);
      },
      go(seconds: number) {
        for (let k = 0; k < seconds * 5; k++) town.advance((state.now += 200));
      },
      made: () => madeBy(town.tally, dayAt(hall.col, state.now / 1000), ANCHOR, BREAD, false),
    };
  }
  const flour = () => lying([FLOUR, 3, 1, 3], [FLOUR, 3, 1, 4], [FLOUR, 3, 1, 5], [FLOUR, 3, 0, 5], [FLOUR, 3, 0, 6], [FLOUR, 3, 1, 6], [FLOUR, 3, 0, 7]);

  it('orders wheat of a farm whose beds are only marked yet', () => {
    const state = run({ week: false, max: new Map(), boss: LIMITED }, noItems()).state;
    state.zones = place('farm');
    for (const [dc, dr] of [[3, 6], [4, 6], [5, 6]]) state.zones[at(dc, dr)] = FIELD_TO_SOW;
    const town = new Town(hall, true, () => 1, () => {});
    const folk = fedFolk();
    town.sync({ zones: state.zones, jobs: { work: 1 }, founded: (T0 - 4000) * 1000, folk, meals: { first: folk.first, fed: folk.fed! } as TownData['meals'], items: noItems(), mixed: true, stores: NO_STORES, plans: { plans: new Map([[ANCHOR, { week: false, max: new Map(), boss: LIMITED }]]), made: noTally() } }, 0);
    for (let k = 1; k < 10; k++) town.advance(T0 * 1000 + k * 200);
    expect(town.marketNow!.tasks.get(ANCHOR)!.day.has(WHEAT)).toBe(true);
  });

  it('has someone with no job come, bakes for the demand and no more', () => {
    const { town, go, made } = run({ week: false, max: new Map(), boss: LIMITED }, flour());
    go(60);
    expect(town.bossAt(ANCHOR)).toMatchObject({ seated: true, hired: 1, missing: 0 });
    expect(town.bossed[3]).toBe(1);
    expect(town.view(T0 * 1000 + 60_000).walkers.filter((w) => w.job === BOSS).length).toBe(1);
    go(2400);
    // Four people: 4/3 meals each to the end of the day, and as many kept.
    const goal = town.marketNow!.goods.get(BREAD)!;
    expect(goal.left).toBe(0);
    expect(made()).toBeGreaterThanOrEqual(10);
    // What is there now is what is kept; the rest was eaten, a meal each at the most.
    const kept = town.bread;
    expect(kept).toBeGreaterThanOrEqual(10);
    expect(kept).toBeLessThanOrEqual(12);
    expect(made() - kept).toBeLessThanOrEqual(4);
    expect(totalOf(town.itemsNow(), FLOUR)).toBeGreaterThan(5);
  }, 60_000);

  it('keeps to the number of the player, or to its own, as they say', () => {
    const { go, made, set } = run({ week: false, max: new Map([[BREAD, 2]]), boss: LIMITED }, flour(), 1, 1);
    go(900);
    expect(made()).toBe(2);
    set({ week: false, max: new Map([[BREAD, 2]]), boss: ALONE });
    go(600);
    expect(made()).toBeGreaterThan(3);
  }, 60_000);

  it('has a worker with no building and nothing to do come', () => {
    const { town, go, made } = run({ week: false, max: new Map(), boss: LIMITED }, flour(), 0, 4);
    go(60);
    expect(town.bossAt(ANCHOR)).toMatchObject({ seated: true, hired: 1, missing: 0 });
    expect(town.lentFrom(SPARE)).toBe(1);
    expect(town.bossed[3]).toBe(0);
    go(600);
    expect(made()).toBeGreaterThan(2);
  }, 60_000);

  it('is led by the steward from the town hall where it has none', () => {
    const { town, go, made } = run(undefined, flour(), 0, 0, 1);
    go(60);
    expect(town.bossAt(ANCHOR)).toMatchObject({ steward: true, seated: true });
    // Whoever has no other work is there too, one of them in charge.
    expect(town.bossAt(ANCHOR)!.hired).toBeGreaterThan(1);
    expect(town.view(T0 * 1000 + 60_000).walkers.filter((w) => w.job === BOSS).length).toBe(1);
    go(2400);
    expect(made()).toBeGreaterThanOrEqual(10);
    expect(made()).toBeLessThanOrEqual(16);
    expect(totalOf(town.itemsNow(), FLOUR)).toBeGreaterThan(5);
    // Enough of it all: they stay till the next batch, and bake no more for it.
    go(700);
    expect(town.bossed[3]).toBeGreaterThan(1);
    expect(made()).toBeLessThanOrEqual(16);
  }, 60_000);

  it('keeps to the number of the player with the steward too', () => {
    const { go, made } = run({ week: false, max: new Map([[BREAD, 2]]) }, flour(), 1, 1, 1);
    go(900);
    expect(made()).toBe(2);
  }, 60_000);

  it('and its player is told how many beds and ovens are missing', () => {
    // Enough flour for a day and an oven that stands: nothing yet.
    const full = run(undefined, flour());
    full.go(20);
    expect(full.town.foodLacks).toMatchObject({ beds: 0, ovens: 0 });
    // Four people eat five meals and a third a day: a bed's worth.
    const bare = run(undefined, noItems());
    bare.go(20);
    expect(bare.town.foodLacks).toMatchObject({ beds: 1, ovens: 0 });
  });

  it('is not there without one, and demand is still reckoned', () => {
    const { town, go } = run(undefined, flour());
    go(20);
    expect(town.bossAt(ANCHOR)).toBeNull();
    expect(town.bossed[3]).toBe(0);
    expect(town.posts()[0].trouble).toEqual({ why: 'hands', n: 1 });
  });
});

describe('a building with a boss while nobody watches', () => {
  function away(plan: Plan | undefined, seconds: number, more: Partial<Away> = {}) {
    return catchUp(
      {
        zones: place('bakery'),
        felled: null,
        items: lying([FLOUR, 27, 1, 3], [FLOUR, 27, 1, 4], [FLOUR, 27, 0, 5]),
        staff: null,
        jobs: { work: 0 },
        people: 4,
        seed: 1,
        flat: () => true,
        door: at(0, 2),
        mixed: true,
        start: T0,
        folk: fedFolk(),
        key: hall.key,
        ruins: true,
        stores: { ...awayStores(), ...OVENS },
        plans: { col: hall.col, plans: plan ? [[ANCHOR, plan]] : [], made: fuelledTally(ANCHOR, ANCHOR + 1, ANCHOR + 2) },
        grown: new Uint8Array(33 * 33 * 5),
        ...more,
      },
      seconds,
    );
  }
  const boss: Plan = { week: false, max: new Map(), boss: LIMITED };

  it('feeds the country, and does not use up all there is', () => {
    const { report, items } = away(boss, 2 * DAY);
    expect(report.diedHunger).toBe(0);
    expect(report.ate).toBeGreaterThan(8);
    expect(totalOf(items, BREAD)).toBeGreaterThan(2);
    expect(totalOf(items, BREAD)).toBeLessThan(14);
    expect(totalOf(items, FLOUR)).toBeGreaterThan(40);
    // With no boss and nobody put to work there, they starve.
    expect(away(undefined, 2 * DAY).report.diedHunger).toBeGreaterThan(0);
  });

  it('takes a worker with nothing to do too', () => {
    const { report } = away(boss, 2 * DAY, { jobs: { work: 4 }, staff: new Map() });
    expect(report.diedHunger).toBe(0);
    expect(report.bread).toBeGreaterThan(8);
    // With everybody at a job of their own there is nobody to take.
    expect(away(boss, 2 * DAY, { jobs: { transport: 4 } }).report.bread).toBe(0);
  });

  it('is led by the steward where it has none, who has everybody to give out', () => {
    const { report, items } = away(undefined, 2 * DAY, { jobs: { steward: 1 } });
    expect(report.diedHunger).toBe(0);
    expect(report.stewardHired).toBeGreaterThan(0);
    expect(totalOf(items, BREAD)).toBeLessThan(20);
    expect(totalOf(items, FLOUR)).toBeGreaterThan(35);
    // Whatever the player shared out before waits: all of them are the steward's.
    const busy = away(undefined, 2 * DAY, { jobs: { steward: 1, transport: 3 } });
    expect(busy.report).toEqual(report);
  });

  it('works by night and day, and with the steward', () => {
    const night = { col: hall.col, from: 0 };
    expect(away(boss, 2 * DAY, { night }).report.diedHunger).toBe(0);
    const { report, items } = away(boss, 2 * DAY, { night, jobs: { steward: 1 } });
    expect(report.diedHunger).toBe(0);
    expect(totalOf(items, FLOUR)).toBeGreaterThan(40);
  });
});

describe('a farm with a boss, or led by the steward', () => {
  const BED = at(6, 6);
  const boss: Plan = { week: false, max: new Map(), boss: LIMITED };
  const ties = new Map([[BED, ANCHOR]]);
  /** A bed its sheaves are cut off already: nothing but the seed of its nine plants is left on it. */
  function seedLeft() {
    const zones = place('farm');
    zones[BED] = FIELD_SOWN;
    const crops = noCrops();
    crops.units[BED] = crops.plants[BED] = 9;
    return { zones, crops };
  }

  it.each([['boss', boss, {}], ['steward', undefined, { steward: 1 }]] as const)('cuts the seed and sows the bed again while watched: %s', (_, plan, jobs) => {
    const { zones, crops } = seedLeft();
    const folk = fedFolk();
    let grid = zones;
    let items = noItems();
    let kept: Crops = crops;
    let version = 0;
    const data = (): TownData => ({
      zones: grid,
      jobs,
      founded: (T0 - 4000) * 1000,
      folk,
      meals: { first: folk.first, fed: folk.fed! } as TownData['meals'],
      staff: new Map(),
      items,
      crops: kept,
      mixed: true,
      stores: { ...NO_STORES, fields: ties } as StoreData,
      plans: { plans: new Map(plan ? [[ANCHOR, plan]] : []), made: fuelledTally(ANCHOR, ANCHOR + 1, ANCHOR + 2) },
    });
    const town: Town = new Town(
      hall,
      true,
      () => 1,
      (changes) => {
        grid = grid.slice();
        for (const { index, to } of changes) grid[index] = to;
        town.sync(data(), ++version);
      },
      undefined,
      { onItems: (next) => void (items = next.slice()), onCrops: (text) => void (kept = decodeCrops(text)!) },
    );
    town.sync(data(), version);
    let now = T0 * 1000;
    let sownAgain = false;
    for (let k = 0; k < 1200 * 5 && !sownAgain; k++) {
      town.advance((now += 200));
      sownAgain = grid[BED] === FIELD_SOWN && kept.units[BED] === 0 && kept.plants[BED] > 0;
    }
    expect(sownAgain).toBe(true);
  }, 60_000);

  it('keeps the country fed from its beds, harvest after harvest, while nobody watches', () => {
    let zones: ZoneGrid = place('farm');
    const shops = [ANCHOR];
    for (const [kind, col] of [['mill', 995], ['bakery', 990]] as const) {
      zones = applyWork(zones, hall, col, 503, 2, 2, 2, () => 1, kind)!;
      const anchor = zoneIndex(hall, col, 503);
      zones[anchor] = workAnchor(kind, true, 2);
      shops.push(anchor);
    }
    const crops = noCrops();
    const fields = new Map<number, number>();
    for (let dc = 5; dc < 9; dc++) {
      const bed = at(dc, 7);
      zones[bed] = FIELD_SOWN;
      crops.plants[bed] = 9;
      crops.growth[bed] = (dc - 5) / 4;
      fields.set(bed, ANCHOR);
    }
    const ovens = new Map(shops.slice(1).map((anchor) => [anchor, 'p7000']));
    // Trees round about, for a country whose ovens start with no fuel and no sawmill to bring any.
    const woods = new Uint8Array(33 * 33 * 5);
    for (let dc = -8; dc < 9; dc++) woods[at(dc, 10)] = woods[at(dc, 11)] = 4;
    const days = (plan: Plan | undefined, jobs: Away['jobs'], cold = false) =>
      catchUp(
        {
          zones,
          felled: null,
          items: lying([BREAD, 9, 0, 4]),
          staff: null,
          jobs,
          people: 4,
          seed: 1,
          flat: () => true,
          door: at(0, 2),
          mixed: true,
          start: T0,
          folk: fedFolk(),
          key: hall.key,
          ruins: true,
          crops,
          stores: { ...awayStores(), fields, ovens },
          plans: { col: hall.col, plans: plan ? shops.map((anchor) => [anchor, plan]) : [], made: cold ? noTally() : fuelledTally(...shops) },
          grown: cold ? woods : new Uint8Array(33 * 33 * 5),
        },
        10 * DAY,
      ).report;
    for (const report of [days(boss, {}), days(undefined, { steward: 1 }), days(boss, {}, true), days(undefined, { steward: 1 }, true)]) {
      expect(report.diedHunger).toBe(0);
      // More than all that stood on the beds at first.
      expect(report.wheat).toBeGreaterThan(36);
    }
  });
});

describe('people the steward has no need of', () => {
  const posts = [{ anchor: 1, kind: 'bakery' as const, want: 0, boss: false }, { anchor: 2, kind: 'mine' as const, want: 0, boss: false }];
  const task = (hands: number, crew: number): Task => ({ left: new Map(), day: new Map(), total: hands, hands, crew, lacks: 0, unbuilt: false, busy: hands > 0 });
  const crew = (hands: number, t: number, sites = 0, free = 12, hired: Hired = new Map(), idle: Idle = new Map()) => crewOf([free, 0, 0, 0, 1, 0], posts, new Map([[1, task(hands, 6)], [2, task(0, 6)]]), hired, t, choresOf(free, 0, false, sites, 0), 0, idle);
  it('fill up the crews of buildings with work, and stay between two batches', () => {
    const kept = [0, 12, new Map(), new Map()] as const;
    const now = crew(1, 0, ...kept);
    expect([now.wants.get(1), now.wants.get(2), now.jobs[0], now.spare, now.unplaced]).toEqual([6, 0, 4, 11, 6]);
    expect(crew(0, 2 * KEEP_HIRED, ...kept).wants.get(1)).toBe(6);
    // With nothing to do there for more than a day they go.
    expect(crew(0, 2 * KEEP_HIRED + 2 * DAY, ...kept).wants.get(1)).toBe(0);
  });
  it('help build, more of them than one site takes otherwise', () => {
    expect(crew(0, 0, 1).jobs[2]).toBe(6);
  });
  it('are not taken from those who are needed', () => {
    const now = crew(5, 0, 0, 5);
    expect([now.wants.get(1), now.jobs[0], now.spare]).toEqual([5, 0, 0]);
  });
  it('carry before they fill up crews, and some are always there to carry', () => {
    const bakeries = Array.from({ length: 10 }, (_, k) => ({ anchor: k + 1, kind: 'bakery' as const, want: 0, boss: false }));
    const now = (loose: number) => crewOf([60, 0, 0, 0, 1, 0], bakeries, new Map(bakeries.map((b) => [b.anchor, task(1, 12)])), new Map(), 0, choresOf(60, loose, false, 0, 0), 0, new Map()).jobs;
    expect(now(0)).toEqual([0, 9, 0, 51, 1, 0]);
    // As many as there is to carry for, but nobody the bakeries need.
    expect(now(120)[1]).toBe(30);
    expect(now(2000)).toEqual([0, 50, 0, 10, 1, 0]);
  });
  it('have no boss put over them where the player sent one away, and a boss with nothing to do is not kept', () => {
    const led = (over: object, hands = 2) => crewOf([3, 0, 0, 0, 1, 0], [{ anchor: 1, kind: 'mine' as const, want: 0, boss: false, ...over }], new Map([[1, task(hands, 6)]]), new Map(), 0, choresOf(3, 0, false, 0, 0), 0, new Map());
    expect([...led({}).appointed]).toEqual([1]);
    expect([...led({ dismissed: true }).bosses]).toEqual([]);
    expect([...led({ boss: true }).bosses]).toEqual([1]);
    expect(led({ boss: true }, 0).wants.get(1)).toBe(0);
  });
  it('are at the bakery from the start, before there is anything to bake', () => {
    const now = crew(0, 0);
    expect([now.wants.get(1), now.wants.get(2)]).toEqual([6, 0]);
  });
});
