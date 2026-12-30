import { decodeItems, type Items } from './items';

// What the owner's browser shows of its country right now, stored about
// once a second while its player is in the game (live/<uid>/<hall key>):
// where each of its people is and what they do, how far the work under way
// is, and what lies where. Everyone else's browser draws the country from
// it, a moment behind, moving people smoothly from one to the next, so that
// they see what the owner sees and not a copy of their own that may go its
// own way (see Town.view). While the owner is away the browser of whoever
// looks at the country runs it and stores the frames instead (see leads in
// game.ts), carrying on from the last one: everyone where they stood.

/** How often the owner's browser stores what it shows (milliseconds). */
export const LIVE_EVERY = 1000;
/** How far behind the owner other browsers draw (milliseconds): a frame or so, and the time it takes to get there. */
export const LIVE_DELAY = 2000;
/** A frame older than this (milliseconds, by the server's time) means the owner is gone. */
export const LIVE_STALE = 6000;
/** Someone is to go on with a country whose frames stopped: its people are shown where they were last for this long (milliseconds). */
export const LIVE_HOLD = 60_000;
/** Drawing drifts back to LIVE_DELAY behind by going up to this much faster or slower, instead of leaping there; this far off (milliseconds) it leaps. */
const DRIFT = 0.25;
const LEAP = 8000;
/** The longest frame the rules let be stored (characters). */
export const LIVE_CHARS = 120_000;
/** Positions are kept to this many parts of a cell. */
const SCALE = 32;

/** One of the people as the owner's browser shows them. */
export interface LivePerson {
  id: number;
  x: number;
  y: number;
  job: number;
  load: number;
  work: boolean;
  /** How far inside a building (0–1). */
  inside: number;
  /** The animal with them, how much more it carries, and the wild one they lead (see animals.ts); left out for none. */
  beast?: number;
  more?: number;
  lead?: number;
  /** Where they work and live (a building's north-west cell, or -1 and the like, see Person in people.ts) and the pen their animal is of: for whoever runs the country next. */
  farm?: number;
  home?: number;
  pen?: number;
  /** The wild one they are after, running (see Prey in people.ts). */
  prey?: { x: number; y: number; turn: number; species: number; sx: number; sy: number; k?: number; health?: number } | null;
  /** The one of a pasture they slaughter (see Victim in people.ts). */
  victim?: { pen: number; x: number; y: number; health?: number } | null;
}

/** What the owner's browser showed at a moment. */
export interface LiveFrame {
  /** When (server milliseconds). */
  t: number;
  people: LivePerson[];
  /** Homes to build: north-west cell, size, how far along (0–1). */
  homes: [number, number, number, number][];
  /** Other work under way inside the territory, by cell: how far along. */
  progress: [number, number][];
  /** Road being laid past the border, by cell of the map: how far along. */
  ways: [number, number][];
  /** Trees being felled, by cell of the map: how far along, and the trees there. */
  felling: [number, number, number][];
  /** Boulders being mined, by cell of the map: how far along, and the boulders there. */
  mining: [number, number, number][];
  /** What lies on each cell, in the database's form (see items.ts), and as things. */
  itemsText: string;
  items: Items | null;
}

const q = (v: number) => Math.round(v * SCALE);
const share = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 1000);

/** A frame in the database's form. */
export function encodeLive(frame: Omit<LiveFrame, 'items'>): string {
  const p: number[] = [];
  for (const w of frame.people) p.push(w.id, q(w.x), q(w.y), w.job, w.load, (w.work ? 1 : 0) + 2 * Math.round(Math.min(1, Math.max(0, w.inside)) * 8));
  const b = frame.people.filter((w) => w.beast || w.lead).flatMap((w) => [w.id, w.beast ?? 0, w.more ?? 0, w.lead ?? 0]);
  const y = frame.people.flatMap((w) => (w.prey ? [w.id, w.prey.species, q(w.prey.x), q(w.prey.y), Math.round(w.prey.turn * 32), w.prey.sx, w.prey.sy] : []));
  const which = frame.people.flatMap((w) => (w.prey?.k === undefined ? [] : [w.id, w.prey.k]));
  const hurt = frame.people.flatMap((w) => (w.prey?.health === undefined ? [] : [w.id, Math.round(w.prey.health)]));
  const v = frame.people.flatMap((w) => (w.victim ? [w.id, w.victim.pen, q(w.victim.x), q(w.victim.y), w.victim.health === undefined ? -1 : Math.round(w.victim.health)] : []));
  return JSON.stringify({
    t: Math.round(frame.t),
    p,
    // Those with animals (pages from before there were any pass over it).
    ...(b.length ? { b } : {}),
    ...(y.length ? { y } : {}),
    // Where each works and lives, and the pen of their animal, in the same order as the people.
    ...(frame.people.some((w) => w.farm !== undefined) ? { o: frame.people.flatMap((w) => [w.farm ?? -1, w.home ?? -1, w.pen ?? -1]) } : {}),
    // Which of its herd each of these is.
    ...(which.length ? { k: which } : {}),
    // How many hit points those being killed have left.
    ...(hurt.length ? { u: hurt } : {}),
    // Those slaughtered on pastures: by whom, which pasture, where, and the hit points left (-1: not struck yet).
    ...(v.length ? { v } : {}),
    h: frame.homes.flatMap(([a, w, h, s]) => [a, w, h, share(s)]),
    g: frame.progress.flatMap(([c, s]) => [c, share(s)]),
    w: frame.ways.flatMap(([c, s]) => [c, share(s)]),
    f: frame.felling.flatMap(([c, s, n]) => [c, share(s), n]),
    m: frame.mining.flatMap(([c, s, n]) => [c, share(s), n]),
    i: frame.itemsText,
  });
}

const ints = (v: unknown, each: number): number[] | null =>
  Array.isArray(v) && v.length % each === 0 && v.every((n) => typeof n === 'number' && Number.isFinite(n)) ? (v as number[]) : null;

function groups<T>(v: number[], each: number, make: (at: number) => T): T[] {
  const out: T[] = [];
  for (let k = 0; k < v.length; k += each) out.push(make(k));
  return out;
}

/** A frame as stored; null for anything else. */
export function decodeLive(text: unknown): LiveFrame | null {
  if (typeof text !== 'string' || text.length > LIVE_CHARS) return null;
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(text) as Record<string, unknown>;
  } catch {
    return null;
  }
  if (!raw || typeof raw !== 'object' || typeof raw.t !== 'number') return null;
  const p = ints(raw.p, 6);
  const h = ints(raw.h ?? [], 4);
  const g = ints(raw.g ?? [], 2);
  const w = ints(raw.w ?? [], 2);
  const f = ints(raw.f ?? [], 3);
  const m = ints(raw.m ?? [], 3);
  if (!p || !h || !g || !w || !f || !m) return null;
  const herders = new Map(groups(ints(raw.b ?? [], 4) ?? [], 4, (k) => k / 4).map((k) => [(raw.b as number[])[k * 4], (raw.b as number[]).slice(k * 4 + 1, k * 4 + 4)]));
  const y = ints(raw.y ?? [], 7) ?? [];
  const nth = ints(raw.k ?? [], 2) ?? [];
  const which = new Map(groups(nth, 2, (k) => [nth[k], nth[k + 1]] as const));
  const u = ints(raw.u ?? [], 2) ?? [];
  const left = new Map(groups(u, 2, (k) => [u[k], u[k + 1]] as const));
  const prey = new Map(groups(y, 7, (k) => [y[k], { species: y[k + 1], x: y[k + 2] / SCALE, y: y[k + 3] / SCALE, turn: y[k + 4] / 32, sx: y[k + 5], sy: y[k + 6], ...(which.has(y[k]) ? { k: which.get(y[k])! } : {}), ...(left.has(y[k]) ? { health: left.get(y[k])! } : {}) }] as const));
  const v = ints(raw.v ?? [], 5) ?? [];
  const victims = new Map(groups(v, 5, (k) => [v[k], { pen: v[k + 1], x: v[k + 2] / SCALE, y: v[k + 3] / SCALE, ...(v[k + 4] < 0 ? {} : { health: v[k + 4] }) }] as const));
  const o = ints(raw.o ?? [], 3) ?? [];
  const placed = o.length === p.length / 2;
  const itemsText = typeof raw.i === 'string' ? raw.i : '';
  return {
    t: raw.t,
    people: groups(p, 6, (k) => ({
      id: p[k],
      x: p[k + 1] / SCALE,
      y: p[k + 2] / SCALE,
      job: p[k + 3],
      load: p[k + 4],
      work: (p[k + 5] & 1) === 1,
      inside: (p[k + 5] >> 1) / 8,
      ...(placed ? { farm: o[k / 2], home: o[k / 2 + 1], pen: o[k / 2 + 2] } : {}),
      ...(herders.has(p[k]) ? { beast: herders.get(p[k])![0], more: herders.get(p[k])![1], lead: herders.get(p[k])![2] } : {}),
      ...(prey.has(p[k]) ? { prey: prey.get(p[k]) } : {}),
      ...(victims.has(p[k]) ? { victim: victims.get(p[k]) } : {}),
    })),
    homes: groups(h, 4, (k) => [h[k], h[k + 1], h[k + 2], h[k + 3] / 1000] as [number, number, number, number]),
    progress: groups(g, 2, (k) => [g[k], g[k + 1] / 1000] as [number, number]),
    ways: groups(w, 2, (k) => [w[k], w[k + 1] / 1000] as [number, number]),
    felling: groups(f, 3, (k) => [f[k], f[k + 1] / 1000, f[k + 2]] as [number, number, number]),
    mining: groups(m, 3, (k) => [m[k], m[k + 1] / 1000, m[k + 2]] as [number, number, number]),
    itemsText,
    items: itemsText ? decodeItems(itemsText) : null,
  };
}

/**
 * The two frames to draw between at `at` (server milliseconds) and how far
 * from the first to the second (0–1): the latest at or before `at` and the
 * one after it; just the earliest or the latest when `at` is outside them.
 */
export function framesAt(frames: readonly LiveFrame[], at: number): { a: LiveFrame; b: LiveFrame; s: number } | null {
  if (!frames.length) return null;
  let a = frames[0];
  if (at <= a.t) return { a, b: a, s: 0 };
  for (let k = 1; k < frames.length; k++) {
    const b = frames[k];
    if (b.t > at) return { a, b, s: b.t > a.t ? (at - a.t) / (b.t - a.t) : 1 };
    a = b;
  }
  return { a, b: a, s: 0 };
}

/**
 * The moment (server milliseconds) to draw at `now`, LIVE_DELAY behind or so:
 * it was `at` when it was `before`, and the latest frame is of `last`. It never
 * runs past that frame, and when frames come late, or the clock is put right,
 * it drifts back into place.
 */
export function playAt(at: number | null, before: number, now: number, last: number): number {
  const target = now - LIVE_DELAY;
  const gone = now - before;
  if (at === null || gone < 0 || gone > 2000 || Math.abs(target - at) > LEAP) return Math.min(last, target);
  return Math.max(at, Math.min(last, at + gone * (1 + Math.max(-DRIFT, Math.min(DRIFT, (target - at - gone) / 4000)))));
}
