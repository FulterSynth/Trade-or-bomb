import { TERRITORY_R2 } from './config';
import { LOG, SEED } from './items';
import { cellAt, underHall } from './routes';
import { type CellRect, ZONE_CELLS, zoneIndex } from './zones';

// What the player marks to be gathered: the trees of some cells to fell for
// their logs, or the wild wheat of some cells to gather seed from. Workers in
// no working building's slot do it (see Town.gatherWork), and put down what
// they get on the open ground nearby for the carriers. Stored per hall
// (gather/<uid>/<hall key>), one character per cell of the hall's square:
// '0' nothing, otherwise the kind of thing to gather there ('1' logs, '2'
// seed).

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
 * Marks the cells of a rectangle to gather `kind` from, those that have it
 * (`has`: trees for logs, wild wheat for seed), or with `erase` clears the
 * marks of that kind there. Returns a new grid (or the same one when nothing
 * changed).
 */
export function applyGather(
  grid: GatherGrid | null,
  hall: { col: number; row: number },
  rect: CellRect,
  kind: number,
  erase: boolean,
  has: (i: number) => boolean,
): GatherGrid {
  const out = grid ? grid.slice() : new Uint8Array(ZONE_CELLS);
  let changed = false;
  for (let row = Math.min(rect.row0, rect.row1); row <= Math.max(rect.row0, rect.row1); row++) {
    for (let col = Math.min(rect.col0, rect.col1); col <= Math.max(rect.col0, rect.col1); col++) {
      const i = zoneIndex(hall, col, row);
      if (i < 0 || !gatherable(i)) continue;
      if (erase) {
        if (out[i] === kind) {
          out[i] = 0;
          changed = true;
        }
      } else if (out[i] !== kind && has(i)) {
        out[i] = kind;
        changed = true;
      }
    }
  }
  return changed ? out : (grid ?? out);
}

/** How many cells are marked to gather `kind`. */
export function gatherCount(grid: GatherGrid | null | undefined, kind: number): number {
  if (!grid) return 0;
  let n = 0;
  for (let i = 0; i < ZONE_CELLS; i++) if (grid[i] === kind) n++;
  return n;
}
