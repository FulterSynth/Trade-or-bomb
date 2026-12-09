import { cellHash, roundRect } from './art';
import { RUINS } from './ruins';

// How a town that died out falls apart (see ruins.ts), drawn over its
// buildings as they stood: dust settles over everything, holes open in the
// roofs and cracks run across them, weeds come up, the roofs fall in (the
// buildings are drawn with them off then), the walls break and rubble lies
// about, until only low broken walls are left in the grass. Every hole,
// crack, stone and tuft has its place from the building's cell, so every
// player sees the same ruins.
//
// The town is drawn on a canvas of its own first; dust and holes go on that
// (so they touch only the buildings and roads, not the land under them),
// then it is laid on the map, and rubble and weeds go over it there.

/** The walls of a building on screen (device pixels), and a number of its own to place things by. */
export interface RuinBox {
  x: number;
  y: number;
  w: number;
  h: number;
  seed: number;
}

/** How thick the dust over the town is at each stage (0 as left, to RUINS). */
const DUST_ALPHA = [0, 0.16, 0.28, 0.38, 0.46, 0.5];
const DUST = 'rgb(134, 118, 94)';
const CRACK = 'rgba(58, 46, 34, 0.6)';
const STONE = '#9d958a';
const STONE_LIGHT = '#c4bdb1';
const STONE_EDGE = '#5f5a53';
const FOUNDATION = 'rgba(104, 88, 66, 0.3)';
const WEEDS = ['#6f9a42', '#7fab4d', '#5d8a39'];
const PLAZA = '#efe8da';

/** A number from 0 to 1 for the k-th thing about a building. */
const unit = (seed: number, k: number) => (cellHash(seed, k * 7919 + 13) & 0xffff) / 0x10000;

/** An uneven roundish shape of `r` round (x, y), its own by `seed`. */
function blob(path: Path2D, x: number, y: number, r: number, seed: number): void {
  const n = 8;
  for (let k = 0; k <= n; k++) {
    const a = ((k % n) / n) * Math.PI * 2;
    const rr = r * (0.65 + 0.5 * unit(seed, k));
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (k === 0) path.moveTo(px, py);
    else path.lineTo(px, py);
  }
  path.closePath();
}

/** A point on the edge of a box, `t` (0–1) of the way round it from its north-west corner. */
function onEdge(b: RuinBox, t: number): [number, number] {
  const round = 2 * (b.w + b.h);
  let d = (((t % 1) + 1) % 1) * round;
  if (d < b.w) return [b.x + d, b.y];
  d -= b.w;
  if (d < b.h) return [b.x + b.w, b.y + d];
  d -= b.h;
  if (d < b.w) return [b.x + b.w - d, b.y + b.h];
  d -= b.w;
  return [b.x, b.y + b.h - d];
}

/** Where the walls of a box broke (stage 4 on), so the rubble lies there too. */
function breaches(b: RuinBox, cell: number): { x: number; y: number; r: number; k: number }[] {
  const out: { x: number; y: number; r: number; k: number }[] = [];
  const n = 2 + Math.floor(unit(b.seed, 50) * 2) + (b.w * b.h > 2 * cell * cell ? 2 : 0);
  for (let k = 0; k < n; k++) {
    const [x, y] = onEdge(b, unit(b.seed, 60 + k));
    out.push({ x, y, r: (0.18 + 0.14 * unit(b.seed, 70 + k)) * cell, k });
  }
  return out;
}

/**
 * Dust over everything drawn on the town's own canvas (only where something
 * is drawn), then cracks and holes in the buildings, as far as the town has
 * fallen apart (`stage`).
 */
export function weather(ctx: CanvasRenderingContext2D, width: number, height: number, boxes: RuinBox[], stage: number, cell: number, scale: number): void {
  if (stage <= 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  ctx.globalAlpha = DUST_ALPHA[Math.min(stage, DUST_ALPHA.length - 1)];
  ctx.fillStyle = DUST;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
  if (stage < 2 || stage >= RUINS || cell < 6 * scale) return;
  // Cracks across the roofs (across the floors once the roofs are gone).
  const cracks = new Path2D();
  for (const b of boxes) {
    const n = stage === 2 ? 1 : 2;
    for (let k = 0; k < n; k++) {
      let x = b.x + b.w * (0.2 + 0.6 * unit(b.seed, 10 + k));
      let y = b.y + b.h * (0.15 + 0.3 * unit(b.seed, 20 + k));
      cracks.moveTo(x, y);
      for (let j = 0; j < 4; j++) {
        x += (unit(b.seed, 30 + 4 * k + j) - 0.5) * 0.22 * cell;
        y += (0.08 + 0.08 * unit(b.seed, 40 + 4 * k + j)) * cell;
        cracks.lineTo(Math.min(b.x + b.w, Math.max(b.x, x)), Math.min(b.y + b.h, y));
      }
    }
  }
  ctx.lineWidth = Math.max(1, 0.025 * cell);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = CRACK;
  ctx.stroke(cracks);
  if (cell < 8 * scale) return;
  // Holes: a few in the roofs at first, more and bigger later, and then whole bites out of the walls.
  const holes = new Path2D();
  for (const b of boxes) {
    const n = stage === 2 ? 1 : 2;
    const r = (stage === 2 ? 0.09 : 0.13) * cell;
    for (let k = 0; k < n; k++) {
      const x = b.x + r + (b.w - 2 * r) * unit(b.seed, 80 + k);
      const y = b.y + r + (b.h - 2 * r) * unit(b.seed, 90 + k);
      if (b.w > 2 * r && b.h > 2 * r) blob(holes, x, y, r * (0.8 + 0.4 * unit(b.seed, 100 + k)), b.seed + k);
    }
    if (stage >= 4) for (const hole of breaches(b, cell)) blob(holes, hole.x, hole.y, hole.r, b.seed + 31 * hole.k);
  }
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = '#000';
  ctx.fill(holes);
  ctx.restore();
}

/** Tufts of weeds: a few blades each. */
function weeds(ctx: CanvasRenderingContext2D, spots: [number, number, number][], cell: number): void {
  const blades = WEEDS.map(() => new Path2D());
  const len = 0.13 * cell;
  for (const [x, y, seed] of spots) {
    for (let j = 0; j < 4; j++) {
      const path = blades[(((seed + j) % blades.length) + blades.length) % blades.length];
      const a = -Math.PI / 2 + (unit(seed, 200 + j) - 0.5) * 1.6;
      const l = len * (0.6 + 0.6 * unit(seed, 210 + j));
      path.moveTo(x + (j - 1.5) * 0.025 * cell, y);
      path.lineTo(x + (j - 1.5) * 0.025 * cell + Math.cos(a) * l, y + Math.sin(a) * l);
    }
  }
  ctx.lineWidth = Math.max(1, 0.03 * cell);
  ctx.lineCap = 'round';
  blades.forEach((path, k) => {
    ctx.strokeStyle = WEEDS[k];
    ctx.stroke(path);
  });
  ctx.lineCap = 'butt';
}

/** Small heaps of broken stone. */
function rubble(ctx: CanvasRenderingContext2D, heaps: { x: number; y: number; r: number; seed: number }[], cell: number): void {
  const shade = new Path2D();
  const stones = new Path2D();
  const lit = new Path2D();
  for (const h of heaps) {
    const n = 3 + Math.floor(unit(h.seed, 300) * 3);
    for (let k = 0; k < n; k++) {
      const a = unit(h.seed, 310 + k) * Math.PI * 2;
      const d = h.r * 0.6 * unit(h.seed, 320 + k);
      const x = h.x + Math.cos(a) * d;
      const y = h.y + Math.sin(a) * d;
      const r = (0.035 + 0.035 * unit(h.seed, 330 + k)) * cell;
      blob(shade, x + 0.02 * cell, y + 0.025 * cell, r, h.seed + k);
      blob(stones, x, y, r, h.seed + k);
      blob(lit, x - 0.25 * r, y - 0.3 * r, r * 0.45, h.seed + k + 5);
    }
  }
  ctx.fillStyle = 'rgba(40, 36, 30, 0.25)';
  ctx.fill(shade);
  ctx.fillStyle = STONE;
  ctx.fill(stones);
  ctx.lineWidth = Math.max(1, 0.012 * cell);
  ctx.strokeStyle = STONE_EDGE;
  ctx.stroke(stones);
  ctx.fillStyle = STONE_LIGHT;
  ctx.fill(lit);
}

/**
 * Over the town laid on the map: rubble where the walls broke, and weeds
 * coming up round the buildings, the more the longer it lies.
 */
export function overgrow(ctx: CanvasRenderingContext2D, boxes: RuinBox[], stage: number, cell: number, scale: number): void {
  if (stage < 2 || stage >= RUINS || cell < 6 * scale) return;
  const heaps: { x: number; y: number; r: number; seed: number }[] = [];
  const tufts: [number, number, number][] = [];
  const many = stage === 2 ? 1 : stage === 3 ? 2 : 4;
  for (const b of boxes) {
    if (stage >= 4) for (const hole of breaches(b, cell)) heaps.push({ x: hole.x, y: hole.y + 0.06 * cell, r: hole.r, seed: b.seed + 17 * hole.k });
    for (let k = 0; k < many; k++) {
      // Round the foot of the walls, mostly along the south side.
      const [x, y] = onEdge(b, 0.45 + 0.5 * unit(b.seed, 400 + k));
      tufts.push([x + (unit(b.seed, 410 + k) - 0.5) * 0.2 * cell, y + 0.08 * cell, b.seed + k]);
    }
  }
  rubble(ctx, heaps, cell);
  weeds(ctx, tufts, cell);
}

/**
 * The last stage, for good: where each building stood, trodden earth inside
 * the stumps of its walls (some stretches still standing, the rest gone),
 * heaps of stone, and grass and weeds all over.
 */
export function remains(ctx: CanvasRenderingContext2D, boxes: RuinBox[], cell: number, scale: number): void {
  if (!boxes.length) return;
  const ground = new Path2D();
  for (const b of boxes) roundRect(ground, b.x, b.y, b.w, b.h, 0.06 * cell);
  ctx.fillStyle = FOUNDATION;
  ctx.fill(ground);
  if (cell < 6 * scale) return;
  // What is left of the walls: stretches of them, the corners most often.
  const walls = new Path2D();
  const step = 0.22 * cell;
  for (const b of boxes) {
    const round = 2 * (b.w + b.h);
    const corners = [0, b.w / round, (b.w + b.h) / round, (2 * b.w + b.h) / round, 1];
    const n = Math.max(4, Math.round(round / step));
    for (let k = 0; k < n; k++) {
      const t0 = k / n;
      const t1 = (k + 1) / n;
      // The corners stand longest.
      const turns = corners.filter((t) => t > t0 && t < t1);
      const atCorner = turns.length > 0 || corners.includes(t0);
      if (!atCorner && unit(b.seed, 500 + k) > 0.42) continue;
      const [x0, y0] = onEdge(b, t0);
      walls.moveTo(x0, y0);
      for (const t of [...turns, t1]) {
        const [x, y] = onEdge(b, t);
        walls.lineTo(x, y);
      }
    }
  }
  const thick = Math.max(2 * scale, 0.09 * cell);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = thick + Math.max(1, 0.03 * cell);
  ctx.strokeStyle = STONE_EDGE;
  ctx.stroke(walls);
  ctx.lineWidth = thick;
  ctx.strokeStyle = STONE;
  ctx.stroke(walls);
  ctx.lineCap = 'butt';
  const heaps: { x: number; y: number; r: number; seed: number }[] = [];
  const tufts: [number, number, number][] = [];
  for (const b of boxes) {
    const n = 1 + Math.floor((b.w * b.h) / (cell * cell)) + Math.floor(unit(b.seed, 600) * 2);
    for (let k = 0; k < n; k++) {
      heaps.push({ x: b.x + b.w * (0.15 + 0.7 * unit(b.seed, 610 + k)), y: b.y + b.h * (0.15 + 0.7 * unit(b.seed, 620 + k)), r: 0.2 * cell, seed: b.seed + 7 * k });
    }
    const m = 4 + 2 * n;
    for (let k = 0; k < m; k++) {
      tufts.push([b.x - 0.1 * cell + (b.w + 0.2 * cell) * unit(b.seed, 630 + k), b.y + (b.h + 0.15 * cell) * unit(b.seed, 640 + k), b.seed + k]);
    }
  }
  rubble(ctx, heaps, cell);
  weeds(ctx, tufts, cell);
}

/** The town hall's stone square, worn and grown over, under its remains. */
export function oldSquare(ctx: CanvasRenderingContext2D, x: number, y: number, cell: number): void {
  ctx.beginPath();
  roundRect(ctx, x + 0.06 * cell, y + 0.06 * cell, 2.88 * cell, 2.88 * cell, 0.4 * cell);
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = PLAZA;
  ctx.fill();
  ctx.globalAlpha = 1;
}
