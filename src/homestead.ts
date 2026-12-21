import { frontOf } from './buildings';
import { cellAt, cellIndex } from './routes';
import { cellCount, outsideOf, ringCells, type StoreData } from './stores';
import { isRoad, type Building, type ZoneGrid } from './zones';

// A working building with things built round it stands in its own
// homestead: trodden ground under it all, a fence round the edge with a gate
// where the path goes out, and a path from its door to the nearest road.
// The more it has built round it, the finer the homestead.

/** The finest a homestead gets (see homesteadLevel). */
export const MAX_HOMESTEAD = 3;

/**
 * How fine a working building's homestead is, by how many things it has
 * built round it (work places and pens, see outsideOf in stores.ts): 0 with
 * none (no homestead), 1 with one or two (trodden ground and a wattle
 * fence), 2 with three or four (a picket fence and flowers by the gate), 3
 * with five or more (flower beds along the fence and a bench by the door).
 */
export function homesteadLevel(built: number): number {
  return built <= 0 ? 0 : built <= 2 ? 1 : built <= 4 ? 2 : MAX_HOMESTEAD;
}

/** How many things a building has built round it, and so its homestead's level. */
export function homesteadOf(b: Building, stores: Pick<StoreData, 'outside'> | null | undefined): { built: number; level: number } {
  const { spots, pens } = outsideOf(b, stores);
  const built = cellCount(spots) + cellCount(pens);
  return { built, level: homesteadLevel(built) };
}

/** How many more things round it a homestead needs to get finer, or 0 when it is as fine as it gets. */
export function toNextLevel(built: number): number {
  return built <= 0 ? 1 : built <= 2 ? 3 - built : built <= 4 ? 5 - built : 0;
}

/** The sides of a cell, as steps: north, east, south, west. */
const SIDES: [number, number][] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

/** The cell right outside a building's door (grid index), or -1. */
export function doorFront(b: Building): number {
  if (b.kind === 'port') return -1;
  const [x, y] = frontOf(b);
  const door = b.door ?? 2;
  return door === 0 ? cellIndex(Math.floor(x), b.dr - 1) : door === 1 ? cellIndex(b.dc + b.w, Math.floor(y)) : door === 3 ? cellIndex(b.dc - 1, Math.floor(y)) : cellIndex(Math.floor(x), b.dr + b.h);
}

/** How far a path from a door goes looking for a road, in cells. */
export const PATH_REACH = 8;

/**
 * The path from a working building's door to the nearest road: the cells
 * it goes along, from the one in front of the door to one next to a road,
 * over open flat ground (`open`), at most PATH_REACH long; and the road cell
 * it meets. Empty where the door opens onto a road already, or no road is
 * near enough.
 */
export function pathToRoad(b: Building, grid: ZoneGrid, open: (i: number) => boolean): { cells: number[]; road: number } {
  const start = doorFront(b);
  const none = { cells: [], road: -1 };
  if (start < 0 || isRoad(grid[start]) || !open(start)) return none;
  const from = new Map<number, number>([[start, -1]]);
  let ring = [start];
  for (let step = 0; step <= PATH_REACH && ring.length; step++) {
    const next: number[] = [];
    for (const i of ring) {
      const [dc, dr] = cellAt(i);
      for (const [sx, sy] of SIDES) {
        const j = cellIndex(dc + sx, dr + sy);
        if (j < 0 || from.has(j)) continue;
        if (isRoad(grid[j])) {
          const cells: number[] = [];
          for (let k = i; k >= 0; k = from.get(k)!) cells.unshift(k);
          return { cells, road: j };
        }
        if (!open(j)) continue;
        from.set(j, i);
        next.push(j);
      }
    }
    ring = next;
  }
  return none;
}

/** A homestead as drawn: its ground, the fence round it, where the gate is, its path and its level. */
export interface Homestead {
  /** Its ground (grid indices): the building's own cells, what is built round it, and the open ground between them. */
  cells: number[];
  /** Which of those are the building's own. */
  own: Set<number>;
  /** Where the fence goes: a cell of its ground and the side of it (0 north, 1 east, 2 south, 3 west). */
  fence: [number, number][];
  /** Where the gate is in the fence, as for `fence`; null without one. */
  gate: [number, number] | null;
  /** The path from the door to the road (see pathToRoad), and the road cell. */
  path: number[];
  road: number;
  level: number;
  /** Open ground of it with nothing on it, where flowers go. */
  free: number[];
}

/**
 * The homestead of a working building (see homesteadLevel): its ground is
 * the smallest rectangle round the building and what it built round it,
 * less what of it is not open flat ground (`open`) or is taken by another
 * building's things (`taken`: all things built round buildings). A building with nothing round it has only
 * its path. Piers have none.
 */
export function homesteadAt(b: Building, grid: ZoneGrid, stores: Pick<StoreData, 'outside'> | null | undefined, open: (i: number) => boolean, taken: Set<number>): Homestead {
  const own = new Set(b.cells);
  const { spots, pens } = outsideOf(b, stores);
  const round = ringCells(b, spots | pens);
  const level = homesteadLevel(cellCount(spots) + cellCount(pens));
  const roundSet = new Set(round);
  const free = (i: number) => open(i) && grid[i] === 0 && !taken.has(i);
  const path = b.kind === 'port' ? { cells: [], road: -1 } : pathToRoad(b, grid, free);
  const out: Homestead = { cells: [], own, fence: [], gate: null, path: path.cells, road: path.road, level, free: [] };
  if (!level || b.kind === 'port') return out;
  let c0 = b.dc;
  let r0 = b.dr;
  let c1 = b.dc + b.w - 1;
  let r1 = b.dr + b.h - 1;
  for (const i of round) {
    const [dc, dr] = cellAt(i);
    c0 = Math.min(c0, dc);
    r0 = Math.min(r0, dr);
    c1 = Math.max(c1, dc);
    r1 = Math.max(r1, dr);
  }
  const ground = new Set<number>();
  for (let dr = r0; dr <= r1; dr++)
    for (let dc = c0; dc <= c1; dc++) {
      const i = cellIndex(dc, dr);
      if (i < 0) continue;
      if (own.has(i) || roundSet.has(i) || free(i)) ground.add(i);
    }
  out.cells = [...ground];
  for (const i of out.cells) if (!own.has(i) && !roundSet.has(i) && !path.cells.includes(i)) out.free.push(i);
  // The gate: where the path leaves the ground, or else in front of the door.
  const front = doorFront(b);
  const along = [...path.cells, path.road];
  for (let k = 0; k + 1 < along.length; k++) {
    if (!ground.has(along[k]) || ground.has(along[k + 1])) continue;
    out.gate = [along[k], sideTowards(along[k], along[k + 1])];
    break;
  }
  if (!out.gate && ground.has(front)) out.gate = [front, b.door ?? 2];
  for (const i of out.cells) {
    if (own.has(i)) continue;
    const [dc, dr] = cellAt(i);
    SIDES.forEach(([sx, sy], side) => {
      const j = cellIndex(dc + sx, dr + sy);
      if (j >= 0 && (ground.has(j) || own.has(j))) return;
      if (out.gate && out.gate[0] === i && out.gate[1] === side) return;
      out.fence.push([i, side]);
    });
  }
  return out;
}

/** The side of cell `i` that cell `j` next to it is on. */
function sideTowards(i: number, j: number): number {
  const [a, b] = cellAt(i);
  const [c, d] = cellAt(j);
  return d < b ? 0 : c > a ? 1 : d > b ? 2 : 3;
}
