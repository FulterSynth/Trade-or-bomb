import { GROW_SECONDS, PLANTS } from './crops';
import { DAY } from './daytime';
import { BAKE_BREAD, type JobCounts } from './work';
import { COAL_BURNS, fuelOf, LOG_BURNS } from './fuel';
import { amountOf, ANY_STONE, BAKED_FISH, BAKED_MEAT, BAKED_POTATO, BREAD, COAL, DIGS, FISH, FLOUR, FOODS, GRAIN, IRON, IRON_ORE, isStone, isWood, ITEM_OF, LOG, MEAT, BOW, POTATO, SPEAR, STONE, STONES, SWORD, STRAW, WHEAT, WOOD, WOODS } from './items';
import { CELL_DC, CELL_DR } from './cells';
import type { Calling } from './callings';
import { type First, worksFirst } from './priorities';
import { needsFire, partOf, WEAPONS } from './smithy';
import type { WorkKind } from './zones';

// Demand and supply, and the bosses of working buildings.
//
// What a country needs of each thing is reckoned from those who use it, from
// now to the end of its day (see daytime.ts): its people eat, its bakeries ask
// for flour, its mills for wheat, its builders for logs, its trade warehouses
// for what they offer, its animals for straw; and a little is to be kept in
// store besides. What is there already is taken off, and what is left is to be
// made. Bakeries ask for fuel for their ovens too, coal where there is any and
// logs for the rest (see fuel.ts). It goes from the end of each chain back to its start: food still to
// bake asks for flour, flour still to grind for wheat. Food may be of any
// kind: what can be baked at once comes first, evenly for variety, and the
// rest is asked of whatever else the country can bring in.
//
// Whoever leads a building orders what it is to work with for the whole day up
// the chain, as soon as the day begins: a bakery flour of the mills, a mill
// grain of the farms, a smithy ore and coal of the mines, and each of those in
// turn of whoever stands before it (see DayOrder). So the mill grinds and the
// farm brings in before the bakery stands waiting. What lies in store already
// is not ordered. A building nobody leads asks for no more than it can use now.
//
// So that nobody runs to and fro for a loaf at a time, a stock is let run down
// to half of what is to be kept before more is made, and is then filled up
// again (see Resting); what somebody waits for now is made at once. Of what
// grows on beds enough is kept for as long as the next of it takes to ripen.
//
// A boss (начальник) is one of the workers of a building, put in charge of it
// by the player. They go on working there, and set how much it is to make by
// its share of the demand, take on people when its own workers would not
// manage in time, and let those go again when they are needed no more. They
// take workers no building has first, then people with no job, then workers of
// other buildings where there is nothing to do, who go back as soon as there
// is. Whoever is at work they never touch. The player's own numbers
// for the building are a limit to them, or wait while the plan is theirs alone
// (see allowed in plans.ts); what is switched off is never made.
//
// Those there are to give out go to food first, then to what ovens burn and
// animals eat, then to what is built with; the player's own choice of what
// comes first (see priorities.ts) goes before that. Within each of these they
// go where the stock of what is made is lowest: with flour enough and little
// bread, to the bakery and not to the mill.
//
// The town hall's steward (керівник) does the same for the whole city: every
// building with no boss of its own is led by them from the hall, and they take
// on carriers, builders and gatherers too, when there is work for those (see
// choresOf). All but the soldiers are theirs to give out, whatever the player
// shared out before (see allJobCounts in work.ts), and where many work in a
// building they put one of those in charge as its boss. Whom they sent where
// is written down (see deeds.ts). Should some be the player's still, they have
// people with no job to give out, and to the working buildings workers with
// nothing to do where they are, as a boss; but in a famine:
// while there is hardly anything to eat, those at other work are sent to grow
// and bake food too, and go back once there is enough again. Soldiers, bosses,
// a carrier and a builder are always left. Carriers and builders beyond those
// there is work for are sent where hands are missing at any time.
//
// Both also have built what food takes: ovens, millstones, beds (see orders.ts);
// the steward has the city itself built too (see mayor.ts).
//
// Nothing of this is stored but who has a boss (in the plan of the building,
// see plans.ts): it is worked out alike by the people walking about (people.ts)
// and for the time nobody was watching (offline.ts).

/** Who asks for a thing: another working building (by its north-west cell), or one of these. */
export type Asker = 'people' | 'store' | 'build' | 'trade' | 'feed' | 'sow' | number;
export interface Ask {
  who: Asker;
  n: number;
}

/** The demand for a kind of thing (WOOD: logs of any wood) and its supply. */
export interface Good {
  kind: number;
  asks: Ask[];
  /** All that is asked for, what there is of it, and what is still to be made. */
  need: number;
  have: number;
  left: number;
}

/** A built working building, as the market sees it. */
export interface Shop {
  anchor: number;
  kind: WorkKind;
  /** Whether a boss of its own or the steward sets what it is to make. */
  led: boolean;
  /** What it can make as it is now (its ovens aside). */
  makes: readonly number[];
  /** How many more of a kind its player's own plan lets it make (0: switched off), with a boss or without. */
  allows: (kind: number) => number;
  /** The most people of use there: 0 where an oven or millstones are still to be built. */
  slots: number;
  /** Whether there is work besides what it makes (beds to till, animals to feed). */
  chores: boolean;
  /** Whether what grows for it can be brought in now (all of it, if not given). */
  ripe?: (kind: number) => boolean;
  /** Whether its workers have something to go on with that nobody is taken on for (saplings to plant). */
  tends?: boolean;
  /** The beds of a farm. */
  beds?: number;
  /** The most people of use at a smithy's smelters (0: none built, and nothing is made there that takes fire). */
  fire?: number;
  /** What lies ready in a smithy of a part (COAL, WOOD; see smithy.ts). */
  parts?: (part: number) => number;
  /** The fuel in its ovens, in seconds of baking (left out: it burns none). */
  fuel?: number;
}

export interface MarketInput {
  /** Those who eat, how many of them are hungry now, and meals each takes in a day (0: nobody needs food). */
  people: number;
  hungry: number;
  meals: number;
  /** How much of the day is left (0–1), and how many seconds of it people are up and working (see workLeft). */
  rest: number;
  work: number;
  /** What there is of each kind of thing for the country's own use. */
  have: readonly number[];
  /** What building sites and trade are short of: a kind (or WOOD) and how many. */
  sites: readonly (readonly [number, number])[];
  trade: readonly (readonly [number, number])[];
  /** Bundles of straw (or sheaves) its animals eat in a day, and potatoes farms have yet to plant. */
  feed: number;
  sow: number;
  shops: readonly Shop[];
  /** Which stocks are full, kept from one time to the next (left out: every stock is filled up at once). */
  resting?: Resting;
  /** Soldiers there are: as many of each weapon are kept, and some for more (left out: none). */
  soldiers?: number;
  /** The part (0–1) of the people the steward has no need of (see Crew.spare): the more of them, the more is kept in store. */
  ample?: number;
}

/** Kinds of things (food: FOOD) there was enough of, and no more is made until half of what is kept is gone. */
export type Resting = Set<number>;
/** Food of every kind together, among those. */
const FOOD = -1;

/** What the leader of a working building ordered to the end of the day: so many of a kind (WOOD, ANY_STONE: of any) for building `by` of building `of` (NOBODY: there is none to make it). */
export interface DayOrder {
  kind: number;
  by: number;
  of: number;
  n: number;
}
export const NOBODY = -1;

/** What one working building is to do. */
export interface Task {
  /** How many more of each thing it can make, and all of them. */
  left: Map<number, number>;
  /** How many more of each thing it is to make to the end of the day, those not begun on yet while there is enough in store among them. */
  day: Map<number, number>;
  total: number;
  /** People it takes to make them in time (0: nothing to do, or nothing to make it of). */
  hands: number;
  /** People there is a place for: the steward has as many work there when others have no work (see crewOf). */
  crew?: number;
  /** The kind of thing it stands for want of (0: none), and whether its oven or millstones are missing. */
  lacks: number;
  unbuilt: boolean;
  /** Whether its ovens stand cold, with nothing to burn in the country. */
  cold?: boolean;
  /** Whether the ovens wait for the logs or the coal it is to bring in: in a famine that is work for food too. */
  fuels?: boolean;
  /** Whether there is anything at all for its workers to do now. */
  busy: boolean;
  /** What it is asked for: food (0), fuel or fodder (1) or what is built with and the rest (2); and how much of that there is already, of all that is needed (0 to 1). */
  urgent?: number;
  stocked?: number;
}

export interface Market {
  goods: Map<number, Good>;
  tasks: Map<number, Task>;
  /** What the buildings with a leader ordered of one another for the day. */
  orders: DayOrder[];
  /** For how many days there is food ready to eat (Infinity when nobody needs any). */
  fed: number;
  /** Logs missing (or as much coal) for the ovens to bake what is wanted soon. */
  fuelShort: number;
  /** Logs builders leave to the ovens, which wait for them (0 where nobody fells any more). */
  fuelKept: number;
}

/** What each dish is baked of. */
const DISHES: readonly (readonly [dish: number, raw: number])[] = [
  [BREAD, FLOUR],
  [BAKED_FISH, FISH],
  [BAKED_POTATO, POTATO],
  [BAKED_MEAT, MEAT],
];
/** With food ready for less of a day than this there is a famine, until there is enough for FAMINE_OVER of one. */
export const FAMINE = 0.5;
export const FAMINE_OVER = 1;
/** Days of food kept ready to eat, and days' worth kept of what it is made of. */
const FOOD_KEPT = 1;
const RAW_KEPT = 0.5;
/** The part of a day's meals there is to be of each kind of food there is something to make of, even while there is enough of the rest. */
const VARIETY = 0.1;
/** The same of what grows on beds: as long as it takes to ripen. */
const GROWN_KEPT = GROW_SECONDS / DAY;
/** How many times more logs, stones and coal are kept where nobody has any other work. (Not food: with more of that in store a city outgrows its beds and ovens before anybody notices.) */
const THINGS_AMPLE = 2;
/** The part of a stock at which more of it is made. */
const REFILL = 0.5;
/** Logs kept for whatever is built next, and stones, where there is a mine to dig them: at least so many, and more in a big country (see builtWith). */
export const LOGS_KEPT = 12;
export const STONES_KEPT = 12;
const builtWith = (least: number, people: number): number => Math.max(least, Math.ceil(people / 2));
/** Coal and iron ore of each, where they are dug. */
export const ORE_KEPT = 12;
/** Weapons of each kind kept where there is a smithy, for as many soldiers if there are more, and iron for the next swords. */
export const WEAPONS_KEPT = 6;
export const IRON_KEPT = 4;
/** The most of one thing asked for (as much as a plan can be). */
const MOST = 9999;
/** From how many things on there can be too many of a kind. */
const GLUT = 30;

/** Seconds of one worker's work a thing takes, the walks for it included. */
const secondsOf = (kind: number): number =>
  kind === FLOUR ? 85 : kind === IRON ? 190 : kind === SWORD ? 250 : kind === SPEAR || kind === BOW ? 170 : FOODS.includes(kind) ? 120 : kind === FISH || isWood(kind) ? 215 : DIGS.includes(kind) ? 275 : kind === GRAIN ? 75 : kind === MEAT ? 30 : 45;

/** What a building makes a kind of; for grain a mill takes sheaves too. */
const rawOf = (kind: number): readonly number[] => (kind === IRON ? [IRON_ORE] : kind === SWORD ? [IRON] : kind === SPEAR ? STONES : kind === BOW ? WOODS : kind === FLOUR ? [GRAIN, WHEAT] : kind === GRAIN ? [WHEAT] : DISHES.filter(([dish]) => dish === kind).map(([, raw]) => raw));

/**
 * Shares `n` things out, one at a time, to whoever has fewest of those who
 * can take more (`room` for each): how many each gets.
 */
export function shareOut(n: number, room: readonly number[]): number[] {
  const got = room.map(() => 0);
  let left = Math.min(MOST, Math.max(0, Math.ceil(n - 1e-9)));
  for (;;) {
    const open = room.flatMap((r, k) => (r > got[k] ? [k] : []));
    if (!open.length || left <= 0) return got;
    // All of them at once as far as the one with least room goes, then what is left over one by one.
    const step = Math.floor(Math.min(left / open.length, ...open.map((k) => Math.ceil(room[k] - got[k]))));
    if (step >= 1) for (const k of open) got[k] += step;
    else for (const k of open.slice(0, left)) got[k]++;
    left -= step >= 1 ? step * open.length : Math.min(left, open.length);
  }
}

/** Demand and supply in a country now, and what each of its working buildings is to do about it. */
export function marketOf(m: MarketInput): Market {
  const goods = new Map<number, Good>();
  const tasks = new Map<number, Task>(m.shops.map((s) => [s.anchor, { left: new Map(), day: new Map(), total: 0, hands: 0, lacks: 0, unbuilt: false, busy: false }]));
  const have = (kind: number) => m.have[kind] ?? 0;
  const can = (s: Shop, kind: number) => s.makes.includes(kind) && s.allows(kind) > 0;
  const makers = (kind: number) => m.shops.filter((s) => can(s, kind));
  const trade = (kind: number) => m.trade.reduce((n, [k, short]) => n + (k === kind ? short : 0), 0);

  /** Whether more of a stock is to be made: `there` of it, `now` asked for by those who wait for it, `kept` besides. */
  const filling = (key: number, there: number, now: number, kept: number): boolean => {
    if (!m.resting) return there < now + kept;
    if (there >= now + kept) m.resting.add(key);
    else if (there < now + kept * REFILL) m.resting.delete(key);
    return !m.resting.has(key);
  };
  /** The demand for a thing set down, and what is left to make of it. */
  const settle = (kind: number, asks: Ask[], there = have(kind), left?: number): Good => {
    const kept = asks.map((a) => ({ who: a.who, n: Math.min(MOST, Math.ceil(a.n - 1e-9)) })).filter((a) => a.n > 0);
    const need = kept.reduce((n, a) => n + a.n, 0);
    const store = kept.reduce((n, a) => n + (a.who === 'store' ? a.n : 0), 0);
    const good: Good = { kind, asks: kept, need, have: there, left: left ?? (filling(kind, there, need - store, store) ? need - there : 0) };
    goods.set(kind, good);
    return good;
  };
  /** What is to be made of a good to the end of the day: all it is short of, even while its stock is let run down. */
  const dayOf = (good: Good): number => Math.max(good.left, good.need - good.have);
  const give = (kind: number, n: number, day = n): void => {
    const all = makers(kind);
    // Those with an oven (or millstones) first: one without any makes nothing for now.
    const ready = all.filter((s) => s.slots > 0);
    const shops = ready.length ? ready : all;
    const room = shops.map((s) => s.allows(kind));
    shareOut(n, room).forEach((k, i) => tasks.get(shops[i].anchor)!.left.set(kind, k));
    shareOut(Math.max(n, day), room).forEach((k, i) => tasks.get(shops[i].anchor)!.day.set(kind, k));
  };
  /** How many of a kind a building orders things for: a leader for the whole day, without one for now. */
  const plans = (s: Shop, kind: number): number => tasks.get(s.anchor)![s.led ? 'day' : 'left'].get(kind) ?? 0;
  /** What the buildings asked to make `kind` ask for in turn. */
  const askedBy = (kind: number): Ask[] => m.shops.flatMap((s) => (plans(s, kind) ? [{ who: s.anchor, n: plans(s, kind) }] : []));

  // Food: meals to the end of the day and for a day after, of any kind.
  const daily = m.people * m.meals;
  const ample = m.ample ?? 0;
  const plenty = 1 + THINGS_AMPLE * ample;
  const eaten = daily * m.rest + m.hungry;
  const wanted = Math.ceil(eaten + daily * FOOD_KEPT);
  const ready = FOODS.reduce((n, dish) => n + have(dish), 0);
  const filled = !filling(FOOD, ready, eaten, wanted - eaten);
  // All that is to be baked to the end of the day; while the stock is let run down none of it yet.
  const short = Math.max(0, wanted - ready);
  const raw = (kind: number) => Math.max(0, have(kind) - (kind === POTATO ? m.sow : 0) - trade(kind));
  const grows = (kind: number): boolean => (kind === FLOUR ? makers(FLOUR).length > 0 && (have(GRAIN) + have(WHEAT) > 0 || makers(WHEAT).length > 0) : makers(kind).length > 0);
  const baked = DISHES.filter(([dish]) => makers(dish).length > 0);
  const now = shareOut(short, baked.map(([, from]) => raw(from)));
  const more = short - now.reduce((n, k) => n + k, 0);
  const sources = baked.map(([, from]) => (grows(from) ? Infinity : 0));
  const later = shareOut(more, sources);
  const bake = new Map(baked.map(([dish], k) => [dish, now[k] + later[k]]));
  // Nothing in the country makes any food, or what it is made of: bread is what is missing.
  const nowhere = short - [...bake.values()].reduce((n, k) => n + k, 0);
  if (nowhere > 0) bake.set(BREAD, (bake.get(BREAD) ?? 0) + nowhere);
  for (const [dish, from] of DISHES) {
    const making = bake.get(dish) ?? 0;
    // Some of every kind it can be made of, however much there is of others: people are happier for each (see mood.ts).
    // (No animals are killed for that alone: the herd is to grow first.)
    const some = makers(dish).length ? Math.min(Math.ceil(daily * VARIETY), from !== MEAT && grows(from) ? Infinity : have(dish) + raw(from)) : 0;
    const all = Math.max(some, short > 0 ? making + have(dish) : ready ? (have(dish) * wanted) / ready : 0);
    const eat = wanted ? Math.round((all * eaten) / wanted) : 0;
    // With enough of all food nothing is asked of any one dish but for trade.
    // (Of each kind there is always to be some, even while the stock of all food is let run down.)
    const today = Math.max(0, Math.ceil((short > 0 ? all : Math.max(some, Math.min(all, have(dish)))) - 1e-9) + trade(dish) - have(dish));
    const now = filled && short > 0 ? Math.min(today, Math.max(0, some - have(dish)) + trade(dish)) : today;
    const good = settle(dish, [{ who: 'people', n: eat }, { who: 'store', n: Math.ceil(all) - eat }, { who: 'trade', n: trade(dish) }], have(dish), now);
    give(dish, good.left, today);
    // What it is baked of: as much, and some to go on with the next day.
    const asks = askedBy(dish);
    const sown: Ask[] = from === POTATO ? [{ who: 'sow', n: m.sow }] : [];
    const stock = asks.length || (wanted && all > 0 && makers(dish).length) ? (daily * (from === POTATO && makers(POTATO).length ? GROWN_KEPT : RAW_KEPT) * all) / Math.max(1, wanted) : 0;
    const of = settle(from, [...asks, ...sown, { who: 'trade', n: trade(from) }, { who: 'store', n: stock }]);
    give(from, of.left, dayOf(of));
  }

  // Flour of grain or of sheaves; where sheaves are threshed, of grain first.
  const threshers = makers(GRAIN).filter((s) => s.slots > 0);
  const mills = askedBy(FLOUR);
  const milled = mills.reduce((n, a) => n + a.n, 0);
  const ground = makers(FLOUR).length > 0 && wanted > 0 ? (goods.get(BREAD)?.need ?? 0) / wanted : 0;
  const some = milled ? (goods.get(FLOUR)?.need ?? 0) * 0.25 : 0;
  // Sheaves for as long as the next take to ripen, the animals' among them.
  const grown = makers(WHEAT).length ? GROWN_KEPT : 0;
  const sheaves = Math.max(some, daily * Math.min(1, ground) * grown);
  // Animals eat straw, which comes with the grain, or sheaves.
  const feed = m.feed * Math.max(0.25, m.rest);
  const fodder = m.feed * RAW_KEPT;
  if (threshers.length || have(GRAIN) || trade(GRAIN)) {
    const straw = settle(STRAW, [{ who: 'feed', n: feed }, { who: 'trade', n: trade(STRAW) }, { who: 'store', n: threshers.length ? fodder : 0 }]);
    const grain = settle(GRAIN, [...(threshers.length ? mills : clip(mills, have(GRAIN))), { who: 'trade', n: trade(GRAIN) }, { who: 'store', n: threshers.length ? some : 0 }]);
    give(GRAIN, Math.max(grain.left, threshers.length ? straw.left : 0), Math.max(dayOf(grain), threshers.length ? dayOf(straw) : 0));
    const thresh = askedBy(GRAIN);
    settle(WHEAT, [...(threshers.length ? thresh : over(mills, have(GRAIN))), { who: 'feed', n: threshers.length ? 0 : Math.max(0, feed - have(STRAW)) }, { who: 'trade', n: trade(WHEAT) }, { who: 'store', n: sheaves }]);
  } else {
    if (have(STRAW) || trade(STRAW)) settle(STRAW, [{ who: 'feed', n: Math.min(feed, have(STRAW)) }, { who: 'trade', n: trade(STRAW) }]);
    settle(WHEAT, [...mills, { who: 'feed', n: Math.max(0, feed - have(STRAW)) }, { who: 'trade', n: trade(WHEAT) }, { who: 'store', n: sheaves + fodder }]);
  }
  give(WHEAT, goods.get(WHEAT)!.left, dayOf(goods.get(WHEAT)!));

  // Fuel for what the ovens have to bake, and some to go on with: coal there is first, logs for the rest; where coal is dug, coal for all of it.
  const ovens = m.shops.filter((s) => s.fuel !== undefined && s.slots > 0 && DISHES.some(([dish]) => can(s, dish)));
  const baking = (s: Shop) => DISHES.reduce((n, [dish]) => n + (tasks.get(s.anchor)!.left.get(dish) ?? 0), 0);
  const burnt = { [COAL]: [] as Ask[], [WOOD]: [] as Ask[] };
  const mined = makers(COAL).length > 0;
  let coal = Math.max(0, have(COAL) - trade(COAL));
  for (const s of ovens) {
    const seconds = Math.max(0, (DISHES.reduce((n, [dish]) => n + plans(s, dish), 0) + (daily * RAW_KEPT) / ovens.length) * BAKE_BREAD - s.fuel!);
    const lumps = Math.ceil(seconds / COAL_BURNS - 1e-9);
    const got = Math.min(lumps, coal);
    coal -= got;
    burnt[COAL].push({ who: s.anchor, n: mined ? lumps : got });
    burnt[WOOD].push({ who: s.anchor, n: Math.ceil(Math.max(0, seconds - got * COAL_BURNS) / LOG_BURNS - 1e-9) });
  }
  const logsBurnt = burnt[WOOD].reduce((n, a) => n + a.n, 0);
  const fuel = fuelOf(m.have);
  const soon = Math.min(ovens.reduce((n, s) => n + baking(s), 0), daily * RAW_KEPT);
  const fuelShort = Math.max(0, Math.ceil((soon * BAKE_BREAD - ovens.reduce((n, s) => n + s.fuel!, 0) - fuel) / LOG_BURNS - 1e-9));

  // What the ovens wait for is not built with, as long as more is felled.
  const fuelKept = WOODS.some((wood) => makers(wood).length) ? Math.max(0, Math.ceil((soon * BAKE_BREAD - ovens.reduce((n, s) => n + s.fuel!, 0) - Math.max(0, have(COAL) - trade(COAL)) * COAL_BURNS) / LOG_BURNS - 1e-9)) : 0;

  // Weapons, where there is a smithy: some of each kept, one for every soldier at least; then the iron for the swords, and what goes with it all.
  const forged = { [COAL]: [] as Ask[], [WOOD]: [] as Ask[], [ANY_STONE]: [] as Ask[], [IRON_ORE]: [] as Ask[] };
  if (m.shops.some((s) => s.kind === 'smithy')) {
    const armed = Math.max(Math.ceil(WEAPONS_KEPT * plenty), m.soldiers ?? 0);
    for (const kind of [...WEAPONS, IRON]) {
      if (!makers(kind).length && !have(kind) && !trade(kind)) continue;
      const good = settle(kind, [...(kind === IRON ? askedBy(SWORD) : []), { who: 'trade', n: trade(kind) }, { who: 'store', n: !makers(kind).length ? 0 : kind === IRON ? IRON_KEPT : armed }]);
      give(kind, good.left, dayOf(good));
      const making = askedBy(kind);
      const part = partOf(kind);
      if (part === COAL || part === WOOD) forged[part].push(...making);
      if (kind === IRON) forged[IRON_ORE].push(...making);
      else if (kind === SPEAR) forged[ANY_STONE].push(...making);
      else if (kind === BOW) forged[WOOD].push(...making);
    }
  }
  /** What goes with the things each smithy makes, all of a kind together. */
  const toForge = (kind: keyof typeof forged): Ask[] => m.shops.map((s) => ({ who: s.anchor, n: forged[kind].reduce((n, a) => n + (a.who === s.anchor ? a.n : 0), 0) })).filter((a) => a.n > 0);
  const inForge = (kind: keyof typeof forged): number => forged[kind].reduce((n, a) => n + a.n, 0);

  // Logs: some of a wood of their own, the rest of any.
  const own = WOODS.map((wood) => m.sites.reduce((n, [k, c]) => n + (k === wood ? c : 0), 0) + trade(wood));
  const any = m.sites.reduce((n, [k, c]) => n + (k === WOOD ? c : 0), 0) + logsBurnt + inForge(WOOD);
  const saws = makersOfWood(m.shops);
  const spare = WOODS.reduce((n, wood, k) => n + Math.max(0, have(wood) - own[k]), 0);
  const keep = saws ? Math.ceil(builtWith(LOGS_KEPT, m.people) * plenty) : 0;
  const built = m.sites.reduce((n, [k, c]) => n + (k === WOOD || isWood(k) ? c : 0), 0);
  const logs = settle(WOOD, [{ who: 'build', n: built }, ...burnt[WOOD], ...toForge(WOOD), { who: 'trade', n: WOODS.reduce((n, wood) => n + trade(wood), 0) }, { who: 'store', n: keep }], WOODS.reduce((n, wood) => n + have(wood), 0));
  const rest = Math.max(0, any + (logs.left ? keep : 0) - spare);
  const fellers = WOODS.map((wood) => (makers(wood).length ? Infinity : 0));
  const split = shareOut(rest, fellers);
  const splitDay = shareOut(Math.max(0, any + keep - spare), fellers);
  logs.left = 0;
  WOODS.forEach((wood, k) => {
    const mine = Math.max(0, own[k] - have(wood));
    logs.left += mine + split[k];
    give(wood, mine + split[k], mine + splitDay[k]);
  });
  // Of any wood, and nobody to fell any: still missing.
  logs.left += rest - split.reduce((n, k) => n + k, 0);

  // Stones and ores, where there are mines: stones as logs, some of a rock of their own, the rest of any.
  if (m.shops.some((s) => s.kind === 'mine')) {
    const ownStone = STONES.map((rock) => m.sites.reduce((n, [k, c]) => n + (k === rock ? c : 0), 0) + trade(rock));
    const anyStone = m.sites.reduce((n, [k, c]) => n + (k === ANY_STONE ? c : 0), 0) + inForge(ANY_STONE);
    const spareStone = STONES.reduce((n, rock, k) => n + Math.max(0, have(rock) - ownStone[k]), 0);
    const keepStone = Math.ceil(builtWith(STONES_KEPT, m.people) * plenty);
    const stones = settle(
      ANY_STONE,
      [{ who: 'build', n: m.sites.reduce((n, [k, c]) => n + (k === ANY_STONE || isStone(k) ? c : 0), 0) }, ...toForge(ANY_STONE), { who: 'trade', n: STONES.reduce((n, rock) => n + trade(rock), 0) }, { who: 'store', n: keepStone }],
      STONES.reduce((n, rock) => n + have(rock), 0),
    );
    const restStone = Math.max(0, anyStone + (stones.left ? keepStone : 0) - spareStone);
    const diggers = STONES.map((rock) => (makers(rock).length ? Infinity : 0));
    const splitStone = shareOut(restStone, diggers);
    const stoneDay = shareOut(Math.max(0, anyStone + keepStone - spareStone), diggers);
    stones.left = restStone - splitStone.reduce((n, k) => n + k, 0);
    STONES.forEach((rock, k) => {
      const mine = Math.max(0, ownStone[k] - have(rock));
      stones.left += mine + splitStone[k];
      give(rock, mine + splitStone[k], mine + stoneDay[k]);
    });
  }
  if (m.shops.some((s) => s.kind === 'mine' || s.kind === 'smithy')) {
    for (const ore of [COAL, IRON_ORE] as const) {
      if (!makers(ore).length && !have(ore) && !trade(ore) && !forged[ore].length) continue;
      const good = settle(ore, [...(ore === COAL ? burnt[COAL] : []), ...toForge(ore === COAL ? COAL : IRON_ORE), { who: 'trade', n: trade(ore) }, { who: 'store', n: Math.ceil(ORE_KEPT * plenty) }]);
      give(ore, good.left, dayOf(good));
    }
  }

  for (const s of m.shops) {
    const task = tasks.get(s.anchor)!;
    let work = 0;
    let could = 0;
    let lacks = 0;
    let most = 0;
    // What there is of what goes with the things a smithy makes, shared by all of them.
    const parts = { [COAL]: have(COAL), [WOOD]: WOODS.reduce((k, wood) => k + have(wood), 0) };
    let fire = 0;
    for (const [kind, n] of task.left) {
      if (!n) continue;
      task.total += n;
      const from = rawOf(kind);
      const part = s.kind === 'smithy' ? partOf(kind) : 0;
      const raw = from.length ? Math.min(n, from.reduce((all, k) => all + have(k), 0)) : s.ripe?.(kind) === false ? 0 : n;
      const can = part === COAL || part === WOOD ? Math.min(raw, parts[part] + (s.parts?.(part) ?? 0)) : raw;
      if (part === COAL || part === WOOD) parts[part] = Math.max(0, parts[part] - can);
      if (needsFire(kind)) fire += can * secondsOf(kind);
      else work += can * secondsOf(kind);
      could += can;
      if (!can && from.length && n > most) {
        most = n;
        lacks = raw ? part : kind === SPEAR ? ANY_STONE : kind === BOW ? WOOD : from[from.length - 1];
      }
    }
    task.unbuilt = task.total > 0 && !s.slots;
    if (!could && task.total > 0) task.lacks = lacks;
    if (s.fuel !== undefined && could > 0 && s.fuel < BAKE_BREAD && !fuel) {
      // Nothing to burn: one of them sees to that (see fuel.ts), and more are of no use.
      task.cold = true;
      work = 0;
    }
    task.fuels = (s.kind === 'sawmill' && logsBurnt > WOODS.reduce((n, wood) => n + have(wood), 0) && WOODS.some((wood) => !!task.left.get(wood))) || (s.kind === 'mine' && fuelShort > 0 && !!task.left.get(COAL));
    const asked = [...task.left].filter(([, n]) => n > 0).map(([kind]) => ({ kind, good: goodOf({ goods }, kind)! }));
    // A farm grows for the animals only when nobody bakes what it grows.
    const burns = (kind: number) => kind === COAL || (isWood(kind) && logsBurnt > 0);
    task.urgent = !asked.length ? 2 : s.kind === 'sawmill' || s.kind === 'mine' || s.kind === 'smithy' ? (s.kind !== 'smithy' && asked.some(({ kind }) => burns(kind)) ? 1 : 2) : s.kind === 'farm' && !daily ? 1 : 0;
    task.stocked = Math.min(1, ...asked.map(({ good }) => good.have / Math.max(1, good.need)));
    task.hands = Math.min(s.slots, Math.max(Math.ceil(work / Math.max(1, m.work)) + Math.min(s.fire ?? 0, Math.ceil(fire / Math.max(1, m.work))), could || s.chores ? 1 : 0));
    task.crew = Math.min(s.slots * SHIFTS, Math.max(FULL_CREW, Math.ceil((s.beds ?? 0) / BEDS_EACH)));
    // Led, they do what is asked for; left to themselves, whatever they can.
    const free = !s.led && s.slots > 0 && s.makes.some((kind) => s.allows(kind) > 0 && (rawOf(kind).length ? rawOf(kind).some((k) => have(k) > 0) : s.ripe?.(kind) !== false));
    task.busy = task.hands > 0 || !!s.tends || free;
  }
  return { goods, tasks, orders: ordersFor(goods, tasks, m.shops), fed: daily > 0 ? ready / daily : Infinity, fuelShort, fuelKept };
}

/** How far apart two working buildings are, in cells. */
const apart = (a: number, b: number): number => Math.max(Math.abs(CELL_DC[a] - CELL_DC[b]), Math.abs(CELL_DR[a] - CELL_DR[b]));

/**
 * Who orders how many of what of whom: what the store does not have for the
 * buildings with a leader goes to those that are to make it today, the nearest
 * first. What a building makes for itself (a smithy its iron) is no order.
 */
function ordersFor(goods: ReadonlyMap<number, Good>, tasks: ReadonlyMap<number, Task>, shops: readonly Shop[]): DayOrder[] {
  const out: DayOrder[] = [];
  const led = new Set(shops.filter((s) => s.led).map((s) => s.anchor));
  for (const { kind, asks, have } of goods.values()) {
    const wants = asks.flatMap((a) => (typeof a.who === 'number' ? [{ by: a.who, n: a.n }] : []));
    if (!wants.some((w) => led.has(w.by))) continue;
    // Builders, traders, animals and beds have theirs of the store too.
    const others = asks.reduce((n, a) => n + (typeof a.who === 'number' || a.who === 'store' ? 0 : a.n), 0);
    shareOut(Math.max(0, have - others), wants.map((w) => w.n)).forEach((n, k) => (wants[k].n -= n));
    const makes = shops
      .map((s) => ({ of: s.anchor, n: [...tasks.get(s.anchor)!.day].reduce((n, [made, k]) => n + (made === kind || (kind === WOOD && isWood(made)) || (kind === ANY_STONE && isStone(made)) ? k : 0), 0) }))
      .filter((s) => s.n > 0);
    const pairs = wants.flatMap((w) => makes.map((s) => ({ w, s, far: w.by === s.of ? -1 : apart(w.by, s.of) }))).sort((a, b) => a.far - b.far || a.w.by - b.w.by || a.s.of - b.s.of);
    for (const { w, s } of pairs) {
      const n = Math.min(w.n, s.n);
      if (n <= 0) continue;
      w.n -= n;
      s.n -= n;
      if (w.by !== s.of && led.has(w.by)) out.push({ kind, by: w.by, of: s.of, n });
    }
    for (const w of wants) if (w.n > 0 && led.has(w.by)) out.push({ kind, by: w.by, of: NOBODY, n: w.n });
  }
  return out;
}

const makersOfWood = (shops: readonly Shop[]) => shops.some((s) => s.kind === 'sawmill' && s.makes.some(isWood));

/** The first `n` of what is asked for, by whom; and all but those. */
function clip(asks: readonly Ask[], n: number): Ask[] {
  return asks.map(({ who, n: k }) => {
    const got = Math.min(k, Math.max(0, n));
    n -= got;
    return { who, n: got };
  });
}
function over(asks: readonly Ask[], n: number): Ask[] {
  return clip(asks, n).map((a, k) => ({ who: a.who, n: asks[k].n - a.n }));
}

/** Whether there is far more of a thing than anybody asks for, and none is to be made. */
export const isGlut = (good: Good | undefined): boolean => !!good && !good.left && good.have >= GLUT && good.have > 2 * good.need;

/** The good a kind of thing is counted with: logs of every wood together. */
export const goodOf = (market: Pick<Market, 'goods'>, kind: number): Good | undefined => market.goods.get(isWood(kind) ? WOOD : isStone(kind) ? ANY_STONE : kind);

/** What is wrong at a working building, for the sign over it: a thing missing, no oven, too few people, or too much of what it makes. */
export type Trouble = { why: 'input'; kind: number } | { why: 'oven' } | { why: 'fuel' } | { why: 'hands'; n: number } | { why: 'glut'; kind: number };
export function troubleOf(market: Market, shop: Shop, hands: number): Trouble | null {
  const task = market.tasks.get(shop.anchor);
  if (!task) return null;
  if (task.unbuilt) return { why: 'oven' };
  if (task.cold) return { why: 'fuel' };
  if (task.lacks) return { why: 'input', kind: task.lacks };
  if (task.total > 0 && hands < task.hands) return { why: 'hands', n: task.hands - hands };
  if (task.total > 0) return null;
  const much = shop.makes.find((kind) => isGlut(goodOf(market, kind)));
  return much ? { why: 'glut', kind: isWood(much) ? LOG : much } : null;
}

/** The sign over a working building in words, with the thing it is about (0: none); yellow for too much of it, red for the rest. */
export interface TroubleSign {
  text: string;
  thing: number;
  people: boolean;
  yellow: boolean;
}

/** What the sign over a working building says: no room to put things down first, then its trouble; null when all is well. */
export function signOf(post: { kind: WorkKind; stalled: boolean; flooded?: boolean; headless?: boolean; trouble?: Trouble | null }): TroubleSign | null {
  const sign = (text: string, more: Partial<TroubleSign> = {}): TroubleSign => ({ text, thing: 0, people: false, yellow: false, ...more });
  if (post.flooded) return sign('Затоплено');
  // An office of the border nobody runs gives no land.
  if (post.headless) return sign('Немає керівника', { people: true });
  if (post.stalled) return sign('Немає місця');
  const t = post.trouble;
  if (!t) return null;
  if (t.why === 'oven') return sign(post.kind === 'mill' ? 'Немає жорен' : 'Немає печі');
  if (t.why === 'fuel') return sign('Немає палива', { thing: LOG });
  if (t.why === 'hands') return sign(`Бракує людей: ${t.n}`, { people: true });
  // Too many logs of one wood is too many logs, and so with stones: they are counted together.
  const of = ITEM_OF[t.why === 'glut' && isWood(t.kind) ? WOOD : t.why === 'glut' && isStone(t.kind) ? ANY_STONE : t.kind];
  return t.why === 'glut' ? sign(`Забагато ${of}`, { thing: t.kind, yellow: true }) : sign(`Бракує ${of}`, { thing: t.kind === WOOD ? LOG : t.kind === ANY_STONE ? STONE : t.kind });
}

// ---- Whether there are beds and ovens enough to feed everyone ----

/** What a country has to feed its people with, a day of theirs at a time. */
export interface Larder {
  people: number;
  /** Meals each takes in a day (0: nobody needs food). */
  meals: number;
  /** Seconds of a day people are up and working. */
  work: number;
  /** Food ready to eat, and what there is to bake more of. */
  ready: number;
  raw: number;
  /** What each bed gives to eat a harvest, those still to be tilled among them. */
  beds: readonly number[];
  /** Ovens, those still to be built among them. */
  ovens: number;
  /** Things to bake that come from elsewhere: fishermen at work, and pieces of meat a day. */
  fishers: number;
  meat: number;
  /** Sheaves its animals eat in a day, but for the straw that comes with people's grain; and what there is to feed them with. */
  feed?: number;
  fodder?: number;
}

/** How many more beds and ovens a country needs. */
export interface FoodLacks {
  beds: number;
  ovens: number;
}

/**
 * How many beds and ovens are missing for everyone to be fed day after day, the animals too,
 * once less than a day's food (or as many as `days`) is left (a country living on what it has in
 * store has time). A bed is cut about once a day: what is sown on it takes
 * most of that to ripen. Whatever people eat comes out of an oven.
 */
export function foodLacks(l: Larder, days = 1): FoodLacks {
  const daily = l.people * l.meals;
  const short = (need: number, made: number, each: number): number => Math.max(0, Math.ceil((need - made) / each - 1e-9));
  const lacking = (need: number, there: number): number => (there < need * days ? need : 0);
  const grown = l.beds.reduce((n, k) => n + k, 0);
  const each = l.beds.length ? grown / l.beds.length : PLANTS;
  const baked = l.work / BAKE_BREAD;
  // Fish and meat feed people only.
  const eaten = Math.max(0, lacking(daily, l.ready + l.raw) - (l.fishers * l.work) / secondsOf(FISH) - l.meat);
  return {
    beds: short(eaten + lacking(l.feed ?? 0, l.fodder ?? 0), grown, each),
    ovens: short(lacking(daily, l.ready), l.ovens * baked, baked),
  };
}

// ---- Bosses and those they take on ----

/** How long (seconds) a boss keeps people taken on after there is no more work for them, so that nobody comes and goes all the time. */
export const KEEP_HIRED = 600;

/** Working buildings in the order people are taken on for them: what feeds the country first, from the oven back. */
const RANK: Record<WorkKind, number> = { bakery: 0, mill: 1, farm: 2, port: 3, sawmill: 4, mine: 5, smithy: 6, district: 7 };
export const byRank = (a: { kind: WorkKind; anchor: number }, b: { kind: WorkKind; anchor: number }) => RANK[a.kind] - RANK[b.kind] || a.anchor - b.anchor;

/** So many work in a building when the steward has people to spare, and at most so many for each oven or pair of millstones there (they work in turns), or one for so many beds of a big farm; and how long (seconds) a crew stays after its building last had work. */
export const FULL_CREW = 12;
const SHIFTS = 3;
const BEDS_EACH = 4;
const CREW_STAYS = DAY;
/** When a building last had work, kept among those with nothing to do (`Idle`): under this less its cell. */
const WORKED = -10000;

/** People taken on for each building led (and for each of the steward's chores): how many, and since when some of them are not needed (null: all are). */
export type Hired = Map<number, { n: number; since: number | null }>;

/** How long (seconds) a building's workers have nothing to do before a boss of another may borrow them. */
export const LEND_AFTER = 60;
/** Since when the workers of each building have had nothing to do; kept from one time to the next, like `Hired`. */
export type Idle = Map<number, number>;

/** What the steward takes people on for besides the working buildings, kept with these numbers among those taken on (`Hired`). */
export const CARRY = -1;
export const BUILD = -2;
export const GATHER = -3;
/** Since when there are more carriers and builders than there is work for, kept there too. */
const IDLE_CARRY = -6;
const IDLE_BUILD = -7;
/** Those taken on for the chores beyond what these need, while nobody else has any work for them. */
const MORE_CARRY = -8;
const MORE_BUILD = -9;
const MORE_GATHER = -10;
/** Since when there is a famine, kept among those with nothing to do (`Idle`). */
const HUNGER = -5;
/** How much there is of what each building makes (see Task.stocked), as it was last counted, kept there too: under this less its cell. */
const STOCKED = -20;
const STOCK_STEP = 0.25;
/** The buildings the steward put a boss in, kept there too: under this less its cell. */
const APPOINTED = -5000;
/** So many at work in a building take a boss: the steward puts one of them in charge, for as long as anybody works there. */
export const BOSS_FROM = 2;

/** How many people the city has work for as carriers, builders and gatherers, those the player put there among them. */
export interface Chores {
  carry: number;
  build: number;
  gather: number;
  /** So much lies about that somebody has to carry before anything more is made. */
  heaped: boolean;
  /** How many there is something to do for at all: that many do it when they have no other work, and it is done sooner. */
  most?: { carry: number; build: number; gather: number };
}

/** Things a carrier is taken on for, and how many of them lying about are too many. */
const CARRIED = 18;
/** The same while there are people to spare, and how many of those build at one site. */
const CARRIED_LEAST = 4;
const BUILDERS_MOST = 6;
/** The part of the people who carry when they have no other work, whether anything lies about just now or not. */
const CARRIERS_READY = 0.15;

/**
 * What a city needs besides its working buildings: `loose` things lying about
 * that there is room for in the warehouses, trades to `fetch`, building
 * `sites` that can go on, and `marks` to gather, with `adults` people. While
 * the sites are `short` of logs or stones more of them gather.
 */
export function choresOf(adults: number, loose: number, fetch: boolean, sites: number, marks: number, short = false): Chores {
  const most = (share: number, n: number) => Math.min(Math.max(1, Math.ceil(adults * share)), n);
  return { carry: most(0.3, Math.max(Math.ceil(loose / CARRIED), fetch ? 1 : 0)), build: most(0.35, sites * 2), gather: most(short ? 0.5 : 0.25, Math.ceil(marks / 2)), heaped: loose >= CARRIED, most: { carry: Math.ceil(loose / CARRIED_LEAST), build: sites * BUILDERS_MOST, gather: marks } };
}

/** Whether building sites are short of logs or stones there are too few of, by what they lack (`sites`) and what there is (`have`). */
export function waitsForThings(sites: readonly (readonly [number, number])[], have: readonly number[]): boolean {
  const short = (is: (kind: number) => boolean, any: number) => sites.reduce((n, [kind, k]) => n + (kind === any || is(kind) ? k : 0), 0) > amountOf(have, any);
  return short(isWood, WOOD) || short(isStone, ANY_STONE);
}

export interface Crew {
  /** Jobs with those taken on among the workers: [unemployed, transport, building, workers, steward, army]. */
  jobs: JobCounts;
  /** People each working building gets of all these. */
  wants: Map<number, number>;
  /** Buildings with somebody to be their boss (those the steward put in charge, `appointed`, among them), and how many each took on. */
  bosses: Set<number>;
  appointed: Set<number>;
  hired: Map<number, number>;
  /** Buildings a boss or the steward leads. */
  led: Set<number>;
  /** How many more each would take on if anybody were free. */
  missing: Map<number, number>;
  /** How many of the workers the player put there each building's lent to others now, and how many of those with no building (SPARE). */
  lent: Map<number, number>;
  /** Whether there is a famine, and how many the steward took from other work to see to the food. */
  famine: boolean;
  moved: number;
  /** How many people the steward has no need of: they work all the same as long as there is a place for them (see Task.crew). */
  spare: number;
  /** How many more they are than there are places for in the buildings with work. */
  unplaced: number;
}

/** Workers with no building of their own, among those lent (`Crew.lent`). */
export const SPARE = -4;

/**
 * Has the bosses take people on, and the steward, where `chores` says what else the city needs. `jobs` as the player shared them out, `posts`
 * the working buildings with the workers the player wants there, in the order
 * they are filled. A boss is one of the workers of the building; where the
 * player put nobody, someone they took on. `hired` and `idle` are kept from one
 * time to the next (`dismissed`: a boss the steward had put there was sent away by the player); `marks` is how many workers with no building have something
 * to gather, and `fed` for how many days there is food (see Market); `first`
 * is what the player has the workers do before the rest, and `called` how many
 * were born for each work (see callings.ts): of the places any spare hands
 * could fill, those get somebody first that somebody was born for.
 */
export function crewOf(
  jobs: Readonly<JobCounts>,
  posts: readonly { anchor: number; kind: WorkKind; want: number; boss: boolean; dismissed?: boolean }[],
  tasks: ReadonlyMap<number, Task> | null,
  hired: Hired,
  t: number,
  chores: Chores | null = null,
  marks = Infinity,
  idle: Idle = new Map(),
  fed = Infinity,
  first: First | undefined = undefined,
  called: ReadonlyMap<Calling, number> | null = null,
): Crew {
  let [free, carry, build, work] = jobs;
  if (fed < FAMINE) idle.set(HUNGER, idle.get(HUNGER) ?? t);
  else if (fed >= FAMINE_OVER) idle.delete(HUNGER);
  const famine = !!chores && idle.has(HUNGER);
  const wants = new Map<number, number>();
  let spare = work;
  for (const p of posts) {
    const got = Math.min(p.want, spare);
    spare -= got;
    wants.set(p.anchor, got);
  }
  // Where people go first: what the player chose, then food, then fuel and fodder, then the rest; in each, where there is least of what is made.
  const place = (p: { anchor: number; kind: WorkKind }): number => (worksFirst(p.kind, first) ? -1 : (tasks?.get(p.anchor)?.urgent ?? 0));
  // How much there is counts anew only once it changed a good deal, so that nobody goes to and fro between two that are nearly alike.
  const stocked = new Map<number, number>();
  for (const { anchor } of posts) {
    const now = tasks?.get(anchor)?.stocked ?? 0;
    const was = idle.get(STOCKED - anchor);
    if (was === undefined || Math.abs(now - was) >= STOCK_STEP) idle.set(STOCKED - anchor, now);
    stocked.set(anchor, idle.get(STOCKED - anchor)!);
  }
  const ranked = posts.filter((p) => p.boss || chores).sort((a, b) => place(a) - place(b) || stocked.get(a.anchor)! - stocked.get(b.anchor)! || byRank(a, b));
  // An office of the border makes nothing, but without somebody in it the land it gives is lost.
  const offices = new Set(posts.filter((p) => p.kind === 'district').map((p) => p.anchor));
  const needed = (anchor: number) => (offices.has(anchor) ? 1 : (tasks?.get(anchor)?.hands ?? 0));
  // With people wanted elsewhere, those taken on for a building with nothing to do go sooner.
  const pressed = ranked.reduce((n, p) => n + Math.max(0, needed(p.anchor) - wants.get(p.anchor)!), 0) > free + Math.max(0, spare - marks);
  const ask = (key: number, need: number) => {
    const was = hired.get(key);
    if (!was || need >= was.n) hired.set(key, { n: need, since: null });
    else if (was.since === null) was.since = t;
    else if (t - was.since >= (pressed && tasks?.get(key)?.busy === false ? LEND_AFTER : KEEP_HIRED)) hired.set(key, { n: need, since: null });
  };
  for (const p of ranked) {
    const own = wants.get(p.anchor)!;
    // A boss is there even with nothing to do; the steward sends nobody for nothing, bosses neither.
    ask(p.anchor, Math.max(own || !p.boss || chores ? 0 : 1, needed(p.anchor) - own));
  }
  if (chores) {
    ask(CARRY, Math.max(0, chores.carry - carry));
    ask(BUILD, Math.max(0, chores.build - build));
    ask(GATHER, Math.max(0, chores.gather - spare));
  }
  for (const key of [...hired.keys()]) if (key < 0 ? !chores : !ranked.some((p) => p.anchor === key)) hired.delete(key);
  // Workers a boss may borrow: those with nothing to do, but not a building's boss.
  const lent = new Map<number, number>();
  const loans: { from: number; n: number }[] = [];
  for (const p of posts) {
    const own = wants.get(p.anchor)!;
    if (!own || !tasks || tasks.get(p.anchor)?.busy !== false) {
      idle.delete(p.anchor);
      continue;
    }
    if (!idle.has(p.anchor)) idle.set(p.anchor, t);
    if (t - idle.get(p.anchor)! >= LEND_AFTER) loans.push({ from: p.anchor, n: own - (p.boss ? 1 : 0) });
  }
  let loose = Math.max(0, spare - marks);
  const lend = (from: number) => lent.set(from, (lent.get(from) ?? 0) + 1);
  const kinds = new Map(posts.map((p) => [p.anchor, p.kind]));
  /** Whether a building is to do with food, or brings in what the ovens burn while they have none. */
  const feeds = (key: number) => key >= 0 && (RANK[kinds.get(key)!] < RANK.sawmill || !!tasks?.get(key)?.fuels);
  // Who may leave other work in a famine: workers of sawmills and mines but the last boss, those gathering, builders and carriers but for one (and as many carriers as it takes).
  const others = famine ? posts.filter((p) => !feeds(p.anchor) && p.kind !== 'district') : [];
  let gathering = famine ? Math.min(spare, marks) : 0;
  let builders = famine ? build - 1 : 0;
  let carriers = famine ? carry - Math.max(1, chores!.carry) : 0;
  let moved = 0;
  /** Takes somebody off other work: whether there was anybody. */
  const pull = (): boolean => {
    const from = others.filter((p) => wants.get(p.anchor)! > (p.boss ? 1 : 0)).sort((a, b) => wants.get(b.anchor)! - wants.get(a.anchor)!)[0];
    if (from) {
      lend(from.anchor);
      wants.set(from.anchor, wants.get(from.anchor)! - 1);
    } else if (gathering > 0) {
      gathering--;
      lend(SPARE);
    } else if (builders > 0 && build > 1) {
      builders--;
      build--;
      work++;
    } else if (carriers > 0 && carry > 1) {
      carriers--;
      carry--;
      work++;
    } else return false;
    moved++;
    return true;
  };
  /** Finds somebody for a building (or a chore): whether there was anybody. */
  const take = (key: number): boolean => {
    // Workers with nothing to do go only to a building.
    const shop = key >= 0;
    if (shop && loose > 0) {
      loose--;
      lend(SPARE);
      return true;
    }
    if (free > 0) {
      free--;
      if (key === CARRY) carry++;
      else if (key === BUILD) build++;
      else work++;
      return true;
    }
    const loan = shop && loans.find((l) => l.n > 0 && l.from !== key && wants.get(l.from)! > 0);
    if (!loan) {
      if (key !== CARRY && restCarry > 0 && carry > 1) {
        restCarry--;
        carry--;
      } else if (key !== BUILD && restBuild > 0 && build > 1) {
        restBuild--;
        build--;
      } else return famine && feeds(key) && pull();
      if (key === CARRY) carry++;
      else if (key === BUILD) build++;
      else work++;
      return true;
    }
    loan.n--;
    lend(loan.from);
    wants.set(loan.from, wants.get(loan.from)! - 1);
    return true;
  };
  const got = new Map<number, number>();
  // Carriers and builders with nothing to do lend a hand too, for the steward: all but one of each.
  const resting = (key: number, n: number): number => {
    if (!chores || n <= 0) idle.delete(key);
    else if (!idle.has(key)) idle.set(key, t);
    return idle.has(key) && t - idle.get(key)! >= LEND_AFTER ? n : 0;
  };
  let restCarry = resting(IDLE_CARRY, chores ? carry - Math.max(1, chores.carry) : 0);
  let restBuild = resting(IDLE_BUILD, chores ? build - Math.max(1, chores.build) : 0);
  /** Takes on one more for a building or a chore, if it still wants any and there is anybody. */
  const add = (key: number): boolean => {
    if ((got.get(key) ?? 0) >= hired.get(key)!.n || !take(key)) return false;
    got.set(key, (got.get(key) ?? 0) + 1);
    if (key >= 0) wants.set(key, wants.get(key)! + 1);
    return true;
  };
  /** One each in turn, until none of them gets any. */
  const share = (keys: readonly number[]): void => {
    while (keys.map(add).some((ok) => ok));
  };
  const empty = ranked.filter((p) => !wants.get(p.anchor)).map((p) => p.anchor);
  // In a famine food comes first, with somebody to carry it and to build what it takes.
  if (famine) {
    if (!carry) add(CARRY);
    if (!build) add(BUILD);
    const food = ranked.filter((p) => feeds(p.anchor)).map((p) => p.anchor);
    for (const key of food) if (!wants.get(key)) add(key);
    share(food);
  }
  // Then one each to those with nobody, so that no building is left empty while another has many, and to the chores.
  if (chores?.heaped && !carry) add(CARRY);
  for (const key of empty) if (!wants.get(key)) add(key);
  if (chores) for (const key of [CARRY, BUILD, GATHER]) if (!got.get(key)) add(key);
  // Then all they want to each lot in turn: those that come first, and of these where there is least; the chores with the rest.
  const lots = new Map<string, number[]>();
  for (const p of ranked) {
    const lot = `${place(p)} ${stocked.get(p.anchor)}`;
    lots.set(lot, [...(lots.get(lot) ?? []), p.anchor]);
  }
  const ordered = [...lots.values()];
  const feeding = ordered.filter(([key]) => place({ anchor: key, kind: kinds.get(key)! }) < 1);
  for (const lot of feeding) share(lot);
  if (chores) share([CARRY]);
  for (const lot of ordered) if (!feeding.includes(lot)) share(lot);
  if (chores) share([BUILD, GATHER]);
  // Whoever is still left goes where there is something to do that nobody is asked for (saplings to plant).
  if (chores) {
    for (const p of ranked) {
      if (free <= 0) break;
      if (wants.get(p.anchor) || needed(p.anchor) || !tasks?.get(p.anchor)?.busy) continue;
      free--;
      work++;
      wants.set(p.anchor, 1);
      got.set(p.anchor, 1);
    }
  }
  // Nobody is to be without work who could have some: what there is to carry, build and gather goes the quicker for those left, and the rest fill up the crews of the buildings that have work day after day.
  const extra = free;
  let unplaced = extra;
  if (chores) {
    // (Those that feed the city count as at work from when they are first seen: it eats every day.)
    for (const p of posts) if (needed(p.anchor) > 0 || tasks?.get(p.anchor)?.busy || (RANK[p.kind] < RANK.sawmill && !idle.has(WORKED - p.anchor))) idle.set(WORKED - p.anchor, t);
    const open = ranked.filter((p) => t - (idle.get(WORKED - p.anchor) ?? -Infinity) < CREW_STAYS);
    const { carry: c = 0, build: b = 0, gather: g = 0 } = chores.most ?? {};
    // Carriers first, as many as there are things to carry, and always some at hand: whatever all the others make has to get to a warehouse.
    ask(MORE_CARRY, Math.max(0, Math.max(c, Math.ceil(jobs.slice(0, 4).reduce((n, k) => n + k, 0) * CARRIERS_READY)) - carry));
    ask(MORE_BUILD, Math.max(0, b - build));
    ask(MORE_GATHER, Math.max(0, g - (got.get(GATHER) ?? 0) - spare));
    const more = (key: number): number => {
      const n = Math.min(free, hired.get(key)!.n);
      free -= n;
      return n;
    };
    const room = (anchor: number) => Math.max(0, (tasks?.get(anchor)?.crew ?? 0) - wants.get(anchor)!);
    unplaced = Math.max(0, extra - open.reduce((n, { anchor }) => n + room(anchor), 0));
    carry += more(MORE_CARRY);
    build += more(MORE_BUILD);
    work += more(MORE_GATHER);
    // Then the crews, one each in turn: first as many as were born for that work, then anybody.
    const there = (kind: WorkKind) => posts.reduce((n, p) => n + (p.kind === kind ? wants.get(p.anchor)! : 0), 0);
    for (const heed of called ? [true, false] : [false]) {
      for (let some = true; some && free > 0; ) {
        some = false;
        for (const { anchor, kind } of open) {
          if (free <= 0 || !room(anchor) || (heed && there(kind) >= (called!.get(kind) ?? 0))) continue;
          free--;
          work++;
          wants.set(anchor, wants.get(anchor)! + 1);
          got.set(anchor, (got.get(anchor) ?? 0) + 1);
          some = true;
        }
      }
    }
  }
  const missing = new Map(ranked.map(({ anchor }) => [anchor, hired.get(anchor)!.n - (got.get(anchor) ?? 0)] as const).filter(([, n]) => n > 0));
  const bosses = new Set(ranked.filter((p) => p.boss && wants.get(p.anchor)! > 0).map((p) => p.anchor));
  const appointed = new Set<number>();
  for (const p of posts) {
    const n = wants.get(p.anchor)!;
    if (!chores || p.boss || p.dismissed || !n || (n < BOSS_FROM && !idle.has(APPOINTED - p.anchor))) {
      idle.delete(APPOINTED - p.anchor);
      continue;
    }
    idle.set(APPOINTED - p.anchor, t);
    appointed.add(p.anchor);
    bosses.add(p.anchor);
  }
  const led = chores ? new Set(ranked.map((p) => p.anchor)) : bosses;
  return { jobs: [free, carry, build, work, jobs[4], jobs[5]], wants, bosses, appointed, led, hired: got, missing, lent, famine, moved, spare: chores ? extra : 0, unplaced: chores ? unplaced : 0 };
}
