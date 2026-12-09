import {
  CHUNK_COLS,
  CHUNK_ROWS,
  CLAIM_CHUNK,
  GRID_COLS,
  HALL_SIZE,
  MIN_HALL_DIST2,
  TERRITORY_R2,
} from './config';

/** A town hall as stored in the database under halls/<key>. */
export interface Hall {
  key: string;
  uid: string;
  col: number;
  row: number;
  cx: number;
  cy: number;
  /** When it was founded (server milliseconds). */
  at?: number;
  /** When its country died out and it fell into ruins (server milliseconds; see ruins.ts), and the country's name then. */
  fell?: number;
  name?: string;
}

/** What placement needs to know about the map. */
export interface MapLookup {
  /** 0 water, 1–3 flat land, 4–6 mountains. */
  code(col: number, row: number): number;
  /** False while the full-detail tile of the cell is still loading. */
  isDetailed(col: number, row: number): boolean;
}

/** The claim chunk of a hall centred on a cell, and its database key. */
export function claimChunk(col: number, row: number): { cx: number; cy: number; key: string } {
  const cx = Math.floor(col / CLAIM_CHUNK);
  const cy = Math.floor(row / CLAIM_CHUNK);
  return { cx, cy, key: `${cx}_${cy}` };
}

/** Column difference the short way round the globe. */
export function wrapDx(dx: number): number {
  return dx - GRID_COLS * Math.round(dx / GRID_COLS);
}

export function hallDist2(a: { col: number; row: number }, b: { col: number; row: number }): number {
  const dx = wrapDx(a.col - b.col);
  const dy = a.row - b.row;
  return dx * dx + dy * dy;
}

/** Whether a cell lies within a hall's territory, a disc around it that takes in water too. */
export function inDisc(hall: { col: number; row: number }, col: number, row: number): boolean {
  return hallDist2(hall, { col, row }) <= TERRITORY_R2;
}

/** The hall whose territory holds a cell, if any. */
export function ownerOf(halls: Iterable<Hall>, col: number, row: number): Hall | null {
  for (const hall of halls) if (inDisc(hall, col, row)) return hall;
  return null;
}

/** The hall standing on a cell, if any. */
export function hallAt(halls: Iterable<Hall>, col: number, row: number): Hall | null {
  const half = (HALL_SIZE - 1) / 2;
  for (const hall of halls) {
    if (Math.abs(wrapDx(col - hall.col)) <= half && Math.abs(row - hall.row) <= half) return hall;
  }
  return null;
}

/**
 * Why a town hall cannot be founded centred on a cell, or null if it can.
 * Mirrors the database rules (claim chunks and spacing) and adds the map
 * checks the database cannot do (flat land under the whole hall).
 */
export function placementProblem(col: number, row: number, halls: Iterable<Hall>, map: MapLookup): string | null {
  const { cx, cy } = claimChunk(col, row);
  if (cx < 1 || cx > CHUNK_COLS - 2 || cy < 1 || cy > CHUNK_ROWS - 2) {
    return 'Тут надто близько до полюса або до лінії зміни дат.';
  }
  const half = (HALL_SIZE - 1) / 2;
  for (let r = row - half; r <= row + half; r++) {
    for (let c = col - half; c <= col + half; c++) {
      if (!map.isDetailed(c, r)) return 'Мапа тут ще довантажується, спробуйте за мить.';
      const code = map.code(c, r);
      if (code === 0) return 'Ратуша має стояти на суші: тут заважає вода.';
      if (code > 3) return 'Ратуша має стояти на рівній землі: тут заважають гори.';
    }
  }
  for (const hall of halls) {
    if ((hall.cx === cx && hall.cy === cy) || hallDist2(hall, { col, row }) < MIN_HALL_DIST2) {
      return 'Тут уже чужа територія або надто близько до сусідньої країни.';
    }
  }
  return null;
}
