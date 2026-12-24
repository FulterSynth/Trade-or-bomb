import { type Block, keepOn, keepOut, type Stance, type Walls } from './herd-bounds';
import { middleOf, type Pasture } from './pasture';

// Animals do not walk through each other, just as people do not (see
// People.makeRoom): whichever come too close push each other aside, those on
// the move more than those standing still, and ease back onto their way once
// there is room. Where each means to be is reckoned the same in every
// browser (see wander, graze); only the stepping aside is each browser's own.

/** An animal's body on the ground, looking along +x: a line from `back` to `front` of its middle, `r` cells wide each way. */
export interface Trunk {
  back: number;
  front: number;
  r: number;
  /** How far behind its middle its tail ends, and how far ahead of it and to each side its antlers do. */
  tail?: number;
  crown?: readonly [number, number];
}

/** One animal in view: where it means to be. `makeRoom` moves it off that. */
export interface Body {
  /** The same from frame to frame. */
  name: string;
  x: number;
  y: number;
  turn: number;
  trunk: Trunk;
  /** The pasture whose fence keeps it, with its hall's cell; null in the open. Only animals on the same side of a fence meet. */
  field: { pasture: Pasture; col: number; row: number; farm?: Walls | null } | null;
  /** Whether it is on its way in or out of there, or with somebody; and whether it keeps to its side of the openings in the farm's wall. */
  passing?: boolean;
  stays?: boolean;
  /** The buildings its body keeps out of. */
  blocks?: readonly Block[];
}

/** How far they keep apart (cells), and how much more room there is to be before they go back onto their way. */
const APART = 0.03;
const LOOSE = 0.04;
/** How far one steps aside at the most: as far as people do out of doors. */
const ASIDE = 0.36;
/** How far from the fence the middle of one stays when it is pushed. */
const FENCE_ROOM = 0.14;
/** How fast one steps aside (cells a second) and turns round (radians a second): no faster than it could. */
const PACE_ASIDE = 1;
const TURNING = 5;
/** Slower than this (cells a second) it is standing. */
const STANDING = 0.02;
/** After this long out of sight (seconds) they are sorted out at once, unseen. */
const LONG_AGO = 1;
const SETTLING = 40;
/** How often a body is looked over from end to end for what sticks out. */
const ROUNDS = 12;

interface Aside {
  ox: number;
  oy: number;
  /** Which way it looks. */
  turn: number;
  /** Where it meant to be last time. */
  x: number;
  y: number;
  /** How much it gives way: those on the move more. */
  gives: number;
  seen: number;
  /** Whether all of it is on its side of the openings in the farm's wall, where it is to keep. */
  whole?: boolean;
}

/** The point of a pasture nearest to where one is pushed: off its fence, and off its feeders but for one on its way past them (`over`). */
export function keptIn(p: Pasture, x: number, y: number, over = false): [number, number] {
  let best: [number, number] = [x, y];
  let near = Infinity;
  p.cells.forEach((c, n) => {
    if (c.feeder && !over) return;
    const [mx, my] = middleOf(c);
    const room = (side: number) => (p.beside[n][side] < 0 ? 0.5 - FENCE_ROOM : 0.5);
    const cx = Math.max(mx - room(3), Math.min(mx + room(1), x));
    const cy = Math.max(my - room(0), Math.min(my + room(2), y));
    const d = (cx - x) ** 2 + (cy - y) ** 2;
    if (d < near) [near, best] = [d, [cx, cy]];
  });
  return best;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** From the nearest point of one line to the nearest of the other: lines from (ax, ay) going (ux, uy), and from (bx, by) going (vx, vy). */
function between(ax: number, ay: number, ux: number, uy: number, bx: number, by: number, vx: number, vy: number): [number, number] {
  const [wx, wy] = [ax - bx, ay - by];
  const a = ux * ux + uy * uy;
  const b = ux * vx + uy * vy;
  const c = vx * vx + vy * vy;
  const d = ux * wx + uy * wy;
  const e = vx * wx + vy * wy;
  const flat = a * c - b * b;
  let s = flat > 1e-9 ? clamp01((b * e - c * d) / flat) : 0;
  const t = c > 1e-9 ? clamp01((b * s + e) / c) : 0;
  s = a > 1e-9 ? clamp01((b * t - d) / a) : 0;
  return [wx + ux * s - vx * t, wy + uy * s - vy * t];
}

/** How far apart two bodies are (below 0: into each other), and the way from the second to the first. */
export function gapOf(a: Pick<Body, 'x' | 'y' | 'turn' | 'trunk'>, b: Pick<Body, 'x' | 'y' | 'turn' | 'trunk'>): { gap: number; dx: number; dy: number } {
  const [ac, as, bc, bs] = [Math.cos(a.turn), Math.sin(a.turn), Math.cos(b.turn), Math.sin(b.turn)];
  const [al, bl] = [a.trunk.front - a.trunk.back, b.trunk.front - b.trunk.back];
  const [dx, dy] = between(a.x + ac * a.trunk.back, a.y + as * a.trunk.back, ac * al, as * al, b.x + bc * b.trunk.back, b.y + bs * b.trunk.back, bc * bl, bs * bl);
  const d = Math.hypot(dx, dy);
  const gap = d - a.trunk.r - b.trunk.r;
  if (d > 1e-4) return { gap, dx: dx / d, dy: dy / d };
  // Right across each other: middle from middle.
  const [mx, my] = [a.x - b.x, a.y - b.y];
  const m = Math.hypot(mx, my);
  return m > 1e-4 ? { gap, dx: mx / m, dy: my / m } : { gap, dx: 0, dy: 0 };
}

const reachOf = (t: Trunk) => Math.max(t.front, -t.back) + t.r;

/** Keeps the animals in view out of each other from frame to frame. */
export class HerdRoom {
  private readonly aside = new Map<string, Aside>();
  private last = -Infinity;

  /** Moves and turns each of `bodies` to how it stands at a moment (seconds), out of the way of the others. */
  makeRoom(bodies: Body[], now: number): void {
    const before = this.last;
    const h = now - before;
    const names = new Set(bodies.map((b) => b.name));
    const fresh = !(h >= 0 && h <= LONG_AGO);
    this.last = now;
    if (fresh) this.aside.clear();
    const step = Math.min(0.1, Math.max(0, h));
    const all = bodies.map((body) => {
      let side = this.aside.get(body.name);
      if (!side) {
        // A wild one a herder goes after is the same one under another name: it stays as far aside as it was.
        const same = [...this.aside].find(([name, s]) => !names.has(name) && s.seen === before && Math.hypot(s.x - body.x, s.y - body.y) < 0.1);
        if (same) {
          this.aside.delete(same[0]);
          this.aside.set(body.name, (side = same[1]));
        }
      }
      if (!side) this.aside.set(body.name, (side = { ox: 0, oy: 0, turn: body.turn, x: body.x, y: body.y, gives: 0.35, seen: now }));
      if (h > 0 && !fresh) side.gives = Math.hypot(body.x - side.x, body.y - side.y) / h > STANDING ? 1 : 0.35;
      side.x = body.x;
      side.y = body.y;
      side.seen = now;
      const round = Math.atan2(Math.sin(body.turn - side.turn), Math.cos(body.turn - side.turn));
      side.turn += Math.max(-TURNING * step, Math.min(TURNING * step, round));
      body.turn = side.turn;
      return { body, side, near: false, ox: side.ox, oy: side.oy };
    });
    // Only those close by across are looked at.
    all.sort((a, b) => a.body.x - b.body.x);
    const k = fresh ? 0.5 : Math.min(1, step * 12);
    const back = fresh ? 0 : Math.min(1, step * 1.5);
    let widest = 0;
    for (const { body } of all) widest = Math.max(widest, reachOf(body.trunk));
    const across = 2 * (widest + ASIDE) + APART + LOOSE;
    if (k > 0) {
      for (let pass = fresh ? SETTLING : 3; pass > 0; pass--) {
        for (let i = 0; i < all.length; i++) {
          const a = all[i];
          for (let j = i + 1; j < all.length && all[j].body.x - a.body.x < across; j++) {
            const b = all[j];
            if (Math.abs(b.body.y - a.body.y) > across || a.body.field?.pasture !== b.body.field?.pasture) continue;
            const { body: p, side: s } = a;
            const { body: q, side: t } = b;
            const met = gapOf({ ...p, x: p.x + s.ox, y: p.y + s.oy }, { ...q, x: q.x + t.ox, y: q.y + t.oy });
            if (met.gap < APART + LOOSE) a.near = b.near = true;
            if (met.gap >= APART) continue;
            let { dx, dy } = met;
            if (!dx && !dy) {
              // Right on top of each other: apart across the way they look.
              dx = -Math.sin(p.turn);
              dy = Math.cos(p.turn);
            }
            const push = (APART - met.gap) * k;
            // A little to one side as well, so that two face to face get by.
            const turn = 0.3;
            const [px, py] = [(dx - dy * turn) * push, (dy + dx * turn) * push];
            const share = s.gives / (s.gives + t.gives);
            s.ox += px * share;
            s.oy += py * share;
            t.ox -= px * (1 - share);
            t.oy -= py * (1 - share);
          }
        }
        for (const { body, side } of all) {
          this.hold(body, side);
          if (!body.passing) this.fence(body, side, 2);
        }
      }
    }
    for (const { body, side, near, ox, oy } of all) {
      if (!near) {
        side.ox -= side.ox * back;
        side.oy -= side.oy * back;
      }
      this.hold(body, side);
      // Off a feeder at a walk; over the fence never.
      const far = Math.hypot(side.ox - ox, side.oy - oy);
      if (!fresh && far > PACE_ASIDE * step) {
        side.ox = ox + ((side.ox - ox) * PACE_ASIDE * step) / far;
        side.oy = oy + ((side.oy - oy) * PACE_ASIDE * step) / far;
      }
      this.hold(body, side, true);
      this.bound(body, side, fresh ? Infinity : PACE_ASIDE * step, fresh ? Infinity : TURNING * step);
      body.x += side.ox;
      body.y += side.oy;
    }
    for (const [name, side] of this.aside) if (now - side.seen > LONG_AGO) this.aside.delete(name);
  }

  /** All of one on its own on the pasture, and none of it through the fence or a wall. */
  private fence(body: Body, side: Aside, rounds: number): void {
    if (!body.field) return;
    const at: Stance = { x: body.x + side.ox, y: body.y + side.oy, turn: side.turn, trunk: body.trunk };
    const { pasture, farm, col, row } = body.field;
    if (keepOn(at, pasture, farm ?? null, col, row, body.stays && side.whole ? 'side' : 'all', rounds)) this.put(body, side, at);
  }

  private put(body: Body, side: Aside, at: Stance): void {
    side.ox = at.x - body.x;
    side.oy = at.y - body.y;
    body.turn = side.turn = at.turn;
  }

  /** Where one ends up between the fence, the walls and the buildings: no part of it sticks out through them. It gives way no faster than `far` and `round` but where it would. */
  private bound(body: Body, side: Aside, far: number, round: number): void {
    const { field, blocks } = body;
    const from = { x: body.x + side.ox, y: body.y + side.oy, turn: side.turn };
    const at: Stance = { ...from, trunk: body.trunk };
    // On its way through the gate, or only as far as its side of the wall goes: there it comes at a walk.
    if (field && (body.passing || body.stays)) keepOn(at, field.pasture, field.farm ?? null, field.col, field.row, !body.passing ? 'side' : field.pasture.gate ? 'gate' : 'all', ROUNDS);
    else if (!field && blocks?.length) keepOut(at, blocks, ROUNDS);
    const d = Math.hypot(at.x - from.x, at.y - from.y);
    const share = Math.min(1, d ? far / d : 1, at.turn === from.turn ? 1 : round / Math.abs(at.turn - from.turn));
    at.x = from.x + (at.x - from.x) * share;
    at.y = from.y + (at.y - from.y) * share;
    at.turn = from.turn + (at.turn - from.turn) * share;
    side.whole = share === 1;
    this.put(body, side, at);
    if (!body.passing) this.fence(body, side, ROUNDS);
  }

  /** No further aside than it may, and within its fence (off its feeders too, but where it is `over` them). */
  private hold(body: Body, side: Aside, over = false): void {
    const len = Math.hypot(side.ox, side.oy);
    if (len > ASIDE) {
      side.ox *= ASIDE / len;
      side.oy *= ASIDE / len;
    }
    if (!body.field || !len) return;
    const { pasture, col, row } = body.field;
    const [bx, by] = [body.x - col, body.y - row];
    // On its way in or out by the gate, or led along the fence by somebody: it goes as they do.
    const [kx, ky] = keptIn(pasture, bx, by, true);
    if (Math.hypot(kx - bx, ky - by) > 0.01) return;
    // On its own way past a feeder it may be over it.
    const past = over || pasture.cells.some((c) => c.feeder && c.dc === Math.floor(bx) && c.dr === Math.floor(by));
    const [x, y] = keptIn(pasture, bx + side.ox, by + side.oy, past);
    side.ox = x - bx;
    side.oy = y - by;
  }
}
