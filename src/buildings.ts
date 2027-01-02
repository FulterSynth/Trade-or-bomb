// Where buildings stand and where people stand inside them. Positions are in
// cells, relative to the north-west corner of the town hall's centre cell
// (as in routes.ts); a cell (dc, dr) spans [dc, dc + 1] × [dr, dr + 1].

export type Point = [number, number];

/** A building's walls, in cells from the north-west corner of its north-west cell. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A building on a hall's grid, as far as walls and doors go: its north-west cell (relative to the hall's centre cell) and its size in cells. */
export interface Footprint {
  kind: 'home' | 'shop' | 'farm' | 'sawmill' | 'mill' | 'bakery' | 'port' | 'barracks' | 'mine' | 'smithy' | 'district';
  dc: number;
  dr: number;
  w: number;
  h: number;
  /** A port: the side made fast to the shore (0 north, 1 east, 2 south, 3 west). */
  shore?: number;
  /** A mill or a bakery of any size: the side its door is on (0 north, 1 east, 2 south, 3 west); others have it to the south. */
  door?: number;
  /** One of any size: where along that side its door is, in half cells from its west or north end (see StoreData.doors); none, in the middle. */
  doorPos?: number;
  /** A home: the side its door is on (0 north, 1 east, 2 south, 3 west), see homeDoor in zones.ts; south if not given. */
  entry?: number;
}

/**
 * How far along its side the door of a building of w × h cells with its
 * door on side `door` is, in cells from the west or north end of that side:
 * at `pos` half cells when that fits the side, else in the middle.
 */
export function doorAlong(w: number, h: number, door: number, pos?: number): number {
  const len = door % 2 ? h : w;
  return pos !== undefined && pos >= 1 && pos <= 2 * len - 1 ? pos / 2 : len / 2;
}

/**
 * The door a tap at (fx, fy) puts on a building of w × h cells (in cells
 * from its north-west corner): on the side nearest the tap, in the middle of
 * the cell along it that was tapped or, near where two cells meet, between
 * them. `pos` in half cells as for doorPos, undefined in the middle.
 */
export function doorNear(w: number, h: number, fx: number, fy: number): { side: number; pos: number | undefined } {
  const away = [Math.abs(fy), Math.abs(w - fx), Math.abs(h - fy), Math.abs(fx)];
  let side = 0;
  for (let k = 1; k < 4; k++) if (away[k] < away[side]) side = k;
  const len = side % 2 ? h : w;
  const along = side % 2 ? fy : fx;
  const pos = Math.max(1, Math.min(2 * len - 1, Math.round(along * 2)));
  return { side, pos: pos === len ? undefined : pos };
}

/** Puts where the doors of a layout's working buildings of any size are (see StoreData.doors) on those buildings. */
export function placeDoors(buildings: readonly { anchor: number; door?: number; doorPos?: number }[], doors: ReadonlyMap<number, number> | null | undefined): void {
  for (const b of buildings) {
    if (b.door === undefined) continue;
    const pos = doors?.get(b.anchor);
    if (pos === undefined) delete b.doorPos;
    else b.doorPos = pos;
  }
}

/** The walls of a farm, a sawmill, a mill or a bakery: they fill all its cells, but for a little by the edges. */
export const workBox = (w: number, h: number): Box => ({ x: 0.1, y: 0.1, w: w - 0.2, h: h - 0.2 });
/** How thick those of a farm are, seen with its roof off (cells). */
export const WALL_THICK = 0.06;

/** Where the door of a building with its door on side `door` (0 north, 1 east, 2 south, 3 west) is: in the middle of that wall, `out` cells out from it (inward when less than 0). */
function doorAt(b: Footprint, box: Box, door: number, out: number): Point {
  // Along its wall: where it was put, kept a little in from the corners.
  const along = doorAlong(b.w, b.h, door, b.doorPos);
  const keep = 0.2;
  const cx = b.dc + Math.max(box.x + keep, Math.min(box.x + box.w - keep, along));
  const cy = b.dr + Math.max(box.y + keep, Math.min(box.y + box.h - keep, along));
  if (door === 0) return [cx, b.dr + box.y - out];
  if (door === 1) return [b.dc + box.x + box.w + out, cy];
  if (door === 3) return [b.dc + box.x - out, cy];
  return [cx, b.dr + box.y + box.h + out];
}

/** The walls of a home of w × h cells: a little in from the edges of its cells, with room in front of its door on the south side. */
export const homeBox = (w: number, h: number): Box => ({ x: 0.15, y: 0.14, w: w - 0.3, h: h - 0.44 });
/** A 1 × 1 home. */
export const HOME_BOX: Box = homeBox(1, 1);
/** Where every shop stands on its cell (the biggest kind; some are a little smaller). */
export const SHOP_BOX: Box = { x: 0.14, y: 0.15, w: 0.72, h: 0.6 };
/**
 * The fishers' hut at the far end of a port's pier of w × h cells from its
 * shore end on side `shore` (0 north, 1 east, 2 south, 3 west), its door
 * towards the shore. Of the old 2 × 4 (4 × 2) port by default.
 */
export function portBox(shore: number, w = shore % 2 ? 4 : 2, h = shore % 2 ? 2 : 4): Box {
  const along = shore % 2 === 0;
  const across = along ? w : h;
  const len = along ? h : w;
  // Across the pier: 1.3 cells wide, less on a narrow one; out along it 0.9 deep, short of its far end.
  const a = Math.min(1.3, across - 0.2);
  const d = len > 1 ? 0.9 : 0.6;
  const end = len > 1 ? 0.25 : 0.12;
  const side = (across - a) / 2;
  if (shore === 0) return { x: side, y: h - end - d, w: a, h: d };
  if (shore === 2) return { x: side, y: end, w: a, h: d };
  if (shore === 1) return { x: end, y: side, w: d, h: a };
  return { x: w - end - d, y: side, w: d, h: a };
}
/** A port's hut door: just inside it, and on the pier in front of it, from the north-west corner of the port. */
function portDoor(shore: number, w?: number, h?: number): [Point, Point] {
  const b = portBox(shore, w, h);
  const mx = b.x + b.w / 2;
  const my = b.y + b.h / 2;
  if (shore === 0) return [[mx, b.y + 0.07], [mx, b.y - 0.3]];
  if (shore === 2) return [[mx, b.y + b.h - 0.07], [mx, b.y + b.h + 0.3]];
  if (shore === 1) return [[b.x + b.w - 0.07, my], [b.x + b.w + 0.3, my]];
  return [[b.x + 0.07, my], [b.x - 0.3, my]];
}
/** The dark side shown below a building, part of the room it takes. */
export const BUILDING_EDGE = 0.08;
/** The town hall building on its stone square, in cells from its centre cell's corner. */
export const HALL_BOX: Box = { x: -0.62, y: -0.68, w: 2.24, h: 2.04 };
/** The round table in the middle of the town hall, seen with the roof off, and how far round it people keep. */
export const HALL_TABLE: Point = [0.5, 0.34];
export const TABLE_RADIUS = 0.3;
const TABLE_CLEAR = TABLE_RADIUS + 0.14;

/** The walls of a building. */
export function boxOf(b: Footprint): Box {
  if (b.kind === 'port') return portBox(b.shore ?? 2, b.w, b.h);
  return b.kind === 'shop' ? SHOP_BOX : b.kind === 'home' ? homeBox(b.w, b.h) : workBox(b.w, b.h);
}

/** Places inside the town hall, around the table. */
const HALL_SPOTS: Point[] = [
  [-0.28, -0.36],
  [0.22, -0.36],
  [0.78, -0.36],
  [1.28, -0.36],
  [-0.28, 0.34],
  [1.28, 0.34],
  [-0.28, 1.04],
  [0.22, 1.04],
  [0.78, 1.04],
  [1.28, 1.04],
];

/** Places inside a shop, in front of the counter along its back wall. */
const SHOP_SPOTS: Point[] = [
  [0.32, 0.46],
  [0.68, 0.46],
  [0.5, 0.56],
  [0.3, 0.6],
  [0.7, 0.6],
];

/** Places inside a barn, as shares of its walls: by the door first, then further in. */
const FARM_SPOTS: Point[] = [
  [0.32, 0.74],
  [0.68, 0.74],
  [0.5, 0.5],
  [0.25, 0.42],
  [0.75, 0.42],
];

/** A little way off a place, for the k-th person when every place is taken. */
const crowd = ([x, y]: Point, k: number, spread: number): Point => [x + (((k * 37) % 7) - 3) * spread, y + (((k * 53) % 5) - 2) * spread];

/** The k-th place inside the town hall. */
export const hallSpot = (k: number): Point => (k < HALL_SPOTS.length ? HALL_SPOTS[k] : crowd(HALL_SPOTS[k % HALL_SPOTS.length], k, 0.05));

/** Where the bed of the k-th person of a home is (one a cell, row by row): x, y, width, height in cells from its north-west corner. */
export function bedOf(w: number, h: number, k: number): [number, number, number, number] {
  const cx = k % w;
  const cy = Math.floor(k / w) % h;
  return [cx + 0.36, cy + (cy > 0 ? 0.06 : h === 1 ? 0.24 : 0.22), 0.28, 0.42];
}

/** How wide a mine's shaft is, in cells: the way down, open in the middle of its roof. */
export const SHAFT = 0.42;
/** The middle of a mine's shaft, where its miners go down. */
export const shaftOf = (b: { dc: number; dr: number; w: number; h: number }): Point => [b.dc + b.w / 2, b.dr + b.h / 2];
/** How much of somebody at (x, y) is still above the ground in a mine (0–1): on the ladder they sink out of sight, down in it they are gone. */
export function aboveShaft(b: { dc: number; dr: number; w: number; h: number }, x: number, y: number): number {
  const [sx, sy] = shaftOf(b);
  return Math.min(1, Math.max(0, (Math.hypot(x - sx, y - sy) - 0.06) / (SHAFT / 2 - 0.06)));
}

/** The k-th place inside a building: in a home, on that person's bed, their head on its pillow (one bed a cell, so on the storeys above they share the cell and not the place). */
export function spotIn(b: Footprint, k: number): Point {
  if (b.kind === 'home') {
    const room = b.w * b.h;
    const [bx, by, bw] = bedOf(b.w, b.h, k % room);
    const [x, y] = [b.dc + bx + bw / 2, b.dr + by + 0.11];
    // Those of the storeys above beside them, one on each side.
    const side = [0, 1, -1][Math.floor(k / room)];
    return side === undefined ? crowd([x, y], k, 0.025) : [x + side * 0.24, y];
  }
  if (b.kind === 'shop') {
    const [x, y] = k < SHOP_SPOTS.length ? SHOP_SPOTS[k] : crowd(SHOP_SPOTS[k % SHOP_SPOTS.length], k, 0.03);
    return [b.dc + x, b.dr + y];
  }
  if (b.kind === 'mine') return shaftOf(b);
  const box = boxOf(b);
  const [u, v] = FARM_SPOTS[k % FARM_SPOTS.length];
  const [x, y] = [b.dc + box.x + u * box.w, b.dr + box.y + v * box.h];
  return k < FARM_SPOTS.length ? [x, y] : crowd([x, y], k, 0.04);
}

/** Where people stand in front of a building: below its door, in the middle of its south wall. */
export function frontOf(b: Footprint): Point {
  if (b.kind === 'port') {
    const [x, y] = portDoor(b.shore ?? 2, b.w, b.h)[1];
    return [b.dc + x, b.dr + y];
  }
  const box = boxOf(b);
  if (b.door !== undefined) return doorAt(b, box, b.door, 0.03);
  if (b.kind === 'home' && b.entry !== undefined && b.entry !== 2) return doorAt(b, box, b.entry, 0.12);
  return [b.dc + box.x + box.w / 2, b.dr + b.h - 0.07];
}

/** Just inside the door of a building. */
export function doorwayOf(b: Footprint): Point {
  if (b.kind === 'port') {
    const [x, y] = portDoor(b.shore ?? 2, b.w, b.h)[0];
    return [b.dc + x, b.dr + y];
  }
  const box = boxOf(b);
  if (b.door !== undefined) return doorAt(b, box, b.door, -0.07);
  if (b.kind === 'home' && b.entry !== undefined && b.entry !== 2) return doorAt(b, box, b.entry, -0.07);
  return [b.dc + box.x + box.w / 2, b.dr + box.y + box.h - 0.07];
}

/** Where the k-th builder of a building site works: along the inside of its south edge, then its west and east sides. */
export function workSpot(b: { dc: number; dr: number; w: number; h: number }, k: number): Point {
  if (k < b.w) return [b.dc + k + 0.5, b.dr + b.h - 0.12];
  const side = (k - b.w) % 2;
  const up = Math.floor((k - b.w) / 2);
  return [side ? b.dc + b.w - 0.12 : b.dc + 0.12, b.dr + Math.max(0.5, b.h - 1.4 - up)];
}

/**
 * How far a point is inside a box (cells, 0 outside it): the distance to its
 * nearest wall. `ox`, `oy` place the box (its cell's corner).
 */
export function depthIn(box: Box, ox: number, oy: number, x: number, y: number): number {
  const d = Math.min(x - ox - box.x, ox + box.x + box.w - x, y - oy - box.y, oy + box.y + box.h - y);
  return d > 0 ? d : 0;
}

/** Room a building takes on the ground, in cells: west, north, east and south edges. */
export type Rect = [number, number, number, number];

/** The room a building with walls `box` and its north-west cell at (dc, dr) takes, walls and dark side, with a little space round it to walk by. */
export function roomOf(dc: number, dr: number, box: Box, space = 0.09): Rect {
  return [dc + box.x - space, dr + box.y - space, dc + box.x + box.w + space, dr + box.y + box.h + BUILDING_EDGE + space];
}

/**
 * A walk that keeps out of buildings: points inside one are left out, and
 * wherever a stretch would pass through one it goes round its corners the
 * shorter way instead, down the gaps between buildings. `roomAt` gives the
 * room the building on a cell takes, or null. The ends stay where they are.
 */
export function avoidBuildings(path: Point[], roomAt: (dc: number, dr: number) => Rect | null): Point[] {
  const inRoom = ([x, y]: Point) => {
    const r = roomAt(Math.floor(x), Math.floor(y));
    return r !== null && x > r[0] && x < r[2] && y > r[1] && y < r[3];
  };
  const out = path.filter((p, i) => i === 0 || i === path.length - 1 || !inRoom(p));
  let budget = 24;
  for (let i = 0; i < out.length - 1 && budget > 0; ) {
    const room = firstRoom(out[i], out[i + 1], roomAt);
    const corners = room && aroundRoom(out[i], out[i + 1], room);
    if (!corners) {
      i++;
      continue;
    }
    budget--;
    out.splice(i + 1, 0, ...corners);
  }
  return out;
}

/** The first building room the stretch from a to b passes through (not one it starts or ends in), or null. */
function firstRoom(a: Point, b: Point, roomAt: (dc: number, dr: number) => Rect | null): Rect | null {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n = Math.max(1, Math.ceil(len / 0.1));
  let best: Rect | null = null;
  let bestT = Infinity;
  let last = '';
  for (let k = 0; k <= n; k++) {
    const x = a[0] + ((b[0] - a[0]) * k) / n;
    const y = a[1] + ((b[1] - a[1]) * k) / n;
    const dc = Math.floor(x);
    const dr = Math.floor(y);
    const key = `${dc},${dr}`;
    if (key === last) continue;
    last = key;
    const room = roomAt(dc, dr);
    if (!room || inside(room, a) || inside(room, b)) continue;
    const t = entry(a, b, room);
    if (t !== null && t < bestT) {
      bestT = t;
      best = room;
    }
  }
  return best;
}

/** The corners of a room to pass between a and b, the shortest such way round; null if there is none. */
function aroundRoom(a: Point, b: Point, [x0, y0, x1, y1]: Rect): Point[] | null {
  const room: Rect = [x0, y0, x1, y1];
  const corners: Point[] = [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ];
  let best: Point[] | null = null;
  let bestLen = Infinity;
  for (let s = 0; s < 4; s++) {
    if (entry(a, corners[s], room) !== null) continue;
    for (const dir of [1, 3]) {
      const chain: Point[] = [corners[s]];
      let len = Math.hypot(corners[s][0] - a[0], corners[s][1] - a[1]);
      for (let k = 0; k < 4; k++) {
        const last = chain[chain.length - 1];
        if (entry(last, b, room) === null) {
          const total = len + Math.hypot(b[0] - last[0], b[1] - last[1]);
          if (total < bestLen) {
            bestLen = total;
            best = chain.slice();
          }
          break;
        }
        const next = corners[(s + (k + 1) * dir) % 4];
        len += Math.hypot(next[0] - last[0], next[1] - last[1]);
        chain.push(next);
      }
    }
  }
  return best;
}

const inside = (r: Rect, [x, y]: Point) => x > r[0] && x < r[2] && y > r[1] && y < r[3];

/** Where (0–1) the stretch from a to b first goes into the inside of a room, or null if it does not (running along its edge does not count). */
function entry(a: Point, b: Point, [x0, y0, x1, y1]: Rect): number | null {
  const e = 1e-3;
  let t0 = 0;
  let t1 = 1;
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  for (const [p, q] of [
    [-dx, a[0] - (x0 + e)],
    [dx, x1 - e - a[0]],
    [-dy, a[1] - (y0 + e)],
    [dy, y1 - e - a[1]],
  ]) {
    if (p === 0) {
      if (q < 0) return null;
      continue;
    }
    const r = q / p;
    if (p < 0) t0 = Math.max(t0, r);
    else t1 = Math.min(t1, r);
    if (t0 >= t1) return null;
  }
  return t0;
}

/** A point to pass by on the way between two places in the town hall, so nobody walks over the table; none when the way is clear. */
export function aroundTable(a: Point, b: Point): Point[] {
  const [cx, cy] = HALL_TABLE;
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, ((cx - a[0]) * dx + (cy - a[1]) * dy) / len2)) : 0;
  const px = a[0] + dx * t;
  const py = a[1] + dy * t;
  const d = Math.hypot(px - cx, py - cy);
  if (d >= TABLE_CLEAR) return [];
  // Out from the table to the side the line passes on (straight through the middle: to its left).
  const len = Math.sqrt(len2) || 1;
  const [ux, uy] = d > 1e-3 ? [(px - cx) / d, (py - cy) / d] : [dy / len, -dx / len];
  return [[cx + ux * (TABLE_CLEAR + 0.06), cy + uy * (TABLE_CLEAR + 0.06)]];
}
