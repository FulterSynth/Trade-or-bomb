import { ALL_CELLS, CELL_DC, CELL_DR, cellIndex, CORE_CELLS, CORE_LAND, CORE_SIDE, onLand, stepFrom, WALK_BEYOND } from './cells';
import {
  CHUNK_COLS,
  CHUNK_ROWS,
  CLAIM_CHUNK,
  GRID_COLS,
  HALL_SIZE,
  MIN_HALL_DIST2,
} from './config';

/** A town hall as stored in the database under halls/<key>. */
export interface Hall {
  key: string;
  /** The player whose country it is of now: another than who founded it once it was annexed (see capture.ts). */
  uid: string;
  /** The player who founded it: all that is stored of it stays under their number, whoever holds it. */
  home: string;
  /** The player whose satellite its country is; left out for none. */
  lord?: string;
  col: number;
  row: number;
  cx: number;
  cy: number;
  /** When it was founded (server milliseconds). */
  at?: number;
  /** When its country died out and it fell into ruins (server milliseconds; see ruins.ts), and the country's name then. */
  fell?: number;
  name?: string;
  /** The name of the city round it; halls founded before cities had names have none until their player gives one. */
  city?: string;
  /** Its land by cell number (see layLands and cells.ts): null when it is the whole disc it was founded with. */
  land?: Uint8Array | null;
  /** Its district offices at work that widen its land: when each (by its anchor) last began to. */
  seats?: ReadonlyMap<number, number>;
}

/** What placement needs to know about the map. */
export interface MapLookup {
  /** 0 water, 1–3 flat land, 4–6 mountains. */
  code(col: number, row: number): number;
  /** False while the full-detail tile of the cell is still loading. */
  isDetailed(col: number, row: number): boolean;
}

/** The claim chunk of a hall centred on a cell, and its database key. */
export function claimChunk(col: number, row: number): { cx: number; cy: number; key: string } {
  const cx = Math.floor(col / CLAIM_CHUNK);
  const cy = Math.floor(row / CLAIM_CHUNK);
  return { cx, cy, key: `${cx}_${cy}` };
}

/** Column difference the short way round the globe. */
export function wrapDx(dx: number): number {
  return dx - GRID_COLS * Math.round(dx / GRID_COLS);
}

export function hallDist2(a: { col: number; row: number }, b: { col: number; row: number }): number {
  const dx = wrapDx(a.col - b.col);
  const dy = a.row - b.row;
  return dx * dx + dy * dy;
}

/** What decides who keeps land two territories both reach: where the halls stand and when they were founded. */
export interface Claim {
  key?: string;
  col: number;
  row: number;
  at?: number;
}

/**
 * Whether `a` was founded before `b`. Where territories meet, the older
 * country keeps all of its disc and the newer one gets only the free land
 * (the user's choice, 2026-12-12: an older country never loses anything).
 */
export function older(a: Claim, b: Claim): boolean {
  const ta = a.at ?? 0;
  const tb = b.at ?? 0;
  if (ta !== tb) return ta < tb;
  return (a.key ?? `${a.col},${a.row}`) < (b.key ?? `${b.col},${b.row}`);
}

/** The hall whose land holds a cell, if any. Where halls do not know their land yet (see layLands), the oldest whose disc reaches it. */
export function ownerOf<T extends Claim & { land?: Uint8Array | null }>(halls: Iterable<T>, col: number, row: number): T | null {
  let best: T | null = null;
  for (const hall of halls) if (inLand(hall, col, row) && (!best || older(hall, best))) best = hall;
  return best;
}

/** Halls this close (each way, in cells) may reach the same cells. */
const MEET = CORE_SIDE;
const masks = new Map<string, Uint8Array | null>();

/**
 * The land a hall was founded with, by cell number (see cells.ts): 1 on the
 * cells of its disc that no older neighbour's disc reaches. Null when it has
 * its whole disc. The same array comes back while the neighbours that matter
 * stay the same.
 */
export function landMask(hall: Claim, others: Iterable<Claim>): Uint8Array | null {
  const over: Claim[] = [];
  for (const other of others) {
    if (other === hall || (other.key !== undefined && other.key === hall.key)) continue;
    if (other.col === hall.col && other.row === hall.row) continue;
    if (Math.abs(wrapDx(other.col - hall.col)) > MEET || Math.abs(other.row - hall.row) > MEET) continue;
    if (older(other, hall)) over.push(other);
  }
  if (!over.length) return null;
  const id = `${hall.key ?? ''}@${hall.col},${hall.row}|${over.map((o) => `${o.col},${o.row}`).sort().join(';')}`;
  const known = masks.get(id);
  if (known !== undefined) return known;
  const mask = trimmed((col, row) => over.some((o) => onLand(null, cellIndex(wrapDx(col - o.col), row - o.row))), hall);
  if (masks.size > 500) masks.clear();
  masks.set(id, mask);
  return mask;
}

/** A hall's disc without the cells `taken`; null when none is. */
function trimmed(taken: (col: number, row: number) => boolean, hall: { col: number; row: number }): Uint8Array | null {
  const out = new Uint8Array(ALL_CELLS);
  let lost = false;
  for (let i = 0; i < CORE_CELLS; i++) {
    if (!CORE_LAND[i]) continue;
    if (taken(hall.col + CELL_DC[i], hall.row + CELL_DR[i])) lost = true;
    else out[i] = 1;
  }
  return lost ? out : null;
}

/** The land a town hall founded now in a place would have: what of its disc is nobody's. */
export function freeLand(place: { col: number; row: number }, halls: Iterable<Hall>): Uint8Array | null {
  const near = [...halls].filter((h) => Math.abs(wrapDx(h.col - place.col)) <= MEET + WALK_BEYOND && Math.abs(h.row - place.row) <= MEET + WALK_BEYOND);
  return near.length ? trimmed((col, row) => near.some((h) => inLand(h, col, row)), place) : null;
}

/** How far a district office's land goes past its walls, in cells: round, as a town hall's. */
export const SEAT_REACH = 8;
/** Side of a district office, in cells. */
export const SEAT_SIDE = 2;

/** The cells (by number, see cells.ts) of the disc a district office at `anchor` gives its city, as far as a city may go. */
export function seatCells(anchor: number): number[] {
  const out: number[] = [];
  // Twice the distances, from the middle of the office, which lies where its four cells meet.
  const r2 = (SEAT_SIDE + 2 * SEAT_REACH) ** 2;
  for (let y = -SEAT_REACH; y < SEAT_SIDE + SEAT_REACH; y++) {
    for (let x = -SEAT_REACH; x < SEAT_SIDE + SEAT_REACH; x++) {
      if ((2 * x + 1 - SEAT_SIDE) ** 2 + (2 * y + 1 - SEAT_SIDE) ** 2 > r2) continue;
      const i = stepFrom(anchor, x, y);
      if (i >= 0) out.push(i);
    }
  }
  return out;
}
/** The cells a district office at `anchor` stands on. */
export const seatFloor = (anchor: number): number[] => [stepFrom(anchor, 0, 0), stepFrom(anchor, 1, 0), stepFrom(anchor, 0, 1), stepFrom(anchor, 1, 1)];

/**
 * Lays down whose land is whose. Without district offices that is landMask;
 * where there are some, the land goes to whoever claimed it first: a hall its
 * disc when it was founded, an office (see `seats`) its disc when it last
 * began to work, if it then stands on its own city's land. One standing on
 * land another office gives waits for that one. What is once claimed is not
 * taken from anyone, so an older country never loses anything.
 */
export function layLands(halls: readonly Hall[]): void {
  const seated = halls.filter((h) => h.seats?.size);
  const done = new Set<Hall>();
  for (const first of seated) {
    if (done.has(first)) continue;
    // All the cities whose claims may meet, one through another.
    const group = [first];
    done.add(first);
    for (const h of group) {
      for (const o of halls) {
        if (done.has(o)) continue;
        const reach = MEET + (h.seats?.size ? WALK_BEYOND : 0) + (o.seats?.size ? WALK_BEYOND : 0);
        if (Math.abs(wrapDx(o.col - h.col)) > reach || Math.abs(o.row - h.row) > reach) continue;
        done.add(o);
        group.push(o);
      }
    }
    layGroup(group);
  }
  for (const hall of halls) if (!done.has(hall)) hall.land = landMask(hall, halls);
}

const groups = new Map<string, (Uint8Array | null)[]>();

function layGroup(group: Hall[]): void {
  group.sort((a, b) => (older(a, b) ? -1 : 1));
  const id = group.map((h) => `${h.key}@${h.col},${h.row},${h.at ?? 0}:${[...(h.seats ?? [])].map(([a, at]) => `${a}=${at}`).sort().join(',')}`).join('|');
  const known = groups.get(id);
  const lands = known ?? claimed(group);
  if (!known) {
    if (groups.size > 200) groups.clear();
    groups.set(id, lands);
  }
  group.forEach((hall, k) => (hall.land = lands[k]));
}

/** The land of each of a group of halls, oldest first (see layLands). */
function claimed(group: readonly Hall[]): (Uint8Array | null)[] {
  const col0 = group[0].col;
  const taken = new Map<number, number>();
  const at = (k: number, i: number) => (group[k].row + CELL_DR[i]) * GRID_COLS + wrapDx(group[k].col - col0) + CELL_DC[i];
  const lands = group.map(() => new Uint8Array(ALL_CELLS));
  const claim = (k: number, cells: Iterable<number>) => {
    for (const i of cells) {
      const place = at(k, i);
      const own = taken.get(place) ?? k;
      if (own !== k) continue;
      taken.set(place, k);
      lands[k][i] = 1;
    }
  };
  const core: number[] = [];
  for (let i = 0; i < CORE_CELLS; i++) if (CORE_LAND[i]) core.push(i);
  const seats = group.flatMap((h, k) => [...(h.seats ?? [])].map(([anchor, since]) => ({ k, anchor, since })));
  seats.sort((a, b) => a.since - b.since || a.k - b.k || a.anchor - b.anchor);
  let next = 0;
  for (;;) {
    // The first office in line that stands on its city's land, unless a hall was founded before it began to work.
    const s = seats.findIndex((seat) => seatFloor(seat.anchor).every((i) => i >= 0 && lands[seat.k][i]));
    const seat = seats[s];
    if (next < group.length && (!seat || (group[next].at ?? 0) <= seat.since)) claim(next++, core);
    else if (seat) {
      claim(seat.k, seatCells(seat.anchor));
      seats.splice(s, 1);
    } else break;
  }
  return lands.map((land) => (land.every((v, i) => v === CORE_LAND[i]) ? null : land));
}

/** Whether a cell is a hall's land: within its territory and not another country's. */
export function inLand(hall: { col: number; row: number; land?: Uint8Array | null }, col: number, row: number): boolean {
  return onLand(hall.land, cellIndex(wrapDx(col - hall.col), row - hall.row));
}

/** The hall standing on a cell, if any. */
export function hallAt(halls: Iterable<Hall>, col: number, row: number): Hall | null {
  const half = (HALL_SIZE - 1) / 2;
  for (const hall of halls) {
    if (Math.abs(wrapDx(col - hall.col)) <= half && Math.abs(row - hall.row) <= half) return hall;
  }
  return null;
}

/**
 * Why a town hall cannot be founded centred on a cell, or null if it can.
 * Mirrors the database rules (claim chunks and spacing) and adds the map
 * checks the database cannot do (flat land under the whole hall).
 */
export function placementProblem(col: number, row: number, halls: Iterable<Hall>, map: MapLookup): string | null {
  const { cx, cy } = claimChunk(col, row);
  if (cx < 1 || cx > CHUNK_COLS - 2 || cy < 1 || cy > CHUNK_ROWS - 2) {
    return 'Тут надто близько до полюса або до лінії зміни дат.';
  }
  const half = (HALL_SIZE - 1) / 2;
  for (let r = row - half; r <= row + half; r++) {
    for (let c = col - half; c <= col + half; c++) {
      if (!map.isDetailed(c, r)) return 'Мапа тут ще довантажується, спробуйте за мить.';
      const code = map.code(c, r);
      if (code === 0) return 'Ратуша має стояти на суші: тут заважає вода.';
      if (code > 3) return 'Ратуша має стояти на рівній землі: тут заважають гори.';
    }
  }
  for (const hall of halls) {
    if (hall.cx === cx && hall.cy === cy) return 'Тут уже є країна: на цій ділянці мапи місце зайняте.';
    // The new country may stand right up against a neighbour, but its town hall must stand on free land.
    if (hallDist2(hall, { col, row }) < MIN_HALL_DIST2 || [-half, 0, half].some((x) => [-half, 0, half].some((y) => inLand(hall, col + x, row + y)))) return 'Тут уже чужа територія: ратуша має стояти на вільній землі.';
  }
  return null;
}
