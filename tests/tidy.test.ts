import { describe, expect, it } from 'vitest';
import { noCrops } from '../src/crops';
import { BAKERY, BARRACKS, BOUND, BOUND_IN, COMMANDER, DeedBook, deedsOf, HOME, isDeedPlace, LOOSE, MARKET, MILL, MOVED, type Standing, STEWARD_DID, STORE, UNBOUND } from '../src/deeds';
import { reachAt, REACH_CELLS, UNBUILD } from '../src/gather';
import { BREAD, COAL, IRON_ORE, STONE, WHEAT } from '../src/items';
import { type City, type CityOrder, cityOrders } from '../src/mayor';
import type { Estate, Leaders } from '../src/orders';
import { decodePlansOf, type Plan } from '../src/plans';
import { cellIndex } from '../src/routes';
import { setInputBindsInMap, setOutBindsInMap } from '../src/stores';
import { blockOf, isLot, LOTS } from '../src/streets';
import { WATER } from '../src/underground';
import { footprint, gapTo, HOME_BIG, HOME_PART, layoutOf, RESIDENTIAL, ROAD, WAREHOUSE, workAnchor, WORK_PART_N, WORK_PART_W, ZONE_CELLS, type FreeWork, type ZoneGrid } from '../src/zones';

// The steward moves what they put up askew to its place in the plan, never what is the player's, and ties workplaces to warehouses.

const at = (dc: number, dr: number) => cellIndex(dc, dr);
const T0 = 1_800_000_000;
const four = (dc: number, dr: number) => footprint(at(dc, dr), 2, 2)!;
const work = (z: ZoneGrid, kind: FreeWork, dc: number, dr: number) => four(dc, dr).forEach((i, k) => (z[i] = !k ? workAnchor(kind, true, 2) : k < 2 ? WORK_PART_W : WORK_PART_N));
const home = (z: ZoneGrid, dc: number, dr: number) => four(dc, dr).forEach((i, k) => (z[i] = k ? HOME_PART : HOME_BIG));

/** A pier, a farm, a mill and a bakery in their places. */
function city0(): ZoneGrid {
  const zones: ZoneGrid = new Uint8Array(ZONE_CELLS);
  work(zones, 'port', 14, 1);
  work(zones, 'farm', 9, -5);
  work(zones, 'mill', 9, 4);
  work(zones, 'bakery', 4, 4);
  return zones;
}
/** That, a warehouse beside the bakery, plus whatever `more` puts up. */
function city(more: (z: ZoneGrid, stores: Uint8Array) => void, own: readonly string[], over: Partial<City> = {}, plans = new Map<number, Plan>()): CityOrder[] {
  const zones = city0();
  const stores = new Uint8Array(ZONE_CELLS);
  for (const i of four(6, 4)) [zones[i], stores[i]] = [WAREHOUSE, 1];
  more(zones, stores);
  const have: number[] = [];
  have[BREAD] = 1000;
  have[WHEAT] = 1000;
  const e: Estate = { zones, layout: layoutOf(zones), ties: null, ovens: new Map([[at(4, 4), 'p7000'], [at(9, 4), 'p7000']]), doomed: null, crops: noCrops(), people: 4, nights: true, have, sow: 0, fishers: () => 9, pens: () => [] };
  const l: Leaders = { led: () => true, plan: (a) => plans.get(a), day: 0, tasks: new Map(), clear: () => 0, doors: new Set(), planned: true };
  return cityOrders(e, l, {
    fed: 5, hungry: 0, people: 4, room: 4, storeys: null, sites: [], fuel: 0, door: at(0, 2), reach: (g) => Math.max(...reachAt(g).map(Math.abs)) > 1 && g < REACH_CELLS, water: () => false, trees: () => 0, rocks: () => 0, saplings: () => 0, planted: 0, wild: () => 0,
    marks: null, stores, stored: 0, held: () => 0, binds: null, inStore: () => 0, quotas: () => false, owns: (what, i) => own.includes(`${what}/${i}`), looks: null, can: { port: false, storeys: true, herds: false }, wilds: () => [], surveys: null, trade: null, under: () => 4, spared: () => false, jobless: 0, children: 0, ...over,
  });
}
/** A city with nothing else to do at the moment has this many homes too many. */
const moves = (orders: CityOrder[]) => orders.filter((o) => o.what === 'move');
const busy = { people: 0, room: 100 };

describe('homes for more people', () => {
  const homes = (room: number, storeys: City['storeys'] = null) => city((z) => (home(z, -5, 4), home(z, -5, 6)), [], { people: room + 4, room, storeys, planted: 200 }).filter((o) => o.what === 'home' || o.what === 'storey');
  it('go up before more land is taken, once there are a few', () => {
    expect(homes(8).map((o) => o.what)).toEqual(['home']);
    expect(homes(24).map((o) => o.storey)).toEqual([at(-5, 4)]);
    // Of three storeys all: another lot.
    expect(homes(24, new Map([[at(-5, 4), '33'], [at(-5, 6), '33']])).map((o) => o.what)).toEqual(['home']);
  });
  it('wait until there is enough to burn in the ovens', () => {
    const more = (planted: number) => city(() => {}, [], { people: 28, room: 24, planted }).filter((o) => o.what === 'home').length;
    expect([more(0), more(200)]).toEqual([0, 1]);
  });
});

describe('a building askew', () => {
  const askew = (z: ZoneGrid) => home(z, -5, -6);
  it('is moved by the steward who put it up: its plot first, then it is pulled down', () => {
    const [move] = moves(city(askew, [`${HOME}/${at(-5, -6)}`], busy));
    expect(move.marks).toEqual(four(-5, -6).map((i) => [i, UNBUILD]));
    expect(move.edits.every((x) => x.from === 0 && x.to === RESIDENTIAL) && isLot(move.edits.map((x) => x.index))).toBe(true);
  });
  it('stays where the player put it, or while people go hungry', () => {
    expect(moves(city(askew, [], busy))).toEqual([]);
    expect(moves(city(askew, [`${HOME}/${at(-5, -6)}`], { ...busy, hungry: 1 }))).toEqual([]);
    expect(moves(city(askew, [`${HOME}/${at(-5, -6)}`], { ...busy, fed: 0.9 }))).toEqual([]);
  });
  it('stays if it stands in its place, whoever built it', () => {
    expect(moves(city((z) => home(z, -5, -5), [`${HOME}/${at(-5, -5)}`], busy))).toEqual([]);
  });
  it('is a mill or a bakery only once another stands, and not one the player set something for', () => {
    const own = [`${BAKERY}/${at(-5, 6)}`, `${MILL}/${at(-5, 6)}`];
    const more = (z: ZoneGrid) => work(z, 'bakery', -5, 5);
    const mine = [`${BAKERY}/${at(-5, 5)}`, ...own];
    expect(moves(city(more, mine, busy))[0]?.marks?.map(([i]) => i)).toEqual(four(-5, 5));
    expect(moves(city(more, mine, busy, new Map([[at(-5, 5), { week: false, max: new Map([[BREAD, 5]]) }]])))).toEqual([]);
  });
  it('is not pulled down while there is no lot for the next one, which would stand askew again', () => {
    const own = [`${BAKERY}/${at(-5, 5)}`];
    const full = (z: ZoneGrid) => {
      work(z, 'bakery', -5, 5);
      for (const l of LOTS) for (const i of l.cells) if (!z[i]) z[i] = ROAD;
    };
    expect(moves(city((z) => work(z, 'bakery', -5, 5), own, busy))).toHaveLength(1);
    expect(moves(city(full, own, busy))).toEqual([]);
  });
  it('is a warehouse only while the rest hold what there is', () => {
    const more = (z: ZoneGrid, s: Uint8Array) => four(-5, 5).forEach((i) => ([z[i], s[i]] = [WAREHOUSE, 2]));
    const own = [`${STORE}/${at(-5, 5)}`];
    expect(moves(city(more, own, busy))[0]?.edits).toEqual(four(-5, 5).map((index) => ({ index, from: WAREHOUSE, to: 0 })));
    expect(moves(city(more, own, { ...busy, stored: 100 }))).toEqual([]);
  });
});

describe('chains', () => {
  /** Two warehouses more, far from everything: room for what belongs to no chain. */
  const stores = (z: ZoneGrid, s: Uint8Array) => {
    for (const [id, x, y] of [[2, -12, -7], [3, -12, 6]]) for (const i of four(x, y)) [z[i], s[i]] = [WAREHOUSE, id];
  };
  const [MILL_AT, BAKERY_AT, FARM_AT] = [at(9, 4), at(4, 4), at(9, -5)];
  const binds = (orders: CityOrder[]) => orders.flatMap((o) => (o.bind ? [o.bind] : []));
  const inputs = (orders: CityOrder[]) => orders.flatMap((o) => (o.input ? [o.input] : []));
  const marked = (orders: CityOrder[]) => orders.filter((o) => o.what === 'store');
  const own = [`${STORE}/${at(6, 4)}`];
  const tied = (...them: [number, number][]) => ({ binds: new Map(them), own: [...own, ...them.map(([i]) => `${BOUND}/${i}`)] });
  /** All of the city's land taken, but for `free`. */
  const full = (...free: number[]) => (z: ZoneGrid, s: Uint8Array) => {
    stores(z, s);
    for (let i = 0; i < ZONE_CELLS; i++) if (!z[i] && !free.includes(i)) z[i] = ROAD;
  };

  it('go from a bakery to the warehouse beside it, while others are free', () => {
    expect(blockOf(at(4, 4))).toBe(blockOf(at(6, 4)));
    expect(binds(city(stores, own))).toEqual([[BAKERY_AT, [1]]]);
    // The next one shares it.
    const one = tied([BAKERY_AT, 1]);
    expect(binds(city(stores, one.own, one))).toEqual([[MILL_AT, [1]]]);
    // The player's is left to anyone, and so are ties the player took off.
    expect(binds(city(stores, []))).toEqual([]);
    expect(binds(city(stores, [...own, `${LOOSE}/${BAKERY_AT}`]))).toEqual([[MILL_AT, [1]]]);
  });
  it('get a warehouse of their own where there is none near', () => {
    const [near] = marked(city(stores, []));
    expect(near.store).toBe(4);
    const farm = layoutOf(city0()).buildings.find((b) => b.kind === 'farm')!;
    expect(Math.min(...near.edits.map(({ index }) => gapTo(farm, index)))).toBeLessThanOrEqual(5);
    // Not while people go hungry.
    expect(marked(city(stores, [], { hungry: 1 }))).toEqual([]);
  });
  it('get one more warehouse once theirs fills up, and are tied to that too', () => {
    const it = tied([BAKERY_AT, 1], [MILL_AT, 1], [FARM_AT, 1]);
    const first = { ...it, held: (i: number) => (four(6, 4).includes(i) ? 27 : 0) };
    const orders = city(stores, it.own, first);
    expect(marked(orders)).toHaveLength(1);
    expect(binds(orders)).toEqual([]);
    const more = (z: ZoneGrid, s: Uint8Array) => {
      stores(z, s);
      for (const i of four(6, 6)) [z[i], s[i]] = [WAREHOUSE, 4];
    };
    expect(binds(city(more, [...it.own, `${STORE}/${at(6, 6)}`], first))[0][1]).toEqual([1, 4]);
  });
  it('make do with single cells where there is no land for a whole warehouse, making theirs bigger first', () => {
    const it = tied([BAKERY_AT, 1]);
    const first = { ...it, held: (i: number) => (four(6, 4).includes(i) ? 27 : 0) };
    const [beside] = marked(city(full(at(6, 6)), it.own, first));
    expect(beside).toMatchObject({ store: 1, edits: [{ index: at(6, 6), from: 0, to: WAREHOUSE }] });
    const [apart] = marked(city(full(at(3, 7)), it.own, first));
    expect(apart).toMatchObject({ store: 4, edits: [{ index: at(3, 7), from: 0, to: WAREHOUSE }] });
    // Those for everybody else too.
    expect(marked(city(full(at(-10, -7)), [...own, `${STORE}/${at(-12, -7)}`], { held: (i) => (i ? 27 : 0), stored: 324 }))[0]).toMatchObject({ store: 2, edits: [{ index: at(-10, -7) }] });
  });
  it('are untied only where there is no land at all, and never the player’s', () => {
    const it = tied([BAKERY_AT, 1]);
    const filled = { ...it, held: (i: number) => (four(6, 4).includes(i) ? 27 : 0) };
    expect(binds(city(full(), it.own, filled))).toEqual([[BAKERY_AT, []]]);
    expect(binds(city(full(), own, filled)).filter(([i]) => i === BAKERY_AT)).toEqual([]);
  });
  it('take one of the player’s warehouses only without land for another', () => {
    expect(binds(city(full(), []))).toEqual([[MILL_AT, [1]]]);
    expect(binds(city(stores, []))).toEqual([]);
    // Not one with room kept for some kinds.
    expect(binds(city(full(), [], { quotas: (id) => id === 1 }))).toEqual([]);
  });
  it('have mills fetch from where the farm brings its sheaves, and from anywhere once nothing is left there', () => {
    const it = tied([BAKERY_AT, 1], [MILL_AT, 1], [FARM_AT, 1]);
    const wheat = (n: number) => ({ inStore: (id: number, kind: number) => (id === 1 && kind === WHEAT ? n : 0) });
    expect(inputs(city(stores, it.own, { ...it, ...wheat(30) }))).toEqual([[MILL_AT, [1]]]);
    expect(inputs(city(stores, it.own, { ...it, ...wheat(5) }))).toEqual([]);
    const fed = new Map(it.binds);
    setInputBindsInMap(fed, MILL_AT, [{ kind: 'store', id: 1 }], false);
    const mine = [...it.own, `${BOUND_IN}/${MILL_AT}`];
    expect(inputs(city(stores, mine, { binds: fed, ...wheat(1) }))).toEqual([]);
    // (There are sheaves elsewhere: see `have` above.)
    expect(inputs(city(stores, mine, { binds: fed, ...wheat(0) }))).toEqual([[MILL_AT, []]]);
    expect(inputs(city(stores, it.own, { binds: fed, ...wheat(0) }))).toEqual([]);
  });
});

describe('a mine', () => {
  const big = { people: 60, room: 60, can: { port: false, storeys: true, herds: false, mines: true } };
  const wants = (over: Partial<City>) => city(() => {}, [], { ...big, ...over }).filter((o) => o.what === 'mine' || o.what === 'survey');
  const side = cellIndex(-7, 7);
  it('waits for a survey, one at a time', () => {
    const [survey] = wants({});
    expect(survey).toMatchObject({ what: 'survey', edits: [] });
    expect(wants({ surveys: new Map([[survey.survey!, false]]) })).toEqual([]);
    expect(wants({ people: 20 })).toEqual([]);
    expect(wants({ can: { ...big.can, mines: false } })).toEqual([]);
  });
  it('goes up over coal where a survey told of it, on dry ground only', () => {
    const coal = four(-5, 4);
    const under = (i: number) => (coal.includes(i) ? COAL : STONE);
    const [mine] = wants({ surveys: new Map([[side, true]]), under });
    expect(mine.edits.map(({ index }) => index)).toEqual(coal);
    // Water under one corner of it: elsewhere is looked for coal.
    const wet = (i: number) => (i === coal[3] ? WATER : under(i));
    expect(wants({ surveys: new Map([[side, true]]), under: wet })[0].what).toBe('survey');
    // Four surveys and no coal: stone will do, and nothing where it is all water.
    const four4 = new Map([[side, true], [cellIndex(7, 7), true], [cellIndex(-7, -7), true], [cellIndex(7, -7), true]]);
    const dug = wants({ surveys: four4, under: wet })[0];
    expect(dug.what).toBe('mine');
    expect(dug.edits.some(({ index }) => index === coal[3])).toBe(false);
    expect(wants({ surveys: four4, under: () => WATER })).toEqual([]);
  });
  it('is dug for the iron a smithy lacks too, once, and never where there is none', () => {
    const [coal, iron] = [four(-5, 4), four(-5, -5)];
    const under = (i: number) => (coal.includes(i) ? COAL : iron.includes(i) ? IRON_ORE : STONE);
    const all = new Map([[side, true], [cellIndex(7, 7), true], [cellIndex(-7, -7), true], [cellIndex(7, -7), true]]);
    const dug = (works: [FreeWork, number, number][], how = under) =>
      city((zones) => works.forEach(([kind, dc, dr]) => work(zones, kind, dc, dr)), [], { ...big, surveys: all, under: how }).filter((o) => o.what === 'mine' || o.what === 'survey');
    const [mine] = dug([['mine', -5, 4], ['smithy', -10, 4]]);
    expect(mine.edits.map(({ index }) => index)).toEqual(iron);
    expect(dug([['mine', -5, 4]])).toEqual([]);
    expect(dug([['mine', -5, 4], ['mine', -5, -5], ['smithy', -10, 4]])).toEqual([]);
    expect(dug([['mine', -5, 4], ['smithy', -10, 4]], (i) => (coal.includes(i) ? COAL : STONE))).toEqual([]);
  });
});

describe('barracks', () => {
  const big = { people: 60, room: 60, can: { port: false, storeys: true, herds: false, army: true } };
  const wants = (more: (z: ZoneGrid) => void, own: string[], over: Partial<City> = {}, plans = new Map<number, Plan>()) => city(more, own, { ...big, ...over }, plans).filter((o) => o.what === 'barracks' || o.what === 'commander').map((o) => o.what);
  const stands = (z: ZoneGrid) => work(z, 'barracks', -5, 4);
  it('go up once, in a big city', () => {
    expect(wants(() => {}, [])).toEqual(['barracks']);
    expect(wants(() => {}, [], { people: 30 })).toEqual([]);
    expect(wants(stands, [])).toEqual([]);
  });
  it('get a commander once, where they are the steward’s', () => {
    const mine = `${BARRACKS}/${at(-5, 4)}`;
    expect(wants(stands, [mine])).toEqual(['commander']);
    expect(wants(stands, [mine, `${COMMANDER}/${at(-5, 4)}`])).toEqual([]);
    expect(wants(stands, [mine], {}, new Map([[at(-5, 4), { week: false, max: new Map(), boss: 1 }]]))).toEqual([]);
  });
});

describe('a warehouse for trade', () => {
  const big = { people: 60, room: 60, can: { port: false, storeys: true, herds: false, trade: true } };
  const market = (over: Partial<City>, own: string[] = [`${STORE}/${at(6, 4)}`]) => city(() => {}, own, { ...big, ...over }).filter((o) => o.what === 'market');
  it('goes up once there is something to spare', () => {
    const [first] = market({});
    expect(first.edits).toHaveLength(4);
    expect(first.trade![0]).toBe(first.store);
    expect(first.trade![1].map((o) => o.gk)).toEqual([BREAD]);
    expect(market({ people: 20 })).toEqual([]);
    expect(market({ hungry: 1 })).toEqual([]);
  });
  it('is not made again once the player made it an ordinary one', () => {
    const own = [`${STORE}/${at(6, 4)}`, `${MARKET}/${at(6, 4)}`];
    expect(market({}, own)).toEqual([]);
    expect(market({ trade: new Map([[1, []]]) }, own)[0]).toMatchObject({ edits: [], trade: [1, [{ gk: BREAD }]] });
  });
});

describe('what is the steward’s', () => {
  const stands = (zones: ZoneGrid): Standing => ({ zones, layout: layoutOf(zones), ties: null, ovens: null, storeys: null });
  const bare: ZoneGrid = new Uint8Array(ZONE_CELLS);
  const plot = bare.slice();
  for (const i of four(4, 4)) plot[i] = RESIDENTIAL;
  const built = bare.slice();
  home(built, 4, 4);
  const order: CityOrder = { kind: 'city', what: 'home', edits: four(4, 4).map((index) => ({ index, from: 0, to: RESIDENTIAL })) };
  const nobody = () => false;

  it('is kept over a reload, and forgotten once it is gone, so that what the player builds there is the player’s', () => {
    let book = new DeedBook();
    book.order([order], stands(bare), nobody, T0);
    book.settle(stands(plot), nobody, T0 + 5);
    book.settle(stands(built), nobody, T0 + 100);
    expect(book.owns(HOME, at(4, 4))).toBe(true);
    for (const [place, text] of book.kept) expect(isDeedPlace(place) && /^[dw]([.][0-9]{1,2}-[0-9]{1,4})*$/.test(text) && text.length <= 200).toBe(true);
    expect(decodePlansOf(Object.fromEntries([...book.kept].map(([p, t]) => [`a${p}`, t]))).size).toBe(0);
    book = new DeedBook(book.kept);
    book.settle(stands(built), nobody, T0 + 200);
    expect(book.owns(HOME, at(4, 4))).toBe(true);
    book.settle(stands(bare), nobody, T0 + 210);
    book.settle(stands(plot), nobody, T0 + 215);
    expect(book.owns(HOME, at(4, 4))).toBe(false);
  });
  it('takes over the workplaces the log told of before, and tells of what is moved', () => {
    const zones = bare.slice();
    work(zones, 'mill', 5, 5);
    const old = new DeedBook(new Map([[9060, 'd.2-3000.0-0.0-0.2-1.0-' + (at(5, 5) + 1)]]));
    expect(old.owns(MILL, at(5, 5))).toBe(false);
    old.settle(stands(zones), nobody, T0);
    expect(old.owns(MILL, at(5, 5))).toBe(true);
    old.order([{ kind: 'city', what: 'move', edits: [], marks: [[at(5, 5), UNBUILD]] }], stands(zones), nobody, T0);
    expect(deedsOf(old.kept).find((d) => d.ordered)).toMatchObject({ who: STEWARD_DID, ordered: { what: MOVED, n: 1 } });
    old.order([{ kind: 'city', what: 'bind', edits: [], bind: [at(5, 5), [1]] }], stands(zones), nobody, T0 + 3600);
    old.order([{ kind: 'city', what: 'bind', edits: [], bind: [at(5, 5), []] }], stands(zones), nobody, T0 + 7200);
    expect(deedsOf(old.kept).slice(0, 2).map((d) => d.ordered)).toEqual([{ what: UNBOUND, n: 1, at: at(5, 5) }, { what: BOUND, n: 1, at: at(5, 5) }]);
  });
  it('is not tied again where the player untied it, until another steward comes', () => {
    const zones = bare.slice();
    work(zones, 'mill', 5, 5);
    const mill = at(5, 5);
    const binds = new Map<number, number>();
    setOutBindsInMap(binds, mill, [1]);
    const s = stands(zones);
    const book = new DeedBook();
    book.post({ steward: true, people: new Map(), bosses: [] }, T0);
    book.order([{ kind: 'city', what: 'bind', edits: [], bind: [mill, [1]] }], s, nobody, T0);
    book.settle({ ...s, binds }, nobody, T0 + 5);
    expect([book.owns(BOUND, mill), book.owns(LOOSE, mill)]).toEqual([true, false]);
    book.settle(s, nobody, T0 + 10);
    expect([book.owns(BOUND, mill), book.owns(LOOSE, mill)]).toEqual([false, true]);
    expect(new DeedBook(book.kept).owns(LOOSE, mill)).toBe(true);
    // One the steward takes off is theirs to set again.
    book.order([{ kind: 'city', what: 'bind', edits: [], input: [mill, [1]] }], s, nobody, T0 + 20);
    book.order([{ kind: 'city', what: 'bind', edits: [], input: [mill, []] }], s, nobody, T0 + 30);
    book.settle(s, nobody, T0 + 40);
    expect(book.owns(BOUND_IN, mill)).toBe(false);
    book.post(null, T0 + 50);
    expect(book.owns(LOOSE, mill)).toBe(false);
  });
});
