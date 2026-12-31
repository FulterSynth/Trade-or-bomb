import { BREAD, COAL, FOODS, IRON_ORE, LOG, STONE, STONES, WOODS } from './items';
import { MAX_OFFERS, type Offer } from './trade';

// What the steward has to spare for other countries (see mayor.ts): what the
// city has more of than it needs is put up for sale in a warehouse of its
// own, for what it has least of; and food nobody there will get round to
// eating soon goes as a gift where people starve. Never what its own people
// need: that stays, and is taken off sale again when it runs low.

/** Days of ready food that stay in the city whatever happens (from 0.8 on everybody counts as fed, see mayor.ts). */
const DAYS_KEPT = 1.2;
/** Below so many days of food none of it is for sale any more. */
const DAYS_SHORT = 0.5;
/** Things of a kind in one deal, for as many of another, and the most deals offered at once. */
const LOT = 5;
const MOST_DEALS = 12;
/** Food given at a time at most, for each one hungry, and the least worth the walk. */
const GIFT_MOST = 20;
const GIFT_EACH = 2;
const GIFT_LEAST = 5;
/** Milliseconds between two gifts to the same country, and how many of its people are hungry before it gets one (as a share, and at the least). */
export const GIFT_AGAIN = 24 * 3600 * 1000;
const STARVING = 0.1;
const STARVING_LEAST = 2;

/** What a city has, and what for. */
export interface Stores {
  have: readonly number[];
  people: number;
  /** Days there is ready food for. */
  fed: number;
  /** Whether a smithy stands there, which melts ore. */
  forges?: boolean;
}

type Group = { kinds: readonly number[]; keep: (s: Stores) => number };
const sum = (s: Stores, kinds: readonly number[]) => kinds.reduce((n, kind) => n + (s.have[kind] ?? 0), 0);
const food: Group = { kinds: FOODS, keep: (s) => (s.fed > 0 ? Math.ceil((sum(s, FOODS) * DAYS_KEPT) / s.fed) : Infinity) };
const GROUPS: readonly Group[] = [
  { kinds: WOODS, keep: (s) => 24 + Math.ceil(s.people / 8) },
  { kinds: STONES, keep: (s) => 24 + Math.ceil(s.people / 8) },
  { kinds: [COAL], keep: (s) => 24 + Math.ceil(s.people / 4) },
  // (Without a smithy nothing is made of it.)
  { kinds: [IRON_ORE], keep: (s) => (s.forges ? 24 : 0) },
  food,
];

/** What of a group is to spare, all from the kind there is most of. */
function spare(s: Stores, g: Group): { kind: number; n: number } {
  const kind = g.kinds.reduce((best, k) => ((s.have[k] ?? 0) > (s.have[best] ?? 0) ? k : best));
  return { kind, n: Math.max(0, Math.min(s.have[kind] ?? 0, sum(s, g.kinds) - g.keep(s))) };
}

/** What the city is shortest of, of what others have to give: logs, stones, coal or bread. */
function wanted(s: Stores): number {
  const share = (g: Group) => sum(s, g.kinds) / Math.max(1, g === food ? (s.fed > 0 ? g.keep(s) : 1) : g.keep(s));
  const [best] = ([[LOG, GROUPS[0]], [STONE, GROUPS[1]], [COAL, GROUPS[2]], [BREAD, food]] as const).map(([kind, g]) => ({ kind, share: share(g) })).sort((a, b) => a.share - b.share);
  return best.kind;
}

const nameOf = (gk: number, wk: number) => `s${gk.toString(36)}${wk.toString(36)}`;
/** Whether an offer is one the steward made, as they made it. */
const theirs = (o: Offer) => o.id === nameOf(o.gk, o.wk) && o.gn === LOT && o.wn === LOT;

/** What the steward offers for sale now. */
export function offersOf(s: Stores): Offer[] {
  const wk = wanted(s);
  return GROUPS.filter((g) => !g.kinds.includes(wk))
    .map((g) => spare(s, g))
    .filter(({ n }) => n >= 2 * LOT)
    .sort((a, b) => b.n - a.n)
    .slice(0, MAX_OFFERS)
    .map(({ kind, n }) => ({ id: nameOf(kind, wk), gk: kind, gn: LOT, wk, wn: LOT, left: Math.min(MOST_DEALS, Math.floor(n / LOT)) }));
}

/**
 * What the offers of the steward's own warehouse are to be from now on, null
 * to leave them. New ones come once the old are sold out; those of something
 * that has run low go at once. Not where the player made any there.
 */
export function restall(offers: readonly Offer[], s: Stores): Offer[] | null {
  if (!offers.every(theirs)) return null;
  const low = (o: Offer) => {
    const g = GROUPS.find(({ kinds }) => kinds.includes(o.gk));
    return !g || (g === food ? s.fed < DAYS_SHORT : sum(s, g.kinds) < g.keep(s) / 2);
  };
  const left = offers.filter((o) => o.left > 0 && !low(o));
  if (left.length) return left.length < offers.filter((o) => o.left > 0).length ? left : null;
  const next = offersOf(s);
  return next.length || offers.some((o) => o.left > 0) ? next : null;
}

/** The food to give a country with so many hungry people, null for none: only what is to spare. */
export function giftOf(s: Stores, hungry: number): { kind: number; n: number } | null {
  const { kind, n } = spare(s, food);
  const most = Math.min(n, GIFT_MOST, Math.ceil(hungry * GIFT_EACH));
  return n >= GIFT_LEAST && most > 0 ? { kind, n: most } : null;
}

/** How many of those listed in a country's meals starve at `t` (seconds), 0 while it is no more than a few. */
export function starving(fed: readonly number[], t: number): number {
  const n = fed.filter((until) => until < t).length;
  return n >= Math.max(STARVING_LEAST, fed.length * STARVING) ? n : 0;
}
