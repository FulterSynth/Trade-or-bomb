import type { Jobs } from './work';

// Cities taken in war. An army that broke into a town hall (see war.ts) stays
// there, and the city is its country's from then on, kept in captures/<hall>:
//   by   the player who took it; w  the same while they hold it; k  what it is now (SATELLITE, ANNEXED, or
//   FREED: it threw them off); at  when that came about; b  the battle;
//   t    when it was annexed; up  the uprising going on (its battle), l  when
//   the last one began; j  how many do each job, of an annexed city.
//
// A satellite keeps its player, name and people, who play on; the country
// that took it draws the border in its own colours, may run everything in it
// as its player may, and alone decides on war and alliances. An annexed city
// is wholly the other country's: its people and its land. What is stored
// about a city stays where it was (under the player who founded it, see
// Hall.home), whoever holds it.
//
// People taken over are unhappy for ASSIMILATION: twice as much where they
// were annexed as in a satellite, less and less as time goes by. In a
// satellite its player may call them to rise: the unhappier they are, the
// more do. They fight the soldiers there for the town hall and, having it,
// must keep it for PROTEST, or an army sent there puts them down.

export const FREED = 0;
export const SATELLITE = 1;
export const ANNEXED = 2;
export type Hold = typeof FREED | typeof SATELLITE | typeof ANNEXED;

/** How long people taken over are unhappy about it (milliseconds). */
export const ASSIMILATION = 3 * 24 * 3600_000;
/** Points of happiness it takes at first from those annexed, and from those of a satellite. */
export const ANNEXED_GRIEF = 40;
export const SATELLITE_GRIEF = 20;
/** From when a satellite was taken until its people can rise, and from when they last rose until they can again (milliseconds). */
export const RISE_AFTER = 24 * 3600_000;
export const RISE_AGAIN = 3 * 24 * 3600_000;
/** How long those risen gather before they storm the town hall, and how long they must hold it (milliseconds). */
export const GATHER = 60_000;
export const PROTEST = 10 * 60_000;

export interface Capture {
  hall: string;
  by: string;
  hold: Hold;
  at: number;
  battle: string;
  annexed: number | null;
  rising: string | null;
  rose: number | null;
  jobs: Partial<Jobs> | null;
}

const isTime = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** A city's capture as stored, or null when it is not one. */
export function readCapture(hall: string, raw: unknown): Capture | null {
  const v = raw as Record<string, unknown> | null;
  if (!v || typeof v.by !== 'string' || !isTime(v.at) || (v.k !== FREED && v.k !== SATELLITE && v.k !== ANNEXED)) return null;
  return {
    hall,
    by: v.by,
    hold: v.k,
    at: v.at,
    battle: typeof v.b === 'string' ? v.b : '',
    annexed: isTime(v.t) ? v.t : null,
    rising: typeof v.up === 'string' ? v.up : null,
    rose: isTime(v.l) ? v.l : null,
    jobs: v.j && typeof v.j === 'object' ? (v.j as Partial<Jobs>) : null,
  };
}

/** Points of happiness being taken over costs each of a city's people at `now`; `own`: it is held by the player who founded it. */
export function captureGrief(c: Capture | null | undefined, now: number, own = false): number {
  if (!c || c.hold === FREED || own) return 0;
  const left = 1 - Math.max(0, now - c.at) / ASSIMILATION;
  return left <= 0 ? 0 : Math.ceil((c.hold === ANNEXED ? ANNEXED_GRIEF : SATELLITE_GRIEF) * left);
}

/** When a satellite's people can rise next. */
export const riseFrom = (c: Capture): number => Math.max(c.at + RISE_AFTER, (c.rose ?? 0) + RISE_AGAIN);

/** Who of a city's people rise: the unhappiest first, as large a share of them as they are unhappy on average. `joy`: from 0 to 100. */
export function risers<T extends { joy: number }>(people: readonly T[]): T[] {
  if (!people.length) return [];
  const mean = people.reduce((sum, p) => sum + p.joy, 0) / people.length;
  const n = Math.max(1, Math.round(people.length * (1 - mean / 100)));
  return people
    .map((p, k) => ({ p, k }))
    .sort((a, b) => a.p.joy - b.p.joy || a.k - b.k)
    .slice(0, n)
    .map(({ p }) => p);
}
