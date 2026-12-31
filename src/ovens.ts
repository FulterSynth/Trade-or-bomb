import { isBeds } from './beds';
import { doorAlong, doorwayOf, type Footprint, type Point } from './buildings';
import { ANY_STONE, LOG, STONE, WOOD } from './items';
import { isMaterial, MATERIAL_ITEMS } from './looks';

// Ovens of a bakery. A bakery is built empty and bakes nothing until its
// player has an oven built in it («Будувати» in its window): one takes a
// cell of the bakery and is built by the builders of OVEN_STONES stones.
// One of its four sides is its working side, where a single baker stands on
// the cell in front of it; so a bakery bakes as many things at once as it
// has ovens, however many work there, and that cell stays free, as does the
// way to it from the door. In a bakery of a single cell the oven stands at
// the back, facing the door, and its baker just inside that.
//
// Kept in stores/<uid>/<hall>/v/a<anchor>: 'p', then a character for each
// cell of the bakery, row by row: '0' none, '1'-'4' one to be built facing
// north, east, south or west, '5'-'8' one built, '9'-'c' one to be taken
// apart. (What was built in working buildings before is still kept there
// for some, in texts that never start with 'p'.)
//
// A mill is fitted out the same way, with millstones: it grinds nothing until
// it has some, and one miller at a time works at each. They are of stone too,
// and are kept as ovens are.
//
// A smithy likewise, with smelters: iron and swords take one, while spears and
// bows are made without (see smithy.ts).
//
// So is a farm: with threshers, which stand and are
// worked as ovens are and are kept as they are, and with a pasture's cells
// inside its walls (see pasture.ts): 'd'-'f' a cell of pasture to be fenced
// off, one that is, and one to be cleared; 'g'-'i' the same of a feeder.
//
// And so are barracks: with bunks, of logs or stones, a bed on a cell for one soldier, where
// soldiers live and sleep instead of in homes (see army.ts). They get in and
// out over its open side; nobody works there, so bunks may share the cell
// in front of them. What each is (to be) made of follows the cells, a digit
// for each of them (see looks.ts; 0 logs of any wood).
//
// The beds of homes are kept here too, in texts of their own (see beds.ts).

/** The stones an oven is built of. */
export const OVEN_STONES = 2;
/** Bakers with work in hand per oven: one at it, and one bringing the next thing to bake. */
export const BAKERS_AN_OVEN = 2;

/** 'plan': to be built; 'down': built, to be taken apart (nobody bakes at it any more). */
export type OvenState = 'plan' | 'built' | 'down';

/** An oven: the cell of its bakery it stands on (row × width + column), its working side (0 north, 1 east, 2 south, 3 west), and how it stands. */
export interface Oven {
  k: number;
  side: number;
  state: OvenState;
  /** A bunk: the material it is, or is to be, made of (see looks.ts); none, logs of any wood. */
  material?: number;
}

/** A cell of a farm its animals are kept on: plain ground, or a feeder standing there. */
export interface Floor {
  k: number;
  feeder: boolean;
  state: OvenState;
}

/** A bakery (or what else is fitted out, by its `kind`) as these need it. */
export type Bakery = Pick<Footprint, 'dc' | 'dr' | 'w' | 'h' | 'door' | 'doorPos'> & { kind?: string };

const STATES: OvenState[] = ['plan', 'built', 'down'];
/** How many codes a cell can have, and how many of them (after 0) are ovens. */
const BASE = 19;
const OVENS = 12;
const STEP: readonly Point[] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

/** The ovens (or the beds of a home, or how a mine stands: FLOODED or DRAINED, see underground.ts) as the database keeps them, or null when the text is not that. */
export function readOvens(text: unknown): string | null {
  return typeof text === 'string' && (/^(p[0-9a-i]{1,9}[0-5]{0,9}|[fd])$/.test(text) || isBeds(text)) ? text : null;
}

/** The ovens a kept text tells of, for a bakery of `cells` cells. */
export function decodeOvens(text: string | null | undefined, cells: number): Oven[] {
  const out: Oven[] = [];
  if (!text || text[0] !== 'p') return out;
  for (let k = 0; k < cells && k + 1 < text.length; k++) {
    const v = parseInt(text[k + 1], BASE);
    const material = Number(text[1 + cells + k] ?? 0);
    if (v > 0 && v <= OVENS) out.push({ k, side: (v - 1) % 4, state: STATES[Math.floor((v - 1) / 4)], ...(material && isMaterial(material) ? { material } : {}) });
  }
  return out;
}

/** The pasture cells inside a farm of `cells` cells a kept text tells of. */
export function decodeFloors(text: string | null | undefined, cells: number): Floor[] {
  const out: Floor[] = [];
  for (let k = 0; text?.[0] === 'p' && k < cells && k + 1 < text.length; k++) {
    const v = parseInt(text[k + 1], BASE) - OVENS - 1;
    if (v >= 0) out.push({ k, feeder: v >= 3, state: STATES[v % 3] });
  }
  return out;
}

/** The text kept for the ovens of a bakery of `cells` cells (a farm's threshers, and its pasture's cells inside), null for none. */
export function encodeOvens(ovens: readonly Oven[], cells: number, floors: readonly Floor[] = []): string | null {
  if (!ovens.length && !floors.length) return null;
  const chars = new Array<string>(cells).fill('0');
  for (const o of ovens) chars[o.k] = (1 + o.side + 4 * STATES.indexOf(o.state)).toString(BASE);
  for (const f of floors) chars[f.k] = (OVENS + 1 + (f.feeder ? 3 : 0) + STATES.indexOf(f.state)).toString(BASE);
  const made = new Array<number>(cells).fill(0);
  for (const o of ovens) made[o.k] = o.material ?? 0;
  return `p${chars.join('')}${made.some((m) => m > 0) ? made.join('') : ''}`;
}

/** The text after its builders were done with what was marked on cell `k`: built (a bunk, of `material`), or cleared (a feeder cleared leaves pasture). */
export function fitted(text: string | null | undefined, cells: number, k: number, material = 0): string | null {
  const ovens = decodeOvens(text, cells).flatMap((o) => (o.k !== k || o.state === 'built' ? [o] : o.state === 'plan' ? [{ ...o, state: 'built' as const, ...(material ? { material } : {}) }] : []));
  const floors = decodeFloors(text, cells).flatMap((f) => (f.k !== k || f.state === 'built' ? [f] : f.state === 'plan' ? [{ ...f, state: 'built' as const }] : f.feeder ? [{ k, feeder: false, state: 'built' as const }] : []));
  return encodeOvens(ovens, cells, floors);
}

/** What stands in a building in the way of an oven: an oven in a bakery, millstones in a mill, a thresher in a farm, a smelter in a smithy, bunks in barracks. */
export type Fitting = 'oven' | 'millstones' | 'thresher' | 'smelter' | 'bunk';
const FITTING_OF: Record<string, Fitting | undefined> = { bakery: 'oven', mill: 'millstones', farm: 'thresher', smithy: 'smelter', barracks: 'bunk' };
/** What a kind of building is fitted out with; undefined when nothing can be built in it. */
export const fittingIn = (kind: string): Fitting | undefined => FITTING_OF[kind];
/** Whether what a kind of building is fitted out with is built of logs (OVEN_STONES of them), not of stones. */
export const fittedOfWood = (kind: string): boolean => kind === 'farm' || kind === 'barracks';
/** What an oven (or whatever a kind of building is fitted out with) takes to build, OVEN_STONES of it: a stone, a log, or for a bunk what was picked for it. */
export const fittedOf = (kind: string, material = 0): number => (kind === 'barracks' && MATERIAL_ITEMS[material]) || (fittedOfWood(kind) ? WOOD : ANY_STONE);
/** What is left of it when it is taken apart. */
export const fittedLeaves = (kind: string, material = 0): number[] => new Array<number>(OVEN_STONES).fill((kind === 'barracks' && MATERIAL_ITEMS[material]) || (fittedOfWood(kind) ? LOG : STONE));
/** Whether a kind of building makes nothing without its ovens (a bakery) or millstones (a mill). */
export const needsOven = (kind: string): kind is 'bakery' | 'mill' => kind === 'bakery' || kind === 'mill';

interface Fitted {
  kind: string;
  anchor: number;
  w: number;
  h: number;
  planned?: boolean;
}
/** The ovens of a building: those of a bakery that stands, the millstones of a mill, the threshers of a farm, the bunks of barracks, none of any other. */
export function ovensIn(b: Fitted, kept: ReadonlyMap<number, string> | null | undefined): Oven[] {
  return fittingIn(b.kind) && !b.planned ? decodeOvens(kept?.get(b.anchor), b.w * b.h) : [];
}
/** The cells of pasture inside a farm that stands (see pasture.ts). */
export function floorsIn(b: Fitted, kept: ReadonlyMap<number, string> | null | undefined): Floor[] {
  return b.kind === 'farm' && !b.planned ? decodeFloors(kept?.get(b.anchor), b.w * b.h) : [];
}

/** The ovens bread can be baked in. */
export const bakingOvens = (ovens: readonly Oven[]): Oven[] => ovens.filter((o) => o.state === 'built');

/** The cell of its bakery in front of an oven's working side, where its baker stands; -1 when that is outside. */
export function frontCell(b: Bakery, k: number, side: number): number {
  const c = (k % b.w) + STEP[side][0];
  const r = Math.floor(k / b.w) + STEP[side][1];
  return c < 0 || r < 0 || c >= b.w || r >= b.h ? -1 : r * b.w + c;
}

/** The cells of a building right inside its door: one, or two where the door is between them. */
export function entryCells(b: Bakery): number[] {
  const door = b.door ?? 2;
  const at = doorAlong(b.w, b.h, door, b.doorPos);
  const along = Number.isInteger(at) ? [at - 1, at] : [Math.floor(at)];
  return along.map((t) => (door === 0 ? t : door === 2 ? (b.h - 1) * b.w + t : door === 1 ? t * b.w + b.w - 1 : t * b.w));
}

/** Steps over the free cells of a bakery from some of them: the cell each is reached from (itself, for a first one; -1 where nobody gets). */
function reach(b: Bakery, taken: ReadonlySet<number>, from: readonly number[]): number[] {
  const back = new Array<number>(b.w * b.h).fill(-1);
  const todo = from.filter((k) => !taken.has(k));
  for (const k of todo) back[k] = k;
  for (let n = 0; n < todo.length; n++) {
    for (let side = 0; side < 4; side++) {
      const to = frontCell(b, todo[n], side);
      if (to < 0 || taken.has(to) || back[to] >= 0) continue;
      back[to] = todo[n];
      todo.push(to);
    }
  }
  return back;
}

/** Why an oven cannot stand somewhere: another is on that cell, its baker would have no room, it would stand where another's baker does, or it would shut the way from the door. */
export type OvenProblem = 'taken' | 'front' | 'baker' | 'door';

/** What is wrong with an oven on cell `k` of a bakery facing `side`, among its other ovens (those on other cells of `ovens`) and a farm's pasture (`floors`, walked over but not worked on); null when it can stand there. */
export function ovenProblem(b: Bakery, ovens: readonly Oven[], k: number, side: number, floors: readonly Floor[] = []): OvenProblem | null {
  if (ovens.some((o) => o.k === k) || floors.some((f) => f.k === k)) return 'taken';
  if (b.w * b.h === 1) return side === (b.door ?? 2) ? null : 'front';
  const front = frontCell(b, k, side);
  if (front < 0 || ovens.some((o) => o.k === front) || floors.some((f) => f.k === front)) return 'front';
  const fronts = ovens.map((o) => frontCell(b, o.k, o.side));
  if (fronts.includes(k) || (b.kind !== 'barracks' && fronts.includes(front))) return 'baker';
  const back = reach(b, new Set([k, ...ovens.map((o) => o.k)]), entryCells(b));
  return [front, ...fronts].every((f) => f < 0 || back[f] >= 0) ? null : 'door';
}

/** Whether every oven of a bakery can stand where it does (after its door was moved, say). */
export const ovensStand = (b: Bakery, ovens: readonly Oven[], floors: readonly Floor[] = []): boolean => ovens.every((o) => ovenProblem(b, ovens.filter((q) => q !== o), o.k, o.side, floors) === null);

/** The working side an oven on cell `k` can have, `side` first and then clockwise from it; -1 when none will do. */
export function sideFor(b: Bakery, ovens: readonly Oven[], k: number, side: number, floors: readonly Floor[] = []): number {
  for (let n = 0; n < 4; n++) if (ovenProblem(b, ovens, k, (side + n) % 4, floors) === null) return (side + n) % 4;
  return -1;
}

/** How many cells in from its door's wall a cell of a building is. */
function fromDoor(b: Bakery, k: number): number {
  const [c, r] = [k % b.w, Math.floor(k / b.w)];
  return [r, b.w - 1 - c, b.h - 1 - r, c][b.door ?? 2];
}

/** Where one more oven goes when nobody says where: the furthest from the door that will do, facing it if it can; null when there is no place. */
export function placeForOven(b: Bakery, ovens: readonly Oven[], floors: readonly Floor[] = []): { k: number; side: number } | null {
  const far = Array.from({ length: b.w * b.h }, (_, k) => k).sort((x, y) => fromDoor(b, y) - fromDoor(b, x));
  for (const k of far) {
    const side = sideFor(b, ovens, k, b.door ?? 2, floors);
    if (side >= 0) return { k, side };
  }
  return null;
}

/** Whether one more oven has a place in a bakery. */
export function roomForOven(b: Bakery, ovens: readonly Oven[], floors: readonly Floor[] = []): boolean {
  for (let k = 0; k < b.w * b.h; k++) if (sideFor(b, ovens, k, 0, floors) >= 0) return true;
  return false;
}

/** The ground an oven takes: x, y, width and height in cells from the north-west corner of its bakery. */
export function ovenBox(b: Bakery, k: number, side: number): [number, number, number, number] {
  const x = k % b.w;
  const y = Math.floor(k / b.w);
  const keep = 0.17;
  const size = 1 - 2 * keep;
  if (b.w * b.h > 1) {
    // A bunk is as long as its cell, up to the open side.
    const long = b.kind === 'barracks' ? 0.12 : 0;
    const [dx, dy] = STEP[side];
    return [x + keep - (dx < 0 ? long : 0), y + keep - (dy < 0 ? long : 0), size + (dx ? long : 0), size + (dy ? long : 0)];
  }
  // Alone in a single cell: against the back wall, its baker between it and the door.
  const deep = b.kind === 'barracks' ? 0.5 : 0.42;
  if (side === 0) return [keep, 1 - keep - deep, size, deep];
  if (side === 1) return [keep, keep, deep, size];
  if (side === 2) return [keep, keep, size, deep];
  return [1 - keep - deep, keep, deep, size];
}

/** The bed on a bunk's cell: x, y, width and height in cells from the north-west corner of its barracks. As long as the cell has room for, its head away from the open side. */
export function bedBox(b: Bakery, k: number, side: number): [number, number, number, number] {
  const [x, y, w, h] = ovenBox(b, k, side);
  const slim = 0.07;
  return side % 2 ? [x, y + slim, w, h - 2 * slim] : [x + slim, y, w - 2 * slim, h];
}

/** Where whoever sleeps in the n-th bed of barracks lies (their beds in the order of `ovens`, those built); null when there are not so many. */
export function bedSpot(b: Footprint, ovens: readonly Oven[], n: number): Point | null {
  const o = bakingOvens(ovens)[n];
  if (!o) return null;
  const [x, y, w, h] = bedBox(b, o.k, o.side);
  const [dx, dy] = STEP[o.side];
  // Their head on the pillow, the blanket below them to be seen.
  return [b.dc + x + w * (0.5 - 0.27 * dx), b.dr + y + h * (0.5 - 0.27 * dy)];
}

/** Where the baker of an oven stands. */
export function bakerSpot(b: Footprint, o: Pick<Oven, 'k' | 'side'>): Point {
  if (b.w * b.h === 1) return doorwayOf(b);
  const [dx, dy] = STEP[o.side];
  return [b.dc + (o.k % b.w) + 0.5 + dx * 0.72, b.dr + Math.floor(o.k / b.w) + 0.5 + dy * 0.72];
}

/** Whether cell `k` of a farm can be pasture: no thresher stands there nor is worked from there, and its workers get to it from the door. */
export function floorFits(b: Bakery, ovens: readonly Oven[], k: number): boolean {
  if (b.w * b.h > 1 ? ovens.some((o) => o.k === k || frontCell(b, o.k, o.side) === k) : ovens.length > 0) return false;
  return reach(b, new Set(ovens.map((o) => o.k)), entryCells(b))[k] >= 0;
}

/** The n-th place to stand in a bakery besides those of its bakers: on its free cells, out of the bakers' way. */
export function besideSpot(b: Footprint, ovens: readonly Oven[], n: number, floors: readonly Floor[] = []): Point {
  const back = reach(b, new Set(ovens.map((o) => o.k)), entryCells(b));
  // A farm's workers keep off its pasture while there is other room.
  const off = (k: number) => floors.some((f) => f.k === k);
  const other = back.some((from, k) => from >= 0 && !off(k));
  const spots: Point[] = [];
  for (let k = 0; k < back.length; k++) {
    if (back[k] < 0 || (other && off(k))) continue;
    const at = ovens.find((o) => frontCell(b, o.k, o.side) === k);
    const [dx, dy] = at ? STEP[at.side] : [0, 0];
    spots.push([b.dc + (k % b.w) + 0.5 + dx * 0.22, b.dr + Math.floor(k / b.w) + 0.5 + dy * 0.22]);
  }
  if (!spots.length) spots.push(doorwayOf(b));
  const [x, y] = spots[n % spots.length];
  const round = Math.floor(n / spots.length);
  return round ? [x + (((n * 37) % 7) - 3) * 0.03, y + (((n * 53) % 5) - 2) * 0.03] : [x, y];
}

/** The way through a bakery between two points in it (its door to an oven, say), round its ovens: the points to pass between them. */
export function wayInside(b: Footprint, ovens: readonly Oven[], from: Point, to: Point): Point[] {
  const cellOf = ([x, y]: Point) => Math.max(0, Math.min(b.h - 1, Math.floor(y - b.dr))) * b.w + Math.max(0, Math.min(b.w - 1, Math.floor(x - b.dc)));
  const [start, end] = [cellOf(from), cellOf(to)];
  if (start === end) return [];
  // From where they are going back to where they are; those standing where an oven has just gone up get out all the same.
  const taken = new Set(ovens.map((o) => o.k));
  taken.delete(start);
  taken.delete(end);
  const back = reach(b, taken, [end]);
  if (back[start] < 0) return [];
  const out: Point[] = [];
  for (let k = back[start]; k !== end; k = back[k]) out.push([b.dc + (k % b.w) + 0.5, b.dr + Math.floor(k / b.w) + 0.5]);
  return out;
}
