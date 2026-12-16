import { KNOWN_ITEMS, STORE_STACK } from './items';
import { cellAt, cellIndex } from './routes';
import { WAREHOUSE, ZONE_CELLS, ZONE_SIDE, type ZoneGrid } from './zones';

// Warehouses. The zones say which cells are warehouse ground; which
// warehouse each of them belongs to is stored apart (stores/<uid>/<hall
// key>/cells: one character per cell, '0' none, '1'-'9' and 'a'-'z' the
// warehouse), so that a new warehouse marked right next to an old one stays a
// warehouse of its own, and an old one can be made bigger. Each warehouse can
// keep room for one kind of thing (stores/.../q/<warehouse>/p<kind>: how many
// places, one thing each; stored as k<kind>, whole cells, before places); it
// takes as many cells as that needs, and the rest take anything. Warehouse ground marked before
// warehouses had numbers gets them here: each patch of it that touches
// together is one warehouse. A working building can be tied to one warehouse
// (stores/.../b/a<cell>: the warehouse's number, <cell> the building's
// north-west cell): what lies in its yard is carried only there, and that
// warehouse takes nothing else. A 2×2 mill or bakery can also bind its input
// source on its non-anchor cells (a<anchor+1> for a warehouse, or
// a<anchor+ZONE_SIDE> & a<anchor+ZONE_SIDE+1> for an upstream building).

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
  /** Working buildings tied to a warehouse: north-west cell → warehouse (plus encoded input ties on 2×2 workshop non-anchor cells). */
  binds: Map<number, number>;
}

export const NO_STORES: StoreData = { cells: null, quotas: new Map(), binds: new Map() };

/** The database key of the tie of a working building (by its north-west cell) to a warehouse. */
export const bindKey = (anchor: number) => `a${anchor}`;

/** Reads the input source bound to a 2×2 workshop (mill or bakery) at `anchor`, or null when it fetches from anywhere. */
export function inputBindOf(anchor: number, binds: ReadonlyMap<number, number> | null | undefined): InputBind | null {
  if (!binds?.size || anchor < 0 || anchor % ZONE_SIDE >= ZONE_SIDE - 1 || Math.floor(anchor / ZONE_SIDE) >= ZONE_SIDE - 1) return null;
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

/** Database update entries under `base` (`stores/<uid>/<hall>/b`) to set or clear a 2×2 workshop's input bind. */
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

/** Applies an input bind mutation directly to an in-memory `binds` map (for tests and immediate local sync). */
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
  const v = value as { cells?: unknown; q?: unknown; b?: unknown };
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
  return { cells, quotas, binds };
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
