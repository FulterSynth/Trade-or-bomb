import { drawItems, PILE_SIZE } from './art';
import { drawBed } from './bed-art';
import { STONE_WALLS } from './looks';
import { type Bakery, bedBox, type Fitting, frontCell, type Oven, ovenBox } from './ovens';

// Ovens as the map draws them, seen from above inside a bakery with its roof
// off: a block of stone with a round vault, its mouth on the working side.
// One to be built is an outline with the stones brought so far. Over them, on
// the canvas drawn every frame: the fire in the mouth of one somebody bakes
// at, and the green arrow out of the working side. A farm's threshers stand
// the same way: boxes of boards with a drum turning in them, fed and emptied
// on their working side. So do a mill's millstones: a runner stone turning on
// a wider bedstone, the flour coming down a spout on the working side. A smithy's
// smelters are furnaces of brick with a glowing top, their bellows behind them. Bunks in
// barracks are beds, their pillows at the back (see bed-art.ts).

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
      const plan = s.what === 'thresher' || (s.what === 'bunk' && (oven.material ?? 0) < STONE_WALLS) ? THRESHER_PLAN : PLAN;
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
    else if (s.what === 'bunk') {
      const [cx, cy, cw, ch] = bedBox(s.bakery, oven.k, oven.side);
      drawBed(ctx, s.x + cx * u, s.y + cy * u, cw * u, ch * u, oven.side, oven.material ?? 0, u);
    }
    else if (s.what === 'millstones') drawMillstones(ctx, s, oven, u);
    else if (s.what === 'smelter') drawSmelter(ctx, s, oven, u);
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

/** Where a smelter's furnace stands and its bellows lie: `at` gives a place so far out towards the working side (-1 the back of its ground, 1 the front) and so far to the right of it (-1 to 1). */
function smelterOf(s: Pick<OvenSpot, 'x' | 'y' | 'bakery'>, oven: Pick<Oven, 'k' | 'side'>, u: number) {
  const [bx, by, bw, bh] = ovenBox(s.bakery, oven.k, oven.side);
  const [cx, cy] = [s.x + (bx + bw / 2) * u, s.y + (by + bh / 2) * u];
  const [dx, dy] = DIR[oven.side];
  const deep = ((dx ? bw : bh) / 2) * u;
  const wide = ((dx ? bh : bw) / 2) * u;
  const at = (out: number, aside: number): [number, number] => [cx + dx * out * deep - dy * aside * wide, cy + dy * out * deep + dx * aside * wide];
  return { at, top: { x: at(FURNACE, 0)[0], y: at(FURNACE, 0)[1], r: Math.min(wide, deep) * 0.36 } };
}
/** How far to the front the middle of the furnace is; from FURNACE_BACK to the front it is all furnace, and behind that the bellows. */
const FURNACE = 0.36;
const FURNACE_BACK = -0.22;

function path(points: readonly (readonly [number, number])[]): Path2D {
  const out = new Path2D();
  points.forEach(([x, y], n) => (n ? out.lineTo(x, y) : out.moveTo(x, y)));
  out.closePath();
  return out;
}

/** The bellows behind a furnace, pressed together by `press` (0 full of air, 1 empty): two boards and the leather between them, its folds, the nozzle and the handle. */
function drawBellows(ctx: CanvasRenderingContext2D, at: (out: number, aside: number) => [number, number], u: number, press: number): void {
  const w = 0.78 - 0.36 * press;
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(1, 0.026 * u);
  ctx.strokeStyle = '#4a2412';
  ctx.fillStyle = '#5b5f66';
  const nozzle = path([at(FURNACE_BACK + 0.05, -0.07), at(FURNACE_BACK + 0.05, 0.07), at(-0.42, 0.12), at(-0.42, -0.12)]);
  ctx.fill(nozzle);
  ctx.stroke(nozzle);
  const leather = path([at(-0.36, -0.14), at(-0.36, 0.14), at(-0.62, w * 0.86), at(-0.86, w), at(-0.98, w * 0.8), at(-0.98, -w * 0.8), at(-0.86, -w), at(-0.62, -w * 0.86)]);
  ctx.fillStyle = '#a4552b';
  ctx.fill(leather);
  ctx.stroke(leather);
  const folds = new Path2D();
  for (const side of [-0.62, -0.28, 0.28, 0.62]) {
    folds.moveTo(...at(-0.44, side * 0.2));
    folds.lineTo(...at(-0.94, side * w));
  }
  ctx.strokeStyle = '#6d3318';
  ctx.stroke(folds);
  // The board on top, with its handle.
  const board = path([at(-0.46, -0.07), at(-0.46, 0.07), at(-0.96, 0.17), at(-0.96, -0.17)]);
  ctx.fillStyle = '#d0a062';
  ctx.fill(board);
  ctx.strokeStyle = '#6a4526';
  ctx.stroke(board);
  ctx.lineJoin = 'miter';
}

/** The glow in the top of a furnace, `beat` (0–1) strong: cold it is dark. */
function drawGlow(ctx: CanvasRenderingContext2D, top: { x: number; y: number; r: number }, u: number, beat: number): void {
  const disc = (r: number, fill: string) => {
    ctx.beginPath();
    ctx.arc(top.x, top.y, r, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  };
  disc(top.r, '#2a1c17');
  if (beat > 0) {
    disc(top.r * 0.86, '#d9481c');
    disc(top.r * (0.4 + 0.28 * beat), '#ff9a2e');
    disc(top.r * (0.12 + 0.28 * beat), '#ffe07a');
  }
  ctx.beginPath();
  ctx.arc(top.x, top.y, top.r, 0, Math.PI * 2);
  ctx.lineWidth = Math.max(1, 0.04 * u);
  ctx.strokeStyle = '#6d5a50';
  ctx.stroke();
}

/** A smelter, cold: a furnace of brick open at the top, its mouth on the working side, and the bellows that blow into it from behind. */
function drawSmelter(ctx: CanvasRenderingContext2D, s: OvenSpot, oven: Oven, u: number): void {
  const { at, top } = smelterOf(s, oven, u);
  // Pressed flat at rest, so that they cover that when they fill.
  drawBellows(ctx, at, u, 1);
  const corners = [at(FURNACE_BACK, -0.92), at(FURNACE_BACK, 0.92), at(1, 0.92), at(1, -0.92)];
  const [x0, y0] = [Math.min(...corners.map((c) => c[0])), Math.min(...corners.map((c) => c[1]))];
  const [w, h] = [Math.max(...corners.map((c) => c[0])) - x0, Math.max(...corners.map((c) => c[1])) - y0];
  const block = new Path2D();
  block.roundRect(x0, y0, w, h, 0.06 * u);
  const shade = new Path2D();
  shade.roundRect(x0, y0 + 0.05 * u, w, h, 0.06 * u);
  ctx.fillStyle = '#4b332a';
  ctx.fill(shade);
  ctx.fillStyle = '#9c5b43';
  ctx.fill(block);
  // Its bricks, course by course.
  const bricks = new Path2D();
  const course = 0.085 * u;
  for (let y = y0 + course, n = 0; y < y0 + h - 1; y += course, n++) {
    bricks.moveTo(x0, y);
    bricks.lineTo(x0 + w, y);
    for (let x = x0 + (n % 2 ? 0.08 : 0.16) * u; x < x0 + w - 1; x += 0.16 * u) {
      bricks.moveTo(x, y - course);
      bricks.lineTo(x, y);
    }
  }
  ctx.lineWidth = Math.max(1, 0.014 * u);
  ctx.strokeStyle = 'rgba(72, 38, 26, 0.5)';
  ctx.stroke(bricks);
  ctx.lineWidth = Math.max(1, 0.03 * u);
  ctx.strokeStyle = '#5a3527';
  ctx.stroke(block);
  drawGlow(ctx, top, u, 0);
  const m = mouthOf(s, oven.k, oven.side, u);
  const mouth = mouthPath(m, oven.side, m.half * 0.62);
  ctx.fillStyle = '#2a1c17';
  ctx.fill(mouth);
  ctx.stroke(mouth);
}

/** How many steps a smelter's bellows blow in, and which one it is at after `t` seconds: a breath in two seconds. */
const BLOW_STEPS = 20;
export const blowStep = (k: number, t: number) => Math.floor((t * 10 + k * 7) % BLOW_STEPS);

/** A smelter at work: its bellows going, the fire in it flaring up as they blow. */
export function drawSmelting(ctx: CanvasRenderingContext2D, s: Pick<OvenSpot, 'x' | 'y' | 'bakery'>, oven: Pick<Oven, 'k' | 'side'>, u: number, step: number): void {
  const { at, top } = smelterOf(s, oven, u);
  const press = 0.5 - 0.5 * Math.cos((step / BLOW_STEPS) * 2 * Math.PI);
  drawBellows(ctx, at, u, press);
  drawGlow(ctx, top, u, 0.35 + 0.65 * press);
  const m = mouthOf(s, oven.k, oven.side, u);
  ctx.fillStyle = '#e8562c';
  ctx.fill(mouthPath(m, oven.side, m.half * 0.55));
  ctx.fillStyle = '#ffc24a';
  ctx.fill(mouthPath(m, oven.side, m.half * (0.22 + 0.2 * press)));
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
