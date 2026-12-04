import { describe, expect, it } from 'vitest';
import { Camera } from '../src/camera';
import { GRID_COLS, GRID_ROWS, TILE_COLS, TILE_SIZE } from '../src/config';
import { MAX_WANTED_TILES, tilesInView } from '../src/view-tiles';

const camera = (x: number, y: number, zoom: number) => {
  const c = new Camera(GRID_COLS, GRID_ROWS);
  c.resize(1200, 800);
  c.set(x, y, zoom);
  return c;
};

describe('tiles in view', () => {
  it('needs no tiles when the whole world is in view', () => {
    expect(tilesInView(camera(GRID_COLS / 2, GRID_ROWS / 2, 0), 2)).toEqual([]);
  });

  it('starts with the tile under the screen centre when zoomed in', () => {
    const ids = tilesInView(camera(5000.5, 3000.5, 8), 1);
    expect(ids[0]).toBe(Math.floor(3000 / TILE_SIZE) * TILE_COLS + Math.floor(5000 / TILE_SIZE));
    expect(ids.length).toBeGreaterThan(0);
    expect(ids.length).toBeLessThanOrEqual(MAX_WANTED_TILES);
  });

  it('wraps around the date line', () => {
    const ids = tilesInView(camera(10, 3000, 4), 1);
    const cols = ids.map((id) => id % TILE_COLS);
    expect(cols).toContain(0);
    expect(cols).toContain(TILE_COLS - 1);
  });

  it('keeps the list short for a tilted view', () => {
    const ids = tilesInView(camera(5000, 3000, 40), 2);
    expect(ids.length).toBeGreaterThan(0);
    expect(ids.length).toBeLessThanOrEqual(12);
  });
});
