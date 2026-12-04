import type { Rgb } from './renderer';

// How things on the map look, seen from straight above: flat shapes in soft
// colours, each building a small block with a darker edge along its south
// side for a touch of depth. Sizes are in cells; drawing takes device pixels.

export const css = ([r, g, b]: Rgb, a = 1) => `rgba(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)}, ${a})`;
/** A colour made darker (k < 1) or lighter towards white (k > 1). */
export const shade = (c: Rgb, k: number): Rgb =>
  (k <= 1 ? c.map((v) => v * k) : c.map((v) => v + (1 - v) * (k - 1))) as Rgb;
/** Relative brightness, 0 black to 1 white. */
export const brightness = ([r, g, b]: Rgb) => 0.299 * r + 0.587 * g + 0.114 * b;

export function roundRect(path: Path2D | CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  path.moveTo(x + r, y);
  path.arcTo(x + w, y, x + w, y + h, r);
  path.arcTo(x + w, y + h, x, y + h, r);
  path.arcTo(x, y + h, x, y, r);
  path.arcTo(x, y, x + w, y, r);
  path.closePath();
}

const PLAZA = '#efe8da';
const PLAZA_EDGE = 'rgba(92, 78, 52, 0.18)';

/**
 * A town hall on its 3 × 3 cells, (x, y) the north-west corner of them, `cell`
 * device pixels per cell: a stone square, the hall in the country's outer
 * colour with a dome in its inner colour, and the country's flag.
 */
export function drawHall(ctx: CanvasRenderingContext2D, x: number, y: number, cell: number, outer: Rgb, inner: Rgb, alpha = 1): void {
  const u = cell; // one cell
  ctx.globalAlpha = alpha;
  // Stone square.
  ctx.beginPath();
  roundRect(ctx, x + 0.06 * u, y + 0.06 * u, 2.88 * u, 2.88 * u, 0.4 * u);
  ctx.fillStyle = PLAZA;
  ctx.fill();
  if (cell >= 4) {
    ctx.lineWidth = Math.max(1, 0.05 * u);
    ctx.strokeStyle = PLAZA_EDGE;
    ctx.stroke();
  }
  // The hall: its south edge first, a shade darker, then the roof.
  const bx = x + 0.38 * u;
  const by = y + 0.32 * u;
  const bw = 2.24 * u;
  const bh = 2.04 * u;
  const edge = 0.16 * u;
  ctx.beginPath();
  roundRect(ctx, bx, by + edge, bw, bh, 0.32 * u);
  ctx.fillStyle = css(shade(outer, 0.62));
  ctx.fill();
  ctx.beginPath();
  roundRect(ctx, bx, by, bw, bh, 0.32 * u);
  ctx.fillStyle = css(outer);
  ctx.fill();
  if (cell >= 5) {
    // A lighter middle of the roof.
    ctx.beginPath();
    roundRect(ctx, bx + 0.22 * u, by + 0.2 * u, bw - 0.44 * u, bh - 0.4 * u, 0.2 * u);
    ctx.fillStyle = css(shade(outer, brightness(outer) > 0.8 ? 0.92 : 1.16));
    ctx.fill();
    // Steps down to the square on the south side.
    ctx.beginPath();
    roundRect(ctx, x + 1.18 * u, by + bh + edge - 0.04 * u, 0.64 * u, 0.3 * u, 0.08 * u);
    ctx.fillStyle = css(shade(outer, 0.5));
    ctx.fill();
  }
  // The dome, ringed in white so it shows whatever the two colours are.
  const dx = x + 1.5 * u;
  const dy = by + bh / 2;
  const r = 0.5 * u;
  ctx.beginPath();
  ctx.arc(dx, dy + 0.07 * u, r, 0, Math.PI * 2);
  ctx.fillStyle = css(shade(inner, 0.6));
  ctx.fill();
  ctx.beginPath();
  ctx.arc(dx, dy, r, 0, Math.PI * 2);
  ctx.fillStyle = css(inner);
  ctx.fill();
  if (cell >= 4) {
    ctx.lineWidth = Math.max(1, 0.08 * u);
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
  }
  if (cell >= 6) {
    // The flag over the north-east corner: a short pole and two stripes.
    const px = bx + bw - 0.3 * u;
    const py = by + 0.12 * u;
    const fw = 0.62 * u;
    const fh = 0.4 * u;
    ctx.beginPath();
    roundRect(ctx, px - 0.03 * u, py - 0.03 * u, fw + 0.06 * u, fh + 0.06 * u, 0.06 * u);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.fillStyle = css(outer);
    ctx.fillRect(px, py, fw, fh / 2);
    ctx.fillStyle = css(inner);
    ctx.fillRect(px, py + fh / 2, fw, fh / 2);
    ctx.beginPath();
    ctx.arc(px, py + fh + 0.05 * u, 0.08 * u, 0, Math.PI * 2);
    ctx.fillStyle = '#3a4652';
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Zone colours: plots close up, and the colour the whole zone takes when far away. */
export const ZONE_STYLE = {
  1: { plot: '#e5f3d6', edge: '#58b25d', far: '#6fc271', name: 'residential' },
  2: { plot: '#dfeaf9', edge: '#3f86de', far: '#5c9be8', name: 'commercial' },
} as const;

/** Roof colours of homes, picked per cell. */
const ROOFS: Rgb[] = [
  [0.85, 0.5, 0.37],
  [0.84, 0.63, 0.37],
  [0.78, 0.5, 0.48],
];

/** A small number from a cell, the same every time. */
export function cellHash(col: number, row: number): number {
  let h = Math.imul(col, 0x27d4eb2d) ^ Math.imul(row, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  return (h ^ (h >>> 13)) >>> 0;
}

/** A cell on screen: its north-west corner in device pixels, and which cell it is. */
export interface CellSpot {
  x: number;
  y: number;
  col: number;
  row: number;
}

/**
 * Plots of one zone kind and, close up, the buildings on some of them:
 * `built` are the plots with a building (homes on residential plots, shops
 * on commercial ones). Far away the zone is a patch of colour.
 */
export function drawZone(ctx: CanvasRenderingContext2D, kind: 1 | 2, plots: CellSpot[], built: CellSpot[], cell: number, scale: number): void {
  if (!plots.length) return;
  const style = ZONE_STYLE[kind];
  if (cell < 6 * scale) {
    const patch = new Path2D();
    for (const c of plots) patch.rect(Math.round(c.x), Math.round(c.y), Math.round(c.x + cell) - Math.round(c.x), Math.round(c.y + cell) - Math.round(c.y));
    ctx.fillStyle = style.far;
    ctx.globalAlpha = 0.8;
    ctx.fill(patch);
    ctx.globalAlpha = 1;
    return;
  }
  // Plots: the edge colour, and the plot's own colour a line width inside it.
  // Two fills draw faster than a stroke; corners are rounded once they show.
  const inset = 0.06 * cell;
  const line = Math.max(scale, 0.05 * cell);
  const round = cell >= 14 * scale;
  const edges = new Path2D();
  const inner = new Path2D();
  for (const c of plots) {
    const x = c.x + inset;
    const y = c.y + inset;
    const w = cell - 2 * inset;
    if (round) {
      roundRect(edges, x, y, w, w, 0.14 * cell);
      roundRect(inner, x + line, y + line, w - 2 * line, w - 2 * line, 0.14 * cell - line);
    } else {
      edges.rect(x, y, w, w);
      inner.rect(x + line, y + line, w - 2 * line, w - 2 * line);
    }
  }
  ctx.fillStyle = style.edge;
  ctx.fill(edges);
  ctx.fillStyle = style.plot;
  ctx.fill(inner);
  if (!built.length) return;
  if (cell < 10 * scale) {
    // Middling distance: one block per building.
    const blocks = new Path2D();
    for (const c of built) blocks.rect(c.x + 0.28 * cell, c.y + 0.28 * cell, 0.44 * cell, 0.44 * cell);
    ctx.fillStyle = kind === 1 ? css(ROOFS[0]) : '#9cbbe0';
    ctx.fill(blocks);
    return;
  }
  if (kind === 1) drawHomes(ctx, built, cell);
  else drawShops(ctx, built, cell);
}

/** Where a level 1 home stands on its cell: a small block, a touch north of the middle. */
const HOME_BOX = { x: 0.23, y: 0.2, w: 0.54, h: 0.5, edge: 0.08 };

/** Level 1 homes: a small block with a plain roof in a warm colour and a ridge along it. */
function drawHomes(ctx: CanvasRenderingContext2D, cells: CellSpot[], cell: number): void {
  const edges = new Path2D();
  const roofs = ROOFS.map(() => new Path2D());
  const ridges = new Path2D();
  const { x: bx, y: by, w, h, edge } = HOME_BOX;
  for (const c of cells) {
    const x = c.x + bx * cell;
    const y = c.y + by * cell;
    edges.rect(x, y + edge * cell, w * cell, h * cell);
    roundRect(roofs[cellHash(c.col, c.row) % ROOFS.length], x, y, w * cell, h * cell, 0.06 * cell);
    ridges.rect(x + 0.06 * cell, y + (h / 2 - 0.02) * cell, (w - 0.12) * cell, 0.04 * cell);
  }
  ctx.fillStyle = 'rgba(70, 52, 40, 0.55)';
  ctx.fill(edges);
  roofs.forEach((roof, i) => {
    ctx.fillStyle = css(ROOFS[i]);
    ctx.fill(roof);
  });
  ctx.fillStyle = 'rgba(80, 40, 25, 0.28)';
  ctx.fill(ridges);
}

function drawShops(ctx: CanvasRenderingContext2D, cells: CellSpot[], cell: number): void {
  const edges = new Path2D();
  const roofs = new Path2D();
  const awnings = new Path2D();
  const units = new Path2D();
  for (const c of cells) {
    const h = cellHash(c.col, c.row);
    const w = (0.66 + ((h >>> 4) % 2) * 0.06) * cell;
    const d = (0.54 + ((h >>> 6) % 2) * 0.06) * cell;
    const x = c.x + (cell - w) / 2;
    const y = c.y + (cell - d) / 2 - 0.05 * cell;
    const edge = 0.08 * cell;
    edges.rect(x, y + edge, w, d);
    roofs.rect(x, y, w, d);
    // Awning along the street side, and a box on the roof.
    awnings.rect(x, y + d - 0.13 * cell, w, 0.13 * cell + edge);
    const ux = x + ((h >>> 8) & 1 ? 0.12 * cell : w - 0.3 * cell);
    units.rect(ux, y + 0.1 * cell, 0.18 * cell, 0.14 * cell);
  }
  ctx.fillStyle = 'rgba(40, 60, 90, 0.5)';
  ctx.fill(edges);
  ctx.fillStyle = '#f5f7fa';
  ctx.fill(roofs);
  ctx.fillStyle = '#3f86de';
  ctx.fill(awnings);
  ctx.fillStyle = '#c9d3de';
  ctx.fill(units);
}

/**
 * Homes being built on residential plots: the frame of the home, filling in
 * as the work goes on, and a bar of how far along it is.
 */
export function drawHomeSites(ctx: CanvasRenderingContext2D, sites: (CellSpot & { progress: number })[], cell: number, scale: number): void {
  if (!sites.length || cell < 6 * scale) return;
  const { x: bx, y: by, w, h } = HOME_BOX;
  ctx.lineWidth = Math.max(scale, 0.05 * cell);
  for (const s of sites) {
    const x = s.x + bx * cell;
    const y = s.y + by * cell;
    // The walls going up, in light timber, and the frame around them.
    ctx.fillStyle = 'rgba(214, 178, 128, 0.85)';
    ctx.fillRect(x, y + h * cell * (1 - s.progress), w * cell, h * cell * s.progress);
    ctx.strokeStyle = '#9a6b45';
    ctx.setLineDash([0.08 * cell, 0.06 * cell]);
    ctx.strokeRect(x, y, w * cell, h * cell);
    ctx.setLineDash([]);
    if (cell < 10 * scale) continue;
    const barY = s.y + 0.8 * cell;
    ctx.fillStyle = 'rgba(40, 50, 60, 0.25)';
    ctx.fillRect(x, barY, w * cell, 0.07 * cell);
    ctx.fillStyle = '#45a85a';
    ctx.fillRect(x, barY, w * cell * s.progress, 0.07 * cell);
  }
}

/**
 * Who is inside: a ring per place in a building, filled in the job's colour
 * of whoever is in. `places` lists, per building, where its rings go (device
 * pixels) and the jobs of those inside.
 */
export function drawPlaces(ctx: CanvasRenderingContext2D, places: { points: [number, number][]; jobs: number[] }[], r: number): void {
  const rings = new Path2D();
  const byJob = JOB_COLORS.map(() => new Path2D());
  for (const { points, jobs } of places) {
    points.forEach(([x, y], k) => {
      const job = jobs[k];
      const path = job === undefined ? rings : byJob[job] ?? byJob[0];
      path.moveTo(x + r, y);
      path.arc(x, y, r, 0, Math.PI * 2);
    });
  }
  ctx.lineWidth = Math.max(1, r * 0.5);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.fill(rings);
  ctx.stroke(rings);
  byJob.forEach((dots, job) => {
    ctx.strokeStyle = '#ffffff';
    ctx.stroke(dots);
    ctx.fillStyle = JOB_COLORS[job];
    ctx.fill(dots);
  });
}

/** The places (ring centres) of a level 1 home on its cell: two, side by side on the roof. */
export const homePlaces = (x: number, y: number, cell: number): [number, number][] => [
  [x + 0.39 * cell, y + 0.45 * cell],
  [x + 0.61 * cell, y + 0.45 * cell],
];

/** The places of a shop on its cell: up to three in a row on the roof. */
export const shopPlaces = (x: number, y: number, cell: number, n: number): [number, number][] =>
  Array.from({ length: Math.min(3, n) }, (_, k) => [x + (0.3 + 0.2 * k) * cell, y + 0.42 * cell] as [number, number]);

/**
 * The places of a town hall, (x, y) the north-west corner of its 3 × 3 cells:
 * four rings for the founders along the bottom of the roof, and room for
 * five more (workers) along the top.
 */
export function hallPlaces(x: number, y: number, cell: number, n: number): [number, number][] {
  const out: [number, number][] = [];
  for (let k = 0; k < 4; k++) out.push([x + (0.75 + 0.5 * k) * cell, y + 2.04 * cell]);
  for (let k = 0; k < Math.min(5, n - 4); k++) out.push([x + (0.72 + 0.34 * k) * cell, y + 0.66 * cell]);
  return out;
}

/** Colours of people by job (unemployed, transport, building, workers); the town hall window uses the same. */
export const JOB_COLORS = ['#3a4652', '#2f7bd6', '#ef8a1f', '#8a5a3c'] as const;

/** A person on screen (device pixels), with what they are doing. */
export interface PersonSpot {
  x: number;
  y: number;
  job: number;
  carry: boolean;
  work: boolean;
  alpha: number;
}

/**
 * People: round figures in their job's colour, ringed in white, with a soft
 * shadow under each, `r` device pixels in radius. Carriers hold a crate,
 * builders at work bob up and down. `time` is in seconds.
 */
export function drawPeople(ctx: CanvasRenderingContext2D, people: PersonSpot[], r: number, time: number, fade = 1): void {
  if (!people.length) return;
  const faint = people.filter((p) => p.alpha < 1);
  const solid = faint.length ? people.filter((p) => p.alpha >= 1) : people;
  ctx.globalAlpha = fade;
  drawFigures(ctx, solid, r, time);
  for (const p of faint) {
    ctx.globalAlpha = fade * p.alpha;
    drawFigures(ctx, [p], r, time);
  }
  ctx.globalAlpha = 1;
}

function drawFigures(ctx: CanvasRenderingContext2D, people: PersonSpot[], r: number, time: number): void {
  const shadows = new Path2D();
  const byJob = JOB_COLORS.map(() => new Path2D());
  const crates = new Path2D();
  const off = 0.35 * r;
  for (const p of people) {
    // Builders hammer away: a quick bob.
    const y = p.work ? p.y - Math.abs(Math.sin(time * 9 + p.x)) * 0.45 * r : p.y;
    shadows.moveTo(p.x + r * 1.15, p.y + off);
    shadows.arc(p.x, p.y + off, r * 1.15, 0, Math.PI * 2);
    const dots = byJob[p.job] ?? byJob[0];
    dots.moveTo(p.x + r, y);
    dots.arc(p.x, y, r, 0, Math.PI * 2);
    if (p.carry) crates.rect(p.x + 0.35 * r, y - 1.35 * r, 1.1 * r, 1.1 * r);
  }
  ctx.fillStyle = 'rgba(30, 36, 44, 0.28)';
  ctx.fill(shadows);
  ctx.lineWidth = Math.max(1, r * 0.42);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
  byJob.forEach((dots, job) => {
    ctx.stroke(dots);
    ctx.fillStyle = JOB_COLORS[job];
    ctx.fill(dots);
  });
  ctx.lineWidth = Math.max(1, r * 0.25);
  ctx.strokeStyle = '#7a5a2e';
  ctx.fillStyle = '#e8b85a';
  ctx.fill(crates);
  ctx.stroke(crates);
}

/** Road colours: the kerb, the road itself, the line down planned road, and the line it is from far away. */
const ROAD_EDGE = '#a39274';
const ROAD_TOP = '#e3d8c0';
const ROAD_FAR = '#9c8b6c';

/** A road cell on screen, with the sides (bits: 1 north, 2 east, 4 south, 8 west) that lead on to road or the hall's square. */
export interface RoadSpot {
  x: number;
  y: number;
  sides: number;
}

/** The shape of road over some cells, `width` across: a middle per cell and an arm to every side that leads on. */
function roadShape(cells: RoadSpot[], cell: number, width: number, rounded: boolean): Path2D {
  const path = new Path2D();
  const h = width / 2;
  for (const { x, y, sides } of cells) {
    const mx = x + cell / 2;
    const my = y + cell / 2;
    if (rounded && !sides) {
      roundRect(path, mx - h, my - h, width, width, h * 0.6);
      continue;
    }
    path.rect(mx - h, my - h, width, width);
    if (sides & 1) path.rect(mx - h, y, width, cell / 2);
    if (sides & 2) path.rect(mx, my - h, cell / 2, width);
    if (sides & 4) path.rect(mx - h, my, width, cell / 2);
    if (sides & 8) path.rect(x, my - h, cell / 2, width);
  }
  return path;
}

/**
 * Roads: built road, and planned road waiting for builders, drawn faint with
 * a dashed line down the middle and filling in as it is built (`progress`).
 * Each cell draws a middle and an arm to every side that leads on, so roads
 * join up as they are laid.
 */
export function drawRoads(ctx: CanvasRenderingContext2D, built: RoadSpot[], planned: (RoadSpot & { progress: number })[], cell: number, scale: number): void {
  const far = cell < 6 * scale;
  if (far) {
    const width = Math.max(1.5 * scale, 0.34 * cell);
    ctx.fillStyle = ROAD_FAR;
    if (built.length) ctx.fill(roadShape(built, cell, width, false));
    if (planned.length) {
      ctx.globalAlpha = 0.4;
      ctx.fill(roadShape(planned, cell, width, false));
      ctx.globalAlpha = 1;
    }
    return;
  }
  if (planned.length) {
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = ROAD_EDGE;
    ctx.fill(roadShape(planned, cell, 0.62 * cell, true));
    ctx.fillStyle = ROAD_TOP;
    ctx.fill(roadShape(planned, cell, 0.5 * cell, true));
    ctx.globalAlpha = 1;
    // A dashed line down the middle: the plan.
    const line = new Path2D();
    for (const { x, y, sides } of planned) {
      const mx = x + cell / 2;
      const my = y + cell / 2;
      const arm = (tx: number, ty: number) => {
        line.moveTo(mx, my);
        line.lineTo(tx, ty);
      };
      arm(mx, my);
      if (sides & 1) arm(mx, y);
      if (sides & 2) arm(x + cell, my);
      if (sides & 4) arm(mx, y + cell);
      if (sides & 8) arm(x, my);
    }
    ctx.lineWidth = Math.max(scale, 0.06 * cell);
    ctx.lineCap = 'round';
    ctx.setLineDash([0.12 * cell, 0.12 * cell]);
    ctx.strokeStyle = 'rgba(122, 102, 70, 0.8)';
    ctx.stroke(line);
    ctx.setLineDash([]);
    ctx.lineCap = 'butt';
  }
  // Road being built shows more solid as the work goes on.
  for (const p of planned) {
    if (p.progress <= 0) continue;
    ctx.globalAlpha = p.progress;
    ctx.fillStyle = ROAD_EDGE;
    ctx.fill(roadShape([p], cell, 0.62 * cell, true));
    ctx.fillStyle = ROAD_TOP;
    ctx.fill(roadShape([p], cell, 0.5 * cell, true));
  }
  ctx.globalAlpha = 1;
  if (!built.length) return;
  ctx.fillStyle = ROAD_EDGE;
  ctx.fill(roadShape(built, cell, 0.62 * cell, true));
  ctx.fillStyle = ROAD_TOP;
  ctx.fill(roadShape(built, cell, 0.5 * cell, true));
}

/**
 * The founding jeep, seen from above: an open-top army off-roader in olive,
 * at (x, y) device pixels facing (dx, dy), `cell` device pixels per cell and
 * `size` cells to its unit, with a figure on each taken seat (seat places in
 * cells; `r` is the radius of people out walking, those sitting are smaller).
 */
export function drawJeep(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dx: number,
  dy: number,
  cell: number,
  size: number,
  seats: { u: number; v: number; taken: boolean }[],
  r: number,
  alpha: number,
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(dy, dx));
  const u = cell * size;
  // Shadow.
  ctx.fillStyle = 'rgba(20, 24, 16, 0.3)';
  ctx.beginPath();
  roundRect(ctx, -0.6 * u, -0.3 * u + 0.1 * u, 1.24 * u, 0.7 * u, 0.12 * u);
  ctx.fill();
  // Wheels, standing out a little at the sides.
  ctx.fillStyle = '#2b2f33';
  for (const [wx, wy] of [
    [0.36, -0.4],
    [0.36, 0.28],
    [-0.42, -0.4],
    [-0.42, 0.28],
  ]) {
    ctx.beginPath();
    roundRect(ctx, (wx - 0.12) * u, wy * u, 0.26 * u, 0.12 * u, 0.04 * u);
    ctx.fill();
  }
  // Spare wheel on the back.
  ctx.beginPath();
  ctx.arc(-0.66 * u, 0, 0.13 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5b6168';
  ctx.beginPath();
  ctx.arc(-0.66 * u, 0, 0.05 * u, 0, Math.PI * 2);
  ctx.fill();
  // Body, with a darker rim.
  ctx.beginPath();
  roundRect(ctx, -0.62 * u, -0.34 * u, 1.24 * u, 0.68 * u, 0.12 * u);
  ctx.fillStyle = '#4f5a2b';
  ctx.fill();
  ctx.beginPath();
  roundRect(ctx, -0.58 * u, -0.3 * u, 1.16 * u, 0.6 * u, 0.1 * u);
  ctx.fillStyle = '#6f7d3c';
  ctx.fill();
  // Bonnet, a shade lighter, with a crease down the middle.
  ctx.beginPath();
  roundRect(ctx, 0.24 * u, -0.27 * u, 0.33 * u, 0.54 * u, 0.07 * u);
  ctx.fillStyle = '#7f8e47';
  ctx.fill();
  ctx.fillStyle = 'rgba(40, 46, 20, 0.35)';
  ctx.fillRect(0.26 * u, -0.012 * u, 0.29 * u, 0.024 * u);
  // Headlights.
  ctx.fillStyle = '#f4e3a1';
  for (const hy of [-0.21, 0.21]) {
    ctx.beginPath();
    ctx.arc(0.6 * u, hy * u, 0.045 * u, 0, Math.PI * 2);
    ctx.fill();
  }
  // Open top: the inside, seats, and the windscreen frame folded down in front.
  ctx.beginPath();
  roundRect(ctx, -0.54 * u, -0.26 * u, 0.74 * u, 0.52 * u, 0.06 * u);
  ctx.fillStyle = '#3d4324';
  ctx.fill();
  ctx.fillStyle = '#2c301b';
  for (const sy of [-0.15, 0.15]) {
    ctx.beginPath();
    roundRect(ctx, 0.04 * u, (sy - 0.09) * u, 0.18 * u, 0.18 * u, 0.04 * u);
    ctx.fill();
  }
  ctx.beginPath();
  roundRect(ctx, -0.46 * u, -0.24 * u, 0.3 * u, 0.48 * u, 0.05 * u);
  ctx.fill();
  ctx.fillStyle = '#c9d1d6';
  ctx.fillRect(0.21 * u, -0.29 * u, 0.04 * u, 0.58 * u);
  // Steering wheel by the driver's seat.
  ctx.strokeStyle = '#1e2114';
  ctx.lineWidth = Math.max(1, 0.03 * u);
  ctx.beginPath();
  ctx.arc(0.19 * u, -0.15 * u, 0.06 * u, 0, Math.PI * 2);
  ctx.stroke();
  // The people on board, sitting down: smaller than when they walk, so all five fit.
  const sit = Math.max(1.5, Math.min(r * 0.8, 0.1 * cell));
  const dots = new Path2D();
  for (const s of seats) {
    if (!s.taken) continue;
    dots.moveTo(s.u * cell + sit, s.v * cell);
    dots.arc(s.u * cell, s.v * cell, sit, 0, Math.PI * 2);
  }
  ctx.lineWidth = Math.max(1, sit * 0.42);
  ctx.strokeStyle = '#ffffff';
  ctx.stroke(dots);
  ctx.fillStyle = JOB_COLORS[0];
  ctx.fill(dots);
  ctx.restore();
}
