import type { Point } from './buildings';
import { TERRITORY_RADIUS } from './config';
import { ZONE_CELLS, ZONE_SIDE } from './zones';

// Things people make and carry: logs of three woods (oak, fir and palm, as
// the trees they were felled from), saplings of those trees (to plant, see
// grove.ts), seed, sheaves of wheat and stone. A
// person carries one at a time. Each cell of a hall's square holds up to
// STACK things of one kind: on a warehouse's ground in rows, each in its own
// place; on open ground wherever they were put down or pushed to (see
// stock.ts). Stored per hall as a string (items/<uid>/<hall key>) of a
// character or two per cell: '0' nothing; for the first four kinds a letter
// for the kind and how many, 'a'-'x' one to six (six letters a kind: 'a'-'f'
// oak logs), 'A'-'L' seven to nine (three a kind: 'A'-'C' oak logs); for the
// kinds after them how many ('1'-'9') and then a letter for the kind ('a'
// the fifth, 'b' the sixth, and so on).

/** Kinds of things (0: nothing). */
export const LOG = 1;
export const SEED = 2;
export const WHEAT = 3;
export const STONE = 4;
export const FIR_LOG = 5;
export const PALM_LOG = 6;
export const OAK_SAPLING = 7;
export const FIR_SAPLING = 8;
export const PALM_SAPLING = 9;
/** The kinds this version knows, in the order the windows list them. */
export const KNOWN_ITEMS = [LOG, FIR_LOG, PALM_LOG, STONE, SEED, WHEAT, OAK_SAPLING, FIR_SAPLING, PALM_SAPLING];
/** Logs, by wood: oak (from broadleaf trees), fir and palm. */
export const WOODS = [LOG, FIR_LOG, PALM_LOG];
export const isWood = (kind: number) => kind === LOG || kind === FIR_LOG || kind === PALM_LOG;
/** Saplings, by wood, in the same order as WOODS. */
export const SAPLINGS = [OAK_SAPLING, FIR_SAPLING, PALM_SAPLING];
export const isSapling = (kind: number) => kind === OAK_SAPLING || kind === FIR_SAPLING || kind === PALM_SAPLING;
/** Which wood (1 oak, 2 fir, 3 palm; 0 none) a log or a sapling is of. */
export const woodIndex = (kind: number) => WOODS.indexOf(kind) + 1 || SAPLINGS.indexOf(kind) + 1;
/**
 * Not a thing but what most buildings are built of: a log of any wood. It
 * stands in what a building costs and in what a cell of its site waits for
 * (see sites.ts); whichever log is brought is the one used.
 */
export const WOOD = 16;
/** Likewise a sapling of any wood: what a forester fetches to plant (see grove.ts). */
export const SAPLING = 17;
/** Whether a thing of `kind` is what `want` asks for (a kind of thing, WOOD or SAPLING). */
export const accepts = (want: number, kind: number) =>
  kind > 0 && (want === WOOD ? isWood(kind) : want === SAPLING ? isSapling(kind) : kind === want);
/** How many of what `want` asks for a count per kind holds (for WOOD, logs of every wood; for SAPLING, saplings of every wood). */
export const amountOf = (counts: readonly (number | undefined)[], want: number) =>
  want === WOOD || want === SAPLING
    ? (want === WOOD ? WOODS : SAPLINGS).reduce((n, kind) => n + (counts[kind] ?? 0), 0)
    : (counts[want] ?? 0);
/** Kinds with stored letters of their own: 'a'-'x' and 'A'-'L'. */
export const OLD_KINDS = 4;
/** Kinds there can be (a cell's value keeps the kind in four bits); those after OLD_KINDS are stored as a count and a letter. */
export const ITEM_KINDS = 15;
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
  [LOG]: { one: 'дубова колода', few: 'дубові колоди', many: 'дубових колод' },
  [FIR_LOG]: { one: 'ялинова колода', few: 'ялинові колоди', many: 'ялинових колод' },
  [PALM_LOG]: { one: 'пальмова колода', few: 'пальмові колоди', many: 'пальмових колод' },
  [SEED]: { one: 'насінина', few: 'насінини', many: 'насінин' },
  [WHEAT]: { one: 'сніп пшениці', few: 'снопи пшениці', many: 'снопів пшениці' },
  [STONE]: { one: 'камінь', few: 'камені', many: 'каменів' },
  [OAK_SAPLING]: { one: 'саджанець дуба', few: 'саджанці дуба', many: 'саджанців дуба' },
  [FIR_SAPLING]: { one: 'саджанець ялини', few: 'саджанці ялини', many: 'саджанців ялини' },
  [PALM_SAPLING]: { one: 'саджанець пальми', few: 'саджанці пальми', many: 'саджанців пальми' },
  [WOOD]: { one: 'колода', few: 'колоди', many: 'колод' },
};

/** What a kind of thing is called on its own, for lists. */
export const ITEM_TITLES: Record<number, string> = {
  [LOG]: 'Дубові колоди',
  [FIR_LOG]: 'Ялинові колоди',
  [PALM_LOG]: 'Пальмові колоди',
  [SEED]: 'Насіння',
  [WHEAT]: 'Пшениця',
  [STONE]: 'Каміння',
  [OAK_SAPLING]: 'Саджанці дуба',
  [FIR_SAPLING]: 'Саджанці ялини',
  [PALM_SAPLING]: 'Саджанці пальми',
  [WOOD]: 'Колоди',
};

/** "1 колода", "3 колоди", "5 колод". */
export function itemsText(kind: number, n: number): string {
  const name = ITEM_NAMES[kind] ?? ITEM_NAMES[WOOD];
  const m10 = n % 10;
  const m100 = n % 100;
  const word = m10 === 1 && m100 !== 11 ? name.one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? name.few : name.many;
  return `${n} ${word}`;
}

/** Things per cell from their database string; null when it is not one. A kind this version does not know yet reads as nothing. */
export function decodeItems(text: unknown): Items | null {
  if (typeof text !== 'string' || text.length < ZONE_CELLS || text.length > 2 * ZONE_CELLS) return null;
  const out = new Uint8Array(ZONE_CELLS);
  let at = 0;
  for (let i = 0; i < ZONE_CELLS; i++) {
    if (at >= text.length) return null;
    const c = text.charCodeAt(at++);
    if (c === 48) continue;
    let kind: number;
    let count: number;
    if (c >= 97 && c < 97 + OLD_KINDS * LOW) {
      kind = Math.floor((c - 97) / LOW) + 1;
      count = ((c - 97) % LOW) + 1;
    } else if (c >= 65 && c < 65 + OLD_KINDS * (STACK - LOW)) {
      kind = Math.floor((c - 65) / (STACK - LOW)) + 1;
      count = ((c - 65) % (STACK - LOW)) + LOW + 1;
    } else if (c >= 49 && c <= 57 && at < text.length) {
      // How many, then which kind.
      count = c - 48;
      const k = text.charCodeAt(at++) - 97;
      if (k < 0 || k >= ITEM_KINDS - OLD_KINDS) return null;
      kind = OLD_KINDS + 1 + k;
    } else return null;
    out[i] = KNOWN_ITEMS.includes(kind) ? itemValue(kind, count) : 0;
  }
  return at === text.length ? out : null;
}

/** The stored form of `count` things of `kind`: a letter, or for the later kinds how many and a letter. */
export function itemChar(kind: number, count: number): string {
  if (count <= 0 || kind <= 0) return '0';
  const n = Math.min(STACK, count);
  if (kind > OLD_KINDS) return String(n) + String.fromCharCode(97 + kind - OLD_KINDS - 1);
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
