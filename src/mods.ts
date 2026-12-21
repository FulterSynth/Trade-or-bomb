// Work modifications: what a player builds in a working building (or right
// round it, outside its walls) for its workers to work at. Each building
// kind has its own: a mill's millstones, windmills and water wheels, a
// bakery's ovens and kneading troughs, a farm's threshing floors and wells,
// a sawmill's sawhorses and saw pits, a pier's fishing places, boats and
// fish traps. Each takes one cell. Most give work places (one worker, some
// two) and work at their own speed; helpers give none but speed up the work
// of the whole building.
//
// Which cells have something built is kept in the masks of stores.ts (the
// ovens, the work places, and the cells round a building); which of these
// it is, in stores/<uid>/<hall>/v/a<anchor>: a character a cell, the cells
// of the building first (r × w + c) and from MOD_RING on the cells round it
// (see ringOf), '0' for the first of its kind there (MOD_BASE).

/** Where a modification may stand: inside the building, out of doors right round it on land, either, or out on open water by it. */
export type ModPlace = 'in' | 'out' | 'any' | 'water';

export interface Mod {
  /** Its character in stores/.../v ('0' the first kind of each place). */
  id: string;
  name: string;
  /** What it is, in a few words. */
  note: string;
  place: ModPlace;
  /** Workers who work at it: 0 for a helper. */
  workers: number;
  /** How fast its workers work, as a share of the usual (1). */
  speed: number;
  /** A helper's speed-up of the whole building's work (0.25: a quarter faster). */
  boost: number;
}

/** Where in stores/.../v the cells round a building begin: after the largest building's own cells (3 × 3). */
export const MOD_RING = 9;
/** Characters stored at most: a 3 × 3 building's cells and the 16 round it. */
export const MOD_CHARS = MOD_RING + 16;
/** The character of the first kind of each place (see MODS). */
export const MOD_BASE = '0';
/** The most a building's helpers speed it up, all together: twice as fast. */
export const MAX_BOOST = 1;

const mod = (id: string, name: string, note: string, place: ModPlace, workers: number, speed = 1, boost = 0): Mod => ({ id, name, note, place, workers, speed, boost });

/**
 * Each working building's modifications. The first of each list stands
 * inside (MOD_BASE there), the second where one is the first out of doors
 * (MOD_BASE round it); the rest have characters of their own.
 */
export const MODS: Record<string, { inside: Mod; outside: Mod; more: Mod[] }> = {
  mill: {
    inside: mod(MOD_BASE, 'Жорна', 'Під дахом: мірошник крутить камінь.', 'in', 1),
    outside: mod(MOD_BASE, 'Вітряк', 'Надворі: вітер крутить лопаті, мелe швидше.', 'out', 1, 1.5),
    more: [
      mod('a', 'Водяне колесо', 'На воді поряд: мелe вдвічі швидше.', 'water', 1, 2),
      mod('b', 'Великі жорна', 'Під дахом, на двох мірошників.', 'in', 2),
      mod('c', 'Засік', 'Скриня для зерна: увесь млин на чверть швидший.', 'any', 0, 1, 0.25),
    ],
  },
  bakery: {
    inside: mod(MOD_BASE, 'Піч', 'Під дахом, димар крізь дах.', 'in', 1),
    outside: mod(MOD_BASE, 'Піч надворі', 'Глиняна піч на подвір\'ї.', 'out', 1),
    more: [
      mod('a', 'Велика піч', 'Під дахом, на двох пекарів.', 'in', 2),
      mod('b', 'Діжа', 'Тісто готове заздалегідь: пекарня на чверть швидша.', 'in', 0, 1, 0.25),
      mod('c', 'Дровітня', 'Сухі дрова під рукою: пекарня на чверть швидша.', 'out', 0, 1, 0.25),
    ],
  },
  farm: {
    inside: mod(MOD_BASE, 'Тік', 'Під дахом: хлібороб молотить снопи.', 'in', 1),
    outside: mod(MOD_BASE, 'Тік надворі', 'Утоптаний майданчик із ціпом.', 'out', 1),
    more: [
      mod('a', 'Великий тік', 'Надворі, на двох хліборобів.', 'out', 2),
      mod('b', 'Комора реманенту', 'Сапи й серпи: робота в полі на чверть швидша.', 'in', 0, 1, 0.25),
      mod('c', 'Криниця', 'Вода поряд: робота в полі на чверть швидша.', 'out', 0, 1, 0.25),
    ],
  },
  sawmill: {
    inside: mod(MOD_BASE, 'Козли', 'Під дахом: пильщик пиляє колоду.', 'in', 1),
    outside: mod(MOD_BASE, 'Козли надворі', 'Козли з колодою просто неба.', 'out', 1),
    more: [
      mod('a', 'Пильна яма', 'Надворі, пиляють удвох.', 'out', 2),
      mod('b', 'Точило', 'Гострі сокири: рубають на чверть швидше.', 'any', 0, 1, 0.25),
    ],
  },
  port: {
    inside: mod(MOD_BASE, 'Місце рибалки', 'Лава з вудкою на пірсі.', 'in', 1),
    outside: mod(MOD_BASE, 'Човен', 'Поряд на воді (на березі лава): ловить на чверть швидше.', 'any', 1, 1.25),
    more: [
      mod('a', 'Сушарка для сітей', 'Цілі сіті: пірс на чверть швидший.', 'any', 0, 1, 0.25),
      mod('b', 'Верша', 'Плетена пастка у воді: пірс на чверть швидший.', 'water', 0, 1, 0.25),
    ],
  },
};

/** Every modification of a building kind, the first inside first; each listed once. */
export function modsOf(kind: string): Mod[] {
  const all = MODS[kind];
  return all ? [all.inside, all.outside, ...all.more] : [];
}

/** The modification a cell has: `id` its character, `outside` whether the cell is round the building. */
export function modOf(kind: string, id: string | undefined, outside: boolean): Mod | null {
  const all = MODS[kind];
  if (!all) return null;
  if (!id || id === MOD_BASE) return outside ? all.outside : all.inside;
  return all.more.find((m) => m.id === id) ?? (outside ? all.outside : all.inside);
}

/** The character stored for a modification standing inside or round a building. */
export const modChar = (m: Mod) => m.id;

/** Whether a modification may stand inside a building, or round it on land or on water. */
export function modFits(m: Mod, outside: boolean, water: boolean): boolean {
  if (!outside) return m.place === 'in' || m.place === 'any';
  if (m.place === 'water') return water;
  if (m.place === 'in') return false;
  // The first kind out of doors of a pier: a boat on the water, a bench on the bank.
  return true;
}

/** Whether `m` is the first kind inside or out of doors (stored as MOD_BASE). */
export const isBaseMod = (kind: string, m: Mod) => MODS[kind]?.inside === m || MODS[kind]?.outside === m;

/** A building's modifications as stored, read: one character a cell (see MOD_RING); '' for none. */
export function readMods(text: unknown): string {
  return typeof text === 'string' && text.length <= MOD_CHARS && /^[0-9a-z]*$/.test(text) ? text : '';
}

/** The string stored for a building's modifications with cell `k` (see MOD_RING) set to `id`; trailing base cells dropped. */
export function withMod(text: string, k: number, id: string): string {
  const chars = text.padEnd(MOD_CHARS, MOD_BASE).split('');
  chars[k] = id;
  return chars.join('').replace(/0+$/, '');
}

/** The speed of a building's work: its workers' places' speeds, each as many times as workers there, averaged, then its helpers' boost. */
export function speedFrom(mods: readonly Mod[]): number {
  let workers = 0;
  let sum = 0;
  let boost = 0;
  for (const m of mods) {
    workers += m.workers;
    sum += m.workers * m.speed;
    boost += m.boost;
  }
  const base = workers ? sum / workers : 1;
  return base * (1 + Math.min(MAX_BOOST, boost));
}
