import { describe, expect, it } from 'vitest';
import { Camera } from '../src/camera';
import { GRID_COLS, GRID_ROWS, MID_STEP, MID_TILE_COLS, TILE_COLS, TILE_SIZE } from '../src/config';
import { MID_BASE } from '../src/land';
import { FINE_MIN_PX, MAX_WANTED_MID, MAX_WANTED_TILES, MID_MIN_PX, tilesInView } from '../src/view-tiles';

const camera = (x: number, y: number, zoom: number) => {
  const c = new Camera(GRID_COLS, GRID_ROWS);
  c.resize(1200, 800);
  c.set(x, y, zoom);
  return c;
};
const fineOf = (ids: number[]) => ids.filter((id) => id < MID_BASE);
const midOf = (ids: number[]) => ids.filter((id) => id >= MID_BASE).map((id) => id - MID_BASE);
const MID_SPAN = TILE_SIZE * MID_STEP;

describe('tiles in view', () => {
  it('needs no tiles when the whole world is in view', () => {
    expect(tilesInView(camera(GRID_COLS / 2, GRID_ROWS / 2, 0), 2)).toEqual([]);
  });

  it('asks for the middle level first, then full tiles from the screen centre out', () => {
    const ids = tilesInView(camera(5000.5, 3000.5, 8), 1);
    expect(ids[0]).toBe(MID_BASE + Math.floor(3000 / MID_SPAN) * MID_TILE_COLS + Math.floor(5000 / MID_SPAN));
    const fine = fineOf(ids);
    expect(fine[0]).toBe(Math.floor(3000 / TILE_SIZE) * TILE_COLS + Math.floor(5000 / TILE_SIZE));
    expect(ids.indexOf(fine[0])).toBe(midOf(ids).length);
    expect(fine.length).toBeLessThanOrEqual(MAX_WANTED_TILES);
    expect(midOf(ids).length).toBeLessThanOrEqual(MAX_WANTED_MID);
  });

  it('asks only for the middle level where full cells are still too small', () => {
    const between = Math.sqrt(MID_MIN_PX * FINE_MIN_PX); // between the two thresholds
    const ids = tilesInView(camera(60000, 14000, between), 1);
    expect(midOf(ids).length).toBeGreaterThan(0);
    expect(fineOf(ids)).toEqual([]);
  });

  it('wraps around the date line', () => {
    const ids = tilesInView(camera(10, 3000, 4), 1);
    const cols = fineOf(ids).map((id) => id % TILE_COLS);
    expect(cols).toContain(0);
    expect(cols).toContain(TILE_COLS - 1);
    const midCols = midOf(ids).map((id) => id % MID_TILE_COLS);
    expect(midCols).toContain(0);
    expect(midCols).toContain(MID_TILE_COLS - 1);
  });

  it('keeps the list short for a tilted view', () => {
    const ids = tilesInView(camera(5000, 3000, 40), 2);
    expect(fineOf(ids).length).toBeGreaterThan(0);
    expect(fineOf(ids).length).toBeLessThanOrEqual(12);
    expect(midOf(ids).length).toBeLessThanOrEqual(4);
  });
});
