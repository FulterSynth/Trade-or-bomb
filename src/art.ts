import { HALL_TABLE, HOME_BOX, TABLE_RADIUS } from './buildings';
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
/** Floors seen with the roofs off. */
const FLOOR = '#f6ecda';
const SHOP_FLOOR = '#f1f5f9';

/**
 * Steps from the door of a town hall down to its square, for a door on each
 * side (south, east, west, north), in cells from the north-west corner of its
 * 3 × 3 cells: x, y, width, height.
 */
const HALL_STEPS = [
  [1.18, 2.48, 0.64, 0.3],
  [2.58, 1.02, 0.3, 0.64],
  [0.12, 1.02, 0.3, 0.64],
  [1.18, 0.06, 0.64, 0.3],
] as const;
/** The gap in the wall for the door on each side, the same way (on the south side down through the wall's dark side too). */
const HALL_DOORWAYS = [
  [1.25, 2.2, 0.5, 0.3],
  [2.5, 1.09, 0.16, 0.5],
  [0.34, 1.09, 0.16, 0.5],
  [1.25, 0.28, 0.5, 0.16],
] as const;

/**
 * A town hall on its 3 × 3 cells, (x, y) the north-west corner of them, `cell`
 * device pixels per cell: a stone square, the hall in the country's outer
 * colour with a dome in its inner colour, steps down from its door on side
 * `door` (0 south, 1 east, 2 west, 3 north), and the country's flag. With
 * `open` the roof is off: the floor inside, the walls round it, and the table
 * in the middle.
 */
export function drawHall(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  cell: number,
  outer: Rgb,
  inner: Rgb,
  alpha = 1,
  door = 0,
  open = false,
): void {
  const u = cell; // one cell
  open = open && cell >= 8;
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
  ctx.fillStyle = css(open ? shade(outer, 0.8) : outer);
  ctx.fill();
  if (open) {
    // The roof off: a floor inside the walls, the doorway, and the round table.
    const wall = 0.1 * u;
    ctx.beginPath();
    roundRect(ctx, bx + wall, by + wall, bw - 2 * wall, bh - 2 * wall, 0.24 * u);
    const [gx, gy, gw, gh] = HALL_DOORWAYS[door] ?? HALL_DOORWAYS[0];
    ctx.rect(x + gx * u, y + gy * u, gw * u, gh * u);
    ctx.fillStyle = FLOOR;
    ctx.fill();
    const tx = x + (1 + HALL_TABLE[0]) * u;
    const ty = y + (1 + HALL_TABLE[1]) * u;
    ctx.beginPath();
    ctx.arc(tx, ty + 0.05 * u, TABLE_RADIUS * u, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(70, 52, 40, 0.25)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(tx, ty, TABLE_RADIUS * u, 0, Math.PI * 2);
    ctx.fillStyle = css(inner);
    ctx.fill();
    ctx.lineWidth = Math.max(1, 0.06 * u);
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
  } else if (cell >= 5) {
    // A lighter middle of the roof.
    ctx.beginPath();
    roundRect(ctx, bx + 0.22 * u, by + 0.2 * u, bw - 0.44 * u, bh - 0.4 * u, 0.2 * u);
    ctx.fillStyle = css(shade(outer, brightness(outer) > 0.8 ? 0.92 : 1.16));
    ctx.fill();
  }
  if (cell >= 5) {
    // Steps down from the door to the square.
    const [sx, sy, sw, sh] = HALL_STEPS[door] ?? HALL_STEPS[0];
    ctx.beginPath();
    roundRect(ctx, x + sx * u, y + sy * u, sw * u, sh * u, 0.08 * u);
    ctx.fillStyle = css(shade(outer, 0.5));
    ctx.fill();
  }
  if (!open) {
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
export function drawZone(
  ctx: CanvasRenderingContext2D,
  kind: 1 | 2,
  plots: CellSpot[],
  built: CellSpot[],
  cell: number,
  scale: number,
  open = false,
): void {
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
  if (kind === 1) drawHomes(ctx, built, cell, open);
  else drawShops(ctx, built, cell, open);
}

/**
 * Level 1 homes: a small block with a plain roof in a warm colour and a ridge
 * along it. With `open` the roof is off: two beds along the back wall and a
 * doorway in the front one.
 */
function drawHomes(ctx: CanvasRenderingContext2D, cells: CellSpot[], cell: number, open: boolean): void {
  const edges = new Path2D();
  const roofs = ROOFS.map(() => new Path2D());
  const ridges = new Path2D();
  const floors = new Path2D();
  const pillows = new Path2D();
  const { x: bx, y: by, w, h, edge } = HOME_BOX;
  const wall = 0.045 * cell;
  for (const c of cells) {
    const x = c.x + bx * cell;
    const y = c.y + by * cell;
    edges.rect(x, y + edge * cell, w * cell, h * cell);
    if (!open) {
      roundRect(roofs[cellHash(c.col, c.row) % ROOFS.length], x, y, w * cell, h * cell, 0.06 * cell);
      ridges.rect(x + 0.06 * cell, y + (h / 2 - 0.02) * cell, (w - 0.12) * cell, 0.04 * cell);
      continue;
    }
    floors.rect(x + wall, y + wall, w * cell - 2 * wall, h * cell - 2 * wall);
    floors.rect(c.x + 0.43 * cell, y + h * cell - wall - 1, 0.14 * cell, wall + 2);
    // Two beds under blankets in the roof's colour, pillows at the wall.
    const blankets = roofs[cellHash(c.col, c.row) % ROOFS.length];
    for (const left of [0.29, 0.55]) {
      roundRect(blankets, c.x + left * cell, c.y + 0.27 * cell, 0.16 * cell, 0.15 * cell, 0.03 * cell);
      pillows.rect(c.x + (left + 0.02) * cell, c.y + 0.28 * cell, 0.12 * cell, 0.04 * cell);
    }
  }
  ctx.fillStyle = 'rgba(70, 52, 40, 0.55)';
  ctx.fill(edges);
  if (open) {
    // The walls, then the floor inside them.
    const walls = new Path2D();
    for (const c of cells) walls.rect(c.x + bx * cell, c.y + by * cell, w * cell, h * cell);
    ctx.fillStyle = '#9b6f52';
    ctx.fill(walls);
    ctx.fillStyle = FLOOR;
    ctx.fill(floors);
  }
  roofs.forEach((roof, i) => {
    ctx.fillStyle = css(ROOFS[i]);
    ctx.fill(roof);
  });
  if (open) {
    ctx.fillStyle = '#ffffff';
    ctx.fill(pillows);
    return;
  }
  ctx.fillStyle = 'rgba(80, 40, 25, 0.28)';
  ctx.fill(ridges);
}

/**
 * Shops: a flat white roof with a blue awning along the street side. With
 * `open` the roof is off: the counter along the back wall and a doorway in
 * the front one.
 */
function drawShops(ctx: CanvasRenderingContext2D, cells: CellSpot[], cell: number, open: boolean): void {
  const edges = new Path2D();
  const roofs = new Path2D();
  const awnings = new Path2D();
  const units = new Path2D();
  const floors = new Path2D();
  const wall = 0.045 * cell;
  for (const c of cells) {
    const h = cellHash(c.col, c.row);
    const w = (0.66 + ((h >>> 4) % 2) * 0.06) * cell;
    const d = (0.54 + ((h >>> 6) % 2) * 0.06) * cell;
    const x = c.x + (cell - w) / 2;
    const y = c.y + (cell - d) / 2 - 0.05 * cell;
    const edge = 0.08 * cell;
    edges.rect(x, y + edge, w, d);
    roofs.rect(x, y, w, d);
    if (open) {
      floors.rect(x + wall, y + wall, w - 2 * wall, d - 2 * wall);
      floors.rect(c.x + 0.42 * cell, y + d - wall - 1, 0.16 * cell, wall + 2);
      // The awning's front, and the counter along the back wall.
      awnings.rect(x, y + d, w, edge);
      units.rect(x + 0.08 * w, y + wall + 0.03 * cell, 0.84 * w, 0.09 * cell);
      continue;
    }
    // Awning along the street side, and a box on the roof.
    awnings.rect(x, y + d - 0.13 * cell, w, 0.13 * cell + edge);
    const ux = x + ((h >>> 8) & 1 ? 0.12 * cell : w - 0.3 * cell);
    units.rect(ux, y + 0.1 * cell, 0.18 * cell, 0.14 * cell);
  }
  ctx.fillStyle = 'rgba(40, 60, 90, 0.5)';
  ctx.fill(edges);
  ctx.fillStyle = open ? '#8da2b8' : '#f5f7fa';
  ctx.fill(roofs);
  if (open) {
    ctx.fillStyle = SHOP_FLOOR;
    ctx.fill(floors);
  }
  ctx.fillStyle = '#3f86de';
  ctx.fill(awnings);
  ctx.fillStyle = open ? '#2f6fbf' : '#c9d3de';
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
    // Above the site: the builder works in front of it.
    const barY = s.y + 0.09 * cell;
    ctx.fillStyle = 'rgba(40, 50, 60, 0.25)';
    ctx.fillRect(x, barY, w * cell, 0.07 * cell);
    ctx.fillStyle = '#45a85a';
    ctx.fillRect(x, barY, w * cell * s.progress, 0.07 * cell);
  }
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
  /** How big, as a share of the usual (smaller indoors), and how high in their step (0–1) while walking. */
  size: number;
  bob: number;
}

/**
 * People: round figures in their job's colour, ringed in white, with a soft
 * shadow under each, `r` device pixels in radius. They bob along as they
 * walk, carriers hold a crate, builders at work hammer away. `time` is in
 * seconds.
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
  for (const p of people) {
    const s = r * p.size;
    // A hop with every step; builders hammer away with a quicker one.
    const lift = p.work ? Math.abs(Math.sin(time * 9 + p.x)) * 0.45 * s : p.bob * 0.32 * s;
    const y = p.y - lift;
    // The shadow stays on the ground, a touch smaller while they are up.
    const sr = s * (1.15 - 0.12 * (lift / s));
    shadows.moveTo(p.x + sr, p.y + 0.35 * s);
    shadows.arc(p.x, p.y + 0.35 * s, sr, 0, Math.PI * 2);
    const dots = byJob[p.job] ?? byJob[0];
    dots.moveTo(p.x + s, y);
    dots.arc(p.x, y, s, 0, Math.PI * 2);
    if (p.carry) crates.rect(p.x + 0.35 * s, y - 1.35 * s, 1.1 * s, 1.1 * s);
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
