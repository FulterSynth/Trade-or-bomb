import { TERRITORY_RADIUS } from './config';
import { cellAt } from './routes';
import { footprint, ZONE_CELLS } from './zones';

// The plan a steward builds a city to (see mayor.ts): straight streets one
// cell wide, two of them crossing at the town hall and the rest running
// alongside on both sides of it, and between them square blocks of four
// lots, each for one building of 2 × 2 cells. So every lot has a street on
// two of its sides, and anyone can walk straight from anywhere to anywhere.
//
// It is the same round every town hall and is not stored: it follows from
// where a cell lies.

/** From one street to the next, in cells: a block and the street beyond it. */
const PITCH = 5;
/** How far from the town hall's middle the street round its square runs. */
const RING = 3;
/** Cells of a lot across and down. */
export const LOT = 2;

const onLine = (v: number) => v === 0 || Math.abs(v) % PITCH === RING;
/** Which strip between two streets a column or row is in, counted from the town hall; negative north or west of it. */
const strip = (v: number) => Math.sign(v) * (Math.abs(v) < RING ? 1 : 2 + Math.floor((Math.abs(v) - RING) / PITCH));
/** Which lot of its strip it is in; -1 for the odd line at the very edge. */
const lotLine = (v: number) => {
  const a = Math.abs(v);
  const k = Math.floor((a < RING ? a - 1 : ((a - RING) % PITCH) - 1) / LOT);
  return a === TERRITORY_RADIUS ? -1 : k;
};

const street = new Uint8Array(ZONE_CELLS);
const blocks = new Int16Array(ZONE_CELLS).fill(-1);
const lots = new Int16Array(ZONE_CELLS).fill(-1);

/** One lot: its north-west cell, all its cells, and the block it is in. */
export interface Lot {
  anchor: number;
  cells: readonly number[];
  block: number;
}
/** Every lot of the square round a town hall, the town hall's own ground among them. */
export const LOTS: readonly Lot[] = (() => {
  const out: Lot[] = [];
  for (let i = 0; i < ZONE_CELLS; i++) {
    const [dc, dr] = cellAt(i);
    if (onLine(dc) || onLine(dr)) street[i] = 1;
    else blocks[i] = (strip(dr) + 8) * 16 + strip(dc) + 8;
  }
  const same = (v: number) => !onLine(v) && lotLine(v) >= 0 && !onLine(v + 1) && strip(v) === strip(v + 1) && lotLine(v) === lotLine(v + 1);
  for (let i = 0; i < ZONE_CELLS; i++) {
    const [dc, dr] = cellAt(i);
    if (!same(dc) || !same(dr)) continue;
    const cells = footprint(i, LOT, LOT)!;
    for (const c of cells) lots[c] = out.length;
    out.push({ anchor: i, cells, block: blocks[i] });
  }
  return out;
})();

/** Whether a cell is kept for a street. */
export const isStreet = (i: number): boolean => street[i] === 1;
/** The block a cell is in; -1 on a street. */
export const blockOf = (i: number): number => blocks[i];
/** The lot a cell is in, by its place in LOTS; -1 for none. */
export const lotOf = (i: number): number => lots[i];
/** Whether cells make up one whole lot. */
export const isLot = (cells: readonly number[]): boolean => cells.length === LOT * LOT && lots[cells[0]] >= 0 && cells.every((i) => lots[i] === lots[cells[0]]);
/** Cells of each block, by the block's number. */
export const BLOCK_CELLS: ReadonlyMap<number, readonly number[]> = (() => {
  const out = new Map<number, number[]>();
  for (let i = 0; i < ZONE_CELLS; i++) {
    if (blocks[i] < 0) continue;
    const cells = out.get(blocks[i]);
    if (cells) cells.push(i);
    else out.set(blocks[i], [i]);
  }
  return out;
})();
const byBlock = new Map<number, Lot[]>();
for (const lot of LOTS) byBlock.set(lot.block, [...(byBlock.get(lot.block) ?? []), lot]);
/** The lots of a block. */
export const lotsIn = (block: number): readonly Lot[] => byBlock.get(block) ?? [];
