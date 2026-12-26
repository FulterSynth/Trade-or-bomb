import { LOG } from './items';
import { MATERIAL_ITEMS } from './looks';
import { MAX_STOREYS, builtStoreys } from './storeys';

// Beds of homes. A home goes up empty; its builders then make the beds
// by themselves, one a cell on each storey, each of BED_THINGS log or stone:
// of the material its home was to be built of, or, with none picked, of
// whatever log they bring. The frame of a bed is of what it was made of. A bed
// is a person's home: whoever has none yet lives in the town hall.
//
// Kept with the ovens (see ovens.ts), in stores/<uid>/<hall>/v/a<anchor>:
// 'b', then two characters (base 36) for each cell of the home, row by row:
// its storeys' beds as digits base BEDS, the ground floor's the lowest: 0 none,
// 1-5 one of that material (see looks.ts), OLD_BED one of nobody knows
// what. A home nothing is kept for is from before beds were made: it has them
// all, and its people stay where they are.

/** The logs or stones a bed takes. */
export const BED_THINGS = 1;
/** A bed from before they were made of anything. */
export const OLD_BED = 6;
const BEDS = 7;

interface Home {
  anchor: number;
  w: number;
  h: number;
}
type Kept = ReadonlyMap<number, string> | null | undefined;

const pattern = /^b([0-9a-z]{2}){1,9}$/;
export const isBeds = (text: string): boolean => pattern.test(text);

/** The beds of a home's MAX_STOREYS storeys as a kept text tells, by storey and then by cell; null when it tells of none (all of them stand). */
function decode(text: string | null | undefined, cells: number): number[] | null {
  if (!text || text.length !== 1 + 2 * cells || !isBeds(text)) return null;
  const out = new Array<number>(cells * MAX_STOREYS).fill(0);
  for (let k = 0; k < cells; k++) {
    let v = parseInt(text.slice(1 + 2 * k, 3 + 2 * k), 36);
    for (let floor = 0; floor < MAX_STOREYS; floor++, v = Math.floor(v / BEDS)) out[floor * cells + k] = v % BEDS;
  }
  return out;
}

function encode(beds: readonly number[], cells: number): string {
  let out = 'b';
  for (let k = 0; k < cells; k++) {
    let v = 0;
    for (let floor = MAX_STOREYS - 1; floor >= 0; floor--) v = v * BEDS + (beds[floor * cells + k] ?? 0);
    out += v.toString(36).padStart(2, '0');
  }
  return out;
}

/** The text kept for a home just built: no beds yet. */
export const noBeds = (cells: number): string => encode([], cells);

/** The beds of a home with `storeys` built, by storey and then by cell: what each is made of (0: none there yet). */
export function bedsOf(text: string | null | undefined, cells: number, storeys: number): number[] {
  return (decode(text, cells) ?? new Array<number>(cells * MAX_STOREYS).fill(OLD_BED)).slice(0, cells * storeys);
}

/** The beds of a home that stands (see bedsOf). */
export const bedsIn = (b: Home, storeys: Kept, kept: Kept): number[] => bedsOf(kept?.get(b.anchor), b.w * b.h, builtStoreys(storeys, b.anchor));
/** How many people a home has beds for. */
export const bedCount = (b: Home, storeys: Kept, kept: Kept): number => bedsIn(b, storeys, kept).filter((m) => m > 0).length;

/** The text after a bed of `material` was made on cell `k`: on the lowest storey with none there; unchanged when each has one. */
export function bedMade(text: string | null | undefined, cells: number, storeys: number, k: number, material: number): string | null {
  const beds = decode(text, cells);
  if (!beds) return text ?? null;
  for (let floor = 0; floor < storeys; floor++) {
    if (beds[floor * cells + k]) continue;
    beds[floor * cells + k] = material || OLD_BED;
    return encode(beds, cells);
  }
  return text ?? null;
}

/** The text after a storey was put on a home of `storeys`: it has no beds yet. */
export const storeyAdded = (text: string | null | undefined, cells: number, storeys: number): string => encode(bedsOf(text, cells, storeys), cells);
/** The text once a home is down to `storeys`: the beds above are gone. */
export const storeyOff = (text: string | null | undefined, cells: number, storeys: number): string | null => (decode(text, cells) ? encode(bedsOf(text, cells, storeys), cells) : null);

/** What the beds of storey `floor` (1 the ground floor) were made of, for whoever pulls it down; nothing for old ones. */
export function bedThings(b: Home, floor: number, kept: Kept): number[] {
  const cells = b.w * b.h;
  return bedsOf(kept?.get(b.anchor), cells, floor)
    .slice(cells * (floor - 1))
    .filter((m) => m > 0 && m !== OLD_BED)
    .flatMap((m) => new Array<number>(BED_THINGS).fill(MATERIAL_ITEMS[m] || LOG));
}
