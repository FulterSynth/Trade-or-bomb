import { CELL_DEG, GRID_COLS, GRID_ROWS } from './config';

/**
 * A map cell. Columns run west to east from 180°W, rows run north to south
 * from 90°N. World coordinates used by the camera are measured in cells.
 */
export interface Cell {
  col: number;
  row: number;
}

export function wrapCol(col: number, cols = GRID_COLS): number {
  return ((col % cols) + cols) % cols;
}

export function cellAtLonLat(lon: number, lat: number): Cell {
  const row = Math.min(GRID_ROWS - 1, Math.max(0, Math.floor((90 - lat) / CELL_DEG)));
  return { col: wrapCol(Math.floor((lon + 180) / CELL_DEG)), row };
}

/** Cell under a world position; x wraps around the globe, y beyond the poles has no cell. */
export function cellAtWorld(x: number, y: number): Cell | null {
  if (!(y >= 0 && y < GRID_ROWS)) return null;
  return { col: wrapCol(Math.floor(x)), row: Math.floor(y) };
}

export function cellCenter({ col, row }: Cell): { lon: number; lat: number } {
  return { lon: -180 + (col + 0.5) * CELL_DEG, lat: 90 - (row + 0.5) * CELL_DEG };
}

export function cellIndex({ col, row }: Cell): number {
  return row * GRID_COLS + col;
}

export function sameCell(a: Cell | null, b: Cell | null): boolean {
  return a === b || (a !== null && b !== null && a.col === b.col && a.row === b.row);
}

export function formatLatLon(lat: number, lon: number): string {
  const ns = lat >= 0 ? 'пн. ш.' : 'пд. ш.';
  const ew = lon >= 0 ? 'сх. д.' : 'зх. д.';
  return `${Math.abs(lat).toFixed(2)}° ${ns}, ${Math.abs(lon).toFixed(2)}° ${ew}`;
}
