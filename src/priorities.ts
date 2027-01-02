import { COAL, FISH, FLOUR, FOODS, GRAIN, IRON_ORE, isStone, isWood, LOG, MEAT, POTATO, SEED, STONE, WHEAT } from './items';
import { FORGED } from './smithy';
import type { SiteKind, SitePlan } from './sites';
import type { WorkKind } from './zones';
import { SAPLINGS_MARK } from './gather';

// What the people of a job do first. For each of the three jobs that work
// about the country the player may pick one kind of its tasks in the town
// hall: that goes before the rest, which they still do once there is none of
// it left. Nothing picked, they do as they always did. The people walking
// about (people.ts) and the reckoning of the time away (offline.ts) both go
// by it.

/** Carriers: the trade with other countries and the trade warehouses, things to eat and what they are made of, or what is built with and burnt. */
export const CARRY_TRADE = 1;
export const CARRY_FOOD = 2;
export const CARRY_GOODS = 3;
/** Builders: homes (their storeys and beds too), other buildings with what is in them, road, or pulling down. */
export const BUILD_HOMES = 1;
export const BUILD_WORKS = 2;
export const BUILD_ROADS = 3;
export const BUILD_RAZE = 4;
/** Workers: which working buildings get theirs while there are not enough for all, and what those without one gather. */
export const WORK_FOOD = 1;
export const WORK_WOOD = 2;
export const WORK_STONE = 3;

/** What each job does first (left out: nothing in particular). */
export interface First {
  transport?: number;
  build?: number;
  work?: number;
}
export type FirstJob = keyof First;

const JOB_MARKS: [FirstJob, mark: number, most: number][] = [
  ['transport', 1, CARRY_GOODS],
  ['build', 2, BUILD_RAZE],
  ['work', 3, WORK_STONE],
];

/**
 * Where it is stored: among the production plans of the hall (see plans.ts),
 * under a cell no building can have, written as a plan is, with the job in
 * the place of the kind of thing: 'd.1-2.3-1'. So the server takes it as it
 * takes those.
 */
export const FIRST_PLACE = 9999;

export function encodeFirst(first: First): string | null {
  const parts = JOB_MARKS.flatMap(([job, mark]) => (first[job] ? [`.${mark}-${first[job]}`] : []));
  return parts.length ? `d${parts.join('')}` : null;
}

export function decodeFirst(text: unknown): First {
  const out: First = {};
  if (typeof text !== 'string' || !/^d(\.\d-\d)*$/.test(text)) return out;
  for (const part of text.split('.').slice(1)) {
    const [mark, n] = part.split('-').map(Number);
    const it = JOB_MARKS.find(([, m]) => m === mark);
    if (it && n >= 1 && n <= it[2]) out[it[0]] = n;
  }
  return out;
}

const EATEN = new Set([...FOODS, WHEAT, GRAIN, FLOUR, FISH, POTATO, MEAT]);

/** Which things lying about carriers fetch before anything else; null when it is not things that go first. */
export function carriedFirst(first: First | undefined): ((kind: number) => boolean) | null {
  if (first?.transport === CARRY_FOOD) return (kind) => EATEN.has(kind);
  if (first?.transport === CARRY_GOODS) return (kind) => isWood(kind) || isStone(kind) || kind === COAL || kind === IRON_ORE || FORGED.includes(kind);
  return null;
}

/** Which of the builders' tasks a site is; `inHome` for what is built inside a home (a bed). */
export function buildTask(site: Pick<SitePlan, 'kind'>, inHome: boolean): number {
  const kind: SiteKind = site.kind;
  if (kind === 'unbuild' || kind === 'unoven') return BUILD_RAZE;
  if (kind === 'road') return BUILD_ROADS;
  return kind === 'home' || kind === 'storey' || (kind === 'oven' && inHome) ? BUILD_HOMES : BUILD_WORKS;
}

/** Whether a working building is of the workers' first task. */
export function worksFirst(kind: WorkKind, first: First | undefined): boolean {
  if (first?.work === WORK_WOOD) return kind === 'sawmill';
  if (first?.work === WORK_STONE) return kind === 'mine';
  return first?.work === WORK_FOOD && kind !== 'sawmill' && kind !== 'mine' && kind !== 'smithy' && kind !== 'district';
}

/** Whether what is marked to gather on a cell (see gather.ts) is of the workers' first task. */
export function gathersFirst(mark: number, first: First | undefined): boolean {
  if (first?.work === WORK_WOOD) return mark === LOG || mark === SAPLINGS_MARK;
  if (first?.work === WORK_STONE) return mark === STONE;
  return first?.work === WORK_FOOD && mark === SEED;
}

/** How much nearer than it is a cell to gather of the first task counts: before anything else marked. */
export const FIRST_PULL = 1e-4;

/**
 * The places for workers in the working buildings in the order they are
 * filled, with as many in each as there are `hands` for once those of the
 * first task have all theirs. As they are when nothing goes first.
 */
export function shareHands<T extends { kind: WorkKind; want: number }>(posts: T[], hands: number, first: First | undefined): T[] {
  if (!first?.work) return posts;
  const at = (post: T) => (worksFirst(post.kind, first) ? 0 : 1);
  let left = hands;
  return [...posts]
    .sort((a, b) => at(a) - at(b))
    .map((post) => {
      const want = Math.min(post.want, left);
      left -= want;
      return { ...post, want };
    });
}
