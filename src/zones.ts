import { ALL_CELLS, CELL_DC, CELL_DR, cellIndex, CORE_CELLS, onLand, stepFrom, WAY_R } from './cells';
import { HALL_SIZE } from './config';
import { inLand, wrapDx } from './territory';

// Zones, roads and buildings: a country marks cells of its territory for
// homes (residential) or for shops and offices (commercial), plans roads and
// farms, and marks fields by its farms. Each town hall keeps one grid of the
// cells around it (numbered as in cells.ts), a byte per cell, stored in the
// database as a string of one character per cell (zones/<uid>/<hall key>):
// '0'-'9', then 'a'-'z'; the cells past the land a city is founded with
// are left out while there is nothing on them.
// People tread planned road into road as they walk it; builders fell the
// trees where something is to stand, put up homes on residential plots and
// build planned farms and sawmills; a farm's workers till its fields and sow
// those marked to sow, a sawmill's fell the trees around it, and carriers
// stack what lies about on the warehouses' ground. The grid then says what
// stands where.
//
// A building that takes more than one cell is stored at its north-west cell
// (its anchor), whose kind says its shape (and for a home what wood it was
// built of); its other cells are parts.

/** What a cell holds: see the constants below (0 none). */
export type ZoneKind = number;
export const RESIDENTIAL = 1;
export const COMMERCIAL = 2;
export const ROAD = 3;
export const ROAD_PLAN = 4;
/** Homes, by their anchor: 1 × 1, 2 × 1 (two cells across), 1 × 2 (two down) and 2 × 2 cells; one person a cell. */
export const HOME = 5;
export const HOME_WIDE = 6;
export const HOME_TALL = 7;
export const HOME_BIG = 8;
/** A cell of a home other than its anchor. */
export const HOME_PART = 9;
/** Farms, by their anchor: planned (waiting for builders) or built, 3 × 2 (wide) or 2 × 3 (tall) cells, built ones with or without their worker. */
export const FARM_PLAN_WIDE = 10;
export const FARM_PLAN_TALL = 11;
export const FARM_WIDE = 12;
export const FARM_TALL = 13;
export const FARM_WIDE_WORKED = 14;
export const FARM_TALL_WORKED = 15;
/** A field by a farm: marked, and tilled by the farm's workers. */
export const FIELD = 16;
export const FIELD_TILLED = 17;
/** A cell of a farm or a sawmill other than its anchor. */
export const FARM_PART = 18;
/** A sawmill of 2 × 2 cells, by its anchor: planned, and built. */
export const SAWMILL_PLAN = 19;
export const SAWMILL = 20;
/** A cell of a warehouse: ground marked for the carriers to stack things on. */
export const WAREHOUSE = 21;
/** A tilled field marked to be sown, and a sown one. */
export const FIELD_TO_SOW = 22;
export const FIELD_SOWN = 23;
/**
 * Homes built of logs, by their anchor: of oak, fir and palm (the order of
 * WOODS in items.ts), each of the four shapes above in their order. Homes of
 * the kinds above went up before homes took logs, and look the way of their
 * land.
 */
export const HOME_OF_WOOD = 24;
/** Woods a home can be built of. */
export const HOME_WOODS = 3;
/**
 * A mill (it grinds sheaves of wheat into flour) and a bakery (it bakes
 * flour into bread), 2 × 2 cells each, by their anchor: planned, and built.
 * Stored as capitals 'A'-'D'.
 */
export const MILL_PLAN = 36;
export const MILL = 37;
export const BAKERY_PLAN = 38;
export const BAKERY = 39;
/**
 * A fishing port of 2 × 4 cells (or 4 × 2), by its anchor: planned, then
 * built, each by the side its shore end faces (north, east, south, west, the
 * order of SHORES). It is a wooden pier on the water, its shore end made
 * fast to the shore, where road leads onto it, and the fishers' hut at its
 * far end. Stored as capitals 'E'-'L'.
 */
export const PORT_PLAN = 40;
export const PORT = 44;
/** The side of a port that is made fast to the shore: north, east, south, west. */
export const SHORES = 4;
/**
 * Mills, bakeries, farms and ports (fishing piers) of any size from 1 × 1
 * to 3 × 3 cells (WORK_MAX), with their door on any side (a pier: the side
 * made fast to the shore). The anchor (north-west cell) says what it is,
 * whether it is built, and which side its door is on: WORK_ANCHOR + 8 ×
 * (0 mill, 1 bakery, 2 farm, 3 port, 4 sawmill) + 4 × (0 planned, 1 built) + door
 * (0 north, 1 east, 2 south, 3 west). Its other cells say which way its anchor lies: the
 * rest of its top row WORK_PART_W (the anchor is to the west), the rows
 * below WORK_PART_N (it is to the north), so its size reads off the grid
 * alone. Stored as capitals 'M'-'Z' and then the characters of EXTRA_CHARS.
 * Barracks, mines and smithies go the same way, their anchors after the kinds
 * of pasture (BARRACKS_ANCHOR, MINE_ANCHOR, SMITHY_ANCHOR and DISTRICT_ANCHOR on).
 */
export const WORK_PART_W = 48;
export const WORK_PART_N = 49;
export const WORK_ANCHOR = 50;
/** Kinds of working buildings of any size, in the order of their anchors. */
export const FREE_WORKS = ['mill', 'bakery', 'farm', 'port', 'sawmill', 'barracks', 'mine', 'smithy', 'district'] as const;
export type FreeWork = (typeof FREE_WORKS)[number];
/** Cells across and down a working building of any size takes at most (and 1 at least). */
export const WORK_MAX = 3;
/** Cells a pier made of an old port (see modernized) takes along its length; it is 2 across then. */
export const PORT_LONG = 4;
/** Doors: north, east, south, west. */
export const DOORS = 4;
/** The anchor's kind of a working building of any size. */
export const workAnchor = (kind: FreeWork, built: boolean, door: number) =>
  (kind === 'barracks' ? BARRACKS_ANCHOR : kind === 'mine' ? MINE_ANCHOR : kind === 'smithy' ? SMITHY_ANCHOR : kind === 'district' ? DISTRICT_ANCHOR : WORK_ANCHOR + FREE_WORKS.indexOf(kind) * 8) + (built ? 4 : 0) + (((door % DOORS) + DOORS) % DOORS);
/** Whether a kind is the anchor of a working building (or barracks) of any size. */
export const isWorkAnchor = (kind: number) => (kind >= WORK_ANCHOR && kind < PASTURE_PLAN) || (kind >= BARRACKS_ANCHOR && kind < DISTRICT_ANCHOR + 8);
/**
 * A farm's pasture outside its walls, a cell each (see pasture.ts): fenced
 * ground to be, fenced ground, and a feeder to be built and built on it.
 * They are tied to their farm as fields are.
 */
export const PASTURE_PLAN = 90;
export const PASTURE = 91;
export const FEEDER_PLAN = 92;
export const FEEDER = 93;
export const isPasture = (kind: number) => kind >= PASTURE_PLAN && kind <= FEEDER;
/** Barracks, by their anchor: 4 × (0 planned, 1 built) + the side their door is on, as for WORK_ANCHOR. */
export const BARRACKS_ANCHOR = 94;
/** A mine, by its anchor, likewise: 4 × (0 planned, 1 built) + the side its door is on. */
export const MINE_ANCHOR = 102;
/** A smithy, by its anchor, likewise. */
export const SMITHY_ANCHOR = 110;
/** A district office (see districts.ts), by its anchor, likewise. */
export const DISTRICT_ANCHOR = 118;
/** Kinds stored as 'a'-'z'; those after them are capitals, 'A' on, and after 'Z' the characters of EXTRA_CHARS. */
const LOWER_KINDS = 36;
const CAPITAL_KINDS = 26;
const EXTRA_CHARS = "_~+=!#$%&()*,.:;<>?@{}|^`'[]ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖØÙÚÛÜÝÞßàáâãä";
/** How many kinds there are: the database takes '0'-'9', 'a'-'z', 'A'-'Z' and the characters of EXTRA_CHARS. */
export const ZONE_KINDS = DISTRICT_ANCHOR + 8;
/** How far from its farm (in cells beyond its walls' cells) a field may be. */
export const FIELD_REACH = 3;
/** Cells across and down of a sawmill, and of a mill or a bakery. */
export const SAWMILL_SIZE = 2;
export const SHOP_SIZE = 2;
/** How far round a working building (in cells beyond its own cells) its workers lay down what they make, unless its player marked a work zone. */
export const YARD = 2;
/** Workers the steward sends to a working building at first, before the rest of the town is seen to. */
export const SLOTS = 3;
/** The most workers a working building keeps: a player may want as many as they like, this is only as far as the database counts. */
export const MAX_SLOTS = 999;
/** The most it kept before the database took MAX_SLOTS (see Game.crowdReady). */
export const OLD_MAX_SLOTS = 9;

/** Every cell a city's land can take in, as far as its district offices can carry its border (see cells.ts). */
export const ZONE_CELLS = ALL_CELLS;

/** A hall's zones: ZONE_CELLS bytes, by cell number (see cells.ts). */
export type ZoneGrid = Uint8Array;

const HALF = (HALL_SIZE - 1) / 2;

/** Whether a cell kind is road, built or planned. */
export const isRoad = (kind: number) => kind === ROAD || kind === ROAD_PLAN;
/** Whether a cell kind is a home's anchor, and whether it is part of a home (its anchor or another of its cells). */
export const isHomeAnchor = (kind: number) => (kind >= HOME && kind <= HOME_BIG) || (kind >= HOME_OF_WOOD && kind < HOME_OF_WOOD + 4 * HOME_WOODS);
export const isHome = (kind: number) => kind === HOME_PART || isHomeAnchor(kind);
/** Whether a cell is part of a farm, planned or built (a farm's other cells are shared with sawmills). */
export const isFarm = (kind: number) => (kind >= FARM_PLAN_WIDE && kind <= FARM_TALL_WORKED) || kind === FARM_PART;
export const isField = (kind: number) => kind === FIELD || kind === FIELD_TILLED || kind === FIELD_TO_SOW || kind === FIELD_SOWN;
/** Whether a cell is open to build on: empty, or a zone with nothing on it yet. */
export const isFree = (kind: number) => kind <= COMMERCIAL;

/** What can be marked over an area: homes, shops, or a warehouse. */
export type MarkKind = typeof RESIDENTIAL | typeof COMMERCIAL | typeof WAREHOUSE;

/** Whether a cell kind belongs to the zone `kind` marks: homes stand on residential plots. */
export const inZone = (cell: number, kind: MarkKind) => cell === kind || (kind === RESIDENTIAL && isHome(cell));

/** Masks already worked out, by grid, with the checksum of the grid they came from. */
const masks = new WeakMap<ZoneGrid, { sum: number; mask: Uint8Array }>();
const ALL_TREES = new Uint8Array(0);

/**
 * Per cell, 1 where trees still stand until they are felled: where nothing
 * stands yet (open land, an empty plot, planned road, a marked field, a
 * warehouse's ground, a planned farm or sawmill). Where something was built
 * or tilled they were felled for it. An empty array for no grid: trees
 * stand everywhere (see keepsTrees).
 */
export function treeMask(grid: ZoneGrid | null | undefined): Uint8Array {
  if (!grid) return ALL_TREES;
  const sum = checksum(grid);
  const known = masks.get(grid);
  if (known && known.sum === sum) return known.mask;
  const layout = layoutOf(grid);
  const mask = new Uint8Array(ZONE_CELLS);
  for (let i = 0; i < ZONE_CELLS; i++) {
    const kind = grid[i];
    if (kind === 0 || kind === RESIDENTIAL || kind === ROAD_PLAN || kind === FIELD || kind === WAREHOUSE || kind === PASTURE_PLAN) mask[i] = 1;
    else if (kind === FARM_PLAN_WIDE || kind === FARM_PLAN_TALL || kind === SAWMILL_PLAN || kind === MILL_PLAN || kind === BAKERY_PLAN) mask[i] = 1;
    else if (kind === FARM_PART || kind === WORK_PART_W || kind === WORK_PART_N || isWorkAnchor(kind)) {
      const b = layout.at[i] >= 0 ? layout.buildings[layout.at[i]] : null;
      mask[i] = b && b.planned ? 1 : 0;
    }
  }
  masks.set(grid, { sum, mask });
  return mask;
}

/**
 * Whether a cell of a kind is open ground still, with the boulders and the
 * planted trees on it: nothing marked there, or only road planned or a plot
 * for homes, whose builders clear it first (and bring what they clear off home).
 */
export const openGround = (kind: number) => kind === 0 || toClear(kind);

/** Whether a cell of a kind waits for builders who clear all that is in their way there: planned road, a plot for homes. */
export const toClear = (kind: number) => kind === ROAD_PLAN || kind === RESIDENTIAL;

/** Whether trees still stand on cell `i` until felled, by a mask from treeMask. */
export const keepsTrees = (mask: Uint8Array, i: number) => mask.length === 0 || mask[i] === 1;

/** Home shapes in the order of their kinds: 1 × 1, 2 × 1, 1 × 2, 2 × 2. */
const HOME_SHAPES: [number, number][] = [
  [1, 1],
  [2, 1],
  [1, 2],
  [2, 2],
];
/** Cells across and down of a home of a kind (its anchor). */
export function homeSize(kind: number): [number, number] {
  const shape = kind >= HOME_OF_WOOD ? (kind - HOME_OF_WOOD) % 4 : kind - HOME;
  return HOME_SHAPES[shape] ?? [1, 1];
}
/** The kind of a home of a size, built of a wood (1 oak, 2 fir, 3 palm; 0 for homes from before homes took logs). */
export function homeKind(w: number, h: number, wood = 0): number {
  const shape = w === 2 ? (h === 2 ? 3 : 1) : h === 2 ? 2 : 0;
  return wood >= 1 && wood <= HOME_WOODS ? HOME_OF_WOOD + (wood - 1) * 4 + shape : HOME + shape;
}
/** The wood a home (by its anchor's kind) was built of: 1 oak, 2 fir, 3 palm, 0 none known. */
export const homeWood = (kind: number) => (kind >= HOME_OF_WOOD && kind < HOME_OF_WOOD + 4 * HOME_WOODS ? Math.floor((kind - HOME_OF_WOOD) / 4) + 1 : 0);
/** Cells across and down of a farm: 3 × 2 lying wide, 2 × 3 standing tall. */
export const farmSize = (wide: boolean): [number, number] => (wide ? [3, 2] : [2, 3]);
/** Cells across and down of a port made fast to the shore on side `shore` (0 north, 1 east, 2 south, 3 west): it reaches out from the shore. */
export const portSize = (shore: number): [number, number] => (shore % 2 ? [4, 2] : [2, 4]);
/** Whether cell (x, y) of a port's w × h cells (from its north-west one) is at its shore end, where road leads onto it. */
export const onQuay = (shore: number, x: number, y: number, w: number, h: number) =>
  shore === 0 ? y === 0 : shore === 1 ? x === w - 1 : shore === 2 ? y === h - 1 : x === 0;
const farmWide = (kind: number) => kind === FARM_PLAN_WIDE || kind === FARM_WIDE || kind === FARM_WIDE_WORKED;

/** Index of a cell in a hall's grid, or -1 further than its people walk. */
export function zoneIndex(hall: { col: number; row: number }, col: number, row: number): number {
  return cellIndex(wrapDx(col - hall.col), row - hall.row);
}

/** The cell (column wrapped to the hall's side of the date line) of an index in a hall's grid. */
export function zoneCell(hall: { col: number; row: number }, index: number): { col: number; row: number } {
  return {
    col: hall.col + CELL_DC[index],
    row: hall.row + CELL_DR[index],
  };
}

export function zoneAt(grid: ZoneGrid | null | undefined, hall: { col: number; row: number }, col: number, row: number): ZoneKind {
  if (!grid) return 0;
  const i = zoneIndex(hall, col, row);
  return i < 0 ? 0 : grid[i];
}

/** The character a kind is stored as. */
export const kindChar = (kind: number) =>
  kind < 10
    ? String(kind)
    : kind < LOWER_KINDS
      ? String.fromCharCode(87 + kind)
      : kind < LOWER_KINDS + CAPITAL_KINDS
        ? String.fromCharCode(65 + kind - LOWER_KINDS)
        : EXTRA_CHARS[kind - LOWER_KINDS - CAPITAL_KINDS];

export function encodeZones(grid: ZoneGrid): string {
  let out = '';
  const n = storedCells(grid);
  for (let i = 0; i < n; i++) out += kindChar(grid[i]);
  return out;
}

/** How many cells of a grid are stored: the square a city is founded with alone, while there is nothing past it. */
export function storedCells(grid: ArrayLike<number>): number {
  for (let i = CORE_CELLS; i < ZONE_CELLS; i++) if (grid[i]) return ZONE_CELLS;
  return CORE_CELLS;
}
/** Whether a stored string has a character for every cell, or for every one of the square a city is founded with. */
export const isCellsText = (text: unknown): text is string => typeof text === 'string' && (text.length === CORE_CELLS || text.length === ZONE_CELLS);

/**
 * A grid from its database string; null when the string is not one. A
 * kind this version does not know yet (from a newer one: a letter past the
 * known ones, or a capital) reads as empty.
 */
export function decodeZones(text: unknown): ZoneGrid | null {
  if (!isCellsText(text)) return null;
  const grid = new Uint8Array(ZONE_CELLS);
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    const extra = EXTRA_CHARS.indexOf(text[i]);
    const v =
      c >= 48 && c <= 57
        ? c - 48
        : c >= 97 && c <= 122
          ? c - 87
          : c >= 65 && c <= 90
            ? c - 65 + LOWER_KINDS
            : extra >= 0
              ? extra + LOWER_KINDS + CAPITAL_KINDS
              : -1;
    if (v < 0) return null;
    grid[i] = v;
  }
  return grid;
}

export function zoneCount(grid: ZoneGrid | null | undefined, kind: ZoneKind): number {
  if (!grid) return 0;
  let n = 0;
  for (let i = 0; i < grid.length; i++) if (grid[i] === kind) n++;
  return n;
}

/** Cells of road, built or planned. */
export function roadCount(grid: ZoneGrid | null | undefined): number {
  return zoneCount(grid, ROAD) + zoneCount(grid, ROAD_PLAN);
}

// Buildings

/** Workshops: a mill grinds wheat into flour, a bakery bakes flour into bread, a smithy smelts iron and makes weapons, a port's fishers catch fish and a mine's miners dig up what lies under it (out of nothing brought). */
export type Workshop = 'mill' | 'bakery' | 'port' | 'mine' | 'smithy';
export const isWorkshop = (kind: string): kind is Workshop => kind === 'mill' || kind === 'bakery' || kind === 'port' || kind === 'mine' || kind === 'smithy';
/** Buildings with slots for workers: farms, sawmills, mills, bakeries, ports, mines and smithies. */
export type WorkKind = 'farm' | 'sawmill' | 'district' | Workshop;
export const isWorkplace = (kind: string): kind is WorkKind => kind === 'farm' || kind === 'sawmill' || kind === 'district' || isWorkshop(kind);
/** Buildings put up where the player places them: those with workers, and barracks (their soldiers are no workers, see army.ts). */
export type PlacedKind = WorkKind | 'barracks';
export const isPlaced = (kind: string): kind is PlacedKind => kind === 'barracks' || isWorkplace(kind);

/** A building on a hall's grid: a home, a shop (one per commercial cell), a farm, a sawmill, a mill, a bakery or barracks. */
export interface Building {
  kind: 'home' | 'shop' | PlacedKind;
  /** Its north-west cell, and that cell relative to the hall's centre cell. */
  anchor: number;
  dc: number;
  dr: number;
  /** Cells across and down. */
  w: number;
  h: number;
  /** A farm or sawmill still to be built. */
  planned: boolean;
  /** A farm given its worker the old way (before slots): one worker unless its slots say otherwise. */
  worked: boolean;
  /** A home: the wood it was built of (see homeWood; 0 none known). */
  wood?: number;
  /** A home: the side its builders put its door on (0 north, 1 east, 2 south, 3 west), see homeDoor. */
  entry?: number;
  /** A port: the side made fast to the shore (see SHORES). */
  shore?: number;
  /** A mill, a bakery or a farm of any size (see WORK_ANCHOR): the side its door is on (0 north, 1 east, 2 south, 3 west). Others have theirs to the south. */
  door?: number;
  /** A mill, a bakery, a farm or a pier of any size (see WORK_ANCHOR), not one of the old fixed sizes. */
  free?: boolean;
  /** One of any size: where along that side its door is, in half cells, once its hall's stores say (see placeDoors in buildings.ts); none, in the middle. */
  doorPos?: number;
  cells: number[];
}

/** The buildings on a grid, and which one stands on each cell. */
export interface Layout {
  buildings: Building[];
  /** Per cell: the index in `buildings` of what stands there, or -1. */
  at: Int16Array;
}

/** Layouts already read, by grid, with a checksum of the grid they were read from (in case a grid is changed in place). */
const layouts = new WeakMap<ZoneGrid, { sum: number; layout: Layout }>();
const EMPTY: Layout = { buildings: [], at: new Int16Array(ZONE_CELLS).fill(-1) };

function checksum(grid: ZoneGrid): number {
  let h = 2166136261;
  // Four cells at a time: this is done over and over.
  const words = grid.byteOffset & 3 ? 0 : grid.length >> 2;
  if (words) {
    const four = new Uint32Array(grid.buffer, grid.byteOffset, words);
    for (let k = 0; k < words; k++) {
      h = Math.imul(h ^ four[k], 16777619);
      h ^= h >>> 15;
    }
  }
  for (let i = words * 4; i < grid.length; i++) h = Math.imul(h ^ grid[i], 16777619);
  return h;
}

/**
 * The buildings on a grid, read from their anchors. A building whose cells
 * are not all its parts (a broken grid) does not count; a home that lost a
 * part stands as a 1 × 1 home.
 */
export function layoutOf(grid: ZoneGrid | null | undefined): Layout {
  if (!grid) return EMPTY;
  const sum = checksum(grid);
  const known = layouts.get(grid);
  if (known && known.sum === sum) return known.layout;
  const buildings: Building[] = [];
  const at = new Int16Array(ZONE_CELLS).fill(-1);
  const take = (b: Omit<Building, 'cells'>, part: number): boolean => {
    const cells: number[] = [];
    for (let r = 0; r < b.h; r++) {
      for (let c = 0; c < b.w; c++) {
        const i = stepFrom(b.anchor, c, r);
        if (i < 0) return false;
        if (i !== b.anchor && (grid[i] !== part || at[i] >= 0)) return false;
        cells.push(i);
      }
    }
    for (const i of cells) at[i] = buildings.length;
    buildings.push({ ...b, cells });
    return true;
  };
  // A working building of any size: its top row WORK_PART_W, the rows below WORK_PART_N.
  const takeWork = (b: Omit<Building, 'cells'>): boolean => {
    const cells: number[] = [];
    for (let r = 0; r < b.h; r++) {
      for (let c = 0; c < b.w; c++) {
        const i = stepFrom(b.anchor, c, r);
        if (i < 0) return false;
        if (i !== b.anchor && (grid[i] !== (r === 0 ? WORK_PART_W : WORK_PART_N) || at[i] >= 0)) return false;
        cells.push(i);
      }
    }
    for (const i of cells) at[i] = buildings.length;
    buildings.push({ ...b, cells });
    return true;
  };
  for (let i = 0; i < ZONE_CELLS; i++) {
    const kind = grid[i];
    if (!kind) continue;
    const base = { anchor: i, dc: CELL_DC[i], dr: CELL_DR[i], planned: false, worked: false };
    if (isHomeAnchor(kind)) {
      const [w, h] = homeSize(kind);
      const wood = homeWood(kind);
      if (!take({ ...base, kind: 'home', w, h, wood }, HOME_PART)) take({ ...base, kind: 'home', w: 1, h: 1, wood }, HOME_PART);
    } else if (kind === COMMERCIAL) {
      take({ ...base, kind: 'shop', w: 1, h: 1 }, -1);
    } else if (kind >= FARM_PLAN_WIDE && kind <= FARM_TALL_WORKED) {
      const [w, h] = farmSize(farmWide(kind));
      take({ ...base, kind: 'farm', w, h, planned: kind <= FARM_PLAN_TALL, worked: kind >= FARM_WIDE_WORKED }, FARM_PART);
    } else if (kind === SAWMILL_PLAN || kind === SAWMILL) {
      take({ ...base, kind: 'sawmill', w: SAWMILL_SIZE, h: SAWMILL_SIZE, planned: kind === SAWMILL_PLAN }, FARM_PART);
    } else if (kind >= MILL_PLAN && kind <= BAKERY) {
      take({ ...base, kind: kind <= MILL ? 'mill' : 'bakery', w: SHOP_SIZE, h: SHOP_SIZE, planned: kind === MILL_PLAN || kind === BAKERY_PLAN }, FARM_PART);
    } else if (isWorkAnchor(kind)) {
      const k = kind >= DISTRICT_ANCHOR ? FREE_WORKS.indexOf('district') * 8 + kind - DISTRICT_ANCHOR : kind >= SMITHY_ANCHOR ? FREE_WORKS.indexOf('smithy') * 8 + kind - SMITHY_ANCHOR : kind >= MINE_ANCHOR ? FREE_WORKS.indexOf('mine') * 8 + kind - MINE_ANCHOR : kind >= BARRACKS_ANCHOR ? FREE_WORKS.indexOf('barracks') * 8 + kind - BARRACKS_ANCHOR : kind - WORK_ANCHOR;
      const what = FREE_WORKS[Math.floor(k / 8)];
      // Its size: its top row runs east while the cells say its anchor is to the west, its first column south while they say it is to the north.
      // A pier made of an old port (see modernized) may be PORT_LONG long one way, and then 2 across.
      const pier = what === 'port';
      const isPart = (j: number, part: number) => j >= 0 && grid[j] === part && at[j] < 0;
      let w = 1;
      while (w < (pier ? PORT_LONG : WORK_MAX) && isPart(stepFrom(i, w, 0), WORK_PART_W)) w++;
      const most = pier ? (w > WORK_MAX ? 2 : w === WORK_MAX ? WORK_MAX : PORT_LONG) : WORK_MAX;
      let h = 1;
      while (h < most && isPart(stepFrom(i, 0, h), WORK_PART_N)) h++;
      // A pier's "door" is the side made fast to the shore: it keeps that as a port does.
      const b = { ...base, kind: what, planned: k % 8 < 4, free: true, ...(what === 'port' ? { shore: k % 4 } : { door: k % 4 }) };
      // A row below the first that is not all the building's own makes it shorter.
      while (h > 1 && !takeWork({ ...b, w, h })) h--;
      if (h === 1) takeWork({ ...b, w, h });
    } else if (kind >= PORT_PLAN && kind < PORT + SHORES) {
      const shore = (kind - PORT_PLAN) % SHORES;
      const [w, h] = portSize(shore);
      take({ ...base, kind: 'port', w, h, shore, planned: kind < PORT }, FARM_PART);
    }
  }
  for (const b of buildings) if (b.kind === 'home') b.entry = homeDoor(grid, at, b);
  const layout = { buildings, at };
  layouts.set(grid, { sum, layout });
  return layout;
}

/**
 * The side the builders put a home's door on (0 north, 1 east, 2 south, 3
 * west): any side they like, each home its own way, but onto open ground
 * rather than into a neighbour's wall. A road by it is best, then open
 * ground, then a plot that may yet be built on; between sides as good, its
 * own taste (from where it stands) decides. Read from the grid alone, so
 * every player sees the same door.
 */
export function homeDoor(grid: ZoneGrid, at: Int16Array, b: { anchor: number; w: number; h: number }): number {
  const x = CELL_DC[b.anchor];
  const y = CELL_DR[b.anchor];
  const worth = (cx: number, cy: number) => {
    const i = cellIndex(cx, cy);
    if (i < 0) return 0;
    if (at[i] >= 0) return 0;
    const kind = grid[i];
    if (isRoad(kind)) return 4;
    if (kind === RESIDENTIAL) return 1;
    if (isField(kind)) return 1;
    return 2;
  };
  // Its taste: an order of the four sides of its own, from its place.
  let hash = Math.imul(b.anchor ^ 0x9e3779b9, 0x85ebca6b) >>> 0;
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35) >>> 0;
  const first = hash % 4;
  const turn = (hash >>> 4) & 1 ? 1 : 3;
  let best = 2;
  let bestWorth = -1;
  for (let k = 0; k < 4; k++) {
    const side = (first + k * turn) % 4;
    // The cells just outside that side; the door opens onto the middle of it, so those nearest the middle count most.
    let w = 0;
    const len = side % 2 ? b.h : b.w;
    for (let t = 0; t < len; t++) {
      const [cx, cy] = side === 0 ? [x + t, y - 1] : side === 2 ? [x + t, y + b.h] : side === 1 ? [x + b.w, y + t] : [x - 1, y + t];
      w = Math.max(w, worth(cx, cy));
    }
    if (w > bestWorth) {
      bestWorth = w;
      best = side;
    }
  }
  return best;
}

/** People a home has room for: one a cell. */
export const homeRoom = (b: Building) => b.w * b.h;

/** The cells a building of `w` × `h` cells with its north-west cell at `anchor` would take, or null where it would reach further than a city can. */
export function footprint(anchor: number, w: number, h: number): number[] | null {
  if (anchor < 0) return null;
  const cells: number[] = [];
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const i = stepFrom(anchor, c, r);
      if (i < 0) return null;
      cells.push(i);
    }
  }
  return cells;
}

/** The grid with a finished home of `w` × `h` cells on the residential plots from `anchor` (of a wood, see homeKind). */
export function withHome(grid: ZoneGrid, anchor: number, w: number, h: number, wood = 0): ZoneGrid {
  const out = grid.slice();
  for (const i of footprint(anchor, w, h) ?? []) out[i] = i === anchor ? homeKind(w, h, wood) : HOME_PART;
  return out;
}

/** How far a cell is from a building, in cells beyond the building's own cells (0 on it). */
export function gapTo(b: Building, index: number): number {
  const x = CELL_DC[index];
  const y = CELL_DR[index];
  return Math.max(0, b.dc - x, x - (b.dc + b.w - 1), b.dr - y, y - (b.dr + b.h - 1));
}

/**
 * Which farm each field cell is tied to (by the farm's north-west cell): a
 * field is its farm's wherever it lies in the country, the farm it was
 * marked from (see StoreData.fields). Fields marked before fields were tied
 * go to the nearest farm within FIELD_REACH.
 */
export type FieldTies = ReadonlyMap<number, number>;

/** The farm a field cell belongs to (its index in the layout): the farm it is tied to, else the nearest one within FIELD_REACH (the first, when two are as near), or -1. */
export function farmOf(layout: Layout, index: number, ties?: FieldTies | null): number {
  const tied = ties?.get(index);
  if (tied !== undefined) {
    const k = layout.at[tied];
    if (k >= 0 && layout.buildings[k].kind === 'farm' && layout.buildings[k].anchor === tied) return k;
  }
  let best = -1;
  let bestGap = FIELD_REACH + 1;
  layout.buildings.forEach((b, k) => {
    if (b.kind !== 'farm') return;
    const gap = gapTo(b, index);
    if (gap < bestGap) {
      bestGap = gap;
      best = k;
    }
  });
  return best;
}

/** The field cells of the farm at `anchor`: marked and sown. */
export function fieldsOf(grid: ZoneGrid | null | undefined, anchor: number, ties?: FieldTies | null): number[] {
  if (!grid) return [];
  const layout = layoutOf(grid);
  const farm = layout.at[anchor];
  if (farm < 0) return [];
  const out: number[] = [];
  for (let i = 0; i < ZONE_CELLS; i++) if (isField(grid[i]) && farmOf(layout, i, ties) === farm) out.push(i);
  return out;
}

/**
 * Whether a cell may take a zone: inside the hall's territory, on flat land
 * (code 1–3; not water, not mountains), and not under the town hall itself.
 */
export function zoneable(hall: { col: number; row: number }, col: number, row: number, code: (col: number, row: number) => number): boolean {
  if (!inLand(hall, col, row)) return false;
  if (Math.abs(wrapDx(col - hall.col)) <= HALF && Math.abs(row - hall.row) <= HALF) return false;
  const c = code(col, row);
  return c >= 1 && c <= 3;
}

/** A rectangle of cells between two corners picked on the map (either order). */
export interface CellRect {
  col0: number;
  row0: number;
  col1: number;
  row1: number;
}

/** The cells of a rectangle as far as the hall's people walk, its land or not: each as its index and cell. */
export function rectCells(hall: { col: number; row: number }, rect: CellRect): { i: number; col: number; row: number }[] {
  // Corners relative to the hall, so a rectangle across the date line works too.
  const a = wrapDx(rect.col0 - hall.col);
  const b = wrapDx(rect.col1 - hall.col);
  const dc0 = Math.max(-WAY_R, Math.min(a, b));
  const dc1 = Math.min(WAY_R, Math.max(a, b));
  const dr0 = Math.max(-WAY_R, Math.min(rect.row0, rect.row1) - hall.row);
  const dr1 = Math.min(WAY_R, Math.max(rect.row0, rect.row1) - hall.row);
  const out: { i: number; col: number; row: number }[] = [];
  for (let dr = dr0; dr <= dr1; dr++) {
    for (let dc = dc0; dc <= dc1; dc++) {
      const i = cellIndex(dc, dr);
      if (i >= 0) out.push({ i, col: hall.col + dc, row: hall.row + dr });
    }
  }
  return out;
}

/**
 * The grid after marking every cell of `rect` that may take a zone as `kind`
 * (what stands or is planned there stays as it is), or, when `erase` is set,
 * after clearing the cells of `rect` that belong to `kind`: a home there goes
 * too, and the rest of its plot stays residential. The grid passed in is not
 * changed.
 */
export function applyZones(
  grid: ZoneGrid | null | undefined,
  hall: { col: number; row: number },
  rect: CellRect,
  kind: MarkKind,
  erase: boolean,
  code: (col: number, row: number) => number,
): ZoneGrid {
  const out = grid ? grid.slice() : new Uint8Array(ZONE_CELLS);
  const cells = rectCells(hall, rect);
  if (erase) {
    if (kind === RESIDENTIAL) {
      // Homes partly in the rectangle are pulled down to their plots first.
      const layout = layoutOf(grid);
      for (const { i } of cells) {
        const b = layout.at[i] >= 0 ? layout.buildings[layout.at[i]] : null;
        if (b?.kind === 'home') for (const j of b.cells) out[j] = RESIDENTIAL;
      }
    }
    for (const { i } of cells) if (inZone(out[i], kind)) out[i] = 0;
    return out;
  }
  for (const { i, col, row } of cells) if (isFree(out[i]) && zoneable(hall, col, row, code)) out[i] = kind;
  return out;
}

export function sameZones(a: ZoneGrid | null | undefined, b: ZoneGrid | null | undefined): boolean {
  const n = (g: ZoneGrid | null | undefined) => (g && g.some((v) => v !== 0) ? g : null);
  const x = n(a);
  const y = n(b);
  if (!x || !y) return x === y;
  for (let i = 0; i < ZONE_CELLS; i++) if (x[i] !== y[i]) return false;
  return true;
}

/**
 * Whether a cell may take a road: inside the hall's territory, on any land
 * (mountains too, not water), and not under the town hall.
 */
export function roadable(hall: { col: number; row: number }, col: number, row: number, code: (col: number, row: number) => number): boolean {
  if (!inLand(hall, col, row)) return false;
  if (Math.abs(wrapDx(col - hall.col)) <= HALF && Math.abs(row - hall.row) <= HALF) return false;
  return code(col, row) !== 0;
}

/**
 * The grid after planning road on `cells` (in the order they were drawn), and
 * how many cells it planned: people then tread it into road as they walk it.
 * Planned road takes the place of an empty plot or a shop zone, never of a
 * building, a field or a warehouse. With `erase`, it clears road, built or
 * planned, from those cells instead. The grid passed in is not changed.
 */
export function applyRoads(
  grid: ZoneGrid | null | undefined,
  hall: { col: number; row: number },
  cells: { col: number; row: number }[],
  erase: boolean,
  code: (col: number, row: number) => number,
): { grid: ZoneGrid; added: number } {
  const out = grid ? grid.slice() : new Uint8Array(ZONE_CELLS);
  let added = 0;
  for (const { col, row } of cells) {
    const i = zoneIndex(hall, col, row);
    if (i < 0) continue;
    if (erase) {
      if (isRoad(out[i])) out[i] = 0;
    } else if (isFree(out[i]) && roadable(hall, col, row, code)) {
      out[i] = ROAD_PLAN;
      added++;
    }
  }
  return { grid: out, added };
}

/**
 * A farm of 3 × 2 (`wide`) or 2 × 3 cells planned with its north-west cell
 * at (col, row): the grid with it, or null where it does not fit (every cell
 * has to be open flat land of the territory, or a zone with nothing on it).
 */
export function applyFarm(
  grid: ZoneGrid | null | undefined,
  hall: { col: number; row: number },
  col: number,
  row: number,
  wide: boolean,
  code: (col: number, row: number) => number,
): ZoneGrid | null {
  const out = grid ? grid.slice() : new Uint8Array(ZONE_CELLS);
  const [w, h] = farmSize(wide);
  const anchor = zoneIndex(hall, col, row);
  const cells = footprint(anchor, w, h);
  if (!cells) return null;
  for (const i of cells) {
    const { col: c, row: r } = zoneCell(hall, i);
    if (!isFree(out[i]) || !zoneable(hall, c, r, code)) return null;
  }
  for (const i of cells) out[i] = i === anchor ? (wide ? FARM_PLAN_WIDE : FARM_PLAN_TALL) : FARM_PART;
  return out;
}

/** The grid without the farm, sawmill, mill, bakery or barracks at `anchor` (only a planned one can go), a farm's fields left as they are. */
export function withoutFarm(grid: ZoneGrid, anchor: number): ZoneGrid {
  const layout = layoutOf(grid);
  const b = layout.at[anchor] >= 0 ? layout.buildings[layout.at[anchor]] : null;
  const out = grid.slice();
  if (b && isPlaced(b.kind) && b.planned) for (const i of b.cells) out[i] = 0;
  return out;
}

/**
 * A sawmill of 2 × 2 cells planned with its north-west cell at (col, row):
 * the grid with it, or null where it does not fit (like a farm, on open flat
 * land of the territory).
 */
export function applySawmill(
  grid: ZoneGrid | null | undefined,
  hall: { col: number; row: number },
  col: number,
  row: number,
  code: (col: number, row: number) => number,
  plan: number = SAWMILL_PLAN,
): ZoneGrid | null {
  const out = grid ? grid.slice() : new Uint8Array(ZONE_CELLS);
  const anchor = zoneIndex(hall, col, row);
  const cells = footprint(anchor, SAWMILL_SIZE, SAWMILL_SIZE);
  if (!cells) return null;
  for (const i of cells) {
    const { col: c, row: r } = zoneCell(hall, i);
    if (!isFree(out[i]) || !zoneable(hall, c, r, code)) return null;
  }
  for (const i of cells) out[i] = i === anchor ? plan : FARM_PART;
  return out;
}

/** A mill or a bakery of 2 × 2 cells planned with its north-west cell at (col, row), as a sawmill (see applySawmill). */
export const applyWorkshop = (
  grid: ZoneGrid | null | undefined,
  hall: { col: number; row: number },
  col: number,
  row: number,
  code: (col: number, row: number) => number,
  kind: 'mill' | 'bakery',
) => applySawmill(grid, hall, col, row, code, kind === 'mill' ? MILL_PLAN : BAKERY_PLAN);

/** Whether a working building of `kind` can stand on a cell: a pier on open water of the territory, any other on open flat land of it. */
export function workCell(grid: ZoneGrid | null | undefined, hall: { col: number; row: number }, col: number, row: number, code: (col: number, row: number) => number, kind: FreeWork): boolean {
  const i = zoneIndex(hall, col, row);
  if (i < 0) return false;
  const here = grid ? grid[i] : 0;
  return kind === 'port' ? here === 0 && inLand(hall, col, row) && code(col, row) === 0 : isFree(here) && zoneable(hall, col, row, code);
}

/**
 * A working building of `w` × `h` cells (1 to WORK_MAX each way), its door
 * on side `door` (0 north, 1 east, 2 south, 3 west), planned with its
 * north-west cell at (col, row): the grid with it, or null where it does not
 * fit. A mill, a bakery or a farm stands on open flat land of the territory
 * (like a sawmill); a pier on open water of it, its `door` side made fast
 * to flat land of it, as a port is (see applyPort).
 */
export function applyWork(
  grid: ZoneGrid | null | undefined,
  hall: { col: number; row: number },
  col: number,
  row: number,
  w: number,
  h: number,
  door: number,
  code: (col: number, row: number) => number,
  kind: FreeWork,
): ZoneGrid | null {
  if (w < 1 || h < 1 || w > WORK_MAX || h > WORK_MAX) return null;
  const out = grid ? grid.slice() : new Uint8Array(ZONE_CELLS);
  const anchor = zoneIndex(hall, col, row);
  const cells = footprint(anchor, w, h);
  if (!cells) return null;
  if (kind === 'port') {
    // A pier: all on open water of the territory, its shore side (`door`) made fast to flat land there.
    const shore = ((door % SHORES) + SHORES) % SHORES;
    const [sx, sy] = SHORE_STEP[shore];
    let fast = false;
    for (let k = 0; k < cells.length; k++) {
      const { col: c, row: r } = zoneCell(hall, cells[k]);
      if (!workCell(out, hall, c, r, code, kind)) return null;
      if (onQuay(shore, k % w, Math.floor(k / w), w, h) && zoneable(hall, c + sx, r + sy, code)) fast = true;
    }
    if (!fast) return null;
  } else {
    for (const i of cells) {
      const { col: c, row: r } = zoneCell(hall, i);
      if (!workCell(out, hall, c, r, code, kind)) return null;
    }
  }
  cells.forEach((i, k) => (out[i] = i === anchor ? workAnchor(kind, false, door) : k < w ? WORK_PART_W : WORK_PART_N));
  return out;
}

/** Whether a building is a mill, a bakery, a farm or a port of the old fixed sizes, not one of any size (see modernized). */
export const isOldWork = (b: Pick<Building, 'kind' | 'free' | 'door'>) =>
  !b.free && b.door === undefined && (b.kind === 'mill' || b.kind === 'bakery' || b.kind === 'farm' || b.kind === 'port' || b.kind === 'sawmill');

/**
 * An old working building of a fixed size (a 2 × 2 mill or bakery, a farm
 * of 3 × 2 or 2 × 3, a port of 4 × 2 or 2 × 4) made one of any size on the
 * same cells, so that its player can build work places in it: its door to
 * the south as before (a pier: the side made fast to the shore). The grid
 * with it so, or null for any other building.
 */
export function modernized(grid: ZoneGrid, b: Building): ZoneGrid | null {
  if (!isOldWork(b) || b.cells.length !== b.w * b.h) return null;
  const door = b.kind === 'port' ? (b.shore ?? 2) : 2;
  const out = grid.slice();
  b.cells.forEach((i, k) => (out[i] = i === b.anchor ? workAnchor(b.kind as FreeWork, !b.planned, door) : k < b.w ? WORK_PART_W : WORK_PART_N));
  return out;
}

/**
 * A port planned with its north-west cell at (col, row), made fast to the
 * shore on side `shore` (see SHORES): the grid with it, or null where it
 * does not fit. All its cells are open water of the territory, and the land
 * right off its shore end (one of the two cells there at least) is flat land
 * of the territory.
 */
export function applyPort(
  grid: ZoneGrid | null | undefined,
  hall: { col: number; row: number },
  col: number,
  row: number,
  shore: number,
  code: (col: number, row: number) => number,
): ZoneGrid | null {
  const out = grid ? grid.slice() : new Uint8Array(ZONE_CELLS);
  const [w, h] = portSize(shore);
  const anchor = zoneIndex(hall, col, row);
  const cells = footprint(anchor, w, h);
  if (!cells) return null;
  let fast = false;
  const [sx, sy] = SHORE_STEP[shore];
  for (let k = 0; k < cells.length; k++) {
    const { col: c, row: r } = zoneCell(hall, cells[k]);
    if (out[cells[k]] !== 0 || !inLand(hall, c, r) || code(c, r) !== 0) return null;
    if (onQuay(shore, k % w, Math.floor(k / w), w, h) && zoneable(hall, c + sx, r + sy, code)) fast = true;
  }
  if (!fast) return null;
  for (const i of cells) out[i] = i === anchor ? PORT_PLAN + shore : FARM_PART;
  return out;
}

/** One step towards each side, in the order of SHORES. */
const SHORE_STEP: [number, number][] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

/** Whether a player marks a work zone for a working building of `kind`: a farm's is its fields, a sawmill's where its trees are, a pier's where its fish go. A mill and a bakery have none. */
export const hasWorkZone = (kind: Building['kind']) => kind === 'farm' || kind === 'sawmill' || kind === 'port';

/**
 * The work zone a player marked for a sawmill or a pier (a farm's is its
 * fields): the cells tied to it, in order. Empty when none was marked: a
 * sawmill does no work then, a pier lays its fish round itself (see
 * defaultZone).
 */
export function markedZone(b: Pick<Building, 'kind' | 'anchor'>, ties: FieldTies | null | undefined): number[] {
  const out: number[] = [];
  if (!ties?.size || b.kind === 'farm' || !hasWorkZone(b.kind)) return out;
  for (const [cell, anchor] of ties) if (anchor === b.anchor) out.push(cell);
  return out.sort((x, y) => x - y);
}

/** Where a pier works with no zone marked: the cells of the territory round it, YARD deep. Nothing for the rest: a sawmill works only where its player says. */
export function defaultZone(b: Building, land?: Uint8Array | null): number[] {
  const out: number[] = [];
  if (b.kind !== 'port') return out;
  for (let i = 0; i < ZONE_CELLS; i++) {
    const gap = gapTo(b, i);
    if (gap >= 1 && gap <= YARD && onLand(land, i)) out.push(i);
  }
  return out;
}

/**
 * The ties after a drag marked the cells of `rect` as the work zone of the
 * building `b` (a sawmill or a pier), or with `erase` took them off it: a change per
 * cell, the building's north-west cell or null. The first cells marked take
 * the place of the zone it had by itself (see defaultZone); further ones
 * add to them. Only open flat land of the country can be marked; a cell
 * marked for another building goes over to this one.
 */
export function zoneTieChanges(
  grid: ZoneGrid,
  hall: { col: number; row: number },
  rect: CellRect,
  b: Building,
  erase: boolean,
  code: (col: number, row: number) => number,
  ties: FieldTies | null | undefined,
): Map<number, number | null> {
  const out = new Map<number, number | null>();
  const takes = (i: number) => {
    const { col, row } = zoneCell(hall, i);
    return isFree(grid[i]) && zoneable(hall, col, row, code);
  };
  const had = new Set(markedZone(b, ties));
  const next = new Set(had);
  for (const { i } of rectCells(hall, rect)) {
    if (erase) next.delete(i);
    else if (takes(i)) next.add(i);
  }
  for (const i of next) if (!had.has(i)) out.set(i, b.anchor);
  for (const i of had) if (!next.has(i)) out.set(i, null);
  return out;
}

/** The ties with changes to them (see zoneTieChanges, fieldTieChanges) made. */
export function withTies(ties: FieldTies | null | undefined, changes: ReadonlyMap<number, number | null>): Map<number, number> {
  const out = new Map(ties ?? []);
  for (const [cell, anchor] of changes) {
    if (anchor === null) out.delete(cell);
    else out.set(cell, anchor);
  }
  return out;
}

/**
 * The cells whose trees a sawmill's workers fell and where they plant: the
 * work zone its player marked (see markedZone), where nothing is built or
 * marked. None until there is one.
 */
export function sawReach(grid: ZoneGrid | null | undefined, b: Building, ties?: FieldTies | null): number[] {
  const marked = markedZone(b, ties);
  return grid ? marked.filter((i) => grid[i] === 0) : marked;
}

/** The grid once the planned farm at `anchor` is built. */
export function withFarmBuilt(grid: ZoneGrid, anchor: number): ZoneGrid {
  const out = grid.slice();
  if (out[anchor] === FARM_PLAN_WIDE) out[anchor] = FARM_WIDE;
  else if (out[anchor] === FARM_PLAN_TALL) out[anchor] = FARM_TALL;
  return out;
}

/** The kind of a built farm's anchor with or without its worker. */
export function farmWorked(kind: number, worked: boolean): number {
  if (kind < FARM_WIDE || kind > FARM_TALL_WORKED) return kind;
  const wide = farmWide(kind);
  return worked ? (wide ? FARM_WIDE_WORKED : FARM_TALL_WORKED) : wide ? FARM_WIDE : FARM_TALL;
}

/**
 * The grid after marking the cells of `rect` as fields of the farm at
 * `anchor`: each open cell of flat land of the territory within FIELD_REACH
 * of that farm and nearer to it than to any other. With `erase`, it clears
 * that farm's fields in `rect` instead. The grid passed in is not changed.
 */
export function applyFields(
  grid: ZoneGrid,
  hall: { col: number; row: number },
  rect: CellRect,
  anchor: number,
  erase: boolean,
  code: (col: number, row: number) => number,
  ties?: FieldTies | null,
): ZoneGrid {
  const layout = layoutOf(grid);
  const farm = layout.at[anchor];
  const out = grid.slice();
  if (farm < 0 || layout.buildings[farm].kind !== 'farm') return out;
  for (const { i, col, row } of rectCells(hall, rect)) {
    if (erase) {
      if (isField(out[i]) && farmOf(layout, i, ties) === farm) out[i] = 0;
    } else if (isFree(out[i]) && zoneable(hall, col, row, code) && (ties || farmOf(layout, i) === farm)) out[i] = FIELD;
  }
  return out;
}

/**
 * The ties of fields and pastures to farms after marking (`before` → `after`): each new
 * one tied to the farm at `anchor`, each field gone untied. A change per
 * cell: the farm's north-west cell, or null.
 */
export function fieldTieChanges(before: ZoneGrid, after: ZoneGrid, anchor: number, ties: FieldTies | null | undefined): Map<number, number | null> {
  const out = new Map<number, number | null>();
  for (let i = 0; i < ZONE_CELLS; i++) {
    const was = isField(before[i]) || isPasture(before[i]);
    const is = isField(after[i]) || isPasture(after[i]);
    if (is && !was) out.set(i, anchor);
    else if (was && !is && ties?.has(i)) out.set(i, null);
  }
  return out;
}

/**
 * Each farm's own beds (by the farm's north-west cell), every bed under the
 * one farm it belongs to. Farms with none are left out.
 */
export function bedsByFarm(grid: ZoneGrid | null | undefined, ties?: FieldTies | null): Map<number, number[]> {
  const out = new Map<number, number[]>();
  if (!grid) return out;
  const layout = layoutOf(grid);
  for (let i = 0; i < ZONE_CELLS; i++) {
    const k = isField(grid[i]) ? farmOf(layout, i, ties) : -1;
    if (k < 0) continue;
    const { anchor } = layout.buildings[k];
    const beds = out.get(anchor);
    if (beds) beds.push(i);
    else out.set(anchor, [i]);
  }
  return out;
}

/**
 * Ties for the fields and pastures tied to no farm that stands (marked before
 * ties were kept, or their farm was pulled down): each to the farm it goes to
 * now, so that one built nearer later does not take it over. Those with no
 * farm near are left out.
 */
export function looseTies(grid: ZoneGrid, ties: FieldTies | null | undefined): Map<number, number> {
  const out = new Map<number, number>();
  const layout = layoutOf(grid);
  for (let i = 0; i < ZONE_CELLS; i++) {
    if (!isField(grid[i]) && !isPasture(grid[i])) continue;
    const k = farmOf(layout, i, ties);
    if (k >= 0 && layout.buildings[k].anchor !== ties?.get(i)) out.set(i, layout.buildings[k].anchor);
  }
  return out;
}

/** The fields in `rect` with no farm at all: marking them from a farm ties them to it. */
export function strayFields(grid: ZoneGrid, hall: { col: number; row: number }, rect: CellRect, ties: FieldTies | null | undefined): number[] {
  const layout = layoutOf(grid);
  return rectCells(hall, rect).flatMap(({ i }) => (isField(grid[i]) && farmOf(layout, i, ties) < 0 ? [i] : []));
}

/**
 * The grid after marking the tilled fields of the farm at `anchor` in `rect`
 * to be sown, or with `erase` after taking that mark (and what was sown)
 * off them again. The grid passed in is not changed.
 */
export function applySow(grid: ZoneGrid, hall: { col: number; row: number }, rect: CellRect, anchor: number, erase: boolean, ties?: FieldTies | null): ZoneGrid {
  const layout = layoutOf(grid);
  const farm = layout.at[anchor];
  const out = grid.slice();
  if (farm < 0 || layout.buildings[farm].kind !== 'farm') return out;
  for (const { i } of rectCells(hall, rect)) {
    if (farmOf(layout, i, ties) !== farm) continue;
    if (erase) {
      if (out[i] === FIELD_TO_SOW || out[i] === FIELD_SOWN) out[i] = FIELD_TILLED;
    } else if (out[i] === FIELD_TILLED) out[i] = FIELD_TO_SOW;
  }
  return out;
}

/**
 * A working building's work zone, to show on the map: a farm's own fields
 * wherever they are (with fields not tied to farms, before `ties`, the cells
 * within FIELD_REACH its fields may take); a sawmill's or a pier's marked
 * zone, or the cells round a pier where none is marked; none of a mill or a
 * bakery.
 */
export function workArea(grid: ZoneGrid | null | undefined, b: Building, ties?: FieldTies | null, land?: Uint8Array | null): number[] {
  if (b.kind !== 'farm') {
    const marked = markedZone(b, ties);
    return marked.length ? marked : defaultZone(b, land);
  }
  if (ties) return fieldsOf(grid, b.anchor, ties);
  const out: number[] = [];
  const layout = grid ? layoutOf(grid) : null;
  const me = layout ? layout.at[b.anchor] : -1;
  for (let i = 0; i < ZONE_CELLS; i++) {
    const gap = gapTo(b, i);
    if (!onLand(land, i) || gap < 1 || gap > FIELD_REACH) continue;
    // A farm's fields go to the nearest farm: cells nearer another one are not this one's.
    if (layout && farmOf(layout, i) !== me) continue;
    out.push(i);
  }
  return out;
}

/**
 * Cells in a line from one to the next, side by side (never only corner to
 * corner), so a quick swipe still plans a road without gaps.
 */
export function cellsBetween(a: { col: number; row: number }, b: { col: number; row: number }): { col: number; row: number }[] {
  const out: { col: number; row: number }[] = [];
  let col = a.col;
  let row = a.row;
  const dx = wrapDx(b.col - a.col);
  const dy = b.row - a.row;
  const steps = Math.abs(dx) + Math.abs(dy);
  let sx = 0;
  let sy = 0;
  for (let k = 0; k < steps; k++) {
    // Step along whichever axis lags behind the straight line more.
    if (Math.abs(dy) * (2 * Math.abs(sx) + 1) < Math.abs(dx) * (2 * Math.abs(sy) + 1)) {
      sx += Math.sign(dx);
      col += Math.sign(dx);
    } else {
      sy += Math.sign(dy);
      row += Math.sign(dy);
    }
    out.push({ col, row });
  }
  return out;
}
