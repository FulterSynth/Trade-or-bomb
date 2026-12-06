import { TERRITORY_R2 } from './config';
import { LOG, SEED } from './items';
import { cellAt, underHall } from './routes';
import { type CellRect, ZONE_CELLS, zoneIndex } from './zones';

// What the player marks to be gathered, once: the trees of some cells to
// fell for their logs, the wild wheat of some cells to gather seed from.
// One tool marks both, whatever grows on each cell of the area. Workers in
// no working building's slot do it (see Town.gatherWork), put down what they
// get on the open ground nearby for the carriers, and the mark goes once
// the cell is done: its trees felled (then its wild wheat, if any, is next),
// its wild wheat gathered (it grows back, but is not gathered again). Stored
// per hall (gather/<uid>/<hall key>), one character per cell of the hall's
// square: '0' nothing, otherwise what is to be gathered there next ('1'
// logs, '2' seed).

/** What can be gathered: the kinds of things, in the order the windows list them. */
export const GATHERED = [LOG, SEED];

/** Per cell of a hall's square: the kind of thing to gather there (0: nothing). */
export type GatherGrid = Uint8Array;

/** Marks from their database string; null when it is not one. */
export function decodeGather(text: unknown): GatherGrid | null {
  if (typeof text !== 'string' || text.length !== ZONE_CELLS) return null;
  const out = new Uint8Array(ZONE_CELLS);
  for (let i = 0; i < ZONE_CELLS; i++) {
    const c = text.charCodeAt(i) - 48;
    if (c !== 0 && !GATHERED.includes(c)) return null;
    out[i] = c;
  }
  return out;
}

export function encodeGather(grid: GatherGrid): string {
  let out = '';
  for (let i = 0; i < ZONE_CELLS; i++) out += String(grid[i] || 0);
  return out;
}

/** Whether a cell of a hall's square may be marked at all: in its territory, not under the town hall. */
export function gatherable(i: number): boolean {
  const [dc, dr] = cellAt(i);
  return dc * dc + dr * dr <= TERRITORY_R2 && !underHall(dc, dr);
}

/**
 * Marks the cells of a rectangle to gather from, each with what grows there
 * (`kindAt`: logs where trees stand, seed where only wild wheat grows, 0 for
 * nothing), or with `erase` clears the marks there. Cells marked already
 * keep their marks. Returns a new grid (or the same one when nothing
 * changed).
 */
export function applyGather(
  grid: GatherGrid | null,
  hall: { col: number; row: number },
  rect: CellRect,
  erase: boolean,
  kindAt: (i: number) => number,
): GatherGrid {
  const out = grid ? grid.slice() : new Uint8Array(ZONE_CELLS);
  let changed = false;
  for (let row = Math.min(rect.row0, rect.row1); row <= Math.max(rect.row0, rect.row1); row++) {
    for (let col = Math.min(rect.col0, rect.col1); col <= Math.max(rect.col0, rect.col1); col++) {
      const i = zoneIndex(hall, col, row);
      if (i < 0 || !gatherable(i)) continue;
      if (erase) {
        if (out[i]) {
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

/** What a cell is marked for, from what grows on it: logs while trees stand there, then seed where wild wheat grows; 0 for nothing. */
export function gatherKindOf(trees: number, wild: boolean): number {
  return trees > 0 ? LOG : wild ? SEED : 0;
}

/** How many cells are marked to gather `kind` (any kind when left out). */
export function gatherCount(grid: GatherGrid | null | undefined, kind?: number): number {
  if (!grid) return 0;
  let n = 0;
  for (let i = 0; i < ZONE_CELLS; i++) if (kind === undefined ? grid[i] : grid[i] === kind) n++;
  return n;
}
