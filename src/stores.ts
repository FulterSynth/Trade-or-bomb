import { CORE_CELLS, CORE_LAND, CORE_SIDE } from './cells';
import { KNOWN_ITEMS, STORE_STACK } from './items';
import { cellAt, cellIndex } from './routes';
import { readWindows } from './windows';
import { readOvens } from './ovens';
import { readStoreys } from './storeys';
import { SURVEY_DONE, SURVEY_PLANNED, type Surveys } from './underground';
import { isCellsText, storedCells, WAREHOUSE, ZONE_CELLS, type ZoneGrid } from './zones';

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
   * Where along its side the door of a working building of any size is (by
   * its north-west cell): in half cells from the west or north end of that
   * side, odd in the middle of a cell, even between two (stores/.../d/a<cell>,
   * 1 to MAX_DOOR_POS). None: in the middle of the side.
   */
  doors?: Map<number, number>;
  /**
   * The working building each cell is marked for (cell → the building's
   * north-west cell): a field for the farm that works it, wherever it lies
   * in the country, any other cell for the building whose work zone it is
   * in (stores/.../f/a<cell> = the building's cell + 1; see farmOf and
   * markedZone in zones.ts).
   */
  fields?: Map<number, number>;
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
  /** The ovens of each bakery with any, built or to be (by its north-west cell; stores/.../v/a<cell>, see ovens.ts), and how each mine stands that was flooded once (see underground.ts). */
  ovens?: Map<number, string>;
  /** What the player asked to know of the ground (stores/.../x/a<cell>; see underground.ts). */
  surveys?: Surveys;
  /** Whether what players once built in and round working buildings (OLD_PARTS) is still stored: nothing reads it, and it goes with the next change. */
  old?: boolean;
  /** The entries of that kept where ovens are now (stores/.../v), by their keys: they go with it. */
  oldMods?: string[];
}

/** Where stores/<uid>/<hall key>/ kept what was built in and round working buildings, before those had just workers (and, among the ovens, StoreData.oldMods). */
export const OLD_PARTS = ['w', 'o'] as const;

export const NO_STORES: StoreData = { cells: null, quotas: new Map(), binds: new Map(), doors: new Map(), fields: new Map(), windows: new Map(), storeys: new Map(), ovens: new Map() };

/** The furthest a door can be along a side, in half cells (the middle of the third cell of a 3-cell side). */
export const MAX_DOOR_POS = 5;

/** The database key of the tie of a working building (by its north-west cell) to a warehouse. */
export const bindKey = (anchor: number) => `a${anchor}`;

/**
 * Cell indices of the corners of the square a city is founded with, outside its circular disc (those cells go by other numbers, see cells.ts).
 * Never part of any building or warehouse, so their `stores/.../b/a<slot>` entries
 * safely store extra multi-bind edges within the existing 1..35 RTDB rules.
 */
export const LINK_SLOTS: readonly number[] = (() => {
  const out: number[] = [];
  for (let i = 0; i < CORE_CELLS; i++) if (!CORE_LAND[i]) out.push(i);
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
  if (!own || !binds?.size || anchor < 0 || anchor >= CORE_CELLS || anchor % CORE_SIDE >= CORE_SIDE - 1 || Math.floor(anchor / CORE_SIDE) >= CORE_SIDE - 1) return null;
  const store = binds.get(anchor + 1) ?? 0;
  if (store >= 1 && store <= MAX_STORES) return { kind: 'store', id: store };
  const hi = binds.get(anchor + CORE_SIDE) ?? 0;
  const lo = binds.get(anchor + CORE_SIDE + 1) ?? 0;
  if (hi >= 1 && lo >= 1 && lo <= MAX_STORES) {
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
    keepSlots.add(anchor + CORE_SIDE);
    keepSlots.add(anchor + CORE_SIDE + 1);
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
  const hiKey = `${base}/${bindKey(anchor + CORE_SIDE)}`;
  const loKey = `${base}/${bindKey(anchor + CORE_SIDE + 1)}`;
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
  binds.delete(anchor + CORE_SIDE);
  binds.delete(anchor + CORE_SIDE + 1);
  if (!bind) return;
  if (bind.kind === 'store') {
    if (bind.id >= 1 && bind.id <= MAX_STORES) binds.set(anchor + 1, bind.id);
    return;
  }
  binds.set(anchor + CORE_SIDE, Math.floor(bind.anchor / MAX_STORES) + 1);
  binds.set(anchor + CORE_SIDE + 1, (bind.anchor % MAX_STORES) + 1);
}

const idChar = (id: number) => (id < 10 ? String(id) : String.fromCharCode(87 + id));
const charId = (c: number) => (c >= 49 && c <= 57 ? c - 48 : c >= 97 && c <= 122 ? c - 87 : -1);

/** What the database holds for a hall's warehouses, read; anything not of the right form reads as nothing. */
export function decodeStores(value: unknown): StoreData {
  if (!value || typeof value !== 'object') return NO_STORES;
  const v = value as { cells?: unknown; q?: unknown; b?: unknown; d?: unknown; f?: unknown; g?: unknown; e?: unknown; v?: unknown; x?: unknown };
  let cells: Uint8Array | null = null;
  if (isCellsText(v.cells)) {
    cells = new Uint8Array(ZONE_CELLS);
    for (let i = 0; i < v.cells.length; i++) {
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
  const ovens = new Map<number, string>();
  const oldMods: string[] = [];
  if (v.v && typeof v.v === 'object') {
    for (const [key, text] of Object.entries(v.v as Record<string, unknown>)) {
      const anchor = /^a(0|[1-9][0-9]*)$/.test(key) ? Number(key.slice(1)) : -1;
      const read = readOvens(text);
      if (!read) oldMods.push(key);
      else if (anchor >= 0 && anchor < ZONE_CELLS) ovens.set(anchor, read);
    }
  }
  const surveys = new Map<number, boolean>();
  if (v.x && typeof v.x === 'object') {
    for (const [key, n] of Object.entries(v.x as Record<string, unknown>)) {
      const cell = /^a(0|[1-9][0-9]*)$/.test(key) ? Number(key.slice(1)) : -1;
      // Anything else there was built in working buildings long ago: nothing reads it.
      if (cell >= 0 && cell < ZONE_CELLS && (n === SURVEY_PLANNED || n === SURVEY_DONE)) surveys.set(cell, n === SURVEY_DONE);
    }
  }
  const old = oldMods.length > 0 || OLD_PARTS.some((k) => (value as Record<string, unknown>)[k] !== undefined);
  return { cells, quotas, binds, doors, fields, windows, storeys, ovens, surveys, ...(old ? { old } : {}), ...(oldMods.length ? { oldMods } : {}) };
}

export function encodeStoreCells(ids: Uint8Array): string {
  let out = '';
  const n = storedCells(ids);
  for (let i = 0; i < n; i++) out += ids[i] ? idChar(ids[i]) : '0';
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
