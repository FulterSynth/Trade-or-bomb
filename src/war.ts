import { type Arms, armsOf, type Course, DEAD, type Fate, FIELD_FROM, fight, type Fighter, FLEE_AT, GROUND_CHARS, inRanks, OUT, rankAt, SECOND_FROM, seenAt, strikeOf } from './battle';
import type { Point } from './buildings';
import { SPEAR, SWORD } from './items';
import { Column, type Land, wayBetween } from './march';
import { along, curve, lengthOf } from './routes';
import { hash } from './trees';
import { PROTEST } from './capture';
import { wrapDx } from './territory';
import { CORE_CELLS } from './cells';

// Armies sent against the cities of countries at war with one's own (see
// relations.ts), and the general.
//
// The general (генерал) lives by the town hall: a soldier posted there, kept
// in staff/ by the hall's middle cell with what the army is to do first:
// DEFEND or ATTACK. Defending, it keeps by its town hall and strikes whoever
// comes for it. Attacking, it goes out to meet them, and the general sends it
// against a city of the enemy whenever it is the stronger one. The general
// gives the orders and the weapons and stays at home: the commanders of the
// barracks lead the army (see army.ts).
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
//
// An army that broke into a town hall stays there: the city is its country's
// (see capture.ts). Soldiers are moved between the cities of a country the
// same way (MOVE), and stay till they are called home. All of them remain
// people of the city they came from, eat of its food, and defend the one they
// are in as its guests. Those who rise against their conqueror (RISING) are
// an army that sets out in the very city it storms.

/** Where a general is kept among the workers and soldiers wanted: the middle cell of the hall's square, where nothing is ever built. */
export const GENERAL_POST = (CORE_CELLS - 1) / 2;
export const DEFEND = 1;
export const ATTACK = 2;
export type Stance = typeof DEFEND | typeof ATTACK;
export const stanceOf = (staff: ReadonlyMap<number, number> | null | undefined): Stance | null => {
  const v = staff?.get(GENERAL_POST) ?? 0;
  return v === DEFEND || v === ATTACK ? v : null;
};

/** How fast an army goes, somewhat brisker than people about their work (cells a second), and the shortest and the longest it is on its way, wherever to (milliseconds). */
const MARCH = 1.5;
/** What it takes them to come together before they set out (cells of the way). */
const SET_OUT = 10;
export const MARCH_LEAST = 20_000;
export const MARCH_MOST = 10 * 60_000;
/** `long`: how long the way is with everything it goes round (see roadOf); left out, about as long as it is straight. */
export const marchTime = (from: { col: number; row: number }, to: { col: number; row: number }, long = Math.hypot(wrapDx(to.col - from.col), to.row - from.row) - FIELD_FROM): number =>
  Math.round(Math.max(MARCH_LEAST, Math.min(MARCH_MOST, ((long + SET_OUT) / MARCH) * 1000)));
/** The road of an army of `lanes` abreast to the field before a hall from its own, `gap` as for figuresOf. */
export function roadOf(land: Land | null, gap: { dx: number; dy: number }, lanes = 1): Column {
  const angle = Math.atan2(gap.dy, gap.dx);
  const [fx, fy] = [Math.cos(angle), Math.sin(angle)];
  const spot = (x: number, y: number): Point => land?.free(x, y) ?? [x, y];
  return new Column(land, spot(gap.dx + 0.5 - 3.5 * fx, gap.dy + 0.5 - 3.5 * fy), spot(0.5 + FIELD_FROM * fx, 0.5 + FIELD_FROM * fy), ((lanes - 1) / 2) * 0.75);
}
/** Whoever has fewer hit points is not sent anywhere, nor waits for the enemy. */
export const FIT = 40;
/** The most fighters of either side. */
export const MOST_FIGHTERS = 200;
/** How long the log tells of a battle, and how long it is kept (milliseconds). */
export const BATTLE_SHOWN = 3 * 24 * 3600_000;
/** A general waits this long after an army of theirs came back before sending the next (milliseconds), and sends it when it is this much stronger than the enemy's. */
export const GENERAL_RESTS = 10 * 60_000;
export const STRONGER = 1.2;

/** What an army is out for: a battle (nothing stored), to stay in another city of its own side, or an uprising. */
export const ASSAULT = 0;
export const MOVE = 1;
export const RISING = 2;
/** Soldiers sent to an ally's city, to defend it till they are called home. */
export const AID = 3;

/** Which armies staying in a city defended it along with its own people, and how many of each: they are listed after them, in this order. */
export type Guests = readonly { id: string; n: number }[];

export interface Battle {
  id: string;
  kind: typeof ASSAULT | typeof MOVE | typeof RISING | typeof AID;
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
  met: { defenders: Fighter[]; guests: Guests; sally: boolean; ground: string; seconds: number; taken: boolean; fates: Fate[] } | null;
  /** The city was taken, and the army stays there. */
  holds: boolean;
  /** When an army that stayed in a city left it. */
  left: number | null;
  /** The attacking country has its dead and wounded counted; the defending one; those the armies staying there are of, by these; the weapons are back. */
  told: boolean;
  foeTold: boolean;
  guestsTold: ReadonlySet<string>;
  /** The weapons of those killed lie by the town hall. */
  looted: boolean;
  home: boolean;
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Fighters in the database's form: number, hit points, weapon, x and y (tenths of a cell) and 1 for the general. */
export const encodeFighters = (who: readonly Fighter[]): string => who.map((f) => [f.id, Math.round(f.hp), f.arm, Math.round(f.x * 10), Math.round(f.y * 10), f.leads ? 1 : 0].join(',')).join(';');
export function decodeFighters(text: unknown): Fighter[] | null {
  if (typeof text !== 'string') return null;
  const out: Fighter[] = [];
  for (const part of text.split(';')) {
    if (!part) continue;
    const v = part.split(',').map(Number);
    if (v.length !== 6 || !v.every(Number.isInteger)) return null;
    out.push({ id: v[0], hp: v[1], arm: v[2], x: v[3] / 10, y: v[4] / 10, leads: v[5] === 1 });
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

export const encodeGuests = (guests: Guests): string => guests.map((g) => `${g.id}:${g.n}`).join(';');
function decodeGuests(text: unknown): Guests {
  if (typeof text !== 'string') return [];
  return text.split(';').flatMap((part) => {
    const [id, n] = part.split(':');
    return id && Number.isInteger(Number(n)) ? [{ id, n: Number(n) }] : [];
  });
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
    defenders && course && typeof v.g === 'string' && v.g.length === GROUND_CHARS && course.fates.length === army.length + defenders.length ? { defenders, guests: decodeGuests(v.o), sally: v.p === ATTACK, ground: v.g, ...course } : null;
  const kind = v.k === MOVE ? MOVE : v.k === RISING ? RISING : v.k === AID ? AID : ASSAULT;
  return { id, kind, uid: v.u, from: v.f, foe: v.v, hall: v.h, at: v.s, way: v.m, army, back: isNum(v.c) ? v.c : null, met, holds: v.rc === true, left: isNum(v.z) ? v.z : null, told: v.ra === true, foeTold: v.rd === true, guestsTold: new Set(Object.keys((v.rg ?? {}) as object)), looted: v.rl === true, home: v.rb === true };
}

// When

/** When the army is at the hall (server milliseconds); Infinity when it was called back. */
export const arrives = (b: Battle): number => (b.back !== null ? Infinity : b.at + b.way);
/** Whether an army goes to stay in a city of its own side or of an ally, not against it. */
export const visits = (b: Pick<Battle, 'kind'>): boolean => b.kind === MOVE || b.kind === AID;
/** When its battle is over; as it comes to the hall when there was none (Infinity: not known yet, or called back). */
export const doneAt = (b: Battle): number => (b.met ? arrives(b) + b.met.seconds * 1000 : visits(b) ? arrives(b) : Infinity);
/** From when an army stays in the city it went to: having taken it, or sent there to stay; null when it does not. */
export function staysFrom(b: Battle): number | null {
  if (b.back !== null || (b.met && !b.met.taken) || (b.kind === ASSAULT && !b.holds)) return null;
  const from = doneAt(b);
  return from < Infinity ? from : null;
}
/** Whether it stays there at `now`. */
export function stays(b: Battle, now: number): boolean {
  const from = staysFrom(b);
  return from !== null && now >= from && (b.left === null || now < b.left);
}
/** The way home: those risen are there. */
export const wayBack = (b: Battle): number => (b.kind === RISING ? 0 : b.way);
/** When it is home again, all of it (Infinity: not known yet, or it stays). */
export function homeAt(b: Battle): number {
  if (b.back !== null) return b.back + Math.max(0, b.back - b.at);
  const from = staysFrom(b);
  if (from !== null) return b.left === null ? Infinity : Math.max(from, b.left) + wayBack(b);
  return b.met ? doneAt(b) + wayBack(b) : Infinity;
}
/** How things stand with an army at `now`. */
export type Phase = 'out' | 'waits' | 'fight' | 'stays' | 'back' | 'over';
export function phaseOf(b: Battle, now: number): Phase {
  if (now >= homeAt(b)) return 'over';
  if (b.back !== null) return 'back';
  if (now < arrives(b)) return 'out';
  if (stays(b, now)) return 'stays';
  if (!b.met) return visits(b) ? 'back' : 'waits';
  return now < doneAt(b) ? 'fight' : 'back';
}

const fateOf = (b: Battle, k: number): Fate | null => b.met?.fates[k] ?? null;

/** How many of the defenders are people of the city itself: they are listed first. */
export const ownDefenders = (b: Battle): number => (b.met ? b.met.defenders.length - b.met.guests.reduce((n, g) => n + g.n, 0) : 0);

/** The defenders of a battle who were of an army staying there, with what became of them. */
export function guestsIn(m: Battle, id: string): { f: Fighter; fate: Fate }[] {
  if (!m.met) return [];
  let at = ownDefenders(m);
  for (const g of m.met.guests) {
    if (g.id === id) return m.met.defenders.slice(at, at + g.n).map((f, k) => ({ f, fate: m.met!.fates[m.army.length + at + k] }));
    at += g.n;
  }
  return [];
}

/** The battles an army fought in the city it stayed in. */
const foughtAsGuest = (battles: Iterable<Battle>, b: Battle): Battle[] => [...battles].filter((m) => m.hall === b.hall && !!m.met?.guests.some((g) => g.id === b.id));

const gaveUp = (fate: Fate, m: Battle): boolean => fate.outAt < m.met!.seconds || fate.hp <= FLEE_AT;

/** Who of an army is with it no more, by number, and when they are home again (Infinity: killed). */
export function lostOf(battles: Iterable<Battle>, b: Battle): Map<number, number> {
  const lost = new Map<number, number>();
  b.met?.fates.slice(0, b.army.length).forEach((fate, k) => {
    if (!fate.hp) lost.set(b.army[k].id, Infinity);
    else if (gaveUp(fate, b)) lost.set(b.army[k].id, arrives(b) + fate.outAt * 1000 + wayBack(b));
  });
  for (const m of foughtAsGuest(battles, b))
    for (const { f, fate } of guestsIn(m, b.id)) {
      if (!fate.hp) lost.set(f.id, Infinity);
      else if (gaveUp(fate, m)) lost.set(f.id, arrives(m) + fate.outAt * 1000 + wayBack(b));
    }
  return lost;
}

/** Those of an army who are still with it: neither killed nor run home (as told by battles met by now, even one still going on). */
export function membersOf(battles: Iterable<Battle>, b: Battle): Fighter[] {
  const lost = lostOf(battles, b);
  return b.army.filter((f) => !lost.has(f.id));
}

/** The armies staying in a city at `now`. */
export const guestsAt = (battles: Iterable<Battle>, hall: string, now: number): Battle[] => [...battles].filter((b) => b.hall === hall && stays(b, now)).sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));

/** Those of a hall's country who are not about it at `now`, since they are off with an army or fight for the hall; where whoever defended it was last seen, null for the others. */
export function outOf(battles: Iterable<Battle>, hall: string, now: number): Map<number, { x: number; y: number } | null> {
  const all = [...battles];
  const out = new Map<number, { x: number; y: number } | null>();
  for (const b of all) {
    if (b.from === hall && now >= b.at) {
      const back = homeAt(b);
      const lost = lostOf(all, b);
      // The wounded are home before the rest; the dead never.
      for (const f of b.army) if (now < Math.min(back, lost.get(f.id) ?? Infinity) || lost.get(f.id) === Infinity) out.set(f.id, null);
    }
    if (b.hall === hall && b.met && now >= arrives(b)) {
      b.met.defenders.slice(0, ownDefenders(b)).forEach((f, k) => {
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
  const who = attackers ? b.army : defenders.slice(0, ownDefenders(b));
  const from = attackers ? 0 : b.army.length;
  return tally(b, who.map((f, k) => ({ f, fate: fates[from + k] })));
}
const tally = (b: Battle, who: { f: Fighter; fate: Fate }[]) => who.flatMap(({ f, fate }) => (fate.hp < f.hp ? [{ id: f.id, hp: fate.hp, t: arrives(b) / 1000 + fate.hurtAt }] : []));
/** The same of an army that stayed in the city attacked. */
export const guestToll = (b: Battle, id: string) => tally(b, guestsIn(b, id));

/** The weapons that come home with an army: those of the dead stay where they fell. */
export function armsHome(b: Battle, battles: Iterable<Battle> = []): Arms {
  const lost = lostOf(battles, b);
  return armsOf(b.army.filter((f) => lost.get(f.id) !== Infinity));
}

/** The weapons that lie by the town hall after a battle: of the attackers killed, and of the guests. */
export function lootOf(b: Battle): Arms {
  if (!b.met) return {};
  const { defenders, fates } = b.met;
  const own = ownDefenders(b);
  return armsOf([...b.army.filter((_, k) => !fates[k].hp), ...defenders.filter((_, k) => k >= own && !fates[b.army.length + k].hp)]);
}

/** The uprising that holds or fights for a city's town hall, and when its people are free, unless they are put down (null: they do not have the hall yet, or no more). */
export function protestOf(b: Battle | null | undefined, now: number): { from: number; due: number } | null {
  if (!b || b.kind !== RISING || !stays(b, now)) return null;
  const from = staysFrom(b)!;
  return { from, due: from + PROTEST };
}

/** Whether an army sent to a city its people hold is on its way there by `due` or fights them: whether they are free waits for how that ends. */
export const contested = (battles: Iterable<Battle>, rising: Battle, due: number, now: number): boolean =>
  [...battles].some((m) => m.kind === MOVE && m.hall === rising.hall && m.back === null && arrives(m) > doneAt(rising) && arrives(m) <= due && (!m.met || m.met.taken || now < doneAt(m)));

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

/** How strong fighters are together: what they strike, times what they stand. In a big army the spears of the second rank do as much as swords there would. */
export function mightOf(who: readonly { hp: number; arm: number }[]): number {
  let blows = 0;
  let stands = 0;
  for (const f of who) {
    const s = strikeOf(f.arm === SPEAR && who.length >= SECOND_FROM ? SWORD : f.arm);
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

/** Where those who storm a hall come from (radians, see fight): their own country, or the south when they are of the city itself. */
export const comesFrom = (b: Pick<Battle, 'kind'>, gap: { dx: number; dy: number }): number => (b.kind === RISING ? Math.PI / 2 : Math.atan2(gap.dy, gap.dx));

/** The ways of an army over the land as it was when they were found: its road, and each one's own to it, from it, and about the hall. */
interface Ways {
  land: Land | null;
  column: Column | null;
  /** Where each stands as the battle begins. */
  place: Map<number, Point>;
  legs: Map<string, { line: Point[]; long: number }>;
}
const ways = new Map<string, Ways>();
/** How fast those by the hall go to their posts (cells a second). */
const POST_PACE = 1.5;
/** How long those who stay in a city are about one place there before they stroll on to another (milliseconds), and how fast (cells a second). */
const STROLL_EVERY = 28_000;
const STROLL_PACE = 0.9;
/** How many places further in the list each next one is: no two go to the same. */
const STROLL_ON = 5;
/** Where somebody is, and whether they are walking. */
type Spot = readonly [x: number, y: number, walks: boolean];

/** Everyone of a battle to draw at `now`; `land`: what stands about, which they go round; `stay`: free places round the hall for those who stay there, from which of them on, and who left them; `gap` how far the attackers' hall is from the one attacked (cells east and south). */
export function figuresOf(b: Battle, gap: { dx: number; dy: number }, now: number, stay: { posts: readonly (readonly [number, number])[]; from: number; gone: ReadonlySet<number> } | null = null, land: Land | null = null): Figure[] {
  const out: Figure[] = [];
  const angle = comesFrom(b, gap);
  const [fx, fy] = [Math.cos(angle), Math.sin(angle)];
  const lanes = Math.max(3, Math.ceil(Math.sqrt(b.army.length * 1.5)));
  const order = inRanks(b.army);
  const slot = new Map(order.map(({ k }, at) => [k, at] as const));
  let way = ways.get(b.id);
  if (!way || way.land !== land) {
    if (ways.size > 40) ways.clear();
    const place = new Map(order.map(({ k }, at): [number, Point] => {
      const [x, y] = rankAt(at, lanes, fx, fy);
      return [k, land?.free(x, y) ?? [x, y]];
    }));
    ways.set(b.id, (way = { land, column: null, place, legs: new Map() }));
  }
  const { legs, place } = way;
  const leg = (name: string, from: Point, to: Point) => {
    const id = [...from, ...to].map((v) => Math.round(v * 20)).join() + name;
    let it = legs.get(id);
    if (!it) {
      if (legs.size > 3000) legs.clear();
      const line = curve(wayBetween(land, from, to), 0.6);
      legs.set(id, (it = { line, long: lengthOf(line) }));
    }
    return it;
  };
  /** Where somebody is on the way from one place to another, `s` of it (0 to 1) behind them. */
  const going = (name: string, from: Point, to: Point, s: number): Point => {
    const { line, long } = leg(name, from, to);
    const p = along(line, long * s);
    return [p.x, p.y];
  };
  /** Between home (0) and the field by the hall (1), and whether they are walking then. */
  const between = (k: number, s: number, end: Point = place.get(k)!): Spot => {
    const f = b.army[k];
    // Those who rise come together from wherever they were.
    if (b.kind === RISING) {
      const { long } = leg('rise', [f.x, f.y], place.get(k)!);
      const gone = ease((s * b.way * MARCH) / 1000 / Math.max(0.1, long));
      return [...going('rise', [f.x, f.y], place.get(k)!, gone), gone < 1];
    }
    // Everyone goes on their own, each at a place of theirs in the crowd that shifts a little as they go, the commanders ahead.
    const column = (way.column ??= roadOf(land, gap, lanes));
    const at = slot.get(k)!;
    const own = (n: number) => hash(f.id, n, 0x3a7c) / 2 ** 32;
    const { long } = column;
    const deep = (Math.floor(at / lanes) + (at % lanes) / lanes + 0.7 * own(1)) * 0.85;
    const aside = ((lanes - 1) / 2 - (at % lanes)) * 0.8 + 0.6 * (own(2) - 0.5);
    const on = (u: number): Point => column.at(u - deep + 0.7 * Math.sin(u * 0.13 + 7 * own(3)), aside + 0.45 * Math.sin(u * (0.19 + 0.1 * own(4)) + 7 * own(5)));
    const joined = Math.min(8 + b.army.length / 4, long * 0.4);
    const parted = long - Math.min(6, long * 0.2);
    // First from where they were to the others: whoever is near sets out later.
    const u = s * (long + SET_OUT) - SET_OUT;
    const done = (far: number, room: number, gone: number) => (far >= room ? gone / room : gone / Math.max(0.1, far));
    if (u < joined) {
      const [from, to]: [Point, Point] = [[gap.dx + f.x, gap.dy + f.y], on(joined)];
      const far = leg('home', from, to).long;
      const left = done(far, joined + SET_OUT, joined - u);
      return [...going('home', from, to, 1 - ease(left)), left < 1];
    }
    if (u <= parted) return [...on(u), true];
    const gone = done(leg('field', on(parted), end).long, long - parted, u - parted);
    return [...going('field', on(parted), end, ease(gone)), gone < 1];
  };
  const add = (attacker: boolean, fighter: Fighter, [x, y, walks = true]: readonly [number, number, boolean?], hp: number, more: Partial<Figure> = {}) => out.push({ attacker, fighter, x, y, hp, dead: false, alpha: 1, walks, strikes: false, ...more });
  const due = arrives(b);
  if (b.back !== null) {
    const turned = ease((b.back - b.at) / b.way);
    const s = turned * (1 - ease((now - b.back) / Math.max(1, b.back - b.at)));
    if (now < homeAt(b)) b.army.forEach((f, k) => add(true, f, between(k, s), f.hp));
    return out;
  }
  const since = staysFrom(b);
  if (since !== null && now >= since) {
    // They stand round the town hall, till they go home.
    const { posts, from, gone } = stay ?? { posts: [], from: 0, gone: new Set<number>() };
    const back = b.left === null ? 0 : ease((now - b.left) / Math.max(1, wayBack(b)));
    if (back >= 1) return out;
    let at = from;
    b.army.forEach((f, k) => {
      if (gone.has(f.id) || (b.met && b.met.fates[k].hp <= 0)) return;
      const base = at++;
      const post = (n: number): Point => (posts.length ? [...posts[(base + n * STROLL_ON) % posts.length]] : [0.5 + 3 * Math.cos(k), 0.5 + 3 * Math.sin(k)]);
      const from: Point = b.met ? [b.met.fates[k].x, b.met.fates[k].y] : place.get(k)!;
      const hp = b.met?.fates[k].hp ?? f.hp;
      const paced = (name: string, a: Point, to: Point, ms: number, pace: number): Spot => {
        const gone = ease(((ms / 1000) * pace) / Math.max(0.1, leg(name, a, to).long));
        return [...going(name, a, to, gone), gone < 1];
      };
      /** To a place by the hall, and now and then on to another. */
      const about = (t: number): Spot => {
        const n = b.kind === RISING || !posts.length ? 0 : Math.floor((t - since) / STROLL_EVERY - 1 - hash(f.id, 6, 0x3a7c) / 2 ** 32);
        if (n < 1) return paced('post', from, post(0), t - since, POST_PACE);
        const began = since + (n + 1 + hash(f.id, 6, 0x3a7c) / 2 ** 32) * STROLL_EVERY;
        return paced('stroll', post(n - 1), post(n), t - began, STROLL_PACE);
      };
      if (back > 0) {
        const [x, y] = about(b.left!);
        add(true, f, between(k, 1 - back, [x, y]), hp);
      } else {
        const [x, y, walks] = about(now);
        // Rioters do not stand still.
        const t = now / 1000;
        const [rx, ry] = b.kind === RISING ? [0.3 * Math.sin(1.7 * t + k * 2.1), 0.3 * Math.sin(2.3 * t + k * 1.3)] : [0, 0];
        add(true, f, [x + rx, y + ry, walks || b.kind === RISING], hp);
      }
    });
    return out;
  }
  if (now < due || !b.met) {
    const s = ease((now - b.at) / b.way);
    // An army nobody has met yet waits where it is.
    if (now >= b.at) b.army.forEach((f, k) => add(true, f, between(k, s), f.hp));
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
    if (b.kind === RISING) return;
    const s = 1 - ease((now - due - fate.outAt * 1000) / b.way);
    if (s > 0) add(true, f, between(k, s, [fate.x, fate.y]), fate.hp);
  });
  return out;
}

// What the log says

/** Before and after the other player's name; `mine`: the player attacked. Of soldiers moved and of an uprising in a city of theirs, the city's name stands there instead (see namesCity). */
export function battleText(b: Battle, mine: boolean, now: number, clock: (t: number) => string): [string, string] | null {
  const phase = phaseOf(b, now);
  if (b.kind !== ASSAULT) return homeText(b, mine, now, clock);
  if (b.back !== null) return mine ? ['Ви відкликали військо, що йшло на місто гравця ', ''] : ['', ' відкликав військо, що йшло на ваше місто'];
  if (phase === 'out') return mine ? ['Ваше військо йде на місто гравця ', `. Буде там ${clock(arrives(b))}`] : ['Військо гравця ', ` йде на ваше місто: ${b.army.length}. Буде тут ${clock(arrives(b))}`];
  if (phase === 'waits' || phase === 'fight') return mine ? ['Йде бій за ратушу гравця ', ''] : ['Йде бій за вашу ратушу з військом гравця ', ''];
  const sum = `. ${lossText(b, mine)}`;
  if (mine) return b.holds ? ['Перемога! Ваше військо взяло місто гравця ', sum] : b.met!.taken ? ['Перемога! Ваше військо пробилося в ратушу гравця ', sum] : ['Ваше військо не змогло взяти ратушу гравця ', sum];
  return b.holds ? ['Ваше місто захопив ', sum] : b.met!.taken ? ['Військо гравця ', ` пробилося у вашу ратушу${sum}`] : ['Ваше військо відстояло ратушу від гравця ', sum];
}

function lossText(b: Battle, mine: boolean): string {
  const { dead, hurt } = losses(b);
  const lost = (side: 0 | 1) => (dead[side] || hurt[side] ? `загинуло ${dead[side]}, поранено ${hurt[side]}` : 'без втрат');
  return `У вас: ${lost(mine ? 0 : 1)}. У ворога: ${lost(mine ? 1 : 0)}`;
}

/** What the log tells an ally of whoever is attacked; `who`: the attacker's name. The name of the ally stands between. */
export function allyText(b: Battle, who: string, now: number, clock: (t: number) => string): [string, string] | null {
  if (b.kind !== ASSAULT || b.back !== null) return null;
  const phase = phaseOf(b, now);
  if (phase === 'out') return ['На місто вашого союзника ', ` йде військо гравця ${who}: ${b.army.length}. Буде там ${clock(arrives(b))}`];
  if (phase === 'waits' || phase === 'fight') return ['Йде бій за ратушу вашого союзника ', ` з військом гравця ${who}`];
  return b.met!.taken ? ['Місто вашого союзника ', ` взяв ${who}`] : ['Союзник ', ` відбився від війська гравця ${who}`];
}

/** Whether what is told of a battle names the city it is for instead of the other player. */
export const namesCity = (b: Battle, mine: boolean): boolean => b.kind === MOVE || (b.kind === RISING && !mine);

/** The same of an army sent to another city of its own side, and of an uprising (`mine`: the player's people rose). */
function homeText(b: Battle, mine: boolean, now: number, clock: (t: number) => string): [string, string] | null {
  const phase = phaseOf(b, now);
  if (b.kind === AID) {
    if (b.back !== null || b.left !== null) return mine ? ['Ваше військо повертається від союзника ', ''] : ['Військо союзника ', ' пішло додому'];
    if (phase === 'out') return mine ? ['Ваше військо йде на допомогу союзнику ', `. Буде там ${clock(arrives(b))}`] : ['Вам на допомогу йде військо союзника ', `: ${b.army.length}. Буде тут ${clock(arrives(b))}`];
    return mine ? ['Ваше військо захищає місто союзника ', ''] : ['Ваше місто захищає військо союзника ', `: ${b.army.length}`];
  }
  if (b.kind === MOVE) {
    if (b.back !== null) return ['Військо, що йшло в ', ', повертається'];
    if (phase === 'out') return ['Ваше військо йде в ', `. Буде там ${clock(arrives(b))}`];
    if (!b.met) return ['Ваше військо прийшло в ', ''];
    if (phase === 'fight') return ['Ваше військо б\'ється з повстанцями: ', ''];
    return b.met.taken ? ['Повстання придушено: ', `. ${lossText(b, true)}`] : ['Ваше військо не здолало повстанців: ', `. ${lossText(b, true)}`];
  }
  if (phase === 'out') return mine ? ['Ваш народ повстав проти гравця ', ` і збирається біля ратуші: ${b.army.length}`] : ['Повстання: ', `. Проти вас збираються ${b.army.length}`];
  if (phase === 'waits' || phase === 'fight') return mine ? ['Повстанці б\'ються за ратушу з військом гравця ', ''] : ['Повстанці б\'ються за ратушу: ', ''];
  const held = b.left === null ? Infinity : b.left - doneAt(b);
  if (phase === 'stays') return mine ? ['Ратуша у ваших повстанців. Воля від гравця ', ` ${clock(doneAt(b) + PROTEST)}, якщо їх не придушать`] : ['Ратуша в руках повстанців: ', `. Місто буде вільне ${clock(doneAt(b) + PROTEST)}, якщо не послати військо`];
  if (b.met!.taken && held >= PROTEST) return mine ? ['Воля! Ваше місто вільне від гравця ', `. ${lossText(b, true)}`] : ['Повстання перемогло, місто вільне: ', `. ${lossText(b, false)}`];
  return mine ? ['Ваше повстання придушив ', `. ${lossText(b, true)}`] : ['Повстання придушено: ', `. ${lossText(b, false)}`];
}
