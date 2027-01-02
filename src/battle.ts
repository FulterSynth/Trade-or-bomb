import { hashString } from './work';
import { BOW, SPEAR, SWORD } from './items';
import { BOW_NEAR, isWeapon, WEAPON_HARM } from './smithy';
import { HANDS } from './animals';
import { CORE_CELLS, CORE_SIDE } from './cells';
import { isPasture, layoutOf, PASTURE_PLAN, type ZoneGrid } from './zones';

// A battle for a town hall: the attackers come up from the side of their own
// country and make for the hall, its defenders keep them from it. Everybody
// strikes whoever is in reach: swordsmen in front, spearmen over their
// shoulders from the second rank, archers from behind them all. Whoever is
// down to FLEE_AT hit points runs home, and whoever has none left is dead
// for good. The attackers win once no defender is left standing and one of
// theirs is in the hall.
//
// The whole battle follows from who fights, what stands in the way and its
// number: every browser works out the same one from what is stored (see
// war.ts), so that all see the same blows, with nobody there to run it too.
//
// Places are in cells from the north-west corner of the hall's middle cell,
// as the people of its country have them (see people.ts).

/** Hit points at which a fighter runs home. */
export const FLEE_AT = 20;
/** Steps of a battle, and the frames kept of it to draw (seconds). */
const STEP = 0.25;
const FRAME = 0.5;
/** No battle lasts longer (seconds): attackers who did not get in by then go home. */
const LONGEST = 15 * 60;
/** Seconds the attackers are in the hall before it is over. */
const HOLD = 6;
/** How fast they run, and the wounded (cells a second). */
const PACE = 1.5;
const LIMP = 1.15;
/** How near fighters without a bow get to strike, at the least. */
const CLOSE = 1;
/** Archers keep at least this much farther from the enemy than the nearest of their own who fights hand to hand, and spearmen, until the swordsmen are at it, than the nearest of those. */
const BEHIND = 1.2;
const SECOND = 0.8;
/** How near (cells of the way) the enemy is to those of the first rank once they fight, and to a spearman who has to step back behind them. */
const AT_IT = 2;
const TOO_NEAR = 1.3;
/** From how far (cells of the way) attackers go for a defender rather than for the hall; from how far defenders told to defend come at them, and how far from the hall they go for it: farther than bows reach over those who come at them, or archers alone shoot them all down as they turn back. */
const GO_FOR = 7;
const COME_OUT = 7;
const LEAVE_HALL = 11;
/** Wounded running past are struck, but nobody runs after them farther than this. */
const APART = 0.55;
/** How far from the hall attackers appear, and the half width of the ground fought over. */
export const FIELD_FROM = 19.5;
const R = 22;
const W = 2 * R + 1;
const CELLS = W * W;
/** The seconds between two shots of a bow. */
const BOW_EVERY = 2;

export interface Fighter {
  id: number;
  hp: number;
  /** The weapon in their hands (a kind of thing), 0 for bare hands. */
  arm: number;
  /** Where they were as it began (cells). */
  x: number;
  y: number;
  /** A commander, who leads the army. */
  leads: boolean;
}

/** How a battle ended for a fighter: hit points left (0: dead), when they last lost any (seconds from its start), when they were out of it, and where. */
export interface Fate {
  hp: number;
  hurtAt: number;
  outAt: number;
  x: number;
  y: number;
}

export const STANDING = 0;
export const FLEEING = 1;
export const DEAD = 2;
/** Home, or off the field: no longer to be seen. */
export const OUT = 3;

export interface Course {
  /** How long it lasts (seconds). */
  seconds: number;
  /** Whether the attackers got into the hall. */
  taken: boolean;
  /** Fates of the attackers, then of the defenders, as they were listed. */
  fates: Fate[];
  /** x, y, hit points, state and the seconds since their last blow, a fighter after another, every FRAME seconds. */
  frames: Float32Array[];
}
const FIELDS = 5;

/** What a fighter does with what they hold: how hard, how far and how often they strike. */
export function strikeOf(arm: number): { harm: number; reach: number; every: number } {
  const w = isWeapon(arm) ? WEAPON_HARM[arm] : null;
  return { harm: w?.harm ?? HANDS.harm, reach: Math.max(CLOSE, w?.reach ?? 0), every: arm === BOW ? BOW_EVERY : HANDS.every };
}

// What people hold

/** Weapons by kind. */
export type Arms = { [kind: number]: number };

/** The rank somebody fights in: 0 with a sword or bare hands, 1 with a spear behind those, 2 with a bow. */
export const rankOf = (arm: number): 0 | 1 | 2 => (arm === BOW ? 2 : arm === SPEAR ? 1 : 0);
/** An army as it comes up, the commanders ahead and then rank after rank, with the place of each in it. */
export const inRanks = <T extends { arm: number; leads: boolean }>(army: readonly T[]): { f: T; k: number }[] =>
  army.map((f, k) => ({ f, k })).sort((a, b) => Number(b.f.leads) - Number(a.f.leads) || rankOf(a.f.arm) - rankOf(b.f.arm) || a.k - b.k);

/** From how many soldiers on a second rank with spears, and archers behind it, are worth it: in fewer, all of them get at the enemy anyway, and swords do best (tried out in hundreds of battles). */
export const SECOND_FROM = 20;

/** What `n` soldiers take of the weapons there are: in a big army bows for a third of them, who stand last, and spears for a third, who stand behind the swords of the rest; in a small one swords first. Whatever is left goes to those still with none. */
export function handOut(n: number, stock: Arms): Arms {
  const out: Arms = { [SWORD]: 0, [SPEAR]: 0, [BOW]: 0 };
  let left = n;
  const take = (kind: number, most: number) => {
    const k = Math.max(0, Math.min(left, most, (stock[kind] ?? 0) - out[kind]));
    out[kind] += k;
    left -= k;
  };
  if (n < SECOND_FROM) take(SWORD, n);
  take(BOW, Math.floor(n / 3));
  if (n >= SECOND_FROM) take(SPEAR, Math.floor(n / 3));
  take(SWORD, n);
  take(SPEAR, n);
  take(BOW, n);
  return out;
}

/** Each fighter with a weapon out of `arms`, the healthiest with a sword first and the weakest with a bow; the commander has the best there is. */
export function armed<T extends { hp: number; leads: boolean }>(who: readonly T[], arms: Arms): (T & { arm: number })[] {
  const order = who.map((f, k) => ({ f, k })).sort((a, b) => Number(b.f.leads) - Number(a.f.leads) || b.f.hp - a.f.hp || a.k - b.k);
  const hands = new Array<number>(who.length).fill(0);
  const swords = Math.min(order.length, arms[SWORD] ?? 0);
  const spears = Math.min(order.length - swords, arms[SPEAR] ?? 0);
  const bows = Math.min(order.length - swords - spears, arms[BOW] ?? 0);
  order.forEach(({ k }, at) => {
    if (at < swords) hands[k] = SWORD;
    else if (at < swords + spears) hands[k] = SPEAR;
    else if (at >= order.length - bows) hands[k] = BOW;
  });
  return who.map((f, k) => ({ ...f, arm: hands[k] }));
}

export function armsOf(who: readonly { arm: number }[]): Arms {
  const out: Arms = {};
  for (const f of who) if (f.arm) out[f.arm] = (out[f.arm] ?? 0) + 1;
  return out;
}

// The ground

const SIXTY_FOUR = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
/** The cells of a hall's square nobody can cross (what is built, fenced pastures, water and mountains: `code` as in march.ts), in the database's form: six a letter. */
export function groundText(zones: ZoneGrid | null, code: (dc: number, dr: number) => number = () => 1): string {
  const solid = new Uint8Array(CORE_CELLS);
  const half = (CORE_SIDE - 1) / 2;
  for (let i = 0; i < CORE_CELLS; i++) {
    const land = code((i % CORE_SIDE) - half, Math.floor(i / CORE_SIDE) - half);
    if (land < 1 || land > 3 || (zones && isPasture(zones[i]) && zones[i] !== PASTURE_PLAN)) solid[i] = 1;
  }
  if (zones) for (const b of layoutOf(zones).buildings) if (!b.planned) for (const i of b.cells) solid[i] = 1;
  let out = '';
  for (let i = 0; i < CORE_CELLS; i += 6) {
    let v = 0;
    for (let k = 0; k < 6; k++) v |= (solid[i + k] ?? 0) << k;
    out += SIXTY_FOUR[v];
  }
  return out;
}
export const GROUND_CHARS = Math.ceil(CORE_CELLS / 6);

/** Browsers differ in the last digits of a sine or a root: rounded off, so that they go on alike. */
const round = (v: number) => Math.round(v * 1024) / 1024;

const cellOf = (x: number, y: number) => {
  const c = Math.max(-R, Math.min(R, Math.floor(x))) + R;
  const r = Math.max(-R, Math.min(R, Math.floor(y))) + R;
  return r * W + c;
};
const middleOf = (i: number): [number, number] => [(i % W) - R + 0.5, Math.floor(i / W) - R + 0.5];

/** The town hall's own cells (3 × 3). */
const HALL_HALF = 1;
const isHall = (i: number) => Math.abs((i % W) - R) <= HALL_HALF && Math.abs(Math.floor(i / W) - R) <= HALL_HALF;

function solidOf(text: string): Uint8Array {
  const out = new Uint8Array(CELLS);
  const half = (CORE_SIDE - 1) / 2;
  for (let i = 0; i < CORE_CELLS; i++) {
    if (!((SIXTY_FOUR.indexOf(text[Math.floor(i / 6)] ?? 'A') >> i % 6) & 1)) continue;
    out[(Math.floor(i / CORE_SIDE) - half + R) * W + (i % CORE_SIDE) - half + R] = 1;
  }
  for (let i = 0; i < CELLS; i++) if (isHall(i)) out[i] = 1;
  return out;
}

const FAR = 1e6;
/** What it costs to break through a cell nobody can cross: only where there is no other way at all. */
const BREAK = 1000;

/** The cells one gets into the hall from. */
function doorsOf(solid: Uint8Array): number[] {
  const out: number[] = [];
  for (let i = 0; i < CELLS; i++) if (isHall(i)) for (const [dc, dr, s] of AROUND) if (s === 1 && !isHall(i + dr * W + dc) && !solid[i + dr * W + dc]) out.push(i + dr * W + dc);
  return out;
}

/** Free places close round a town hall, for those who stay there: all about it, whichever of them come first. */
export function postsRound(ground: string): (readonly [number, number])[] {
  const solid = solidOf(ground);
  const way = wayTo(doorsOf(solid), solid, new Float32Array(CELLS));
  const ring: number[] = [];
  for (let i = 0; i < CELLS; i++) {
    const far = Math.max(Math.abs((i % W) - R), Math.abs(Math.floor(i / W) - R));
    if (!solid[i] && way[i] < 3 * (HALL_HALF + 4) && far >= HALL_HALF + 2 && far <= HALL_HALF + 4) ring.push(i);
  }
  const mix = (i: number) => (Math.imul(i, 0x9e3779b1) >>> 0) % 1009;
  return ring.sort((a, b) => mix(a) - mix(b) || a - b).map(middleOf);
}
/** Steps to a neighbour: across, then aslant (only past two open cells). */
const AROUND = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, Math.SQRT2],
  [1, -1, Math.SQRT2],
  [-1, 1, Math.SQRT2],
  [-1, -1, Math.SQRT2],
] as const;

/** How far each cell is from the nearest of `from`, round what stands in the way; `through`: what a cell built on costs (left out: nobody gets across). */
function wayTo(from: readonly number[], solid: Uint8Array, out: Float32Array, through = 0): Float32Array {
  out.fill(FAR);
  let edge: number[] = [];
  for (const i of from) {
    out[i] = 0;
    edge.push(i);
  }
  // Wave by wave: a cell found shorter is looked at again.
  while (edge.length) {
    const next: number[] = [];
    for (const i of edge) {
      const c = i % W;
      const r = (i - c) / W;
      const d = out[i];
      for (const [dc, dr, step] of AROUND) {
        const cc = c + dc;
        const rr = r + dr;
        if (cc < 0 || rr < 0 || cc >= W || rr >= W) continue;
        const j = rr * W + cc;
        if (solid[j] && !through) continue;
        if (dc && dr && (solid[r * W + cc] || solid[rr * W + c])) continue;
        const to = d + step + (solid[j] ? through : 0);
        if (to >= out[j] - 1e-4) continue;
        out[j] = to;
        next.push(j);
      }
    }
    edge = next;
  }
  return out;
}

interface Unit extends Fighter {
  side: 0 | 1;
  harm: number;
  reach: number;
  every: number;
  state: number;
  next: number;
  struck: number;
  hurtAt: number;
  outAt: number;
  /** Where they stand while there is nobody to fight. */
  post: number;
}

/**
 * The whole battle. `from`: the way to the attackers' country (radians, east
 * 0, south a quarter turn); `sally`: the defenders go out to meet them (the
 * general's aggression) instead of keeping by the hall.
 */
export function fight(attackers: readonly Fighter[], defenders: readonly Fighter[], ground: string, from: number, sally: boolean, seed: string): Course {
  const salt = hashString(seed);
  const solid = solidOf(ground);
  const rand = (id: number, tick: number) => {
    let h = Math.imul(salt ^ (id * 73856093) ^ (tick * 19349663), 0x5bd1e995);
    h ^= h >>> 15;
    h = Math.imul(h, 0x27d4eb2d);
    return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
  };
  const toHall = wayTo(doorsOf(solid), solid, new Float32Array(CELLS), BREAK);
  /** Where somebody begins: there, or on the nearest cell there is a way to the hall from. */
  const start = (x: number, y: number): [number, number] => {
    if (toHall[cellOf(x, y)] < BREAK) return [x, y];
    let best = -1;
    let least = FAR;
    for (let i = 0; i < CELLS; i++) {
      if (toHall[i] >= BREAK) continue;
      const [mx, my] = middleOf(i);
      const d = round(Math.hypot(mx - x, my - y));
      if (d < least) [least, best] = [d, i];
    }
    return best < 0 ? [x, y] : middleOf(best);
  };
  const [fx, fy] = [round(Math.cos(from)), round(Math.sin(from))];
  // The attackers come up in ranks: swords, spears, bows.
  const lanes = Math.max(3, Math.ceil(Math.sqrt(attackers.length * 1.5)));
  const units: Unit[] = new Array<Unit>(attackers.length + defenders.length);
  const unit = (f: Fighter, side: 0 | 1, x: number, y: number, post: number): Unit => ({ ...f, side, x, y, ...strikeOf(f.arm), state: STANDING, next: 0, struck: -9, hurtAt: 0, outAt: 0, post });
  inRanks(attackers).forEach(({ f, k }, at) => {
    const [x, y] = start(...rankAt(at, lanes, fx, fy));
    units[k] = unit(f, 0, x, y, -1);
  });
  // The defenders' posts: the free cells by the hall, close together on the attackers' side, swords foremost, archers nearest to it.
  const posts: number[] = [];
  for (let i = 0; i < CELLS; i++) if (!solid[i] && toHall[i] <= 3) posts.push(i);
  const ahead = (i: number) => {
    const [x, y] = middleOf(i);
    return (x - 0.5) * fx + (y - 0.5) * fy;
  };
  const gate = [0.5 + 3.5 * fx, 0.5 + 3.5 * fy];
  const toGate = (i: number) => {
    const [x, y] = middleOf(i);
    return Math.round(1000 * Math.hypot(x - gate[0], y - gate[1]));
  };
  posts.sort((a, b) => toGate(a) - toGate(b) || a - b);
  const archers = posts.slice().sort((a, b) => toHall[a] - toHall[b] || ahead(b) - ahead(a) || a - b);
  inRanks(defenders).forEach(({ f, k }, at) => {
    const list = f.arm === BOW ? archers : posts;
    units[attackers.length + k] = unit(f, 1, ...start(f.x, f.y), list.length ? list[at % list.length] : cellOf(0.5 + 3 * fx, 0.5 + 3 * fy));
  });
  // Wounded defenders run off to the far side of the hall.
  const back = cellOf(0.5 - 10 * fx, 0.5 - 10 * fy);
  let safe = back;
  for (let i = 0, best = FAR; i < CELLS; i++) {
    const d = Math.hypot((i % W) - (back % W), Math.floor(i / W) - Math.floor(back / W));
    if (!solid[i] && toHall[i] < BREAK && d < best) [best, safe] = [d, i];
  }
  const toSafe = wayTo([safe], solid, new Float32Array(CELLS));
  const toField = wayTo([cellOf(0.5 + FIELD_FROM * fx, 0.5 + FIELD_FROM * fy)], solid, new Float32Array(CELLS), BREAK);
  /** How far each cell is from the attackers standing, and from the defenders. */
  const near = [new Float32Array(CELLS).fill(FAR), new Float32Array(CELLS).fill(FAR)];
  const postWays = new Map<number, Float32Array>();
  const toPost = (post: number) => {
    let way = postWays.get(post);
    if (!way) postWays.set(post, (way = wayTo([post], solid, new Float32Array(CELLS))));
    return way;
  };
  const frames: Float32Array[] = [];
  const shoot = (tick: number) => {
    const f = new Float32Array(units.length * FIELDS);
    units.forEach((u, k) => f.set([u.x, u.y, u.hp, u.state, tick * STEP - u.struck], k * FIELDS));
    frames.push(f);
  };
  const able = (side: number) => units.filter((u) => u.side === side && u.state === STANDING);
  /** Whether nothing solid is on the straight line to a cell. */
  const sees = (x: number, y: number, to: number): boolean => {
    const [tx, ty] = middleOf(to);
    const [dx, dy] = [tx - x, ty - y];
    const n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) * 3);
    for (let k = 1; k <= n; k++) {
      const [px, py] = [x + (dx * k) / n, y + (dy * k) / n];
      if (solid[cellOf(px - 0.25, py - 0.25)] || solid[cellOf(px + 0.25, py - 0.25)] || solid[cellOf(px - 0.25, py + 0.25)] || solid[cellOf(px + 0.25, py + 0.25)]) return false;
    }
    return true;
  };
  const go = (u: Unit, field: Float32Array, pace: number) => {
    const i = cellOf(u.x, u.y);
    const c = i % W;
    const r = (i - c) / W;
    let best = i;
    for (const [dc, dr] of AROUND) {
      const cc = c + dc;
      const rr = r + dr;
      if (cc < 0 || rr < 0 || cc >= W || rr >= W) continue;
      const j = rr * W + cc;
      if (dc && dr && (solid[r * W + cc] || solid[rr * W + c]) && !solid[i]) continue;
      if (field[j] < field[best]) best = j;
    }
    let [tx, ty] = middleOf(best);
    // Straight on as far as they see their way, instead of from cell to cell.
    for (let n = 0, on = best; n < 4 && on !== i; n++) {
      let next = on;
      const oc = on % W;
      const or = (on - oc) / W;
      for (const [dc, dr] of AROUND) {
        const [cc, rr] = [oc + dc, or + dr];
        if (cc < 0 || rr < 0 || cc >= W || rr >= W || (dc && dr && (solid[or * W + cc] || solid[rr * W + oc]))) continue;
        if (!solid[rr * W + cc] && field[rr * W + cc] < field[next]) next = rr * W + cc;
      }
      if (next === on || !sees(u.x, u.y, next)) break;
      on = next;
      [tx, ty] = middleOf(on);
    }
    const [dx, dy] = [tx - u.x, ty - u.y];
    const d = Math.hypot(dx, dy);
    const k = d > 1e-6 ? Math.min(1, (pace * STEP) / d) : 0;
    u.x += dx * k;
    u.y += dy * k;
  };
  let taken = false;
  let inside = Infinity;
  let end = LONGEST;
  let tick = 0;
  for (; tick * STEP < LONGEST; tick++) {
    const t = tick * STEP;
    if (tick % (FRAME / STEP) === 0) shoot(tick);
    const sides = [able(0), able(1)];
    if (!sides[0].length) {
      end = t;
      break;
    }
    if (!sides[1].length && sides[0].some((u) => toHall[cellOf(u.x, u.y)] <= 0.01)) {
      inside = Math.min(inside, t);
      if (t - inside >= HOLD) {
        taken = true;
        end = t;
        break;
      }
    }
    if (tick % 2 === 0) for (const s of [0, 1]) wayTo(sides[s].map((u) => cellOf(u.x, u.y)), solid, near[s]);
    // How near those of each side who fight hand to hand are to the enemy: the archers stay behind them.
    const nearest = (s: number, ranks: number) => Math.min(FAR, ...sides[s].filter((u) => rankOf(u.arm) < ranks).map((u) => near[1 - s][cellOf(u.x, u.y)]));
    const front = [nearest(0, 2), nearest(1, 2)];
    // And the spearmen behind the first rank: till it is at the enemy they let it go ahead.
    const first = [nearest(0, 1), nearest(1, 1)];
    const waits = (u: Unit, enemy: number) => {
      const s = u.side;
      if (u.arm === BOW) return front[s] < FAR && enemy <= front[s] + BEHIND;
      return u.arm === SPEAR && first[s] < FAR && first[s] > AT_IT && enemy < first[s] + SECOND;
    };
    // Once the enemy is near any of them, all the defenders come at them together.
    const met = sally || sides[1].some((u) => near[0][cellOf(u.x, u.y)] < COME_OUT);
    const blows: [Unit, number][] = [];
    for (const u of units) {
      if (u.state >= DEAD) continue;
      if (u.state === FLEEING) {
        go(u, u.side ? toSafe : toField, LIMP);
        const i = cellOf(u.x, u.y);
        if ((u.side ? toSafe : toField)[i] <= 1.5) {
          u.state = OUT;
          u.outAt = t;
        }
        continue;
      }
      // Whom to strike: the nearest standing in reach, or else one running past.
      let foe: Unit | null = null;
      let best = u.reach + 0.05;
      let up = false;
      for (const v of units) {
        if (v.side === u.side || v.state >= DEAD) continue;
        const d = Math.hypot(v.x - u.x, v.y - u.y);
        const standing = v.state === STANDING;
        if (d > u.reach + 0.05 || (up && !standing) || (up === standing && d >= best)) continue;
        [foe, best, up] = [v, d, standing];
      }
      if (foe && t >= u.next) {
        u.next = t + u.every;
        u.struck = t;
        blows.push([foe, Math.round((u.arm === BOW && best < BOW_NEAR ? HANDS.harm : u.harm) * (0.8 + 0.4 * rand(u.id * 2 + u.side, tick)))]);
      }
      const i = cellOf(u.x, u.y);
      const enemy = near[1 - u.side][i];
      if (foe && up) {
        // An archer or a spearman with somebody at their throat steps back, if there is anybody to step back behind.
        const ahead = u.arm === BOW ? best < 2 && enemy < front[u.side] && front[u.side] < FAR : u.arm === SPEAR && best < TOO_NEAR && first[u.side] < FAR;
        if (ahead) go(u, u.side ? toSafe : toField, PACE * 0.7);
        continue;
      }
      if (u.side === 0) {
        if (enemy < GO_FOR || (sally && enemy < 2 * GO_FOR)) {
          if (!waits(u, enemy)) go(u, near[1], PACE);
        } else if (toHall[i] > 0.01) go(u, toHall, PACE);
      } else {
        const comes = sally ? enemy < FAR : met && toHall[i] < LEAVE_HALL;
        if (comes) {
          if (!waits(u, enemy)) go(u, near[0], PACE);
        } else if (i !== u.post) {
          const [px, py] = middleOf(u.post);
          if (Math.hypot(px - u.x, py - u.y) > 1.6) go(u, toHall[i] > 3 ? toHall : toPost(u.post), PACE);
          else {
            u.x += Math.max(-1, Math.min(1, px - u.x)) * PACE * STEP;
            u.y += Math.max(-1, Math.min(1, py - u.y)) * PACE * STEP;
          }
        }
      }
    }
    for (const [v, harm] of blows) {
      if (v.state >= DEAD) continue;
      v.hp = Math.max(0, v.hp - harm);
      v.hurtAt = t;
      if (v.hp <= 0) {
        v.state = DEAD;
        v.outAt = t;
      } else if (v.hp <= FLEE_AT) v.state = FLEEING;
    }
    // Nobody stands on anybody else.
    const about = units.filter((u) => u.state < DEAD);
    for (let a = 0; a < about.length; a++)
      for (let b = a + 1; b < about.length; b++) {
        const [p, q] = [about[a], about[b]];
        const dx = q.x - p.x;
        const dy = q.y - p.y;
        if (Math.abs(dx) >= APART || Math.abs(dy) >= APART) continue;
        const d = Math.hypot(dx, dy);
        if (d >= APART) continue;
        const turn = rand(p.id + q.id * 7, 0) * 2 * Math.PI;
        const [ux, uy] = d > 1e-3 ? [dx / d, dy / d] : [Math.cos(turn), Math.sin(turn)];
        const push = (APART - d) * 0.35;
        for (const [u, s] of [[p, -push], [q, push]] as const) {
          const [x, y] = [u.x + ux * s, u.y + uy * s];
          if (solid[cellOf(x, y)] && !solid[cellOf(u.x, u.y)]) continue;
          u.x = x;
          u.y = y;
        }
      }
    for (const u of about) {
      u.x = round(u.x);
      u.y = round(u.y);
    }
  }
  shoot(tick);
  for (const u of units) if (u.state < DEAD) u.outAt = end;
  return { seconds: end, taken, frames, fates: units.map((u) => ({ hp: u.hp, hurtAt: u.hurtAt, outAt: u.outAt, x: u.x, y: u.y })) };
}

/** Where the attacker of this place in the ranks stands as the battle begins (and marches before it), `fx`, `fy` the way they came from. */
export function rankAt(at: number, lanes: number, fx: number, fy: number): [number, number] {
  const row = Math.floor(at / lanes);
  const side = ((at % lanes) - (lanes - 1) / 2) * 0.75;
  const deep = FIELD_FROM + row * 0.75;
  return [0.5 + fx * deep - fy * side, 0.5 + fy * deep + fx * side];
}

/** The fighter at place `k` of a battle, `t` seconds after it began: where, their hit points, state, and how long since they struck. */
export function seenAt(c: Course, k: number, t: number): { x: number; y: number; hp: number; state: number; struck: number } {
  const at = Math.max(0, Math.min(c.frames.length - 1, t / FRAME));
  const a = c.frames[Math.floor(at)];
  const b = c.frames[Math.min(c.frames.length - 1, Math.floor(at) + 1)];
  const s = at - Math.floor(at);
  const o = k * FIELDS;
  return { x: a[o] + (b[o] - a[o]) * s, y: a[o + 1] + (b[o + 1] - a[o + 1]) * s, hp: a[o + 2], state: a[o + 3], struck: a[o + 4] + s * FRAME };
}
