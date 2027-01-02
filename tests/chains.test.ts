import { describe, expect, it } from 'vitest';
import { chainsOf, stepSays } from '../src/chains';
import { ANY_STONE, BOW, BREAD, COAL, FISH, FLOUR, FOODS, GRAIN, IRON, IRON_ORE, LOG, SPEAR, STONE, STRAW, SWORD, WHEAT, WOOD } from '../src/items';
import { type Crew, crewOf, type Hired, type Idle, KEEP_HIRED, LEND_AFTER, LOGS_KEPT, type MarketInput, marketOf, NOBODY, type Resting, type Shop, type Task } from '../src/market';
import { WORK_WOOD } from '../src/priorities';
import type { WorkKind } from '../src/zones';

// Chains of production that see to themselves: stocks let run down to half and filled up, people where there is least, and what their window shows.

const shop = (anchor: number, kind: WorkKind, makes: readonly number[], more: Partial<Shop> = {}): Shop => ({ anchor, kind, led: true, makes, allows: () => Infinity, slots: 2, chores: false, ...more });
const things = (...list: [number, number][]) => {
  const out: number[] = [];
  for (const [kind, n] of list) out[kind] = n;
  return out;
};
const FARM = shop(1, 'farm', [WHEAT], { slots: 9 });
const MILL = shop(2, 'mill', [FLOUR]);
const BAKERY = shop(3, 'bakery', FOODS);
const SAW = shop(4, 'sawmill', [LOG], { slots: 9 });
const input = (more: Partial<MarketInput>): MarketInput => ({ people: 20, hungry: 0, meals: 1, rest: 0, work: 9600, have: [], sites: [], trade: [], feed: 0, sow: 0, shops: [FARM, MILL, BAKERY], ...more });

describe('a stock', () => {
  it('is let run down to half before it is filled up again', () => {
    const resting: Resting = new Set();
    const left = (bread: number, more: Partial<MarketInput> = {}) => marketOf(input({ have: things([BREAD, bread], [FLOUR, 99], [WHEAT, 99]), resting, ...more })).goods.get(BREAD)!.left;
    // A day's food for twenty.
    expect(left(5)).toBe(15);
    expect(left(15)).toBe(5);
    expect(left(20)).toBe(0);
    expect(left(12)).toBe(0);
    expect(left(9)).toBe(11);
    expect(left(12)).toBe(8);
    // What people eat before the day is out is no stock: it is always made.
    left(20);
    expect(left(24, { rest: 0.8 })).toBe(12);
  });

  it('of raw things and logs does too, but what is waited for is made at once', () => {
    const resting: Resting = new Set();
    const flour = (n: number) => marketOf(input({ have: things([BREAD, 20], [FLOUR, n], [WHEAT, 99]), resting })).tasks.get(2)!.left.get(FLOUR) ?? 0;
    expect([flour(4), flour(10), flour(6), flour(4)]).toEqual([6, 0, 0, 6]);
    const logs = (n: number, sites: MarketInput['sites'] = []) => marketOf(input({ people: 0, have: things([LOG, n]), sites, resting, shops: [SAW] })).tasks.get(4)!.left.get(LOG) ?? 0;
    expect([logs(LOGS_KEPT), logs(LOGS_KEPT - 1), logs(LOGS_KEPT / 2 - 1)]).toEqual([0, 0, LOGS_KEPT / 2 + 1]);
    logs(LOGS_KEPT);
    expect(logs(LOGS_KEPT, [[WOOD, 20]])).toBe(20);
  });

  it('of sheaves lasts as long as the next take to ripen, and the animals have theirs', () => {
    const m = marketOf(input({ have: things([BREAD, 20], [FLOUR, 10]) }));
    // Three hours of the four of a day.
    expect(m.goods.get(WHEAT)!.need).toBe(15);
    expect(marketOf(input({ have: things([BREAD, 20], [FLOUR, 10]), feed: 8, rest: 0.5 })).goods.get(WHEAT)!.asks).toContainEqual({ who: 'feed', n: 4 });
  });

  it('to build with is bigger in a big country', () => {
    expect(marketOf(input({ people: 60, meals: 0, shops: [SAW] })).goods.get(WOOD)!.need).toBe(30);
    expect(marketOf(input({ people: 6, meals: 0, shops: [SAW] })).goods.get(WOOD)!.need).toBe(LOGS_KEPT);
  });

  it('of logs is left to cold ovens first, while more are felled', () => {
    const cold = shop(3, 'bakery', FOODS, { fuel: 0 });
    const kept = (shops: Shop[], ...have: [number, number][]) => marketOf(input({ have: things([FLOUR, 20], [LOG, 3], ...have), shops })).fuelKept;
    expect(kept([cold, SAW])).toBeGreaterThan(0);
    expect(kept([cold, SAW], [COAL, 9])).toBe(0);
    expect(kept([cold])).toBe(0);
    expect(kept([shop(3, 'bakery', FOODS, { fuel: 99999 }), SAW])).toBe(0);
  });
});

describe('people', () => {
  const task = (hands: number, urgent = 0, stocked = 0): Task => ({ left: new Map(), day: new Map(), total: hands, hands, lacks: 0, unbuilt: false, busy: hands > 0, urgent, stocked });
  const post = (anchor: number, kind: WorkKind, want = 0) => ({ anchor, kind, want, boss: false });
  const posts = [post(2, 'mill'), post(3, 'bakery'), post(4, 'sawmill')];
  const none = { carry: 0, build: 0, gather: 0, heaped: false };
  const crew = (free: number, tasks: [number, Task][], idle: Idle = new Map(), hired: Hired = new Map(), t = 0, first = {}, all = posts, work = 0): Crew =>
    crewOf([free, 0, 0, work, 1, 0], all, new Map(tasks), hired, t, none, 0, idle, Infinity, first);
  const at = (c: Crew) => posts.map((p) => c.wants.get(p.anchor));

  it('go where there is least, after one each', () => {
    expect(at(crew(5, [[2, task(4, 0, 0.8)], [3, task(4, 0, 0.1)], [4, task(4, 2, 0)]]))).toEqual([1, 3, 1]);
    expect(at(crew(5, [[2, task(4, 0, 0.1)], [3, task(4, 0, 0.8)], [4, task(4, 2, 0)]]))).toEqual([3, 1, 1]);
    // Food, then fuel; the player's own choice before both.
    expect(at(crew(1, [[2, task(0)], [3, task(2, 0, 0.7)], [4, task(2, 1, 0)]]))).toEqual([0, 1, 0]);
    expect(at(crew(3, [[2, task(0)], [3, task(3, 0, 0.7)], [4, task(3, 1, 0)]], undefined, undefined, 0, { work: WORK_WOOD }))).toEqual([0, 1, 2]);
  });

  it('do not go to and fro between two that are nearly alike', () => {
    const idle: Idle = new Map();
    const hired: Hired = new Map();
    const run = (mill: number, bakery: number) => at(crew(4, [[2, task(4, 0, mill)], [3, task(4, 0, bakery)], [4, task(0)]], idle, hired)).slice(0, 2);
    expect(run(0.4, 0.3)).toEqual([1, 3]);
    expect(run(0.3, 0.4)).toEqual([1, 3]);
    expect(run(0.1, 0.6)).toEqual([3, 1]);
  });

  it('with nothing to do are sent by the steward to a building that needs them, and go back', () => {
    const idle: Idle = new Map();
    const hired: Hired = new Map();
    const two = [post(2, 'mill', 2), post(3, 'bakery')];
    const run = (mill: number, t: number) => crew(0, [[2, task(mill)], [3, task(1)]], idle, hired, t, {}, two, 2).wants;
    expect(run(0, 0).get(3)).toBe(0);
    expect(run(0, LEND_AFTER).get(3)).toBe(1);
    expect(run(2, LEND_AFTER + 1).get(2)).toBe(2);
  });

  it('taken on for what is done go sooner while they are wanted elsewhere', () => {
    const run = (bakery: number) => {
      const idle: Idle = new Map();
      const hired: Hired = new Map();
      crew(2, [[2, task(2)], [3, task(0)], [4, task(0)]], idle, hired, 0);
      const got = (t: number) => at(crew(2, [[2, task(0)], [3, task(bakery)], [4, task(0)]], idle, hired, t))[0];
      return [got(1), got(1 + LEND_AFTER), got(1 + KEEP_HIRED)];
    };
    expect(run(4)[1]).toBe(0);
    expect(run(0)).toEqual([2, 2, 0]);
  });
});

describe('the chains in their window', () => {
  const chains = (m: Partial<MarketInput>, hands = 9, lacks: { beds: number; ovens: number } | null = null) => {
    const all = input(m);
    return chainsOf(marketOf(all), all.shops, () => hands, lacks);
  };
  const narrow = (all: ReturnType<typeof chains>) => all.flat().filter((s) => s.narrow).map((s) => [s.kind, s.why]);

  it('go from the field to the bread, and red is the one place that holds up the rest', () => {
    const [bread] = chains({ have: things([BREAD, 40], [FLOUR, 40], [WHEAT, 40]) });
    expect(bread.map((s) => [s.kind, s.left, s.narrow])).toEqual([[WHEAT, 0, false], [FLOUR, 0, false], [BREAD, 0, false]]);
    // No millstones: flour, not the bread that waits for it.
    expect(narrow(chains({ have: things([WHEAT, 40]), shops: [FARM, shop(2, 'mill', [FLOUR], { slots: 0 }), BAKERY] }))).toEqual([[FLOUR, 'Бракує жорен']]);
    expect(narrow(chains({ have: things([WHEAT, 40], [FLOUR, 40]), shops: [FARM, MILL, shop(3, 'bakery', FOODS, { slots: 0 })] }))).toEqual([[BREAD, 'Бракує печі']]);
    expect(narrow(chains({}, 9, { beds: 2, ovens: 0 }))).toEqual([[WHEAT, 'Бракує грядок: ще 2']]);
    expect(narrow(chains({ have: things([WHEAT, 40], [FLOUR, 40]) }, 0))).toEqual([[BREAD, 'Бракує людей: 1']]);
  });

  it('say what building is missing, and what the player stopped', () => {
    expect(narrow(chains({ shops: [] }))).toEqual([[BREAD, 'Немає пекарні']]);
    expect(narrow(chains({ shops: [FARM, BAKERY], have: things([WHEAT, 40]) }))).toEqual([[FLOUR, 'Немає млина']]);
    expect(narrow(chains({ shops: [shop(1, 'farm', []), MILL, BAKERY] }))).toEqual([[WHEAT, 'Немає грядок']]);
    expect(narrow(chains({ have: things([WHEAT, 40]), shops: [FARM, shop(2, 'mill', [FLOUR], { allows: () => 0 }), BAKERY] }))).toEqual([[FLOUR, 'Стоїть через ваш ліміт']]);
    expect(narrow(chains({ people: 0, sites: [[WOOD, 5]], shops: [] }))).toContainEqual([WOOD, 'Немає лісопилки']);
  });

  it('are shown where the country has anything of them', () => {
    const kinds = (m: Partial<MarketInput>) => chains(m).map((c) => c.map((s) => s.kind));
    expect(kinds({})).toEqual([[WHEAT, FLOUR, BREAD]]);
    const all = kinds({ have: things([FISH, 2]), feed: 4, shops: [shop(1, 'farm', [WHEAT, GRAIN]), MILL, BAKERY, SAW, shop(5, 'mine', [COAL, 4])] });
    expect(all[0]).toEqual([WHEAT, GRAIN, FLOUR, BREAD]);
    expect(all[1][0]).toBe(FISH);
    // A few fish left over, and no pier: nothing is wrong with that.
    expect(narrow(chains({ have: things([FISH, 3]) })).map(([kind]) => kind)).not.toContain(FISH);
    expect(all.slice(2).map(([kind]) => kind)).toEqual([WOOD, COAL, ANY_STONE, STRAW]);
  });

  it('tell how much there is', () => {
    expect(stepSays({ kind: FLOUR, have: 5, need: 20, left: 15, why: 'Бракує жорен', waits: 0, grows: false, narrow: true })).toBe('є 5, треба 20. Бракує жорен.');
    expect(stepSays({ kind: FLOUR, have: 15, need: 20, left: 0, why: '', waits: 0, grows: false, narrow: false })).toBe('є 15, треба 20.');
    expect(stepSays(chains({ shops: [FARM, BAKERY] })[0][2])).toBe('є 0, треба 20. Чекає на борошно.');
    expect(stepSays(chains({ shops: [{ ...FARM, ripe: () => false }, MILL, BAKERY] })[0][0])).toMatch(/Ще росте\.$/);
    expect(stepSays({ kind: FLOUR, have: 25, need: 20, left: 0, why: '', waits: 0, grows: false, narrow: false })).toBe('є 25, цього досить.');
  });
});

describe('orders for the day', () => {
  const day = (more: Partial<MarketInput>) => marketOf(input({ rest: 1, ...more }));

  it('go up the chain from each building to the one before it', () => {
    const m = day({});
    // Forty loaves of twenty people for the day and the next, and half a day's flour kept.
    expect(m.orders).toContainEqual({ kind: FLOUR, by: 3, of: 2, n: 40 });
    expect(m.orders).toContainEqual({ kind: WHEAT, by: 2, of: 1, n: 50 });
  });

  it('are made as the day begins, before the stock of food is run down', () => {
    const resting: Resting = new Set();
    const at = (bread: number, led = true) => marketOf(input({ have: things([BREAD, bread]), resting, shops: [FARM, MILL, { ...BAKERY, led }] }));
    at(20);
    const m = at(12);
    // The bakery has no need to bake yet, but the mill grinds for it already.
    expect(m.tasks.get(3)!.left.get(BREAD)).toBe(0);
    expect(m.orders).toContainEqual({ kind: FLOUR, by: 3, of: 2, n: 8 });
    expect(m.tasks.get(2)!.left.get(FLOUR)).toBeGreaterThanOrEqual(8);
    // With nobody in charge of it nothing is ordered ahead.
    expect(at(12, false).orders.some((o) => o.by === 3)).toBe(false);
  });

  it('leave out what is in store, and go to the nearest first', () => {
    const near = shop(5, 'mill', [FLOUR]);
    const far = shop(30, 'mill', [FLOUR]);
    const m = day({ have: things([FLOUR, 10]), shops: [FARM, far, near, BAKERY] });
    const flour = m.orders.filter((o) => o.kind === FLOUR);
    expect(flour.reduce((n, o) => n + o.n, 0)).toBe(30);
    expect(flour[0].of).toBe(5);
    expect(flour[0].n).toBe(m.tasks.get(5)!.day.get(FLOUR));
  });

  it('say so where there is nobody to make it', () => {
    const m = day({ have: things([FLOUR, 5]), shops: [BAKERY] });
    expect(m.orders).toContainEqual({ kind: FLOUR, by: 3, of: NOBODY, n: 35 });
  });

  it('of ovens and smithies go to sawmills and mines', () => {
    const mine = shop(6, 'mine', [COAL, IRON_ORE, STONE], { slots: 9 });
    const smithy = shop(7, 'smithy', [IRON, SWORD, SPEAR, BOW], { fire: 2 });
    const m = day({ shops: [FARM, MILL, { ...BAKERY, fuel: 0 }, SAW, mine, smithy] });
    const has = (kind: number, by: number, of: number) => m.orders.some((o) => o.kind === kind && o.by === by && o.of === of && o.n > 0);
    expect([has(COAL, 3, 6), has(IRON_ORE, 7, 6), has(COAL, 7, 6), has(ANY_STONE, 7, 6), has(WOOD, 7, 4)]).toEqual([true, true, true, true, true]);
    // Its own iron a smithy orders of nobody.
    expect(m.orders.some((o) => o.by === o.of)).toBe(false);
    for (const task of m.tasks.values()) for (const [kind, n] of task.left) expect(task.day.get(kind)).toBeGreaterThanOrEqual(n);
  });
});
