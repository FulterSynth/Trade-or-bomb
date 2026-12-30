import { doorAlong, type Point } from './buildings';
import { cellAt, cellIndex, underHall } from './routes';
import { type Floor, floorFits, floorsIn, ovensIn } from './ovens';
import { type PastureParts, PASTURES_MOST, penKey } from './animals';
import { hash, unit } from './trees';
import {
  type Building,
  type CellRect,
  FEEDER,
  FEEDER_PLAN,
  farmOf,
  type FieldTies,
  isFree,
  isPasture,
  type Layout,
  layoutOf,
  PASTURE,
  PASTURE_PLAN,
  rectCells,
  zoneable,
  zoneIndex,
  type ZoneGrid,
} from './zones';

// A farm's pasture: ground its animals (animals.ts) are kept on. It is a
// part of the farm its player has built («Будувати» in its window), cell by
// cell, inside the farm's walls, outside them, or both at once. Outside it
// is fenced off and has one gate, which its herders go in and out by;
// without a part outside they go through the farm's own door. Where a cell
// inside and a cell outside are side by side there is a gap in the wall
// between them, so the two are one pasture. On any of its cells a feeder can
// be built: it holds what the animals eat, as much as a warehouse's cell
// holds, and they come to it. The cells outside are kept among the zones
// (PASTURE and after, tied to the farm as its fields are), those inside with
// what else the farm is fitted out with (ovens.ts, Floor).
//
// A farm can have several pastures, each with its own gate, feeders and kind
// of animals: ground marked where it touches none of them is a new one
// (PastureParts says which each cell is of). Where two meet there is a fence.

/** Logs a cell of pasture is fenced with, and a feeder built of: one each. */
export const PASTURE_LOGS = 1;
/** Cells a pasture can have outside its farm's walls. */
export const PASTURE_MOST = 24;

/** One of the cells of a pasture. */
export interface PastureCell {
  /** The cell, and where it is from the hall's centre cell. */
  i: number;
  dc: number;
  dr: number;
  /** Within the farm's walls: its cell there; -1 outside. */
  k: number;
  /** Whether a feeder stands on it. */
  feeder: boolean;
  /** Which of the farm's pastures it is of (0: the first). */
  n: number;
}

/** A gate in the fence: the cell it leads into (by its place among the pasture's cells) and the side it is on (0 north, 1 east, 2 south, 3 west). */
export interface Gate {
  at: number;
  side: number;
}

export interface Pasture {
  farm: number;
  /** What its animals are kept under (see penKey), and which of the farm's pastures it is. */
  key: number;
  n: number;
  /** The cells animals get to: all of one piece. */
  cells: PastureCell[];
  /** For each of them, the places of those beside it to the north, east, south and west (-1: none). */
  beside: number[][];
  gate: Gate | null;
  /** Cells fenced off that are cut off from the rest: empty till they are joined. */
  apart: PastureCell[];
}

const STEPS: readonly Point[] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

/** The cells of a farm's pastures there are or are to be, inside and out: each with whether it is still to be fenced. */
export function markedPasture(zones: ZoneGrid | null, layout: Layout, farm: Building, ties: FieldTies | null | undefined, kept: ReadonlyMap<number, string> | null | undefined, parts?: PastureParts | null): (PastureCell & { planned: boolean })[] {
  const out: (PastureCell & { planned: boolean })[] = [];
  if (farm.kind !== 'farm' || farm.planned || !zones) return out;
  for (const f of floorsIn(farm, kept)) {
    const i = farm.cells[f.k];
    const [dc, dr] = cellAt(i);
    out.push({ i, dc, dr, k: f.k, feeder: f.feeder && f.state !== 'plan', n: parts?.get(i) ?? 0, planned: !f.feeder && f.state === 'plan' });
  }
  const me = layout.at[farm.anchor];
  for (let i = 0; i < zones.length; i++) {
    if (!isPasture(zones[i]) || farmOf(layout, i, ties) !== me) continue;
    const [dc, dr] = cellAt(i);
    out.push({ i, dc, dr, k: -1, feeder: zones[i] === FEEDER, n: parts?.get(i) ?? 0, planned: zones[i] === PASTURE_PLAN });
  }
  return out;
}

/** Those of `cells` that hang together with the one at `from`, by their places, the nearest first; only by way of those that `may` be. */
function joined(cells: readonly { dc: number; dr: number }[], from: number, may: (n: number) => boolean = () => true): Set<number> {
  const at = new Map(cells.map((c, n) => [cellIndex(c.dc, c.dr), n]));
  const got = new Set(may(from) ? [from] : []);
  const todo = [...got];
  for (const n of todo) {
    for (const [x, y] of STEPS) {
      const to = at.get(cellIndex(cells[n].dc + x, cells[n].dr + y));
      if (to === undefined || got.has(to) || !may(to)) continue;
      got.add(to);
      todo.push(to);
    }
  }
  return got;
}

/** Whether cells are all of one piece. */
export const inOnePiece = (cells: readonly { dc: number; dr: number }[]) => !cells.length || joined(cells, 0).size === cells.length;

/** Which of the farm's pastures these cells are of, in order. */
export const partsIn = (cells: readonly { n: number }[]) => [...new Set(cells.map((c) => c.n))].sort((a, b) => a - b);

/**
 * The pastures of a farm as they stand, the first of them first. `open` says
 * whether people can stand on a cell outside them, by the land (a gate
 * leads onto one that is).
 */
export function pasturesOf(
  zones: ZoneGrid | null,
  layout: Layout,
  farm: Building,
  ties: FieldTies | null | undefined,
  kept: ReadonlyMap<number, string> | null | undefined,
  parts?: PastureParts | null,
  open: (dc: number, dr: number) => boolean = () => true,
): Pasture[] {
  const cells = markedPasture(zones, layout, farm, ties, kept, parts).filter((c) => !c.planned);
  return partsIn(cells).map((n) => pastureFrom(cells.filter((c) => c.n === n), n, zones, layout, farm, open));
}

function pastureFrom(all: readonly PastureCell[], part: number, zones: ZoneGrid | null, layout: Layout, farm: Building, open: (dc: number, dr: number) => boolean): Pasture {
  // The biggest piece is the pasture (they are built one after another, and may not have met yet).
  let main = new Set<number>();
  const seen = new Set<number>();
  for (let n = 0; n < all.length; n++) {
    if (seen.has(n)) continue;
    const piece = joined(all, n);
    for (const m of piece) seen.add(m);
    if (piece.size > main.size) main = piece;
  }
  const cells = all.filter((_, n) => main.has(n));
  const at = new Map(cells.map((c, n) => [c.i, n]));
  const beside = cells.map((c) => STEPS.map(([x, y]) => at.get(cellIndex(c.dc + x, c.dr + y)) ?? -1));
  return { farm: farm.anchor, key: penKey(farm.anchor, part), n: part, cells, beside, gate: gateOf(cells, zones, layout, farm, open), apart: all.filter((_, n) => !main.has(n)) };
}

/** Where a pasture's gate is: on the outer side of one of its cells outside, onto road if there is any by it, else nearest the farm's door; null without a part outside (or with no way out of it). */
function gateOf(cells: readonly PastureCell[], zones: ZoneGrid | null, layout: Layout, farm: Building, open: (dc: number, dr: number) => boolean): Gate | null {
  const [fx, fy] = doorPoint(farm);
  let best: Gate | null = null;
  let bestD = Infinity;
  cells.forEach((c, at) => {
    if (c.k >= 0) return;
    STEPS.forEach(([x, y], side) => {
      const [dc, dr] = [c.dc + x, c.dr + y];
      const i = cellIndex(dc, dr);
      if (i < 0 || underHall(dc, dr) || layout.at[i] >= 0 || (zones && isPasture(zones[i])) || !open(dc, dr)) return;
      const road = zones && (zones[i] === 3 || zones[i] === 4) ? 0 : 6;
      // A feeder's cell is a poor way in.
      const d = Math.hypot(c.dc + 0.5 + x / 2 - fx, c.dr + 0.5 + y / 2 - fy) + road + (c.feeder ? 3 : 0);
      if (d < bestD - 1e-9) {
        bestD = d;
        best = { at, side };
      }
    });
  });
  return best;
}

/** The middle of a farm's door in its wall. */
function doorPoint(b: Building): Point {
  const door = b.door ?? 2;
  const t = doorAlong(b.w, b.h, door, b.doorPos);
  return door === 0 ? [b.dc + t, b.dr] : door === 2 ? [b.dc + t, b.dr + b.h] : door === 1 ? [b.dc + b.w, b.dr + t] : [b.dc, b.dr + t];
}

export const middleOf = (c: { dc: number; dr: number }): Point => [c.dc + 0.5, c.dr + 0.5];
/** The middle of a gate, `out` cells outside the fence. */
export function gatePoint(p: Pasture, out = 0): Point {
  const [x, y] = middleOf(p.cells[p.gate!.at]);
  const [sx, sy] = STEPS[p.gate!.side];
  return [x + sx * (0.5 + out), y + sy * (0.5 + out)];
}

export const feedersOf = (p: Pasture) => p.cells.filter((c) => c.feeder).length;

/** The places of the cells passed from one cell of a pasture to another, both among them: round its feeders where there is a way. */
export function wayAcross(p: Pasture, from: number, to: number): number[] {
  return across(p, from, to, true) ?? across(p, from, to, false) ?? [from, to];
}

function across(p: Pasture, from: number, to: number, round: boolean): number[] | null {
  const back = new Map([[to, to]]);
  const todo = [to];
  for (let n = 0; n < todo.length && !back.has(from); n++) {
    for (const k of p.beside[todo[n]]) {
      if (k < 0 || back.has(k) || (round && k !== from && p.cells[k].feeder)) continue;
      back.set(k, todo[n]);
      todo.push(k);
    }
  }
  if (!back.has(from)) return null;
  const out = [from];
  while (out[out.length - 1] !== to) out.push(back.get(out[out.length - 1])!);
  return out;
}

/** Where someone or an animal stands at a feeder's cell to reach what is in it: at its edge towards the cell they come from. */
export function besideFeeder(p: Pasture, feeder: number, from: number, shift = 0): Point {
  const way = wayAcross(p, from, feeder);
  const near = way[way.length - 2];
  const [x, y] = middleOf(p.cells[feeder]);
  if (near === undefined) return [x + shift, y + 0.42];
  const [nx, ny] = middleOf(p.cells[near]);
  const [dx, dy] = [nx - x, ny - y];
  return [x + dx * 0.56 - dy * shift, y + dy * 0.56 + dx * shift];
}

// ---- Its animals ----

/** Seconds an animal keeps to one place before it goes on to the next. */
const LEG = 22;
/** The share of that it is on its way at the most, and how fast it goes (cells a second). */
const GO = 0.6;
/** Every so many places it comes to a feeder. */
const MEAL = 3;

export interface Grazing {
  x: number;
  y: number;
  /** Which way it looks (radians). */
  turn: number;
  /** Whether it keeps to its side of the openings in the farm's wall: it is not on its way through one. */
  stays: boolean;
}

/**
 * Where the k-th animal of a pasture is at a moment (seconds), from the
 * hall's centre cell's corner: it goes from one place near its own cell to
 * another, now and then to a feeder to eat, and at night (`rest`: 0 by day
 * to 1 asleep) it lies in its own place. The same in every browser.
 */
export function graze(p: Pasture, k: number, seconds: number, rest: number): Grazing {
  const plain = p.cells.flatMap((c, n) => (c.feeder ? [] : [n]));
  const pens = plain.length ? plain : p.cells.map((_, n) => n);
  const home = pens[(k * 7 + Math.floor(k / pens.length)) % pens.length];
  const feeders = p.cells.flatMap((c, n) => (c.feeder ? [n] : []));
  const own = hash(p.key, k, 77);
  // Three to a cell, each in a corner of its own.
  const seat = (n: number, h: number): Point => {
    const [x, y] = middleOf(p.cells[n]);
    const a = unit(h) * Math.PI * 2;
    const r = 0.06 + 0.12 * unit(hash(h, 5, 9));
    return [x + Math.cos(a) * r, y + Math.sin(a) * r];
  };
  // At night side by side across their cell, one a little ahead of another, looking either way.
  const lie = unit(hash(p.key, home, 5)) * Math.PI * 2;
  const row = (((Math.floor(k / pens.length) + 1) % 3) - 1) * 0.23;
  const ahead = (unit(hash(own, 3, 11)) - 0.5) * 0.16;
  const [hx, hy] = middleOf(p.cells[home]);
  const bed: Point = [hx - Math.sin(lie) * row + Math.cos(lie) * ahead, hy + Math.cos(lie) * row + Math.sin(lie) * ahead];
  const asleep = lie + (unit(hash(own, 4, 11)) - 0.5) * 0.5 + (hash(own, 6, 11) & 1 ? Math.PI : 0);
  const spot = (leg: number): { n: number; at: Point; eats: boolean } => {
    const h = hash(own, leg, 31);
    if (feeders.length && (leg + k) % MEAL === 0) {
      const f = feeders[h % feeders.length];
      // Not through an opening in the wall, half of it on either side.
      const from = wayAcross(p, home, f).at(-2) ?? home;
      if (f !== home && p.cells[from].k >= 0 === p.cells[f].k >= 0) return { n: f, at: besideFeeder(p, f, home, (unit(hash(h, 2, 3)) - 0.5) * 0.7), eats: true };
    }
    // Its own cell, or one or two steps from it.
    let n = home;
    for (let s = h % 3; s > 0; s--) {
      const to = p.beside[n][(h >>> (4 * s)) & 3];
      if (to >= 0 && !p.cells[to].feeder) n = to;
    }
    return { n, at: seat(n, hash(h, 7, 1)), eats: false };
  };
  const t = (seconds + unit(own) * LEG) / LEG;
  const leg = Math.floor(t);
  const [a, b] = [spot(leg), spot(leg + 1)];
  // By way of the cells between, through their middles.
  const cells = wayAcross(p, a.n, b.n);
  const path: Point[] = [a.at];
  // Eating it stands before a feeder, not on it: from there it goes straight on.
  cells.forEach((n, m) => {
    if ((m === 0 || m === cells.length - 1) && (cells.length === 1 || p.cells[n].feeder || m > 0)) return;
    path.push(middleOf(p.cells[n]));
  });
  path.push(b.at);
  let len = 0;
  for (let m = 1; m < path.length; m++) len += Math.hypot(path[m][0] - path[m - 1][0], path[m][1] - path[m - 1][1]);
  const s = Math.min(1, (t - leg) / GO);
  let left = s * s * (3 - 2 * s) * len;
  let [x, y] = path[path.length - 1];
  let turn = unit(hash(own, leg, 3)) * Math.PI * 2;
  for (let m = 1; m < path.length; m++) {
    const [dx, dy] = [path[m][0] - path[m - 1][0], path[m][1] - path[m - 1][1]];
    const d = Math.hypot(dx, dy);
    if (d > 1e-6) turn = Math.atan2(dy, dx);
    if (left <= d) {
      const f = d > 1e-6 ? left / d : 1;
      [x, y] = [path[m - 1][0] + dx * f, path[m - 1][1] + dy * f];
      break;
    }
    left -= d;
  }
  if (s >= 1 && b.eats) {
    const [fx, fy] = middleOf(p.cells[b.n]);
    turn = Math.atan2(fy - y, fx - x);
  }
  // Lying down for the night, and getting up in the morning.
  if (rest > 0) {
    const g = rest * rest * (3 - 2 * rest);
    [x, y] = [x + (bed[0] - x) * g, y + (bed[1] - y) * g];
    if (rest >= 1) turn = asleep;
  }
  return { x, y, turn, stays: s >= 1 || rest >= 1 || cells.every((n) => p.cells[n].k >= 0 === p.cells[b.n].k >= 0) };
}

// ---- Marking it ----

/** Why a cell of pasture cannot be had or be cleared. */
export type PastureProblem = 'apart' | 'way' | 'split' | 'unbuilt' | 'feeder' | 'room' | 'many';

/** What a drag over a farm and the land round it makes of its pasture: the zones and what is kept of the farm's inside after it. */
export interface PastureEdit {
  zones: ZoneGrid;
  floors: Floor[];
  /** Cells outside now to be pulled down, and those that were and are kept after all. */
  doom: number[];
  keep: number[];
  /** Of which pasture each new cell is (null: of the first, where it was of another before). */
  parts: Map<number, number | null>;
  /** The new pasture it makes (0: the first), or null. */
  fresh: number | null;
  /** How many cells changed. */
  n: number;
  /** Why some could not (the first of them). */
  problem: PastureProblem | null;
}

/** A pasture and the marks on it, as the player's tools take them. */
export interface PastureGround {
  zones: ZoneGrid;
  hall: { col: number; row: number };
  farm: Building;
  ties: FieldTies | null | undefined;
  kept: ReadonlyMap<number, string> | null | undefined;
  parts?: PastureParts | null;
  /** Whether a cell outside is marked to be pulled down. */
  doomed: (i: number) => boolean;
}

/**
 * More pasture for a farm: the open flat cells of `rect` that can be, inside
 * it and outside, but those in `closed` (in front of doors). Where they touch
 * a pasture of the farm they make that one bigger (of several, the one
 * nearest to where the drag began); where they touch none they are a new one.
 * Either way only those that hang together. What was to be cleared there stays.
 */
export function markPasture(g: PastureGround, rect: CellRect, code: (col: number, row: number) => number, closed: ReadonlySet<number>): PastureEdit {
  const { hall, farm } = g;
  const over = rectCells(hall, rect);
  const within = new Set(over.map((c) => c.i));
  const ovens = ovensIn(farm, g.kept);
  const has = markedPasture(g.zones, layoutOf(g.zones), farm, g.ties, g.kept, g.parts);
  const taken = new Set(has.map((c) => c.i));
  const zones = g.zones.slice();
  let n = 0;
  const floors = floorsIn(farm, g.kept).map((f) => {
    if (f.state !== 'down' || !within.has(farm.cells[f.k])) return f;
    n++;
    return { ...f, state: 'built' as const };
  });
  const keep = [...within].filter((i) => taken.has(i) && isPasture(zones[i]) && g.doomed(i));
  n += keep.length;
  const edit: PastureEdit = { zones, floors, doom: [], keep, parts: new Map(), fresh: null, n, problem: null };

  const free: { i: number; dc: number; dr: number; k: number }[] = [];
  for (const { i, col, row } of over) {
    if (taken.has(i)) continue;
    const [dc, dr] = cellAt(i);
    const k = farm.cells.indexOf(i);
    if (k >= 0) {
      if (floorFits(farm, ovens, k)) free.push({ i, dc, dr, k });
      else edit.problem = 'way';
    } else if (isFree(zones[i]) && zoneable(hall, col, row, code) && !closed.has(i)) free.push({ i, dc, dr, k });
  }
  if (!free.length) return edit;

  // Nearest to where the drag began.
  const begun = cellAt(zoneIndex(hall, rect.col0, rect.row0));
  const off = (c: { dc: number; dr: number }) => Math.abs(c.dc - begun[0]) + Math.abs(c.dr - begun[1]);
  const nearest = <T extends { dc: number; dr: number }>(list: readonly T[]): T => list.reduce((a, b) => (off(b) < off(a) ? b : a));
  const touched = has.filter((c) => within.has(c.i) || free.some((f) => Math.abs(f.dc - c.dc) + Math.abs(f.dr - c.dr) === 1));
  let part: number;
  if (touched.length) part = nearest(touched).n;
  else {
    const used = partsIn(has);
    part = Array.from({ length: PASTURES_MOST }, (_, k) => k).find((k) => !used.includes(k)) ?? -1;
    if (part < 0) return { ...edit, problem: 'many' };
    edit.fresh = part;
  }
  const mine = has.filter((c) => c.n === part);
  const all: { i: number; dc: number; dr: number; k: number }[] = [...mine, ...free];
  let room = PASTURE_MOST - mine.filter((c) => c.k < 0).length;
  // Those nearest first, as far as there may be more; beyond ground there is no room for, none.
  const got = joined(all, mine.length ? 0 : all.indexOf(nearest(free)), (to) => to < mine.length || all[to].k >= 0 || room-- > 0);
  for (const at of got) {
    if (at < mine.length) continue;
    const { i, k } = all[at];
    if (k < 0) zones[i] = PASTURE_PLAN;
    else floors.push({ k, feeder: false, state: 'plan' });
    if (part || g.parts?.has(i)) edit.parts.set(i, part || null);
    edit.n++;
  }
  if (!edit.problem && free.some((f, at) => f.k >= 0 && !got.has(mine.length + at))) edit.problem = 'apart';
  return edit;
}

/** Less pasture: what was only planned goes at once, the rest is to be pulled down. One with a feeder on it waits till that is gone, and what stays must be of one piece. */
export function clearPasture(g: PastureGround, rect: CellRect): PastureEdit {
  const { hall, farm } = g;
  const over = new Set(rectCells(hall, rect).map((c) => c.i));
  const zones = g.zones.slice();
  const layout = layoutOf(g.zones);
  const floors = floorsIn(farm, g.kept);
  const none: PastureEdit = { zones: g.zones, floors, doom: [], keep: [], parts: new Map(), fresh: null, n: 0, problem: null };
  const cells = markedPasture(g.zones, layout, farm, g.ties, g.kept, g.parts);
  const feeders = new Set([...cells.filter((c) => c.feeder || g.zones[c.i] === FEEDER_PLAN).map((c) => c.i), ...floors.filter((f) => f.feeder).map((f) => farm.cells[f.k])]);
  const off = cells.filter((c) => over.has(c.i) && !(c.k < 0 && g.doomed(c.i)));
  const going = off.filter((c) => !feeders.has(c.i));
  if (!going.length) return { ...none, problem: off.length ? 'feeder' : null };
  const gone = new Set(going.map((c) => c.i));
  // Those already to be cleared count as gone too.
  for (const c of cells) if (c.k < 0 ? g.doomed(c.i) && !feeders.has(c.i) : floors.some((f) => f.k === c.k && !f.feeder && f.state === 'down')) gone.add(c.i);
  if (!standsWithout(cells, gone)) return { ...none, problem: 'split' };
  const doom: number[] = [];
  for (const c of going) {
    if (c.k >= 0) continue;
    if (c.planned) zones[c.i] = 0;
    else doom.push(c.i);
  }
  const inside = new Map(going.filter((c) => c.k >= 0).map((c) => [c.k, c.planned]));
  return { zones, floors: floors.flatMap((f) => (!inside.has(f.k) ? [f] : inside.get(f.k) ? [] : [{ ...f, state: 'down' as const }])), doom, keep: [], parts: new Map(), fresh: null, n: going.length, problem: off.length > going.length ? 'feeder' : null };
}

/** Feeders on the cells of a pasture within `rect`, or (`erase`) those there called off or to be taken down. One cell is always left for the animals. */
export function markFeeders(g: PastureGround, rect: CellRect, erase: boolean): PastureEdit {
  const { hall, farm } = g;
  const over = new Set(rectCells(hall, rect).map((c) => c.i));
  const zones = g.zones.slice();
  const layout = layoutOf(g.zones);
  const cells = markedPasture(g.zones, layout, farm, g.ties, g.kept, g.parts);
  let floors = floorsIn(farm, g.kept);
  const [doom, keep]: number[][] = [[], []];
  let n = 0;
  let problem: PastureProblem | null = null;
  const hasFeeder = (c: PastureCell) => c.feeder || zones[c.i] === FEEDER_PLAN || floors.some((f) => f.k === c.k && f.feeder);
  const bare = new Map(partsIn(cells).map((part) => [part, cells.filter((c) => c.n === part && !c.planned && !hasFeeder(c)).length]));
  for (const c of cells) {
    if (!over.has(c.i)) continue;
    const floor = floors.find((f) => f.k === c.k);
    const set = (next: Floor) => (floors = floors.map((f) => (f.k === c.k ? next : f)));
    if (erase) {
      if (!hasFeeder(c)) continue;
      if (floor) set({ k: floor.k, feeder: floor.state !== 'plan', state: floor.state === 'plan' ? 'built' : 'down' });
      else if (zones[c.i] === FEEDER_PLAN) zones[c.i] = PASTURE;
      else doom.push(c.i);
      n++;
      continue;
    }
    if (hasFeeder(c)) {
      // One to be taken down stays after all.
      if (floor?.state === 'down') set({ ...floor, state: 'built' }), n++;
      else if (!floor && g.doomed(c.i)) keep.push(c.i), n++;
      continue;
    }
    if (c.planned || (floor ? floor.state === 'down' : g.doomed(c.i))) {
      problem ??= 'unbuilt';
      continue;
    }
    if (bare.get(c.n)! <= 1) {
      problem ??= 'room';
      continue;
    }
    if (floor) set({ k: floor.k, feeder: true, state: 'plan' });
    else zones[c.i] = FEEDER_PLAN;
    bare.set(c.n, bare.get(c.n)! - 1);
    n++;
  }
  return { zones, floors, doom, keep, parts: new Map(), fresh: null, n, problem };
}

/** Whether what is left of each of a farm's pastures without the cells `gone` is still of one piece. */
export const standsWithout = (cells: readonly PastureCell[], gone: ReadonlySet<number>) => partsIn(cells).every((n) => inOnePiece(cells.filter((c) => c.n === n && !gone.has(c.i))));

/** What a cell of pasture outside turns into when what is marked there is done, or (`off`) taken back or down. */
export const pastureNext = (kind: number, off: boolean) => (off ? (kind === FEEDER || kind === FEEDER_PLAN ? PASTURE : 0) : kind === FEEDER_PLAN ? FEEDER : PASTURE);

export type { Floor };
