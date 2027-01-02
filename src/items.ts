import type { Point } from './buildings';
import { CELL_DC, CELL_DR, CORE_CELLS } from './cells';
import { ZONE_CELLS } from './zones';

// Things people make and carry: logs of three woods (oak, fir and palm, as
// the trees they were felled from), saplings of those trees (to plant, see
// grove.ts), seed, sheaves of wheat, stone (ordinary and sandstone), sacks of flour, loaves of bread and fish. A
// person carries one at a time. Each cell of a hall's square holds up to
// STACK things, each in a place of its own: on a warehouse's ground in rows,
// of any kinds together (once the server keeps such cells, see
// Stock.mixing); elsewhere of one kind, wherever they were put down or
// pushed to (see stock.ts). Stored per hall as a string (items/<uid>/<hall
// key>) of a few characters per cell: '0' nothing; otherwise a run of
// things of one kind, or several runs joined by '-' ('c-2a': three oak logs
// and two fir logs). A run is, for the first four kinds, a letter for the
// kind and how many, 'a'-'x' one to six (six letters a kind: 'a'-'f' oak
// logs), 'A'-'L' seven to nine (three a kind: 'A'-'C' oak logs); for the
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
/** Sacks of flour (a mill grinds them of sheaves of wheat) and loaves of bread (a bakery bakes them of flour). */
export const FLOUR = 10;
export const BREAD = 11;
/** Sandstone: what most boulders in the desert give (see rocks.ts); it builds as stone does. */
export const SANDSTONE = 12;
/** Fish: what a port's fishers catch, raw; a bakery's oven bakes it (BAKED_FISH) before anybody eats it. */
export const FISH = 13;
/** Potatoes: dug where they grow wild (the Americas, see trees.ts wildPotato) or on a farm's beds, where one planted gives two (crops.ts), raw; a bakery's oven bakes them (BAKED_POTATO). */
export const POTATO = 14;
/** A fish baked in a bakery's oven: food. */
export const BAKED_FISH = 15;
/** A potato baked in a bakery's oven: food (after the kinds WOOD, SAPLING and ANY_STONE stand for, which are no things). */
export const BAKED_POTATO = 19;
/** Raw meat of the animals a country keeps (see animals.ts); a bakery's oven bakes it (BAKED_MEAT) before anybody eats it. */
export const MEAT = 20;
/** A piece of meat baked in a bakery's oven: food. */
export const BAKED_MEAT = 21;
/** What a farm's thresher makes of a sheaf (see THRESH in work.ts): a sack of grain, which a mill grinds quicker than whole sheaves and beds are sown with, and a bundle of straw, which animals eat. */
export const GRAIN = 22;
export const STRAW = 23;
/** What mines dig up where there are seams of it under them (see underground.ts), besides stone: coal and iron ore. */
export const COAL = 24;
export const IRON_ORE = 25;
/** What a smithy makes (see smithy.ts): iron, smelted of ore with coal, and the weapons: swords of iron, spears and bows without any. */
export const IRON = 26;
export const SWORD = 27;
export const SPEAR = 28;
export const BOW = 29;
/** The kinds this version knows, in the order the windows list them. */
export const KNOWN_ITEMS = [LOG, FIR_LOG, PALM_LOG, STONE, SANDSTONE, COAL, IRON_ORE, IRON, SWORD, SPEAR, BOW, SEED, WHEAT, GRAIN, STRAW, FLOUR, BREAD, FISH, BAKED_FISH, POTATO, BAKED_POTATO, MEAT, BAKED_MEAT, OAK_SAPLING, FIR_SAPLING, PALM_SAPLING];
/** What people eat: a loaf of bread, a baked fish, a baked potato or a piece of baked meat, one a meal. Raw fish, potatoes and meat are not eaten. */
export const FOODS = [BREAD, BAKED_FISH, BAKED_POTATO, BAKED_MEAT];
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
/** Likewise a stone of any rock, ordinary or sandstone: what buildings take besides logs. */
export const ANY_STONE = 18;
/** Stones, by rock: ordinary and sandstone. */
export const STONES = [STONE, SANDSTONE];
export const isStone = (kind: number) => kind === STONE || kind === SANDSTONE;
/** Whether a thing of `kind` is what `want` asks for (a kind of thing, WOOD or SAPLING). */
export const accepts = (want: number, kind: number) =>
  kind > 0 && (want === WOOD ? isWood(kind) : want === SAPLING ? isSapling(kind) : want === ANY_STONE ? isStone(kind) : kind === want);
/** How many of what `want` asks for a count per kind holds (for WOOD, logs of every wood; for SAPLING, saplings of every wood; for ANY_STONE, stones of every rock). */
export const amountOf = (counts: readonly (number | undefined)[], want: number) =>
  want === WOOD || want === SAPLING || want === ANY_STONE
    ? (want === WOOD ? WOODS : want === SAPLING ? SAPLINGS : STONES).reduce((n, kind) => n + (counts[kind] ?? 0), 0)
    : (counts[want] ?? 0);
/** What a mill and a bakery take in first (a sheaf of wheat, a sack of flour) and what they make of it (a sack of flour, a loaf of bread), one for one; a port and a mine take nothing in: fishers bring out fish, miners what lies under their mine (stone nearly everywhere, see underground.ts). */
export const WORKSHOP_INPUT = { mill: WHEAT, bakery: FLOUR, port: 0, mine: 0, smithy: IRON_ORE } as const;
export const WORKSHOP_OUTPUT = { mill: FLOUR, bakery: BREAD, port: FISH, mine: STONE, smithy: IRON } as const;
/** Everything a workshop takes in, each with what it makes of it: a bakery's oven bakes flour into bread, fish, potatoes and meat as they are. */
export const WORKSHOP_RECIPES: Record<keyof typeof WORKSHOP_INPUT, readonly (readonly [number, number])[]> = {
  mill: [
    [GRAIN, FLOUR],
    [WHEAT, FLOUR],
  ],
  bakery: [
    [FLOUR, BREAD],
    [FISH, BAKED_FISH],
    [POTATO, BAKED_POTATO],
    [MEAT, BAKED_MEAT],
  ],
  port: [],
  mine: [],
  // (With a lump of coal or a log besides for most of it, see partOf in smithy.ts.)
  smithy: [
    [IRON_ORE, IRON],
    [IRON, SWORD],
    [STONE, SPEAR],
    [SANDSTONE, SPEAR],
    [LOG, BOW],
    [FIR_LOG, BOW],
    [PALM_LOG, BOW],
  ],
};
/** Everything there is to dig up under the ground. */
export const DIGS = [STONE, SANDSTONE, COAL, IRON_ORE];
/** What a workshop makes of `input` (0: it does not take that in). */
export const madeOf = (shop: keyof typeof WORKSHOP_INPUT, input: number) => WORKSHOP_RECIPES[shop].find(([i]) => i === input)?.[1] ?? 0;
/** Everything a workshop makes. */
export const outputsOf = (shop: keyof typeof WORKSHOP_INPUT): number[] => (shop === 'port' ? [FISH] : shop === 'mine' ? DIGS : [...new Set(WORKSHOP_RECIPES[shop].map(([, o]) => o))]);
/** Kinds with stored letters of their own: 'a'-'x' and 'A'-'L'. */
export const OLD_KINDS = 4;
/** Kinds there can be (up to BOW); those after OLD_KINDS are stored as a count and a letter. */
export const ITEM_KINDS = 29;
/** Things in one pile: two side by side below, one on top. */
export const PILE = 3;
/** Piles one warehouse cell holds: a 3×3 grid of them. */
export const PILES = 9;
/** Things one warehouse cell holds: nine piles of three. */
export const STORE_STACK = PILE * PILES;
/** Things one open-ground cell holds, each lying by itself. */
export const GROUND_STACK = PILE;
/** The most things on any cell (and the array stride per cell). */
export const STACK = STORE_STACK;
/** The most things one stored run says (a cell with more takes several runs of the kind). */
export const RUN = 9;
/** How many of a kind the first letters of the stored form say ('a'-'x'); more take the capital letters. */
export const LOW = 6;

/** Kinds a cell's counts per kind run to (kinds of things are below it): for arrays by cell * KINDS + kind. */
export const KINDS = 30;

/**
 * The things on each cell of a hall's square, a place each: by cell * STACK
 * + place, the kind of the thing there (0: nothing). A cell's things take
 * its first places, one after another.
 */
export type Items = Uint8Array;

/** No things anywhere. */
export const noItems = (): Items => new Uint8Array(ZONE_CELLS * STACK);

/** How many things lie on cell `i`. */
export function thingsOn(items: Items, i: number): number {
  let n = 0;
  while (n < STACK && items[i * STACK + n]) n++;
  return n;
}

/** The kind of the first thing on cell `i` (0: nothing there): what the cell holds, where it holds one kind. */
export const kindOn = (items: Items, i: number) => items[i * STACK];

/** How many things on cell `i` are of what `want` asks for (a kind of thing, WOOD or SAPLING). */
export function amountOn(items: Items, i: number, want: number): number {
  let n = 0;
  for (let k = 0; k < STACK; k++) {
    const kind = items[i * STACK + k];
    if (!kind) break;
    if (accepts(want, kind)) n++;
  }
  return n;
}

/** The kinds on cell `i` and how many of each, in the order they lie. */
export function kindsOn(items: Items, i: number): { kind: number; n: number }[] {
  const out: { kind: number; n: number }[] = [];
  for (let k = 0; k < STACK; k++) {
    const kind = items[i * STACK + k];
    if (!kind) break;
    const row = out.find((r) => r.kind === kind);
    if (row) row.n++;
    else out.push({ kind, n: 1 });
  }
  return out;
}

/** Lays `n` things of `kind` on cell `i`, in place of what lay there. */
export function setThings(items: Items, i: number, kind: number, n: number): void {
  for (let k = 0; k < STACK; k++) items[i * STACK + k] = k < n && kind > 0 ? kind : 0;
}

/** Things of `kind` everywhere (of every kind, for 0). */
export function totalOf(items: Items, kind = 0): number {
  let n = 0;
  for (let i = 0; i < items.length; i++) {
    const v = items[i];
    if (v && (!kind || v === kind)) n++;
  }
  return n;
}

/** The things without so many of some kinds (by kind); null when there are not as many. */
export function without(items: Items, wanted: { [kind: number]: number }): Items | null {
  const out = items.slice();
  for (const [key, n] of Object.entries(wanted)) {
    const kind = Number(key);
    let left = n;
    for (let i = 0; i < ZONE_CELLS && left > 0; i++) {
      const cell = i * STACK;
      const kept: number[] = [];
      for (let k = 0; k < STACK; k++) {
        const v = out[cell + k];
        if (v === kind && left > 0) left--;
        else if (v) kept.push(v);
      }
      for (let k = 0; k < STACK; k++) out[cell + k] = kept[k] ?? 0;
    }
    if (left > 0) return null;
  }
  return out;
}

/** Names for the place windows. */
export const ITEM_NAMES: Record<number, { one: string; few: string; many: string }> = {
  [LOG]: { one: 'дубова колода', few: 'дубові колоди', many: 'дубових колод' },
  [FIR_LOG]: { one: 'ялинова колода', few: 'ялинові колоди', many: 'ялинових колод' },
  [PALM_LOG]: { one: 'пальмова колода', few: 'пальмові колоди', many: 'пальмових колод' },
  [SEED]: { one: 'насінина', few: 'насінини', many: 'насінин' },
  [WHEAT]: { one: 'сніп пшениці', few: 'снопи пшениці', many: 'снопів пшениці' },
  [STONE]: { one: 'камінь', few: 'камені', many: 'каменів' },
  [SANDSTONE]: { one: 'пісковик', few: 'пісковики', many: 'пісковиків' },
  [ANY_STONE]: { one: 'камінь', few: 'камені', many: 'каменів' },
  [OAK_SAPLING]: { one: 'саджанець дуба', few: 'саджанці дуба', many: 'саджанців дуба' },
  [FIR_SAPLING]: { one: 'саджанець ялини', few: 'саджанці ялини', many: 'саджанців ялини' },
  [PALM_SAPLING]: { one: 'саджанець пальми', few: 'саджанці пальми', many: 'саджанців пальми' },
  [FLOUR]: { one: 'мішок борошна', few: 'мішки борошна', many: 'мішків борошна' },
  [BREAD]: { one: 'хлібина', few: 'хлібини', many: 'хлібин' },
  [FISH]: { one: 'сира рибина', few: 'сирі рибини', many: 'сирих рибин' },
  [BAKED_FISH]: { one: 'печена рибина', few: 'печені рибини', many: 'печених рибин' },
  [POTATO]: { one: 'картоплина', few: 'картоплини', many: 'картоплин' },
  [BAKED_POTATO]: { one: 'печена картоплина', few: 'печені картоплини', many: 'печених картоплин' },
  [MEAT]: { one: 'шматок сирого м\'яса', few: 'шматки сирого м\'яса', many: 'шматків сирого м\'яса' },
  [BAKED_MEAT]: { one: 'шматок печеного м\'яса', few: 'шматки печеного м\'яса', many: 'шматків печеного м\'яса' },
  [GRAIN]: { one: 'мішок зерна', few: 'мішки зерна', many: 'мішків зерна' },
  [STRAW]: { one: 'в\'язка соломи', few: 'в\'язки соломи', many: 'в\'язок соломи' },
  [COAL]: { one: 'брила вугілля', few: 'брили вугілля', many: 'брил вугілля' },
  [IRON_ORE]: { one: 'брила залізної руди', few: 'брили залізної руди', many: 'брил залізної руди' },
  [IRON]: { one: 'злиток заліза', few: 'злитки заліза', many: 'злитків заліза' },
  [SWORD]: { one: 'меч', few: 'мечі', many: 'мечів' },
  [SPEAR]: { one: 'спис', few: 'списи', many: 'списів' },
  [BOW]: { one: 'лук', few: 'луки', many: 'луків' },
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
  [SANDSTONE]: 'Пісковик',
  [ANY_STONE]: 'Каміння',
  [OAK_SAPLING]: 'Саджанці дуба',
  [FIR_SAPLING]: 'Саджанці ялини',
  [PALM_SAPLING]: 'Саджанці пальми',
  [FLOUR]: 'Борошно',
  [BREAD]: 'Хліб',
  [FISH]: 'Сира риба',
  [BAKED_FISH]: 'Печена риба',
  [POTATO]: 'Картопля',
  [BAKED_POTATO]: 'Печена картопля',
  [MEAT]: 'Сире м\'ясо',
  [BAKED_MEAT]: 'Печене м\'ясо',
  [GRAIN]: 'Зерно',
  [STRAW]: 'Солома',
  [COAL]: 'Вугілля',
  [IRON_ORE]: 'Залізна руда',
  [IRON]: 'Залізо',
  [SWORD]: 'Мечі',
  [SPEAR]: 'Списи',
  [BOW]: 'Луки',
  [WOOD]: 'Колоди',
};

/** What there is too little or too much of: "бракує борошна", "забагато хліба". */
export const ITEM_OF: Record<number, string> = {
  [LOG]: 'дубових колод',
  [FIR_LOG]: 'ялинових колод',
  [PALM_LOG]: 'пальмових колод',
  [SEED]: 'насіння',
  [WHEAT]: 'пшениці',
  [STONE]: 'каміння',
  [SANDSTONE]: 'пісковику',
  [ANY_STONE]: 'каміння',
  [OAK_SAPLING]: 'саджанців дуба',
  [FIR_SAPLING]: 'саджанців ялини',
  [PALM_SAPLING]: 'саджанців пальми',
  [FLOUR]: 'борошна',
  [BREAD]: 'хліба',
  [FISH]: 'сирої риби',
  [BAKED_FISH]: 'печеної риби',
  [POTATO]: 'картоплі',
  [BAKED_POTATO]: 'печеної картоплі',
  [MEAT]: 'сирого м\'яса',
  [BAKED_MEAT]: 'печеного м\'яса',
  [GRAIN]: 'зерна',
  [STRAW]: 'соломи',
  [COAL]: 'вугілля',
  [IRON_ORE]: 'залізної руди',
  [IRON]: 'заліза',
  [SWORD]: 'мечів',
  [SPEAR]: 'списів',
  [BOW]: 'луків',
  [WOOD]: 'колод',
};

/** What was stolen: "вкрав пшеницю", "хотів вкрасти хліб". */
export const ITEM_ACC: Record<number, string> = {
  [LOG]: 'дубові колоди',
  [FIR_LOG]: 'ялинові колоди',
  [PALM_LOG]: 'пальмові колоди',
  [SEED]: 'насіння',
  [WHEAT]: 'пшеницю',
  [STONE]: 'каміння',
  [SANDSTONE]: 'пісковик',
  [ANY_STONE]: 'каміння',
  [OAK_SAPLING]: 'саджанці дуба',
  [FIR_SAPLING]: 'саджанці ялини',
  [PALM_SAPLING]: 'саджанці пальми',
  [FLOUR]: 'борошно',
  [BREAD]: 'хліб',
  [FISH]: 'сиру рибу',
  [BAKED_FISH]: 'печену рибу',
  [POTATO]: 'картоплю',
  [BAKED_POTATO]: 'печену картоплю',
  [MEAT]: 'сире м\'ясо',
  [BAKED_MEAT]: 'печене м\'ясо',
  [GRAIN]: 'зерно',
  [STRAW]: 'солому',
  [COAL]: 'вугілля',
  [IRON_ORE]: 'залізну руду',
  [IRON]: 'залізо',
  [SWORD]: 'мечі',
  [SPEAR]: 'списи',
  [BOW]: 'луки',
  [WOOD]: 'колоди',
};

/** "1 колода", "3 колоди", "5 колод". */
export function itemsText(kind: number, n: number): string {
  const name = ITEM_NAMES[kind] ?? ITEM_NAMES[WOOD];
  const m10 = n % 10;
  const m100 = n % 100;
  const word = m10 === 1 && m100 !== 11 ? name.one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? name.few : name.many;
  return `${n} ${word}`;
}

/** The same as what is given or got: "1 колоду", "3 колоди". */
export const itemsTextAcc = (kind: number, n: number): string => itemsText(kind, n).replace(/^(\d+) (\S+)а(?: (\S+)а)?(?= |$)/, (_, count, a, b) => `${count} ${a}у${b ? ` ${b}у` : ''}`);

/** What joins the runs of a cell holding things of different kinds: '-'. */
const JOIN = 45;
/** The most characters a cell takes stored: a run for each thing, of two characters, joined. */
export const CELL_CHARS = 3 * STACK - 1;
/**
 * The most characters a hall's things take stored, as the server checks it:
 * 26 a cell on average (what nine things a cell took at most). A cell of 27
 * things of one kind takes 5 ('F-F-F'), so the whole square stays well within it.
 */
export const ITEMS_CHARS = (3 * RUN - 1) * ZONE_CELLS;

/** Things per cell from their database string; null when it is not one. A kind this version does not know yet reads as nothing. */
export function decodeItems(text: unknown): Items | null {
  if (typeof text !== 'string' || text.length < CORE_CELLS || text.length > CELL_CHARS * ZONE_CELLS) return null;
  const out = noItems();
  let at = 0;
  for (let i = 0; i < ZONE_CELLS; i++) {
    // Nothing stored past the square a city is founded with: nothing lies there.
    if (i === CORE_CELLS && at === text.length) return out;
    if (at >= text.length) return null;
    if (text.charCodeAt(at) === 48) {
      at++;
      continue;
    }
    let n = 0;
    for (;;) {
      if (at >= text.length) return null;
      const c = text.charCodeAt(at++);
      let kind: number;
      let count: number;
      if (c >= 97 && c < 97 + OLD_KINDS * LOW) {
        kind = Math.floor((c - 97) / LOW) + 1;
        count = ((c - 97) % LOW) + 1;
      } else if (c >= 65 && c < 65 + OLD_KINDS * (RUN - LOW)) {
        kind = Math.floor((c - 65) / (RUN - LOW)) + 1;
        count = ((c - 65) % (RUN - LOW)) + LOW + 1;
      } else if (c >= 49 && c <= 57 && at < text.length) {
        // How many, then which kind.
        count = c - 48;
        const k = text.charCodeAt(at++) - 97;
        if (k < 0 || k >= ITEM_KINDS - OLD_KINDS) return null;
        kind = OLD_KINDS + 1 + k;
      } else return null;
      if (KNOWN_ITEMS.includes(kind)) for (let k = 0; k < count && n < STACK; k++) out[i * STACK + n++] = kind;
      // More runs on the same cell.
      if (at < text.length && text.charCodeAt(at) === JOIN) at++;
      else break;
    }
  }
  return at === text.length ? out : null;
}

/** The stored form of `count` things of `kind`: a letter, or for the later kinds how many and a letter. */
export function itemChar(kind: number, count: number): string {
  if (count <= 0 || kind <= 0) return '0';
  const n = Math.min(RUN, count);
  if (kind > OLD_KINDS) return String(n) + String.fromCharCode(97 + kind - OLD_KINDS - 1);
  return n <= LOW ? String.fromCharCode(97 + (kind - 1) * LOW + n - 1) : String.fromCharCode(65 + (kind - 1) * (RUN - LOW) + n - LOW - 1);
}

/** The stored form of the things on every cell: a run for each kind in the order they lie (a cell of one kind as it always was). */
export function encodeItems(items: Items): string {
  let out = '';
  let n = CORE_CELLS;
  for (let i = CORE_CELLS; i < ZONE_CELLS; i++) if (items[i * STACK]) n = ZONE_CELLS;
  for (let i = 0; i < n; i++) {
    let k = 0;
    let cell = '';
    while (k < STACK && items[i * STACK + k]) {
      const kind = items[i * STACK + k];
      let n = 1;
      while (k + n < STACK && n < RUN && items[i * STACK + k + n] === kind) n++;
      cell += (cell ? '-' : '') + itemChar(kind, n);
      k += n;
    }
    out += cell || '0';
  }
  return out;
}

/** Whether there is anything anywhere. */
export const anyItems = (items: Items | null | undefined) => !!items && items.some((v) => v !== 0);

/** Where the middles of a warehouse cell's nine piles lie across it and down it (from its north-west corner), clear of the warehouse's edge. */
const PILE_X = [0.2, 0.5, 0.8];
const PILE_Y = [0.215, 0.505, 0.795];

/**
 * The middle of the pile the k-th thing kept on a warehouse's cell `i` lies
 * in (cells relative to the hall's centre cell's corner): pile k / 3 of a
 * 3×3 grid of them, row by row from the back. Where in its pile it lies (two
 * side by side below, one on top) is the picture's to say (see drawItems).
 */
export function itemSpot(i: number, k: number): Point {
  const dc = CELL_DC[i];
  const dr = CELL_DR[i];
  const pile = Math.floor(k / PILE) % PILES;
  return [dc + PILE_X[pile % 3], dr + PILE_Y[Math.floor(pile / 3)]];
}

/** A number from a cell, a place on it and a salt, 0–1: where things lie when nobody saw them put down. */
export function scatter(i: number, k: number, salt: number): number {
  let h = Math.imul(i * 31 + k * 7919 + salt * 104729, 2654435761) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519) >>> 0;
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

/**
 * Where the k-th thing lying loose on cell `i` lies when nobody saw it put
 * down, and the way it lies (x, y as itemSpot, radians): the up to
 * GROUND_STACK of a cell well apart round its middle, clear of each other
 * and of the cells around.
 */
export function looseSpot(i: number, k: number): [number, number, number] {
  const dc = CELL_DC[i];
  const dr = CELL_DR[i];
  const angle = (scatter(i, 0, 1) + k / GROUND_STACK) * Math.PI * 2 + (scatter(i, k, 2) - 0.5) * 0.6;
  const r = 0.2 + scatter(i, k, 3) * 0.1;
  return [dc + 0.5 + Math.cos(angle) * r, dr + 0.5 + Math.sin(angle) * r, scatter(i, k, 99) * Math.PI * 2];
}
