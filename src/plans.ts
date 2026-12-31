import { GRID_COLS } from './config';
import { DAY } from './daytime';
import { FORGED } from './smithy';
import { DIGS, FISH, FLOUR, GRAIN, MEAT, WHEAT, WOODS, WORKSHOP_RECIPES } from './items';
import { isDeedPlace } from './deeds';
import { isSparedPlace } from './spare';
import { FIRST_PLACE } from './priorities';
import type { Building } from './zones';

// Production plans. For each working building the player can set the most of
// each thing it is to make in a day or in a week of the game (see
// daytime.ts): nothing set, it makes as much as it can; 0, none at all. Once
// that much is made, its workers leave the thing alone until the next day (or
// week) of their country begins, at midnight by its own time.
//
// What a building made is counted whether it has a plan or not, for the day
// and for the week, so that a plan set in the middle of one knows what was
// done already. A thing counts when it comes to be: a log as its tree falls,
// a sheaf as it is cut, a loaf as it goes into the oven. Meat counts as it is
// carried out of the pasture, so that any number of it can be planned: what an
// animal gave over the plan waits there for the next day, and none is
// slaughtered while it does.

/** Days in a week of the game. */
export const WEEK_DAYS = 7;
/** The most a plan can be. */
export const PLAN_MOST = 9999;

/** How a boss takes the player's own numbers. */
export const LIMITED = 1;
export const ALONE = 2;
export type BossWay = typeof LIMITED | typeof ALONE;

/** What the player set for a working building: whether for a week (or a day), and the most of each kind of thing. */
export interface Plan {
  week: boolean;
  max: ReadonlyMap<number, number>;
  /** Whether it has a boss, who sets how much is made by the demand (see market.ts): never over `max` (LIMITED), or by themselves, whatever `max` says but for what is switched off (ALONE). Left out for none. */
  boss?: BossWay;
  /** Without a boss of its own: the numbers wait while the town hall's steward leads it, who sets how much is made (but for what is switched off). */
  aside?: true;
  /** The day (its last four digits) the player took off beds, an oven or the like here: until the day after its end leaders order none (see orders.ts). */
  spared?: number;
}

/** What says in a stored plan that the building has a boss: no kind of thing has this number (see items.ts), and the server takes it as it takes theirs. */
const BOSS_MARK = 99;
/** With that mark, that there is no boss, but the numbers wait (see Plan.aside). */
const ASIDE = 3;
/** Likewise, what says that leaders are to order nothing for now, with the day that was said. */
const SPARED_MARK = 98;
const DAYS_KEPT = 10000;
/** Where that was once kept for the city itself, among the plans, under a cell no building can have, as FIRST_PLACE is (now it is kept for each cell, see spare.ts). */
export const CITY_PLACE = 9998;
/** In what was made, the number that stands for the fuel in an oven, under the oven's cell. */
const FUEL_MARK = 97;
/** Likewise for the coal and the logs lying ready in a smithy, under its north-west cell. */
const PARTS_MARK = 96;

/** What each working building (by its north-west cell) made of each kind of thing: on day `day`, and in the week of that day so far. */
export interface Tally {
  day: number;
  made: Map<number, Map<number, [day: number, week: number]>>;
  /** The fuel in each bakery's oven, by its cell: seconds of baking (see fuel.ts); left out for none anywhere. */
  fuel?: Map<number, number>;
  /** What lies ready in each smithy (by its north-west cell): lumps of coal and logs (see smithy.ts); left out for none anywhere. */
  parts?: Map<number, [coal: number, logs: number]>;
}

export const noTally = (): Tally => ({ day: 0, made: new Map() });
export const copyTally = (t: Tally): Tally => ({ day: t.day, made: new Map([...t.made].map(([anchor, kinds]) => [anchor, new Map([...kinds].map(([kind, n]) => [kind, [...n]]))])), ...(t.fuel ? { fuel: new Map(t.fuel) } : {}), ...(t.parts ? { parts: new Map([...t.parts].map(([anchor, n]) => [anchor, [...n]])) } : {}) });

const daysAt = (col: number, t: number) => t / DAY + col / GRID_COLS;
/** Which day it is at a column of the map at `t` (server seconds), counted from long ago. */
export const dayAt = (col: number, t: number): number => Math.floor(daysAt(col, t));
export const weekOf = (day: number): number => Math.floor(day / WEEK_DAYS);
/** Real seconds left of the day, or of the week, at a column of the map. */
export function leftOfPeriod(col: number, t: number, week: boolean): number {
  const days = daysAt(col, t);
  const end = week ? (weekOf(Math.floor(days)) + 1) * WEEK_DAYS : Math.floor(days) + 1;
  return (end - days) * DAY;
}

/** Counts `n` things of `kind` made by a building on day `day`. */
export function countMade(t: Tally, day: number, anchor: number, kind: number, n = 1): void {
  if (day > t.day) {
    // A new day begins, and maybe a new week.
    if (weekOf(day) !== weekOf(t.day)) t.made.clear();
    else for (const kinds of t.made.values()) for (const it of kinds.values()) it[0] = 0;
    t.day = day;
  }
  let kinds = t.made.get(anchor);
  if (!kinds) t.made.set(anchor, (kinds = new Map()));
  const it = kinds.get(kind);
  if (it) {
    it[0] += n;
    it[1] += n;
  } else kinds.set(kind, [n, n]);
}

/** How many things of `kind` a building made on day `day`, or in its week. */
export function madeBy(t: Tally, day: number, anchor: number, kind: number, week: boolean): number {
  if (week ? weekOf(day) !== weekOf(t.day) : day !== t.day) return 0;
  return t.made.get(anchor)?.get(kind)?.[week ? 1 : 0] ?? 0;
}

/** How many things of `kind` all the working buildings of a country made on day `day`, or in its week. */
export function madeByAll(t: Tally, day: number, kind: number, week: boolean): number {
  let n = 0;
  for (const anchor of t.made.keys()) n += madeBy(t, day, anchor, kind, week);
  return n;
}

/** Everything the working buildings of a city made on day `day`: how many things of each kind. */
export function madeOn(t: Tally, day: number): Map<number, number> {
  const out = new Map<number, number>();
  if (day !== t.day) return out;
  for (const kinds of t.made.values()) for (const [kind, [n]] of kinds) if (n) out.set(kind, (out.get(kind) ?? 0) + n);
  return out;
}

/**
 * What a thing is made from, step by step back to what grows or is caught:
 * bread of flour, that of grain (`threshed`: only where sheaves are threshed),
 * that of wheat. Each step takes one thing for one.
 */
export function chainOf(kind: number, threshed: boolean): number[] {
  const recipes = [...WORKSHOP_RECIPES.mill, ...WORKSHOP_RECIPES.bakery, [GRAIN, FLOUR], [WHEAT, GRAIN]].filter(([from]) => threshed || from !== GRAIN);
  const out: number[] = [];
  for (let at: number | undefined = kind; (at = recipes.find(([, made]) => made === at)?.[0]) !== undefined; ) out.push(at);
  return out;
}

/** How many more things of `kind` a building is to make: Infinity with nothing set for it. */
export function planLeft(plan: Plan | undefined, t: Tally, day: number, anchor: number, kind: number): number {
  const max = plan?.max.get(kind);
  return max === undefined ? Infinity : Math.max(0, max - madeBy(t, day, anchor, kind, plan!.week));
}

/** How many more things of `kind` the player lets a building make, with its boss or the steward (`steward`), or without: a leader whose plan is their own is held by nothing but what is switched off. */
export const allowed = (plan: Plan | undefined, t: Tally, day: number, anchor: number, kind: number, steward = false): number =>
  plan?.boss === ALONE || (steward && plan?.aside) ? (plan.max.get(kind) === 0 ? 0 : Infinity) : planLeft(plan, t, day, anchor, kind);

/** Whether the limits of a building that somebody leads are the leader's: the player set none, or had them wait. */
/** A plan with a boss put in charge: numbers that waited go on waiting. */
export const withBoss = (old: Plan | undefined): Plan => {
  const { boss, aside, ...plan } = old ?? { week: false, max: new Map<number, number>() };
  return { ...plan, boss: boss === ALONE || aside ? ALONE : LIMITED };
};

export const leaderSets = (plan: Plan | undefined): boolean => !plan || plan.boss === ALONE || !!plan.aside || ![...plan.max.values()].some((n) => n > 0);

/** The mark that leaders are to order nothing for a building for now, made on `day`; and whether it holds on a day. */
export const sparedFrom = (day: number): number => ((day % DAYS_KEPT) + DAYS_KEPT) % DAYS_KEPT;
export const sparedOn = (plan: Plan | undefined, day: number): boolean => plan?.spared !== undefined && sparedFrom(day - plan.spared) <= 1;

/** What a building of a kind can make whatever is round it; a farm's depends on its beds and what is built in it, a mine's on what lies under it (see GameUi.planKinds). */
export function productsOf(kind: Building['kind']): readonly number[] {
  if (kind === 'mill') return [FLOUR];
  if (kind === 'bakery') return [...new Set(WORKSHOP_RECIPES.bakery.map(([, made]) => made))];
  if (kind === 'port') return [FISH];
  if (kind === 'mine') return DIGS;
  if (kind === 'smithy') return FORGED;
  if (kind === 'sawmill') return WOODS;
  return kind === 'farm' ? [GRAIN, MEAT] : [];
}

/** A plan in the database's form (plans/<uid>/<hall key>/s/a<cell>): 'd' or 'w', then '.<kind>-<most>' for each thing, and '.99-1' or '.99-2' with a boss, '.99-3' for numbers that wait, '.98-<day>' for one spared; null for one that says nothing. */
export function encodePlanOf(plan: Plan): string | null {
  if (!plan.week && !plan.max.size && !plan.boss && !plan.aside && plan.spared === undefined) return null;
  return (plan.week ? 'w' : 'd') + [...plan.max].map(([kind, n]) => `.${kind}-${n}`).join('') + (plan.boss ? `.${BOSS_MARK}-${plan.boss}` : plan.aside ? `.${BOSS_MARK}-${ASIDE}` : '') + (plan.spared !== undefined ? `.${SPARED_MARK}-${plan.spared}` : '');
}

export function decodePlanOf(text: unknown): Plan | null {
  if (typeof text !== 'string' || !/^[dw](\.\d{1,2}-\d{1,4})*$/.test(text)) return null;
  const max = new Map<number, number>();
  let boss: BossWay | undefined;
  let aside = false;
  let spared: number | undefined;
  for (const part of text.split('.').slice(1)) {
    const [kind, n] = part.split('-').map(Number);
    if (kind === BOSS_MARK && n === ASIDE) aside = true;
    else if (kind === BOSS_MARK) boss = n === ALONE ? ALONE : LIMITED;
    else if (kind === SPARED_MARK) spared = n;
    else max.set(kind, n);
  }
  return { week: text[0] === 'w', max, ...(boss ? { boss } : {}), ...(aside ? { aside } : {}), ...(spared !== undefined ? { spared } : {}) };
}

/** All of a hall's plans, by building (what its people do first, see priorities.ts, when the player took something off the map, and what its leaders did, see deeds.ts, are kept among them, and are none). */
export function decodePlansOf(value: unknown): Map<number, Plan> {
  const out = new Map<number, Plan>();
  if (!value || typeof value !== 'object') return out;
  for (const [key, text] of Object.entries(value)) {
    const plan = /^a\d{1,4}$/.test(key) && key !== `a${FIRST_PLACE}` && key !== `a${CITY_PLACE}` && !isDeedPlace(Number(key.slice(1))) && !isSparedPlace(Number(key.slice(1))) ? decodePlanOf(text) : null;
    if (plan) out.set(Number(key.slice(1)), plan);
  }
  return out;
}

/** What was made, in the database's form (plans/<uid>/<hall key>/t): '<day>|<cell>:<kind>-<that day>-<that week>,...;<cell>:...'; the fuel in ovens goes first, as '<cell>:97-<seconds>-0'. */
export function encodeTally(t: Tally): string {
  const parts: string[] = [...(t.fuel ?? [])].map(([cell, n]) => `${cell}:${FUEL_MARK}-${n}-0`);
  for (const [anchor, [coal, logs]] of t.parts ?? []) parts.push(`${anchor}:${PARTS_MARK}-${coal}-${logs}`);
  for (const [anchor, kinds] of t.made) if (kinds.size) parts.push(`${anchor}:${[...kinds].map(([kind, [day, week]]) => `${kind}-${day}-${week}`).join(',')}`);
  return `${t.day}|${parts.join(';')}`;
}

export function decodeTally(text: unknown): Tally | null {
  if (typeof text !== 'string') return null;
  const [day, rest] = text.split('|');
  if (!/^\d{1,9}$/.test(day) || rest === undefined) return null;
  const out: Tally = { day: Number(day), made: new Map() };
  for (const part of rest.split(';')) {
    const m = /^(\d{1,4}):([\d,-]+)$/.exec(part);
    if (!m) continue;
    const kinds = new Map<number, [number, number]>();
    for (const it of m[2].split(',')) {
      const n = /^(\d{1,2})-(\d{1,9})-(\d{1,9})$/.exec(it);
      if (n && Number(n[1]) === FUEL_MARK) (out.fuel ??= new Map()).set(Number(m[1]), Number(n[2]));
      else if (n && Number(n[1]) === PARTS_MARK) (out.parts ??= new Map()).set(Number(m[1]), [Number(n[2]), Number(n[3])]);
      else if (n) kinds.set(Number(n[1]), [Number(n[2]), Number(n[3])]);
    }
    if (kinds.size) out.made.set(Number(m[1]), kinds);
  }
  return out;
}
