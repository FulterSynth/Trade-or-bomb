import { type Bakery, frontCell, type Oven, ovenBox } from './ovens';

// Ovens as the map draws them, seen from above inside a bakery with its roof
// off: a block of stone with a round vault, its mouth on the working side.
// One to be built is an outline with the stones brought so far. Over them, on
// the canvas drawn every frame: the fire in the mouth of one somebody bakes
// at, and the green arrow out of the working side.

/** An oven to draw: its bakery's north-west corner in device pixels, and how far builders are with it (0–1) and the stones they brought, when it is to be built or taken apart. */
export interface OvenSpot {
  x: number;
  y: number;
  bakery: Bakery;
  oven: Oven;
  progress: number;
  stones: number;
}

const DIR = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

/** The middle of an oven's working side in device pixels, and half its width along that side. */
function mouthOf(s: Pick<OvenSpot, 'x' | 'y' | 'bakery'>, k: number, side: number, u: number): { x: number; y: number; half: number } {
  const [bx, by, bw, bh] = ovenBox(s.bakery, k, side);
  const [dx, dy] = DIR[side];
  return { x: s.x + (bx + bw / 2 + (dx * bw) / 2) * u, y: s.y + (by + bh / 2 + (dy * bh) / 2) * u, half: 0.17 * u };
}

/** The mouth's opening: a half round sunk into the working side. */
function mouthPath(m: { x: number; y: number }, side: number, r: number): Path2D {
  const path = new Path2D();
  const out = Math.atan2(DIR[side][1], DIR[side][0]);
  path.arc(m.x, m.y, r, out + Math.PI / 2, out + (3 * Math.PI) / 2);
  path.closePath();
  return path;
}

/** Ovens on the floor of their bakeries, `u` device pixels a cell. */
export function drawOvens(ctx: CanvasRenderingContext2D, spots: readonly OvenSpot[], u: number, scale: number): void {
  const line = Math.max(1, 0.03 * u);
  for (const s of spots) {
    const { oven } = s;
    const [bx, by, bw, bh] = ovenBox(s.bakery, oven.k, oven.side);
    const [x, y, w, h] = [s.x + bx * u, s.y + by * u, bw * u, bh * u];
    const m = mouthOf(s, oven.k, oven.side, u);
    const round = 0.1 * u;
    const block = new Path2D();
    block.roundRect(x, y, w, h, round);
    if (oven.state === 'plan') {
      ctx.fillStyle = 'rgba(125, 121, 113, 0.18)';
      ctx.fill(block);
      if (s.progress > 0) {
        // Going up course by course.
        ctx.save();
        ctx.clip(block);
        ctx.fillStyle = '#a39e94';
        ctx.fillRect(x, y + h * (1 - s.progress), w, h * s.progress);
        ctx.restore();
      } else {
        for (let n = 0; n < s.stones; n++) {
          ctx.beginPath();
          ctx.arc(x + w * (0.35 + 0.3 * n), y + h * 0.5, 0.09 * u, 0, Math.PI * 2);
          ctx.fillStyle = '#9a958c';
          ctx.fill();
          ctx.lineWidth = line;
          ctx.strokeStyle = '#6f6b64';
          ctx.stroke();
        }
      }
      ctx.lineWidth = Math.max(1.2 * scale, 0.04 * u);
      ctx.strokeStyle = '#7d7971';
      ctx.setLineDash([0.1 * u, 0.07 * u]);
      ctx.stroke(block);
      ctx.setLineDash([]);
      continue;
    }
    // Its south edge in shadow, the block, and the vault over it.
    const shade = new Path2D();
    shade.roundRect(x, y + 0.05 * u, w, h, round);
    ctx.fillStyle = '#6b675f';
    ctx.fill(shade);
    ctx.fillStyle = '#a39e94';
    ctx.fill(block);
    ctx.lineWidth = line;
    ctx.strokeStyle = '#6f6b64';
    ctx.stroke(block);
    ctx.beginPath();
    ctx.ellipse(x + w / 2, y + h / 2, w * 0.34, h * 0.34, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#bdb8ad';
    ctx.fill();
    const mouth = mouthPath(m, oven.side, m.half);
    ctx.fillStyle = '#3a2a22';
    ctx.fill(mouth);
    ctx.stroke(mouth);
    if (oven.state === 'down') {
      // To be taken apart: crossed out, less and less of it left.
      ctx.fillStyle = `rgba(239, 226, 200, ${0.35 + 0.5 * s.progress})`;
      ctx.fill(block);
      ctx.beginPath();
      ctx.moveTo(x + 0.12 * u, y + 0.12 * u);
      ctx.lineTo(x + w - 0.12 * u, y + h - 0.12 * u);
      ctx.moveTo(x + w - 0.12 * u, y + 0.12 * u);
      ctx.lineTo(x + 0.12 * u, y + h - 0.12 * u);
      ctx.lineWidth = Math.max(1.5 * scale, 0.05 * u);
      ctx.strokeStyle = '#c0483a';
      ctx.stroke();
    }
  }
}

/** The fire in an oven's mouth, flickering (`t` in seconds). */
export function drawOvenFire(ctx: CanvasRenderingContext2D, s: Pick<OvenSpot, 'x' | 'y' | 'bakery'>, oven: Oven, u: number, t: number): void {
  const m = mouthOf(s, oven.k, oven.side, u);
  const beat = 0.85 + 0.1 * Math.sin(t * 7 + oven.k) + 0.05 * Math.sin(t * 17);
  ctx.fillStyle = '#e8762c';
  ctx.fill(mouthPath(m, oven.side, m.half * 0.85 * beat));
  ctx.fillStyle = '#ffd35c';
  ctx.fill(mouthPath(m, oven.side, m.half * 0.48 * beat));
}

/** The arrow out of an oven's working side, over the cell its baker stands on: green, or red where the oven cannot stand so. */
export function drawOvenArrow(ctx: CanvasRenderingContext2D, s: Pick<OvenSpot, 'x' | 'y' | 'bakery'>, k: number, side: number, u: number, scale: number, valid = true): void {
  const m = mouthOf(s, k, side, u);
  const [dx, dy] = DIR[side];
  // Short where there is no cell in front (a bakery of one cell, or a side that will not do).
  const len = (frontCell(s.bakery, k, side) >= 0 ? 0.78 : 0.5) * u;
  const from = 0.07 * u;
  const head = 0.24 * u;
  const at = (along: number, across: number): [number, number] => [m.x + dx * along - dy * across, m.y + dy * along + dx * across];
  const arrow = new Path2D();
  const points: [number, number][] = [
    [from, 0.065 * u],
    [len - head, 0.065 * u],
    [len - head, 0.19 * u],
    [len, 0],
    [len - head, -0.19 * u],
    [len - head, -0.065 * u],
    [from, -0.065 * u],
  ];
  points.forEach(([along, across], n) => (n ? arrow.lineTo(...at(along, across)) : arrow.moveTo(...at(along, across))));
  arrow.closePath();
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(3 * scale, 0.07 * u);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.stroke(arrow);
  ctx.fillStyle = valid ? '#1f9d43' : '#df4549';
  ctx.fill(arrow);
  ctx.lineJoin = 'miter';
}
