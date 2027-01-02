// What people's work takes, shared by the people walking about (people.ts)
// and the reckoning of what they did while nobody was watching (offline.ts).

import { GRAIN, IRON, IRON_ORE, isStone } from './items';

/** Jobs, in the order of the town hall window: 0 unemployed, 1 transport, 2 building, 3 workers, 4 steward, 5 army. */
export type Job = 0 | 1 | 2 | 3 | 4 | 5;
export const UNEMPLOYED = 0;
export const TRANSPORT = 1;
export const BUILDING = 2;
export const WORKERS = 3;
export const STEWARD = 4;
/** Soldiers: taken on in barracks only (the town hall's window just says how many there are). */
export const ARMY = 5;
/** How the boss of a working building is shown (one of its workers, see market.ts): not a job of its own. */
export const BOSS = 6;
/** How the commander of a barracks is shown (one of its soldiers, see army.ts): not a job of its own. */
export const COMMANDER = 7;
/** How the general is shown (a soldier posted to the town hall, see war.ts): not a job of its own. */
export const GENERAL = 8;
/** Whether somebody is shown with a mark of their rank over their job's colour. */
export const isLeader = (job: number): boolean => job === BOSS || job === COMMANDER || job === GENERAL;

/** Whether a job has work to do about the country (carrying, building, the working buildings). */
export const labours = (job: Job): boolean => job === TRANSPORT || job === BUILDING || job === WORKERS;

/** How many people the player has put to each job (the rest are unemployed). */
export interface Jobs {
  transport: number;
  build: number;
  work: number;
  /** Whether one adult is appointed as the town hall steward (0 or 1), who manages work offline. */
  steward?: number;
  /** How many are soldiers (left out: none). Never stored: reckoned from what the barracks want (see army.ts). */
  army?: number;
}

/** How many people do each job, by job: [unemployed, transport, building, workers, steward, army]. */
export type JobCounts = [number, number, number, number, number, number];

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
/** Seconds of one miner's work down in a mine to dig out one block of what lies there. */
export const DIG_MINE = 240;
/** Seconds the same sack takes of grain already threshed. */
export const GRIND_GRAIN = 30;
/** Seconds of one smith's work to smelt a lump of ore into iron, to forge a sword of it, and to make a spear or a bow. */
export const SMELT_IRON = 120;
export const FORGE_SWORD = 180;
export const MAKE_SPEAR = 90;
export const MAKE_BOW = 120;
/** Seconds of the work of a miller on a sheaf or a sack of grain (`load`) at the millstones, or of a baker at the oven. */
export const craftSeconds = (kind: 'mill' | 'bakery' | 'smithy', load: number): number => (kind === 'smithy' ? (load === IRON_ORE ? SMELT_IRON : load === IRON ? FORGE_SWORD : isStone(load) ? MAKE_SPEAR : MAKE_BOW) : kind === 'bakery' ? BAKE_BREAD : load === GRAIN ? GRIND_GRAIN : GRIND_WHEAT);
/** Seconds of one worker's work at a farm's thresher to make a sheaf into a sack of grain and a bundle of straw. */
export const THRESH = 45;
/** Seconds of one herder's work to take hold of a wild animal once it is run down, and to cut up one slaughtered in a pasture (killing it takes as many blows as it needs, see HANDS in animals.ts). */
export const CATCH_WILD = 4;
export const CARVE = 20;
/** Seconds of one builder's work to lay a cell of road, once its ground is clear. */
export const BUILD_ROAD = 60;
/** Seconds of a builder's work to take up a cell of road, and to pull down a cell of a home (taking back what it was built of). */
export const UNBUILD_ROAD = 30;
export const UNBUILD_CELL = 15;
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

/** Whether a steward is appointed (1) among `total` grown-ups, or 0. */
export function stewardCount(total: number, jobs: Partial<Jobs> | null | undefined): number {
  return total >= 1 && typeof jobs?.steward === 'number' && jobs.steward >= 1 ? 1 : 0;
}

/**
 * How many of `total` people do each job. When a steward is appointed, one
 * adult takes that post first, then come the soldiers, whom the town hall's
 * sliders do not touch, and all the rest are the steward's to give out (see
 * market.ts): the player's own numbers wait until there is none. Without one
 * they fill transport, building and workers in order.
 */
export function allJobCounts(total: number, jobs: Partial<Jobs> | null | undefined): JobCounts {
  const steward = stewardCount(total, jobs);
  let left = Math.max(0, total - steward);
  const take = (n: unknown) => {
    const want = typeof n === 'number' && Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
    const got = Math.min(left, want);
    left -= got;
    return got;
  };
  const army = take(jobs?.army);
  if (steward) return [left, 0, 0, 0, steward, army];
  const transport = take(jobs?.transport);
  const build = take(jobs?.build);
  const work = take(jobs?.work);
  return [left, transport, build, work, steward, army];
}

/**
 * How many of `total` people do each job: [unemployed, transport, building,
 * workers]. Jobs asked for beyond the people there are go unfilled, the last
 * ones first. Until the player shares jobs out, everyone is unemployed.
 */
export function jobCounts(total: number, jobs: Partial<Jobs> | null | undefined): [number, number, number, number] {
  const [unemployed, transport, build, work] = allJobCounts(total, jobs);
  return [unemployed, transport, build, work];
}

export function hashString(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Seconds a meal takes. */
export const EATING = 1.5;
/** From how long a way on (cells) people look for an animal to ride, where they are there sooner that way. */
export const RIDE_FROM = 10;
/** How long one stands while the animal comes up, in seconds, and what stopping for it and setting off again costs them in all. */
export const SADDLE = 1;
export const SADDLING = 2;
