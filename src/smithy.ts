import { BOW, COAL, IRON, isWood, SPEAR, STORE_STACK, SWORD, WOOD } from './items';
import type { Tally } from './plans';

// Smithies. In a smelter, a furnace with bellows its builders put up in it
// («Будувати», as an oven in a bakery, see ovens.ts), a lump of ore and one of
// coal give a bar of iron, and at its fire a bar and a log give a sword. For
// spears (a log and a stone) and bows (a log) no iron is needed, and no
// smelter: they are made anywhere in the smithy, by as many as work there.
//
// A person carries one thing at a time, so what goes with the main thing (the
// coal, the shaft) is brought first and lies ready in the smithy until it is
// used. How much of it lies there is kept with what the working buildings
// made (see plans.ts, Tally.parts).
//
// Where nobody set how many are to be made, smiths stop at FORGED_MOST of a
// kind: all the logs in the country are not to end up as bows.

/** All a smithy makes. */
export const FORGED: readonly number[] = [IRON, SWORD, SPEAR, BOW];
export const WEAPONS: readonly number[] = [SWORD, SPEAR, BOW];
export const isWeapon = (kind: number): boolean => WEAPONS.includes(kind);

/** What a blow with a weapon takes of somebody's 100 health, and from how many cells away it lands (1: hand to hand, 2: over the shoulder of the one in front). Bare hands take 5 (see HANDS in animals.ts). */
export const WEAPON_HARM: Readonly<Record<number, { harm: number; reach: number }>> = {
  [SWORD]: { harm: 25, reach: 1 },
  [SPEAR]: { harm: 15, reach: 2 },
  [BOW]: { harm: 30, reach: 5 },
};
/** An archer with an enemy nearer than this (cells) cannot draw the bow, and strikes as with bare hands: archers need somebody to stand in front of them. */
export const BOW_NEAR = 2.5;

/** What it takes to make a thing besides what it is made of: COAL, WOOD (a log of any wood), or 0. */
export const partOf = (made: number): number => (made === IRON ? COAL : made === SWORD || made === SPEAR ? WOOD : 0);
/** Whether a thing is made at the smelter's fire. */
export const needsFire = (made: number): boolean => made === IRON || made === SWORD;
/** The most of a kind there is to be where nobody set how many: a warehouse's cell of it. */
export const FORGED_MOST = STORE_STACK;
/** What smiths go by with several things to make: the one there is least of, and of those alike the first of these. */
export const FORGE_ORDER: readonly number[] = [SWORD, SPEAR, BOW, IRON];
/** Seconds to lay down what was brought. */
export const LAY = 2;

const slot = (part: number): 0 | 1 | null => (part === COAL ? 0 : part === WOOD || isWood(part) ? 1 : null);
/** How much of a part (COAL, or logs) lies ready in the smithy at `anchor`. */
export function partsIn(t: Tally, anchor: number, part: number): number {
  const k = slot(part);
  return k === null ? 0 : (t.parts?.get(anchor)?.[k] ?? 0);
}
/** Lays `n` more of a part there, or (less than 0) uses some up. */
export function addPart(t: Tally, anchor: number, part: number, n = 1): void {
  const k = slot(part);
  if (k === null) return;
  t.parts ??= new Map();
  const there: [number, number] = t.parts.get(anchor) ?? [0, 0];
  there[k] = Math.max(0, there[k] + n);
  if (there[0] || there[1]) t.parts.set(anchor, there);
  else t.parts.delete(anchor);
}
