import { describe, expect, it } from 'vitest';
import { noCrops } from '../src/crops';
import { COW, eats, newPen, type Pen } from '../src/animals';
import { decodeFloors } from '../src/ovens';
import { feedFrom, founders } from '../src/folk';
import { BREAD, FLOUR, type Items, LOG, noItems, SEED, setThings, STONE, STRAW, totalOf, WHEAT } from '../src/items';
import { type Crew, crewOf, FAMINE, FAMINE_OVER, type Hired, type Idle, SPARE, type Task } from '../src/market';
import { type Away, catchUp } from '../src/offline';
import { type Estate, type Leaders, feederMarked, type Order, ordersOf } from '../src/orders';
import { Town, type TownData } from '../src/people';
import { ALONE, allowed, dayAt, decodePlanOf, encodePlanOf, leaderSets, leftOfPeriod, LIMITED, noTally, type Plan, sparedFrom, sparedOn } from '../src/plans';
import { cellIndex } from '../src/routes';
import { NO_STORES, type StoreData } from '../src/stores';
import { applyWork, FEEDER, FEEDER_PLAN, FIELD, FIELD_SOWN, FIELD_TILLED, FIELD_TO_SOW, type FreeWork, gapTo, isField, layoutOf, PASTURE, workAnchor, type WorkKind, ZONE_CELLS, type ZoneGrid, zoneIndex } from '../src/zones';

// What bosses and the steward see to by themselves: people for the food in a famine, ovens, millstones and beds.

const task = (hands: number, more: Partial<Task> = {}): Task => ({ left: new Map(), day: new Map(), total: hands, hands, lacks: 0, unbuilt: false, busy: hands > 0, ...more });

describe('a famine', () => {
  const chores = { carry: 1, build: 0, gather: 0, heaped: false };
  const post = (anchor: number, kind: WorkKind, want: number, boss = false) => ({ anchor, kind, want, boss });
  const posts = [post(1, 'bakery', 0), post(2, 'farm', 1), post(3, 'sawmill', 3, true)];
  const tasks = new Map([[1, task(2)], [2, task(4)], [3, task(3)]]);
  const crew = (jobs: Crew['jobs'], fed: number, idle: Idle = new Map(), hired: Hired = new Map(), more: typeof chores | null = chores, marks = 0) => crewOf(jobs, posts, tasks, hired, 0, more, marks, idle, fed);

  it('has the steward send people from other work to the food', () => {
    const c = crew([0, 2, 3, 4, 1, 2], 0.1);
    // Two of the sawmill's three (its boss stays), two builders of three and a carrier of two.
    expect(c.wants.get(3)).toBe(1);
    expect(c.jobs).toEqual([0, 1, 1, 7, 1, 2]);
    expect([c.wants.get(1), c.wants.get(2)]).toEqual([2, 4]);
    expect([c.famine, c.moved, c.lent.get(3)]).toEqual([true, 5, 2]);
    // Nobody is made of nothing.
    expect(c.jobs.reduce((n, k) => n + k, 0)).toBe(12);
  });

  it('takes those with no job first, and nobody at other work with food enough or no steward', () => {
    expect(crew([5, 2, 3, 4, 1, 0], 0.1).moved).toBe(0);
    for (const c of [crew([0, 2, 3, 4, 1, 0], FAMINE), crew([0, 2, 3, 4, 0, 0], 0.1, new Map(), new Map(), null)]) {
      expect([c.famine, c.moved, c.wants.get(3)]).toEqual([false, 0, 3]);
      expect(c.jobs.slice(1, 4)).toEqual([2, 3, 4]);
    }
  });

  it('ends once there is food for a day, and everyone goes back', () => {
    const idle: Idle = new Map();
    const hired: Hired = new Map();
    const at = (fed: number) => crew([0, 2, 3, 4, 1, 0], fed, idle, hired).moved;
    expect(at(0.8)).toBe(0);
    expect(at(0.4)).toBe(5);
    expect(at(0.8)).toBe(5);
    expect(at(FAMINE_OVER)).toBe(0);
    expect(at(0.8)).toBe(0);
  });

  it('sends those who gather too', () => {
    const c = crewOf([0, 1, 1, 3, 1, 0], [post(1, 'bakery', 0)], new Map([[1, task(2)]]), new Map(), 0, chores, 5, new Map(), 0);
    expect([c.wants.get(1), c.lent.get(SPARE), c.moved]).toEqual([2, 2, 2]);
  });
});

const hall = { key: '27_13', col: 1000, row: 500 };
const at = (dc: number, dr: number) => cellIndex(dc, dr);
const T0 = (() => {
  const t = 1_800_000_000;
  return Math.round(t + leftOfPeriod(hall.col, t, true) + 600);
})();
const DAY0 = dayAt(hall.col, T0);
const FARM = at(5, -7);
const MILL = at(5, 3);
const BAKERY = at(-7, 3);
function town(): ZoneGrid {
  let zones: ZoneGrid = new Uint8Array(ZONE_CELLS);
  for (const [kind, anchor, dc, dr] of [['farm', FARM, 5, -7], ['mill', MILL, 5, 3], ['bakery', BAKERY, -7, 3]] as [FreeWork, number, number, number][]) {
    zones = applyWork(zones, hall, hall.col + dc, hall.row + dr, 2, 2, 2, () => 1, kind)!;
    zones[anchor] = workAnchor(kind, true, 2);
  }
  expect(zoneIndex(hall, hall.col + 5, hall.row - 7)).toBe(FARM);
  return zones;
}

describe('orders', () => {
  const estate = (more: Partial<Estate> = {}): Estate => {
    const zones = more.zones ?? town();
    return { zones, layout: layoutOf(zones), ties: null, ovens: null, doomed: null, crops: noCrops(), people: 20, nights: true, have: [], sow: 0, fishers: () => 0, pens: () => [], ...more };
  };
  const leaders = (more: Partial<Leaders> = {}): Leaders => ({ led: () => true, plan: () => undefined, day: DAY0, tasks: new Map([[MILL, task(1, { unbuilt: true })], [BAKERY, task(1, { unbuilt: true })]]), clear: () => 0, doors: new Set(), ...more });
  const ovens = (orders: Order[]) => orders.flatMap((o) => (o.kind === 'oven' ? [o.anchor] : [])).sort();
  const beds = (orders: Order[], sow = false) => orders.flatMap((o) => (o.kind === 'beds' && o.sow === sow ? o.cells : []));

  it('are the first oven and millstones, and beds near the farm', () => {
    const e = estate();
    const orders = ordersOf(e, leaders());
    expect(ovens(orders)).toEqual([MILL, BAKERY].sort());
    const cells = beds(orders);
    // Twenty people take 27 meals a day, nine a bed.
    expect(cells.length).toBe(3);
    const farm = e.layout.buildings.find((b) => b.anchor === FARM)!;
    for (const i of cells) {
      expect(e.zones[i]).toBe(0);
      expect(gapTo(farm, i)).toBe(2);
    }
    // Side by side.
    for (const i of cells) expect(cells.some((j) => j !== i && [1, 33].includes(Math.abs(i - j)))).toBe(true);
  });

  it('are a thresher where the steward runs a town whose beds want for seed', () => {
    const zones = town();
    for (const dc of [2, 3, 8, 9]) zones[at(dc, -4)] = FIELD_TO_SOW;
    const stones = new Map([[MILL, 'p7000'], [BAKERY, 'p7000']]);
    const thresher = (have: [number, number][], more: Partial<Estate> = {}, planned = true) => {
      const store: number[] = [];
      for (const [kind, n] of have) store[kind] = n;
      return ovens(ordersOf(estate({ zones, ovens: stones, people: 60, have: store, ...more }), leaders({ planned }))).includes(FARM);
    };
    expect(thresher([])).toBe(true);
    // Not with seed in store, nor for a few founders, nor a second one, nor where there is no steward.
    expect(thresher([[SEED, 36]])).toBe(false);
    expect(thresher([], { people: 20 })).toBe(false);
    expect(thresher([], { ovens: new Map([...stones, [FARM, 'p7000']]) })).toBe(false);
    expect(thresher([], {}, false)).toBe(false);
  });

  it('are ahead for the animals too where a steward builds the city', () => {
    // Fodder for a day and a half does not do for the two days beds are laid out ahead for.
    const ordered = (straw: number) => {
      const have: number[] = [];
      have[STRAW] = straw;
      have[BREAD] = 500;
      const pens = (b: { anchor: number }) => (b.anchor === FARM ? [{ key: FARM, pen: { ...newPen(COW), adults: 4 }, eats: 40 }] : []);
      const out = ordersOf(estate({ have, pens: pens as Estate['pens'] }), { ...leaders(), planned: true });
      return out.filter((o) => o.kind === 'beds').reduce((n, o) => n + (o as { cells: number[] }).cells.length, 0);
    };
    expect(ordered(60)).toBe(ordered(0));
    expect(ordered(60)).toBeGreaterThan(ordered(80));
  });

  it('come once: what is marked already counts', () => {
    const zones = town();
    for (const i of beds(ordersOf(estate(), leaders()))) zones[i] = FIELD;
    const kept = new Map([[MILL, 'p3000'], [BAKERY, 'p3000']]);
    expect(ordersOf(estate({ zones, ovens: kept }), leaders())).toEqual([]);
    // Only so many beds at a time.
    expect(beds(ordersOf(estate({ people: 200 }), leaders())).length).toBe(6);
    expect(beds(ordersOf(estate({ zones, people: 200 }), leaders())).length).toBe(3);
  });

  it('are none with food for days, nobody to eat, or nobody to lead', () => {
    const fed: number[] = [];
    fed[BREAD] = 60;
    const kept = new Map([[MILL, 'p7000'], [BAKERY, 'p7000']]);
    expect(ordersOf(estate({ have: fed, ovens: kept }), leaders())).toEqual([]);
    expect(ordersOf(estate({ people: 0 }), leaders())).toEqual([]);
    expect(ordersOf(estate(), leaders({ led: () => false }))).toEqual([]);
    expect(ovens(ordersOf(estate(), leaders({ led: (a) => a === BAKERY })))).toEqual([BAKERY]);
  });

  it('leave alone what the player switched off, or took off lately', () => {
    const off: Plan = { week: false, max: new Map([[BREAD, 0]]), spared: sparedFrom(DAY0 - 1) };
    expect(ordersOf(estate(), leaders({ plan: () => off }))).toEqual([]);
    expect(ovens(ordersOf(estate(), leaders({ plan: () => ({ ...off, spared: sparedFrom(DAY0 - 2) }) })))).toEqual([MILL, BAKERY].sort());
  });

  it('keep off trees where there is open land, and off land that takes none', () => {
    expect(beds(ordersOf(estate(), leaders({ clear: () => -1 })))).toEqual([]);
    const cells = beds(ordersOf(estate(), leaders({ clear: (i) => (i % 2 ? 2 : 0) })));
    expect(cells.every((i) => i % 2 === 0)).toBe(true);
  });

  it('have tilled beds sown while those sown would not do', () => {
    const zones = town();
    zones[at(8, -5)] = FIELD_TILLED;
    expect(beds(ordersOf(estate({ zones }), leaders()), true)).toEqual([at(8, -5)]);
    for (const k of [0, 1, 2]) zones[at(8, -8 + k)] = FIELD_SOWN;
    expect(beds(ordersOf(estate({ zones }), leaders()), true)).toEqual([]);
  });
});

describe('what the animals eat', () => {
  const cows = (adults: number): Pen => ({ ...newPen(COW), adults });
  const kept = new Map([[MILL, 'p7000'], [BAKERY, 'p7000']]);
  /** The farm with a pasture of `cells` beside it. */
  const grazed = (...cells: [number, number, number][]) => {
    const zones = town();
    for (const [dc, dr, kind] of cells) zones[at(dc, dr)] = kind;
    return zones;
  };
  const three: [number, number, number][] = [[7, -7, PASTURE], [7, -6, PASTURE], [8, -7, PASTURE]];
  const orders = (zones: ZoneGrid, adults: number, more: Partial<Estate> = {}, l: Partial<Leaders> = {}) => {
    const have: number[] = [];
    have[BREAD] = 99;
    return ordersOf(
      { zones, layout: layoutOf(zones), ties: null, ovens: kept, doomed: null, crops: noCrops(), people: 20, nights: true, have, sow: 0, fishers: () => 0, pens: (b) => (b.anchor === FARM ? [{ key: FARM, pen: cows(adults), eats: eats(cows(adults), false) * 4 }] : []), ...more },
      { led: () => true, plan: () => undefined, day: DAY0, tasks: new Map(), clear: () => 0, doors: new Set(), ...l },
    );
  };
  const feeders = (all: Order[]) => all.flatMap((o) => (o.kind === 'feeder' ? [[o.i, o.k]] : []));

  it('takes a feeder, ordered once, in a corner of the pasture', () => {
    const got = feeders(orders(grazed(...three), 2));
    expect(got.length).toBe(1);
    expect([at(7, -6), at(8, -7)]).toContain(got[0][0]);
    expect(got[0][1]).toBe(-1);
    for (const kind of [FEEDER, FEEDER_PLAN]) expect(feeders(orders(grazed(three[0], three[1], [8, -7, kind]), 2))).toEqual([]);
    // Not on the only cell there is, nor before the player picked the animals.
    expect(feeders(orders(grazed(three[0]), 2))).toEqual([]);
    expect(feeders(orders(grazed(...three), 2, { pens: () => [] }))).toEqual([]);
  });

  it('is another feeder only for a big herd', () => {
    const wide = Array.from({ length: 20 }, (_, n): [number, number, number] => [7 + (n % 5), -10 + Math.floor(n / 5), n ? PASTURE : FEEDER]);
    const ties = new Map(wide.map(([dc, dr]) => [at(dc, dr), FARM]));
    expect(feeders(orders(grazed(...wide), 20, { ties }))).toEqual([]);
    expect(feeders(orders(grazed(...wide), 50, { ties })).length).toBe(1);
  });

  it('may be laid out inside the farm', () => {
    const inside = new Map([...kept, [FARM, 'pee00']]);
    const got = feeders(orders(town(), 2, { ovens: inside }));
    expect(got.length).toBe(1);
    expect(decodeFloors('pee00', 4)[got[0][1]]).toMatchObject({ feeder: false, state: 'built' });
    expect(feederMarked(decodeFloors('pee00', 4), got[0][1]).filter((f) => f.feeder && f.state === 'plan').length).toBe(1);
  });

  it('is left to the player without a leader, or where they took something off lately', () => {
    expect(feeders(orders(grazed(...three), 2, {}, { led: () => false }))).toEqual([]);
    expect(feeders(orders(grazed(...three), 2, {}, { plan: () => ({ week: false, max: new Map(), spared: sparedFrom(DAY0) }) }))).toEqual([]);
  });

  it('is grown on beds of its own, where nobody bakes too', () => {
    const beds = (all: Order[]) => all.flatMap((o) => (o.kind === 'beds' ? o.cells : [])).length;
    expect(beds(orders(grazed(...three), 0))).toBe(0);
    // Ten cows eat twelve sheaves a day.
    expect(beds(orders(grazed(...three), 10))).toBe(2);
    let zones: ZoneGrid = applyWork(new Uint8Array(ZONE_CELLS), hall, hall.col + 5, hall.row - 7, 2, 2, 2, () => 1, 'farm')!;
    zones[FARM] = workAnchor('farm', true, 2);
    for (const [dc, dr, kind] of three) zones[at(dc, dr)] = kind;
    expect(beds(orders(zones, 10))).toBe(2);
  });

  it.each([['outside', undefined], ['inside', 'pee00']])('is seen to while nobody watches, from a pasture with no feeder on: %s', (where, text) => {
    const zones = where === 'outside' ? grazed(...three) : town();
    const boss: Plan = { week: false, max: new Map(), boss: ALONE };
    const away: Away = {
      zones, felled: null, items: lying([LOG, 6, 0, 5], [BREAD, 27, 1, 5], [WHEAT, 9, 2, 5]), staff: new Map([[FARM, 1]]), jobs: { work: 1, build: 1 }, people: 4, seed: 1, flat: () => true, door: at(0, 2),
      mixed: true, start: T0, folk: folkOf(), key: hall.key, ruins: true, stores: { ids: new Uint8Array(ZONE_CELLS), quotas: new Map(), ovens: new Map(text ? [[FARM, text]] : []) }, plans: { col: hall.col, plans: [[FARM, boss]], made: noTally() }, grown: new Uint8Array(ZONE_CELLS * 5),
      herds: { pens: [[FARM, { species: COW, keep: 2 }, cows(2), false]], caught: [], wild: [], land: 0 }, orders: true,
    };
    const after = catchUp(away, 2 * 3600);
    expect(after.report.feedersOrdered).toBe(1);
    expect(after.herds!.pens.get(FARM)!.feed).toBeGreaterThan(1);
    if (where === 'outside') expect([...after.zones].filter((z) => z === FEEDER).length).toBe(1);
    else expect(after.ovens?.map((o) => o.anchor)).toEqual([FARM]);
  });

  it('is left by the mills where somebody leads the farm, while watched', () => {
    const zones = grazed(...three.slice(0, 2), [8, -7, FEEDER]);
    const boss: Plan = { week: false, max: new Map(), boss: ALONE };
    const folk = folkOf();
    let items = noItems();
    // The mill has two workers right by the sheaves, the farm one.
    const run = (led: boolean) => {
      items = lying([WHEAT, 3, 5, 6], [BREAD, 27, 1, 5]);
      const data = (): TownData => ({
        zones, jobs: { work: 3 }, founded: (T0 - 4000) * 1000, folk, meals: { first: folk.first, fed: folk.fed! } as TownData['meals'], staff: new Map([[FARM, 1], [MILL, 2]]), items, mixed: true,
        stores: { ...NO_STORES, ovens: kept } as StoreData, plans: { plans: new Map(led ? [[FARM, boss]] : []), made: noTally() },
        herds: { plans: new Map([[FARM, { species: COW, keep: 4 }]]), state: { pens: new Map([[FARM, cows(4)]]), caught: [], orders: [], wounds: [] } },
      });
      const t = new Town(hall, true, () => 1, () => {}, undefined, { onItems: (next) => void (items = next.slice()) });
      t.sync(data(), 0);
      for (let k = 0; k < 5 * 400; k++) t.advance(T0 * 1000 + k * 200);
      return { feed: t.penAt(FARM)!.feed, flour: totalOf(items, FLOUR) };
    };
    expect(run(true).feed).toBeGreaterThan(2);
    expect(run(false).feed).toBeLessThan(2);
  });

  it('comes before the harvest while the feeders are empty', () => {
    const zones = grazed(...three.slice(0, 2), [8, -7, FEEDER], [5, -4, FIELD_SOWN], [6, -4, FIELD_SOWN]);
    const crops = noCrops();
    for (const i of [at(5, -4), at(6, -4)]) [crops.plants[i], crops.growth[i], crops.units[i]] = [9, 1, 18];
    const folk = folkOf();
    const data: TownData = {
      zones, jobs: { work: 1 }, founded: (T0 - 4000) * 1000, folk, meals: { first: folk.first, fed: folk.fed! } as TownData['meals'], staff: new Map([[FARM, 1]]), items: lying([WHEAT, 3, 5, -9]), mixed: true, crops,
      stores: { ...NO_STORES } as StoreData, herds: { plans: new Map([[FARM, { species: COW, keep: 4 }]]), state: { pens: new Map([[FARM, cows(4)]]), caught: [], orders: [], wounds: [] } },
    };
    let cut = 0;
    const t = new Town(hall, true, () => 1, () => {}, undefined, { onCrops: () => void cut++ });
    t.sync(data, 0);
    let k = 0;
    while (k < 5 * 300 && !t.penAt(FARM)!.feed) t.advance(T0 * 1000 + k++ * 200);
    expect(t.penAt(FARM)!.feed).toBeGreaterThan(0);
    expect(cut).toBe(0);
  });
});

describe('the plan', () => {
  it('keeps who sets the limits, and when the player took something off', () => {
    const p: Plan = { week: false, max: new Map([[BREAD, 5]]), aside: true, spared: 42 };
    expect(encodePlanOf(p)).toBe('d.11-5.99-3.98-42');
    expect(decodePlanOf(encodePlanOf(p))).toEqual(p);
    // The numbers wait only while the steward is there.
    expect(allowed(p, noTally(), 9, 1, BREAD, true)).toBe(Infinity);
    expect(allowed(p, noTally(), 9, 1, BREAD, false)).toBe(5);
    expect(sparedOn(p, 42) && sparedOn(p, 20043)).toBe(true);
    expect(sparedOn(p, 44) || sparedOn(p, 41) || sparedOn(undefined, 0)).toBe(false);
  });
  it('says the leader sets them until the player gives a number', () => {
    const max = new Map([[BREAD, 5]]);
    expect(leaderSets(undefined)).toBe(true);
    expect(leaderSets({ week: false, max: new Map([[BREAD, 0]]), boss: LIMITED })).toBe(true);
    expect(leaderSets({ week: false, max, boss: LIMITED })).toBe(false);
    expect(leaderSets({ week: false, max })).toBe(false);
    expect(leaderSets({ week: false, max, boss: ALONE })).toBe(true);
    expect(leaderSets({ week: false, max, aside: true })).toBe(true);
  });
});

const lying = (...what: [number, number, number, number][]): Items => {
  const items = noItems();
  for (const [kind, n, dc, dr] of what) setThings(items, at(dc, dr), kind, n);
  return items;
};
const folkOf = () => {
  const f = founders(T0 - 4000);
  feedFrom(f, null, T0 - 4000);
  return f;
};

describe('a country with a steward and nothing built in it', () => {
  it('orders what it lacks while watched, once', () => {
    const got: Order[] = [];
    const zones = town();
    const folk = folkOf();
    const data: TownData = { zones, jobs: { steward: 1 }, founded: (T0 - 4000) * 1000, folk, meals: { first: folk.first, fed: folk.fed! } as TownData['meals'], staff: null, items: noItems(), mixed: true, stores: { ...NO_STORES } as StoreData, plans: { plans: new Map(), made: null } };
    const run = (more: Partial<TownData>) => {
      const t = new Town(hall, true, () => 1, () => {}, undefined, { onOrder: (orders) => void got.push(...orders) });
      t.sync({ ...data, ...more }, 0);
      for (let k = 0; k < 100; k++) t.advance(T0 * 1000 + k * 200);
    };
    run({});
    expect(got).toEqual([]);
    run({ orders: true });
    expect(got.map((o) => o.kind).sort()).toEqual(['beds', 'oven', 'oven']);
  });

  it('has it all built and sown while nobody watches', () => {
    const away: Away = {
      zones: town(), felled: null, items: lying([STONE, 4, 0, 5], [BREAD, 4, 1, 5]), staff: null, jobs: { steward: 1 }, people: 4, seed: 1, flat: () => true, door: at(0, 2),
      mixed: true, start: T0, folk: folkOf(), key: hall.key, ruins: true, stores: { ids: new Uint8Array(ZONE_CELLS), quotas: new Map() }, plans: { col: hall.col, plans: [], made: noTally() }, grown: new Uint8Array(33 * 33 * 5),
      wild: new Uint8Array(33 * 33 * 5).fill(9, at(3, -12), at(7, -12)),
    };
    const none = catchUp(away, 3600);
    expect([none.orders, none.report.ovensOrdered]).toEqual([undefined, 0]);
    const after = catchUp({ ...away, orders: true }, 2 * 3600);
    expect(after.report).toMatchObject({ ovensOrdered: 2 });
    expect(after.report.bedsOrdered).toBeGreaterThan(0);
    expect(after.orders!.length).toBeGreaterThanOrEqual(3);
    // The builders the steward took on built both, and the beds were tilled and marked to sow.
    expect(after.ovens?.map((o) => o.anchor).sort()).toEqual([MILL, BAKERY].sort());
    const fields = [...after.zones].filter(isField);
    expect(fields.length).toBe(after.report.bedsOrdered);
    expect(fields.some((z) => z === FIELD_TO_SOW || z === FIELD_SOWN)).toBe(true);
  });
});
