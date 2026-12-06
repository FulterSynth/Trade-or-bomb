import { describe, expect, it } from 'vitest';
import { TERRITORY_R2 } from '../src/config';
import { route, smooth } from '../src/routes';
import {
  applyWays,
  BEYOND,
  BEYOND_CELLS,
  decodeWays,
  encodeWays,
  foreignAt,
  INSIDE,
  isWayPlan,
  WAY_CELLS,
  WAY_PLAN,
  WAY_R,
  WAY_R2,
  WAY_REGION,
  WAY_ROAD,
  wayAt,
  wayFell,
  wayIndex,
  wayMiddle,
  wayOf,
  wayTrees,
  WAYS_BEYOND,
  zoneOf,
} from '../src/ways';
import { cellIndex, middle } from '../src/routes';
import { ZONE_CELLS } from '../src/zones';

const hall = { col: 1000, row: 500 };
// Land west of column 1030, the sea east of it.
const code = (col: number) => (col < 1030 ? 1 : 0);

describe('road past the border', () => {
  it('goes up to sixteen cells past the border, on a square of its own round the hall', () => {
    expect(WAY_R).toBe(32);
    expect(Math.sqrt(WAY_R2)).toBeGreaterThan(Math.sqrt(TERRITORY_R2) + WAYS_BEYOND - 1);
    expect(Math.sqrt(WAY_R2)).toBeLessThanOrEqual(Math.sqrt(TERRITORY_R2) + WAYS_BEYOND);
    expect(WAY_REGION[wayIndex(0, 0)]).toBe(INSIDE);
    expect(WAY_REGION[wayIndex(0, 16)]).toBe(INSIDE);
    expect(WAY_REGION[wayIndex(0, 17)]).toBe(BEYOND);
    expect(WAY_REGION[wayIndex(0, 32)]).toBe(BEYOND);
    expect(WAY_REGION[wayIndex(32, 32)]).toBe(0);
    // The corners of the hall's square lie past the border.
    expect(WAY_REGION[wayIndex(16, 16)]).toBe(BEYOND);
    expect(wayIndex(33, 0)).toBe(-1);
    // Cells of the two squares map onto each other.
    for (const i of [0, 544, ZONE_CELLS - 1]) expect(zoneOf(wayOf(i))).toBe(i);
    expect(wayMiddle(wayOf(cellIndex(3, -5)))).toEqual(middle(cellIndex(3, -5)));
    expect(zoneOf(wayIndex(20, 0))).toBe(-1);
    expect(wayAt(wayIndex(-7, 30))).toEqual([-7, 30]);
    expect(BEYOND_CELLS.length).toBeGreaterThan(2000);
  });

  it('is planned only past the border, on land, and never in another country', () => {
    const cells = [];
    for (let row = 470; row <= 500; row++) cells.push({ col: 1000, row });
    const { grid, added } = applyWays(null, hall, cells, false, code, () => false);
    // From row 483 (17 north of the hall) to row 468 would be past the border; the drag reached row 470.
    expect(added).toBe(14);
    expect(grid![wayIndex(0, -17)]).toBe(WAY_PLAN);
    expect(grid![wayIndex(0, -16)]).toBe(0);
    // Into the sea and into a neighbour: nothing.
    const sea = applyWays(grid, hall, [{ col: 1030, row: 500 }], false, code, () => false);
    expect(sea.added).toBe(0);
    expect(sea.grid).toBe(grid);
    const other = { col: 1000, row: 460 };
    const foreign = applyWays(null, hall, cells, false, code, (col, row) => foreignAt([other], col, row));
    expect(foreign.added).toBe(7);
    for (let w = 0; w < WAY_CELLS; w++) {
      if (!foreign.grid![w]) continue;
      const [dc, dr] = wayAt(w);
      expect(dc * dc + (dr + 40) ** 2).toBeGreaterThan(TERRITORY_R2);
    }
    // Erased from where the drag passes.
    const erased = applyWays(grid, hall, cells.slice(0, 5), true, code, () => false);
    expect(erased.grid![wayIndex(0, -30)]).toBe(0);
    expect(erased.grid![wayIndex(0, -20)]).toBe(WAY_PLAN);
    expect(grid![wayIndex(0, -30)]).toBe(WAY_PLAN);
  });

  it('keeps the trees felled on it, and is stored a character a cell', () => {
    const grid = new Uint8Array(WAY_CELLS);
    const a = wayIndex(0, -20);
    const b = wayIndex(1, -20);
    grid[a] = WAY_PLAN;
    grid[b] = WAY_ROAD;
    expect(wayTrees(grid[a], 3)).toBe(3);
    grid[a] = wayFell(wayFell(grid[a]));
    expect(wayTrees(grid[a], 3)).toBe(1);
    expect(isWayPlan(grid[a])).toBe(true);
    expect(wayTrees(grid[b], 3)).toBe(0);
    for (let k = 0; k < 9; k++) grid[a] = wayFell(grid[a]);
    expect(isWayPlan(grid[a])).toBe(true);
    const text = encodeWays(grid);
    expect(text.length).toBe(WAY_CELLS);
    expect(text).toMatch(/^[0-6]+$/);
    expect(decodeWays(text)).toEqual(grid);
    expect(decodeWays(text.slice(1))).toBeNull();
    expect(decodeWays(text.slice(0, -1) + '7')).toBeNull();
    // Anything within the territory is let go.
    const inside = '0'.repeat(wayIndex(0, 0)) + '6' + '0'.repeat(WAY_CELLS - wayIndex(0, 0) - 1);
    expect(decodeWays(inside)!.some((v) => v)).toBe(false);
  });

  it('walks are planned and smoothed on the bigger square just as on the hall’s', () => {
    const cost = new Uint8Array(WAY_CELLS).fill(6);
    const from = wayIndex(0, 0);
    const to = wayIndex(0, -25);
    const cells = route(cost, from, to)!;
    expect(cells.length).toBe(26);
    const path = smooth(cost, cells);
    expect(path[0]).toEqual([0.5, 0.5]);
    expect(path[path.length - 1]).toEqual([0.5, -24.5]);
    // Straight ahead, in at most two stretches (each looks up to 24 cells on).
    expect(path.length).toBeLessThanOrEqual(3);
    expect(path.every(([x]) => x === 0.5)).toBe(true);
  });
});
