import type { Point } from './buildings';
import { TERRITORY_R2, TERRITORY_RADIUS } from './config';
import { cellAt, cellIndex } from './routes';
import { wrapDx } from './territory';
import { ZONE_CELLS } from './zones';

// Road past the border. A country's people may walk out of it and lay road
// up to WAYS_BEYOND cells past its border; everything else they do stays
// within it. That road lies on a bigger square round the town hall than the
// zones do, WAY_SIDE cells across, and the people's walks are planned on
// this bigger square too (the hall's square in the middle of it). Stored
// per hall (ways/<uid>/<hall key>), a character a cell: '0' nothing, '1' to
// '5' planned road with 0 to 4 of the trees on it felled, '6' road. Only
// cells past the border and within reach hold any.

/** How far past its border a country's people may lay road, in cells. */
export const WAYS_BEYOND = 16;
/** The bigger square round a town hall: its half side, side and cells. */
export const WAY_R = TERRITORY_RADIUS + WAYS_BEYOND;
export const WAY_SIDE = 2 * WAY_R + 1;
export const WAY_CELLS = WAY_SIDE * WAY_SIDE;
/** Road may go on cells within this squared distance of the hall's middle cell: up to WAYS_BEYOND cells past the border. */
export const WAY_R2 = Math.floor((Math.sqrt(TERRITORY_R2) + WAYS_BEYOND) ** 2);

/** Planned road with no tree on it felled yet; WAY_PLAN + k: k trees felled. */
export const WAY_PLAN = 1;
/** Road, trodden. */
export const WAY_ROAD = 6;
const MAX_FELLED = WAY_ROAD - 1 - WAY_PLAN;

/** Index of the cell (dc, dr) in the bigger square; -1 outside it. */
export const wayIndex = (dc: number, dr: number) => (Math.abs(dc) > WAY_R || Math.abs(dr) > WAY_R ? -1 : (dr + WAY_R) * WAY_SIDE + dc + WAY_R);
/** The cell (dc, dr) of an index of the bigger square. */
export const wayAt = (w: number): Point => [(w % WAY_SIDE) - WAY_R, Math.floor(w / WAY_SIDE) - WAY_R];
/** The middle of a cell of the bigger square. */
export const wayMiddle = (w: number): Point => [(w % WAY_SIDE) - WAY_R + 0.5, Math.floor(w / WAY_SIDE) - WAY_R + 0.5];
/** The cell of the bigger square a point is on, or -1 outside it. */
export const wayOfPoint = (x: number, y: number) => wayIndex(Math.floor(x), Math.floor(y));

/** Per cell of the hall's square, the same cell of the bigger square; per cell of the bigger square, the same cell of the hall's square (-1 past it). */
export const ZONE_TO_WAY = new Int16Array(ZONE_CELLS);
export const WAY_TO_ZONE = new Int16Array(WAY_CELLS);
/** Per cell of the bigger square: 1 within the territory, 2 past the border within reach of road, 0 further. */
export const WAY_REGION = new Uint8Array(WAY_CELLS);
export const INSIDE = 1;
export const BEYOND = 2;
for (let i = 0; i < ZONE_CELLS; i++) {
  const [dc, dr] = cellAt(i);
  ZONE_TO_WAY[i] = wayIndex(dc, dr);
}
for (let w = 0; w < WAY_CELLS; w++) {
  const [dc, dr] = wayAt(w);
  WAY_TO_ZONE[w] = cellIndex(dc, dr);
  const d = dc * dc + dr * dr;
  WAY_REGION[w] = d <= TERRITORY_R2 ? INSIDE : d <= WAY_R2 ? BEYOND : 0;
}

/** The cells of the bigger square within the territory, and those past the border within reach of road. */
export const INSIDE_CELLS = Int16Array.from({ length: WAY_CELLS }, (_, w) => w).filter((w) => WAY_REGION[w] === INSIDE);
export const BEYOND_CELLS = Int16Array.from({ length: WAY_CELLS }, (_, w) => w).filter((w) => WAY_REGION[w] === BEYOND);

/** The cell of the bigger square for a cell of the hall's square (-1 for none). */
export const wayOf = (i: number) => (i >= 0 && i < ZONE_CELLS ? ZONE_TO_WAY[i] : -1);
/** The cell of the hall's square for a cell of the bigger square (-1 past it). */
export const zoneOf = (w: number) => (w >= 0 && w < WAY_CELLS ? WAY_TO_ZONE[w] : -1);

/** Road planned (and not trodden yet) on a cell, with or without trees left on it. */
export const isWayPlan = (v: number) => v >= WAY_PLAN && v < WAY_ROAD;
/** Trees felled on planned road past the border. */
export const wayFelled = (v: number) => (isWayPlan(v) ? v - WAY_PLAN : 0);
/** The trees standing on a cell past the border, of `grown` there: none on road. */
export const wayTrees = (v: number, grown: number) => (v === WAY_ROAD ? 0 : Math.max(0, grown - wayFelled(v)));
/** One more tree felled on planned road past the border. */
export const wayFell = (v: number) => (isWayPlan(v) ? Math.min(WAY_PLAN + MAX_FELLED, v + 1) : v);

/** Road past the border from its database string (anything not past the border within reach is let go); null when it is not one. */
export function decodeWays(text: unknown): Uint8Array | null {
  if (typeof text !== 'string' || text.length !== WAY_CELLS) return null;
  const out = new Uint8Array(WAY_CELLS);
  for (let w = 0; w < WAY_CELLS; w++) {
    const v = text.charCodeAt(w) - 48;
    if (v < 0 || v > WAY_ROAD) return null;
    if (WAY_REGION[w] === BEYOND) out[w] = v;
  }
  return out;
}

export function encodeWays(grid: Uint8Array): string {
  let out = '';
  for (let w = 0; w < WAY_CELLS; w++) out += String(WAY_REGION[w] === BEYOND ? grid[w] || 0 : 0);
  return out;
}

/** Whether any road is planned or trodden past the border. */
export function anyWays(grid: Uint8Array | null | undefined): boolean {
  if (!grid) return false;
  for (let w = 0; w < WAY_CELLS; w++) if (grid[w]) return true;
  return false;
}

/** Whether a cell of the map lies within the territory of one of `others` (town halls' middle cells). */
export function foreignAt(others: readonly { col: number; row: number }[], col: number, row: number): boolean {
  for (const o of others) {
    const dc = wrapDx(col - o.col);
    const dr = row - o.row;
    if (dc * dc + dr * dr <= TERRITORY_R2) return true;
  }
  return false;
}

/**
 * Road past the border after the player drew a road over `cells` (in the
 * order drawn): planned on the cells past the border within reach, on land
 * (not water) and not in another country (`foreign`); with `erase`, road
 * there cleared instead. Returns the grid (a new one, or the same when
 * nothing changed) and how many cells it planned.
 */
export function applyWays(
  grid: Uint8Array | null | undefined,
  hall: { col: number; row: number },
  cells: { col: number; row: number }[],
  erase: boolean,
  code: (col: number, row: number) => number,
  foreign: (col: number, row: number) => boolean,
): { grid: Uint8Array | null; added: number } {
  let out: Uint8Array | null = null;
  let added = 0;
  for (const { col, row } of cells) {
    const w = wayIndex(wrapDx(col - hall.col), row - hall.row);
    if (w < 0 || WAY_REGION[w] !== BEYOND) continue;
    const v = (out ?? grid)?.[w] ?? 0;
    if (erase) {
      if (!v) continue;
      out ??= grid ? grid.slice() : new Uint8Array(WAY_CELLS);
      out[w] = 0;
    } else {
      if (v || code(col, row) === 0 || foreign(col, row)) continue;
      out ??= grid ? grid.slice() : new Uint8Array(WAY_CELLS);
      out[w] = WAY_PLAN;
      added++;
    }
  }
  return { grid: out ?? grid ?? null, added };
}
