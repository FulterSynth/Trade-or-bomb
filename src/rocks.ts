import { CODES } from './config';
import { SANDSTONE, STONE } from './items';
import { CLEARING, hash, noise, type Tree, treesOn, unit, wildWheat } from './trees';

// Stone: boulders lying about on a cell, the same for everyone, worked out
// from where the cell is like the trees; nothing is stored but how many of
// them a country has mined. Mountains are strewn with them; on flat land they
// lie in rocky patches here and there, more of them in the desert and the
// tundra than on grassland, never among wild wheat or in a thick wood. Each
// boulder gives one stone and is gone once mined, for everyone. Within a
// country they go where it marks anything but road or homes, as wild wheat does (builders
// of those mine the ones in their way first, see openGround), and from the cleared ground round its town hall.
//
// In the desert (flat or mountain) most boulders are sandstone, yellowish,
// and give sandstone; now and then one is ordinary grey stone. Which is
// which is worked out per boulder, the same for everyone.

/** Most boulders a cell holds (the database keeps up to 9 mined a cell). */
export const MAX_ROCKS = 4;

/** Where boulders lie on flat land: the patch field (see outcrop) above this, by biome code (grass, desert, tundra). */
const OUTCROP: Record<number, number> = { 1: 0.765, 2: 0.74, 3: 0.75 };

/** The patch field boulders lie in on flat land: high in a rocky patch, low elsewhere (0–1). */
function outcrop(col: number, row: number): number {
  return 0.6 * noise(col / 6, row / 6, 151) + 0.4 * noise(col / 2.2, row / 2.2, 157);
}

/**
 * How many boulders lie on a cell of the open map (0 to MAX_ROCKS): `byte`
 * is its land, `grown` its trees (treeCount). Mountains have one to three
 * big ones, fewer among trees; flat land one to four in rocky patches, more
 * the further in, and none in a thick wood or among wild wheat.
 */
export function rockCount(col: number, row: number, byte: number, grown: number): number {
  const code = byte % CODES;
  if (code === 0) return 0;
  const h = unit(hash(col, row, 131));
  if (code >= 4) return Math.max(1, 1 + Math.floor(h * 3) - Math.floor(grown / 2));
  if (grown >= 3) return 0;
  const edge = OUTCROP[code] ?? 1;
  const n = outcrop(col, row);
  if (n < edge || wildWheat(col, row, byte, grown)) return 0;
  const k = Math.min(MAX_ROCKS, 1 + Math.floor(((n - edge) / 0.06) * 1.2 + h * 1.6));
  return Math.max(1, k - (grown > 1 ? 1 : 0));
}

/**
 * Boulders left on a cell of a country, at (dc, dr) from its hall's middle
 * cell: none where it marked anything but road to lay or plots for homes (`zoned`, see openGround) or on the cleared ground
 * round the hall, and fewer once some were mined.
 */
export function rocksLeft(rocks: number, dc: number, dr: number, zoned: boolean, mined: number): number {
  if (zoned || (Math.abs(dc) <= CLEARING && Math.abs(dr) <= CLEARING)) return 0;
  return Math.max(0, rocks - mined);
}

/** Share of the desert's boulders that are sandstone: nearly all; ordinary stone is rare there (about 1 in 33). */
export const SAND_SHARE = 0.97;

/** Whether the k-th boulder (from 0) of a cell with land `code` (see CODES) is sandstone: most in the desert, none elsewhere. */
export function rockIsSand(col: number, row: number, code: number, k: number): boolean {
  return (code === 2 || code === 5) && unit(hash(col, row, 233 + k)) < SAND_SHARE;
}

/** The stone the k-th boulder of a cell gives: sandstone or ordinary stone. */
export const stoneOf = (col: number, row: number, code: number, k: number) => (rockIsSand(col, row, code, k) ? SANDSTONE : STONE);

/** Bits of the boulders of a cell that are sandstone (bit k: the k-th boulder, see rockIsSand). */
export function sandMask(col: number, row: number, code: number, rocks: number): number {
  let m = 0;
  for (let k = 0; k < rocks; k++) if (rockIsSand(col, row, code, k)) m |= 1 << k;
  return m;
}

/** A boulder on a cell: its middle (0–1 across the cell), its size (cells from its middle to its rim), turn (radians), and how far out each corner of its outline is (shares of its size). */
export interface Rock {
  x: number;
  y: number;
  r: number;
  turn: number;
  corners: number[];
  /** Sandstone (yellowish) rather than ordinary grey stone. */
  sand: boolean;
}

/** Corners of a boulder's outline. */
export const ROCK_CORNERS = 7;

/** Places a boulder may lie on a cell (0–1 across it), tried in turn. */
const SPOTS: [number, number][] = [
  [0.5, 0.5],
  [0.26, 0.3],
  [0.74, 0.7],
  [0.72, 0.28],
  [0.28, 0.72],
  [0.5, 0.18],
  [0.5, 0.84],
  [0.16, 0.5],
  [0.84, 0.5],
];
const grownTrees: Tree[] = [];

/**
 * The boulders on a cell that has `rocks` of them, `count` still lying there
 * (once mined, the last go first), written into `out` from index 0: spread
 * over the cell and clear of where its `grown` trees stand (or stood) where
 * there is room, bigger on mountains. Returns how many.
 */
export function rocksOn(col: number, row: number, byte: number, rocks: number, grown: number, count: number, out: Rock[]): number {
  const all = Math.max(0, Math.min(MAX_ROCKS, rocks));
  const n = Math.max(0, Math.min(all, count));
  if (!n) return 0;
  const trees = treesOn(col, row, byte, grown, grown, grownTrees);
  const flip = hash(col, row, 167) & 3;
  const turn = hash(col, row, 171) % SPOTS.length;
  // Places clear of the trees first, then (on a crowded cell) the rest.
  const clear: number[] = [];
  const crowded: number[] = [];
  for (let s = 0; s < SPOTS.length; s++) {
    const [x, y] = spotOf(col, row, s, flip, turn);
    let free = true;
    for (let t = 0; t < trees && free; t++) free = (grownTrees[t].x - x) ** 2 + (grownTrees[t].y - y) ** 2 >= 0.06;
    (free ? clear : crowded).push(s);
  }
  const order = [...clear, ...crowded];
  const mountain = byte % CODES >= 4;
  for (let k = 0; k < n; k++) {
    const s = order[k];
    const [x, y] = spotOf(col, row, s, flip, turn);
    const rock = out[k] ?? (out[k] = { x: 0, y: 0, r: 0, turn: 0, corners: new Array<number>(ROCK_CORNERS).fill(1), sand: false });
    rock.x = x;
    rock.y = y;
    const size = (hash(col, row, 197 + s) & 255) / 255;
    rock.r = mountain ? 0.13 + 0.07 * size : 0.085 + 0.05 * size;
    rock.turn = unit(hash(col, row, 191 + s)) * Math.PI * 2;
    rock.sand = rockIsSand(col, row, byte % CODES, k);
    for (let c = 0; c < ROCK_CORNERS; c++) rock.corners[c] = 0.72 + 0.28 * unit(hash(col, row, 211 + s * ROCK_CORNERS + c));
  }
  return n;
}

/** The s-th place a boulder may lie on a cell, mirrored and nudged a little for the cell. */
function spotOf(col: number, row: number, s: number, flip: number, turn: number): [number, number] {
  let [x, y] = SPOTS[(s + turn) % SPOTS.length];
  if (flip & 1) x = 1 - x;
  if (flip & 2) y = 1 - y;
  const h = hash(col, row, 181 + s);
  return [x + ((h & 1023) / 1023 - 0.5) * 0.12, y + (((h >>> 10) & 1023) / 1023 - 0.5) * 0.12];
}
