import { KINDS } from './items';

// Trade between countries through their warehouses. A player marks a
// warehouse for trade and says what is given there for what: so many of one
// thing for so many of another, and how many times over. Another player takes
// up some of those deals; their carriers bring the payment to the warehouse
// and carry home what it was exchanged for.
//
// What was agreed is kept as a deal in the database, by the seller's hall,
// and is the ledger both countries go by. The goods leave the seller's things
// the moment the deal is agreed (they are the deal's from then on), the
// payment the buyer's as a carrier picks it up, so nothing is anywhere twice
// or lost while the two countries are lived through by different browsers, or
// by none. Each count in it is written by one side only and only ever goes one
// way: the buyer's side counts what its carriers handed over (`p`) and took
// (`t`), the seller's side how many deals were agreed (`a`) and how much of
// the payment it put away (`r`).

//
// A gift is kept as a deal too, one with nothing given back: its giver is the
// buyer, their carriers bring it as the payment, and the other side says yes
// by itself. A finished gift stays a while, for the log of both to tell of it.

/** What a gift has for the offer taken up (no offer is called so). */
export const GIFT = '*gift';
/** How long the log tells of a gift once all of it was brought. */
export const GIFT_SHOWN = 3 * 24 * 3600 * 1000;
/** Offers a trade warehouse has room for. */
export const MAX_OFFERS = 4;
/** The most of a thing in one deal, and the most deals an offer is for. */
export const OFFER_MOST = 99;
export const DEALS_MOST = 999;
/** After this long (milliseconds) with nothing brought or fetched, what is not paid for yet goes back to the seller. */
export const DEAL_WAITS = 24 * 3600 * 1000;
/** After this long with nothing done about it a deal is over, whatever was left of it. */
export const DEAL_ENDS = 7 * DEAL_WAITS;
/** How long a deal nothing came of stays, for its buyer to see. */
export const REFUSED_STAYS = 10 * 60 * 1000;

/** What a trade warehouse gives (`gn` things of kind `gk`) for what (`wn` of `wk`), and how many times more. */
export interface Offer {
  id: string;
  gk: number;
  gn: number;
  wk: number;
  wn: number;
  left: number;
}

/** Who its buyer sent for a deal: how many carriers, and the kind of animal each goes with (0: on foot). */
export interface Crew {
  people: number;
  beast: number;
}
/** The most carriers sent for one deal. */
export const CREW_MOST = 26;

/**
 * The offer taken up and who was sent, as the deal keeps them in one: the
 * offer's id, then a capital letter for how many (A one, B two) and a digit
 * for the animal. A deal made without choosing has the id alone.
 */
export const packOffer = (id: string, crew?: Crew): string => (crew ? `${id}${String.fromCharCode(64 + Math.max(1, Math.min(CREW_MOST, crew.people)))}${crew.beast}` : id);
export function unpackOffer(text: string): { offer: string; crew?: Crew } {
  const [, id, people, beast] = /^([0-9a-z]+)([A-Z])(\d)$/.exec(text) ?? [];
  return id ? { offer: id, crew: { people: people.charCodeAt(0) - 64, beast: Number(beast) } } : { offer: text };
}

export interface Deal {
  id: string;
  /** The buyer, and their hall; the seller's hall and its trade warehouse (its number), and the offer taken up. */
  uid: string;
  hall: string;
  seller: string;
  store: number;
  offer: string;
  /** Who was sent for it; none when that was left to whoever is free. */
  crew?: Crew;
  gk: number;
  gn: number;
  wk: number;
  wn: number;
  /** How many times the buyer wants it, and how many the seller's side agreed to (null: not answered yet). */
  n: number;
  a: number | null;
  /** Payment handed over, goods taken away, payment put away by the seller. */
  p: number;
  t: number;
  r: number;
  /** When it was made, and when something was last done about it (server milliseconds). */
  at: number;
  last: number;
}

const whole = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;
const isKind = (v: unknown) => whole(v, 1, KINDS - 1);

/** A trade warehouse's offers in the database's form (trade/<uid>/<hall key>/<its number>): 't', then ';<id>.<given>.<how many>.<for what>.<how many>.<deals left>' for each. */
export const encodeOffers = (offers: readonly Offer[]): string => 't' + offers.map((o) => `;${o.id}.${o.gk}.${o.gn}.${o.wk}.${o.wn}.${o.left}`).join('');

export function decodeOffers(text: unknown): Offer[] | null {
  if (typeof text !== 'string' || text[0] !== 't') return null;
  const out: Offer[] = [];
  for (const part of text.split(';').slice(1)) {
    const [id, ...rest] = part.split('.');
    const [gk, gn, wk, wn, left] = rest.map(Number);
    if (!/^[0-9a-z]{1,8}$/.test(id) || !isKind(gk) || !isKind(wk) || gk === wk || !whole(gn, 1, OFFER_MOST) || !whole(wn, 1, OFFER_MOST) || !whole(left, 0, DEALS_MOST)) continue;
    out.push({ id, gk, gn, wk, wn, left });
  }
  return out;
}

/** A deal from the database, or null when it makes no sense. */
export function readDeal(id: string, seller: string, raw: unknown, storeOf: (key: string) => number): Deal | null {
  if (!raw || typeof raw !== 'object') return null;
  const v = raw as Record<string, unknown>;
  if (typeof v.u !== 'string' || typeof v.h !== 'string' || typeof v.s !== 'string' || typeof v.o !== 'string') return null;
  if (!isKind(v.gk) || !isKind(v.wk) || !whole(v.gn, 1, OFFER_MOST) || !whole(v.wn, 1, OFFER_MOST) || !whole(v.n, 0, DEALS_MOST)) return null;
  const count = (x: unknown) => (whole(x, 0, OFFER_MOST * DEALS_MOST) ? x : 0);
  const at = typeof v.at === 'number' ? v.at : 0;
  return {
    id,
    uid: v.u,
    hall: v.h,
    seller,
    store: storeOf(v.s),
    ...unpackOffer(v.o),
    gk: v.gk as number,
    // The database keeps one at the least.
    gn: v.o === GIFT ? 0 : v.gn,
    wk: v.wk as number,
    wn: v.wn,
    n: v.n,
    a: whole(v.a, 0, DEALS_MOST) ? v.a : null,
    p: count(v.p),
    t: count(v.t),
    r: count(v.r),
    at,
    last: Math.max(at, typeof v.l === 'number' ? v.l : 0),
  };
}

/** Whether a deal is a gift: `wk` is what is given, `p` how much of it was brought. */
export const isGift = (d: Pick<Deal, 'offer'>): boolean => d.offer === GIFT;

/** How the two sides stand, whoever counts it. */
type Terms = Pick<Deal, 'gn' | 'wn' | 'p' | 't'> & { a: number | null };
/** Payment still to be brought. */
export const owing = (d: Terms) => Math.max(0, (d.a ?? 0) * d.wn - d.p);
/** Goods paid for and not taken yet. */
export const owed = (d: Terms) => Math.max(0, Math.floor(d.p / d.wn) * d.gn - d.t);
/** Whether its buyer has nothing more to do for it. */
export const settled = (d: Terms) => d.a !== null && !owing(d) && !owed(d);

/** How often one carrier who takes `carry` at a time goes there for `n` deals: with payment, and for what that paid for. */
export function tripsFor(o: Pick<Offer, 'gn' | 'wn'>, n: number, carry: number): number {
  const d = { gn: o.gn, wn: o.wn, a: n, p: 0, t: 0 };
  let trips = 0;
  for (; !settled(d); trips++) {
    if (!owed(d)) d.p += Math.min(carry, owing(d));
    d.t += Math.min(carry, owed(d));
  }
  return trips;
}

/** Whether one more may set out for a deal with a crew, `going` of it being on their way or getting ready. */
export const crewOpen = (d: { crew?: Crew }, going: number) => !!d.crew && going < d.crew.people;

/** How many more deals of an offer can be made with `goods` of what it gives in the warehouse. */
export const dealsLeft = (o: Offer, goods: number) => Math.min(o.left, Math.floor(goods / o.gn));

/** A deal as its buyer's town has it (see Town): the terms, how it stands, and the way to the warehouse. */
export interface TownDeal {
  id: string;
  crew?: Crew;
  gk: number;
  gn: number;
  wk: number;
  wn: number;
  a: number;
  p: number;
  t: number;
  /** The cells of the map its carriers may cross on the way there, those beside the warehouse where they stop, and how long the way is. Kept the same object while it stays the same. */
  way: { cells: readonly (readonly [number, number])[]; stands: readonly (readonly [number, number])[]; length: number };
}

/** What a trade warehouse is to have of each kind of thing for its offers. */
export function goodsFor(offers: readonly Offer[]): Map<number, number> {
  const out = new Map<number, number>();
  for (const o of offers) if (o.left) out.set(o.gk, (out.get(o.gk) ?? 0) + o.left * o.gn);
  return out;
}

/** What the seller's side is to do about a deal now. */
export interface SellerStep {
  /** Goods to take out of the trade warehouse (all of them, or the step waits), or to put back. */
  take: number;
  back: number;
  /** Payment handed over that is to be put away. */
  pay: number;
  /** How many deals the offer has more (or fewer) of. */
  left: number;
  /** How many deals are agreed from now on. */
  a: number;
  /** Whether the deal is over then. */
  end: boolean;
}

/**
 * The seller's next step in a deal, or null when there is nothing to do:
 * agrees to as many as there are goods for, takes back what the buyer called
 * off or did not come for, puts the payment away, closes what is done.
 * `goods` is how much of what is given lies in the warehouse, `gone` whether
 * the buyer's country is no more, `now` server milliseconds.
 */
export function sellerStep(d: Deal, offer: Offer | undefined, goods: number, now: number, gone: boolean): SellerStep | null {
  const step: SellerStep = { take: 0, back: 0, pay: Math.max(0, d.p - d.r), left: 0, a: d.a ?? 0, end: false };
  if (isGift(d)) return giftStep(d, step, now, gone);
  if (d.a === null) {
    if (gone || !d.n) return { ...step, end: true };
    const same = offer && offer.gk === d.gk && offer.gn === d.gn && offer.wk === d.wk && offer.wn === d.wn;
    const a = same ? Math.min(d.n, dealsLeft(offer, goods)) : 0;
    return { ...step, a, take: a * d.gn, left: -a };
  }
  const idle = now - d.last;
  if (gone || idle > DEAL_ENDS) return { ...step, back: d.a * d.gn - d.t, left: d.a - Math.ceil(d.p / d.wn), end: true };
  // Only what nothing was paid for yet can be called off.
  const begun = Math.ceil(d.p / d.wn);
  const a = Math.max(begun, Math.min(d.a, idle > DEAL_WAITS ? 0 : d.n));
  if (a < d.a) {
    step.back = (d.a - a) * d.gn;
    step.left = d.a - a;
    step.a = a;
  }
  // Nothing came of it: it stays a little while, so that its buyer can see that.
  if (d.p === a * d.wn && d.t === a * d.gn) step.end = a > 0 || d.n === 0 || idle > REFUSED_STAYS;
  return step.a === d.a && !step.pay && !step.end ? null : step;
}

/** The same for a gift: taken with thanks, put away as it comes, and kept for the log when there is no more to come. */
function giftStep(d: Deal, step: SellerStep, now: number, gone: boolean): SellerStep | null {
  if (d.a === null) return gone || !d.n ? { ...step, end: true } : { ...step, a: d.n };
  const idle = now - d.last;
  // Called off, or nobody brings it any more: what was brought is all of it.
  step.a = Math.max(d.p, Math.min(d.a, gone || idle > DEAL_WAITS ? 0 : d.n));
  step.end = d.p === step.a && (!step.a || idle > GIFT_SHOWN);
  return step.a === d.a && !step.pay && !step.end ? null : step;
}

/** How hard a cell of the map is to cross on foot: 0 not at all, 1 open land, less for road. */
export type Ground = (col: number, row: number) => number;

/** The longest way (cells of open land) carriers go to trade. */
export const TRADE_WAY = 240;

/**
 * The way on foot from beside a trade warehouse (`from`) to the town hall of
 * a country that buys there (`hall`): the cells of the map it goes over, with
 * those beside them that can be crossed too, so that nobody walks it like a
 * wire. Null when there is none short enough. `wrap` brings a column back
 * onto the map.
 */
export function tradeWay(
  from: readonly (readonly [number, number])[],
  hall: { col: number; row: number },
  ground: Ground,
  wrap: (col: number) => number,
  between: (from: number, to: number) => number = (a, b) => b - a,
): { cells: [number, number][]; length: number } | null {
  const ROW = 1 << 18;
  const key = (c: number, r: number) => r * ROW + c;
  // Steps cost whole tenths, so those to look at next are kept by how far they and the rest of the way are.
  const rest = (c: number, r: number) => {
    const dx = Math.abs(between(c, hall.col));
    const dy = Math.abs(r - hall.row);
    return Math.round(10 * Math.max(dx, dy) + 4 * Math.min(dx, dy));
  };
  const dist = new Map<number, number>();
  const prev = new Map<number, number>();
  const rings: number[][] = [];
  let at = 0;
  const reach = (c: number, r: number, d: number, by: number) => {
    const k = key(c, r);
    if (d >= (dist.get(k) ?? Infinity)) return;
    dist.set(k, d);
    prev.set(k, by);
    (rings[Math.max(at, d + rest(c, r))] ??= []).push(k);
  };
  for (const [col, r] of from) if (ground(wrap(col), r) > 0) reach(wrap(col), r, 0, -1);
  let end = -1;
  const done = new Set<number>();
  for (; at < rings.length && at <= TRADE_WAY * 10 && end < 0; at++) {
    const ring = rings[at];
    for (let n = 0; ring && n < ring.length; n++) {
      const k = ring[n];
      if (done.has(k)) continue;
      done.add(k);
      const c = k % ROW;
      const r = Math.floor(k / ROW);
      if (Math.max(Math.abs(between(c, hall.col)), Math.abs(r - hall.row)) <= 3) {
        end = k;
        break;
      }
      const d = dist.get(k)!;
      for (const [dc, dr] of ROUND) {
        const nc = wrap(c + dc);
        const g = ground(nc, r + dr);
        // Never across the corner of something.
        if (g <= 0 || (dc && dr && !(ground(nc, r) > 0 && ground(c, r + dr) > 0))) continue;
        reach(nc, r + dr, d + Math.round(g * (dc && dr ? 14 : 10)), k);
      }
    }
    delete rings[at];
  }
  if (end < 0) return null;
  const cells = new Map<number, [number, number]>();
  let length = 0;
  for (let k = end; k >= 0; k = prev.get(k)!) {
    const c = k % ROW;
    const r = Math.floor(k / ROW);
    length++;
    for (const [dc, dr] of [[0, 0], ...ROUND]) {
      const nc = wrap(c + dc);
      if (ground(nc, r + dr) > 0) cells.set(key(nc, r + dr), [nc, r + dr]);
    }
  }
  return { cells: [...cells.values()], length };
}

const ROUND = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];
