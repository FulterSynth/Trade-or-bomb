// Windows in the walls of buildings. A building has none unless its player
// sets them in its window («Вікна»): how many on each wall, north, east,
// south and west, on every storey, kept in stores/<uid>/<hall>/g/a<anchor>
// as four digits 0-3 in that order. A home whose player set nothing has the
// windows its people chose: some want none, some one or two here and there,
// the same for everyone who looks (it goes by the home's place).

/** Windows on each wall, north, east, south, west (on each storey). */
export type WindowPlan = [number, number, number, number];

/** Most windows on one wall of one storey. */
export const MAX_WINDOWS = 3;
/** The names of the walls, for the building's window. */
export const WALL_NAMES = ['Північ', 'Схід', 'Південь', 'Захід'] as const;

const NONE: WindowPlan = [0, 0, 0, 0];

/** A plan as the database keeps it, or null when the text is not one. */
export function readWindows(text: unknown): string | null {
  return typeof text === 'string' && /^[0-3]{4}$/.test(text) ? text : null;
}

export const encodeWindows = (plan: WindowPlan): string => plan.map((n) => Math.max(0, Math.min(MAX_WINDOWS, Math.round(n)))).join('');

/** A plan from the database's text. */
export const planOf = (text: string): WindowPlan => [0, 1, 2, 3].map((k) => Number(text[k]) || 0) as WindowPlan;

/**
 * The windows a building has: as its player set them (`text`), or for a
 * home with nothing set, as its people chose (by `seed`, its place); a
 * working building with nothing set has none. A wall shorter than a cell
 * takes one window at most, and two cells' wall three.
 */
export function windowsOf(text: string | null | undefined, seed: number, w: number, h: number, door: number, work = false): WindowPlan {
  const fit = (side: number, n: number) => Math.min(n, (side % 2 ? h : w) >= 2 ? MAX_WINDOWS : 1);
  if (text) return planOf(text).map((n, side) => fit(side, n)) as WindowPlan;
  if (work) return NONE;
  return chosen(seed, door).map((n, side) => fit(side, n)) as WindowPlan;
}

/**
 * What the people of a home chose: about a third want no windows at all;
 * the rest one by the door, and some another on a wall beside it, or two.
 */
export function chosen(seed: number, door: number): WindowPlan {
  const h = mix(seed);
  const plan: WindowPlan = [0, 0, 0, 0];
  const r = h % 100;
  if (r < 34) return plan;
  plan[door & 3] = r < 80 ? 1 : 2;
  if ((h >>> 8) % 3 === 0) plan[(door + ((h >>> 12) & 1 ? 1 : 3)) & 3] = 1;
  return plan;
}

const mix = (n: number) => {
  let h = (n ^ 0x9e3779b9) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
};
