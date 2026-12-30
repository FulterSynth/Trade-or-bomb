import { sparedFrom, sparedOn } from './plans';

// Where the player took something off the map of a city its steward runs: the
// steward goes on with everything else, but puts nothing up on those cells,
// and marks nothing there to gather, until the end of the next day of the
// game. Kept among the plans (plans/<uid>/<hall key>/s, see plans.ts) under
// cells no building can have, in the form the server takes there: '.98-<day>'
// and then a pair for each cell.

const SPARED_AT = 9980;
const SPARED_KEPT = 18;
/** Cells a kept text has room for (200 characters at most). */
const CELLS = 23;
const DAY_MARK = 98;

/** The cells left alone, by the day the player took something off each (see sparedFrom). */
export type SparedCells = ReadonlyMap<number, number>;

/** The cells all of this is kept under. */
export const SPARED_PLACES: readonly number[] = Array.from({ length: SPARED_KEPT }, (_, k) => SPARED_AT + k);
export const isSparedPlace = (place: number): boolean => place >= SPARED_AT && place < SPARED_AT + SPARED_KEPT;

/** The cells that differ between two grids (none of them there: all empty). */
export const changedCells = (a: ArrayLike<number> | null, b: ArrayLike<number> | null): number[] => Array.from({ length: (a ?? b)?.length ?? 0 }, (_, i) => i).filter((i) => (a?.[i] ?? 0) !== (b?.[i] ?? 0));

/** Whether a cell is left alone on `day` still. */
export const cellSpared = (cells: SparedCells | null | undefined, g: number, day: number): boolean => {
  const since = cells?.get(g);
  return since !== undefined && sparedOn({ week: false, max: new Map(), spared: since }, day);
};

/** The cells left alone once something was taken off `more` of them on `day`: those of days gone by are forgotten. */
export function spareMore(cells: SparedCells | null | undefined, more: Iterable<number>, day: number): Map<number, number> {
  const out = new Map([...(cells ?? [])].filter(([g]) => cellSpared(cells, g, day)));
  for (const g of more) {
    out.delete(g);
    out.set(g, sparedFrom(day));
  }
  // (With no room for all, those taken off last.)
  return new Map([...out].slice(-SPARED_KEPT * CELLS));
}

/** What is kept under each of the places for that, null for nothing. */
export function encodeSpared(cells: SparedCells): Map<number, string | null> {
  const days = new Map<number, number[]>();
  for (const [g, day] of cells) days.set(day, [...(days.get(day) ?? []), g]);
  const texts: string[] = [];
  for (const [day, all] of days) {
    for (let k = 0; k < all.length; k += CELLS) texts.push(`d.${DAY_MARK}-${day}${all.slice(k, k + CELLS).map((g) => `.${Math.floor(g / 10000)}-${g % 10000}`).join('')}`);
  }
  return new Map(SPARED_PLACES.map((place, k) => [place, texts[k] ?? null]));
}

/** The cells left alone, from a hall's stored plans. */
export function decodeSpared(value: unknown): Map<number, number> {
  const out = new Map<number, number>();
  if (!value || typeof value !== 'object') return out;
  for (const place of SPARED_PLACES) {
    const text = (value as Record<string, unknown>)[`a${place}`];
    if (typeof text !== 'string' || !/^d\.98-\d{1,4}(\.\d-\d{1,4})*$/.test(text)) continue;
    const [[, day], ...cells] = text.split('.').slice(1).map((part) => part.split('-').map(Number));
    for (const [high, low] of cells) out.set(high * 10000 + low, day);
  }
  return out;
}
