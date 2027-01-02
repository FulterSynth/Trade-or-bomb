import { FIR_LOG, LOG, PALM_LOG, SANDSTONE, STONE } from './items';
import { isCellsText, storedCells, ZONE_CELLS } from './zones';

// What a building is built of. Before a building is put up its player picks
// the material (in the build window): oak, fir or palm logs, stone or
// sandstone, or any of what there is (the way buildings went up before,
// logs and stone together). The builders then bring only that, and the
// building stands in a look of its own for that material. Kept per hall as
// a string of one digit a cell (looks/<uid>/<hall key>), '0'-'5': at the
// north-west cell of a planned or built farm, sawmill, mill, bakery or port
// the material it is (to be) built of, and on residential plots the
// material homes going up there are to be built of.

/** Materials: 0 any (logs and stone together, the old way), then oak, fir and palm logs (the order of WOODS), stone and sandstone. */
export const ANY_MATERIAL = 0;
export const OAK_WOOD = 1;
export const FIR_WOOD = 2;
export const PALM_WOOD = 3;
export const STONE_WALLS = 4;
export const SANDSTONE_WALLS = 5;
/** The materials a player can pick, after "any". */
export const MATERIALS = [OAK_WOOD, FIR_WOOD, PALM_WOOD, STONE_WALLS, SANDSTONE_WALLS] as const;
/** The thing each material is built of (none for "any"). */
export const MATERIAL_ITEMS = [0, LOG, FIR_LOG, PALM_LOG, STONE, SANDSTONE] as const;
/** The material of a thing (0 for a thing that is none). */
export const materialOfItem = (kind: number) => Math.max(0, (MATERIAL_ITEMS as readonly number[]).indexOf(kind));
export const isMaterial = (m: number) => Number.isInteger(m) && m >= ANY_MATERIAL && m <= SANDSTONE_WALLS;

/** A hall's materials: a byte a cell of its square (see above). */
export type Looks = Uint8Array;

export function encodeLooks(looks: Looks): string | null {
  let out = '';
  let any = false;
  const n = storedCells(looks);
  for (let i = 0; i < n; i++) {
    const m = looks[i] ?? 0;
    if (m) any = true;
    out += String(m);
  }
  return any ? out : null;
}

/** The materials from their database string; null when it is not one. A digit this version does not know reads as any. */
export function decodeLooks(text: unknown): Looks | null {
  if (!isCellsText(text)) return null;
  const looks = new Uint8Array(ZONE_CELLS);
  for (let i = 0; i < text.length; i++) {
    const v = text.charCodeAt(i) - 48;
    if (v < 0 || v > 9) return null;
    looks[i] = isMaterial(v) ? v : 0;
  }
  return looks;
}

/** The material at a cell (0 with no looks). */
export const materialAt = (looks: Looks | null | undefined, i: number) => (looks && i >= 0 && i < looks.length ? looks[i] : 0);
