import { TERRITORY_R2, TERRITORY_RADIUS } from './config';

// How the cells round a town hall are numbered. A city starts with a disc
// round its town hall, kept as a square of CORE_SIDE cells across, row by
// row; its district offices (see districts.ts) add land past it. So the
// cells past the disc, as far as its people walk off the road, have numbers
// of their own after the square's: the same the database has always known
// them by in felled trees and marks to gather (see gather.ts). A city that
// never grew is stored exactly as before, and nothing stored is renumbered.
//
// Which cells next to each other have numbers next to each other is thus
// true only within the square: go from cell to cell with stepFrom.

/** Side and cells of the square round a hall that holds the disc it is founded with. */
export const CORE_SIDE = 2 * TERRITORY_RADIUS + 1;
export const CORE_CELLS = CORE_SIDE * CORE_SIDE;
/** How far past the disc people walk off the road, in cells; a city's land never goes further either. */
export const WALK_BEYOND = 16;
/** The bigger square that holds every numbered cell: its half side, side and cells. */
export const WAY_R = TERRITORY_RADIUS + WALK_BEYOND;
export const WAY_SIDE = 2 * WAY_R + 1;
export const WAY_CELLS = WAY_SIDE * WAY_SIDE;
/** Numbered cells lie within this squared distance of the hall's middle cell. */
export const WAY_R2 = Math.floor((Math.sqrt(TERRITORY_R2) + WALK_BEYOND) ** 2);

/** Per cell of the bigger square (row by row): its number, -1 for its corners, which have none. */
export const WAY_TO_CELL = new Int16Array(WAY_CELLS).fill(-1);
const dcs: number[] = [];
const drs: number[] = [];
for (let i = 0; i < CORE_CELLS; i++) {
  dcs.push((i % CORE_SIDE) - TERRITORY_RADIUS);
  drs.push(Math.floor(i / CORE_SIDE) - TERRITORY_RADIUS);
}
for (let w = 0; w < WAY_CELLS; w++) {
  const dc = (w % WAY_SIDE) - WAY_R;
  const dr = Math.floor(w / WAY_SIDE) - WAY_R;
  const d = dc * dc + dr * dr;
  if (d <= TERRITORY_R2) WAY_TO_CELL[w] = (dr + TERRITORY_RADIUS) * CORE_SIDE + dc + TERRITORY_RADIUS;
  else if (d <= WAY_R2) {
    WAY_TO_CELL[w] = dcs.length;
    dcs.push(dc);
    drs.push(dr);
  }
}
/** How many numbers there are. The corners of the small square have two: the one within the square is never used for the cell. */
export const ALL_CELLS = dcs.length;
/** Per number: the cell's column and row from the hall's middle cell. */
export const CELL_DC = Int8Array.from(dcs);
export const CELL_DR = Int8Array.from(drs);
/** Per number: the cell in the bigger square. */
export const CELL_TO_WAY = Int16Array.from({ length: ALL_CELLS }, (_, i) => (CELL_DR[i] + WAY_R) * WAY_SIDE + CELL_DC[i] + WAY_R);

/** The number of the cell (dc, dr) from a hall's middle cell; -1 for one further than its people walk. */
export const cellIndex = (dc: number, dr: number): number => (dc < -WAY_R || dc > WAY_R || dr < -WAY_R || dr > WAY_R ? -1 : WAY_TO_CELL[(dr + WAY_R) * WAY_SIDE + dc + WAY_R]);
/** The number of the cell `x` columns and `y` rows on from cell `i`, or -1. */
export const stepFrom = (i: number, x: number, y: number): number => cellIndex(CELL_DC[i] + x, CELL_DR[i] + y);

/** The land a city is founded with, by cell number: the whole disc. */
export const CORE_LAND: Uint8Array = Uint8Array.from({ length: ALL_CELLS }, (_, i) => (CELL_DC[i] * CELL_DC[i] + CELL_DR[i] * CELL_DR[i] <= TERRITORY_R2 ? 1 : 0));
/** Whether cell `i` is land by a mask of territory.ts (null: the whole disc). */
export const onLand = (land: Uint8Array | null | undefined, i: number): boolean => i >= 0 && (land ?? CORE_LAND)[i] === 1;
/** A cell past the disc a city is founded with that is not its land either: past its border. */
export const pastBorder = (land: Uint8Array | null | undefined, i: number): boolean => i >= CORE_CELLS && !(land && land[i] === 1);

const radii = new WeakMap<Uint8Array, number>();
/** How far a city's land goes from its hall's middle cell, in cells each way: TERRITORY_RADIUS unless it grew. */
export function landRadius(land: Uint8Array | null | undefined): number {
  if (!land) return TERRITORY_RADIUS;
  let r = radii.get(land);
  if (r === undefined) {
    r = TERRITORY_RADIUS;
    for (let i = CORE_CELLS; i < ALL_CELLS; i++) if (land[i]) r = Math.max(r, Math.abs(CELL_DC[i]), Math.abs(CELL_DR[i]));
    radii.set(land, r);
  }
  return r;
}
/** How many cell numbers there are to go through for all of a city's land: fewer while it has only what it was founded with. */
export const cellsOn = (land: Uint8Array | null | undefined): number => (landRadius(land) > TERRITORY_RADIUS || (land && land.indexOf(1, CORE_CELLS) >= 0) ? ALL_CELLS : CORE_CELLS);
