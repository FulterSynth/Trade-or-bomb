import { BASE_PEOPLE, hashString, MAX_PEOPLE } from './work';
import { homeRoom, type Layout, RESIDENTIAL, ZONE_CELLS, type ZoneGrid } from './zones';

// People are born, grow up, grow old and die. A child is born in a home: two
// grown-ups living in homes make a couple, and a couple has a child every
// BIRTH_EVERY while the residential zone has room for one more (a cell of
// home a person, built or still to be built). A child grows for GROW_UP
// before they can be given a job, and is drawn smaller meanwhile. Everyone
// lives about LIFE, whitening as they grow old, and the dead lie where they
// fell, white, for LIE. A country left with nobody at all has died out: its
// town falls into ruins (see ruins.ts) and its player may found a new one.
// (Until the server keeps ruins, four new settlers come instead, like its
// founders.)
//
// Only the owner's browser decides who is born (live, or reckoned for the
// time away, see offline.ts); everyone's browser counts ages from the same
// birth times, so everyone grows up, grows old and dies at the same moment
// everywhere.
//
// Stored per hall (folk/<uid>/<hall key>) as numbers in base 36 joined by
// '.': the number of the first person listed, then when they were born
// (seconds since 2025 began), then for each one after them the seconds
// after the one before. People are numbered in the order they were born,
// the founders from 0.

/** Seconds a child grows before they are grown up and take a job: three real hours. */
export const GROW_UP = 3 * 3600;
/** Seconds a person lives, give or take LIFE_SPREAD of it (see lifeOf): three real days. */
export const LIFE = 72 * 3600;
export const LIFE_SPREAD = 0.1;
/** Seconds between two children of a couple. */
export const BIRTH_EVERY = 2 * 3600;
/** How far through grown-up life (0–1) a person is old: from then they are greying (see palenessAt) and have no more children. */
export const OLD_AT = 0.5;
/** The age (seconds) a person with a life of `life` seconds is old. */
export const oldAge = (life: number) => GROW_UP + OLD_AT * (life - GROW_UP);
/** Seconds the dead lie where they fell. */
export const LIE = 30 * 60;
/** The ages of the founders (and of settlers to a country left empty), the eldest first: grown up, six hours apart, so they grow old one after another. */
export const FOUNDER_AGES = [GROW_UP + 18 * 3600, GROW_UP + 12 * 3600, GROW_UP + 6 * 3600, GROW_UP];
/** Birth times are stored as seconds since 2025 began. */
const EPOCH = 1_735_689_600;
/** The most people listed in a stored record, and its longest form (8 characters a number with its '.'). */
const MOST_LISTED = 2 * MAX_PEOPLE;
export const FOLK_CHARS = 9 * (MOST_LISTED + 1);

/** The people of a country: the number of the first one listed, and when each one listed was born (server seconds, in the order they were). */
export interface Folk {
  first: number;
  born: number[];
}

export const copyFolk = (f: Folk): Folk => ({ first: f.first, born: f.born.slice() });

/** The number the next one born gets. */
export const nextId = (f: Folk) => f.first + f.born.length;

/** The founders of a country (or settlers to one left empty), arriving at `t` (server seconds), numbered from `first`. */
export function founders(t: number, first = 0): Folk {
  return { first, born: FOUNDER_AGES.slice(0, BASE_PEOPLE).map((age) => Math.floor(t - age)) };
}

/**
 * The founders of a country whose births are not kept yet (its player has
 * not played since people began to be born and die), as its player's
 * browser brings them when they next play (see Town.startFolk): arriving
 * at `ms` (server milliseconds), when the country was last worked on.
 * Everyone else's browser shows them so meanwhile, ageing the same.
 */
export const foundersSince = (ms: number): Folk => founders(ms / 1000);

/** Settlers come to a country left with nobody at `t`: listed after everyone before them (only where the server keeps no ruins, see ruins.ts). */
export function newSettlers(f: Folk, t: number): void {
  for (const age of FOUNDER_AGES.slice(0, BASE_PEOPLE)) f.born.push(Math.max(f.born[f.born.length - 1] ?? -Infinity, Math.floor(t - age)));
}

export function encodeFolk(f: Folk): string {
  let out = f.first.toString(36);
  let last = 0;
  f.born.forEach((t, k) => {
    const s = Math.max(k ? last : 0, Math.floor(t) - EPOCH);
    out += '.' + (k ? s - last : s).toString(36);
    last = s;
  });
  return out;
}

/** The people of a country from their stored form; null when it is not one. */
export function decodeFolk(text: unknown): Folk | null {
  if (typeof text !== 'string' || text.length > FOLK_CHARS || !/^[0-9a-z]{1,8}(\.[0-9a-z]{1,8})*$/.test(text)) return null;
  const parts = text.split('.');
  if (parts.length - 1 > MOST_LISTED) return null;
  const first = parseInt(parts[0], 36);
  const born: number[] = [];
  let s = 0;
  for (let k = 1; k < parts.length; k++) {
    s = k === 1 ? parseInt(parts[k], 36) : s + parseInt(parts[k], 36);
    born.push(EPOCH + s);
  }
  return { first, born };
}

/** How long person `id` of the country of hall `key` lives (seconds): LIFE, give or take LIFE_SPREAD, the same in every browser. */
export function lifeOf(key: string, id: number): number {
  const u = hashString(`${key}:${id}`) / 4294967296;
  return Math.round(LIFE * (1 + LIFE_SPREAD * (2 * u - 1)));
}

/** How long each one listed in a record lives, and how old they are when they grow old, worked out once (a record is counted over and over, see offline.ts). */
interface Lives {
  key: string;
  first: number;
  lives: number[];
  olds: number[];
}

const lifeCache = new WeakMap<Folk, Lives>();

function livesOf(f: Folk, key: string): Lives {
  let c = lifeCache.get(f);
  if (!c || c.key !== key || f.first < c.first || f.first - c.first > c.lives.length) {
    c = { key, first: f.first, lives: [], olds: [] };
    lifeCache.set(f, c);
  } else if (f.first > c.first) {
    // Those at the front were dropped (see prune).
    c.lives.splice(0, f.first - c.first);
    c.olds.splice(0, f.first - c.first);
    c.first = f.first;
  }
  const { lives, olds } = c;
  if (lives.length > f.born.length) {
    lives.length = f.born.length;
    olds.length = f.born.length;
  }
  for (let k = lives.length; k < f.born.length; k++) {
    const life = lifeOf(key, f.first + k);
    lives.push(life);
    olds.push(oldAge(life));
  }
  return c;
}

/** How many of a country are alive at `t` (server seconds), how many of them grown up or still children, and how many of the grown-ups old (they work, but have no more children). */
export interface Census {
  living: number;
  adults: number;
  children: number;
  old: number;
}

export function censusOf(f: Folk, key: string, t: number): Census {
  const { living, adults, children, old } = censusUntil(f, key, t);
  return { living, adults, children, old };
}

/** The next moment after `t` that anyone listed is born, grows up, grows old, dies or is gone from where they lay (Infinity: none). */
export const nextChange = (f: Folk, key: string, t: number): number => censusUntil(f, key, t).until;

/**
 * The census at `t` (server seconds) and until when it holds: the next
 * moment anyone listed is born, grows up, grows old, dies or is gone from
 * where they lay (Infinity: none). One look over the record for both, as a
 * big town is counted at every change while nobody watches (offline.ts).
 */
export function censusUntil(f: Folk, key: string, t: number): Census & { until: number } {
  const { lives, olds } = livesOf(f, key);
  let adults = 0;
  let children = 0;
  let old = 0;
  let until = Infinity;
  for (let k = 0; k < f.born.length; k++) {
    const born = f.born[k];
    const death = born + lives[k];
    const greys = born + olds[k];
    const at =
      born > t ? born : born + GROW_UP > t ? born + GROW_UP : greys > t ? greys : death > t ? death : death + LIE > t ? death + LIE : Infinity;
    if (at < until) until = at;
    if (born > t || t >= death) continue;
    if (t - born < GROW_UP) children++;
    else {
      adults++;
      if (t - born >= olds[k]) old++;
    }
  }
  return { living: adults + children, adults, children, old, until };
}

/**
 * When a country died out: the moment the last of those listed died, when
 * nobody listed is alive at `t` (server seconds) and nobody is still to be
 * born; null while anyone lives (or is to come).
 */
export function extinctAt(f: Folk, key: string, t: number): number | null {
  const { lives } = livesOf(f, key);
  let last = -Infinity;
  for (let k = 0; k < f.born.length; k++) {
    const death = f.born[k] + lives[k];
    if (death > t) return null;
    if (death > last) last = death;
  }
  return last > -Infinity ? last : null;
}

/** Those listed from the start who are dead and gone (they lay their time), dropped from the record; true when any were. */
export function prune(f: Folk, key: string, t: number): boolean {
  const { lives } = livesOf(f, key);
  let n = 0;
  while (n < f.born.length - 1 && f.born[n] + lives[n] + LIE <= t) n++;
  if (!n) return false;
  f.born.splice(0, n);
  f.first += n;
  return true;
}

/** Couples who can have children: two grown-ups not yet old living in homes each (grown-ups get the beds first, a cell of home a person). */
export const couplesOf = (adults: number, homeCells: number) => Math.floor(Math.min(adults, homeCells) / 2);

/** The grown-ups of a census who can still have children: those not yet old. */
export const parentsOf = (c: Census) => c.adults - c.old;

/** When the next child is due: BIRTH_EVERY after the last one, shared between the couples (Infinity with none). */
export function birthDue(f: Folk, couples: number): number {
  if (couples <= 0) return Infinity;
  const last = f.born.length ? f.born[f.born.length - 1] : -Infinity;
  return last + BIRTH_EVERY / couples;
}

/**
 * Whether a child can be born among `living` people, `old` of them old, where
 * the residential zone has room for `room`: the old don't take up room for
 * the young (they live out their days where they can, in the town hall if
 * need be), so a town full of homes keeps renewing itself as its people
 * age. Never more than MAX_PEOPLE in all.
 */
export const roomForChild = (living: number, old: number, room: number) => living - old < room && living < MAX_PEOPLE;

/**
 * Children born between `from` and `to` (server seconds), added to the
 * record: one whenever one is due, while `couples` couples live in homes and
 * there is room for one more (see roomForChild). How many were.
 */
export function bear(f: Folk, from: number, to: number, couples: number, room: number, living: number, old = 0): number {
  let n = 0;
  while (roomForChild(living + n, old, room) && f.born.length < MOST_LISTED) {
    const due = Math.max(birthDue(f, couples), from);
    if (!(due <= to)) break;
    f.born.push(Math.max(f.born[f.born.length - 1] ?? -Infinity, Math.floor(due)));
    n++;
  }
  return n;
}

/**
 * The children born from `from` to `to` (server seconds) in a country whose
 * player is away, as their browser reckons them when they come back (see
 * live in offline.ts): one whenever one is due, while couples live in its
 * `homes` cells of home and there is room for `room` (see bear), with the
 * people as they are at each moment (growing up, growing old and dying as
 * they do meanwhile). Added to the record, the dead and gone dropped from
 * it; how many were born. Nobody is born once nobody is left.
 */
export function reckonBirths(f: Folk, key: string, from: number, to: number, homes: number, room: number): number {
  let n = 0;
  let t = from;
  while (t < to) {
    // The people stay as they are till the next change: children are born meanwhile as they are due.
    const c = censusUntil(f, key, t);
    if (!c.living) break;
    const until = Math.min(c.until, to);
    n += bear(f, t, until, couplesOf(parentsOf(c), homes), room, c.living, c.old);
    t = until;
  }
  if (n) prune(f, key, to);
  return n;
}

/** A country's happiness (Щастя): 1 for each person who lives in a home; those without one (in the town hall) give none. */
export const happinessOf = (housed: number) => housed;

/** Room for people in a country: cells of its finished homes, and those and the open residential plots (where homes go up as people need them). */
export function housingOf(zones: ZoneGrid | null, layout: Layout, plot: (i: number) => boolean): { homes: number; room: number } {
  let homes = 0;
  for (const b of layout.buildings) if (b.kind === 'home') homes += homeRoom(b);
  let plots = 0;
  if (zones) for (let i = 0; i < ZONE_CELLS; i++) if (zones[i] === RESIDENTIAL && plot(i)) plots++;
  return { homes, room: homes + plots };
}

/** How big a person is drawn at `age` (seconds): a child grows from a little over half the size of a grown-up. */
export const sizeAt = (age: number) => (age >= GROW_UP ? 1 : 0.55 + (0.45 * Math.max(0, age)) / GROW_UP);

/** How white a person is at `age` of a life of `life` seconds: not at all until grown up, then more and more, near white when old; the dead all white (1). */
export function palenessAt(age: number, life: number): number {
  if (age >= life) return 1;
  const k = (age - GROW_UP) / (life - GROW_UP);
  return k <= 0 ? 0 : 0.85 * k ** 1.6;
}
