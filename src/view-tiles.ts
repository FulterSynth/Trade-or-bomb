import type { Camera } from './camera';
import { GRID_COLS, GRID_ROWS, MID_STEP, MID_TILE_COLS, MID_TILE_ROWS, TILE_COLS, TILE_ROWS, TILE_SIZE } from './config';
import { MID_BASE } from './land';

/** Device pixels per cell from which full-detail tiles replace the middle level. */
export const FINE_MIN_PX = 0.9;
/** Device pixels per cell from which the middle level replaces the coarse map: where its own cells reach FINE_MIN_PX. */
export const MID_MIN_PX = FINE_MIN_PX / MID_STEP;
/** Never ask for more tiles of one level than this at once (land.ts keeps 128 tiles of both levels). */
export const MAX_WANTED_TILES = 80;
export const MAX_WANTED_MID = 40;

/**
 * Ids (row-major within the level) of one level's tiles on screen, when its
 * cells are big enough there to need it, nearest to the screen centre first.
 * `span` is the side of one tile in map cells.
 */
function levelInView(camera: Camera, dpr: number, minPx: number, span: number, cols: number, rows: number, max: number): number[] {
  if (camera.zoom * dpr < minPx) return [];
  const halfW = camera.width / 2 / camera.zoom + 1;
  const halfH = camera.height / 2 / camera.zoom + 1;
  const tx0 = Math.floor((camera.x - halfW) / span);
  const tx1 = Math.floor((camera.x + halfW) / span);
  const ty0 = Math.max(0, Math.floor((camera.y - halfH) / span));
  const ty1 = Math.min(rows - 1, Math.floor((camera.y + halfH) / span));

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
