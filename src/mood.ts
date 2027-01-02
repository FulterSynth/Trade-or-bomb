import { ANNEXED_GRIEF } from './capture';
import { deathOf, killed, type Folk, HEALTH, healthAt, hungerAt, LIE, lifeOf, livesOf, shownHealth, type Wound } from './folk';

// Happiness (Щастя). Everyone has their own, from 0 to 100: what they have
// going for them adds to it, and trouble takes away. It is worked out from
// what is known of a person and their country anyway (their home, meals and
// health, the food there is, who starved lately), so nothing of it is stored
// and it is the same in every browser. A city is as happy as its people are on
// average, and a country as all the people of its cities. The happier a city,
// the more children are born there (see birthPace in folk.ts).

/** Points for living in a home; those in the town hall get none. */
export const HOME_JOY = 30;
/** Points for being full. */
export const FULL_JOY = 30;
/** Points for being whole; the wounded get their share of them. */
export const HEALTH_JOY = 20;
/** Points for each kind of food the country has ready to eat (bread, fish, potatoes, meat), and how many kinds there are. */
export const FOOD_JOY = 5;
export const FOOD_KINDS = 4;
/** Points for having the work one was born for (see callings.ts), over and above the rest: with everything else going well nobody is happier than MOST_JOY. */
export const CALLING_JOY = 20;
const MOST_JOY = 100;
/** Points hunger takes from someone about to starve, less from those hungry for less long. */
export const HUNGER_GRIEF = 40;
/** Points it takes from everyone when someone in the country starved, for as long as the dead lie there (LIE). */
export const STARVED_GRIEF = 15;
/** The most points living under a country that took theirs in war takes (see captureGrief in capture.ts). */
export const FOREIGN_GRIEF = ANNEXED_GRIEF;
/** From how many points on someone is happy, and below how many unhappy. */
export const HAPPY_FROM = 70;
export const SAD_BELOW = 40;

/** What makes people happy, in the order it is shown, then what makes them unhappy. */
export const JOYS = ['home', 'full', 'health', 'food', 'calling'] as const;
export const GRIEFS = ['hunger', 'starved', 'foreign'] as const;
export type Joy = (typeof JOYS)[number];
export type Grief = (typeof GRIEFS)[number];
/** Points by what they are for: 0 or more for a joy, 0 or less for a grief. */
export type Points = Record<Joy | Grief, number>;

/** What a person's happiness depends on. */
export interface Soul {
  home: boolean;
  /** Until when they are full (server seconds); left out where nobody needs food. */
  fed?: number;
  wound?: Wound;
  /** Whether they have the work they were born for (see callings.ts). */
  called?: boolean;
}

/** What everyone in a city shares: how many kinds of food it has ready to eat, and whether someone starved there lately. */
export interface Lot {
  kinds: number;
  starved: boolean;
  /** Points being held by whoever took the city in war takes from each of them. */
  foreign?: number;
}

/** A person's happiness at a moment: the points, whole numbers that add up to `total`. */
export interface Mood {
  total: number;
  points: Points;
}

const sum = (p: Points) => p.home + p.full + p.health + p.food + p.calling + p.hunger + p.starved + p.foreign;

/** How happy someone is at `t` (server seconds). Grief takes no more than there is: nobody goes below 0. */
export function moodOf(soul: Soul, lot: Lot, t: number): Mood {
  const hunger = hungerAt(soul.fed ?? Infinity, t);
  const points: Points = {
    home: soul.home ? HOME_JOY : 0,
    full: hunger > 0 ? 0 : FULL_JOY,
    health: Math.round((HEALTH_JOY * healthAt(soul.fed, soul.wound, t)) / HEALTH),
    food: FOOD_JOY * Math.min(FOOD_KINDS, lot.kinds),
    calling: 0,
    hunger: 0,
    starved: 0,
    foreign: 0,
  };
  if (soul.called) points.calling = Math.min(CALLING_JOY, MOST_JOY - sum(points));
  const take = (most: number) => -Math.min(most, sum(points)) || 0;
  points.hunger = take(Math.round(HUNGER_GRIEF * hunger));
  points.starved = take(lot.starved ? STARVED_GRIEF : 0);
  points.foreign = take(lot.foreign ?? 0);
  return { total: sum(points), points };
}

/** How happy a city is: its people's average, by what it comes from, and how many people each of that touches. */
export interface CityMood {
  people: number;
  /** The average, the sum of `points`. */
  total: number;
  /** Average points a person, in whole numbers. */
  points: Points;
  /** How many live in homes, are full, are whole, and are hungry. */
  housed: number;
  full: number;
  whole: number;
  hungry: number;
  /** How many have the work they were born for. */
  called: number;
  /** How many are happy, neither, and unhappy. */
  happy: number;
  soso: number;
  sad: number;
}

export function cityMood(souls: readonly Soul[], lot: Lot, t: number): CityMood {
  const points: Points = { home: 0, full: 0, health: 0, food: 0, calling: 0, hunger: 0, starved: 0, foreign: 0 };
  const out: CityMood = { people: souls.length, total: 0, points, housed: 0, full: 0, whole: 0, hungry: 0, called: 0, happy: 0, soso: 0, sad: 0 };
  if (!souls.length) return out;
  const keys = [...JOYS, ...GRIEFS];
  for (const soul of souls) {
    const mood = moodOf(soul, lot, t);
    for (const key of keys) points[key] += mood.points[key];
    if (soul.home) out.housed++;
    if (soul.called) out.called++;
    if (mood.points.full) out.full++;
    else out.hungry++;
    if (shownHealth(healthAt(soul.fed, soul.wound, t)) >= HEALTH) out.whole++;
    if (mood.total >= HAPPY_FROM) out.happy++;
    else if (mood.total < SAD_BELOW) out.sad++;
    else out.soso++;
  }
  for (const key of keys) points[key] = Math.round(points[key] / souls.length) || 0;
  // Rounded one by one they may come to a point less than nothing.
  out.total = Math.max(0, sum(points));
  return out;
}

/** How happy a country is: the average of all the people of its cities, a big city counting for more than a small one. */
export function countryMood(cities: readonly CityMood[]): Pick<CityMood, 'people' | 'total' | 'happy' | 'soso' | 'sad'> {
  const out = { people: 0, total: 0, happy: 0, soso: 0, sad: 0 };
  let points = 0;
  for (const c of cities) {
    out.people += c.people;
    out.happy += c.happy;
    out.soso += c.soso;
    out.sad += c.sad;
    points += c.total * c.people;
  }
  if (out.people) out.total = Math.round(points / out.people);
  return out;
}

/** Everyone listed who is alive at `t` (server seconds); `housed` tells who lives in a home, by their number and their place in the record, and `called` who has the work they were born for, by their number. */
export function soulsOf(f: Folk, key: string, t: number, housed: (id: number, k: number) => boolean, called: (id: number) => boolean = () => false): Soul[] {
  const out: Soul[] = [];
  f.born.forEach((born, k) => {
    const id = f.first + k;
    const fed = f.fed?.[k];
    const wound = f.wounds?.get(id);
    if (born <= t && t < deathOf(born, lifeOf(key, id), fed, wound)) out.push({ home: housed(id, k), fed, wound, called: called(id) });
  });
  return out;
}

/** Whether someone listed starved within LIE before `t` (server seconds). Those who died of old age are not mourned so: it was their time. */
export function starvedLately(f: Folk, key: string, t: number): boolean {
  return f.born.some((born, k) => {
    const id = f.first + k;
    const old = born + lifeOf(key, id);
    const death = deathOf(born, old - born, f.fed?.[k], f.wounds?.get(id));
    return !killed(f.fed?.[k], f.wounds?.get(id)) && death < old && death <= t && t < death + LIE;
  });
}

/**
 * How happy a city is at `t` (server seconds), from 0 to 100, straight from
 * who is listed: as cityMood has it, in one look over the record (a big town
 * is asked at every change while nobody watches, see offline.ts). `housed`
 * tells who lives in a home, by their place in the record, and `called` who
 * has the work they were born for, by their number.
 */
export function joyAt(f: Folk, key: string, t: number, housed: (k: number) => boolean, lot: Omit<Lot, 'starved'>, called: (id: number) => boolean = () => false): number {
  const { lives } = livesOf(f, key);
  // The full and whole are all as happy as one another, with a home and without, at their calling and not
  // (by both: 1 for a home, 2 for the work they were born for).
  const well = [0, 0, 0, 0];
  const others: Soul[] = [];
  let starved = false;
  for (let k = 0; k < f.born.length; k++) {
    const born = f.born[k];
    if (born > t) continue;
    const fed = f.fed?.[k];
    const wound = f.wounds?.get(f.first + k);
    const death = deathOf(born, lives[k], fed, wound);
    if (t >= death) {
      if (!starved && death < born + lives[k] && t < death + LIE && !killed(fed, wound)) starved = true;
    } else if (wound || (fed !== undefined && fed < t)) others.push({ home: housed(k), fed, wound, called: called(f.first + k) });
    else well[(housed(k) ? 1 : 0) + (called(f.first + k) ? 2 : 0)]++;
  }
  const people = well.reduce((n, k) => n + k, others.length);
  if (!people) return 0;
  const all: Lot = { ...lot, starved };
  let points = well.reduce((sum, n, k) => sum + n * moodOf({ home: !!(k & 1), called: !!(k & 2) }, all, t).total, 0);
  for (const soul of others) points += moodOf(soul, all, t).total;
  return Math.round(points / people);
}
