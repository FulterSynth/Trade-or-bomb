import { REACH_CELLS } from './gather';
import { SAPLINGS, WOODS } from './items';
import { BROADLEAF, FIR, PALM, SNOWY_FIR, type TreeKind } from './trees';
import { ZONE_CELLS } from './zones';

// Trees planted by the foresters of a sawmill (see Town.sawWork): a sapling of
// oak, fir or palm is planted on open ground in the sawmill's reach, grows
// for GROW_TREE and is then felled for a log of its wood, and gives its
// sapling back: one of the same wood is planted in its place. Saplings are
// dug in the wild woods round the town, without felling them: every wild
// tree gives one, of its own kind, while it stands.
//
// Stored per hall (grove/<uid>/<hall key>): `t` one character per cell of the
// hall's square, '0' nothing planted, otherwise ((wood - 1) * 10 + stage + 1)
// in base 36 ('1'-'9', 'a'-'u'), with wood 1 oak, 2 fir, 3 palm and stage
// 0-8 growing (ninths of the way), 9 grown; `s` one digit per cell of the
// hall's reach (see gather.ts): how many saplings were dug from the wild
// trees there, never fewer.

/** Seconds a planted tree takes to grow. */
export const GROW_TREE = 60 * 60;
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

/** Saplings dug by the stumps per cell of a hall's reach, from the stored form (as long as the hall's square, or its whole reach); null when it is not one. */
export function decodeDug(text: unknown): Uint8Array | null {
  if (typeof text !== 'string' || (text.length !== ZONE_CELLS && text.length !== REACH_CELLS) || !/^[0-4]+$/.test(text)) return null;
  const out = new Uint8Array(REACH_CELLS);
  for (let i = 0; i < text.length; i++) out[i] = text.charCodeAt(i) - 48;
  return out;
}

/** The stored form of saplings dug: the hall's square, and its cells past the border only when any was dug there. */
export function encodeDug(dug: Uint8Array): string {
  let n = ZONE_CELLS;
  for (let i = ZONE_CELLS; i < REACH_CELLS; i++) if (dug[i]) n = REACH_CELLS;
  let out = '';
  for (let i = 0; i < n; i++) out += String(Math.min(4, dug[i] ?? 0));
  return out;
}

/** Saplings still to dig on a cell where `standing` wild trees stand and `dug` saplings were dug: one a tree, while it stands. */
export const saplingsLeft = (standing: number, dug: number) => Math.max(0, standing - dug);

/** The sapling and the log of a wood (1 oak, 2 fir, 3 palm). */
export const saplingOf = (wood: number) => SAPLINGS[wood - 1] ?? 0;
export const logOf = (wood: number) => WOODS[wood - 1] ?? 0;

/** How a planted tree of a wood looks: like the wild trees of that wood (a fir under snow in the tundra). */
export const treeOfWood = (wood: number, snowy: boolean): TreeKind => (wood === 2 ? (snowy ? SNOWY_FIR : FIR) : wood === 3 ? PALM : BROADLEAF);

/** How big a planted tree is drawn, as a share of a grown one. */
export const sizeOf = (growth: number) => 0.3 + 0.7 * Math.min(1, growth);
