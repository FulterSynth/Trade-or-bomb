import { drawItems, PILE_SIZE } from './art';
import { type Bakery, bedBox, BEDS_A_BUNK, type Fitting, frontCell, type Oven, ovenBox } from './ovens';

// Ovens as the map draws them, seen from above inside a bakery with its roof
// off: a block of stone with a round vault, its mouth on the working side.
// One to be built is an outline with the stones brought so far. Over them, on
// the canvas drawn every frame: the fire in the mouth of one somebody bakes
// at, and the green arrow out of the working side. A farm's threshers stand
// the same way: boxes of boards with a drum turning in them, fed and emptied
// on their working side. So do a mill's millstones: a runner stone turning on
// a wider bedstone, the flour coming down a spout on the working side. Bunks in
// barracks are beds of boards side by side, their pillows at the back.

/** An oven to draw: its bakery's north-west corner in device pixels, and how far builders are with it (0–1) and the stones they brought (their kinds), when it is to be built or taken apart. */
export interface OvenSpot {
  x: number;
  y: number;
  bakery: Bakery;
  oven: Oven;
  progress: number;
  stones: readonly number[];
  /** What it is: an oven if not given. */
  what?: Fitting;
}

/** What each is built of, as its plan shows. */
const PLAN = { faint: 'rgba(125, 121, 113, 0.18)', body: '#a39e94', line: '#7d7971' };
const THRESHER_PLAN = { faint: 'rgba(168, 122, 74, 0.2)', body: '#c0925a', line: '#7a5230' };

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
    if (s.what === 'millstones') {
      const st = stonesOf(s, oven, u);
      block.arc(st.x, st.y, st.r, 0, Math.PI * 2);
    } else block.roundRect(x, y, w, h, round);
    if (oven.state === 'plan') {
      const plan = s.what === 'thresher' || s.what === 'bunk' ? THRESHER_PLAN : PLAN;
      ctx.fillStyle = plan.faint;
      ctx.fill(block);
      if (s.progress > 0) {
        // Going up course by course.
        ctx.save();
        ctx.clip(block);
        ctx.fillStyle = plan.body;
        ctx.fillRect(x, y + h * (1 - s.progress), w, h * s.progress);
        ctx.restore();
      } else {
        // The stones brought lie in the middle, in a pile like those on a warehouse.
        drawItems(ctx, [], s.stones.map((kind, n) => ({ x: x + w / 2, y: y + h / 2, kind, angle: 0, size: PILE_SIZE, pile: n })), u, scale);
      }
      ctx.lineWidth = Math.max(1.2 * scale, 0.04 * u);
      ctx.strokeStyle = plan.line;
      ctx.setLineDash([0.1 * u, 0.07 * u]);
      ctx.stroke(block);
      ctx.setLineDash([]);
      continue;
    }
    if (s.what === 'thresher') drawThresher(ctx, s, oven, u);
    else if (s.what === 'bunk') drawBunk(ctx, s, oven, u);
    else if (s.what === 'millstones') drawMillstones(ctx, s, oven, u);
    else {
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
    }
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

/** The middle of a thresher's drum and how wide it is, in device pixels from the farm's corner. */
function drumOf(s: Pick<OvenSpot, 'x' | 'y' | 'bakery'>, oven: Pick<Oven, 'k' | 'side'>, u: number): { x: number; y: number; r: number } {
  const [bx, by, bw, bh] = ovenBox(s.bakery, oven.k, oven.side);
  const [dx, dy] = DIR[oven.side];
  // A little back from the side it is worked on.
  return { x: s.x + (bx + bw / 2 - dx * bw * 0.12) * u, y: s.y + (by + bh / 2 - dy * bh * 0.12) * u, r: Math.min(bw, bh) * 0.3 * u };
}

/** The bars of a drum, turned by `turn`. */
function drawBars(ctx: CanvasRenderingContext2D, d: { x: number; y: number; r: number }, u: number, turn: number): void {
  ctx.beginPath();
  for (let n = 0; n < 3; n++) {
    const a = turn + (n * Math.PI) / 3;
    ctx.moveTo(d.x - Math.cos(a) * d.r * 0.86, d.y - Math.sin(a) * d.r * 0.86);
    ctx.lineTo(d.x + Math.cos(a) * d.r * 0.86, d.y + Math.sin(a) * d.r * 0.86);
  }
  ctx.lineWidth = Math.max(1, 0.05 * u);
  ctx.strokeStyle = '#6a4526';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(d.x, d.y, d.r * 0.26, 0, Math.PI * 2);
  ctx.fillStyle = '#6b7782';
  ctx.fill();
}

/** A thresher: a box of boards, its round drum, and the chute on its working side. */
function drawThresher(ctx: CanvasRenderingContext2D, s: OvenSpot, oven: Oven, u: number): void {
  const [bx, by, bw, bh] = ovenBox(s.bakery, oven.k, oven.side);
  const [x, y, w, h] = [s.x + bx * u, s.y + by * u, bw * u, bh * u];
  const block = new Path2D();
  block.roundRect(x, y, w, h, 0.05 * u);
  const shade = new Path2D();
  shade.roundRect(x, y + 0.05 * u, w, h, 0.05 * u);
  ctx.fillStyle = '#6a4526';
  ctx.fill(shade);
  ctx.fillStyle = '#c0925a';
  ctx.fill(block);
  ctx.beginPath();
  for (const t of [0.25, 0.5, 0.75]) {
    if (oven.side % 2) ctx.moveTo(x, y + t * h), ctx.lineTo(x + w, y + t * h);
    else ctx.moveTo(x + t * w, y), ctx.lineTo(x + t * w, y + h);
  }
  ctx.lineWidth = Math.max(1, 0.018 * u);
  ctx.strokeStyle = 'rgba(90, 56, 26, 0.45)';
  ctx.stroke();
  ctx.lineWidth = Math.max(1, 0.03 * u);
  ctx.strokeStyle = '#6a4526';
  ctx.stroke(block);
  const d = drumOf(s, oven, u);
  ctx.beginPath();
  ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
  ctx.fillStyle = '#e2c08a';
  ctx.fill();
  ctx.stroke();
  drawBars(ctx, d, u, 0.3);
  // The chute.
  const m = mouthOf(s, oven.k, oven.side, u);
  const [dx, dy] = DIR[oven.side];
  const deep = 0.09 * u;
  const half = 0.19 * u;
  ctx.fillStyle = '#4a2f1a';
  if (dx) ctx.fillRect(dx > 0 ? m.x - deep : m.x, m.y - half, deep, 2 * half);
  else ctx.fillRect(m.x - half, dy > 0 ? m.y - deep : m.y, 2 * half, deep);
}

/** Bunks: a frame of boards for each bed, its mattress, a pillow at the head and a blanket in the army's red over the foot. */
function drawBunk(ctx: CanvasRenderingContext2D, s: OvenSpot, oven: Oven, u: number): void {
  const [dx, dy] = DIR[oven.side];
  const rim = 0.035 * u;
  for (let n = 0; n < BEDS_A_BUNK; n++) {
    const [bx, by, bw, bh] = bedBox(s.bakery, oven.k, oven.side, n);
    const [x, y, w, h] = [s.x + bx * u, s.y + by * u, bw * u, bh * u];
    const box = (px: number, py: number, pw: number, ph: number, r: number, color: string) => {
      ctx.beginPath();
      ctx.roundRect(px, py, pw, ph, r);
      ctx.fillStyle = color;
      ctx.fill();
    };
    box(x, y + 0.04 * u, w, h, 0.04 * u, '#6a4526');
    box(x, y, w, h, 0.04 * u, '#c0925a');
    ctx.lineWidth = Math.max(1, 0.022 * u);
    ctx.strokeStyle = '#6a4526';
    ctx.stroke();
    const [mx, my, mw, mh] = [x + rim, y + rim, w - 2 * rim, h - 2 * rim];
    box(mx, my, mw, mh, 0.025 * u, '#efe6d2');
    /** The part of the mattress from `from` to `to` (0 the head, 1 the foot), `aside` in from its long edges. */
    const part = (from: number, to: number, aside: number, r: number, color: string) => {
      const along = dx ? mw : mh;
      const start = (dx || dy) > 0 ? from * along : (1 - to) * along;
      if (dx) box(mx + start, my + aside, (to - from) * along, mh - 2 * aside, r, color);
      else box(mx + aside, my + start, mw - 2 * aside, (to - from) * along, r, color);
    };
    part(0.42, 1, 0, 0.025 * u, '#96303a');
    part(0.42, 0.52, 0, 0.012 * u, '#c9606a');
    part(0.06, 0.32, 0.03 * u, 0.03 * u, '#ffffff');
  }
}

/** The middle of a mill's bedstone and how wide it is, in device pixels. */
function stonesOf(s: Pick<OvenSpot, 'x' | 'y' | 'bakery'>, oven: Pick<Oven, 'k' | 'side'>, u: number): { x: number; y: number; r: number } {
  const [bx, by, bw, bh] = ovenBox(s.bakery, oven.k, oven.side);
  return { x: s.x + (bx + bw / 2) * u, y: s.y + (by + bh / 2) * u, r: (Math.min(bw, bh) / 2) * u };
}

/** The runner stone, turned by `turn`: its furrows, the eye the grain goes in by, and the peg it is turned by. */
function drawRunner(ctx: CanvasRenderingContext2D, st: { x: number; y: number; r: number }, u: number, turn: number): void {
  const r = st.r * 0.78;
  ctx.beginPath();
  ctx.arc(st.x, st.y, r, 0, Math.PI * 2);
  ctx.fillStyle = '#cbc6ba';
  ctx.fill();
  ctx.lineWidth = Math.max(1, 0.026 * u);
  ctx.strokeStyle = '#6f6b64';
  ctx.stroke();
  ctx.beginPath();
  for (let n = 0; n < FURROWS; n++) {
    const a = turn + (n * 2 * Math.PI) / FURROWS;
    // Aslant, as furrows are cut.
    ctx.moveTo(st.x + Math.cos(a) * r * 0.34, st.y + Math.sin(a) * r * 0.34);
    ctx.lineTo(st.x + Math.cos(a + 0.35) * r * 0.9, st.y + Math.sin(a + 0.35) * r * 0.9);
  }
  ctx.strokeStyle = '#979186';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(st.x, st.y, r * 0.24, 0, Math.PI * 2);
  ctx.fillStyle = '#4a3a2c';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(st.x + Math.cos(turn + 0.6) * r * 0.66, st.y + Math.sin(turn + 0.6) * r * 0.66, r * 0.15, 0, Math.PI * 2);
  ctx.fillStyle = '#a87a4a';
  ctx.fill();
  ctx.strokeStyle = '#6a4526';
  ctx.stroke();
}
const FURROWS = 8;

/** Millstones: the bedstone, the runner on it, and the spout of boards the flour comes down. */
function drawMillstones(ctx: CanvasRenderingContext2D, s: OvenSpot, oven: Oven, u: number): void {
  const st = stonesOf(s, oven, u);
  const [dx, dy] = DIR[oven.side];
  // The spout, from under the stones to a little past them.
  const half = st.r * 0.3;
  const out = st.r + 0.1 * u;
  ctx.beginPath();
  ctx.rect(st.x + Math.min(0, dx * out) - (dx ? 0 : half), st.y + Math.min(0, dy * out) - (dy ? 0 : half), dx ? out : 2 * half, dy ? out : 2 * half);
  ctx.fillStyle = '#c0925a';
  ctx.fill();
  ctx.lineWidth = Math.max(1, 0.03 * u);
  ctx.strokeStyle = '#6a4526';
  ctx.stroke();
  // The bedstone, its south edge in shadow.
  ctx.beginPath();
  ctx.arc(st.x, st.y + 0.05 * u, st.r, 0, Math.PI * 2);
  ctx.fillStyle = '#6b675f';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
  ctx.fillStyle = '#a39e94';
  ctx.fill();
  ctx.strokeStyle = '#6f6b64';
  ctx.stroke();
  drawRunner(ctx, st, u, 0.3);
}

/** How many steps a runner stone turns in before it is where it was, and which it is at after `t` seconds: one turn in three seconds. */
const STONE_STEPS = 48;
export const stoneStep = (k: number, t: number) => Math.floor((t * 16 + k * 7) % STONE_STEPS);

/** Millstones at work: the runner turned to one of its steps, and flour coming down the spout. */
export function drawMilling(ctx: CanvasRenderingContext2D, s: Pick<OvenSpot, 'x' | 'y' | 'bakery'>, oven: Pick<Oven, 'k' | 'side'>, u: number, step: number): void {
  const st = stonesOf(s, oven, u);
  const [dx, dy] = DIR[oven.side];
  const share = step / STONE_STEPS;
  drawRunner(ctx, st, u, 0.3 + share * 2 * Math.PI);
  ctx.beginPath();
  for (let n = 0; n < 6; n++) {
    const along = st.r + (((share * 4 + n / 6) % 1) * 0.13 - 0.01) * u;
    const aside = (((n * 37) % 11) / 11 - 0.45) * st.r * 0.42;
    const [px, py] = [st.x + dx * along - dy * aside, st.y + dy * along + dx * aside];
    ctx.moveTo(px + 0.024 * u, py);
    ctx.arc(px, py, 0.024 * u, 0, Math.PI * 2);
  }
  ctx.fillStyle = '#fbf6e8';
  ctx.fill();
}

/** How many steps the drum of a thresher at work turns in before it looks the same again, and which it is at after `t` seconds. */
const DRUM_STEPS = 12;
export const drumStep = (k: number, t: number) => Math.floor((t * 9 + k * 5) % DRUM_STEPS);

/** A thresher at work: its drum turned to one of its steps, and chaff flying out of the chute. */
export function drawThreshing(ctx: CanvasRenderingContext2D, s: Pick<OvenSpot, 'x' | 'y' | 'bakery'>, oven: Pick<Oven, 'k' | 'side'>, u: number, step: number): void {
  const d = drumOf(s, oven, u);
  ctx.beginPath();
  ctx.arc(d.x, d.y, d.r * 0.92, 0, Math.PI * 2);
  ctx.fillStyle = '#e2c08a';
  ctx.fill();
  const share = step / DRUM_STEPS;
  drawBars(ctx, d, u, (share * Math.PI) / 3);
  const m = mouthOf(s, oven.k, oven.side, u);
  const [dx, dy] = DIR[oven.side];
  ctx.fillStyle = '#f0dc8c';
  ctx.beginPath();
  for (let n = 0; n < 5; n++) {
    const out = ((share + n / 5) % 1) * 0.2 * u;
    const aside = (((n * 37) % 11) / 11 - 0.45) * 0.36 * u;
    const [px, py] = [m.x + dx * out - dy * aside, m.y + dy * out + dx * aside];
    ctx.moveTo(px + 0.022 * u, py);
    ctx.arc(px, py, 0.022 * u, 0, Math.PI * 2);
  }
  ctx.fill();
}

/** How high the fire of the oven on cell `k` burns at `t` (seconds), flickering: 0.7 to 1. */
export const fireBeat = (k: number, t: number) => 0.85 + 0.1 * Math.sin(t * 7 + k) + 0.05 * Math.sin(t * 17);

/** The fire in an oven's mouth, as high as `beat` (see fireBeat). */
export function drawOvenFire(ctx: CanvasRenderingContext2D, s: Pick<OvenSpot, 'x' | 'y' | 'bakery'>, oven: Pick<Oven, 'k' | 'side'>, u: number, beat: number): void {
  const m = mouthOf(s, oven.k, oven.side, u);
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
