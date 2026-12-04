import type { Camera } from './camera';
import { GRID_COLS, GRID_ROWS, MID_STEP, MID_TILE_COLS, MID_TILE_ROWS, TILE_COLS, TILE_ROWS, TILE_SIZE } from './config';
import { MID_BASE } from './land';

/** Device pixels per cell from which full-detail tiles replace the middle level. */
export const FINE_MIN_PX = 0.9;
/** Device pixels per cell from which the middle level replaces the coarse map: where its own cells reach FINE_MIN_PX. */
export const MID_MIN_PX = FINE_MIN_PX / MID_STEP;
/** Never ask for more tiles of one level than this at once (the atlas in land.ts holds both). */
export const MAX_WANTED_TILES = 80;
export const MAX_WANTED_MID = 40;

/** Device pixels per cell at a screen point (along the more squashed screen axis). */
function cellPxAt(camera: Camera, dpr: number, x: number, y: number): number {
  const a = camera.screenToWorld(x, y);
  const b = camera.screenToWorld(x + 1, y);
  const c = camera.screenToWorld(x, y + 1);
  return dpr / Math.max(Math.hypot(b.x - a.x, b.y - a.y), Math.hypot(c.x - a.x, c.y - a.y));
}

/**
 * Ids (row-major within the level) of one level's tiles whose cells are big
 * enough on screen to need it, nearest to the screen centre first. Cells
 * shrink towards the top of a tilted view, so only the screen below some row
 * needs tiles. `span` is the side of one tile in map cells.
 */
function levelInView(camera: Camera, dpr: number, minPx: number, span: number, cols: number, rows: number, max: number): number[] {
  const { width: w, height: h } = camera;
  if (cellPxAt(camera, dpr, w / 2, h - 1) < minPx) return [];
  let top = 0;
  if (cellPxAt(camera, dpr, w / 2, 0) < minPx) {
    let lo = 0;
    let hi = h - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (cellPxAt(camera, dpr, w / 2, mid) >= minPx) hi = mid;
      else lo = mid;
    }
    top = hi;
  }
  const corners = [
    camera.screenToWorld(0, top),
    camera.screenToWorld(w, top),
    camera.screenToWorld(0, h),
    camera.screenToWorld(w, h),
  ];
  const xs = corners.map((p) => p.x);
  const ys = corners.map((p) => p.y);
  const tx0 = Math.floor((Math.min(...xs) - 1) / span);
  const tx1 = Math.floor((Math.max(...xs) + 1) / span);
  const ty0 = Math.max(0, Math.floor((Math.min(...ys) - 1) / span));
  const ty1 = Math.min(rows - 1, Math.floor((Math.max(...ys) + 1) / span));

  const found = new Map<number, number>(); // id -> squared distance to the camera, in cells
  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= Math.min(tx1, tx0 + cols - 1); tx++) {
      const wrapped = ((tx % cols) + cols) % cols;
      let dx = (tx + 0.5) * span - camera.x;
      dx -= GRID_COLS * Math.round(dx / GRID_COLS);
      const dy = Math.min(GRID_ROWS, (ty + 0.5) * span) - camera.y;
      found.set(ty * cols + wrapped, dx * dx + dy * dy);
    }
  }
  return [...found]
    .sort((a, b) => a[1] - b[1])
    .slice(0, max)
    .map(([id]) => id);
}

/**
 * Tiles to load for the view, most urgent first: the middle level wherever
 * the coarse map would show as big squares (also under full detail, where it
 * stands in while the full tiles load, so it comes first), then full-detail
 * tiles where cells are big enough. Middle-level ids start at MID_BASE.
 */
export function tilesInView(camera: Camera, dpr: number): number[] {
  const mid = levelInView(camera, dpr, MID_MIN_PX, TILE_SIZE * MID_STEP, MID_TILE_COLS, MID_TILE_ROWS, MAX_WANTED_MID);
  const fine = levelInView(camera, dpr, FINE_MIN_PX, TILE_SIZE, TILE_COLS, TILE_ROWS, MAX_WANTED_TILES);
  return [...mid.map((id) => MID_BASE + id), ...fine];
}
