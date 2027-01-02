import { FEEDER_HOLDS, headOf, meatADay, partOfPen, type PastureParts, type Pen, roomOn } from './animals';
import { type Crops, PLANTS, POTATO_YIELD, wheatOf } from './crops';
import { DAY, RISE_HOUR, workLeft } from './daytime';
import { FULL } from './folk';
import { FISH, FLOUR, FOODS, GRAIN, IRON, IRON_ORE, MEAT, POTATO, SEED, STRAW, SWORD, WHEAT } from './items';
import { type FoodLacks, foodLacks, type Larder, type Task } from './market';
import type { CityOrder } from './mayor';
import { bakingOvens, type Floor, floorsIn, needsOven, type Oven, ovensIn, placeForOven } from './ovens';
import { markedPasture } from './pasture';
import { type Plan, productsOf, sparedOn } from './plans';
import { cellsOn, onLand } from './cells';
import { HALL_SIZE } from './config';
import { cellAt, cellIndex } from './routes';
import { isDoomed } from './sites';
import { fuelOf } from './fuel';
import { BLOCK_CELLS, blockOf, isLot } from './streets';
import { BAKE_BREAD, GRIND_WHEAT } from './work';
import { type Building, FEEDER_PLAN, FIELD, FIELD_SOWN, FIELD_TILLED, FIELD_TO_SOW, farmOf, type FieldTies, gapTo, isField, type Layout, ZONE_CELLS, type ZoneGrid } from './zones';

// What the bosses and the steward have built by themselves (see market.ts for
// what else they do): the ovens, the millstones and the beds a country needs
// to feed everyone. They only mark them, as the player would; builders and
// farm workers do the rest, out of what the country has. The first oven and
// the first millstones are ordered as soon as there is a demand for what they
// make (a smithy's smelter, once there is ore), more of them when what they work on piles up, more ovens and beds when food runs down and those there are too few
// to keep everyone fed, the animals too. A pasture with nothing for its
// animals to eat from gets a feeder. Only what somebody leads is touched, nothing its
// player switched off, and nothing where the player took something off lately
// (see `spared` in plans.ts).
//
// Worked out alike while the country is watched (people.ts) and for the time
// nobody was there (offline.ts).

/** One thing a leader orders: an oven (or millstones) in a building, or beds of a farm to be tilled, or (`sow`) tilled ones to be sown, or a feeder on cell `i` of a farm's pasture (`k`: its place inside the farm, -1 outside), or something in the city itself (see mayor.ts). */
export type Order = { kind: 'oven'; anchor: number; k: number; side: number } | { kind: 'beds'; farm: number; cells: number[]; sow: boolean } | { kind: 'feeder'; farm: number; i: number; k: number } | CityOrder;

/** Days' worth of food in store from which on leaders order nothing: a bed takes most of a day to give anything. */
const AHEAD = 2;
/** The most beds still to be tilled, and ovens still to be built, before more are ordered. */
const MOST_BEDS = 6;
const MOST_OVENS = 2;
/** Bunks the steward has put in barracks. */
const BUNKS = 2;
/** How far from its farm a leader has beds laid, and how near to a working building (what it makes is put down round it). */
const BEDS_REACH = 8;
const YARD = 1;
/** Days' worth of food a pasture's feeders are to have room for. */
const FEEDERS_HOLD = 0.5;

/** What feeds a country, and whom. */
export interface Estate {
  zones: ZoneGrid;
  /** The city's land (see territory.ts layLands); null or left out for the whole disc it was founded with. */
  land?: Uint8Array | null;
  layout: Layout;
  ties: FieldTies | null | undefined;
  ovens: ReadonlyMap<number, string> | null | undefined;
  doomed: ((i: number) => boolean) | null;
  crops: Crops;
  fert?: ArrayLike<number>;
  /** Those who eat (0: nobody needs food), and whether they sleep at night. */
  people: number;
  /** How many more are to come soon: beds and ovens are ordered for them too. */
  coming?: number;
  nights: boolean;
  /** What there is of each kind of thing, and how many potatoes of that are to be planted. */
  have: readonly number[];
  sow: number;
  /** Which pasture of its farm a cell is of. */
  parts?: PastureParts | null;
  /** Fishermen at a pier; and what each of a farm's pastures holds (by its key), with how many sheaves (or bundles of straw) its animals eat in a day. */
  fishers: (b: Building) => number;
  pens: (b: Building) => readonly { key: number; pen: Pen; eats: number }[];
}

/** What a country can feed its people with (see foodLacks); with `sown`, of its beds only those sown or to be sown. */
export function larderOf(e: Estate, sown = false): Larder {
  const count = (kinds: readonly number[]) => kinds.reduce((n, kind) => n + (e.have[kind] ?? 0), 0);
  const beds: number[] = [];
  for (let i = 0, cells = cellsOn(e.land); i < cells; i++) {
    if (!isField(e.zones[i]) || (sown && (e.zones[i] === FIELD || e.zones[i] === FIELD_TILLED)) || farmOf(e.layout, i, e.ties) < 0) continue;
    // Potatoes to plant again are kept of what a bed gives.
    const potato = e.zones[i] === FIELD_SOWN ? e.crops.potato[i] : e.crops.next[i];
    beds.push(potato ? PLANTS * (POTATO_YIELD - 1) : wheatOf(PLANTS, e.fert?.[i] ?? 1));
  }
  let ovens = 0;
  let fishers = 0;
  let meat = 0;
  let feed = 0;
  let threshed = false;
  for (const b of e.layout.buildings) {
    if (isDoomed(b, e.doomed)) continue;
    if (b.kind === 'bakery') ovens += standing(ovensIn(b, e.ovens)).length;
    else if (b.kind === 'port' && !b.planned) fishers += e.fishers(b);
    else if (b.kind === 'farm' && !b.planned) {
      for (const { pen, eats } of e.pens(b)) {
        meat += meatADay(pen);
        feed += eats;
      }
      threshed ||= bakingOvens(ovensIn(b, e.ovens)).length > 0;
    }
  }
  const meals = DAY / FULL;
  return {
    people: e.people + (e.coming ?? 0),
    meals,
    work: workLeft(RISE_HOUR, e.nights),
    ready: count(FOODS),
    raw: Math.max(0, count([FLOUR, GRAIN, WHEAT, FISH, POTATO, MEAT]) - e.sow),
    beds,
    ovens,
    fishers,
    meat,
    // Where sheaves are threshed, each gives a bundle of straw besides its grain.
    feed: threshed ? Math.max(0, feed - e.people * meals) : feed,
    fodder: count([STRAW, WHEAT]),
  };
}

/** The beds and ovens missing to feed everyone. */
export const lacksOf = (e: Estate): FoodLacks => foodLacks(larderOf(e));

/** Days' worth of something to grind or bake that lies waiting before more is built to do it with, and of what comes of it that is too little. */
const PILE = 0.3;
const THIN = 0.2;
/** Days of food ready for those who live there now from which on there are ovens and millstones enough, whoever is still to come: each more takes land from homes. */
const SHORT = 0.8;
/** The most millstones and ovens there are to be for that: so many times those that would do if nobody had to walk. */
const WALKS = 4;

/** Whether what there is to grind (`mill`) or to bake (`bakery`) piles up while there is less than a day's food: people walk far, and the stones or the ovens are too few. */
export function pilesUp(e: Estate, kind: 'mill' | 'bakery'): boolean {
  const l = larderOf(e);
  const daily = l.people * l.meals;
  if (!daily || l.ready >= e.people * l.meals * SHORT) return false;
  const count = (kinds: readonly number[]) => kinds.reduce((n, k) => n + (e.have[k] ?? 0), 0);
  const there = e.layout.buildings.filter((b) => b.kind === kind && !isDoomed(b, e.doomed)).flatMap((b) => standing(ovensIn(b, e.ovens)));
  if (there.some((o) => o.state === 'plan') || there.length >= Math.ceil((WALKS * daily * (kind === 'mill' ? GRIND_WHEAT : BAKE_BREAD)) / l.work)) return false;
  if (kind === 'mill') return count([GRAIN, WHEAT]) >= Math.max(daily * PILE, 1) && count([FLOUR]) < daily * THIN;
  // Ovens gone cold wait for fuel, not for more ovens.
  return Math.max(0, count([FLOUR, FISH, POTATO, MEAT]) - e.sow) >= Math.max(daily * PILE, 1) && fuelOf(e.have) > 0;
}

/** Whether mills with all the stones they have room for grind too little of what the beds grow for so many people. */
export function millsShort(e: Estate, mills: readonly Building[], people: number): boolean {
  const l = larderOf(e);
  const grown = Math.min(l.beds.reduce((n, k) => n + k, 0), Math.max(l.people, people) * l.meals);
  let stones = 0;
  for (const b of mills) {
    const ovens = [...standing(ovensIn(b, e.ovens))];
    for (let at = placeForOven(b, ovens); at; at = placeForOven(b, ovens)) ovens.push({ ...at, state: 'plan' });
    stones += ovens.length;
  }
  return stones * l.work < grown * GRIND_WHEAT;
}

/** The ovens built and to be built, but for those to be taken apart. */
const standing = (ovens: readonly Oven[]) => ovens.filter((o) => o.state !== 'down');

/** Who leads what, and where there is room. */
export interface Leaders {
  led: (anchor: number) => boolean;
  plan: (anchor: number) => Plan | undefined;
  day: number;
  tasks: ReadonlyMap<number, Task>;
  /** How many trees are to be felled first for a bed on an open cell of the country; -1 where none may be laid. */
  clear: (i: number) => number;
  /** Cells to keep free: those in front of doors. */
  doors: ReadonlySet<number>;
  /** Whether beds are laid to the plan of a city its steward builds (see streets.ts). */
  planned?: boolean;
}

/** The part of the meat a herd gives now that new homes, and the beds for them, count on: once bread runs short more of it is killed than is born. */
export const MEAT_LASTS = 1 / 3;
/** How many people a city has before its steward orders a thresher: a few founders have their hands full with the harvest itself. */
const THRESH_FROM = 60;
/** How many seeds of wheat the beds are short of, besides those (and the grain) that lie in store. */
function seedShort(e: Estate): number {
  let short = -(e.have[SEED] ?? 0) - (e.have[GRAIN] ?? 0);
  for (let i = 0, cells = cellsOn(e.land); i < cells; i++) {
    if (e.zones[i] === FIELD_TO_SOW ? !e.crops.next[i] : e.zones[i] === FIELD_SOWN && !e.crops.potato[i]) short += PLANTS - (e.zones[i] === FIELD_SOWN ? e.crops.plants[i] : 0);
  }
  return short;
}

/** What the leaders of a country order now. */
export function ordersOf(e: Estate, l: Leaders): Order[] {
  if (!e.people) return [];
  const out: Order[] = [];
  const there = e.layout.buildings.filter((b) => !b.planned && !isDoomed(b, e.doomed));
  const theirs = (b: Building, kinds: readonly number[]) => l.led(b.anchor) && !sparedOn(l.plan(b.anchor), l.day) && kinds.some((kind) => l.plan(b.anchor)?.max.get(kind) !== 0);
  const lacks = foodLacks(larderOf(e), AHEAD);

  // Ovens, millstones and smelters.
  const fitted = new Map(there.filter((b) => needsOven(b.kind) || b.kind === 'smithy').map((b) => [b, ovensIn(b, e.ovens)]));
  const has = (kind: string) => [...fitted].some(([b, ovens]) => b.kind === kind && standing(ovens).length > 0);
  const place = (b: Building): boolean => {
    const ovens = fitted.get(b)!;
    const at = placeForOven(b, ovens);
    if (!at) return false;
    out.push({ kind: 'oven', anchor: b.anchor, ...at });
    fitted.set(b, [...ovens, { ...at, state: 'plan' }]);
    return true;
  };
  /** One more in the building of a kind that has fewest and has room. */
  const more = (kind: string, ok: (b: Building) => boolean = () => true): boolean =>
    [...fitted]
      .filter(([b]) => b.kind === kind && ok(b) && theirs(b, productsOf(b.kind)))
      .sort(([a, x], [b, y]) => x.length - y.length || a.anchor - b.anchor)
      .some(([b]) => place(b));
  for (const kind of ['bakery', 'mill']) if (!has(kind)) more(kind, (b) => !!l.tasks.get(b.anchor)?.unbuilt);
  for (const kind of ['bakery', 'mill'] as const) if (has(kind) && pilesUp(e, kind)) more(kind);
  const waiting = [...fitted].reduce((n, [b, ovens]) => n + (b.kind === 'bakery' ? ovens.filter((o) => o.state === 'plan').length : 0), 0);
  // One just ordered is among those waiting.
  const ordered = out.filter((o) => o.kind === 'oven' && e.layout.buildings[e.layout.at[o.anchor]]?.kind === 'bakery').length;
  for (let n = Math.min(lacks.ovens - ordered, MOST_OVENS - waiting); n > 0 && more('bakery'); n--);

  // A smithy's first smelter, once there is ore to melt or a mine to bring it: spears and bows it makes without.
  if (!has('smithy') && ((e.have[IRON_ORE] ?? 0) + (e.have[IRON] ?? 0) > 0 || there.some((b) => b.kind === 'mine'))) more('smithy', (b) => theirs(b, [IRON, SWORD]));

  // A thresher, where beds stand half sown for want of seed: a plant gives but one back, and threshed grain is sown as well.
  if (l.planned && e.people >= THRESH_FROM && seedShort(e) > PLANTS) {
    const farms = there.filter((b) => b.kind === 'farm' && theirs(b, [WHEAT, GRAIN])).map((b) => ({ b, ovens: ovensIn(b, e.ovens) }));
    if (!farms.some(({ ovens }) => ovens.length)) {
      for (const { b, ovens } of farms) {
        const at = placeForOven(b, ovens, floorsIn(b, e.ovens));
        if (!at) continue;
        out.push({ kind: 'oven', anchor: b.anchor, ...at });
        break;
      }
    }
  }

  // Bunks, where the steward runs the city and there is a commander.
  if (l.planned) {
    for (const b of there) {
      if (b.kind !== 'barracks' || !l.plan(b.anchor)?.boss || sparedOn(l.plan(b.anchor), l.day)) continue;
      const bunks = ovensIn(b, e.ovens);
      const at = bunks.length < BUNKS && placeForOven(b, bunks);
      if (at) out.push({ kind: 'oven', anchor: b.anchor, ...at });
    }
  }

  // Something for the animals to eat from.
  for (const b of there) {
    if (b.kind !== 'farm' || !l.led(b.anchor) || sparedOn(l.plan(b.anchor), l.day)) continue;
    for (const it of e.pens(b)) {
      const at = feederFor(e, b, it);
      if (at) out.push({ kind: 'feeder', farm: b.anchor, ...at });
    }
  }

  // Beds: for people of use only where somebody grinds and bakes what grows on them.
  const eaters = there.some((b) => b.kind === 'mill') && there.some((b) => b.kind === 'bakery') ? larderOf(e).people : 0;
  const bedsShort = (sown: boolean) => foodLacks({ ...larderOf(e, sown), people: eaters, ...(sown ? { ready: 0, raw: 0, fodder: 0 } : {}) }, sown ? 1 : AHEAD).beds;
  const farms = there.filter((b) => b.kind === 'farm' && theirs(b, [WHEAT]));
  if (!farms.length) return out;
  const fields = new Map<number, number[]>(farms.map((b) => [b.anchor, []]));
  let untilled = 0;
  for (let i = 0, cells = cellsOn(e.land); i < cells; i++) {
    if (!isField(e.zones[i])) continue;
    if (e.zones[i] === FIELD) untilled++;
    const k = farmOf(e.layout, i, e.ties);
    if (k >= 0) fields.get(e.layout.buildings[k].anchor)?.push(i);
  }
  // Those tilled already are sown first, while the ones sown would not do.
  let sow = bedsShort(true);
  for (const b of farms) {
    const off = (i: number) => l.plan(b.anchor)?.max.get(e.crops.next[i] ? POTATO : WHEAT) === 0;
    const cells = fields.get(b.anchor)!.filter((i) => e.zones[i] === FIELD_TILLED && !off(i)).slice(0, sow);
    if (!cells.length) continue;
    out.push({ kind: 'beds', farm: b.anchor, cells, sow: true });
    sow -= cells.length;
  }
  // (In a city its steward builds there are to be beds for all its homes will hold, whatever lies in store now: no more homes go up before, see mayor.ts.)
  const larder = larderOf(e);
  const ahead = l.planned && eaters ? foodLacks({ ...larder, meat: larder.meat * MEAT_LASTS, people: eaters, ready: 0, raw: 0 }, AHEAD).beds : 0;
  let left = Math.min(Math.max(ahead, bedsShort(false)), MOST_BEDS - untilled);
  // To farms that keep no animals first, then to those with fewest beds.
  for (const b of [...farms].sort((x, y) => Number(e.pens(x).length > 0) - Number(e.pens(y).length > 0) || fields.get(x.anchor)!.length - fields.get(y.anchor)!.length || x.anchor - y.anchor)) {
    if (left <= 0) break;
    const cells = bedsFor(e, l, b, fields.get(b.anchor)!, left);
    if (!cells.length) continue;
    out.push({ kind: 'beds', farm: b.anchor, cells, sow: false });
    left -= cells.length;
  }
  return out;
}

/** Where one more feeder goes on one of a farm's pastures: in a corner of it, near the farm; null where there are enough, or no room for one. */
function feederFor(e: Estate, b: Building, { key, pen, eats }: { key: number; pen: Pen; eats: number }): { i: number; k: number } | null {
  const floors = floorsIn(b, e.ovens);
  const cells = markedPasture(e.zones, e.layout, b, e.ties, e.ovens, e.parts).filter((c) => !c.planned && c.n === partOfPen(key));
  const taken = cells.filter((c) => c.feeder || e.zones[c.i] === FEEDER_PLAN || floors.some((f) => f.k === c.k && f.feeder));
  const bare = cells.filter((c) => !taken.includes(c) && (c.k < 0 ? !e.doomed?.(c.i) : floors.some((f) => f.k === c.k && f.state === 'built')));
  // The first in any case, as long as a cell is left for the animals; more only while all of them have room without it.
  if (bare.length < 2 || taken.length >= Math.max(1, Math.ceil((eats * FEEDERS_HOLD) / FEEDER_HOLDS))) return null;
  if (taken.length && headOf(pen) > roomOn(cells.length, taken.length + 1)) return null;
  const beside = (c: { dc: number; dr: number }) => cells.filter((o) => Math.abs(o.dc - c.dc) + Math.abs(o.dr - c.dr) === 1).length;
  const [best] = bare.map((c) => ({ i: c.i, k: c.k, cost: beside(c) + 0.1 * gapTo(b, c.i) })).sort((x, y) => x.cost - y.cost || x.i - y.i);
  return { i: best.i, k: best.k };
}

/** Up to `n` cells for more beds of a farm: near it, side by side with those it has, on good open land; in a city built to a plan, whole blocks of them, row by row. */
export function bedsFor(e: Estate, l: Leaders, b: Building, beds: readonly number[], n: number): number[] {
  const works = e.layout.buildings.filter((x) => x.kind !== 'home');
  const open = new Map<number, number>();
  for (let i = 0, cells = cellsOn(e.land); i < cells; i++) {
    if (e.zones[i] !== 0 || e.ties?.has(i) || l.doors.has(i)) continue;
    // Within the country's land, and off the town hall and what is round it.
    const [dc, dr] = cellAt(i);
    if (!onLand(e.land, i) || Math.max(Math.abs(dc), Math.abs(dr)) <= (HALL_SIZE - 1) / 2 + YARD) continue;
    const gap = gapTo(b, i);
    if (gap > BEDS_REACH) continue;
    const trees = l.clear(i);
    if (trees < 0 || works.some((x) => gapTo(x, i) <= YARD)) continue;
    open.set(i, gap + 2 * trees - (e.fert?.[i] ?? 1));
  }
  const mine = new Set(beds);
  const out: number[] = [];
  // (Off the plan, as where the player built it, a farm has its beds close round it.)
  if (l.planned && isLot(b.cells)) {
    // The farm's own block stays its yard, and blocks with anything else but beds are left to that.
    const field: { cost: number; cells: number[] }[] = [];
    for (const [block, cells] of BLOCK_CELLS) {
      if (block === blockOf(b.anchor) || cells.some((i) => e.zones[i] !== 0 && !isField(e.zones[i]))) continue;
      const free = cells.filter((i) => open.has(i));
      if (!free.length) continue;
      const begun = cells.some((i) => mine.has(i));
      field.push({ cost: free.reduce((sum, i) => sum + open.get(i)!, 0) / free.length + (cells.length - free.length) / 2 - (begun ? 100 : 0), cells: free });
    }
    for (const { cells } of field.sort((x, y) => x.cost - y.cost || x.cells[0] - y.cells[0])) out.push(...cells.slice(0, n - out.length));
    if (out.length) return out;
  }
  const [cx, cy] = [b.dc + (b.w - 1) / 2, b.dr + (b.h - 1) / 2];
  while (out.length < n && open.size) {
    let best = -1;
    let bestCost = Infinity;
    for (const [i, cost] of open) {
      const [dc, dr] = cellAt(i);
      const beside = [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([x, y]) => mine.has(cellIndex(dc + x, dr + y)));
      const all = cost + (beside ? 0 : 2) + 0.05 * Math.hypot(dc - cx, dr - cy);
      if (all < bestCost) [best, bestCost] = [i, all];
    }
    open.delete(best);
    mine.add(best);
    out.push(best);
  }
  return out;
}

/** The pasture inside a farm with a feeder to be built on its cell `k`, if that is still bare. */
export const feederMarked = (floors: readonly Floor[], k: number): Floor[] => floors.map((f) => (f.k === k && !f.feeder && f.state === 'built' ? { k, feeder: true, state: 'plan' } : f));

/** What a cell becomes by an order of beds, and what it has to be for that. */
export const bedChange = (sow: boolean): { from: number; to: number } => (sow ? { from: FIELD_TILLED, to: FIELD_TO_SOW } : { from: 0, to: FIELD });
