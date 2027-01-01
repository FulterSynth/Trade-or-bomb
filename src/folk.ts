import { BASE_PEOPLE, hashString, MAX_PEOPLE } from './work';
import { bedCount } from './beds';
import { builtStoreys } from './storeys';
import { homeRoom, type Layout, RESIDENTIAL, ZONE_CELLS, type ZoneGrid } from './zones';

// People are born, grow up, grow old and die. A child is born in a home: two
// grown-ups living in homes make a couple, and a couple has a child every
// BIRTH_EVERY while the residential zone has room for one more (a cell of
// home a person, built or still to be built). The happier the city, the
// sooner the next child comes (see birthPace). A child grows for GROW_UP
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
// People need food (once the server keeps their meals, see Meals): a loaf
// of bread keeps someone full for FULL, and when it runs out they eat
// another from the country's stock; with none to be had they go hungry,
// and after STARVE of hunger they die. The owner's browser alone decides
// who eats (live, or reckoned for the time away); everyone's browser counts
// hunger and deaths from the same times.
//
// Everyone has HEALTH (100) hit points. Hunger takes them, all of them over
// STARVE, and at 0 a person dies. Those who eat heal while they are full, HEAL
// an hour, or HEAL_HOME if they live in a home. Someone not whole when they
// ate has a Wound kept beside their meal: when they will be whole again. So
// health too is counted from kept times alone, the same everywhere (healthAt).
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
/** Seconds between two children of a couple in a city neither happy nor unhappy (see birthPace). */
export const BIRTH_EVERY = 2 * 3600;
/** How far through grown-up life (0–1) a person is old: from then they are greying (see palenessAt) and have no more children. */
export const OLD_AT = 0.5;
/** The age (seconds) a person with a life of `life` seconds is old. */
export const oldAge = (life: number) => GROW_UP + OLD_AT * (life - GROW_UP);
/** Seconds the dead lie where they fell. */
export const LIE = 30 * 60;
/** The ages of the founders (and of settlers to a country left empty), the eldest first: grown up, six hours apart, so they grow old one after another. */
export const FOUNDER_AGES = [GROW_UP + 18 * 3600, GROW_UP + 12 * 3600, GROW_UP + 6 * 3600, GROW_UP];
/** Seconds a loaf of bread (or a fish) keeps someone full: when it runs out they eat again, or go hungry. Three real hours (the player's choice, 2026-12-19; was 12). */
export const FULL = 3 * 3600;
/** Seconds someone lives on hungry, with nothing to eat, before they starve: three real hours (the player's choice, 2026-12-19; was 12). */
export const STARVE = 3 * 3600;
/** Hit points of someone whole. */
export const HEALTH = 100;
/** Hit points someone full gets back an hour: living in the town hall, and living in a home. */
export const HEAL = 10;
export const HEAL_HOME = 20;
/** Hunger that took fewer hit points than this leaves no wound: someone who ate a moment late is whole. */
const SCRATCH = 1;
/** When people began to need food (server seconds). */
export const HUNGER_FROM = Date.UTC(2026, 11, 10, 6) / 1000;
/** Seconds the founders of a country, and everyone alive when people began to need food, are full at first: time to bake bread. */
export const GRACE = 24 * 3600;
/** Until when those of a country with no meal kept are full at least: GRACE after it was founded (server seconds), or after people began to need food. */
export const fedFloorOf = (founded: number | null | undefined) => Math.max(HUNGER_FROM, founded ?? 0) + GRACE;
/** Birth times are stored as seconds since 2025 began. */
const EPOCH = 1_735_689_600;
/** The most people listed in a stored record, and its longest form (8 characters a number with its '.'). */
const MOST_LISTED = 2 * MAX_PEOPLE;
export const FOLK_CHARS = 9 * (MOST_LISTED + 1);

/**
 * The people of a country: the number of the first one listed, and when
 * each one listed was born (server seconds, in the order they were). Where
 * the server keeps meals, also until when each one listed is full (server
 * seconds; see feedFrom), and how long at least those who came without a
 * meal kept are (see fedFloorOf); without it nobody goes hungry.
 */
export interface Folk {
  first: number;
  born: number[];
  fed?: number[];
  floor?: number;
  /** Those not whole when they last ate, by their number (only where meals are kept). */
  wounds?: Map<number, Wound>;
}

/** Someone healing: when they are whole again if they stay full (server seconds), and whether they live in a home (they heal faster). */
export interface Wound {
  whole: number;
  home: boolean;
}

export function copyFolk(f: Folk): Folk {
  const c: Folk = { first: f.first, born: f.born.slice() };
  if (f.fed) {
    c.fed = f.fed.slice();
    c.floor = f.floor;
  }
  if (f.wounds) c.wounds = new Map([...f.wounds].map(([id, w]) => [id, { ...w }]));
  return c;
}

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
  for (const age of FOUNDER_AGES.slice(0, BASE_PEOPLE)) {
    f.born.push(Math.max(f.born[f.born.length - 1] ?? -Infinity, Math.floor(t - age)));
    f.fed?.push(Math.floor(t) + GRACE);
  }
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

/** Until when people of a country are full, as stored (meals/<uid>/<hall key>): from person number `first` on. */
export interface Meals {
  first: number;
  fed: number[];
  wounds?: Map<number, Wound>;
}

/** Between the meals and the wounds in their stored form: no number is ever written so. */
const WOUNDS_MARK = '00';

/**
 * Until when those listed are full, in the database's form: numbers in base
 * 36 joined by '.', the number of the first one listed, the earliest of the
 * times (seconds since 2025 began), then for each one listed how many
 * seconds after that. With anyone wounded, then WOUNDS_MARK and for each of
 * them two numbers more: their place in the list, and when they are whole
 * again (seconds since 2025 began), doubled, plus 1 if they live in a home.
 */
export function encodeMeals(f: Folk): string {
  const fed = f.fed ?? [];
  const secs = fed.map((t) => Math.max(0, Math.floor(t) - EPOCH));
  const base = secs.length ? Math.min(...secs) : 0;
  let out = [f.first, base, ...secs.map((s) => s - base)].map((n) => n.toString(36)).join('.');
  let mark = `.${WOUNDS_MARK}`;
  for (const [id, w] of f.wounds ?? []) {
    const k = id - f.first;
    if (k < 0 || k >= fed.length) continue;
    const more = `${mark}.${k.toString(36)}.${(Math.max(0, Math.ceil(w.whole) - EPOCH) * 2 + (w.home ? 1 : 0)).toString(36)}`;
    // Never longer than the server takes: the meals matter more.
    if (out.length + more.length > FOLK_CHARS) break;
    out += more;
    mark = '';
  }
  return out;
}

/** Until when people are full from its stored form; null when it is not one. */
export function decodeMeals(text: unknown): Meals | null {
  if (typeof text !== 'string' || text.length > FOLK_CHARS || !/^[0-9a-z]{1,8}(\.[0-9a-z]{1,8})+$/.test(text)) return null;
  const words = text.split('.');
  const mark = words.indexOf(WOUNDS_MARK);
  if (mark >= 0 && mark < 2) return null;
  const parts = (mark < 0 ? words : words.slice(0, mark)).map((p) => parseInt(p, 36));
  if (parts.length - 2 > MOST_LISTED) return null;
  const base = EPOCH + parts[1];
  const meals: Meals = { first: parts[0], fed: parts.slice(2).map((d) => base + d) };
  if (mark < 0) return meals;
  const hurt = words.slice(mark + 1).map((p) => parseInt(p, 36));
  meals.wounds = new Map();
  for (let j = 0; j + 1 < hurt.length; j += 2) meals.wounds.set(meals.first + hurt[j], { whole: EPOCH + Math.floor(hurt[j + 1] / 2), home: hurt[j + 1] % 2 === 1 });
  return meals;
}

/**
 * Gives those listed in `f` until when they are full: as `meals` keeps it
 * (or, where it keeps nothing of someone, FULL after they were born, and at
 * least until `floor`), and never less than `own` has it (meals eaten here
 * and not stored yet). Their wounds come from wherever the later meal does.
 */
export function feedFrom(f: Folk, meals: Meals | null, floor: number, own?: Folk | null): Folk {
  f.floor = floor;
  const wounds = new Map<number, Wound>();
  f.fed = f.born.map((born, k) => {
    const id = f.first + k;
    const j = meals ? id - meals.first : -1;
    let fed = meals && j >= 0 && j < meals.fed.length ? meals.fed[j] : Math.max(born + FULL, floor);
    const o = own?.fed ? id - own.first : -1;
    let wound = meals?.wounds?.get(id);
    if (own?.fed && o >= 0 && o < own.fed.length && !killed(fed, wound) && (own.fed[o] > fed || killed(own.fed[o], own.wounds?.get(id)))) {
      fed = own.fed[o];
      wound = own.wounds?.get(id);
    }
    if (wound) wounds.set(id, { ...wound });
    return fed;
  });
  if (wounds.size) f.wounds = wounds;
  else delete f.wounds;
  return f;
}

/** How hungry someone full until `fed` is at `t` (server seconds): 0 while full, then up to 1 as they starve. */
export const hungerAt = (fed: number, t: number) => (t <= fed ? 0 : Math.min(1, (t - fed) / STARVE));

/** Hit points a second someone with this wound gets back while full. */
const healing = (w: Wound) => (w.home ? HEAL_HOME : HEAL) / 3600;

/**
 * The hit points (0 to HEALTH) of someone full until `fed` (undefined: nobody
 * needs food) at `t` (server seconds): they heal while full, and hunger takes
 * all HEALTH over STARVE.
 */
export function healthAt(fed: number | undefined, wound: Wound | undefined, t: number): number {
  const full = fed === undefined ? t : Math.min(t, fed);
  let hp = HEALTH;
  if (wound && wound.whole > full) hp -= (wound.whole - full) * healing(wound);
  if (t > full) hp -= (HEALTH * (t - full)) / STARVE;
  return Math.max(0, hp);
}

/** Health as it is shown, in whole hit points: never 0 for someone still alive. */
export const shownHealth = (hp: number) => Math.ceil(hp - 1e-6);

/** When someone full until `fed` starves if they eat no more: STARVE after that, or sooner if they are not whole by then. */
export const starvesAt = (fed: number, wound?: Wound) => (wound ? fed + (STARVE * healthAt(fed, wound, fed)) / HEALTH : fed + STARVE);

/** When someone born at `born`, with a life of `life` seconds and full until `fed`, dies: of old age, or of hunger. */
export const deathOf = (born: number, life: number, fed: number | undefined, wound?: Wound) =>
  fed === undefined ? born + life : Math.min(born + life, starvesAt(fed, wound));

/** The one at place `k` of the record eats at `t` (server seconds): full for FULL from then, and healing from the health they have left (faster if they live in a home). */
export function haveMeal(f: Folk, k: number, t: number, home: boolean): void {
  if (!f.fed) return;
  const id = f.first + k;
  const hurt = HEALTH - healthAt(f.fed[k], f.wounds?.get(id), t);
  f.fed[k] = Math.floor(t) + FULL;
  if (hurt >= SCRATCH) {
    const w: Wound = { whole: 0, home };
    w.whole = Math.ceil(t + hurt / healing(w));
    (f.wounds ??= new Map()).set(id, w);
  } else f.wounds?.delete(id);
}

/** The fewest hit points a blow leaves: nobody dies of one. */
const LEFT_BY_BLOW = 20;
/** Person `id` is struck at `t` (server seconds) and loses `points` hit points, which they get back as any other lost. False for someone hungry (their hunger tells already) or as weak as a blow leaves anybody. */
export function strike(f: Folk, id: number, t: number, points: number, home: boolean): boolean {
  const fed = f.fed?.[id - f.first];
  if (fed === undefined || t >= fed) return false;
  const hp = healthAt(fed, f.wounds?.get(id), t);
  const left = Math.max(LEFT_BY_BLOW, hp - points);
  if (left >= hp) return false;
  const w: Wound = { whole: 0, home };
  w.whole = Math.ceil(t + (HEALTH - left) / healing(w));
  (f.wounds ??= new Map()).set(id, w);
  return true;
}

/**
 * What a battle did to person `id` (see war.ts): at `t` (server seconds) they
 * had no more than `hp` hit points left, or were dead (0). Whoever fights is
 * not hungry till then. False when that is so already, nobody needs food
 * here, they are not listed, or they died before.
 */
export function hurt(f: Folk, id: number, t: number, hp: number, home: boolean): boolean {
  const k = id - f.first;
  if (!f.fed || k < 0 || k >= f.fed.length || killed(f.fed[k], f.wounds?.get(id))) return false;
  if (hp <= 0) return kill(f, id, t);
  const at = Math.floor(t);
  const was = f.wounds?.get(id);
  if (HEALTH - (was ? Math.max(0, was.whole - at) * healing(was) : 0) <= hp) return false;
  f.fed[k] = Math.max(f.fed[k], at);
  const w: Wound = { whole: 0, home };
  w.whole = Math.ceil(at + (HEALTH - hp) / healing(w));
  (f.wounds ??= new Map()).set(id, w);
  return true;
}

/**
 * Person `id` dies at `t` (server seconds), whatever their health was (a
 * flooded mine drowns them): kept as someone hungry from then on with no hit
 * points left, which nobody else ever is (see `killed`), so that everyone's
 * browser has them die at that moment. False when nobody needs food here, or
 * they are not listed.
 */
export function kill(f: Folk, id: number, t: number): boolean {
  const k = id - f.first;
  if (!f.fed || k < 0 || k >= f.fed.length) return false;
  f.fed[k] = Math.floor(t);
  (f.wounds ??= new Map()).set(id, { whole: Math.floor(t) + Math.ceil((HEALTH / HEAL_HOME) * 3600) + 60, home: true });
  return true;
}
/** Whether someone full until `fed` was killed then (see `kill`), not starved. */
export const killed = (fed: number | undefined, wound: Wound | undefined): boolean => fed !== undefined && !!wound && healthAt(fed, wound, fed) <= 0;

/** Person `id`, wounded, lives in a home from `t` (server seconds) on, or no longer does: as healthy as they were, they heal at the other pace. True when that was news. */
export function moveWounded(f: Folk, id: number, t: number, home: boolean): boolean {
  const w = f.wounds?.get(id);
  const fed = f.fed?.[id - f.first];
  if (!w || fed === undefined || w.home === home || w.whole <= t || killed(fed, w)) return false;
  const full = Math.min(t, fed);
  const left = Math.max(0, w.whole - full) * healing(w);
  w.home = home;
  w.whole = Math.ceil(full + left / healing(w));
  return true;
}

/** How many of a country are alive at `t` (server seconds) and not whole. */
export function woundedAt(f: Folk, key: string, t: number): number {
  const fed = f.fed;
  if (!fed) return 0;
  const { lives } = livesOf(f, key);
  let n = 0;
  for (let k = 0; k < f.born.length; k++) {
    const wound = f.wounds?.get(f.first + k);
    if (f.born[k] > t || t >= deathOf(f.born[k], lives[k], fed[k], wound)) continue;
    if (shownHealth(healthAt(fed[k], wound, t)) < HEALTH) n++;
  }
  return n;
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

export function livesOf(f: Folk, key: string): Lives {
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

/**
 * How many of a country are alive at `t` (server seconds), how many of them
 * grown up or still children, how many of the grown-ups old (they work, but
 * have no more children), how many of them all hungry, and how many of the
 * grown-ups not yet old are hungry (they have no children while they are).
 */
export interface Census {
  living: number;
  adults: number;
  children: number;
  old: number;
  hungry: number;
  hungryYoung: number;
}

export function censusOf(f: Folk, key: string, t: number): Census {
  const { living, adults, children, old, hungry, hungryYoung } = censusUntil(f, key, t);
  return { living, adults, children, old, hungry, hungryYoung };
}

/** The next moment after `t` that anyone listed is born, grows up, grows old, gets hungry, dies or is gone from where they lay (Infinity: none). */
export const nextChange = (f: Folk, key: string, t: number): number => censusUntil(f, key, t).until;

/**
 * The census at `t` (server seconds) and until when it holds: the next
 * moment anyone listed is born, grows up, grows old, gets hungry, dies or
 * is gone from where they lay (Infinity: none). One look over the record
 * for both, as a big town is counted at every change while nobody watches
 * (offline.ts).
 */
export function censusUntil(f: Folk, key: string, t: number): Census & { until: number } {
  const { lives, olds } = livesOf(f, key);
  const fed = f.fed;
  let adults = 0;
  let children = 0;
  let old = 0;
  let hungry = 0;
  let hungryYoung = 0;
  let until = Infinity;
  for (let k = 0; k < f.born.length; k++) {
    const born = f.born[k];
    const full = fed ? fed[k] : Infinity;
    const death = Math.min(born + lives[k], starvesAt(full, f.wounds?.get(f.first + k)));
    const greys = born + olds[k];
    const at =
      born > t ? born : born + GROW_UP > t ? born + GROW_UP : greys > t ? greys : death > t ? death : death + LIE > t ? death + LIE : Infinity;
    if (at < until) until = at;
    if (born > t || t >= death) continue;
    // Someone alive who gets hungry later on.
    const starving = full <= t;
    if (!starving) {
      if (full < until && full < death) until = full;
    } else {
      hungry++;
      // Starving sooner than they grow up or grey.
      if (death < until) until = death;
    }
    if (t - born < GROW_UP) children++;
    else {
      adults++;
      if (t - born >= olds[k]) old++;
      else if (starving) hungryYoung++;
    }
  }
  return { living: adults + children, adults, children, old, hungry, hungryYoung, until };
}

/** Those listed who are alive and hungry at `t` (server seconds), by their place in the record: the hungriest first. */
export function hungryAt(f: Folk, key: string, t: number): number[] {
  const fed = f.fed;
  if (!fed) return [];
  const { lives } = livesOf(f, key);
  const out: number[] = [];
  for (let k = 0; k < f.born.length; k++) {
    const born = f.born[k];
    if (born > t || fed[k] > t || t >= deathOf(born, lives[k], fed[k], f.wounds?.get(f.first + k))) continue;
    out.push(k);
  }
  return out.sort((a, b) => fed[a] - fed[b] || a - b);
}

/** When the next one alive at `t` (server seconds) and full gets hungry (Infinity: nobody will, or nobody needs food). */
export function nextHunger(f: Folk, t: number): number {
  const fed = f.fed;
  if (!fed) return Infinity;
  let next = Infinity;
  for (let k = 0; k < f.born.length; k++) if (fed[k] > t && fed[k] < next && f.born[k] <= fed[k]) next = fed[k];
  return next;
}

/** Whether the one at a place in the record lives in a home at `t` (server seconds), where nobody keeps who lives where: the first `homes` of the living do. */
export function housedAt(f: Folk, key: string, t: number, homes: number): (k: number) => boolean {
  const { lives } = livesOf(f, key);
  let end = 0;
  for (let left = homes; end < f.born.length && left > 0; end++) {
    if (f.born[end] <= t && t < deathOf(f.born[end], lives[end], f.fed?.[end], f.wounds?.get(f.first + end))) left--;
  }
  return (k) => k < end;
}

/** Those hungry at `t` (server seconds) eat, the hungriest first, as long as there is bread (`bread` loaves): full for FULL from then. How many loaves were eaten. The first `homes` of the living count as living in homes (a cell of home each). */
export function eat(f: Folk, key: string, t: number, bread: number, homes = 0): number {
  if (!f.fed || bread <= 0) return 0;
  let n = 0;
  const housed = housedAt(f, key, t, homes);
  for (const k of hungryAt(f, key, t)) {
    if (n >= bread) break;
    haveMeal(f, k, t, housed(k));
    n++;
  }
  return n;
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
    const death = deathOf(f.born[k], lives[k], f.fed?.[k], f.wounds?.get(f.first + k));
    if (death > t) return null;
    if (death > last) last = death;
  }
  return last > -Infinity ? last : null;
}

/** Those listed from the start who are dead and gone (they lay their time), dropped from the record; true when any were. */
export function prune(f: Folk, key: string, t: number): boolean {
  const { lives } = livesOf(f, key);
  let n = 0;
  while (n < f.born.length - 1 && deathOf(f.born[n], lives[n], f.fed?.[n], f.wounds?.get(f.first + n)) + LIE <= t) n++;
  if (!n) return false;
  f.born.splice(0, n);
  f.fed?.splice(0, n);
  f.first += n;
  if (f.wounds) for (const id of [...f.wounds.keys()]) if (id < f.first) f.wounds.delete(id);
  return true;
}

/** Couples who can have children: two grown-ups not yet old living in homes each (grown-ups get the beds first, a cell of home a person). */
export const couplesOf = (adults: number, homeCells: number) => Math.floor(Math.min(adults, homeCells) / 2);

/** The grown-ups of a census who can have children: those not yet old, and not hungry. */
export const parentsOf = (c: Census) => c.adults - c.old - c.hungryYoung;

/** The happiness of a city (0 to 100, see mood.ts) at which a couple has a child every BIRTH_EVERY. */
export const EVEN_JOY = 50;
/** How many times as often as every BIRTH_EVERY a couple has a child in a city of happiness `joy`: once at EVEN_JOY, twice at 100, and less often below it, down to never at 0. */
export const birthPace = (joy: number) => Math.max(0, joy) / EVEN_JOY;
/** How happy a country is (0 to 100) at a moment (server seconds), with its people as listed (see joyAt in mood.ts). */
export type JoyOf = (f: Folk, t: number) => number;

/** When the next child is due: BIRTH_EVERY after the last one, shared between the couples (each counted for as much as the birthPace; Infinity with none). */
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
 * record: one whenever one is due, while `couples` couples (times the
 * birthPace, see birthDue) live in homes and
 * there is room for one more (see roomForChild). How many were.
 */
export function bear(f: Folk, from: number, to: number, couples: number, room: number, living: number, old = 0): number {
  let n = 0;
  while (roomForChild(living + n, old, room) && f.born.length < MOST_LISTED) {
    const due = Math.max(birthDue(f, couples), from);
    if (!(due <= to)) break;
    const born = Math.max(f.born[f.born.length - 1] ?? -Infinity, Math.floor(due));
    f.born.push(born);
    // Born full.
    f.fed?.push(Math.max(born + FULL, f.floor ?? -Infinity));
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
 * they do meanwhile). Where people need food, those who get hungry eat the
 * `food.bread` loaves the country has, as long as they last (counted down;
 * how many were eaten added to `food.ate`). `joy` tells how happy they are,
 * which sets how often children come. Added to the record, the dead
 * and gone dropped from it; how many were born. Nobody is born once nobody
 * is left.
 */
export function reckonBirths(f: Folk, key: string, from: number, to: number, homes: number, room: number, joy: JoyOf, food?: { bread: number; ate: number }): number {
  let n = 0;
  let t = from;
  while (t < to) {
    if (food && f.fed && food.bread > 0) {
      const ate = eat(f, key, t, food.bread, homes);
      food.bread -= ate;
      food.ate += ate;
    }
    // The people stay as they are till the next change: children are born meanwhile as they are due.
    const c = censusUntil(f, key, t);
    if (!c.living) break;
    let until = Math.min(c.until, to);
    const couples = couplesOf(parentsOf(c), homes);
    if (couples && roomForChild(c.living, c.old, room)) {
      const paced = couples * birthPace(joy(f, t));
      // (The first of those to be born grows up, too.)
      until = Math.min(until, Math.floor(Math.max(birthDue(f, paced), t)) + GROW_UP);
      n += bear(f, t, until, paced, room, c.living, c.old);
    }
    t = until;
  }
  if (n || food?.ate) prune(f, key, to);
  return n;
}

/** How a city's people change over a while: how many are born, die of old age and starve. */
export interface Growth {
  born: number;
  aged: number;
  starved: number;
}

/**
 * What becomes of a city's people from `from` to `to` (server seconds) as
 * things stand: born, growing up, growing old and dying as they do, with its
 * `homes` beds, `room`, and the `food` it has and no more (counted down in
 * `food.bread`), as happy as `joy` tells. The record is left as it is.
 */
export function growthOver(f: Folk, key: string, from: number, to: number, homes: number, room: number, joy: JoyOf, food: { bread: number; ate: number }): Growth {
  const later = copyFolk(f);
  const before = censusOf(f, key, from).living;
  const born = reckonBirths(later, key, from, to, homes, room, joy, food);
  const died = Math.max(0, before + born - censusOf(later, key, to).living);
  let old = 0;
  f.born.forEach((b, k) => {
    const end = b + lifeOf(key, f.first + k);
    if (b <= from && end <= to && deathOf(b, end - b, f.fed?.[k], f.wounds?.get(f.first + k)) > from) old++;
  });
  const aged = Math.min(old, died);
  return { born, aged, starved: died - aged };
}

/** Room for people in a country: the beds in its homes (see beds.ts), and the cells of its finished homes on each of their storeys with the open residential plots (where homes go up as people need them). */
export function housingOf(zones: ZoneGrid | null, layout: Layout, plot: (i: number) => boolean, storeys: ReadonlyMap<number, string> | null = null, kept: ReadonlyMap<number, string> | null = null): { homes: number; room: number } {
  let homes = 0;
  let cells = 0;
  for (const b of layout.buildings) {
    if (b.kind !== 'home') continue;
    homes += bedCount(b, storeys, kept);
    cells += homeRoom(b) * builtStoreys(storeys, b.anchor);
  }
  let plots = 0;
  if (zones) for (let i = 0; i < ZONE_CELLS; i++) if (zones[i] === RESIDENTIAL && plot(i)) plots++;
  return { homes, room: cells + plots };
}

/** How big a person is drawn at `age` (seconds): a child grows from a little over half the size of a grown-up. */
export const sizeAt = (age: number) => (age >= GROW_UP ? 1 : 0.55 + (0.45 * Math.max(0, age)) / GROW_UP);

/** How white a person is at `age` of a life of `life` seconds: not at all until grown up, then more and more, near white when old; the dead all white (1). */
export function palenessAt(age: number, life: number): number {
  if (age >= life) return 1;
  const k = (age - GROW_UP) / (life - GROW_UP);
  return k <= 0 ? 0 : 0.85 * k ** 1.6;
}
