import { CELL_DEG, CODES } from './config';
import { SEED, WHEAT } from './items';
import { soil } from './trees';
import { FIELD_SOWN, ZONE_CELLS, type ZoneGrid } from './zones';

// Wheat. Seed is gathered from wild wheat on open grassland, carried to a
// bed (a cell of a field) marked to sow and sown there, a seed at a time, up
// to PLANTS plants a bed; it grows for GROW_SECONDS from the first seed (the
// ones sown after it catch up) and is then cut, a thing at a time, each
// carried to the farm's yard: the sheaves of wheat first, then a seed back
// from every plant to sow the bed again. How much wheat a bed gives depends
// on how many plants it has and how good the land is for wheat (its
// fertility: the biome, water close by, the climate and the soil there).
// What grows is stored per hall (crops/<uid>/<hall key>), two characters per
// cell of the hall's square: the first '0' nothing growing, '1'-'9' growing
// (ninths of the way), 'a'-'z' ripe with 1 to 26 things left to cut; the
// second how many plants, '0'-'9'. (An older form had only the first
// character, one plant a cell.)

/** Seconds from sowing until the wheat is ripe. */
export const GROW_SECONDS = 3 * 60 * 60;
/** "3 год", "30 хв": how long the wheat takes to ripen, for the player. */
export const growText = () => (GROW_SECONDS % 3600 === 0 ? `${GROW_SECONDS / 3600} год` : `${Math.round(GROW_SECONDS / 60)} хв`);
/** Plants one bed takes: a seed each. */
export const PLANTS = 9;
/** Seconds to cut one thing (a sheaf, or a seed) off a ripe bed (a seed takes SOW_FIELD to sow, see work.ts). */
export const HARVEST_UNIT = 3;
/** Seconds to gather a seed from a tuft of wild wheat (the tuft is gone then, see trees.ts wildSeeds). */
export const GATHER_SEED = 6;
/** Things a ripe bed gives at most (sheaves and seed). */
export const MAX_UNITS = 26;
/** Fertility at its lowest and highest. */
export const MIN_FERTILITY = 0.2;
export const MAX_FERTILITY = 1.8;

/** Wheat on the fields of one hall: per cell, how far it has grown (0–1), its plants, and once ripe, how many things are left to cut. */
export interface Crops {
  growth: Float32Array;
  plants: Uint8Array;
  units: Uint8Array;
}

export const noCrops = (): Crops => ({ growth: new Float32Array(ZONE_CELLS), plants: new Uint8Array(ZONE_CELLS), units: new Uint8Array(ZONE_CELLS) });

/** A copy of what grows. */
export const copyCrops = (c: Crops): Crops => ({ growth: c.growth.slice(), plants: c.plants.slice(), units: c.units.slice() });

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

/** Sheaves a bed of `plants` gives on land of fertility `f`: a sheaf a plant on an ordinary field, more on good land, fewer on poor, at least one. */
export const wheatOf = (plants: number, f: number) => (plants > 0 ? Math.max(1, Math.round(plants * f)) : 0);
/** Things cut off a ripe bed of `plants` in all: its sheaves, and a seed back from every plant. */
export const unitsOf = (plants: number, f: number) => Math.min(MAX_UNITS, wheatOf(plants, f) + plants);
/** What the next thing cut off a ripe bed is, with `units` left: sheaves while more than the seed is left, then the seed. */
export const cutKind = (units: number, plants: number) => (units > plants ? WHEAT : SEED);

/** "120%". */
export const fertilityText = (f: number) => `${Math.round(f * 100)}%`;

/** Crops from their database string (either form); null when it is not one. */
export function decodeCrops(text: unknown): Crops | null {
  if (typeof text !== 'string') return null;
  const pairs = text.length === 2 * ZONE_CELLS;
  if (!pairs && text.length !== ZONE_CELLS) return null;
  const out = noCrops();
  for (let i = 0; i < ZONE_CELLS; i++) {
    const c = text.charCodeAt(pairs ? 2 * i : i);
    const n = pairs ? text.charCodeAt(2 * i + 1) - 48 : 1;
    if (c === 48) {
      if (pairs && n !== 0) return null;
      continue;
    }
    if (n < 1 || n > PLANTS) return null;
    out.plants[i] = n;
    if (c >= 49 && c <= 57) out.growth[i] = (c - 49) / 9;
    else if (c >= 97 && c < 97 + MAX_UNITS && (pairs || c <= 102)) {
      out.growth[i] = 1;
      out.units[i] = c - 96;
    } else return null;
  }
  return out;
}

/** The database string of what grows on the sown cells of `zones`. */
export function encodeCrops(crops: Crops, zones: ZoneGrid | null): string {
  let out = '';
  for (let i = 0; i < ZONE_CELLS; i++) {
    const n = Math.min(PLANTS, crops.plants[i]);
    if (!zones || zones[i] !== FIELD_SOWN || !n) out += '00';
    else if (crops.units[i] > 0) out += String.fromCharCode(96 + Math.min(MAX_UNITS, crops.units[i]), 48 + n);
    else out += String.fromCharCode(49 + Math.min(8, Math.floor(crops.growth[i] * 9)), 48 + n);
  }
  return out;
}
