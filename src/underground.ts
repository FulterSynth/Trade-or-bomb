import { CODES } from './config';
import { COAL, DIGS, IRON_ORE } from './items';
import { stoneOf } from './rocks';
import { noise, wrapCol } from './trees';

// What lies under the ground, the same for everyone, worked out from where a
// cell is, as trees and boulders are: nothing of it is stored. Under most
// land there is stone (sandstone under most of the desert); here and there
// seams of coal and of iron ore run through it, some cells across, more of
// them under mountains. A mine digs what lies under its own cells, and it
// does not run out.
//
// In places there is water instead. A mine dug into it floods sooner or later
// and everyone down there drowns (see WATER). Its workers then pump it dry,
// and dig what lies under the water: it never floods again. Whether it did
// is kept as the ovens are (stores/<uid>/<hall>/v/a<anchor>, see ovens.ts).
//
// The player finds out with a survey: someone drills in the middle of a
// square, and what lies under all of it is known from then on (kept in
// stores/<uid>/<hall>/x/a<cell>, by the cell of the middle).

/** How far round its middle a survey tells what lies below, in cells. */
export const SURVEY_RADIUS = 5;
/** Seconds one person drills for a survey: ten minutes, an hour of the game. */
export const SURVEY_SECONDS = 600;
/** Seconds of work it takes to pump a flooded mine dry (two at it take half as long). */
export const PUMP_SECONDS = 600;
/** Water under a cell, among the kinds of things that lie there (no thing itself). */
export const WATER = -1;
/** How a mine stands when it is not just as it was dug: under water, or pumped dry. */
export const FLOODED = 'f';
export const DRAINED = 'd';
/** What is kept of a survey the player asked for, and of one done (numbers nothing kept there before could be). */
export const SURVEY_PLANNED = 3_000_000_001;
export const SURVEY_DONE = 3_000_000_002;
/** The country's surveys, by the cell of the middle: whether each is done. */
export type Surveys = ReadonlyMap<number, boolean>;

/** Seams: the field of each (0–1) is a seam above this, by whether the land is mountain. */
const COAL_FROM = { flat: 0.7, mountain: 0.64 };
const IRON_FROM = { flat: 0.72, mountain: 0.64 };
/** Water, the same way: less of it under mountains and deserts. */
const WATER_FROM = { flat: 0.73, mountain: 0.78, desert: 0.78 };

/** How far into a seam a cell is (0–1, high in the middle of one): patches some cells across, each kind its own. */
const seam = (col: number, row: number, salt: number) => 0.7 * noise(col / 7, row / 7, salt) + 0.3 * noise(col / 2.5, row / 2.5, salt + 7);

/** The kind of thing that lies under a cell of the map (one of DIGS, or WATER): `byte` is its land. `dry`: what lies under the water, where there is any. */
export function underAt(col: number, row: number, byte: number, dry = false): number {
  const code = byte % CODES;
  const land = code >= 4 ? 'mountain' : 'flat';
  if (!dry && seam(col, row, 461) > WATER_FROM[code === 2 || code === 5 ? 'desert' : land]) return WATER;
  const coal = seam(col, row, 401) - COAL_FROM[land];
  const iron = seam(col, row, 431) - IRON_FROM[land];
  // Where two seams meet, the one the cell is further into.
  if (coal > 0 || iron > 0) return coal >= iron ? COAL : IRON_ORE;
  return stoneOf(col, row, code, 9);
}

/** What lies under each cell of a mine, row by row, WATER where there is any: `hall` is its country's town hall, `code` says the land. `dry`: what lies under the water there. */
export function underMine(hall: { col: number; row: number }, b: { dc: number; dr: number; w: number; h: number }, code: (col: number, row: number) => number, dry = false): number[] {
  const out: number[] = [];
  for (let r = 0; r < b.h; r++) {
    for (let c = 0; c < b.w; c++) {
      const col = wrapCol(hall.col + b.dc + c);
      const row = hall.row + b.dr + r;
      out.push(underAt(col, row, code(col, row), dry));
    }
  }
  return out;
}

/** The kinds among `under`, each once, in the order of DIGS. */
export const kindsUnder = (under: readonly number[]): number[] => DIGS.filter((kind) => under.includes(kind));

/**
 * What the next block a miner digs is: one of the things under the mine that
 * may be dug now (`open`), each as often as it has cells there; `turn` (0–1)
 * picks among them. 0 for none.
 */
export function digNext(under: readonly number[], open: (kind: number) => boolean, turn: number): number {
  const may = kindsUnder(under).filter(open);
  const cells = under.filter((kind) => may.includes(kind));
  return cells[Math.min(cells.length - 1, Math.floor(turn * cells.length))] ?? 0;
}

/** The share of a mine's cells with water under them (0–1): how likely each block dug there lets it in. */
export const wetShare = (under: readonly number[]): number => (under.length ? under.filter((kind) => kind === WATER).length / under.length : 0);

/** Whether a survey round cell (col, row) tells what lies under one `dc`, `dr` cells from it: a square of cells, as everything on the map. */
export const surveyed = (dc: number, dr: number): boolean => Math.max(Math.abs(dc), Math.abs(dr)) <= SURVEY_RADIUS;
