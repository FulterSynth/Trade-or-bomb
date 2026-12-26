import { COAL, isWood } from './items';
import type { Tally } from './plans';
import { BAKE_BREAD } from './work';

// What ovens burn. An oven bakes only while it has fuel: its bakers bring a
// log of any wood or a lump of coal and put it in, coal first where there is
// any, so that logs are left for building. Fuel is counted in seconds of
// baking and burns only while something is baked, so nothing of it is lost
// between bakes. With neither logs nor coal anywhere in the country a baker
// fells the nearest tree for the oven.
//
// It is kept with what the working buildings made (see plans.ts, Tally.fuel),
// by the cell of the country an oven stands on; where the server keeps none of
// that, ovens need no fuel.

/** Seconds of baking a log and a lump of coal last. */
export const LOG_BURNS = 600;
export const COAL_BURNS = 1800;
/** Seconds of a baker's work to put fuel in an oven. */
export const STOKE = 4;
/** With less than this (seconds of baking) left in an oven its bakers bring more. */
export const STOKE_BELOW = 2 * BAKE_BREAD;

export const isFuel = (kind: number): boolean => kind === COAL || isWood(kind);
/** Seconds of baking a thing gives in an oven (0: it does not burn). */
export const burnsFor = (kind: number): number => (kind === COAL ? COAL_BURNS : isWood(kind) ? LOG_BURNS : 0);
/** Seconds of baking all the logs and coal of a count per kind give. */
export const fuelOf = (counts: readonly (number | undefined)[]): number => counts.reduce<number>((n, count, kind) => n + (count ?? 0) * burnsFor(kind), 0);

/** The fuel in the oven on a cell of the country, in seconds of baking. */
export const fuelIn = (t: Tally, cell: number): number => t.fuel?.get(cell) ?? 0;
/** Adds fuel to the oven on a cell, or (less than 0) burns some of it. */
export function addFuel(t: Tally, cell: number, seconds: number): void {
  t.fuel ??= new Map();
  const n = Math.max(0, Math.round(fuelIn(t, cell) + seconds));
  if (n) t.fuel.set(cell, n);
  else t.fuel.delete(cell);
}
