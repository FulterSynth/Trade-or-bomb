import { HALL_SIZE, TERRITORY_RADIUS } from './config';
import { inDisc, wrapDx } from './territory';

// Zones, roads and homes: a country marks cells of its territory for homes
// (residential) or for shops and offices (commercial), and plans roads.
// Each town hall keeps one grid of the square around it, a byte per cell,
// stored in the database as a string of digits (zones/<uid>/<hall key>).
// Builders turn planned road into road, and build a home on each plot of a
// residential zone; the grid then says what stands there.

/** 0 none, 1 residential plot, 2 commercial, 3 road, 4 planned road, 5 home (built on a residential plot). */
export type ZoneKind = 0 | 1 | 2 | 3 | 4 | 5;
export const RESIDENTIAL = 1;
export const COMMERCIAL = 2;
export const ROAD = 3;
export const ROAD_PLAN = 4;
export const HOME = 5;
/** Gold for one cell of road, paid when it is planned. */
export const ROAD_COST = 1;

/** Side of the square around a hall that holds its whole territory. */
export const ZONE_SIDE = 2 * TERRITORY_RADIUS + 1;
export const ZONE_CELLS = ZONE_SIDE * ZONE_SIDE;

/** A hall's zones: ZONE_CELLS bytes, row by row from the north-west corner of its square. */
export type ZoneGrid = Uint8Array;

const HALF = (HALL_SIZE - 1) / 2;

/** Whether a cell kind is road, built or planned. */
export const isRoad = (kind: number) => kind === ROAD || kind === ROAD_PLAN;

/** Whether a cell kind belongs to the zone `kind` marks: a home stands on a residential plot. */
export const inZone = (cell: number, kind: 1 | 2) => cell === kind || (kind === RESIDENTIAL && cell === HOME);

/** Index of a cell in a hall's grid, or -1 outside its square. */
export function zoneIndex(hall: { col: number; row: number }, col: number, row: number): number {
  const dc = wrapDx(col - hall.col);
  const dr = row - hall.row;
  if (Math.abs(dc) > TERRITORY_RADIUS || Math.abs(dr) > TERRITORY_RADIUS) return -1;
  return (dr + TERRITORY_RADIUS) * ZONE_SIDE + dc + TERRITORY_RADIUS;
}

/** The cell (column wrapped to the hall's side of the date line) of an index in a hall's grid. */
export function zoneCell(hall: { col: number; row: number }, index: number): { col: number; row: number } {
  return {
    col: hall.col + (index % ZONE_SIDE) - TERRITORY_RADIUS,
    row: hall.row + Math.floor(index / ZONE_SIDE) - TERRITORY_RADIUS,
  };
}

export function zoneAt(grid: ZoneGrid | null | undefined, hall: { col: number; row: number }, col: number, row: number): ZoneKind {
  if (!grid) return 0;
  const i = zoneIndex(hall, col, row);
  return i < 0 ? 0 : (grid[i] as ZoneKind);
}

export function encodeZones(grid: ZoneGrid): string {
  let out = '';
  for (let i = 0; i < grid.length; i++) out += grid[i];
  return out;
}

/** A grid from its database string; null when the string is not one. */
export function decodeZones(text: unknown): ZoneGrid | null {
  if (typeof text !== 'string' || text.length !== ZONE_CELLS) return null;
  const grid = new Uint8Array(ZONE_CELLS);
  for (let i = 0; i < ZONE_CELLS; i++) {
    const v = text.charCodeAt(i) - 48;
    if (v < 0 || v > 5) return null;
    grid[i] = v;
  }
  return grid;
}

export function zoneCount(grid: ZoneGrid | null | undefined, kind: ZoneKind): number {
  if (!grid) return 0;
  let n = 0;
  for (let i = 0; i < grid.length; i++) if (grid[i] === kind) n++;
  return n;
}

/** Cells of road, built or planned: what the treasury has paid for. */
export function roadCount(grid: ZoneGrid | null | undefined): number {
  return zoneCount(grid, ROAD) + zoneCount(grid, ROAD_PLAN);
}

/**
 * Whether a cell may take a zone: inside the hall's territory, on flat land
 * (code 1–3; not water, not mountains), and not under the town hall itself.
 */
export function zoneable(hall: { col: number; row: number }, col: number, row: number, code: (col: number, row: number) => number): boolean {
  if (!inDisc(hall, col, row)) return false;
  if (Math.abs(wrapDx(col - hall.col)) <= HALF && Math.abs(row - hall.row) <= HALF) return false;
  const c = code(col, row);
  return c >= 1 && c <= 3;
}

/** A rectangle of cells between two corners picked on the map (either order). */
export interface CellRect {
  col0: number;
  row0: number;
  col1: number;
  row1: number;
}

/**
 * The grid after marking every cell of `rect` that may take a zone as `kind`
 * (roads and homes stay as they are), or, when `erase` is set, after clearing
 * the cells of `rect` that belong to `kind` (homes on residential plots go
 * too). The grid passed in is not changed.
 */
export function applyZones(
  grid: ZoneGrid | null | undefined,
  hall: { col: number; row: number },
  rect: CellRect,
  kind: 1 | 2,
  erase: boolean,
  code: (col: number, row: number) => number,
): ZoneGrid {
  const out = grid ? grid.slice() : new Uint8Array(ZONE_CELLS);
  // Corners relative to the hall, so a rectangle across the date line works too.
  const a = wrapDx(rect.col0 - hall.col);
  const b = wrapDx(rect.col1 - hall.col);
  const dc0 = Math.max(-TERRITORY_RADIUS, Math.min(a, b));
  const dc1 = Math.min(TERRITORY_RADIUS, Math.max(a, b));
  const dr0 = Math.max(-TERRITORY_RADIUS, Math.min(rect.row0, rect.row1) - hall.row);
  const dr1 = Math.min(TERRITORY_RADIUS, Math.max(rect.row0, rect.row1) - hall.row);
  for (let dr = dr0; dr <= dr1; dr++) {
    for (let dc = dc0; dc <= dc1; dc++) {
      const i = (dr + TERRITORY_RADIUS) * ZONE_SIDE + dc + TERRITORY_RADIUS;
      if (erase) {
        if (inZone(out[i], kind)) out[i] = 0;
      } else if (out[i] <= COMMERCIAL && zoneable(hall, hall.col + dc, hall.row + dr, code)) {
        out[i] = kind;
      }
    }
  }
  return out;
}

export function sameZones(a: ZoneGrid | null | undefined, b: ZoneGrid | null | undefined): boolean {
  const n = (g: ZoneGrid | null | undefined) => (g && g.some((v) => v !== 0) ? g : null);
  const x = n(a);
  const y = n(b);
  if (!x || !y) return x === y;
  for (let i = 0; i < ZONE_CELLS; i++) if (x[i] !== y[i]) return false;
  return true;
}

/**
 * Whether a cell may take a road: inside the hall's territory, on any land
 * (mountains too, not water), and not under the town hall.
 */
export function roadable(hall: { col: number; row: number }, col: number, row: number, code: (col: number, row: number) => number): boolean {
  if (!inDisc(hall, col, row)) return false;
  if (Math.abs(wrapDx(col - hall.col)) <= HALF && Math.abs(row - hall.row) <= HALF) return false;
  return code(col, row) !== 0;
}

/**
 * The grid after planning road on `cells` (in the order they were drawn), as
 * many as `budget` new road cells pay for, and how many it planned. Planned
 * road takes the place of an empty plot or a shop zone, never of a home.
 * With `erase`, it clears road, built or planned, from those cells instead.
 * The grid passed in is not changed.
 */
export function applyRoads(
  grid: ZoneGrid | null | undefined,
  hall: { col: number; row: number },
  cells: { col: number; row: number }[],
  erase: boolean,
  budget: number,
  code: (col: number, row: number) => number,
): { grid: ZoneGrid; added: number } {
  const out = grid ? grid.slice() : new Uint8Array(ZONE_CELLS);
  let added = 0;
  for (const { col, row } of cells) {
    const i = zoneIndex(hall, col, row);
    if (i < 0) continue;
    if (erase) {
      if (isRoad(out[i])) out[i] = 0;
    } else if (!isRoad(out[i]) && out[i] !== HOME && added + 1 <= budget && roadable(hall, col, row, code)) {
      out[i] = ROAD_PLAN;
      added++;
    }
  }
  return { grid: out, added };
}

/**
 * Cells in a line from one to the next, side by side (never only corner to
 * corner), so a quick swipe still plans a road without gaps.
 */
export function cellsBetween(a: { col: number; row: number }, b: { col: number; row: number }): { col: number; row: number }[] {
  const out: { col: number; row: number }[] = [];
  let col = a.col;
  let row = a.row;
  const dx = wrapDx(b.col - a.col);
  const dy = b.row - a.row;
  const steps = Math.abs(dx) + Math.abs(dy);
  let sx = 0;
  let sy = 0;
  for (let k = 0; k < steps; k++) {
    // Step along whichever axis lags behind the straight line more.
    if (Math.abs(dy) * (2 * Math.abs(sx) + 1) < Math.abs(dx) * (2 * Math.abs(sy) + 1)) {
      sx += Math.sign(dx);
      col += Math.sign(dx);
    } else {
      sy += Math.sign(dy);
      row += Math.sign(dy);
    }
    out.push({ col, row });
  }
  return out;
}
