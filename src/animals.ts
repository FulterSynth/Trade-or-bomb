import { CELL_DEG, CODES } from './config';
import { BED_HOUR, DAY, HOUR, RISE_HOUR } from './daytime';
import { HEAL, HEAL_HOME, HEALTH, STARVE } from './folk';
import { STORE_STACK } from './items';
import { cellIndex } from './routes';
import { hash, unit, wrapCol } from './trees';
import { CORE_CELLS } from './cells';
import { ZONE_CELLS } from './zones';

// Animals: two kinds for each land, one kept for meat and one that helps
// carry. Wild ones live in herds, the same for everyone and worked out
// from where the land is, as trees are (nothing of them is stored but which
// were caught lately). They keep together in their herd, sleep at night and
// run from people; a muskox may turn on them. A farm's workers catch them,
// lead them home and keep them on the farm's pasture (pasture.ts): there
// they eat straw or sheaves from its feeders, grow and have young. Those
// kept for meat are
// slaughtered, a few at a time, and give raw meat (MEAT) for the bakery's
// oven; the others go out with the carriers and take more at a time than a
// person can. What pens hold is worked out by `evolve`, the same while the
// player watches (people.ts) and while they are away (offline.ts), and is
// stored per hall (herds/<uid>/<hall key>, see encodeHerds).

export const COW = 1;
export const HORSE = 2;
export const GOAT = 3;
export const CAMEL = 4;
export const MUSKOX = 5;
export const REINDEER = 6;
export const SHEEP = 7;
export const LLAMA = 8;

/** The lands animals live in. */
export const GRASSLAND = 0;
export const DESERT = 1;
export const TUNDRA = 2;
export const MOUNTAINS = 3;

export interface Species {
  id: number;
  /** The land it lives in. */
  land: number;
  /** Raw meat one gives (0: it is kept for carrying). */
  meat: number;
  /** Raw meat one gives when its player has it killed («Забити»): any animal does, those kept for carrying too. */
  kill: number;
  /** Things it takes at a time with its carrier (0: it is kept for meat). */
  carry: number;
  /** Hours one grows up in. */
  grow: number;
  /** Hours from one young of a pair to the next. */
  breed: number;
  /** How fast a wild one runs from people (cells a second; a person after it runs at CHASE_PACE), and how many seconds before it is worn out. */
  flee: number;
  wind: number;
  /** Bundles of straw or sheaves a grown one eats in an hour (a young one half that; twice as much out of its own land). */
  feed: number;
  /** How many a wild herd of them has: from, to. */
  herd: readonly [number, number];
  title: string;
  one: string;
  few: string;
  many: string;
  /** What is caught and led ("ловить корову"). */
  acc: string;
}

/** Every kind of animal, by its number (0 is none). */
export const SPECIES: readonly Species[] = [
  { id: 0, land: -1, meat: 0, kill: 0, carry: 0, grow: 1, breed: 1, flee: 0, wind: 0, feed: 0, herd: [0, 0], title: '', one: '', few: '', many: '', acc: '' },
  { id: COW, land: GRASSLAND, meat: 6, kill: 6, carry: 0, grow: 8, breed: 4, flee: 0.9, wind: 3, feed: 0.3, herd: [4, 10], title: 'Корова', one: 'корова', few: 'корови', many: 'корів', acc: 'корову' },
  { id: HORSE, land: GRASSLAND, meat: 0, kill: 5, carry: 4, grow: 8, breed: 4, flee: 2.6, wind: 10, feed: 0.25, herd: [3, 8], title: 'Кінь', one: 'кінь', few: 'коні', many: 'коней', acc: 'коня' },
  { id: GOAT, land: DESERT, meat: 2, kill: 2, carry: 0, grow: 3, breed: 2, flee: 2.4, wind: 8, feed: 0.1, herd: [4, 10], title: 'Коза', one: 'коза', few: 'кози', many: 'кіз', acc: 'козу' },
  { id: CAMEL, land: DESERT, meat: 0, kill: 6, carry: 8, grow: 10, breed: 5, flee: 1.3, wind: 5, feed: 0.1, herd: [2, 6], title: 'Верблюд', one: 'верблюд', few: 'верблюди', many: 'верблюдів', acc: 'верблюда' },
  { id: MUSKOX, land: TUNDRA, meat: 9, kill: 9, carry: 0, grow: 12, breed: 6, flee: 0.5, wind: 2, feed: 0.25, herd: [4, 10], title: 'Вівцебик', one: 'вівцебик', few: 'вівцебики', many: 'вівцебиків', acc: 'вівцебика' },
  { id: REINDEER, land: TUNDRA, meat: 0, kill: 4, carry: 4, grow: 7, breed: 3.5, flee: 2.2, wind: 8, feed: 0.15, herd: [6, 14], title: 'Північний олень', one: 'північний олень', few: 'північні олені', many: 'північних оленів', acc: 'північного оленя' },
  { id: SHEEP, land: MOUNTAINS, meat: 4, kill: 4, carry: 0, grow: 6, breed: 3, flee: 1.5, wind: 5, feed: 0.18, herd: [5, 12], title: 'Вівця', one: 'вівця', few: 'вівці', many: 'овець', acc: 'вівцю' },
  { id: LLAMA, land: MOUNTAINS, meat: 0, kill: 3, carry: 3, grow: 6, breed: 3, flee: 1.4, wind: 5, feed: 0.12, herd: [3, 8], title: 'Лама', one: 'лама', few: 'лами', many: 'лам', acc: 'ламу' },
];
export const isSpecies = (id: number) => Number.isInteger(id) && id >= COW && id <= LLAMA;
/** Whether it is kept for its meat (else for carrying). */
export const isMeatAnimal = (id: number) => (SPECIES[id]?.meat ?? 0) > 0;

/** The land of a cell by its map byte; -1 on water. */
export function landOf(byte: number): number {
  const code = byte % CODES;
  return code === 1 ? GRASSLAND : code === 2 ? DESERT : code === 3 ? TUNDRA : code >= 4 ? MOUNTAINS : -1;
}
/** The two kinds that live in a land: for meat, and for carrying. */
export const speciesOf = (land: number): [number, number] => [COW + land * 2, HORSE + land * 2];

/** Names of the llama's kin: the same animal by its rules, another by its look where llamas do not live. */
export const LLAMA_LOOK = 0;
export const YAK_LOOK = 1;
export const DONKEY_LOOK = 2;
const LLAMA_KIN: Pick<Species, 'title' | 'one' | 'few' | 'many' | 'acc'>[] = [
  { title: 'Лама', one: 'лама', few: 'лами', many: 'лам', acc: 'ламу' },
  { title: 'Як', one: 'як', few: 'яки', many: 'яків', acc: 'яка' },
  { title: 'Віслюк', one: 'віслюк', few: 'віслюки', many: 'віслюків', acc: 'віслюка' },
];
/** Which of the llama's kin lives at a place of the map: llamas in South America, yaks in Asia, donkeys in the other mountains. */
export function llamaLook(col: number, row: number): number {
  const lon = wrapCol(Math.floor(col)) * CELL_DEG - 180;
  const lat = 90 - row * CELL_DEG;
  if (lon < -30) return lat < 14 ? LLAMA_LOOK : DONKEY_LOOK;
  return lon >= 60 && lat > -8 ? YAK_LOOK : DONKEY_LOOK;
}
/** What a kind of animal is called in a country (the llama has its kin's name, see llamaLook). */
export const animalNames = (id: number, look = 0) => (id === LLAMA ? LLAMA_KIN[look] ?? LLAMA_KIN[0] : SPECIES[id] ?? SPECIES[0]);
/** "2 корови". */
export function animalsText(id: number, n: number, look = 0): string {
  const names = animalNames(id, look);
  const last = n % 10;
  const two = n % 100;
  return `${n} ${last === 1 && two !== 11 ? names.one : last >= 2 && last <= 4 && (two < 12 || two > 14) ? names.few : names.many}`;
}

// ---- Going with a carrier ----

/** Things a carrier takes at a time with an animal (alone: one). */
export const carryOf = (id: number) => Math.max(1, SPECIES[id]?.carry ?? 1);

/**
 * How fast a carrier goes with an animal, as many times their own pace on
 * open ground: a horse is the fastest, most of all by road; a camel is slow,
 * less so in the desert; snow does not hold a reindeer back; neither woods
 * nor rough ground hold a llama. `land` is where they are, `road` and
 * `woods` whether they go by road or among trees.
 */
export function beastPace(id: number, land: number, road: boolean, woods: boolean): number {
  switch (id) {
    case HORSE:
      return road ? 2 : woods ? 0.8 : 1.35;
    case CAMEL:
      return road ? 1 : woods ? 0.6 : land === DESERT ? 1 : 0.8;
    case REINDEER:
      return road ? 1.5 : woods ? 0.9 : land === TUNDRA ? 1.4 : 1;
    case LLAMA:
      return road ? 1.4 : 1.15;
    default:
      return 1;
  }
}
/** The same, on the whole of a way (for reckoning while nobody watches): on foot 1. */
export const beastSpeed = (id: number, land: number) => (isSpecies(id) ? (beastPace(id, land, true, false) + beastPace(id, land, false, false)) / 2 : 1);

/** How many times longer a carrier goes on before a rest with an animal: camels go far. */
export const tireless = (id: number) => (id === CAMEL ? 3 : 1);

// ---- Wild herds ----

/** The map is cut into squares of this many cells; some hold a herd. */
export const HERD_SQUARE = 12;
/** The share of the squares that hold one. */
export const HERD_SHARE = 0.35;
/** One caught comes back (another of its kind joins the herd) after this long (milliseconds). */
export const RETURNS_AFTER = 24 * 60 * 60 * 1000;

export interface Herd {
  /** Its square of the map. */
  sx: number;
  sy: number;
  /** The cell it keeps to. */
  col: number;
  row: number;
  species: number;
  /** How many there are when none was caught. */
  size: number;
}

/** The herd of a square of the map, if there is one; `byteAt` gives the map byte of a cell. */
export function herdOf(sx: number, sy: number, byteAt: (col: number, row: number) => number): Herd | null {
  const h = hash(sx, sy, 4099);
  if (unit(h) >= HERD_SHARE) return null;
  const at = hash(sx, sy, 4111);
  const col = sx * HERD_SQUARE + 1 + (at % (HERD_SQUARE - 2));
  const row = sy * HERD_SQUARE + 1 + ((at >>> 8) % (HERD_SQUARE - 2));
  const land = landOf(byteAt(col, row));
  if (land < 0) return null;
  const species = speciesOf(land)[(at >>> 16) & 1];
  const [from, to] = SPECIES[species].herd;
  return { sx, sy, col, row, species, size: from + ((at >>> 20) % (to - from + 1)) };
}

/** Every herd whose cell is in a rectangle of the map (inclusive; columns may run past the map's edge, and are given as they run). */
export function herdsIn(col0: number, row0: number, col1: number, row1: number, byteAt: (col: number, row: number) => number): Herd[] {
  const out: Herd[] = [];
  for (let sy = Math.floor(row0 / HERD_SQUARE); sy <= Math.floor(row1 / HERD_SQUARE); sy++) {
    for (let sx = Math.floor(col0 / HERD_SQUARE); sx <= Math.floor(col1 / HERD_SQUARE); sx++) {
      const home = wrapCol(sx * HERD_SQUARE) / HERD_SQUARE;
      const herd = herdOf(home, sy, byteAt);
      if (!herd) continue;
      const col = herd.col + (sx - home) * HERD_SQUARE;
      if (col >= col0 && col <= col1 && herd.row >= row0 && herd.row <= row1) out.push(col === herd.col ? herd : { ...herd, col });
    }
  }
  return out;
}

/** Seconds a herd stays about one place before it goes on together, and one of its animals before it moves among the others. */
export const HERD_LEG = 40;
export const LEG = 13;
/** Seconds each sets off after the one before, and the most the last of a large herd is behind the first. */
const AFTER = 1.1;
const LAST_AFTER = 4.4;
/** How far from its cell a herd goes, and how far from its middle the animals of a herd of FEW keep, by day and asleep (cells). */
export const HERD_REACH = 2.4;
const FLOCK = 0.75;
const FEW = 4;
/** They take no less room than this, times the root of how many they are, where the herd hardly goes from its cell. */
const CRAMPED = 0.22;
/** How far from its middle the animals of a herd of `size` keep: a larger one takes more ground. */
export const flockOf = (size: number, reach: number): number => Math.max(Math.min(FLOCK, reach) * Math.sqrt(Math.max(1, size / FEW)), Math.min(FLOCK, CRAMPED * Math.sqrt(size)));
/** How far apart they lie down, as a share of the room a small herd has, and how many places one tries for it. */
const BEDS_APART = 0.65;
const BED_TRIES = 12;

/** Seconds herds take to gather for the night, and to rise from it. */
const SETTLES = 240;
/** How far animals have settled for the night at an hour of the day (0 awake to 1 asleep): they sleep when people do. */
export function restAt(hour: number): number {
  const ramp = SETTLES / HOUR;
  if (hour >= BED_HOUR) return Math.min(1, (hour - BED_HOUR) / ramp);
  return hour < RISE_HOUR ? 1 : Math.max(0, 1 - (hour - RISE_HOUR) / ramp);
}

/** How far a herd goes from its cell: hardly at all where the land round it is another or water. */
export function herdRange(herd: Pick<Herd, 'col' | 'row'>, byteAt: (col: number, row: number) => number): number {
  const home = landOf(byteAt(herd.col, herd.row));
  for (let dr = -3; dr <= 3; dr += 3) for (let dc = -3; dc <= 3; dc += 3) if (landOf(byteAt(herd.col + dc, herd.row + dr)) !== home) return 0.35;
  return HERD_REACH;
}

const smooth = (s: number) => s * s * (3 - 2 * s);
/** Going from place to place, each `leg` seconds, on the way for `go` of that. */
function between(spot: (n: number) => [number, number], seconds: number, leg: number, go: number): [number, number] {
  const n = Math.floor(seconds / leg);
  const [ax, ay] = spot(n);
  const [bx, by] = spot(n + 1);
  const g = smooth(Math.min(1, (seconds / leg - n) / go));
  return [ax + (bx - ax) * g, ay + (by - ay) * g];
}

/** The n-th place a herd (or one of it, by `seed`) goes to: within `far` cells, not right in the middle. */
export function spotIn(sx: number, sy: number, seed: number, far: number, n = 0): [number, number] {
  const h = hash(hash(sx, sy, seed), n, 17);
  const a = unit(h) * Math.PI * 2;
  const r = (0.25 + 0.75 * unit(hash(h, n, 3))) * far;
  return [Math.cos(a) * r, Math.sin(a) * r];
}

let lastBeds: { sx: number; sy: number; size: number; far: number; beds: [number, number][] } | null = null;
/** Where those of a herd lie for the night, from the middle of it: anywhere within `far` cells with room between them, not in any order. Those of the herd last asked about are kept. */
export function bedsOf(sx: number, sy: number, size: number, far: number): [number, number][] {
  if (lastBeds && lastBeds.sx === sx && lastBeds.sy === sy && lastBeds.size === size && lastBeds.far === far) return lastBeds.beds;
  const apart = (far * BEDS_APART) / Math.sqrt(Math.max(1, size / FEW));
  const beds: [number, number][] = [];
  for (let m = 0; m < size; m++) {
    const own = hash(sx, sy, 7000 + m);
    let best: [number, number] = [0, 0];
    let most = -1;
    for (let n = 0; n < BED_TRIES && most < apart; n++) {
      const h = hash(own, n, 23);
      const a = unit(h) * Math.PI * 2;
      const r = Math.sqrt(unit(hash(h, n, 5))) * far;
      const at: [number, number] = [Math.cos(a) * r, Math.sin(a) * r];
      const room = Math.min(Infinity, ...beds.map(([x, y]) => Math.hypot(x - at[0], y - at[1])));
      if (room > most) [most, best] = [room, at];
    }
    beds.push(best);
  }
  lastBeds = { sx, sy, size, far, beds };
  return beds;
}

/**
 * Where the k-th animal of a herd of `size` (when none was caught) is at a moment (seconds), from the middle
 * of the herd's cell, and where it looks (radians). The herd goes from one
 * place within `reach` cells to the next all together, its animals grazing
 * round its middle, each a little behind or ahead; for the night (`rest`,
 * see restAt) they gather close and lie down. The same in every browser.
 * This is in the open: see roam (herd-way.ts) for one by buildings.
 */
export function wander(sx: number, sy: number, k: number, seconds: number, reach: number, rest = 0, size = FEW): { x: number; y: number; turn: number } {
  const place = (seed: number, far: number) => (n: number) => spotIn(sx, sy, seed, far, n);
  const own = hash(sx, sy, 5000 + k);
  // Each sets off a little after the one before.
  const t = seconds + unit(hash(sx, sy, 40)) * HERD_LEG;
  const flock = flockOf(size, reach);
  const after = Math.min(AFTER, LAST_AFTER / Math.max(1, size - 1));
  const at = (s: number): [number, number] => {
    const [hx, hy] = between(place(4000, reach), s - k * after, HERD_LEG, 0.35);
    const [ox, oy] = between(place(6000 + k, flock), s + unit(own) * LEG, LEG, 0.4);
    return [hx + ox, hy + oy];
  };
  const [x, y] = at(t);
  const [px, py] = at(t - 0.4);
  const moving = Math.hypot(x - px, y - py) > 0.004;
  const grazing = unit(hash(own, Math.floor(t / LEG), 2)) * Math.PI * 2;
  if (rest <= 0) return { x, y, turn: moving ? Math.atan2(y - py, x - px) : grazing };
  // Asleep close by one another, each lying its own way, where the herd is for that night.
  const night = place(4500, reach * 0.6)(0);
  const [ox, oy] = bedsOf(sx, sy, Math.max(size, k + 1), flock)[k];
  const g = smooth(rest);
  const [bx, by] = [night[0] + ox, night[1] + oy];
  return { x: x + (bx - x) * g, y: y + (by - y) * g, turn: rest >= 1 ? unit(hash(own, 1, 29)) * Math.PI * 2 : Math.atan2(by - y, bx - x) };
}

// ---- Running one down ----

/** How fast a person runs after an animal (cells a second), and how near they come to take hold of it. */
export const CHASE_PACE = 1.7;
export const CATCH_AT = 0.32;
/** How near they stand to strike one. */
export const STRIKE_FROM = 0.45;
/** How near (cells) one lets people come before it runs. */
export const SCARED_AT = 2.2;
/** An animal worn out goes at this share of its pace. */
export const WORN = 0.35;
/** How often a muskox turns on whoever comes for it, how fast, and the hit points its blow takes; nobody goes for one with fewer than CAREFUL left. */
export const TURNS_ON = 0.5;
export const CHARGE = 2.6;
export const BUTT = 25;
export const CAREFUL = 50;
/** Seconds a chase takes at the most (it is caught then), and about how long one of a kind takes (for reckoning while nobody watches). */
export const CHASE_MOST = 60;
export const chaseTime = (id: number) => {
  const s = SPECIES[id];
  // It gets away while it has breath and is faster, and is caught up with after.
  const ahead = SCARED_AT + Math.max(0, s.flee - CHASE_PACE) * s.wind - Math.max(0, CHASE_PACE - s.flee) * s.wind;
  return s.wind + Math.max(0, ahead) / (CHASE_PACE - s.flee * WORN);
};

/** One caught from a herd, and when (milliseconds). */
export interface Caught {
  sx: number;
  sy: number;
  at: number;
}

/** How many of a herd are there still. */
export function leftOf(herd: Herd, caught: readonly Caught[] | null | undefined, now: number): number {
  let n = herd.size;
  for (const c of caught ?? []) if (c.sx === herd.sx && c.sy === herd.sy && now - c.at < RETURNS_AFTER) n--;
  return Math.max(0, n);
}

/**
 * One of a herd (the k-th of the `left` there were) is gone: the last of
 * them has its number from now on, so that those left are 0 to left - 2
 * again. The number the k-th has after it.
 */
export const renumbered = (k: number, gone: number, left: number) => (k === left - 1 ? gone : k);

// ---- What the player has done with one animal ----

/** Kill a wild one and bring its meat home; lure a wild one onto a pasture; kill one of a pasture's. */
export const HUNT = 1;
export const LURE = 2;
export const BUTCHER = 3;
/** One picked on the map: a wild one is the k-th of its herd (the square it is of), lured onto the pasture of the farm `pen`. One of a pasture's is known by where it stood (cells, from the hall's centre cell's corner): it waits there. `at` is when it was picked (milliseconds). */
export type WildOrder = { kind: typeof HUNT; sx: number; sy: number; k: number; at: number } | { kind: typeof LURE; sx: number; sy: number; k: number; pen: number; at: number };
export type PenOrder = { kind: typeof BUTCHER; pen: number; x: number; y: number; at: number };
export type AnimalOrder = WildOrder | PenOrder;
export const isWildOrder = (o: AnimalOrder): o is WildOrder => o.kind !== BUTCHER;
/** An order nobody could see to is dropped after this long (milliseconds). */
export const ORDER_LASTS = 24 * 60 * 60 * 1000;
/** Whether it is about the k-th of a wild herd. */
export const isAbout = (o: AnimalOrder, wild: { sx: number; sy: number; k: number }): o is WildOrder => isWildOrder(o) && o.sx === wild.sx && o.sy === wild.sy && o.k === wild.k;
/** How fast a lured one comes to the food held out to it (cells a second), and how near they go to it. */
export const LURED_PACE = 0.7;
export const LURE_AT = 1.3;

// ---- Blows ----

/** How somebody strikes: the hit points a blow takes, and the seconds from one to the next. */
export interface Strike {
  harm: number;
  every: number;
}
/** With bare hands. Weapons are to have their own. */
export const HANDS: Strike = { harm: 5, every: 1 };
/** Seconds of striking till one with so many hit points falls. */
export const strikeTime = (health: number, by: Strike = HANDS) => Math.ceil(Math.max(0, health) / by.harm - 1e-9) * by.every;

/** Which animal was struck: the k-th of a wild herd, or one of a pasture's, known by the place where it is struck (as orders have it, see PenOrder). */
export type Struck = { sx: number; sy: number; k: number } | { pen: number; x: number; y: number };
/** What blows took from a single animal: the hit points it lacked at a moment (milliseconds), on top of what all of its pasture lack. It heals of that since. */
export type Wound = Struck & { hurt: number; at: number };
export const isPenned = <T extends Struck>(w: T): w is T & { pen: number; x: number; y: number } => 'pen' in w;
/** Whether both are about the same animal. */
export const isSame = (a: Struck, b: Struck): boolean => (isPenned(a) ? isPenned(b) && a.pen === b.pen && a.x === b.x && a.y === b.y : !isPenned(b) && a.sx === b.sx && a.sy === b.sy && a.k === b.k);
/** The hit points it still lacks at a moment. */
export const woundNow = (w: Wound, now: number) => Math.max(0, w.hurt - ((isPenned(w) ? HEAL_HOME : HEAL) * Math.max(0, now - w.at)) / 3_600_000);
/** The hit points an animal lacks because of blows. */
export function hurtOf(h: Pick<Herds, 'wounds'>, who: Struck, now: number): number {
  const w = h.wounds.find((it) => isSame(it, who));
  return w ? woundNow(w, now) : 0;
}
/** The hit points an animal has: of a pasture's, less what they all lack. */
export const healthOf = (h: Pick<Herds, 'wounds' | 'pens'>, who: Struck, now: number) => Math.max(0, HEALTH - (isPenned(who) ? (h.pens.get(who.pen)?.hurt ?? 0) : 0) - hurtOf(h, who, now));
/** One blow at an animal; the hit points it has left. */
export function strikeAt(h: Pick<Herds, 'wounds' | 'pens'>, who: Struck, now: number, by: Strike = HANDS): number {
  const hurt = hurtOf(h, who, now) + by.harm;
  h.wounds = h.wounds.filter((w) => !isSame(w, who));
  h.wounds.push(isPenned(who) ? { pen: who.pen, x: who.x, y: who.y, hurt, at: now } : { sx: who.sx, sy: who.sy, k: who.k, hurt, at: now });
  // (It heals a hair's breadth between two blows: that does not save it.)
  const left = healthOf(h, who, now);
  return left < 0.5 ? 0 : left;
}
/** The one of a pasture struck the worst, if any: whoever slaughters goes on with it. */
export function worstOf(h: Pick<Herds, 'wounds'>, pen: number, now: number): (Wound & { pen: number; x: number; y: number }) | null {
  let worst: (Wound & { pen: number; x: number; y: number }) | null = null;
  for (const w of h.wounds) if (isPenned(w) && w.pen === pen && (!worst || woundNow(w, now) > woundNow(worst, now))) worst = w;
  return worst;
}
/** One of a pasture's is dead: its meat lies there. */
export function slaughter(h: Pick<Herds, 'wounds' | 'pens'>, who: { pen: number; x: number; y: number }): void {
  const pen = h.pens.get(who.pen);
  h.wounds = h.wounds.filter((w) => !isSame(w, who));
  if (!pen) return;
  pen.adults--;
  pen.meat += SPECIES[pen.species].kill;
}
/** Drops the wounds that healed, and those of animals no pasture holds any more. */
export function mendWounds(h: Pick<Herds, 'wounds' | 'pens'>, now: number): void {
  if (!h.wounds.length) return;
  const held = new Map<number, number>();
  h.wounds = [...h.wounds]
    .sort((a, b) => woundNow(b, now) - woundNow(a, now))
    .filter((w) => {
      if (woundNow(w, now) <= 0) return false;
      if (!isPenned(w)) return true;
      held.set(w.pen, (held.get(w.pen) ?? 0) + 1);
      return held.get(w.pen)! <= (h.pens.get(w.pen)?.adults ?? 0);
    });
}

/** Takes one off a herd after its k-th was caught or killed: it is written down among the caught, and the orders about the others go on (see renumbered). */
export function takeWild(h: Herds, herd: Herd, k: number, now: number): void {
  const left = leftOf(herd, h.caught, now);
  h.caught = h.caught.filter((c) => now - c.at < RETURNS_AFTER);
  h.caught.push({ sx: herd.sx, sy: herd.sy, at: now });
  h.orders = h.orders.filter((o) => !isAbout(o, { sx: herd.sx, sy: herd.sy, k }));
  h.wounds = h.wounds.filter((w) => !isSame(w, { sx: herd.sx, sy: herd.sy, k }));
  for (const w of h.wounds) if (!isPenned(w) && w.sx === herd.sx && w.sy === herd.sy) w.k = renumbered(w.k, k, left);
  for (const o of h.orders) if (isWildOrder(o) && o.sx === herd.sx && o.sy === herd.sy) o.k = renumbered(o.k, k, left);
}

// ---- Which pasture ----

/**
 * A farm can have several pastures, each with animals of its own. The first
 * is known by the farm's north-west cell, as when there was but one; the
 * n-th after it by that cell and n times CORE_CELLS. Those of farms past the
 * land a city is founded with (see cells.ts) come after all of these.
 */
export const PASTURES_MOST = 8;
const PEN_KEYS = PASTURES_MOST * CORE_CELLS;
const FAR_PENS = 10_000;
const FAR_CELLS = ZONE_CELLS - CORE_CELLS;
export const penKey = (farm: number, n: number) => (farm < CORE_CELLS ? farm + n * CORE_CELLS : FAR_PENS + farm - CORE_CELLS + n * FAR_CELLS);
/** The north-west cell of the farm a pasture is of, and which of its pastures it is. */
export const farmOfPen = (key: number) => (key < FAR_PENS ? key % CORE_CELLS : CORE_CELLS + ((key - FAR_PENS) % FAR_CELLS));
export const partOfPen = (key: number) => (key < FAR_PENS ? Math.floor(key / CORE_CELLS) : Math.floor((key - FAR_PENS) / FAR_CELLS));
const isPenKey = (key: number) => key >= 0 && (key < PEN_KEYS || (key >= FAR_PENS && key < FAR_PENS + PASTURES_MOST * FAR_CELLS));
/** Which of its farm's pastures a cell is of, by cell; one that is not there is of the first. */
export type PastureParts = ReadonlyMap<number, number>;

// ---- On the pasture ----

/** Animals a cell of pasture holds, grown or young (one a feeder stands on: none). */
export const PER_CELL = 3;
/** How many animals the pasture has room for, by its cells and the feeders among them. */
export const roomOn = (cells: number, feeders: number) => (cells - feeders) * PER_CELL;
/** Bundles of straw and sheaves a feeder holds: as much as a warehouse's cell. */
export const FEEDER_HOLDS = STORE_STACK;

/** What the player chose for a pen: the kind it keeps, and how many grown ones are left alive (of those kept for meat). */
export interface PenPlan {
  species: number;
  keep: number;
}

export interface Pen {
  species: number;
  /** Grown ones (those out with carriers too). */
  adults: number;
  /** How far each young one has grown (0–1). */
  young: number[];
  /** Straw and sheaves in its feeders, and how many of them are sheaves (straw is eaten first). */
  feed: number;
  sheaves: number;
  /** Pieces of raw meat waiting to be carried out. */
  meat: number;
  /** How near the next young one is (0–1). */
  breed: number;
  /** Hit points each of them lacks of HEALTH (they eat from the same feeders, and so weaken and heal together). */
  hurt: number;
}

/** Hungry animals weaken as fast as people do, but never under this many hit points: they do not die of it. */
export const WEAKEST = 10;
/** The hit points each animal of a pen has (0 to HEALTH), but those struck (see Wound). */
export const penHealth = (p: Pick<Pen, 'hurt'>) => HEALTH - p.hurt;

export const newPen = (species = 0): Pen => ({ species, adults: 0, young: [], feed: 0, sheaves: 0, meat: 0, breed: 0, hurt: 0 });
export const copyPen = (p: Pen): Pen => ({ ...p, young: p.young.slice() });
export const headOf = (p: Pen) => p.adults + p.young.length;
/** A wild one, whole, comes to live in a pen: what the others lack is shared among them all. */
export function joinPen(p: Pen): void {
  const head = headOf(p);
  p.hurt = (p.hurt * head) / (head + 1);
  p.adults++;
}
/** The fewest grown ones that are kept: a pair. */
export const PAIR = 2;

/** A country's animals: its pens by their keys (see penKey), and the wild ones it caught lately. */
export interface Herds {
  pens: Map<number, Pen>;
  caught: Caught[];
  /** What its player wants done with single animals. */
  orders: AnimalOrder[];
  /** What its people's blows took from single animals. */
  wounds: Wound[];
}
export const noHerds = (): Herds => ({ pens: new Map(), caught: [], orders: [], wounds: [] });
export const copyHerds = (h: Herds): Herds => ({ pens: new Map([...h.pens].map(([k, p]) => [k, copyPen(p)])), caught: h.caught.map((c) => ({ ...c })), orders: h.orders.map((o) => ({ ...o })), wounds: h.wounds.map((w) => ({ ...w })) });

/** Straw or sheaves the animals of a pasture eat in an hour; out of their own land (`foreign`) twice as many. */
export const eats = (p: Pen, foreign: boolean) => (p.adults + p.young.length / 2) * SPECIES[p.species].feed * (foreign ? 2 : 1);

/** Pieces of meat a pasture gives in a day of the game, as fast as young ones are born there. */
export const meatADay = (p: Pen): number => (isFed(p) ? (Math.floor(p.adults / PAIR) * SPECIES[p.species].meat * DAY) / 3600 / SPECIES[p.species].breed : 0);

/** Hours of food herders keep in a pasture's feeders. */
const FEED_AHEAD = 6;
/** Straw and sheaves herders keep in a pasture's feeders: food for a while ahead, at least one, and no more than they hold. Without a feeder there is nowhere to put any. */
export const feedGoal = (p: Pen, foreign: boolean, feeders: number) => (headOf(p) && feeders ? Math.min(feeders * FEEDER_HOLDS, Math.max(1, eats(p, foreign) * FEED_AHEAD)) : 0);
/** Whether its feeders wait for one more (`coming`: those on their way). */
export const wantsFeed = (p: Pen, foreign: boolean, feeders: number, coming = 0) => p.feed + coming < feedGoal(p, foreign, feeders);
/** Hours of food in the feeders under which the animals are fed before anything else is done on the farm. */
const RUNS_LOW = 1;
export const lowFeed = (p: Pen, foreign: boolean) => eats(p, foreign) * RUNS_LOW;
export const runsLow = (p: Pen, foreign: boolean, coming = 0) => headOf(p) > 0 && p.feed + coming < lowFeed(p, foreign);
/** Hours of food (half a day of the game) mills leave sheaves for, where somebody leads the farm. */
const FEED_KEPT = 2;
/** How many sheaves or bundles of straw a pasture's feeders are short of that. */
export const feedShort = (p: Pen, foreign: boolean, feeders: number, coming = 0): number => Math.max(0, Math.ceil(Math.min(feedGoal(p, foreign, feeders), eats(p, foreign) * FEED_KEPT) - p.feed - coming - 1e-9));
/** One more bundle of straw, or a sheaf, laid in a feeder. */
export function layFeed(p: Pen, sheaf: boolean): void {
  p.feed++;
  if (sheaf) p.sheaves++;
}
/** What is to be seen in the feeders: bundles of straw and sheaves (one half eaten still lies there). */
export function shownFeed(p: Pick<Pen, 'feed' | 'sheaves'>): { straw: number; sheaves: number } {
  const all = Math.ceil(p.feed - 1e-6);
  const sheaves = Math.min(all, p.sheaves);
  return { straw: all - sheaves, sheaves };
}
/** Whether its animals have something to eat: hungry ones do not grow, have no young and carry nothing, but do not die. */
export const isFed = (p: Pen) => p.feed > 1e-9;

/** Grown animals of a pen that may go out with carriers. */
export const helpersOf = (p: Pen) => (SPECIES[p.species]?.carry && isFed(p) ? p.adults : 0);

/** Whether a pen has more grown ones for meat than are kept. */
export const isTooMany = (p: Pen, plan: PenPlan) => isMeatAnimal(p.species) && p.adults > Math.max(PAIR, plan.keep);
/** Whether one of a pen is to be slaughtered now: there are more grown ones than are kept, and the last meat was carried out. */
export const toKill = (p: Pen, plan: PenPlan) => isTooMany(p, plan) && p.meat <= 0;
/** Whether herders go out for a wild one: until there is a pair (or as many as the player keeps, for meat), while there is room (`coming`: those being led). */
export function toCatch(p: Pen, plan: PenPlan, room: number, coming = 0): boolean {
  const head = headOf(p) + coming;
  return head < room && head < (isMeatAnimal(plan.species) ? Math.max(PAIR, plan.keep) : PAIR);
}

/** The pen as its plan has it: when another kind was picked, the animals of the old one were let go. */
export function fitPen(p: Pen | undefined, plan: PenPlan): Pen {
  if (!p) return newPen(plan.species);
  if (p.species === plan.species) return p;
  return { ...newPen(plan.species), feed: p.feed, sheaves: p.sheaves, meat: p.meat };
}

/** Hours until something happens in a pen by itself (one grows up, one is born, the food runs out); Infinity when nothing will. */
export function nextInPen(p: Pen, room: number, foreign: boolean): number {
  if (!isFed(p) || !headOf(p)) return Infinity;
  const s = SPECIES[p.species];
  let t = p.feed / eats(p, foreign);
  for (const y of p.young) t = Math.min(t, (1 - y) * s.grow);
  const pairs = Math.floor(p.adults / 2);
  if (pairs && headOf(p) < room) t = Math.min(t, ((1 - p.breed) * s.breed) / pairs);
  return Math.max(0, t);
}

/** Lets `hours` go by in a pen: its animals eat, heal, grow and have young while there is food and room, and weaken while there is none. How many were born and grew up. */
export function evolve(p: Pen, hours: number, room: number, foreign: boolean): { born: number; grown: number } {
  const out = { born: 0, grown: 0 };
  const s = SPECIES[p.species];
  for (let left = hours, turns = 0; left > 0 && turns < 10_000; turns++) {
    const next = nextInPen(p, room, foreign);
    if (next === Infinity) {
      p.hurt = headOf(p) ? Math.max(p.hurt, Math.min(HEALTH - WEAKEST, p.hurt + (HEALTH * left * 3600) / STARVE)) : 0;
      break;
    }
    const h = Math.min(left, next);
    left -= h;
    const pairs = Math.floor(p.adults / 2);
    p.hurt = Math.max(0, p.hurt - HEAL_HOME * h);
    p.feed = Math.max(0, p.feed - eats(p, foreign) * h);
    if (p.feed < 1e-6) p.feed = 0;
    p.sheaves = Math.min(p.sheaves, Math.ceil(p.feed));
    if (pairs && headOf(p) < room) p.breed += (h * pairs) / s.breed;
    for (let k = p.young.length - 1; k >= 0; k--) {
      p.young[k] += h / s.grow;
      if (p.young[k] < 1 - 1e-9) continue;
      p.young.splice(k, 1);
      p.adults++;
      out.grown++;
    }
    if (p.breed >= 1 - 1e-9) {
      p.breed = 0;
      p.young.push(0);
      out.born++;
    }
  }
  return out;
}

// ---- As stored ----

const num = (v: number, scale = 1) => Math.max(0, Math.round(v * scale)).toString(36);
const ORDERED = 1_000_000;
/** Pens (and nowhere) fit in this many, and a herd's animals in the other; where one stood is kept to this part of a cell, from this many cells west and north of the hall. */
const PENS = 10_000;
/** Written HEADS at a time: how many times that is above the square's row, where pages from when no herd had more see a row no map has. */
const HEADS = 8;
const ROWS = 8192;
/** What a pen's animals lack is written above how many sheaves there are, to a hundredth of a hit point: pages from before take no more for sheaves than lies in the feeders. */
const SHEAVES = 10_000;
const SPOT = 32;
const SPOTS = 4096;
const FAR_SIDE = 40;
const spotCode = (x: number, y: number) => Math.round((x + FAR_SIDE) * SPOT) * SPOTS + Math.round((y + FAR_SIDE) * SPOT);
const spotAt = (code: number) => ({ x: Math.floor(code / SPOTS) / SPOT - FAR_SIDE, y: (code % SPOTS) / SPOT - FAR_SIDE });
/** A place as exactly as it is stored. */
export const storedSpot = (v: number) => Math.round(v * SPOT) / SPOT;
const wildCode = (o: { sy: number; k: number }) => (Math.floor(o.k / HEADS) * ROWS + o.sy) * HEADS + (o.k % HEADS);
/** A wild one to be lured to a pen whose key is FAR_PENS or more: as LURE, with more room for the key. */
const LURE_FAR = 6;
const FAR_KEYS = 100_000;
const orderRow = (o: AnimalOrder): [number, number, number] =>
  o.kind === LURE && o.pen >= PENS ? [ORDERED * LURE_FAR + o.sx, wildCode(o) * FAR_KEYS + o.pen, o.at] : o.kind === BUTCHER ? [ORDERED * o.kind + o.pen, spotCode(o.x, o.y), o.at] : [ORDERED * o.kind + o.sx, wildCode(o) * PENS + (o.kind === LURE ? o.pen : 0), o.at];
/** Wounds are written as orders are, as of two kinds more (a wild one's, one of a pasture's), with the hit points it lacks to a tenth. */
const WILD_WOUND = 4;
const PEN_WOUND = 5;
const WOUNDS = 1000;
const woundRow = (w: Wound): [number, number, number] => {
  const hurt = Math.min(WOUNDS - 1, Math.round(w.hurt * 10));
  return isPenned(w) ? [ORDERED * PEN_WOUND + w.pen, spotCode(w.x, w.y) * WOUNDS + hurt, w.at] : [ORDERED * WILD_WOUND + w.sx, wildCode(w) * PENS + hurt, w.at];
};
function woundOf([a, b]: number[], at: number): Wound | null {
  const kind = Math.floor(a / ORDERED);
  const first = a % ORDERED;
  if (kind === PEN_WOUND) return isPenKey(first) ? { pen: first, ...spotAt(Math.floor(b / WOUNDS)), hurt: (b % WOUNDS) / 10, at } : null;
  return kind === WILD_WOUND ? { ...wildAt(first, b), hurt: Math.min(HEALTH, (b % PENS) / 10), at } : null;
}
function wildAt(sx: number, b: number): { sx: number; sy: number; k: number } {
  const row = Math.floor(b / PENS / HEADS);
  return { sx, sy: row % ROWS, k: Math.floor(row / ROWS) * HEADS + (Math.floor(b / PENS) % HEADS) };
}
function orderOf([a, b]: number[], at: number): AnimalOrder | null {
  const kind = Math.floor(a / ORDERED);
  const first = a % ORDERED;
  if (kind === BUTCHER) return isPenKey(first) ? { kind, pen: first, ...spotAt(b), at } : null;
  if (kind === LURE_FAR) return isPenKey(b % FAR_KEYS) ? { kind: LURE, ...wildAt(first, Math.floor(b / FAR_KEYS) * PENS), at, pen: b % FAR_KEYS } : null;
  const wild = { ...wildAt(first, b), at };
  if (kind === HUNT) return { kind, ...wild };
  return kind === LURE && isPenKey(b % PENS) ? { kind, ...wild, pen: b % PENS } : null;
}
/** The most characters the rules take. */
export const HERDS_CHARS = 20_000;

/**
 * What the pens hold and which wild ones were caught, as stored (t): the
 * pens parted by ',', each its cell, kind, grown ones, food and meat, how
 * near the next young is, how many of the food are sheaves, and how far
 * each young has grown (thousandths),
 * parted by '.' in base 36; then '|' and the caught, each its herd's square
 * and the minute, the same way. The player's orders are among the caught,
 * as of squares no map has (ORDERED on for each kind of order), and so are
 * the wounds of single animals: pages and rules from before there were any
 * pass over them.
 */
export function encodeHerds(h: Herds, now: number): string {
  const pens = [...h.pens]
    .sort((a, b) => a[0] - b[0])
    .filter(([, p]) => p.species || p.feed > 0 || p.meat > 0)
    .map(([a, p]) => [num(a), num(p.species), num(p.adults), num(p.feed, 1000), num(p.meat), num(p.breed, 1000), num(Math.round(p.hurt * 100) * SHEAVES + p.sheaves), ...p.young.map((y) => num(y, 1000))].join('.'));
  const gone = h.caught.filter((c) => now - c.at < RETURNS_AFTER).map((c) => [c.sx, c.sy, c.at]);
  const orders = h.orders.filter((o) => now - o.at < ORDER_LASTS).map(orderRow);
  const wounds = h.wounds.filter((w) => woundNow(w, now) >= 0.1).map(woundRow);
  const caught = [...gone, ...orders, ...wounds].map(([a, b, at]) => [num(a), num(b), num(at / 60_000)].join('.'));
  return `${pens.join(',')}|${caught.join(',')}`;
}

export function decodeHerds(text: unknown): Herds | null {
  if (typeof text !== 'string' || text.length > HERDS_CHARS || !/^[0-9a-z.,]*\|[0-9a-z.,]*$/.test(text)) return null;
  const out = noHerds();
  const [pens, caught] = text.split('|');
  const ints = (row: string) => row.split('.').map((v) => parseInt(v, 36));
  for (const row of pens ? pens.split(',') : []) {
    const v = ints(row);
    const [anchor, species, adults, feed, meat, breed, sheaves, ...young] = v;
    if (v.length < 7 || v.some((n) => !Number.isFinite(n)) || !isPenKey(anchor) || species > LLAMA || adults > 999 || young.length > 999) return null;
    out.pens.set(anchor, { species, adults, feed: feed / 1000, meat, breed: Math.min(1, breed / 1000), sheaves: sheaves % SHEAVES, hurt: Math.min(HEALTH, Math.floor(sheaves / SHEAVES) / 100), young: young.map((y) => Math.min(1, y / 1000)) });
  }
  for (const row of caught ? caught.split(',') : []) {
    const v = ints(row);
    if (v.length !== 3 || v.some((n) => !Number.isFinite(n))) return null;
    if (v[0] < ORDERED) out.caught.push({ sx: v[0], sy: v[1], at: v[2] * 60_000 });
    else {
      const order = orderOf(v, v[2] * 60_000);
      if (order) out.orders.push(order);
      const wound = woundOf(v, v[2] * 60_000);
      if (wound) out.wounds.push(wound);
    }
  }
  return out;
}

/** A pen's plan as stored (s/a<its key>): "kind-how many are kept". */
export const encodePlan = (p: PenPlan) => `${p.species}-${p.keep}`;
export function decodePlan(text: unknown): PenPlan | null {
  const m = typeof text === 'string' ? /^([1-8])-(\d{1,2})$/.exec(text) : null;
  return m ? { species: +m[1], keep: Math.max(PAIR, +m[2]) } : null;
}
/** The plans of a hall's pens as stored, by their keys. */
export function decodePlans(raw: unknown): Map<number, PenPlan> {
  const out = new Map<number, PenPlan>();
  if (raw && typeof raw === 'object') {
    for (const [key, text] of Object.entries(raw as Record<string, unknown>)) {
      const anchor = /^a\d{1,5}$/.test(key) ? +key.slice(1) : -1;
      const plan = decodePlan(text);
      if (plan && isPenKey(anchor)) out.set(anchor, plan);
    }
  }
  return out;
}

/** Under which key among the plans it is kept which of its farm's pastures a cell is of, and how: "which-0" (nothing for the first). */
export const partSlot = (cell: number) => (cell < CORE_CELLS ? PEN_KEYS + cell : FAR_PARTS + cell - CORE_CELLS);
const FAR_PARTS = 30_000;
export const encodePart = (n: number | null) => (n ? `${n}-0` : null);
/** Which pasture each cell is of, as stored with the plans. */
export function decodeParts(raw: unknown): Map<number, number> {
  const out = new Map<number, number>();
  if (raw && typeof raw === 'object') {
    for (const [key, text] of Object.entries(raw as Record<string, unknown>)) {
      const slot = /^a\d{4,5}$/.test(key) ? +key.slice(1) : -1;
      const cell = slot < FAR_PENS ? (slot < PEN_KEYS + CORE_CELLS ? slot - PEN_KEYS : -1) : slot < FAR_PARTS ? -1 : slot - FAR_PARTS + CORE_CELLS;
      const n = typeof text === 'string' && /^[1-7]-0$/.test(text) ? +text[0] : 0;
      if (n && cell >= 0 && cell < ZONE_CELLS) out.set(cell, n);
    }
  }
  return out;
}

/** Whether a country's zones or its hall drove a herd away from its cell: nothing wild lives on what is marked or built, or right by the town hall. */
export function drivenOff(herd: { col: number; row: number }, hall: { col: number; row: number }, zones: ArrayLike<number> | null | undefined, dc = herd.col - hall.col): boolean {
  const dr = herd.row - hall.row;
  if (Math.abs(dc) <= 3 && Math.abs(dr) <= 3) return true;
  const i = cellIndex(dc, dr);
  return i >= 0 && !!zones && zones[i] > 0;
}
