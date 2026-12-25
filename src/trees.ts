import { CELL_DEG, CODES, GRID_COLS, HEIGHT_LEVELS } from './config';
import { FIR_LOG, LOG, PALM_LOG } from './items';

// Trees: a cell of land holds up to four of them, the same for everyone. They
// are worked out from where the cell is, nothing is stored: woods where woods
// grow on Earth (thick in the taiga and the rain forests, thin in the steppe
// and the savanna), broadleaf trees in warmer lands and firs further north
// and up the mountains, snowy firs in the tundra, and a palm here and there in
// the desert, thick along the Nile. Within a country the trees on a cell go
// when something is built there, around the town hall, and when the
// sawmill's workers fell them (how many were felled is stored per hall).

export const MAX_TREES = 4;
/** What grows: broadleaf trees, firs, palms and firs under snow. */
export const BROADLEAF = 0;
export const FIR = 1;
export const PALM = 2;
export const SNOWY_FIR = 3;
export type TreeKind = 0 | 1 | 2 | 3;

/** A tree on a cell: its middle (0–1 across the cell), crown radius (cells), kind, shade (0–2) and turn (radians). */
export interface Tree {
  x: number;
  y: number;
  r: number;
  kind: TreeKind;
  shade: number;
  turn: number;
}

/** Around the town hall the land is cleared: this many cells from its middle cell, each way. */
export const CLEARING = 2;

/** A well-mixed number from three, the same every time (for what grows where). */
export function hash(a: number, b: number, c: number): number {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul((c + 0x3c6ef372) | 0, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return (h ^ (h >>> 15)) >>> 0;
}
export const unit = (h: number) => h / 4294967296;
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const smooth = (t: number) => {
  const k = clamp01(t);
  return k * k * (3 - 2 * k);
};

/** The lattice's values last used round a place, by seed (see noise). */
const corners: { x0: number; y0: number; a: number; b: number; c: number; d: number }[] = [];

/** Smooth random values on a lattice (value noise), 0–1. */
export function noise(x: number, y: number, seed: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  // The corners round the cell looked at before serve its neighbours too: land is gone over cell by cell.
  const at = (corners[seed] ??= { x0: NaN, y0: NaN, a: 0, b: 0, c: 0, d: 0 });
  if (at.x0 !== x0 || at.y0 !== y0) {
    at.x0 = x0;
    at.y0 = y0;
    at.a = unit(hash(x0, y0, seed));
    at.b = unit(hash(x0 + 1, y0, seed));
    at.c = unit(hash(x0, y0 + 1, seed));
    at.d = unit(hash(x0 + 1, y0 + 1, seed));
  }
  const { a, b, c, d } = at;
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

/**
 * Where woods stand: a smooth field over the map, low in the middle of a
 * wood and high in the open. A share s of the land under it is woodland.
 */
function patch(col: number, row: number): number {
  const n = 0.62 * noise(col / 46, row / 46, 11) + 0.38 * noise(col / 10, row / 10, 23);
  // Spread out evenly over 0–1, so a share means about that much of the land.
  return smooth((n - 0.2) / 0.6);
}

/** [south, north, west, east, share of the land under trees]: rough woodland of the Earth's grasslands; later boxes win. */
const REGIONS: [number, number, number, number, number][] = [
  // North America
  [47, 64, -170, -52, 0.7],
  [42, 60, -136, -120, 0.85],
  [32, 49, -124, -104, 0.35],
  [30, 52, -106, -95, 0.07],
  [29, 47, -95, -67, 0.55],
  [25, 31, -100, -80, 0.4],
  [14, 25, -110, -86, 0.33],
  [7, 18, -92, -77, 0.65],
  // South America
  [-17, 8, -80, -45, 0.92],
  [-24, -5, -60, -40, 0.35],
  [-30, -12, -50, -35, 0.5],
  [-40, -27, -66, -55, 0.06],
  [-56, -38, -76, -70, 0.55],
  [-50, -38, -70, -62, 0.05],
  // Europe
  [43, 56, -10, 30, 0.33],
  [56, 71, 5, 32, 0.68],
  [56, 66, 30, 60, 0.65],
  [44, 52, 28, 55, 0.1],
  [36, 44, -10, 30, 0.28],
  // Asia
  [50, 68, 60, 180, 0.7],
  [42, 53, 50, 88, 0.05],
  [42, 52, 88, 120, 0.06],
  [40, 53, 120, 141, 0.55],
  [30, 46, 125, 146, 0.68],
  [20, 33, 100, 122, 0.45],
  [8, 30, 68, 90, 0.18],
  [-11, 24, 92, 156, 0.78],
  [24, 40, 44, 70, 0.05],
  // Africa
  [-6, 6, 8, 31, 0.9],
  [4, 9, -13, 10, 0.55],
  [5, 15, -18, 40, 0.2],
  [-19, -5, 12, 41, 0.28],
  [-35, -19, 12, 33, 0.08],
  [-26, -12, 43, 51, 0.35],
  [-5, 15, 33, 52, 0.15],
  // Oceania
  [-39, -15, 144, 154, 0.45],
  [-36, -11, 113, 144, 0.07],
  [-47, -34, 166, 179, 0.5],
];
/** Palms in the desert: thick by the Nile and the rivers of Mesopotamia, rare elsewhere. */
const OASES: [number, number, number, number, number][] = [
  [24, 30.4, 30.9, 33, 0.25],
  [29.5, 37, 40, 48.5, 0.12],
];

/** How far inside a box a point is: 0 at its edge, 1 from `margin` degrees in. */
function inside(lat: number, lon: number, [s, n, w, e]: [number, number, number, number, number], margin: number): number {
  return Math.min(smooth((lat - s) / margin), smooth((n - lat) / margin), smooth((lon - w) / margin), smooth((e - lon) / margin));
}

function shareOf(lat: number, lon: number, boxes: [number, number, number, number, number][], base: number, margin: number): number {
  let v = base;
  for (const box of boxes) {
    const k = inside(lat, lon, box, margin);
    if (k > 0) v += (box[4] - v) * k;
  }
  return v;
}

/** The grassland share by climate belt, before the regions above. */
function greenBase(lat: number): number {
  const a = Math.abs(lat);
  return a < 10 ? 0.6 : a < 23 ? 0.35 : a < 35 ? 0.25 : a < 50 ? 0.35 : a < 66 ? 0.6 : 0.3;
}

/** Woodland share of grassland, per degree of latitude and longitude, worked out once when first needed. */
let greenRaster: Float32Array | null = null;
function greenShare(lat: number, lon: number): number {
  if (!greenRaster) {
    greenRaster = new Float32Array(181 * 361);
    for (let y = 0; y <= 180; y++) {
      for (let x = 0; x <= 360; x++) greenRaster[y * 361 + x] = shareOf(90 - y, x - 180, REGIONS, greenBase(90 - y), 3);
    }
  }
  const fy = Math.min(180, Math.max(0, 90 - lat));
  const fx = Math.min(360, Math.max(0, lon + 180));
  const y0 = Math.min(179, Math.floor(fy));
  const x0 = Math.min(359, Math.floor(fx));
  const ty = fy - y0;
  const tx = fx - x0;
  const r = greenRaster;
  const i = y0 * 361 + x0;
  const top = r[i] + (r[i + 1] - r[i]) * tx;
  const bottom = r[i + 361] + (r[i + 362] - r[i + 361]) * tx;
  return top + (bottom - top) * ty;
}

export const latOf = (row: number) => 90 - (row + 0.5) * CELL_DEG;
const lonOf = (col: number) => (col + 0.5) * CELL_DEG - 180;

/** What part of the land around a cell is woodland (0–1), by its biome, height and place on Earth. */
export function woodShare(col: number, row: number, byte: number): number {
  const code = byte % CODES;
  if (code === 0) return 0;
  const lat = latOf(row);
  const lon = lonOf(col);
  const level = Math.floor(byte / CODES) / HEIGHT_LEVELS;
  switch (code) {
    case 1:
      return greenShare(lat, lon);
    case 2:
      return shareOf(lat, lon, OASES, 0.012, 0.5);
    case 3: {
      // Snowy firs at the edge of the tundra, thinning out to none further north; none in Greenland or the far south.
      if (lat < 0) return 0;
      if (lat > 59 && lon > -74 && lon < -11) return 0.02;
      if (lat < 45) return 0.06; // high plateaus
      return 0.4 * (1 - smooth((lat - 67) / 8));
    }
    case 4:
      // Mountain woods up to the tree line.
      return 0.45 * (1 - smooth((level - 0.3) / 0.25));
    case 6:
      return 0.04 * (1 - smooth((level - 0.2) / 0.2));
    default:
      return 0;
  }
}

/** How many trees stand on a cell of the open map (0–MAX_TREES). */
export function treeCount(col: number, row: number, byte: number): number {
  const share = woodShare(col, row, byte);
  if (share <= 0) return 0;
  const p = patch(col, row);
  const h = unit(hash(col, row, 7));
  if (p < share) {
    // In a wood: thin at its edge, thicker the deeper in, never quite the same from cell to cell.
    const depth = Math.min(1, (share - p) / 0.2);
    return Math.min(MAX_TREES, 1 + Math.floor(depth * 2.2 + h * 1.4));
  }
  // Out in the open: a lone tree now and then.
  const lone = byte % CODES === 2 ? 0.0015 : 0.006 + 0.05 * share;
  return h < lone ? 1 : 0;
}

/**
 * How much of the ground trees cover around a cell (0–1), for the map seen
 * from far away: about what treeCount / MAX_TREES gives on average there.
 */
export function woodCover(col: number, row: number, byte: number): number {
  const share = woodShare(col, row, byte);
  return share <= 0 ? 0 : share * (0.45 + 0.35 * Math.min(1, share / 0.4));
}

/** The kind of tree a cell grows, before chance picks among firs and broadleaf trees. */
function kindOf(row: number, byte: number, roll: number): TreeKind {
  const code = byte % CODES;
  if (code === 2) return PALM;
  if (code === 3 || code === 6) return SNOWY_FIR;
  const lat = latOf(row);
  if (code === 4) return Math.abs(lat) < 23 || roll > 0.85 ? BROADLEAF : FIR;
  // Firs take over from about 48° north; a few in the cool south too.
  const firs = lat > 0 ? smooth((lat - 46) / 14) * 0.92 : smooth((-lat - 38) / 10) * 0.3;
  return roll < firs ? FIR : BROADLEAF;
}

/** The kind of the k-th tree (from 0) a cell grows; `byte` may be the land's code alone. */
export const treeKindOf = (col: number, row: number, byte: number, k: number): TreeKind => kindOf(row, byte, unit(hash(col, row, 101 + k)));

/** The log a tree gives: oak from broadleaf trees, fir from firs (snowy or not), palm from palms. */
export const woodOfTree = (kind: TreeKind) => (kind === FIR || kind === SNOWY_FIR ? FIR_LOG : kind === PALM ? PALM_LOG : LOG);

/** Where up to four trees stand on a cell: spread out, then nudged. */
const LAYOUTS: [number, number][][] = [
  [],
  [[0.5, 0.5]],
  [
    [0.3, 0.33],
    [0.7, 0.67],
  ],
  [
    [0.28, 0.32],
    [0.72, 0.38],
    [0.47, 0.75],
  ],
  [
    [0.27, 0.27],
    [0.73, 0.29],
    [0.29, 0.73],
    [0.71, 0.71],
  ],
];
/** How big a tree's crown is (its radius, in cells), smallest and biggest, by kind. */
export const SIZES: Record<TreeKind, [number, number]> = {
  [BROADLEAF]: [0.26, 0.34],
  [FIR]: [0.23, 0.29],
  [PALM]: [0.25, 0.32],
  [SNOWY_FIR]: [0.21, 0.27],
};

/**
 * The trees on a cell that grows `grown` of them (treeCount), `count` of
 * them standing (fewer once some were felled: the last ones go first),
 * written into `out` from index 0. Returns how many.
 */
export function treesOn(col: number, row: number, byte: number, grown: number, count: number, out: Tree[]): number {
  const n = Math.max(0, Math.min(grown, count));
  if (!n) return 0;
  const all = grown;
  const layout = LAYOUTS[all];
  const flip = hash(col, row, 31) & 3;
  for (let k = 0; k < n; k++) {
    let [x, y] = layout[Math.min(k, layout.length - 1)];
    // Mirror the pattern now and then, so neighbouring cells do not repeat.
    if (flip & 1) x = 1 - x;
    if (flip & 2) y = 1 - y;
    const kind = treeKindOf(col, row, byte, k);
    const [lo, hi] = SIZES[kind];
    const lone = all === 1 ? 1.15 : 1;
    const tree = out[k] ?? (out[k] = { x: 0, y: 0, r: 0, kind: BROADLEAF, shade: 0, turn: 0 });
    const h = hash(col, row, 211 + k);
    tree.x = x + ((h & 1023) / 1023 - 0.5) * 0.18;
    tree.y = y + (((h >>> 10) & 1023) / 1023 - 0.5) * 0.18;
    tree.r = (lo + ((hi - lo) * ((h >>> 20) & 255)) / 255) * lone;
    tree.kind = kind;
    tree.shade = (h >>> 28) % 3;
    tree.turn = unit(hash(col, row, 307 + k)) * Math.PI * 2;
  }
  return n;
}

/**
 * Trees left standing on a cell of a country, at (dc, dr) from its hall's
 * middle cell: none where something was built (`keeps` false, see
 * treeMask) or in the clearing round the hall, and fewer where some were
 * felled.
 */
export function standing(grown: number, dc: number, dr: number, keeps: boolean, felled: number): number {
  if (!keeps || (Math.abs(dc) <= CLEARING && Math.abs(dr) <= CLEARING)) return 0;
  return Math.max(0, grown - felled);
}

/**
 * Wild wheat: patches of it on open grassland (among a lone tree at most),
 * the same for everyone, where seed for the fields is gathered. `grown` is
 * the cell's treeCount.
 */
export function wildWheat(col: number, row: number, byte: number, grown: number): boolean {
  if (byte % CODES !== 1 || grown > 1) return false;
  const lat = latOf(row);
  if (lat > 62 || lat < -50) return false;
  const n = 0.7 * noise(col / 6, row / 6, 41) + 0.3 * noise(col / 2.5, row / 2.5, 43);
  return n > 0.73 && unit(hash(col, row, 59)) < 0.8;
}

/**
 * Where wild potatoes grow on Earth: the Americas only, where their wild
 * kin live: the dry uplands of the south-west of the United States and
 * Mexico, the highlands of Central America, the Andes from Venezuela to
 * Bolivia, and the south of the continent (Chile, Argentina, Uruguay,
 * Paraguay, the south of Brazil). Boxes of latitude and longitude, rough.
 */
const POTATO_LANDS: readonly [number, number, number, number][] = [
  // lat from, lat to, lon from, lon to
  [14, 38, -114, -97],
  [7, 19, -93, -77],
  [-24, 11, -81, -64],
  [-46, -24, -75, -50],
];
/** Whether a cell lies where wild potatoes grow on Earth (see POTATO_LANDS). */
export function potatoLand(col: number, row: number): boolean {
  const lat = latOf(row);
  const lon = lonOf(col);
  return POTATO_LANDS.some(([a, b, c, d]) => lat >= a && lat <= b && lon >= c && lon <= d);
}

/**
 * Wild potatoes: on a cell where wild plants grow (see wildWheat) in the
 * lands where they grow wild (see potatoLand), about half the patches are
 * potatoes in place of wheat, whole patches at a time. Each plant gives one
 * potato and is gone once dug, as a tuft of wheat gives a seed: they are
 * counted the same way (see wildSeeds, wildLeft), and gathered with the
 * same mark.
 */
export function wildPotato(col: number, row: number): boolean {
  return potatoLand(col, row) && noise(col / 9, row / 9, 97) > 0.5;
}

/**
 * Tufts of wild wheat on a cell where it grows (see wildWheat), each giving
 * one seed and gone once gathered: as many as are drawn (wheatTufts), and no
 * more than 4 with the cell's lone tree, since the felled count of a cell
 * (see gather.ts encodeFelled) holds both: its trees first, then its tufts.
 */
export function wildSeeds(col: number, row: number, grown: number): number {
  return Math.max(0, Math.min(wheatTufts(col, row).length, 4 - grown));
}

/** Tufts of wild wheat left on a cell that grows `seeds` of them and `grown` trees, `felled` things (trees, then tufts) taken from it. */
export function wildLeft(seeds: number, grown: number, felled: number): number {
  return Math.max(0, seeds - Math.max(0, felled - grown));
}

/** Where tufts of wild wheat stand on a cell (0–1 across it), the same every time: 3 to 4 of them, apart from each other. */
export function wheatTufts(col: number, row: number): [number, number][] {
  const n = 3 + (hash(col, row, 83) % 2);
  const out: [number, number][] = [];
  for (let k = 0; out.length < n && k < 12; k++) {
    const u = 0.16 + 0.68 * unit(hash(col, row, 90 + k));
    const v = 0.16 + 0.68 * unit(hash(row, col, 110 + k));
    if (out.every(([a, b]) => (a - u) ** 2 + (b - v) ** 2 > 0.06)) out.push([u, v]);
  }
  return out;
}

/** Soil that is a little better or worse from place to place (-1 to 1), in patches a few cells across. */
export function soil(col: number, row: number): number {
  return 2 * (0.65 * noise(col / 5, row / 5, 67) + 0.35 * unit(hash(col, row, 71))) - 1;
}

/** Columns wrap around the world. */
export const wrapCol = (col: number) => ((col % GRID_COLS) + GRID_COLS) % GRID_COLS;
