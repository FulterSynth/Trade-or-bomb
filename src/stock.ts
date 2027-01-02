import { frontOf, type Point } from './buildings';
import { accepts, FOODS, GRAIN, GROUND_STACK, type Items, itemSpot, KINDS, looseSpot, noItems, outputsOf, MEAT, POTATO, scatter, SEED, STACK, STORE_STACK, WHEAT, WOODS } from './items';
import { cellAt, cellIndex, cellOfPoint, middle, underHall } from './routes';
import { inputBindsOf, type InputBind, outBindsOf, ownsInputSlots, quotaCells, type Quotas } from './stores';
import { CORE_CELLS } from './cells';
import { type Building, gapTo, isWorkplace, isWorkshop, type Layout, markedZone, WAREHOUSE, YARD, ZONE_CELLS, type ZoneGrid } from './zones';

// Things lying on the ground of a country, per cell (see items.ts), and the
// things on their way to or from a cell: each is held for whoever carries
// it, so two people never take the same thing or fill the same place.
// Things go down on open flat land or on a warehouse's ground, never among
// trees, on a road, a field or a building, or in front of a door. On a
// warehouse's ground they are kept in rows, three by three, a kind after
// another, and (once the server keeps such cells, see mixing) a cell there
// takes things of any kinds together; elsewhere a cell takes one kind. On
// open ground each thing lies by itself where it was put down, turned any
// way, and is solid there: things never lie on each other or against a
// building, and whoever walks into one pushes it along (see shove), into
// others, which it pushes on in turn (see settle), and over into the next
// cell too. Only what is kept in piles (on a warehouse)
// has the pile's middle for where it lies: the picture lays those out, two
// side by side below and one on top (see drawItems in art.ts). A building
// site's cells take only what its builders bring there
// to build with, a thing a cell, laid in the middle (see laySites): nobody
// else puts anything there or takes it away.

/** What a cell's ground takes: nothing, things put down for now, or things kept (a warehouse). */
export const NO_GROUND = 0;
export const OPEN_GROUND = 1;
export const STORE_GROUND = 2;
/** A cell of a building site: it takes the one thing its builders bring there (see Stock.want). */
export const SITE_GROUND = 3;
/** Things a building site's cell takes. */
export const SITE_THINGS = 1;
/** How big a thing lying loose on open ground is to bump into (cells). */
export const THING_RADIUS = 0.1;
/** Things moved less than this (cells) by others pushing them count as at rest. */
const REST = 1e-3;

/**
 * What a warehouse holds: its cells, and per kind of thing the cells it
 * takes up (or is on its way to; a cell of things of several kinds counts
 * for its first), how many there are, and the places they take with those
 * on their way there.
 */
export interface StoreUse {
  cells: number;
  used: number[];
  count: number[];
  places: number[];
}

/** Every cell, in order. */
const ALL_CELLS: readonly number[] = Array.from({ length: ZONE_CELLS }, (_, i) => i);
const FOUNDED_CELLS = ALL_CELLS.slice(0, CORE_CELLS);
/** A cell takes a thing of a kind other than those lying there only this many cells nearer than one it would not share. */
export const SHARE_COST = 4;

/** Warehouse filter for drop/carry destinations: 0 or null means any unbound warehouse; a number or Set restricts to those warehouse IDs. */
export type StoreNeed = number | ReadonlySet<number> | null;

export class Stock {
  /** What lies on each cell, a kind per place (see Items). */
  private lying: Items = noItems();
  /** How many things lie on each cell. */
  private counts = new Uint8Array(ZONE_CELLS);
  /** How many cells there are to look through: those of the square a city is founded with, until there is ground or a thing past it (see cells.ts). */
  private span = CORE_CELLS;
  /** How many cells there are to look through for things: those past the disc a city is founded with too, once it ever had land or things there. */
  get reached(): number {
    return this.span;
  }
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
  /**
   * Working buildings tied to warehouses (by north-west cell), as stored;
   * per building, the set of warehouses it outputs to; per cell, the set of
   * warehouses what lies there goes to because it is in a bound yard; and the
   * warehouses some working building is tied to, which take only what comes
   * from bound buildings' yards.
   */
  binds: Map<number, number> = new Map();
  readonly outBinds = new Map<number, Set<number>>();
  readonly bindAt: (Set<number> | null)[] = Array.from({ length: ZONE_CELLS }, () => null);
  readonly bound = new Set<number>();
  /** The work zones players marked for mills, bakeries and piers (by north-west cell): there their workers lay down what they make, instead of right round them. */
  readonly yards = new Map<number, ReadonlySet<number>>();
  /** Input sources bound to each built mill or bakery (by north-west cell): warehouses and/or upstream buildings. */
  readonly inputBinds = new Map<number, InputBind[]>();
  private readonly inputBuildings = new Map<number, Building[]>();
  /**
   * Whether a warehouse's cell takes things of different kinds together
   * (the server keeps such cells: see items.ts); until then each cell
   * there holds one kind, as everywhere else, and the room kept for a kind
   * is whole cells.
   */
  mixing = false;
  /**
   * The warehouses kept for trade (see trade.ts): what each is to have of
   * each kind of thing for its offers. It takes nothing else, and what is in
   * it for them is left alone by the country's own people.
   */
  trade: ReadonlyMap<number, ReadonlyMap<number, number>> = new Map();
  /** What each warehouse holds, worked out when first needed after a change. */
  private use: Map<number, StoreUse> | null = null;

  /** What lies on each cell, a kind per place. */
  get items(): Items {
    return this.lying;
  }

  /** Takes up new things per cell: those already lying where they were stay put, the rest are laid out. */
  set items(items: Items) {
    const before = this.lying;
    this.lying = items;
    this.use = null;
    if (this.span === CORE_CELLS) for (let k = CORE_CELLS * STACK; k < items.length; k += STACK) if (items[k]) this.span = ZONE_CELLS;
    for (let i = 0; i < this.span; i++) {
      let n = 0;
      while (n < STACK && items[i * STACK + n]) n++;
      for (let k = n; k < STACK; k++) items[i * STACK + k] = 0;
      this.counts[i] = n;
      if (!n) continue;
      if (this.ground[i] === STORE_GROUND) this.sortCell(i);
      let kept = 0;
      if (before !== items) while (kept < n && before[i * STACK + kept] === items[i * STACK + kept]) kept++;
      for (let k = kept; k < n; k++) this.placeNew(i, k, NaN, NaN);
    }
  }
  /** Things on their way to a cell, all told and by kind (cell * KINDS + kind); things someone is on the way to take from a cell, likewise. */
  readonly incoming = new Uint8Array(ZONE_CELLS);
  private readonly inBy = new Uint8Array(ZONE_CELLS * KINDS);
  readonly outgoing = new Uint8Array(ZONE_CELLS);
  private readonly outBy = new Uint8Array(ZONE_CELLS * KINDS);
  /** Per cell: NO_GROUND, OPEN_GROUND, STORE_GROUND or SITE_GROUND. */
  readonly ground = new Uint8Array(ZONE_CELLS);
  /** Per cell, 1 where it is kept clear (see lay): in front of a door, or under what a working building built round it. */
  readonly kept = new Uint8Array(ZONE_CELLS);
  /** Per cell of a building site: the kind of thing its builders bring there, WOOD for a log of any wood (0: not a site's cell). */
  readonly want = new Uint8Array(ZONE_CELLS);
  /** How many of those the cell takes (SITE_THINGS, but for a site that says otherwise: see SitePlan.each). */
  private readonly wants = new Uint8Array(ZONE_CELLS).fill(SITE_THINGS);
  /** The ground as the zones make it, building sites aside. */
  private bare = new Uint8Array(ZONE_CELLS);

  /**
   * Sets which cells take things, from the zones, the land (`flat`: open
   * flat land by index) and the doors to keep clear.
   */
  lay(zones: ZoneGrid | null, flat: (i: number) => boolean, doors: Iterable<number>): void {
    this.kept.fill(0);
    for (let i = CORE_CELLS; i < ZONE_CELLS && this.span === CORE_CELLS; i++) if (flat(i)) this.span = ZONE_CELLS;
    for (let i = 0; i < this.span; i++) {
      const zone = zones ? zones[i] : 0;
      const [dc, dr] = cellAt(i);
      const ok = (zone === 0 || zone === WAREHOUSE) && flat(i) && !underHall(dc, dr);
      const was = this.ground[i];
      this.ground[i] = !ok ? NO_GROUND : zone === WAREHOUSE ? STORE_GROUND : OPEN_GROUND;
      // Ground that became a warehouse's: what lies there is put in its piles; ground that stopped being one: each thing by itself.
      if (this.ground[i] === STORE_GROUND && was !== STORE_GROUND) this.sortCell(i);
      if ((this.ground[i] === STORE_GROUND) !== (was === STORE_GROUND)) for (let k = 0; k < this.counts[i]; k++) this.placeNew(i, k, NaN, NaN);
      // What was built or cleared may be right beside things lying loose.
      if (this.counts[i]) this.unsettled.add(i);
    }
    for (const i of doors) {
      if (i < 0) continue;
      this.ground[i] = NO_GROUND;
      this.kept[i] = 1;
    }
    this.bare.set(this.ground);
    this.want.fill(0);
    this.use = null;
    this.keeps = null;
  }

  /**
   * Marks the cells of building sites (after `lay`): each cell `need` names
   * a kind of thing for takes that one thing, brought by the site's
   * builders; cells that were a site's and are no more go back to what the
   * zones make of them.
   */
  laySites(sites: Iterable<{ cells: number[]; need: number[]; each?: number }>): void {
    for (let i = 0; i < this.span; i++) {
      if (!this.want[i]) continue;
      this.want[i] = 0;
      this.ground[i] = this.bare[i];
      if (this.counts[i]) this.unsettled.add(i);
    }
    for (const site of sites) {
      site.need.forEach((kind, k) => {
        const i = site.cells[k];
        if (!kind || i === undefined || i < 0) return;
        const was = this.ground[i];
        this.want[i] = kind;
        this.wants[i] = site.each ?? SITE_THINGS;
        this.ground[i] = SITE_GROUND;
        // What lies there already is laid out in the middle.
        if (was !== SITE_GROUND) for (let n = 0; n < this.counts[i]; n++) this.placeNew(i, n, NaN, NaN);
      });
    }
    this.use = null;
    this.keeps = null;
  }

  /** Whether a building site's cell has the thing its builders bring there (true for any other cell). */
  stocked(i: number): boolean {
    return !this.want[i] || this.amount(i, this.want[i]) >= this.wants[i];
  }

  /** Whether a building site's cell still waits for its thing with nobody bringing it, and nothing else lying in its way. */
  waiting(i: number): boolean {
    return !!this.want[i] && this.counts[i] + this.incoming[i] < this.wants[i] && this.amount(i, this.want[i]) === this.counts[i];
  }

  /** Things on a cell that do not belong there: all of them, but on a building site's cell the one brought for it. */
  extra(i: number): number {
    const has = this.counts[i];
    if (has && this.ground[i] === SITE_GROUND && this.amount(i, this.want[i]) > 0) return has - Math.min(this.wants[i], this.amount(i, this.want[i]));
    return has;
  }

  /** The kind of a thing on a cell that does not belong there and nobody has come for (see extra), the last put there first; 0 when there is none. */
  extraKind(i: number): number {
    const has = this.counts[i];
    // On a building site's cell, the first things it takes stay.
    const keep: number[] = [];
    if (this.ground[i] === SITE_GROUND) for (let k = 0; k < has && keep.length < this.wants[i]; k++) if (accepts(this.want[i], this.lying[i * STACK + k])) keep.push(k);
    for (let k = has - 1; k >= 0; k--) {
      if (keep.includes(k)) continue;
      const kind = this.lying[i * STACK + k];
      const kept = keep.filter((n) => this.lying[i * STACK + n] === kind).length;
      if (this.amount(i, kind) - kept - this.outBy[i * KINDS + kind] > 0) return kind;
    }
    return 0;
  }

  /** How many things on a cell are of what `want` asks for (a kind of thing, WOOD or SAPLING; anything, for 0). */
  amount(i: number, want: number): number {
    const has = this.counts[i];
    if (!want) return has;
    let n = 0;
    for (let k = 0; k < has; k++) if (accepts(want, this.lying[i * STACK + k])) n++;
    return n;
  }

  /** The kinds of things on a cell, each once, in the order they lie. */
  kindsAt(i: number): number[] {
    const out: number[] = [];
    for (let k = 0; k < this.counts[i]; k++) {
      const kind = this.lying[i * STACK + k];
      if (!out.includes(kind)) out.push(kind);
    }
    return out;
  }

  /** Whether things of different kinds may lie together on a cell: a warehouse's, once the server keeps such cells. */
  private shares(i: number): boolean {
    return this.mixing && this.ground[i] === STORE_GROUND;
  }

  /** Whether one more thing of `kind` can lie with what is on a cell that does not share: all of it of that kind or, on a building site's, all of it what is built of (stone with sandstone). */
  private mixes(i: number, kind: number): boolean {
    const want = this.ground[i] === SITE_GROUND && accepts(this.want[i], kind) ? this.want[i] : kind;
    return this.amount(i, want) === this.counts[i];
  }

  /** Whether everything on a cell (and on its way there) is of `kind`, so one more of it would not make it a cell of several kinds. */
  private onlyOf(i: number, kind: number): boolean {
    const has = this.counts[i];
    if (has && this.amount(i, kind) !== has) return false;
    return !this.incoming[i] || this.inBy[i * KINDS + kind] === this.incoming[i];
  }

  /**
   * How a cell suits one more thing of `kind`: 1 when that kind lies there
   * or is on its way (stacks fill up), 0 when nothing is, -1 when only
   * other kinds are (it shares the cell with them).
   */
  private suits(i: number, kind: number): number {
    if (!this.counts[i] && !this.incoming[i]) return 0;
    return this.amount(i, kind) > 0 || this.inBy[i * KINDS + kind] > 0 ? 1 : -1;
  }

  /** A warehouse's cell's things in rows by kind, those of a kind together (in the order of the kinds). */
  private sortCell(i: number): void {
    const has = this.counts[i];
    const at = i * STACK;
    for (let k = 1; k < has; k++) {
      const kind = this.lying[at + k];
      let j = k - 1;
      while (j >= 0 && this.lying[at + j] > kind) {
        this.lying[at + j + 1] = this.lying[at + j];
        j--;
      }
      this.lying[at + j + 1] = kind;
    }
  }

  /**
   * Lays the k-th thing on cell `i` down: in its pile on a warehouse's ground;
   * on open ground by itself, as near (x, y) as there is room (where whoever
   * put it down stood), or somewhere on the cell when that is not given.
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
    const near = Number.isFinite(x) && Number.isFinite(y);
    const [lx, ly, turn] = looseSpot(i, k);
    const [cx, cy] = this.clearSpot(i, k, near ? x : lx, near ? y : ly);
    this.px[at] = cx;
    this.py[at] = cy;
    this.pa[at] = near ? scatter(i, k, Math.round((x + y) * 1000)) * Math.PI * 2 : turn;
    this.unsettled.add(i);
  }

  /** Whether things on a cell lie loose, each by itself: anywhere but in a warehouse's or a workshop's piles and on building sites. */
  loose(i: number): boolean {
    const g = this.ground[i];
    return g === OPEN_GROUND || g === NO_GROUND;
  }

  /** The place on cell `i` nearest (x, y) where its k-th thing lies clear of what lies there before it and on the cells around; just (x, y), kept on the cell, when there is none. */
  private clearSpot(i: number, k: number, x: number, y: number): Point {
    const first = this.within(i, x, y);
    if (this.clearAt(i, k, first[0], first[1])) return first;
    for (let r = 0.05; r < 1; r += 0.05) {
      for (let a = 0; a < 16; a++) {
        const angle = ((a + scatter(i, k, 5)) * Math.PI) / 8;
        const cx = first[0] + Math.cos(angle) * r;
        const cy = first[1] + Math.sin(angle) * r;
        const [wx, wy] = this.within(i, cx, cy);
        if (wx === cx && wy === cy && this.clearAt(i, k, cx, cy)) return [cx, cy];
      }
    }
    return first;
  }

  /** Whether the k-th thing of cell `i` would touch nothing lying loose at (x, y): not those before it on its cell, nor any on the cells around. */
  private clearAt(i: number, k: number, x: number, y: number): boolean {
    const [dc, dr] = cellAt(i);
    for (let b = -1; b <= 1; b++) {
      for (let a = -1; a <= 1; a++) {
        const j = cellIndex(dc + a, dr + b);
        if (j < 0 || !this.loose(j)) continue;
        const n = j === i ? k : this.counts[j];
        for (let m = 0; m < n; m++) {
          const dx = this.px[j * STACK + m] - x;
          const dy = this.py[j * STACK + m] - y;
          if (dx * dx + dy * dy < 4 * THING_RADIUS * THING_RADIUS) return false;
        }
      }
    }
    return true;
  }

  /**
   * (x, y) kept on cell `i` for the middle of a thing lying loose there: up
   * to its edge where open ground goes on, and clear by the thing's own size
   * of anything else (a building, a road, a warehouse), round corners too.
   */
  private within(i: number, x: number, y: number): Point {
    const [dc, dr] = cellAt(i);
    const open = (a: number, b: number) => {
      const j = cellIndex(dc + a, dr + b);
      return j >= 0 && this.ground[j] === OPEN_GROUND;
    };
    const R = THING_RADIUS;
    // Just short of the far edges, so that it is still on this cell.
    const W = open(-1, 0) ? 0 : R;
    const E = open(1, 0) ? 1e-3 : R;
    const N = open(0, -1) ? 0 : R;
    const S = open(0, 1) ? 1e-3 : R;
    let fx = Math.max(dc + W, Math.min(dc + 1 - E, x));
    let fy = Math.max(dr + N, Math.min(dr + 1 - S, y));
    const a = fx < dc + 0.5 ? -1 : 1;
    const b = fy < dr + 0.5 ? -1 : 1;
    if (open(a, 0) && open(0, b) && !open(a, b)) {
      const kx = a < 0 ? dc : dc + 1;
      const ky = b < 0 ? dr : dr + 1;
      const d = Math.hypot(fx - kx, fy - ky);
      if (d < R) {
        fx = d > 1e-4 ? kx + ((fx - kx) / d) * R : kx - a * R * Math.SQRT1_2;
        fy = d > 1e-4 ? ky + ((fy - ky) / d) * R : ky - b * R * Math.SQRT1_2;
      }
    }
    return [fx, fy];
  }

  /** Lays the k-th thing on open ground of cell `i` at (x, y), turned `a`, as it lay before (kept within its cell). */
  setSpot(i: number, k: number, x: number, y: number, a: number): void {
    if (!this.loose(i) || k >= this.counts[i]) return;
    const at = i * STACK + k;
    [this.px[at], this.py[at]] = this.within(i, x, y);
    this.pa[at] = a;
    this.unsettled.add(i);
  }

  /** Moves the thing in place `from` of a cell into place `to` of the same or another cell (where it lies, and what it is). */
  private moveSpot(from: number, to: number): void {
    this.px[to] = this.px[from];
    this.py[to] = this.py[from];
    this.pa[to] = this.pa[from];
    this.lying[to] = this.lying[from];
  }

  /** Takes the k-th thing off cell `i`: on a warehouse's ground those after it move up in their rows, elsewhere the last one takes its place. */
  private removeAt(i: number, k: number): void {
    const has = this.counts[i];
    const at = i * STACK;
    if (this.ground[i] === STORE_GROUND) {
      for (let j = k; j < has - 1; j++) this.lying[at + j] = this.lying[at + j + 1];
      this.lying[at + has - 1] = 0;
      this.counts[i] = has - 1;
      for (let j = k; j < has - 1; j++) this.placeNew(i, j, NaN, NaN);
    } else {
      if (k !== has - 1) this.moveSpot(at + has - 1, at + k);
      this.lying[at + has - 1] = 0;
      this.counts[i] = has - 1;
    }
    this.use = null;
  }

  /** Which warehouse each cell belongs to, and the cells each keeps for kinds of things; what working buildings are tied to, and the work zones marked for them (`ties`, see StoreData.fields). */
  layStores(ids: Uint8Array, quotas: Quotas, binds: Map<number, number> = new Map(), buildings: readonly Building[] = [], ties: ReadonlyMap<number, number> | null = null): void {
    this.layYards(buildings, ties);
    this.storeId.set(ids);
    this.quotas = quotas;
    this.use = null;
    this.binds = binds;
    this.outBinds.clear();
    this.bindAt.fill(null);
    this.bound.clear();
    this.inputBinds.clear();
    this.inputBuildings.clear();
    if (!binds.size) return;
    // A warehouse kept for trade is tied to nothing.
    const there = new Set([...ids].filter((id) => !this.trade.has(id)));
    const byAnchor = new Map<number, Building>();
    for (const b of buildings) if (!b.planned) byAnchor.set(b.anchor, b);
    for (const b of buildings) {
      if (!isWorkplace(b.kind) || b.planned) continue;
      const list = outBindsOf(b.anchor, binds).filter((id) => there.has(id));
      if (!list.length) continue;
      const set = new Set(list);
      this.outBinds.set(b.anchor, set);
      for (const id of list) this.bound.add(id);
      // Its yard (see yardOf); where two yards meet, the building that comes first keeps the cell.
      for (const i of this.yardCells(b)) if (!this.bindAt[i]) this.bindAt[i] = set;
    }
    for (const b of buildings) {
      if (b.planned || (b.kind !== 'mill' && b.kind !== 'bakery')) continue;
      const raw = inputBindsOf(b.anchor, binds, ownsInputSlots(b));
      if (!raw.length) continue;
      const valid: InputBind[] = [];
      const srcs: Building[] = [];
      const wantKind = b.kind === 'mill' ? 'farm' : 'mill';
      for (const inp of raw) {
        if (inp.kind === 'store') {
          if (there.has(inp.id)) valid.push(inp);
        } else {
          const src = byAnchor.get(inp.anchor);
          if (src && src.kind === wantKind) {
            valid.push(inp);
            srcs.push(src);
          }
        }
      }
      if (valid.length) this.inputBinds.set(b.anchor, valid);
      if (srcs.length) this.inputBuildings.set(b.anchor, srcs);
    }
  }

  /** Takes up the work zones marked for piers (a sawmill's is where its trees are, a farm's its fields, mills and bakeries have none: those lay things round them). */
  private layYards(buildings: readonly Building[], ties: ReadonlyMap<number, number> | null): void {
    this.yards.clear();
    if (!ties?.size) return;
    for (const b of buildings) {
      if (b.planned || !isWorkshop(b.kind)) continue;
      const cells = markedZone(b, ties);
      if (cells.length) this.yards.set(b.anchor, new Set(cells));
    }
  }

  /** A working building's yard: the work zone marked for it, or the cells right round it, YARD deep. */
  yardCells(b: Building): number[] {
    const own = this.yards.get(b.anchor);
    if (own) return [...own];
    const out: number[] = [];
    for (let dr = b.dr - YARD; dr < b.dr + b.h + YARD; dr++) {
      for (let dc = b.dc - YARD; dc < b.dc + b.w + YARD; dc++) {
        const i = cellIndex(dc, dr);
        const gap = i < 0 ? 0 : gapTo(b, i);
        if (gap >= 1 && gap <= YARD) out.push(i);
      }
    }
    return out;
  }

  /** The first warehouse a working building is tied to (0: none). */
  bindOf(b: Building): number {
    if (!isWorkplace(b.kind)) return 0;
    const set = this.outBinds.get(b.anchor);
    if (set?.size) return set.values().next().value ?? 0;
    return this.binds.get(b.anchor) ?? 0;
  }

  /** All warehouses a working building is tied to (empty when unbound). */
  bindsOf(b: Building): readonly number[] {
    return isWorkplace(b.kind) && !b.planned ? [...(this.outBinds.get(b.anchor) ?? [])] : [];
  }

  /** All validated input sources bound to a mill or bakery (empty when it fetches from anywhere). */
  inputsFrom(b: Building): readonly InputBind[] {
    return !b.planned ? (this.inputBinds.get(b.anchor) ?? []) : [];
  }

  /** First validated input source bound to a mill or bakery, or null when it fetches from anywhere. */
  inputFrom(b: Building): InputBind | null {
    return this.inputsFrom(b)[0] ?? null;
  }

  /** Whether cell `i` is an allowed input source for workshop `b` (respecting all its input binds, if any). */
  fromInput(b: Building, i: number): boolean {
    const list = this.inputBinds.get(b.anchor);
    if (!list?.length) return true;
    const srcs = this.inputBuildings.get(b.anchor);
    for (const inp of list) {
      if (inp.kind === 'store') {
        if (this.ground[i] === STORE_GROUND && this.storeId[i] === inp.id) return true;
      } else {
        const src = srcs?.find((s) => s.anchor === inp.anchor);
        if (!src) continue;
        if (this.inYard(src, i)) return true;
        const outSet = this.outBinds.get(src.anchor);
        if (outSet?.size && this.ground[i] === STORE_GROUND && outSet.has(this.storeId[i])) return true;
      }
    }
    return false;
  }

  /**
   * Whether cell `i` may take a thing that comes from where things go to
   * warehouse(s) `need` (0/null: any): open ground always; a warehouse tied to
   * working buildings only what comes from their yards, and a thing from such
   * a yard only its bound warehouses.
   */
  admits(i: number, need: StoreNeed): boolean {
    if (this.ground[i] !== STORE_GROUND) return true;
    const id = this.storeId[i];
    if (need instanceof Set) return need.size ? need.has(id) : !this.bound.has(id);
    if (typeof need === 'number' && need > 0) return id === need;
    return !this.bound.has(id);
  }

  /** The warehouse(s) a thing lying on cell `from` goes to (null: any). */
  needOf(from: number): ReadonlySet<number> | null {
    return from >= 0 ? this.bindAt[from] : null;
  }

  /** The warehouse(s) what a working building makes goes to: those it is tied to, while they stand (null: any). */
  needFrom(b: Building): ReadonlySet<number> | null {
    if (!isWorkplace(b.kind) || b.planned) return null;
    const set = this.outBinds.get(b.anchor);
    return set?.size ? set : null;
  }

  /** Whether cell `i` belongs to a warehouse kept for trade. */
  trades(i: number): boolean {
    return this.trade.size > 0 && this.ground[i] === STORE_GROUND && this.trade.has(this.storeId[i]);
  }

  /** Whether what `want` asks for is kept on cell `i` for those who come to buy. */
  private onSale(i: number, want: number): boolean {
    if (!this.trades(i)) return false;
    for (const kind of this.trade.get(this.storeId[i])!.keys()) if (accepts(want, kind) && this.amount(i, kind) > 0) return true;
    return false;
  }

  /** How many more things of `kind` a trade warehouse is to have, counting those on their way there: what its offers give, each kind up to its share of the room. */
  private lacks(id: number, kind: number): number {
    const kinds = this.trade.get(id);
    const goal = kinds?.get(kind);
    if (!kinds || !goal) return 0;
    const use = this.storeUse(id);
    return Math.max(0, Math.min(goal, Math.floor((use.cells * STORE_STACK) / kinds.size)) - (use.places[kind] ?? 0));
  }

  /**
   * What a carrier can do for the trade warehouses with nothing else to
   * carry: bring there from the other warehouses what the offers give, or take
   * from there what is not for sale (what was paid) to the other warehouses.
   * The nearest to (x, y); null when there is nothing.
   */
  restock(x: number, y: number, trees: (i: number) => number, skip: (i: number) => boolean = () => false): { from: number; to: number; kind: number } | null {
    if (!this.trade.size) return null;
    const short: [number, number][] = [];
    const over = new Map<number, Set<number>>();
    for (const [id, kinds] of this.trade) {
      for (const kind of kinds.keys()) if (this.lacks(id, kind) > 0) short.push([id, kind]);
      const { count } = this.storeUse(id);
      let out: Set<number> | undefined;
      count.forEach((n, kind) => {
        if (n && !kinds.has(kind)) (out ??= new Set()).add(kind);
      });
      if (out) over.set(id, out);
    }
    if (!short.length && !over.size) return null;
    let best: { from: number; to: number; kind: number } | null = null;
    let bestD = Infinity;
    for (let i = 0; i < this.span; i++) {
      if (!this.counts[i] || this.ground[i] !== STORE_GROUND || skip(i)) continue;
      const [mx, my] = middle(i);
      const d = Math.hypot(mx - x, my - y);
      if (d >= bestD) continue;
      const id = this.storeId[i];
      const mine = this.trade.has(id);
      for (const kind of this.kindsAt(i)) {
        if (this.free(i, kind) <= 0) continue;
        let to = -1;
        if (mine) {
          if (over.get(id)?.has(kind)) to = this.nearest(mx, my, kind, trees, (j) => this.ground[j] === STORE_GROUND && !this.trades(j) && this.admits(j, null) && !skip(j), 1.2);
        } else {
          for (const [there, k] of short) {
            if (k === kind) to = this.nearest(mx, my, kind, trees, (j) => this.ground[j] === STORE_GROUND && this.storeId[j] === there && !skip(j), 1.2);
            if (to >= 0) break;
          }
        }
        if (to < 0) continue;
        best = { from: i, to, kind };
        bestD = d;
        break;
      }
    }
    return best;
  }

  /** Things of `kind` in a warehouse that nobody is on the way to take. */
  inStore(id: number, kind: number): number {
    let n = 0;
    for (let i = 0; i < this.span; i++) if (this.counts[i] && this.ground[i] === STORE_GROUND && this.storeId[i] === id) n += this.free(i, kind);
    return n;
  }

  /** What a warehouse holds now (counting what is on its way there). */
  storeUse(id: number): StoreUse {
    if (!this.use) {
      const all = new Map<number, StoreUse>();
      for (let i = 0; i < this.span; i++) {
        if (this.ground[i] !== STORE_GROUND) continue;
        const w = this.storeId[i];
        let u = all.get(w);
        if (!u) all.set(w, (u = { cells: 0, used: [], count: [], places: [] }));
        u.cells++;
        const has = this.counts[i];
        for (let k = 0; k < has; k++) {
          const kind = this.lying[i * STACK + k];
          u.count[kind] = (u.count[kind] ?? 0) + 1;
          u.places[kind] = (u.places[kind] ?? 0) + 1;
        }
        let first = has ? this.lying[i * STACK] : 0;
        if (this.incoming[i]) {
          for (let kind = 1; kind < KINDS; kind++) {
            const n = this.inBy[i * KINDS + kind];
            if (!n) continue;
            u.places[kind] = (u.places[kind] ?? 0) + n;
            if (!first) first = kind;
          }
        }
        if (first) u.used[first] = (u.used[first] ?? 0) + 1;
      }
      this.use = all;
    }
    return this.use.get(id) ?? { cells: 0, used: [], count: [], places: [] };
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

  /**
   * How many more things of `kind` a warehouse whose cells take things of
   * any kinds together takes, counting those on their way there: the
   * places kept for the kind it has not filled, and the places kept for
   * nothing still free (a kind past its own room takes those too).
   */
  private moreOf(id: number, kind: number): number {
    const quota = this.quotas.get(id);
    if (!quota || !quota.size) return Infinity;
    const use = this.storeUse(id);
    let taken = 0;
    for (let k = 1; k < KINDS; k++) taken += Math.max(quota.get(k) ?? 0, use.places[k] ?? 0);
    const own = Math.max(0, (quota.get(kind) ?? 0) - (use.places[kind] ?? 0));
    return own + Math.max(0, use.cells * STORE_STACK - taken);
  }

  /** Maximum items cell `i` holds: STORE_STACK (nine piles of three) on a warehouse, GROUND_STACK (each by itself) elsewhere. */
  cap(i: number): number {
    return this.ground[i] === STORE_GROUND ? STORE_STACK : GROUND_STACK;
  }

  /**
   * Splits any legacy cell holding more than it holds now (cap) into nearby cells
   * of the same warehouse (if on warehouse ground) or nearby open ground, without
   * losing items. Returns true when any item moved.
   */
  rebalance(trees: (i: number) => number): boolean {
    let moved = false;
    for (let i = 0; i < this.span; i++) {
      if (this.counts[i] <= this.cap(i) || this.ground[i] === SITE_GROUND) continue;
      const [mx, my] = middle(i);
      const isStore = this.ground[i] === STORE_GROUND;
      const sid = this.storeId[i];
      while (this.counts[i] > this.cap(i)) {
        const k = this.counts[i] - 1;
        const kind = this.lying[i * STACK + k];
        let to = -1;
        if (isStore && sid) {
          to = this.nearest(mx, my, kind, trees, (j) => j !== i && this.ground[j] === STORE_GROUND && this.storeId[j] === sid, 1.2);
        }
        if (to < 0) {
          to = this.nearest(mx, my, kind, trees, (j) => j !== i && this.ground[j] === OPEN_GROUND, 0.8);
        }
        if (to < 0) break;
        this.removeAt(i, k);
        this.put(to, kind);
        moved = true;
      }
    }
    return moved;
  }

  count(i: number): number {
    return this.counts[i];
  }

  /** The kind of the first thing on a cell (0: nothing there): what a cell of one kind holds. */
  kind(i: number): number {
    return this.lying[i * STACK];
  }

  /** Things on a cell of what `want` asks for (a kind, WOOD or SAPLING; anything, for 0) that nobody is on the way to take. */
  free(i: number, want = 0): number {
    if (!want) return Math.max(0, this.counts[i] - this.outgoing[i]);
    const per = this.perKind;
    per.fill(0);
    for (let k = 0; k < this.counts[i]; k++) {
      const kind = this.lying[i * STACK + k];
      if (accepts(want, kind)) per[kind]++;
    }
    let n = 0;
    for (let kind = 1; kind < KINDS; kind++) if (per[kind]) n += Math.max(0, per[kind] - this.outBy[i * KINDS + kind]);
    return n;
  }
  /** Room to count a cell's things by kind in. */
  private readonly perKind = new Uint8Array(KINDS);

  /** The kind of a thing on a cell of what `want` asks for (anything, for 0) that nobody is on the way to take, the last put there first; 0 when there is none. */
  freeKind(i: number, want = 0): number {
    for (let k = this.counts[i] - 1; k >= 0; k--) {
      const kind = this.lying[i * STACK + k];
      if (want && !accepts(want, kind)) continue;
      if (this.amount(i, kind) > this.outBy[i * KINDS + kind]) return kind;
    }
    return 0;
  }

  /** How many more things of `kind` a cell takes, counting those on their way there; none where `trees` stand. A building site's cell takes only its own thing. */
  room(i: number, kind: number, trees: number): number {
    if (!this.ground[i] || trees > 0) return 0;
    if (this.trades(i)) {
      const most = Math.min(this.cap(i) - this.counts[i] - this.incoming[i], this.lacks(this.storeId[i], kind));
      return most > 0 && (this.shares(i) || this.onlyOf(i, kind)) ? most : 0;
    }
    const has = this.counts[i];
    const left = this.cap(i) - has - this.incoming[i];
    if (this.shares(i)) return left > 0 ? Math.min(left, this.moreOf(this.storeId[i], kind)) : 0;
    if (this.ground[i] === SITE_GROUND) return accepts(this.want[i], kind) && this.mixes(i, kind) ? Math.max(0, this.wants[i] - has - this.incoming[i]) : 0;
    if (!this.onlyOf(i, kind)) return 0;
    if (!has && !this.incoming[i] && this.ground[i] === STORE_GROUND && !this.opens(i, kind)) return 0;
    return Math.max(0, left);
  }

  /** Whether one more thing of `kind` still goes down on a cell, a place held there for it (`held`) or not. */
  fits(i: number, kind: number, held: boolean): boolean {
    if (!this.ground[i]) return false;
    const has = this.counts[i];
    if (has && !this.shares(i) && !this.mixes(i, kind)) return false;
    // A building site's cell takes only what it waits for.
    const room = this.ground[i] !== SITE_GROUND ? this.cap(i) : accepts(this.want[i], kind) ? this.wants[i] : 0;
    return has + this.incoming[i] - (held ? 1 : 0) < room;
  }

  /** Holds a place on a cell for one thing of `kind`, and lets it go. */
  hold(i: number, kind: number): void {
    this.incoming[i]++;
    this.inBy[i * KINDS + kind]++;
    this.use = null;
  }

  unhold(i: number, kind: number): void {
    if (this.incoming[i]) this.incoming[i]--;
    if (this.inBy[i * KINDS + kind]) this.inBy[i * KINDS + kind]--;
    this.use = null;
  }

  /** Holds one thing of what `want` asks for (anything, for 0) on a cell for whoever comes to take it: its kind, or 0 when none is free there. */
  claim(i: number, want = 0): number {
    const kind = this.freeKind(i, want);
    if (!kind) return 0;
    this.outgoing[i]++;
    this.outBy[i * KINDS + kind]++;
    return kind;
  }

  /** Lets go of a thing of `kind` held on a cell for someone to take. */
  unclaim(i: number, kind: number): void {
    if (this.outgoing[i]) this.outgoing[i]--;
    if (this.outBy[i * KINDS + kind]) this.outBy[i * KINDS + kind]--;
  }

  /** Puts one thing of `kind` down on a cell, near (x, y) if given; false when it does not fit there. */
  put(i: number, kind: number, x = NaN, y = NaN): boolean {
    const has = this.counts[i];
    if (has >= this.cap(i) || kind <= 0 || (has && !this.shares(i) && !this.mixes(i, kind))) return false;
    const at = i * STACK;
    if (this.ground[i] === STORE_GROUND) {
      // In its row, with the others of its kind.
      let k = has;
      while (k > 0 && this.lying[at + k - 1] > kind) {
        this.lying[at + k] = this.lying[at + k - 1];
        k--;
      }
      this.lying[at + k] = kind;
      this.counts[i] = has + 1;
      if (i >= CORE_CELLS) this.span = ZONE_CELLS;
      for (let j = k; j <= has; j++) this.placeNew(i, j, NaN, NaN);
    } else {
      this.lying[at + has] = kind;
      this.counts[i] = has + 1;
      if (i >= CORE_CELLS) this.span = ZONE_CELLS;
      this.placeNew(i, has, x, y);
    }
    this.use = null;
    return true;
  }

  /**
   * Takes one thing of what `want` asks for (anything, for 0) off a cell:
   * on open ground the one nearest (x, y), on a warehouse's the last of
   * them in its row. Its kind, or 0 when there is none.
   */
  take(i: number, want = 0, x = NaN, y = NaN): number {
    const has = this.counts[i];
    const near = this.ground[i] !== STORE_GROUND && Number.isFinite(x) && Number.isFinite(y);
    let best = -1;
    let bestD = Infinity;
    for (let k = has - 1; k >= 0; k--) {
      if (want && !accepts(want, this.lying[i * STACK + k])) continue;
      if (!near) {
        best = k;
        break;
      }
      const d = (this.px[i * STACK + k] - x) ** 2 + (this.py[i * STACK + k] - y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = k;
      }
    }
    if (best < 0) return 0;
    const kind = this.lying[i * STACK + best];
    this.removeAt(i, best);
    return kind;
  }

  /**
   * Someone at (x, y), `r` cells round, walking (vx, vy) (0, 0: standing)
   * among the things lying loose on open ground: those they touch are pushed
   * out of their way, turning a little as they go, and over into the next
   * cell when pushed across its edge and it takes them (open ground with no
   * trees, nothing of another kind there or on its way, room left); else they
   * stop at the edge. Things someone is coming for stay on their cell, and
   * with `cross` false none leaves its cell (a country shown in another
   * player's browser, whose things lie as its owner's browser says).
   * `crossed` when a thing changed cell; (bx, by) is how far whoever walks
   * there is held back by things that could not get out of the way.
   */
  shove(x: number, y: number, r: number, vx: number, vy: number, trees: (i: number) => number, cross = true): { crossed: boolean; bx: number; by: number } {
    const reach = r + THING_RADIUS;
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    const out = { crossed: false, bx: 0, by: 0 };
    for (let b = -1; b <= 1; b++) {
      for (let a = -1; a <= 1; a++) {
        const i = cellIndex(cx + a, cy + b);
        if (i < 0 || this.ground[i] !== OPEN_GROUND || !this.counts[i]) continue;
        for (let k = this.counts[i] - 1; k >= 0; k--) {
          const at = i * STACK + k;
          let dx = this.px[at] - x;
          let dy = this.py[at] - y;
          const d2 = dx * dx + dy * dy;
          if (d2 >= reach * reach) continue;
          let d = Math.sqrt(d2);
          const gap = reach - d;
          if (d < 1e-4) {
            // Right on it: it goes a way of its own.
            dx = Math.cos(at);
            dy = Math.sin(at);
            d = 1;
          }
          // Pushed by someone going past it, not straight at it, it turns a little.
          this.pa[at] += ((dx * vy - dy * vx) / d) * gap * 4;
          const to = this.slide(i, k, x + (dx / d) * reach, y + (dy / d) * reach, trees, cross);
          if (to !== at) out.crossed = true;
          // What is left of it in their way holds them back.
          const lx = x - this.px[to];
          const ly = y - this.py[to];
          const l = Math.hypot(lx, ly);
          if (l > 1e-4 && l < reach - REST) {
            out.bx += (lx / l) * (reach - l);
            out.by += (ly / l) * (reach - l);
          }
        }
      }
    }
    return out;
  }

  /**
   * Moves the k-th thing lying loose on cell `i` towards (x, y), as far as
   * that is on its cell or one that takes it (see shove). Where it is then,
   * by cell * STACK + its place there.
   */
  private slide(i: number, k: number, x: number, y: number, trees: (i: number) => number, cross: boolean): number {
    const at = i * STACK + k;
    const to = cellOfPoint(x, y);
    const kind = this.lying[at];
    if (cross && to !== i && to >= 0 && this.takesShoved(to, kind, trees) && this.free(i, kind) > 0) {
      const n = this.counts[to];
      [this.px[at], this.py[at]] = this.within(to, x, y);
      this.moveSpot(at, to * STACK + n);
      this.counts[to] = n + 1;
      this.removeAt(i, k);
      this.unsettled.add(to);
      return to * STACK + n;
    }
    const [wx, wy] = this.within(i, x, y);
    if (Math.abs(wx - this.px[at]) + Math.abs(wy - this.py[at]) > REST) this.unsettled.add(i);
    this.px[at] = wx;
    this.py[at] = wy;
    return at;
  }

  /** Cells where something was put down or pushed about and may lie against something else (see settle). */
  private readonly unsettled = new Set<number>();

  /**
   * Things lying loose push each other apart where they touch, and off
   * buildings, a little at a time: called each step, until all of them are at
   * rest. True when a thing changed cell (see shove for when they may).
   */
  settle(trees: (i: number) => number, cross = true): boolean {
    if (!this.unsettled.size) return false;
    const cells = [...this.unsettled];
    this.unsettled.clear();
    let crossed = false;
    for (const i of cells) {
      if (this.ground[i] !== OPEN_GROUND) continue;
      const [dc, dr] = cellAt(i);
      for (let k = this.counts[i] - 1; k >= 0; k--) {
        // Off whatever was built beside it.
        this.slide(i, k, this.px[i * STACK + k], this.py[i * STACK + k], trees, false);
        crossed = this.part(i, k, dc, dr, trees, cross) || crossed;
      }
    }
    return crossed;
  }

  /** Pushes the k-th thing of cell `i` (at dc, dr) and those it touches apart, half the way each. True when one changed cell. */
  private part(i: number, k: number, dc: number, dr: number, trees: (i: number) => number, cross: boolean): boolean {
    const at = i * STACK + k;
    for (let b = -1; b <= 1; b++) {
      for (let a = -1; a <= 1; a++) {
        const j = cellIndex(dc + a, dr + b);
        if (j < 0 || this.ground[j] !== OPEN_GROUND) continue;
        for (let m = this.counts[j] - 1; m >= 0; m--) {
          const other = j * STACK + m;
          if (other === at) continue;
          let dx = this.px[other] - this.px[at];
          let dy = this.py[other] - this.py[at];
          let d = Math.hypot(dx, dy);
          const gap = 2 * THING_RADIUS - d;
          if (gap <= REST) continue;
          if (d < 1e-4) {
            dx = Math.cos(other);
            dy = Math.sin(other);
            d = 1;
          }
          const px = ((dx / d) * gap) / 2;
          const py = ((dy / d) * gap) / 2;
          // The other first; once either is on another cell, places have changed: the rest at the next step.
          if (this.slide(j, m, this.px[other] + px, this.py[other] + py, trees, cross) !== other) {
            this.unsettled.add(i);
            return true;
          }
          if (this.slide(i, k, this.px[at] - px, this.py[at] - py, trees, cross) !== at) return true;
        }
      }
    }
    return false;
  }

  /** Whether a thing of `kind` pushed over a cell's edge may go on into it. */
  private takesShoved(i: number, kind: number, trees: (i: number) => number): boolean {
    if (this.ground[i] !== OPEN_GROUND || this.incoming[i] || trees(i) > 0) return false;
    const has = this.counts[i];
    return !has || (has < GROUND_STACK && this.amount(i, kind) === has);
  }

  /** Lets go of every place held and every thing someone was coming for. */
  forget(): void {
    this.incoming.fill(0);
    this.inBy.fill(0);
    this.outgoing.fill(0);
    this.outBy.fill(0);
    this.use = null;
  }

  /** The cell with a thing of `kind` (or any log, for WOOD; any sapling, for SAPLING) nobody has come for, anywhere (warehouses too, not building sites; nor, without `sale`, what a trade warehouse keeps for those who buy), nearest (x, y); -1 when there is none. */
  freeNear(x: number, y: number, kind: number, skip: (i: number) => boolean = () => false, sale = false): number {
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < this.span; i++) {
      if (!this.counts[i] || this.ground[i] === SITE_GROUND || this.free(i, kind) <= 0 || skip(i) || (!sale && this.onSale(i, kind))) continue;
      const [mx, my] = middle(i);
      const d = Math.hypot(mx - x, my - y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  /** The food (a loaf of bread or a fish, see FOODS) nearest (x, y) that nobody has come for, outside building sites: its cell and kind, or null. What is kept for trade is eaten only when there is no other (rather than starve). */
  foodNear(x: number, y: number, sale = false, skip?: (i: number) => boolean): { cell: number; kind: number } | null {
    let best: { cell: number; kind: number } | null = null;
    let bestD = Infinity;
    for (const kind of FOODS) {
      const cell = this.freeNear(x, y, kind, skip, sale);
      if (cell < 0) continue;
      const [mx, my] = middle(cell);
      const d = Math.hypot(mx - x, my - y);
      if (d < bestD) {
        bestD = d;
        best = { cell, kind };
      }
    }
    return best ?? (this.trade.size && !sale ? this.foodNear(x, y, true, skip) : null);
  }

  /** Things of `kind` (or logs of any wood, for WOOD) lying anywhere but on building sites, or in a trade warehouse for those who buy, that nobody has come for. */
  freeCount(kind: number, skip: (i: number) => boolean = () => false): number {
    let n = 0;
    for (let i = 0; i < this.span; i++) if (this.counts[i] && this.ground[i] !== SITE_GROUND && !skip(i) && !this.onSale(i, kind)) n += this.free(i, kind);
    return n;
  }

  /** Things of each kind there are for the country's own use: anywhere but on building sites, or in a trade warehouse for those who buy. */
  own(): number[] {
    const out = new Array<number>(KINDS).fill(0);
    for (let i = 0; i < this.span; i++) {
      const has = this.counts[i];
      if (!has || this.ground[i] === SITE_GROUND) continue;
      const sold = this.trades(i) ? this.trade.get(this.storeId[i]) : undefined;
      for (let k = 0; k < has; k++) {
        const kind = this.lying[i * STACK + k];
        if (!sold?.has(kind)) out[kind]++;
      }
    }
    return out;
  }

  /** Whether nothing can be done on a building site's cells: they wait for things of which there are none, with no trees (`trees`) or things to clear off meanwhile. */
  stuck(cells: readonly number[], trees: (i: number) => number): boolean {
    const waiting = cells.filter((i) => this.waiting(i));
    if (!waiting.length || cells.some((i) => trees(i) > 0 || this.extraKind(i) > 0)) return false;
    return [...new Set(waiting.map((i) => this.want[i]))].every((want) => this.freeNear(0, 0, want) < 0);
  }

  /** What building sites still wait for: a kind of thing (or WOOD, ANY_STONE), and how many. */
  sitesShort(): [number, number][] {
    const out = new Map<number, number>();
    for (let i = 0; i < this.span; i++) {
      const want = this.want[i];
      const n = want && this.ground[i] === SITE_GROUND ? this.wants[i] - this.amount(i, want) : 0;
      if (n > 0) out.set(want, (out.get(want) ?? 0) + n);
    }
    return [...out];
  }

  /** What trade warehouses are short of for their offers (see lacks). */
  tradeShort(): [number, number][] {
    const out: [number, number][] = [];
    for (const [id, kinds] of this.trade) for (const kind of kinds.keys()) if (this.lacks(id, kind) > 0) out.push([kind, this.lacks(id, kind)]);
    return out;
  }

  /**
   * How much nearer than another a cell counts for one more thing of `kind`:
   * `stacking` where its kind lies already, less SHARE_COST where only other
   * kinds do. On open ground nothing is gathered in piles: the nearest will do.
   */
  pullOf(i: number, kind: number, stacking: number): number {
    if (this.ground[i] === OPEN_GROUND) return 0;
    const fit = this.suits(i, kind);
    return fit > 0 ? stacking : fit < 0 ? -SHARE_COST : 0;
  }

  /**
   * The cell that takes one more thing of `kind` best for something at
   * (x, y): the nearest, a stack already started counting `stacking` cells
   * nearer (so stacks fill up rather than spread), among the cells `accept`
   * lets through; -1 when there is none.
   */
  nearest(x: number, y: number, kind: number, trees: (i: number) => number, accept: (i: number) => boolean, stacking = 0.8, cells: Iterable<number> = this.span === CORE_CELLS ? FOUNDED_CELLS : ALL_CELLS): number {
    let best = -1;
    let bestScore = Infinity;
    for (const i of cells) {
      if (!this.ground[i] || this.ground[i] === SITE_GROUND || !accept(i)) continue;
      if (this.room(i, kind, trees(i)) <= 0) continue;
      const [mx, my] = middle(i);
      const score = Math.hypot(mx - x, my - y) - this.pullOf(i, kind, stacking);
      if (score < bestScore) {
        bestScore = score;
        best = i;
      }
    }
    return best;
  }

  /** Where something put down near (x, y) goes: the nearest open place, a warehouse's ground a little before the rest. */
  dropNear(x: number, y: number, kind: number, trees: (i: number) => number, accept: (i: number) => boolean = () => true, need: StoreNeed = null): number {
    let best = -1;
    let bestScore = Infinity;
    for (let i = 0; i < this.span; i++) {
      const g = this.ground[i];
      if (!g || g === SITE_GROUND || !accept(i) || !this.admits(i, need) || this.room(i, kind, trees(i)) <= 0) continue;
      const [mx, my] = middle(i);
      const score = Math.hypot(mx - x, my - y) - this.pullOf(i, kind, 0.8) - (g === STORE_GROUND ? 1.5 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = i;
      }
    }
    return best;
  }

  /** The cells of warehouse ground, in order: looked over again only once the ground was laid anew. */
  private storeCells(): readonly number[] {
    if (!this.keeps) {
      this.keeps = [];
      for (let i = 0; i < this.span; i++) if (this.ground[i] === STORE_GROUND) this.keeps.push(i);
    }
    return this.keeps;
  }
  private keeps: number[] | null = null;

  /** A warehouse's cell that takes one more thing of `kind`, nearest (x, y); -1 when every warehouse is full (or there is none). */
  storeNear(x: number, y: number, kind: number, trees: (i: number) => number, need: StoreNeed = null): number {
    return this.nearest(x, y, kind, trees, (i) => this.admits(i, need), 1.2, this.storeCells());
  }

  /**
   * Whether the workers of a working building carry a thing of `kind`
   * straight to its warehouse: when it is tied to one, whatever they make
   * there. (Logs of trees cleared off a farm's fields are laid down as ever.)
   */
  carries(b: Building, kind: number): boolean {
    if (!this.needFrom(b)) return false;
    if (b.kind === 'farm') return kind === WHEAT || kind === SEED || kind === POTATO || kind === GRAIN || kind === MEAT;
    if (b.kind === 'sawmill') return WOODS.includes(kind);
    return isWorkshop(b.kind) && outputsOf(b.kind).includes(kind);
  }

  /**
   * Where a working building's workers put what they make: tied to
   * warehouses, a place in those (see carries), nearest its door; otherwise
   * the open cells of its yard (see yardCells), nearest its door first. -1
   * when they are full. `accept` leaves cells out.
   */
  yardOf(b: Building, kind: number, trees: (i: number) => number, accept: (i: number) => boolean = () => true): number {
    const [fx, fy] = frontOf(b);
    const need = this.needFrom(b);
    if (this.carries(b, kind)) return this.nearest(fx, fy, kind, trees, (i) => this.admits(i, need) && accept(i), 1.2, this.storeCells());
    let best = -1;
    let bestScore = Infinity;
    const marked = this.yards.has(b.anchor);
    for (const i of this.yardCells(b)) {
      if (!this.ground[i] || this.ground[i] === SITE_GROUND || !this.admits(i, need) || this.room(i, kind, trees(i)) <= 0 || !accept(i)) continue;
      const [mx, my] = middle(i);
      const score = (marked ? 0 : gapTo(b, i) * 2.5) + Math.hypot(mx - fx, my - fy) - this.pullOf(i, kind, 0.6);
      if (score < bestScore) {
        bestScore = score;
        best = i;
      }
    }
    // A mine may stand among trees or rocks that leave its yard no room: what it digs is taken to the nearest warehouse then.
    if (best < 0 && b.kind === 'mine' && !need) return this.nearest(fx, fy, kind, trees, (i) => this.admits(i, need) && accept(i), 1.2, this.storeCells());
    return best;
  }

  /** A cell of a working building's yard (open ground, see yardCells), trees or not. */
  inYard(b: Building, i: number): boolean {
    if (!this.ground[i] || this.ground[i] === SITE_GROUND) return false;
    const own = this.yards.get(b.anchor);
    if (own) return own.has(i);
    const gap = gapTo(b, i);
    return gap >= 1 && gap <= YARD;
  }

  /**
   * Whether cell `i` is left free of planted trees for a sawmill's logs: its
   * yard; tied to warehouses it lays none there (see carries), and only the
   * cells right round its walls stay free, to walk by.
   */
  keptClear(b: Building, i: number): boolean {
    return this.inYard(b, i) && (!this.needFrom(b) || gapTo(b, i) <= 1);
  }

  /** The cell with things nobody has come for, outside warehouses and building sites, nearest (x, y); -1 when there is none. */
  looseNear(x: number, y: number, skip: (i: number) => boolean = () => false): number {
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < this.span; i++) {
      if (!this.counts[i] || this.ground[i] === STORE_GROUND || this.ground[i] === SITE_GROUND || this.free(i) <= 0 || skip(i)) continue;
      const [mx, my] = middle(i);
      const d = Math.hypot(mx - x, my - y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  /** How many things lie about that carriers could bring to the warehouses now: no more of a kind than those have room for (and a trade warehouse asks for). */
  toBring(trees: (i: number) => number): number {
    const stores: number[] = [];
    const lying = new Map<ReadonlySet<number> | null, number[]>();
    for (let i = 0; i < this.span; i++) {
      if (this.ground[i] === STORE_GROUND) stores.push(i);
      else if (this.counts[i] && this.ground[i] !== SITE_GROUND) {
        const need = this.needOf(i);
        const kinds = lying.get(need) ?? new Array<number>(KINDS).fill(0);
        for (let k = 0; k < this.counts[i]; k++) kinds[this.lying[i * STACK + k]]++;
        lying.set(need, kinds);
      }
    }
    let n = 0;
    let places = 0;
    for (const i of stores) places += Math.max(0, this.cap(i) - this.counts[i]);
    for (const [need, kinds] of lying)
      for (let kind = 1; kind < KINDS; kind++) {
        if (!kinds[kind]) continue;
        let room = 0;
        for (const i of stores) if (room < kinds[kind] && this.admits(i, need)) room += this.room(i, kind, trees(i));
        n += Math.min(room, kinds[kind]);
      }
    return Math.min(n, places);
  }

  /** Things of each kind kept in warehouses, brought to building sites, and lying about elsewhere. */
  totals(): { kept: number[]; loose: number[]; sites: number[] } {
    const kept: number[] = [];
    const loose: number[] = [];
    const sites: number[] = [];
    for (let i = 0; i < this.span; i++) {
      const has = this.counts[i];
      if (!has) continue;
      const list = this.ground[i] === STORE_GROUND ? kept : this.ground[i] === SITE_GROUND ? sites : loose;
      for (let k = 0; k < has; k++) {
        const kind = this.lying[i * STACK + k];
        list[kind] = (list[kind] ?? 0) + 1;
      }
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
    // A port's door opens onto its own pier.
    if (b.planned || b.kind === 'port') continue;
    const [x, y] = frontOf(b);
    const door = b.door ?? b.entry ?? 2;
    out.push(door === 0 ? cellIndex(Math.floor(x), b.dr - 1) : door === 1 ? cellIndex(b.dc + b.w, Math.floor(y)) : door === 3 ? cellIndex(b.dc - 1, Math.floor(y)) : cellIndex(Math.floor(x), b.dr + b.h));
  }
  return out;
}
