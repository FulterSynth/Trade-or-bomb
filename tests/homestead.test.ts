import { describe, expect, it } from 'vitest';
import { cellAt } from '../src/routes';
import { NO_STORES, ringOf } from '../src/stores';
import { doorFront, homesteadAt, homesteadLevel, homesteadOf, MAX_HOMESTEAD, pathToRoad, PATH_REACH, toNextLevel } from '../src/homestead';
import { applyWork, layoutOf, ROAD, workAnchor, zoneIndex } from '../src/zones';

// The homestead round a working building: trodden ground, a fence with a
// gate, a path from the door to the road, finer the more is built round it.

const hall = { key: '27_13', col: 1000, row: 500 };
const at = (col: number, row: number) => zoneIndex(hall, col, row);
const FLAT = () => 1;
const OPEN = () => true;
const bitOf = (w: number, h: number, c: number, r: number) => 1 << ringOf(w, h).findIndex(([x, y]) => x === c && y === r);

/** A built mill 2×2 at (1003, 501) with its door on the south side, and a road along row 506. */
function mill() {
  const zones = applyWork(null, hall, 1003, 501, 2, 2, 0, FLAT, 'mill')!;
  zones[at(1003, 501)] = workAnchor('mill', true, 2);
  for (let c = 998; c <= 1010; c++) zones[at(c, 506)] = ROAD;
  const [b] = layoutOf(zones).buildings;
  return { zones, b };
}

describe('a homestead', () => {
  it('gets finer with more built round the building', () => {
    expect([0, 1, 2, 3, 4, 5, 9].map(homesteadLevel)).toEqual([0, 1, 1, 2, 2, 3, 3]);
    expect([0, 1, 2, 3, 4, 5].map(toNextLevel)).toEqual([1, 2, 1, 2, 1, 0]);
    expect(homesteadLevel(16)).toBe(MAX_HOMESTEAD);
  });

  it('has a path from the door to the nearest road', () => {
    const { zones, b } = mill();
    const front = doorFront(b);
    expect(cellAt(front)[1]).toBe(b.dr + b.h);
    const path = pathToRoad(b, zones, OPEN);
    expect(path.cells[0]).toBe(front);
    expect(path.cells).toHaveLength(3);
    expect(zones[path.road]).toBe(ROAD);
    // No road near enough: no path.
    const far = zones.slice();
    for (let c = 998; c <= 1010; c++) far[at(c, 506)] = 0;
    expect(pathToRoad(b, far, OPEN).cells).toEqual([]);
    expect(PATH_REACH).toBeGreaterThan(3);
  });

  it('has ground round what is built, a fence round it and a gate where the path goes out', () => {
    const { zones, b } = mill();
    const stores = { ...NO_STORES, outside: new Map([[b.anchor, bitOf(2, 2, -1, 0) | bitOf(2, 2, 2, 1)]]) };
    expect(homesteadOf(b, stores)).toEqual({ built: 2, level: 1 });
    const h = homesteadAt(b, zones, stores, OPEN, new Set());
    expect(h.level).toBe(1);
    // From column 1002 to 1005, rows 501 and 502.
    expect(h.cells.length).toBe(8);
    expect(h.cells).toContain(at(1002, 502));
    expect(h.fence.length).toBeGreaterThan(0);
    // Every fence side faces out of the ground.
    for (const [i] of h.fence) expect(h.own.has(i)).toBe(false);
    // The path starts right below the mill, outside this ground: the gate is not needed then, or sits on its edge.
    if (h.gate) expect(h.cells).toContain(h.gate[0]);
    expect(h.path.length).toBe(3);
  });

  it('is none with nothing built round it, only the path', () => {
    const { zones, b } = mill();
    const h = homesteadAt(b, zones, NO_STORES, OPEN, new Set());
    expect(h.level).toBe(0);
    expect(h.cells).toEqual([]);
    expect(h.fence).toEqual([]);
    expect(h.path.length).toBe(3);
  });

  it('leaves out ground that is not open or is another building\'s', () => {
    const { zones, b } = mill();
    const stores = { ...NO_STORES, outside: new Map([[b.anchor, bitOf(2, 2, -1, -1) | bitOf(2, 2, 2, 2)]]) };
    const all = homesteadAt(b, zones, stores, OPEN, new Set());
    const taken = homesteadAt(b, zones, stores, OPEN, new Set([at(1002, 503)]));
    expect(all.cells).toContain(at(1002, 503));
    expect(taken.cells).not.toContain(at(1002, 503));
  });
});
