// What people's work takes, shared by the people walking about (people.ts)
// and the reckoning of what they did while nobody was watching (offline.ts).

/** Jobs, in the order of the town hall window: 0 unemployed, 1 transport, 2 building, 3 workers. */
export type Job = 0 | 1 | 2 | 3;
export const UNEMPLOYED = 0;
export const TRANSPORT = 1;
export const BUILDING = 2;
export const WORKERS = 3;

/** How many people the player has put to each job (the rest are unemployed). */
export interface Jobs {
  transport: number;
  build: number;
  work: number;
}

/** A new country's four founders. */
export const BASE_PEOPLE = 4;
/** The most people the database lets a job have. */
export const MAX_PEOPLE = 999;
/** Seconds of one person's work: a cell of a building (a home, a farm or a sawmill), and a field to till or to sow. */
export const BUILD_CELL = 15;
export const TILL_FIELD = 10;
export const SOW_FIELD = 3;
/** Seconds of one person's work to fell a tree, which gives one log. */
export const CHOP_TREE = 180;
/** Seconds of one person's work to mine a boulder, which gives one stone. */
export const MINE_STONE = 240;
/** Seconds of one worker's work in a mill to grind a sheaf of wheat into a sack of flour, and in a bakery to bake a sack of flour into a loaf of bread. */
export const GRIND_WHEAT = 60;
export const BAKE_BREAD = 90;
/** Seconds of one fisher's work at a port to catch a fish. */
export const CATCH_FISH = 180;
/** Seconds of one builder's work to lay a cell of road, once its ground is clear. */
export const BUILD_ROAD = 60;
/** Most builders on one building site. */
export const MAX_CREW = 4;
/** Walking pace out of doors, in cells a second. */
export const PACE = 1;

/**
 * People in a country while the server keeps nobody's births (see folk.ts):
 * its four founders. Homes give them somewhere to live; they do not bring
 * more people.
 */
export function population(): number {
  return crowd ?? BASE_PEOPLE;
}

/** The crowd every country has instead, when the game is tried out with one (people are then neither born nor die); null otherwise. */
export function crowdSize(): number | null {
  return crowd;
}

/** People in every country instead, for trying the game out with crowds (only on a test server, see main.ts). */
let crowd: number | null = null;
export function setCrowd(n: number | null): void {
  crowd = n !== null && Number.isFinite(n) ? Math.max(1, Math.min(MAX_PEOPLE, Math.floor(n))) : null;
}

/**
 * How many of `total` people do each job: [unemployed, transport, building,
 * workers]. Jobs asked for beyond the people there are go unfilled, the last
 * ones first. Until the player shares jobs out, everyone is unemployed.
 */
export function jobCounts(total: number, jobs: Partial<Jobs> | null | undefined): [number, number, number, number] {
  let left = total;
  const take = (n: unknown) => {
    const want = typeof n === 'number' && Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
    const got = Math.min(left, want);
    left -= got;
    return got;
  };
  const transport = take(jobs?.transport);
  const build = take(jobs?.build);
  const work = take(jobs?.work);
  return [left, transport, build, work];
}

export function hashString(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
