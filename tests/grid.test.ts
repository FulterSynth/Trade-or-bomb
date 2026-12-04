import { describe, expect, it } from 'vitest';
import { CELL_DEG, GRID_COLS, GRID_ROWS } from '../src/config';
import { cellAtLonLat, cellAtWorld, cellCenter, formatLatLon, wrapCol } from '../src/grid';

describe('grid', () => {
  it('covers the globe with 0.003125° cells', () => {
    expect(CELL_DEG).toBe(0.003125);
    expect(GRID_COLS).toBe(115200);
    expect(GRID_ROWS).toBe(57600);
  });

  it('maps lon/lat to cells and back to the cell centre', () => {
    const kyiv = cellAtLonLat(30.52, 50.45);
    const centre = cellCenter(kyiv);
    expect(Math.abs(centre.lon - 30.52)).toBeLessThanOrEqual(CELL_DEG / 2);
    expect(Math.abs(centre.lat - 50.45)).toBeLessThanOrEqual(CELL_DEG / 2);
  });

  it('puts the corners of the map in the corner cells', () => {
    expect(cellAtLonLat(-180, 90)).toEqual({ col: 0, row: 0 });
    expect(cellAtLonLat(179.999, -90)).toEqual({ col: GRID_COLS - 1, row: GRID_ROWS - 1 });
    expect(cellAtLonLat(180, 0).col).toBe(0); // 180°E is the same meridian as 180°W
  });

  it('wraps columns around the date line', () => {
    expect(wrapCol(-1)).toBe(GRID_COLS - 1);
    expect(wrapCol(GRID_COLS)).toBe(0);
    expect(cellAtWorld(-0.5, 10)).toEqual({ col: GRID_COLS - 1, row: 10 });
    expect(cellAtWorld(GRID_COLS + 2.5, 10)).toEqual({ col: 2, row: 10 });
  });

  it('has no cells beyond the poles', () => {
    expect(cellAtWorld(10, -0.01)).toBeNull();
    expect(cellAtWorld(10, GRID_ROWS)).toBeNull();
  });

  it('formats coordinates in Ukrainian', () => {
    expect(formatLatLon(50.45, 30.52)).toBe('50.45° пн. ш., 30.52° сх. д.');
    expect(formatLatLon(-33.9, -70.65)).toBe('33.90° пд. ш., 70.65° зх. д.');
  });
});
