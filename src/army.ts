// Barracks and their soldiers: how many each barracks wants (its cells in
// staff/, as workers of a working building), and what the soldiers do about
// raids (see raids in people.ts and game-ui.ts): one of them runs to each
// robbed cell, nothing more is given away while they are at it, and once
// the thieves come they are driven off.
//
// Soldiers take turns on watch: two or more of them never all sleep at once.
// While some are up the sleepiest go to bed, by day as well as by night, and
// once rested they relieve the others (see restNow). Those on watch wake the
// rest when there are more thieves than of them. A soldier alone has nobody
// to relieve them and sleeps at night like everyone: nobody hears thieves then.
//
// A commander (командир) is one of the soldiers of a barracks, its oldest, as
// a boss is of a working building's workers (see market.ts), and is kept the
// same way, in the building's plan. They take on people with no job by
// themselves: enough for a soldier to each thief, whom they let go again some
// time after the last thief is gone, and always for two to take turns. From
// the day a war is declared until it is over they keep a tenth of the
// grown-ups under arms (see levy). Where the player wants no soldiers at
// all, somebody they took on is the commander.
//
// Bunks built in barracks (see ovens.ts) are the soldiers' home: whoever has
// one lives and sleeps there and leaves the homes to others.

import { KEEP_HIRED } from './market';
import { WORN_OUT } from './daytime';
import { bakingOvens, ovensIn } from './ovens';
import type { Plan } from './plans';
import { isDoomed } from './sites';
import { ARMY, type JobCounts, type Jobs, STEWARD, UNEMPLOYED } from './work';
import { GENERAL_POST, stanceOf } from './war';
import type { Layout } from './zones';

/** How near a robbed cell (cells) its guard stands, and how near it thieves must come to be driven off. */
export const GUARD_NEAR = 2.2;
export const THIEF_NEAR = 4;
/** Soldiers run to a robbed cell this much faster than people walk. */
export const RUN = 1.6;
/** A guard drives off thieves nobody saw come (their country is not shown here) once they had the time to: this many seconds, and one more for each cell of the way. */
export const UNSEEN = 20;

/** Soldiers a commander has at least: one on watch and one to relieve them. */
export const TURNS = 2;
/** In a war commanders keep one grown-up in this many a soldier, the player's own soldiers among them. */
export const LEVY_ONE_IN = 10;
/** How many soldiers commanders keep for a war among `adults` grown-ups at `now`; none in peace. `war`: when it was declared (both server milliseconds), null for never. */
export const levy = (adults: number, war: number | null | undefined, now: number): number => (typeof war === 'number' && now >= war ? Math.ceil(adults / LEVY_ONE_IN) : 0);
/** From this sleepiness on (see daytime.ts) a soldier goes to bed while others are on watch. */
export const OFF_WATCH = 0.5;

/** A soldier as the watch sees them: how sleepy they are, whether they are called to a robbed cell, and whether they sleep. */
export interface Guard {
  id: number;
  sleepy: number;
  called: boolean;
  abed: boolean;
}

/** Which soldiers taking turns sleep now: about a third of them at a time, as many as leave everyone their sleep, and never all. */
export function restNow(soldiers: readonly Guard[]): Set<number> {
  const worn = soldiers.filter((g) => g.sleepy >= WORN_OUT);
  const able = soldiers.filter((g) => !g.called && g.sleepy < WORN_OUT);
  // Those asleep sleep on till rested; the sleepiest first where that is too many.
  const sleepiest = (a: Guard, b: Guard) => b.sleepy - a.sleepy || a.id - b.id;
  const asleep = able.filter((g) => g.abed && g.sleepy > 0).sort(sleepiest);
  const next = able.filter((g) => !g.abed && g.sleepy >= OFF_WATCH).sort(sleepiest);
  const beds = Math.min(soldiers.length - 1, Math.floor(soldiers.length / 3) + 1);
  return new Set([...worn, ...[...asleep, ...next].slice(0, Math.max(0, beds - worn.length))].map((g) => g.id));
}

/** A country robbed: who robs it, and the cell of its square they take from. */
export interface Alarm {
  id: string;
  cell: number;
}

/** Soldiers wanted in each barracks that stands (by its north-west cell), and the general at GENERAL_POST; those marked to pull down left out. */
export function garrisons(layout: Layout, staff: ReadonlyMap<number, number> | null | undefined, doomed: ((i: number) => boolean) | null): Map<number, number> {
  const out = new Map<number, number>();
  // The general first (see war.ts): a soldier who keeps by the town hall.
  if (stanceOf(staff)) out.set(GENERAL_POST, 1);
  for (const b of layout.buildings) {
    if (b.kind !== 'barracks' || b.planned || isDoomed(b, doomed)) continue;
    const want = staff?.get(b.anchor) ?? 0;
    if (want > 0) out.set(b.anchor, want);
  }
  return out;
}

/** The jobs a country's player shared out, with the soldiers its barracks want. */
export function withArmy(jobs: Partial<Jobs> | null, posts: ReadonlyMap<number, number>): Partial<Jobs> | null {
  let army = 0;
  for (const n of posts.values()) army += n;
  return army ? { ...jobs, army } : jobs;
}

/** The barracks with a commander, those marked to pull down left out. */
export function commanded(layout: Layout, plans: ReadonlyMap<number, Plan> | null | undefined, doomed: ((i: number) => boolean) | null): number[] {
  if (!plans?.size) return [];
  return layout.buildings.filter((b) => b.kind === 'barracks' && !b.planned && plans.get(b.anchor)?.boss && !isDoomed(b, doomed)).map((b) => b.anchor);
}

/** How many soldiers the commanders keep for thieves or a war, and since when (seconds) fewer have been needed. */
export interface Muster {
  needed: number;
  since: number | null;
}

/**
 * How many people with no job the commanders take on, by barracks. `jobs` as
 * the player shared them out, `posts` the soldiers the player wants in each
 * barracks, in the order they are filled; `needed` how many soldiers there are
 * to be in all: one to each thief, or as many as a war takes (see levy), if
 * that is more; `kept` goes from one time to the next.
 * A steward, who has everybody else to give out, leaves them a third of these.
 */
export function musterOf(jobs: Readonly<JobCounts>, posts: ReadonlyMap<number, number>, commanders: readonly number[], needed: number, kept: Muster, t: number): Map<number, number> {
  const out = new Map<number, number>();
  if (!commanders.length || needed >= kept.needed) {
    kept.needed = commanders.length ? needed : 0;
    kept.since = null;
  } else if (kept.since === null) kept.since = t;
  else if (t - kept.since >= KEEP_HIRED) {
    kept.needed = needed;
    kept.since = null;
  }
  let free = jobs[STEWARD] ? Math.ceil(jobs[UNEMPLOYED] / 3) : jobs[UNEMPLOYED];
  const take = (anchor: number) => {
    free--;
    out.set(anchor, (out.get(anchor) ?? 0) + 1);
  };
  // A commander first in each barracks where the player has nobody.
  let left = jobs[ARMY];
  const manned = new Set<number>();
  for (const [anchor, n] of posts) {
    if (left > 0) manned.add(anchor);
    left -= n;
  }
  let soldiers = jobs[ARMY];
  for (const anchor of commanders) {
    if (manned.has(anchor) || free <= 0) continue;
    take(anchor);
    soldiers++;
  }
  for (let k = 0; commanders.length && free > 0 && soldiers < Math.max(TURNS, kept.needed); k++, soldiers++) take(commanders[k % commanders.length]);
  return out;
}

/** The jobs with those the commanders took on among the soldiers. */
export function mustered(jobs: Readonly<JobCounts>, hired: ReadonlyMap<number, number>): JobCounts {
  const out: JobCounts = [...jobs];
  for (const n of hired.values()) {
    out[UNEMPLOYED] -= n;
    out[ARMY] += n;
  }
  return out;
}

/** A barracks for its slider: the soldiers the player wants there, how many of them there are, those its commander took on, and the slider's end. */
export interface Force {
  want: number;
  here: number;
  hired: number;
  most: number;
}

/** The most soldiers the player can want in a barracks: those there and everyone with no job (`idle`; the commander's own were such too), and no fewer than are wanted already. */
export const mostSoldiers = (want: number, here: number, hired: number, idle: number, cap: number): number => Math.max(want, Math.min(cap, here + hired + idle));

/** How many the commander keeps beside the player's `next` soldiers: those are needed less as the player's own grow. */
export const hiredBeside = (f: Force, next: number): number => (f.hired ? Math.max(0, Math.min(f.hired + f.here, f.most) - next) : 0);

/** The number by the slider: the player's soldiers, "3/5" while some have yet to be found, and "1+2" with those the commander took on. */
export function soldiersText(f: Force, next: number): string {
  const hired = hiredBeside(f, next);
  if (next === f.want && f.here < next) return `${f.here}/${next}`;
  return hired ? `${next}+${hired}` : String(next);
}

/** The beds soldiers have in each barracks with bunks built, by its north-west cell; those marked to pull down left out. */
export function bedsIn(layout: Layout, kept: ReadonlyMap<number, string> | null | undefined, doomed: ((i: number) => boolean) | null): Map<number, number> {
  const out = new Map<number, number>();
  if (!kept?.size) return out;
  for (const b of layout.buildings) {
    if (b.kind !== 'barracks' || b.planned || isDoomed(b, doomed)) continue;
    const beds = bakingOvens(ovensIn(b, kept)).length;
    if (beds) out.set(b.anchor, beds);
  }
  return out;
}

/**
 * How many people live in barracks, and need no home: a soldier a bed. `jobs`
 * as the player shared them out, `posts` and `commanders` as for musterOf.
 * Those taken on for thieves or a war are left out: they come and go, and homes are not
 * planned by them.
 */
export function bunked(beds: ReadonlyMap<number, number>, jobs: Readonly<JobCounts>, posts: ReadonlyMap<number, number>, commanders: readonly number[]): number {
  let room = 0;
  for (const n of beds.values()) room += n;
  return room && Math.min(room, mustered(jobs, musterOf(jobs, posts, commanders, 0, { needed: 0, since: null }, 0))[ARMY]);
}

/** What a guard makes of a raid: nobody is there to stop it, someone runs there, or they stand by the cell. */
export type Watch = 'none' | 'coming' | 'there';

/** Whether a guard by the robbed cell drives the thieves off now: `near` how far the nearest thief is from it (null when their country is not shown here), `way` how far the thieves' town hall is, `age` how long the raid has gone on (seconds). */
export const drivesOff = (near: number | null, way: number, age: number): boolean => (near !== null && near <= THIEF_NEAR) || age >= UNSEEN + way * (near === null ? 1 : 3);
