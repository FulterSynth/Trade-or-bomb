import { CELL_DEG, CODES } from './config';
import { soil } from './trees';
import { FIELD_SOWN, ZONE_CELLS, type ZoneGrid } from './zones';

// Wheat. Seed is gathered from wild wheat on open grassland, carried to a
// field marked to sow and sown there; the wheat grows for GROW_SECONDS and is
// then cut, a sheaf at a time, each carried to the farm's yard. How many
// sheaves a cell gives depends on how good the land is for wheat (its
// fertility: the biome, water close by, the climate and the soil there), and
// the last thing cut from every cell is a sack of seed to sow it again.
// What grows is stored per hall (crops/<uid>/<hall key>), one character per
// cell of the hall's square: '0' nothing growing, '1'-'9' growing (ninths of
// the way), 'a'-'f' ripe with 1 to 6 things left to cut.

/** Seconds from sowing until the wheat is ripe. */
export const GROW_SECONDS = 150;
/** Seconds to cut one sheaf (or the last sack of seed) off a ripe cell. */
export const HARVEST_UNIT = 4;
/** Seconds to gather a sack of seed from wild wheat, and until that wild wheat gives seed again. */
export const GATHER_SEED = 6;
export const WILD_REGROW = 180;
/** Sheaves a cell gives at a fertility of 1, and things a ripe cell gives at most (sheaves and the seed). */
export const BASE_SHEAVES = 3;
export const MAX_UNITS = 6;
/** Fertility at its lowest and highest. */
export const MIN_FERTILITY = 0.2;
export const MAX_FERTILITY = 1.8;

/** Wheat on the fields of one hall: per cell, how far it has grown (0–1), and once ripe, how many things are left to cut. */
export interface Crops {
  growth: Float32Array;
  units: Uint8Array;
}

export const noCrops = (): Crops => ({ growth: new Float32Array(ZONE_CELLS), units: new Uint8Array(ZONE_CELLS) });

/**
 * How well wheat does on a cell, 0.2–1.8 (1: an ordinary field on
 * grassland): grassland best, tundra and mountain meadows poor, desert
 * poorer still unless there is water close by (an oasis); water within two
 * cells helps anywhere; it is harder in the cold north and the far south;
 * and the soil is a little better or worse from place to place. `byte` gives
 * the map byte of a cell; 0 for water.
 */
export function fertility(col: number, row: number, byte: (col: number, row: number) => number): number {
  const code = byte(col, row) % CODES;
  if (code === 0) return 0;
  const base = code === 1 ? 1 : code === 2 ? 0.3 : code === 3 ? 0.45 : code === 4 ? 0.7 : code === 5 ? 0.25 : 0.3;
  let water = false;
  for (let dr = -2; dr <= 2 && !water; dr++) {
    for (let dc = -2; dc <= 2; dc++) {
      if ((dc || dr) && byte(col + dc, row + dr) % CODES === 0) {
        water = true;
        break;
      }
    }
  }
  const lat = Math.abs(90 - (row + 0.5) * CELL_DEG);
  const cold = lat > 52 ? (lat - 52) * 0.035 : 0;
  const value = base + (water ? 0.4 : 0) - cold + 0.45 * soil(col, row);
  return Math.max(MIN_FERTILITY, Math.min(MAX_FERTILITY, value));
}

/** Sheaves a cell of this fertility gives, and the things cut off it in all (with the sack of seed). */
export const sheavesOf = (f: number) => Math.max(1, Math.min(MAX_UNITS - 1, Math.round(BASE_SHEAVES * f)));
export const unitsOf = (f: number) => sheavesOf(f) + 1;

/** "120%". */
export const fertilityText = (f: number) => `${Math.round(f * 100)}%`;

/** Crops from their database string; null when it is not one. */
export function decodeCrops(text: unknown): Crops | null {
  if (typeof text !== 'string' || text.length !== ZONE_CELLS) return null;
  const out = noCrops();
  for (let i = 0; i < ZONE_CELLS; i++) {
    const c = text.charCodeAt(i);
    if (c >= 49 && c <= 57) out.growth[i] = (c - 49) / 9;
    else if (c >= 97 && c <= 102) {
      out.growth[i] = 1;
      out.units[i] = c - 96;
    } else if (c !== 48) return null;
  }
  return out;
}

/** The database string of what grows on the sown cells of `zones`. */
export function encodeCrops(crops: Crops, zones: ZoneGrid | null): string {
  let out = '';
  for (let i = 0; i < ZONE_CELLS; i++) {
    if (!zones || zones[i] !== FIELD_SOWN) out += '0';
    else if (crops.units[i] > 0) out += String.fromCharCode(96 + Math.min(MAX_UNITS, crops.units[i]));
    else out += String.fromCharCode(49 + Math.min(8, Math.floor(crops.growth[i] * 9)));
  }
  return out;
}
