import { frontOf } from './buildings';
import { TERRITORY_R2 } from './config';
import { itemCount, itemKind, type Items, itemValue, STACK } from './items';
import { cellAt, cellIndex, middle, underHall } from './routes';
import type { Quotas } from './stores';
import { type Building, gapTo, type Layout, WAREHOUSE, ZONE_CELLS, type ZoneGrid } from './zones';

// Things lying on the ground of a country, per cell (see items.ts), and the
// things on their way to or from a cell: each is held for whoever carries
// it, so two people never take the same thing or fill the same place.
// Things go down on open flat land or on a warehouse's ground, never among
// trees, on a road, a field or a building, or in front of a door.

/** What a cell's ground takes: nothing, things put down for now, or things kept (a warehouse). */
export const NO_GROUND = 0;
export const OPEN_GROUND = 1;
export const STORE_GROUND = 2;
/** How deep a working building's yard is: the cells right around it where its workers lay down what they make. */
export const YARD = 2;

/** What a warehouse holds: its cells, and per kind of thing the cells it takes up (or is on its way to) and how many there are. */
export interface StoreUse {
  cells: number;
  used: number[];
  count: number[];
}

export class Stock {
  private lying: Items = new Uint8Array(ZONE_CELLS);
  /** Per cell: the warehouse it belongs to (0: none), and the cells each warehouse keeps for kinds of things. */
  readonly storeId = new Uint8Array(ZONE_CELLS);
  quotas: Quotas = new Map();
  /** What each warehouse holds, worked out when first needed after a change. */
  private use: Map<number, StoreUse> | null = null;

  /** What lies on each cell: kind * 8 + how many. */
  get items(): Items {
    return this.lying;
  }

  set items(items: Items) {
    this.lying = items;
    this.use = null;
  }
  /** Things on their way to a cell, and their kind; things someone is on the way to take from a cell. */
  readonly incoming = new Uint8Array(ZONE_CELLS);
  readonly inKind = new Uint8Array(ZONE_CELLS);
  readonly outgoing = new Uint8Array(ZONE_CELLS);
  /** Per cell: NO_GROUND, OPEN_GROUND or STORE_GROUND. */
  readonly ground = new Uint8Array(ZONE_CELLS);

  /**
   * Sets which cells take things, from the zones, the land (`flat`: open
   * flat land by index) and the doors to keep clear.
   */
  lay(zones: ZoneGrid | null, flat: (i: number) => boolean, doors: Iterable<number>): void {
    for (let i = 0; i < ZONE_CELLS; i++) {
      const zone = zones ? zones[i] : 0;
      const [dc, dr] = cellAt(i);
      const ok = (zone === 0 || zone === WAREHOUSE) && dc * dc + dr * dr <= TERRITORY_R2 && !underHall(dc, dr) && flat(i);
      this.ground[i] = !ok ? NO_GROUND : zone === WAREHOUSE ? STORE_GROUND : OPEN_GROUND;
    }
    for (const i of doors) if (i >= 0) this.ground[i] = NO_GROUND;
    this.use = null;
  }

  /** Which warehouse each cell belongs to, and the cells each keeps for kinds of things. */
  layStores(ids: Uint8Array, quotas: Quotas): void {
    this.storeId.set(ids);
    this.quotas = quotas;
    this.use = null;
  }

  /** What a warehouse holds now (counting what is on its way there). */
  storeUse(id: number): StoreUse {
    if (!this.use) {
      const all = new Map<number, StoreUse>();
      for (let i = 0; i < ZONE_CELLS; i++) {
        if (this.ground[i] !== STORE_GROUND) continue;
        const w = this.storeId[i];
        let u = all.get(w);
        if (!u) all.set(w, (u = { cells: 0, used: [], count: [] }));
        u.cells++;
        const v = this.lying[i];
        const kind = itemCount(v) ? itemKind(v) : this.incoming[i] ? this.inKind[i] : 0;
        if (!kind) continue;
        u.used[kind] = (u.used[kind] ?? 0) + 1;
        if (itemCount(v)) u.count[kind] = (u.count[kind] ?? 0) + itemCount(v);
      }
      this.use = all;
    }
    return this.use.get(id) ?? { cells: 0, used: [], count: [] };
  }

  /**
   * Whether an empty cell of a warehouse may start a stack of `kind`: while
   * the kind has fewer cells than the warehouse keeps for it, or some of the
   * cells kept for anything are free.
   */
  private opens(i: number, kind: number): boolean {
    const id = this.storeId[i];
    const quota = this.quotas.get(id);
    if (!quota || !quota.size) return true;
    const use = this.storeUse(id);
    const own = quota.get(kind) ?? 0;
    if ((use.used[kind] ?? 0) < own) return true;
    let kept = 0;
    for (const n of quota.values()) kept += n;
    let over = 0;
    for (let k = 1; k < use.used.length; k++) over += Math.max(0, (use.used[k] ?? 0) - (quota.get(k) ?? 0));
    return use.cells - kept - over > 0;
  }

  count(i: number): number {
    return itemCount(this.items[i]);
  }

  kind(i: number): number {
    return itemKind(this.items[i]);
  }

  /** Things on a cell that nobody is on the way to take. */
  free(i: number): number {
    return Math.max(0, itemCount(this.items[i]) - this.outgoing[i]);
  }

  /** How many more things of `kind` a cell takes, counting those on their way there; none where `trees` stand. */
  room(i: number, kind: number, trees: number): number {
    if (!this.ground[i] || trees > 0) return 0;
    const v = this.items[i];
    const has = itemCount(v);
    if (has && itemKind(v) !== kind) return 0;
    if (this.incoming[i] && this.inKind[i] !== kind) return 0;
    if (!has && !this.incoming[i] && this.ground[i] === STORE_GROUND && !this.opens(i, kind)) return 0;
    return Math.max(0, STACK - has - this.incoming[i]);
  }

  /** Holds a place on a cell for one thing of `kind`, and lets it go. */
  hold(i: number, kind: number): void {
    if (!this.incoming[i]) this.inKind[i] = kind;
    this.incoming[i]++;
    this.use = null;
  }

  unhold(i: number): void {
    if (this.incoming[i]) this.incoming[i]--;
    this.use = null;
  }

  /** Holds one thing on a cell for whoever comes to take it, and lets it go. */
  claim(i: number): void {
    this.outgoing[i]++;
  }

  unclaim(i: number): void {
    if (this.outgoing[i]) this.outgoing[i]--;
  }

  /** Puts one thing of `kind` down on a cell; false when it does not fit there. */
  put(i: number, kind: number): boolean {
    const v = this.items[i];
    const has = itemCount(v);
    if ((has && itemKind(v) !== kind) || has >= STACK) return false;
    this.items[i] = itemValue(kind, has + 1);
    this.use = null;
    return true;
  }

  /** Takes one thing off a cell: its kind, or 0 when nothing lies there. */
  take(i: number): number {
    const v = this.items[i];
    const has = itemCount(v);
    if (!has) return 0;
    this.items[i] = has > 1 ? itemValue(itemKind(v), has - 1) : 0;
    this.use = null;
    return itemKind(v);
  }

  /** Lets go of every place held and every thing someone was coming for. */
  forget(): void {
    this.incoming.fill(0);
    this.outgoing.fill(0);
    this.use = null;
  }

  /** The cell with a thing of `kind` nobody has come for, anywhere (warehouses too), nearest (x, y); -1 when there is none. */
  freeNear(x: number, y: number, kind: number, skip: (i: number) => boolean = () => false): number {
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < ZONE_CELLS; i++) {
      const v = this.lying[i];
      if (!v || itemKind(v) !== kind || this.free(i) <= 0 || skip(i)) continue;
      const [mx, my] = middle(i);
      const d = Math.hypot(mx - x, my - y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  /** Things of `kind` lying anywhere that nobody has come for. */
  freeCount(kind: number): number {
    let n = 0;
    for (let i = 0; i < ZONE_CELLS; i++) if (this.lying[i] && itemKind(this.lying[i]) === kind) n += this.free(i);
    return n;
  }

  /**
   * The cell that takes one more thing of `kind` best for something at
   * (x, y): the nearest, a stack already started counting `stacking` cells
   * nearer (so stacks fill up rather than spread), among the cells `accept`
   * lets through; -1 when there is none.
   */
  nearest(x: number, y: number, kind: number, trees: (i: number) => number, accept: (i: number) => boolean, stacking = 0.8): number {
    let best = -1;
    let bestScore = Infinity;
    for (let i = 0; i < ZONE_CELLS; i++) {
      if (!this.ground[i] || !accept(i)) continue;
      if (this.room(i, kind, trees(i)) <= 0) continue;
      const [mx, my] = middle(i);
      const score = Math.hypot(mx - x, my - y) - (this.items[i] || this.incoming[i] ? stacking : 0);
      if (score < bestScore) {
        bestScore = score;
        best = i;
      }
    }
    return best;
  }

  /** Where something put down near (x, y) goes: the nearest open place, a warehouse's ground a little before the rest. */
  dropNear(x: number, y: number, kind: number, trees: (i: number) => number, accept: (i: number) => boolean = () => true): number {
    let best = -1;
    let bestScore = Infinity;
    for (let i = 0; i < ZONE_CELLS; i++) {
      const g = this.ground[i];
      if (!g || !accept(i) || this.room(i, kind, trees(i)) <= 0) continue;
      const [mx, my] = middle(i);
      const score = Math.hypot(mx - x, my - y) - (this.items[i] || this.incoming[i] ? 0.8 : 0) - (g === STORE_GROUND ? 1.5 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = i;
      }
    }
    return best;
  }

  /** A warehouse's cell that takes one more thing of `kind`, nearest (x, y); -1 when every warehouse is full (or there is none). */
  storeNear(x: number, y: number, kind: number, trees: (i: number) => number): number {
    return this.nearest(x, y, kind, trees, (i) => this.ground[i] === STORE_GROUND, 1.2);
  }

  /**
   * Where a working building lays down what its workers make: on the open
   * cells right around it (two deep), nearest its door first; -1 when they
   * are full.
   */
  yardOf(b: Building, kind: number, trees: (i: number) => number): number {
    const [fx, fy] = frontOf(b);
    let best = -1;
    let bestScore = Infinity;
    for (let dr = b.dr - YARD; dr < b.dr + b.h + YARD; dr++) {
      for (let dc = b.dc - YARD; dc < b.dc + b.w + YARD; dc++) {
        const i = cellIndex(dc, dr);
        if (i < 0 || !this.ground[i] || this.room(i, kind, trees(i)) <= 0) continue;
        const gap = gapTo(b, i);
        if (gap < 1 || gap > YARD) continue;
        const [mx, my] = middle(i);
        const score = gap * 2.5 + Math.hypot(mx - fx, my - fy) - (this.items[i] || this.incoming[i] ? 0.6 : 0);
        if (score < bestScore) {
          bestScore = score;
          best = i;
        }
      }
    }
    return best;
  }

  /** A cell of a working building's yard (open ground round it, YARD deep), trees or not. */
  inYard(b: Building, i: number): boolean {
    if (!this.ground[i]) return false;
    const gap = gapTo(b, i);
    return gap >= 1 && gap <= YARD;
  }

  /** The cell with things nobody has come for, outside warehouses, nearest (x, y); -1 when there is none. */
  looseNear(x: number, y: number, skip: (i: number) => boolean = () => false): number {
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < ZONE_CELLS; i++) {
      if (!this.items[i] || this.ground[i] === STORE_GROUND || this.free(i) <= 0 || skip(i)) continue;
      const [mx, my] = middle(i);
      const d = Math.hypot(mx - x, my - y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  /** Things of each kind kept in warehouses and lying about elsewhere. */
  totals(): { kept: number[]; loose: number[] } {
    const kept: number[] = [];
    const loose: number[] = [];
    for (let i = 0; i < ZONE_CELLS; i++) {
      const v = this.items[i];
      if (!v) continue;
      const list = this.ground[i] === STORE_GROUND ? kept : loose;
      const k = itemKind(v);
      list[k] = (list[k] ?? 0) + itemCount(v);
    }
    return { kept, loose };
  }
}

/**
 * The cells to keep clear in front of doors: the town hall's (`hallDoor`)
 * and the cell right outside each built building's door.
 */
export function doorCells(layout: Layout, hallDoor: number): number[] {
  const out = [hallDoor];
  for (const b of layout.buildings) {
    if (b.planned) continue;
    const [x] = frontOf(b);
    out.push(cellIndex(Math.floor(x), b.dr + b.h));
  }
  return out;
}
