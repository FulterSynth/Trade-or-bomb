import type { Point } from './buildings';
import { GRID_COLS, GRID_ROWS, TERRITORY_R2, TERRITORY_RADIUS } from './config';
import { cellAt, cellIndex } from './routes';
import { inLand, wrapDx } from './territory';
import { ROAD, ROAD_PLAN, ZONE_CELLS, ZONE_SIDE, type ZoneGrid } from './zones';

// Road past the border. A country's people may walk out of it a little way,
// up to WALK_BEYOND cells past its border, and lay road from it anywhere on
// the map: over land, never through another country, and joined to their own
// land or to road they laid, so that they can walk out along it. Everything
// else they do stays within the border.
//
// Close to home, people's walks are planned on a bigger square round the
// town hall than the zones' (WAY_SIDE cells across, the hall's square in the
// middle of it); road further out joins on to it cell by cell (see Town).
//
// Stored per hall and chunk of the map (ways/<uid>/<hall key>/<cx>_<cy>, the
// chunks WAY_CHUNK cells across that claims are made in too), a character a
// cell, row by row from the chunk's north-west corner: '0' nothing, '1' to
// '5' planned road with 0 to 4 trees and boulders still to clear off it (see wayLoad), '6' road, '7'
// road marked to take up (it stands, and is walked, till builders have).

/** How far past their border people walk off the road, in cells. */
export const WALK_BEYOND = 16;
/** The bigger square round a town hall: its half side, side and cells. */
export const WAY_R = TERRITORY_RADIUS + WALK_BEYOND;
export const WAY_SIDE = 2 * WAY_R + 1;
export const WAY_CELLS = WAY_SIDE * WAY_SIDE;
/** People walk off the road within this squared distance of the hall's middle cell: up to WALK_BEYOND cells past the border. */
export const WAY_R2 = Math.floor((Math.sqrt(TERRITORY_R2) + WALK_BEYOND) ** 2);

/** Planned road with nothing left standing on it; WAY_PLAN + k: k trees and boulders still to clear. */
export const WAY_PLAN = 1;
/** Road, trodden. */
export const WAY_ROAD = 6;
/** Road marked to take up: road still, until builders have taken it apart. */
export const WAY_DOOMED = 7;
/** Most trees and boulders a cell of planned road counts. */
export const MAX_LEFT = WAY_ROAD - 1 - WAY_PLAN;

/** Index of the cell (dc, dr) in the bigger square; -1 outside it. */
export const wayIndex = (dc: number, dr: number) => (Math.abs(dc) > WAY_R || Math.abs(dr) > WAY_R ? -1 : (dr + WAY_R) * WAY_SIDE + dc + WAY_R);
/** The cell (dc, dr) of an index of the bigger square. */
export const wayAt = (w: number): Point => [(w % WAY_SIDE) - WAY_R, Math.floor(w / WAY_SIDE) - WAY_R];
/** The middle of a cell of the bigger square. */
export const wayMiddle = (w: number): Point => [(w % WAY_SIDE) - WAY_R + 0.5, Math.floor(w / WAY_SIDE) - WAY_R + 0.5];

/** Per cell of the hall's square, the same cell of the bigger square; per cell of the bigger square, the same cell of the hall's square (-1 past it). */
export const ZONE_TO_WAY = new Int16Array(ZONE_CELLS);
export const WAY_TO_ZONE = new Int16Array(WAY_CELLS);
/** Per cell of the bigger square: 1 within the territory, 2 past the border where people walk off the road, 0 further (road only). */
export const WAY_REGION = new Uint8Array(WAY_CELLS);
export const INSIDE = 1;
export const BEYOND = 2;
for (let i = 0; i < ZONE_CELLS; i++) {
  const [dc, dr] = cellAt(i);
  ZONE_TO_WAY[i] = wayIndex(dc, dr);
}
for (let w = 0; w < WAY_CELLS; w++) {
  const [dc, dr] = wayAt(w);
  WAY_TO_ZONE[w] = cellIndex(dc, dr);
  const d = dc * dc + dr * dr;
  WAY_REGION[w] = d <= TERRITORY_R2 ? INSIDE : d <= WAY_R2 ? BEYOND : 0;
}

/** The cells of the bigger square within the territory, those past the border people walk off the road, and the rest (its corners: road only). */
export const INSIDE_CELLS = Int16Array.from({ length: WAY_CELLS }, (_, w) => w).filter((w) => WAY_REGION[w] === INSIDE);
export const BEYOND_CELLS = Int16Array.from({ length: WAY_CELLS }, (_, w) => w).filter((w) => WAY_REGION[w] === BEYOND);
export const CORNER_CELLS = Int16Array.from({ length: WAY_CELLS }, (_, w) => w).filter((w) => WAY_REGION[w] === 0);

/** The cell of the bigger square for a cell of the hall's square (-1 for none). */
export const wayOf = (i: number) => (i >= 0 && i < ZONE_CELLS ? ZONE_TO_WAY[i] : -1);
/** The cell of the hall's square for a cell of the bigger square (-1 past it, or for road further out). */
export const zoneOf = (w: number) => (w >= 0 && w < WAY_CELLS ? WAY_TO_ZONE[w] : -1);

/** Road planned (and not trodden yet) on a cell, with or without trees left on it. */
export const isWayPlan = (v: number) => v >= WAY_PLAN && v < WAY_ROAD;
/** Road laid on a cell, marked to take up or not. */
export const isWayRoad = (v: number) => v === WAY_ROAD || v === WAY_DOOMED;
/** Work for builders on a cell: road to lay, or to take up. */
export const isWayWork = (v: number) => isWayPlan(v) || v === WAY_DOOMED;
/** The trees and boulders still to clear off planned road (none on road). */
export const wayLeft = (v: number) => (isWayPlan(v) ? v - WAY_PLAN : 0);
/**
 * What of it is trees and what boulders, by how many the land has there
 * (less those gathered before the road was planned): trees are felled first,
 * so the last ones left are the boulders. A few cells have one more than is
 * counted: with none cleared yet, it is there too.
 */
export function wayLoad(v: number, grown: number, rocks: number): { trees: number; rocks: number } {
  let left = wayLeft(v);
  if (left === MAX_LEFT) left = Math.max(left, grown + rocks);
  const stones = Math.min(left, rocks);
  return { trees: left - stones, rocks: stones };
}
/** One more tree felled or boulder mined on planned road. */
export const wayClear = (v: number) => (isWayPlan(v) && v > WAY_PLAN ? v - 1 : v);
/** Road planned on a cell with `things` (trees and boulders) to clear there. */
export const wayPlanned = (things: number) => WAY_PLAN + Math.max(0, Math.min(MAX_LEFT, Math.floor(things)));

/** The map's chunks road is stored by: cells across, cells in one. */
export const WAY_CHUNK = 36;
export const CHUNK_CELLS = WAY_CHUNK * WAY_CHUNK;
const CHUNKS_ACROSS = GRID_COLS / WAY_CHUNK;

/** Road of one hall: per chunk of the map it lies in (see chunkId), a value a cell. */
export type WayChunks = ReadonlyMap<number, Uint8Array>;

const wrap = (col: number) => ((col % GRID_COLS) + GRID_COLS) % GRID_COLS;
/** The chunk a cell of the map is in, as a number (-1 off the map). */
export const chunkId = (col: number, row: number) => (row < 0 || row >= GRID_ROWS ? -1 : Math.floor(row / WAY_CHUNK) * CHUNKS_ACROSS + Math.floor(wrap(col) / WAY_CHUNK));
/** A cell's place in its chunk. */
export const inChunk = (col: number, row: number) => (row % WAY_CHUNK) * WAY_CHUNK + (wrap(col) % WAY_CHUNK);
/** The north-west cell of a chunk. */
export const chunkCorner = (id: number): Point => [(id % CHUNKS_ACROSS) * WAY_CHUNK, Math.floor(id / CHUNKS_ACROSS) * WAY_CHUNK];
/** A chunk's name in the database (`<cx>_<cy>`), and the chunk a name stands for (-1: none). */
export const chunkName = (id: number) => `${id % CHUNKS_ACROSS}_${Math.floor(id / CHUNKS_ACROSS)}`;
export function chunkOfName(name: string): number {
  const m = /^(\d+)_(\d+)$/.exec(name);
  if (!m) return -1;
  const cx = Number(m[1]);
  const cy = Number(m[2]);
  if (cx >= CHUNKS_ACROSS || cy >= GRID_ROWS / WAY_CHUNK) return -1;
  const id = cy * CHUNKS_ACROSS + cx;
  // Written only one way (no leading zeros), so no two names stand for one chunk.
  return chunkName(id) === name ? id : -1;
}

/** What a hall's road holds on a cell of the map (0: nothing). */
export function wayAtCell(chunks: WayChunks | null | undefined, col: number, row: number): number {
  if (!chunks) return 0;
  const id = chunkId(col, row);
  const chunk = id < 0 ? undefined : chunks.get(id);
  return chunk ? chunk[inChunk(col, row)] : 0;
}

/** One chunk of road from its database string; null when it is not one. */
export function decodeChunk(text: unknown): Uint8Array | null {
  if (typeof text !== 'string' || text.length !== CHUNK_CELLS) return null;
  const out = new Uint8Array(CHUNK_CELLS);
  for (let k = 0; k < CHUNK_CELLS; k++) {
    const v = text.charCodeAt(k) - 48;
    if (v < 0 || v > WAY_DOOMED) return null;
    out[k] = v;
  }
  return out;
}

export function encodeChunk(chunk: Uint8Array): string {
  let out = '';
  for (let k = 0; k < CHUNK_CELLS; k++) out += String.fromCharCode(48 + (chunk[k] || 0));
  return out;
}

/** A chunk with any road on it. */
export const anyWay = (chunk: Uint8Array | null | undefined) => !!chunk && chunk.some((v) => v !== 0);

/** A hall's road from the database (its chunks by name); chunks that are not one are let go, and so is anything but an object of them. */
export function decodeWays(value: unknown): Map<number, Uint8Array> | null {
  if (!value || typeof value !== 'object') return null;
  const out = new Map<number, Uint8Array>();
  for (const [name, text] of Object.entries(value as Record<string, unknown>)) {
    const id = chunkOfName(name);
    const chunk = id < 0 ? null : decodeChunk(text);
    if (chunk && anyWay(chunk)) out.set(id, chunk);
  }
  return out.size ? out : null;
}

/** The cells of the map a hall's road holds anything on, with what. */
export function* wayCells(chunks: WayChunks | null | undefined): Generator<[col: number, row: number, value: number]> {
  if (!chunks) return;
  for (const [id, chunk] of chunks) {
    const [c0, r0] = chunkCorner(id);
    for (let k = 0; k < CHUNK_CELLS; k++) if (chunk[k]) yield [c0 + (k % WAY_CHUNK), r0 + Math.floor(k / WAY_CHUNK), chunk[k]];
  }
}

/** How far a hall's road reaches from it, in cells along either axis (0: none past the bigger square's reach). */
export function wayReach(hall: { col: number; row: number }, chunks: WayChunks | null | undefined): number {
  let reach = 0;
  if (!chunks) return 0;
  for (const id of chunks.keys()) {
    const [c0, r0] = chunkCorner(id);
    const dc = Math.abs(wrapDx(c0 + WAY_CHUNK / 2 - hall.col)) + WAY_CHUNK / 2;
    const dr = Math.abs(r0 + WAY_CHUNK / 2 - hall.row) + WAY_CHUNK / 2;
    reach = Math.max(reach, dc, dr);
  }
  return Math.ceil(reach);
}

/** Whether a cell of the map lies within the territory of one of `others` (town halls' middle cells). */
export function foreignAt(others: readonly { col: number; row: number }[], col: number, row: number): boolean {
  for (const o of others) {
    const dc = wrapDx(col - o.col);
    const dr = row - o.row;
    if (dc * dc + dr * dr <= TERRITORY_R2) return true;
  }
  return false;
}

/** The result of drawing road past the border: the road after it (the same map when nothing changed), the chunks it changed, the cells it planned, and those it could not. */
export interface WayEdit {
  chunks: WayChunks | null;
  changed: number[];
  added: number;
  refused: number;
  /** Cells of laid road the drag marked for builders to take up. */
  doomed: number;
}

/**
 * Road past the border after the player drew a road over `cells`: planned
 * on the cells past the border that are land (`code`), not in another
 * country (`foreign`) and joined to the country, either by lying where its
 * people walk off the road or by touching (side by side) road of its own or
 * such a cell, through other cells of the drag too; each with the trees and
 * boulders there (`things`, below 0 while the land there is unknown, which
 * takes no road yet) still to clear. Road of another country's that its
 * people walk along (`shared`) joins it on too. With `erase`, road there is cleared
 * instead: planned road at once, laid road too unless `takeUp`, which marks it
 * for builders to take up; drawn over again, marked road stays. `refused`
 * counts the cells past the border that could not take it.
 */
export function applyWays(
  chunks: WayChunks | null | undefined,
  hall: { col: number; row: number },
  cells: readonly { col: number; row: number }[],
  erase: boolean,
  code: (col: number, row: number) => number,
  things: (col: number, row: number) => number,
  foreign: (col: number, row: number) => boolean,
  shared: (col: number, row: number) => boolean = () => false,
  takeUp = false,
): WayEdit {
  const out = new Map(chunks ?? []);
  const copied = new Set<number>();
  const changed: number[] = [];
  const write = (col: number, row: number, v: number) => {
    const id = chunkId(col, row);
    if (!copied.has(id)) {
      copied.add(id);
      changed.push(id);
      const old = out.get(id);
      out.set(id, old ? old.slice() : new Uint8Array(CHUNK_CELLS));
    }
    out.get(id)![inChunk(col, row)] = v;
  };
  const rel = (col: number, row: number): Point => [wrapDx(col - hall.col), row - hall.row];
  const past = (col: number, row: number) => {
    const [dc, dr] = rel(col, row);
    return dc * dc + dr * dr > TERRITORY_R2 && row >= 0 && row < GRID_ROWS;
  };
  let added = 0;
  let refused = 0;
  let doomed = 0;
  if (erase) {
    for (const { col, row } of cells) {
      const v = wayAtCell(out, col, row);
      if (!past(col, row) || !v) continue;
      if (takeUp && isWayRoad(v)) {
        if (v === WAY_DOOMED) continue;
        write(col, row, WAY_DOOMED);
        doomed++;
      } else write(col, row, 0);
    }
  } else {
    // The cells that may take road, and from those already joined on, the rest that join on through them.
    const key = (col: number, row: number) => row * GRID_COLS + wrap(col);
    const open = new Map<number, { col: number; row: number; things: number }>();
    const seen = new Set<number>();
    for (const { col, row } of cells) {
      if (past(col, row) && wayAtCell(out, col, row) === WAY_DOOMED) write(col, row, WAY_ROAD);
      // Road there already, its own or another country's (walked as one).
      if (!past(col, row) || wayAtCell(chunks, col, row) || shared(col, row)) continue;
      const k = key(col, row);
      if (seen.has(k)) continue;
      seen.add(k);
      const n = things(col, row);
      if (n < 0 || code(col, row) === 0 || foreign(col, row)) {
        refused++;
        continue;
      }
      open.set(k, { col: wrap(col), row, things: n });
    }
    const joined = (col: number, row: number) => {
      const [dc, dr] = rel(col, row);
      return dc * dc + dr * dr <= WAY_R2 || wayAtCell(chunks, col, row) > 0 || shared(col, row);
    };
    const queue: { col: number; row: number; things: number }[] = [];
    for (const cell of open.values()) {
      const { col, row } = cell;
      if (joined(col, row) || joined(col + 1, row) || joined(col - 1, row) || joined(col, row + 1) || joined(col, row - 1)) queue.push(cell);
    }
    const taken = new Set<number>();
    for (const cell of queue) taken.add(key(cell.col, cell.row));
    while (queue.length) {
      const { col, row, things } = queue.pop()!;
      write(col, row, wayPlanned(things));
      added++;
      for (const [c, r] of [
        [col + 1, row],
        [col - 1, row],
        [col, row + 1],
        [col, row - 1],
      ]) {
        const k = key(c, r);
        if (taken.has(k) || !open.has(k)) continue;
        taken.add(k);
        queue.push(open.get(k)!);
      }
    }
    refused += open.size - taken.size;
  }
  if (!changed.length) return { chunks: chunks ?? null, changed, added, refused, doomed };
  for (const id of changed) if (!anyWay(out.get(id))) out.delete(id);
  return { chunks: out.size ? out : null, changed, added, refused, doomed };
}

// Roads of different countries join up: where one country's road meets
// another's, at a border or past it, it is drawn as one road, and people walk
// along other countries' (built) road as along their own (see Town). Nobody
// lays or clears road for another country, only walks it.

/** A country as far as its road goes: its hall, zones, land and road past the border. */
export interface RoadOwner {
  col: number;
  row: number;
  zones: ZoneGrid | null;
  land?: Uint8Array | null;
  ways?: WayChunks | null;
}

/** No road on a cell; road planned; road built. */
export const NO_ROAD = 0;
export const ROAD_PLANNED = 1;
export const ROAD_BUILT = 2;

/** What road a country has on a cell of the map: on its land its zones say, past its border its road there. */
export function roadOn(owner: RoadOwner, col: number, row: number): number {
  const dc = wrapDx(col - owner.col);
  const dr = row - owner.row;
  if (dc * dc + dr * dr <= TERRITORY_R2) {
    if (!owner.zones || !inLand(owner, col, row)) return NO_ROAD;
    const z = owner.zones[(dr + TERRITORY_RADIUS) * ZONE_SIDE + dc + TERRITORY_RADIUS];
    return z === ROAD ? ROAD_BUILT : z === ROAD_PLAN ? ROAD_PLANNED : NO_ROAD;
  }
  const v = wayAtCell(owner.ways, col, row);
  return isWayRoad(v) ? ROAD_BUILT : v ? ROAD_PLANNED : NO_ROAD;
}

/** Every cell of the map a country has road built on (its zones on its land, its road past the border), as [col, row]. */
export function* builtRoads(owner: RoadOwner): Generator<Point> {
  if (owner.zones) {
    for (let i = 0; i < ZONE_CELLS; i++) {
      if (owner.zones[i] !== ROAD) continue;
      const dc = (i % ZONE_SIDE) - TERRITORY_RADIUS;
      const dr = Math.floor(i / ZONE_SIDE) - TERRITORY_RADIUS;
      const col = wrap(owner.col + dc);
      if (dc * dc + dr * dr <= TERRITORY_R2 && inLand(owner, col, owner.row + dr)) yield [col, owner.row + dr];
    }
  }
  for (const [col, row, v] of wayCells(owner.ways)) {
    if (!isWayRoad(v)) continue;
    const dc = wrapDx(col - owner.col);
    const dr = row - owner.row;
    if (dc * dc + dr * dr > TERRITORY_R2) yield [col, row];
  }
}

/** How far a country's road may reach from its hall along either axis: where its people walk, or further along its road. */
export const roadExtent = (owner: RoadOwner & { reach?: number }) => Math.max(WAY_R, owner.reach ?? 0);
