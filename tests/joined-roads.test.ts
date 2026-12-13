import { describe, expect, it } from 'vitest';
import { cellIndex, COST_ROAD } from '../src/routes';
import { Town } from '../src/people';
import { landMask } from '../src/territory';
import { applyWays, builtRoads, foreignAt, NO_ROAD, ROAD_BUILT, ROAD_PLANNED, roadOn, WAY_PLAN, WAY_ROAD, wayAtCell, wayIndex } from '../src/ways';
import { applyRoads, ROAD, ROAD_PLAN } from '../src/zones';

// Roads of different countries join up: drawn as one road where they meet,
// walked by everyone, and road of one's own may start from another's.

const old = { key: '27_13', col: 982, row: 500, at: 100 };
const young = { key: '28_13', col: 1000, row: 500, at: 200 };
const land = landMask(young, [old, young])!;
const flat = () => 1;
const T0 = 1_800_000_000_000;
const OLD = T0 - 3_600_000;

/** The older country's road east along row 490, up to its border, built. */
function oldRoad() {
  const cells = Array.from({ length: 14 }, (_, k) => ({ col: old.col + 2 + k, row: 490 }));
  const { grid } = applyRoads(null, old, cells, false, flat);
  return grid.map((v) => (v === ROAD_PLAN ? ROAD : v));
}

describe('roads of different countries', () => {
  it('tells whose road is built or planned on a cell, on its land and past it', () => {
    const zones = oldRoad();
    const owner = { ...old, zones, land: null };
    expect(roadOn(owner, old.col + 10, 490)).toBe(ROAD_BUILT);
    expect(roadOn(owner, old.col + 10, 491)).toBe(NO_ROAD);
    // Past its border, its road there.
    const edit = applyWays(null, old, [{ col: old.col, row: 483 }, { col: old.col, row: 482 }], false, flat, () => 0, () => false);
    const ways = edit.chunks!;
    expect(wayAtCell(ways, old.col, 482)).toBe(WAY_PLAN);
    expect(roadOn({ ...owner, ways }, old.col, 482)).toBe(ROAD_PLANNED);
    const built = new Map(ways);
    for (const [id, chunk] of built) built.set(id, chunk.map((v) => (v ? WAY_ROAD : 0)));
    const cells = [...builtRoads({ ...owner, ways: built })];
    expect(cells).toContainEqual([old.col, 482]);
    expect(cells).toContainEqual([old.col + 10, 490]);
    // The newer country's road on land it lost is not its own.
    const young0 = applyRoads(null, young, [{ col: young.col + 3, row: 503 }], false, flat).grid;
    expect(roadOn({ ...young, zones: young0, land }, young.col + 3, 503)).toBe(ROAD_PLANNED);
  });

  it('lets road past the border start from another country’s road', () => {
    // The newer country is 60 cells away; the older one's road ends past its own border.
    const hall = { col: 1000, row: 500 };
    const other = { col: 1000, row: 440 };
    const theirs = new Set([`1000,423`]);
    const shared = (col: number, row: number) => theirs.has(`${col},${row}`);
    const cells = [{ col: 1000, row: 422 }, { col: 1000, row: 421 }];
    const alone = applyWays(null, hall, cells, false, flat, () => 0, (col, row) => foreignAt([other], col, row));
    expect(alone.added).toBe(0);
    const joined = applyWays(null, hall, cells, false, flat, () => 0, (col, row) => foreignAt([other], col, row), shared);
    expect(joined.added).toBe(2);
    // Where another country's road is already, none is planned.
    const over = applyWays(null, hall, [{ col: 1000, row: 423 }], false, flat, () => 0, () => false, shared);
    expect(over.added).toBe(0);
    expect(over.refused).toBe(0);
  });

  it('lets people walk another country’s built road as road', () => {
    const zones = oldRoad();
    const roads = [...builtRoads({ ...old, zones, land: null })];
    const town = new Town(young, true, flat, () => {});
    town.sync({ zones: null, jobs: null, founded: OLD, land, others: [old], roads }, 0);
    const t = town as unknown as { buildWalk(): void; walkCost: Uint8Array };
    t.buildWalk();
    // On land the newer country lost to the older one, within its territory.
    expect(cellIndex(-8, -10)).toBeGreaterThanOrEqual(0);
    expect(t.walkCost[wayIndex(-8, -10)]).toBe(COST_ROAD);
    // Next to it, off the road, nobody walks.
    expect(t.walkCost[wayIndex(-8, -9)]).toBe(0);
    // Past the newer country's border, in the older country.
    expect(t.walkCost[wayIndex(-14, -10)]).toBe(COST_ROAD);
    expect(t.walkCost[wayIndex(-14, -11)]).toBe(0);
    // Without it, none of that.
    town.sync({ zones: null, jobs: null, founded: OLD, land, others: [old], roads: null }, 0);
    t.buildWalk();
    expect(t.walkCost[wayIndex(-8, -10)]).toBe(0);
    expect(t.walkCost[wayIndex(-14, -10)]).toBe(0);
  });
});
