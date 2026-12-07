import type { Point } from './buildings';
import { TERRITORY_RADIUS } from './config';
import { ZONE_CELLS, ZONE_SIDE } from './zones';

// Things people make and carry: logs, seed, sheaves of wheat and stone. A
// person carries one at a time. Each cell of a hall's square holds up to STACK
// things of one kind: on a warehouse's ground in rows, each in its own
// place; on open ground wherever they were put down or pushed to (see
// stock.ts). Stored per hall as a string of one character per cell
// (items/<uid>/<hall key>): '0' nothing, otherwise a letter for the kind and
// how many: 'a'-'x' one to six (six letters a kind: 'a'-'f' logs), 'A'-'L'
// seven to nine (three a kind: 'A'-'C' logs).

/** Kinds of things (0: nothing). */
export const LOG = 1;
export const SEED = 2;
export const WHEAT = 3;
export const STONE = 4;
/** The kinds this version knows, in the order the windows list them. */
export const KNOWN_ITEMS = [LOG, STONE, SEED, WHEAT];
/** Kinds the stored letters leave room for: 'a'-'x'. */
export const ITEM_KINDS = 4;
/** Things one cell holds. */
export const STACK = 9;
/** How many of a kind the first letters of the stored form say ('a'-'x'); more take the capital letters. */
export const LOW = 6;

/** Per cell of a hall's square: kind * 16 + how many (0: nothing there). */
export type Items = Uint8Array;

export const itemKind = (v: number) => v >> 4;
export const itemCount = (v: number) => v & 15;
export const itemValue = (kind: number, count: number) => (count > 0 ? kind * 16 + count : 0);

/** Names for the place windows. */
export const ITEM_NAMES: Record<number, { one: string; few: string; many: string }> = {
  [LOG]: { one: 'колода', few: 'колоди', many: 'колод' },
  [SEED]: { one: 'насінина', few: 'насінини', many: 'насінин' },
  [WHEAT]: { one: 'сніп пшениці', few: 'снопи пшениці', many: 'снопів пшениці' },
  [STONE]: { one: 'камінь', few: 'камені', many: 'каменів' },
};

/** What a kind of thing is called on its own, for lists. */
export const ITEM_TITLES: Record<number, string> = { [LOG]: 'Колоди', [SEED]: 'Насіння', [WHEAT]: 'Пшениця', [STONE]: 'Каміння' };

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
    let kind: number;
    let count: number;
    if (c >= 97 && c < 97 + ITEM_KINDS * LOW) {
      kind = Math.floor((c - 97) / LOW) + 1;
      count = ((c - 97) % LOW) + 1;
    } else if (c >= 65 && c < 65 + ITEM_KINDS * (STACK - LOW)) {
      kind = Math.floor((c - 65) / (STACK - LOW)) + 1;
      count = ((c - 65) % (STACK - LOW)) + LOW + 1;
    } else return null;
    out[i] = KNOWN_ITEMS.includes(kind) ? itemValue(kind, count) : 0;
  }
  return out;
}

/** The stored letter of `count` things of `kind`. */
export function itemChar(kind: number, count: number): string {
  if (count <= 0) return '0';
  const n = Math.min(STACK, count);
  return n <= LOW ? String.fromCharCode(97 + (kind - 1) * LOW + n - 1) : String.fromCharCode(65 + (kind - 1) * (STACK - LOW) + n - LOW - 1);
}

export function encodeItems(items: Items): string {
  let out = '';
  for (let i = 0; i < items.length; i++) {
    const v = items[i];
    out += itemChar(itemKind(v), itemCount(v));
  }
  return out;
}

/** Whether there is anything anywhere. */
export const anyItems = (items: Items | null | undefined) => !!items && items.some((v) => v !== 0);

/** Where the k-th thing kept on a warehouse's cell `i` lies (cells relative to the hall's centre cell's corner): three across, three deep. */
export function itemSpot(i: number, k: number): Point {
  const dc = (i % ZONE_SIDE) - TERRITORY_RADIUS;
  const dr = Math.floor(i / ZONE_SIDE) - TERRITORY_RADIUS;
  return [dc + 0.2 + (k % 3) * 0.3, dr + 0.2 + Math.floor(k / 3) * 0.3];
}
