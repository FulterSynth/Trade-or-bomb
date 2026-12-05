import type { Point } from './buildings';
import { TERRITORY_RADIUS } from './config';
import { ZONE_CELLS, ZONE_SIDE } from './zones';

// Things people make and carry: logs, sacks of seed and sheaves of wheat. A person carries one at a
// time. Each cell of a hall's square holds up to STACK things of one kind,
// lying side by side in their own places so none lies on another; people
// walk round cells with things on them. Stored per hall as a string of one
// character per cell (items/<uid>/<hall key>): '0' nothing, otherwise a
// letter for the kind and how many ('a'-'f': 1-6 logs).

/** Kinds of things (0: nothing). */
export const LOG = 1;
export const SEED = 2;
export const WHEAT = 3;
/** The kinds this version knows, in the order the windows list them. */
export const KNOWN_ITEMS = [LOG, SEED, WHEAT];
/** Kinds the stored letters leave room for: 'a'-'x'. */
export const ITEM_KINDS = 4;
/** Things one cell holds. */
export const STACK = 6;

/** Per cell of a hall's square: kind * 8 + how many (0: nothing there). */
export type Items = Uint8Array;

export const itemKind = (v: number) => v >> 3;
export const itemCount = (v: number) => v & 7;
export const itemValue = (kind: number, count: number) => (count > 0 ? kind * 8 + count : 0);

/** Names for the place windows. */
export const ITEM_NAMES: Record<number, { one: string; few: string; many: string }> = {
  [LOG]: { one: 'колода', few: 'колоди', many: 'колод' },
  [SEED]: { one: 'мішок насіння', few: 'мішки насіння', many: 'мішків насіння' },
  [WHEAT]: { one: 'сніп пшениці', few: 'снопи пшениці', many: 'снопів пшениці' },
};

/** What a kind of thing is called on its own, for lists. */
export const ITEM_TITLES: Record<number, string> = { [LOG]: 'Колоди', [SEED]: 'Насіння', [WHEAT]: 'Пшениця' };

/** "1 колода", "3 колоди", "5 колод". */
export function itemsText(kind: number, n: number): string {
  const name = ITEM_NAMES[kind] ?? ITEM_NAMES[LOG];
  const m10 = n % 10;
  const m100 = n % 100;
  const word = m10 === 1 && m100 !== 11 ? name.one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? name.few : name.many;
  return `${n} ${word}`;
}

/** Things per cell from their database string; null when it is not one. A kind this version does not know yet reads as nothing. */
export function decodeItems(text: unknown): Items | null {
  if (typeof text !== 'string' || text.length !== ZONE_CELLS) return null;
  const out = new Uint8Array(ZONE_CELLS);
  for (let i = 0; i < ZONE_CELLS; i++) {
    const c = text.charCodeAt(i);
    if (c === 48) continue;
    const v = c - 97;
    if (v < 0 || v >= ITEM_KINDS * STACK) return null;
    const kind = Math.floor(v / STACK) + 1;
    out[i] = KNOWN_ITEMS.includes(kind) ? itemValue(kind, (v % STACK) + 1) : 0;
  }
  return out;
}

export function encodeItems(items: Items): string {
  let out = '';
  for (let i = 0; i < items.length; i++) {
    const v = items[i];
    const n = itemCount(v);
    out += n ? String.fromCharCode(97 + (itemKind(v) - 1) * STACK + Math.min(STACK, n) - 1) : '0';
  }
  return out;
}

/** Whether there is anything anywhere. */
export const anyItems = (items: Items | null | undefined) => !!items && items.some((v) => v !== 0);

/** Where the k-th thing on cell `i` lies (cells relative to the hall's centre cell): three across, two deep. */
export function itemSpot(i: number, k: number): Point {
  const dc = (i % ZONE_SIDE) - TERRITORY_RADIUS;
  const dr = Math.floor(i / ZONE_SIDE) - TERRITORY_RADIUS;
  return [dc + 0.22 + (k % 3) * 0.28, dr + 0.36 + Math.floor(k / 3) * 0.3];
}
