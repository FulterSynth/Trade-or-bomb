import { describe, expect, it } from 'vitest';
import { TERRITORY_RADIUS } from '../src/config';
import {
  applyRoads,
  applyZones,
  cellsBetween,
  COMMERCIAL,
  decodeZones,
  encodeZones,
  HOME,
  inZone,
  isRoad,
  RESIDENTIAL,
  ROAD,
  ROAD_PLAN,
  roadCount,
  sameZones,
  ZONE_CELLS,
  zoneAt,
  zoneCount,
  zoneIndex,
  zoneable,
} from '../src/zones';

const hall = { col: 1000, row: 500 };
// Flat land everywhere, except a lake to the east and mountains to the south.
const code = (col: number, row: number) => (col >= 1010 ? 0 : row >= 510 ? 4 : 1);

describe('zones', () => {
  it('reads back what it writes, and refuses anything else', () => {
    const grid = new Uint8Array(ZONE_CELLS).map((_, i) => i % 6);
    const text = encodeZones(grid);
    expect(text).toHaveLength(ZONE_CELLS);
    expect(decodeZones(text)).toEqual(grid);
    expect(decodeZones(text.slice(1))).toBeNull();
    expect(decodeZones(`6${text.slice(1)}`)).toBeNull();
    expect(decodeZones(`4${text.slice(1)}`)?.[0]).toBe(ROAD_PLAN);
    expect(decodeZones(`5${text.slice(1)}`)?.[0]).toBe(HOME);
    expect(decodeZones(42)).toBeNull();
  });

  it('marks only flat land of the territory, around the town hall', () => {
    expect(zoneable(hall, 1000, 500, code)).toBe(false); // under the hall
    expect(zoneable(hall, 1002, 500, code)).toBe(true);
    expect(zoneable(hall, 1012, 500, code)).toBe(false); // water
    expect(zoneable(hall, 1000, 512, code)).toBe(false); // mountains
    expect(zoneable(hall, 1000 - TERRITORY_RADIUS - 1, 500, code)).toBe(false); // outside the territory
    expect(zoneable(hall, 1000 - 12, 500 - 12, code)).toBe(false); // the corner of the square is outside the disc
  });

  it('marks a rectangle dragged either way, skipping what cannot take a zone', () => {
    const grid = applyZones(null, hall, { col0: 1003, row0: 503, col1: 997, row1: 497 }, RESIDENTIAL, false, code);
    // 7 × 7 cells, minus the 3 × 3 under the hall.
    expect(zoneCount(grid, RESIDENTIAL)).toBe(49 - 9);
    expect(zoneAt(grid, hall, 997, 497)).toBe(RESIDENTIAL);
    expect(zoneAt(grid, hall, 1000, 500)).toBe(0);
    const shops = applyZones(grid, hall, { col0: 1005, row0: 500, col1: 1015, row1: 500 }, COMMERCIAL, false, code);
    expect(zoneCount(shops, COMMERCIAL)).toBe(5); // 1005..1009; the lake starts at 1010
    expect(zoneCount(grid, COMMERCIAL)).toBe(0); // the grid passed in stays as it was
  });

  it('clears only the zone being erased', () => {
    let grid = applyZones(null, hall, { col0: 1002, row0: 495, col1: 1004, row1: 495 }, RESIDENTIAL, false, code);
    grid = applyZones(grid, hall, { col0: 1005, row0: 495, col1: 1006, row1: 495 }, COMMERCIAL, false, code);
    const erased = applyZones(grid, hall, { col0: 1000, row0: 495, col1: 1010, row1: 495 }, RESIDENTIAL, true, code);
    expect(zoneCount(erased, RESIDENTIAL)).toBe(0);
    expect(zoneCount(erased, COMMERCIAL)).toBe(2);
  });

  it('finds cells across the date line', () => {
    const west = { col: 30, row: 500 };
    expect(zoneIndex(west, 115200 - 3, 500)).toBe(zoneIndex(west, -3, 500));
    expect(zoneIndex(west, 30 + TERRITORY_RADIUS + 1, 500)).toBe(-1);
  });

  it('treats an empty grid like no grid', () => {
    expect(sameZones(null, new Uint8Array(ZONE_CELLS))).toBe(true);
    const one = new Uint8Array(ZONE_CELLS);
    one[5] = 2;
    expect(sameZones(null, one)).toBe(false);
    expect(sameZones(one, one.slice())).toBe(true);
  });

  it('counts a home as residential, and planned road as road', () => {
    expect(inZone(HOME, RESIDENTIAL)).toBe(true);
    expect(inZone(HOME, COMMERCIAL)).toBe(false);
    expect(isRoad(ROAD_PLAN) && isRoad(ROAD) && !isRoad(HOME)).toBe(true);
  });

  it('clears homes with their residential zone, and never marks zones over homes or road', () => {
    let grid = applyZones(null, hall, { col0: 1002, row0: 495, col1: 1005, row1: 495 }, RESIDENTIAL, false, code);
    const i = zoneIndex(hall, 1003, 495);
    grid[i] = HOME;
    const shops = applyZones(grid, hall, { col0: 1002, row0: 495, col1: 1005, row1: 495 }, COMMERCIAL, false, code);
    expect(shops[i]).toBe(HOME);
    expect(zoneCount(shops, COMMERCIAL)).toBe(3);
    grid = applyZones(grid, hall, { col0: 1000, row0: 495, col1: 1010, row1: 495 }, RESIDENTIAL, true, code);
    expect(grid[i]).toBe(0);
    expect(zoneCount(grid, RESIDENTIAL)).toBe(0);
  });

  it('plans road cell by cell, as far as the gold goes, over zones but not on water, homes or the hall', () => {
    const zones = applyZones(null, hall, { col0: 1003, row0: 500, col1: 1004, row1: 500 }, RESIDENTIAL, false, code);
    const line = cellsBetween({ col: 995, row: 500 }, { col: 1006, row: 503 });
    // Side by side: every step moves one cell along one axis.
    let prev = { col: 995, row: 500 };
    for (const c of line) {
      expect(Math.abs(c.col - prev.col) + Math.abs(c.row - prev.row)).toBe(1);
      prev = c;
    }
    expect(prev).toEqual({ col: 1006, row: 503 });
    const all = applyRoads(zones, hall, line, false, Infinity, code);
    const under = line.filter((c) => Math.abs(c.col - hall.col) <= 1 && Math.abs(c.row - hall.row) <= 1).length;
    expect(all.added).toBe(line.length - under);
    // New road is a plan until builders build it.
    expect(zoneAt(applyRoads(zones, hall, [{ col: 1004, row: 500 }], false, 1, code).grid, hall, 1004, 500)).toBe(ROAD_PLAN);
    expect(zoneCount(all.grid, ROAD_PLAN)).toBe(all.added);
    expect(roadCount(all.grid)).toBe(all.added);
    // Built road is not planned again, and costs nothing more.
    const built = all.grid.slice();
    const at = zoneIndex(hall, 996, 500);
    built[at] = ROAD;
    expect(applyRoads(built, hall, line, false, Infinity, code).added).toBe(0);
    expect(roadCount(built)).toBe(all.added);
    // No road over a home.
    const home = zones.slice();
    home[zoneIndex(hall, 1004, 500)] = HOME;
    expect(applyRoads(home, hall, [{ col: 1004, row: 500 }], false, 1, code).added).toBe(0);
    expect(applyRoads(zones, hall, [{ col: 1012, row: 500 }], false, 1, code).added).toBe(0);
    const few = applyRoads(zones, hall, line, false, 3, code);
    expect(few.added).toBe(3);
    const cleared = applyRoads(built, hall, line, true, 0, code);
    expect(cleared.added).toBe(0);
    expect(roadCount(cleared.grid)).toBe(0);
    // Zones are not marked over road.
    const zoned = applyZones(all.grid, hall, { col0: 1003, row0: 500, col1: 1006, row1: 503 }, COMMERCIAL, false, code);
    expect(zoneCount(zoned, ROAD_PLAN)).toBe(all.added);
  });
});
