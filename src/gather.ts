import type { Point } from './buildings';
import { GRID_ROWS, TERRITORY_R2 } from './config';
import { LOG, SEED, STONE } from './items';
import { cellAt, cellIndex, underHall } from './routes';
import { inLand, wrapDx } from './territory';
import { BEYOND, BEYOND_CELLS, WAY_CELLS, WAY_REGION, wayAt, wayIndex, ZONE_TO_WAY } from './ways';
import { type CellRect, ZONE_CELLS } from './zones';

// What the player marks to be gathered, once: the trees of some cells to
// fell for their logs, the boulders of some to mine for stone, the wild wheat
// of some to gather seed from. One tool marks them all, whatever is on each
// cell of the area. Workers in no working building's slot do it (see
// Town.gatherWork), put down what they get on the open ground nearby for the
// carriers, and the mark goes once the cell is done: its trees felled (then
// its boulders, then its wild wheat, if any, are next), its boulders mined,
// its wild wheat gathered. Stored per hall (gather/<uid>/<hall key>), one
// character per cell of the hall's square, then (when any is marked there)
// one per cell past the border where its people walk off the road (see
// REACH_CELLS): '0' nothing, otherwise what is to be gathered there next
// ('1' logs, '2' seed, '3' saplings taken from the trees there, a third of
// a crown each, see grove.ts, '4' stone, '5' things lying in the player's own
// ruins, see salvage.ts).
//
// A tree the foresters planted (see grove.ts) is marked like a wild one: grown,
// it is felled once; still growing, the mark waits till it is grown. One of
// its wood grows in its place, as after a forester, no longer marked.
//
// Past the border people go out for it and carry it home, onto open ground
// of the country. Trees felled there are counted per hall like those within
// it (forest/<uid>/<hall key>, the same cells in the same order), and so are
// boulders mined (stone/<uid>/<hall key>).

/** Cells past a hall's border where its people walk off the road, after the cells of its square: ZONE_CELLS + k is BEYOND_CELLS[k]. */
export const OUT_CELLS = BEYOND_CELLS.length;
/** The cells a hall's marks to gather and felled trees cover: its square, then those past the border. */
export const REACH_CELLS = ZONE_CELLS + OUT_CELLS;
/** Per cell of the bigger square round the hall past the border where people walk, its cell of the hall's reach (-1 for any other). */
export const WAY_TO_REACH = new Int16Array(WAY_CELLS).fill(-1);
for (let k = 0; k < OUT_CELLS; k++) WAY_TO_REACH[BEYOND_CELLS[k]] = ZONE_CELLS + k;

/** The cell (dc, dr from the hall) in a hall's reach: in its territory, the cell of its square; past the border where people walk, one after them; -1 further. */
export function reachIndex(dc: number, dr: number): number {
  if (dc * dc + dr * dr <= TERRITORY_R2) return cellIndex(dc, dr);
  const w = wayIndex(dc, dr);
  return w < 0 || WAY_REGION[w] !== BEYOND ? -1 : WAY_TO_REACH[w];
}
/** The cell (dc, dr) of a hall's reach. */
export const reachAt = (g: number): Point => (g < ZONE_CELLS ? cellAt(g) : wayAt(BEYOND_CELLS[g - ZONE_CELLS]));
/** The middle of a cell of a hall's reach. */
export const reachMiddle = (g: number): Point => {
  const [dc, dr] = reachAt(g);
  return [dc + 0.5, dr + 0.5];
};
/** The cell of the bigger square round the hall (see ways.ts) for a cell of its reach. */
export const reachWay = (g: number) => (g < ZONE_CELLS ? ZONE_TO_WAY[g] : BEYOND_CELLS[g - ZONE_CELLS]);
/** A cell of a hall's reach past its border. */
export const isOut = (g: number) => g >= ZONE_CELLS;
/** A cell of the map in a hall's reach, or -1. */
export function reachOf(hall: { col: number; row: number }, col: number, row: number): number {
  if (row < 0 || row >= GRID_ROWS) return -1;
  return reachIndex(wrapDx(col - hall.col), row - hall.row);
}

/** A mark (not a kind of thing): the things lying in the ruins of the player's country that died out there, to fetch (see salvage.ts). */
export const SALVAGE = 5;
/** A mark (not a kind of thing): saplings to take from the trees, a third of a crown each, till only bare trunks stand (see grove.ts). Only marked by hand, a cell at a time. */
export const SAPLINGS_MARK = 3;
/** What can be gathered: the kinds of things, saplings, and things lying in ruins. */
export const GATHERED = [LOG, SEED, SAPLINGS_MARK, STONE, SALVAGE];
/**
 * A mark (nothing to gather): road or a home built there to pull down. Its
 * builders take it apart (see 'unbuild' in sites.ts), and the mark goes
 * with it. Gatherers leave it alone, and so does the gathering tool.
 */
export const UNBUILD = 6;

/** Per cell of a hall's square: the kind of thing to gather there (0: nothing). */
export type GatherGrid = Uint8Array;

/** Marks from their database string (the hall's square alone, or past the border too); null when it is not one. */
export function decodeGather(text: unknown): GatherGrid | null {
  if (typeof text !== 'string' || (text.length !== ZONE_CELLS && text.length !== REACH_CELLS)) return null;
  const out = new Uint8Array(REACH_CELLS);
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i) - 48;
    if (c !== 0 && c !== UNBUILD && !GATHERED.includes(c)) return null;
    out[i] = c;
  }
  return out;
}

/** Marks in the database's form: the hall's square alone while nothing past the border is marked. */
export function encodeGather(grid: GatherGrid): string {
  let n = ZONE_CELLS;
  for (let g = ZONE_CELLS; g < grid.length; g++) if (grid[g]) n = REACH_CELLS;
  let out = '';
  for (let i = 0; i < n; i++) out += String(grid[i] || 0);
  return out;
}

/** Whether a cell of a hall's reach may be marked at all: in its territory but not under the town hall, or past the border where its people walk. */
export function gatherable(g: number): boolean {
  if (g < 0 || g >= REACH_CELLS) return false;
  if (isOut(g)) return true;
  const [dc, dr] = cellAt(g);
  return dc * dc + dr * dr <= TERRITORY_R2 && !underHall(dc, dr);
}

/**
 * Marks the cells of a rectangle to gather from, within the territory and
 * past the border where people walk, each with what is there (`kindAt`, by
 * cell of the hall's reach: logs where trees stand, stone where boulders
 * lie, seed where only wild wheat grows, 0 for nothing or where nobody may
 * go), or with `erase` clears the marks there. Cells marked already keep
 * their marks. Returns a new grid (or the same one when nothing changed).
 */
export function applyGather(
  grid: GatherGrid | null,
  hall: { col: number; row: number; land?: Uint8Array | null },
  rect: CellRect,
  erase: boolean,
  kindAt: (i: number) => number,
): GatherGrid {
  const out = grid ? grid.slice() : new Uint8Array(REACH_CELLS);
  let changed = false;
  for (let row = Math.min(rect.row0, rect.row1); row <= Math.max(rect.row0, rect.row1); row++) {
    for (let col = Math.min(rect.col0, rect.col1); col <= Math.max(rect.col0, rect.col1); col++) {
      const i = reachOf(hall, col, row);
      if (i < 0 || !gatherable(i)) continue;
      // Within the territory, an older neighbour's land is not this country's to mark.
      if (!erase && !isOut(i) && !inLand(hall, col, row)) continue;
      if (erase) {
        if (out[i] && out[i] !== UNBUILD) {
          out[i] = 0;
          changed = true;
        }
        continue;
      }
      const kind = out[i] ? 0 : kindAt(i);
      if (kind) {
        out[i] = kind;
        changed = true;
      }
    }
  }
  return changed ? out : (grid ?? out);
}

/** What a cell is marked for, from what is on it: first the things lying there in the player's ruins, then logs while trees stand there (wild ones, or one the foresters planted), then stone while boulders lie there, then seed where wild wheat grows; 0 for nothing. */
export function gatherKindOf(trees: number, rocks: number, wild: boolean, loot = 0): number {
  return loot > 0 ? SALVAGE : trees > 0 ? LOG : rocks > 0 ? STONE : wild ? SEED : 0;
}

/** How many cells are marked to gather `kind` (any kind when left out). */
export function gatherCount(grid: GatherGrid | null | undefined, kind?: number): number {
  if (!grid) return 0;
  let n = 0;
  for (let i = 0; i < grid.length; i++) if (kind === undefined ? grid[i] && grid[i] !== UNBUILD : grid[i] === kind) n++;
  return n;
}

/** The database string of felled trees per cell: the hall's square, then past its border (see gather.ts) when any were felled there. */
export function encodeFelled(felled: Uint8Array): string {
  let n = ZONE_CELLS;
  for (let g = ZONE_CELLS; g < felled.length; g++) if (felled[g]) n = REACH_CELLS;
  let out = '';
  for (let i = 0; i < n; i++) out += String(Math.min(4, felled[i] || 0));
  return out;
}

/** Felled trees per cell of a hall's reach (its square, then past its border) from their database string ('0'-'4' a cell); null when it is not one. */
export function decodeFelled(text: unknown): Uint8Array | null {
  if (typeof text !== 'string' || (text.length !== ZONE_CELLS && text.length !== REACH_CELLS)) return null;
  const out = new Uint8Array(REACH_CELLS);
  for (let i = 0; i < text.length; i++) {
    const v = text.charCodeAt(i) - 48;
    if (v < 0 || v > 4) return null;
    out[i] = v;
  }
  return out;
}

/** The database string of boulders mined per cell: the hall's square, then past its border (see gather.ts) when any were mined there. */
export function encodeMined(mined: Uint8Array): string {
  let n = ZONE_CELLS;
  for (let g = ZONE_CELLS; g < mined.length; g++) if (mined[g]) n = REACH_CELLS;
  let out = '';
  for (let i = 0; i < n; i++) out += String(Math.min(9, mined[i] || 0));
  return out;
}

/** Boulders mined per cell of a hall's reach (its square, then past its border) from their database string ('0'-'9' a cell); null when it is not one. */
export function decodeMined(text: unknown): Uint8Array | null {
  if (typeof text !== 'string' || (text.length !== ZONE_CELLS && text.length !== REACH_CELLS)) return null;
  const out = new Uint8Array(REACH_CELLS);
  for (let i = 0; i < text.length; i++) {
    const v = text.charCodeAt(i) - 48;
    if (v < 0 || v > 9) return null;
    out[i] = v;
  }
  return out;
}
