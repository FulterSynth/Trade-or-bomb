import { REACH_CELLS } from './gather';
import { SAPLINGS, WOODS } from './items';
import { BROADLEAF, FIR, hash, PALM, SNOWY_FIR, type TreeKind } from './trees';
import { ZONE_CELLS } from './zones';

// Trees planted by the foresters of a sawmill (see Town.sawWork): a sapling of
// oak, fir or palm is planted on open ground in the sawmill's reach, grows
// for GROW_TREE and is then felled for a log of its wood, and gives two
// saplings: one of the same wood is planted in its place, the other lies by
// it for the foresters, while there is open ground for it. Saplings are
// taken from the wild trees round the town: a tree gives three, of its own
// kind, and each takes a third of its crown with it (a random third, drawn
// so); with its crown gone the bare trunk stands on, to be felled for its log
// like any other tree. The trees of a cell give theirs one after another,
// from the first (they are felled from the last).
//
// Stored per hall (grove/<uid>/<hall key>): `t` one character per cell of the
// hall's square, '0' nothing planted, otherwise ((wood - 1) * 10 + stage + 1)
// in base 36 ('1'-'9', 'a'-'u'), with wood 1 oak, 2 fir, 3 palm and stage
// 0-8 growing (ninths of the way), 9 grown; `s` one base-36 digit ('0'-'c')
// per cell of the hall's reach (see gather.ts): how many saplings were taken
// from the wild trees there, never fewer: thirds of their crowns cut off,
// three a tree from the first on.

/** Seconds a planted tree takes to grow. */
export const GROW_TREE = 3 * 3600;
/** Seconds to plant a sapling. */
export const PLANT_TREE = 60;
/** Seconds to dig a sapling up under a wild tree. */
export const DIG_SAPLING = 30;
/** The stage of a grown tree. */
export const GROWN = 9;

/** What the foresters planted round a hall: per cell of its square, the wood (0 nothing, 1 oak, 2 fir, 3 palm) and how far it has grown (0-1, 1 grown). */
export interface Grove {
  wood: Uint8Array;
  growth: Float32Array;
}

export const noGrove = (): Grove => ({ wood: new Uint8Array(ZONE_CELLS), growth: new Float32Array(ZONE_CELLS) });
export const copyGrove = (g: Grove): Grove => ({ wood: g.wood.slice(), growth: g.growth.slice() });

/** The stage shown and stored for how far a tree has grown. */
export const stageOf = (growth: number) => (growth >= 1 ? GROWN : Math.max(0, Math.min(GROWN - 1, Math.floor(growth * GROWN))));

export function encodeGrove(g: Grove): string {
  let out = '';
  for (let i = 0; i < ZONE_CELLS; i++) {
    const w = g.wood[i];
    out += w ? ((w - 1) * 10 + stageOf(g.growth[i]) + 1).toString(36) : '0';
  }
  return out;
}

/** What was planted from its stored form; null when it is not one. */
export function decodeGrove(text: unknown): Grove | null {
  if (typeof text !== 'string' || text.length !== ZONE_CELLS) return null;
  const g = noGrove();
  for (let i = 0; i < ZONE_CELLS; i++) {
    const c = text.charCodeAt(i);
    if (c === 48) continue;
    const v = c >= 49 && c <= 57 ? c - 48 : c >= 97 && c <= 117 ? c - 87 : -1;
    if (v < 1) return null;
    g.wood[i] = Math.floor((v - 1) / 10) + 1;
    const stage = (v - 1) % 10;
    g.growth[i] = stage >= GROWN ? 1 : stage / GROWN;
  }
  return g;
}

/** Whether anything is planted. */
export const planted = (g: Grove) => g.wood.some((w) => w > 0);

/** Saplings a wild tree gives, a third of its crown each. */
export const THIRDS = 3;
/** Most saplings taken on a cell: three from each of its (up to four) trees. */
export const MAX_CUT = 12;
/** Most saplings taken on a cell while the server keeps a digit 0-4 a cell (rules without features/saplings). */
export const OLD_MAX_CUT = 4;

/** Saplings taken on each cell of a hall's reach, from the stored form (as long as the hall's square, or its whole reach); null when it is not one. */
export function decodeDug(text: unknown): Uint8Array | null {
  if (typeof text !== 'string' || (text.length !== ZONE_CELLS && text.length !== REACH_CELLS) || !/^[0-9a-c]+$/.test(text)) return null;
  const out = new Uint8Array(REACH_CELLS);
  for (let i = 0; i < text.length; i++) out[i] = parseInt(text[i], 36);
  return out;
}

/** The stored form of saplings taken: the hall's square, and its cells past the border only when any was taken there. */
export function encodeDug(dug: Uint8Array): string {
  let n = ZONE_CELLS;
  for (let i = ZONE_CELLS; i < REACH_CELLS; i++) if (dug[i]) n = REACH_CELLS;
  let out = '';
  for (let i = 0; i < n; i++) out += Math.min(MAX_CUT, dug[i] ?? 0).toString(36);
  return out;
}

/** Saplings still to take on a cell where `standing` wild trees stand and `cut` saplings were taken: three a tree (no more than `cap` on the cell in all). */
export const saplingsLeft = (standing: number, cut: number, cap = MAX_CUT) => Math.max(0, Math.min(THIRDS * standing, cap) - cut);

/** Which tree of a cell (0 the first) the next sapling is taken from, `cut` taken there so far. */
export const cutTree = (cut: number) => Math.floor(cut / THIRDS);

/** How many thirds of its crown tree `k` of a cell (of `standing`) lost, `cut` saplings taken there. */
export const thirdsCut = (cut: number, k: number, standing: number) => (k < standing ? Math.max(0, Math.min(THIRDS, cut - THIRDS * k)) : 0);

/** Which thirds of tree `k`'s crown on a cell are cut off once `thirds` are (bit j: the third from its turn + j·120°): a random third first, the same for everyone. */
export function cutMask(col: number, row: number, k: number, thirds: number): number {
  if (thirds <= 0) return 0;
  if (thirds >= THIRDS) return 7;
  const h = hash(col, row, 503 + k);
  const first = h % 3;
  if (thirds === 1) return 1 << first;
  const second = (first + 1 + ((h >>> 8) & 1)) % 3;
  return (1 << first) | (1 << second);
}

/** The sapling and the log of a wood (1 oak, 2 fir, 3 palm). */
export const saplingOf = (wood: number) => SAPLINGS[wood - 1] ?? 0;
export const logOf = (wood: number) => WOODS[wood - 1] ?? 0;

/** How a planted tree of a wood looks: like the wild trees of that wood (a fir under snow in the tundra). */
export const treeOfWood = (wood: number, snowy: boolean): TreeKind => (wood === 2 ? (snowy ? SNOWY_FIR : FIR) : wood === 3 ? PALM : BROADLEAF);

/** How big a planted tree is drawn, as a share of a grown one. */
export const sizeOf = (growth: number) => 0.3 + 0.7 * Math.min(1, growth);
