import { CAMEL, COW, DONKEY_LOOK, GOAT, HORSE, LLAMA, MUSKOX, REINDEER, SHEEP, YAK_LOOK } from './animals';
import { doorRect, drawThings, roundRect } from './art';
import { doorAlong, workBox } from './buildings';

// Animals and their pens, seen from above as everything on the map is:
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

/** A pen on screen: its north-west corner in device pixels; `progress` while it is being built (0–1), or -1 once it stands. */
export interface PenSpot {
  x: number;
  y: number;
  w: number;
  h: number;
  progress: number;
  /** What it is built of (see looks.ts); 0 the usual logs. */
  material: number;
  door?: number;
  doorPos?: number;
}

const EARTH = '#cdb583';
/** A fence by what it is built of (see looks.ts): its rails, their edges, and its posts; the first where nothing was picked. */
const FENCES = [
  { rail: '#a87a4a', edge: '#6a4526', post: '#8a5f38' },
  { rail: '#a87a4a', edge: '#6a4526', post: '#8a5f38' },
  { rail: '#cc8a50', edge: '#7a4420', post: '#b8733c' },
  { rail: '#b3aa8c', edge: '#5f5847', post: '#9d9479' },
  { rail: '#b3aea6', edge: '#625d57', post: '#98938b' },
  { rail: '#d9bb88', edge: '#7c5d34', post: '#c79f63' },
];

/** Pens: trodden earth with a rail fence round it and a gap where the gate is, open to the sky and empty but for its animals. */
export function drawPens(ctx: CanvasRenderingContext2D, pens: readonly PenSpot[], cell: number, scale: number): void {
  const u = cell;
  for (const p of pens) {
    const b = workBox(p.w, p.h);
    const fence = FENCES[p.material] ?? FENCES[0];
    const x = p.x + b.x * u;
    const y = p.y + b.y * u;
    const w = b.w * u;
    const d = b.h * u;
    if (p.progress >= 0) {
      if (p.progress > 0) {
        ctx.globalAlpha = 0.6;
        ctx.fillStyle = EARTH;
        ctx.fillRect(x, y + d * (1 - p.progress), w, d * p.progress);
        ctx.globalAlpha = 1;
      }
      ctx.lineWidth = Math.max(scale, 0.05 * u);
      ctx.strokeStyle = fence.edge;
      ctx.setLineDash([0.1 * u, 0.07 * u]);
      ctx.strokeRect(x, y, w, d);
      ctx.setLineDash([]);
      if (cell >= 10 * scale && p.progress > 0) {
        ctx.fillStyle = 'rgba(40, 50, 60, 0.25)';
        ctx.fillRect(x, p.y + 0.03 * u, w, 0.07 * u);
        ctx.fillStyle = '#45a85a';
        ctx.fillRect(x, p.y + 0.03 * u, w * p.progress, 0.07 * u);
      }
      continue;
    }
    ctx.fillStyle = EARTH;
    ctx.fillRect(x, y, w, d);
    const side = p.door ?? 2;
    const along = doorAlong(p.w, p.h, side, p.doorPos) * u;
    const [gx, gy, gw, gh] = doorRect(x, y, w, d, side, u, 0, 0, side % 2 ? p.y + along : p.x + along);
    // The fence as it goes round, its gate's gap left out.
    const corners: [number, number][] = [[x, y], [x + w, y], [x + w, y + d], [x, y + d]];
    const runs: [number, number, number, number][] = [];
    for (let k = 0; k < 4; k++) {
      const [ax, ay] = corners[k];
      const [bx, by] = corners[(k + 1) % 4];
      if (k !== side) {
        runs.push([ax, ay, bx, by]);
        continue;
      }
      const from: [number, number] = [k % 2 ? ax : gx, k % 2 ? gy : ay];
      const to: [number, number] = [k % 2 ? ax : gx + gw, k % 2 ? gy + gh : ay];
      const [first, last] = k < 2 ? [from, to] : [to, from];
      runs.push([ax, ay, ...first], [...last, bx, by]);
    }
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
    if (cell < 10 * scale) continue;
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
}
