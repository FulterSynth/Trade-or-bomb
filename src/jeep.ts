import { TERRITORY_RADIUS } from './config';
import {
  along,
  cellAt,
  cellOfPoint,
  clear,
  type Ground,
  lengthOf,
  middle,
  type Point,
  rounded,
  sideCell,
  sidePoint,
  spread,
  wayBack,
} from './routes';
import { CORE_CELLS } from './cells';

// The founding of a country: an open-top army jeep with five people on board
// drives up to the new town hall, four of them get out by the door, and the
// driver drives on and out of the country. It comes along the side of the
// hall the door is on (the most open one), over land a car can cross. Where
// the jeep is follows from the time since the founding alone, so everyone
// watching sees the same.

/** How big the jeep is drawn: its body is 1.24 × 0.68 of this many cells. */
export const JEEP_SIZE = 1.4;
/** Seats, in cells along the jeep (forward) and across it (to the right): the driver first. */
export const SEATS: Point[] = [
  [0.18, -0.21],
  [0.18, 0.21],
  [-0.43, -0.22],
  [-0.43, 0],
  [-0.43, 0.22],
];
/** Where the four who get out stand, in front of the town hall door: along its side, and out from it (see sidePoint). */
const SPOTS: Point[] = [
  [0.3, 1.76],
  [-0.3, 1.76],
  [0.9, 1.8],
  [-0.9, 1.8],
];
/** How far out from the door's side the jeep drives past, clear of the people getting out. */
const LANE = 2.7;
/** Cruising speed in cells a second, how far it takes to brake to a stop and to get up to speed again, and its speed backing out. */
const SPEED = 3.2;
const BRAKE = 2.6;
const PULL = 2;
const BACK_SPEED = 1.4;
/** Half the distance between its axles, in cells: it turns along the road like a car, not on the spot. */
const AXLES = 0.5;

export interface JeepPlan {
  /** The whole drive, from outside the country to outside it again (or, backing out, only the way in). */
  path: Point[];
  length: number;
  /** How far along the path it stops by the door. */
  stopAt: number;
  /** It backs out the way it came: the only way in and out is one and the same. */
  back: boolean;
  /** Seconds after the founding: it stops, drives off again, and is gone. */
  tStop: number;
  tLeave: number;
  tEnd: number;
  /** The four who get out: when, from which seat (an index into SEATS), and where they go to stand. */
  exits: { t: number; seat: number; spot: Point }[];
}

/** The jeep at a moment: where, which way it faces, how many are still on board, and how clearly it shows. */
export interface JeepView {
  x: number;
  y: number;
  dx: number;
  dy: number;
  /** Seats still taken, counted from the driver. */
  seated: boolean[];
  alpha: number;
}

/**
 * Plans the drive for a country (`seed` picks among the ways in), or null when
 * no car can reach the town hall. It passes along the side of the hall the
 * door is on when the land there allows; otherwise it comes up to the door
 * and drives off another way, or backs out when there is only the one way.
 */
export function planJeep(ground: Ground, seed: number): JeepPlan | null {
  // Over the land a country is founded with: a square row by row (see cells.ts).
  const cost = new Uint8Array(CORE_CELLS);
  for (let i = 0; i < CORE_CELLS; i++) cost[i] = ground.drive[i] ? 1 : 0;
  const door = ground.door;
  const [tx, ty] = door.t;
  const [nx, ny] = door.n;
  // Directions, as angles for edgeWay, of a mix of `a` along the side and `b` out from it.
  const angle = (a: number, b: number) => (Math.atan2(a * ty + b * ny, a * tx + b * nx) * 180) / Math.PI;
  const lane = [-3, -2, -1, 0, 1, 2, 3].every((a) => cost[sideCell(door, a, 2)] && cost[sideCell(door, a, 3)]);
  const first = (seed & 1) === 0 ? 1 : -1;
  const exits = SPOTS.map(([a, b]) => sidePoint(door, a, b));
  if (lane) {
    // Along the side, past the door: from one end (`dir`) to the other.
    const dir = first;
    const stop = sidePoint(door, 0, LANE);
    const from = sidePoint(door, 3 * dir, LANE);
    const to = sidePoint(door, -3 * dir, LANE);
    // Comes in from the end it starts on, leaves past the far end, a little ahead of where it was going.
    const come = edgeWay(cost, cellOfPoint(from[0], from[1]), angle(0.87 * dir, 0.5), seed);
    const go = edgeWay(cost, cellOfPoint(to[0], to[1]), angle(-0.97 * dir, 0.26), seed >>> 3);
    if (!come || !go) return null;
    const points = [...outside(come[0]), ...straight(cost, come), from, stop, to, ...straight(cost, go).reverse(), ...outside(go[0]).reverse()];
    return timetable(points, stop, false, exits);
  }
  // No room to pass along the side: up to the door, a cell short of it when
  // there is room, from one side, and away on the other with the gentlest
  // turn there is.
  const near = door.cell;
  const far = sideCell(door, 0, 3);
  if (near < 0 || !cost[near]) return null;
  const end = far >= 0 && cost[far] ? far : near;
  const stop = middle(end);
  let best: Point[] | null = null;
  let bestTurn = -2;
  let there: Point[] | null = null;
  for (const dir of [first, -first]) {
    const come = edgeWay(cost, end, angle(0.87 * dir, 0.5), seed);
    if (!come) continue;
    const inbound = [...outside(come[0]), ...straight(cost, come)];
    there ??= inbound;
    const go = edgeWay(cost, end, angle(-0.97 * dir, 0.26), seed >>> 3);
    if (!go) continue;
    const points = dedupe([...inbound, ...straight(cost, go).reverse(), ...outside(go[0]).reverse()]);
    const turn = turnAt(points, stop);
    if (turn > bestTurn) {
      bestTurn = turn;
      best = points;
    }
  }
  if (best && bestTurn > -0.3) return timetable(best, stop, false, exits);
  // Only the one way in: it backs out along it.
  return there && timetable(there, stop, true, exits);
}

/** The drive along `points` with its times: in at a steady speed, braking to the stop, a wait while four get out, and away. */
function timetable(points: Point[], stop: Point, back: boolean, spots: Point[]): JeepPlan {
  const path = rounded(tighten(dedupe(points), stop), 3);
  const length = lengthOf(path);
  const stopAt = back ? length : nearestAlong(path, stop);
  const tStop = approach(stopAt, Infinity).t;
  const exits = [1, 2, 3, 4].map((seat, k) => ({ t: tStop + 0.45 + 0.5 * k, seat, spot: spots[k] }));
  const tLeave = tStop + 2.9;
  const tEnd = tLeave + away(back ? stopAt : length - stopAt, back, Infinity).t;
  return { path, length, stopAt, back, tStop, tLeave, tEnd, exits };
}

/**
 * Driving `dist` cells up to a stop: at cruising speed, then braking evenly
 * to a standstill (a short way in starts slower). How far it has come
 * `t` seconds in, and how long it takes in all.
 */
function approach(dist: number, t: number): { s: number; t: number } {
  if (dist <= 1e-6) return { s: 0, t: 0 };
  const brake = Math.min(BRAKE, dist);
  const v = SPEED * Math.sqrt(brake / BRAKE);
  const cruise = (dist - brake) / v;
  const stopping = v > 0 ? (2 * brake) / v : 0;
  if (t <= cruise) return { s: v * t, t: cruise + stopping };
  const u = Math.min(t - cruise, stopping);
  return { s: dist - brake + v * u - (v / stopping) * u * u * 0.5, t: cruise + stopping };
}

/** Driving off from a standstill for `dist` cells: speeding up evenly, then at cruising speed (slower backing out). */
function away(dist: number, back: boolean, t: number): { s: number; t: number } {
  if (dist <= 1e-6) return { s: 0, t: 0 };
  const top = back ? BACK_SPEED : SPEED;
  const pull = back ? 0.8 : PULL;
  const a = (top * top) / (2 * pull);
  const reach = Math.min(pull, dist);
  const speeding = Math.sqrt((2 * reach) / a);
  const total = speeding + (dist - reach) / top;
  if (t <= speeding) return { s: 0.5 * a * t * t, t: total };
  return { s: Math.min(dist, reach + top * (t - speeding)), t: total };
}

/**
 * Extra points either side of the point of a line nearest to `at`, so that
 * rounding the line's corners turns it right there instead of cutting the
 * corner short of the stop.
 */
function tighten(points: Point[], at: Point): Point[] {
  const k = nearestPoint(points, at);
  const [x, y] = points[k];
  const out: Point[] = points.slice(0, k);
  const toward = (p: Point): Point | null => {
    const d = Math.hypot(p[0] - x, p[1] - y);
    return d > 1.4 ? [x + ((p[0] - x) / d) * 0.6, y + ((p[1] - y) / d) * 0.6] : null;
  };
  const before = k > 0 ? toward(points[k - 1]) : null;
  const after = k < points.length - 1 ? toward(points[k + 1]) : null;
  if (before) out.push(before);
  out.push(points[k]);
  if (after) out.push(after);
  return out.concat(points.slice(k + 1));
}

/** Index of the point of a line nearest to `at`. */
function nearestPoint(points: Point[], at: Point): number {
  let k = 0;
  for (let i = 1; i < points.length; i++) {
    if (Math.hypot(points[i][0] - at[0], points[i][1] - at[1]) < Math.hypot(points[k][0] - at[0], points[k][1] - at[1])) k = i;
  }
  return k;
}

/** How straight a line goes on through the point of it nearest to `at`: 1 straight on, -1 straight back. */
function turnAt(points: Point[], at: Point): number {
  const k = nearestPoint(points, at);
  if (k === 0 || k === points.length - 1) return -1;
  const ax = points[k][0] - points[k - 1][0];
  const ay = points[k][1] - points[k - 1][1];
  const bx = points[k + 1][0] - points[k][0];
  const by = points[k + 1][1] - points[k][1];
  return (ax * bx + ay * by) / (Math.hypot(ax, ay) * Math.hypot(bx, by) || 1);
}

/** The jeep `t` seconds after the founding, or null before it comes and after it has gone. */
export function jeepAt(plan: JeepPlan, t: number): JeepView | null {
  if (t < 0 || t >= plan.tEnd) return null;
  let s: number;
  if (t < plan.tStop) s = approach(plan.stopAt, t).s;
  else if (t < plan.tLeave) s = plan.stopAt;
  else {
    // On, or back the way it came (still facing the town hall).
    const gone = away(plan.back ? plan.stopAt : plan.length - plan.stopAt, plan.back, t - plan.tLeave).s;
    s = plan.back ? plan.stopAt - gone : plan.stopAt + gone;
  }
  const p = along(plan.path, s);
  // It faces from its back axle to its front one, so it turns smoothly through a bend.
  const rear = along(plan.path, s - AXLES);
  const front = along(plan.path, s + AXLES);
  let dx = front.x - rear.x;
  let dy = front.y - rear.y;
  const len = Math.hypot(dx, dy);
  if (len > 1e-6) {
    dx /= len;
    dy /= len;
  } else {
    dx = p.dx;
    dy = p.dy;
  }
  const seated = SEATS.map((_, seat) => !plan.exits.some((e) => e.seat === seat && t >= e.t));
  return { x: p.x, y: p.y, dx, dy, seated, alpha: Math.max(0, Math.min(1, t / 0.6, (plan.tEnd - t) / 0.8)) };
}

/** Where a seat is when the jeep stands at (x, y) facing (dx, dy). */
export function seatAt(jeep: { x: number; y: number; dx: number; dy: number }, seat: number): Point {
  const [u, v] = SEATS[seat];
  return [jeep.x + jeep.dx * u - jeep.dy * v, jeep.y + jeep.dy * u + jeep.dx * v];
}

/**
 * The way from the edge of the country to a cell, as cells from the edge, for
 * the edge cell that lies closest to `angle` (degrees, 0 east, 90 south).
 */
function edgeWay(cost: Uint8Array, to: number, angle: number, seed: number): number[] | null {
  if (to < 0 || !cost[to]) return null;
  const { dist, prev } = spread(cost, to);
  const rim = (TERRITORY_RADIUS - 1.5) ** 2;
  let best = -1;
  let bestScore = Infinity;
  for (let i = 0; i < CORE_CELLS; i++) {
    if (dist[i] === Infinity) continue;
    const [dc, dr] = cellAt(i);
    const d2 = dc * dc + dr * dr;
    if (d2 < rim) continue;
    const a = (Math.atan2(dr, dc) * 180) / Math.PI;
    let off = Math.abs(a - angle) % 360;
    if (off > 180) off = 360 - off;
    // A little leeway from the seed, so countries do not all look alike.
    const score = off + ((seed >>> (i % 13)) % 25);
    if (score < bestScore) {
      bestScore = score;
      best = i;
    }
  }
  return best < 0 ? null : wayBack(prev, dist, best);
}

/** The cells of a way as a line that heads straight wherever the land lets it. */
function straight(cost: Uint8Array, cells: number[]): Point[] {
  const open = (c: number): boolean => c > 0;
  const out: Point[] = [middle(cells[0])];
  let i = 0;
  while (i < cells.length - 1) {
    let j = i + 1;
    for (let k = Math.min(cells.length - 1, i + 20); k > i + 1; k--) {
      if (clear(cost, middle(cells[i]), middle(cells[k]), cells[i], cells[k], open)) {
        j = k;
        break;
      }
    }
    out.push(middle(cells[j]));
    i = j;
  }
  return out;
}

/** A point a little beyond an edge cell, away from the town hall, to come in from. */
function outside(edge: number): Point[] {
  const [x, y] = middle(edge);
  const d = Math.hypot(x - 0.5, y - 0.5) || 1;
  return [[x + ((x - 0.5) / d) * 2.5, y + ((y - 0.5) / d) * 2.5]];
}

function dedupe(points: Point[]): Point[] {
  return points.filter((p, i) => i === 0 || Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) > 1e-3);
}

/** How far along a line the point of it nearest to `p` lies. */
function nearestAlong(path: Point[], p: Point): number {
  let best = 0;
  let bestD = Infinity;
  let s = 0;
  for (let i = 1; i < path.length; i++) {
    const [x0, y0] = path[i - 1];
    const [x1, y1] = path[i];
    const len = Math.hypot(x1 - x0, y1 - y0);
    const t = len ? Math.max(0, Math.min(1, ((p[0] - x0) * (x1 - x0) + (p[1] - y0) * (y1 - y0)) / (len * len))) : 0;
    const d = Math.hypot(x0 + (x1 - x0) * t - p[0], y0 + (y1 - y0) * t - p[1]);
    if (d < bestD) {
      bestD = d;
      best = s + t * len;
    }
    s += len;
  }
  return best;
}

