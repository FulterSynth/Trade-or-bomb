import { describe, expect, it } from 'vitest';
import { TERRITORY_RADIUS } from '../src/config';
import {
  applyFarm,
  applyFields,
  applyRoads,
  applySawmill,
  applyZones,
  cellsBetween,
  COMMERCIAL,
  decodeZones,
  encodeZones,
  FARM_PART,
  FARM_PLAN_TALL,
  FARM_PLAN_WIDE,
  FARM_TALL,
  FARM_TALL_WORKED,
  farmOf,
  farmWorked,
  FIELD,
  FIELD_TILLED,
  fieldsOf,
  HOME,
  HOME_BIG,
  HOME_PART,
  HOME_WIDE,
  inZone,
  isRoad,
  layoutOf,
  RESIDENTIAL,
  ROAD,
  ROAD_PLAN,
  roadCount,
  SAW_REACH,
  SAWMILL,
  MILL,
  BAKERY_PLAN,
  SAWMILL_PLAN,
  sameZones,
  sawReach,
  withFarmBuilt,
  withHome,
  withoutFarm,
  ZONE_CELLS,
  ZONE_KINDS,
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
    const grid = new Uint8Array(ZONE_CELLS).map((_, i) => i % ZONE_KINDS);
    const text = encodeZones(grid);
    expect(text).toHaveLength(ZONE_CELLS);
    expect(text.slice(0, ZONE_KINDS)).toBe('0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKL');
    expect(decodeZones(text)).toEqual(grid);
    expect(decodeZones(text.slice(1))).toBeNull();
    for (const bad of ['-', ' ', '_']) expect(decodeZones(`${bad}${text.slice(1)}`)).toBeNull();
    // A kind from a newer version of the game (a capital past the known ones) reads as empty, and the rest of the grid stays.
    const newer = decodeZones(`Z${text.slice(1)}`);
    expect(newer?.[0]).toBe(0);
    expect(newer?.slice(1)).toEqual(grid.slice(1));
    expect(decodeZones(`k${text.slice(1)}`)?.[0]).toBe(SAWMILL);
    expect(decodeZones(`B${text.slice(1)}`)?.[0]).toBe(MILL);
    expect(decodeZones(`C${text.slice(1)}`)?.[0]).toBe(BAKERY_PLAN);
    expect(decodeZones(`4${text.slice(1)}`)?.[0]).toBe(ROAD_PLAN);
    expect(decodeZones(`5${text.slice(1)}`)?.[0]).toBe(HOME);
    expect(decodeZones(`h${text.slice(1)}`)?.[0]).toBe(FIELD_TILLED);
    expect(decodeZones(42)).toBeNull();
  });

  it('reads homes of every size and farms from their north-west cells', () => {
    let grid = applyZones(null, hall, { col0: 1002, row0: 495, col1: 1006, row1: 496 }, RESIDENTIAL, false, code);
    const a = zoneIndex(hall, 1002, 495);
    const b = zoneIndex(hall, 1004, 495);
    grid = withHome(grid, a, 2, 2);
    grid = withHome(grid, b, 2, 1);
    expect(grid[a]).toBe(HOME_BIG);
    expect(grid[b]).toBe(HOME_WIDE);
    expect(zoneCount(grid, HOME_PART)).toBe(4);
    const layout = layoutOf(grid);
    expect(layout.buildings.map((x) => [x.kind, x.w, x.h])).toEqual([
      ['home', 2, 2],
      ['home', 2, 1],
    ]);
    expect(layout.at[zoneIndex(hall, 1003, 496)]).toBe(0);
    expect(layout.at[zoneIndex(hall, 1005, 495)]).toBe(1);
    expect(layout.at[zoneIndex(hall, 1006, 495)]).toBe(-1);
    // The same grid gives the same layout back, without reading it again.
    expect(layoutOf(grid)).toBe(layout);
    // A home that lost a part stands as a 1 × 1 home; the lone part counts for nothing.
    const broken = grid.slice();
    broken[zoneIndex(hall, 1003, 496)] = RESIDENTIAL;
    expect(layoutOf(broken).buildings[0]).toMatchObject({ kind: 'home', w: 1, h: 1 });
    // Homes count as the residential zone.
    expect(inZone(HOME_PART, RESIDENTIAL) && inZone(HOME_BIG, RESIDENTIAL) && !inZone(HOME_PART, COMMERCIAL)).toBe(true);
  });

  it('pulls a home down whole when part of its plot is cleared, and leaves the rest of the plot', () => {
    let grid = applyZones(null, hall, { col0: 1002, row0: 495, col1: 1004, row1: 496 }, RESIDENTIAL, false, code);
    grid = withHome(grid, zoneIndex(hall, 1002, 495), 2, 2);
    const erased = applyZones(grid, hall, { col0: 1003, row0: 495, col1: 1004, row1: 496 }, RESIDENTIAL, true, code);
    expect(layoutOf(erased).buildings).toHaveLength(0);
    expect(zoneAt(erased, hall, 1002, 495)).toBe(RESIDENTIAL);
    expect(zoneAt(erased, hall, 1002, 496)).toBe(RESIDENTIAL);
    expect(zoneAt(erased, hall, 1003, 495)).toBe(0);
    expect(zoneCount(erased, RESIDENTIAL)).toBe(2);
  });

  it('plans a farm only on open flat land of the territory, and builds it, with and without its worker', () => {
    expect(applyFarm(null, hall, 999, 499, true, code)).toBeNull(); // over the town hall
    expect(applyFarm(null, hall, 1008, 495, true, code)).toBeNull(); // into the lake
    expect(applyFarm(null, hall, 1000, 509, false, code)).toBeNull(); // onto the mountains
    const zoned = applyZones(null, hall, { col0: 1002, row0: 495, col1: 1004, row1: 495 }, RESIDENTIAL, false, code);
    const farm = applyFarm(zoned, hall, 1002, 494, true, code)!;
    expect(farm).not.toBeNull();
    const anchor = zoneIndex(hall, 1002, 494);
    expect(farm[anchor]).toBe(FARM_PLAN_WIDE);
    expect(zoneCount(farm, FARM_PART)).toBe(5);
    expect(layoutOf(farm).buildings[0]).toMatchObject({ kind: 'farm', w: 3, h: 2, planned: true, worked: false });
    // Not over another farm, a home or road.
    expect(applyFarm(farm, hall, 1003, 494, false, code)).toBeNull();
    const built = withFarmBuilt(farm, anchor);
    expect(layoutOf(built).buildings[0]).toMatchObject({ planned: false, worked: false });
    const worked = built.slice();
    worked[anchor] = farmWorked(built[anchor], true);
    expect(layoutOf(worked).buildings[0].worked).toBe(true);
    expect(farmWorked(worked[anchor], false)).toBe(built[anchor]);
    expect(farmWorked(FARM_PLAN_TALL, true)).toBe(FARM_PLAN_TALL);
    expect(farmWorked(FARM_TALL, true)).toBe(FARM_TALL_WORKED);
    // A planned farm can be called off; a built one stays.
    expect(zoneCount(withoutFarm(farm, anchor), FARM_PART)).toBe(0);
    expect(withoutFarm(built, anchor)).toEqual(built);
    // No road through a farm.
    expect(applyRoads(built, hall, [{ col: 1003, row: 495 }], false, code).added).toBe(0);
  });

  it('plans a sawmill of 2 × 2 on open flat land, builds it, and fells trees around it', () => {
    expect(applySawmill(null, hall, 999, 499, code)).toBeNull(); // over the town hall
    expect(applySawmill(null, hall, 1009, 495, code)).toBeNull(); // into the lake
    expect(applySawmill(null, hall, 1000, 509, code)).toBeNull(); // onto the mountains
    const mill = applySawmill(null, hall, 1003, 494, code)!;
    const anchor = zoneIndex(hall, 1003, 494);
    expect(mill[anchor]).toBe(SAWMILL_PLAN);
    expect(zoneCount(mill, FARM_PART)).toBe(3);
    expect(layoutOf(mill).buildings[0]).toMatchObject({ kind: 'sawmill', w: 2, h: 2, planned: true });
    expect(applySawmill(mill, hall, 1004, 495, code)).toBeNull(); // not over another
    expect(applyFarm(mill, hall, 1002, 493, true, code)).toBeNull();
    // Built by its builders, it cannot be called off; a planned one can.
    const built = mill.slice();
    built[anchor] = SAWMILL;
    const b = layoutOf(built).buildings[0];
    expect(b).toMatchObject({ kind: 'sawmill', planned: false });
    expect(zoneCount(withoutFarm(mill, anchor), FARM_PART)).toBe(0);
    expect(withoutFarm(built, anchor)).toEqual(built);
    // Its workers fell trees up to SAW_REACH cells from it, in the territory, not on its own cells or anything marked.
    const near = sawReach(built, b);
    const side = 2 + 2 * SAW_REACH;
    expect(near).toHaveLength(side * side - 4);
    expect(near).not.toContain(anchor);
    const zoned = applyZones(built, hall, { col0: 999, row0: 492, col1: 1000, row1: 492 }, RESIDENTIAL, false, code);
    expect(sawReach(zoned, b)).toHaveLength(side * side - 6);
  });

  it('marks fields only near their farm, nearer to it than to any other', () => {
    let grid = applyFarm(null, hall, 1002, 490, false, code)!; // 2 × 3: columns 1002–1003, rows 490–492
    grid = withFarmBuilt(grid, zoneIndex(hall, 1002, 490));
    grid = withFarmBuilt(applyFarm(grid, hall, 992, 490, false, code)!, zoneIndex(hall, 992, 490));
    const a = zoneIndex(hall, 1002, 490);
    const b = zoneIndex(hall, 992, 490);
    const fields = applyFields(grid, hall, { col0: 995, row0: 488, col1: 1009, row1: 494 }, a, false, code);
    // Within three cells of farm A (columns 999–1006, rows 487–495), not on it, not nearer to B.
    for (let i = 0; i < ZONE_CELLS; i++) {
      if (fields[i] !== FIELD) continue;
      expect(farmOf(layoutOf(fields), i)).toBe(layoutOf(fields).at[a]);
    }
    const near = fieldsOf(fields, a);
    expect(near.length).toBeGreaterThan(20);
    expect(zoneAt(fields, hall, 1008, 490)).toBe(0); // too far
    expect(zoneAt(fields, hall, 997, 490)).toBe(0); // nearer to B
    expect(zoneAt(fields, hall, 999, 490)).toBe(FIELD);
    expect(fieldsOf(fields, b)).toHaveLength(0);
    // Clearing them from B's window leaves A's fields alone; from A's window they go.
    expect(applyFields(fields, hall, { col0: 990, row0: 480, col1: 1010, row1: 500 }, b, true, code)).toEqual(fields);
    const sown = fields.slice();
    sown[near[0]] = FIELD_TILLED;
    expect(fieldsOf(sown, a)).toHaveLength(near.length);
    expect(zoneCount(applyFields(sown, hall, { col0: 990, row0: 480, col1: 1010, row1: 500 }, a, true, code), FIELD_TILLED)).toBe(0);
    // No road over fields.
    expect(applyRoads(fields, hall, [{ col: 999, row: 490 }], false, code).added).toBe(0);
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

  it('plans road cell by cell, over zones but not on water, homes or the hall', () => {
    const zones = applyZones(null, hall, { col0: 1003, row0: 500, col1: 1004, row1: 500 }, RESIDENTIAL, false, code);
    const line = cellsBetween({ col: 995, row: 500 }, { col: 1006, row: 503 });
    // Side by side: every step moves one cell along one axis.
    let prev = { col: 995, row: 500 };
    for (const c of line) {
      expect(Math.abs(c.col - prev.col) + Math.abs(c.row - prev.row)).toBe(1);
      prev = c;
    }
    expect(prev).toEqual({ col: 1006, row: 503 });
    const all = applyRoads(zones, hall, line, false, code);
    const under = line.filter((c) => Math.abs(c.col - hall.col) <= 1 && Math.abs(c.row - hall.row) <= 1).length;
    expect(all.added).toBe(line.length - under);
    // New road is a plan until people tread it.
    expect(zoneAt(applyRoads(zones, hall, [{ col: 1004, row: 500 }], false, code).grid, hall, 1004, 500)).toBe(ROAD_PLAN);
    expect(zoneCount(all.grid, ROAD_PLAN)).toBe(all.added);
    expect(roadCount(all.grid)).toBe(all.added);
    // Built road is not planned again.
    const built = all.grid.slice();
    const at = zoneIndex(hall, 996, 500);
    built[at] = ROAD;
    expect(applyRoads(built, hall, line, false, code).added).toBe(0);
    expect(roadCount(built)).toBe(all.added);
    // No road over a home.
    const home = zones.slice();
    home[zoneIndex(hall, 1004, 500)] = HOME;
    expect(applyRoads(home, hall, [{ col: 1004, row: 500 }], false, code).added).toBe(0);
    expect(applyRoads(zones, hall, [{ col: 1012, row: 500 }], false, code).added).toBe(0);
    const cleared = applyRoads(built, hall, line, true, code);
    expect(cleared.added).toBe(0);
    expect(roadCount(cleared.grid)).toBe(0);
    // Zones are not marked over road.
    const zoned = applyZones(all.grid, hall, { col0: 1003, row0: 500, col1: 1006, row1: 503 }, COMMERCIAL, false, code);
    expect(zoneCount(zoned, ROAD_PLAN)).toBe(all.added);
  });
});
