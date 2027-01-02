import { describe, expect, it } from 'vitest';
import { feedFrom, founders, GRACE } from '../src/folk';
import { reachAt, REACH_CELLS, SAPLINGS_MARK } from '../src/gather';
import { noGrove } from '../src/grove';
import { COAL, FLOUR, IRON_ORE, LOG, noItems, OAK_SAPLING, SEED, STONE, WHEAT } from '../src/items';
import { type City, type CityOrder, cityOrders } from '../src/mayor';
import { type Away, catchUp, type CaughtUp } from '../src/offline';
import { type Estate, type Leaders, type Order, pilesUp } from '../src/orders';
import { noCrops } from '../src/crops';
import { Town, type TownData } from '../src/people';
import { CITY_PLACE, dayAt, decodePlansOf, LIMITED, noTally, sparedFrom } from '../src/plans';
import { BOSS_NAMED, DeedBook, deedsOf, LOOSE } from '../src/deeds';
import { FULL_CREW } from '../src/market';
import { cellSpared, decodeSpared, encodeSpared, spareMore } from '../src/spare';
import { cellAt, cellIndex } from '../src/routes';
import { isStreet } from '../src/streets';
import { NO_STORES, type StoreData } from '../src/stores';
import { applyWork, FIELD_TILLED, type FreeWork, layoutOf, RESIDENTIAL, WAREHOUSE, workAnchor, ZONE_CELLS, type ZoneGrid } from '../src/zones';

// The town hall's steward running the city itself: what they have built, in what order, and that people live by it.

const hall = { key: '27_13', col: 1000, row: 500 };
const T0 = 1_800_000_000;
const at = (dc: number, dr: number) => cellIndex(dc, dr);
const DOOR = at(0, 2);

/** Woods in the west, boulders in the east, wild wheat in between; with `sea`, water in the far east. */
function land(sea = false) {
  const trees = new Uint8Array(REACH_CELLS);
  const rocks = new Uint8Array(REACH_CELLS);
  const wild = new Uint8Array(REACH_CELLS);
  const water = new Uint8Array(ZONE_CELLS);
  for (let g = 0; g < REACH_CELLS; g++) {
    const [x, y] = reachAt(g);
    if (sea && x > 9) {
      if (g < ZONE_CELLS) water[g] = 1;
    } else if (Math.max(Math.abs(x), Math.abs(y)) <= 2) continue;
    else if (x < -7) trees[g] = 1 + (Math.abs(x * 3 + y) % 4);
    else if ((x * 7 + y * 13) % 17 === 0) rocks[g] = 2;
    else if ((x * 5 + y * 3) % 7 === 0) wild[g] = 3;
  }
  return { trees, rocks, wild, water };
}

const town = (...works: [FreeWork, number, number][]): ZoneGrid => {
  let zones: ZoneGrid = new Uint8Array(ZONE_CELLS);
  for (const [kind, dc, dr] of works) {
    zones = applyWork(zones, hall, hall.col + dc, hall.row + dr, 2, 2, 2, () => 1, kind)!;
    zones[at(dc, dr)] = workAnchor(kind, true, 2);
  }
  return zones;
};
const KITCHEN: [FreeWork, number, number][] = [['farm', 5, -9], ['mill', 5, 4], ['bakery', -4, 4]];
/** A sawmill, as its first is ordered before anything else that can wait. */
const SAW: [FreeWork, number, number] = ['sawmill', -9, -9];
const OVENS = new Map([[at(5, 4), 'p7000'], [at(-4, 4), 'p7000']]);

const { trees, rocks, wild, water } = land();
const estate = (more: Partial<Estate> = {}): Estate => {
  const zones = more.zones ?? town();
  return { zones, layout: layoutOf(zones), ties: null, ovens: null, doomed: null, crops: noCrops(), people: 4, nights: true, have: [], sow: 0, fishers: () => 0, pens: () => [], ...more };
};
const leaders: Leaders = { led: () => true, plan: () => undefined, day: 0, tasks: new Map(), clear: (i) => (rocks[i] ? -1 : trees[i]), doors: new Set() };
const city = (more: Partial<City> = {}): City => ({
  fed: 0, hungry: 0, people: 4, room: 0, storeys: null, sites: [], fuel: 0, door: DOOR, reach: () => true, water: (i) => !!water[i], trees: (g) => trees[g], rocks: (g) => rocks[g], saplings: () => 0, planted: 0, wild: (g) => (wild[g] ? SEED : 0),
  marks: null, stores: new Uint8Array(ZONE_CELLS), stored: 0, held: () => 0, binds: null, inStore: () => 0, quotas: () => false, owns: () => false, looks: null, can: { port: true, storeys: true, herds: true }, wilds: () => [], surveys: null, trade: null, under: () => 4, spared: () => false, jobless: 0, children: 0, ...more,
});
const kinds = (orders: CityOrder[]) => orders.map((o) => o.what);

describe('the steward of a city', () => {
  it('sees to food first: a farm and a bakery, a warehouse, and what they are built of', () => {
    const orders = cityOrders(estate(), leaders, city());
    expect(kinds(orders)).toEqual(['farm', 'bakery', 'store', 'gather']);
    const marks = orders.at(-1)!.marks!;
    expect(marks.some(([, kind]) => kind === LOG) && marks.some(([, kind]) => kind === STONE)).toBe(true);
    // Each on open land of its own, whole.
    const cells = orders.flatMap((o) => o.edits.map((e) => e.index));
    expect(new Set(cells).size).toBe(cells.length);
    expect(cells.length).toBe(12);
    for (const i of cells) expect(rocks[i]).toBe(0);
  });

  it('fishes where there is water', () => {
    const sea = land(true);
    const orders = cityOrders(estate(), leaders, city({ water: (i) => !!sea.water[i], reach: (g) => g >= ZONE_CELLS || !sea.water[g] }));
    expect(kinds(orders).slice(0, 2)).toEqual(['port', 'bakery']);
    for (const { index } of orders[0].edits) expect(sea.water[index]).toBe(1);
  });

  it('puts up homes once there is something to eat, not while people go hungry', () => {
    const e = estate({ zones: town(...KITCHEN), ovens: OVENS });
    expect(kinds(cityOrders(e, leaders, city({ fed: 0 })))).not.toContain('home');
    const fed = cityOrders(e, leaders, city({ fed: 2 }));
    const home = fed.find((o) => o.what === 'home')!;
    expect(home.edits.map((x) => x.to)).toEqual(Array(4).fill(RESIDENTIAL));
    // Nor more of them than there are beds to feed: here nothing is sown.
    expect(kinds(cityOrders(e, leaders, city({ fed: 1, people: 20, room: 16 })))).not.toContain('home');
  });

  it('gives the founders one home before the first bread, with logs to spare', () => {
    const have: number[] = [];
    have[LOG] = 12;
    const homes = (more: Partial<Estate>, now: Partial<City> = {}) => cityOrders(estate({ zones: town(...KITCHEN), ovens: OVENS, have, ...more }), leaders, city({ fed: 0, people: 5, ...now })).filter((o) => o.what === 'home').length;
    expect(homes({})).toBe(1);
    // Not before the bakery, nor of logs that building sites wait for, nor a second one.
    expect(homes({ zones: town() })).toBe(0);
    expect(homes({}, { sites: [[LOG, 10]] })).toBe(0);
    expect(homes({}, { room: 4 })).toBe(0);
  });

  it('has a wood planted where there is none near, or the ovens would go cold', () => {
    const e = (have: number[] = []) => estate({ zones: town(...KITCHEN), ovens: OVENS, have });
    const saw = (have: number[], tree: (g: number) => number) => cityOrders(e(have), { ...leaders, clear: (i) => (rocks[i] ? -1 : tree(i)) }, city({ fed: 1, trees: tree })).find((o) => o.what === 'sawmill');
    const few = (g: number) => (trees[g] && reachAt(g)[1] === 9 ? 1 : 0);
    // A few trees give saplings enough to start with, and so do saplings in store.
    const lone = saw([], few)!;
    expect(lone.ties!.length).toBeGreaterThanOrEqual(24);
    const stock: number[] = [];
    stock[OAK_SAPLING] = 3;
    expect(saw(stock, () => 0)).toBeDefined();
    // Nothing to plant: no use for one.
    expect(saw([], () => 0)).toBeUndefined();
    // By a wood where there is one.
    expect(saw([], (g) => trees[g])!.ties!.reduce((n, [g]) => n + trees[g], 0)).toBeGreaterThanOrEqual(12);
  });

  it('plants on what land is left round a city built up, but not where the player erased or on streets', () => {
    const zones = town(...KITCHEN, ['sawmill', -9, -9]);
    const mill = at(-9, -9);
    // Warehouses all over, but for a strip too narrow for another sawmill.
    const strip = Array.from({ length: 20 }, (_, k) => at(k - 10, 11));
    for (let i = 0; i < ZONE_CELLS; i++) if (!zones[i] && !strip.includes(i)) zones[i] = WAREHOUSE;
    const have: number[] = [];
    have[OAK_SAPLING] = 3;
    const e = estate({ zones, ovens: OVENS, have, people: 60, ties: new Map([[at(-9, -11), mill]]) });
    const gone = strip.find((i) => !isStreet(i))!;
    const wider = (more: Partial<City> = {}) => cityOrders(e, { ...leaders, clear: () => 0 }, city({ people: 60, trees: () => 0, stores: new Uint8Array(ZONE_CELLS), spared: (i) => i === gone, ...more })).filter((o) => o.what === 'zone').flatMap((o) => o.ties ?? []);
    const cells = wider();
    expect(cells.length).toBeGreaterThan(0);
    for (const [i, anchor] of cells) {
      expect(anchor).toBe(mill);
      expect(strip).toContain(i);
      expect(isStreet(i)).toBe(false);
      expect(i).not.toBe(gone);
    }
    // The player's own is left as it is while the ovens have enough to burn.
    have[COAL] = 60;
    expect(wider()).toEqual([]);
  });

  it('has mills enough for what the beds grow before homes take the land', () => {
    const beds = (n: number) => {
      const zones = town(...KITCHEN, SAW);
      const ties = new Map<number, number>();
      for (let i = 0; ties.size < n; i++) if (!zones[i] && reachAt(i)[0] > 3) ties.set(i, at(5, -9)) && (zones[i] = FIELD_TILLED);
      return estate({ zones, ovens: OVENS, people: 100, ties });
    };
    const mills = (n: number) => kinds(cityOrders(beds(n), leaders, city({ people: 100, room: 300, fed: 2 }))).filter((k) => k === 'mill').length;
    expect(mills(5)).toBe(0);
    expect(mills(60)).toBe(1);
  });

  it('digs for stone where none is left above the ground and its mine gives none, homeless people or not', () => {
    const iron = at(9, 4);
    const ore = (i: number) => (layoutOf(town(['mine', 9, 4])).at[i] >= 0 ? IRON_ORE : STONE);
    const e = (have: number[] = []) => estate({ zones: town(...KITCHEN, ['mine', 9, 4], SAW), ovens: OVENS, people: 60, have });
    const surveys = new Map([[at(8, 8), true], [at(-8, 8), true]]);
    const mines = (more: Partial<City> = {}, have: number[] = []) => cityOrders(e(have), leaders, city({ people: 60, room: 40, rocks: () => 0, under: ore, surveys, sites: [[STONE, 2]], can: { port: true, storeys: true, herds: true, mines: true }, ...more })).filter((o) => o.what === 'mine');
    const [one] = mines();
    expect(one.edits.every(({ index }) => index !== iron && ore(index) === STONE)).toBe(true);
    // Not with stone in store, or lying about, or a mine that gives it.
    const have: number[] = [];
    have[STONE] = 1;
    expect(mines({}, have)).toEqual([]);
    expect(mines({ rocks: (g) => rocks[g] })).toEqual([]);
    expect(mines({ under: () => STONE })).toEqual([]);
    expect(mines({ sites: [] })).toEqual([]);
  });

  it('takes saplings before it fells, where trees are few, and plants in step with the people', () => {
    const few = (g: number) => (trees[g] && reachAt(g)[1] === 9 ? 1 : 0);
    const cut = { ...leaders, clear: (i: number) => (rocks[i] ? -1 : few(i)) };
    const marks = (saplings: City['saplings']) => new Map(cityOrders(estate(), cut, city({ trees: few, saplings })).flatMap((o) => o.marks ?? []));
    const first = [...marks((g) => 3 * few(g))].filter(([g]) => few(g));
    expect(first.length).toBeGreaterThan(0);
    expect(first.every(([, kind]) => kind === SAPLINGS_MARK)).toBe(true);
    // Those bare already are felled.
    expect([...marks(() => 0)].filter(([g]) => few(g)).every(([, kind]) => kind === LOG)).toBe(true);
    // One sawmill with a small wood will not do for a hundred people.
    const zones = town(...KITCHEN, ['sawmill', -6, -4]);
    const ties = new Map(Array.from({ length: 30 }, (_, k) => [at(-10 + (k % 6), -12 + Math.floor(k / 6)), at(-6, -4)]));
    const have: number[] = [];
    have[OAK_SAPLING] = 20;
    const more = (people: number) => kinds(cityOrders(estate({ zones, ties, ovens: OVENS, people, have }), cut, city({ fed: 1, people, room: people, trees: () => 0, planted: 30 })));
    expect(more(100)).toContain('sawmill');
    expect(kinds(cityOrders(estate({ zones, ties, ovens: OVENS, people: 20, have }), leaders, city({ fed: 1, people: 20, room: 20, trees: (g) => trees[g] })))).not.toContain('sawmill');
  });

  it('puts a boss in charge where many work, but not again where the player sent one away', () => {
    const zones = town(...KITCHEN);
    const bosses = (over: Partial<City> = {}, crew = 3, plan: Leaders['plan'] = () => undefined) =>
      cityOrders(estate({ zones, ovens: OVENS, people: 20, fishers: () => crew }), { ...leaders, plan }, city({ fed: 2, people: 20, room: 20, can: { port: true, storeys: true, herds: true, bosses: true }, ...over })).flatMap((o) => (o.boss === undefined ? [] : [o.boss]));
    expect(bosses().sort()).toEqual(KITCHEN.map(([, x, y]) => at(x, y)).sort());
    expect(bosses({}, 1)).toEqual([]);
    expect(bosses({ owns: (what) => what === BOSS_NAMED })).toEqual([]);
    expect(bosses({}, 3, () => ({ week: false, max: new Map(), boss: LIMITED }))).toEqual([]);
    expect(bosses({ can: { port: true, storeys: true, herds: true } })).toEqual([]);
  });

  it('takes more land with an office of the border, once no lot is left and there are people for it', () => {
    // The corner of every lot by the streets is not to be built on: room is left only in the middles of the blocks.
    const full = (i: number) => {
      const [x, y] = cellAt(i);
      return !isStreet(i) && (isStreet(at(x - 1, y)) || isStreet(at(x + 1, y))) && (isStreet(at(x, y - 1)) || isStreet(at(x, y + 1)));
    };
    const e = estate({ zones: town(...KITCHEN, SAW), ovens: OVENS, people: 40 });
    const grown = (more: Partial<City> = {}, led = e) => cityOrders(led, leaders, city({ fed: 2, people: 40, room: 40, can: { port: false, storeys: true, herds: true, district: true }, outer: (i) => cellAt(i)[0] > 0, spared: full, ...more })).filter((o) => o.what === 'district');
    const [office, ...others] = grown();
    expect(others).toEqual([]);
    // At the side where there is land to take.
    expect(cellAt(office.edits[0].index)[0]).toBeGreaterThan(8);
    // Not where the server keeps none, where there is none to take, with few people, or while lots are left.
    expect(grown({ can: { port: true, storeys: true, herds: true } })).toEqual([]);
    expect(grown({ outer: () => false })).toEqual([]);
    expect(grown({ people: 10 })).toEqual([]);
    expect(grown({ spared: () => false })).toEqual([]);
  });

  it('goes on after the player took something off the map, but leaves that place alone', () => {
    const home = (spared: City['spared']) => cityOrders(estate(), leaders, city({ fed: 1, spared })).flatMap((o) => o.edits.map((x) => x.index));
    const free = home(() => false);
    const off = new Set(free);
    const other = home((g) => off.has(g));
    expect(free.length).toBeGreaterThan(0);
    expect(other.length).toBeGreaterThan(0);
    expect(other.filter((i) => off.has(i))).toEqual([]);
    const marks = (spared: City['spared']) => cityOrders(estate(), leaders, city({ fed: 1, spared })).flatMap((o) => (o.marks ?? []).map(([g]) => g));
    const first = new Set(marks(() => false));
    expect(first.size).toBeGreaterThan(0);
    expect(marks((g) => first.has(g)).filter((g) => first.has(g))).toEqual([]);
    expect(decodePlansOf({ [`a${CITY_PLACE}`]: 'd.98-42' }).size).toBe(0);
  });

  it('has a workplace more put up for those without work', () => {
    const zones = town(...KITCHEN, ['sawmill', -6, -4]);
    const more = (jobless: number, crew = FULL_CREW) => kinds(cityOrders(estate({ zones, ovens: OVENS, people: 60, fishers: () => crew }), leaders, city({ fed: 2, people: 60, room: 60, jobless })));
    expect(more(30)).toContain('sawmill');
    expect(more(0)).not.toContain('sawmill');
    // One more of a kind only where those there are have work every day.
    expect(more(30, 0)).not.toContain('sawmill');
  });

  it('gets one more warehouse, with a number of its own, when the first is full', () => {
    const zones = town(...KITCHEN);
    const stores = new Uint8Array(ZONE_CELLS);
    for (const [x, y] of [[6, 0], [7, 0], [6, 1], [7, 1]]) {
      zones[at(x, y)] = WAREHOUSE;
      stores[at(x, y)] = 1;
    }
    const more = (stored: number) => cityOrders(estate({ zones, ovens: OVENS }), leaders, city({ fed: 1, room: 4, stores, stored, owns: (what) => what === LOOSE })).find((o) => o.what === 'store');
    expect(more(20)).toBeUndefined();
    expect(more(100)!.store).toBe(2);
    // One kept for trade is no room for the rest, however empty.
    for (const [x, y] of [[-6, 0], [-5, 0], [-6, 1], [-5, 1]]) {
      zones[at(x, y)] = WAREHOUSE;
      stores[at(x, y)] = 2;
    }
    const trading = (trade: City['trade']) => cityOrders(estate({ zones, ovens: OVENS }), leaders, city({ fed: 1, room: 4, stores, stored: 100, trade, owns: (what) => what === LOOSE })).find((o) => o.what === 'store');
    expect(trading(null)).toBeUndefined();
    expect(trading(new Map([[2, []]]))!.store).toBe(3);
  });

  it('has more millstones made when sheaves pile up and there is no bread', () => {
    const have: number[] = [];
    have[WHEAT] = 60;
    const e = estate({ zones: town(...KITCHEN), ovens: OVENS, people: 100, have });
    expect(pilesUp(e, 'mill')).toBe(true);
    const ground = [...have];
    ground[FLOUR] = 60;
    expect(pilesUp({ ...e, have: ground }, 'mill')).toBe(false);
    // Flour with nothing to burn is not for want of ovens.
    expect(pilesUp({ ...e, have: ground }, 'bakery')).toBe(false);
    ground[LOG] = 5;
    expect(pilesUp({ ...e, have: ground }, 'bakery')).toBe(true);
  });
});

const away = (sea: boolean, more: Partial<Away> = {}): Away => {
  const l = land(sea);
  const folk = founders(T0);
  feedFrom(folk, null, T0 + GRACE);
  return {
    zones: new Uint8Array(ZONE_CELLS), felled: null, items: noItems(), staff: null, jobs: { steward: 1 }, people: 4, seed: 1, flat: (i) => i < ZONE_CELLS && !l.water[i], door: DOOR, mixed: true, start: T0, folk, key: hall.key, ruins: true,
    stores: { ids: new Uint8Array(ZONE_CELLS), quotas: new Map(), fields: new Map(), storeys: new Map(), ovens: new Map() }, plans: { col: hall.col, plans: [], made: noTally(), deeds: [] }, grown: l.trees, rocks: l.rocks, mined: null, wild: l.wild, potato: new Uint8Array(REACH_CELLS),
    reach: Uint8Array.from({ length: REACH_CELLS }, (_, g) => (g < ZONE_CELLS && l.water[g] ? 0 : 1)), night: { col: hall.col, from: T0 + 7200 }, gather: null, looks: null, orders: true, city: { can: { port: true, storeys: true, herds: false }, water: l.water }, ...more,
  };
};

describe('a new country left to its steward', () => {
  it.each([['inland', false], ['by the sea', true]])('feeds and houses itself for two days, %s', (_, sea) => {
    const { report, agents, zones, fell, orders } = catchUp(away(sea), 48 * 3600);
    expect([fell ?? null, report.diedHunger]).toEqual([null, 0]);
    expect(agents.length).toBeGreaterThan(20);
    expect(report.homesBuilt).toBeGreaterThan(5);
    expect(report.ate).toBeGreaterThan(50);
    const there = new Set(layoutOf(zones).buildings.filter((b) => !b.planned).map((b) => b.kind));
    for (const kind of ['farm', 'mill', 'bakery', 'sawmill', 'home', ...(sea ? ['port'] : [])]) expect(there).toContain(kind);
    // Chains: warehouses to put things in, for what the farm gives and for what is made of it, and mills and bakeries that fetch from there.
    const last = (tie: 'bind' | 'input') => new Map((orders ?? []).flatMap((o) => (o.kind === 'city' && o[tie] ? [o[tie]] : [])));
    const all = layoutOf(zones).buildings.filter((b) => !b.planned);
    const tied = (tie: 'bind' | 'input', ...of: string[]) => all.filter((b) => of.includes(b.kind) && last(tie).get(b.anchor)?.length).length;
    expect(tied('bind', 'farm', 'mill', 'bakery', 'sawmill')).toBeGreaterThan(all.filter((b) => ['farm', 'mill', 'bakery', 'sawmill'].includes(b.kind)).length / 2);
    // (Tied anew as more warehouses and mills go up, they may be between two ties at any one moment.)
    const fetched = new Set((orders ?? []).flatMap((o) => (o.kind === 'city' && o.input?.[1].length ? [o.input[0]] : [])));
    for (const kind of ['mill', 'bakery']) expect(all.filter((b) => b.kind === kind && fetched.has(b.anchor)).length).toBeGreaterThan(0);
  }, 60_000);

  it('lives on where hardly a tree grows', () => {
    const start = away(false);
    let left = 24;
    const grown = start.grown.map((n) => (n && left > 0 ? (left--, 1) : 0));
    const { report, fell, agents } = catchUp({ ...start, grown, grove: noGrove(), dug: new Uint8Array(REACH_CELLS), saplings: true }, 48 * 3600);
    expect([fell ?? null, report.diedHunger]).toEqual([null, 0]);
    expect(agents.length).toBeGreaterThan(20);
    expect(report.saplingsPlanted).toBeGreaterThan(24);
  }, 60_000);

  it('has bosses put in charge, whom the log tells of', () => {
    const { report, orders, deeds } = catchUp(away(false, { city: { can: { port: true, storeys: true, herds: false, bosses: true }, water: land().water }, plans: { col: hall.col, plans: [], made: noTally(), deeds: [] } as Away['plans'] }), 20 * 3600);
    const named = (orders ?? []).flatMap((o) => (o.kind === 'city' && o.boss !== undefined ? [o.boss] : []));
    expect(named.length).toBeGreaterThan(1);
    expect(new Set(named).size).toBe(named.length);
    expect(report.cityOrdered.boss).toBe(named.length);
    const book = deeds!.kept;
    expect(deedsOf(book).filter((d) => d.ordered?.what === BOSS_NAMED).length).toBe(named.length);
    expect(named.every((anchor) => new DeedBook(book).owns(BOSS_NAMED, anchor))).toBe(true);
  }, 60_000);

  it('has nothing marked without one, or where the server does not keep it', () => {
    expect(catchUp(away(false, { jobs: {} }), 6 * 3600).report.cityOrdered).toEqual({});
    expect(catchUp(away(false, { city: undefined }), 6 * 3600).report.cityOrdered).toEqual({});
  });
});

describe('a watched city', () => {
  const run = (more: Partial<TownData>, hungry = false) => {
    const got: Order[] = [];
    const folk = founders(T0 - 4000);
    feedFrom(folk, null, T0 - 4000);
    folk.fed = folk.fed!.map(() => (hungry ? T0 - 600 : T0 + 3600));
    const data: TownData = {
      zones: town(), jobs: { steward: 1 }, founded: (T0 - 4000) * 1000, folk, meals: { first: folk.first, fed: folk.fed! } as TownData['meals'], staff: null, items: noItems(), mixed: true,
      stores: { ...NO_STORES } as StoreData, plans: { plans: new Map(), made: null }, orders: true, city: { port: true, storeys: true, herds: false }, ...more,
    };
    const t = new Town(hall, true, () => 1, () => {}, undefined, { onOrder: (orders) => void got.push(...orders) });
    t.sync(data, 0);
    for (let k = 0; k < 100; k++) t.advance(T0 * 1000 + k * 200);
    return got.flatMap((o) => (o.kind === 'city' ? [o.what] : []));
  };
  it('has its steward mark the same', () => {
    expect(run({}).slice(0, 2)).toEqual(['farm', 'bakery']);
    // Where nothing was ever built the server keeps no zones.
    expect(run({ zones: null }).slice(0, 2)).toEqual(['farm', 'bakery']);
  });
  it('is built by its steward while the page was closed too, though nobody is there as it opens', () => {
    const folk = founders(T0 - 7200);
    feedFrom(folk, null, T0 - 7200 + GRACE);
    const data: TownData = {
      zones: null, jobs: { steward: 1 }, founded: (T0 - 7200) * 1000, clock: (T0 - 7200) * 1000, folk, meals: { first: folk.first, fed: folk.fed! } as TownData['meals'], staff: null, items: null, mixed: true,
      stores: { ...NO_STORES } as StoreData, plans: { plans: new Map(), made: null }, orders: true, city: { port: true, storeys: true, herds: false },
    };
    let after: CaughtUp | null = null;
    const t = new Town(hall, true, () => 1, () => {}, undefined, { onCatchUp: (done) => void (after = done), lastLive: () => null });
    // The country's data comes in only after the first steps.
    t.sync({ ...data, ready: false }, 0);
    t.advance(T0 * 1000);
    t.sync({ ...data, ready: true }, 0);
    t.advance(T0 * 1000 + 100);
    expect(after!.report.cityOrdered).toMatchObject({ farm: 1, bakery: 1 });
  });
  it('is left alone without a steward, where the server does not keep it', () => {
    expect(run({ jobs: {} })).toEqual([]);
    expect(run({ city: null })).toEqual([]);
  });
  it('is built on after the player took something off the map', () => {
    const day = dayAt(hall.col, T0);
    const all = Array.from({ length: ZONE_CELLS }, (_, i) => i);
    expect(run({ plans: { plans: new Map(), spared: spareMore(null, [5, 6], day), made: null } }).slice(0, 2)).toEqual(['farm', 'bakery']);
    expect(run({ plans: { plans: new Map(), spared: new Map(all.map((i) => [i, sparedFrom(day)])), made: null } }).filter((what) => what !== 'gather' && what !== 'road')).toEqual([]);
  });
});

describe('places the player took something off', () => {
  it('are kept in the form the server takes, until the end of the next day', () => {
    const cells = spareMore(spareMore(null, [1, 2, 10_123], 7), Array.from({ length: 60 }, (_, k) => 200 + k), 8);
    const texts = encodeSpared(cells);
    for (const text of texts.values()) if (text) expect(text.length <= 200 && /^[dw]([.][0-9]{1,2}-[0-9]{1,4})*$/.test(text)).toBe(true);
    const stored = Object.fromEntries([...texts].flatMap(([place, text]) => (text ? [[`a${place}`, text]] : [])));
    expect(new Map([...decodeSpared(stored)].sort((a, b) => a[0] - b[0]))).toEqual(new Map([...cells].sort((a, b) => a[0] - b[0])));
    expect(decodePlansOf(stored).size).toBe(0);
    expect([cellSpared(cells, 10_123, 7), cellSpared(cells, 10_123, 8), cellSpared(cells, 10_123, 9), cellSpared(cells, 3, 8)]).toEqual([true, true, false, false]);
    // Those of days gone by are forgotten.
    expect([...spareMore(cells, [3], 10).keys()]).toEqual([3]);
    // Never more than there is room for.
    expect([...encodeSpared(spareMore(null, Array.from({ length: 1000 }, (_, k) => k), 7)).values()].every((text) => text !== null)).toBe(true);
  });
});
