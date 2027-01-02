import { ALL_CELLS, CORE_LAND, onLand } from './cells';
import { type Hall, layLands, seatFloor } from './territory';
import { layoutOf, type ZoneGrid } from './zones';

// Offices of the border («Управа»): a building that adds the square of land
// round it to its city (see layLands in territory.ts), for as long as
// somebody works in it: its one worker is the head of the office. One just
// built has nobody and gives nothing. With nobody in charge the land is kept
// a game hour longer, so that changing the worker costs nothing; then it is
// nobody's, and what was built there sleeps: it is kept as it is, does
// nothing, and wakes when the land is the city's again.
//
// The server keeps when each office last began to give its land, in
// lands/<home uid>/<hall key>/a<anchor>: the time decides whose land it is
// where two cities want the same.

/** One person runs an office: there is no more to do. */
export const OFFICE_SEATS = 1;
/** How many people a working building has places for: one in an office, any number elsewhere. */
export const seatsIn = (kind: string): number => (kind === 'district' ? OFFICE_SEATS : Infinity);
/** How long (seconds) an office with nobody in charge keeps its land. */
export const OFFICE_GRACE = 600;
/** How long its head sits in it at a time. */
export const OFFICE_STAY = 120;

export type Seats = ReadonlyMap<number, number>;
export const NO_SEATS: Seats = new Map();

/** The offices of a hall as the server keeps them: when each began to give its land, by anchor. */
export function decodeSeats(value: unknown): Map<number, number> {
  const out = new Map<number, number>();
  if (!value || typeof value !== 'object') return out;
  for (const [key, at] of Object.entries(value)) {
    const anchor = /^a(\d{1,4})$/.exec(key);
    if (anchor && Number(anchor[1]) < ALL_CELLS && typeof at === 'number' && at > 0) out.set(Number(anchor[1]), at);
  }
  return out;
}

/** Those of `seats` whose office stands on `zones`. */
export function standing(seats: Seats, zones: ZoneGrid | null): Seats {
  if (!seats.size) return NO_SEATS;
  const offices = new Set(layoutOf(zones).buildings.filter((b) => b.kind === 'district' && !b.planned).map((b) => b.anchor));
  const out = new Map([...seats].filter(([anchor]) => offices.has(anchor)));
  return out.size ? out : NO_SEATS;
}

/** Whether an office at `anchor` stands on land its city has. */
export const onOwnLand = (land: Uint8Array | null | undefined, anchor: number): boolean => seatFloor(anchor).every((i) => onLand(land, i));

const awake = new WeakMap<ZoneGrid, { land: Uint8Array | null; zones: ZoneGrid }>();

/**
 * What of a city's zones counts on the land it has: all on the disc it was
 * founded with, and past that what stands on land its offices give. A
 * building with a cell on lost land sleeps whole. The very grid while
 * nothing sleeps, and the same one each time it is asked for.
 */
export function awakeZones(zones: ZoneGrid, land: Uint8Array | null | undefined): ZoneGrid {
  const known = awake.get(zones);
  if (known && known.land === (land ?? null)) return known.zones;
  const lost = (i: number) => !CORE_LAND[i] && !onLand(land, i);
  let out = zones;
  for (let i = 0; i < zones.length; i++) {
    if (!zones[i] || !lost(i)) continue;
    if (out === zones) out = zones.slice();
    out[i] = 0;
  }
  if (out !== zones) for (const b of layoutOf(zones).buildings) if (b.cells.some(lost)) for (const i of b.cells) out[i] = 0;
  awake.set(zones, { land: land ?? null, zones: out });
  return out;
}

/** What sleeps of `zones` on lost land; null for nothing. */
export function asleepZones(zones: ZoneGrid, land: Uint8Array | null | undefined): ZoneGrid | null {
  const on = awakeZones(zones, land);
  return on === zones ? null : zones.map((v, i) => (on[i] ? 0 : v));
}

/** `grid`, changed from what is awake of `zones`, with what sleeps put back; a sleeping building something else was built over is gone for good. */
export function wholeZones(grid: ZoneGrid, zones: ZoneGrid | null, land: Uint8Array | null | undefined): ZoneGrid {
  const sleeping = zones && asleepZones(zones, land);
  return sleeping ? covered(grid, sleeping) : grid;
}

/** `grid` with what sleeps (`asleep`) where nothing was built over it. */
export function covered(grid: ZoneGrid, sleeping: ZoneGrid): ZoneGrid {
  const asleep = sleeping.slice();
  for (const b of layoutOf(asleep).buildings) if (b.cells.some((i) => grid[i])) for (const i of b.cells) asleep[i] = 0;
  const out = grid.slice();
  for (let i = 0; i < out.length; i++) if (!out[i]) out[i] = asleep[i];
  return out;
}

/** What a city needs to know to work out the land its offices give it: the cities whose land its own may meet (itself first), and what sleeps on the land it lost. */
export interface Border {
  claims: Hall[];
  asleep: ZoneGrid | null;
}

/** The land of the first of `claims` with the offices `seats` at work. */
export function landWith(claims: readonly Hall[], seats: Seats): Uint8Array | null {
  const halls = claims.map((hall, k) => (k ? { ...hall } : { ...hall, seats }));
  layLands(halls);
  return halls[0].land ?? null;
}

/** Which of a city's offices are at work, as its people come and go (times in seconds, by any clock). */
export class Offices {
  /** Those that give their land now, and since when. */
  readonly active = new Map<number, number>();
  /** Since when nobody runs one that still gives its land. */
  private readonly empty = new Map<number, number>();

  constructor(active: Iterable<readonly [number, number]> = []) {
    for (const [anchor, since] of active) this.active.set(anchor, since);
  }

  /**
   * Looks at the offices again: `built` those that stand, `headed` whether
   * somebody has the post, `inside` whether they have come in. Whether the
   * ones at work changed.
   */
  look(now: number, built: ReadonlySet<number>, headed: (anchor: number) => boolean, inside: (anchor: number) => boolean): boolean {
    let changed = false;
    for (const anchor of built) {
      if (this.active.has(anchor) || !headed(anchor) || !inside(anchor)) continue;
      this.active.set(anchor, now);
      changed = true;
    }
    for (const anchor of this.active.keys()) {
      if (built.has(anchor) && headed(anchor)) {
        this.empty.delete(anchor);
        continue;
      }
      if (!this.empty.has(anchor)) this.empty.set(anchor, now);
      // One that stands no more gives nothing from then on.
      if (built.has(anchor) && now - this.empty.get(anchor)! < OFFICE_GRACE) continue;
      this.active.delete(anchor);
      this.empty.delete(anchor);
      changed = true;
    }
    return changed;
  }

  /** How long (seconds) an office nobody runs still keeps its land; null for one that does not wait for anybody. */
  left(anchor: number, now: number): number | null {
    const since = this.empty.get(anchor);
    return since === undefined || !this.active.has(anchor) ? null : Math.max(0, OFFICE_GRACE - (now - since));
  }

  /** When the next of them loses its land, if nobody comes. */
  nextAt(): number {
    let at = Infinity;
    for (const since of this.empty.values()) at = Math.min(at, since + OFFICE_GRACE);
    return at;
  }
}
