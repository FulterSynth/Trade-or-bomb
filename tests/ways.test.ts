import { CORE_CELLS, pastBorder } from '../src/cells';
import { describe, expect, it } from 'vitest';
import { applyGather, decodeFelled, decodeGather, encodeFelled, encodeGather, gatherCount, gatherKindOf, REACH_CELLS, reachAt, reachIndex, reachOf, reachWay } from '../src/gather';
import { LOG, SEED } from '../src/items';
import { GRID_COLS, GRID_ROWS, TERRITORY_R2 } from '../src/config';
import { cellIndex, COST_ROAD, middle, route, smooth, type Space } from '../src/routes';
import {
  anyWay,
  applyWays,
  CHUNK_CELLS,
  chunkCorner,
  chunkId,
  chunkName,
  chunkOfName,
  CORNER_CELLS,
  decodeChunk,
  decodeWays,
  encodeChunk,
  foreignAt,
  inChunk,
  isWayPlan,
  WAY_DOOMED,
  regionsOf,
  WALK_BEYOND,
  WAY_CELLS,
  WAY_CHUNK,
  WAY_PLAN,
  WAY_R,
  WAY_R2,
  WAY_ROAD,
  WAY_SIDE,
  wayAt,
  wayAtCell,
  type WayChunks,
  wayCells,
  wayClear,
  wayIndex,
  wayMiddle,
  wayOf,
  wayPlanned,
  wayReach,
  wayLeft,
  zoneOf,
} from '../src/ways';
import { ZONE_CELLS } from '../src/zones';

const hall = { col: 1000, row: 500 };
// Land west of column 1030, the sea east of it.
const code = (col: number) => (col < 1030 ? 1 : 0);
// Two trees on every cell of row 450, none elsewhere.
const trees = (_col: number, row: number) => (row === 450 ? 2 : 0);
const nowhere = () => false;
/** The cells of a straight drag north (row falls) from `row0` to `row1` along a column. */
const north = (col: number, row0: number, row1: number) => {
  const cells = [];
  for (let row = row0; row >= row1; row--) cells.push({ col, row });
  return cells;
};

const { inside, beyond } = regionsOf(null);

describe('road past the border', () => {
  it('lets people walk sixteen cells past the border, on a square of its own round the hall', () => {
    expect(WAY_R).toBe(32);
    expect(WAY_SIDE).toBe(65);
    expect(Math.sqrt(WAY_R2)).toBeGreaterThan(Math.sqrt(TERRITORY_R2) + WALK_BEYOND - 1);
    expect(Math.sqrt(WAY_R2)).toBeLessThanOrEqual(Math.sqrt(TERRITORY_R2) + WALK_BEYOND);
    expect(inside.includes(wayIndex(0, 0))).toBe(true);
    expect(inside.includes(wayIndex(0, 16))).toBe(true);
    expect(beyond.includes(wayIndex(0, 17))).toBe(true);
    expect(beyond.includes(wayIndex(0, 32))).toBe(true);
    // The square's corners take only road.
    expect(CORNER_CELLS.includes(wayIndex(32, 32))).toBe(true);
    expect(CORNER_CELLS.length + beyond.length).toBeLessThan(WAY_CELLS);
    // The corners of the hall's square lie past the border.
    expect(beyond.includes(wayIndex(16, 16))).toBe(true);
    expect(wayIndex(33, 0)).toBe(-1);
    // Cells of the two squares map onto each other.
    for (const i of [16, 544, ZONE_CELLS - 1]) expect(zoneOf(wayOf(i))).toBe(i);
    expect(wayMiddle(wayOf(cellIndex(3, -5)))).toEqual(middle(cellIndex(3, -5)));
    expect(zoneOf(wayIndex(20, 0))).toBe(cellIndex(20, 0));
    expect(zoneOf(wayIndex(32, 32))).toBe(-1);
    expect(wayAt(wayIndex(-7, 30))).toEqual([-7, 30]);
    expect(beyond.length).toBeGreaterThan(2000);
  });

  it('is kept in chunks of the map, named by their place', () => {
    expect(CHUNK_CELLS).toBe(WAY_CHUNK * WAY_CHUNK);
    const id = chunkId(1000, 450);
    expect(chunkCorner(id)).toEqual([Math.floor(1000 / WAY_CHUNK) * WAY_CHUNK, Math.floor(450 / WAY_CHUNK) * WAY_CHUNK]);
    expect(chunkName(id)).toBe(`${Math.floor(1000 / WAY_CHUNK)}_${Math.floor(450 / WAY_CHUNK)}`);
    expect(chunkOfName(chunkName(id))).toBe(id);
    // Round the date line columns wrap; off the top and bottom there is nothing.
    expect(chunkId(-1, 450)).toBe(chunkId(GRID_COLS - 1, 450));
    expect(inChunk(-1, 450)).toBe(inChunk(GRID_COLS - 1, 450));
    expect(chunkId(0, -1)).toBe(-1);
    expect(chunkId(0, GRID_ROWS)).toBe(-1);
    // Names are written one way only.
    for (const bad of ['01_12', '1_x', '-1_2', `${GRID_COLS / WAY_CHUNK}_0`, `0_${GRID_ROWS / WAY_CHUNK}`, '1_2_3', '']) expect(chunkOfName(bad)).toBe(-1);
  });

  it('is planned only past the border, on land, joined to the country, never in another one', () => {
    // From the hall north, 100 cells out: everything from 17 cells north on is past the border.
    const cells = north(1000, 500, 400);
    const edit = applyWays(null, hall, cells, false, code, trees, nowhere);
    expect(edit.added).toBe(84);
    expect(edit.refused).toBe(0);
    const ways = edit.chunks!;
    expect(wayAtCell(ways, 1000, 483)).toBe(WAY_PLAN);
    expect(wayAtCell(ways, 1000, 484)).toBe(0);
    expect(wayAtCell(ways, 1000, 400)).toBe(WAY_PLAN);
    // The trees growing on a cell are there to fell.
    expect(wayLeft(wayAtCell(ways, 1000, 450))).toBe(2);
    expect(wayAtCell(ways, 1001, 450)).toBe(0);
    expect([...edit.changed].sort()).toEqual([...ways.keys()].sort());
    expect(new Set([...wayCells(ways)].map(([col, row]) => chunkId(col, row))).size).toBe(ways.size);
    expect(wayReach(hall, ways)).toBeGreaterThanOrEqual(100);

    // Far from the country and its road: nothing, however long.
    const lone = applyWays(ways, hall, north(1010, 450, 380), false, code, trees, nowhere);
    expect(lone.added).toBe(0);
    expect(lone.refused).toBe(71);
    expect(lone.chunks).toBe(ways);
    expect(lone.changed).toEqual([]);
    // From the end of the road on, side by side: on and on.
    const more = applyWays(ways, hall, [{ col: 1000, row: 400 }, ...north(1001, 400, 300)], false, code, trees, nowhere);
    expect(more.added).toBe(101);
    expect(wayAtCell(more.chunks, 1001, 300)).toBe(WAY_PLAN);
    // Copied where it changed: what it was made from stays as it was.
    expect(wayAtCell(ways, 1001, 300)).toBe(0);
    // A step only corner to corner does not join on.
    const diagonal = applyWays(ways, hall, [{ col: 1001, row: 399 }], false, code, trees, nowhere);
    expect(diagonal.added).toBe(0);
    expect(diagonal.refused).toBe(1);

    // Into the sea: nothing, and what lies past the water is cut off.
    const east = [];
    for (let col = 1017; col <= 1040; col++) east.push({ col, row: 500 });
    const sea = applyWays(null, hall, east, false, code, trees, nowhere);
    expect(sea.added).toBe(13);
    expect(sea.refused).toBe(11);
    // Nor where the land is not known yet.
    const unknown = applyWays(null, hall, north(1000, 483, 470), false, code, () => -1, nowhere);
    expect(unknown.added).toBe(0);
    expect(unknown.chunks).toBeNull();
    // A neighbour 60 cells north: the road stops at its border, and nothing past it joins on.
    const other = { col: 1000, row: 440 };
    const foreign = applyWays(null, hall, cells, false, code, trees, (col, row) => foreignAt([other], col, row));
    for (const [col, row] of wayCells(foreign.chunks)) expect((col - other.col) ** 2 + (row - other.row) ** 2).toBeGreaterThan(TERRITORY_R2);
    expect(wayAtCell(foreign.chunks, 1000, 457)).toBe(WAY_PLAN);
    expect(wayAtCell(foreign.chunks, 1000, 420)).toBe(0);
    expect(foreign.added).toBe(27);

    // Erased where the drag passes; chunks left empty are let go.
    const erased = applyWays(ways, hall, north(1000, 420, 400), true, code, trees, nowhere);
    expect(wayAtCell(erased.chunks, 1000, 410)).toBe(0);
    expect(wayAtCell(erased.chunks, 1000, 421)).toBe(WAY_PLAN);
    expect(wayAtCell(ways, 1000, 410)).toBe(WAY_PLAN);
    const gone = applyWays(ways, hall, cells, true, code, trees, nowhere);
    expect(gone.chunks).toBeNull();
    expect(gone.changed.length).toBe(ways.size);
  });

  it('laid road is marked for builders to take up, planned road goes at once, and drawing over marked road keeps it', () => {
    const cells = north(1000, 480, 470);
    const chunks = new Map(applyWays(null, hall, cells, false, code, trees, nowhere).chunks!);
    for (const row of [480, 479, 478]) {
      const id = chunkId(1000, row);
      const chunk = chunks.get(id)!.slice();
      chunk[inChunk(1000, row)] = WAY_ROAD;
      chunks.set(id, chunk);
    }
    const marked = applyWays(chunks, hall, cells, true, code, trees, nowhere, nowhere, true);
    expect(marked.doomed).toBe(3);
    expect([...wayCells(marked.chunks)].map(([, row, v]) => [row, v]).sort()).toEqual([478, 479, 480].map((row) => [row, WAY_DOOMED]));
    // Stored and read back; marked once.
    for (const chunk of marked.chunks!.values()) expect(decodeChunk(encodeChunk(chunk))).toEqual(chunk);
    expect(applyWays(marked.chunks, hall, cells, true, code, trees, nowhere, nowhere, true).changed).toEqual([]);
    // Drawn over again it stays, and no cell of it is planned anew.
    const kept = applyWays(marked.chunks, hall, [{ col: 1000, row: 479 }], false, code, trees, nowhere, nowhere, true);
    expect(kept.added).toBe(0);
    expect(wayAtCell(kept.chunks, 1000, 479)).toBe(WAY_ROAD);
    expect(wayAtCell(kept.chunks, 1000, 478)).toBe(WAY_DOOMED);
    // While the server keeps no such marks it goes at once.
    expect(applyWays(chunks, hall, cells, true, code, trees, nowhere).chunks).toBeNull();
  });

  it('counts the trees still standing on it, and is stored a character a cell', () => {
    expect(wayPlanned(0)).toBe(WAY_PLAN);
    expect(wayLeft(wayPlanned(3))).toBe(3);
    expect(wayLeft(wayPlanned(9))).toBe(4);
    expect(wayLeft(wayClear(wayClear(wayPlanned(3))))).toBe(1);
    expect(wayClear(WAY_PLAN)).toBe(WAY_PLAN);
    expect(isWayPlan(wayClear(WAY_PLAN))).toBe(true);
    expect(wayLeft(WAY_ROAD)).toBe(0);
    expect(wayClear(WAY_ROAD)).toBe(WAY_ROAD);
    expect(wayLeft(0)).toBe(0);

    const chunk = new Uint8Array(CHUNK_CELLS);
    chunk[0] = wayPlanned(2);
    chunk[CHUNK_CELLS - 1] = WAY_ROAD;
    const text = encodeChunk(chunk);
    expect(text.length).toBe(CHUNK_CELLS);
    expect(text).toMatch(/^[0-6]+$/);
    expect(decodeChunk(text)).toEqual(chunk);
    expect(decodeChunk(text.slice(1))).toBeNull();
    expect(decodeChunk(text.slice(0, -1) + '8')).toBeNull();
    expect(decodeChunk(42)).toBeNull();
    expect(anyWay(chunk)).toBe(true);
    expect(anyWay(new Uint8Array(CHUNK_CELLS))).toBe(false);
    // A hall's road: its chunks by name; chunks with nothing on them, bad names and older roads (one string) are let go.
    const ways = decodeWays({ '27_12': text, '28_12': '0'.repeat(CHUNK_CELLS), '01_12': text, x: text })!;
    expect([...ways.keys()]).toEqual([chunkOfName('27_12')]);
    expect(decodeWays('0'.repeat(4225))).toBeNull();
    expect(decodeWays({})).toBeNull();
    expect(decodeWays(null)).toBeNull();
  });

  it('walks are planned and smoothed past the square, along road further out', () => {
    // The square all open land, and road on from its north edge to 60 cells north of the hall.
    const far = new Map<number, number>();
    const farAt: [number, number][] = [];
    for (let dr = -33; dr >= -60; dr--) {
      far.set(dr, WAY_CELLS + farAt.length);
      farAt.push([0, dr]);
    }
    const space: Space = {
      side: WAY_SIDE,
      further: { index: (dc, dr) => (dc === 0 ? (far.get(dr) ?? -1) : -1), at: (i) => farAt[i - WAY_CELLS] },
    };
    const cost = new Uint8Array(WAY_CELLS + farAt.length).fill(6);
    for (let i = WAY_CELLS; i < cost.length; i++) cost[i] = COST_ROAD;
    const from = wayIndex(0, 0);
    const to = far.get(-60)!;
    const cells = route(cost, from, to, space)!;
    expect(cells.length).toBe(61);
    expect(cells[cells.length - 1]).toBe(to);
    const path = smooth(cost, cells, space);
    expect(path[0]).toEqual([0.5, 0.5]);
    expect(path[path.length - 1]).toEqual([0.5, -59.5]);
    expect(path.every(([x]) => x === 0.5)).toBe(true);
    // A gap in the road: no way through.
    cost[far.get(-45)!] = 0;
    expect(route(cost, from, to, space)).toBeNull();
    // Within the square alone, as before.
    const near = route(cost.subarray(0, WAY_CELLS), from, wayIndex(0, -25))!;
    expect(near.length).toBe(26);
  });
});

describe('road chunks of a hall', () => {
  it('reach as far as the road goes', () => {
    const ways: WayChunks = new Map([[chunkId(hall.col + 200, hall.row), new Uint8Array(CHUNK_CELLS).fill(WAY_ROAD)]]);
    const reach = wayReach(hall, ways);
    expect(reach).toBeGreaterThanOrEqual(200);
    expect(reach).toBeLessThanOrEqual(200 + 2 * WAY_CHUNK);
    expect(wayReach(hall, null)).toBe(0);
  });
});

describe('gathering past the border', () => {
  it('a hall reaches its territory and the cells past its border where its people walk, each once', () => {
    expect(REACH_CELLS).toBe(CORE_CELLS + beyond.length);
    const seen = new Set<number>();
    for (let dr = -WAY_R; dr <= WAY_R; dr++) {
      for (let dc = -WAY_R; dc <= WAY_R; dc++) {
        const g = reachIndex(dc, dr);
        const d = dc * dc + dr * dr;
        if (d <= TERRITORY_R2) expect(g).toBe(cellIndex(dc, dr));
        else if (d <= WAY_R2) expect(pastBorder(null, g)).toBe(true);
        else expect(g).toBe(-1);
        if (g < 0) continue;
        expect(seen.has(g)).toBe(false);
        seen.add(g);
        expect(reachAt(g)).toEqual([dc, dr]);
        expect(wayAt(reachWay(g))).toEqual([dc, dr]);
      }
    }
    // Across the date line too.
    const hall = { col: 3, row: 900 };
    expect(reachOf(hall, GRID_COLS - 15, 900)).toBe(reachIndex(-18, 0));
    expect(reachOf(hall, 3, 900 + WAY_R + 1)).toBe(-1);
  });

  it('marks and felled trees are stored for the square alone until something past the border is in them', () => {
    const marks = new Uint8Array(REACH_CELLS);
    marks[cellIndex(3, 3)] = LOG;
    expect(encodeGather(marks).length).toBe(CORE_CELLS);
    expect(decodeGather(encodeGather(marks))![cellIndex(3, 3)]).toBe(LOG);
    const out = reachIndex(0, -20);
    marks[out] = SEED;
    expect(encodeGather(marks).length).toBe(REACH_CELLS);
    const back = decodeGather(encodeGather(marks))!;
    expect(back.length).toBe(REACH_CELLS);
    expect(back[out]).toBe(SEED);
    expect(decodeGather('0'.repeat(REACH_CELLS - 1))).toBeNull();
    const felled = new Uint8Array(REACH_CELLS);
    expect(encodeFelled(felled).length).toBe(CORE_CELLS);
    felled[out] = 2;
    expect(decodeFelled(encodeFelled(felled))![out]).toBe(2);
    // Stored before: the square alone reads as nothing felled past the border.
    expect(decodeFelled('0'.repeat(CORE_CELLS))!.length).toBe(REACH_CELLS);
  });

  it('a cell past the border can be marked only through what grows there', () => {
    const hall = { col: 1000, row: 500 };
    const grown = (g: number) => (pastBorder(null, g) && reachAt(g)[1] < -16 ? 3 : 0);
    const grid = applyGather(null, hall, { col0: 995, row0: 470, col1: 1005, row1: 490 }, false, (g) => gatherKindOf(grown(g), 0, false));
    const marked = [...grid.keys()].filter((g) => grid[g]);
    expect(marked.length).toBeGreaterThan(0);
    expect(marked.every((g) => pastBorder(null, g) && grid[g] === LOG)).toBe(true);
    expect(gatherCount(applyGather(grid, hall, { col0: 990, row0: 460, col1: 1010, row1: 499 }, true, () => 0))).toBe(0);
  });
});
