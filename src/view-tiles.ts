import type { Camera } from './camera';
import { GRID_COLS, GRID_ROWS, TILE_COLS, TILE_ROWS, TILE_SIZE } from './config';

/** Device pixels per cell from which full-detail tiles replace the coarse map. */
export const FINE_MIN_PX = 0.9;
/** Never ask for more tiles than this at once. */
export const MAX_WANTED_TILES = 80;

/** Device pixels per cell at a screen point (along the more squashed screen axis). */
function cellPxAt(camera: Camera, dpr: number, x: number, y: number): number {
  const a = camera.screenToWorld(x, y);
  const b = camera.screenToWorld(x + 1, y);
  const c = camera.screenToWorld(x, y + 1);
  return dpr / Math.max(Math.hypot(b.x - a.x, b.y - a.y), Math.hypot(c.x - a.x, c.y - a.y));
}

/**
 * Ids (row-major) of the tiles whose cells are big enough on screen to need
 * full detail, nearest to the screen centre first. Cells shrink towards the
 * top of a tilted view, so only the screen below some row needs tiles.
 */
export function tilesInView(camera: Camera, dpr: number): number[] {
  const { width: w, height: h } = camera;
  if (cellPxAt(camera, dpr, w / 2, h - 1) < FINE_MIN_PX) return [];
  let top = 0;
  if (cellPxAt(camera, dpr, w / 2, 0) < FINE_MIN_PX) {
    let lo = 0;
    let hi = h - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (cellPxAt(camera, dpr, w / 2, mid) >= FINE_MIN_PX) hi = mid;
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
  const tx0 = Math.floor((Math.min(...xs) - 1) / TILE_SIZE);
  const tx1 = Math.floor((Math.max(...xs) + 1) / TILE_SIZE);
  const ty0 = Math.max(0, Math.floor((Math.min(...ys) - 1) / TILE_SIZE));
  const ty1 = Math.min(TILE_ROWS - 1, Math.floor((Math.max(...ys) + 1) / TILE_SIZE));

  const found = new Map<number, number>(); // id -> squared distance to the camera, in cells
  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= Math.min(tx1, tx0 + TILE_COLS - 1); tx++) {
      const wrapped = ((tx % TILE_COLS) + TILE_COLS) % TILE_COLS;
      let dx = (tx + 0.5) * TILE_SIZE - camera.x;
      dx -= GRID_COLS * Math.round(dx / GRID_COLS);
      const dy = Math.min(GRID_ROWS, (ty + 0.5) * TILE_SIZE) - camera.y;
      found.set(ty * TILE_COLS + wrapped, dx * dx + dy * dy);
    }
  }
  return [...found]
    .sort((a, b) => a[1] - b[1])
    .slice(0, MAX_WANTED_TILES)
    .map(([id]) => id);
}
