import { CELL_DEG, CODES } from './config';
import { cellIndex } from './routes';
import { hash, unit, wrapCol } from './trees';
import { ZONE_CELLS } from './zones';

// Animals: two kinds for each land, one kept for meat and one that helps
// carry. Wild ones live in small herds, the same for everyone and worked out
// from where the land is, as trees are (nothing of them is stored but which
// were caught lately). A country's herders catch them, lead them home and
// keep them in a pen ('pen' among the workplaces, see zones.ts): there they
// eat sheaves of wheat, grow and have young. Those kept for meat are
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
  /** Things it takes at a time with its carrier (0: it is kept for meat). */
  carry: number;
  /** Hours one grows up in. */
  grow: number;
  /** Hours from one young of a pair to the next. */
  breed: number;
  /** Sheaves of wheat a grown one eats in an hour (a young one half that; twice as much out of its own land). */
  feed: number;
  title: string;
  one: string;
  few: string;
  many: string;
  /** What is caught and led ("ловить корову"). */
  acc: string;
}

/** Every kind of animal, by its number (0 is none). */
export const SPECIES: readonly Species[] = [
  { id: 0, land: -1, meat: 0, carry: 0, grow: 1, breed: 1, feed: 0, title: '', one: '', few: '', many: '', acc: '' },
  { id: COW, land: GRASSLAND, meat: 6, carry: 0, grow: 8, breed: 4, feed: 0.3, title: 'Корова', one: 'корова', few: 'корови', many: 'корів', acc: 'корову' },
  { id: HORSE, land: GRASSLAND, meat: 0, carry: 4, grow: 8, breed: 4, feed: 0.25, title: 'Кінь', one: 'кінь', few: 'коні', many: 'коней', acc: 'коня' },
  { id: GOAT, land: DESERT, meat: 2, carry: 0, grow: 3, breed: 2, feed: 0.1, title: 'Коза', one: 'коза', few: 'кози', many: 'кіз', acc: 'козу' },
  { id: CAMEL, land: DESERT, meat: 0, carry: 8, grow: 10, breed: 5, feed: 0.1, title: 'Верблюд', one: 'верблюд', few: 'верблюди', many: 'верблюдів', acc: 'верблюда' },
  { id: MUSKOX, land: TUNDRA, meat: 9, carry: 0, grow: 12, breed: 6, feed: 0.25, title: 'Вівцебик', one: 'вівцебик', few: 'вівцебики', many: 'вівцебиків', acc: 'вівцебика' },
  { id: REINDEER, land: TUNDRA, meat: 0, carry: 4, grow: 7, breed: 3.5, feed: 0.15, title: 'Північний олень', one: 'північний олень', few: 'північні олені', many: 'північних оленів', acc: 'північного оленя' },
  { id: SHEEP, land: MOUNTAINS, meat: 4, carry: 0, grow: 6, breed: 3, feed: 0.18, title: 'Вівця', one: 'вівця', few: 'вівці', many: 'овець', acc: 'вівцю' },
  { id: LLAMA, land: MOUNTAINS, meat: 0, carry: 3, grow: 6, breed: 3, feed: 0.12, title: 'Лама', one: 'лама', few: 'лами', many: 'лам', acc: 'ламу' },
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
  return { sx, sy, col, row, species: speciesOf(land)[(at >>> 16) & 1], size: 2 + ((at >>> 20) % 3) };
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

/** Seconds a wild animal stays about one place before it goes to the next. */
const LEG = 14;

/**
 * Where the k-th animal of a herd is at a moment (seconds), from the middle
 * of the herd's cell, and where it looks (radians): it wanders from one
 * place within `reach` cells to the next, grazing at each. The same in
 * every browser.
 */
export function wander(sx: number, sy: number, k: number, seconds: number, reach: number): { x: number; y: number; turn: number; moving: boolean } {
  const start = unit(hash(sx, sy, 5000 + k)) * LEG;
  const t = (seconds + start) / LEG;
  const leg = Math.floor(t);
  const spot = (n: number): [number, number] => {
    const h = hash(hash(sx, sy, 6000 + k), n, 17);
    const a = unit(h) * Math.PI * 2;
    const r = (0.25 + 0.75 * unit(hash(h, n, 3))) * reach;
    return [Math.cos(a) * r, Math.sin(a) * r];
  };
  const [ax, ay] = spot(leg);
  const [bx, by] = spot(leg + 1);
  const s = Math.min(1, (t - leg) / 0.45);
  const g = s * s * (3 - 2 * s);
  return { x: ax + (bx - ax) * g, y: ay + (by - ay) * g, turn: Math.atan2(by - ay, bx - ax), moving: s < 1 };
}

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

// ---- Pens ----

/** Animals a cell of a pen holds, grown or young. */
export const PER_CELL = 3;
export const penRoom = (b: { w: number; h: number }) => b.w * b.h * PER_CELL;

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
  /** Sheaves of wheat in its trough. */
  feed: number;
  /** Pieces of raw meat waiting to be carried out. */
  meat: number;
  /** How near the next young one is (0–1). */
  breed: number;
}

export const newPen = (species = 0): Pen => ({ species, adults: 0, young: [], feed: 0, meat: 0, breed: 0 });
export const copyPen = (p: Pen): Pen => ({ ...p, young: p.young.slice() });
export const headOf = (p: Pen) => p.adults + p.young.length;
/** The fewest grown ones that are kept: a pair. */
export const PAIR = 2;

/** A country's animals: its pens by their north-west cells, and the wild ones it caught lately. */
export interface Herds {
  pens: Map<number, Pen>;
  caught: Caught[];
}
export const noHerds = (): Herds => ({ pens: new Map(), caught: [] });
export const copyHerds = (h: Herds): Herds => ({ pens: new Map([...h.pens].map(([k, p]) => [k, copyPen(p)])), caught: h.caught.map((c) => ({ ...c })) });

/** Sheaves the animals of a pen eat in an hour; out of their own land (`foreign`) twice as many. */
export const eats = (p: Pen, foreign: boolean) => (p.adults + p.young.length / 2) * SPECIES[p.species].feed * (foreign ? 2 : 1);

/** Hours of food herders keep in a pen's trough. */
const FEED_AHEAD = 6;
/** Sheaves herders keep in a pen's trough: food for a while ahead, and at least one. */
export const feedGoal = (p: Pen, foreign: boolean) => (headOf(p) ? Math.max(1, eats(p, foreign) * FEED_AHEAD) : 0);
/** Whether a pen waits for one more sheaf (`coming`: those on their way). */
export const wantsFeed = (p: Pen, foreign: boolean, coming = 0) => p.feed + coming < feedGoal(p, foreign);
/** Whether its animals have something to eat: hungry ones do not grow, have no young and carry nothing, but do not die. */
export const isFed = (p: Pen) => p.feed > 1e-9;

/** Grown animals of a pen that may go out with carriers. */
export const helpersOf = (p: Pen) => (SPECIES[p.species]?.carry && isFed(p) ? p.adults : 0);

/** Whether one of a pen is to be slaughtered now: there are more grown ones than are kept, and the last meat was carried out. */
export const toKill = (p: Pen, plan: PenPlan) => isMeatAnimal(p.species) && p.meat <= 0 && p.adults > Math.max(PAIR, plan.keep);
/** Whether herders go out for a wild one: until there is a pair (or as many as the player keeps, for meat), while there is room (`coming`: those being led). */
export function toCatch(p: Pen, plan: PenPlan, room: number, coming = 0): boolean {
  const head = headOf(p) + coming;
  return head < room && head < (isMeatAnimal(plan.species) ? Math.max(PAIR, plan.keep) : PAIR);
}

/** The pen as its plan has it: when another kind was picked, the animals of the old one were let go. */
export function fitPen(p: Pen | undefined, plan: PenPlan): Pen {
  if (!p) return newPen(plan.species);
  if (p.species === plan.species) return p;
  return { ...newPen(plan.species), feed: p.feed, meat: p.meat };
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

/** Lets `hours` go by in a pen: its animals eat, grow and have young while there is food and room. How many were born and grew up. */
export function evolve(p: Pen, hours: number, room: number, foreign: boolean): { born: number; grown: number } {
  const out = { born: 0, grown: 0 };
  const s = SPECIES[p.species];
  for (let left = hours, turns = 0; left > 0 && turns < 10_000; turns++) {
    const next = nextInPen(p, room, foreign);
    if (next === Infinity) break;
    const h = Math.min(left, next);
    left -= h;
    const pairs = Math.floor(p.adults / 2);
    p.feed = Math.max(0, p.feed - eats(p, foreign) * h);
    if (p.feed < 1e-6) p.feed = 0;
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
/** The most characters the rules take. */
export const HERDS_CHARS = 20_000;

/**
 * What the pens hold and which wild ones were caught, as stored (t): the
 * pens parted by ',', each its cell, kind, grown ones, food and meat, how
 * near the next young is and how far each young has grown (thousandths),
 * parted by '.' in base 36; then '|' and the caught, each its herd's square
 * and the minute, the same way.
 */
export function encodeHerds(h: Herds, now: number): string {
  const pens = [...h.pens]
    .sort((a, b) => a[0] - b[0])
    .filter(([, p]) => p.species || p.feed > 0 || p.meat > 0)
    .map(([a, p]) => [num(a), num(p.species), num(p.adults), num(p.feed, 1000), num(p.meat), num(p.breed, 1000), ...p.young.map((y) => num(y, 1000))].join('.'));
  const caught = h.caught.filter((c) => now - c.at < RETURNS_AFTER).map((c) => [num(c.sx), num(c.sy), num(c.at / 60_000)].join('.'));
  return `${pens.join(',')}|${caught.join(',')}`;
}

export function decodeHerds(text: unknown): Herds | null {
  if (typeof text !== 'string' || text.length > HERDS_CHARS || !/^[0-9a-z.,]*\|[0-9a-z.,]*$/.test(text)) return null;
  const out = noHerds();
  const [pens, caught] = text.split('|');
  const ints = (row: string) => row.split('.').map((v) => parseInt(v, 36));
  for (const row of pens ? pens.split(',') : []) {
    const v = ints(row);
    const [anchor, species, adults, feed, meat, breed, ...young] = v;
    if (v.length < 6 || v.some((n) => !Number.isFinite(n)) || anchor >= ZONE_CELLS || species > LLAMA || adults > 999 || young.length > 99) return null;
    out.pens.set(anchor, { species, adults, feed: feed / 1000, meat, breed: Math.min(1, breed / 1000), young: young.map((y) => Math.min(1, y / 1000)) });
  }
  for (const row of caught ? caught.split(',') : []) {
    const v = ints(row);
    if (v.length !== 3 || v.some((n) => !Number.isFinite(n))) return null;
    out.caught.push({ sx: v[0], sy: v[1], at: v[2] * 60_000 });
  }
  return out;
}

/** A pen's plan as stored (s/a<cell>): "kind-how many are kept". */
export const encodePlan = (p: PenPlan) => `${p.species}-${p.keep}`;
export function decodePlan(text: unknown): PenPlan | null {
  const m = typeof text === 'string' ? /^([1-8])-(\d{1,2})$/.exec(text) : null;
  return m ? { species: +m[1], keep: Math.max(PAIR, +m[2]) } : null;
}
/** The plans of a hall's pens as stored, by their cells. */
export function decodePlans(raw: unknown): Map<number, PenPlan> {
  const out = new Map<number, PenPlan>();
  if (raw && typeof raw === 'object') {
    for (const [key, text] of Object.entries(raw as Record<string, unknown>)) {
      const anchor = /^a\d{1,4}$/.test(key) ? +key.slice(1) : -1;
      const plan = decodePlan(text);
      if (plan && anchor >= 0 && anchor < ZONE_CELLS) out.set(anchor, plan);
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
