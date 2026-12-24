import { WALL_THICK } from './buildings';
import type { Trunk } from './herd-room';
import type { Pasture } from './pasture';

// All of an animal stays on its pasture, from its nose to its tail: not only
// the middle of it. Here is where the fence and the farm's walls are for its
// body, and how one that would stick out through them is moved and turned so
// that it does not.

/** How far the fence stands in from the north, east, south and west edge of its cells: in line with the walls of a farm (see workBox), whose dark south side comes down to the edge. */
export const LINE = [0.1375, 0.1375, 0.05, 0.1375];
/** How far past the edge to the north, east, south and west of a cell the farm beside it has its wall. */
export const WALL = [0, 0.1, 0.1, 0.1];
/** Half a stake, and half the gate (cells). */
export const STAKE = 0.055;
export const GATE = 0.24;
/** How far in from the edge of a farm's cells its walls stand, and the posts beside an opening in them come. */
const INDOORS = 0.1 + WALL_THICK;
/** What is left between an animal and a fence's line or a wall. */
const BY_FENCE = 0.045;
const BY_WALL = 0.03;
/** How far a body turns as it is pushed at one end: as something of about its length does. */
const SWING = 0.03;

export interface Walls {
  dc: number;
  dr: number;
  w: number;
  h: number;
}

/** What of a pasture is open to a body: all of it, or only the part on its own side of the openings in the farm's wall; and, for one on its way through, the gate. */
export type Open = 'all' | 'side' | 'gate';

/** Ground from (x0, y0) to (x1, y1) with how far a body keeps from each side of it, north, east, south, west (-1: it goes on there). */
interface Patch {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  off: readonly number[];
}
/** What stands out into the ground at a corner, and how far a body keeps from it. */
interface Post {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  off: number;
}
interface Ground {
  patches: Patch[];
  posts: Post[];
}

/** An animal as it stands, to be moved and turned. */
export interface Stance {
  x: number;
  y: number;
  turn: number;
  trunk: Trunk;
}

const AROUND = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
const known = new WeakMap<Pasture, Map<string, Ground>>();

/** The ground a body with its middle on the n-th cell of a pasture can be over. */
function groundOf(p: Pasture, farm: Walls | null, n: number, open: Open): Ground {
  let all = known.get(p);
  if (!all) known.set(p, (all = new Map()));
  const key = `${n}/${open}`;
  let ground = all.get(key);
  if (!ground) all.set(key, (ground = layGround(p, farm, n, open)));
  return ground;
}

function layGround(p: Pasture, farm: Walls | null, n: number, open: Open): Ground {
  const inFarm = (c: number, r: number) => !!farm && c >= farm.dc && r >= farm.dr && c < farm.dc + farm.w && r < farm.dr + farm.h;
  const next = (m: number, side: number) => {
    const to = p.beside[m][side];
    return to >= 0 && open === 'side' && p.cells[to].k >= 0 !== p.cells[m].k >= 0 ? -1 : to;
  };
  // Its own cell and those round it that it comes to from there.
  const cells = new Set([n]);
  for (let step = 0; step < 2; step++) {
    for (const m of [...cells]) {
      for (let side = 0; side < 4; side++) {
        const to = next(m, side);
        if (to >= 0 && Math.abs(p.cells[to].dc - p.cells[n].dc) <= 1 && Math.abs(p.cells[to].dr - p.cells[n].dr) <= 1) cells.add(to);
      }
    }
  }
  const patches: Patch[] = [];
  const posts: Post[] = [];
  for (const m of cells) {
    const { dc, dr, k } = p.cells[m];
    const inside = k >= 0;
    const off = AROUND.map(([ax, ay], side) => {
      if (next(m, side) >= 0) return -1;
      const farmThere = inFarm(dc + ax, dr + ay);
      if (inside) return farmThere && p.beside[m][side] < 0 ? BY_FENCE : INDOORS + BY_WALL;
      return farmThere ? BY_WALL - WALL[side] : LINE[side] + BY_FENCE;
    });
    patches.push({ x0: dc, y0: dr, x1: dc + 1, y1: dr + 1, off });
    for (let a = 0; a < 4; a++) {
      const b = (a + 1) % 4;
      // The corner between sides a and b.
      const [cx, cy] = [AROUND[a][0] + AROUND[b][0], AROUND[a][1] + AROUND[b][1]];
      const [toA, toB] = [next(m, a), next(m, b)];
      const outA = inside && toA >= 0 && p.cells[toA].k < 0;
      const outB = inside && toB >= 0 && p.cells[toB].k < 0;
      const round = toA >= 0 && toB >= 0;
      if (round ? next(toA, b) >= 0 && next(toB, a) >= 0 : !outA && !outB) continue;
      // Beside an opening the wall comes a little way on; a fence goes round the corner on this cell; a farm's corner only comes up to it.
      const deep = inside ? (outA || outB ? INDOORS : 0) : inFarm(dc + cx, dr + cy) ? 0 : -1;
      const [qx, qy] = deep >= 0 ? [deep, deep] : [LINE[cx > 0 ? 1 : 3], LINE[cy > 0 ? 2 : 0]];
      const [x, y] = [dc + (cx > 0 ? 1 : 0), dr + (cy > 0 ? 1 : 0)];
      posts.push({ x0: cx > 0 ? x - qx : x, y0: cy > 0 ? y - qy : y, x1: cx > 0 ? x : x + qx, y1: cy > 0 ? y : y + qy, off: deep < 0 ? BY_FENCE : BY_WALL });
    }
  }
  if (open === 'gate' && p.gate && cells.has(p.gate.at)) {
    // Through the gate, straight.
    const { at, side } = p.gate;
    const [ax, ay] = AROUND[side];
    const [mx, my] = [p.cells[at].dc + 0.5, p.cells[at].dr + 0.5];
    const half = GATE - STAKE;
    patches.push(
      ax
        ? { x0: Math.min(mx, mx + 1.5 * ax), x1: Math.max(mx, mx + 1.5 * ax), y0: my - half, y1: my + half, off: [0, -1, 0, -1] }
        : { x0: mx - half, x1: mx + half, y0: Math.min(my, my + 1.5 * ay), y1: Math.max(my, my + 1.5 * ay), off: [-1, 0, -1, 0] },
    );
  }
  return { patches, posts };
}

/** `v` kept between two sides, `r` and what is to be left there from each; in the middle where there is no room. */
function between(v: number, lo: number, hi: number, offLo: number, offHi: number, r: number): number {
  const [a, b] = [offLo < -0.5 ? lo : lo + offLo + r, offHi < -0.5 ? hi : hi - offHi - r];
  return a > b ? (a + b) / 2 : Math.max(a, Math.min(b, v));
}

/** Where a round part of a body, `r` wide each way, goes from (x, y) to be all on the ground. */
function onGround(g: Ground, x: number, y: number, r: number): [number, number] {
  let best: [number, number] = [x, y];
  let near = Infinity;
  for (const p of g.patches) {
    const px = between(x, p.x0, p.x1, p.off[3], p.off[1], r);
    const py = between(y, p.y0, p.y1, p.off[0], p.off[2], r);
    const d = (px - x) ** 2 + (py - y) ** 2;
    if (d < near) [near, best] = [d, [px, py]];
  }
  for (const p of g.posts) best = offPost(p, best[0], best[1], r);
  return best;
}

/** Off a corner or a building, by the shortest way. */
function offPost(p: Post, x: number, y: number, r: number): [number, number] {
  const clear = r + p.off;
  if (x <= p.x0 - clear || y <= p.y0 - clear || x >= p.x1 + clear || y >= p.y1 + clear) return [x, y];
  const [nx, ny] = [Math.max(p.x0, Math.min(p.x1, x)), Math.max(p.y0, Math.min(p.y1, y))];
  const d = Math.hypot(x - nx, y - ny);
  if (d >= clear) return [x, y];
  if (d > 1e-6) return [nx + ((x - nx) / d) * clear, ny + ((y - ny) / d) * clear];
  const ways = [x - p.x0, p.x1 - x, y - p.y0, p.y1 - y];
  const k = ways.indexOf(Math.min(...ways));
  return k === 0 ? [p.x0 - clear, y] : k === 1 ? [p.x1 + clear, y] : k === 2 ? [x, p.y0 - clear] : [x, p.y1 + clear];
}

/** The parts of a body: how far ahead of its middle and to its right each is, and how wide. */
function partsOf(t: Trunk): [number, number, number][] {
  const parts: [number, number, number][] = [];
  if (t.tail) parts.push([-t.tail, 0, 0.01]);
  if (t.crown) for (const side of [-1, 1]) parts.push([t.crown[0], side * t.crown[1], 0.01]);
  parts.push([(t.back + t.front) / 2, 0, t.r], [t.back, 0, t.r], [t.front, 0, t.r]);
  return parts;
}

/** Moves and turns a body until every part of it is where `put` has it. Its tail counts least: where there is no room for all of it, that is what sticks out. */
function settle(b: Stance, put: (x: number, y: number, r: number) => [number, number], rounds: number): void {
  const parts = partsOf(b.trunk);
  for (let n = 0; n < rounds; n++) {
    let moved = false;
    for (const [along, across, r] of parts) {
      if (across === 0 && along === -(b.trunk.tail ?? NaN) && n >= rounds / 2) continue;
      const [c, s] = [Math.cos(b.turn), Math.sin(b.turn)];
      const [ax, ay] = [c * along - s * across, s * along + c * across];
      const [x, y] = put(b.x + ax, b.y + ay, r);
      const [dx, dy] = [x - b.x - ax, y - b.y - ay];
      const d = Math.hypot(dx, dy);
      if (d < 1e-5) continue;
      moved = true;
      const twist = (ax * dy - ay * dx) / d;
      const push = d / (1 + (twist * twist) / SWING);
      b.x += (dx / d) * push;
      b.y += (dy / d) * push;
      b.turn += (twist * push) / SWING;
    }
    if (!moved) return;
  }
}

/** Keeps a body with its middle on a pasture's cell all on the pasture; by the place of the hall's cell (col, row). False when its middle is not on it. */
export function keepOn(b: Stance, p: Pasture, farm: Walls | null, col: number, row: number, open: Open, rounds: number): boolean {
  const n = p.cells.findIndex((c) => c.dc === Math.floor(b.x - col) && c.dr === Math.floor(b.y - row));
  if (n < 0) return false;
  const ground = groundOf(p, farm, n, open);
  settle(
    b,
    (x, y, r) => {
      const [gx, gy] = onGround(ground, x - col, y - row, r);
      return [gx + col, gy + row];
    },
    rounds,
  );
  return true;
}

/** A building's walls on the map, which nobody's body goes into from outside. */
export interface Block {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Keeps a body out of the buildings by it, but for one it is in. */
export function keepOut(b: Stance, blocks: readonly Block[], rounds: number): void {
  const reach = Math.max(b.trunk.front, -b.trunk.back) + b.trunk.r + BY_WALL;
  const by = blocks.filter((o) => b.x > o.x0 - reach && b.x < o.x1 + reach && b.y > o.y0 - reach && b.y < o.y1 + reach);
  if (!by.length || by.some((o) => b.x > o.x0 && b.x < o.x1 && b.y > o.y0 && b.y < o.y1)) return;
  const posts = by.map((o): Post => ({ ...o, off: BY_WALL }));
  settle(b, (x, y, r) => posts.reduce<[number, number]>((at, o) => offPost(o, at[0], at[1], r), [x, y]), rounds);
}
