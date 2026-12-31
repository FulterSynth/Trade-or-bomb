import { type Arms, armsOf, type Course, DEAD, type Fate, fight, type Fighter, GROUND_CHARS, OUT, rankAt, seenAt, strikeOf } from './battle';
import { BOW } from './items';
import { wrapDx } from './territory';
import { ZONE_CELLS } from './zones';

// Armies sent against the cities of countries at war with one's own (see
// relations.ts), and the general.
//
// The general (генерал) lives by the town hall: a soldier posted there, kept
// in staff/ by the hall's middle cell with what they are to do first: DEFEND
// or ATTACK. Defending, the army keeps by its town hall and strikes whoever
// comes for it. Attacking, it goes out to meet them, and the general leads it
// against a city of the enemy by themselves whenever it is the stronger one.
// The player sends the army too, with a general or without. Whom to be at war
// with only the player says.
//
// An army on its way is kept in battles/<id>: who went and with which weapons
// (those have left the warehouses), when, and how long the way is. Its place
// follows from the time. As it comes to the hall, whichever page runs either
// country puts down who defends it, what is built there and how the battle
// goes (see battle.ts), once and for all. Each of the two countries then has
// its own dead and wounded put into its record of meals (see folk.ts) by
// whoever runs it, and marks that done; the weapons of those who come back
// are laid in the warehouses again. So a battle takes place with nobody
// there too: its two sides find out as they come back.

/** Where a general is kept among the workers and soldiers wanted: the middle cell of the hall's square, where nothing is ever built. */
export const GENERAL_POST = (ZONE_CELLS - 1) / 2;
export const DEFEND = 1;
export const ATTACK = 2;
export type Stance = typeof DEFEND | typeof ATTACK;
export const stanceOf = (staff: ReadonlyMap<number, number> | null | undefined): Stance | null => {
  const v = staff?.get(GENERAL_POST) ?? 0;
  return v === DEFEND || v === ATTACK ? v : null;
};

/** How fast an army goes (cells a second), and the shortest and the longest it is on its way, wherever to (milliseconds). */
const MARCH = 1.5;
export const MARCH_LEAST = 60_000;
export const MARCH_MOST = 10 * 60_000;
export const marchTime = (from: { col: number; row: number }, to: { col: number; row: number }): number =>
  Math.round(Math.max(MARCH_LEAST, Math.min(MARCH_MOST, (Math.hypot(wrapDx(to.col - from.col), to.row - from.row) / MARCH) * 1000)));
/** Whoever has fewer hit points is not sent anywhere, nor waits for the enemy. */
export const FIT = 40;
/** The most fighters of either side. */
export const MOST_FIGHTERS = 200;
/** How long the log tells of a battle, and how long it is kept (milliseconds). */
export const BATTLE_SHOWN = 3 * 24 * 3600_000;
/** A general waits this long after an army of theirs came back before sending the next (milliseconds), and sends it when it is this much stronger than the enemy's. */
export const GENERAL_RESTS = 10 * 60_000;
export const STRONGER = 1.2;

export interface Battle {
  id: string;
  /** The attacker and their hall; the defender and the hall attacked. */
  uid: string;
  from: string;
  foe: string;
  hall: string;
  /** When it set out (server milliseconds) and how long the way takes. */
  at: number;
  way: number;
  army: Fighter[];
  /** When it was called back, before it came to the hall. */
  back: number | null;
  /** Once it was there: who defended the hall, whether they came out, what stood there; how long it took, whether it was won, and what became of everyone (the army first). */
  met: { defenders: Fighter[]; sally: boolean; ground: string; seconds: number; taken: boolean; fates: Fate[] } | null;
  /** The attacking country has its dead and wounded counted; the defending one; the weapons are back. */
  told: boolean;
  foeTold: boolean;
  home: boolean;
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Fighters in the database's form: number, hit points, weapon, x and y (tenths of a cell) and 1 for the general. */
export const encodeFighters = (who: readonly Fighter[]): string => who.map((f) => [f.id, Math.round(f.hp), f.arm, Math.round(f.x * 10), Math.round(f.y * 10), f.general ? 1 : 0].join(',')).join(';');
export function decodeFighters(text: unknown): Fighter[] | null {
  if (typeof text !== 'string') return null;
  const out: Fighter[] = [];
  for (const part of text.split(';')) {
    if (!part) continue;
    const v = part.split(',').map(Number);
    if (v.length !== 6 || !v.every(Number.isInteger)) return null;
    out.push({ id: v[0], hp: v[1], arm: v[2], x: v[3] / 10, y: v[4] / 10, general: v[5] === 1 });
  }
  return out;
}

/** What became of everyone in the database's form: the seconds it took and 1 if it was won, then for each hit points left, the seconds they were last hurt and out of it (tenths), and where. */
export const encodeFates = (c: Pick<Course, 'seconds' | 'taken' | 'fates'>): string =>
  [[Math.round(c.seconds * 10), c.taken ? 1 : 0], ...c.fates.map((f) => [Math.round(f.hp), ...[f.hurtAt, f.outAt, f.x, f.y].map((v) => Math.round(v * 10))])].map((v) => v.join(',')).join(';');
export function decodeFates(text: unknown): Pick<Course, 'seconds' | 'taken' | 'fates'> | null {
  if (typeof text !== 'string') return null;
  const [head, ...rest] = text.split(';').map((part) => part.split(',').map(Number));
  if (head.length !== 2 || !head.every(Number.isInteger) || !rest.every((v) => v.length === 5 && v.every(Number.isInteger))) return null;
  return { seconds: head[0] / 10, taken: head[1] === 1, fates: rest.map(([hp, hurtAt, outAt, x, y]) => ({ hp, hurtAt: hurtAt / 10, outAt: outAt / 10, x: x / 10, y: y / 10 })) };
}

/** A battle from the database, or null when it makes no sense. */
export function readBattle(id: string, raw: unknown): Battle | null {
  const v = raw as Record<string, unknown> | null;
  if (!v || typeof v.u !== 'string' || typeof v.f !== 'string' || typeof v.v !== 'string' || typeof v.h !== 'string' || !isNum(v.s) || !isNum(v.m)) return null;
  const army = decodeFighters(v.a);
  if (!army?.length) return null;
  const defenders = decodeFighters(v.d);
  const course = decodeFates(v.e);
  const met =
    defenders && course && typeof v.g === 'string' && v.g.length === GROUND_CHARS && course.fates.length === army.length + defenders.length ? { defenders, sally: v.p === ATTACK, ground: v.g, ...course } : null;
  return { id, uid: v.u, from: v.f, foe: v.v, hall: v.h, at: v.s, way: v.m, army, back: isNum(v.c) ? v.c : null, met, told: v.ra === true, foeTold: v.rd === true, home: v.rb === true };
}

// When

/** When the army is at the hall (server milliseconds); Infinity when it was called back. */
export const arrives = (b: Battle): number => (b.back !== null ? Infinity : b.at + b.way);
/** When it is home again, all of it (Infinity: not known yet). */
export function homeAt(b: Battle): number {
  if (b.back !== null) return b.back + Math.max(0, b.back - b.at);
  return b.met ? b.at + b.way * 2 + b.met.seconds * 1000 : Infinity;
}
/** How things stand with an army at `now`. */
export type Phase = 'out' | 'waits' | 'fight' | 'back' | 'over';
export function phaseOf(b: Battle, now: number): Phase {
  if (now >= homeAt(b)) return 'over';
  if (b.back !== null) return 'back';
  if (now < arrives(b)) return 'out';
  if (!b.met) return 'waits';
  return now < arrives(b) + b.met.seconds * 1000 ? 'fight' : 'back';
}

const fateOf = (b: Battle, k: number): Fate | null => b.met?.fates[k] ?? null;

/** Those of a hall's country who are not about it at `now`, since they are off with an army or fight for the hall; where whoever defended it was last seen, null for the others. */
export function outOf(battles: Iterable<Battle>, hall: string, now: number): Map<number, { x: number; y: number } | null> {
  const out = new Map<number, { x: number; y: number } | null>();
  for (const b of battles) {
    if (b.from === hall) {
      const back = homeAt(b);
      b.army.forEach((f, k) => {
        const fate = fateOf(b, k);
        // The wounded are home before the rest; the dead never.
        if (now < b.at || (fate && !fate.hp) || now < (fate ? Math.min(back, arrives(b) + fate.outAt * 1000 + b.way) : back)) out.set(f.id, null);
      });
    }
    if (b.hall === hall && b.met && now >= arrives(b)) {
      b.met.defenders.forEach((f, k) => {
        const fate = fateOf(b, b.army.length + k)!;
        if (!fate.hp || now < arrives(b) + fate.outAt * 1000) out.set(f.id, { x: fate.x, y: fate.y });
      });
    }
  }
  return out;
}

/** What a battle did to those of one side who were hurt: person, hit points left, and when (server seconds). */
export function tollOf(b: Battle, attackers: boolean): { id: number; hp: number; t: number }[] {
  if (!b.met) return [];
  const { fates, defenders } = b.met;
  const who = attackers ? b.army : defenders;
  const from = attackers ? 0 : b.army.length;
  return who.flatMap((f, k) => {
    const fate = fates[from + k];
    return fate.hp < f.hp ? [{ id: f.id, hp: fate.hp, t: arrives(b) / 1000 + fate.hurtAt }] : [];
  });
}

/** The weapons that come home with an army: those of the dead stay where they fell. */
export const armsHome = (b: Battle): Arms => armsOf(b.army.filter((_, k) => !b.met || b.met.fates[k].hp > 0));

/** How many of each side were killed, and how many ran home wounded. */
export function losses(b: Battle): { dead: [number, number]; hurt: [number, number] } {
  const out = { dead: [0, 0], hurt: [0, 0] } as { dead: [number, number]; hurt: [number, number] };
  b.met?.fates.forEach((f, k) => {
    const side = k < b.army.length ? 0 : 1;
    if (!f.hp) out.dead[side]++;
    else if (f.outAt < b.met!.seconds) out.hurt[side]++;
  });
  return out;
}

/** How strong fighters are together: what they strike, times what they stand. */
export function mightOf(who: readonly { hp: number; arm: number }[]): number {
  let blows = 0;
  let stands = 0;
  for (const f of who) {
    const s = strikeOf(f.arm);
    blows += s.harm / s.every;
    stands += Math.max(0, f.hp);
  }
  return Math.sqrt(blows * stands);
}

// Where, to draw

/** A fighter to draw: cells from the middle cell of the hall attacked (its north-west corner). */
export interface Figure {
  /** Of the army, or else of the defenders. */
  attacker: boolean;
  fighter: Fighter;
  x: number;
  y: number;
  hp: number;
  dead: boolean;
  alpha: number;
  /** Walking, and striking just now. */
  walks: boolean;
  strikes: boolean;
}

const courses = new Map<string, Course>();
/** The whole battle, worked out once. */
export function courseOf(b: Battle, angle: number): Course | null {
  if (!b.met) return null;
  let c = courses.get(b.id);
  if (!c) {
    if (courses.size > 20) courses.clear();
    courses.set(b.id, (c = fight(b.army, b.met.defenders, b.met.ground, angle, b.met.sally, b.id)));
  }
  return c;
}

/** How long the dead lie on the field (milliseconds). */
const LIE_MS = 30 * 60_000;
const ease = (v: number) => Math.min(1, Math.max(0, v));

/** Everyone of a battle to draw at `now`; `gap` how far the attackers' hall is from the one attacked (cells east and south). */
export function figuresOf(b: Battle, gap: { dx: number; dy: number }, now: number): Figure[] {
  const out: Figure[] = [];
  const far = Math.hypot(gap.dx, gap.dy) || 1;
  const [fx, fy] = [gap.dx / far, gap.dy / far];
  const angle = Math.atan2(gap.dy, gap.dx);
  const lanes = Math.max(3, Math.ceil(Math.sqrt(b.army.length * 1.5)));
  const order = b.army.map((f, k) => ({ f, k })).sort((a, c) => Number(a.f.arm === BOW) - Number(c.f.arm === BOW) || a.k - c.k);
  const place = new Map(order.map(({ k }, at) => [k, rankAt(at, lanes, fx, fy)] as const));
  /** Between home (0) and the field by the hall (1). */
  const between = (k: number, s: number, end: [number, number] = place.get(k)!): [number, number] => {
    const f = b.army[k];
    const [x, y] = place.get(k)!;
    // In ranks all the way: only at its two ends does each go to and from their own place.
    const home: [number, number] = [gap.dx + f.x, gap.dy + f.y];
    const start: [number, number] = [x + fx * Math.max(0, far - 24), y + fy * Math.max(0, far - 24)];
    const near = Math.min(0.5, 8 / Math.max(8, far));
    if (s < near) {
      const u = s / near;
      return [home[0] + (start[0] + (x - start[0]) * near - home[0]) * u, home[1] + (start[1] + (y - start[1]) * near - home[1]) * u];
    }
    const [mx, my] = [start[0] + (x - start[0]) * s, start[1] + (y - start[1]) * s];
    const u = ease((s - (1 - near)) / near);
    return [mx + (end[0] - x) * u, my + (end[1] - y) * u];
  };
  const add = (attacker: boolean, fighter: Fighter, [x, y]: readonly [number, number], hp: number, more: Partial<Figure> = {}) => out.push({ attacker, fighter, x, y, hp, dead: false, alpha: 1, walks: true, strikes: false, ...more });
  const due = arrives(b);
  if (b.back !== null) {
    const turned = ease((b.back - b.at) / b.way);
    const s = turned * (1 - ease((now - b.back) / Math.max(1, b.back - b.at)));
    if (now < homeAt(b)) b.army.forEach((f, k) => add(true, f, between(k, s), f.hp));
    return out;
  }
  if (now < due || !b.met) {
    const s = ease((now - b.at) / b.way);
    // An army nobody has met yet waits where it is.
    if (now >= b.at) b.army.forEach((f, k) => add(true, f, between(k, s), f.hp, { walks: s < 1 }));
    return out;
  }
  const t = (now - due) / 1000;
  const c = courseOf(b, angle);
  if (!c) return out;
  const everyone = [...b.army, ...b.met.defenders];
  everyone.forEach((f, k) => {
    const attacker = k < b.army.length;
    const fate = b.met!.fates[k];
    if (!fate.hp && t >= fate.outAt) {
      if (now - due - fate.outAt * 1000 < LIE_MS) add(attacker, f, [fate.x, fate.y], 0, { dead: true, walks: false });
      return;
    }
    if (t < fate.outAt) {
      const s = seenAt(c, k, t);
      if (s.state === DEAD || s.state === OUT) return;
      add(attacker, f, [s.x, s.y], s.hp, { strikes: s.struck < 0.45, walks: s.struck > 1.2 });
      return;
    }
    if (!attacker) return;
    const s = 1 - ease((now - due - fate.outAt * 1000) / b.way);
    if (s > 0) add(true, f, between(k, s, [fate.x, fate.y]), fate.hp);
  });
  return out;
}

// What the log says

/** Before and after the other player's name; `mine`: the player attacked. */
export function battleText(b: Battle, mine: boolean, now: number, clock: (t: number) => string): [string, string] | null {
  const phase = phaseOf(b, now);
  if (b.back !== null) return mine ? ['Ви відкликали військо, що йшло на місто гравця ', ''] : ['', ' відкликав військо, що йшло на ваше місто'];
  if (phase === 'out') return mine ? ['Ваше військо йде на місто гравця ', `. Буде там о ${clock(arrives(b))}`] : ['Військо гравця ', ` йде на ваше місто: ${b.army.length}. Буде тут о ${clock(arrives(b))}`];
  if (phase === 'waits' || phase === 'fight') return mine ? ['Йде бій за ратушу гравця ', ''] : ['Йде бій за вашу ратушу з військом гравця ', ''];
  const { dead, hurt } = losses(b);
  const lost = (side: 0 | 1) => (dead[side] || hurt[side] ? `загинуло ${dead[side]}, поранено ${hurt[side]}` : 'без втрат');
  const sum = `. У вас: ${lost(mine ? 0 : 1)}. У ворога: ${lost(mine ? 1 : 0)}`;
  if (mine) return b.met!.taken ? ['Перемога! Ваше військо пробилося в ратушу гравця ', sum] : ['Ваше військо не змогло взяти ратушу гравця ', sum];
  return b.met!.taken ? ['Військо гравця ', ` пробилося у вашу ратушу${sum}`] : ['Ваше військо відстояло ратушу від гравця ', sum];
}
