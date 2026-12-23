import { CAMEL, COW, DONKEY_LOOK, GOAT, HORSE, LLAMA, MUSKOX, REINDEER, SHEEP, YAK_LOOK } from './animals';
import { drawItems, drawThings, roundRect, type ThingSpot } from './art';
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
/** The colours of one's body, for the 3D view. */
export const animalColors = (species: number, kin = 0) => {
  const { fill, face, long, wide, neck } = lookOf(species, kin);
  return { fill, face, long: long * DRAWN, wide: wide * DRAWN, neck: neck * DRAWN };
};

/** The ground one takes up, from its hind quarters to its nose (see herd-room.ts). */
export function animalTrunk(species: number, kin: number, size: number): Trunk {
  const { long, wide, neck, head } = lookOf(species, kin);
  const s = size * DRAWN;
  return { back: (-(long - wide) / 2) * s, front: (neck + 0.02 + (head - wide) / 2) * s, r: (wide / 2) * s };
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
  const tail = species === HORSE ? 0.11 : species === COW || species === CAMEL || (species === LLAMA && kin === DONKEY_LOOK) ? 0.075 : 0.035;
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
  /** Whether the pasture (or its farm) is past its north-east, south-east, south-west and north-west corner. */
  corners: readonly boolean[];
  /** What the farm it is part of is built of (see looks.ts); 0 the usual logs. */
  material: number;
}
export type PastureSide = '' | 'fence' | 'gate' | 'wall';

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

/** How far the fence stands in from the edge of its cells, and half the gate (cells). */
const INSET = 0.08;
const GATE = 0.24;

/**
 * Pasture outside a farm's walls: trodden earth with a rail fence round it
 * and a gap where the gate is, open to the sky; its feeders are frames of
 * boards on the ground (what is in them is drawn over that, as anywhere).
 */
export function drawPastures(ctx: CanvasRenderingContext2D, spots: readonly PastureSpot[], u: number, scale: number): void {
  const near = u >= 10 * scale;
  const runs = new Map<number, [number, number, number, number][]>();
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
    // The ground, up to the fence, and on where the pasture goes on.
    const [n, e, s, w] = p.sides.map((side) => (side === 'fence' || side === 'gate' ? INSET * u : 0));
    ctx.fillStyle = EARTH;
    ctx.fillRect(p.x + w - 0.5, p.y + n - 0.5, u - w - e + 1, u - n - s + 1);
    // Up to the farm's wall, which stands a little in from its cells' edges.
    p.sides.forEach((side, k) => {
      if (side !== 'wall') return;
      const by = 0.12 * u;
      if (k % 2) ctx.fillRect(k === 1 ? p.x + u - 1 : p.x - by, p.y + n, by + 1, u - n - s);
      else ctx.fillRect(p.x + w, k === 2 ? p.y + u - 1 : p.y - by, u - w - e, by + 1);
    });
    if (p.sides.includes('gate')) {
      const side = p.sides.indexOf('gate');
      const mid = 0.5 * u;
      if (side % 2) ctx.fillRect(side === 1 ? p.x + u - e : p.x, p.y + mid - GATE * u, INSET * u, 2 * GATE * u);
      else ctx.fillRect(p.x + mid - GATE * u, side === 2 ? p.y + u - s : p.y, 2 * GATE * u, INSET * u);
    }
    if (near) {
      // Trodden here and there.
      ctx.fillStyle = 'rgba(120, 88, 44, 0.16)';
      ctx.beginPath();
      for (const [fx, fy, r] of [[0.28, 0.34, 0.1], [0.7, 0.62, 0.13], [0.42, 0.8, 0.07]]) ctx.ellipse(p.x + fx * u, p.y + fy * u, r * u, r * 0.62 * u, 0, 0, Math.PI * 2), ctx.closePath();
      ctx.fill();
    }
    if (p.feeder || p.progress >= 0) drawFeeder(ctx, p.x, p.y, u, scale, p.feeder ? -1 : p.progress);
    // Its part of the fence.
    const list = runs.get(p.material) ?? [];
    runs.set(p.material, list);
    p.sides.forEach((side, k) => {
      if (side !== 'fence' && side !== 'gate') return;
      // Along the side clockwise: how far it goes at its start and its end, as the fence turns in, goes straight on, or turns out there.
      const end = (next: PastureSide, corner: boolean) => (next === 'fence' || next === 'gate' ? INSET : next === 'wall' ? -INSET : corner ? -INSET : 0);
      const from = end(p.sides[(k + 3) % 4], p.corners[(k + 3) % 4]);
      const to = 1 - end(p.sides[(k + 1) % 4], p.corners[k]);
      const at = (t: number): [number, number] => {
        const [fx, fy] = k === 0 ? [t, INSET] : k === 1 ? [1 - INSET, t] : k === 2 ? [1 - t, 1 - INSET] : [INSET, 1 - t];
        return [p.x + fx * u, p.y + fy * u];
      };
      if (side === 'fence') list.push([...at(from), ...at(to)]);
      else list.push([...at(from), ...at(0.5 - GATE)], [...at(0.5 + GATE), ...at(to)]);
    });
  }
  for (const [material, list] of runs) drawFence(ctx, list, FENCES[material] ?? FENCES[0], u, scale);
}

/** How far builders are, over the thing they build. */
function progressBar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, u: number, share: number): void {
  ctx.fillStyle = 'rgba(40, 50, 60, 0.25)';
  ctx.fillRect(x, y, w, 0.07 * u);
  ctx.fillStyle = '#45a85a';
  ctx.fillRect(x, y, w * share, 0.07 * u);
}

/** Rails along lines, with posts in them close up. */
function drawFence(ctx: CanvasRenderingContext2D, runs: readonly (readonly [number, number, number, number])[], fence: (typeof FENCES)[number], u: number, scale: number): void {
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
  for (const [ax, ay, bx, by] of runs) {
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / (0.4 * u)));
    for (let k = 0; k <= n; k++) roundRect(posts, ax + ((bx - ax) * k) / n - 0.045 * u, ay + ((by - ay) * k) / n - 0.045 * u, 0.09 * u, 0.09 * u, 0.02 * u);
  }
  ctx.fillStyle = fence.post;
  ctx.strokeStyle = fence.edge;
  ctx.lineWidth = Math.max(1, 0.018 * u);
  ctx.fill(posts);
  ctx.stroke(posts);
}

/** A feeder on its cell: a low frame of boards; `progress`: being built (0–1), -1 when it stands. */
export function drawFeeder(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, scale: number, progress = -1): void {
  const at = 0.05 * u;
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
  ctx.fillRect(x + at, y + at + 0.04 * u, size, size);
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
}

/** Pasture inside a farm: straw and earth on the floor, with a low rail to the rest of the farm. */
export function drawFloors(ctx: CanvasRenderingContext2D, spots: readonly FloorSpot[], u: number, scale: number): void {
  const runs: [number, number, number, number][] = [];
  for (const { x, y, floor, progress, things, fence } of spots) {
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
      if (floor.feeder) drawFeeder(ctx, x, y, u, scale, floor.state === 'plan' ? progress : -1);
      if (floor.state === 'down') crossOut(ctx, x, y, u, scale, progress);
      fence.forEach((on, k) => {
        if (on) runs.push([x + (k === 1 ? u : 0), y + (k === 2 ? u : 0), x + (k === 3 ? 0 : u), y + (k === 0 ? 0 : u)]);
      });
    }
    if (things.length) drawItems(ctx, [], things.slice(), u, scale);
  }
  if (runs.length) drawFence(ctx, runs, FENCES[0], u, scale);
}
