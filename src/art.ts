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
  [0.85, 0.47, 0.37],
  [0.8, 0.6, 0.39],
  [0.68, 0.48, 0.52],
  [0.52, 0.58, 0.66],
];

/** A small number from a cell, the same every time. */
export function cellHash(col: number, row: number): number {
  let h = Math.imul(col, 0x27d4eb2d) ^ Math.imul(row, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  return (h ^ (h >>> 13)) >>> 0;
}

/**
 * Plots of one zone kind (cells given by their north-west corners in device
 * pixels) and, close up, a building on each: homes with pitched roofs on
 * residential plots, shops with a flat roof and an awning on commercial ones.
 */
export function drawZone(ctx: CanvasRenderingContext2D, kind: 1 | 2, cells: { x: number; y: number; col: number; row: number }[], cell: number, scale: number): void {
  if (!cells.length) return;
  const style = ZONE_STYLE[kind];
  if (cell < 6 * scale) {
    // Far away: the zone as a patch of colour.
    const patch = new Path2D();
    for (const c of cells) patch.rect(Math.round(c.x), Math.round(c.y), Math.round(c.x + cell) - Math.round(c.x), Math.round(c.y + cell) - Math.round(c.y));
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
  const plots = new Path2D();
  for (const c of cells) {
    const x = c.x + inset;
    const y = c.y + inset;
    const w = cell - 2 * inset;
    if (round) {
      roundRect(edges, x, y, w, w, 0.14 * cell);
      roundRect(plots, x + line, y + line, w - 2 * line, w - 2 * line, 0.14 * cell - line);
    } else {
      edges.rect(x, y, w, w);
      plots.rect(x + line, y + line, w - 2 * line, w - 2 * line);
    }
  }
  ctx.fillStyle = style.edge;
  ctx.fill(edges);
  ctx.fillStyle = style.plot;
  ctx.fill(plots);
  if (cell < 10 * scale) {
    // Middling distance: one block per plot.
    const blocks = new Path2D();
    for (const c of cells) blocks.rect(c.x + 0.28 * cell, c.y + 0.28 * cell, 0.44 * cell, 0.44 * cell);
    ctx.fillStyle = kind === 1 ? css(ROOFS[0]) : '#9cbbe0';
    ctx.fill(blocks);
    return;
  }
  if (kind === 1) drawHomes(ctx, cells, cell);
  else drawShops(ctx, cells, cell);
}

function drawHomes(ctx: CanvasRenderingContext2D, cells: { x: number; y: number; col: number; row: number }[], cell: number): void {
  const edges = new Path2D();
  const roofs = ROOFS.map(() => ({ light: new Path2D(), dark: new Path2D() }));
  for (const c of cells) {
    const h = cellHash(c.col, c.row);
    const w = (0.5 + ((h >>> 4) % 3) * 0.06) * cell;
    const d = (0.44 + ((h >>> 6) % 3) * 0.05) * cell;
    const across = (h >>> 9) & 1;
    const rw = across ? w : d;
    const rh = across ? d : w;
    const x = c.x + (cell - rw) / 2 + (((h >>> 11) % 3) - 1) * 0.05 * cell;
    const y = c.y + (cell - rh) / 2 - 0.04 * cell + (((h >>> 13) % 3) - 1) * 0.04 * cell;
    const edge = 0.08 * cell;
    edges.rect(x, y + edge, rw, rh);
    const roof = roofs[h % ROOFS.length];
    // A pitched roof: the sunny half and the shaded half either side of the ridge.
    if (across) {
      roof.light.rect(x, y, rw, rh / 2);
      roof.dark.rect(x, y + rh / 2, rw, rh / 2);
    } else {
      roof.light.rect(x, y, rw / 2, rh);
      roof.dark.rect(x + rw / 2, y, rw / 2, rh);
    }
  }
  ctx.fillStyle = 'rgba(70, 52, 40, 0.55)';
  ctx.fill(edges);
  roofs.forEach((roof, i) => {
    ctx.fillStyle = css(shade(ROOFS[i], 1.12));
    ctx.fill(roof.light);
    ctx.fillStyle = css(shade(ROOFS[i], 0.86));
    ctx.fill(roof.dark);
  });
}

function drawShops(ctx: CanvasRenderingContext2D, cells: { x: number; y: number; col: number; row: number }[], cell: number): void {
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

/** Colours of people by job (unemployed, transport, building, workers); the town hall window uses the same. */
export const JOB_COLORS = ['#3a4652', '#2f7bd6', '#ef8a1f', '#8a5a3c'] as const;

/**
 * People: round figures in their job's colour, ringed in white, with a soft
 * shadow under each, `r` device pixels in radius.
 */
export function drawPeople(ctx: CanvasRenderingContext2D, points: { x: number; y: number; job: number }[], r: number): void {
  if (!points.length) return;
  const shadows = new Path2D();
  const byJob = JOB_COLORS.map(() => new Path2D());
  const off = 0.35 * r;
  for (const p of points) {
    shadows.moveTo(p.x + r * 1.15, p.y + off);
    shadows.arc(p.x, p.y + off, r * 1.15, 0, Math.PI * 2);
    const dots = byJob[p.job] ?? byJob[0];
    dots.moveTo(p.x + r, p.y);
    dots.arc(p.x, p.y, r, 0, Math.PI * 2);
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
}

/** Road colours: the kerb, the road itself, and the line it is from far away. */
const ROAD_EDGE = '#a39274';
const ROAD_TOP = '#e3d8c0';
const ROAD_FAR = '#9c8b6c';

/**
 * Roads, cells given by their north-west corners in device pixels and which
 * of their four sides (bits: 1 north, 2 east, 4 south, 8 west) lead on to
 * more road or the town hall's square. Each cell draws a middle and an arm to
 * every side that leads on, so roads join up as they are laid.
 */
export function drawRoads(ctx: CanvasRenderingContext2D, cells: { x: number; y: number; sides: number }[], cell: number, scale: number): void {
  if (!cells.length) return;
  const far = cell < 6 * scale;
  const shape = (width: number): Path2D => {
    const path = new Path2D();
    const h = width / 2;
    for (const { x, y, sides } of cells) {
      const mx = x + cell / 2;
      const my = y + cell / 2;
      if (!far && !sides) {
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
  };
  if (far) {
    ctx.fillStyle = ROAD_FAR;
    ctx.fill(shape(Math.max(1.5 * scale, 0.34 * cell)));
    return;
  }
  ctx.fillStyle = ROAD_EDGE;
  ctx.fill(shape(0.62 * cell));
  ctx.fillStyle = ROAD_TOP;
  ctx.fill(shape(0.5 * cell));
}
