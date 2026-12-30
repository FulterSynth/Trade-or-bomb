import { CAMEL, COW, DONKEY_LOOK, GOAT, HORSE, LLAMA, MUSKOX, REINDEER, SHEEP, YAK_LOOK } from './animals';
import { drawItems, drawThings, roundRect, type ThingSpot } from './art';
import { WALL_THICK, workBox } from './buildings';
import { GATE, LINE, STAKE, WALL } from './herd-bounds';
import type { Trunk } from './herd-room';
import type { Floor } from './ovens';

// Animals and their pasture, seen from above as everything on the map is:
// simple shapes with a darker outline. Every animal is painted round (0, 0)
// looking along +x and turned the way it goes. The plain canvas and the
// pictures the graphics chip draws (see sprites.ts) are both painted here.

interface Look {
  /** Length and width of the body, in cells. */
  long: number;
  wide: number;
  fill: string;
  edge: string;
  /** The head: how far ahead of the body's middle, how long and wide, and its colour. */
  neck: number;
  head: number;
  brow: number;
  face: string;
}

const LOOKS: Record<number, Look> = {
  [COW]: { long: 0.34, wide: 0.19, fill: '#f4efe6', edge: '#5a4a3c', neck: 0.2, head: 0.11, brow: 0.09, face: '#f4efe6' },
  [HORSE]: { long: 0.34, wide: 0.145, fill: '#9a5f34', edge: '#4f2d15', neck: 0.23, head: 0.14, brow: 0.066, face: '#a86a3c' },
  [GOAT]: { long: 0.21, wide: 0.12, fill: '#e9dfca', edge: '#6e5d43', neck: 0.13, head: 0.085, brow: 0.06, face: '#cdb48c' },
  [CAMEL]: { long: 0.37, wide: 0.17, fill: '#d3a35f', edge: '#7a5526', neck: 0.27, head: 0.12, brow: 0.066, face: '#d9ae70' },
  [MUSKOX]: { long: 0.35, wide: 0.23, fill: '#5b4333', edge: '#2e2018', neck: 0.18, head: 0.11, brow: 0.1, face: '#4a3529' },
  [REINDEER]: { long: 0.29, wide: 0.14, fill: '#a58a72', edge: '#54412f', neck: 0.19, head: 0.11, brow: 0.062, face: '#8b705a' },
  [SHEEP]: { long: 0.24, wide: 0.17, fill: '#f7f4ec', edge: '#8c857a', neck: 0.135, head: 0.085, brow: 0.066, face: '#4d463f' },
  [LLAMA]: { long: 0.28, wide: 0.15, fill: '#efe3cc', edge: '#7d6746', neck: 0.2, head: 0.09, brow: 0.066, face: '#d8c39c' },
};
const YAK: Look = { long: 0.34, wide: 0.21, fill: '#3f342e', edge: '#1e1814', neck: 0.19, head: 0.11, brow: 0.09, face: '#54463d' };
const DONKEY: Look = { long: 0.27, wide: 0.13, fill: '#97908a', edge: '#4c4641', neck: 0.18, head: 0.11, brow: 0.062, face: '#a9a29b' };
const lookOf = (species: number, kin: number) => (species === LLAMA ? (kin === YAK_LOOK ? YAK : kin === DONKEY_LOOK ? DONKEY : LOOKS[LLAMA]) : LOOKS[species]);

/** They are drawn a little bigger than measured above, to be made out beside people. */
const DRAWN = 1.2;
/** How big a new-born one is beside a grown one. */
const BORN_SIZE = 0.5;
/** How big one is, `grown` of the way to grown up (0–1), in steps so that few pictures are painted. */
export const animalSize = (grown: number) => (grown >= 1 ? 1 : BORN_SIZE + (0.9 - BORN_SIZE) * (Math.round(Math.max(0, grown) * 4) / 4));
/** How far an animal's picture reaches from its middle, in cells. */
export const ANIMAL_REACH = 0.5;
/** How far over the middle of a grown one its bar of health is: as over a person of this radius (cells, see healthMarks). */
export const BAR_OVER = 0.2;
/** The colours of one's body, for the 3D view. */
export const animalColors = (species: number, kin = 0) => {
  const { fill, face, long, wide, neck } = lookOf(species, kin);
  return { fill, face, long: long * DRAWN, wide: wide * DRAWN, neck: neck * DRAWN };
};

/** How far its tail hangs out behind it. */
const tailOf = (species: number, kin: number) => (species === HORSE ? 0.11 : species === COW || species === CAMEL || (species === LLAMA && kin === DONKEY_LOOK) ? 0.075 : 0.035);

/** The ground one takes up, from its hind quarters to its nose (see herd-room.ts). */
export function animalTrunk(species: number, kin: number, size: number): Trunk {
  const { long, wide, neck, head } = lookOf(species, kin);
  const s = size * DRAWN;
  return { back: (-(long - wide) / 2) * s, front: (neck + 0.02 + (head - wide) / 2) * s, r: (wide / 2) * s, tail: (long / 2 + tailOf(species, kin)) * s, ...(species === REINDEER && size >= 0.8 ? { crown: [(neck + 0.025) * s, 0.145 * s] as const } : {}) };
}

/** Round an animal picked on the map a ring, and by one to be killed (a red cross) or lured (a green arrow) its sign; `r` is how far it reaches, in device pixels. */
export function drawAnimalMark(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, scale: number, picked: boolean, mark?: 'kill' | 'lure'): void {
  const color = mark === 'kill' ? '#d93b3b' : mark === 'lure' ? '#2f9e4f' : '#2f8be6';
  ctx.save();
  if (picked) {
    ctx.beginPath();
    ctx.arc(x, y, r + 3 * scale, 0, Math.PI * 2);
    ctx.lineWidth = 4.5 * scale;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.stroke();
    ctx.lineWidth = 2.2 * scale;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  if (mark) {
    const s = 7 * scale;
    ctx.translate(x + (r + 3 * scale) * Math.SQRT1_2, y - (r + 3 * scale) * Math.SQRT1_2);
    ctx.beginPath();
    ctx.arc(0, 0, s, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 1.6 * scale;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.lineWidth = 2 * scale;
    ctx.beginPath();
    const a = 0.4 * s;
    const lines = mark === 'kill' ? [[-a, -a, a, a], [a, -a, -a, a]] : [[-a, 0, a, 0], [0, -a, a, 0], [0, a, a, 0]];
    for (const [x0, y0, x1, y1] of lines) {
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** One animal round (0, 0), looking along +x, `u` device pixels a cell. */
export function paintAnimal(ctx: CanvasRenderingContext2D, species: number, kin: number, size: number, u: number): void {
  const look = lookOf(species, kin);
  if (!look) return;
  const s = u * size * DRAWN;
  const line = Math.max(1, 0.018 * s);
  const { long, wide, neck, head, brow } = look;
  const oval = (x: number, y: number, rx: number, ry: number, turn = 0) => {
    ctx.beginPath();
    ctx.ellipse(x * s, y * s, rx * s, ry * s, turn, 0, Math.PI * 2);
  };
  const filled = (fill: string) => {
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.stroke();
  };
  const strokes = (color: string, width: number, ways: [number, number][][]) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1, width * s);
    ctx.beginPath();
    for (const way of ways) way.forEach(([x, y], k) => (k ? ctx.lineTo(x * s, y * s) : ctx.moveTo(x * s, y * s)));
    ctx.stroke();
    ctx.strokeStyle = look.edge;
    ctx.lineWidth = line;
  };
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Its shade on the ground.
  ctx.fillStyle = 'rgba(30, 36, 44, 0.2)';
  oval(0.01, 0, long / 2 + 0.03, wide / 2 + 0.03);
  ctx.fill();
  ctx.lineWidth = line;
  ctx.strokeStyle = look.edge;
  // The tail.
  const tail = tailOf(species, kin);
  strokes(species === HORSE ? '#3a2010' : look.edge, species === HORSE ? 0.035 : 0.018, [[[-long / 2 + 0.01, 0], [-long / 2 - tail, 0]]]);
  // The neck, then the body over it.
  if (neck - long / 2 > 0.02) {
    ctx.beginPath();
    roundRect(ctx, 0, -brow * 0.55 * s, (neck + 0.01) * s, brow * 1.1 * s, brow * 0.4 * s);
    filled(look.fill);
  }
  oval(0, 0, long / 2, wide / 2);
  filled(look.fill);
  // What tells its body.
  const spot = (color: string, list: [number, number, number, number][]) => {
    ctx.save();
    oval(0, 0, long / 2 - 0.008, wide / 2 - 0.008);
    ctx.clip();
    ctx.fillStyle = color;
    for (const [x, y, rx, ry] of list) oval(x, y, rx, ry), ctx.fill();
    ctx.restore();
  };
  if (species === COW) spot('#3a302a', [[-0.07, -0.055, 0.07, 0.05], [0.06, 0.06, 0.055, 0.045], [0.1, -0.07, 0.035, 0.03]]);
  else if (species === CAMEL) {
    oval(-0.01, 0, 0.085, 0.06);
    filled('#b98343');
  } else if (species === MUSKOX) spot('#a58d72', [[-0.02, 0, 0.075, 0.05]]);
  else if (species === REINDEER) spot('#e6dccd', [[-0.13, 0, 0.035, 0.05], [0.12, 0, 0.05, 0.05]]);
  else if (species === SHEEP) {
    // Curls of wool.
    ctx.fillStyle = 'rgba(140, 133, 122, 0.35)';
    for (const [x, y] of [[-0.06, -0.035], [0, 0.03], [0.05, -0.03], [-0.05, 0.045]]) oval(x, y, 0.018, 0.018), ctx.fill();
  } else if (species === LLAMA && kin === YAK_LOOK) spot('#6b5a4e', [[0, 0, 0.12, 0.028]]);
  else if (species === LLAMA && kin === DONKEY_LOOK) strokes('#5d5650', 0.018, [[[-0.11, 0], [0.1, 0]], [[0.05, -0.05], [0.05, 0.05]]]);
  else if (species === HORSE) strokes('#3a2010', 0.032, [[[0.1, 0], [neck + 0.02, 0]]]);
  // Ears.
  const ear = species === LLAMA && kin === DONKEY_LOOK ? 0.05 : 0.03;
  ctx.fillStyle = look.face;
  if (species !== MUSKOX && !(species === LLAMA && kin === YAK_LOOK)) {
    for (const side of [-1, 1]) {
      oval(neck - 0.02, side * (brow / 2 + ear * 0.45), ear * 0.75, ear * 0.42, side * 2.1);
      filled(look.face);
    }
  }
  // The head.
  oval(neck + 0.02, 0, head / 2, brow / 2);
  filled(look.face);
  if (species === COW) {
    oval(neck + 0.055, 0, 0.022, 0.032);
    ctx.fillStyle = '#e2a79c';
    ctx.fill();
  }
  // Horns and antlers.
  const horns = (color: string, width: number, way: [number, number][]) => strokes(color, width, [way, way.map(([x, y]): [number, number] => [x, -y])]);
  const top = neck - 0.005;
  if (species === COW) horns('#b9a67e', 0.018, [[top, 0.035], [top + 0.012, 0.07], [top + 0.035, 0.078]]);
  else if (species === GOAT) horns('#6e5d43', 0.018, [[top + 0.01, 0.015], [top - 0.035, 0.034], [top - 0.07, 0.05]]);
  else if (species === MUSKOX) horns('#d9ccb0', 0.03, [[top + 0.01, 0.008], [top, 0.05], [top + 0.035, 0.078], [top + 0.06, 0.07]]);
  else if (species === LLAMA && kin === YAK_LOOK) horns('#d9ccb0', 0.02, [[top, 0.035], [top + 0.005, 0.085], [top + 0.045, 0.1]]);
  else if (species === REINDEER && size >= 0.8) {
    horns('#6b4e34', 0.018, [[top + 0.01, 0.018], [top - 0.03, 0.06], [top - 0.02, 0.11], [top + 0.03, 0.14]]);
    horns('#6b4e34', 0.015, [[top - 0.025, 0.085], [top + 0.03, 0.09]]);
  } else if (species === SHEEP) horns('#a08e6c', 0.018, [[top, 0.024], [top - 0.022, 0.045], [top, 0.056]]);
  ctx.restore();
}

/** Most things shown on an animal's back; more lie under these. */
export const PACK_SHOWN = 4;

/** `n` things of a kind on the back of an animal, painted as paintAnimal does. */
export function paintPack(ctx: CanvasRenderingContext2D, kind: number, n: number, u: number): void {
  const list = Array.from({ length: Math.min(PACK_SHOWN, n) }, (_, k) => ({ x: (-0.085 + 0.085 * (k % 3)) * u, y: (k === 3 ? -0.03 : 0) * u, kind, angle: Math.PI / 2 + (k % 2 ? 0.12 : -0.08), size: 0.7 }));
  drawThings(ctx, list, u, false);
}

/** One of a pasture's cells on screen: its corner in device pixels, and what it is. */
export interface PastureSpot {
  x: number;
  y: number;
  feeder: boolean;
  /** Still to be fenced off, or its feeder to be built: how far builders are with it (0–1); -1 when it stands. */
  progress: number;
  /** Whether what stands there is only planned (else, with progress, a feeder is being built on ground that is fenced already). */
  planned: boolean;
  /** What goes along its north, east, south and west side: nothing (the pasture goes on), the fence, the fence with a gate in it, or the farm's wall. */
  sides: readonly PastureSide[];
  /** What is past its north-east, south-east, south-west and north-west corner: more of the pasture, its farm, or neither. */
  corners: readonly PastureCorner[];
  /** What the farm it is part of is built of (see looks.ts); 0 the usual logs. */
  material: number;
}
export type PastureSide = '' | 'fence' | 'gate' | 'wall';
export type PastureCorner = '' | 'pasture' | 'farm';

export const EARTH = '#cdb583';
/** A fence by what it is built of (see looks.ts): its rails, their edges, and its posts; the first where nothing was picked. */
const FENCES = [
  { rail: '#a87a4a', edge: '#6a4526', post: '#8a5f38' },
  { rail: '#a87a4a', edge: '#6a4526', post: '#8a5f38' },
  { rail: '#cc8a50', edge: '#7a4420', post: '#b8733c' },
  { rail: '#b3aa8c', edge: '#5f5847', post: '#9d9479' },
  { rail: '#b3aea6', edge: '#625d57', post: '#98938b' },
  { rail: '#d9bb88', edge: '#7c5d34', post: '#c79f63' },
];

/** A line of fence, from (x, y) to (x, y). */
type Run = readonly [number, number, number, number];

/** How far the marks of a pasture to be built stand in from the edge of its cells. */
const INSET = 0.08;

/**
 * Pasture outside a farm's walls: trodden earth with a rail fence round it
 * and a gap where the gate is, open to the sky; its feeders are frames of
 * boards on the ground (what is in them is drawn over that, as anywhere).
 */
export function drawPastures(ctx: CanvasRenderingContext2D, spots: readonly PastureSpot[], u: number, scale: number): void {
  const near = u >= 10 * scale;
  const runs = new Map<number, { rails: Run[]; ends: [number, number][] }>();
  for (const p of spots) {
    if (p.planned) {
      if (p.progress > 0) {
        ctx.globalAlpha = 0.6;
        ctx.fillStyle = EARTH;
        ctx.fillRect(p.x, p.y + u * (1 - p.progress), u, u * p.progress);
        ctx.globalAlpha = 1;
      }
      ctx.lineWidth = Math.max(scale, 0.05 * u);
      ctx.strokeStyle = (FENCES[p.material] ?? FENCES[0]).edge;
      ctx.setLineDash([0.1 * u, 0.07 * u]);
      ctx.strokeRect(p.x + INSET * u, p.y + INSET * u, (1 - 2 * INSET) * u, (1 - 2 * INSET) * u);
      ctx.setLineDash([]);
      if (near && p.progress > 0) progressBar(ctx, p.x + INSET * u, p.y + 0.03 * u, (1 - 2 * INSET) * u, u, p.progress);
      continue;
    }
    ctx.fillStyle = EARTH;
    drawEarth(ctx, p, u);
    if (near) {
      // Trodden here and there.
      ctx.fillStyle = 'rgba(120, 88, 44, 0.16)';
      ctx.beginPath();
      for (const [fx, fy, r] of [[0.28, 0.34, 0.1], [0.7, 0.62, 0.13], [0.42, 0.8, 0.07]]) ctx.ellipse(p.x + fx * u, p.y + fy * u, r * u, r * 0.62 * u, 0, 0, Math.PI * 2), ctx.closePath();
      ctx.fill();
    }
    const fence = runs.get(p.material) ?? { rails: [], ends: [] };
    runs.set(p.material, fence);
    const own = fenceOf(p, u);
    fence.rails.push(...own.rails);
    fence.ends.push(...own.ends);
  }
  // The feeders over the ground of the cells beside them too.
  for (const p of spots) {
    if (p.planned || (!p.feeder && p.progress < 0)) continue;
    const [dx, dy] = feederShift(p.sides.map(fenced));
    drawFeeder(ctx, p.x + dx * u, p.y + dy * u, u, scale, p.feeder ? -1 : p.progress);
  }
  for (const [material, { rails, ends }] of runs) drawFence(ctx, rails, ends, FENCES[material] ?? FENCES[0], u, scale);
}

/** How far a feeder outside stands from the middle of its cell, by which sides (north, east, south, west) are fenced: up against the fence, not under it. */
export function feederShift(fence: readonly boolean[]): [number, number] {
  const by = (k: number) => (fence[k] ? Math.max(0, LINE[k] - 0.05) : 0);
  // Between two fences it stays in the middle.
  return [fence[1] && fence[3] ? 0 : by(3) - by(1), fence[0] && fence[2] ? 0 : by(0) - by(2)];
}

/** How far from its edges a feeder's frame stands on its cell, how far its dark side comes down, and what is left between it and a farm's walls (cells). */
const FRAME = 0.05;
const FRAME_DROP = 0.04;
const FREE = 0.03;

/**
 * Where a feeder inside a farm of w × h cells stands on its cell `k`: how far
 * from the cell's corner, and how big (1 as anywhere). By the walls, which
 * stand in from the edge of their cells, it is a little smaller, all of it
 * on the floor between them and its own cell's other edges.
 */
export function feederInside(w: number, h: number, k: number): { dx: number; dy: number; size: number } {
  const box = workBox(w, h);
  const [c, r] = [k % w, Math.floor(k / w)];
  const x0 = c ? FRAME : box.x + WALL_THICK + FREE;
  const x1 = c < w - 1 ? 1 - FRAME : box.x + box.w - WALL_THICK - FREE - c;
  const y0 = r ? FRAME : box.y + WALL_THICK + FREE;
  const y1 = r < h - 1 ? 1 - FRAME + FRAME_DROP : box.y + box.h - WALL_THICK - FREE - r;
  const [wide, deep] = [1 - 2 * FRAME, 1 - 2 * FRAME + FRAME_DROP];
  const size = Math.min(1, (x1 - x0) / wide, (y1 - y0) / deep);
  return { dx: (x0 + x1 - wide * size) / 2 - FRAME * size, dy: (y0 + y1 - deep * size) / 2 - FRAME * size, size };
}

const fenced = (side: PastureSide) => side === 'fence' || side === 'gate';

/** The ground of a cell of pasture: up to its fence, on where the pasture goes on, and up to the farm's wall. */
function drawEarth(ctx: CanvasRenderingContext2D, p: PastureSpot, u: number): void {
  const [n, e, s, w] = p.sides.map((side, k) => (fenced(side) ? LINE[k] : side === 'wall' ? -WALL[k] - 0.02 : 0));
  // Where the fence of the cells beside it goes round one of its corners, that corner is outside.
  const cut = p.corners.map((corner, k) => corner === '' && !fenced(p.sides[k]) && !fenced(p.sides[(k + 1) % 4]));
  const fill = (x0: number, y0: number, x1: number, y1: number) => ctx.fillRect(p.x + x0 * u - 0.5, p.y + y0 * u - 0.5, (x1 - x0) * u + 1, (y1 - y0) * u + 1);
  const top = cut[0] || cut[3] ? LINE[0] : n;
  const low = cut[1] || cut[2] ? LINE[2] : s;
  fill(w, top, 1 - e, 1 - low);
  if (top !== n) fill(cut[3] ? LINE[3] : w, n, 1 - (cut[0] ? LINE[1] : e), top);
  if (low !== s) fill(cut[2] ? LINE[3] : w, 1 - low, 1 - (cut[1] ? LINE[1] : e), 1 - s);
}

/**
 * A cell's part of the fence: its rails, and the places of its stakes. They
 * stand at the joints of the cells and beside the gate; by the farm the rails
 * run into its wall, in line with it, with a stake against it.
 */
export function fenceOf(p: Pick<PastureSpot, 'x' | 'y' | 'sides' | 'corners'>, u: number): { rails: Run[]; ends: [number, number][] } {
  const rails: Run[] = [];
  const ends: [number, number][] = [];
  p.sides.forEach((side, k) => {
    if (!fenced(side)) return;
    // Along the side clockwise, `t` from its first joint to its second, `out` from the fence's line.
    const at = (t: number, out = 0): [number, number] => {
      const d = LINE[k] - out;
      const [fx, fy] = k === 0 ? [t, d] : k === 1 ? [1 - d, t] : k === 2 ? [1 - t, 1 - d] : [d, 1 - t];
      return [p.x + fx * u, p.y + fy * u];
    };
    // How far past a joint the rails go, and the stake there: the fence turns in, meets the wall, turns out, or goes straight on.
    const end = (next: number, corner: PastureCorner): [number, number] => {
      if (fenced(p.sides[next])) return [-LINE[next], -LINE[next]];
      const beyond = LINE[(next + 2) % 4];
      if (p.sides[next] === 'wall') return [beyond, WALL[next] - STAKE];
      return corner ? [beyond, beyond] : [0, 0];
    };
    const before = (k + 3) % 4;
    const after = (k + 1) % 4;
    const [a, stakeA] = end(before, p.corners[before]);
    const [b, stakeB] = end(after, p.corners[k]);
    ends.push(at(-stakeA), at(1 + stakeB));
    if (side === 'fence') rails.push([...at(-a), ...at(1 + b)]);
    else {
      rails.push([...at(-a), ...at(0.5 - GATE)], [...at(0.5 + GATE), ...at(1 + b)]);
      ends.push(at(0.5 - GATE), at(0.5 + GATE));
    }
    // Round the corner of the farm: on to its wall.
    const to = LINE[k] + LINE[(k + 2) % 4];
    if (p.sides[before] === '' && p.corners[before] === 'farm') rails.push([...at(-a), ...at(-a, to)]);
    if (p.sides[after] === '' && p.corners[k] === 'farm') rails.push([...at(1 + b), ...at(1 + b, to)]);
  });
  return { rails, ends };
}

/** How far builders are, over the thing they build. */
function progressBar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, u: number, share: number): void {
  ctx.fillStyle = 'rgba(40, 50, 60, 0.25)';
  ctx.fillRect(x, y, w, 0.07 * u);
  ctx.fillStyle = '#45a85a';
  ctx.fillRect(x, y, w * share, 0.07 * u);
}

/** One stake a place, of those the cells on either side of it reckoned, however big or wherever the map shows them. */
export function stakes(ends: readonly [number, number][], u: number): [number, number][] {
  const at = new Map<string, [number, number]>();
  for (const [x, y] of ends) {
    // The same joint reckoned from two cells may differ by a hair.
    const key = `${Math.round(((x - ends[0][0]) / u) * 80)}/${Math.round(((y - ends[0][1]) / u) * 80)}`;
    if (!at.has(key)) at.set(key, [x, y]);
  }
  return [...at.values()];
}

/** Rails along lines, with stakes close up. */
function drawFence(ctx: CanvasRenderingContext2D, runs: readonly Run[], ends: readonly [number, number][], fence: (typeof FENCES)[number], u: number, scale: number): void {
  const rails = new Path2D();
  for (const [ax, ay, bx, by] of runs) rails.moveTo(ax, ay), rails.lineTo(bx, by);
  ctx.lineCap = 'round';
  ctx.strokeStyle = fence.edge;
  ctx.lineWidth = Math.max(1.5 * scale, 0.075 * u);
  ctx.stroke(rails);
  ctx.strokeStyle = fence.rail;
  ctx.lineWidth = Math.max(scale, 0.045 * u);
  ctx.stroke(rails);
  ctx.lineCap = 'butt';
  if (u < 10 * scale) return;
  const posts = new Path2D();
  for (const [x, y] of stakes(ends, u)) roundRect(posts, x - STAKE * u, y - STAKE * u, 2 * STAKE * u, 2 * STAKE * u, 0.025 * u);
  ctx.fillStyle = fence.post;
  ctx.strokeStyle = fence.edge;
  ctx.lineWidth = Math.max(1, 0.018 * u);
  ctx.fill(posts);
  ctx.stroke(posts);
}

/** A feeder on its cell: a low frame of boards; `progress`: being built (0–1), -1 when it stands. */
export function drawFeeder(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, scale: number, progress = -1): void {
  const at = FRAME * u;
  const size = u - 2 * at;
  const box = new Path2D();
  roundRect(box, x + at, y + at, size, size, 0.05 * u);
  if (progress >= 0) {
    ctx.save();
    ctx.clip(box);
    ctx.fillStyle = 'rgba(154, 106, 60, 0.6)';
    ctx.fillRect(x, y + at + size * (1 - progress), u, size * progress);
    ctx.restore();
    ctx.lineWidth = Math.max(scale, 0.05 * u);
    ctx.strokeStyle = '#6a4526';
    ctx.setLineDash([0.1 * u, 0.07 * u]);
    ctx.stroke(box);
    ctx.setLineDash([]);
    return;
  }
  ctx.fillStyle = '#6a4526';
  ctx.fillRect(x + at, y + at + FRAME_DROP * u, size, size);
  ctx.fillStyle = '#a87a4a';
  ctx.fill(box);
  ctx.lineWidth = Math.max(1, 0.025 * u);
  ctx.strokeStyle = '#6a4526';
  ctx.stroke(box);
  const board = 0.07 * u;
  ctx.fillStyle = '#7d5632';
  ctx.fillRect(x + at + board, y + at + board, size - 2 * board, size - 2 * board);
  if (u < 14 * scale) return;
  // The boards of its floor.
  ctx.beginPath();
  for (const t of [0.35, 0.65]) ctx.moveTo(x + at + board, y + t * u), ctx.lineTo(x + u - at - board, y + t * u);
  ctx.strokeStyle = 'rgba(60, 36, 16, 0.45)';
  ctx.stroke();
}

/** Ground being cleared: crossed out, less and less of what is there left. */
function crossOut(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, scale: number, share: number): void {
  ctx.fillStyle = `rgba(239, 226, 200, ${0.25 + 0.5 * share})`;
  ctx.fillRect(x + 0.05 * u, y + 0.05 * u, 0.9 * u, 0.9 * u);
  ctx.beginPath();
  ctx.moveTo(x + 0.2 * u, y + 0.2 * u);
  ctx.lineTo(x + 0.8 * u, y + 0.8 * u);
  ctx.moveTo(x + 0.8 * u, y + 0.2 * u);
  ctx.lineTo(x + 0.2 * u, y + 0.8 * u);
  ctx.lineWidth = Math.max(1.5 * scale, 0.05 * u);
  ctx.strokeStyle = '#c0483a';
  ctx.stroke();
}

/** A cell of pasture inside a farm, seen with its roof off; the things in its feeder and those brought to build it with. */
export interface FloorSpot {
  x: number;
  y: number;
  floor: Floor;
  progress: number;
  things: readonly ThingSpot[];
  /** Its sides, north, east, south, west: where the fence is ('' the pasture goes on, or a wall is there anyway). */
  fence: readonly boolean[];
  /** Where a feeder on it stands (see feederInside). */
  stand: { dx: number; dy: number; size: number };
}

/** Pasture inside a farm: straw and earth on the floor, with a low rail to the rest of the farm. */
export function drawFloors(ctx: CanvasRenderingContext2D, spots: readonly FloorSpot[], u: number, scale: number): void {
  const runs: [number, number, number, number][] = [];
  for (const { x, y, floor, progress, things, fence, stand } of spots) {
    if (!floor.feeder && floor.state === 'plan') {
      if (progress > 0) {
        ctx.globalAlpha = 0.6;
        ctx.fillStyle = EARTH;
        ctx.fillRect(x, y + u * (1 - progress), u, u * progress);
        ctx.globalAlpha = 1;
      }
      ctx.lineWidth = Math.max(1.2 * scale, 0.04 * u);
      ctx.strokeStyle = '#6a4526';
      ctx.setLineDash([0.1 * u, 0.07 * u]);
      ctx.strokeRect(x + 0.1 * u, y + 0.1 * u, 0.8 * u, 0.8 * u);
      ctx.setLineDash([]);
    } else {
      const deep = 0.02 * u;
      ctx.fillStyle = EARTH;
      ctx.fillRect(x + (fence[3] ? deep : 0) - 0.5, y + (fence[0] ? deep : 0) - 0.5, u + 1, u + 1);
      if (floor.feeder) drawFeeder(ctx, x + stand.dx * u, y + stand.dy * u, stand.size * u, scale, floor.state === 'plan' ? progress : -1);
      if (floor.state === 'down') crossOut(ctx, x, y, u, scale, progress);
      fence.forEach((on, k) => {
        if (on) runs.push([x + (k === 1 ? u : 0), y + (k === 2 ? u : 0), x + (k === 3 ? 0 : u), y + (k === 0 ? 0 : u)]);
      });
    }
    if (things.length) drawItems(ctx, [], things.slice(), u, scale);
  }
  if (runs.length) drawFence(ctx, runs, runs.flatMap(([ax, ay, bx, by]) => [[ax, ay], [bx, by]] as [number, number][]), FENCES[0], u, scale);
}
