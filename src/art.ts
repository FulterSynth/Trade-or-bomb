import { bedOf, doorAlong, farmBox, HALL_TABLE, homeBox, type Point, portBox, SAWMILL_BOX, TABLE_RADIUS, workBox } from './buildings';
import { drawMillstone } from './mod-art';
import { hexToRgb } from './colors';
import { BAKED_FISH, BAKED_POTATO, BREAD, FISH, POTATO, FIR_LOG, FIR_SAPLING, FLOUR, isSapling, isStone, isWood, OAK_SAPLING, PALM_LOG, PALM_SAPLING, SANDSTONE, SEED, STONE, STORE_STACK, WHEAT } from './items';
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
  [1.16, 2.8, 0.68, 0.12],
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
 * `door` (0 south, 1 east, 2 west, 3 north), and the country's flag (none
 * on the hall of a country that died out: `flag` false). With `open` the
 * roof is off: the floor inside, the walls round it, and the table in the
 * middle.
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
  flag = true,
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
  // The hall: its shadow, its south wall of two storeys (see facade) with tall windows and the door, then the roof.
  const bx = x + 0.38 * u;
  const by = y + 0.32 * u;
  const bw = 2.24 * u;
  const bh = 2.04 * u;
  const tall = 2 * STOREY * u;
  if (cell >= 4) castShadow(ctx, bx, by, bw, bh, tall, u);
  {
    // Its east wall in shade beside the roof, then the south wall leaning out east below it (see facade).
    const r = 0.32 * u;
    ctx.beginPath();
    ctx.moveTo(bx + bw - r, by);
    ctx.lineTo(bx + bw - r + SKEW * tall, by + tall);
    ctx.lineTo(bx + bw + SKEW * tall, by + r + tall);
    ctx.lineTo(bx + bw + SKEW * tall, by + bh - r + tall);
    ctx.lineTo(bx + bw, by + bh - r);
    ctx.lineTo(bx + bw, by + r);
    ctx.closePath();
    ctx.fillStyle = css(shade(outer, 0.62));
    ctx.fill();
    ctx.save();
    const y0 = by + bh - r;
    ctx.transform(1, 0, SKEW, 1, -SKEW * y0, 0);
    const wall = new Path2D();
    cornerRect(wall, bx, y0, bw, bh + tall - (y0 - by), 0, 0, r, r);
    ctx.fillStyle = css(shade(outer, 0.78));
    ctx.fill(wall);
    if (cell >= 8) {
      ctx.save();
      ctx.clip(wall);
      // Pilasters in white between tall arched windows, a beam between storeys, and the door in the middle when it is on the south side.
      const foot = by + bh + tall;
      const n = 6;
      const step = bw / n;
      for (let k = 0; k <= n; k++) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.fillRect(bx + k * step - 0.025 * u, by + bh - 0.32 * u, 0.05 * u, tall + 0.32 * u);
      }
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.fillRect(bx, foot - STOREY * u - 0.015 * u, bw, 0.03 * u);
      for (let s = 0; s < 2; s++) {
        for (let k = 0; k < n; k++) {
          const cx = bx + (k + 0.5) * step;
          if (door === 0 && s === 0 && (k === n / 2 - 1 || k === n / 2)) continue;
          const wy = foot - (s + 1) * STOREY * u + 0.04 * u;
          const ww = 0.11 * u;
          const wh = STOREY * u - 0.08 * u;
          // Upright, where the leaning wall has it.
          ctx.save();
          ctx.transform(1, 0, -SKEW, 1, SKEW * (wy + wh / 2), 0);
          ctx.beginPath();
          ctx.moveTo(cx - ww / 2, wy + wh);
          ctx.lineTo(cx - ww / 2, wy + ww / 2);
          ctx.arc(cx, wy + ww / 2, ww / 2, Math.PI, 0);
          ctx.lineTo(cx + ww / 2, wy + wh);
          ctx.closePath();
          ctx.fillStyle = '#ffffff';
          ctx.lineWidth = Math.max(1, 0.03 * u);
          ctx.strokeStyle = '#ffffff';
          ctx.stroke();
          ctx.fillStyle = '#34495a';
          ctx.fill();
          ctx.restore();
        }
      }
      const eaves = ctx.createLinearGradient(0, by + bh, 0, by + bh + 0.08 * u);
      eaves.addColorStop(0, 'rgba(20, 10, 0, 0.4)');
      eaves.addColorStop(1, 'rgba(20, 10, 0, 0)');
      ctx.fillStyle = eaves;
      ctx.fillRect(bx, by + bh / 2, bw, bh / 2 + 0.08 * u);
      ctx.restore();
      if (door === 0) {
        // Double doors under an arch.
        const dw = 0.34 * u;
        const dh = 0.3 * u;
        const cx = bx + bw / 2;
        ctx.save();
        ctx.transform(1, 0, -SKEW, 1, SKEW * (foot - dh / 2), 0);
        ctx.beginPath();
        ctx.moveTo(cx - dw / 2, foot);
        ctx.lineTo(cx - dw / 2, foot - dh + dw / 2);
        ctx.arc(cx, foot - dh + dw / 2, dw / 2, Math.PI, 0);
        ctx.lineTo(cx + dw / 2, foot);
        ctx.closePath();
        ctx.lineWidth = Math.max(1, 0.04 * u);
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        ctx.fillStyle = '#5a3a22';
        ctx.fill();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.fillRect(cx - Math.max(0.5, 0.008 * u), foot - dh + dw / 2, Math.max(1, 0.016 * u), dh - dw / 2);
        ctx.restore();
      }
    }
    ctx.restore();
  }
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
    // Before a south door they lie where the leaning wall's foot is.
    const lean = door === 0 ? SKEW * (2 * STOREY + 0.32) * u : 0;
    ctx.beginPath();
    roundRect(ctx, x + sx * u + lean, y + sy * u, sw * u, sh * u, 0.08 * u);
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
  if (cell >= 6 && flag) {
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

/** Sides of a cell where its zone ends (bits: 1 north, 2 east, 4 south, 8 west), and inner corners where it goes round a cell that is not in it (16 north-east, 32 south-east, 64 south-west, 128 north-west). */
export const EDGE_N = 1;
export const EDGE_E = 2;
export const EDGE_S = 4;
export const EDGE_W = 8;
export const CORNER_NE = 16;
export const CORNER_SE = 32;
export const CORNER_SW = 64;
export const CORNER_NW = 128;

/** A cell of a zone on screen, with the sides and corners where the zone ends (see EDGE_N). */
export interface RegionSpot extends CellSpot {
  edges: number;
}

/** A rectangle with its own radius at each corner (north-west, north-east, south-east, south-west). */
function cornerRect(path: Path2D, x: number, y: number, w: number, h: number, nw: number, ne: number, se: number, sw: number): void {
  path.moveTo(x + nw, y);
  path.lineTo(x + w - ne, y);
  if (ne > 0) path.arcTo(x + w, y, x + w, y + ne, ne);
  path.lineTo(x + w, y + h - se);
  if (se > 0) path.arcTo(x + w, y + h, x + w - se, y + h, se);
  path.lineTo(x + sw, y + h);
  if (sw > 0) path.arcTo(x, y + h, x, y + h - sw, sw);
  path.lineTo(x, y + nw);
  if (nw > 0) path.arcTo(x, y, x + nw, y, nw);
  path.closePath();
}

/**
 * Patches of a zone as whole areas: the zone's colour over all their cells,
 * with one edge line round the outside of each patch (and its outer corners
 * rounded once they show), not round every cell. Far away a patch of colour.
 * `fill` under 1: the zone's colour only that strong over the cells, so
 * whatever is under it shows through (trees too), inside a solid edge.
 */
function drawRegion(ctx: CanvasRenderingContext2D, cells: RegionSpot[], cell: number, scale: number, style: { plot: string; edge: string; far: string }, far: number, fill = 1): void {
  if (!cells.length) return;
  if (cell < 6 * scale) {
    const patch = new Path2D();
    for (const c of cells) patch.rect(Math.round(c.x), Math.round(c.y), Math.round(c.x + cell) - Math.round(c.x), Math.round(c.y + cell) - Math.round(c.y));
    ctx.fillStyle = style.far;
    ctx.globalAlpha = far;
    ctx.fill(patch);
    ctx.globalAlpha = 1;
    return;
  }
  // Solid: the edge colour over the whole patch, then the zone's own colour a
  // line width in from its outer sides: two fills, faster than strokes.
  // See-through: the zone's colour inside, and the edge as a ring (each
  // cell's outline less its inside). Inner corners get a square of edge
  // colour so the line goes on round them.
  const line = Math.max(1.2 * scale, 0.06 * cell);
  const r = cell >= 14 * scale ? 0.16 * cell : 0;
  const clear = fill < 1;
  const edges = new Path2D();
  const inner = new Path2D();
  const corners = new Path2D();
  for (const c of cells) {
    const x0 = Math.round(c.x);
    const y0 = Math.round(c.y);
    const x1 = Math.round(c.x + cell);
    const y1 = Math.round(c.y + cell);
    const e = c.edges;
    const n = e & EDGE_N;
    const east = e & EDGE_E;
    const s = e & EDGE_S;
    const w = e & EDGE_W;
    const round = (a: number, b: number, k: number) => (a && b ? k : 0);
    cornerRect(edges, x0, y0, x1 - x0, y1 - y0, round(n, w, r), round(n, east, r), round(s, east, r), round(s, w, r));
    const ix0 = x0 + (w ? line : 0);
    const iy0 = y0 + (n ? line : 0);
    const ix1 = x1 - (east ? line : 0);
    const iy1 = y1 - (s ? line : 0);
    const ir = Math.max(0, r - line);
    if (ix1 > ix0 && iy1 > iy0) {
      cornerRect(inner, ix0, iy0, ix1 - ix0, iy1 - iy0, round(n, w, ir), round(n, east, ir), round(s, east, ir), round(s, w, ir));
      if (clear) cornerRect(edges, ix0, iy0, ix1 - ix0, iy1 - iy0, round(n, w, ir), round(n, east, ir), round(s, east, ir), round(s, w, ir));
    }
    if (e & CORNER_NE) corners.rect(x1 - line, y0, line, line);
    if (e & CORNER_SE) corners.rect(x1 - line, y1 - line, line, line);
    if (e & CORNER_SW) corners.rect(x0, y1 - line, line, line);
    if (e & CORNER_NW) corners.rect(x0, y0, line, line);
  }
  if (clear) {
    ctx.globalAlpha = fill;
    ctx.fillStyle = style.plot;
    ctx.fill(inner);
    ctx.globalAlpha = 1;
    ctx.fillStyle = style.edge;
    ctx.fill(edges, 'evenodd');
  } else {
    ctx.fillStyle = style.edge;
    ctx.fill(edges);
    ctx.fillStyle = style.plot;
    ctx.fill(inner);
  }
  ctx.fillStyle = style.edge;
  ctx.fill(corners);
}

/**
 * Plots of one zone kind, as whole areas with one edge round each, and,
 * close up, the shops on commercial plots (`built`; homes are drawn on their
 * own). Far away the zone is a patch of colour. The shops of a town that
 * died out stand without plots (its zones went with it).
 */
export function drawZone(
  ctx: CanvasRenderingContext2D,
  kind: 1 | 2,
  plots: RegionSpot[],
  built: CellSpot[],
  cell: number,
  scale: number,
  open = false,
): void {
  if (!plots.length && !built.length) return;
  // Homes' ground is only a zone: see-through, the land shows under it; its edge stays solid.
  if (plots.length) drawRegion(ctx, plots, cell, scale, ZONE_STYLE[kind], kind === 1 ? 0.4 : 0.8, kind === 1 ? 0.4 : 1);
  if (cell < 6 * scale || !built.length || kind !== 2) return;
  if (cell < 10 * scale) {
    // Middling distance: one block per shop.
    const blocks = new Path2D();
    for (const c of built) blocks.rect(c.x + 0.28 * cell, c.y + 0.28 * cell, 0.44 * cell, 0.44 * cell);
    ctx.fillStyle = '#9cbbe0';
    ctx.fill(blocks);
    return;
  }
  drawShops(ctx, built, cell, open);
}

/**
 * Shops: a flat white roof with a blue awning along the street side. With
 * `open` the roof is off: the counter along the back wall and a doorway in
 * the front one.
 */
function drawShops(ctx: CanvasRenderingContext2D, cells: CellSpot[], cell: number, open: boolean): void {
  const fronts: [number, number, number, number][] = [];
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
    fronts.push([x, y, w, d]);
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
  // Each shop's shadow and its shopfront (see facade), the door in the middle.
  for (const [x, y, w, d] of fronts) castShadow(ctx, x, y, w, d, STOREY * cell, cell);
  for (const [x, y, w, d] of fronts) facade(ctx, x, y, w, d, 1, SHOP_FACE, cell, cell < 10, x + w / 2, 0.12);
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

/** A shopfront: white plaster, wide windows of blue glass. */
const SHOP_FACE: Face = { wall: '#e9edf2', courses: 'plain', line: 'rgba(40, 60, 90, 0.3)', glass: '#5b88b8', frame: '#ffffff', door: '#2f5f99' };

/**
 * How a home is built: the way of its land for homes from before homes took
 * logs (grass, desert: sandstone, tundra: ice), or of the wood its logs were
 * (oak, fir, palm).
 */
export const GRASS = 1;
export const DESERT = 2;
export const TUNDRA = 3;
export const OAK = 4;
export const FIR = 5;
export const PALM = 6;
/** A home built of stone (see looks.ts): a cottage of grey stone under a slate roof. */
export const STONE_HOME = 7;

/** A home on screen: its north-west corner in device pixels, its size in cells, the land under it, its wood (0 none, 1 oak, 2 fir, 3 palm), and a number to vary its look. */
export interface HomeSpot {
  x: number;
  y: number;
  w: number;
  h: number;
  biome: number;
  wood?: number;
  /** What it was built of (see looks.ts): stone and sandstone have looks of their own, logs go by `wood`. */
  material?: number;
  /** The side its door is on (0 north, 1 east, 2 south, 3 west): wherever its builders put it (see homeDoor in zones.ts). South if not given. */
  door?: number;
  seed: number;
}

/** How each kind of home looks: roofs, its dark south side, and with the roof off its walls, floor and blankets. */
const HOME_STYLES = {
  [GRASS]: { far: '#d9a957', edge: '#7a5236', wall: '#8f6446', floor: '#f3e3c3', blankets: ['#d9805e', '#d6a15e', '#c97f78'], door: '#4a3020' },
  [DESERT]: { far: '#e2b77d', edge: '#a86f3e', wall: '#cf9a5f', floor: '#f6e6c8', blankets: ['#c0563b', '#2f7f8a', '#d08a2e'], door: '#6b4423' },
  [TUNDRA]: { far: '#e4f3fb', edge: '#8fb4cc', wall: '#b9dcef', floor: '#f4fafd', blankets: ['#b49a82', '#9c8572', '#c7b39d'], door: '#4f7389' },
  [OAK]: { far: '#d9a957', edge: '#5a3720', wall: '#6f4528', floor: '#efdcb9', blankets: ['#c8553d', '#d6a15e', '#7f9a4a'], door: '#3a2414' },
  [FIR]: { far: '#a2603a', edge: '#6e4428', wall: '#b77d4b', floor: '#f4e5c8', blankets: ['#5d8fb5', '#c45c4a', '#8aa65a'], door: '#4a2c18' },
  [PALM]: { far: '#a9b862', edge: '#8a7552', wall: '#c4aa7a', floor: '#f6ebd2', blankets: ['#e07a3a', '#2f9aa0', '#e0b23a'], door: '#5c4630' },
  [STONE_HOME]: { far: '#76838f', edge: '#58554f', wall: '#8b8780', floor: '#ece6da', blankets: ['#5d7fb0', '#b5574a', '#6f9a5a'], door: '#3e3a36' },
} as const;

/** The south wall of each kind of home under its roof (see facade): wattle and daub, logs, canes, stone, sandstone, ice. */
const HOME_FACES: Record<number, Face> = {
  [GRASS]: { wall: '#e9d8b4', courses: 'plaster', line: '#8f6446', glass: '#3d4f5e', frame: '#8f6446', door: '#4a3020' },
  [DESERT]: { wall: '#ddb07a', courses: 'plain', line: 'rgba(150, 100, 50, 0.3)', glass: '#3a2c22', frame: '#c48a52', door: '#6b4423', arch: true },
  [TUNDRA]: { wall: '#cfe6f3', courses: 'ice', line: 'rgba(120, 165, 195, 0.7)', glass: '#7fb3d0', frame: '#eef8fd', door: '#4f7389' },
  [OAK]: { wall: '#7a4c2c', courses: 'logs', line: 'rgba(30, 15, 5, 0.45)', glass: '#2f3b45', frame: '#d9b98a', door: '#3a2414' },
  [FIR]: { wall: '#b98050', courses: 'logs', line: 'rgba(70, 35, 15, 0.45)', glass: '#33424f', frame: '#f2e6d2', door: '#4a2c18' },
  [PALM]: { wall: '#cdb487', courses: 'boards', line: 'rgba(110, 85, 45, 0.45)', glass: '#3a3226', frame: '#8a7552', door: '#5c4630' },
  [STONE_HOME]: { wall: '#a8a39a', courses: 'blocks', line: 'rgba(50, 45, 40, 0.35)', glass: '#33414d', frame: '#dfe5ea', door: '#3e3a36' },
};
/** Storeys of a home: two on the big ones of four. */
const homeStoreys = (h: HomeSpot) => (h.w * h.h >= 4 ? 2 : 1);

/** Which way a home is built (see GRASS … PALM). */
export const homeLook = (h: Pick<HomeSpot, 'wood' | 'material' | 'biome'>) =>
  h.wood && h.wood >= 1 && h.wood <= 3
    ? OAK + h.wood - 1
    : h.material === 4
      ? STONE_HOME
      : h.material === 5 || h.biome === DESERT
        ? DESERT
        : h.biome === TUNDRA
          ? TUNDRA
          : GRASS;
const LOOK_ORDER = [GRASS, DESERT, TUNDRA, OAK, FIR, PALM, STONE_HOME] as const;
const styleOf = (look: number) => HOME_STYLES[(LOOK_ORDER as readonly number[]).includes(look) ? (look as (typeof LOOK_ORDER)[number]) : GRASS];

/**
 * Homes. Those from before homes took logs are built the way of their land:
 * thatched huts on grass (round ones of one cell, longhouses with a hipped
 * roof), houses of sandstone with a flat roof in the desert, and ice in the
 * tundra (an igloo, or a bungalow of ice blocks). Those built of logs show
 * their wood: oak huts of dark logs under straw, fir log cabins with a
 * shingled gable roof (snowed over in the tundra), and palm huts thatched
 * with fronds. With `open` the roof is off: a bed for everyone who lives
 * there.
 */
export function drawHomes(ctx: CanvasRenderingContext2D, homes: HomeSpot[], cell: number, scale: number, open: boolean): void {
  if (!homes.length) return;
  const u = cell;
  if (cell < 10 * scale) {
    // Middling distance: one block per home in the colour of its roof.
    for (const look of LOOK_ORDER) {
      const blocks = new Path2D();
      // Fir roofs are under snow in the tundra.
      const snowy = new Path2D();
      const walls = new Path2D();
      for (const h of homes) {
        if (homeLook(h) !== look) continue;
        const b = homeBox(h.w, h.h);
        (look === FIR && h.biome === TUNDRA ? snowy : blocks).rect(h.x + b.x * u, h.y + b.y * u, b.w * u, b.h * u);
        walls.rect(h.x + b.x * u, h.y + (b.y + b.h) * u, b.w * u, homeStoreys(h) * STOREY * u);
      }
      ctx.fillStyle = styleOf(look).edge;
      ctx.fill(walls);
      ctx.fillStyle = styleOf(look).far;
      ctx.fill(blocks);
      if (look === FIR) {
        ctx.fillStyle = '#e8f1f6';
        ctx.fill(snowy);
      }
    }
    return;
  }
  // Every home's shadow first, then its south wall with its windows and door (see facade), then each kind's roof (or its insides).
  for (const h of homes) {
    const look = homeLook(h);
    const b = homeBox(h.w, h.h);
    const ball = round(h, look);
    const s = ball ? Math.min(b.w, b.h) : 0;
    const [x, y, w, d] = ball ? [h.x + (b.x + (b.w - s) / 2) * u, h.y + (b.y + (b.h - s) / 2) * u, s * u, s * u] : [h.x + b.x * u, h.y + b.y * u, b.w * u, b.h * u];
    castShadow(ctx, x, y, w, d, homeStoreys(h) * STOREY * u, u, ball);
  }
  for (const h of homes) {
    const look = homeLook(h);
    const b = homeBox(h.w, h.h);
    const side = h.door ?? 2;
    if (round(h, look)) {
      const s = Math.min(b.w, b.h);
      const x = h.x + (b.x + (b.w - s) / 2) * u;
      // An igloo is low, a round hut a storey.
      facade(ctx, x, h.y + (b.y + (b.h + s) / 2 - s) * u, s * u, s * u, look === TUNDRA ? 0.6 : 1, HOME_FACES[look], u, false, side === 2 && look !== TUNDRA ? x + (s * u) / 2 : null, 0.11, true);
    } else {
      const x = h.x + b.x * u;
      facade(ctx, x, h.y + b.y * u, b.w * u, b.h * u, homeStoreys(h), HOME_FACES[look] ?? HOME_FACES[GRASS], u, false, side === 2 && look !== TUNDRA ? x + (b.w * u) / 2 : null);
    }
  }
  for (const look of LOOK_ORDER) {
    const mine = homes.filter((h) => homeLook(h) === look);
    if (!mine.length) continue;
    if (open) drawRooms(ctx, mine, u, look);
    else if (look === GRASS) drawHuts(ctx, mine, u, GRASS);
    else if (look === DESERT) drawSandstone(ctx, mine, u);
    else if (look === TUNDRA) drawIce(ctx, mine, u);
    else if (look === STONE_HOME) drawStoneHouses(ctx, mine, u);
    else if (look === OAK) drawHuts(ctx, mine, u, OAK);
    else if (look === FIR) {
      drawCabins(ctx, mine.filter((h) => h.biome !== TUNDRA), u, false);
      drawCabins(ctx, mine.filter((h) => h.biome === TUNDRA), u, true);
    } else drawPalmHuts(ctx, mine, u);
  }
  // Doors on the sides the view does not show: a gap under the eaves and a path out (an igloo's tunnel points its way, see drawIce).
  for (const h of homes) {
    const side = h.door ?? 2;
    const look = homeLook(h);
    if (side === 2 || look === TUNDRA) continue;
    const b = homeBox(h.w, h.h);
    const x = h.x + b.x * u;
    const y = h.y + b.y * u;
    const [w, d] = [b.w * u, b.h * u];
    const tall = homeStoreys(h) * STOREY * u;
    const ball = round(h, look);
    const s = Math.min(b.w, b.h) * u;
    const [rx, ry, rw, rd] = ball ? [x + (w - s) / 2, y + (d - s) / 2, s, s] : [x, y, w, d];
    sideEntrance(ctx, rx, ry, rw, rd, tall, side, side === 0 ? rx + rw / 2 : h.y + Math.max(b.y + 0.2, Math.min(b.y + b.h - 0.2, h.h / 2)) * u, u, HOME_FACES[look] ?? HOME_FACES[GRASS], side === 0 ? (ball ? (d - s) / 2 + b.y * u : b.y * u) : (ball ? (w - s) / 2 + b.x * u : b.x * u));
  }
}

/** One-cell huts, igloos and palm huts are round. */
const round = (h: HomeSpot, look: number) => h.w === 1 && h.h === 1 && look !== DESERT && look !== FIR && look !== STONE_HOME;
/** How round the corners of a home's walls are (cells): sharp for sandstone and log cabins. */
const corner = (look: number) => (look === DESERT || look === STONE_HOME ? 0.04 : look === FIR ? 0.03 : 0.14);

/** Thatched huts: a round one with a cone of straw, or a longhouse with a hipped roof, its sunny north side lighter (an oak hut's straw over dark log walls). */
function drawHuts(ctx: CanvasRenderingContext2D, homes: HomeSpot[], u: number, look: number): void {
  const rims = new Path2D();
  const facets = [new Path2D(), new Path2D(), new Path2D(), new Path2D()];
  const lines = new Path2D();
  const tips = new Path2D();
  for (const h of homes) {
    const b = homeBox(h.w, h.h);
    const x = h.x + b.x * u;
    const y = h.y + b.y * u;
    const w = b.w * u;
    const d = b.h * u;
    const cx = x + w / 2;
    if (round(h, look)) {
      const cy = y + d / 2;
      const r = Math.min(w, d) / 2;
      rims.moveTo(cx + r, cy);
      rims.arc(cx, cy, r, 0, Math.PI * 2);
      // The cone: lit to the north-west, in shade to the south-east, straw running down from the top.
      const k = r - 0.035 * u;
      facets[0].moveTo(cx, cy);
      facets[0].arc(cx, cy, k, Math.PI * 0.75, Math.PI * 1.75);
      facets[0].closePath();
      facets[2].moveTo(cx, cy);
      facets[2].arc(cx, cy, k, -Math.PI * 0.25, Math.PI * 0.75);
      facets[2].closePath();
      for (let a = 0; a < 8; a++) {
        const t = (a / 8) * Math.PI * 2 + 0.2;
        lines.moveTo(cx + Math.cos(t) * 0.07 * u, cy + Math.sin(t) * 0.07 * u);
        lines.lineTo(cx + Math.cos(t) * k * 0.92, cy + Math.sin(t) * k * 0.92);
      }
      tips.moveTo(cx + 0.06 * u, cy);
      tips.arc(cx, cy, 0.06 * u, 0, Math.PI * 2);
      continue;
    }
    roundRect(rims, x, y, w, d, 0.14 * u);
    const i = 0.035 * u;
    hipRoof(facets, lines, x + i, y + i, w - 2 * i, d - 2 * i);
  }
  ctx.fillStyle = '#b4843c';
  ctx.fill(rims);
  ['#efca7b', '#dfb465', '#cf9f50', '#e6bd6e'].forEach((color, k) => {
    ctx.fillStyle = color;
    ctx.fill(facets[k]);
  });
  ctx.lineWidth = Math.max(1, 0.03 * u);
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(150, 105, 40, 0.55)';
  ctx.stroke(lines);
  ctx.lineCap = 'butt';
  ctx.fillStyle = '#9c6f2c';
  ctx.fill(tips);
}

/**
 * Fir log cabins: a gable roof of shingles along the longer side, its north
 * (or west) slope lit and the other in shade, courses of shingles along the
 * ridge, a stone chimney at one end, and log ends at the corners; snowed
 * over in the tundra.
 */
function drawCabins(ctx: CanvasRenderingContext2D, homes: HomeSpot[], u: number, snowy: boolean): void {
  if (!homes.length) return;
  const lit = new Path2D();
  const shade = new Path2D();
  const courses = new Path2D();
  const ridges = new Path2D();
  const chimneys = new Path2D();
  const chimneyTops = new Path2D();
  const ends = new Path2D();
  for (const h of homes) {
    const b = homeBox(h.w, h.h);
    const x = h.x + b.x * u;
    const y = h.y + b.y * u;
    const w = b.w * u;
    const d = b.h * u;
    const across = w >= d;
    if (across) {
      // Ridge from west to east: the north slope lit, the south one in shade.
      lit.rect(x, y, w, d / 2);
      shade.rect(x, y + d / 2, w, d / 2);
      for (let k = 1; k < 4; k++) {
        courses.moveTo(x + 0.03 * u, y + (d / 2) * (k / 4));
        courses.lineTo(x + w - 0.03 * u, y + (d / 2) * (k / 4));
        courses.moveTo(x + 0.03 * u, y + d / 2 + (d / 2) * (k / 4));
        courses.lineTo(x + w - 0.03 * u, y + d / 2 + (d / 2) * (k / 4));
      }
      ridges.rect(x, y + d / 2 - 0.02 * u, w, 0.04 * u);
    } else {
      // Ridge from north to south: the west slope lit, the east one in shade.
      lit.rect(x, y, w / 2, d);
      shade.rect(x + w / 2, y, w / 2, d);
      for (let k = 1; k < 4; k++) {
        courses.moveTo(x + (w / 2) * (k / 4), y + 0.03 * u);
        courses.lineTo(x + (w / 2) * (k / 4), y + d - 0.03 * u);
        courses.moveTo(x + w / 2 + (w / 2) * (k / 4), y + 0.03 * u);
        courses.lineTo(x + w / 2 + (w / 2) * (k / 4), y + d - 0.03 * u);
      }
      ridges.rect(x + w / 2 - 0.02 * u, y, 0.04 * u, d);
    }
    // Log ends sticking out at the corners.
    const e = 0.05 * u;
    for (const [cx, cy] of [
      [x, y],
      [x + w, y],
      [x, y + d],
      [x + w, y + d],
    ]) {
      ends.moveTo(cx + e, cy);
      ends.arc(cx, cy, e, 0, Math.PI * 2);
    }
    const c = 0.13 * u;
    const cx = across ? (h.seed & 1 ? x + 0.12 * u : x + w - 0.12 * u - c) : x + w / 2 + 0.06 * u;
    const cy = across ? y + d / 2 - c - 0.04 * u : h.seed & 1 ? y + 0.12 * u : y + d - 0.12 * u - c;
    chimneys.rect(cx, cy, c, c);
    chimneyTops.rect(cx + 0.03 * u, cy + 0.03 * u, c - 0.06 * u, c - 0.06 * u);
  }
  ctx.fillStyle = snowy ? '#f3f8fb' : '#b46c3e';
  ctx.fill(lit);
  ctx.fillStyle = snowy ? '#d9e7f0' : '#8e5232';
  ctx.fill(shade);
  ctx.lineWidth = Math.max(1, 0.022 * u);
  ctx.strokeStyle = snowy ? 'rgba(150, 180, 200, 0.55)' : 'rgba(70, 35, 15, 0.42)';
  ctx.stroke(courses);
  ctx.fillStyle = snowy ? '#c4d6e2' : '#6a3a20';
  ctx.fill(ridges);
  ctx.fillStyle = '#c99a62';
  ctx.fill(ends);
  ctx.fillStyle = '#8b8780';
  ctx.fill(chimneys);
  ctx.fillStyle = '#4f4b46';
  ctx.fill(chimneyTops);
}

/**
 * Palm huts thatched with fronds: a round one under a cone of leaves, a
 * longer one under a hipped roof of them, both with ribs down the slopes and
 * frond tips hanging over the eaves.
 */
function drawPalmHuts(ctx: CanvasRenderingContext2D, homes: HomeSpot[], u: number): void {
  const fringe = new Path2D();
  const facets = [new Path2D(), new Path2D(), new Path2D(), new Path2D()];
  const ribs = new Path2D();
  const tops = new Path2D();
  /** A frond tip hanging over the eaves at (px, py), pointing along (dx, dy). */
  const tip = (px: number, py: number, dx: number, dy: number) => {
    const l = 0.09 * u;
    const wd = 0.035 * u;
    fringe.moveTo(px - dy * wd, py + dx * wd);
    fringe.lineTo(px + dx * l, py + dy * l);
    fringe.lineTo(px + dy * wd, py - dx * wd);
    fringe.closePath();
  };
  for (const h of homes) {
    const b = homeBox(h.w, h.h);
    const x = h.x + b.x * u;
    const y = h.y + b.y * u;
    const w = b.w * u;
    const d = b.h * u;
    const cx = x + w / 2;
    if (round(h, PALM)) {
      const cy = y + d / 2;
      const r = Math.min(w, d) / 2;
      for (let a = 0; a < 14; a++) {
        const t = (a / 14) * Math.PI * 2 + (h.seed & 3) * 0.2;
        tip(cx + Math.cos(t) * (r - 0.03 * u), cy + Math.sin(t) * (r - 0.03 * u), Math.cos(t), Math.sin(t));
      }
      const k = r - 0.02 * u;
      facets[0].moveTo(cx, cy);
      facets[0].arc(cx, cy, k, Math.PI * 0.75, Math.PI * 1.75);
      facets[0].closePath();
      facets[2].moveTo(cx, cy);
      facets[2].arc(cx, cy, k, -Math.PI * 0.25, Math.PI * 0.75);
      facets[2].closePath();
      for (let a = 0; a < 10; a++) {
        const t = (a / 10) * Math.PI * 2 + 0.15;
        ribs.moveTo(cx + Math.cos(t) * 0.05 * u, cy + Math.sin(t) * 0.05 * u);
        ribs.lineTo(cx + Math.cos(t) * k * 0.95, cy + Math.sin(t) * k * 0.95);
      }
      tops.moveTo(cx + 0.055 * u, cy);
      tops.arc(cx, cy, 0.055 * u, 0, Math.PI * 2);
      continue;
    }
    // Frond tips along every side.
    const step = 0.16 * u;
    for (let px = x + step / 2; px < x + w; px += step) {
      tip(px, y + 0.02 * u, 0, -1);
      tip(px, y + d - 0.02 * u, 0, 1);
    }
    for (let py = y + step / 2; py < y + d; py += step) {
      tip(x + 0.02 * u, py, -1, 0);
      tip(x + w - 0.02 * u, py, 1, 0);
    }
    const i = 0.02 * u;
    hipRoof(facets, ribs, x + i, y + i, w - 2 * i, d - 2 * i);
    // Ribs of fronds down the long slopes.
    if (w >= d) {
      for (let px = x + d / 2 + step; px < x + w - d / 2 - step / 2; px += step) {
        ribs.moveTo(px, y + d / 2);
        ribs.lineTo(px, y + i + 0.02 * u);
        ribs.moveTo(px, y + d / 2);
        ribs.lineTo(px, y + d - i - 0.02 * u);
      }
    } else {
      for (let py = y + w / 2 + step; py < y + d - w / 2 - step / 2; py += step) {
        ribs.moveTo(x + w / 2, py);
        ribs.lineTo(x + i + 0.02 * u, py);
        ribs.moveTo(x + w / 2, py);
        ribs.lineTo(x + w - i - 0.02 * u, py);
      }
    }
  }
  ctx.fillStyle = '#7f9440';
  ctx.fill(fringe);
  ['#c3cf72', '#aebd5e', '#97a84c', '#b8c568'].forEach((color, k) => {
    ctx.fillStyle = color;
    ctx.fill(facets[k]);
  });
  ctx.lineWidth = Math.max(1, 0.026 * u);
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(80, 100, 30, 0.6)';
  ctx.stroke(ribs);
  ctx.lineCap = 'butt';
  ctx.fillStyle = '#7a6a40';
  ctx.fill(tops);
}

/**
 * A hipped roof over a rectangle seen from above: a ridge along its longer
 * side and four slopes down to the eaves, into `facets` (north, east, south,
 * west), with the ridge and hips as `lines`.
 */
function hipRoof(facets: Path2D[], lines: Path2D, x: number, y: number, w: number, d: number): void {
  const poly = (path: Path2D, points: number[]) => {
    path.moveTo(points[0], points[1]);
    for (let k = 2; k < points.length; k += 2) path.lineTo(points[k], points[k + 1]);
    path.closePath();
  };
  let a: [number, number];
  let b: [number, number];
  if (w >= d) {
    a = [x + d / 2, y + d / 2];
    b = [x + w - d / 2, y + d / 2];
  } else {
    a = [x + w / 2, y + w / 2];
    b = [x + w / 2, y + d - w / 2];
  }
  const [nw, ne, se, sw] = [
    [x, y],
    [x + w, y],
    [x + w, y + d],
    [x, y + d],
  ];
  if (w >= d) {
    poly(facets[0], [...nw, ...ne, ...b, ...a]);
    poly(facets[1], [...ne, ...se, ...b]);
    poly(facets[2], [...sw, ...se, ...b, ...a]);
    poly(facets[3], [...nw, ...sw, ...a]);
  } else {
    poly(facets[0], [...nw, ...ne, ...a]);
    poly(facets[1], [...ne, ...se, ...b, ...a]);
    poly(facets[2], [...sw, ...se, ...b]);
    poly(facets[3], [...nw, ...sw, ...b, ...a]);
  }
  lines.moveTo(...a);
  lines.lineTo(...b);
  for (const [p, q] of [
    [nw, a],
    [sw, w >= d ? a : b],
    [ne, w >= d ? b : a],
    [se, b],
  ] as [number[], [number, number]][]) {
    lines.moveTo(p[0], p[1]);
    lines.lineTo(q[0], q[1]);
  }
}

/** Stone cottages: a hipped roof of slates, lit to the north and in shade to the south, courses of slates round it, and a stone chimney. */
function drawStoneHouses(ctx: CanvasRenderingContext2D, homes: HomeSpot[], u: number): void {
  const walls = new Path2D();
  const facets = [new Path2D(), new Path2D(), new Path2D(), new Path2D()];
  const hips = new Path2D();
  const courses = new Path2D();
  const chimneys = new Path2D();
  for (const h of homes) {
    const b = homeBox(h.w, h.h);
    const x = h.x + b.x * u;
    const y = h.y + b.y * u;
    const w = b.w * u;
    const d = b.h * u;
    roundRect(walls, x, y, w, d, 0.04 * u);
    const i = 0.04 * u;
    hipRoof(facets, hips, x + i, y + i, w - 2 * i, d - 2 * i);
    // Courses of slates: rings in from the eaves.
    for (let k = 1; k <= 3; k++) {
      const t = k * 0.075 * u;
      if (2 * t >= Math.min(w, d) - 2 * i) break;
      courses.rect(x + i + t, y + i + t, w - 2 * i - 2 * t, d - 2 * i - 2 * t);
    }
    const cx = h.seed & 1 ? x + 0.2 * u : x + w - 0.36 * u;
    chimneys.rect(cx, y + 0.12 * u, 0.16 * u, 0.16 * u);
  }
  ctx.fillStyle = '#9b968c';
  ctx.fill(walls);
  ['#8796a3', '#6c7884', '#5b6570', '#7a8895'].forEach((color, k) => {
    ctx.fillStyle = color;
    ctx.fill(facets[k]);
  });
  ctx.lineWidth = Math.max(1, 0.018 * u);
  ctx.strokeStyle = 'rgba(30, 40, 50, 0.3)';
  ctx.stroke(courses);
  ctx.lineWidth = Math.max(1, 0.03 * u);
  ctx.strokeStyle = '#d7dde2';
  ctx.stroke(hips);
  ctx.fillStyle = '#7d776e';
  ctx.fill(chimneys);
  ctx.lineWidth = Math.max(1, 0.02 * u);
  ctx.strokeStyle = '#4f4a44';
  ctx.stroke(chimneys);
}

/** Sandstone houses: a flat roof inside a low parapet, a hatch onto it, and on the biggest a small dome. */
function drawSandstone(ctx: CanvasRenderingContext2D, homes: HomeSpot[], u: number): void {
  const walls = new Path2D();
  const roofs = new Path2D();
  const upper = new Path2D();
  const upperEdge = new Path2D();
  const hatches = new Path2D();
  const domes = new Path2D();
  const domeShade = new Path2D();
  for (const h of homes) {
    const b = homeBox(h.w, h.h);
    const x = h.x + b.x * u;
    const y = h.y + b.y * u;
    const w = b.w * u;
    const d = b.h * u;
    const p = 0.06 * u;
    roundRect(walls, x, y, w, d, 0.04 * u);
    roundRect(roofs, x + p, y + p, w - 2 * p, d - 2 * p, 0.02 * u);
    if (h.w === 2 && h.h === 2) {
      // A dome over the main room.
      const cx = x + w * (h.seed & 1 ? 0.3 : 0.7);
      const cy = y + d * 0.34;
      const r = 0.26 * u;
      domeShade.moveTo(cx + r, cy + 0.05 * u);
      domeShade.arc(cx, cy + 0.05 * u, r, 0, Math.PI * 2);
      domes.moveTo(cx + r, cy);
      domes.arc(cx, cy, r, 0, Math.PI * 2);
    } else if (h.w + h.h === 3) {
      // A raised room at one end of the longer houses.
      const s = 0.42 * u;
      const ux = h.w === 2 ? (h.seed & 1 ? x + p : x + w - p - s) : x + (w - s) / 2;
      const uy = h.h === 2 ? (h.seed & 1 ? y + p : y + d * 0.45) : y + p;
      upperEdge.rect(ux, uy + 0.06 * u, s, s);
      upper.rect(ux, uy, s, s);
    }
    const hx = h.seed & 2 ? x + p + 0.04 * u : x + w - p - 0.18 * u;
    hatches.rect(hx, y + d - p - 0.18 * u, 0.14 * u, 0.12 * u);
  }
  ctx.fillStyle = '#d29c62';
  ctx.fill(walls);
  ctx.fillStyle = '#efcf9f';
  ctx.fill(roofs);
  ctx.fillStyle = '#b98249';
  ctx.fill(upperEdge);
  ctx.fillStyle = '#e4ba80';
  ctx.fill(upper);
  ctx.fillStyle = '#c99256';
  ctx.fill(domeShade);
  ctx.fillStyle = '#f5ddb5';
  ctx.fill(domes);
  ctx.fillStyle = '#b07a44';
  ctx.fill(hatches);
}

/** Ice: an igloo of snow blocks, or a bungalow of ice blocks with a skylight, a tunnel to the door on the south side. */
function drawIce(ctx: CanvasRenderingContext2D, homes: HomeSpot[], u: number): void {
  const tops = new Path2D();
  const shades = new Path2D();
  const joints = new Path2D();
  const shine = new Path2D();
  const tunnels = new Path2D();
  const holes = new Path2D();
  const lights = new Path2D();
  for (const h of homes) {
    const b = homeBox(h.w, h.h);
    const x = h.x + b.x * u;
    const y = h.y + b.y * u;
    const w = b.w * u;
    const d = b.h * u;
    const cx = x + w / 2;
    if (round(h, TUNDRA)) {
      const cy = y + d / 2;
      const r = Math.min(w, d) / 2;
      tops.moveTo(cx + r, cy);
      tops.arc(cx, cy, r, 0, Math.PI * 2);
      shades.moveTo(cx, cy);
      shades.arc(cx, cy, r, -Math.PI * 0.15, Math.PI * 0.85);
      shades.closePath();
      // Rings of blocks, their joints staggered.
      for (const k of [0.38, 0.7]) {
        joints.moveTo(cx + r * k, cy);
        joints.arc(cx, cy, r * k, 0, Math.PI * 2);
      }
      for (let a = 0; a < 10; a++) {
        const t = (a / 10) * Math.PI * 2 + (a % 2) * 0.3;
        const [k0, k1] = a % 2 ? [0.38, 0.7] : [0.7, 0.98];
        joints.moveTo(cx + Math.cos(t) * r * k0, cy + Math.sin(t) * r * k0);
        joints.lineTo(cx + Math.cos(t) * r * k1, cy + Math.sin(t) * r * k1);
      }
      shine.moveTo(cx - r * 0.35 + r * 0.2, cy - r * 0.38);
      shine.ellipse(cx - r * 0.35, cy - r * 0.38, r * 0.2, r * 0.12, -0.6, 0, Math.PI * 2);
      tunnel(tunnels, holes, cx, cy, r, r, h.door ?? 2, 0.6 * STOREY * u, u);
      continue;
    }
    roundRect(tops, x, y, w, d, 0.14 * u);
    shades.rect(x + 0.06 * u, y + d * 0.62, w - 0.12 * u, d * 0.38 - 0.04 * u);
    // Courses of ice blocks, every other one shifted by half a block.
    const course = 0.19 * u;
    const block = 0.3 * u;
    for (let k = 1, cy = y + course; cy < y + d - 0.05 * u; k++, cy += course) {
      joints.moveTo(x + 0.04 * u, cy);
      joints.lineTo(x + w - 0.04 * u, cy);
    }
    for (let k = 0, cy = y; cy < y + d - 0.05 * u; k++, cy += course) {
      for (let jx = x + (k % 2 ? block / 2 : block); jx < x + w - 0.08 * u; jx += block) {
        joints.moveTo(jx, cy + 0.02 * u);
        joints.lineTo(jx, Math.min(y + d - 0.04 * u, cy + course - 0.02 * u));
      }
    }
    roundRect(shine, x + 0.08 * u, y + 0.06 * u, w * 0.45, 0.07 * u, 0.035 * u);
    const lx = x + w * (h.seed & 1 ? 0.72 : 0.28);
    const ly = y + d * 0.36;
    lights.moveTo(lx + 0.08 * u, ly);
    lights.arc(lx, ly, 0.08 * u, 0, Math.PI * 2);
    tunnel(tunnels, holes, cx, y + d / 2, w / 2, d / 2, h.door ?? 2, homeStoreys(h) * STOREY * u, u);
  }
  ctx.fillStyle = '#eef8fd';
  ctx.fill(tops);
  ctx.fillStyle = '#d6eaf6';
  ctx.fill(shades);
  ctx.lineWidth = Math.max(1, 0.022 * u);
  ctx.strokeStyle = '#bcd9ea';
  ctx.stroke(joints);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.fill(shine);
  ctx.fillStyle = '#9fd0ea';
  ctx.fill(lights);
  ctx.fillStyle = '#e3f2fa';
  ctx.fill(tunnels);
  ctx.lineWidth = Math.max(1, 0.02 * u);
  ctx.strokeStyle = '#9fc3d8';
  ctx.stroke(tunnels);
  ctx.fillStyle = HOME_STYLES[TUNDRA].door;
  ctx.fill(holes);
}

/**
 * The snow tunnel to an ice home's door, out from its middle (cx, cy) past
 * its walls (rx, ry from the middle) on side `side`, its mouth dark; to the
 * south it reaches down past the wall, `tall` pixels high.
 */
function tunnel(tunnels: Path2D, holes: Path2D, cx: number, cy: number, rx: number, ry: number, side: number, tall: number, u: number): void {
  const half = 0.1 * u;
  if (side === 2) {
    roundRect(tunnels, cx - half, cy + ry - 0.06 * u, 2 * half, 0.1 * u + tall, 0.06 * u);
    holes.rect(cx - 0.055 * u, cy + ry + tall - 0.04 * u, 0.11 * u, 0.07 * u);
  } else if (side === 0) {
    roundRect(tunnels, cx - half, cy - ry - 0.12 * u, 2 * half, 0.18 * u, 0.06 * u);
    holes.rect(cx - 0.055 * u, cy - ry - 0.12 * u, 0.11 * u, 0.05 * u);
  } else {
    const sgn = side === 1 ? 1 : -1;
    const ex = cx + sgn * (rx + 0.12 * u);
    roundRect(tunnels, Math.min(ex, cx + sgn * (rx - 0.06 * u)), cy - half + 0.04 * u, 0.18 * u, 2 * half, 0.06 * u);
    holes.rect(side === 1 ? ex - 0.05 * u : ex, cy - 0.015 * u, 0.05 * u, 0.11 * u);
  }
}

/** The gap through a wall `wall` thick for a door in the middle of side `side` of a room (x, y, w × d), seen with the roof off. */
function doorway(path: Path2D, x: number, y: number, w: number, d: number, side: number, wall: number, u: number): void {
  const half = 0.07 * u;
  if (side === 0) path.rect(x + w / 2 - half, y - 1, 2 * half, wall + 2);
  else if (side === 1) path.rect(x + w - wall - 1, y + d / 2 - half, wall + 2, 2 * half);
  else if (side === 3) path.rect(x - 1, y + d / 2 - half, wall + 2, 2 * half);
  else path.rect(x + w / 2 - half, y + d - wall - 1, 2 * half, wall + 2);
}

/** Homes with the roof off: the walls, the floor inside them, the doorway, and a bed under a blanket for each who lives there. */
function drawRooms(ctx: CanvasRenderingContext2D, homes: HomeSpot[], u: number, look: number): void {
  const style = styleOf(look);
  const walls = new Path2D();
  const floors = new Path2D();
  const blankets = style.blankets.map(() => new Path2D());
  const pillows = new Path2D();
  const wall = 0.045 * u;
  for (const h of homes) {
    const b = homeBox(h.w, h.h);
    const x = h.x + b.x * u;
    const y = h.y + b.y * u;
    const w = b.w * u;
    const d = b.h * u;
    if (round(h, look)) {
      const cx = x + w / 2;
      const cy = y + d / 2;
      const r = Math.min(w, d) / 2;
      walls.moveTo(cx + r, cy);
      walls.arc(cx, cy, r, 0, Math.PI * 2);
      floors.moveTo(cx + r - wall, cy);
      floors.arc(cx, cy, r - wall, 0, Math.PI * 2);
      doorway(floors, cx - r, cy - r, 2 * r, 2 * r, h.door ?? 2, wall, u);
    } else {
      roundRect(walls, x, y, w, d, Math.min(0.12, corner(look)) * u);
      roundRect(floors, x + wall, y + wall, w - 2 * wall, d - 2 * wall, Math.min(0.09, corner(look) / 2) * u);
      doorway(floors, x, y, w, d, h.door ?? 2, wall, u);
    }
    for (let k = 0; k < h.w * h.h; k++) {
      const [bx, by, bw, bh] = bedOf(h.w, h.h, k);
      roundRect(blankets[(h.seed + k) % blankets.length], h.x + bx * u, h.y + by * u, bw * u, bh * u, 0.03 * u);
      pillows.rect(h.x + (bx + 0.02) * u, h.y + (by + 0.01) * u, (bw - 0.04) * u, 0.04 * u);
    }
  }
  ctx.fillStyle = style.wall;
  ctx.fill(walls);
  ctx.fillStyle = style.floor;
  ctx.fill(floors);
  blankets.forEach((path, k) => {
    ctx.fillStyle = style.blankets[k];
    ctx.fill(path);
  });
  ctx.fillStyle = '#ffffff';
  ctx.fill(pillows);
}

/** A home being built, or waiting for builders: where it goes on screen, its size in cells, and how far along it is (0–1). */
export interface HomeSiteSpot {
  x: number;
  y: number;
  w: number;
  h: number;
  progress: number;
}

/**
 * Homes the builders are to put up: a dashed frame where each will stand
 * (faint while nobody works on it), its walls rising in light timber as the
 * work goes on, and a bar of how far along it is.
 */
export function drawHomeSites(ctx: CanvasRenderingContext2D, sites: HomeSiteSpot[], cell: number, scale: number): void {
  if (!sites.length || cell < 6 * scale) return;
  const u = cell;
  ctx.lineWidth = Math.max(scale, 0.045 * u);
  for (const s of sites) {
    const b = homeBox(s.w, s.h);
    const x = s.x + b.x * u;
    const y = s.y + b.y * u;
    const w = b.w * u;
    const d = b.h * u;
    if (s.progress > 0) {
      ctx.fillStyle = 'rgba(214, 178, 128, 0.85)';
      ctx.fillRect(x, y + d * (1 - s.progress), w, d * s.progress);
      // Its south wall going up in light timber: posts first, then boards between them.
      const tall = STOREY * u * Math.min(1, s.progress * 1.5);
      ctx.fillStyle = 'rgba(196, 150, 96, 0.9)';
      ctx.fillRect(x, y + d + STOREY * u - tall, w, tall);
      ctx.fillStyle = '#8a6542';
      for (let k = 0; k <= Math.max(1, Math.round(w / (0.3 * u))); k++) {
        const px = x + (k * (w - 0.03 * u)) / Math.max(1, Math.round(w / (0.3 * u)));
        ctx.fillRect(px, y + d, 0.03 * u, STOREY * u);
      }
    }
    ctx.globalAlpha = s.progress > 0 ? 1 : 0.55;
    ctx.strokeStyle = '#9a6b45';
    ctx.setLineDash([0.08 * u, 0.06 * u]);
    ctx.strokeRect(x, y, w, d);
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    if (s.progress <= 0 || cell < 10 * scale) continue;
    const barY = s.y + 0.04 * u;
    ctx.fillStyle = 'rgba(40, 50, 60, 0.25)';
    ctx.fillRect(x, barY, w, 0.06 * u);
    ctx.fillStyle = '#45a85a';
    ctx.fillRect(x, barY, w * s.progress, 0.06 * u);
  }
}

/** A farm on screen: its north-west corner in device pixels and size in cells; `progress` while it is being built (0–1), or -1 once it stands. */
export interface FarmSpot {
  x: number;
  y: number;
  w: number;
  h: number;
  progress: number;
  /** What it is built of (see looks.ts; 0 any: the old look). */
  material?: number;
  /** A farm of any size: the side its barn door is on (0 north, 1 east, 2 south, 3 west); the old ones have it to the south, with a yard in front. */
  door?: number;
  /** Where along that side the door is, in half cells (see doorAlong); none, in the middle. */
  doorPos?: number;
  /** Its threshing floors (a farmer works at each) and its animal pens: bit r × w + c. */
  spots?: number;
  pens?: number;
}

/**
 * How a building of a material looks from above: the two slopes of its
 * roof (lit, in shade) and how they are laid (straw thatch for oak,
 * shingles for fir, fronds for palm, slates for stone, a flat roof in a
 * parapet for sandstone), the lines on them, the trim, the dark south
 * wall, its colour from afar, and with the roof off its walls and floor.
 */
interface BuildStyle {
  lit: string;
  shade: string;
  line: string;
  trim: string;
  edge: string;
  far: string;
  wall: string;
  floor: string;
  roof: 'thatch' | 'shingle' | 'frond' | 'slate' | 'flat';
  /** The wall's courses as the south side shows them: logs, or blocks of stone. */
  courses: 'logs' | 'blocks' | 'plain';
}
const BUILD_STYLES: Record<number, BuildStyle> = {
  1: { lit: '#e9c172', shade: '#cc9c4c', line: 'rgba(140, 95, 30, 0.55)', trim: '#7a5230', edge: '#5a3720', far: '#d9a957', wall: '#6f4528', floor: '#efdcb9', roof: 'thatch', courses: 'logs' },
  2: { lit: '#b9714a', shade: '#93522f', line: 'rgba(60, 28, 10, 0.45)', trim: '#f2e6d2', edge: '#6e4428', far: '#a2603a', wall: '#b77d4b', floor: '#f4e5c8', roof: 'shingle', courses: 'logs' },
  3: { lit: '#b6c66c', shade: '#8f9e4a', line: 'rgba(60, 80, 20, 0.6)', trim: '#8a7552', edge: '#8a7552', far: '#a9b862', wall: '#c4aa7a', floor: '#f6ebd2', roof: 'frond', courses: 'logs' },
  4: { lit: '#8493a0', shade: '#66737f', line: 'rgba(25, 35, 45, 0.35)', trim: '#dfe5ea', edge: '#5f5c57', far: '#7d8a96', wall: '#8b8780', floor: '#ece6da', roof: 'slate', courses: 'blocks' },
  5: { lit: '#efcf9f', shade: '#e4ba80', line: 'rgba(150, 100, 50, 0.45)', trim: '#d29c62', edge: '#b07a44', far: '#e2b77d', wall: '#cf9a5f', floor: '#f6e6c8', roof: 'flat', courses: 'blocks' },
};
const styleOfMaterial = (material?: number): BuildStyle | null => (material ? (BUILD_STYLES[material] ?? null) : null);

/**
 * The 3/4 view: every building is seen from a little south of overhead, so
 * under its roof its south wall shows, a band STOREY cells tall for each
 * storey with a row of windows, the door in it when the door is on that
 * side. The roof stays on the building's own cells and the wall hangs below
 * it into the room left in front, so nothing is drawn over a neighbour.
 */
export const STOREY = 0.2;

/** How a wall looks from the south: its colour, how it is laid, its windows and its door. */
export interface Face {
  wall: string;
  courses: 'logs' | 'blocks' | 'plain' | 'plaster' | 'boards' | 'ice';
  /** Timber posts and beams (plaster), or the darker lines between logs and blocks. */
  line: string;
  glass: string;
  frame: string;
  door: string;
  /** An arched door (sandstone, the hall). */
  arch?: boolean;
}

/** The wall of a building of a material (see BUILD_STYLES), or `fallback` for one of the old look. */
const faceOf = (st: BuildStyle | null, fallback: Face): Face =>
  st
    ? {
        wall: st.wall,
        courses: st.courses === 'plain' ? 'boards' : st.courses,
        line: st.courses === 'blocks' ? 'rgba(40, 30, 20, 0.28)' : 'rgba(30, 15, 5, 0.38)',
        glass: '#3d4f5e',
        frame: st.trim === '#f2e6d2' || st.trim === '#dfe5ea' ? st.trim : '#efe4cc',
        door: st.edge,
        arch: st.roof === 'flat',
      }
    : fallback;

/**
 * The shadow a building casts to the north-east, the sun being in the
 * south-west: from its roof (x, y, w × d) and its wall, `tall` pixels high,
 * a little way east and less north, so it stays within the building's cells.
 */
function castShadow(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, d: number, tall: number, u: number, round = false): void {
  const sx = Math.min(0.14 * u, 0.35 * tall + 0.05 * u);
  const sy = Math.min(0.08 * u, 0.2 * tall + 0.03 * u);
  ctx.fillStyle = 'rgba(70, 50, 20, 0.2)';
  ctx.beginPath();
  if (round) {
    const r = Math.min(w, d) / 2;
    ctx.ellipse(x + w / 2 + sx, y + d / 2 - sy + tall * 0.5, r, r + tall * 0.5, 0, 0, Math.PI * 2);
  } else {
    ctx.moveTo(x, y);
    ctx.lineTo(x + sx, y - sy);
    ctx.lineTo(x + w + sx, y - sy);
    ctx.lineTo(x + w + sx, y + d + tall - sy);
    ctx.lineTo(x + w, y + d + tall);
    ctx.lineTo(x, y + d + tall);
    ctx.closePath();
  }
  ctx.fill();
}

/**
 * The south wall of a building under its roof (x, y, w × d in pixels),
 * `storeys` tall: its courses, a beam between storeys, a row of windows on
 * each, the eaves' shadow along the top, and on the ground storey the door
 * at `door` (its middle, in pixels across) when there is one on this side,
 * `doorW` wide, with a step before it. `round`: the wall of a round hut,
 * curving under its roof.
 */
function facade(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, d: number, storeys: number, f: Face, u: number, far: boolean, door: number | null = null, doorW = 0.12, round = false, ownDoor = true): void {
  if (round) {
    wallBand(ctx, x, y, w, d, storeys, f, u, far, door, doorW, true, ownDoor);
    return;
  }
  // Seen a little from the south-east: the east wall beside the roof, in shade, then the south wall below it, both leaning out to the east.
  const tall = storeys * STOREY * u;
  ctx.save();
  ctx.transform(0, 1, SKEW, 1, x + w, y);
  wallBand(ctx, 0, -tall, d, tall, storeys, f, u, far, null, doorW, false, false);
  ctx.fillStyle = 'rgba(25, 15, 5, 0.16)';
  ctx.fillRect(0, -0.02 * u, d, tall + 0.04 * u);
  ctx.restore();
  ctx.save();
  ctx.transform(1, 0, SKEW, 1, -SKEW * (y + d), 0);
  wallBand(ctx, x, y, w, d, storeys, f, u, far, door, doorW, false, false);
  ctx.restore();
  // The door stands upright at the foot of the leaning wall.
  if (door !== null && ownDoor) entrance(ctx, door + SKEW * tall * 0.75, y + d + tall, Math.min(STOREY * 0.8, 0.17) * u, doorW * u, f, u);
}

/** How far a wall leans out east for each pixel it goes down: the light tilt of the view, from a little east of south. */
const SKEW = 0.45;

/** A wall as a flat band under the roof's edge (see facade): x, y, w × d is the roof, the band hangs below its south edge. */
function wallBand(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, d: number, storeys: number, f: Face, u: number, far: boolean, door: number | null, doorW: number, round: boolean, ownDoor: boolean): void {
  const tall = storeys * STOREY * u;
  const top = y + d;
  const shape = new Path2D();
  if (round) {
    // The lower half of the round roof, and the same again `tall` lower: the band between them.
    const r = w / 2;
    shape.arc(x + r, top - r + tall, r, 0, Math.PI);
    shape.lineTo(x, top - r);
    shape.arc(x + r, top - r, r, Math.PI, 0, true);
    shape.closePath();
  } else shape.rect(x, top - 0.02 * u, w, tall + 0.02 * u);
  ctx.fillStyle = f.wall;
  ctx.fill(shape);
  if (far) return;
  // Close enough for courses and windows to show; the door shows anyway.
  if (u < 16) {
    ctx.fillStyle = 'rgba(20, 10, 0, 0.3)';
    ctx.fillRect(x, top - 0.02 * u, w, Math.max(1, 0.04 * u));
    if (door !== null && ownDoor) entrance(ctx, door, top + tall, Math.min(STOREY * 0.8, 0.17) * u, doorW * u, f, u);
    return;
  }
  ctx.save();
  ctx.clip(shape);
  const bottom = top + tall;
  const thin = Math.max(1, 0.016 * u);
  ctx.lineWidth = thin;
  ctx.strokeStyle = f.line;
  ctx.beginPath();
  if (f.courses === 'logs') {
    for (let ly = top + 0.045 * u; ly < bottom; ly += 0.045 * u) ctx.moveTo(x, ly), ctx.lineTo(x + w, ly);
  } else if (f.courses === 'blocks' || f.courses === 'ice') {
    const row = (f.courses === 'ice' ? 0.07 : 0.055) * u;
    const len = (f.courses === 'ice' ? 0.16 : 0.12) * u;
    for (let k = 0, ly = top; ly < bottom; ly += row, k++) {
      if (k) ctx.moveTo(x, ly), ctx.lineTo(x + w, ly);
      for (let bx = x + (k % 2 ? len / 2 : len); bx < x + w; bx += len) ctx.moveTo(bx, ly), ctx.lineTo(bx, ly + row);
    }
  } else if (f.courses === 'boards') {
    for (let bx = x + 0.05 * u; bx < x + w; bx += 0.05 * u) ctx.moveTo(bx, top), ctx.lineTo(bx, bottom);
  }
  ctx.stroke();
  if (f.courses === 'plaster' || storeys > 1) {
    // Timber: posts at the corners and a beam between storeys (plaster), or just the beam.
    ctx.fillStyle = f.courses === 'plaster' ? f.line : 'rgba(0, 0, 0, 0.18)';
    for (let s = 1; s < storeys; s++) ctx.fillRect(x, top + s * STOREY * u - 0.015 * u, w, 0.03 * u);
    if (f.courses === 'plaster' && !round) {
      ctx.fillRect(x, top, 0.035 * u, tall);
      ctx.fillRect(x + w - 0.035 * u, top, 0.035 * u, tall);
    }
  }
  if (f.courses === 'logs' && !round) {
    // Log ends at the corners.
    ctx.fillStyle = 'rgba(255, 230, 190, 0.35)';
    for (let ly = top + 0.0225 * u; ly < bottom; ly += 0.045 * u) {
      ctx.fillRect(x, ly - 0.016 * u, 0.03 * u, 0.032 * u);
      ctx.fillRect(x + w - 0.03 * u, ly - 0.016 * u, 0.03 * u, 0.032 * u);
    }
  }
  // No windows: a player puts them in where they want them (see windows.ts; they show in 3D).
  // The eaves' shadow, and the ground along the foot of the wall.
  const eaves = ctx.createLinearGradient(0, top, 0, top + 0.06 * u);
  eaves.addColorStop(0, 'rgba(20, 10, 0, 0.38)');
  eaves.addColorStop(1, 'rgba(20, 10, 0, 0)');
  ctx.fillStyle = eaves;
  ctx.fillRect(x, top - 0.02 * u, w, 0.08 * u);
  ctx.restore();
  if (door !== null && ownDoor) entrance(ctx, door, top + tall, Math.min(STOREY * 0.8, 0.17) * u, doorW * u, f, u);
}

/** A door in a south wall, its foot at (cx, foot): framed, `dh` tall and `dw` wide (arched for some), and a step before it. */
function entrance(ctx: CanvasRenderingContext2D, cx: number, foot: number, dh: number, dw: number, f: Face, u: number): void {
  const thin = Math.max(1, 0.016 * u);
  const door = new Path2D();
  if (f.arch) {
    door.moveTo(cx - dw / 2, foot);
    door.lineTo(cx - dw / 2, foot - dh + dw / 2);
    door.arc(cx, foot - dh + dw / 2, dw / 2, Math.PI, 0);
    door.lineTo(cx + dw / 2, foot);
    door.closePath();
  } else door.rect(cx - dw / 2, foot - dh, dw, dh);
  ctx.lineWidth = 2 * thin;
  ctx.strokeStyle = f.frame;
  ctx.stroke(door);
  ctx.fillStyle = f.door;
  ctx.fill(door);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.fillRect(cx - dw / 2, foot - dh, dw, Math.max(1, 0.02 * u));
  // The step.
  ctx.fillStyle = '#b9ad98';
  ctx.fillRect(cx - dw / 2 - 0.02 * u, foot, dw + 0.04 * u, Math.max(1.5, 0.03 * u));
}

/**
 * A door on a side the 3/4 view does not show (0 north, 1 east, 3 west) of
 * a building with its roof at (x, y, w × d) and its wall `tall` pixels
 * high: a dark gap under the eaves at `at` along that side (pixels across
 * for the north side, down for the others), a step, and a path worn out
 * from it `reach` pixels.
 */
function sideEntrance(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, d: number, tall: number, side: number, at: number, u: number, f: Face, reach = 0.12 * u): void {
  const gap = 0.12 * u;
  const deep = 0.05 * u;
  ctx.fillStyle = 'rgba(150, 120, 80, 0.55)';
  if (side === 0) {
    ctx.fillRect(at - gap / 2, y - reach, gap, reach);
    ctx.fillStyle = f.door;
    ctx.fillRect(at - gap / 2, y - deep * 0.5, gap, deep);
    ctx.fillStyle = '#b9ad98';
    ctx.fillRect(at - gap / 2 - 0.015 * u, y - deep * 0.5 - 0.03 * u, gap + 0.03 * u, 0.03 * u);
    return;
  }
  // East or west: the door in the end wall, seen edge on below the eaves, as low on that side as the wall shows.
  const sgn = side === 1 ? 1 : -1;
  const edge = side === 1 ? x + w : x;
  const cy = Math.min(at, y + d + tall - gap / 2 - 0.02 * u);
  ctx.fillRect(side === 1 ? edge : edge - reach, cy - gap / 2, reach, gap);
  ctx.fillStyle = f.door;
  ctx.fillRect(side === 1 ? edge - deep * 0.5 : edge - deep * 0.5, cy - gap / 2, deep, gap);
  ctx.fillStyle = '#b9ad98';
  ctx.fillRect(edge + sgn * deep * 0.5 + (side === 1 ? 0 : -0.03 * u), cy - gap / 2 - 0.015 * u, 0.03 * u, gap + 0.03 * u);
}

/**
 * A roof of a material over (x, y, w, d): gabled with its ridge along `ridge`
 * ('x': east–west, the north slope lit; 'y': north–south, the west slope
 * lit), laid as the material is; for sandstone flat inside a parapet.
 */
function materialRoof(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, d: number, ridge: 'x' | 'y', st: BuildStyle, u: number): void {
  const line = Math.max(1, 0.022 * u);
  if (st.roof === 'flat') {
    const p = 0.07 * u;
    ctx.fillStyle = st.trim;
    ctx.fillRect(x, y, w, d);
    ctx.fillStyle = st.lit;
    ctx.fillRect(x + p, y + p, w - 2 * p, d - 2 * p);
    // The parapet's inner shadow, and a hatch onto the roof.
    ctx.fillStyle = 'rgba(150, 100, 50, 0.25)';
    ctx.fillRect(x + p, y + p, w - 2 * p, 0.04 * u);
    ctx.fillRect(x + p, y + p, 0.04 * u, d - 2 * p);
    ctx.fillStyle = st.edge;
    ctx.fillRect(x + w - p - 0.26 * u, y + d - p - 0.24 * u, 0.18 * u, 0.15 * u);
    return;
  }
  const along = ridge === 'x';
  ctx.fillStyle = st.lit;
  if (along) ctx.fillRect(x, y, w, d / 2);
  else ctx.fillRect(x, y, w / 2, d);
  ctx.fillStyle = st.shade;
  if (along) ctx.fillRect(x, y + d / 2, w, d / 2);
  else ctx.fillRect(x + w / 2, y, w / 2, d);
  ctx.strokeStyle = st.line;
  ctx.lineWidth = line;
  ctx.beginPath();
  // Distances along the ridge (a) and down the slope from it (b), in pixels.
  const len = along ? w : d;
  const half = (along ? d : w) / 2;
  const P = (a: number, b: number, side: number): [number, number] => (along ? [x + a, y + half + side * b] : [x + half + side * b, y + a]);
  const seg = (a0: number, b0: number, a1: number, b1: number, side: number) => {
    ctx.moveTo(...P(a0, b0, side));
    ctx.lineTo(...P(a1, b1, side));
  };
  if (st.roof === 'thatch') {
    // Straw running down the slopes, in two layers.
    const step = 0.07 * u;
    for (const side of [-1, 1]) {
      for (let a = step / 2, k = 0; a < len; a += step, k++) {
        const b0 = k % 2 ? 0.04 * u : 0.1 * u;
        seg(a, b0, a + 0.01 * u, half - 0.03 * u, side);
      }
      seg(0, half * 0.55, len, half * 0.55, side);
    }
  } else if (st.roof === 'shingle' || st.roof === 'slate') {
    // Courses along the ridge, the joints of each course staggered.
    const course = (st.roof === 'slate' ? 0.11 : 0.14) * u;
    const joint = (st.roof === 'slate' ? 0.16 : 0.2) * u;
    for (const side of [-1, 1]) {
      for (let b = course, row = 0; b < half - 0.02 * u; b += course, row++) {
        seg(0, b, len, b, side);
        for (let a = row % 2 ? joint / 2 : joint; a < len - 0.02 * u; a += joint) seg(a, b - course, a, b, side);
      }
    }
  } else {
    // Palm fronds laid in overlapping rows down each slope, like scales: each
    // leaf pointing to the eaves with its midrib, the rows nearer the ridge
    // laid over those below, all kept within the roof.
    const leafLen = 0.15 * u;
    const leafWide = 0.07 * u;
    const gap = 0.16 * u;
    const rowStep = 0.18 * u;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, d);
    ctx.clip();
    for (const side of [-1, 1]) {
      const rows: number[] = [];
      for (let b = 0.04 * u; b < half; b += rowStep) rows.push(b);
      // From the eaves up, so each row nearer the ridge lies over the one below.
      for (let r = rows.length - 1; r >= 0; r--) {
        const leaves = new Path2D();
        const ribs = new Path2D();
        const b0 = rows[r];
        for (let a = r % 2 ? gap / 2 : 0; a <= len + gap / 2; a += gap) {
          const [cx, cy] = P(a, b0 + leafLen * 0.9, side);
          leaves.moveTo(cx + (along ? leafWide : leafLen), cy);
          leaves.ellipse(cx, cy, along ? leafWide : leafLen, along ? leafLen : leafWide, 0, 0, Math.PI * 2);
          const [r0x, r0y] = P(a, b0 + 0.02 * u, side);
          const [r1x, r1y] = P(a, b0 + leafLen * 1.7, side);
          ribs.moveTo(r0x, r0y);
          ribs.lineTo(r1x, r1y);
        }
        ctx.fillStyle = side < 0 ? st.lit : st.shade;
        ctx.fill(leaves);
        ctx.lineWidth = Math.max(1, 0.016 * u);
        ctx.strokeStyle = st.line;
        ctx.stroke(leaves);
        ctx.stroke(ribs);
      }
    }
    ctx.restore();
    ctx.beginPath();
  }
  ctx.stroke();
  // The ridge, and the eaves.
  ctx.strokeStyle = st.trim;
  ctx.lineWidth = Math.max(1, (st.roof === 'thatch' ? 0.07 : 0.045) * u);
  ctx.beginPath();
  if (along) ctx.moveTo(x, y + d / 2), ctx.lineTo(x + w, y + d / 2);
  else ctx.moveTo(x + w / 2, y), ctx.lineTo(x + w / 2, y + d);
  ctx.stroke();
  if (st.roof !== 'thatch') {
    ctx.lineWidth = Math.max(1, 0.04 * u);
    ctx.strokeRect(x, y, w, d);
  }
}

/**
 * Farms: a red barn with a gabled roof along its length, white trim on the
 * ridge, a barn door in the south wall and hay bales in the yard. Being
 * built, its frame fills in as the work goes on. With `open` the roof is
 * off: the barn floor, hay along the back wall, and the stalls.
 */
export function drawFarms(ctx: CanvasRenderingContext2D, farms: FarmSpot[], cell: number, scale: number, open: boolean): void {
  if (!farms.length) return;
  const u = cell;
  const far = cell < 10 * scale;
  for (const f of farms) {
    const b = f.door !== undefined ? workBox(f.w, f.h) : farmBox(f.w, f.h);
    const side = f.door ?? 2;
    const x = f.x + b.x * u;
    const y = f.y + b.y * u;
    const w = b.w * u;
    const d = b.h * u;
    if (f.progress >= 0) {
      // Being built: the frame, filling in.
      if (f.progress > 0) {
        ctx.fillStyle = styleOfMaterial(f.material)?.far ?? 'rgba(196, 92, 72, 0.55)';
        ctx.fillRect(x, y + d * (1 - f.progress), w, d * f.progress);
      }
      ctx.lineWidth = Math.max(scale, 0.05 * u);
      ctx.strokeStyle = '#8f3f32';
      ctx.setLineDash([0.1 * u, 0.07 * u]);
      ctx.strokeRect(x, y, w, d);
      ctx.setLineDash([]);
      if (!far && f.progress > 0) {
        ctx.fillStyle = 'rgba(40, 50, 60, 0.25)';
        ctx.fillRect(x, f.y + 0.03 * u, w, 0.07 * u);
        ctx.fillStyle = '#45a85a';
        ctx.fillRect(x, f.y + 0.03 * u, w * f.progress, 0.07 * u);
      }
      continue;
    }
    // Where along its wall the door is (one of any size may have it off the middle).
    const along = f.door !== undefined ? doorAlong(f.w, f.h, side, f.doorPos) * u : (side % 2 ? f.h : f.w) * u * 0.5;
    const at = side % 2 ? f.y + along : f.x + along;
    // The barn door is drawn after, over any pen or store cell by its wall.
    let door: [string, string] | null = null;
    const st = styleOfMaterial(f.material);
    const face = faceOf(st, BARN_FACE);
    const barn = () => {
      // Its shadow, and its tall south wall (the barn door is put in it after).
      castShadow(ctx, x, y, w, d, BARN_STOREYS * STOREY * u, u);
      facade(ctx, x, y, w, d, BARN_STOREYS, face, u, far, side === 2 ? at : null, 0.3, false, false);
      if (far) {
        ctx.fillStyle = st?.far ?? '#b8463a';
        ctx.fillRect(x, y, w, d);
        return;
      }
      const wide = w >= d;
      if (open) {
        const wall = 0.06 * u;
        ctx.fillStyle = st?.wall ?? '#9c4a3a';
        ctx.fillRect(x, y, w, d);
        ctx.fillStyle = st?.floor ?? '#eadbb8';
        ctx.fillRect(x + wall, y + wall, w - 2 * wall, d - 2 * wall);
        const [ox, oy, ow, oh] = doorRect(x, y, w, d, side, u, wall + 2, -wall - 1, at);
        ctx.fillRect(ox, oy, ow, oh);
        // Empty inside until its threshing floors and pens are built.
        return;
      }
      if (st) {
        // Of a material: its roof, a hay loft hatch on the ridge, and the barn door.
        materialRoof(ctx, x, y, w, d, wide ? 'x' : 'y', st, u);
        ctx.fillStyle = st.edge;
        ctx.fillRect(x + w / 2 - 0.1 * u, y + d / 2 - 0.1 * u, 0.2 * u, 0.2 * u);
        ctx.strokeStyle = st.trim;
        ctx.lineWidth = Math.max(1, 0.025 * u);
        ctx.strokeRect(x + w / 2 - 0.1 * u, y + d / 2 - 0.1 * u, 0.2 * u, 0.2 * u);
        door = [st.wall, 'rgba(0, 0, 0, 0.45)'];
        return;
      }
      // The roof: two slopes either side of the ridge, the sunny one lighter.
      ctx.fillStyle = '#c4473a';
      if (wide) ctx.fillRect(x, y, w, d / 2);
      else ctx.fillRect(x, y, w / 2, d);
      ctx.fillStyle = '#a63a2f';
      if (wide) ctx.fillRect(x, y + d / 2, w, d / 2);
      else ctx.fillRect(x + w / 2, y, w / 2, d);
      // Roof boards, the white ridge and eaves, and a vent on the ridge.
      ctx.strokeStyle = 'rgba(90, 20, 14, 0.25)';
      ctx.lineWidth = Math.max(1, 0.025 * u);
      ctx.beginPath();
      const step = 0.22 * u;
      if (wide) for (let bx = x + step; bx < x + w - 0.05 * u; bx += step) ctx.moveTo(bx, y), ctx.lineTo(bx, y + d);
      else for (let by = y + step; by < y + d - 0.05 * u; by += step) ctx.moveTo(x, by), ctx.lineTo(x + w, by);
      ctx.stroke();
      ctx.strokeStyle = '#f4efe6';
      ctx.lineWidth = Math.max(1, 0.05 * u);
      ctx.strokeRect(x, y, w, d);
      ctx.beginPath();
      if (wide) ctx.moveTo(x, y + d / 2), ctx.lineTo(x + w, y + d / 2);
      else ctx.moveTo(x + w / 2, y), ctx.lineTo(x + w / 2, y + d);
      ctx.stroke();
      ctx.fillStyle = '#f4efe6';
      ctx.fillRect(x + w / 2 - 0.12 * u, y + d / 2 - 0.12 * u, 0.24 * u, 0.24 * u);
      ctx.fillStyle = '#7a2f22';
      ctx.fillRect(x + w / 2 - 0.07 * u, y + d / 2 - 0.07 * u, 0.14 * u, 0.14 * u);
      // The barn door (on the dark south side, or the side it was put on): white frame and cross.
      door = ['#8f3a2e', '#f4efe6'];
    };
    // Animal pens are fenced in the open; threshing floors stand under the barn roof and show only with the roofs off.
    ctx.save();
    clipYard(ctx, f.x, f.y, f.w, f.h, f.pens ?? 0, u);
    barn();
    ctx.restore();
    if (f.pens) drawPens(ctx, f.x, f.y, f.w, f.h, f.pens, u, far);
    if (f.spots && open) drawWorkSpots(ctx, 'farm', f.x, f.y, f.w, f.h, f.spots, u, far);
    if (door && !far) {
      // In the south wall, or on a side the view does not show.
      const tall = BARN_STOREYS * STOREY * u;
      const half = Math.max(x + 0.15 * u, Math.min(x + w - 0.15 * u, at));
      if (side === 2) barnDoor(ctx, [half - 0.15 * u, y + d + tall - 0.22 * u, 0.3 * u, 0.22 * u], side, door[0], door[1], u);
      else sideEntrance(ctx, x, y, w, d, tall, side, side === 0 ? half : Math.max(y + 0.15 * u, Math.min(y + d - 0.15 * u, at)), u, face);
    }
  }
}

/** The south wall of a sawmill or a workshop of the old look: brown boards. */
const SHED_FACE: Face = { wall: '#8a5a34', courses: 'boards', line: 'rgba(40, 20, 5, 0.4)', glass: '#2f2a24', frame: '#f4efe6', door: '#4f3320' };

/** The round wall of a mill's tower of the old look: grey stone. */
const TOWER_FACE: Face = { wall: '#9a978e', courses: 'blocks', line: 'rgba(40, 38, 34, 0.35)', glass: '#2f3b45', frame: '#f4efe6', door: '#4f3a2b' };
/** The south wall of a bakery of the old look: red brick. */
const BAKERY_FACE: Face = { wall: '#b4553a', courses: 'blocks', line: 'rgba(70, 20, 10, 0.35)', glass: '#3a2a26', frame: '#f4efe6', door: '#5c3b22' };

/** A barn is a storey and a half tall: a row of windows, and the hay loft above. */
const BARN_STOREYS = 1.5;
/** The south wall of a barn of the old look: red boards. */
const BARN_FACE: Face = { wall: '#a8443a', courses: 'boards', line: 'rgba(60, 15, 10, 0.35)', glass: '#3a2a26', frame: '#f4efe6', door: '#8f3a2e' };

/** A barn door 0.36 cells wide on side `side` of the barn at (x, y), w × d: `depth` deep (0.1 cells by default), `shift` out from the wall. */
function doorRect(x: number, y: number, w: number, d: number, side: number, u: number, depth = 0.1 * u, shift = 0, at?: number): [number, number, number, number] {
  const half = 0.18 * u;
  // Its middle: at `at` along the wall (x for the north and south walls, y for the others), kept off the corners; the middle of the wall if not given.
  const cx = at === undefined ? x + w / 2 : Math.max(x + half, Math.min(x + w - half, at));
  const cy = at === undefined ? y + d / 2 : Math.max(y + half, Math.min(y + d - half, at));
  if (side === 0) return [cx - half, y - depth - shift, 2 * half, depth];
  if (side === 1) return [x + w + shift, cy - half, depth, 2 * half];
  if (side === 3) return [x - depth - shift, cy - half, depth, 2 * half];
  return [cx - half, y + d + shift, 2 * half, depth];
}

/**
 * The animal pens of a farm of any size at (x, y), w × h cells: on each of
 * its cells in `pens` (bit r × w + c) trodden earth with a water trough,
 * the pens fenced round where they do not meet another pen.
 */
function drawPens(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, pens: number, u: number, far: boolean): void {
  const pen = (c: number, r: number) => c >= 0 && r >= 0 && c < w && r < h && (pens & (1 << (r * w + c))) !== 0;
  const inset = 0.08 * u;
  for (let k = 0; k < w * h; k++) {
    if (!(pens & (1 << k))) continue;
    const c = k % w;
    const r = Math.floor(k / w);
    const px = x + c * u;
    const py = y + r * u;
    // The earth, reaching on into a pen next door.
    const x0 = px + (pen(c - 1, r) ? 0 : inset);
    const y0 = py + (pen(c, r - 1) ? 0 : inset);
    const x1 = px + u - (pen(c + 1, r) ? 0 : inset);
    const y1 = py + u - (pen(c, r + 1) ? 0 : inset);
    ctx.fillStyle = '#b89a66';
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    if (far) continue;
    // Straw strewn about, and a trough of water by the back fence.
    ctx.strokeStyle = 'rgba(232, 195, 90, 0.8)';
    ctx.lineWidth = Math.max(1, 0.025 * u);
    ctx.beginPath();
    for (let s = 0; s < 5; s++) {
      const sx = px + (0.22 + ((s * 37 + k * 11) % 60) / 100) * u;
      const sy = py + (0.4 + ((s * 53 + k * 7) % 45) / 100) * u;
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 0.1 * u, sy + (s % 2 ? 0.03 : -0.03) * u);
    }
    ctx.stroke();
    ctx.fillStyle = '#7a5230';
    ctx.fillRect(px + 0.28 * u, py + 0.16 * u, 0.44 * u, 0.13 * u);
    ctx.fillStyle = '#5fa7d6';
    ctx.fillRect(px + 0.31 * u, py + 0.185 * u, 0.38 * u, 0.08 * u);
    // The fence: rails along its outer sides, a post at each end.
    const rail = Math.max(1, 0.045 * u);
    ctx.strokeStyle = '#6b4526';
    ctx.lineWidth = rail;
    ctx.beginPath();
    const sides: [boolean, number, number, number, number][] = [
      [!pen(c, r - 1), x0, y0, x1, y0],
      [!pen(c + 1, r), x1, y0, x1, y1],
      [!pen(c, r + 1), x0, y1, x1, y1],
      [!pen(c - 1, r), x0, y0, x0, y1],
    ];
    for (const [on, ax, ay, bx, by] of sides) if (on) ctx.moveTo(ax, ay), ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.fillStyle = '#4e321b';
    const post = 0.07 * u;
    for (const [on, ax, ay, bx, by] of sides) {
      if (!on) continue;
      ctx.fillRect(ax - post / 2, ay - post / 2, post, post);
      ctx.fillRect(bx - post / 2, by - post / 2, post, post);
    }
  }
}

/** A barn door: filled, framed, and crossed. */
function barnDoor(ctx: CanvasRenderingContext2D, [dx, dy, dw, dh]: [number, number, number, number], _side: number, fill: string, line: string, u: number): void {
  ctx.fillStyle = fill;
  ctx.fillRect(dx, dy, dw, dh);
  ctx.strokeStyle = line;
  ctx.lineWidth = Math.max(1, 0.025 * u);
  ctx.strokeRect(dx, dy, dw, dh);
  ctx.beginPath();
  ctx.moveTo(dx, dy);
  ctx.lineTo(dx + dw, dy + dh);
  ctx.moveTo(dx + dw, dy);
  ctx.lineTo(dx, dy + dh);
  ctx.stroke();
}

/** A sawmill on screen: its north-west corner in device pixels; `progress` while it is being built (0–1), or -1 once it stands. */
export interface SawmillSpot {
  x: number;
  y: number;
  progress: number;
  /** What it is built of (see looks.ts; 0 any: the old look). */
  material?: number;
  /** Its cells with a sawhorse (a sawyer works at each), under its roof: bit r × w + c. */
  spots?: number;
  /** One of any size (see FREE_WORKS): its cells across and down, the side its door is on and where along it. */
  w?: number;
  h?: number;
  door?: number;
  doorPos?: number;
}

/**
 * Sawmills: a timber shed with a plank roof along its length, its door to
 * the south onto a saw horse with a log across it (the logs the workers
 * bring in lie on the ground round it, see drawItems). Being built, its
 * frame fills in. With `open` the roof is off: the floor, the saw bench
 * with its round blade and a log on it.
 */
export function drawSawmills(ctx: CanvasRenderingContext2D, mills: SawmillSpot[], cell: number, scale: number, open: boolean): void {
  if (!mills.length) return;
  const u = cell;
  const far = cell < 10 * scale;
  for (const m of mills) {
    const b = m.door !== undefined ? workBox(m.w ?? 2, m.h ?? 2) : SAWMILL_BOX;
    const cw = m.w ?? SAWMILL_SIZE_CELLS;
    const ch = m.h ?? SAWMILL_SIZE_CELLS;
    const x = m.x + b.x * u;
    const y = m.y + b.y * u;
    const w = b.w * u;
    const d = b.h * u;
    if (m.progress >= 0) {
      if (m.progress > 0) {
        ctx.fillStyle = styleOfMaterial(m.material)?.far ?? 'rgba(176, 122, 72, 0.6)';
        ctx.fillRect(x, y + d * (1 - m.progress), w, d * m.progress);
      }
      ctx.lineWidth = Math.max(scale, 0.05 * u);
      ctx.strokeStyle = '#6e4a2a';
      ctx.setLineDash([0.1 * u, 0.07 * u]);
      ctx.strokeRect(x, y, w, d);
      ctx.setLineDash([]);
      if (!far && m.progress > 0) {
        ctx.fillStyle = 'rgba(40, 50, 60, 0.25)';
        ctx.fillRect(x, m.y + 0.03 * u, w, 0.07 * u);
        ctx.fillStyle = '#45a85a';
        ctx.fillRect(x, m.y + 0.03 * u, w * m.progress, 0.07 * u);
      }
      continue;
    }
    const spots = m.spots ?? 0;
    // Its door: to the south in the middle on the old 2 × 2, where it was put on one of any size.
    const side = m.door ?? 2;
    const along = m.door !== undefined ? doorAlong(cw, ch, side, m.doorPos) * u : (side % 2 ? d : w) / 2;
    const at = m.door !== undefined ? (side % 2 ? m.y : m.x) + along : (side % 2 ? y : x) + along;
    const doorX = Math.max(x + 0.2 * u, Math.min(x + w - 0.2 * u, at));
    const st = styleOfMaterial(m.material);
    const face = faceOf(st, SHED_FACE);
    const shed = () => {
      // Its shadow and its south wall, a wide door onto the yard when it is on that side.
      castShadow(ctx, x, y, w, d, STOREY * u, u);
      facade(ctx, x, y, w, d, 1, face, u, far, side === 2 ? doorX : null, 0.36, false, false);
      if (!far && side === 2) barnDoor(ctx, [doorX - 0.18 * u, y + d + STOREY * u - 0.16 * u, 0.36 * u, 0.16 * u], 2, face.door, face.frame, u);
      if (far) {
        ctx.fillStyle = st?.far ?? '#a5713f';
        ctx.fillRect(x, y, w, d);
        return;
      }
      if (open) {
        const wall = 0.06 * u;
        ctx.fillStyle = st?.wall ?? '#7a5232';
        ctx.fillRect(x, y, w, d);
        ctx.fillStyle = st?.floor ?? '#e9d6b0';
        ctx.fillRect(x + wall, y + wall, w - 2 * wall, d - 2 * wall);
        ctx.fillRect(x + w / 2 - 0.16 * u, y + d - wall - 1, 0.32 * u, wall + 2);
        // Empty inside until its sawhorses are built.
        return;
      }
      if (st) materialRoof(ctx, x, y, w, d, 'x', st, u);
      else {
      // The plank roof, gabled along its length, the sunny side lighter.
      ctx.fillStyle = '#b8824e';
      ctx.fillRect(x, y, w, d / 2);
      ctx.fillStyle = '#986537';
      ctx.fillRect(x, y + d / 2, w, d / 2);
      ctx.strokeStyle = 'rgba(70, 40, 16, 0.3)';
      ctx.lineWidth = Math.max(1, 0.025 * u);
      ctx.beginPath();
      for (let bx = x + 0.2 * u; bx < x + w - 0.05 * u; bx += 0.2 * u) ctx.moveTo(bx, y), ctx.lineTo(bx, y + d);
      ctx.stroke();
      ctx.strokeStyle = '#f4efe6';
      ctx.lineWidth = Math.max(1, 0.05 * u);
      ctx.strokeRect(x, y, w, d);
      ctx.beginPath();
      ctx.moveTo(x, y + d / 2);
      ctx.lineTo(x + w, y + d / 2);
      ctx.stroke();
      }
      // A round saw blade on the gable, the sawmill's sign.
      ctx.fillStyle = '#d5dde4';
      ctx.strokeStyle = '#6b7782';
      ctx.lineWidth = Math.max(1, 0.025 * u);
      ctx.beginPath();
      star(ctx, x + w / 2, y + d / 2, Math.min(0.2 * u, w * 0.3), Math.min(0.16 * u, w * 0.24), 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#6b7782';
      ctx.beginPath();
      ctx.arc(x + w / 2, y + d / 2, 0.05 * u, 0, Math.PI * 2);
      ctx.fill();
    };
    // Its sawhorses stand under its roof: they show only with the roofs off.
    shed();
    if (spots && open) drawWorkSpots(ctx, 'sawmill', m.x, m.y, cw, ch, spots, u, far);
    // A door on a side the view does not show from the south.
    if (!far && side !== 2) sideEntrance(ctx, x, y, w, d, STOREY * u, side, side === 0 ? doorX : Math.max(y + 0.15 * u, Math.min(y + d - 0.15 * u, at)), u, face);
  }
}

/** A mill, a bakery or a port on screen: its north-west corner in device pixels, which it is, its cells across and down, and `progress` while it is being built (0–1), or -1 once it stands. */
export interface WorkshopSpot {
  x: number;
  y: number;
  kind: 'mill' | 'bakery' | 'port';
  w: number;
  h: number;
  /** A port: the side of the shore it is fastened to. */
  shore?: number;
  progress: number;
  /** What it is built of (see looks.ts; 0 any: the old look). */
  material?: number;
  /** A mill or a bakery of any size: the side its door is on (0 north, 1 east, 2 south, 3 west), and its cells that hold what it makes (bit r × w + c). */
  door?: number;
  /** Where along that side the door is, in half cells (see doorAlong); none, in the middle. */
  doorPos?: number;
  yard?: number;
  /** A bakery of any size: its cells with an oven (bit r × w + c), a chimney on the roof over each; a mill: its cells with millstones, a tower with sails over each. */
  ovens?: number;
  /** A fishing pier of any size: its cells with a fishing place (a fisher sits at each), bit r × w + c. */
  spots?: number;
}

/** Cells across and down of a sawmill. */
const SAWMILL_SIZE_CELLS = 2;

/**
 * The work places of a farm, a sawmill or a fishing pier at (x, y), w × h
 * cells, on its cells in `mask` (bit r × w + c), a worker at each: a
 * farm's threshing floor (a round of trodden clay, sheaves by it and a
 * flail), a sawmill's sawhorse in the open (a log across it, a bow saw and
 * sawdust), a pier's fishing place (a bench at the edge of the deck, a rod
 * out over the water and a bucket). `shore`: the pier's side made fast to
 * the shore; the rods point away from it.
 */
function drawWorkSpots(ctx: CanvasRenderingContext2D, kind: 'farm' | 'sawmill' | 'port', x: number, y: number, w: number, h: number, mask: number, u: number, far: boolean, shore = 2): void {
  const line = Math.max(1, 0.03 * u);
  for (let k = 0; k < w * h; k++) {
    if (!(mask & (1 << k))) continue;
    const px = x + (k % w) * u;
    const py = y + Math.floor(k / w) * u;
    const cx = px + 0.5 * u;
    const cy = py + 0.5 * u;
    if (kind === 'farm') {
      ctx.fillStyle = '#cdb07a';
      ctx.fillRect(px + 0.06 * u, py + 0.06 * u, 0.88 * u, 0.88 * u);
      ctx.fillStyle = '#b8955c';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 0.04 * u, 0.36 * u, 0.32 * u, 0, 0, Math.PI * 2);
      ctx.fill();
      if (far) continue;
      ctx.strokeStyle = '#8f6d3d';
      ctx.lineWidth = line;
      ctx.stroke();
      // Grain threshed out on the floor.
      ctx.fillStyle = '#ecd27a';
      for (let g = 0; g < 9; g++) {
        const a = g * 2.4 + k;
        const r = (0.08 + ((g * 37) % 20) / 100) * u;
        ctx.fillRect(cx + Math.cos(a) * r, cy + 0.04 * u + Math.sin(a) * r * 0.85, Math.max(1, 0.035 * u), Math.max(1, 0.035 * u));
      }
      // Two sheaves by the floor: bundles bound round the middle.
      for (const [sx, sy] of [
        [px + 0.18 * u, py + 0.2 * u],
        [px + 0.8 * u, py + 0.24 * u],
      ]) {
        ctx.fillStyle = '#e3bf4f';
        ctx.beginPath();
        ctx.ellipse(sx, sy, 0.08 * u, 0.12 * u, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#9b7a2c';
        ctx.fillRect(sx - 0.08 * u, sy - 0.015 * u, 0.16 * u, 0.03 * u);
      }
      // The flail lies on it or swings in the thresher's hands (see drawSpotEffects).
    } else if (kind === 'sawmill') {
      ctx.fillStyle = '#b9935d';
      ctx.fillRect(px + 0.06 * u, py + 0.06 * u, 0.88 * u, 0.88 * u);
      ctx.fillStyle = 'rgba(226, 192, 128, 0.85)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 0.12 * u, 0.32 * u, 0.16 * u, 0, 0, Math.PI * 2);
      ctx.fill();
      if (far) continue;
      // The sawhorse: two crossed pairs of legs, a log across them.
      ctx.strokeStyle = '#6e4a2a';
      ctx.lineWidth = Math.max(1, 0.04 * u);
      ctx.beginPath();
      for (const hx of [px + 0.3 * u, px + 0.7 * u]) {
        ctx.moveTo(hx - 0.07 * u, cy - 0.12 * u);
        ctx.lineTo(hx + 0.07 * u, cy + 0.16 * u);
        ctx.moveTo(hx + 0.07 * u, cy - 0.12 * u);
        ctx.lineTo(hx - 0.07 * u, cy + 0.16 * u);
      }
      ctx.stroke();
      ctx.fillStyle = '#9b6a3e';
      ctx.strokeStyle = '#5c3b22';
      ctx.lineWidth = line;
      ctx.beginPath();
      roundRect(ctx, px + 0.12 * u, cy - 0.06 * u, 0.76 * u, 0.12 * u, 0.06 * u);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e2c08a';
      ctx.beginPath();
      ctx.ellipse(px + 0.12 * u, cy, 0.03 * u, 0.06 * u, 0, 0, Math.PI * 2);
      ctx.fill();
      // The bow saw rests on the log or cuts it (see drawSpotEffects).
    } else {
      if (far) continue;
      // Away from the shore: where the rod reaches out over the water.
      const [ox, oy] = [[0, 1], [-1, 0], [0, -1], [1, 0]][shore % 4];
      const bx = cx + ox * 0.2 * u;
      const by = cy + oy * 0.2 * u;
      // The bench.
      ctx.fillStyle = '#7a5230';
      ctx.fillRect(bx - 0.14 * u, by - 0.06 * u, 0.28 * u, 0.12 * u);
      // The bucket.
      ctx.fillStyle = '#8a9aa6';
      ctx.strokeStyle = '#55636e';
      ctx.lineWidth = line;
      ctx.beginPath();
      ctx.arc(cx - oy * 0.24 * u - ox * 0.1 * u, cy + ox * 0.24 * u - oy * 0.1 * u, 0.07 * u, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // The rod out over the water, its line and float.
      const tx = cx + ox * 0.9 * u + oy * 0.2 * u;
      const ty = cy + oy * 0.9 * u - ox * 0.2 * u;
      ctx.strokeStyle = '#5c3b22';
      ctx.lineWidth = Math.max(1, 0.025 * u);
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(240, 240, 240, 0.8)';
      ctx.lineWidth = Math.max(1, 0.012 * u);
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx + ox * 0.12 * u, ty + oy * 0.12 * u + 0.1 * u);
      ctx.stroke();
      ctx.fillStyle = '#d8402f';
      ctx.beginPath();
      ctx.arc(tx + ox * 0.12 * u, ty + oy * 0.12 * u + 0.1 * u, 0.03 * u, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** A tower over a millstone of a mill of any size: its radius in cells, and its sails' size (1: those of the old mill). */
const MILLSTONE_TOWER = 0.3;
const MILLSTONE_SAILS = 0.5;
/** Where the millstones of a mill of any size stand, in pixels: in the middle of each of their cells. */
export function millstoneSpots(x: number, y: number, w: number, stones: number, u: number): [number, number][] {
  const out: [number, number][] = [];
  for (let k = 0; k < 9; k++) if (stones & (1 << k)) out.push([x + ((k % w) + 0.5) * u, y + (Math.floor(k / w) + 0.5) * u]);
  return out;
}

/** Where the ovens of a bakery of any size stand, in pixels: the back of each oven cell, its baker in front of it. */
export function ovenSpots(x: number, y: number, w: number, ovens: number, u: number): [number, number][] {
  const out: [number, number][] = [];
  for (let k = 0; k < 9; k++) if (ovens & (1 << k)) out.push([x + ((k % w) + 0.5) * u, y + (Math.floor(k / w) + 0.36) * u]);
  return out;
}

/**
 * Where the parts of a mill or a bakery of any size stand, in pixels from
 * its north-west corner at (x, y), cells `u` across: its walls, the
 * biggest block of its cells not kept for what it makes (where the mill's
 * tower rises and the bakery's oven stands), and its chimney.
 */
export function workParts(x: number, y: number, w: number, h: number, door: number, yard: number, u: number) {
  const box = workBox(w, h);
  const free = (c: number, r: number) => !(yard & (1 << (r * w + c)));
  // The biggest block of cells free of the store: most cells, then the squarest, then the one furthest from the door.
  let core = { c: 0, r: 0, w: 1, h: 1 };
  let best = -Infinity;
  for (let r0 = 0; r0 < h; r0++)
    for (let c0 = 0; c0 < w; c0++)
      for (let r1 = r0; r1 < h; r1++)
        for (let c1 = c0; c1 < w; c1++) {
          let ok = true;
          for (let r = r0; r <= r1 && ok; r++) for (let c = c0; c <= c1 && ok; c++) ok = free(c, r);
          if (!ok) continue;
          const cw = c1 - c0 + 1;
          const ch = r1 - r0 + 1;
          const back = door === 0 ? r0 : door === 2 ? h - 1 - r1 : door === 1 ? w - 1 - c1 : c0;
          const score = cw * ch * 10 - Math.abs(cw - ch) * 2 + back * 0.1;
          if (score > best) {
            best = score;
            core = { c: c0, r: r0, w: cw, h: ch };
          }
        }
  const cx = x + (core.c + core.w / 2) * u;
  const cy = y + (core.r + core.h / 2) * u;
  // A round tower in the block, as wide as it allows.
  const radius = Math.min(core.w, core.h) * 0.36 * u;
  // The chimney: on the roof over the oven, towards the back wall from the door.
  const [bx, by] = [[0, -1], [1, 0], [0, 1], [-1, 0]][(door + 2) % 4];
  const reach = 0.28;
  const chx = cx + bx * (core.w / 2 - reach) * u + (bx ? 0 : (core.w / 2 - reach) * u * 0.6);
  const chy = cy + by * (core.h / 2 - reach) * u + (by ? 0 : -(core.h / 2 - reach) * u * 0.6);
  return { bx: x + box.x * u, by: y + box.y * u, bw: box.w * u, bd: box.h * u, cx, cy, radius, chx, chy, core };
}

/** Cuts the cells of a mill or a bakery kept for what it makes out of what is drawn next (restore the context after). */
function clipYard(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, yard: number, u: number): void {
  if (!yard) return;
  const path = new Path2D();
  path.rect(x - u, y - u, (w + 2) * u, (h + 2) * u);
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) if (yard & (1 << (r * w + c))) path.rect(x + c * u, y + r * u, u, u);
  ctx.clip(path, 'evenodd');
}

/** A built mill or bakery whose animated parts (turning sails, chimney smoke) are drawn on the live top layer. */
export interface WorkshopEffectSpot {
  x: number;
  y: number;
  kind: 'mill' | 'bakery';
  /** Whether a miller is grinding or a baker is baking inside right now. */
  working: boolean;
  /** Deterministic phase offset (radians / cycle) so neighbouring mills and bakeries do not move in lockstep. */
  phase: number;
  /** One of any size: its cells, its door's side and its store cells (see WorkshopSpot). */
  w?: number;
  h?: number;
  door?: number;
  yard?: number;
  ovens?: number;
  /** The middles of the cells round it with millstones or ovens built out of doors (see drawRound). */
  round?: [number, number][];
  /** Which of its millstones or ovens someone works at now: inside it first, then round it (see spotPoints in stores.ts). */
  busy?: number;
}

function drawMillSails(ctx: CanvasRenderingContext2D, cx: number, cy: number, u: number, line: number, turn: number, size = 1): void {
  const arm = 0.95 * u * size;
  ctx.lineCap = 'round';
  for (let k = 0; k < 4; k++) {
    const a = turn + (k * Math.PI) / 2;
    const ux = Math.cos(a);
    const uy = Math.sin(a);
    // The sail: a frame of slats along the arm, to one side of it.
    const s0 = 0.18 * u;
    const corners: [number, number][] = [
      [cx + ux * s0, cy + uy * s0],
      [cx + ux * arm, cy + uy * arm],
      [cx + ux * arm - uy * 0.16 * u, cy + uy * arm + ux * 0.16 * u],
      [cx + ux * s0 - uy * 0.16 * u, cy + uy * s0 + ux * 0.16 * u],
    ];
    ctx.fillStyle = 'rgba(244, 236, 214, 0.92)';
    ctx.beginPath();
    corners.forEach(([px, py], j) => (j ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#7a5a3a';
    ctx.lineWidth = line;
    ctx.stroke();
    ctx.beginPath();
    for (let t = 0.3; t < 0.95; t += 0.13) {
      const px = cx + ux * arm * t;
      const py = cy + uy * arm * t;
      ctx.moveTo(px, py);
      ctx.lineTo(px - uy * 0.16 * u, py + ux * 0.16 * u);
    }
    ctx.stroke();
    // The arm itself.
    ctx.strokeStyle = '#5c3b22';
    ctx.lineWidth = Math.max(1, 0.045 * u);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + ux * arm, cy + uy * arm);
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
  ctx.fillStyle = '#3d2b1e';
  ctx.beginPath();
  ctx.arc(cx, cy, 0.07 * u, 0, Math.PI * 2);
  ctx.fill();
}

function drawBakerySmoke(ctx: CanvasRenderingContext2D, chx: number, chy: number, u: number, time: number, phase: number): void {
  for (let k = 0; k < 4; k++) {
    const t = (time * 0.42 + phase + k / 4) % 1;
    const sway = Math.sin((t * 2.2 + phase) * Math.PI) * 0.06 * u;
    ctx.fillStyle = `rgba(240, 242, 245, ${(0.62 * Math.sin(t * Math.PI)).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(chx + 0.28 * u * t + sway, chy - 0.12 * u - 0.56 * u * t, (0.06 + 0.13 * t) * u, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Animated parts of built mills and bakeries drawn on the top overlay canvas:
 * mill sails turn smoothly while grinding (and stand still when idle), and
 * bakeries puff chimney smoke (or glow in the oven with roofs off) while baking.
 */
export function drawWorkshopEffects(
  ctx: CanvasRenderingContext2D,
  spots: WorkshopEffectSpot[],
  cell: number,
  scale: number,
  open: boolean,
  time: number,
): void {
  if (!spots.length || cell < 10 * scale) return;
  const u = cell;
  const b = SAWMILL_BOX;
  const line = Math.max(1, 0.025 * u);
  for (const m of spots) {
    if (m.door !== undefined) {
      if (m.kind === 'mill') {
        const turn = m.working ? time * 1.15 + m.phase : 0.4;
        // Each millstone's sails turn while a miller grinds at it.
        const inner = m.ovens ? millstoneSpots(m.x, m.y, m.w ?? 1, m.ovens, u) : [];
        const at = (k: number, off: number) => (m.busy === undefined ? turn : m.busy & (1 << k) ? time * 1.15 + m.phase : 0.4) + off;
        ctx.save();
        if (open) ctx.globalAlpha = 0.42;
        // Millstones inside turn under the roof; only the windmills round it show their sails.
        // Those of the small towers built round it.
        (m.round ?? []).forEach(([sx, sy], k) => drawMillSails(ctx, sx, sy, u, line, at(inner.length + k, (k + 1) * 0.7), MILLSTONE_SAILS));
        ctx.restore();
      } else if (m.working) {
        // Each oven glows (roof off), or smoke goes up each chimney, while a baker bakes at it.
        const spots: [number, number][] = m.ovens ? ovenSpots(m.x, m.y, m.w ?? 1, m.ovens, u) : [];
        const busy = (k: number) => m.busy === undefined || (m.busy & (1 << k)) !== 0;
        spots.forEach(([ox, oy], k) => {
          if (!busy(k)) return;
          if (open) {
            const pulse = 0.55 + 0.35 * Math.sin(time * 7 + m.phase * 6 + k);
            ctx.fillStyle = `rgba(255, 198, 66, ${pulse.toFixed(3)})`;
            roundRectFill(ctx, ox - 0.11 * u, oy - 0.05 * u, 0.22 * u, 0.1 * u, 0.05 * u);
          } else drawBakerySmoke(ctx, ox, oy, u, time, m.phase + k * 1.7);
        });
        // The ovens out of doors: fire in the mouth and smoke from the chimney, roofs or not.
        (m.round ?? []).forEach(([ox, oy], k) => {
          if (m.busy !== undefined && !(m.busy & (1 << ((m.ovens ? spots.length : 0) + k)))) return;
          const pulse = 0.55 + 0.35 * Math.sin(time * 7 + m.phase * 6 + k + 3);
          ctx.fillStyle = `rgba(255, 168, 56, ${pulse.toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(ox + OUTDOOR_MOUTH[0] * u, oy + OUTDOOR_MOUTH[1] * u, 0.07 * u, 0.05 * u, 0, Math.PI, 0);
          ctx.fill();
          drawBakerySmoke(ctx, ox + OUTDOOR_CHIMNEY[0] * u, oy + (OUTDOOR_CHIMNEY[1] - 0.06) * u, u, time, m.phase + (k + 3) * 1.7);
        });
      }
      continue;
    }
    const x = m.x + b.x * u;
    const y = m.y + b.y * u;
    const w = b.w * u;
    const d = b.h * u;
    if (m.kind === 'mill') {
      const cx = x + w / 2;
      const cy = y + d / 2;
      const turn = m.working ? time * 1.15 + m.phase : 0.4;
      if (open) {
        ctx.save();
        ctx.globalAlpha = 0.42;
        drawMillSails(ctx, cx, cy, u, line, turn);
        ctx.restore();
      } else {
        drawMillSails(ctx, cx, cy, u, line, turn);
      }
      continue;
    }
    if (!m.working) continue;
    if (open) {
      // Glowing oven flame pulsing gently inside the open bakery.
      const wall = 0.07 * u;
      const pulse = 0.55 + 0.35 * Math.sin(time * 7 + m.phase * 6);
      ctx.fillStyle = `rgba(255, 198, 66, ${pulse.toFixed(3)})`;
      roundRectFill(ctx, x + 0.34 * u, y + wall + 0.29 * u, 0.22 * u, 0.1 * u, 0.05 * u);
    } else {
      const chx = x + w * 0.76;
      const chy = y + d * 0.2;
      drawBakerySmoke(ctx, chx, chy, u, time, m.phase);
    }
  }
}

/** A mill tower's roof of a material: a cone of straw, shingles, fronds or slates, or flat inside battlements for sandstone. */
function coneRoof(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, st: BuildStyle, u: number): void {
  if (st.roof === 'flat') {
    ctx.fillStyle = st.trim;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = st.lit;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 0.09 * u, 0, Math.PI * 2);
    ctx.fill();
    // Battlements round the rim.
    ctx.fillStyle = st.edge;
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      ctx.fillRect(cx + Math.cos(a) * (r - 0.045 * u) - 0.035 * u, cy + Math.sin(a) * (r - 0.045 * u) - 0.035 * u, 0.07 * u, 0.07 * u);
    }
    return;
  }
  const roof = ctx.createRadialGradient(cx - 0.18 * u, cy - 0.18 * u, 0.02 * u, cx, cy, r);
  roof.addColorStop(0, st.lit);
  roof.addColorStop(1, st.shade);
  ctx.fillStyle = roof;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = st.line;
  ctx.lineWidth = Math.max(1, 0.022 * u);
  ctx.beginPath();
  if (st.roof === 'slate' || st.roof === 'shingle') {
    // Rings of slates or shingles round the cone.
    for (let k = r - 0.1 * u; k > 0.1 * u; k -= 0.1 * u) {
      ctx.moveTo(cx + k, cy);
      ctx.arc(cx, cy, k, 0, Math.PI * 2);
    }
  } else {
    // Straw or fronds running down from the top.
    const n = st.roof === 'thatch' ? 28 : 12;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      ctx.moveTo(cx + Math.cos(a) * 0.08 * u, cy + Math.sin(a) * 0.08 * u);
      ctx.lineTo(cx + Math.cos(a) * (r - 0.02 * u), cy + Math.sin(a) * (r - 0.02 * u));
    }
  }
  ctx.stroke();
  ctx.strokeStyle = st.roof === 'thatch' || st.roof === 'frond' ? st.trim : '#f4efe6';
  ctx.lineWidth = Math.max(1, 0.05 * u);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
}

/**
 * Mills and bakeries, 2 × 2 cells with their door to the south. A mill: a
 * round tower of grey stone under a dark cone roof, with four sails of
 * slats on a cross turning in the wind. A bakery: a house of red brick
 * under a tiled roof, a chimney with a puff of smoke and a loaf hung over
 * the door. Being built, their frame fills in as a sawmill's does. With
 * `open` the roof is off: a mill's millstones, a bakery's oven and table.
 * `time` (seconds) turns the sails and puffs the smoke; `cold` (nobody
 * left to bake) puts the fire out; `skipEffects` omits sails/smoke when
 * `drawWorkshopEffects` draws them live on the top layer.
 */
export function drawWorkshops(
  ctx: CanvasRenderingContext2D,
  all: WorkshopSpot[],
  cell: number,
  scale: number,
  open: boolean,
  time: number,
  cold = false,
  skipEffects = false,
): void {
  if (!all.length) return;
  const ports = all.filter((m) => m.kind === 'port');
  drawPorts(ctx, ports, cell, scale, open);
  for (const m of ports) if (m.progress < 0 && m.spots) drawWorkSpots(ctx, 'port', m.x, m.y, m.w, m.h, m.spots, cell, cell < 10 * scale, m.shore ?? 2);
  const shops = all.filter((m) => m.kind !== 'port');
  const u = cell;
  const far = cell < 10 * scale;
  const b = SAWMILL_BOX;
  const line = Math.max(1, 0.025 * u);
  for (const m of shops) {
    const mill = m.kind === 'mill';
    const any = m.door !== undefined;
    const box = any ? workBox(m.w, m.h) : b;
    const x = m.x + box.x * u;
    const y = m.y + box.y * u;
    const w = box.w * u;
    const d = box.h * u;
    if (any && m.progress < 0) {
      drawAnyWorkshop(ctx, m, u, scale, open, time, cold, skipEffects);
      continue;
    }
    if (m.progress >= 0) {
      if (m.progress > 0) {
        ctx.fillStyle = styleOfMaterial(m.material)?.far ?? (mill ? 'rgba(150, 150, 140, 0.6)' : 'rgba(184, 92, 64, 0.55)');
        ctx.fillRect(x, y + d * (1 - m.progress), w, d * m.progress);
      }
      ctx.lineWidth = Math.max(scale, 0.05 * u);
      ctx.strokeStyle = mill ? '#5f625f' : '#7a3a26';
      ctx.setLineDash([0.1 * u, 0.07 * u]);
      ctx.strokeRect(x, y, w, d);
      ctx.setLineDash([]);
      if (!far && m.progress > 0) {
        ctx.fillStyle = 'rgba(40, 50, 60, 0.25)';
        ctx.fillRect(x, m.y + 0.03 * u, w, 0.07 * u);
        ctx.fillStyle = '#45a85a';
        ctx.fillRect(x, m.y + 0.03 * u, w * m.progress, 0.07 * u);
      }
      continue;
    }
    const cx = x + w / 2;
    const cy = y + d / 2;
    const st = styleOfMaterial(m.material);
    if (mill) {
      // The tower: a round wall of stone two storeys tall, its shadow, its door in the south of it.
      const r = Math.min(w, d) * 0.5;
      castShadow(ctx, cx - r, cy - r, 2 * r, 2 * r, 2 * STOREY * u, u, true);
      facade(ctx, cx - r, cy - r, 2 * r, 2 * r, 2, faceOf(st, TOWER_FACE), u, far, cx, 0.2, true);
      if (far) {
        ctx.fillStyle = st?.far ?? '#a9a69c';
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      if (open) {
        ctx.fillStyle = st?.wall ?? '#8f8c83';
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = st?.floor ?? '#e9e1cf';
        ctx.beginPath();
        ctx.arc(cx, cy, r - 0.07 * u, 0, Math.PI * 2);
        ctx.fill();
        // The millstones, a dusting of flour round them.
        ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.beginPath();
        ctx.arc(cx, cy, 0.32 * u, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#b3aea6';
        ctx.strokeStyle = '#625d57';
        ctx.lineWidth = line;
        ctx.beginPath();
        ctx.arc(cx, cy, 0.22 * u, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#625d57';
        ctx.beginPath();
        ctx.arc(cx, cy, 0.045 * u, 0, Math.PI * 2);
        ctx.fill();
      } else if (st) {
        coneRoof(ctx, cx, cy, r, st, u);
      } else {
        // The cone roof: darker to the south-east, a light ridge to the north-west.
        const roof = ctx.createRadialGradient(cx - 0.18 * u, cy - 0.18 * u, 0.02 * u, cx, cy, r);
        roof.addColorStop(0, '#8a6a52');
        roof.addColorStop(1, '#4f3a2b');
        ctx.fillStyle = roof;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#f4efe6';
        ctx.lineWidth = Math.max(1, 0.05 * u);
        ctx.stroke();
      }
      if (!skipEffects) drawMillSails(ctx, cx, cy, u, line, time * 0.6 + 0.4);
      continue;
    }
    // A bakery: its shadow, and its south wall with the door in the middle.
    castShadow(ctx, x, y, w, d, STOREY * u, u);
    facade(ctx, x, y, w, d, 1, faceOf(st, BAKERY_FACE), u, far, cx, 0.16);
    if (far) {
      ctx.fillStyle = st?.far ?? '#c0583a';
      ctx.fillRect(x, y, w, d);
      continue;
    }
    if (open) {
      const wall = 0.07 * u;
      ctx.fillStyle = st?.wall ?? '#a84a30';
      ctx.fillRect(x, y, w, d);
      ctx.fillStyle = st?.floor ?? '#efe2c8';
      ctx.fillRect(x + wall, y + wall, w - 2 * wall, d - 2 * wall);
      ctx.fillRect(cx - 0.16 * u, y + d - wall - 1, 0.32 * u, wall + 2);
      // The oven along the back wall, its fire glowing, and a table with loaves.
      ctx.fillStyle = '#8b8780';
      roundRectFill(ctx, x + 0.14 * u, y + wall + 0.04 * u, 0.62 * u, 0.42 * u, 0.12 * u);
      ctx.fillStyle = '#f08a2a';
      roundRectFill(ctx, x + 0.3 * u, y + wall + 0.26 * u, 0.3 * u, 0.16 * u, 0.06 * u);
      ctx.fillStyle = '#b8824e';
      ctx.fillRect(x + w - 0.78 * u, y + d * 0.5, 0.6 * u, 0.26 * u);
      const crust = new Path2D();
      const cuts = new Path2D();
      for (const k of [0, 1, 2]) loaf(crust, cuts, x + w - 0.66 * u + k * 0.18 * u, y + d * 0.5 + 0.13 * u, 0, 1, u * 0.8);
      ctx.fillStyle = BREAD_LOOK.fill;
      ctx.strokeStyle = BREAD_LOOK.edge;
      ctx.lineWidth = line;
      ctx.fill(crust);
      ctx.stroke(crust);
      continue;
    }
    if (st) materialRoof(ctx, x, y, w, d, 'x', st, u);
    else {
    // A tiled roof, gabled along its length, the sunny side lighter, rows of tiles across it.
    ctx.fillStyle = '#d0654a';
    ctx.fillRect(x, y, w, d / 2);
    ctx.fillStyle = '#ae4b33';
    ctx.fillRect(x, y + d / 2, w, d / 2);
    ctx.strokeStyle = 'rgba(90, 30, 14, 0.3)';
    ctx.lineWidth = line;
    ctx.beginPath();
    for (let by = y + 0.15 * u; by < y + d - 0.05 * u; by += 0.15 * u) ctx.moveTo(x, by), ctx.lineTo(x + w, by);
    ctx.stroke();
    ctx.strokeStyle = '#f4efe6';
    ctx.lineWidth = Math.max(1, 0.05 * u);
    ctx.strokeRect(x, y, w, d);
    ctx.beginPath();
    ctx.moveTo(x, y + d / 2);
    ctx.lineTo(x + w, y + d / 2);
    ctx.stroke();
    }
    // The chimney, and a puff of smoke drifting off it.
    const chx = x + w * 0.76;
    const chy = y + d * 0.2;
    ctx.fillStyle = st ? (st.courses === 'blocks' ? '#7d776e' : '#8f3d28') : '#8f3d28';
    ctx.fillRect(chx - 0.1 * u, chy - 0.1 * u, 0.2 * u, 0.2 * u);
    ctx.strokeStyle = '#f4efe6';
    ctx.lineWidth = line;
    ctx.strokeRect(chx - 0.1 * u, chy - 0.1 * u, 0.2 * u, 0.2 * u);
    if (!skipEffects && !cold) drawBakerySmoke(ctx, chx, chy, u, time, 0);
    // A loaf hung over the door.
    const crust = new Path2D();
    const cuts = new Path2D();
    loaf(crust, cuts, cx, y + d * 0.74, 1, 0, 1.5 * u);
    ctx.fillStyle = BREAD_LOOK.fill;
    ctx.strokeStyle = BREAD_LOOK.edge;
    ctx.fill(crust);
    ctx.stroke(crust);
    ctx.strokeStyle = BREAD_LOOK.detail;
    ctx.stroke(cuts);
  }
}

/**
 * A mill or a bakery of any size (1 × 1 to 3 × 3), its door on any side: a
 * house of its material over its cells, the cells kept for what it makes
 * left open (their ground and piles show, see drawStores and drawItems)
 * within its walls. A mill's round tower with its cone roof and sails rises
 * from the biggest block of the rest; a bakery has its oven there, the
 * chimney on the roof over it.
 */
/** A mill's round tower over a millstone, its south side in shadow, under its cone roof (or `open`, its millstone showing). */
function millTower(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, st: BuildStyle | null, open: boolean, u: number, line: number): void {
  ctx.fillStyle = st?.edge ?? '#6d6c66';
  ctx.beginPath();
  ctx.arc(cx, cy + 0.08 * u, r, 0, Math.PI * 2);
  ctx.fill();
  if (open) {
    ctx.fillStyle = st?.wall ?? '#8f8c83';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = st?.floor ?? '#e9e1cf';
    ctx.beginPath();
    ctx.arc(cx, cy, r - 0.06 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b3aea6';
    ctx.strokeStyle = '#625d57';
    ctx.lineWidth = line;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (st) coneRoof(ctx, cx, cy, r, st, u);
  else {
    const roof = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 0.02 * u, cx, cy, r);
    roof.addColorStop(0, '#8a6a52');
    roof.addColorStop(1, '#4f3a2b');
    ctx.fillStyle = roof;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f4efe6';
    ctx.lineWidth = Math.max(1, 0.04 * u);
    ctx.stroke();
  }
}

/** Where the chimney of an oven built out of doors stands (see drawRound), from the middle of its cell, in cells. */
const OUTDOOR_CHIMNEY: [number, number] = [0.16, -0.22];
/** Where the mouth of an oven built out of doors is, from the middle of its cell, in cells: on its south side, its baker in front. */
const OUTDOOR_MOUTH: [number, number] = [0, 0.1];

/**
 * What working buildings have built right round them, outside their walls
 * (see outsideOf in stores.ts), each building with the masks of the cells
 * round it: `spots`, its work places, and a farm's `pens`; `water` the
 * cells round a pier that are open water. Its north-west corner (x, y) as
 * for the building itself.
 */
export interface RoundSpot {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: string;
  spots: number;
  pens: number;
  water: number;
  material: number;
  shore?: number;
}

/** A mask of the cells round a building (see ringOf in stores.ts) as one of the cells of the building and those round it, w + 2 across. */
function ringFrame(w: number, h: number, mask: number): number {
  let out = 0;
  let k = 0;
  for (let r = -1; r <= h; r++)
    for (let c = -1; c <= w; c++) {
      if (r >= 0 && c >= 0 && r < h && c < w) continue;
      if (mask & (1 << k)) out |= 1 << ((r + 1) * (w + 2) + c + 1);
      k++;
    }
  return out;
}

/** Where on screen the cells of a mask of those round a building are (see ringOf in stores.ts): the middle of each. */
export function roundCentres(x: number, y: number, w: number, h: number, mask: number, u: number): [number, number][] {
  const out: [number, number][] = [];
  const frame = ringFrame(w, h, mask);
  for (let k = 0; k < (w + 2) * (h + 2); k++) if (frame & (1 << k)) out.push([x + ((k % (w + 2)) - 0.5) * u, y + (Math.floor(k / (w + 2)) - 0.5) * u]);
  return out;
}

/**
 * Draws what working buildings built round them (see RoundSpot): a farm's
 * threshing floors and fenced pens, a sawmill's sawhorses, a fisher's
 * bench on the bank or a boat on the water by a pier, a mill's own small
 * tower with sails over each millstone, and a bakery's clay oven out of
 * doors under its little chimney. Sails turn and smoke rises on the top
 * layer (see drawWorkshopEffects) unless `still`.
 */
export function drawRound(ctx: CanvasRenderingContext2D, all: RoundSpot[], cell: number, scale: number, open: boolean, still: boolean): void {
  if (!all.length) return;
  const u = cell;
  const far = cell < 10 * scale;
  const line = Math.max(1, 0.025 * u);
  for (const m of all) {
    const fw = m.w + 2;
    const fh = m.h + 2;
    const fx = m.x - u;
    const fy = m.y - u;
    if (m.kind === 'farm') {
      if (m.pens) drawPens(ctx, fx, fy, fw, fh, ringFrame(m.w, m.h, m.pens), u, far);
      if (m.spots) drawWorkSpots(ctx, 'farm', fx, fy, fw, fh, ringFrame(m.w, m.h, m.spots), u, far);
    } else if (m.kind === 'sawmill') {
      if (m.spots) drawWorkSpots(ctx, 'sawmill', fx, fy, fw, fh, ringFrame(m.w, m.h, m.spots), u, far);
    } else if (m.kind === 'port') {
      const land = m.spots & ~m.water;
      if (land) drawWorkSpots(ctx, 'port', fx, fy, fw, fh, ringFrame(m.w, m.h, land), u, far, m.shore ?? 2);
      for (const [cx, cy] of roundCentres(m.x, m.y, m.w, m.h, m.spots & m.water, u)) drawBoat(ctx, cx, cy, m.shore ?? 2, u, far);
    } else if (m.kind === 'mill') {
      const st = styleOfMaterial(m.material);
      roundCentres(m.x, m.y, m.w, m.h, m.spots, u).forEach(([cx, cy], k) => {
        if (far) {
          ctx.fillStyle = st?.far ?? '#a9a69c';
          ctx.beginPath();
          ctx.arc(cx, cy, MILLSTONE_TOWER * u, 0, Math.PI * 2);
          ctx.fill();
          return;
        }
        millTower(ctx, cx, cy, MILLSTONE_TOWER * u, st, open, u, line);
        if (still) drawMillSails(ctx, cx, cy, u, line, 0.4 + k * 0.5, MILLSTONE_SAILS);
      });
    } else if (m.kind === 'bakery') {
      for (const [cx, cy] of roundCentres(m.x, m.y, m.w, m.h, m.spots, u)) outdoorOven(ctx, cx, cy, u, far, line);
    }
  }
}

/** A clay oven out of doors, in the middle of its cell at (cx, cy): on a stone footing, its mouth to the south, a little brick chimney at the back. */
function outdoorOven(ctx: CanvasRenderingContext2D, cx: number, cy: number, u: number, far: boolean, line: number): void {
  // Trodden ground round it.
  ctx.fillStyle = 'rgba(160, 128, 88, 0.55)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 0.06 * u, 0.44 * u, 0.4 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  if (far) {
    ctx.fillStyle = '#b5673e';
    ctx.beginPath();
    ctx.arc(cx, cy, 0.26 * u, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  // The footing of stones.
  ctx.fillStyle = '#8b8780';
  ctx.strokeStyle = '#5f5b55';
  ctx.lineWidth = line;
  ctx.beginPath();
  roundRect(ctx, cx - 0.32 * u, cy - 0.22 * u, 0.64 * u, 0.5 * u, 0.1 * u);
  ctx.fill();
  ctx.stroke();
  // The dome of clay, lit from the north-west.
  const dome = ctx.createRadialGradient(cx - 0.08 * u, cy - 0.1 * u, 0.02 * u, cx, cy, 0.28 * u);
  dome.addColorStop(0, '#d98a5c');
  dome.addColorStop(1, '#9c5230');
  ctx.fillStyle = dome;
  ctx.beginPath();
  ctx.ellipse(cx, cy - 0.01 * u, 0.26 * u, 0.22 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#6e3a22';
  ctx.stroke();
  // Its mouth.
  const [mx, my] = OUTDOOR_MOUTH;
  ctx.fillStyle = '#3a2418';
  ctx.beginPath();
  ctx.ellipse(cx + mx * u, cy + my * u, 0.1 * u, 0.07 * u, 0, Math.PI, 0);
  ctx.fill();
  // The chimney at the back.
  const [chx, chy] = OUTDOOR_CHIMNEY;
  ctx.fillStyle = '#8f3d28';
  ctx.fillRect(cx + (chx - 0.05) * u, cy + (chy - 0.1) * u, 0.1 * u, 0.14 * u);
  ctx.strokeStyle = '#f4efe6';
  ctx.strokeRect(cx + (chx - 0.05) * u, cy + (chy - 0.1) * u, 0.1 * u, 0.14 * u);
  // Split logs stacked beside it.
  ctx.fillStyle = '#8a5a32';
  for (let k = 0; k < 3; k++) {
    ctx.beginPath();
    ctx.arc(cx - 0.34 * u + (k % 2) * 0.07 * u, cy + 0.3 * u - Math.floor(k / 2) * 0.06 * u, 0.04 * u, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** A rowing boat on the water by a pier, in the middle of its cell at (cx, cy), pointing away from the shore (side `shore`), a rod out over its side. */
function drawBoat(ctx: CanvasRenderingContext2D, cx: number, cy: number, shore: number, u: number, far: boolean): void {
  const [ox, oy] = [[0, 1], [-1, 0], [0, -1], [1, 0]][shore % 4];
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.atan2(oy, ox));
  // Ripples round it.
  ctx.strokeStyle = 'rgba(235, 245, 250, 0.5)';
  ctx.lineWidth = Math.max(1, 0.02 * u);
  ctx.beginPath();
  ctx.ellipse(0, 0, 0.42 * u, 0.2 * u, 0, 0, Math.PI * 2);
  ctx.stroke();
  // The hull, pointed at the bow.
  ctx.fillStyle = '#7a4e2c';
  ctx.beginPath();
  ctx.moveTo(0.34 * u, 0);
  ctx.quadraticCurveTo(0.12 * u, -0.17 * u, -0.28 * u, -0.13 * u);
  ctx.lineTo(-0.28 * u, 0.13 * u);
  ctx.quadraticCurveTo(0.12 * u, 0.17 * u, 0.34 * u, 0);
  ctx.closePath();
  ctx.fill();
  if (!far) {
    ctx.strokeStyle = '#4a2f1a';
    ctx.lineWidth = Math.max(1, 0.025 * u);
    ctx.stroke();
    // Inside it, and a seat across.
    ctx.fillStyle = '#a77b4c';
    ctx.beginPath();
    ctx.moveTo(0.26 * u, 0);
    ctx.quadraticCurveTo(0.1 * u, -0.11 * u, -0.22 * u, -0.08 * u);
    ctx.lineTo(-0.22 * u, 0.08 * u);
    ctx.quadraticCurveTo(0.1 * u, 0.11 * u, 0.26 * u, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5c3b22';
    ctx.fillRect(0.04 * u, -0.1 * u, 0.05 * u, 0.2 * u);
    // The rod over the side, its line and float.
    ctx.strokeStyle = '#5c3b22';
    ctx.lineWidth = Math.max(1, 0.022 * u);
    ctx.beginPath();
    ctx.moveTo(-0.08 * u, 0.04 * u);
    ctx.lineTo(0.12 * u, 0.42 * u);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(240, 240, 240, 0.8)';
    ctx.lineWidth = Math.max(1, 0.012 * u);
    ctx.beginPath();
    ctx.moveTo(0.12 * u, 0.42 * u);
    ctx.lineTo(0.16 * u, 0.5 * u);
    ctx.stroke();
    ctx.fillStyle = '#d8402f';
    ctx.beginPath();
    ctx.arc(0.16 * u, 0.5 * u, 0.03 * u, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawAnyWorkshop(ctx: CanvasRenderingContext2D, m: WorkshopSpot, u: number, scale: number, open: boolean, time: number, cold: boolean, skipEffects: boolean): void {
  const mill = m.kind === 'mill';
  const far = u < 10 * scale;
  const door = m.door ?? 2;
  const yard = m.yard ?? 0;
  const p = workParts(m.x, m.y, m.w, m.h, door, yard, u);
  const { bx: x, by: y, bw: w, bd: d } = p;
  const st = styleOfMaterial(m.material);
  const line = Math.max(1, 0.025 * u);
  // Its door, where it was put along its wall (the middle unless moved), kept off the corners.
  const dw = 0.2 * u;
  const along = doorAlong(m.w, m.h, door, m.doorPos) * u;
  const ax = Math.max(x + dw / 2 + 0.04 * u, Math.min(x + w - dw / 2 - 0.04 * u, m.x + along));
  const ay = Math.max(y + dw / 2, Math.min(y + d - dw / 2, m.y + along));
  const face = faceOf(st, mill ? TOWER_FACE : BAKERY_FACE);
  ctx.save();
  clipYard(ctx, m.x, m.y, m.w, m.h, yard, u);
  // Its shadow, and its south wall under the roof, the door in it when it is on that side.
  castShadow(ctx, x, y, w, d, STOREY * u, u);
  facade(ctx, x, y, w, d, 1, face, u, far, door === 2 ? ax : null, 0.2);
  if (far) {
    ctx.fillStyle = st?.far ?? (mill ? '#a9a69c' : '#c0583a');
    ctx.fillRect(x, y, w, d);
    ctx.restore();
    return;
  }
  if (open) {
    const wall = 0.07 * u;
    ctx.fillStyle = st?.wall ?? (mill ? '#8f8c83' : '#a84a30');
    ctx.fillRect(x, y, w, d);
    ctx.fillStyle = st?.floor ?? (mill ? '#e9e1cf' : '#efe2c8');
    ctx.fillRect(x + wall, y + wall, w - 2 * wall, d - 2 * wall);
  } else if (st) materialRoof(ctx, x, y, w, d, w >= d ? 'x' : 'y', st, u);
  else {
    // A tiled roof, gabled along its length.
    const along = w >= d;
    ctx.fillStyle = mill ? '#8a8a82' : '#d0654a';
    ctx.fillRect(x, y, w, d);
    ctx.fillStyle = mill ? '#6f6f68' : '#ae4b33';
    if (along) ctx.fillRect(x, y + d / 2, w, d / 2);
    else ctx.fillRect(x + w / 2, y, w / 2, d);
    ctx.strokeStyle = '#f4efe6';
    ctx.lineWidth = Math.max(1, 0.04 * u);
    ctx.beginPath();
    if (along) ctx.moveTo(x, y + d / 2), ctx.lineTo(x + w, y + d / 2);
    else ctx.moveTo(x + w / 2, y), ctx.lineTo(x + w / 2, y + d);
    ctx.stroke();
  }
  ctx.restore();
  // The walls round the store cells too: they are within the building.
  if (yard) {
    ctx.strokeStyle = st?.edge ?? (mill ? '#5f625f' : '#7a3a26');
    ctx.lineWidth = Math.max(1.5 * scale, 0.06 * u);
    ctx.strokeRect(x, y, w, d);
  }
  if (mill) {
    // A tower over each millstone marked, or one over its block.
    // Empty until its millstones are built.
    // Its millstones stand under its roof: they show only with the roofs off (windmills with sails stand out of doors, see drawRound).
    if (open && !far && m.ovens) for (const [sx, sy] of millstoneSpots(m.x, m.y, m.w, m.ovens, u)) drawMillstone(ctx, sx, sy, u);
  } else {
    // Its ovens: those marked, one in each of their cells, or one in its block. Open, each oven with its fire; closed, a chimney over each.
    // Empty until its ovens are built.
    const spots: [number, number][] = m.ovens ? ovenSpots(m.x, m.y, m.w, m.ovens, u) : [];
    const small = 0.8;
    spots.forEach(([ox, oy], k) => {
      if (open) {
        ctx.fillStyle = '#8b8780';
        roundRectFill(ctx, ox - 0.3 * small * u, oy - 0.2 * small * u, 0.6 * small * u, 0.4 * small * u, 0.12 * small * u);
        ctx.fillStyle = cold ? '#6a5f55' : '#f08a2a';
        roundRectFill(ctx, ox - 0.15 * small * u, oy - 0.06 * small * u, 0.3 * small * u, 0.14 * small * u, 0.06 * small * u);
      } else {
        ctx.fillStyle = st ? (st.courses === 'blocks' ? '#7d776e' : '#8f3d28') : '#8f3d28';
        ctx.fillRect(ox - 0.1 * u, oy - 0.1 * u, 0.2 * u, 0.2 * u);
        ctx.strokeStyle = '#f4efe6';
        ctx.lineWidth = line;
        ctx.strokeRect(ox - 0.1 * u, oy - 0.1 * u, 0.2 * u, 0.2 * u);
        if (!skipEffects && !cold) drawBakerySmoke(ctx, ox, oy, u, time, k * 1.7);
      }
    });
  }
  // A door on a side the view does not show: a gap under the eaves and a path out.
  if (door !== 2) sideEntrance(ctx, x, y, w, d, STOREY * u, door, door === 0 ? ax : ay, u, face, 0.1 * u);
  if (!mill && !open) {
    // A loaf hung over the door.
    const crust = new Path2D();
    const cuts = new Path2D();
    const lx = door === 1 ? x + w - 0.2 * u : door === 3 ? x + 0.2 * u : ax;
    const ly = door === 0 ? y + 0.2 * u : door === 2 ? y + d - 0.2 * u : ay;
    loaf(crust, cuts, lx, ly, door % 2 ? 0 : 1, door % 2 ? 1 : 0, 1.2 * u);
    ctx.fillStyle = BREAD_LOOK.fill;
    ctx.strokeStyle = BREAD_LOOK.edge;
    ctx.fill(crust);
    ctx.stroke(crust);
    ctx.strokeStyle = BREAD_LOOK.detail;
    ctx.stroke(cuts);
  }
}

/** A port's deck by its material: planks of the old look, of oak, fir or palm, or a quay of stone or sandstone blocks. */
const PORT_DECKS: { fill: string; gang: string; seam: string; blocks: boolean }[] = [
  { fill: '#a77b4c', gang: '#8f6a41', seam: 'rgba(92, 59, 34, 0.55)', blocks: false },
  { fill: '#7d5634', gang: '#664528', seam: 'rgba(50, 30, 15, 0.6)', blocks: false },
  { fill: '#c58f58', gang: '#a8774a', seam: 'rgba(110, 68, 40, 0.55)', blocks: false },
  { fill: '#cdb68a', gang: '#b39b70', seam: 'rgba(120, 100, 60, 0.55)', blocks: false },
  { fill: '#a09c94', gang: '#8b8780', seam: 'rgba(60, 58, 54, 0.55)', blocks: true },
  { fill: '#dcb684', gang: '#c99f6a', seam: 'rgba(150, 100, 55, 0.55)', blocks: true },
];

/**
 * Ports, 2 × 4 cells on the water reaching out from the shore: a pier of
 * planks on piles, fastened to the bank at the shore end (side `shore`) by a
 * short gangway and two bollards, the fishers' hut under a slate-blue roof at
 * its far end, its door towards the shore; a net hung out to dry and
 * a rod over the side. Being built, the piles stand and the planks go down
 * from the shore out as the work goes on. With `open` the hut's roof is off:
 * its floor, a bench and baskets of fish.
 */
function drawPorts(ctx: CanvasRenderingContext2D, ports: WorkshopSpot[], cell: number, scale: number, open: boolean): void {
  if (!ports.length) return;
  const u = cell;
  const far = cell < 10 * scale;
  const line = Math.max(1, 0.025 * u);
  const inset = 0.06 * u;
  for (const p of ports) {
    const shore = p.shore ?? 2;
    // Its cells across and down, in device pixels (the old port: 2 × 4 out from the shore).
    const W = (p.w || (shore % 2 ? 4 : 2)) * u;
    const H = (p.h || (shore % 2 ? 2 : 4)) * u;
    const across = shore % 2 ? H : W;
    const gw = Math.min(1.2 * u, across - 0.4 * u);
    const go = (across - gw) / 2;
    // The pier over all its cells, in device pixels: flush with the shore at one end, short of the far end.
    const pier: [number, number, number, number] =
      shore === 0
        ? [p.x + inset, p.y, W - 2 * inset, H - inset]
        : shore === 2
          ? [p.x + inset, p.y + inset, W - 2 * inset, H - inset]
          : shore === 1
            ? [p.x + inset, p.y + inset, W - inset, H - 2 * inset]
            : [p.x, p.y + inset, W - inset, H - 2 * inset];
    // The gangway that fastens it to the land: a short ramp of planks out over the bank.
    const reach = 0.28 * u;
    const gang: [number, number, number, number] =
      shore === 0
        ? [p.x + go, p.y - reach, gw, reach]
        : shore === 2
          ? [p.x + go, p.y + H, gw, reach]
          : shore === 1
            ? [p.x + W, p.y + go, reach, gw]
            : [p.x - reach, p.y + go, reach, gw];
    const [px, py, pw, ph] = pier;
    const along = shore % 2 === 0; // the pier runs north–south
    const st = styleOfMaterial(p.material);
    // The deck: planks of the wood it is of, or blocks of stone or sandstone (a quay).
    const deck = PORT_DECKS[p.material ?? 0] ?? PORT_DECKS[0];
    // The piles under the pier, along both its sides.
    const piles = new Path2D();
    const pr = 0.07 * u;
    for (let k = 0; k <= 3; k++) {
      const t = (k / 3) * ((along ? ph : pw) - 2 * pr) + pr;
      for (const side of [pr, (along ? pw : ph) - pr]) {
        const xx = along ? px + side : px + t;
        const yy = along ? py + t : py + side;
        piles.moveTo(xx + pr, yy);
        piles.arc(xx, yy, pr, 0, Math.PI * 2);
      }
    }
    if (p.progress >= 0) {
      // Being built: the piles in the water, the planks laid out from the shore so far.
      ctx.fillStyle = 'rgba(30, 50, 70, 0.25)';
      ctx.fillRect(px, py + 0.05 * u, pw, ph);
      if (p.progress > 0) {
        ctx.fillStyle = deck.fill;
        const f = p.progress;
        if (shore === 0) ctx.fillRect(px, py, pw, ph * f);
        else if (shore === 2) ctx.fillRect(px, py + ph * (1 - f), pw, ph * f);
        else if (shore === 3) ctx.fillRect(px, py, pw * f, ph);
        else ctx.fillRect(px + pw * (1 - f), py, pw * f, ph);
        ctx.fillRect(gang[0], gang[1], gang[2], gang[3]);
      }
      ctx.fillStyle = '#5c3b22';
      ctx.fill(piles);
      ctx.lineWidth = Math.max(scale, 0.05 * u);
      ctx.strokeStyle = '#6b4a2b';
      ctx.setLineDash([0.1 * u, 0.07 * u]);
      ctx.strokeRect(p.x + inset, p.y + inset, p.w * u - 2 * inset, p.h * u - 2 * inset);
      ctx.setLineDash([]);
      if (!far && p.progress > 0) {
        ctx.fillStyle = 'rgba(40, 50, 60, 0.25)';
        ctx.fillRect(p.x + inset, p.y + 0.03 * u, p.w * u - 2 * inset, 0.07 * u);
        ctx.fillStyle = '#45a85a';
        ctx.fillRect(p.x + inset, p.y + 0.03 * u, (p.w * u - 2 * inset) * p.progress, 0.07 * u);
      }
      continue;
    }
    const hut = portBox(shore, W / u, H / u);
    const hx = p.x + hut.x * u;
    const hy = p.y + hut.y * u;
    const hw = hut.w * u;
    const hh = hut.h * u;
    // The pier's shadow on the water, then the gangway and the pier.
    ctx.fillStyle = 'rgba(20, 40, 60, 0.3)';
    ctx.fillRect(px + 0.04 * u, py + 0.08 * u, pw, ph);
    ctx.fillStyle = deck.gang;
    ctx.fillRect(gang[0], gang[1], gang[2], gang[3]);
    ctx.fillStyle = deck.fill;
    ctx.fillRect(px, py, pw, ph);
    if (far) {
      ctx.fillStyle = st?.far ?? '#3f6e8c';
      ctx.fillRect(hx, hy, hw, hh);
      continue;
    }
    // Two bollards at the shore end, where the pier is tied to the bank.
    ctx.fillStyle = '#4a4640';
    for (const k of [0.12, 0.88]) {
      const bx = along ? p.x + W * k : shore === 1 ? p.x + W - 0.16 * u : p.x + 0.16 * u;
      const by = along ? (shore === 0 ? p.y + 0.16 * u : p.y + H - 0.16 * u) : p.y + H * k;
      ctx.beginPath();
      ctx.arc(bx, by, 0.07 * u, 0, Math.PI * 2);
      ctx.fill();
    }
    // Planks across the pier, their seams darker; or courses of stone blocks, their joints staggered.
    ctx.strokeStyle = deck.seam;
    ctx.lineWidth = line;
    ctx.beginPath();
    const plank = (deck.blocks ? 0.25 : 0.16) * u;
    if (along) for (let yy = py + plank; yy < py + ph - 0.02 * u; yy += plank) ctx.moveTo(px, yy), ctx.lineTo(px + pw, yy);
    else for (let xx = px + plank; xx < px + pw - 0.02 * u; xx += plank) ctx.moveTo(xx, py), ctx.lineTo(xx, py + ph);
    if (deck.blocks) {
      const block = 0.4 * u;
      let row = 0;
      for (let t = 0; t < (along ? ph : pw) - 0.02 * u; t += plank, row++) {
        for (let k = row % 2 ? block / 2 : block; k < (along ? pw : ph) - 0.02 * u; k += block) {
          if (along) ctx.moveTo(px + k, py + t), ctx.lineTo(px + k, Math.min(py + ph, py + t + plank));
          else ctx.moveTo(px + t, py + k), ctx.lineTo(Math.min(px + pw, px + t + plank), py + k);
        }
      }
    }
    ctx.stroke();
    ctx.fillStyle = deck.blocks ? deck.seam : '#5c3b22';
    if (!deck.blocks) ctx.fill(piles);
    ctx.strokeStyle = '#f4efe6';
    ctx.lineWidth = Math.max(1, 0.04 * u);
    ctx.strokeRect(px, py, pw, ph);
    // A net hung out to dry on the pier between the shore and the hut (a short pier has no room for it).
    const ns = 0.5 * u;
    const roomy = (along ? ph : pw) >= 2.6 * u;
    const nx = along ? px + 0.12 * u : shore === 3 ? px + 1.2 * u : px + pw - 1.2 * u - ns;
    const ny = along ? (shore === 0 ? py + 1.2 * u : py + ph - 1.2 * u - ns * 0.8) : py + 0.12 * u;
    // A net and fish only on a pier with fishing places built (each with its own rod, see drawWorkSpots): it stands empty till then.
    const fished = !!p.spots;
    if (roomy && fished) {
    ctx.fillStyle = 'rgba(214, 196, 150, 0.5)';
    ctx.fillRect(nx, ny, ns, ns * 0.8);
    ctx.strokeStyle = 'rgba(110, 90, 60, 0.8)';
    ctx.lineWidth = Math.max(1, 0.015 * u);
    ctx.beginPath();
    for (let t = 0; t <= 4; t++) {
      ctx.moveTo(nx + (ns * t) / 4, ny);
      ctx.lineTo(nx + (ns * t) / 4, ny + ns * 0.8);
      ctx.moveTo(nx, ny + (ns * 0.8 * t) / 4);
      ctx.lineTo(nx + ns, ny + (ns * 0.8 * t) / 4);
    }
    ctx.stroke();
    }
    // The hut: its shadow, its south wall (the door in it when the shore is that way), then its roof (or, open, its inside).
    const face = faceOf(st, HUT_FACE);
    castShadow(ctx, hx, hy, hw, hh, STOREY * u, u);
    facade(ctx, hx, hy, hw, hh, 1, face, u, false, shore === 2 ? hx + hw / 2 : null, 0.18);
    if (open) {
      const wall = 0.06 * u;
      ctx.fillStyle = st?.wall ?? '#6b4a2b';
      ctx.fillRect(hx, hy, hw, hh);
      ctx.fillStyle = st?.floor ?? '#d9c3a0';
      ctx.fillRect(hx + wall, hy + wall, hw - 2 * wall, hh - 2 * wall);
      // Two baskets of fish, once there are fishers.
      for (const k of fished ? [0, 1] : []) {
        const bx = along ? hx + hw * (0.3 + 0.4 * k) : hx + hw / 2;
        const by = along ? hy + hh / 2 : hy + hh * (0.3 + 0.4 * k);
        ctx.fillStyle = '#b38a52';
        ctx.beginPath();
        ctx.arc(bx, by, 0.12 * u, 0, Math.PI * 2);
        ctx.fill();
        const body = new Path2D();
        const tail = new Path2D();
        fish(body, tail, bx, by, 1, 0, 0.7 * u);
        ctx.fillStyle = FISH_LOOK.fill;
        ctx.fill(body);
        ctx.fill(tail);
      }
    } else if (st) {
      materialRoof(ctx, hx, hy, hw, hh, along ? 'y' : 'x', st, u);
    } else {
      // A roof gabled along the pier, the sunny side lighter, boards across it.
      ctx.fillStyle = '#4b7d9b';
      if (along) ctx.fillRect(hx, hy, hw / 2, hh);
      else ctx.fillRect(hx, hy, hw, hh / 2);
      ctx.fillStyle = '#3a6681';
      if (along) ctx.fillRect(hx + hw / 2, hy, hw / 2, hh);
      else ctx.fillRect(hx, hy + hh / 2, hw, hh / 2);
      ctx.strokeStyle = 'rgba(20, 40, 55, 0.3)';
      ctx.lineWidth = line;
      ctx.beginPath();
      if (along) for (let by = hy + 0.13 * u; by < hy + hh - 0.05 * u; by += 0.13 * u) ctx.moveTo(hx, by), ctx.lineTo(hx + hw, by);
      else for (let bx = hx + 0.13 * u; bx < hx + hw - 0.05 * u; bx += 0.13 * u) ctx.moveTo(bx, hy), ctx.lineTo(bx, hy + hh);
      ctx.stroke();
      ctx.strokeStyle = '#f4efe6';
      ctx.lineWidth = Math.max(1, 0.05 * u);
      ctx.strokeRect(hx, hy, hw, hh);
      ctx.beginPath();
      if (along) ctx.moveTo(hx + hw / 2, hy), ctx.lineTo(hx + hw / 2, hy + hh);
      else ctx.moveTo(hx, hy + hh / 2), ctx.lineTo(hx + hw, hy + hh / 2);
      ctx.stroke();
    }
    // Its door on the side towards the shore, when the view does not show that side.
    if (shore !== 2) sideEntrance(ctx, hx, hy, hw, hh, STOREY * u, shore, shore === 0 ? hx + hw / 2 : hy + hh / 2, u, face, 0.08 * u);
  }
}

/** The south wall of a fishers' hut of the old look: boards stained blue-grey. */
const HUT_FACE: Face = { wall: '#5b7f93', courses: 'boards', line: 'rgba(20, 40, 55, 0.4)', glass: '#23323c', frame: '#f4efe6', door: '#3a2a1c' };

/** A star (a saw blade's teeth) round (x, y): `points` points out to `outer`, in to `inner`. */
function star(ctx: CanvasRenderingContext2D, x: number, y: number, outer: number, inner: number, points: number): void {
  for (let k = 0; k < 2 * points; k++) {
    const a = (k * Math.PI) / points;
    const r = k % 2 ? inner : outer;
    if (k) ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    else ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath();
}

function roundRectFill(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  roundRect(ctx, x, y, w, h, r);
  ctx.fill();
}

/** Stages of a field: marked, tilled, tilled and marked to sow, sown. */
export const MARKED = 0;
export const TILLED = 1;
export const TO_SOW = 2;
export const SOWN = 3;

/**
 * A field on screen: its north-west corner, its stage, how far the work on
 * it (tilling, or sowing) has come (0–1), and once sown how far the wheat has
 * grown (0–1) and, when ripe, the things left to cut off it.
 */
export interface FieldSpot {
  x: number;
  y: number;
  stage: number;
  progress: number;
  growth?: number;
  units?: number;
  /** Plants on a sown bed (up to nine). */
  plants?: number;
}

/** Wheat as it grows: shoots, young green, tall and yellowing; and ripe, golden. */
const WHEAT_STAGES = [
  { color: '#7cc35f', size: 0.8 },
  { color: '#5fae4f', size: 1.15 },
  { color: '#8aa944', size: 1.45 },
  { color: '#e3b84c', size: 1.6 },
];

/**
 * Where the plants of a field stand, in cells from its north-west corner,
 * and how far grown (0 shoots, 1 young, 2 tall, 3 ripe): one shoot on a
 * field being sown; on a sown one a plant a seed, three rows of three; once
 * ripe the sheaves are cut first, then a plant goes with each.
 */
export function plantSpots(f: FieldSpot): [number, number, number][] {
  if (f.stage === TO_SOW) return f.progress > 0 ? [[0.18, 0.2, 0]] : [];
  if (f.stage !== SOWN) return [];
  const units = f.units ?? 0;
  const n = Math.max(1, f.plants ?? 1);
  const k = units > 0 ? 3 : Math.min(2, Math.floor((f.growth ?? 0) * 3));
  const total = Math.min(9, units > 0 ? Math.min(n, units) : n);
  return Array.from({ length: total }, (_, i) => {
    const row = Math.floor(i / 3);
    return [0.18 + (i % 3) * 0.3 + (row % 2) * 0.04, 0.2 + row * 0.3, k] as [number, number, number];
  });
}

/**
 * Fields by the farms: marked ones are grass inside a dashed edge of soil
 * colour; tilled ones are brown soil in furrows; those marked to sow have a
 * dashed green edge round the soil; sown ones grow their plants in three
 * rows of three, from green shoots to tall and yellowing, and ripe ones are
 * golden, thinning as the last of them are cut. A field being tilled turns
 * brown, one being sown sprouts, as the work goes on.
 */
export function drawFields(ctx: CanvasRenderingContext2D, fields: FieldSpot[], cell: number, scale: number, flatPlants = true): void {
  if (!fields.length) return;
  const u = cell;
  const inset = 0.04 * u;
  const soil = new Path2D();
  const marked = new Path2D();
  const toSow = new Path2D();
  for (const f of fields) {
    if (f.stage !== MARKED) soil.rect(f.x + inset, f.y + inset, u - 2 * inset, u - 2 * inset);
    else marked.rect(f.x + 0.08 * u, f.y + 0.08 * u, u - 0.16 * u, u - 0.16 * u);
    if (f.stage === TO_SOW) toSow.rect(f.x + 0.1 * u, f.y + 0.1 * u, u - 0.2 * u, u - 0.2 * u);
  }
  if (cell < 6 * scale) {
    ctx.fillStyle = '#b5814f';
    ctx.fill(soil);
    ctx.globalAlpha = 0.5;
    ctx.fill(marked);
    ctx.globalAlpha = 1;
    const ripe = new Path2D();
    for (const f of fields) if (f.stage === SOWN && (f.units ?? 0) > 0) ripe.rect(f.x + inset, f.y + inset, u - 2 * inset, u - 2 * inset);
    ctx.fillStyle = '#d9b04a';
    ctx.fill(ripe);
    return;
  }
  ctx.fillStyle = 'rgba(181, 129, 79, 0.18)';
  ctx.fill(marked);
  ctx.lineWidth = Math.max(scale, 0.04 * u);
  ctx.setLineDash([0.1 * u, 0.07 * u]);
  ctx.strokeStyle = '#9a6b45';
  ctx.stroke(marked);
  ctx.setLineDash([]);
  // Tilling under way.
  for (const f of fields) {
    if (f.stage !== MARKED || f.progress <= 0) continue;
    ctx.globalAlpha = f.progress;
    ctx.fillStyle = '#b5814f';
    ctx.fillRect(f.x + inset, f.y + inset, u - 2 * inset, u - 2 * inset);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#b5814f';
  ctx.fill(soil);
  if (cell >= 10 * scale) {
    const furrows = new Path2D();
    for (const f of fields) {
      if (f.stage === MARKED) continue;
      for (let k = 0; k < 4; k++) furrows.rect(f.x + inset, f.y + (0.23 + k * 0.23) * u, u - 2 * inset, 0.035 * u);
    }
    ctx.fillStyle = '#946535';
    ctx.fill(furrows);
  }
  // Wheat: shoots coming up on those being sown, growing on sown fields, golden once ripe (in 3D they stand up, see plantSpots).
  const r = Math.max(scale * 0.8, 0.035 * u);
  const plants = WHEAT_STAGES.map(() => new Path2D());
  const straw = new Path2D();
  for (const f of fields) {
    if (f.stage === SOWN && (f.units ?? 0) > 0) straw.rect(f.x + inset, f.y + inset, u - 2 * inset, u - 2 * inset);
    if (!flatPlants) continue;
    // Round shoots while the wheat grows; once ripe, heavy ears leaning over.
    for (const [px, py, k] of plantSpots(f)) {
      const pr = r * WHEAT_STAGES[k].size * 1.25;
      const sx = f.x + px * u;
      const fy = f.y + py * u;
      plants[k].moveTo(sx + pr, fy);
      if (k === 3) plants[k].ellipse(sx, fy, 0.72 * pr, 1.3 * pr, 0.45, 0, Math.PI * 2);
      else plants[k].arc(sx, fy, pr, 0, Math.PI * 2);
    }
  }
  // Ripe fields go straw-coloured under the ears.
  ctx.fillStyle = 'rgba(214, 170, 72, 0.45)';
  ctx.fill(straw);
  WHEAT_STAGES.forEach((stage, k) => {
    ctx.fillStyle = stage.color;
    ctx.fill(plants[k]);
  });
  // Marked to sow: a dashed edge in the shoots' green.
  ctx.lineWidth = Math.max(scale, 0.045 * u);
  ctx.setLineDash([0.09 * u, 0.06 * u]);
  ctx.strokeStyle = '#3f8f35';
  ctx.stroke(toSow);
  ctx.setLineDash([]);
}

/** A cell's yield on screen while fields are marked or sown: its north-west corner, the sheaves it would give, and its fertility (1: ordinary). */
export interface FertilitySpot {
  x: number;
  y: number;
  sheaves: number;
  value: number;
}

/** From poor land to rich: orange, straw yellow, green. */
function fertilityColor(value: number): string {
  const t = Math.max(0, Math.min(1, (value - 0.2) / 1.6));
  const [a, b, k] = t < 0.5 ? [[224, 123, 57], [222, 186, 64], t / 0.5] : [[222, 186, 64], [79, 168, 61], (t - 0.5) / 0.5];
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * (k as number)));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

/**
 * How much wheat each cell would give: close up a round tag with the number
 * of sheaves, in a colour from orange (poor land) to green (rich); further
 * out just a dot of that colour.
 */
export function drawFertility(ctx: CanvasRenderingContext2D, cells: FertilitySpot[], cell: number, scale: number): void {
  if (!cells.length || cell < 3 * scale) return;
  const big = cell >= 16 * scale;
  const r = big ? Math.min(0.24 * cell, 10 * scale) : Math.max(1.5 * scale, 0.16 * cell);
  ctx.font = `800 ${Math.round(r * 1.25)}px Nunito, system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const c of cells) {
    const x = c.x + cell / 2;
    const y = c.y + cell / 2;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = fertilityColor(c.value);
    ctx.globalAlpha = 0.92;
    ctx.fill();
    ctx.globalAlpha = 1;
    if (!big) continue;
    ctx.lineWidth = Math.max(1, 1.2 * scale);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(c.sheaves), x, y + 0.5 * scale);
  }
  ctx.textAlign = 'left';
}

/** Warehouse ground: straw-coloured plots edged in the Економіка yellow, with plank lines close up. */
export const STORE_STYLE = { plot: '#f6ebc8', edge: '#d9a514', far: '#e2b63c' } as const;
/** How strongly the warehouse's colour lies over its ground: the trees still standing there, and the land, show through. */
export const STORE_FILL = 0.45;

/** Warehouse ground, each warehouse a whole area with one edge round it (two side by side keep an edge each), see-through inside. */
export function drawStores(ctx: CanvasRenderingContext2D, cells: RegionSpot[], cell: number, scale: number): void {
  drawRegion(ctx, cells, cell, scale, STORE_STYLE, 0.5, STORE_FILL);
}

/** A cell marked to gather from, on screen: the sides where its area ends (see EDGE_N). */
export interface GatherSpot extends CellSpot {
  edges: number;
}

/** The colour of areas marked to gather from, trees and wild wheat alike. */
export const GATHER_COLOR = '#6f4321';

/**
 * Areas marked to gather from (trees to fell, wild wheat to gather), each
 * one area whatever grows on its cells: a faint wash and a dashed edge
 * round it, over the trees and wheat so they still show.
 */
/**
 * Road and homes marked to pull down: each cell washed red and hatched
 * across, with a red dashed edge; the cell its builders work from carries
 * how far along they are (`progress` 0–1; -1 for the other cells).
 */
export function drawUnbuild(ctx: CanvasRenderingContext2D, cells: { x: number; y: number; progress: number }[], cell: number, scale: number): void {
  if (!cells.length || cell < 3 * scale) return;
  const u = cell;
  const hatch = new Path2D();
  const box = new Path2D();
  for (const c of cells) {
    box.rect(c.x + 1, c.y + 1, u - 2, u - 2);
    for (let t = 0.25; t < 2; t += 0.25) {
      const a = Math.min(t, 1);
      const b = Math.max(0, t - 1);
      hatch.moveTo(c.x + a * u, c.y + b * u);
      hatch.lineTo(c.x + b * u, c.y + a * u);
    }
  }
  ctx.fillStyle = 'rgba(214, 64, 52, 0.22)';
  ctx.fill(box);
  ctx.strokeStyle = 'rgba(190, 40, 32, 0.5)';
  ctx.lineWidth = Math.max(1, 0.03 * u);
  ctx.stroke(hatch);
  ctx.strokeStyle = '#c8322a';
  ctx.lineWidth = Math.max(1.2 * scale, 0.04 * u);
  ctx.setLineDash([5 * scale, 4 * scale]);
  ctx.stroke(box);
  ctx.setLineDash([]);
  for (const c of cells) {
    if (c.progress <= 0) continue;
    ctx.fillStyle = 'rgba(40, 50, 60, 0.35)';
    ctx.fillRect(c.x + 0.1 * u, c.y + 0.06 * u, 0.8 * u, 0.08 * u);
    ctx.fillStyle = '#d8402f';
    ctx.fillRect(c.x + 0.1 * u, c.y + 0.06 * u, 0.8 * u * Math.min(1, c.progress), 0.08 * u);
  }
}

export function drawGather(ctx: CanvasRenderingContext2D, cells: GatherSpot[], cell: number, scale: number): void {
  if (!cells.length || cell < 3 * scale) return;
  const line = Math.max(1.5 * scale, 0.05 * cell);
  const h = line / 2;
  const wash = new Path2D();
  const edge = new Path2D();
  for (const c of cells) {
    const x0 = Math.round(c.x);
    const y0 = Math.round(c.y);
    const x1 = Math.round(c.x + cell);
    const y1 = Math.round(c.y + cell);
    wash.rect(x0, y0, x1 - x0, y1 - y0);
    const e = c.edges;
    if (e & EDGE_N) {
      edge.moveTo(x0, y0 + h);
      edge.lineTo(x1, y0 + h);
    }
    if (e & EDGE_S) {
      edge.moveTo(x0, y1 - h);
      edge.lineTo(x1, y1 - h);
    }
    if (e & EDGE_W) {
      edge.moveTo(x0 + h, y0);
      edge.lineTo(x0 + h, y1);
    }
    if (e & EDGE_E) {
      edge.moveTo(x1 - h, y0);
      edge.lineTo(x1 - h, y1);
    }
  }
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = GATHER_COLOR;
  ctx.fill(wash);
  ctx.globalAlpha = 1;
  ctx.lineWidth = line;
  ctx.setLineDash([0.14 * cell, 0.09 * cell]);
  ctx.strokeStyle = GATHER_COLOR;
  ctx.stroke(edge);
  ctx.setLineDash([]);
}

/**
 * Things of a kind lying on a cell, on screen: the cell's north-west
 * corner, their kind and how many, the things lying before them there and
 * all the things there (up to STACK); drawn from far away as one block
 * per cell, a band of it per kind.
 */
export interface ItemSpot {
  x: number;
  y: number;
  kind: number;
  count: number;
  below?: number;
  total?: number;
  /** Maximum capacity of this cell (STORE_STACK on a warehouse, GROUND_STACK on open ground). */
  cap?: number;
}

/**
 * One thing lying on the ground, on screen: its middle, its kind and the way
 * it lies (radians). A thing in a pile (`pile` given) has the pile's middle
 * for (x, y) and the pile's turn for its angle: it lies upright in it, in
 * its place there.
 */
export interface ThingSpot {
  x: number;
  y: number;
  kind: number;
  angle: number;
  /** How big, a cell's worth of it being 1 (PILE_SIZE in a pile). */
  size?: number;
  /** Its place in its pile: 0 and 1 side by side below (left, right), 2 on top of them. */
  pile?: number;
}

/** How big things in a pile are: nine piles fit on a warehouse's cell, a third of it apart, with a gap between. */
export const PILE_SIZE = 0.74;

/** Colours of things: oak logs, seed, sheaves of wheat, stone, fir logs, palm logs (fill, edge, and the detail on them). */
const LOG_LOOK = { fill: '#8a5a34', edge: '#5c3b22', detail: '#e7c48d' };
const SEED_LOOK = { fill: '#d8b765', edge: '#8a6526', detail: '#f3e2a6' };
const WHEAT_LOOK = { fill: '#e8c35a', edge: '#a8842c', detail: '#9a6f1e' };
const STONE_LOOK = { fill: '#b3aea6', edge: '#625d57', detail: '#dcd7ce' };
/** A block of sandstone: yellowish, as the desert's boulders. */
const SANDSTONE_LOOK = { fill: '#d4b27c', edge: '#7c5d34', detail: '#ecd6a8' };
const FIR_LOOK = { fill: '#b8733c', edge: '#7a4420', detail: '#f6e3ae' };
const PALM_LOOK = { fill: '#9d9479', edge: '#5f5847', detail: '#dccf9f' };
/** Saplings: leaves in the green of their tree, over a ball of earth. */
const OAK_SAPLING_LOOK = { fill: '#67aa4f', edge: '#3f7432', detail: '#8a6542' };
const FIR_SAPLING_LOOK = { fill: '#3f8350', edge: '#285a35', detail: '#8a6542' };
const PALM_SAPLING_LOOK = { fill: '#8cc85f', edge: '#4f8034', detail: '#8a6542' };
/** A sack of flour: pale linen tied at the neck; a loaf of bread: a golden crust with cuts across it. */
const FLOUR_LOOK = { fill: '#f1ead8', edge: '#9c8f74', detail: '#c9b994' };
const BREAD_LOOK = { fill: '#c9813a', edge: '#7d4a1d', detail: '#f0c98a' };
/** A fish: silver-blue with a darker back, its tail darker still. */
const FISH_LOOK = { fill: '#9bb4c4', edge: '#4d6a7c', detail: '#5f7f93' };
/** A fish baked in the oven: a golden-brown crust, darker grill lines; a potato: earthy skin with pale eyes; baked: darker skin split open, golden inside. */
const BAKED_FISH_LOOK = { fill: '#c98a45', edge: '#7a4a1e', detail: '#8c5426' };
const POTATO_LOOK = { fill: '#c4a272', edge: '#7a5c34', detail: '#e6d2a6' };
const BAKED_POTATO_LOOK = { fill: '#8c5a2c', edge: '#4f3015', detail: '#f3d27a' };
const LOOKS = [LOG_LOOK, SEED_LOOK, WHEAT_LOOK, STONE_LOOK, FIR_LOOK, PALM_LOOK, OAK_SAPLING_LOOK, FIR_SAPLING_LOOK, PALM_SAPLING_LOOK, FLOUR_LOOK, BREAD_LOOK, SANDSTONE_LOOK, FISH_LOOK, BAKED_FISH_LOOK, POTATO_LOOK, BAKED_POTATO_LOOK];
/** Which of LOOKS a kind of thing has. */
const lookIndex = (kind: number) =>
  kind === SEED
    ? 1
    : kind === WHEAT
      ? 2
      : kind === STONE
        ? 3
        : kind === FIR_LOG
          ? 4
          : kind === PALM_LOG
            ? 5
            : kind === OAK_SAPLING
              ? 6
              : kind === FIR_SAPLING
                ? 7
                : kind === PALM_SAPLING
                  ? 8
                  : kind === FLOUR
                    ? 9
                    : kind === BREAD
                      ? 10
                      : kind === SANDSTONE
                        ? 11
                        : kind === FISH
                          ? 12
                          : kind === BAKED_FISH
                            ? 13
                            : kind === POTATO
                              ? 14
                              : kind === BAKED_POTATO
                                ? 15
                                : 0;
const lookOf = (kind: number) => LOOKS[lookIndex(kind)];

/** A block of stone: `w` long and `h` wide with its corners knocked off, its middle at (x, y), turned by `angle`. */
function block(path: Path2D, x: number, y: number, angle: number, w: number, h: number): void {
  const c = Math.cos(angle);
  const sn = Math.sin(angle);
  const cut = 0.22 * Math.min(w, h);
  const a = w / 2;
  const b = h / 2;
  const corners: [number, number][] = [
    [a - cut, -b],
    [a, -b + cut],
    [a, b - cut],
    [a - cut, b],
    [-a + cut, b],
    [-a, b - cut],
    [-a, -b + cut],
    [-a + cut, -b],
  ];
  corners.forEach(([u, v], k) => {
    const px = x + u * c - v * sn;
    const py = y + u * sn + v * c;
    if (k) path.lineTo(px, py);
    else path.moveTo(px, py);
  });
  path.closePath();
}

/** A rod `len` long and `wide` across, rounded at both ends, its middle at (x, y), lying along (ux, uy). */
function capsule(path: Path2D, x: number, y: number, ux: number, uy: number, len: number, wide: number): void {
  const r = wide / 2;
  const half = Math.max(0, len / 2 - r);
  const a = Math.atan2(uy, ux);
  path.moveTo(x + ux * half - uy * r, y + uy * half + ux * r);
  path.arc(x + ux * half, y + uy * half, r, a + Math.PI / 2, a - Math.PI / 2, true);
  path.lineTo(x - ux * half + uy * r, y - uy * half - ux * r);
  path.arc(x - ux * half, y - uy * half, r, a - Math.PI / 2, a + Math.PI / 2, true);
  path.closePath();
}

/** A sapling round (x, y), `u` a cell, its top along (ux, uy): a tuft of leaves (`leaves`) over a ball of earth (`ball`). */
function sapling(leaves: Path2D, ball: Path2D, x: number, y: number, ux: number, uy: number, angle: number, u: number): void {
  for (const side of [-0.7, 0, 0.7]) {
    const lx = x + ux * 0.07 * u - uy * side * 0.06 * u;
    const ly = y + uy * 0.07 * u + ux * side * 0.06 * u;
    leaves.moveTo(lx + 0.05 * u, ly);
    leaves.ellipse(lx, ly, 0.05 * u, 0.032 * u, angle + side, 0, Math.PI * 2);
  }
  const bx = x - ux * 0.06 * u;
  const by = y - uy * 0.06 * u;
  ball.moveTo(bx + 0.055 * u, by);
  ball.arc(bx, by, 0.055 * u, 0, Math.PI * 2);
}

/** A sack of flour round (x, y), `u` a cell, turned by `angle`: a plump body (`body`) and its tied neck (`tie`). */
function sack(body: Path2D, tie: Path2D, x: number, y: number, angle: number, u: number): void {
  const c = Math.cos(angle);
  const sn = Math.sin(angle);
  body.moveTo(x + 0.085 * u * c, y + 0.085 * u * sn);
  body.ellipse(x, y, 0.085 * u, 0.07 * u, angle, 0, Math.PI * 2);
  const nx = x - 0.095 * u * c;
  const ny = y - 0.095 * u * sn;
  tie.moveTo(nx + 0.03 * u, ny);
  tie.ellipse(nx, ny, 0.03 * u, 0.04 * u, angle, 0, Math.PI * 2);
}

/** A loaf of bread round (x, y), `u` a cell, lying along (ux, uy): its crust (`crust`) and three cuts across the top (`cuts`). */
function loaf(crust: Path2D, cuts: Path2D, x: number, y: number, ux: number, uy: number, u: number): void {
  capsule(crust, x, y, ux, uy, 0.2 * u, 0.12 * u);
  for (const t of [-0.05, 0, 0.05]) {
    const cx = x + ux * t * u;
    const cy = y + uy * t * u;
    cuts.moveTo(cx - uy * 0.035 * u + ux * 0.012 * u, cy + ux * 0.035 * u + uy * 0.012 * u);
    cuts.lineTo(cx + uy * 0.035 * u - ux * 0.012 * u, cy - ux * 0.035 * u - uy * 0.012 * u);
  }
}

/** A fish lying along (ux, uy) round (x, y), `u` a cell: its body, and its tail behind it. */
function fish(body: Path2D, tail: Path2D, x: number, y: number, ux: number, uy: number, u: number): void {
  const a = Math.atan2(uy, ux);
  const len = 0.12 * u;
  body.moveTo(x + ux * len, y + uy * len);
  body.ellipse(x, y, len, 0.045 * u, a, 0, Math.PI * 2);
  const bx = x - ux * len * 0.9;
  const by = y - uy * len * 0.9;
  const tx = x - ux * len * 1.5;
  const ty = y - uy * len * 1.5;
  tail.moveTo(bx, by);
  tail.lineTo(tx - uy * 0.06 * u, ty + ux * 0.06 * u);
  tail.lineTo(tx + uy * 0.06 * u, ty - ux * 0.06 * u);
  tail.closePath();
}

/** A potato lying along (ux, uy) round (x, y), `u` a cell: a lumpy oval, and its eyes (raw) or the split in its skin (baked). */
function potato(body: Path2D, detail: Path2D, x: number, y: number, ux: number, uy: number, u: number, baked: boolean): void {
  const a = Math.atan2(uy, ux);
  const len = 0.075 * u;
  const wide = 0.052 * u;
  body.moveTo(x + ux * len, y + uy * len);
  body.ellipse(x, y, len, wide, a, 0, Math.PI * 2);
  if (baked) {
    // Split along the top, the golden inside showing.
    detail.moveTo(x + ux * len * 0.6 - uy * 0.006 * u, y + uy * len * 0.6 + ux * 0.006 * u);
    detail.ellipse(x - uy * 0.006 * u, y + ux * 0.006 * u, len * 0.6, wide * 0.32, a, 0, Math.PI * 2);
    return;
  }
  for (const [t, s] of [
    [0.45, 0.35],
    [-0.35, -0.3],
    [0, 0.5],
  ]) {
    const ex = x + ux * len * t - uy * wide * s;
    const ey = y + uy * len * t + ux * wide * s;
    detail.moveTo(ex + 0.009 * u, ey);
    detail.arc(ex, ey, 0.009 * u, 0, Math.PI * 2);
  }
}

/** A few grains of seed round (x, y), `u` a cell, turned by `angle`: what one seed of the game looks like. */
function grains(path: Path2D, x: number, y: number, angle: number, u: number): void {
  const c = Math.cos(angle);
  const sn = Math.sin(angle);
  for (const [gx, gy, turn] of GRAIN_SPOTS) {
    const px = x + (gx * c - gy * sn) * u;
    const py = y + (gx * sn + gy * c) * u;
    path.moveTo(px + 0.034 * u * Math.cos(angle + turn), py + 0.034 * u * Math.sin(angle + turn));
    path.ellipse(px, py, 0.034 * u, 0.021 * u, angle + turn, 0, Math.PI * 2);
  }
}
const GRAIN_SPOTS: [number, number, number][] = [
  [0, -0.035, 0.3],
  [-0.038, 0.022, -0.9],
  [0.038, 0.024, 1.2],
];

/**
 * Things on the ground, each where it lies: logs with a cut end showing,
 * seed as a few loose grains, sheaves of wheat bound in the middle with
 * their ears at one end, stones as blocks lit on top. They lie in piles of
 * three, upright, two side by side below and one on top of them, each pile
 * with a soft shadow under it: nine piles on a warehouse's cell, one on open
 * ground. Far away, a block per cell that grows with the stack, in the colour
 * of what lies there (`cells`).
 */
export function drawItems(ctx: CanvasRenderingContext2D, cells: ItemSpot[], things: ThingSpot[], cell: number, scale: number): void {
  if (cell < 2 * scale) return;
  const u = cell;
  if (cells.length) {
    for (const look of LOOKS) {
      const blocks = new Path2D();
      for (const it of cells) {
        if (lookOf(it.kind) !== look) continue;
        const total = it.total ?? it.count;
        const cap = it.cap ?? STORE_STACK;
        const h = (0.2 + 0.5 * Math.min(1, total / cap)) * u;
        const bottom = it.y + 0.8 * u - (h * (it.below ?? 0)) / total;
        blocks.rect(it.x + 0.2 * u, bottom - (h * it.count) / total, 0.6 * u, (h * it.count) / total);
      }
      ctx.fillStyle = look.fill;
      ctx.fill(blocks);
    }
  }
  if (!things.length) return;
  // Each thing where it lies in its pile: those below first, the one on top of them last, each layer over the one before.
  const layers: ThingSpot[][] = [[], [], []];
  for (const it of things) {
    if (it.pile === undefined) {
      layers[0].push(it);
      continue;
    }
    const fit = PILE_FITS[lookIndex(it.kind)];
    const sz = (it.size ?? PILE_SIZE) * (fit.size ?? 1) * u;
    const half = (fit.across / 2) * sz;
    const lift = PILE_LIFT * fit.across * sz;
    const c = Math.cos(it.angle);
    const sn = Math.sin(it.angle);
    const place = it.pile % 3;
    const side = place === 0 ? -half : place === 1 ? half : 0;
    // The pile's middle is the middle of all of it: those below lie half the lift lower, the one on top half of it higher.
    const up = place === 2 ? -lift / 2 : lift / 2;
    layers[place].push({ x: it.x + side * c, y: it.y + side * sn + up, kind: it.kind, angle: it.angle + fit.upright, size: sz / u, pile: place });
  }
  // Soft shadows on the ground under what lies there, all as one (where they overlap no darker).
  const shade = new Path2D();
  for (const it of layers[0].concat(layers[1])) {
    const sz = (it.size ?? 1) * u;
    const fit = PILE_FITS[lookIndex(it.kind)];
    const rx = (fit.across / 2 + 0.03) * sz;
    const ry = (fit.length / 2 + 0.02) * sz;
    const x = it.x + 0.025 * sz;
    const y = it.y + 0.035 * sz;
    shade.moveTo(x + rx * Math.cos(it.angle - fit.upright), y + rx * Math.sin(it.angle - fit.upright));
    shade.ellipse(x, y, rx, ry, it.angle - fit.upright, 0, Math.PI * 2);
  }
  ctx.fillStyle = 'rgba(40, 52, 22, 0.2)';
  ctx.fill(shade);
  const drawLayer = (list: ThingSpot[], shadow: boolean) => {
    if (!list.length) return;
    if (shadow) {
      // The one on top casts a shadow down onto the two it rests on.
      ctx.fillStyle = 'rgba(28, 20, 12, 0.26)';
      const fall = new Path2D();
      for (const it of list) {
        const sz = (it.size ?? 1) * u;
        const fit = PILE_FITS[lookIndex(it.kind)];
        const turn = it.angle - fit.upright;
        const rx = (fit.across / 2 + 0.015) * sz;
        const ry = (fit.length / 2) * sz;
        const x = it.x + 0.02 * sz;
        const y = it.y + 0.045 * sz;
        fall.moveTo(x + rx * Math.cos(turn), y + rx * Math.sin(turn));
        fall.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
      }
      ctx.fill(fall);
    }
    const bodies = LOOKS.map(() => new Path2D());
    const details = LOOKS.map(() => new Path2D());
    for (const it of list) {
      const sz = (it.size ?? 1) * u;
      const len = 0.25 * sz;
      const wide = 0.12 * sz;
      const ux = Math.cos(it.angle);
      const uy = Math.sin(it.angle);
      if (it.kind === SEED) grains(bodies[1], it.x, it.y, it.angle, sz);
      else if (it.kind === FLOUR) sack(bodies[9], details[9], it.x, it.y, it.angle, sz);
      else if (it.kind === BREAD) loaf(bodies[10], details[10], it.x, it.y, ux, uy, sz);
      else if (it.kind === FISH) fish(bodies[12], details[12], it.x, it.y, ux, uy, sz);
      else if (it.kind === BAKED_FISH) fish(bodies[13], details[13], it.x, it.y, ux, uy, sz);
      else if (it.kind === POTATO) potato(bodies[14], details[14], it.x, it.y, ux, uy, sz, false);
      else if (it.kind === BAKED_POTATO) potato(bodies[15], details[15], it.x, it.y, ux, uy, sz, true);
      else if (isStone(it.kind)) {
        // A block of stone (or sandstone), its top lit whichever way it lies.
        const k = lookIndex(it.kind);
        block(bodies[k], it.x, it.y, it.angle, 0.22 * sz, 0.15 * sz);
        block(details[k], it.x - 0.012 * sz, it.y - 0.016 * sz, it.angle, 0.13 * sz, 0.07 * sz);
      } else if (isSapling(it.kind)) {
        // A sapling lying down: a tuft of leaves and the ball of earth round its roots.
        const k = lookIndex(it.kind);
        sapling(bodies[k], details[k], it.x, it.y, ux, uy, it.angle, sz);
      } else if (it.kind === WHEAT) {
        // A sheaf lying down: stalks bound in the middle, ears fanned out at one end.
        capsule(bodies[2], it.x, it.y, ux, uy, len, wide);
        capsule(details[2], it.x, it.y, -uy, ux, wide, 0.03 * sz);
        for (const side of [-0.32, 0, 0.32]) {
          const ex = it.x - ux * (len / 2 - 0.04 * sz) - uy * side * wide;
          const ey = it.y - uy * (len / 2 - 0.04 * sz) + ux * side * wide;
          details[2].moveTo(ex + 0.018 * sz, ey);
          details[2].arc(ex, ey, 0.018 * sz, 0, Math.PI * 2);
        }
      } else {
        // A log, in the colours of its wood: its cut end showing.
        const k = lookIndex(it.kind);
        capsule(bodies[k], it.x, it.y, ux, uy, len, wide);
        const ex = it.x + ux * (len / 2 - wide / 2);
        const ey = it.y + uy * (len / 2 - wide / 2);
        details[k].moveTo(ex + wide * 0.36, ey);
        details[k].arc(ex, ey, wide * 0.36, 0, Math.PI * 2);
      }
    }
    ctx.lineWidth = Math.max(1, 0.022 * u);
    LOOKS.forEach((look, k) => {
      ctx.strokeStyle = look.edge;
      ctx.fillStyle = look.fill;
      ctx.fill(bodies[k]);
      ctx.stroke(bodies[k]);
      if (k === 1) return;
      if (k === 10) {
        // The cuts in a loaf's crust are lines.
        ctx.strokeStyle = look.detail;
        ctx.stroke(details[k]);
        return;
      }
      ctx.fillStyle = look.detail;
      ctx.fill(details[k]);
      if (k === 9 || k === 12 || k === 13) ctx.stroke(details[k]);
    });
  };
  drawLayer(layers[0], false);
  drawLayer(layers[1], false);
  drawLayer(layers[2], true);
}

/** How the one on top of a pile sits above the two below, by how wide they are across. */
const PILE_LIFT = 0.85;

/**
 * How each look of thing lies in a pile (by LOOKS): turned upright (radians,
 * added to the pile's turn: logs with their cut ends towards you, sheaves
 * with their ears, sacks with their necks and saplings with their leaves
 * up), how wide across and how long it is then, of a cell at size 1, and
 * how much smaller it is drawn in a pile (fish, long as they are), if it is.
 */
const PILE_FITS: readonly { upright: number; across: number; length: number; size?: number }[] = [
  { upright: Math.PI / 2, across: 0.12, length: 0.25 }, // oak log
  { upright: Math.PI / 2, across: 0.12, length: 0.12 }, // seed
  { upright: Math.PI / 2, across: 0.12, length: 0.25 }, // wheat
  { upright: Math.PI / 2, across: 0.15, length: 0.22 }, // stone
  { upright: Math.PI / 2, across: 0.12, length: 0.25 }, // fir log
  { upright: Math.PI / 2, across: 0.12, length: 0.25 }, // palm log
  { upright: -Math.PI / 2, across: 0.12, length: 0.24 }, // oak sapling
  { upright: -Math.PI / 2, across: 0.12, length: 0.24 }, // fir sapling
  { upright: -Math.PI / 2, across: 0.12, length: 0.24 }, // palm sapling
  { upright: Math.PI / 2, across: 0.14, length: 0.22 }, // flour
  { upright: Math.PI / 2, across: 0.12, length: 0.2 }, // bread
  { upright: Math.PI / 2, across: 0.15, length: 0.22 }, // sandstone
  { upright: -Math.PI / 2, across: 0.1, length: 0.3, size: 0.8 }, // fish
  { upright: -Math.PI / 2, across: 0.1, length: 0.3, size: 0.8 }, // baked fish
  { upright: Math.PI / 2, across: 0.13, length: 0.17 }, // potato
  { upright: Math.PI / 2, across: 0.13, length: 0.17 }, // baked potato
];

/** A working building's workers on screen: the middle of its top edge, the workers there now and those wanted, and whether its work waits. */
export interface BadgeSpot {
  x: number;
  y: number;
  workers: number;
  want: number;
  stalled: boolean;
}

/**
 * Small white tags over working buildings: a worker figure in the workers'
 * colour and how many work there now, in orange while workers are still
 * missing; red with a "!" when the work waits for room to put things down.
 */
export function drawBadges(ctx: CanvasRenderingContext2D, badges: BadgeSpot[], scale: number): void {
  if (!badges.length) return;
  const h = 17 * scale;
  ctx.font = `800 ${11.5 * scale}px Nunito, system-ui, sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  for (const b of badges) {
    const text = String(b.workers);
    const tw = ctx.measureText(text).width;
    const w = h + tw + (b.stalled ? 14 * scale : 6 * scale);
    const x = b.x - w / 2;
    const y = b.y - h / 2;
    ctx.beginPath();
    roundRect(ctx, x, y + 1.5 * scale, w, h, h / 2);
    ctx.fillStyle = 'rgba(30, 36, 44, 0.22)';
    ctx.fill();
    ctx.beginPath();
    roundRect(ctx, x, y, w, h, h / 2);
    ctx.fillStyle = b.stalled ? '#df4549' : '#ffffff';
    ctx.fill();
    // The worker: a head and shoulders in the workers' colour.
    const fx = x + h / 2 + 1 * scale;
    ctx.fillStyle = b.stalled ? '#ffffff' : JOB_COLORS[3];
    ctx.beginPath();
    ctx.arc(fx, y + h * 0.36, h * 0.16, 0, Math.PI * 2);
    ctx.moveTo(fx - h * 0.27, y + h * 0.82);
    ctx.arc(fx, y + h * 0.82, h * 0.27, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = b.stalled ? '#ffffff' : b.workers < b.want ? '#d9661a' : '#24303c';
    ctx.fillText(text, x + h + 1 * scale, y + h / 2 + 0.5 * scale);
    if (b.stalled) ctx.fillText('!', x + h + tw + 5 * scale, y + h / 2 + 0.5 * scale);
  }
}

/**
 * Where a working building works: its cells washed in `color`, with a
 * white-and-dashed line round the outside of the area, and the building
 * itself framed.
 */
export function drawArea(
  ctx: CanvasRenderingContext2D,
  cells: { x: number; y: number; col: number; row: number }[],
  building: { x: number; y: number; w: number; h: number },
  cell: number,
  scale: number,
  color: string,
  links = false,
): void {
  const u = cell;
  if (links) drawLinks(ctx, cells, building, u, scale, color);
  const wash = new Path2D();
  const edge = new Path2D();
  const inside = new Set(cells.map((c) => `${c.col},${c.row}`));
  for (const c of cells) {
    wash.rect(c.x, c.y, u, u);
    if (!inside.has(`${c.col},${c.row - 1}`)) edge.moveTo(c.x, c.y), edge.lineTo(c.x + u, c.y);
    if (!inside.has(`${c.col + 1},${c.row}`)) edge.moveTo(c.x + u, c.y), edge.lineTo(c.x + u, c.y + u);
    if (!inside.has(`${c.col},${c.row + 1}`)) edge.moveTo(c.x, c.y + u), edge.lineTo(c.x + u, c.y + u);
    if (!inside.has(`${c.col - 1},${c.row}`)) edge.moveTo(c.x, c.y), edge.lineTo(c.x, c.y + u);
  }
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = color;
  ctx.fill(wash);
  ctx.globalAlpha = 1;
  ctx.lineCap = 'round';
  ctx.lineWidth = 4 * scale;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.stroke(edge);
  ctx.setLineDash([6 * scale, 4 * scale]);
  ctx.lineWidth = 2.2 * scale;
  ctx.strokeStyle = color;
  ctx.stroke(edge);
  ctx.setLineDash([]);
  ctx.lineCap = 'butt';
  ctx.beginPath();
  roundRect(ctx, building.x, building.y, building.w * u, building.h * u, Math.min(0.2 * u, 8 * scale));
  ctx.lineWidth = 3 * scale;
  ctx.strokeStyle = color;
  ctx.stroke();
}

/**
 * Lines from a building to each patch of cells it works (a farm to its
 * fields, wherever they are): dashed, from its middle to the patch's cell
 * nearest it, as warehouse ties are drawn.
 */
function drawLinks(ctx: CanvasRenderingContext2D, cells: { x: number; y: number; col: number; row: number }[], b: { x: number; y: number; w: number; h: number }, u: number, scale: number, color: string): void {
  if (!cells.length) return;
  const bx = b.x + (b.w * u) / 2;
  const by = b.y + (b.h * u) / 2;
  const index = new Map(cells.map((c, k) => [`${c.col},${c.row}`, k]));
  const seen = new Uint8Array(cells.length);
  const ends: [number, number][] = [];
  for (let k = 0; k < cells.length; k++) {
    if (seen[k]) continue;
    // One patch: the cells that touch, and the one nearest the building.
    let best = k;
    let bestD = Infinity;
    const queue = [k];
    seen[k] = 1;
    while (queue.length) {
      const j = queue.pop()!;
      const c = cells[j];
      const d = Math.hypot(c.x + u / 2 - bx, c.y + u / 2 - by);
      if (d < bestD) {
        bestD = d;
        best = j;
      }
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = index.get(`${c.col + dc},${c.row + dr}`);
        if (n !== undefined && !seen[n]) {
          seen[n] = 1;
          queue.push(n);
        }
      }
    }
    // A patch right by the building needs no line.
    if (bestD > Math.max(b.w, b.h) * u * 0.75 + u) ends.push([cells[best].x + u / 2, cells[best].y + u / 2]);
  }
  if (!ends.length) return;
  ctx.lineCap = 'round';
  for (const [stroke, width, dash] of [
    ['rgba(255, 255, 255, 0.85)', 4, false],
    [color, 2.2, true],
  ] as const) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width * scale;
    ctx.setLineDash(dash ? [7 * scale, 5 * scale] : []);
    ctx.beginPath();
    for (const [ex, ey] of ends) ctx.moveTo(bx, by), ctx.lineTo(ex, ey);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.fillStyle = color;
  for (const [ex, ey] of ends) {
    ctx.beginPath();
    ctx.arc(ex, ey, 3.2 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.lineCap = 'butt';
}

/** Colours of people by job (unemployed, transport, building, workers, steward); the town hall window uses the same. */
export const JOB_COLORS = ['#3a4652', '#2f7bd6', '#ef8a1f', '#8a5a3c', '#7b4fc9'] as const;

/** A person on screen (device pixels), with what they are doing. */
export interface PersonSpot {
  x: number;
  y: number;
  job: number;
  /** What they carry: a kind of thing (a log on their shoulder), 0 nothing. */
  load: number;
  work: boolean;
  alpha: number;
  /** How high they are in their step (0–1) while walking. */
  bob: number;
  /** How big: 1 grown up, less for a child. */
  size: number;
  /** How white with age: 0 young, 1 white as a body. */
  pale: number;
  /** How hungry: 0 full, up to 1 as they starve (their ring broken into dashes, the more the hungrier). Left out: full. */
  hunger?: number;
  /** Their country's two colours, shown as a little flag over them, so one's own are told from others'. */
  flag?: [Rgb, Rgb];
}

/** `a` mixed toward `b` by `k` (0–1), as a CSS colour. */
function mixColor(a: string, b: string, k: number, alpha = 1): string {
  const x = hexToRgb(a);
  const y = hexToRgb(b);
  const c = (i: number) => Math.round((x[i] + (y[i] - x[i]) * k) * 255);
  return `rgba(${c(0)}, ${c(1)}, ${c(2)}, ${alpha})`;
}

/** The white of the dead, and of the old as they near the end. */
const BONE = '#f6f7f8';
/** How many shades of white old age is drawn in. */
const PALE_STEPS = 8;
/** Body colours by job, then by shade of white. */
const PALE_BODIES = JOB_COLORS.map((color) => Array.from({ length: PALE_STEPS }, (_, k) => (k ? mixColor(color, BONE, k / (PALE_STEPS - 1)) : color)));
/** How many steps of hunger a ring is drawn in: whole when full, then broken more and more. */
const HUNGER_STEPS = 6;
/** Dashes round a ring when hungry. */
const HUNGER_DASHES = 8;
/** The step of hunger (0 full) someone `hunger` (0–1) hungry is drawn at. */
const hungerStep = (hunger = 0) => (hunger > 0 ? Math.min(HUNGER_STEPS - 1, 1 + Math.floor(hunger * (HUNGER_STEPS - 1))) : 0);
/** The white ring greys as they whiten, so the old still stand out from the ground. */
const PALE_RINGS = Array.from({ length: PALE_STEPS }, (_, k) => mixColor('#ffffff', '#9ba5af', k / (PALE_STEPS - 1), 0.95));

/**
 * People: round figures in their job's colour, ringed in white, with a soft
 * shadow under each, all `r` device pixels in radius wherever they are
 * (children smaller). They whiten with age. They bob along as they walk,
 * whoever carries a log has it on their shoulder, builders and farm hands at
 * work hammer away. `time` is in seconds.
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
  // By job, then by shade of white; only the shades someone is in get drawn.
  const byJob = JOB_COLORS.map(() => Array.from({ length: PALE_STEPS }, () => new Path2D()));
  const shades = new Set<number>();
  // The rings, by step of hunger (0: full, a whole ring) and then shade of white.
  const rings = Array.from({ length: HUNGER_STEPS }, () => Array.from({ length: PALE_STEPS }, () => new Path2D()));
  const hungers = new Set<number>();
  const crates = new Path2D();
  // Logs carried, by wood: oak, fir, palm.
  const woods = [LOG_LOOK, FIR_LOOK, PALM_LOOK];
  const logs = woods.map(() => new Path2D());
  const logEnds = woods.map(() => new Path2D());
  const seeds = new Path2D();
  const sheaves = new Path2D();
  const bands = new Path2D();
  const stones = new Path2D();
  const stoneTops = new Path2D();
  const sandstones = new Path2D();
  const sandstoneTops = new Path2D();
  // Saplings carried, by wood: oak, fir, palm.
  const saplings = [OAK_SAPLING_LOOK, FIR_SAPLING_LOOK, PALM_SAPLING_LOOK];
  const leaves = saplings.map(() => new Path2D());
  const balls = new Path2D();
  const sacks = new Path2D();
  const sackTies = new Path2D();
  const loaves = new Path2D();
  const loafCuts = new Path2D();
  const fishes = new Path2D();
  const fishTails = new Path2D();
  const bakedFishes = new Path2D();
  const bakedTails = new Path2D();
  const potatoes = new Path2D();
  const potatoEyes = new Path2D();
  const bakedPotatoes = new Path2D();
  const potatoSplits = new Path2D();
  for (const p of people) {
    const s = r * p.size;
    // A hop with every step; builders hammer away with a quicker one.
    const lift = p.work ? Math.abs(Math.sin(time * 9 + p.x)) * 0.45 * s : p.bob * 0.32 * s;
    const y = p.y - lift;
    // The shadow stays on the ground, a touch smaller while they are up.
    const sr = s * (1.15 - 0.12 * (lift / s));
    shadows.moveTo(p.x + sr, p.y + 0.35 * s);
    shadows.arc(p.x, p.y + 0.35 * s, sr, 0, Math.PI * 2);
    const job = byJob[p.job] ? p.job : 0;
    const shade = Math.min(PALE_STEPS - 1, Math.max(0, Math.round(p.pale * (PALE_STEPS - 1))));
    shades.add(job * PALE_STEPS + shade);
    const dots = byJob[job][shade];
    dots.moveTo(p.x + s, y);
    dots.arc(p.x, y, s, 0, Math.PI * 2);
    const hunger = hungerStep(p.hunger);
    hungers.add(hunger * PALE_STEPS + shade);
    const ring = rings[hunger][shade];
    ring.moveTo(p.x + s, y);
    ring.arc(p.x, y, s, 0, Math.PI * 2);
    if (p.load === SEED) grains(seeds, p.x + 0.8 * s, y - 0.9 * s, 0.4, 9 * s);
    else if (p.load === WHEAT) {
      roundRect(sheaves, p.x - 1.1 * s, y - 1.15 * s, 2.3 * s, 0.62 * s, 0.31 * s);
      bands.rect(p.x - 0.1 * s, y - 1.15 * s, 0.2 * s, 0.62 * s);
    } else if (isStone(p.load)) {
      // A block of stone (or sandstone) carried on the shoulder.
      const sand = p.load === SANDSTONE;
      block(sand ? sandstones : stones, p.x + 0.3 * s, y - 0.95 * s, 0, 1.7 * s, 1.15 * s);
      block(sand ? sandstoneTops : stoneTops, p.x + 0.2 * s, y - 1.08 * s, 0, 1.0 * s, 0.5 * s);
    } else if (isWood(p.load)) {
      const k = p.load === FIR_LOG ? 1 : p.load === PALM_LOG ? 2 : 0;
      roundRect(logs[k], p.x - 1.1 * s, y - 1.15 * s, 2.3 * s, 0.62 * s, 0.31 * s);
      logEnds[k].moveTo(p.x + 1.15 * s, y - 0.84 * s);
      logEnds[k].arc(p.x + 0.89 * s, y - 0.84 * s, 0.24 * s, 0, Math.PI * 2);
    } else if (isSapling(p.load)) {
      // A sapling held up in front, its leaves on top.
      const k = p.load === FIR_SAPLING ? 1 : p.load === PALM_SAPLING ? 2 : 0;
      sapling(leaves[k], balls, p.x + 0.55 * s, y - 1.0 * s, 0, -1, -Math.PI / 2, 9 * s);
    } else if (p.load === FLOUR) sack(sacks, sackTies, p.x + 0.4 * s, y - 1.0 * s, -0.3, 11 * s);
    else if (p.load === BREAD) loaf(loaves, loafCuts, p.x + 0.4 * s, y - 1.0 * s, 1, 0, 10 * s);
    else if (p.load === FISH) fish(fishes, fishTails, p.x + 0.4 * s, y - 1.0 * s, 1, 0.2, 10 * s);
    else if (p.load === BAKED_FISH) fish(bakedFishes, bakedTails, p.x + 0.4 * s, y - 1.0 * s, 1, 0.2, 10 * s);
    else if (p.load === POTATO) potato(potatoes, potatoEyes, p.x + 0.4 * s, y - 1.0 * s, 1, 0.1, 13 * s, false);
    else if (p.load === BAKED_POTATO) potato(bakedPotatoes, potatoSplits, p.x + 0.4 * s, y - 1.0 * s, 1, 0.1, 13 * s, true);
    else if (p.load) crates.rect(p.x + 0.35 * s, y - 1.35 * s, 1.1 * s, 1.1 * s);
  }
  ctx.fillStyle = 'rgba(30, 36, 44, 0.28)';
  ctx.fill(shadows);
  drawFlags(ctx, people, r, time);
  ctx.lineWidth = Math.max(1, r * 0.42);
  // Rings under the bodies: whole for the full, broken into dashes for the hungry, the gaps wider the hungrier they are.
  const round = 2 * Math.PI * r;
  for (const k of [...hungers].sort((a, b) => a - b)) {
    const step = Math.floor(k / PALE_STEPS);
    const gap = step ? (round / HUNGER_DASHES) * (0.2 + (0.55 * (step - 1)) / (HUNGER_STEPS - 2)) : 0;
    ctx.setLineDash(step ? [round / HUNGER_DASHES - gap, gap] : []);
    ctx.strokeStyle = PALE_RINGS[k % PALE_STEPS];
    ctx.stroke(rings[step][k % PALE_STEPS]);
  }
  ctx.setLineDash([]);
  for (const k of [...shades].sort((a, b) => a - b)) {
    const job = Math.floor(k / PALE_STEPS);
    const shade = k % PALE_STEPS;
    const dots = byJob[job][shade];
    ctx.fillStyle = PALE_BODIES[job][shade];
    ctx.fill(dots);
  }
  ctx.lineWidth = Math.max(1, r * 0.25);
  ctx.strokeStyle = '#7a5a2e';
  ctx.fillStyle = '#e8b85a';
  ctx.fill(crates);
  ctx.stroke(crates);
  woods.forEach((look, k) => {
    ctx.strokeStyle = look.edge;
    ctx.fillStyle = look.fill;
    ctx.fill(logs[k]);
    ctx.stroke(logs[k]);
    ctx.fillStyle = look.detail;
    ctx.fill(logEnds[k]);
  });
  ctx.strokeStyle = SEED_LOOK.edge;
  ctx.fillStyle = SEED_LOOK.fill;
  ctx.fill(seeds);
  ctx.stroke(seeds);
  ctx.strokeStyle = WHEAT_LOOK.edge;
  ctx.fillStyle = WHEAT_LOOK.fill;
  ctx.fill(sheaves);
  ctx.stroke(sheaves);
  ctx.fillStyle = WHEAT_LOOK.detail;
  ctx.fill(bands);
  ctx.strokeStyle = STONE_LOOK.edge;
  ctx.fillStyle = STONE_LOOK.fill;
  ctx.fill(stones);
  ctx.stroke(stones);
  ctx.fillStyle = STONE_LOOK.detail;
  ctx.fill(stoneTops);
  ctx.strokeStyle = SANDSTONE_LOOK.edge;
  ctx.fillStyle = SANDSTONE_LOOK.fill;
  ctx.fill(sandstones);
  ctx.stroke(sandstones);
  ctx.fillStyle = SANDSTONE_LOOK.detail;
  ctx.fill(sandstoneTops);
  saplings.forEach((look, k) => {
    ctx.strokeStyle = look.edge;
    ctx.fillStyle = look.fill;
    ctx.fill(leaves[k]);
    ctx.stroke(leaves[k]);
  });
  ctx.fillStyle = OAK_SAPLING_LOOK.detail;
  ctx.fill(balls);
  ctx.strokeStyle = FLOUR_LOOK.edge;
  ctx.fillStyle = FLOUR_LOOK.fill;
  ctx.fill(sacks);
  ctx.stroke(sacks);
  ctx.fillStyle = FLOUR_LOOK.detail;
  ctx.fill(sackTies);
  ctx.stroke(sackTies);
  ctx.strokeStyle = BREAD_LOOK.edge;
  ctx.fillStyle = BREAD_LOOK.fill;
  ctx.fill(loaves);
  ctx.stroke(loaves);
  ctx.strokeStyle = BREAD_LOOK.detail;
  ctx.stroke(loafCuts);
  ctx.strokeStyle = FISH_LOOK.edge;
  ctx.fillStyle = FISH_LOOK.fill;
  ctx.fill(fishes);
  ctx.stroke(fishes);
  ctx.fillStyle = FISH_LOOK.detail;
  ctx.fill(fishTails);
  ctx.stroke(fishTails);
  ctx.strokeStyle = BAKED_FISH_LOOK.edge;
  ctx.fillStyle = BAKED_FISH_LOOK.fill;
  ctx.fill(bakedFishes);
  ctx.stroke(bakedFishes);
  ctx.fillStyle = BAKED_FISH_LOOK.detail;
  ctx.fill(bakedTails);
  ctx.stroke(bakedTails);
  for (const [body, detail, look] of [
    [potatoes, potatoEyes, POTATO_LOOK],
    [bakedPotatoes, potatoSplits, BAKED_POTATO_LOOK],
  ] as const) {
    ctx.strokeStyle = look.edge;
    ctx.fillStyle = look.fill;
    ctx.fill(body);
    ctx.stroke(body);
    ctx.fillStyle = look.detail;
    ctx.fill(detail);
  }
}

/**
 * Each one's country, quietly: two short bands in its colours, one over the
 * other like its flag, a little above their head (and anything they carry),
 * half see-through and only once they are big enough on screen to make out.
 */
function drawFlags(ctx: CanvasRenderingContext2D, people: PersonSpot[], r: number, time: number): void {
  if (r < 3) return;
  const alpha = ctx.globalAlpha;
  ctx.globalAlpha = alpha * Math.min(0.75, (r - 3) / 4);
  for (const p of people) {
    if (!p.flag) continue;
    const s = r * p.size;
    const lift = p.work ? Math.abs(Math.sin(time * 9 + p.x)) * 0.45 * s : p.bob * 0.32 * s;
    const w = 1.1 * s;
    const h = Math.max(1, 0.2 * s);
    const x = p.x - w / 2;
    const y = p.y - lift - 2.05 * s;
    ctx.fillStyle = css(p.flag[0]);
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = css(p.flag[1]);
    ctx.fillRect(x, y + h, w, h);
  }
  ctx.globalAlpha = alpha;
}

/**
 * The dead: white figures lying on the ground, a head at one end, edged in
 * grey, `r` device pixels as the living are (see drawPeople).
 */
export function drawBodies(ctx: CanvasRenderingContext2D, bodies: Point[], r: number, fade = 1): void {
  if (!bodies.length) return;
  const shadows = new Path2D();
  const figures = new Path2D();
  for (const [x, y] of bodies) {
    shadows.ellipse(x + 0.05 * r, y + 0.3 * r, 1.75 * r, 0.75 * r, 0, 0, Math.PI * 2);
    figures.ellipse(x + 0.3 * r, y, 1.15 * r, 0.6 * r, 0, 0, Math.PI * 2);
    figures.moveTo(x - 0.65 * r, y);
    figures.arc(x - 1.1 * r, y, 0.45 * r, 0, Math.PI * 2);
  }
  ctx.globalAlpha = fade;
  ctx.fillStyle = 'rgba(30, 36, 44, 0.22)';
  ctx.fill(shadows);
  ctx.lineWidth = Math.max(1, r * 0.3);
  ctx.strokeStyle = '#8d97a1';
  ctx.stroke(figures);
  ctx.fillStyle = BONE;
  ctx.fill(figures);
  ctx.globalAlpha = 1;
}

/** Road colours: the kerb, the road itself, and the line it is from far away. */
const ROAD_EDGE = '#a39274';
const ROAD_TOP = '#e3d8c0';
const ROAD_FAR = '#9c8b6c';
/** Planned road, a plan for the builders: barely there, with a dashed line along it. */
const PLAN_ALPHA = 0.2;
const PLAN_FAR_ALPHA = 0.2;
const PLAN_LINE = '#4d4233';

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
 * Roads: built road, and planned road waiting for the builders, drawn as a
 * see-through plan (the road's shape barely tinted, a dashed line along its
 * middle) that fills in as it is laid (`progress`).
 * Each cell draws a middle and an arm to every side that leads on, so roads
 * join up as they are laid. Built road shows `alpha` strong.
 */
export function drawRoads(ctx: CanvasRenderingContext2D, built: RoadSpot[], planned: (RoadSpot & { progress: number })[], cell: number, scale: number, alpha = 1): void {
  const far = cell < 6 * scale;
  if (far) {
    const width = Math.max(1.5 * scale, 0.34 * cell);
    ctx.fillStyle = ROAD_FAR;
    ctx.globalAlpha = alpha;
    if (built.length) ctx.fill(roadShape(built, cell, width, false));
    ctx.globalAlpha = 1;
    if (planned.length) {
      ctx.globalAlpha = PLAN_FAR_ALPHA;
      ctx.fill(roadShape(planned, cell, width, false));
      ctx.globalAlpha = 1;
    }
    return;
  }
  if (planned.length) {
    ctx.globalAlpha = PLAN_ALPHA;
    ctx.fillStyle = ROAD_TOP;
    ctx.fill(roadShape(planned, cell, 0.62 * cell, true));
    ctx.globalAlpha = 1;
    // The plan's middle line, dashed.
    const line = new Path2D();
    for (const { x, y, sides } of planned) {
      const mx = x + cell / 2;
      const my = y + cell / 2;
      if (!sides) {
        line.moveTo(mx - cell * 0.2, my);
        line.lineTo(mx + cell * 0.2, my);
        continue;
      }
      if (sides & 1) {
        line.moveTo(mx, my);
        line.lineTo(mx, y);
      }
      if (sides & 2) {
        line.moveTo(mx, my);
        line.lineTo(x + cell, my);
      }
      if (sides & 4) {
        line.moveTo(mx, my);
        line.lineTo(mx, y + cell);
      }
      if (sides & 8) {
        line.moveTo(mx, my);
        line.lineTo(x, my);
      }
    }
    ctx.save();
    ctx.strokeStyle = PLAN_LINE;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = Math.max(scale, 0.05 * cell);
    ctx.setLineDash([0.14 * cell, 0.11 * cell]);
    ctx.lineCap = 'butt';
    ctx.stroke(line);
    ctx.restore();
  }
  // Road being laid shows more solid as the work goes on.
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
  // Built road of a town in ruins wears away (`alpha` under 1).
  ctx.globalAlpha = alpha;
  ctx.fillStyle = ROAD_EDGE;
  ctx.fill(roadShape(built, cell, 0.62 * cell, true));
  ctx.fillStyle = ROAD_TOP;
  ctx.fill(roadShape(built, cell, 0.5 * cell, true));
  ctx.globalAlpha = 1;
}

/**
 * How far a tree is felled: a little bar over its crown, its middle at x and
 * its bottom at y (device pixels), `cell` device pixels per cell.
 */
export function drawFelling(ctx: CanvasRenderingContext2D, x: number, y: number, cell: number, scale: number, share: number, stone = false): void {
  const w = Math.max(20 * scale, 0.7 * cell);
  const h = Math.max(5 * scale, 0.11 * cell);
  const left = x - w / 2;
  const top = y - h - 2 * scale;
  ctx.beginPath();
  roundRect(ctx, left - scale, top - scale, w + 2 * scale, h + 2 * scale, (h + 2 * scale) / 2);
  ctx.fillStyle = 'rgba(32, 28, 22, 0.72)';
  ctx.fill();
  const done = Math.max(0, Math.min(1, share)) * w;
  if (done > 0.5) {
    ctx.beginPath();
    roundRect(ctx, left, top, Math.max(h, done), h, h / 2);
    ctx.fillStyle = stone ? MINE_COLOR : FELL_COLOR;
    ctx.fill();
  }
}

/** The bar of a tree being felled, and of a boulder being mined. */
const FELL_COLOR = '#f0b44c';
const MINE_COLOR = '#c9d3dc';

/** A layer to draw the jeep on while it fades in or out. */
let jeepLayer: HTMLCanvasElement | null = null;

/**
 * The founding jeep, seen from above: an open-top army off-roader in olive,
 * at (x, y) device pixels facing (dx, dy), `cell` device pixels per cell and
 * `size` cells to its unit, with a figure on each taken seat (seat places in
 * cells), as big as people anywhere else (`r`). Its shadow falls to the
 * south, as the buildings' do, whichever way it faces. While it fades in or
 * out it is drawn whole first, so its parts do not show through each other.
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
  if (alpha <= 0) return;
  if (alpha >= 0.999) {
    jeepBody(ctx, x, y, dx, dy, cell, size, seats, r);
    return;
  }
  const side = Math.ceil(2 * (0.85 * cell * size + r) + 8);
  jeepLayer ??= document.createElement('canvas');
  if (jeepLayer.width < side || jeepLayer.height < side) {
    jeepLayer.width = side;
    jeepLayer.height = side;
  }
  const layer = jeepLayer.getContext('2d');
  if (!layer) return;
  layer.setTransform(1, 0, 0, 1, 0, 0);
  layer.clearRect(0, 0, side, side);
  jeepBody(layer, side / 2, side / 2, dx, dy, cell, size, seats, r);
  ctx.globalAlpha = alpha;
  ctx.drawImage(jeepLayer, 0, 0, side, side, x - side / 2, y - side / 2, side, side);
  ctx.globalAlpha = 1;
}

function jeepBody(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dx: number,
  dy: number,
  cell: number,
  size: number,
  seats: { u: number; v: number; taken: boolean }[],
  r: number,
): void {
  const u = cell * size;
  const angle = Math.atan2(dy, dx);
  // Shadow, a little to the south of the body.
  ctx.save();
  ctx.translate(x, y + 0.1 * u);
  ctx.rotate(angle);
  ctx.fillStyle = 'rgba(20, 24, 16, 0.26)';
  ctx.beginPath();
  roundRect(ctx, -0.64 * u, -0.38 * u, 1.28 * u, 0.76 * u, 0.14 * u);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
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
  // The people on board, as big as anywhere else.
  const dots = new Path2D();
  for (const s of seats) {
    if (!s.taken) continue;
    dots.moveTo(s.u * cell + r, s.v * cell);
    dots.arc(s.u * cell, s.v * cell, r, 0, Math.PI * 2);
  }
  ctx.lineWidth = Math.max(1, r * 0.42);
  ctx.strokeStyle = '#ffffff';
  ctx.stroke(dots);
  ctx.fillStyle = JOB_COLORS[0];
  ctx.fill(dots);
  ctx.restore();
}

/** A working building's homestead on screen (see homestead.ts): device pixels, cells `u` across. */
export interface HomesteadSpot {
  /** The north-west corners of its open ground and of what is built round the building. */
  ground: [number, number][];
  /** Its fence: a cell's north-west corner and the side (0 north, 1 east, 2 south, 3 west). */
  fence: [number, number, number][];
  /** Its gate, as for `fence`. */
  gate: [number, number, number] | null;
  /** The path from the door to the road, point by point. */
  path: [number, number][];
  level: number;
  /** The north-west corners of cells with flowers. */
  flowers: [number, number][];
  /** Clumps of flowers along the path, their middles. */
  beds: [number, number][];
  /** Where a bench stands by the door, its middle, and the side of the building the door is on. */
  bench: [number, number, number] | null;
  seed: number;
}

/**
 * Homesteads round working buildings: trodden ground under the building and
 * all it built round it, a fence round the edge (woven wattle, then white
 * pickets) with a gate where the path goes out, flowers, and a bench by the
 * door; and the dirt path from its door to the road.
 */
export function drawHomesteads(ctx: CanvasRenderingContext2D, all: HomesteadSpot[], cell: number, scale: number, flatParts = true): void {
  if (!all.length) return;
  const u = cell;
  const far = u < 10 * scale;
  for (const h of all) {
    // The trodden ground.
    if (h.ground.length) {
      ctx.fillStyle = 'rgba(196, 168, 118, 0.62)';
      for (const [x, y] of h.ground) ctx.fillRect(x, y, u, u);
      if (!far) {
        ctx.fillStyle = 'rgba(150, 120, 78, 0.35)';
        h.ground.forEach(([x, y], k) => {
          for (let s = 0; s < 4; s++) {
            const a = (h.seed * 13 + k * 31 + s * 17) % 97;
            ctx.fillRect(x + ((a * 7) % 90) / 100 * u + 0.04 * u, y + ((a * 11) % 86) / 100 * u + 0.06 * u, 0.05 * u, 0.03 * u);
          }
        });
      }
    }
    // The path to the road.
    if (h.path.length > 1) {
      const line = (width: number, style: string) => {
        ctx.strokeStyle = style;
        ctx.lineWidth = width;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        h.path.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.stroke();
      };
      line(0.34 * u, 'rgba(140, 110, 70, 0.45)');
      line(0.26 * u, 'rgba(214, 186, 136, 0.95)');
      ctx.lineCap = 'butt';
      ctx.lineJoin = 'miter';
    }
    // In 3D the fence, gate, flowers and bench stand up (world3d.ts yardShape).
    if (far || !flatParts) continue;
    // The fence: woven wattle round a plain homestead, white pickets round a fine one.
    const picket = h.level >= 2;
    const ends = (x: number, y: number, side: number): [number, number, number, number] =>
      side === 0 ? [x, y, x + u, y] : side === 1 ? [x + u, y, x + u, y + u] : side === 2 ? [x, y + u, x + u, y + u] : [x, y, x, y + u];
    ctx.lineCap = 'round';
    for (const [x, y, side] of h.fence) {
      const [ax, ay, bx, by] = ends(x, y, side);
      if (picket) {
        // A shadow, the rail, then square posts along it.
        ctx.strokeStyle = 'rgba(60, 45, 25, 0.28)';
        ctx.lineWidth = Math.max(1, 0.07 * u);
        ctx.beginPath();
        ctx.moveTo(ax + 0.02 * u, ay + 0.035 * u);
        ctx.lineTo(bx + 0.02 * u, by + 0.035 * u);
        ctx.stroke();
        ctx.strokeStyle = '#efe8d6';
        ctx.lineWidth = Math.max(1, 0.045 * u);
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
        ctx.fillStyle = '#fbf8ef';
        ctx.strokeStyle = '#8c8270';
        ctx.lineWidth = Math.max(0.5, 0.014 * u);
        for (let t = 0; t <= 1; t += 0.25) {
          const px = ax + (bx - ax) * t;
          const py = ay + (by - ay) * t;
          ctx.fillRect(px - 0.04 * u, py - 0.04 * u, 0.08 * u, 0.08 * u);
          ctx.strokeRect(px - 0.04 * u, py - 0.04 * u, 0.08 * u, 0.08 * u);
        }
      } else {
        // Two woven withies along stakes.
        ctx.strokeStyle = '#7a5532';
        ctx.lineWidth = Math.max(1, 0.05 * u);
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
        ctx.strokeStyle = '#a57a4a';
        ctx.lineWidth = Math.max(1, 0.022 * u);
        ctx.beginPath();
        const nx = by - ay ? 1 : 0;
        const ny = bx - ax ? 1 : 0;
        for (let t = 0; t < 1; t += 0.125) {
          const px = ax + (bx - ax) * t;
          const py = ay + (by - ay) * t;
          const o = (Math.round(t * 8) % 2 ? 1 : -1) * 0.025 * u;
          ctx.moveTo(px + nx * o, py + ny * o);
          ctx.lineTo(ax + (bx - ax) * (t + 0.125) - nx * o, ay + (by - ay) * (t + 0.125) - ny * o);
        }
        ctx.stroke();
        ctx.fillStyle = '#5a3c22';
        for (const t of [0, 0.5, 1]) {
          ctx.beginPath();
          ctx.arc(ax + (bx - ax) * t, ay + (by - ay) * t, 0.035 * u, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.lineCap = 'butt';
    // The gate: two posts.
    if (h.gate) {
      const [ax, ay, bx, by] = ends(h.gate[0], h.gate[1], h.gate[2]);
      ctx.fillStyle = picket ? '#e8e0cc' : '#5a3c22';
      ctx.strokeStyle = '#6b5a44';
      ctx.lineWidth = Math.max(0.5, 0.015 * u);
      for (const [px, py] of [
        [ax, ay],
        [bx, by],
      ]) {
        ctx.fillRect(px - 0.06 * u, py - 0.06 * u, 0.12 * u, 0.12 * u);
        ctx.strokeRect(px - 0.06 * u, py - 0.06 * u, 0.12 * u, 0.12 * u);
      }
    }
    // Flowers.
    const colors = ['#e2574c', '#f2c94c', '#bb6bd9', '#f7f7f7', '#f08ab0'];
    h.flowers.forEach(([x, y], k) => {
      for (let s = 0; s < 7; s++) {
        const a = (h.seed * 7 + k * 41 + s * 23) % 101;
        const fx = x + (0.15 + ((a * 13) % 70) / 100) * u;
        const fy = y + (0.15 + ((a * 29) % 70) / 100) * u;
        ctx.fillStyle = '#4f8a3c';
        ctx.beginPath();
        ctx.arc(fx, fy + 0.02 * u, 0.045 * u, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = colors[(a + s) % colors.length];
        ctx.beginPath();
        ctx.arc(fx, fy, 0.03 * u, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    // Clumps of flowers along the path.
    h.beds.forEach(([x, y], k) => {
      ctx.fillStyle = '#4f8a3c';
      ctx.beginPath();
      ctx.ellipse(x, y + 0.02 * u, 0.13 * u, 0.09 * u, 0, 0, Math.PI * 2);
      ctx.fill();
      for (let s = 0; s < 4; s++) {
        const a = (h.seed * 5 + k * 19 + s * 37) % 89;
        ctx.fillStyle = colors[(a + s) % colors.length];
        ctx.beginPath();
        ctx.arc(x + (s % 2 ? 0.06 : -0.06) * u + ((a % 5) - 2) * 0.01 * u, y + (s < 2 ? -0.03 : 0.04) * u, 0.032 * u, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    // A bench by the door, along the wall.
    if (h.bench) {
      const [bx, by, side] = h.bench;
      const [w, d] = side % 2 ? [0.1, 0.4] : [0.4, 0.1];
      ctx.fillStyle = 'rgba(0, 0, 0, 0.15)';
      ctx.fillRect(bx - (w / 2) * u + 0.02 * u, by - (d / 2) * u + 0.03 * u, w * u, d * u);
      ctx.fillStyle = '#8a5a32';
      ctx.strokeStyle = '#5c3b22';
      ctx.lineWidth = Math.max(0.5, 0.015 * u);
      ctx.fillRect(bx - (w / 2) * u, by - (d / 2) * u, w * u, d * u);
      ctx.strokeRect(bx - (w / 2) * u, by - (d / 2) * u, w * u, d * u);
    }
  }
}

/**
 * A work place of a farm, a sawmill or a pier on the top layer (see
 * drawSpotEffects): the middle of its cell in device pixels, whether it is
 * round the building on open water (a boat), which side the pier's shore is,
 * and whether someone works there now.
 */
export interface SpotEffect {
  x: number;
  y: number;
  kind: string;
  water: boolean;
  shore: number;
  busy: boolean;
  phase: number;
}

/**
 * What moves at work places: a flail lying on the threshing floor, or
 * swung by the thresher with chaff flying off; a bow saw resting on the
 * log, or drawn to and fro with sawdust falling; rings spreading round a
 * fisher's float while they fish. Still where nobody works.
 */
export function drawSpotEffects(ctx: CanvasRenderingContext2D, all: SpotEffect[], cell: number, scale: number, time: number): void {
  if (!all.length || cell < 10 * scale) return;
  const u = cell;
  ctx.lineCap = 'round';
  for (const s of all) {
    const t = time + s.phase;
    if (s.kind === 'farm') {
      ctx.strokeStyle = '#6e4a2a';
      ctx.lineWidth = Math.max(1, 0.035 * u);
      ctx.beginPath();
      if (!s.busy) {
        ctx.moveTo(s.x - 0.2 * u, s.y + 0.3 * u);
        ctx.lineTo(s.x + 0.12 * u, s.y + 0.1 * u);
        ctx.moveTo(s.x + 0.14 * u, s.y + 0.1 * u);
        ctx.lineTo(s.x + 0.28 * u, s.y + 0.22 * u);
        ctx.stroke();
        continue;
      }
      // Held at the thresher's hands, the handle up and down, the swingle beating the sheaves.
      const swing = 0.5 + 0.5 * Math.sin(t * 5.5);
      const hx = s.x + 0.06 * u;
      const hy = s.y + 0.08 * u;
      const a = -Math.PI / 2 - 0.2 + swing * 1.5;
      const ex = hx + Math.cos(a) * 0.32 * u;
      const ey = hy + Math.sin(a) * 0.32 * u;
      const b = a + 0.6 + swing * 1.1;
      ctx.moveTo(hx, hy);
      ctx.lineTo(ex, ey);
      ctx.moveTo(ex, ey);
      ctx.lineTo(ex + Math.cos(b) * 0.16 * u, ey + Math.sin(b) * 0.16 * u);
      ctx.stroke();
      // Chaff blown off.
      for (let k = 0; k < 5; k++) {
        const f = (t * 0.7 + k / 5) % 1;
        ctx.fillStyle = `rgba(240, 220, 150, ${(0.8 * (1 - f)).toFixed(3)})`;
        ctx.fillRect(s.x + (0.1 + 0.4 * f) * u + Math.sin(f * 9 + k) * 0.05 * u, s.y + (0.12 - 0.45 * f) * u, 0.035 * u, 0.02 * u);
      }
    } else if (s.kind === 'sawmill') {
      // The bow saw: on the log, drawn to and fro while a sawyer saws.
      const off = s.busy ? Math.sin(t * 7) * 0.12 * u : 0;
      const x0 = s.x - 0.08 * u + off;
      const x1 = s.x + 0.16 * u + off;
      const y0 = s.y - 0.04 * u;
      ctx.strokeStyle = '#8a8f96';
      ctx.lineWidth = Math.max(1, 0.025 * u);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0, y0 - 0.26 * u);
      ctx.lineTo(x1, y0 - 0.26 * u);
      ctx.lineTo(x1, y0);
      ctx.stroke();
      if (!s.busy) continue;
      for (let k = 0; k < 4; k++) {
        const f = (t * 1.3 + k / 4) % 1;
        ctx.fillStyle = `rgba(226, 192, 128, ${(0.9 * (1 - f)).toFixed(3)})`;
        ctx.fillRect(s.x + 0.02 * u + Math.sin(k * 2.1) * 0.06 * u, s.y + (0.08 + 0.3 * f) * u, 0.03 * u, 0.03 * u);
      }
    } else if (s.kind === 'port' && s.busy) {
      // Where the float is: off the pier's end away from the shore, or off the boat's side.
      const [ox, oy] = [[0, 1], [-1, 0], [0, -1], [1, 0]][s.shore % 4];
      const fx = s.water ? s.x + (ox * 0.16 - oy * 0.5) * u : s.x + (ox * 1.02 + oy * 0.2) * u;
      const fy = s.water ? s.y + (oy * 0.16 + ox * 0.5) * u : s.y + (oy * 1.02 - ox * 0.2) * u + 0.1 * u;
      for (let k = 0; k < 2; k++) {
        const f = (t * 0.45 + k / 2) % 1;
        ctx.strokeStyle = `rgba(240, 248, 252, ${(0.7 * (1 - f)).toFixed(3)})`;
        ctx.lineWidth = Math.max(1, 0.015 * u);
        ctx.beginPath();
        ctx.ellipse(fx, fy, (0.04 + 0.16 * f) * u, (0.025 + 0.1 * f) * u, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }
  ctx.lineCap = 'butt';
}

/**
 * Where a tap builds something while building in a working building: a
 * soft dashed square with a plus in each such cell, so that the free places
 * show before anyone taps.
 */
export function drawHints(ctx: CanvasRenderingContext2D, cells: { x: number; y: number }[], cell: number, scale: number, color: string): void {
  if (!cells.length) return;
  const u = cell;
  const pad = 0.14 * u;
  const box = new Path2D();
  const plus = new Path2D();
  const arm = Math.min(0.14 * u, 9 * scale);
  for (const c of cells) {
    box.rect(c.x + pad, c.y + pad, u - 2 * pad, u - 2 * pad);
    const cx = c.x + u / 2;
    const cy = c.y + u / 2;
    plus.moveTo(cx - arm, cy);
    plus.lineTo(cx + arm, cy);
    plus.moveTo(cx, cy - arm);
    plus.lineTo(cx, cy + arm);
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.fill(box);
  ctx.setLineDash([4 * scale, 3 * scale]);
  ctx.lineWidth = 1.4 * scale;
  ctx.strokeStyle = color;
  ctx.stroke(box);
  ctx.setLineDash([]);
  ctx.lineCap = 'round';
  ctx.lineWidth = 3.2 * scale;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.stroke(plus);
  ctx.lineWidth = 1.6 * scale;
  ctx.strokeStyle = color;
  ctx.stroke(plus);
  ctx.lineCap = 'butt';
}
