import { frontOf } from './buildings';
import { TERRITORY_R2 } from './config';
import { accepts, itemCount, itemKind, type Items, itemSpot, itemValue, STACK } from './items';
import { cellAt, cellIndex, cellOfPoint, middle, underHall } from './routes';
import { quotaCells, type Quotas } from './stores';
import { type Building, gapTo, type Layout, WAREHOUSE, ZONE_CELLS, type ZoneGrid } from './zones';

// Things lying on the ground of a country, per cell (see items.ts), and the
// things on their way to or from a cell: each is held for whoever carries
// it, so two people never take the same thing or fill the same place.
// Things go down on open flat land or on a warehouse's ground, never among
// trees, on a road, a field or a building, or in front of a door. On a
// warehouse's ground they are kept in rows, three by three; on open ground
// they lie where they were put down, any way round, and get pushed about by
// whoever walks into them (see shove), over into the next cell too. A
// building site's cells take only what its builders bring there to build
// with, a thing a cell, laid in the middle (see laySites): nobody else puts
// anything there or takes it away.

/** What a cell's ground takes: nothing, things put down for now, or things kept (a warehouse). */
export const NO_GROUND = 0;
export const OPEN_GROUND = 1;
export const STORE_GROUND = 2;
/** A cell of a building site: it takes the one thing its builders bring there (see Stock.want). */
export const SITE_GROUND = 3;
/** Things a building site's cell takes. */
export const SITE_THINGS = 1;
/** How deep a working building's yard is: the cells right around it where its workers lay down what they make. */
export const YARD = 2;
/** How big a thing lying on open ground is to bump into (cells), and how far from its cell's edges it stays. */
export const THING_RADIUS = 0.075;
const EDGE = 0.06;

/** What a warehouse holds: its cells, and per kind of thing the cells it takes up (or is on its way to) and how many there are. */
export interface StoreUse {
  cells: number;
  used: number[];
  count: number[];
}

/** A number from a cell, a place on it and a salt, 0–1: where things lie when nobody saw them put down. */
function scatter(i: number, k: number, salt: number): number {
  let h = Math.imul(i * 31 + k * 7919 + salt * 104729, 2654435761) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519) >>> 0;
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

export class Stock {
  private lying: Items = new Uint8Array(ZONE_CELLS);
  /**
   * Where each thing lies, by cell * STACK + its place on the cell (the
   * first `count` of a cell are there): x, y in cells from the hall's
   * centre cell's north-west corner, and the way it lies (radians).
   */
  readonly px = new Float32Array(ZONE_CELLS * STACK);
  readonly py = new Float32Array(ZONE_CELLS * STACK);
  readonly pa = new Float32Array(ZONE_CELLS * STACK);
  /** Per cell: the warehouse it belongs to (0: none), and the cells each warehouse keeps for kinds of things. */
  readonly storeId = new Uint8Array(ZONE_CELLS);
  quotas: Quotas = new Map();
  /** What each warehouse holds, worked out when first needed after a change. */
  private use: Map<number, StoreUse> | null = null;

  /** What lies on each cell: kind * 8 + how many. */
  get items(): Items {
    return this.lying;
  }

  /** Takes up new things per cell: those already lying where they were stay put, the rest are laid out. */
  set items(items: Items) {
    const before = this.lying;
    this.lying = items;
    this.use = null;
    for (let i = 0; i < ZONE_CELLS; i++) {
      const v = items[i];
      if (!v) continue;
      const old = before[i];
      const kept = old && itemKind(old) === itemKind(v) && before !== items ? Math.min(itemCount(old), itemCount(v)) : 0;
      for (let k = kept; k < itemCount(v); k++) this.placeNew(i, k, NaN, NaN);
    }
  }
  /** Things on their way to a cell, and their kind; things someone is on the way to take from a cell. */
  readonly incoming = new Uint8Array(ZONE_CELLS);
  readonly inKind = new Uint8Array(ZONE_CELLS);
  readonly outgoing = new Uint8Array(ZONE_CELLS);
  /** Per cell: NO_GROUND, OPEN_GROUND, STORE_GROUND or SITE_GROUND. */
  readonly ground = new Uint8Array(ZONE_CELLS);
  /** Per cell of a building site: the kind of thing its builders bring there, WOOD for a log of any wood (0: not a site's cell). */
  readonly want = new Uint8Array(ZONE_CELLS);
  /** The ground as the zones make it, building sites aside. */
  private bare = new Uint8Array(ZONE_CELLS);

  /**
   * Sets which cells take things, from the zones, the land (`flat`: open
   * flat land by index) and the doors to keep clear.
   */
  lay(zones: ZoneGrid | null, flat: (i: number) => boolean, doors: Iterable<number>): void {
    for (let i = 0; i < ZONE_CELLS; i++) {
      const zone = zones ? zones[i] : 0;
      const [dc, dr] = cellAt(i);
      const ok = (zone === 0 || zone === WAREHOUSE) && dc * dc + dr * dr <= TERRITORY_R2 && !underHall(dc, dr) && flat(i);
      const was = this.ground[i];
      this.ground[i] = !ok ? NO_GROUND : zone === WAREHOUSE ? STORE_GROUND : OPEN_GROUND;
      // Ground that became a warehouse's: what lies there is put in rows; ground that stopped being one: it stays where it was.
      if (this.ground[i] === STORE_GROUND && was !== STORE_GROUND) for (let k = 0; k < itemCount(this.lying[i]); k++) this.placeNew(i, k, NaN, NaN);
    }
    for (const i of doors) if (i >= 0) this.ground[i] = NO_GROUND;
    this.bare.set(this.ground);
    this.want.fill(0);
    this.use = null;
  }

  /**
   * Marks the cells of building sites (after `lay`): each cell `need` names
   * a kind of thing for takes that one thing, brought by the site's
   * builders; cells that were a site's and are no more go back to what the
   * zones make of them.
   */
  laySites(sites: Iterable<{ cells: number[]; need: number[] }>): void {
    for (let i = 0; i < ZONE_CELLS; i++) {
      if (!this.want[i]) continue;
      this.want[i] = 0;
      this.ground[i] = this.bare[i];
    }
    for (const site of sites) {
      site.need.forEach((kind, k) => {
        const i = site.cells[k];
        if (!kind || i === undefined || i < 0) return;
        const was = this.ground[i];
        this.want[i] = kind;
        this.ground[i] = SITE_GROUND;
        // What lies there already is laid out in the middle.
        if (was !== SITE_GROUND) for (let n = 0; n < itemCount(this.lying[i]); n++) this.placeNew(i, n, NaN, NaN);
      });
    }
    this.use = null;
  }

  /** Whether a building site's cell has the thing its builders bring there (true for any other cell). */
  stocked(i: number): boolean {
    const v = this.lying[i];
    return !this.want[i] || (accepts(this.want[i], itemKind(v)) && itemCount(v) >= SITE_THINGS);
  }

  /** Whether a building site's cell still waits for its thing with nobody bringing it, and nothing else lying in its way. */
  waiting(i: number): boolean {
    return !!this.want[i] && !this.incoming[i] && !itemCount(this.lying[i]);
  }

  /** Things on a cell that do not belong there: all of them, but on a building site's cell the one brought for it. */
  extra(i: number): number {
    const v = this.lying[i];
    const has = itemCount(v);
    if (has && this.ground[i] === SITE_GROUND && accepts(this.want[i], itemKind(v))) return Math.max(0, has - SITE_THINGS);
    return has;
  }

  /**
   * Lays the k-th thing on cell `i` down: in its row on a warehouse's ground,
   * elsewhere near (x, y) when given (where whoever put it down stood), or
   * anywhere on the cell, a little apart from what lies there already.
   */
  private placeNew(i: number, k: number, x: number, y: number): void {
    const at = i * STACK + k;
    if (this.ground[i] === SITE_GROUND) {
      // Brought to build with: in the middle of the cell, a little apart if there are more.
      const [dc, dr] = cellAt(i);
      const [sx, sy] = SITE_SPOTS[k % SITE_SPOTS.length];
      this.px[at] = dc + sx;
      this.py[at] = dr + sy;
      this.pa[at] = 0;
      return;
    }
    if (this.ground[i] === STORE_GROUND) {
      const [sx, sy] = itemSpot(i, k);
      this.px[at] = sx;
      this.py[at] = sy;
      this.pa[at] = 0;
      return;
    }
    const [dc, dr] = cellAt(i);
    const near = Number.isFinite(x) && Number.isFinite(y);
    let bestX = dc + 0.5;
    let bestY = dr + 0.5;
    let bestScore = -Infinity;
    for (let t = 0; t < 6; t++) {
      const cx = dc + EDGE + (1 - 2 * EDGE) * scatter(i, k, 2 * t + 1);
      const cy = dr + EDGE + (1 - 2 * EDGE) * scatter(i, k, 2 * t + 2);
      // Room from the others there, and close to where it was put down.
      let gap = 1;
      for (let j = 0; j < k; j++) gap = Math.min(gap, Math.hypot(this.px[i * STACK + j] - cx, this.py[i * STACK + j] - cy));
      const score = Math.min(gap, 3 * THING_RADIUS) - (near ? 0.25 * Math.hypot(cx - x, cy - y) : 0);
      if (score > bestScore) {
        bestScore = score;
        bestX = cx;
        bestY = cy;
      }
    }
    this.px[at] = bestX;
    this.py[at] = bestY;
    this.pa[at] = (scatter(i, k, 99) - 0.5) * Math.PI;
  }

  /** Lays the k-th thing on open ground of cell `i` at (x, y), turned `a`, as it lay before (kept within its cell). */
  setSpot(i: number, k: number, x: number, y: number, a: number): void {
    if (this.ground[i] === STORE_GROUND || this.ground[i] === SITE_GROUND || k >= itemCount(this.lying[i])) return;
    const [dc, dr] = cellAt(i);
    const at = i * STACK + k;
    this.px[at] = Math.max(dc + EDGE, Math.min(dc + 1 - EDGE, x));
    this.py[at] = Math.max(dr + EDGE, Math.min(dr + 1 - EDGE, y));
    this.pa[at] = a;
  }

  /** Moves the thing in place `from` of a cell into place `to` of the same or another cell. */
  private moveSpot(from: number, to: number): void {
    this.px[to] = this.px[from];
    this.py[to] = this.py[from];
    this.pa[to] = this.pa[from];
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
    const own = quotaCells(quota.get(kind) ?? 0);
    if ((use.used[kind] ?? 0) < own) return true;
    let kept = 0;
    for (const n of quota.values()) kept += quotaCells(n);
    let over = 0;
    for (let k = 1; k < use.used.length; k++) over += Math.max(0, (use.used[k] ?? 0) - quotaCells(quota.get(k) ?? 0));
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

  /** How many more things of `kind` a cell takes, counting those on their way there; none where `trees` stand. A building site's cell takes only its own thing. */
  room(i: number, kind: number, trees: number): number {
    if (!this.ground[i] || trees > 0) return 0;
    const v = this.items[i];
    const has = itemCount(v);
    if (has && itemKind(v) !== kind) return 0;
    if (this.incoming[i] && this.inKind[i] !== kind) return 0;
    if (this.ground[i] === SITE_GROUND) return accepts(this.want[i], kind) ? Math.max(0, SITE_THINGS - has - this.incoming[i]) : 0;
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

  /** Puts one thing of `kind` down on a cell, near (x, y) if given; false when it does not fit there. */
  put(i: number, kind: number, x = NaN, y = NaN): boolean {
    const v = this.lying[i];
    const has = itemCount(v);
    if ((has && itemKind(v) !== kind) || has >= STACK) return false;
    this.lying[i] = itemValue(kind, has + 1);
    this.placeNew(i, has, x, y);
    this.use = null;
    return true;
  }

  /** Takes one thing off a cell (the one nearest (x, y) on open ground, the last put in a row on a warehouse's): its kind, or 0 when nothing lies there. */
  take(i: number, x = NaN, y = NaN): number {
    const v = this.lying[i];
    const has = itemCount(v);
    if (!has) return 0;
    if (this.ground[i] !== STORE_GROUND && Number.isFinite(x) && Number.isFinite(y)) {
      let best = has - 1;
      let bestD = Infinity;
      for (let k = 0; k < has; k++) {
        const d = (this.px[i * STACK + k] - x) ** 2 + (this.py[i * STACK + k] - y) ** 2;
        if (d < bestD) {
          bestD = d;
          best = k;
        }
      }
      // The last one takes its place.
      if (best !== has - 1) this.moveSpot(i * STACK + has - 1, i * STACK + best);
    }
    this.lying[i] = has > 1 ? itemValue(itemKind(v), has - 1) : 0;
    this.use = null;
    return itemKind(v);
  }

  /**
   * Someone at (x, y), `r` cells round, walking (vx, vy) into the things lying loose on
   * open ground: those they touch are pushed out of their way, turning a
   * little as they go, and over into the next cell when pushed across its
   * edge and it takes them (open ground with no trees, nothing else lying
   * there or on its way, room left); else they stop at the edge. Things
   * someone is coming for stay on their cell, and with `cross` false none
   * leaves its cell (a country shown in another player's browser, whose
   * things lie as its owner's browser says). True when a thing changed cell.
   */
  shove(x: number, y: number, r: number, vx: number, vy: number, trees: (i: number) => number, cross = true): boolean {
    const reach = r + THING_RADIUS;
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    let crossed = false;
    for (let b = -1; b <= 1; b++) {
      for (let a = -1; a <= 1; a++) {
        const i = cellIndex(cx + a, cy + b);
        if (i < 0 || this.ground[i] !== OPEN_GROUND || !this.lying[i]) continue;
        const [dc, dr] = cellAt(i);
        for (let k = itemCount(this.lying[i]) - 1; k >= 0; k--) {
          const at = i * STACK + k;
          let dx = this.px[at] - x;
          let dy = this.py[at] - y;
          const d2 = dx * dx + dy * dy;
          if (d2 >= reach * reach) continue;
          let d = Math.sqrt(d2);
          if (d < 1e-4) {
            dx = Math.cos(at);
            dy = Math.sin(at);
            d = 1;
          }
          const nx = x + (dx / d) * reach;
          const ny = y + (dy / d) * reach;
          // Pushed by someone going past it, not straight at it, it turns a little.
          this.pa[at] += ((dx * vy - dy * vx) / d) * (reach - d) * 4;
          const to = cellOfPoint(nx, ny);
          if (cross && to !== i && to >= 0 && this.takesShoved(to, itemKind(this.lying[i]), trees) && this.free(i) > 0) {
            const kind = itemKind(this.lying[i]);
            const n = itemCount(this.lying[to]);
            this.px[at] = nx;
            this.py[at] = ny;
            this.moveSpot(at, to * STACK + n);
            this.lying[to] = itemValue(kind, n + 1);
            const has = itemCount(this.lying[i]);
            if (k !== has - 1) this.moveSpot(i * STACK + has - 1, at);
            this.lying[i] = has > 1 ? itemValue(kind, has - 1) : 0;
            this.use = null;
            crossed = true;
            continue;
          }
          this.px[at] = Math.max(dc + EDGE, Math.min(dc + 1 - EDGE, nx));
          this.py[at] = Math.max(dr + EDGE, Math.min(dr + 1 - EDGE, ny));
        }
      }
    }
    return crossed;
  }

  /** Whether a thing of `kind` pushed over a cell's edge may go on into it. */
  private takesShoved(i: number, kind: number, trees: (i: number) => number): boolean {
    if (this.ground[i] !== OPEN_GROUND || this.incoming[i] || trees(i) > 0) return false;
    const v = this.lying[i];
    return !v || (itemKind(v) === kind && itemCount(v) < STACK);
  }

  /** Lets go of every place held and every thing someone was coming for. */
  forget(): void {
    this.incoming.fill(0);
    this.outgoing.fill(0);
    this.use = null;
  }

  /** The cell with a thing of `kind` (or any log, for WOOD) nobody has come for, anywhere (warehouses too, not building sites), nearest (x, y); -1 when there is none. */
  freeNear(x: number, y: number, kind: number, skip: (i: number) => boolean = () => false): number {
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < ZONE_CELLS; i++) {
      const v = this.lying[i];
      if (!v || !accepts(kind, itemKind(v)) || this.ground[i] === SITE_GROUND || this.free(i) <= 0 || skip(i)) continue;
      const [mx, my] = middle(i);
      const d = Math.hypot(mx - x, my - y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  /** Things of `kind` (or logs of any wood, for WOOD) lying anywhere but on building sites that nobody has come for. */
  freeCount(kind: number): number {
    let n = 0;
    for (let i = 0; i < ZONE_CELLS; i++) if (this.lying[i] && accepts(kind, itemKind(this.lying[i])) && this.ground[i] !== SITE_GROUND) n += this.free(i);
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
      if (!this.ground[i] || this.ground[i] === SITE_GROUND || !accept(i)) continue;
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
      if (!g || g === SITE_GROUND || !accept(i) || this.room(i, kind, trees(i)) <= 0) continue;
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
        if (i < 0 || !this.ground[i] || this.ground[i] === SITE_GROUND || this.room(i, kind, trees(i)) <= 0) continue;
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
    if (!this.ground[i] || this.ground[i] === SITE_GROUND) return false;
    const gap = gapTo(b, i);
    return gap >= 1 && gap <= YARD;
  }

  /** The cell with things nobody has come for, outside warehouses and building sites, nearest (x, y); -1 when there is none. */
  looseNear(x: number, y: number, skip: (i: number) => boolean = () => false): number {
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < ZONE_CELLS; i++) {
      if (!this.items[i] || this.ground[i] === STORE_GROUND || this.ground[i] === SITE_GROUND || this.free(i) <= 0 || skip(i)) continue;
      const [mx, my] = middle(i);
      const d = Math.hypot(mx - x, my - y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  /** Things of each kind kept in warehouses, brought to building sites, and lying about elsewhere. */
  totals(): { kept: number[]; loose: number[]; sites: number[] } {
    const kept: number[] = [];
    const loose: number[] = [];
    const sites: number[] = [];
    for (let i = 0; i < ZONE_CELLS; i++) {
      const v = this.items[i];
      if (!v) continue;
      const list = this.ground[i] === STORE_GROUND ? kept : this.ground[i] === SITE_GROUND ? sites : loose;
      const k = itemKind(v);
      list[k] = (list[k] ?? 0) + itemCount(v);
    }
    return { kept, loose, sites };
  }
}

/** Where things brought to a building site's cell lie on it (from its north-west corner): the first in the middle. */
const SITE_SPOTS: [number, number][] = [
  [0.5, 0.54],
  [0.3, 0.34],
  [0.7, 0.34],
  [0.3, 0.74],
  [0.7, 0.74],
];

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
