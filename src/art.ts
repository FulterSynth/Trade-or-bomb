import { ARMY, GENERAL, isLeader, STEWARD } from './work';
import { drawFloors, EARTH, type FloorSpot } from './animal-art';
import { drawBed } from './bed-art';
import { drawOvens, type OvenSpot } from './oven-art';
import { OLD_BED } from './beds';
import { bedOf, doorAlong, HALL_TABLE, homeBox, type Point, portBox, SHAFT, TABLE_RADIUS, WALL_THICK, workBox } from './buildings';
import { hexToRgb } from './colors';
import { CELL_PARTS } from './config';
import { HEALTH, shownHealth } from './folk';
import { BAKED_FISH, BAKED_MEAT, BAKED_POTATO, BOW, BREAD, COAL, FISH, IRON, IRON_ORE, SPEAR, SWORD, GRAIN, MEAT, STRAW, POTATO, FIR_LOG, FIR_SAPLING, FLOUR, isSapling, isStone, isWood, OAK_SAPLING, PALM_LOG, PALM_SAPLING, SANDSTONE, SEED, STONE, STORE_STACK, WHEAT } from './items';
import type { TroubleSign } from './market';
import { oval } from './oval';
import { frond, star as firStar } from './tree-painter';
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
  /** The side its door is on (0 north, 1 east, 2 south, 3 west; see homeDoor in zones.ts); south if not given. */
  door?: number;
  seed: number;
  /** How many storeys it has (see storeys.ts); one if not given. */
  storeys?: number;
  /** With the roof off, the storey its window shows (1 the ground floor); none: the ground floor. */
  floor?: number;
  /** With the roof off, the bed on each cell of that storey: what it is made of (0: not there yet; see beds.ts), how far its making is (0–1), and what was brought for it; none given: all of them there. */
  beds?: readonly { material: number; progress: number; things: readonly number[] }[];
}

/**
 * Where a home's door goes on the side `side` of its box (x, y, w × d): `half`
 * either way of the middle of that wall, from `from` to `to` out of it
 * (less than 0: inside), as [x, y, w, h].
 */
function doorBox(side: number | undefined, x: number, y: number, w: number, d: number, half: number, from: number, to: number): [number, number, number, number] {
  const cx = x + w / 2;
  const cy = y + d / 2;
  if (side === 0) return [cx - half, y - to, 2 * half, to - from];
  if (side === 1) return [x + w + from, cy - half, to - from, 2 * half];
  if (side === 3) return [x - to, cy - half, to - from, 2 * half];
  return [cx - half, y + d + from, 2 * half, to - from];
}

/** How each kind of home looks: roofs, its dark south side, and with the roof off its walls and floor. */
const HOME_STYLES = {
  [GRASS]: { far: '#d9a957', edge: '#7a5236', wall: '#8f6446', floor: '#f3e3c3', door: '#4a3020' },
  [DESERT]: { far: '#e2b77d', edge: '#a86f3e', wall: '#cf9a5f', floor: '#f6e6c8', door: '#6b4423' },
  [TUNDRA]: { far: '#e4f3fb', edge: '#8fb4cc', wall: '#b9dcef', floor: '#f4fafd', door: '#4f7389' },
  [OAK]: { far: '#d9a957', edge: '#5a3720', wall: '#6f4528', floor: '#efdcb9', door: '#3a2414' },
  [FIR]: { far: '#a2603a', edge: '#6e4428', wall: '#b77d4b', floor: '#f4e5c8', door: '#4a2c18' },
  [PALM]: { far: '#a9b862', edge: '#8a7552', wall: '#c4aa7a', floor: '#f6ebd2', door: '#5c4630' },
  [STONE_HOME]: { far: '#76838f', edge: '#58554f', wall: '#8b8780', floor: '#ece6da', door: '#3e3a36' },
} as const;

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
      for (const h of homes) {
        if (homeLook(h) !== look) continue;
        const b = homeBox(h.w, h.h);
        (look === FIR && h.biome === TUNDRA ? snowy : blocks).rect(h.x + b.x * u, h.y + b.y * u, b.w * u, b.h * u);
      }
      ctx.fillStyle = styleOf(look).far;
      ctx.fill(blocks);
      if (look === FIR) {
        ctx.fillStyle = '#e8f1f6';
        ctx.fill(snowy);
      }
    }
    return;
  }
  // The dark south side of every home first, then each kind's roof (or its insides).
  for (const look of LOOK_ORDER) {
    const mine = homes.filter((h) => homeLook(h) === look);
    if (!mine.length) continue;
    const style = styleOf(look);
    const edges = new Path2D();
    for (const h of mine) {
      const b = homeBox(h.w, h.h);
      const x = h.x + b.x * u;
      const y = h.y + b.y * u;
      if (round(h, look)) {
        const r = Math.min(b.w, b.h) * u * 0.5;
        edges.moveTo(x + b.w * u * 0.5 + r, y + b.h * u * 0.5 + 0.08 * u);
        edges.arc(x + b.w * u * 0.5, y + b.h * u * 0.5 + 0.08 * u, r, 0, Math.PI * 2);
      } else roundRect(edges, x, y + 0.08 * u, b.w * u, b.h * u, corner(look) * u);
    }
    ctx.fillStyle = style.edge;
    ctx.fill(edges);
    if (open) drawRooms(ctx, mine, u, scale, look);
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
  const doors = new Path2D();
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
      doors.rect(...doorBox(h.door, cx - r, cy - r, 2 * r, 2 * r, 0.065 * u, -0.02 * u, 0.08 * u));
      continue;
    }
    roundRect(rims, x, y, w, d, 0.14 * u);
    const i = 0.035 * u;
    hipRoof(facets, lines, x + i, y + i, w - 2 * i, d - 2 * i);
    doors.rect(...doorBox(h.door, x, y, w, d, 0.07 * u, -0.01 * u, 0.08 * u));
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
  ctx.fillStyle = styleOf(look).door;
  ctx.fill(doors);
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
  const doors = new Path2D();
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
    doors.rect(...doorBox(h.door, x, y, w, d, 0.07 * u, -0.01 * u, 0.08 * u));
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
  ctx.fillStyle = HOME_STYLES[FIR].door;
  ctx.fill(doors);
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
  const doors = new Path2D();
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
      doors.rect(...doorBox(h.door, cx - r, cy - r, 2 * r, 2 * r, 0.065 * u, -0.02 * u, 0.08 * u));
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
    doors.rect(...doorBox(h.door, x, y, w, d, 0.07 * u, -0.01 * u, 0.08 * u));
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
  ctx.fillStyle = HOME_STYLES[PALM].door;
  ctx.fill(doors);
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
  const doors = new Path2D();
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
    doors.rect(...doorBox(h.door, x, y, w, d, 0.08 * u, -0.01 * u, 0.08 * u));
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
  ctx.fillStyle = HOME_STYLES[STONE_HOME].door;
  ctx.fill(doors);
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
  const doors = new Path2D();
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
    if ((h.door ?? 2) === 2) {
      doors.moveTo(x + w / 2 - 0.07 * u, y + d + 0.08 * u);
      doors.lineTo(x + w / 2 - 0.07 * u, y + d + 0.01 * u);
      doors.arc(x + w / 2, y + d + 0.01 * u, 0.07 * u, Math.PI, 0);
      doors.lineTo(x + w / 2 + 0.07 * u, y + d + 0.08 * u);
      doors.closePath();
    } else doors.rect(...doorBox(h.door, x, y, w, d, 0.07 * u, -0.01 * u, 0.08 * u));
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
  ctx.fillStyle = HOME_STYLES[DESERT].door;
  ctx.fill(doors);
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
      roundRect(tunnels, cx - 0.1 * u, cy + r * 0.62, 0.2 * u, r * 0.38 + 0.12 * u, 0.06 * u);
      holes.rect(cx - 0.055 * u, cy + r + 0.03 * u, 0.11 * u, 0.07 * u);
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
    roundRect(tunnels, ...doorBox(h.door, x, y, w, d, 0.1 * u, -0.06 * u, 0.12 * u), 0.06 * u);
    holes.rect(...doorBox(h.door, x, y, w, d, 0.055 * u, 0.04 * u, 0.11 * u));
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

/** Homes with the roof off: the walls, the floor inside them, the doorway, and the beds of those who live there. */
function drawRooms(ctx: CanvasRenderingContext2D, homes: HomeSpot[], u: number, scale: number, look: number): void {
  const style = styleOf(look);
  const walls = new Path2D();
  const floors = new Path2D();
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
      floors.rect(...doorBox(h.door, cx - r, cy - r, 2 * r, 2 * r, 0.07 * u, -wall - 1, 1));
    } else {
      roundRect(walls, x, y, w, d, Math.min(0.12, corner(look)) * u);
      roundRect(floors, x + wall, y + wall, w - 2 * wall, d - 2 * wall, Math.min(0.09, corner(look) / 2) * u);
      floors.rect(...doorBox(h.door, x, y, w, d, 0.07 * u, -wall - 1, 1));
    }
  }
  ctx.fillStyle = style.wall;
  ctx.fill(walls);
  ctx.fillStyle = style.floor;
  ctx.fill(floors);
  for (const h of homes) {
    for (let k = 0; k < h.w * h.h; k++) {
      const [bx, by, bw, bh] = bedOf(h.w, h.h, k);
      const [x, y, w, d] = [h.x + bx * u, h.y + by * u, bw * u, bh * u];
      const bed = h.beds?.[k];
      if (!bed || bed.material) {
        // One from before beds were made of anything: as its home.
        const known = bed && bed.material !== OLD_BED ? bed.material : 0;
        drawBed(ctx, x, y, w, d, 2, known || h.wood || h.material || 0, u);
        continue;
      }
      if (!bed.things.length && !bed.progress) continue;
      // One being made: its outline with what was brought, then going up.
      if (bed.progress > 0) {
        ctx.fillStyle = bed.things[0] === STONE ? '#a39e94' : '#c0925a';
        ctx.fillRect(x, y + d * (1 - bed.progress), w, d * bed.progress);
      } else drawItems(ctx, [], bed.things.map((kind, n) => ({ x: x + w / 2, y: y + d / 2, kind, angle: 0, size: PILE_SIZE, pile: n })), u, scale);
      ctx.lineWidth = Math.max(1.2 * scale, 0.03 * u);
      ctx.strokeStyle = '#7a5230';
      ctx.setLineDash([0.08 * u, 0.06 * u]);
      ctx.strokeRect(x, y, w, d);
      ctx.setLineDash([]);
    }
  }
}

/** Stairs going up to the right: three steps in a square `s` across, its north-west corner at (x, y). */
function stairs(path: Path2D, x: number, y: number, s: number): void {
  const step = s / 3;
  for (let k = 0; k < 3; k++) path.rect(x + k * step, y + (2 - k) * step, s - k * step, step);
}

/**
 * Homes of more than one storey stand taller: their shadow falls further to
 * the south-east, a little more for each storey over the first. Drawn under
 * the homes; none with the roofs off.
 */
export function drawStoreyShadows(ctx: CanvasRenderingContext2D, homes: HomeSpot[], cell: number, scale: number, open: boolean): void {
  if (open || cell < 6 * scale) return;
  const u = cell;
  const shade = new Path2D();
  for (const h of homes) {
    const more = (h.storeys ?? 1) - 1;
    if (more <= 0) continue;
    const b = homeBox(h.w, h.h);
    const x = h.x + b.x * u;
    const y = h.y + b.y * u;
    const w = b.w * u;
    const d = b.h * u;
    const t = 0.09 * more * u;
    const i = 0.1 * u;
    shade.moveTo(x + w, y + i);
    shade.lineTo(x + w + t, y + i + t);
    shade.lineTo(x + w + t, y + d + t);
    shade.lineTo(x + i + t, y + d + t);
    shade.lineTo(x + i, y + d);
    shade.lineTo(x + w, y + d);
    shade.closePath();
  }
  ctx.fillStyle = 'rgba(40, 52, 30, 0.22)';
  ctx.fill(shade);
}

/**
 * The storeys of homes of more than one, over their roofs: a faint light
 * line inside the roof's edge for each storey over the first, and in its
 * corner a small white tag, stairs and how many storeys. With the roofs
 * off, the home whose storey its window shows has a tag below it, «Поверх 2
 * з 3», and stairs in its corner.
 */
export function drawStoreyMarks(ctx: CanvasRenderingContext2D, homes: HomeSpot[], cell: number, scale: number, open: boolean): void {
  if (cell < 10 * scale) return;
  const u = cell;
  const lines = new Path2D();
  const steps = new Path2D();
  const tags: [number, number, string][] = [];
  const size = Math.min(0.3 * u, 22 * scale);
  for (const h of homes) {
    const n = h.storeys ?? 1;
    if (n <= 1) continue;
    const b = homeBox(h.w, h.h);
    const x = h.x + b.x * u;
    const y = h.y + b.y * u;
    const w = b.w * u;
    const d = b.h * u;
    if (open) {
      // Stairs up (and down) in the north-west corner of every storey.
      const s = 0.2 * u;
      stairs(steps, x + 0.08 * u, y + 0.08 * u, s);
      if (h.floor) tags.push([x + w / 2, y + d + 0.22 * u, `Поверх ${h.floor} з ${n}`]);
      continue;
    }
    for (let k = 1; k < n; k++) {
      const i = 0.06 * k * u;
      lines.rect(x + i, y + i, w - 2 * i, d - 2 * i);
    }
    tags.push([x + w - 0.1 * u - size * 1.1, y + 0.1 * u + size * 0.5, String(n)]);
  }
  ctx.lineWidth = Math.max(1, 0.02 * u);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.stroke(lines);
  ctx.fillStyle = 'rgba(70, 60, 50, 0.55)';
  ctx.fill(steps);
  ctx.font = `800 ${Math.round(size * 0.78)}px Nunito, system-ui, sans-serif`;
  ctx.textBaseline = 'middle';
  for (const [cx, cy, text] of tags) {
    const long = text.length > 2;
    const tw = long ? ctx.measureText(text).width + size * 0.9 : size * 2.2;
    const th = size * 1.1;
    const left = cx - tw / 2;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.beginPath();
    roundRect(ctx, left + size * 0.06, cy - th / 2 + size * 0.08, tw, th, th / 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    roundRect(ctx, left, cy - th / 2, tw, th, th / 2);
    ctx.fill();
    ctx.fillStyle = '#2c3440';
    if (long) {
      ctx.textAlign = 'center';
      ctx.fillText(text, cx, cy);
      continue;
    }
    // Stairs, then the number.
    const icon = new Path2D();
    const s = size * 0.55;
    stairs(icon, left + size * 0.3, cy - s / 2, s);
    ctx.fillStyle = '#5b6670';
    ctx.fill(icon);
    ctx.fillStyle = '#2c3440';
    ctx.textAlign = 'left';
    ctx.fillText(text, left + size * 1.05, cy + size * 0.03);
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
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
  /** Its roof is off whatever the others' are. */
  open?: boolean;
  /** Its threshers and the pasture inside it, shown with its roof off (see oven-art.ts and animal-art.ts). */
  ovens?: OvenSpot[];
  floors?: FloorSpot[];
  /** Where its walls are open onto the pasture outside: the cell inside and the side of it. */
  gaps?: readonly { k: number; side: number }[];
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

/** The dark south side of a building of a material, under its roof (x, y, w, d), its courses showing. */
function southWall(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, d: number, st: BuildStyle, u: number): void {
  ctx.fillStyle = st.edge;
  ctx.fillRect(x, y + 0.1 * u, w, d);
  if (u < 14) return;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.lineWidth = Math.max(1, 0.015 * u);
  ctx.beginPath();
  const top = y + d;
  if (st.courses === 'logs') {
    ctx.moveTo(x, top + 0.05 * u);
    ctx.lineTo(x + w, top + 0.05 * u);
  } else if (st.courses === 'blocks') {
    ctx.moveTo(x, top + 0.05 * u);
    ctx.lineTo(x + w, top + 0.05 * u);
    for (let k = 0, bx = x + 0.14 * u; bx < x + w - 0.04 * u; bx += 0.14 * u, k++) {
      const off = k % 2 ? 0.05 * u : 0;
      ctx.moveTo(bx, top + off);
      ctx.lineTo(bx, top + off + 0.05 * u);
    }
  }
  ctx.stroke();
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
    const b = workBox(f.w, f.h);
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
    let door: [string, string] | null = null;
    const bare = open || f.open === true;
    const barn = () => {
      const st = styleOfMaterial(f.material);
      if (st) southWall(ctx, x, y, w, d, st, u);
      else {
        ctx.fillStyle = '#7a2f22';
        ctx.fillRect(x, y + 0.1 * u, w, d);
      }
      if (far) {
        ctx.fillStyle = st?.far ?? '#b8463a';
        ctx.fillRect(x, y, w, d);
        return;
      }
      const wide = w >= d;
      if (bare) {
        const wall = WALL_THICK * u;
        ctx.fillStyle = st?.wall ?? '#9c4a3a';
        ctx.fillRect(x, y, w, d);
        ctx.fillStyle = st?.floor ?? '#eadbb8';
        ctx.fillRect(x + wall, y + wall, w - 2 * wall, d - 2 * wall);
        const [ox, oy, ow, oh] = doorRect(x, y, w, d, side, u, wall + 2, -wall - 1, at);
        ctx.fillRect(ox, oy, ow, oh);
        // Its openings under what stands inside: a feeder by one is whole.
        ctx.fillStyle = EARTH;
        for (const gap of f.gaps ?? []) ctx.fillRect(...gapRect(f, gap, x, y, w, d, u, wall + 2, 0.12 * u));
        // Empty inside but for what its player has built there.
        ctx.save();
        ctx.beginPath();
        ctx.rect(x + wall, y + wall, w - 2 * wall, d - 2 * wall);
        ctx.clip();
        if (f.floors?.length) drawFloors(ctx, f.floors, u, scale);
        ctx.restore();
        if (f.ovens?.length) drawOvens(ctx, f.ovens, u, scale);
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
    // The openings its animals go in and out by: under the eaves of its whole roof, to the south in the wall below them.
    const openings = (south: boolean) => {
      if (far || bare) return;
      ctx.fillStyle = '#3d2417';
      for (const gap of f.gaps ?? []) if ((gap.side === 2) === south) ctx.fillRect(...gapRect(f, gap, x, y, w, d, u, south ? -0.025 * u : 0.02 * u, south ? 0.1 * u : 0.09 * u));
    };
    openings(false);
    barn();
    openings(true);
    if (door) barnDoor(ctx, doorRect(x, y, w, d, side, u, undefined, undefined, at), side, door[0], door[1], u);
  }
}

/** An opening in the wall of a farm at (x, y), w × d, by one of its cells: `depth` into it and `out` past it. */
function gapRect(f: FarmSpot, gap: { k: number; side: number }, x: number, y: number, w: number, d: number, u: number, depth: number, out: number): [number, number, number, number] {
  // On past the cell's edge where the next one's wall is open too.
  const next = (step: number) => f.gaps?.some((g) => g.side === gap.side && g.k === gap.k + step * (gap.side % 2 ? f.w : 1) && (gap.side % 2 || Math.floor(g.k / f.w) === Math.floor(gap.k / f.w)));
  const from = next(-1) ? 0 : 0.16 * u;
  const cx = f.x + (gap.k % f.w) * u + from;
  const cy = f.y + Math.floor(gap.k / f.w) * u + from;
  const long = u - from - (next(1) ? 0 : 0.16 * u);
  if (gap.side === 0) return [cx, y - out, long, depth + out];
  if (gap.side === 1) return [x + w - depth, cy, depth + out, long];
  if (gap.side === 3) return [x - out, cy, depth + out, long];
  return [cx, y + d - depth, long, depth + out];
}

/** A barn door 0.36 cells wide on side `side` of the barn at (x, y), w × d: `depth` deep (0.1 cells by default), `shift` out from the wall. */
export function doorRect(x: number, y: number, w: number, d: number, side: number, u: number, depth = 0.1 * u, shift = 0, at?: number): [number, number, number, number] {
  const half = 0.18 * u;
  // Its middle: at `at` along the wall (x for the north and south walls, y for the others), kept off the corners; the middle of the wall if not given.
  const cx = at === undefined ? x + w / 2 : Math.max(x + half, Math.min(x + w - half, at));
  const cy = at === undefined ? y + d / 2 : Math.max(y + half, Math.min(y + d - half, at));
  if (side === 0) return [cx - half, y - depth - shift, 2 * half, depth];
  if (side === 1) return [x + w + shift, cy - half, depth, 2 * half];
  if (side === 3) return [x - depth - shift, cy - half, depth, 2 * half];
  return [cx - half, y + d + shift, 2 * half, depth];
}

/** A barn door with its frame and cross. */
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
    const b = workBox(m.w ?? 2, m.h ?? 2);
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
    // Its door: to the south in the middle on the old 2 × 2, where it was put on one of any size.
    const side = m.door ?? 2;
    const along = m.door !== undefined ? doorAlong(cw, ch, side, m.doorPos) * u : (side % 2 ? d : w) / 2;
    const at = m.door !== undefined ? (side % 2 ? m.y : m.x) + along : (side % 2 ? y : x) + along;
    const st = styleOfMaterial(m.material);
    const shed = () => {
      // The dark south side.
      if (st) southWall(ctx, x, y, w, d, st, u);
      else {
        ctx.fillStyle = '#5c3b22';
        ctx.fillRect(x, y + 0.1 * u, w, d);
      }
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
        // The way in, where its door is.
        ctx.fillRect(...doorRect(x, y, w, d, side, u, wall + 2, -wall - 1, at));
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
      // The door onto the yard, on the side it was put.
      const [dx, dy, dw, dh] = doorRect(x, y, w, d, side, u, undefined, undefined, at);
      ctx.fillStyle = st ? st.wall : '#5c3b22';
      ctx.fillRect(dx, dy, dw, dh);
      ctx.strokeStyle = st ? 'rgba(0, 0, 0, 0.45)' : '#f4efe6';
      ctx.lineWidth = Math.max(1, 0.025 * u);
      ctx.strokeRect(dx, dy, dw, dh);
    };
    shed();
  }
}

/** A mill, a bakery, barracks or a port on screen: its north-west corner in device pixels, which it is, its cells across and down, and `progress` while it is being built (0–1), or -1 once it stands. */
export interface WorkshopSpot {
  x: number;
  y: number;
  kind: 'mill' | 'bakery' | 'port' | 'barracks' | 'mine' | 'smithy' | 'district';
  w: number;
  h: number;
  /** A port: the side of the shore it is fastened to. */
  shore?: number;
  progress: number;
  /** What it is built of (see looks.ts; 0 any: the old look). */
  material?: number;
  /** A mill or a bakery of any size: the side its door is on (0 north, 1 east, 2 south, 3 west). */
  door?: number;
  /** Where along that side the door is, in half cells (see doorAlong); none, in the middle. */
  doorPos?: number;
  /** Its roof is off whatever the others' are. */
  open?: boolean;
  /** A bakery's ovens or a mill's millstones, shown with its roof off (see oven-art.ts). */
  ovens?: OvenSpot[];
  /** A mine under water. */
  flooded?: boolean;
}

/** The old look (of no one material) of a mill, a bakery and barracks: being built, seen from far, the roof and its darker half, the walls, their shaded side, the floor and the door. */
const SHOP_COLORS: Record<'mill' | 'bakery' | 'barracks' | 'mine' | 'smithy' | 'district', { frame: string; rising: string; far: string; roof: string; dark: string; wall: string; side: string; floor: string; door: string }> = {
  mill: { frame: '#5f625f', rising: 'rgba(150, 150, 140, 0.6)', far: '#a9a69c', roof: '#8a8a82', dark: '#6f6f68', wall: '#8f8c83', side: '#6d6c66', floor: '#e9e1cf', door: '#4f3a2b' },
  bakery: { frame: '#7a3a26', rising: 'rgba(184, 92, 64, 0.55)', far: '#c0583a', roof: '#d0654a', dark: '#ae4b33', wall: '#a84a30', side: '#7a3a26', floor: '#efe2c8', door: '#5c3b22' },
  barracks: { frame: '#5e1c22', rising: 'rgba(140, 45, 50, 0.55)', far: '#8e2a30', roof: '#96303a', dark: '#76222b', wall: '#7f3a35', side: '#5a2523', floor: '#e6d8c2', door: '#43201a' },
  mine: { frame: '#4a4238', rising: 'rgba(95, 86, 74, 0.55)', far: '#6d6355', roof: '#786c5c', dark: '#5f5548', wall: '#6b5f50', side: '#463e34', floor: '#b7a68c', door: '#2f261d' },
  smithy: { frame: '#33393f', rising: 'rgba(80, 88, 98, 0.55)', far: '#4d5661', roof: '#566170', dark: '#434c58', wall: '#5c5a58', side: '#3c3a39', floor: '#cbbfae', door: '#2d2420' },
  district: { frame: '#3f2f66', rising: 'rgba(118, 92, 170, 0.55)', far: '#7358ad', roof: '#8064bb', dark: '#674ea0', wall: '#d9cdb4', side: '#a89a80', floor: '#ece2cc', door: '#3f2f56' },
};

/** Cells across and down of a sawmill. */
const SAWMILL_SIZE_CELLS = 2;

/**
 * Mills, bakeries, barracks and piers. Being built, a mill's or a bakery's frame fills
 * in as a sawmill's does; standing, see drawAnyWorkshop. With `open` the
 * roof is off: an empty floor.
 */
export function drawWorkshops(
  ctx: CanvasRenderingContext2D,
  all: WorkshopSpot[],
  cell: number,
  scale: number,
  open: boolean,
): void {
  if (!all.length) return;
  const ports = all.filter((m) => m.kind === 'port');
  drawPorts(ctx, ports, cell, scale, open);
  const shops = all.filter((m) => m.kind !== 'port');
  const u = cell;
  const far = cell < 10 * scale;
  for (const m of shops) {
    const look = SHOP_COLORS[m.kind as keyof typeof SHOP_COLORS];
    const box = workBox(m.w, m.h);
    const x = m.x + box.x * u;
    const y = m.y + box.y * u;
    const w = box.w * u;
    const d = box.h * u;
    if (m.progress < 0) {
      const bare = open || m.open === true;
      drawAnyWorkshop(ctx, m, u, scale, bare);
      if (bare && !far && m.ovens?.length) drawOvens(ctx, m.ovens, u, scale);
    }
    else {
      if (m.progress > 0) {
        ctx.fillStyle = styleOfMaterial(m.material)?.far ?? look.rising;
        ctx.fillRect(x, y + d * (1 - m.progress), w, d * m.progress);
      }
      ctx.lineWidth = Math.max(scale, 0.05 * u);
      ctx.strokeStyle = look.frame;
      ctx.setLineDash([0.1 * u, 0.07 * u]);
      ctx.strokeRect(x, y, w, d);
      ctx.setLineDash([]);
      if (!far && m.progress > 0) {
        ctx.fillStyle = 'rgba(40, 50, 60, 0.25)';
        ctx.fillRect(x, m.y + 0.03 * u, w, 0.07 * u);
        ctx.fillStyle = '#45a85a';
        ctx.fillRect(x, m.y + 0.03 * u, w * m.progress, 0.07 * u);
      }
    }
  }
}

/** A mine's shaft, in the middle of it: a square hole in a frame of beams, getting darker down, and the ladder its miners take; from `far` only the hole. */
function drawShaft(ctx: CanvasRenderingContext2D, m: WorkshopSpot, u: number, far: boolean): void {
  const s = SHAFT * u;
  const x = m.x + (m.w * u - s) / 2;
  const y = m.y + (m.h * u - s) / 2;
  ctx.fillStyle = m.flooded ? '#2f7fb8' : '#17120e';
  if (far) {
    ctx.fillRect(x, y, s, s);
    return;
  }
  const beam = 0.055 * u;
  // The beams round it, lit from above, then the walls of the shaft going down into the dark.
  ctx.fillStyle = '#5c3b22';
  ctx.fillRect(x - beam, y - beam, s + 2 * beam, s + 2 * beam);
  ctx.fillStyle = '#a5743f';
  ctx.fillRect(x - beam, y - beam, s + 2 * beam, 0.6 * beam);
  ctx.fillRect(x - beam, y - beam, 0.6 * beam, s + 2 * beam);
  for (const [k, fill] of ['#5d4c3b', '#3f3328', '#281f18', '#17120e'].entries()) {
    const off = 0.03 * u * k;
    ctx.fillStyle = fill;
    ctx.fillRect(x + off, y + 1.5 * off, s - 2 * off, s - 2 * off);
  }
  // The ladder, against the north wall, its rungs closer together the further down.
  const wide = 0.13 * u;
  const lx = x + s / 2 - wide / 2;
  ctx.fillStyle = '#d9a55c';
  const rail = Math.max(1, 0.022 * u);
  ctx.fillRect(lx, y - 0.5 * beam, rail, 0.72 * s);
  ctx.fillRect(lx + wide - rail, y - 0.5 * beam, rail, 0.72 * s);
  for (const at of [0.06, 0.24, 0.4, 0.53, 0.63]) ctx.fillRect(lx, y + at * s, wide, rail);
  if (!m.flooded) return;
  // Under water nearly to the top, the ladder going down into it.
  ctx.fillStyle = 'rgba(47, 127, 184, 0.88)';
  ctx.fillRect(x, y + 0.1 * s, s, 0.9 * s);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  for (const [dx, dy, w] of [[0.12, 0.36, 0.3], [0.56, 0.52, 0.3], [0.2, 0.74, 0.36]]) ctx.fillRect(x + dx * s, y + dy * s, w * s, rail);
}

/** A sign of what lies under a cell of the ground: its middle, and the kind of thing (0 for water). */
export interface GroundSign {
  x: number;
  y: number;
  kind: number;
  /** Water where a mine is being placed: the cell is red. */
  bad: boolean;
}

/** What lies under the ground, over each cell it is known of: a pale plate with the thing on it, a blue one with a drop for water. */
export function drawGroundSigns(ctx: CanvasRenderingContext2D, signs: readonly GroundSign[], u: number, scale: number): void {
  if (!signs.length) return;
  const plate = (list: readonly GroundSign[], half: number, fill: string) => {
    ctx.fillStyle = fill;
    for (const s of list) ctx.fillRect(s.x - half, s.y - half, 2 * half, 2 * half);
  };
  const water = signs.filter((s) => !s.kind);
  plate(signs.filter((s) => s.bad), 0.5 * u, 'rgba(223, 69, 73, 0.42)');
  plate(signs.filter((s) => s.kind), 0.34 * u, 'rgba(250, 246, 236, 0.72)');
  plate(water, 0.34 * u, 'rgba(47, 127, 184, 0.92)');
  if (u < 9 * scale) return;
  drawItems(ctx, [], signs.filter((s) => s.kind).map((s) => ({ x: s.x, y: s.y, kind: s.kind, angle: 0, size: 1.9 })), u, scale);
  ctx.fillStyle = '#ffffff';
  for (const s of water) {
    const r = 0.13 * u;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y - 0.24 * u);
    ctx.quadraticCurveTo(s.x + r, s.y - 0.06 * u, s.x + r, s.y + 0.07 * u);
    ctx.arc(s.x, s.y + 0.07 * u, r, 0, Math.PI);
    ctx.quadraticCurveTo(s.x - r, s.y - 0.06 * u, s.x, s.y - 0.24 * u);
    ctx.fill();
  }
}

/** An anvil from the side, its horn to the left, from -1 to 1. */
const ANVIL: readonly (readonly [number, number])[] = [[-1, -0.6], [-0.4, -0.7], [0.95, -0.7], [0.95, -0.2], [0.35, -0.05], [0.3, 0.35], [0.7, 0.7], [-0.6, 0.7], [-0.2, 0.35], [-0.25, -0.05], [-0.6, -0.2]];

/**
 * A mill, a bakery or barracks of any size (1 × 1 to 3 × 3), the door on any
 * side: a plain house of its material over its cells, a bakery's with a loaf
 * hung over the door, a shield over that of barracks, an anvil over a smithy's, a mine open in the
 * middle where its shaft goes down. Nothing else stands in it or on it.
 */
function drawAnyWorkshop(ctx: CanvasRenderingContext2D, m: WorkshopSpot, u: number, scale: number, open: boolean): void {
  const look = SHOP_COLORS[m.kind as keyof typeof SHOP_COLORS];
  const far = u < 10 * scale;
  const door = m.door ?? 2;
  const box = workBox(m.w, m.h);
  const x = m.x + box.x * u;
  const y = m.y + box.y * u;
  const w = box.w * u;
  const d = box.h * u;
  const st = styleOfMaterial(m.material);
  // The south side in shadow, under the roof.
  if (st) southWall(ctx, x, y, w, d, st, u);
  else {
    ctx.fillStyle = look.side;
    ctx.fillRect(x, y + 0.1 * u, w, d);
  }
  if (far) {
    ctx.fillStyle = st?.far ?? look.far;
    ctx.fillRect(x, y, w, d);
    if (m.kind === 'mine') drawShaft(ctx, m, u, true);
    return;
  }
  if (open) {
    const wall = 0.06 * u;
    ctx.fillStyle = st?.wall ?? look.wall;
    ctx.fillRect(x, y, w, d);
    ctx.fillStyle = st?.floor ?? look.floor;
    ctx.fillRect(x + wall, y + wall, w - 2 * wall, d - 2 * wall);
  } else if (st) materialRoof(ctx, x, y, w, d, w >= d ? 'x' : 'y', st, u);
  else {
    // A tiled roof, gabled along its length.
    const along = w >= d;
    ctx.fillStyle = look.roof;
    ctx.fillRect(x, y, w, d);
    ctx.fillStyle = look.dark;
    if (along) ctx.fillRect(x, y + d / 2, w, d / 2);
    else ctx.fillRect(x + w / 2, y, w / 2, d);
    ctx.strokeStyle = '#f4efe6';
    ctx.lineWidth = Math.max(1, 0.04 * u);
    ctx.beginPath();
    if (along) ctx.moveTo(x, y + d / 2), ctx.lineTo(x + w, y + d / 2);
    else ctx.moveTo(x + w / 2, y), ctx.lineTo(x + w / 2, y + d);
    ctx.stroke();
  }
  if (m.kind === 'mine') drawShaft(ctx, m, u, false);
  // The door, where it was put along its wall (the middle unless moved), kept off the corners.
  const at = (door % 2 ? m.y : m.x) + doorAlong(m.w, m.h, door, m.doorPos) * u;
  if (open) {
    // The roof off: a way in through the wall, as in a farm, a sawmill or a home.
    const wall = 0.06 * u;
    ctx.fillStyle = st?.floor ?? look.floor;
    ctx.fillRect(...doorRect(x, y, w, d, door, u, wall + 2, -wall - 1, at));
    return;
  }
  const [dx, dy, ww, hh] = doorRect(x, y, w, d, door, u, undefined, undefined, at);
  ctx.fillStyle = st ? st.wall : look.door;
  ctx.fillRect(dx, dy, ww, hh);
  ctx.strokeStyle = st ? 'rgba(0, 0, 0, 0.45)' : '#f4efe6';
  ctx.lineWidth = Math.max(1, 0.025 * u);
  ctx.strokeRect(dx, dy, ww, hh);
  if (m.kind === 'mill' || m.kind === 'mine') return;
  // Over the door: a loaf hung at a bakery, a shield at barracks, an anvil at a smithy.
  const [ax, ay] = [dx + ww / 2, dy + hh / 2];
  const lx = door === 1 ? x + w - 0.2 * u : door === 3 ? x + 0.2 * u : ax;
  const ly = door === 0 ? y + 0.2 * u : door === 2 ? y + d - 0.2 * u : ay;
  if (m.kind === 'barracks') {
    const r = 0.17 * u;
    ctx.beginPath();
    ctx.moveTo(lx, ly - r);
    ctx.lineTo(lx + 0.85 * r, ly - 0.7 * r);
    ctx.lineTo(lx + 0.85 * r, ly + 0.1 * r);
    ctx.quadraticCurveTo(lx + 0.7 * r, ly + 0.8 * r, lx, ly + 1.15 * r);
    ctx.quadraticCurveTo(lx - 0.7 * r, ly + 0.8 * r, lx - 0.85 * r, ly + 0.1 * r);
    ctx.lineTo(lx - 0.85 * r, ly - 0.7 * r);
    ctx.closePath();
    ctx.fillStyle = '#f4efe6';
    ctx.fill();
    ctx.lineWidth = Math.max(1, 0.035 * u);
    ctx.strokeStyle = '#3f1216';
    ctx.stroke();
    return;
  }
  if (m.kind === 'smithy') {
    const a = 0.2 * u;
    ctx.beginPath();
    for (const [n, [px, py]] of ANVIL.entries()) n ? ctx.lineTo(lx + px * a, ly + py * a) : ctx.moveTo(lx + px * a, ly + py * a);
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(1, 0.06 * u);
    ctx.strokeStyle = '#f4efe6';
    ctx.stroke();
    ctx.fillStyle = '#252b32';
    ctx.fill();
    ctx.lineJoin = 'miter';
    return;
  }
  if (m.kind === 'district') {
    drawPennant(ctx, lx, ly, 0.2 * u, u);
    return;
  }
  const crust = new Path2D();
  const cuts = new Path2D();
  loaf(crust, cuts, lx, ly, door % 2 ? 0 : 1, door % 2 ? 1 : 0, 1.2 * u);
  ctx.fillStyle = BREAD_LOOK.fill;
  ctx.strokeStyle = BREAD_LOOK.edge;
  ctx.fill(crust);
  ctx.stroke(crust);
  ctx.strokeStyle = BREAD_LOOK.detail;
  ctx.stroke(cuts);
}

/** The land an office of the border gives, or would give: the cells of it new to the city, those the city would not get (others' land), and whether it gives them now. */
export interface LandSquare {
  cells: { col: number; row: number }[];
  taken: { col: number; row: number }[];
  on: boolean;
}

/** Straight lines along the outer edges of some cells, as long as they go (dashes run on along them). */
function outline(cells: LandSquare['cells'], cell: number, near: (c: number) => number, Y: (r: number) => number): Path2D {
  const inside = new Set(cells.map((c) => `${c.col},${c.row}`));
  const line = new Path2D();
  const lines = new Map<string, number[]>();
  const edge = (key: string, at: number) => void (lines.get(key)?.push(at) ?? lines.set(key, [at]));
  for (const { col, row } of cells) {
    for (const side of [-1, 1]) {
      if (!inside.has(`${col},${row + side}`)) edge(`h,${row},${side}`, col);
      if (!inside.has(`${col + side},${row}`)) edge(`v,${col},${side}`, row);
    }
  }
  for (const [key, at] of lines) {
    const [way, where, side] = key.split(',');
    const across = Number(where);
    const past = side === '1' ? cell : 0;
    at.sort((a, b) => a - b);
    for (let k = 0; k < at.length; ) {
      let n = k + 1;
      while (n < at.length && at[n] === at[n - 1] + 1) n++;
      const long = (n - k) * cell;
      if (way === 'h') line.moveTo(near(at[k]), Y(across) + past), line.lineTo(near(at[k]) + long, Y(across) + past);
      else line.moveTo(near(across) + past, Y(at[k])), line.lineTo(near(across) + past, Y(at[k]) + long);
      k = n;
    }
  }
  return line;
}

/**
 * The land of an office of the border: its cells washed in gold with a line
 * round them, solid while it gives them and dashed while it would; what it
 * cannot have (another country's) hatched in red.
 */
export function drawLandSquare(ctx: CanvasRenderingContext2D, square: LandSquare, cell: number, scale: number, near: (c: number) => number, Y: (r: number) => number): void {
  ctx.fillStyle = square.on ? 'rgba(242, 194, 48, 0.16)' : 'rgba(242, 194, 48, 0.34)';
  ctx.beginPath();
  for (const c of square.cells) ctx.rect(near(c.col), Y(c.row), cell, cell);
  ctx.fill();
  const line = outline(square.cells, cell, near, Y);
  ctx.lineCap = 'round';
  ctx.lineWidth = 5 * scale;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.stroke(line);
  if (!square.on) ctx.setLineDash([8 * scale, 7 * scale]);
  ctx.lineWidth = 2.5 * scale;
  ctx.strokeStyle = '#6a4bb0';
  ctx.stroke(line);
  ctx.setLineDash([]);
  if (square.taken.length) {
    ctx.beginPath();
    for (const c of square.taken) {
      ctx.moveTo(near(c.col), Y(c.row) + cell);
      ctx.lineTo(near(c.col) + cell, Y(c.row));
    }
    ctx.lineWidth = 1.6 * scale;
    ctx.strokeStyle = 'rgba(223, 69, 73, 0.7)';
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
}

/** The forked flag of a border office, on its pole: `r` half its height. */
export function drawPennant(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, u: number): void {
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 0.75 * r, y + 1.1 * r);
  ctx.lineTo(x - 0.75 * r, y - r);
  ctx.lineTo(x + 1.15 * r, y - r);
  ctx.lineTo(x + 0.6 * r, y - 0.35 * r);
  ctx.lineTo(x + 1.15 * r, y + 0.3 * r);
  ctx.lineTo(x - 0.75 * r, y + 0.3 * r);
  ctx.strokeStyle = '#2d2148';
  ctx.lineWidth = Math.max(1.5, 0.09 * u);
  ctx.stroke();
  ctx.fillStyle = '#f2c230';
  ctx.fill();
  ctx.lineWidth = Math.max(1, 0.045 * u);
  ctx.strokeStyle = '#fff6d8';
  ctx.beginPath();
  ctx.moveTo(x - 0.75 * r, y + 1.1 * r);
  ctx.lineTo(x - 0.75 * r, y - r);
  ctx.stroke();
  ctx.lineJoin = 'miter';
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
 * its far end, its door towards the shore. Being built, the piles stand and the planks go down
 * from the shore out as the work goes on. With `open` the hut's roof is off:
 * an empty floor.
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
    // The hut: its dark south side, then its roof (or, open, its inside).
    ctx.fillStyle = st?.edge ?? '#284a5e';
    ctx.fillRect(hx, hy + 0.08 * u, hw, hh);
    // Its door, on the side towards the shore.
    const door: [number, number, number, number] =
      shore === 0
        ? [hx + hw / 2 - 0.15 * u, hy - 0.1 * u, 0.3 * u, 0.1 * u]
        : shore === 2
          ? [hx + hw / 2 - 0.15 * u, hy + hh, 0.3 * u, 0.1 * u]
          : shore === 1
            ? [hx + hw, hy + hh / 2 - 0.15 * u, 0.1 * u, 0.3 * u]
            : [hx - 0.1 * u, hy + hh / 2 - 0.15 * u, 0.1 * u, 0.3 * u];
    if (open) {
      const wall = 0.06 * u;
      ctx.fillStyle = st?.wall ?? '#6b4a2b';
      ctx.fillRect(hx, hy, hw, hh);
      ctx.fillStyle = st?.floor ?? '#d9c3a0';
      ctx.fillRect(hx + wall, hy + wall, hw - 2 * wall, hh - 2 * wall);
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
    ctx.fillStyle = '#5c3b22';
    ctx.fillRect(...door);
    ctx.strokeStyle = '#f4efe6';
    ctx.lineWidth = line;
    ctx.strokeRect(...door);
  }
}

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
  /** Potatoes grow there, or are to be planted there; wheat otherwise. */
  potato?: boolean;
}

/** Wheat, cut or standing: fill, edge, and the detail on it. */
const WHEAT_LOOK = { fill: '#f2cb58', edge: '#94691a', detail: '#8a4f1c' };

/**
 * Wheat as it grows: a sprout, green blades, tall with its ears out and
 * yellowing, and ripe, in the colours of the sheaf it is cut into. `color`
 * and `edge` are its ears' (from afar, the bed's), `stem` its stalks',
 * `tall` its height in cells.
 */
const WHEAT_STAGES = [
  { color: '#86c467', edge: '#4a7f38', stem: '#a3d683', tall: 0.12 },
  { color: '#6fae49', edge: '#3f6f2b', stem: '#8fcb66', tall: 0.22 },
  { color: '#bfca62', edge: '#66762a', stem: '#a5c35a', tall: 0.28 },
  { color: WHEAT_LOOK.fill, edge: WHEAT_LOOK.edge, stem: '#e2bd5e', tall: 0.31 },
];
/**
 * Potatoes as they grow, in the look of the wild bushes (see forest.ts): a
 * sprout, a small bush, a full one in flower, and a ripe one turning yellow
 * with the potatoes showing at its foot. `wide`: from its middle to its leaf
 * tips, in cells.
 */
const BUSH_STAGES = [
  { color: '#7db45a', edge: '#3f6f2b', wide: 0.07 },
  { color: '#5f9a42', edge: '#355f24', wide: 0.11 },
  { color: '#4f7f35', edge: '#2f5220', wide: 0.145 },
  { color: '#a3a548', edge: '#636423', wide: 0.14 },
];
const BUSH_FLOWERS = '#efe4fb';
/** The shade plants cast, as the trees' (see forest.ts). */
const PLANT_SHADE = 'rgba(28, 20, 12, 0.24)';

/** A bed's soil, and its dark south side. */
const SOIL = '#a87a50';
const SOIL_EDGE = '#70492b';

/** Rows of a bed, and plants along each: in cells from its corner, evenly spaced so that rows run on through the beds beside it. */
const ROWS = [1 / 6, 1 / 2, 5 / 6];

/**
 * Where the plants of a field stand, in cells from its north-west corner,
 * and how far grown (0 shoots, 1 young, 2 tall, 3 ripe): one shoot on a
 * field being sown; on a sown one a plant a seed, three rows of three; once
 * ripe the sheaves are cut first, then a plant goes with each.
 */
export function plantSpots(f: FieldSpot): [number, number, number][] {
  if (f.stage === TO_SOW) return f.progress > 0 ? [[ROWS[0], ROWS[0], 0]] : [];
  if (f.stage !== SOWN) return [];
  const units = f.units ?? 0;
  const n = Math.max(1, f.plants ?? 1);
  const k = units > 0 ? 3 : Math.min(2, Math.floor((f.growth ?? 0) * 3));
  const total = Math.min(9, units > 0 ? Math.min(n, units) : n);
  return Array.from({ length: total }, (_, i) => [ROWS[i % 3], ROWS[Math.floor(i / 3)], k] as [number, number, number]);
}

/** A blade of grass from (x, y), broad at its foot and drawn out to a point at (tx, ty), bent as it goes up. */
function blade(path: Path2D, x: number, y: number, tx: number, ty: number, wide: number): void {
  const my = y + 0.6 * (ty - y);
  const mx = x + 0.2 * (tx - x);
  path.moveTo(x - wide / 2, y);
  path.quadraticCurveTo(mx - wide / 2, my, tx, ty);
  path.quadraticCurveTo(mx + wide / 2, my, x + wide / 2, y);
  path.closePath();
}

/**
 * One wheat plant standing on its bed, its middle at (x, y). A sprout and a
 * young plant are pointed blades; from then on it is a thin stalk with a
 * long ear on it, grains in slanted pairs like a plait, a whisker from each,
 * leaning to one side (`lean`, radians), and two blades at its foot.
 */
function wheat(blades: Path2D, stems: Path2D, ears: Path2D, whiskers: Path2D, x: number, y: number, u: number, k: number, lean: number): void {
  const tall = WHEAT_STAGES[k].tall * u;
  const foot = y + tall / 2;
  if (k < 2) {
    for (const side of k ? [-1, 1, -0.45, 0.5, 0.05] : [-1, 1, 0]) {
      blade(blades, x + side * 0.02 * u, foot, x + side * (k ? 0.12 : 0.06) * u, foot - tall * (1 - 0.35 * side * side), 0.04 * u);
    }
    return;
  }
  for (const side of [-1, 1]) blade(blades, x, foot, x + side * 0.1 * u, foot - (side < 0 ? 0.1 : 0.13) * u, 0.035 * u);
  const [ux, uy] = [Math.sin(lean), -Math.cos(lean)];
  const ear = 0.62 * tall;
  const [bx, by] = [x + lean * 0.05 * u, foot - tall + ear];
  stems.moveTo(x, foot);
  stems.lineTo(bx + ux * 0.8 * ear, by + uy * 0.8 * ear);
  const long = 0.034 * u;
  const grain = (gx: number, gy: number, a: number) => {
    oval(ears, gx, gy, long, 0.0165 * u, a - Math.PI / 2);
    whiskers.moveTo(gx, gy);
    whiskers.lineTo(gx + Math.sin(a) * 0.085 * u, gy - Math.cos(a) * 0.085 * u);
  };
  for (let i = 0; i < 4; i++) {
    const up = ear * (0.06 + 0.22 * i);
    for (const out of [-1, 1]) grain(bx + ux * up - uy * out * 0.03 * u, by + uy * up + ux * out * 0.03 * u, lean + out * 0.5);
  }
  grain(bx + ux * 0.95 * ear, by + uy * 0.95 * ear, lean);
}

/** One potato bush with its middle at (x, y): rounded leaves round about, flowers on a full-grown one, potatoes at the foot of a ripe one. */
function bush(leaves: Path2D, flowers: Path2D, tubers: Path2D, eyes: Path2D, x: number, y: number, u: number, k: number, turn: number): void {
  const r = BUSH_STAGES[k].wide * u;
  const n = k ? 6 : 3;
  if (k) {
    leaves.moveTo(x + 0.45 * r, y);
    leaves.arc(x, y, 0.45 * r, 0, Math.PI * 2);
  }
  for (let i = 0; i < n; i++) {
    const a = turn + (i * 2 * Math.PI) / n;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    oval(leaves, x + c * 0.6 * r, y + s * 0.6 * r, 0.4 * r, 0.25 * r, a);
  }
  if (k === 2) {
    for (let i = 0; i < 3; i++) {
      const a = turn * 1.7 + (i * 2 * Math.PI) / 3;
      const [fx, fy] = [x + Math.cos(a) * 0.32 * r, y + Math.sin(a) * 0.32 * r];
      flowers.moveTo(fx + 0.17 * r, fy);
      flowers.arc(fx, fy, 0.17 * r, 0, Math.PI * 2);
    }
  }
  if (k === 3) for (const side of [-1, 1]) potato(tubers, eyes, x + side * 0.065 * u, y + (side < 0 ? 0.1 : 0.115) * u, 1, side * 0.35, 0.8 * u, false);
}

/** The outline of cells side by side taken as one patch, `inset` in from its outer sides, its outer corners rounded by `r`: added to `fill` as areas and to `edge` as lines. */
function patch(fill: Path2D, edge: Path2D, cells: FieldSpot[], u: number, inset: number, r: number): void {
  if (!cells.length) return;
  const [ox, oy] = [cells[0].x, cells[0].y];
  const at = (f: FieldSpot, dc = 0, dr = 0) => (Math.round((f.y - oy) / u) + dr) * 8192 + Math.round((f.x - ox) / u) + dc;
  const all = new Set(cells.map((f) => at(f)));
  for (const f of cells) {
    const n = all.has(at(f, 0, -1));
    const e = all.has(at(f, 1, 0));
    const s = all.has(at(f, 0, 1));
    const w = all.has(at(f, -1, 0));
    const x0 = f.x + (w ? 0 : inset);
    const y0 = f.y + (n ? 0 : inset);
    const x1 = f.x + u - (e ? 0 : inset);
    const y1 = f.y + u - (s ? 0 : inset);
    const nw = n || w ? 0 : r;
    const ne = n || e ? 0 : r;
    const se = s || e ? 0 : r;
    const sw = s || w ? 0 : r;
    cornerRect(fill, x0, y0, x1 - x0, y1 - y0, nw, ne, se, sw);
    if (!n) {
      edge.moveTo(x0 + nw, y0);
      edge.lineTo(x1 - ne, y0);
    }
    if (ne) edge.moveTo(x1 - ne, y0), edge.arcTo(x1, y0, x1, y0 + ne, ne);
    if (!e) edge.moveTo(x1, y0 + ne), edge.lineTo(x1, y1 - se);
    if (se) edge.moveTo(x1, y1 - se), edge.arcTo(x1, y1, x1 - se, y1, se);
    if (!s) edge.moveTo(x1 - se, y1), edge.lineTo(x0 + sw, y1);
    if (sw) edge.moveTo(x0 + sw, y1), edge.arcTo(x0, y1, x0, y1 - sw, sw);
    if (!w) edge.moveTo(x0, y1 - sw), edge.lineTo(x0, y0 + nw);
    if (nw) edge.moveTo(x0, y0 + nw), edge.arcTo(x0, y0, x0 + nw, y0, nw);
    // Where the patch turns a corner inwards its two edges meet round it.
    for (const [dc, dr, a, b] of [[-1, -1, w, n], [1, -1, e, n], [1, 1, e, s], [-1, 1, w, s]] as const) {
      if (!a || !b || all.has(at(f, dc, dr))) continue;
      const cx = dc < 0 ? f.x : f.x + u;
      const cy = dr < 0 ? f.y : f.y + u;
      edge.moveTo(cx, cy - dr * inset);
      edge.lineTo(cx - dc * inset, cy - dr * inset);
      edge.lineTo(cx - dc * inset, cy);
    }
  }
}

/**
 * Fields by the farms, beds side by side drawn as one, in the flat look of
 * the buildings. Marked ones are a dashed frame, as anything planned. Tilled
 * ones are a plain block of soil, darker along its south side, with thin
 * furrows that run on through the beds beside; those marked to sow have a
 * pale seed (or a potato) in each place; sown ones grow a plant a seed,
 * blades and then stalks with ears, golden once ripe, stubble left where
 * they were cut; potatoes grow as bushes, gone once dug. A field being tilled is dug over from west to east, one being sown
 * sprouts, as the work goes on. The plants are drawn with them (`here`), or
 * `apart` (see drawPlants), or stand on them in 3D (`solid`).
 */
export function drawFields(ctx: CanvasRenderingContext2D, fields: FieldSpot[], cell: number, scale: number, plants: 'here' | 'apart' | 'solid' = 'here'): void {
  if (!fields.length) return;
  const u = cell;
  const inset = 0.05 * u;
  const beds = fields.filter((f) => f.stage !== MARKED);
  const plots = fields.filter((f) => f.stage === MARKED);
  const soil = new Path2D();
  const rim = new Path2D();
  patch(soil, rim, beds, u, inset, 0.16 * u);
  if (cell < 6 * scale) {
    ctx.fillStyle = SOIL;
    ctx.fill(soil);
    const marked = new Path2D();
    for (const f of plots) marked.rect(f.x + inset, f.y + inset, u - 2 * inset, u - 2 * inset);
    ctx.globalAlpha = 0.45;
    ctx.fill(marked);
    ctx.globalAlpha = 1;
    // From afar a sown bed takes the colour of its wheat, or of its potato bushes.
    [...WHEAT_STAGES, ...BUSH_STAGES].forEach((stage, at) => {
      const k = at % 4;
      const crop = new Path2D();
      for (const f of beds) if (plantSpots(f)[0]?.[2] === k && f.stage === SOWN && !!f.potato === at >= 4) crop.rect(f.x + 0.14 * u, f.y + 0.14 * u, 0.72 * u, 0.72 * u);
      ctx.fillStyle = stage.color;
      ctx.globalAlpha = k === 3 ? 0.95 : 0.3 + 0.2 * k;
      ctx.fill(crop);
    });
    ctx.globalAlpha = 1;
    return;
  }
  const close = cell >= 14 * scale;
  // Marked: a dashed frame, as anything planned.
  if (plots.length) {
    const lawn = new Path2D();
    const frame = new Path2D();
    patch(lawn, frame, plots, u, 0.08 * u, 0.1 * u);
    ctx.fillStyle = 'rgba(158, 112, 72, 0.22)';
    ctx.fill(lawn);
    ctx.lineWidth = Math.max(scale, 0.05 * u);
    ctx.strokeStyle = SOIL_EDGE;
    ctx.setLineDash([0.1 * u, 0.07 * u]);
    ctx.stroke(frame);
    ctx.setLineDash([]);
  }
  // The soil: its dark south side, its flat top, and the furrows between the rows.
  const furrows = new Path2D();
  const furrow = (f: FieldSpot, x0: number, x1: number) => {
    for (const row of [1 / 3, 2 / 3, 1]) {
      furrows.moveTo(f.x + x0 * u, f.y + row * u);
      furrows.lineTo(f.x + x1 * u, f.y + row * u);
    }
  };
  // Tilling under way: dug over from the west.
  const dug = new Path2D();
  for (const f of plots) {
    if (f.progress <= 0) continue;
    const to = Math.min(1, f.progress);
    dug.rect(f.x + inset, f.y + inset, (u - 2 * inset) * to, u - 2 * inset);
    furrow(f, 0.1, 0.1 + 0.8 * to);
  }
  if (beds.length) {
    const [ox, oy] = [beds[0].x, beds[0].y];
    const at = (f: FieldSpot, dc = 0, dr = 0) => (Math.round((f.y - oy) / u) + dr) * 8192 + Math.round((f.x - ox) / u) + dc;
    const all = new Set(beds.map((f) => at(f)));
    for (const f of beds) {
      const [west, east, south] = [all.has(at(f, -1)), all.has(at(f, 1)), all.has(at(f, 0, 1))];
      for (const row of south ? [1 / 3, 2 / 3, 1] : [1 / 3, 2 / 3]) {
        furrows.moveTo(f.x + (west ? 0 : 0.14 * u), f.y + row * u);
        furrows.lineTo(f.x + u - (east ? 0 : 0.14 * u), f.y + row * u);
      }
    }
  }
  ctx.save();
  ctx.translate(0, 0.07 * u);
  ctx.fillStyle = SOIL_EDGE;
  ctx.fill(soil);
  ctx.restore();
  ctx.fillStyle = SOIL;
  ctx.fill(soil);
  ctx.fill(dug);
  ctx.lineWidth = Math.max(0.8 * scale, 0.03 * u);
  ctx.strokeStyle = 'rgba(70, 40, 16, 0.3)';
  ctx.stroke(furrows);
  // To sow: a pale seed, or a potato, in each place.
  const seeds = new Path2D();
  const stubble = new Path2D();
  const toSow = beds.filter((f) => f.stage === TO_SOW);
  /** Potatoes laid out to be planted. */
  const laid: [number, number][] = [];
  const standing: PlantSpot[] = [];
  for (const f of toSow) for (const px of ROWS) for (const py of ROWS) {
    const [x, y] = [f.x + px * u, f.y + py * u];
    if (f.potato) {
      laid.push([x, y]);
      continue;
    }
    seeds.moveTo(x + 0.045 * u, y);
    seeds.arc(x, y, 0.045 * u, 0, Math.PI * 2);
  }
  ctx.fillStyle = '#ecd9a6';
  ctx.fill(seeds);
  // What grows there (in 3D it stands up, see plantSpots).
  if (plants !== 'solid') {
    for (const f of beds) {
      const spots = plantSpots(f);
      if (plants === 'here') spots.forEach(([px, py, k], n) => standing.push({ x: f.x + px * u, y: f.y + py * u, k, n, potato: f.potato === true }));
      // Stubble where ripe wheat was cut.
      if (close && f.stage === SOWN && !f.potato && (f.units ?? 0) > 0) {
        for (let i = spots.length; i < Math.min(9, Math.max(1, f.plants ?? 1)); i++) {
          const [x, y] = [f.x + ROWS[i % 3] * u, f.y + ROWS[Math.floor(i / 3)] * u];
          for (const [dx, dy] of [[-0.05, 0.02], [0.05, 0.02], [0, -0.05]]) {
            stubble.moveTo(x + (dx + 0.025) * u, y + dy * u);
            stubble.arc(x + dx * u, y + dy * u, 0.025 * u, 0, Math.PI * 2);
          }
        }
      }
    }
  }
  ctx.fillStyle = '#d9b765';
  ctx.fill(stubble);
  drawPlants(ctx, standing, u, scale, laid);
}

/** A plant on its bed, on screen: its middle, how far grown (see plantSpots), its place on the bed (each leans or turns its own way), and whether it is a potato bush, not wheat. */
export interface PlantSpot {
  x: number;
  y: number;
  k: number;
  n: number;
  potato: boolean;
}

/** Which way a plant leans, of the five wheat does, by its place on the bed. */
export const plantLean = (n: number) => (n * 3 + Math.floor(n / 3)) % 5;
const LEANS = [0.14, -0.1, 0.05, -0.16, 0.1];

/** Plants standing on their beds, `u` device pixels a cell, and potatoes `laid` out there to be planted. */
export function drawPlants(ctx: CanvasRenderingContext2D, plants: readonly PlantSpot[], u: number, scale: number, laid: readonly [number, number][] = []): void {
  const close = u >= 14 * scale;
  const bodies = WHEAT_STAGES.map(() => new Path2D());
  const blades = WHEAT_STAGES.map(() => new Path2D());
  const stems = WHEAT_STAGES.map(() => new Path2D());
  const whiskers = WHEAT_STAGES.map(() => new Path2D());
  const bushes = BUSH_STAGES.map(() => new Path2D());
  const flowers = new Path2D();
  const tubers = new Path2D();
  const eyes = new Path2D();
  const shades = new Path2D();
  for (const [x, y] of laid) potato(tubers, eyes, x, y, 1, 0.3, 0.8 * u, false);
  for (const { x, y, k, n, potato: bushy } of plants) {
    if (bushy) {
      const r = BUSH_STAGES[k].wide * u;
      if (!close) {
        bushes[k].moveTo(x + r, y);
        bushes[k].arc(x, y, r, 0, Math.PI * 2);
        continue;
      }
      shades.moveTo(x + 0.03 * u + r, y + 0.03 * u);
      shades.arc(x + 0.03 * u, y + 0.03 * u, r, 0, Math.PI * 2);
      bush(bushes[k], flowers, tubers, eyes, x, y, u, k, n * 1.3);
      continue;
    }
    const tall = WHEAT_STAGES[k].tall * u;
    if (!close) {
      bodies[k].rect(x - 0.07 * u, y - tall / 2, 0.14 * u, tall);
      continue;
    }
    const wide = 0.09 * u;
    shades.moveTo(x + 0.02 * u + wide, y + tall / 2);
    shades.ellipse(x + 0.02 * u, y + tall / 2, wide, 0.035 * u, 0, 0, Math.PI * 2);
    wheat(blades[k], stems[k], bodies[k], whiskers[k], x, y, u, k, LEANS[plantLean(n)]);
  }
  ctx.fillStyle = PLANT_SHADE;
  ctx.fill(shades);
  ctx.save();
  ctx.lineCap = 'round';
  BUSH_STAGES.forEach((stage, k) => {
    if (close) {
      ctx.strokeStyle = stage.edge;
      ctx.lineWidth = Math.max(1, 0.018 * u);
      ctx.stroke(bushes[k]);
    }
    ctx.fillStyle = stage.color;
    ctx.fill(bushes[k]);
  });
  ctx.fillStyle = BUSH_FLOWERS;
  ctx.fill(flowers);
  ctx.strokeStyle = POTATO_LOOK.edge;
  ctx.lineWidth = Math.max(0.8, 0.016 * u);
  ctx.stroke(tubers);
  ctx.fillStyle = POTATO_LOOK.fill;
  ctx.fill(tubers);
  ctx.fillStyle = POTATO_LOOK.edge;
  if (close) ctx.fill(eyes);
  WHEAT_STAGES.forEach((stage, k) => {
    if (close) {
      const line = Math.max(0.5, 0.009 * u);
      // Blades and stalks, dark round them and light inside; the whiskers behind the ears.
      ctx.strokeStyle = stage.edge;
      ctx.lineWidth = 2 * line;
      // Small, the points of the blades are cut off: painted finer than shown (see sprites.ts) they would stick out far.
      ctx.lineJoin = u < 64 ? 'bevel' : 'miter';
      ctx.stroke(blades[k]);
      ctx.lineJoin = 'miter';
      ctx.fillStyle = k < 2 ? stage.color : WHEAT_STAGES[k - 1].color;
      ctx.fill(blades[k]);
      ctx.lineWidth = 0.022 * u + 2 * line;
      ctx.stroke(stems[k]);
      ctx.strokeStyle = stage.stem;
      ctx.lineWidth = 0.022 * u;
      ctx.stroke(stems[k]);
      ctx.strokeStyle = stage.edge;
      ctx.lineWidth = Math.max(0.6, 0.008 * u);
      ctx.stroke(whiskers[k]);
      ctx.lineWidth = 2 * line;
      ctx.stroke(bodies[k]);
    }
    ctx.fillStyle = stage.color;
    ctx.fill(bodies[k]);
  });
  ctx.restore();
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

/**
 * Warehouse ground, each warehouse a whole area with one edge round it (two
 * side by side keep an edge each), see-through inside. `parts`: how dark the
 * lines are that divide each cell into CELL_PARTS × CELL_PARTS, one for each
 * pile kept there; its ground would hide those of the map.
 */
export function drawStores(ctx: CanvasRenderingContext2D, cells: RegionSpot[], cell: number, scale: number, parts = 0): void {
  drawRegion(ctx, cells, cell, scale, STORE_STYLE, 0.5, STORE_FILL);
  if (parts <= 0) return;
  // From edge to edge of the warehouse, not over the line round it.
  const line = Math.max(1.2 * scale, 0.06 * cell);
  const path = new Path2D();
  for (const { x, y, edges } of cells) {
    const west = x + (edges & EDGE_W ? line : 0);
    const east = x + cell - (edges & EDGE_E ? line : 0);
    const north = y + (edges & EDGE_N ? line : 0);
    const south = y + cell - (edges & EDGE_S ? line : 0);
    for (let k = 1; k < CELL_PARTS; k++) {
      const at = (k / CELL_PARTS) * cell;
      path.moveTo(x + at, north);
      path.lineTo(x + at, south);
      path.moveTo(west, y + at);
      path.lineTo(east, y + at);
    }
  }
  ctx.lineWidth = scale;
  ctx.strokeStyle = `rgba(0, 0, 0, ${parts})`;
  ctx.stroke(path);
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
const STONE_LOOK = { fill: '#b3aea6', edge: '#625d57', detail: '#dcd7ce' };
/** A block of sandstone: yellowish, as the desert's boulders. */
const SANDSTONE_LOOK = { fill: '#d4b27c', edge: '#7c5d34', detail: '#ecd6a8' };
/** Coal: nearly black, its broken faces shining; iron ore: rusty rock. */
const COAL_LOOK = { fill: '#35353c', edge: '#131317', detail: '#73737f' };
const IRON_ORE_LOOK = { fill: '#a4522f', edge: '#57260f', detail: '#e09a63' };
/** A bar of iron, grey-blue, its upper face light; a sword: a bright blade, its hilt brown; a spear: a pale shaft with a head of stone; a bow: dark wood and its string. */
const IRON_LOOK = { fill: '#7d8995', edge: '#38424c', detail: '#bcc7d1' };
const SWORD_LOOK = { fill: '#d3dbe2', edge: '#4a5560', detail: '#8a4f24' };
const SPEAR_LOOK = { fill: '#c08a4e', edge: '#6a4522', detail: '#a9adb0' };
const BOW_LOOK = { fill: '#94552a', edge: '#4c2a12', detail: '#6f6250' };
const FIR_LOOK = { fill: '#b8733c', edge: '#7a4420', detail: '#f6e3ae' };
const PALM_LOOK = { fill: '#9d9479', edge: '#5f5847', detail: '#dccf9f' };
/** Saplings: little trees with the crown of a grown one of their wood, lit as it is (the heart of a palm's in `detail`). */
const OAK_SAPLING_LOOK = { fill: '#67aa4f', edge: '#35662a', detail: '#94d073' };
const FIR_SAPLING_LOOK = { fill: '#3f8350', edge: '#21502e', detail: '#66ad72' };
const PALM_SAPLING_LOOK = { fill: '#7bbb57', edge: '#42702b', detail: '#8b6a42' };
/** The trunk of a sapling, and the ball of earth round its roots with its lit top. */
const SAPLING_BARK = '#6e4b2e';
const SAPLING_EARTH = { fill: '#8a6542', edge: '#553a22', detail: '#a98058' };
/** A sack of flour: pale linen tied at the neck; a loaf of bread: a golden crust with cuts across it. */
const FLOUR_LOOK = { fill: '#f1ead8', edge: '#9c8f74', detail: '#c9b994' };
const BREAD_LOOK = { fill: '#c9813a', edge: '#7d4a1d', detail: '#f0c98a' };
/** A fish: silver-blue with a darker back, its tail darker still. */
const FISH_LOOK = { fill: '#9bb4c4', edge: '#4d6a7c', detail: '#5f7f93' };
/** A fish baked in the oven: a golden-brown crust, darker grill lines; a potato: earthy skin with pale eyes; baked: darker skin split open, golden inside. */
const BAKED_FISH_LOOK = { fill: '#c98a45', edge: '#7a4a1e', detail: '#8c5426' };
const POTATO_LOOK = { fill: '#c4a272', edge: '#7a5c34', detail: '#e6d2a6' };
const BAKED_POTATO_LOOK = { fill: '#8c5a2c', edge: '#4f3015', detail: '#f3d27a' };
/** Raw meat: a fresh cut, pinkish red with pale fat; roasted: the same cut browned, its fat golden, with grill marks. */
const MEAT_LOOK = { fill: '#e2505a', edge: '#8e2434', detail: '#ffe9e2' };
const BAKED_MEAT_LOOK = { fill: '#9a5428', edge: '#4f260f', detail: '#eebb72' };
/** A sack of grain: sacking the colour of ripe wheat, tied at the neck; a bundle of straw: a pale yellow block with two bands round it. */
const GRAIN_LOOK = { fill: '#dba94f', edge: '#7f5a1f', detail: '#8f6a2c' };
const STRAW_LOOK = { fill: '#f0dc8c', edge: '#a3853a', detail: '#c0793a' };
const LOOKS = [LOG_LOOK, SEED_LOOK, WHEAT_LOOK, STONE_LOOK, FIR_LOOK, PALM_LOOK, OAK_SAPLING_LOOK, FIR_SAPLING_LOOK, PALM_SAPLING_LOOK, FLOUR_LOOK, BREAD_LOOK, SANDSTONE_LOOK, FISH_LOOK, BAKED_FISH_LOOK, POTATO_LOOK, BAKED_POTATO_LOOK, MEAT_LOOK, BAKED_MEAT_LOOK, GRAIN_LOOK, STRAW_LOOK, COAL_LOOK, IRON_ORE_LOOK, IRON_LOOK, SWORD_LOOK, SPEAR_LOOK, BOW_LOOK];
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
                                : kind === MEAT
                                  ? 16
                                  : kind === BAKED_MEAT
                                    ? 17
                                    : kind === GRAIN
                                      ? 18
                                      : kind === STRAW
                                        ? 19
                                        : kind === COAL
                                          ? 20
                                          : kind >= IRON_ORE && kind <= BOW
                                            ? kind - IRON_ORE + 21
                                            : 0;
/** Whether a thing is a block of something dug or broken off a rock. */
const isBlock = (kind: number) => isStone(kind) || kind === COAL || kind === IRON_ORE;
const lookOf = (kind: number) => LOOKS[lookIndex(kind)];

/** The shape of `points` (cells along (ux, uy) and to the right of it) round (x, y), `sz` a cell. */
function shape(path: Path2D, x: number, y: number, ux: number, uy: number, sz: number, points: readonly (readonly [along: number, across: number])[]): void {
  points.forEach(([a, b], n) => {
    const px = x + (ux * a - uy * b) * sz;
    const py = y + (uy * a + ux * b) * sz;
    if (n) path.lineTo(px, py);
    else path.moveTo(px, py);
  });
  path.closePath();
}

/** A bar of iron lying along (ux, uy), its upper face to `top`. */
function ingot(body: Path2D, top: Path2D, x: number, y: number, ux: number, uy: number, sz: number): void {
  shape(body, x, y, ux, uy, sz, [[-0.115, -0.055], [0.115, -0.055], [0.13, 0.065], [-0.13, 0.065]]);
  shape(top, x, y, ux, uy, sz, [[-0.09, -0.035], [0.09, -0.035], [0.098, 0.015], [-0.098, 0.015]]);
}
/** Weapons lying with their points along (ux, uy): a sword, a spear, and a bow (its back to the left, bent along that way). */
function sword(blade: Path2D, hilt: Path2D, x: number, y: number, ux: number, uy: number, sz: number): void {
  shape(blade, x, y, ux, uy, sz, [[-0.065, -0.027], [0.115, -0.025], [0.17, 0], [0.115, 0.025], [-0.065, 0.027]]);
  shape(hilt, x, y, ux, uy, sz, [[-0.092, -0.066], [-0.06, -0.066], [-0.06, 0.066], [-0.092, 0.066], [-0.092, 0.017], [-0.15, 0.017], [-0.168, 0.026], [-0.168, -0.026], [-0.15, -0.017], [-0.092, -0.017]]);
}
function spear(shaft: Path2D, head: Path2D, x: number, y: number, ux: number, uy: number, sz: number): void {
  shape(shaft, x, y, ux, uy, sz, [[-0.18, -0.016], [0.085, -0.016], [0.085, 0.016], [-0.18, 0.016]]);
  shape(head, x, y, ux, uy, sz, [[0.06, 0], [0.09, -0.046], [0.185, 0], [0.09, 0.046]]);
}
function bow(limb: Path2D, string: Path2D, x: number, y: number, ux: number, uy: number, sz: number): void {
  const out: [number, number][] = [];
  const back: [number, number][] = [];
  for (let n = 0; n <= 10; n++) {
    const t = n / 5 - 1;
    const bend = 0.06 - 0.11 * (1 - t * t);
    const thick = 0.009 + 0.013 * (1 - t * t);
    out.push([0.16 * t, bend - thick]);
    back.unshift([0.16 * t, bend + thick]);
  }
  shape(limb, x, y, ux, uy, sz, [...out, ...back]);
  shape(string, x, y, ux, uy, sz, [[-0.155, 0.056], [0.155, 0.056], [0.155, 0.066], [-0.155, 0.066]]);
}
const FORGED_SHAPES: Record<number, typeof ingot> = { [IRON]: ingot, [SWORD]: sword, [SPEAR]: spear, [BOW]: bow };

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

/** A bundle of straw lying along (ux, uy), its two bands to `bands`; `sz` is a cell, for one 0.25 cells long. */
function bundle(body: Path2D, bands: Path2D, x: number, y: number, ux: number, uy: number, sz: number): void {
  const angle = Math.atan2(uy, ux);
  block(body, x, y, angle, 0.25 * sz, 0.14 * sz);
  for (const off of [-0.055, 0.055]) block(bands, x + ux * off * sz, y + uy * off * sz, angle, 0.022 * sz, 0.14 * sz);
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

/** Saplings of one wood, as the shapes they are painted from. */
interface SaplingShapes {
  look: { fill: string; edge: string; detail: string };
  trunks: Path2D;
  balls: Path2D;
  tops: Path2D;
  crowns: Path2D;
  lights: Path2D;
}
const saplingShapes = (kind: number): SaplingShapes => ({ look: lookOf(kind), trunks: new Path2D(), balls: new Path2D(), tops: new Path2D(), crowns: new Path2D(), lights: new Path2D() });

/**
 * A sapling of `kind` round (x, y), `u` a cell, its top along (ux, uy): the
 * crown its tree has on the map (see TreePainter.add), small, on a short
 * trunk that stands in a ball of earth.
 */
function sapling(to: SaplingShapes, kind: number, x: number, y: number, ux: number, uy: number, u: number): void {
  // A place `up` cells towards the top and `side` to the right of it.
  const at = (up: number, side: number): [number, number] => [x + (ux * up - uy * side) * u, y + (uy * up + ux * side) * u];
  const disc = (path: Path2D, up: number, side: number, r: number) => {
    const [cx, cy] = at(up, side);
    path.moveTo(cx + r * u, cy);
    path.arc(cx, cy, r * u, 0, Math.PI * 2);
  };
  const top = Math.atan2(uy, ux);
  capsule(to.trunks, ...at(-0.02, 0), ux, uy, 0.12 * u, 0.026 * u);
  disc(to.balls, -0.098, 0, 0.041);
  disc(to.tops, -0.086, -0.01, 0.019);
  const crown = 0.052;
  const [cx, cy] = at(crown, 0);
  if (kind === FIR_SAPLING) {
    firStar(to.crowns, cx, cy, 0.088 * u, 0.055 * u, 7, top);
    firStar(to.lights, ...at(crown + 0.006, -0.006), 0.048 * u, 0.029 * u, 7, top + Math.PI / 7);
  } else if (kind === PALM_SAPLING) {
    for (let k = 0; k < 7; k++) frond(to.crowns, cx, cy, 0.09 * u, 0.034 * u, top + (k * 2 * Math.PI) / 7);
    disc(to.lights, crown, 0, 0.017);
  } else {
    disc(to.crowns, crown, 0, 0.058);
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3;
      disc(to.crowns, crown + Math.cos(a) * 0.048, Math.sin(a) * 0.048, 0.032);
    }
    disc(to.lights, crown + 0.021, -0.019, 0.032);
  }
}

/** Saplings in the line width set: each part with its edge round it, the crowns over the rest. */
function fillSaplings(ctx: CanvasRenderingContext2D, { look, trunks, balls, tops, crowns, lights }: SaplingShapes): void {
  const line = ctx.lineWidth;
  ctx.strokeStyle = SAPLING_EARTH.edge;
  ctx.fillStyle = SAPLING_BARK;
  ctx.stroke(trunks);
  ctx.fill(trunks);
  ctx.fillStyle = SAPLING_EARTH.fill;
  ctx.fill(balls);
  ctx.stroke(balls);
  ctx.fillStyle = SAPLING_EARTH.detail;
  ctx.fill(tops);
  // The edge under the crown, so that it runs round all of it and not round every lobe.
  const join = ctx.lineJoin;
  ctx.lineJoin = 'round';
  ctx.lineWidth = 1.6 * line;
  ctx.strokeStyle = look.edge;
  ctx.stroke(crowns);
  ctx.lineJoin = join;
  ctx.lineWidth = line;
  ctx.fillStyle = look.fill;
  ctx.fill(crowns);
  ctx.fillStyle = look.detail;
  ctx.fill(lights);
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

/** A steak lying along (ux, uy) round (x, y), `u` a cell: the cut (`body`), and on it the fat along one side and the round of bone (`fat`); raw, two streaks of fat too, roasted, grill marks across it instead (lines in `body`, drawn as its edge is). */
function steak(body: Path2D, fat: Path2D, x: number, y: number, ux: number, uy: number, u: number, baked: boolean): void {
  // A point `along` its length and `side` across it, in cells.
  const at = (along: number, side: number): [number, number] => [x + (ux * along - uy * side) * u, y + (uy * along + ux * side) * u];
  body.moveTo(...at(-0.1, 0.01));
  body.bezierCurveTo(...at(-0.11, -0.07), ...at(-0.03, -0.08), ...at(0.03, -0.074));
  body.bezierCurveTo(...at(0.09, -0.068), ...at(0.12, -0.02), ...at(0.1, 0.025));
  body.bezierCurveTo(...at(0.085, 0.062), ...at(0.04, 0.05), ...at(0, 0.062));
  body.bezierCurveTo(...at(-0.05, 0.078), ...at(-0.095, 0.06), ...at(-0.1, 0.01));
  body.closePath();
  // The rim of fat, thick in the middle and running out at both ends.
  fat.moveTo(...at(-0.088, -0.018));
  fat.bezierCurveTo(...at(-0.08, -0.064), ...at(-0.03, -0.068), ...at(0.03, -0.063));
  fat.bezierCurveTo(...at(0.075, -0.058), ...at(0.098, -0.025), ...at(0.09, 0.012));
  fat.bezierCurveTo(...at(0.075, -0.022), ...at(0.055, -0.034), ...at(0.02, -0.037));
  fat.bezierCurveTo(...at(-0.03, -0.042), ...at(-0.06, -0.04), ...at(-0.088, -0.018));
  fat.closePath();
  if (baked) {
    for (const along of [-0.018, 0.022, 0.06]) {
      body.moveTo(...at(along + 0.012, -0.022));
      body.lineTo(...at(along - 0.012, 0.038));
    }
  }
  const a = Math.atan2(uy, ux);
  for (const [along, side, len, turn] of baked ? [] : [[0.035, 0.008, 0.03, 0.35], [-0.005, 0.034, 0.026, -0.3]]) {
    const [cx, cy] = at(along, side);
    oval(fat, cx, cy, len * u, 0.007 * u, a + turn);
  }
  const [bx, by] = at(-0.055, 0.012);
  fat.moveTo(bx + 0.019 * u, by);
  fat.arc(bx, by, 0.019 * u, 0, Math.PI * 2);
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
    oval(path, px, py, 0.034 * u, 0.021 * u, angle + turn);
  }
}
const GRAIN_SPOTS: [number, number, number][] = [
  [0, -0.035, 0.3],
  [-0.038, 0.022, -0.9],
  [0.038, 0.024, 1.2],
];

/** A cell in device pixels from which a sheaf's ears show their grains. */
const FINE_SHEAF = 120;

/** Sheaves in the fill, edge and line width set: the edge runs round them, and only a hair of it between their grains, or they would be all edge. */
function fillSheaves(ctx: CanvasRenderingContext2D, bodies: Path2D): void {
  const line = ctx.lineWidth;
  ctx.lineWidth = 1.1 * line;
  ctx.stroke(bodies);
  ctx.fill(bodies);
  ctx.lineWidth = 0.22 * line;
  ctx.stroke(bodies);
  ctx.lineWidth = line;
}

/**
 * A sheaf of wheat, its middle at (x, y), its ears towards (ux, uy): stalks
 * bound at the waist, and three ears of the same plaited grains as those on
 * the beds (see wheat); not `fine`, each ear a plain pointed one. `sz` is a
 * cell, for one 0.27 cells long. The band goes to `band`.
 */
function sheaf(body: Path2D, band: Path2D, x: number, y: number, ux: number, uy: number, sz: number, fine: boolean): void {
  // A place `a` cells towards the ears and `b` to their right.
  const at = (a: number, b: number): [number, number] => [x + (ux * a - uy * b) * sz, y + (uy * a + ux * b) * sz];
  const shape = (path: Path2D, points: [number, number][]) => {
    points.forEach(([a, b], i) => (i ? path.lineTo(...at(a, b)) : path.moveTo(...at(a, b))));
    path.closePath();
  };
  shape(body, [[-0.13, -0.045], [-0.045, -0.02], [0.02, -0.035], [0.02, 0.035], [-0.045, 0.02], [-0.13, 0.045]]);
  shape(band, [[-0.06, -0.03], [-0.03, -0.03], [-0.03, 0.03], [-0.06, 0.03]]);
  const heading = Math.atan2(uy, ux);
  const grain = (a: number, b: number, turn: number, long: number, wide: number) => {
    const [gx, gy] = at(a, b);
    const t = heading + turn;
    oval(body, gx, gy, long * sz, wide * sz, t);
  };
  // The outer ears first, leaning out, the middle one over them.
  for (const side of [-1, 1, 0]) {
    const lean = side * 0.46;
    const [ca, cb] = [Math.cos(lean), Math.sin(lean)];
    const from = side ? 0 : 0.02;
    if (!fine) {
      grain(from + 0.055 * ca, side * 0.018 + 0.055 * cb, lean, 0.06, 0.025);
      continue;
    }
    for (let i = 0; i < 2; i++) {
      const up = 0.03 + 0.036 * i;
      for (const out of [-1, 1]) grain(from + up * ca - out * 0.015 * cb, side * 0.018 + up * cb + out * 0.015 * ca, lean + out * 0.45, 0.027, 0.0155);
    }
    grain(from + 0.1 * ca, side * 0.018 + 0.1 * cb, lean, 0.028, 0.0155);
  }
}

/**
 * Things on the ground, each where it lies: logs with a cut end showing,
 * seed as a few loose grains, sheaves of wheat bound in the middle with
 * their ears at one end, stones as blocks lit on top. On a warehouse they
 * lie in piles of three, upright, two side by side below and one on top of
 * them, nine piles on a cell; on open ground each by itself, turned any way,
 * all with a soft shadow under them. Far away, a block per cell that grows with the stack, in the colour
 * of what lies there (`cells`).
 */
export function drawItems(ctx: CanvasRenderingContext2D, cells: ItemSpot[], things: ThingSpot[], cell: number, scale: number): void {
  if (cell < 2 * scale) return;
  const u = cell;
  if (cells.length) {
    for (const look of LOOKS) {
      const blocks = new Path2D();
      for (const it of cells) if (lookOf(it.kind) === look) blocks.rect(...thingBlock(it, u));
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
  ctx.fillStyle = THING_SHADE;
  ctx.fill(shade);
  drawThings(ctx, layers[0], u, false);
  drawThings(ctx, layers[1], u, false);
  drawThings(ctx, layers[2], u, true);
}

/** The block things of a kind on a cell are from far away: x, y, width and height. */
export function thingBlock(it: ItemSpot, u: number): [number, number, number, number] {
  const total = it.total ?? it.count;
  const h = (0.2 + 0.5 * Math.min(1, total / (it.cap ?? STORE_STACK))) * u;
  const bottom = it.y + 0.8 * u - (h * (it.below ?? 0)) / total;
  return [it.x + 0.2 * u, bottom - (h * it.count) / total, 0.6 * u, (h * it.count) / total];
}

/** The shade under a thing on the ground (size 1): how far across and along it reaches, how far off the thing's middle it is, and how it is turned from the thing, all in cells. */
export function thingShade(kind: number): { rx: number; ry: number; dx: number; dy: number; turn: number } {
  const fit = PILE_FITS[lookIndex(kind)];
  return { rx: fit.across / 2 + 0.03, ry: fit.length / 2 + 0.02, dx: 0.025, dy: 0.035, turn: -fit.upright };
}

/** The colour of the shade under things on the ground. */
export const THING_SHADE = 'rgba(40, 52, 22, 0.2)';
/** The colour a kind of thing shows from afar. */
export const thingColor = (kind: number): string => lookOf(kind).fill;

/**
 * Things each where it lies, `u` device pixels a cell, all of a layer of
 * piles at once; with `shadow` they cast one down onto what is under them.
 * `part`: only them without the light on top of a block of stone, or that
 * alone (it stays on the same side however the block is turned).
 */
export function drawThings(ctx: CanvasRenderingContext2D, list: readonly ThingSpot[], u: number, shadow: boolean, part: 'all' | 'unlit' | 'light' = 'all'): void {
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
  const saplings = new Map<number, SaplingShapes>();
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
    else if (it.kind === MEAT) steak(bodies[16], details[16], it.x, it.y, ux, uy, sz, false);
    else if (it.kind === BAKED_MEAT) steak(bodies[17], details[17], it.x, it.y, ux, uy, sz, true);
    else if (it.kind === GRAIN) sack(bodies[18], details[18], it.x, it.y, it.angle, sz);
    else if (it.kind === STRAW) bundle(bodies[19], details[19], it.x, it.y, ux, uy, sz);
    else if (FORGED_SHAPES[it.kind]) FORGED_SHAPES[it.kind](bodies[lookIndex(it.kind)], details[lookIndex(it.kind)], it.x, it.y, ux, uy, sz);
    else if (isBlock(it.kind)) {
      // A block of stone (or sandstone, coal, iron ore), its top lit whichever way it lies.
      const k = lookIndex(it.kind);
      if (part !== 'light') block(bodies[k], it.x, it.y, it.angle, 0.22 * sz, 0.15 * sz);
      if (part !== 'unlit') block(details[k], it.x - 0.012 * sz, it.y - 0.016 * sz, it.angle, 0.13 * sz, 0.07 * sz);
    } else if (isSapling(it.kind)) {
      let shapes = saplings.get(it.kind);
      if (!shapes) saplings.set(it.kind, (shapes = saplingShapes(it.kind)));
      sapling(shapes, it.kind, it.x, it.y, ux, uy, sz);
    } else if (it.kind === WHEAT) {
      sheaf(bodies[2], details[2], it.x, it.y, -ux, -uy, sz, sz >= FINE_SHEAF);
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
  LOOKS.forEach((look, k) => {
    // (Weapons are thin: with the outline of the rest there would be little else to see.)
    ctx.lineWidth = Math.max(k > 22 ? 0.5 : 1, (k > 22 ? 0.011 : 0.022) * u);
    ctx.strokeStyle = look.edge;
    ctx.fillStyle = look.fill;
    if (k === 2) fillSheaves(ctx, bodies[k]);
    else {
      ctx.fill(bodies[k]);
      ctx.stroke(bodies[k]);
    }
    if (k === 1) return;
    if (k === 10) {
      // The cuts in a loaf's crust are lines.
      ctx.strokeStyle = look.detail;
      ctx.stroke(details[k]);
      return;
    }
    ctx.fillStyle = look.detail;
    ctx.fill(details[k]);
    if (k === 9 || k === 12 || k === 13 || k === 18 || k === 23 || k === 24) ctx.stroke(details[k]);
  });
  for (const shapes of saplings.values()) fillSaplings(ctx, shapes);
}

/**
 * A thing alone, as on the map, for an icon in the windows: its middle at
 * (x, y) and `long` pixels from end to end. Sacks and saplings stand up,
 * loaves, potatoes, meat and blocks lie level, and long things lie aslant,
 * which leaves them the most room in a square.
 */
export function drawThingIcon(ctx: CanvasRenderingContext2D, kind: number, x: number, y: number, long: number): void {
  const { upright, length } = PILE_FITS[lookIndex(kind)];
  const stands = kind === FLOUR || kind === GRAIN || kind === SEED || isSapling(kind);
  const level = kind === BREAD || kind === POTATO || kind === BAKED_POTATO || kind === MEAT || kind === BAKED_MEAT || kind === IRON || isBlock(kind);
  const aslant = kind === WHEAT ? (3 * Math.PI) / 4 : Math.sign(upright) * (Math.PI / 4);
  drawThings(ctx, [{ kind, x, y, angle: stands ? upright : level ? 0 : aslant }], long / length, false);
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
  { upright: Math.PI / 2, across: 0.14, length: 0.27 }, // wheat
  { upright: Math.PI / 2, across: 0.15, length: 0.22 }, // stone
  { upright: Math.PI / 2, across: 0.12, length: 0.25 }, // fir log
  { upright: Math.PI / 2, across: 0.12, length: 0.25 }, // palm log
  { upright: -Math.PI / 2, across: 0.16, length: 0.28 }, // oak sapling
  { upright: -Math.PI / 2, across: 0.16, length: 0.28 }, // fir sapling
  { upright: -Math.PI / 2, across: 0.16, length: 0.28 }, // palm sapling
  { upright: Math.PI / 2, across: 0.14, length: 0.22 }, // flour
  { upright: Math.PI / 2, across: 0.12, length: 0.2 }, // bread
  { upright: Math.PI / 2, across: 0.15, length: 0.22 }, // sandstone
  { upright: -Math.PI / 2, across: 0.1, length: 0.3, size: 0.8 }, // fish
  { upright: -Math.PI / 2, across: 0.1, length: 0.3, size: 0.8 }, // baked fish
  { upright: Math.PI / 2, across: 0.13, length: 0.17 }, // potato
  { upright: Math.PI / 2, across: 0.13, length: 0.17 }, // baked potato
  { upright: Math.PI / 2, across: 0.14, length: 0.2 }, // meat
  { upright: Math.PI / 2, across: 0.14, length: 0.2 }, // roast meat
  { upright: Math.PI / 2, across: 0.14, length: 0.22 }, // grain
  { upright: Math.PI / 2, across: 0.14, length: 0.25 }, // straw
  { upright: Math.PI / 2, across: 0.15, length: 0.22 }, // coal
  { upright: Math.PI / 2, across: 0.15, length: 0.22 }, // iron ore
  { upright: Math.PI / 2, across: 0.13, length: 0.26 }, // iron
  { upright: -Math.PI / 2, across: 0.12, length: 0.33, size: 0.95 }, // sword
  { upright: -Math.PI / 2, across: 0.1, length: 0.37, size: 0.88 }, // spear
  { upright: -Math.PI / 2, across: 0.13, length: 0.33, size: 0.9 }, // bow
];

/** What stands over a working building on screen (`x`, `y` the middle of its top edge). */
export interface BadgeSpot {
  x: number;
  y: number;
  /** The building's cell under it. */
  col: number;
  row: number;
  /** The workers there now and those wanted, where they are shown. */
  crew: { workers: number; want: number } | null;
  /** What is wrong there, in words (see market.ts signOf). */
  sign: TroubleSign | null;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Over working buildings: a small white tag with a worker figure and how many
 * work there (in orange while workers are still missing), and a sign in words
 * where something is wrong. Where the words would lie over the sign of
 * another building they move to a side or up, and with no room there, or
 * without `words` (zoomed out), a sign is only its round picture. Gives back
 * where each building's sign is (null for none).
 */
export function drawBadges(ctx: CanvasRenderingContext2D, badges: readonly BadgeSpot[], scale: number, words: boolean): (Box | null)[] {
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  const r = 12 * scale;
  // A sign goes over the tag with the workers. Each takes at least the room of its picture.
  const tops = badges.map((b) => b.y - (b.crew ? 21 * scale : 0));
  const taken: (Box | null)[] = badges.map((b, k) => (b.sign ? { x: b.x - r, y: tops[k] - r, w: 2 * r, h: 2 * r } : null));
  badges.forEach((b, k) => {
    if (b.crew) crewTag(ctx, b.x, b.y, scale, b.crew);
    if (!b.sign) return;
    ctx.font = `800 ${12.5 * scale}px Nunito, system-ui, sans-serif`;
    const w = 2 * r + ctx.measureText(b.sign.text).width + 10 * scale;
    const at = (x: number, y = tops[k]): Box => ({ x, y: y - r, w, h: 2 * r });
    const spots = words ? [at(b.x - w / 2), at(b.x - r), at(b.x + r - w), at(b.x - w / 2, tops[k] - 26 * scale)] : [];
    const box = spots.find((o) => !taken.some((t, n) => t && n !== k && o.x < t.x + t.w && t.x < o.x + o.w && o.y < t.y + t.h && t.y < o.y + o.h));
    if (box) taken[k] = box;
    troubleSign(ctx, taken[k]!, scale, b.sign, !!box);
  });
  return taken;
}

/** A worker figure and how many work there. */
function crewTag(ctx: CanvasRenderingContext2D, mx: number, my: number, scale: number, crew: { workers: number; want: number }): void {
  const h = 17 * scale;
  ctx.font = `800 ${11.5 * scale}px Nunito, system-ui, sans-serif`;
  // How many are wanted, too, while some are missing.
  const text = crew.workers < crew.want ? `${crew.workers}/${crew.want}` : String(crew.workers);
  const w = h + ctx.measureText(text).width + 6 * scale;
  const x = mx - w / 2;
  const y = my - h / 2;
  ctx.beginPath();
  roundRect(ctx, x, y + 1.5 * scale, w, h, h / 2);
  ctx.fillStyle = 'rgba(30, 36, 44, 0.22)';
  ctx.fill();
  ctx.beginPath();
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  workerFigure(ctx, x + h / 2 + 1 * scale, y + h * 0.82, h * 0.27, JOB_COLORS[3]);
  ctx.fillStyle = crew.workers < crew.want ? '#d9661a' : '#24303c';
  ctx.fillText(text, x + h + 1 * scale, y + h / 2 + 0.5 * scale);
}

/** A head and shoulders `r` across, standing on `y`. */
function workerFigure(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y - 1.7 * r, r * 0.6, 0, Math.PI * 2);
  ctx.moveTo(x - r, y);
  ctx.arc(x, y, r, Math.PI, 0);
  ctx.fill();
}

/**
 * The sign over a working building, white with a red border (yellow for too
 * much of a thing): a picture of what it is about and the words, or only the
 * picture in a ring.
 */
function troubleSign(ctx: CanvasRenderingContext2D, box: Box, scale: number, sign: TroubleSign, words: boolean): void {
  const { h } = box;
  const my = box.y + h / 2;
  const color = sign.yellow ? '#f0b323' : '#df4549';
  const pill = (dy: number, inset: number, fill: string) => {
    ctx.beginPath();
    roundRect(ctx, box.x + inset, box.y + inset + dy, box.w - 2 * inset, h - 2 * inset, h / 2);
    ctx.fillStyle = fill;
    ctx.fill();
  };
  pill(1.5 * scale, 0, 'rgba(30, 36, 44, 0.22)');
  pill(0, 0, color);
  pill(0, 2.4 * scale, '#ffffff');
  const x = box.x + h / 2 + (words ? 1 * scale : 0);
  if (sign.thing) drawThings(ctx, [{ kind: sign.thing, x, y: my, angle: PILE_FITS[lookIndex(sign.thing)].upright }], 50 * scale, false);
  else if (sign.people) workerFigure(ctx, x, my + 6 * scale, 5 * scale, color);
  else {
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.fillText('!', x, my + 0.5 * scale);
    ctx.textAlign = 'left';
  }
  if (words) {
    ctx.fillStyle = '#24303c';
    ctx.fillText(sign.text, box.x + h + 1 * scale, my + 0.5 * scale);
  }
}

/** What a trade warehouse offers, over it: `x`, `y` the middle of its north edge (device pixels); for each offer the payment, what is given for it, and how many such deals can be made now. */
export interface SignSpot {
  x: number;
  y: number;
  /** The warehouse's cell under it. */
  col: number;
  row: number;
  offers: readonly { gk: number; gn: number; wk: number; wn: number; deals: number }[];
}

/**
 * The board of a trade warehouse: a row an offer, what is to be brought, an
 * arrow, what is given for it, and in a tag how many times over; greyed while
 * there are no goods for it. `u` is the size of a thing's picture. Gives back
 * where each board is.
 */
export function drawSigns(ctx: CanvasRenderingContext2D, signs: readonly SignSpot[], u: number): Box[] {
  const boards: Box[] = [];
  if (!signs.length) return boards;
  const h = u * 1.25;
  const pad = u * 0.3;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  const big = `800 ${u * 0.72}px Nunito, system-ui, sans-serif`;
  const pic = (kind: number, x: number, y: number) => drawThings(ctx, [{ kind, x, y, angle: PILE_FITS[lookIndex(kind)].upright }], u * 3.1, false);
  for (const s of signs) {
    ctx.font = big;
    const rows = s.offers.map((o) => {
      const a = `${o.wn}`;
      const b = `${o.gn}`;
      const n = `×${o.deals}`;
      const wa = ctx.measureText(a).width;
      const wb = ctx.measureText(b).width;
      const wn = ctx.measureText(n).width + u * 0.5;
      return { o, a, b, n, wa, wb, wn, w: wa + wb + 2 * u * 0.95 + u * 1.15 + u * 0.35 + wn };
    });
    const w = Math.max(u * 1.6, ...rows.map((r) => r.w)) + 2 * pad;
    const tall = Math.max(1, rows.length) * h + pad;
    const x = s.x - w / 2;
    const y = s.y - tall - u * 0.45;
    boards.push({ x, y, w, h: tall });
    // On two posts, a flat board with a darker lower edge, as the walls have.
    ctx.fillStyle = '#7a5636';
    for (const px of [x + w * 0.2, x + w * 0.8]) ctx.fillRect(px - u * 0.09, y + tall - u * 0.1, u * 0.18, u * 0.6);
    ctx.beginPath();
    roundRect(ctx, x, y + u * 0.14, w, tall, u * 0.32);
    ctx.fillStyle = '#8f6a45';
    ctx.fill();
    ctx.beginPath();
    roundRect(ctx, x, y, w, tall, u * 0.32);
    ctx.fillStyle = '#fff4dc';
    ctx.fill();
    ctx.lineWidth = Math.max(1, u * 0.09);
    ctx.strokeStyle = '#8f6a45';
    ctx.stroke();
    if (!rows.length) {
      // Nothing offered yet: just what it is for.
      tradeArrow(ctx, s.x, y + tall / 2 - u * 0.17, u * 0.45, 1);
      tradeArrow(ctx, s.x, y + tall / 2 + u * 0.17, u * 0.45, -1);
    }
    rows.forEach((r, k) => {
      const cy = y + pad / 2 + (k + 0.5) * h;
      let at = s.x - w / 2 + pad;
      ctx.globalAlpha = r.o.deals ? 1 : 0.45;
      ctx.font = big;
      ctx.fillStyle = '#3b2a1a';
      ctx.fillText(r.a, at, cy + u * 0.04);
      at += r.wa + u * 0.48;
      pic(r.o.wk, at, cy);
      at += u * 0.47 + u * 0.57;
      tradeArrow(ctx, at, cy, u * 0.36, 1);
      at += u * 0.58;
      ctx.fillStyle = '#3b2a1a';
      ctx.fillText(r.b, at, cy + u * 0.04);
      at += r.wb + u * 0.48;
      pic(r.o.gk, at, cy);
      // How many times over, in a tag at the end of the board.
      const tx = s.x + w / 2 - pad * 0.7 - r.wn;
      ctx.beginPath();
      roundRect(ctx, tx, cy - u * 0.46, r.wn, u * 0.92, u * 0.46);
      ctx.fillStyle = r.o.deals ? '#3f8f4f' : '#8d8478';
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(r.n, tx + u * 0.25, cy + u * 0.04);
    });
    ctx.globalAlpha = 1;
  }
  return boards;
}

/** A flat arrow, `r` half its length, to the right (1) or the left (-1). */
function tradeArrow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, way: 1 | -1): void {
  ctx.beginPath();
  ctx.moveTo(x - way * r, y);
  ctx.lineTo(x + way * r, y);
  ctx.moveTo(x + way * r * 0.35, y - r * 0.55);
  ctx.lineTo(x + way * r, y);
  ctx.lineTo(x + way * r * 0.35, y + r * 0.55);
  ctx.lineWidth = r * 0.42;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.strokeStyle = '#c4732a';
  ctx.stroke();
}

/**
 * Where a working building works: its cells washed in `color`, with a
 * white-and-dashed line round the outside of the area, and the building
 * itself framed. With `march` they are cells tied to it (a farm's beds): the
 * line is whole, and arrows, moved on by `march`, lead from each patch to it.
 */
export function drawArea(
  ctx: CanvasRenderingContext2D,
  cells: { x: number; y: number; col: number; row: number }[],
  building: { x: number; y: number; w: number; h: number },
  cell: number,
  scale: number,
  color: string,
  links = false,
  march: number | null = null,
): void {
  const u = cell;
  const tied = march !== null;
  if (links && !tied) drawLinks(ctx, cells, building, u, scale, color);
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
  if (!tied) ctx.setLineDash([6 * scale, 4 * scale]);
  ctx.lineWidth = (tied ? 2.6 : 2.2) * scale;
  ctx.strokeStyle = color;
  ctx.stroke(edge);
  ctx.setLineDash([]);
  ctx.lineCap = 'butt';
  ctx.beginPath();
  roundRect(ctx, building.x, building.y, building.w * u, building.h * u, Math.min(0.2 * u, 8 * scale));
  ctx.lineWidth = 3 * scale;
  ctx.strokeStyle = color;
  ctx.stroke();
  if (tied) {
    const bx = building.x + (building.w * u) / 2;
    const by = building.y + (building.h * u) / 2;
    for (const { x, y } of patchEnds(cells, bx, by, u)) drawLinkArrows(ctx, linkArrows(x, y, (x + bx) / 2, (y + by) / 2, bx, by, scale, march), scale, color);
  }
}

/** A farm's beds and the arrows from them to it. */
export const TIE_COLOR = '#2f9e3f';

/** One little arrow of a link: its middle, the way it points, and how much of its full size it is. */
export interface LinkArrow {
  x: number;
  y: number;
  ux: number;
  uy: number;
  size: number;
}

/** A link's arrows, in CSS pixels: from one to the next, an arrow's length, and what is left free at the link's ends. */
const LINK_STEP = 16;
const LINK_ARROW = 11;
const LINK_ENDS = 5;

/**
 * The arrows a link is made of, along its curve from (x1, y1) to (x2, y2)
 * bent towards (mx, my), all pointing to its end. `march` is how far they
 * have moved along it; they grow out of its start and shrink into its end.
 * A link too short for a row of them is one arrow.
 */
export function linkArrows(x1: number, y1: number, mx: number, my: number, x2: number, y2: number, scale: number, march = 0): LinkArrow[] {
  const dist = Math.hypot(x2 - x1, y2 - y1);
  if (!(dist > 0)) return [];
  // The bend is slight, so that the share of the way is the curve's own parameter.
  const at = (s: number, size: number): LinkArrow => {
    const t = s / dist;
    const dx = (1 - t) * (mx - x1) + t * (x2 - mx);
    const dy = (1 - t) * (my - y1) + t * (y2 - my);
    const len = Math.hypot(dx, dy) || 1;
    return {
      x: (1 - t) * (1 - t) * x1 + 2 * t * (1 - t) * mx + t * t * x2,
      y: (1 - t) * (1 - t) * y1 + 2 * t * (1 - t) * my + t * t * y2,
      ux: dx / len,
      uy: dy / len,
      size,
    };
  };
  const step = LINK_STEP * scale;
  const half = (LINK_ARROW / 2) * scale;
  const from = LINK_ENDS * scale;
  const to = dist - LINK_ENDS * scale;
  if (to - from < step + 2 * half) return [at(dist / 2, Math.min(1, dist / (2 * half)))];
  const out: LinkArrow[] = [];
  for (let s = from + (march % step); s < to; s += step) {
    const size = Math.min(1, (s - from) / half, (to - s) / half);
    if (size > 0.15) out.push(at(s, size));
  }
  return out;
}

/** Draws a link's arrows, each a short shaft with a head, edged white to be seen over any land. */
export function drawLinkArrows(ctx: CanvasRenderingContext2D, arrows: LinkArrow[], scale: number, color: string): void {
  if (!arrows.length) return;
  const path = new Path2D();
  for (const a of arrows) {
    const k = a.size * scale;
    // Along the arrow, and to its side.
    const p = (along: number, side: number): [number, number] => [a.x + (a.ux * along - a.uy * side) * k, a.y + (a.uy * along + a.ux * side) * k];
    path.moveTo(...p(LINK_ARROW / 2, 0));
    path.lineTo(...p(-0.5, 4.6));
    path.lineTo(...p(-0.5, 1.4));
    path.lineTo(...p(-LINK_ARROW / 2, 1.4));
    path.lineTo(...p(-LINK_ARROW / 2, -1.4));
    path.lineTo(...p(-0.5, -1.4));
    path.lineTo(...p(-0.5, -4.6));
    path.closePath();
  }
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3 * scale;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.stroke(path);
  ctx.fillStyle = color;
  ctx.fill(path);
  ctx.restore();
}

/** Of each patch of cells that touch, the middle of the cell nearest (bx, by), and how far from there it is. */
export function patchEnds(cells: { x: number; y: number; col: number; row: number }[], bx: number, by: number, u: number): { x: number; y: number; far: number }[] {
  const index = new Map(cells.map((c, k) => [`${c.col},${c.row}`, k]));
  const seen = new Uint8Array(cells.length);
  const ends: { x: number; y: number; far: number }[] = [];
  for (let k = 0; k < cells.length; k++) {
    if (seen[k]) continue;
    // One patch, and its cell nearest the building.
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
    ends.push({ x: cells[best].x + u / 2, y: cells[best].y + u / 2, far: bestD });
  }
  return ends;
}

/**
 * Lines from a building to each patch of cells it works (a sawmill to its
 * zone): rows of little arrows, from its middle to the patch's cell nearest
 * it, as warehouse ties are drawn.
 */
function drawLinks(ctx: CanvasRenderingContext2D, cells: { x: number; y: number; col: number; row: number }[], b: { x: number; y: number; w: number; h: number }, u: number, scale: number, color: string): void {
  if (!cells.length) return;
  const bx = b.x + (b.w * u) / 2;
  const by = b.y + (b.h * u) / 2;
  // A patch right by the building needs no line.
  const ends = patchEnds(cells, bx, by, u).filter(({ far }) => far > Math.max(b.w, b.h) * u * 0.75 + u);
  if (!ends.length) return;
  drawLinkArrows(ctx, ends.flatMap(({ x: ex, y: ey }) => linkArrows(bx, by, (bx + ex) / 2, (by + ey) / 2, ex, ey, scale)), scale, color);
  ctx.fillStyle = color;
  for (const { x: ex, y: ey } of ends) {
    ctx.beginPath();
    ctx.arc(ex, ey, 3.2 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Colours of people by job (unemployed, transport, building, workers, steward, army, the boss of a working building and the commander of a barracks: a worker and a soldier, half of them in BOSS_COLOR; the general, with a dot of the army's red); the town hall window uses the same. */
export const JOB_COLORS = ['#3a4652', '#2f7bd6', '#ef8a1f', '#8a5a3c', '#7b4fc9', '#b02a30', '#8a5a3c', '#b02a30', '#7b4fc9'] as const;
/** The upper left half of a building's boss, over the brown of a worker, and of a commander, over a soldier's red. */
const BOSS_COLOR = JOB_COLORS[STEWARD];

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
  /** Their hit points, 0 to HEALTH. Left out: whole. */
  health?: number;
  /** How many a "z" shows over them: one for the drowsy, two for the sleeping. Left out: none. */
  zs?: number;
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
const PALE_BOSSES = Array.from({ length: PALE_STEPS }, (_, k) => mixColor(BOSS_COLOR, BONE, k / (PALE_STEPS - 1)));
/** The shade of white (a step of PALE_STEPS) someone is drawn in. */
const shadeOf = (pale: number) => Math.min(PALE_STEPS - 1, Math.max(0, Math.round(pale * (PALE_STEPS - 1))));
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
  for (const p of people) {
    const s = r * p.size;
    const lift = liftOf(p, s, time);
    const y = p.y - lift;
    // The shadow stays on the ground, a touch smaller while they are up.
    const sr = personShade(s, lift);
    shadows.moveTo(p.x + sr, p.y + 0.35 * s);
    shadows.arc(p.x, p.y + 0.35 * s, sr, 0, Math.PI * 2);
    const job = byJob[p.job] ? p.job : 0;
    const shade = shadeOf(p.pale);
    shades.add(job * PALE_STEPS + shade);
    const dots = byJob[job][shade];
    dots.moveTo(p.x + s, y);
    dots.arc(p.x, y, s, 0, Math.PI * 2);
    const hunger = hungerStep(p.hunger);
    hungers.add(hunger * PALE_STEPS + shade);
    const ring = rings[hunger][shade];
    ring.moveTo(p.x + s, y);
    ring.arc(p.x, y, s, 0, Math.PI * 2);
  }
  ctx.fillStyle = PERSON_SHADE;
  ctx.fill(shadows);
  drawFlags(ctx, people, r, time);
  ctx.lineWidth = ringWidth(r);
  // Rings under the bodies: whole for the full, broken into dashes for the hungry.
  for (const k of [...hungers].sort((a, b) => a - b)) {
    const step = Math.floor(k / PALE_STEPS);
    const { dash, gap } = ringDashes(step, r);
    ctx.setLineDash(step ? [dash, gap] : []);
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
  for (const p of people) {
    if (!isLeader(p.job)) continue;
    const s = r * p.size;
    drawRank(ctx, p.job, p.x, p.y - liftOf(p, s, time), s, p.pale);
  }
  drawLoads(ctx, people, r, time);
}

/** The mark of a leader's rank over a body of radius `s` at (x, y): the general's red dot, or the half of a boss or a commander. */
export function drawRank(ctx: CanvasRenderingContext2D, job: number, x: number, y: number, s: number, pale: number): void {
  if (job !== GENERAL) {
    drawBossHalf(ctx, x, y, s, pale);
    return;
  }
  ctx.fillStyle = PALE_BODIES[ARMY][shadeOf(pale)];
  ctx.beginPath();
  ctx.arc(x, y, 0.45 * s, 0, Math.PI * 2);
  ctx.fill();
}

/** The half of a building's boss above the diagonal, over a body of radius `s` at (x, y). */
export function drawBossHalf(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, pale: number): void {
  ctx.fillStyle = PALE_BOSSES[shadeOf(pale)];
  ctx.beginPath();
  ctx.arc(x, y, s, 0.75 * Math.PI, 1.75 * Math.PI);
  ctx.fill();
}

/** The shade people cast on the ground, and how far across it is, `s` their radius and `lift` how far off it they are (see liftOf); it lies 0.35 of `s` to the south. */
export const PERSON_SHADE = 'rgba(30, 36, 44, 0.28)';
export const personShade = (s: number, lift: number) => s * (1.15 - 0.12 * (lift / s));

/** How someone looks: the colours of their body and of the ring round it, and that ring's dashes and gaps when hungry (0 and 0: whole), `r` as in drawPeople. */
export function personLook(p: Pick<PersonSpot, 'job' | 'pale' | 'hunger'>, r: number): { body: string; ring: string; dash: number; gap: number } {
  const shade = shadeOf(p.pale);
  return { body: (PALE_BODIES[p.job] ?? PALE_BODIES[0])[shade], ring: PALE_RINGS[shade], ...ringDashes(hungerStep(p.hunger), r) };
}

/** The dashes of a ring by step of hunger: whole for the full, the gaps wider the hungrier they are. */
function ringDashes(step: number, r: number): { dash: number; gap: number } {
  if (!step) return { dash: 0, gap: 0 };
  const each = (2 * Math.PI * r) / HUNGER_DASHES;
  const gap = each * (0.2 + (0.55 * (step - 1)) / (HUNGER_STEPS - 2));
  return { dash: each - gap, gap };
}

/** How wide the ring round a person is. */
export const ringWidth = (r: number) => Math.max(1, r * 0.42);

/** How far off the ground someone is, `s` their radius: a hop with every step; builders hammer away with a quicker one. */
export const liftOf = (p: Pick<PersonSpot, 'x' | 'work' | 'bob'>, s: number, time: number) => (p.work ? Math.abs(Math.sin(time * 9 + p.x)) * 0.45 * s : p.bob * 0.32 * s);

/** What people carry, each in front of or over whoever carries it; `r` and `time` as in drawPeople. */
export function drawLoads(ctx: CanvasRenderingContext2D, people: readonly PersonSpot[], r: number, time: number): void {
  const crates = new Path2D();
  // Logs carried, by wood: oak, fir, palm.
  const woods = [LOG_LOOK, FIR_LOOK, PALM_LOOK];
  const logs = woods.map(() => new Path2D());
  const logEnds = woods.map(() => new Path2D());
  const seeds = new Path2D();
  const sheaves = new Path2D();
  const bands = new Path2D();
  const blocks = [STONE, SANDSTONE, COAL, IRON_ORE].map((kind) => ({ kind, look: lookOf(kind), body: new Path2D(), top: new Path2D() }));
  // Saplings carried, by wood: oak, fir, palm.
  const saplings = [OAK_SAPLING, FIR_SAPLING, PALM_SAPLING].map(saplingShapes);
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
  const steaks = new Path2D();
  const steakFat = new Path2D();
  const bakedSteaks = new Path2D();
  const bakedFat = new Path2D();
  const bundles = [GRAIN_LOOK, STRAW_LOOK].map((look) => ({ look, body: new Path2D(), tie: new Path2D() }));
  const forged = [IRON, SWORD, SPEAR, BOW].map((kind) => ({ kind, look: lookOf(kind), body: new Path2D(), detail: new Path2D() }));
  for (const p of people) {
    const s = r * p.size;
    const y = p.y - liftOf(p, s, time);
    if (p.load === SEED) grains(seeds, p.x + 0.8 * s, y - 0.9 * s, 0.4, 9 * s);
    else if (p.load === WHEAT) {
      sheaf(sheaves, bands, p.x, y - 0.9 * s, 1, 0, 9 * s, 9 * s >= FINE_SHEAF);
    } else if (isBlock(p.load)) {
      // A block of stone (or sandstone, coal, iron ore) carried on the shoulder.
      const { body, top } = blocks.find((b) => b.kind === p.load)!;
      block(body, p.x + 0.3 * s, y - 0.95 * s, 0, 1.7 * s, 1.15 * s);
      block(top, p.x + 0.2 * s, y - 1.08 * s, 0, 1.0 * s, 0.5 * s);
    } else if (isWood(p.load)) {
      const k = p.load === FIR_LOG ? 1 : p.load === PALM_LOG ? 2 : 0;
      roundRect(logs[k], p.x - 1.1 * s, y - 1.15 * s, 2.3 * s, 0.62 * s, 0.31 * s);
      logEnds[k].moveTo(p.x + 1.15 * s, y - 0.84 * s);
      logEnds[k].arc(p.x + 0.89 * s, y - 0.84 * s, 0.24 * s, 0, Math.PI * 2);
    } else if (isSapling(p.load)) {
      // A sapling held up in front, its leaves on top.
      const k = p.load === FIR_SAPLING ? 1 : p.load === PALM_SAPLING ? 2 : 0;
      sapling(saplings[k], p.load, p.x + 0.55 * s, y - 1.0 * s, 0, -1, 9 * s);
    } else if (p.load === FLOUR) sack(sacks, sackTies, p.x + 0.4 * s, y - 1.0 * s, -0.3, 11 * s);
    else if (p.load === BREAD) loaf(loaves, loafCuts, p.x + 0.4 * s, y - 1.0 * s, 1, 0, 10 * s);
    else if (p.load === FISH) fish(fishes, fishTails, p.x + 0.4 * s, y - 1.0 * s, 1, 0.2, 10 * s);
    else if (p.load === BAKED_FISH) fish(bakedFishes, bakedTails, p.x + 0.4 * s, y - 1.0 * s, 1, 0.2, 10 * s);
    else if (p.load === POTATO) potato(potatoes, potatoEyes, p.x + 0.4 * s, y - 1.0 * s, 1, 0.1, 13 * s, false);
    else if (p.load === BAKED_POTATO) potato(bakedPotatoes, potatoSplits, p.x + 0.4 * s, y - 1.0 * s, 1, 0.1, 13 * s, true);
    else if (p.load === MEAT) steak(steaks, steakFat, p.x + 0.4 * s, y - 1.0 * s, 1, -0.2, 11 * s, false);
    else if (p.load === BAKED_MEAT) steak(bakedSteaks, bakedFat, p.x + 0.4 * s, y - 1.0 * s, 1, -0.2, 11 * s, true);
    else if (p.load === GRAIN) sack(bundles[0].body, bundles[0].tie, p.x + 0.4 * s, y - 1.0 * s, -0.3, 11 * s);
    else if (p.load === STRAW) bundle(bundles[1].body, bundles[1].tie, p.x + 0.1 * s, y - 1.0 * s, 1, -0.1, 11 * s);
    else if (FORGED_SHAPES[p.load]) {
      // Iron under the arm, a weapon with its point up.
      const { body, detail } = forged.find((f) => f.kind === p.load)!;
      if (p.load === IRON) ingot(body, detail, p.x + 0.3 * s, y - 0.95 * s, 1, 0, 8 * s);
      else FORGED_SHAPES[p.load](body, detail, p.x + 0.85 * s, y - 0.9 * s, 0.25, -0.97, 10 * s);
    } else if (p.load) crates.rect(p.x + 0.35 * s, y - 1.35 * s, 1.1 * s, 1.1 * s);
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
  fillSheaves(ctx, sheaves);
  ctx.fillStyle = WHEAT_LOOK.detail;
  ctx.fill(bands);
  for (const { look, body, top } of blocks) {
    ctx.strokeStyle = look.edge;
    ctx.fillStyle = look.fill;
    ctx.fill(body);
    ctx.stroke(body);
    ctx.fillStyle = look.detail;
    ctx.fill(top);
  }
  for (const shapes of saplings) fillSaplings(ctx, shapes);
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
    [steaks, steakFat, MEAT_LOOK],
    [bakedSteaks, bakedFat, BAKED_MEAT_LOOK],
  ] as const) {
    ctx.strokeStyle = look.edge;
    ctx.fillStyle = look.fill;
    ctx.fill(body);
    ctx.stroke(body);
    ctx.fillStyle = look.detail;
    ctx.fill(detail);
  }
  for (const { look, body, detail } of forged) {
    ctx.strokeStyle = look.edge;
    ctx.fillStyle = look.fill;
    ctx.fill(body);
    ctx.stroke(body);
    ctx.fillStyle = look.detail;
    ctx.fill(detail);
  }
  for (const { look, body, tie } of bundles) {
    ctx.strokeStyle = look.edge;
    ctx.fillStyle = look.detail;
    ctx.fill(tie);
    ctx.stroke(tie);
    ctx.fillStyle = look.fill;
    ctx.fill(body);
    ctx.stroke(body);
  }
}

/**
 * Each one's country, quietly: two short bands in its colours, one over the
 * other like its flag, a little above their head (and anything they carry),
 * half see-through and only once they are big enough on screen to make out.
 */
function drawFlags(ctx: CanvasRenderingContext2D, people: PersonSpot[], r: number, time: number): void {
  const alpha = ctx.globalAlpha;
  const marks = marksOn(ctx);
  for (const p of people) flagMarks(marks, p, r, time, alpha);
  ctx.globalAlpha = alpha;
}

/** Plain marks: rectangles and discs in a CSS colour, drawn by the plain canvas or by the graphics chip (see gpu-art.ts). */
export interface Marks {
  rect(x: number, y: number, w: number, h: number, color: string, alpha: number): void;
  disc(x: number, y: number, r: number, color: string, alpha: number): void;
}

/** Marks on the plain canvas. */
export const marksOn = (ctx: CanvasRenderingContext2D): Marks => ({
  rect(x, y, w, h, color, alpha) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  },
  disc(x, y, r, color, alpha) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  },
});

/** The flag over one of them (see drawFlags), faded by `alpha`. */
export function flagMarks(marks: Marks, p: PersonSpot, r: number, time: number, alpha: number): void {
  if (r < 3 || !p.flag) return;
  const s = r * p.size;
  const w = 1.1 * s;
  const h = Math.max(1, 0.2 * s);
  const x = p.x - w / 2;
  const y = p.y - liftOf(p, s, time) - 2.05 * s;
  const strong = alpha * Math.min(0.75, (r - 3) / 4);
  marks.rect(x, y, w, h, css(p.flag[0]), strong);
  marks.rect(x, y + h, w, h, css(p.flag[1]), strong);
}

/** From this size on (their radius, CSS pixels) people are big enough for a bar of health over them, and to be tapped on. */
export const HEALTH_BAR_FROM = 3;
/** Fewer hit points than this: a yellow bar, and a red one. */
const HEALTH_FAIR = 60;
const HEALTH_LOW = 30;

/**
 * The health of those not whole, `r` as in drawPeople: a thin bar over each,
 * just under their flag, as long as the health they have left (green, yellow
 * when hurt, red when near death). Where people are too small for that, only
 * a red dot over those near death.
 */
export function drawHealth(ctx: CanvasRenderingContext2D, people: PersonSpot[], r: number, scale: number, fade = 1): void {
  const marks = marksOn(ctx);
  for (const p of people) {
    healthMarks(marks, p, r, scale, fade);
    sleepMarks(marks, p, r, scale, fade);
  }
  ctx.globalAlpha = 1;
}

/** The "z" up and to the right of someone drowsy, and a smaller one above it when they sleep; nothing where people are too small. */
export function sleepMarks(marks: Marks, p: PersonSpot, r: number, scale: number, fade: number): void {
  if (!p.zs || r < HEALTH_BAR_FROM * scale) return;
  const alpha = fade * p.alpha;
  let x = p.x + 0.8 * r;
  let y = p.y - 0.7 * r;
  for (let k = 0; k < p.zs; k++) {
    const size = Math.max(5 * scale, r) * (k ? 0.7 : 1);
    const pen = Math.max(1.1 * scale, size * 0.2);
    // A dark one a little wider under the white, to be seen on any ground.
    for (const [edge, color] of [[0.6 * scale, '#1b2430'], [0, '#ffffff']] as const) {
      const bar = (bx: number, by: number, w: number, h: number) => marks.rect(bx - edge, by - edge, w + 2 * edge, h + 2 * edge, color, alpha);
      bar(x, y - size, size, pen);
      bar(x, y - pen, size, pen);
      const steps = 6;
      for (let j = 0; j < steps; j++) bar(x + ((size - pen) * (steps - 1 - j)) / (steps - 1), y - size + (size * j) / steps, pen, size / steps);
    }
    x += size * 1.2;
    y -= size * 1.25;
  }
}

/** The health of one of them, or of an animal (see drawHealth). */
export function healthMarks(marks: Marks, p: Pick<PersonSpot, 'x' | 'y' | 'size' | 'alpha' | 'health'>, r: number, scale: number, fade: number): void {
  const near = r >= HEALTH_BAR_FROM * scale;
  const hp = p.health === undefined ? HEALTH : shownHealth(p.health);
  if (hp >= HEALTH || (!near && hp >= HEALTH_LOW)) return;
  const s = r * p.size;
  // Still over them while they hop: a bar that jumps can't be read.
  const y = p.y - 1.4 * s;
  const alpha = fade * p.alpha;
  if (!near) {
    // A red dot with a thin white edge.
    marks.disc(p.x, y - scale, 1.95 * scale, '#ffffff', alpha);
    marks.disc(p.x, y - scale, 1.25 * scale, '#e5383b', alpha);
    return;
  }
  const h = Math.max(1.75 * scale, 0.26 * r);
  const w = Math.max(9 * scale, 2.2 * r);
  const edge = 0.5 * scale;
  marks.rect(p.x - w / 2 - edge, y - h / 2 - edge, w + 2 * edge, h + 2 * edge, 'rgba(24, 28, 34, 0.85)', alpha);
  marks.rect(p.x - w / 2, y - h / 2, (w * hp) / HEALTH, h, hp < HEALTH_LOW ? '#e5383b' : hp < HEALTH_FAIR ? '#f5c518' : '#43b649', alpha);
}

/** What is written over a person tapped on: a heading, and under it lines with points gained (or lost) and what for (null: something that gives and takes none). */
export interface PersonNote {
  title: string;
  lines: { points: number | null; text: string }[];
}

/** Points as they are written: +5, 0, −5. */
export const pointsText = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

/** How the one tapped on is, on a tag over them (under them where there is no room above), kept within the screen's `width` device pixels. */
export function drawPersonTag(ctx: CanvasRenderingContext2D, p: Pick<PersonSpot, 'x' | 'y' | 'size'>, r: number, scale: number, note: PersonNote, width: number): void {
  const pad = 10 * scale;
  const line = 17 * scale;
  const column = 30 * scale;
  const heading = `800 ${14 * scale}px Nunito, system-ui, sans-serif`;
  const body = `700 ${12.5 * scale}px Nunito, system-ui, sans-serif`;
  ctx.font = heading;
  let w = ctx.measureText(note.title).width;
  ctx.font = body;
  for (const { text } of note.lines) w = Math.max(w, column + ctx.measureText(text).width);
  w += 2 * pad;
  const h = 14 * scale + line * (note.lines.length + 1);
  // Up and to the left of them: the buttons of the cell they stand on are to the right (see placeBar in main.ts).
  const gap = Math.max(2.2 * r * p.size + 4 * scale, 24 * scale);
  const above = p.y - gap - h;
  const y = above >= 4 * scale ? above : p.y + gap;
  const x = Math.max(4 * scale, Math.min(width - w - 4 * scale, p.x + 14 * scale - w));
  const tag = new Path2D();
  roundRect(tag, x, y, w, h, 10 * scale);
  ctx.fillStyle = 'rgba(24, 28, 34, 0.92)';
  ctx.fill(tag);
  ctx.textBaseline = 'middle';
  let at = y + 7 * scale + line / 2;
  ctx.font = heading;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(note.title, x + pad, at);
  ctx.font = body;
  for (const { points, text } of note.lines) {
    at += line;
    ctx.fillStyle = points === null ? '#aab3bd' : points > 0 ? '#7fdc84' : points < 0 ? '#ff8f8f' : '#aab3bd';
    ctx.fillText(points === null ? 'z z' : pointsText(points), x + pad, at);
    ctx.fillStyle = points || points === null ? '#ffffff' : '#aab3bd';
    ctx.fillText(text, x + pad + column, at);
  }
  ctx.textBaseline = 'alphabetic';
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
    // Each oval starts a line of its own, else the path runs on from body to body.
    shadows.moveTo(x + 1.8 * r, y + 0.3 * r);
    shadows.ellipse(x + 0.05 * r, y + 0.3 * r, 1.75 * r, 0.75 * r, 0, 0, Math.PI * 2);
    figures.moveTo(x + 1.45 * r, y);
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

/** How a road cell joins what is round it (see roadJoins). */
export interface RoadJoins {
  /** Sides that lead on to road or the hall's square (bits: 1 north, 2 east, 4 south, 8 west). */
  sides: number;
  /** Corners with road or the square all round them, filled in whole (bits: 1 north-east, 2 south-east, 4 south-west, 8 north-west). */
  corners: number;
  /** Sides, as in `sides`, where the hall's square lies: the road runs on a little under it. */
  square: number;
}

/** A road cell on screen, and how it joins what is round it. */
export interface RoadSpot extends RoadJoins {
  x: number;
  y: number;
}

/** How far road runs on under the hall's square, in cells: past the square's rounded corners and the strip left round it. */
export const ROAD_UNDER = 0.25;

/**
 * How the road on a cell joins what is round it: `leads` tells whether a cell
 * so far east and south of it is road or the hall's square, `square` whether
 * it is the hall's square.
 */
export function roadJoins(leads: (dx: number, dy: number) => boolean, square: (dx: number, dy: number) => boolean): RoadJoins {
  const n = leads(0, -1);
  const e = leads(1, 0);
  const s = leads(0, 1);
  const w = leads(-1, 0);
  return {
    sides: (n ? 1 : 0) | (e ? 2 : 0) | (s ? 4 : 0) | (w ? 8 : 0),
    corners: (n && e && leads(1, -1) ? 1 : 0) | (s && e && leads(1, 1) ? 2 : 0) | (s && w && leads(-1, 1) ? 4 : 0) | (n && w && leads(-1, -1) ? 8 : 0),
    square: (square(0, -1) ? 1 : 0) | (square(1, 0) ? 2 : 0) | (square(0, 1) ? 4 : 0) | (square(-1, 0) ? 8 : 0),
  };
}

/**
 * The shape of road over some cells, `width` across: a middle per cell, an arm
 * to every side that leads on, and the corners with road or the hall's square
 * all round them, so that road lies against the square, and wide road is
 * whole, with no ground showing between.
 */
function roadShape(cells: RoadSpot[], cell: number, width: number, rounded: boolean): Path2D {
  const path = new Path2D();
  const h = width / 2;
  const under = ROAD_UNDER * cell;
  for (const { x, y, sides, corners, square } of cells) {
    const mx = x + cell / 2;
    const my = y + cell / 2;
    if (rounded && !sides) {
      roundRect(path, mx - h, my - h, width, width, h * 0.6);
      continue;
    }
    // Where the arms end: the cell's sides, or a little under the square.
    const north = y - (square & 1 ? under : 0);
    const east = x + cell + (square & 2 ? under : 0);
    const south = y + cell + (square & 4 ? under : 0);
    const west = x - (square & 8 ? under : 0);
    path.rect(mx - h, my - h, width, width);
    if (sides & 1) path.rect(mx - h, north, width, my - north);
    if (sides & 2) path.rect(mx, my - h, east - mx, width);
    if (sides & 4) path.rect(mx - h, my, width, south - my);
    if (sides & 8) path.rect(west, my - h, mx - west, width);
    if (corners & 1) path.rect(mx, north, east - mx, my - north);
    if (corners & 2) path.rect(mx, my, east - mx, south - my);
    if (corners & 4) path.rect(west, my, mx - west, south - my);
    if (corners & 8) path.rect(west, north, mx - west, my - north);
  }
  return path;
}

/**
 * Roads: built road, and planned road waiting for the builders, drawn as a
 * see-through plan (the road's shape barely tinted, a dashed line along its
 * middle) that fills in as it is laid (`progress`).
 * Each cell draws a middle and an arm to every side that leads on, so roads
 * join up as they are laid (see roadShape). Built road shows `alpha` strong.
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
