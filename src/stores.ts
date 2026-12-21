import { TERRITORY_R2 } from './config';
import { KNOWN_ITEMS, STORE_STACK } from './items';
import { cellAt, cellIndex } from './routes';
import { type Mod, MOD_RING, modOf, readMods, speedFrom } from './mods';
import { readWindows } from './windows';
import { readStoreys } from './storeys';
import { MAX_SLOTS, WAREHOUSE, ZONE_CELLS, ZONE_SIDE, type ZoneGrid } from './zones';

// Warehouses. The zones say which cells are warehouse ground; which
// warehouse each of them belongs to is stored apart (stores/<uid>/<hall
// key>/cells: one character per cell, '0' none, '1'-'9' and 'a'-'z' the
// warehouse), so that a new warehouse marked right next to an old one stays a
// warehouse of its own, and an old one can be made bigger. Each warehouse can
// keep room for one kind of thing (stores/.../q/<warehouse>/p<kind>: how many
// places, one thing each; stored as k<kind>, whole cells, before places); it
// takes as many cells as that needs, and the rest take anything. Warehouse ground marked before
// warehouses had numbers gets them here: each patch of it that touches
// together is one warehouse. A working building can be tied to one or more
// warehouses (first at stores/.../b/a<cell>, extra in out-of-territory corner
// slots LINK_SLOTS): what lies in its yard is carried only there, and those
// warehouses take nothing from unbound yards. A 2×2 mill or bakery can also
// bind one or more input sources (first on its non-anchor cells, extra in
// LINK_SLOTS).

/** Warehouses a hall can have: '1'-'9' and 'a'-'z'. */
export const MAX_STORES = 35;

/** Room kept for kinds of things, per warehouse: warehouse → kind → places (one thing each). */
export type Quotas = Map<number, Map<number, number>>;

/** Where a mill or a bakery fetches its raw material from: a warehouse, or an upstream building (farm → mill, mill → bakery). */
export type InputBind = { kind: 'store'; id: number } | { kind: 'building'; anchor: number };

/** A hall's warehouses as stored: which cell is whose (null: never stored), and the cells kept for kinds of things. */
export interface StoreData {
  cells: Uint8Array | null;
  quotas: Quotas;
  /** Working buildings tied to warehouses: north-west cell → warehouse (plus encoded input ties and multi-link corner stream). */
  binds: Map<number, number>;
  /**
   * The cells of each mill or bakery of any size (by its north-west cell)
   * marked for what it makes: a mask, bit r × w + c for its cell c across
   * and r down (stores/.../w/a<cell>; see yardCells in stock.ts).
   */
  yards?: Map<number, number>;
  /**
   * The ovens of each bakery of any size, and the millstones of each mill of
   * any size (by its north-west cell): a mask of its cells as for yards
   * (stores/.../o/a<cell>). A worker bakes or grinds at each, so it takes as
   * many workers as it has of them; one with none takes nobody. A farm of
   * any size keeps its animal pens in the same mask.
   */
  ovens?: Map<number, number>;
  /**
   * Where along its side the door of a working building of any size is (by
   * its north-west cell): in half cells from the west or north end of that
   * side, odd in the middle of a cell, even between two (stores/.../d/a<cell>,
   * 1 to MAX_DOOR_POS). None: in the middle of the side.
   */
  doors?: Map<number, number>;
  /**
   * The farm each field is tied to (field cell → the farm's north-west
   * cell): the farm it was marked from, wherever it lies in the country
   * (stores/.../f/a<cell> = the farm's cell + 1; see farmOf in zones.ts).
   */
  fields?: Map<number, number>;
  /**
   * What a working building has built right round it, outside its walls (by
   * its north-west cell): a mask of the cells round it (see ringOf) for its
   * work places, plus OUTSIDE_PENS times one for a farm's animal pens
   * (stores/.../x/a<cell>; see outsideOf).
   */
  outside?: Map<number, number>;
  /**
   * Which modification stands at each work place of a working building (by
   * its north-west cell): a character a cell, see mods.ts
   * (stores/.../v/a<cell>). None: the first kind of each place.
   */
  mods?: Map<number, string>;
  /**
   * The windows its player set in a building (by its north-west cell): four
   * digits, on its north, east, south and west walls (stores/.../g/a<cell>;
   * see windows.ts). None: no windows, or a home's as its people chose.
   */
  windows?: Map<number, string>;
  /**
   * The storeys of each home with more than one, or more wanted (by its
   * north-west cell): two digits, built then wanted (stores/.../e/a<cell>;
   * see storeys.ts).
   */
  storeys?: Map<number, string>;
}

export const NO_STORES: StoreData = { cells: null, quotas: new Map(), binds: new Map(), yards: new Map(), ovens: new Map(), doors: new Map(), fields: new Map(), outside: new Map(), mods: new Map(), windows: new Map(), storeys: new Map() };

/** The furthest a door can be along a side, in half cells (the middle of the third cell of a 3-cell side). */
export const MAX_DOOR_POS = 5;

/** How many cells a mask of a building's cells marks. */
export function cellCount(mask: number): number {
  let n = 0;
  for (let m = mask; m; m &= m - 1) n++;
  return n;
}

/** The cells (indices into its cells, row by row) a mask of a building's cells marks. */
export function maskCells(mask: number): number[] {
  const out: number[] = [];
  for (let k = 0; k < 30; k++) if (mask & (1 << k)) out.push(k);
  return out;
}

/** Rings already worked out, by size. */
const rings = new Map<number, [number, number][]>();

/**
 * The cells right round a building of w × h cells, corners too: each as
 * (dc, dr) from its north-west cell, row by row from the north-west corner
 * outside it. Bit k of a mask of the cells round it (see outsideOf) is the
 * k-th of these: 16 at most, round one of 3 × 3.
 */
export function ringOf(w: number, h: number): [number, number][] {
  const key = w * 16 + h;
  let ring = rings.get(key);
  if (!ring) {
    ring = [];
    for (let r = -1; r <= h; r++) for (let c = -1; c <= w; c++) if (r < 0 || c < 0 || r >= h || c >= w) ring.push([c, r]);
    rings.set(key, ring);
  }
  return ring;
}

/** The bit for one of a farm's animal pens in StoreData.outside: what it is stored times. */
export const OUTSIDE_PENS = 65536;
/** The largest value StoreData.outside keeps for one building: every cell round it with a work place and with a pen. */
export const MAX_OUTSIDE = OUTSIDE_PENS * OUTSIDE_PENS - 1;

/** The two masks of the cells round a building (see ringOf) kept as one value in StoreData.outside: its work places and its pens. */
export const splitOutside = (value: number): { spots: number; pens: number } => ({ spots: value % OUTSIDE_PENS, pens: Math.floor(value / OUTSIDE_PENS) });

/**
 * What a working building with insides (see hasInside) has built right
 * round it, outside its walls: masks of the cells round it (see ringOf) of
 * its work places, a worker at each, and of a farm's animal pens. Built
 * ones only; nothing for any other.
 */
export function outsideOf(b: Work, stores: Pick<StoreData, 'outside'> | null | undefined): { spots: number; pens: number } {
  const value = hasInside(b) && !b.planned ? (stores?.outside?.get(b.anchor) ?? 0) : 0;
  if (!value) return { spots: 0, pens: 0 };
  const all = b.w && b.h ? (1 << ringOf(b.w, b.h).length) - 1 : OUTSIDE_PENS - 1;
  const { spots, pens } = splitOutside(value);
  return { spots: spots & all, pens: b.kind === 'farm' ? pens & all : 0 };
}

/** The cells (grid indices) round a building a mask of them marks (see ringOf); off the grid ones left out. */
export function ringCells(b: { dc: number; dr: number; w: number; h: number }, mask: number): number[] {
  const out: number[] = [];
  if (!mask) return out;
  ringOf(b.w, b.h).forEach(([c, r], k) => {
    if (!(mask & (1 << k))) return;
    const i = cellIndex(b.dc + c, b.dr + r);
    if (i >= 0) out.push(i);
  });
  return out;
}

/** The cells of a country taken by what its working buildings have built round them (see outsideOf): nothing else goes there. */
export function outsideCells(buildings: readonly (Work & { dc: number; dr: number; w: number; h: number })[], stores: Pick<StoreData, 'outside'> | null | undefined): number[] {
  const out: number[] = [];
  if (!stores?.outside?.size) return out;
  for (const b of buildings) {
    const { spots, pens } = outsideOf(b, stores);
    if (spots | pens) out.push(...ringCells(b, spots | pens));
  }
  return out;
}

/** The ovens of a building (a mill's millstones): a bakery or a mill of any size with them marked has its mask, anything else 0. */
export const ovensOf = (b: { kind: string; anchor: number; door?: number; planned?: boolean }, ovens: Map<number, number> | null | undefined) =>
  (b.kind === 'bakery' || b.kind === 'mill') && b.door !== undefined ? (ovens?.get(b.anchor) ?? 0) : 0;

/** The animal pens of a farm of any size: its mask (kept with the ovens, see StoreData.ovens), anything else 0. */
export const pensOf = (b: { kind: string; anchor: number; door?: number }, ovens: Map<number, number> | null | undefined) =>
  b.kind === 'farm' && b.door !== undefined ? (ovens?.get(b.anchor) ?? 0) : 0;

/** A working building as these need it. */
type Work = { kind: string; anchor: number; door?: number; free?: boolean; w?: number; h?: number; planned?: boolean };

/**
 * Whether the player builds things inside a working building: a mill, a
 * bakery, a farm or a fishing pier of any size, and a sawmill. Each has its
 * own work places inside (see workSpotsOf), a worker at each.
 */
export const hasInside = (b: Work) => b.kind === 'sawmill' || (b.door !== undefined && (b.kind === 'mill' || b.kind === 'bakery' || b.kind === 'farm')) || (b.kind === 'port' && b.free === true);

/**
 * Whether a building's work places are kept with the ovens (stores/.../o: a
 * mill's millstones, a bakery's ovens) or apart (stores/.../w, once the
 * store cells of mills and bakeries: a farm's threshing floors, a pier's
 * fishing places, a sawmill's sawhorses).
 */
export const spotsInOvens = (b: Work) => b.kind === 'mill' || b.kind === 'bakery';

/**
 * Where a working building's workers work inside it, one at each: a mask of
 * its cells (bit r × w + c), 0 with none built or none to build.
 */
export function workSpotsOf(b: Work, stores: Pick<StoreData, 'ovens' | 'yards'> | null | undefined): number {
  if (!hasInside(b)) return 0;
  if (spotsInOvens(b)) return ovensOf(b, stores?.ovens);
  const all = b.w && b.h ? (1 << (b.w * b.h)) - 1 : MAX_YARD;
  return (stores?.yards?.get(b.anchor) ?? 0) & all;
}

type ModStores = Pick<StoreData, 'ovens' | 'yards' | 'outside' | 'mods'>;

/** A modification built in or round a working building: what it is, and its cell (inside: r × w + c; round it: its place in ringOf). */
export interface BuiltMod {
  mod: Mod;
  outside: boolean;
  /** Its cell: inside, its bit in the building's masks; round it, its bit in the ring's. */
  k: number;
}

/** Every modification built in a working building and right round it (see mods.ts): inside first. */
export function modsBuilt(b: Work, stores: ModStores | null | undefined): BuiltMod[] {
  const out: BuiltMod[] = [];
  const text = stores?.mods?.get(b.anchor) ?? '';
  for (const k of maskCells(workSpotsOf(b, stores))) {
    const mod = modOf(b.kind, text[k], false);
    if (mod) out.push({ mod, outside: false, k });
  }
  for (const k of maskCells(outsideOf(b, stores).spots)) {
    const mod = modOf(b.kind, text[MOD_RING + k], true);
    if (mod) out.push({ mod, outside: true, k });
  }
  return out;
}

/**
 * A working building's work places of the first kind of their place (see
 * MOD_BASE: millstones, ovens, threshing floors, sawhorses, fishing places;
 * out of doors windmills, clay ovens, boats), drawn with the building, and
 * the rest (`more`), drawn apart: masks of its cells and of those round it.
 */
export function baseMasks(b: Work, stores: ModStores | null | undefined): { inside: number; outside: number; more: BuiltMod[] } {
  let inside = 0;
  let outside = 0;
  const more: BuiltMod[] = [];
  const text = stores?.mods?.get(b.anchor) ?? '';
  for (const m of modsBuilt(b, stores)) {
    const id = text[m.outside ? MOD_RING + m.k : m.k];
    if (id && id !== '0') more.push(m);
    else if (m.outside) outside |= 1 << m.k;
    else inside |= 1 << m.k;
  }
  return { inside, outside, more };
}

/** How many workers a working building's modifications take, inside it (see workSpotsOf) and right round it (see outsideOf): helpers none, some two. */
export function spotCount(b: Work, stores: ModStores | null | undefined): number {
  let n = 0;
  for (const m of modsBuilt(b, stores)) n += m.mod.workers;
  return n;
}

/** How fast a working building works, as a share of the usual: from its modifications (see speedFrom in mods.ts); 1 with none. */
export function speedOf(b: Work, stores: ModStores | null | undefined): number {
  const built = modsBuilt(b, stores);
  return built.length ? speedFrom(built.map((m) => m.mod)) : 1;
}

/**
 * Workers a working building takes at most: as many as its modifications
 * take, inside it or round it (see spotCount). A working building stands
 * empty until its player builds work places in it, and nobody works in it till then.
 */
export function slotsOf(b: Work, stores: ModStores | null | undefined): number {
  return Math.min(MAX_SLOTS, spotCount(b, stores));
}

/**
 * Where each worker of a working building works, in cells from its
 * north-west corner: at each modification inside it first (see
 * workSpotsOf), then at each round it (see outsideOf), `outside` for
 * those; one taking two workers has them either side of it, a helper none.
 */
export function spotPoints(b: Work & { w: number; h: number }, stores: ModStores | null | undefined): { x: number; y: number; outside: boolean }[] {
  const out: { x: number; y: number; outside: boolean }[] = [];
  const ring = ringOf(b.w, b.h);
  for (const { mod, outside, k } of modsBuilt(b, stores)) {
    const [c, r] = outside ? ring[k] : [k % b.w, Math.floor(k / b.w)];
    for (let n = 0; n < mod.workers; n++) {
      const off = mod.workers > 1 ? (n ? 0.22 : -0.22) : 0;
      out.push({ x: c + 0.5 + off, y: r + 0.5, outside });
    }
  }
  return out;
}

/** The largest mask of a mill's or a bakery's cells (3 × 3, see WORK_MAX). */
export const MAX_YARD = 511;

/** The database key of the tie of a working building (by its north-west cell) to a warehouse. */
export const bindKey = (anchor: number) => `a${anchor}`;

/**
 * Cell indices outside the circular territory disc (dc² + dr² > TERRITORY_R2).
 * Never part of any building or warehouse, so their `stores/.../b/a<slot>` entries
 * safely store extra multi-bind edges within the existing 1..35 RTDB rules.
 */
export const LINK_SLOTS: readonly number[] = (() => {
  const out: number[] = [];
  for (let i = 0; i < ZONE_CELLS; i++) {
    const [dc, dr] = cellAt(i);
    if (dc * dc + dr * dr > TERRITORY_R2) out.push(i);
  }
  return out;
})();

const LINK_SLOT_SET = new Set<number>(LINK_SLOTS);
const TAG_OUT_STORE = 1;
const TAG_IN_STORE = 2;
const TAG_IN_BUILDING = 3;

export const sameInputBind = (a: InputBind, b: InputBind) =>
  a.kind === b.kind && (a.kind === 'store' ? a.id === (b as { kind: 'store'; id: number }).id : a.anchor === (b as { kind: 'building'; anchor: number }).anchor);

/** Reads the legacy primary input source bound to a 2×2 workshop (mill or bakery) at `anchor`, or null. */
export function inputBindOf(anchor: number, binds: ReadonlyMap<number, number> | null | undefined, own = true): InputBind | null {
  if (!own || !binds?.size || anchor < 0 || anchor % ZONE_SIDE >= ZONE_SIDE - 1 || Math.floor(anchor / ZONE_SIDE) >= ZONE_SIDE - 1) return null;
  const store = binds.get(anchor + 1) ?? 0;
  if (store >= 1 && store <= MAX_STORES) return { kind: 'store', id: store };
  const hi = binds.get(anchor + ZONE_SIDE) ?? 0;
  const lo = binds.get(anchor + ZONE_SIDE + 1) ?? 0;
  if (hi >= 1 && hi <= MAX_STORES && lo >= 1 && lo <= MAX_STORES) {
    const src = (hi - 1) * MAX_STORES + (lo - 1);
    if (src >= 0 && src < ZONE_CELLS && src !== anchor) return { kind: 'building', anchor: src };
  }
  return null;
}

interface ExtraLinks {
  out: Map<number, number[]>;
  inp: Map<number, InputBind[]>;
}

function decodeExtraLinks(binds: ReadonlyMap<number, number> | null | undefined): ExtraLinks {
  const out = new Map<number, number[]>();
  const inp = new Map<number, InputBind[]>();
  if (!binds?.size) return { out, inp };
  let p = 0;
  while (p < LINK_SLOTS.length) {
    const tag = binds.get(LINK_SLOTS[p]) ?? 0;
    if (!tag) break;
    if (tag === TAG_OUT_STORE) {
      if (p + 3 >= LINK_SLOTS.length) break;
      const hi = binds.get(LINK_SLOTS[p + 1]) ?? 0;
      const lo = binds.get(LINK_SLOTS[p + 2]) ?? 0;
      const id = binds.get(LINK_SLOTS[p + 3]) ?? 0;
      p += 4;
      if (hi < 1 || lo < 1 || id < 1 || id > MAX_STORES) continue;
      const anchor = (hi - 1) * MAX_STORES + (lo - 1);
      if (anchor < 0 || anchor >= ZONE_CELLS || LINK_SLOT_SET.has(anchor)) continue;
      let list = out.get(anchor);
      if (!list) out.set(anchor, (list = []));
      if (!list.includes(id)) list.push(id);
    } else if (tag === TAG_IN_STORE) {
      if (p + 3 >= LINK_SLOTS.length) break;
      const hi = binds.get(LINK_SLOTS[p + 1]) ?? 0;
      const lo = binds.get(LINK_SLOTS[p + 2]) ?? 0;
      const id = binds.get(LINK_SLOTS[p + 3]) ?? 0;
      p += 4;
      if (hi < 1 || lo < 1 || id < 1 || id > MAX_STORES) continue;
      const anchor = (hi - 1) * MAX_STORES + (lo - 1);
      if (anchor < 0 || anchor >= ZONE_CELLS || LINK_SLOT_SET.has(anchor)) continue;
      const entry: InputBind = { kind: 'store', id };
      let list = inp.get(anchor);
      if (!list) inp.set(anchor, (list = []));
      if (!list.some((x) => sameInputBind(x, entry))) list.push(entry);
    } else if (tag === TAG_IN_BUILDING) {
      if (p + 4 >= LINK_SLOTS.length) break;
      const toHi = binds.get(LINK_SLOTS[p + 1]) ?? 0;
      const toLo = binds.get(LINK_SLOTS[p + 2]) ?? 0;
      const fromHi = binds.get(LINK_SLOTS[p + 3]) ?? 0;
      const fromLo = binds.get(LINK_SLOTS[p + 4]) ?? 0;
      p += 5;
      if (toHi < 1 || toLo < 1 || fromHi < 1 || fromLo < 1) continue;
      const to = (toHi - 1) * MAX_STORES + (toLo - 1);
      const from = (fromHi - 1) * MAX_STORES + (fromLo - 1);
      if (to < 0 || to >= ZONE_CELLS || from < 0 || from >= ZONE_CELLS || to === from) continue;
      const entry: InputBind = { kind: 'building', anchor: from };
      let list = inp.get(to);
      if (!list) inp.set(to, (list = []));
      if (!list.some((x) => sameInputBind(x, entry))) list.push(entry);
    } else {
      break;
    }
  }
  return { out, inp };
}

function writeExtraLinks(binds: Map<number, number>, extra: ExtraLinks): boolean {
  for (const slot of LINK_SLOTS) binds.delete(slot);
  let p = 0;
  let ok = true;
  for (const [anchor, stores] of extra.out) {
    const hi = Math.floor(anchor / MAX_STORES) + 1;
    const lo = (anchor % MAX_STORES) + 1;
    for (const id of stores) {
      if (p + 4 > LINK_SLOTS.length) {
        ok = false;
        break;
      }
      binds.set(LINK_SLOTS[p++], TAG_OUT_STORE);
      binds.set(LINK_SLOTS[p++], hi);
      binds.set(LINK_SLOTS[p++], lo);
      binds.set(LINK_SLOTS[p++], id);
    }
  }
  for (const [anchor, inputs] of extra.inp) {
    const toHi = Math.floor(anchor / MAX_STORES) + 1;
    const toLo = (anchor % MAX_STORES) + 1;
    for (const entry of inputs) {
      if (entry.kind === 'store') {
        if (p + 4 > LINK_SLOTS.length) {
          ok = false;
          break;
        }
        binds.set(LINK_SLOTS[p++], TAG_IN_STORE);
        binds.set(LINK_SLOTS[p++], toHi);
        binds.set(LINK_SLOTS[p++], toLo);
        binds.set(LINK_SLOTS[p++], entry.id);
      } else {
        if (p + 5 > LINK_SLOTS.length) {
          ok = false;
          break;
        }
        binds.set(LINK_SLOTS[p++], TAG_IN_BUILDING);
        binds.set(LINK_SLOTS[p++], toHi);
        binds.set(LINK_SLOTS[p++], toLo);
        binds.set(LINK_SLOTS[p++], Math.floor(entry.anchor / MAX_STORES) + 1);
        binds.set(LINK_SLOTS[p++], (entry.anchor % MAX_STORES) + 1);
      }
    }
  }
  return ok;
}

/** All output warehouse IDs bound to workplace `anchor` (primary + extra). */
export function outBindsOf(anchor: number, binds: ReadonlyMap<number, number> | null | undefined): number[] {
  if (!binds?.size || anchor < 0 || anchor >= ZONE_CELLS || LINK_SLOT_SET.has(anchor)) return [];
  const res: number[] = [];
  const primary = binds.get(anchor) ?? 0;
  if (primary >= 1 && primary <= MAX_STORES) res.push(primary);
  const extra = decodeExtraLinks(binds).out.get(anchor);
  if (extra) for (const id of extra) if (!res.includes(id)) res.push(id);
  return res;
}

/** All input sources bound to a mill or bakery at `anchor` (primary + extra). */
export function inputBindsOf(anchor: number, binds: ReadonlyMap<number, number> | null | undefined, own = true): InputBind[] {
  if (!binds?.size || anchor < 0 || anchor >= ZONE_CELLS || LINK_SLOT_SET.has(anchor)) return [];
  const res: InputBind[] = [];
  const primary = inputBindOf(anchor, binds, own);
  if (primary) res.push(primary);
  const extra = decodeExtraLinks(binds).inp.get(anchor);
  if (extra) for (const entry of extra) if (!res.some((x) => sameInputBind(x, entry))) res.push(entry);
  return res;
}

/** Sets the full list of output warehouse IDs for workplace `anchor` in `binds`. Returns false if LINK_SLOTS overflowed. */
export function setOutBindsInMap(binds: Map<number, number>, anchor: number, stores: readonly number[]): boolean {
  const list: number[] = [];
  for (const id of stores) if (id >= 1 && id <= MAX_STORES && !list.includes(id)) list.push(id);
  if (list.length) binds.set(anchor, list[0]);
  else binds.delete(anchor);
  const extra = decodeExtraLinks(binds);
  if (list.length > 1) extra.out.set(anchor, list.slice(1));
  else extra.out.delete(anchor);
  return writeExtraLinks(binds, extra);
}

/** Sets the full list of input sources for 2×2 workshop `anchor` in `binds`. Returns false if LINK_SLOTS overflowed. */
export function setInputBindsInMap(binds: Map<number, number>, anchor: number, inputs: readonly InputBind[], own = true): boolean {
  const list: InputBind[] = [];
  for (const entry of inputs) {
    if (entry.kind === 'store' && (entry.id < 1 || entry.id > MAX_STORES)) continue;
    if (entry.kind === 'building' && (entry.anchor < 0 || entry.anchor >= ZONE_CELLS || entry.anchor === anchor)) continue;
    if (!list.some((x) => sameInputBind(x, entry))) list.push(entry);
  }
  // A mill or a bakery of any size keeps every tie in the corner slots: the cells next to its anchor may be another building's.
  if (own) applyInputBind(binds, anchor, list[0] ?? null);
  const extra = decodeExtraLinks(binds);
  if (!own) extra.inp.set(anchor, list);
  else if (list.length > 1) extra.inp.set(anchor, list.slice(1));
  else extra.inp.delete(anchor);
  return writeExtraLinks(binds, extra);
}

/**
 * The ties of an old 2 × 2 mill or bakery at `anchor` to where it fetches
 * from, moved from its own cells next to the anchor into the corner slots,
 * as one of any size keeps them (see modernized in zones.ts): the ties so,
 * or null when it had none of its own there. Throws when the corner slots
 * are full.
 */
export function movedInputBinds(binds: ReadonlyMap<number, number> | null | undefined, anchor: number): Map<number, number> | null {
  if (!binds?.size || !inputBindOf(anchor, binds, true)) return null;
  const inputs = inputBindsOf(anchor, binds, true);
  const next = new Map(binds);
  applyInputBind(next, anchor, null);
  if (!setInputBindsInMap(next, anchor, inputs, false)) throw new Error('Too many logistics links');
  return next;
}

/** Whether a mill's or a bakery's first input tie is kept on the cells next to its anchor (its own, in one of the old 2 × 2), or only in the corner slots (one of any size). */
export const ownsInputSlots = (b: { door?: number }) => b.door === undefined;

/** Removes references to deleted warehouses or deleted buildings from both primary slots and LINK_SLOTS. */
export function pruneBindsInMap(
  binds: Map<number, number>,
  validStores: ReadonlySet<number>,
  validBuildings: ReadonlySet<number>,
  workshops: readonly number[],
  anyWorkshops: ReadonlySet<number> = new Set(),
): void {
  const extra = decodeExtraLinks(binds);
  for (const anchor of [...validBuildings]) {
    const cur = outBindsOf(anchor, binds).filter((id) => validStores.has(id));
    if (cur.length) binds.set(anchor, cur[0]);
    else binds.delete(anchor);
    if (cur.length > 1) extra.out.set(anchor, cur.slice(1));
    else extra.out.delete(anchor);
  }
  for (const [anchor] of [...extra.out]) {
    if (!validBuildings.has(anchor)) extra.out.delete(anchor);
  }
  for (const anchor of workshops) {
    const own = !anyWorkshops.has(anchor);
    const cur = inputBindsOf(anchor, binds, own).filter((inp) =>
      inp.kind === 'store' ? validStores.has(inp.id) : validBuildings.has(inp.anchor),
    );
    if (own) applyInputBind(binds, anchor, cur[0] ?? null);
    const rest = own ? cur.slice(1) : cur;
    if (rest.length) extra.inp.set(anchor, rest);
    else extra.inp.delete(anchor);
  }
  for (const [anchor] of [...extra.inp]) {
    if (!validBuildings.has(anchor)) extra.inp.delete(anchor);
  }
  // Drop stale primary slots for deleted warehouses/buildings (preserving 2×2 workshop input slots).
  const keepSlots = new Set<number>();
  for (const anchor of workshops) {
    if (anyWorkshops.has(anchor)) continue;
    keepSlots.add(anchor + 1);
    keepSlots.add(anchor + ZONE_SIDE);
    keepSlots.add(anchor + ZONE_SIDE + 1);
  }
  for (const [slot, id] of [...binds]) {
    if (LINK_SLOT_SET.has(slot) || keepSlots.has(slot)) continue;
    if (!validBuildings.has(slot) || !validStores.has(id)) binds.delete(slot);
  }
  writeExtraLinks(binds, extra);
}

/** Computes Firebase RTDB update entries under `base` (`stores/<uid>/<hall>/b`) to turn `prev` into `next`. */
export function diffBindChanges(
  base: string,
  prev: ReadonlyMap<number, number> | null | undefined,
  next: ReadonlyMap<number, number>,
): Record<string, unknown> {
  const changes: Record<string, unknown> = {};
  if (prev) {
    for (const [slot] of prev) {
      if (!next.has(slot)) changes[`${base}/${bindKey(slot)}`] = null;
    }
  }
  for (const [slot, val] of next) {
    if (prev?.get(slot) !== val) changes[`${base}/${bindKey(slot)}`] = val;
  }
  return changes;
}

/** Database update entries under `base` (`stores/<uid>/<hall>/b`) to set or clear a 2×2 workshop's legacy single input bind. */
export function inputBindChanges(base: string, anchor: number, bind: InputBind | null): Record<string, unknown> {
  const sKey = `${base}/${bindKey(anchor + 1)}`;
  const hiKey = `${base}/${bindKey(anchor + ZONE_SIDE)}`;
  const loKey = `${base}/${bindKey(anchor + ZONE_SIDE + 1)}`;
  if (!bind) return { [sKey]: null, [hiKey]: null, [loKey]: null };
  if (bind.kind === 'store') {
    const id = bind.id >= 1 && bind.id <= MAX_STORES ? bind.id : null;
    return { [sKey]: id, [hiKey]: null, [loKey]: null };
  }
  const hi = Math.floor(bind.anchor / MAX_STORES) + 1;
  const lo = (bind.anchor % MAX_STORES) + 1;
  return { [sKey]: null, [hiKey]: hi, [loKey]: lo };
}

/** Applies a primary input bind mutation directly to an in-memory `binds` map (for tests and immediate local sync). */
export function applyInputBind(binds: Map<number, number>, anchor: number, bind: InputBind | null): void {
  binds.delete(anchor + 1);
  binds.delete(anchor + ZONE_SIDE);
  binds.delete(anchor + ZONE_SIDE + 1);
  if (!bind) return;
  if (bind.kind === 'store') {
    if (bind.id >= 1 && bind.id <= MAX_STORES) binds.set(anchor + 1, bind.id);
    return;
  }
  binds.set(anchor + ZONE_SIDE, Math.floor(bind.anchor / MAX_STORES) + 1);
  binds.set(anchor + ZONE_SIDE + 1, (bind.anchor % MAX_STORES) + 1);
}

const idChar = (id: number) => (id < 10 ? String(id) : String.fromCharCode(87 + id));
const charId = (c: number) => (c >= 49 && c <= 57 ? c - 48 : c >= 97 && c <= 122 ? c - 87 : -1);

/** What the database holds for a hall's warehouses, read; anything not of the right form reads as nothing. */
export function decodeStores(value: unknown): StoreData {
  if (!value || typeof value !== 'object') return NO_STORES;
  const v = value as { cells?: unknown; q?: unknown; b?: unknown; w?: unknown; o?: unknown; d?: unknown; f?: unknown; x?: unknown; v?: unknown; g?: unknown; e?: unknown };
  let cells: Uint8Array | null = null;
  if (typeof v.cells === 'string' && v.cells.length === ZONE_CELLS) {
    cells = new Uint8Array(ZONE_CELLS);
    for (let i = 0; i < ZONE_CELLS; i++) {
      const c = v.cells.charCodeAt(i);
      if (c === 48) continue;
      const id = charId(c);
      if (id < 1) {
        cells = null;
        break;
      }
      cells[i] = id;
    }
  }
  const quotas: Quotas = new Map();
  if (v.q && typeof v.q === 'object') {
    for (const [key, kinds] of Object.entries(v.q as Record<string, unknown>)) {
      const id = key.length === 1 ? charId(key.charCodeAt(0)) : -1;
      if (id < 1 || !kinds || typeof kinds !== 'object') continue;
      const map = new Map<number, number>();
      const places = new Set<number>();
      for (const [k, n] of Object.entries(kinds as Record<string, unknown>)) {
        const kind = Number(k.slice(1));
        if ((k[0] !== 'k' && k[0] !== 'p') || !KNOWN_ITEMS.includes(kind) || typeof n !== 'number' || !(n >= 1)) continue;
        // Places win over whole cells stored before them.
        if (k[0] === 'p') {
          places.add(kind);
          map.set(kind, Math.floor(n));
        } else if (!places.has(kind)) map.set(kind, Math.floor(n) * STORE_STACK);
      }
      if (map.size) quotas.set(id, map);
    }
  }
  const binds = new Map<number, number>();
  if (v.b && typeof v.b === 'object') {
    for (const [key, id] of Object.entries(v.b as Record<string, unknown>)) {
      const anchor = /^a(0|[1-9][0-9]*)$/.test(key) ? Number(key.slice(1)) : -1;
      if (anchor < 0 || anchor >= ZONE_CELLS || typeof id !== 'number' || !Number.isInteger(id) || id < 1 || id > MAX_STORES) continue;
      binds.set(anchor, id);
    }
  }
  const yards = new Map<number, number>();
  if (v.w && typeof v.w === 'object') {
    for (const [key, mask] of Object.entries(v.w as Record<string, unknown>)) {
      const anchor = /^a(0|[1-9][0-9]*)$/.test(key) ? Number(key.slice(1)) : -1;
      if (anchor < 0 || anchor >= ZONE_CELLS || typeof mask !== 'number' || !Number.isInteger(mask) || mask < 1 || mask > MAX_YARD) continue;
      yards.set(anchor, mask);
    }
  }
  const ovens = new Map<number, number>();
  if (v.o && typeof v.o === 'object') {
    for (const [key, mask] of Object.entries(v.o as Record<string, unknown>)) {
      const anchor = /^a(0|[1-9][0-9]*)$/.test(key) ? Number(key.slice(1)) : -1;
      if (anchor < 0 || anchor >= ZONE_CELLS || typeof mask !== 'number' || !Number.isInteger(mask) || mask < 1 || mask > MAX_YARD) continue;
      ovens.set(anchor, mask);
    }
  }
  const doors = new Map<number, number>();
  if (v.d && typeof v.d === 'object') {
    for (const [key, pos] of Object.entries(v.d as Record<string, unknown>)) {
      const anchor = /^a(0|[1-9][0-9]*)$/.test(key) ? Number(key.slice(1)) : -1;
      if (anchor < 0 || anchor >= ZONE_CELLS || typeof pos !== 'number' || !Number.isInteger(pos) || pos < 1 || pos > MAX_DOOR_POS) continue;
      doors.set(anchor, pos);
    }
  }
  const fields = new Map<number, number>();
  if (v.f && typeof v.f === 'object') {
    for (const [key, farm] of Object.entries(v.f as Record<string, unknown>)) {
      const cell = /^a(0|[1-9][0-9]*)$/.test(key) ? Number(key.slice(1)) : -1;
      if (cell < 0 || cell >= ZONE_CELLS || typeof farm !== 'number' || !Number.isInteger(farm) || farm < 1 || farm > ZONE_CELLS) continue;
      fields.set(cell, farm - 1);
    }
  }
  const outside = new Map<number, number>();
  if (v.x && typeof v.x === 'object') {
    for (const [key, value] of Object.entries(v.x as Record<string, unknown>)) {
      const anchor = /^a(0|[1-9][0-9]*)$/.test(key) ? Number(key.slice(1)) : -1;
      if (anchor < 0 || anchor >= ZONE_CELLS || typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > MAX_OUTSIDE) continue;
      outside.set(anchor, value);
    }
  }
  const mods = new Map<number, string>();
  if (v.v && typeof v.v === 'object') {
    for (const [key, text] of Object.entries(v.v as Record<string, unknown>)) {
      const anchor = /^a(0|[1-9][0-9]*)$/.test(key) ? Number(key.slice(1)) : -1;
      const read = readMods(text);
      if (anchor < 0 || anchor >= ZONE_CELLS || !read) continue;
      mods.set(anchor, read);
    }
  }
  const windows = new Map<number, string>();
  if (v.g && typeof v.g === 'object') {
    for (const [key, text] of Object.entries(v.g as Record<string, unknown>)) {
      const anchor = /^a(0|[1-9][0-9]*)$/.test(key) ? Number(key.slice(1)) : -1;
      const read = readWindows(text);
      if (anchor < 0 || anchor >= ZONE_CELLS || !read) continue;
      windows.set(anchor, read);
    }
  }
  const storeys = new Map<number, string>();
  if (v.e && typeof v.e === 'object') {
    for (const [key, text] of Object.entries(v.e as Record<string, unknown>)) {
      const anchor = /^a(0|[1-9][0-9]*)$/.test(key) ? Number(key.slice(1)) : -1;
      const read = readStoreys(text);
      if (anchor < 0 || anchor >= ZONE_CELLS || !read) continue;
      storeys.set(anchor, read);
    }
  }
  return { cells, quotas, binds, yards, ovens, doors, fields, outside, mods, windows, storeys };
}

export function encodeStoreCells(ids: Uint8Array): string {
  let out = '';
  for (let i = 0; i < ZONE_CELLS; i++) out += ids[i] ? idChar(ids[i]) : '0';
  return out;
}

/** The database key of a warehouse, and of a kind of thing in its quotas. */
export const storeKey = (id: number) => idChar(id);
export const kindKey = (kind: number) => `p${kind}`;
/** The key room kept for a kind of thing had when it was kept in whole cells. */
export const oldKindKey = (kind: number) => `k${kind}`;
/** The cells room for `places` things takes. */
export const quotaCells = (places: number) => Math.ceil(places / STORE_STACK);

/**
 * Which warehouse each cell of warehouse ground belongs to: as stored, and
 * for ground without a number, each patch that touches together a new one.
 */
export function storeIds(zones: ZoneGrid | null, cells: Uint8Array | null): Uint8Array {
  const ids = new Uint8Array(ZONE_CELLS);
  if (!zones) return ids;
  let next = 1;
  for (let i = 0; i < ZONE_CELLS; i++) {
    if (zones[i] !== WAREHOUSE) continue;
    const id = cells ? cells[i] : 0;
    if (id > 0) {
      ids[i] = id;
      next = Math.max(next, id + 1);
    }
  }
  for (let i = 0; i < ZONE_CELLS; i++) {
    if (zones[i] !== WAREHOUSE || ids[i]) continue;
    const id = Math.min(next++, MAX_STORES);
    const todo = [i];
    ids[i] = id;
    while (todo.length) {
      const j = todo.pop()!;
      const [dc, dr] = cellAt(j);
      for (const [x, y] of [[dc + 1, dr], [dc - 1, dr], [dc, dr + 1], [dc, dr - 1]]) {
        const k = cellIndex(x, y);
        if (k >= 0 && zones[k] === WAREHOUSE && !ids[k] && !(cells && cells[k])) {
          ids[k] = id;
          todo.push(k);
        }
      }
    }
  }
  return ids;
}

/** Each warehouse's cells, by its number. */
export function storeCells(ids: Uint8Array): Map<number, number[]> {
  const out = new Map<number, number[]>();
  for (let i = 0; i < ZONE_CELLS; i++) {
    const id = ids[i];
    if (!id) continue;
    let list = out.get(id);
    if (!list) out.set(id, (list = []));
    list.push(i);
  }
  return out;
}

/** The number for a new warehouse: the lowest one not in use, or 0 when they have all been taken. */
export function newStoreId(ids: Uint8Array): number {
  const used = new Set(ids);
  for (let id = 1; id <= MAX_STORES; id++) if (!used.has(id)) return id;
  return 0;
}
