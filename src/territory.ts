import {
  CHUNK_COLS,
  CHUNK_ROWS,
  CLAIM_CHUNK,
  GRID_COLS,
  HALL_SIZE,
  MIN_HALL_DIST2,
  TERRITORY_R2,
  TERRITORY_RADIUS,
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
  /** Its land, cell by cell of the square round it (see landMask): null when it is the whole disc. */
  land?: Uint8Array | null;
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

/** Whether a cell lies within a hall's territory, a disc around it that takes in water too. */
export function inDisc(hall: { col: number; row: number }, col: number, row: number): boolean {
  return hallDist2(hall, { col, row }) <= TERRITORY_R2;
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

/** The hall whose land holds a cell, if any: the oldest whose territory reaches it. */
export function ownerOf<T extends Claim>(halls: Iterable<T>, col: number, row: number): T | null {
  let best: T | null = null;
  for (const hall of halls) if (inDisc(hall, col, row) && (!best || older(hall, best))) best = hall;
  return best;
}

const R = TERRITORY_RADIUS;
const SIDE = 2 * R + 1;
/** Halls this close (each way, in cells) may reach the same cells. */
const MEET = 2 * R + 1;
const masks = new Map<string, Uint8Array | null>();

/**
 * A hall's land, by cell of the square round it (row by row from the
 * north-west corner, as zones are kept): 1 on the cells of its disc that no
 * older neighbour's territory reaches. Null when it has its whole disc.
 * The same array comes back while the neighbours that matter stay the same.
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
  const out = new Uint8Array(SIDE * SIDE);
  let lost = false;
  for (let dr = -R; dr <= R; dr++) {
    for (let dc = -R; dc <= R; dc++) {
      if (dc * dc + dr * dr > TERRITORY_R2) continue;
      const col = hall.col + dc;
      const row = hall.row + dr;
      if (over.some((o) => inDisc(o, col, row))) lost = true;
      else out[(dr + R) * SIDE + dc + R] = 1;
    }
  }
  const mask = lost ? out : null;
  if (masks.size > 500) masks.clear();
  masks.set(id, mask);
  return mask;
}

/** Whether a cell is a hall's land: within its territory and not an older neighbour's. */
export function inLand(hall: { col: number; row: number; land?: Uint8Array | null }, col: number, row: number): boolean {
  const dc = wrapDx(col - hall.col);
  const dr = row - hall.row;
  if (dc * dc + dr * dr > TERRITORY_R2) return false;
  return !hall.land || hall.land[(dr + R) * SIDE + dc + R] === 1;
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
    if (hallDist2(hall, { col, row }) < MIN_HALL_DIST2) return 'Тут уже чужа територія: ратуша має стояти на вільній землі.';
  }
  return null;
}
