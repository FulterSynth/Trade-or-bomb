import type { Point } from './buildings';
import { MEAT } from './items';
import { gatePoint, graze, middleOf, type Pasture, wayAcross } from './pasture';

// Animals change hands: a herder brings a wild one to the pasture, a carrier
// takes a horse and brings it back, young are born, one is slaughtered. What
// a pasture holds is only a number, and where the k-th of its animals means
// to be is reckoned from that (see graze), so that by itself a change would
// have one vanish by its herder and stand somewhere else at once, and the
// others change places. Here each keeps its own body and place through all
// that, and walks to where it means to be: in by the gate, from cell to cell.
// Only how it looks: nothing here is stored or bears on the game.

/** How far behind their herder or carrier an animal walks (cells); farther than this from them it has been lost sight of. */
export const LEASH = 0.5;
const LEASH_LOST = 3;
/** The same for one that still has to come to them. */
const COMING_LOST = 9;
/** How fast one walks to its place (cells a second), how much faster for each cell past the first, and how fast it gets going. */
const WALK = 0.6;
const HURRY = 0.6;
const START = 1.2;
/** Seconds one takes to show or to be gone. */
const FADE = 0.8;
/** Out of sight for longer than this (seconds), all stand in their places at once. */
const LONG_AGO = 1;
/** Another player's count of animals may come this much later or sooner (seconds) than their people are seen with them. */
const WAITS = 20;
/** A wild one is never further from where it was than this, and as many cells a second, but when its way changed. */
const MOVED = 0.3;
const FASTEST = 3;
/** How near a pasture (cells) someone hands an animal over. */
const NEAR = 1;

/** A pasture and what it holds: those not out with carriers, and how far each young has grown. */
export interface Paddock {
  /** Its key (see penKey). */
  anchor: number;
  species: number;
  grown: number;
  young: readonly number[];
  pasture: Pasture;
  /** The farm's walls and its door, by the hall's centre cell. */
  farm: { dc: number; dr: number; w: number; h: number };
  door: Point;
  /** How deep it is night there (see restAt). */
  rest: number;
  /** Where those stand that are to be slaughtered: they wait there (`own`: one the farm's people picked by themselves, not the player). */
  marks?: readonly Mark[];
  /** Those struck: the hit points each lacks, and where it was struck. */
  wounds?: readonly Hurt[];
}
type Mark = { x: number; y: number; own?: boolean };
type Hurt = { x: number; y: number; hurt: number };

/** Someone who may have an animal with them (see Walker). */
export interface Handler {
  id: number;
  x: number;
  y: number;
  inside: number;
  beast?: number;
  lead?: number;
  /** What they carry. */
  load?: number;
  prey?: { x: number; y: number; turn: number; species: number; sx: number; sy: number; k?: number } | null;
}

/** An animal as it is to be drawn, from the hall's centre cell's corner. */
export interface Led {
  name: string;
  x: number;
  y: number;
  turn: number;
  species: number;
  /** How far it has grown (0-1), and how much of it shows. */
  grown: number;
  alpha: number;
  /** The pasture it is on, if any: its own, or the one it is led over. */
  pasture: Pasture | null;
  /** Who has it with them; null when it is on its own. */
  by: number | null;
  /** Whether it is on its way in or out, or with somebody; and whether it keeps to its side of the openings in the farm's wall (see graze). */
  passing: boolean;
  stays: boolean;
  /** The farm whose pasture it lives on, while it is there on its own; and whether it is to be slaughtered. */
  pen: number | null;
  marked: boolean;
  /** Hit points one has left that was just killed, as it goes. */
  health?: number;
  /** The hit points it lacks because it was struck, and where that was. */
  wound?: Hurt | null;
}

/** Where a wild one is and which way it looks. */
export interface Place {
  x: number;
  y: number;
  turn: number;
}
/** A wild herd as last drawn: how many there were, which of them somebody was after, and where each was. */
interface Seen {
  left: number;
  hunted: ReadonlySet<number>;
  at: Map<number, Place>;
  now: number;
}

interface One {
  name: string;
  x: number;
  y: number;
  turn: number;
  species: number;
  speed: number;
  alpha: number;
}
interface Penned extends One {
  /** Which of the pasture's places are its own (see graze). */
  slot: number;
  /** How far it has grown; null: grown up. */
  young: number | null;
  /** Where it waits to be slaughtered. */
  mark?: Mark | null;
  /** What blows took from it. */
  wound?: Hurt | null;
  /** Whether it still has to come to its place, and whether it keeps to its side of the farm's wall there. */
  comes: boolean;
  stays: boolean;
}
interface Trail extends One {
  /** The way it still has to go to them; null once it is by their side. */
  way: Point[] | null;
}
interface Pen {
  list: Penned[];
  /** Until when it may hold one more than counted, or one fewer; and since when it lacks one. */
  over: number;
  short: number;
  lacks: number;
}
interface Town {
  last: number;
  pens: Map<number, Pen>;
  trails: Map<number, Trail>;
  /** Those on the way out of sight. */
  going: (One & { grown: number; health?: number })[];
  prey: Map<number, NonNullable<Handler['prey']>>;
}

const cellOf = (p: Pasture, x: number, y: number) => p.cells.findIndex((c) => c.dc === Math.floor(x) && c.dr === Math.floor(y));
const within = (f: Paddock['farm'], x: number, y: number) => x > f.dc && y > f.dr && x < f.dc + f.w && y < f.dr + f.h;
const offCell = (c: { dc: number; dr: number }, x: number, y: number) => Math.hypot(Math.max(c.dc - x, 0, x - c.dc - 1), Math.max(c.dr - y, 0, y - c.dr - 1));
const offPasture = (p: Pasture, x: number, y: number) => Math.min(...p.cells.map((c) => offCell(c, x, y)));
const nearestCell = (p: Pasture, x: number, y: number) => p.cells.reduce((best, c, n) => (offCell(c, x, y) < offCell(p.cells[best], x, y) ? n : best), 0);

/** Where one at (x, y) goes next on its way to a place on the pasture: by its gate or the farm's door from outside, then from cell to cell. */
export function nextStep(pad: Pick<Paddock, 'pasture' | 'farm' | 'door'>, x: number, y: number, to: Point): Point {
  const { pasture: p, farm, door } = pad;
  const at = cellOf(p, x, y);
  if (at < 0) {
    const inFarm = within(farm, x, y);
    if (p.gate && !inFarm) return gatePoint(p, -0.1);
    if (inFarm) return middleOf(p.cells[nearestCell(p, x, y)]);
    const [mx, my] = middleOf(p.cells[nearestCell(p, door[0], door[1])]);
    return [door[0] + (mx - door[0]) * 0.15, door[1] + (my - door[1]) * 0.15];
  }
  const goal = cellOf(p, to[0], to[1]);
  if (goal < 0 || goal === at) return to;
  const next = wayAcross(p, at, goal)[1];
  return next === goal ? to : middleOf(p.cells[next]);
}

/** Moves `one` up to `step` cells straight towards a place; how much of the step is left. */
function towards(one: One, to: Point, step: number): number {
  const [dx, dy] = [to[0] - one.x, to[1] - one.y];
  const d = Math.hypot(dx, dy);
  if (d > 1e-6) one.turn = Math.atan2(dy, dx);
  if (d <= step) {
    [one.x, one.y] = to;
    return step - d;
  }
  one.x += (dx / d) * step;
  one.y += (dy / d) * step;
  return 0;
}

/** Keeps the animals of the towns in view in their own bodies from frame to frame. */
export class HerdWalk {
  private readonly towns = new Map<string, Town>();
  private names = 0;
  /** Wild ones their herder let go of, by herd: they walk back to it (see herd). */
  private readonly freed = new Map<string, { k?: number; at: Point }>();
  /** Those caught or killed, by herd: gone from it, though it may be counted a little later (another player's herds are). */
  private readonly taken = new Map<string, { k?: number; until: number }[]>();
  private readonly herds = new Map<string, Seen>();
  /** Told when one of a herd (its number `gone`) is no more, and the one numbered `last` has that number now. */
  onRenumbered: ((herd: string, gone: number, last: number) => void) | null = null;
  /** The body picked to be slaughtered at a place (see picked). */
  private readonly chosen = new Map<string, string>();
  private readonly strays = new Map<string, One & { seen: number }>();

  /** The player picked the one of this name on the map, to be slaughtered at this place: it, and not another nearer to there, waits for that. */
  picked(name: string, at: Mark): void {
    this.chosen.set(name, `${at.x}/${at.y}`);
    if (this.chosen.size > 100) this.chosen.delete(this.chosen.keys().next().value!);
  }

  /** The animals of one town (`key`) at a moment (seconds): on its pastures, and with its people. `col`, `row`: its hall's cell. */
  town(key: string, col: number, row: number, pads: readonly Paddock[], people: readonly Handler[], now: number): Led[] {
    let town = this.towns.get(key);
    const passed = town ? now - town.last : Infinity;
    if (!town || passed > LONG_AGO || passed < -LONG_AGO) this.towns.set(key, (town = { last: now, pens: new Map(), trails: new Map(), going: [], prey: new Map() }));
    const fresh = Math.abs(passed) > LONG_AGO;
    const h = fresh ? 0 : Math.max(0, passed);
    town.last = now;
    if (this.towns.size > 300) for (const [k, t] of this.towns) if (Math.abs(now - t.last) > LONG_AGO) this.towns.delete(k);
    const name = () => `${key}/${this.names++}`;
    const leave = (one: One, grown = 1, health?: number) => void town.going.push({ ...one, grown, health });

    // Handed over: those nobody has with them any more stay on the pasture they were brought to.
    const having = new Map(people.map((w) => [w.id, w]));
    for (const [id, trail] of town.trails) {
      const w = having.get(id);
      if (w && (w.beast || w.lead) === trail.species) continue;
      town.trails.delete(id);
      const pad = pads.filter((p) => p.species === trail.species && town.pens.has(p.anchor)).sort((a, b) => offPasture(a.pasture, trail.x, trail.y) - offPasture(b.pasture, trail.x, trail.y))[0];
      if (w && pad && Math.min(offPasture(pad.pasture, trail.x, trail.y), offPasture(pad.pasture, w.x, w.y)) < NEAR) {
        const pen = town.pens.get(pad.anchor)!;
        const { way: _, ...one } = trail;
        pen.list.push({ ...one, speed: 0, slot: freeSlot(pen), young: null, comes: true, stays: false });
        pen.over = now + WAITS;
      } else leave(trail);
    }

    // Those who set off with one: it comes from where it stood.
    const fromWild = new Set<number>();
    for (const w of people) {
      const species = w.beast || w.lead;
      if (!species || town.trails.has(w.id)) continue;
      let one: One | null = null;
      let way: Point[] = [];
      const caught = w.lead ? town.prey.get(w.id) : null;
      if (caught) {
        fromWild.add(w.id);
        one = { name: `${key}/prey/${w.id}`, x: caught.x, y: caught.y, turn: caught.turn, species, speed: 0, alpha: 1 };
      } else if (w.beast && !fresh) {
        const pad = pads.filter((p) => p.species === species && town.pens.get(p.anchor)?.list.some((m) => m.young === null) && offPasture(p.pasture, w.x, w.y) < NEAR).sort((a, b) => offPasture(a.pasture, w.x, w.y) - offPasture(b.pasture, w.x, w.y))[0];
        if (pad) {
          const pen = town.pens.get(pad.anchor)!;
          const m = pen.list.filter((it) => it.young === null).reduce((a, b) => (!!a.wound !== !!b.wound ? (a.wound ? b : a) : Math.hypot(b.x - w.x, b.y - w.y) < Math.hypot(a.x - w.x, a.y - w.y) ? b : a));
          pen.list.splice(pen.list.indexOf(m), 1);
          pen.short = now + WAITS;
          const { slot: _s, young: _y, mark: _m, wound: _w, comes: _c, stays: _t, ...rest } = m;
          one = { ...rest, speed: 0 };
          const [a, b] = [cellOf(pad.pasture, m.x, m.y), cellOf(pad.pasture, w.x, w.y)];
          if (a >= 0 && b >= 0) way = wayAcross(pad.pasture, a, b).slice(1, -1).map((n) => middleOf(pad.pasture.cells[n]));
        }
      }
      town.trails.set(w.id, one ? { ...one, way: [...way, [w.x, w.y]] } : { name: name(), x: w.x - (w.beast ? 0 : LEASH), y: w.y, turn: 0, species, speed: 0, alpha: fresh ? 1 : 0, way: null });
    }
    // Wild ones let go of go back to their herd.
    for (const [id, prey] of town.prey) {
      const w = having.get(id);
      if (w?.prey) continue;
      const herd = `${prey.sx}/${prey.sy}`;
      const killed = w?.load === MEAT;
      if (killed) leave({ name: `${key}/prey/${id}`, x: prey.x, y: prey.y, turn: prey.turn, species: prey.species, speed: 0, alpha: 1 }, 1, 0);
      if (killed || fromWild.has(id)) this.taken.set(herd, [...(this.taken.get(herd) ?? []), { k: prey.k, until: now + WAITS }]);
      else this.freed.set(herd, { k: prey.k, at: [col + prey.x, row + prey.y] });
    }
    town.prey = new Map(people.flatMap((w) => (w.prey ? [[w.id, w.prey] as const] : [])));

    for (const [anchor, pen] of town.pens) {
      if (pads.some((p) => p.anchor === anchor)) continue;
      for (const m of pen.list) leave(m, m.young ?? 1);
      town.pens.delete(anchor);
    }
    const out: Led[] = [];
    for (const pad of pads) {
      this.count(town, pad, people, now, leave, name);
      for (const m of town.pens.get(pad.anchor)!.list) {
        m.alpha = Math.min(1, m.alpha + h / FADE);
        goAbout(pad, m, now, h);
        out.push({ name: m.name, x: m.x, y: m.y, turn: m.turn, species: m.species, grown: m.young ?? 1, alpha: m.alpha, pasture: cellOf(pad.pasture, m.x, m.y) >= 0 ? pad.pasture : null, by: null, passing: m.comes, stays: m.stays, pen: pad.anchor, marked: !!m.mark && !m.mark.own, wound: m.wound });
      }
    }
    for (const [id, trail] of town.trails) {
      const w = having.get(id)!;
      trail.alpha = Math.min(1, trail.alpha + h / FADE);
      follow(trail, w, w.inside > 0.4 && !pads.some((p) => within(p.farm, w.x, w.y)), h);
      const on = pads.find((p) => cellOf(p.pasture, trail.x, trail.y) >= 0);
      out.push({ name: trail.name, x: trail.x, y: trail.y, turn: trail.turn, species: trail.species, grown: 1, alpha: trail.alpha, pasture: on?.pasture ?? null, by: id, passing: true, stays: false, pen: null, marked: false });
    }
    town.going = town.going.filter((g) => (g.alpha -= h / FADE) > 0);
    for (const g of town.going) out.push({ name: g.name, x: g.x, y: g.y, turn: g.turn, species: g.species, grown: g.grown, alpha: g.alpha, pasture: null, by: null, passing: true, stays: false, pen: null, marked: false, health: g.health && g.health * Math.max(0, g.alpha) });
    return out;
  }

  /** Has a pasture's bodies be as many as it holds. */
  private count(town: Town, pad: Paddock, people: readonly Handler[], now: number, leave: (one: One, grown?: number, health?: number) => void, name: () => string): void {
    const place = (slot: number, young: number | null): Penned => ({ ...graze(pad.pasture, slot, now, pad.rest), name: name(), species: pad.species, speed: WALK, alpha: 1, slot, young, comes: false });
    let pen = town.pens.get(pad.anchor);
    if (!pen) {
      const list = Array.from({ length: pad.grown + pad.young.length }, (_, k) => place(k, k < pad.grown ? null : pad.young[k - pad.grown]));
      town.pens.set(pad.anchor, (pen = { list, over: 0, short: 0, lacks: 0 }));
      return;
    }
    const drop = (m: Penned, killed = false) => {
      pen.list.splice(pen.list.indexOf(m), 1);
      leave(m, m.young ?? 1, killed ? 0 : undefined);
    };
    for (const m of [...pen.list]) if (m.species !== pad.species) drop(m);
    const grown = () => pen.list.filter((m) => m.young === null);
    const young = () => pen.list.filter((m) => m.young !== null);
    // Grown up, where they stand: the ones nearest to it first.
    while (young().length > pad.young.length) {
      const eldest = young().reduce((a, b) => (b.young! > a.young! ? b : a));
      if (grown().length < pad.grown) eldest.young = null;
      else drop(eldest);
    }
    // Born by one of the grown ones.
    while (young().length < pad.young.length) {
      const one = place(freeSlot(pen), 0);
      const mother = grown()[0];
      if (mother) Object.assign(one, { x: mother.x, y: mother.y, turn: mother.turn });
      pen.list.push({ ...one, speed: 0, alpha: 0 });
    }
    young().forEach((m, k) => (m.young = pad.young[k]));
    // Slaughtered: the one picked for it.
    const marks = pad.marks ?? [];
    const same = (a: Mark, b: Mark) => a.x === b.x && a.y === b.y;
    const done = pen.list.filter((m) => m.mark && !marks.some((at) => same(at, m.mark!)));
    for (const m of done) {
      if (grown().length > pad.grown) drop(m, true);
      else m.mark = null;
    }
    // Or the one nearest to somebody there.
    while (grown().length > pad.grown && now >= pen.over) {
      const there = people.filter((w) => cellOf(pad.pasture, w.x, w.y) >= 0);
      const off = (m: Penned) => Math.min(...there.map((w) => Math.hypot(w.x - m.x, w.y - m.y)));
      // (The one struck, if there is one.)
      const hurt = (m: Penned) => m.wound?.hurt ?? 0;
      drop(grown().reduce((a, b) => (hurt(b) !== hurt(a) ? (hurt(b) > hurt(a) ? b : a) : off(b) < off(a) ? b : a)), true);
    }
    for (const at of marks) {
      if (pen.list.some((m) => m.mark && same(m.mark, at))) continue;
      const all = grown().filter((m) => !m.mark);
      // The very one picked, or struck there before.
      const its = all.filter((m) => this.chosen.get(m.name) === `${at.x}/${at.y}` || (m.wound && same(m.wound, at)));
      const free = its.length ? its : all;
      if (free.length) free.reduce((a, b) => (Math.hypot(b.x - at.x, b.y - at.y) < Math.hypot(a.x - at.x, a.y - at.y) ? b : a)).mark = at;
    }
    markWounds(grown(), pad.wounds ?? []);
    if (grown().length >= pad.grown) {
      pen.lacks = now;
      return;
    }
    // One fewer than counted: it may be on its way here with somebody.
    const coming = people.some((w) => (w.beast || w.lead) === pad.species && offPasture(pad.pasture, w.x, w.y) < 2 * NEAR);
    if (now - pen.lacks < WAITS && (now < pen.short || coming)) return;
    while (grown().length < pad.grown) pen.list.push({ ...place(freeSlot(pen), null), alpha: 0 });
  }

  /**
   * The wild ones of a herd nobody is after, by their numbers, each where it
   * means to be (`place`), or on its way back there: after it got away from
   * a herder, or when it took the number of one that is gone (see
   * renumbered in animals.ts). `left`: how many it is counted to have still.
   * `step`: where one on its way back goes next, round what stands between.
   */
  herd(id: string, left: number, hunted: ReadonlySet<number>, place: (k: number) => Place, now: number, step: (from: Place, to: Place) => Point = (_, to) => [to.x, to.y]): (Place & { k: number })[] {
    const before = this.herds.get(id);
    const known = before && Math.abs(now - before.now) <= LONG_AGO ? before : null;
    let taken = (this.taken.get(id) ?? []).filter((it) => now < it.until);
    if (known && left < known.left) {
      taken = taken.slice(known.left - left);
      const gone = [...known.hunted].find((k) => !hunted.has(k) && k < left);
      const last = known.at.get(known.left - 1);
      if (gone !== undefined && last) this.stray(`${id}/${gone}`, last, now);
      if (gone !== undefined) this.onRenumbered?.(id, gone, known.left - 1);
    }
    if (taken.length) this.taken.set(id, taken);
    else this.taken.delete(id);
    const freed = this.freed.get(id);
    if (freed) {
      this.freed.delete(id);
      this.stray(`${id}/${freed.k ?? left - 1}`, { x: freed.at[0], y: freed.at[1], turn: 0 }, now);
    }
    const out: (Place & { k: number })[] = [];
    for (let k = 0; k < left; k++) {
      if (hunted.has(k) || taken.some((it) => (it.k ?? left - 1) === k)) continue;
      const [name, to, was] = [`${id}/${k}`, place(k), known?.at.get(k)];
      // What stands there changed, and so did the ways round it: it walks there.
      if (was && !this.strays.has(name) && Math.hypot(to.x - was.x, to.y - was.y) > MOVED + FASTEST * (now - known!.now)) this.stray(name, was, known!.now);
      out.push({ ...this.wild(name, to, now, step), k });
    }
    this.herds.set(id, { left, hunted: new Set(hunted), at: new Map(out.map((it) => [it.k, it])), now });
    if (this.herds.size > 300) for (const [key, h] of this.herds) if (Math.abs(now - h.now) > LONG_AGO) this.herds.delete(key);
    return out;
  }

  /** One that is to walk back to its place in its herd from here. */
  private stray(name: string, { x, y, turn }: Place, now: number): void {
    this.strays.set(name, { name, x, y, turn, species: 0, speed: 0, alpha: 1, seen: now });
  }

  /** Where one is that means to be at a place: there, or on its way. */
  private wild(name: string, to: Place, now: number, step: (from: Place, to: Place) => Point): Place {
    const stray = this.strays.get(name);
    if (!stray) return to;
    const h = now - stray.seen;
    stray.seen = now;
    const far = Math.hypot(to.x - stray.x, to.y - stray.y);
    if (!(h >= 0 && h <= LONG_AGO) || far > 2 * COMING_LOST || (towards(stray, step(stray, to), pace(stray, far, h)) > 0 && stray.x === to.x && stray.y === to.y)) {
      this.strays.delete(name);
      return to;
    }
    return { x: stray.x, y: stray.y, turn: stray.turn };
  }
}

/** Which of a pasture's grown ones have which wounds: the one that waits where it was struck, else those that had one before, else the nearest to there. */
function markWounds(grown: readonly Penned[], wounds: readonly Hurt[]): void {
  if (!wounds.length && !grown.some((m) => m.wound)) return;
  const before = new Map(grown.map((m) => [m, m.wound]));
  for (const m of grown) m.wound = null;
  const at = (a: Mark | null | undefined, b: Mark) => !!a && a.x === b.x && a.y === b.y;
  for (const sure of [true, false]) {
    for (const w of wounds) {
      if (grown.some((m) => at(m.wound, w))) continue;
      const free = grown.filter((m) => !m.wound && (!sure || at(m.mark, w) || (!m.mark && at(before.get(m), w))));
      if (free.length) free.reduce((a, b) => (Math.hypot(b.x - w.x, b.y - w.y) < Math.hypot(a.x - w.x, a.y - w.y) ? b : a)).wound = w;
    }
  }
}

/** The first of a pasture's places nobody has. */
function freeSlot(pen: Pen): number {
  let k = 0;
  while (pen.list.some((m) => m.slot === k)) k++;
  return k;
}

/** How far one gets in `h` seconds with `far` cells to go. */
function pace(one: One, far: number, h: number): number {
  one.speed = Math.min(WALK + HURRY * Math.max(0, far - 1), one.speed + START * h);
  return one.speed * h;
}

/** One on a pasture goes about it as graze has it; from anywhere else it walks there. */
function goAbout(pad: Paddock, m: Penned, now: number, h: number): void {
  const to = m.mark ? { ...m.mark, turn: m.turn, stays: true } : graze(pad.pasture, m.slot, now, pad.rest);
  m.stays = false;
  let left = pace(m, Math.hypot(to.x - m.x, to.y - m.y), h);
  for (let n = 0; n < 4 && left > 0; n++) {
    const next = nextStep(pad, m.x, m.y, [to.x, to.y]);
    left = towards(m, next, left);
    if (m.x === to.x && m.y === to.y) {
      m.turn = to.turn;
      m.comes = false;
      m.stays = to.stays;
      return;
    }
  }
}

/** One with somebody: it comes to them the way they went, then goes along behind them. `waits`: they are indoors, and it stays outside. */
function follow(trail: Trail, w: Handler, waits: boolean, h: number): void {
  let far = Math.hypot(w.x - trail.x, w.y - trail.y);
  if (far > (trail.way ? COMING_LOST : LEASH_LOST)) {
    Object.assign(trail, { x: w.x - (w.beast ? 0 : LEASH), y: w.y, turn: w.beast ? trail.turn : 0, way: null });
    return;
  }
  if (waits) return;
  // One they ride goes right under them; a wild one is led a little behind.
  const leash = w.beast ? 0 : LEASH;
  if (trail.way) {
    const last = trail.way[trail.way.length - 1];
    if (!last || Math.hypot(w.x - last[0], w.y - last[1]) > 0.15) trail.way.push([w.x, w.y]);
    // Faster than they walk, or it would never come up with them.
    trail.speed = Math.min((w.beast ? 3 : 1.2) + far, trail.speed + (w.beast ? 8 : 2) * START * h);
    let left = trail.speed * h;
    while (left > 0 && trail.way.length && far > leash) {
      left = towards(trail, trail.way[0], Math.min(left, Math.max(0.001, far - leash)));
      if (trail.x === trail.way[0][0] && trail.y === trail.way[0][1]) trail.way.shift();
      else left = 0;
      far = Math.hypot(w.x - trail.x, w.y - trail.y);
    }
    if (far > leash + 0.01) return;
    trail.way = null;
  }
  if (far <= leash || far < 1e-6) return;
  const [dx, dy] = [w.x - trail.x, w.y - trail.y];
  if (leash || far > 1e-3) trail.turn = Math.atan2(dy, dx);
  trail.x += (dx * (far - leash)) / far;
  trail.y += (dy * (far - leash)) / far;
}
