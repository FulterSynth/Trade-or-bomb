import { describe, expect, it } from 'vitest';
import { FLOUR, type Items, KINDS, LOG, noItems, setThings, STONE, totalOf, WHEAT } from '../src/items';
import { giftText } from '../src/events';
import { Town, type TownData } from '../src/people';
import { cellIndex } from '../src/routes';
import { NO_STORES, type StoreData } from '../src/stores';
import { type Deal, DEAL_ENDS, DEAL_WAITS, dealsLeft, decodeOffers, encodeOffers, GIFT, GIFT_SHOWN, goodsFor, type Offer, owed, owing, readDeal, sellerStep, settled, tradeWay } from '../src/trade';
import { WAREHOUSE, ZONE_CELLS } from '../src/zones';

// Trade: a warehouse offers so much of one thing for so much of another; the
// buyer's carriers bring the payment there and carry home what it was for.

const T0 = 1_800_000_000_000;
const OLD = T0 - 3_600_000;
const wrap = (c: number) => c;
const offer: Offer = { id: 'a1', gk: FLOUR, gn: 2, wk: LOG, wn: 3, left: 5 };
const deal = (over: Partial<Deal> = {}): Deal => ({ id: 'd', uid: 'b', hall: 'B', seller: 'S', store: 1, offer: 'a1', gk: FLOUR, gn: 2, wk: LOG, wn: 3, n: 2, a: null, p: 0, t: 0, r: 0, at: T0, last: T0, ...over });

describe('offers', () => {
  it('are kept as text and read back', () => {
    const other = { id: 'zz', gk: WHEAT, gn: 10, wk: STONE, wn: 1, left: 0 };
    expect(decodeOffers(encodeOffers([offer, other]))).toEqual([offer, other]);
    expect(decodeOffers('t')).toEqual([]);
    expect(decodeOffers('x')).toBeNull();
    // A thing for itself, a kind there is none of, none at all: left out.
    expect(decodeOffers(`t;a.1.1.1.1.5;b.${KINDS}.1.1.1.5;c.2.0.1.1.5;d.2.1.1.1.5`)).toEqual([{ id: 'd', gk: 2, gn: 1, wk: 1, wn: 1, left: 5 }]);
  });
  it('can be taken up as often as there are goods and deals left', () => {
    expect(dealsLeft(offer, 7)).toBe(3);
    expect(dealsLeft(offer, 100)).toBe(5);
    expect([...goodsFor([offer, { ...offer, id: 'b', left: 1 }])]).toEqual([[FLOUR, 12]]);
  });
  it('makes no sense of a broken deal', () => {
    expect(readDeal('d', 'S', { u: 'b' }, Number)).toBeNull();
    expect(readDeal('d', 'S', { u: 'b', h: 'B', s: '1', o: 'a1', gk: FLOUR, gn: 2, wk: LOG, wn: 3, n: 2, at: T0 }, Number)).toEqual(deal());
  });
});

describe('the seller’s side', () => {
  it('agrees to as many as there are goods for', () => {
    expect(sellerStep(deal(), offer, 3, T0, false)).toMatchObject({ a: 1, take: 2, left: -1, end: false });
    expect(sellerStep(deal(), offer, 30, T0, false)).toMatchObject({ a: 2, take: 4, left: -2 });
    expect(sellerStep(deal(), { ...offer, wn: 4 }, 30, T0, false)).toMatchObject({ a: 0, take: 0 });
    expect(sellerStep(deal(), undefined, 30, T0, false)).toMatchObject({ a: 0, take: 0 });
  });
  it('puts the payment away and closes what is done', () => {
    expect(sellerStep(deal({ a: 2 }), offer, 0, T0, false)).toBeNull();
    expect(sellerStep(deal({ a: 2, p: 4 }), offer, 0, T0, false)).toMatchObject({ pay: 4, end: false, back: 0 });
    expect(sellerStep(deal({ a: 2, p: 6, t: 4, r: 4 }), offer, 0, T0, false)).toMatchObject({ pay: 2, end: true, back: 0 });
  });
  it('takes back what was called off or not come for, but not what was begun to be paid for', () => {
    expect(sellerStep(deal({ a: 2, n: 1, p: 1 }), offer, 0, T0, false)).toMatchObject({ a: 1, back: 2, left: 1, end: false });
    expect(sellerStep(deal({ a: 2, n: 0 }), offer, 0, T0, false)).toMatchObject({ a: 0, back: 4, left: 2, end: true });
    expect(sellerStep(deal({ a: 2, p: 1, r: 1 }), offer, 0, T0 + DEAL_WAITS + 1, false)).toMatchObject({ a: 1, back: 2, left: 1 });
    // The buyer's country is no more, or nobody comes for ever so long.
    expect(sellerStep(deal({ a: 2, p: 4, t: 1, r: 4 }), offer, 0, T0, true)).toMatchObject({ back: 3, left: 0, end: true });
    expect(sellerStep(deal({ a: 1, p: 1, r: 1 }), offer, 0, T0 + DEAL_ENDS + 1, false)).toMatchObject({ back: 2, end: true });
  });
  it('knows what is still to be paid and fetched', () => {
    expect([owing(deal({ a: 2, p: 4 })), owed(deal({ a: 2, p: 4 }))]).toEqual([2, 2]);
    expect(settled(deal({ a: 2, p: 6, t: 4 }))).toBe(true);
    expect(settled(deal())).toBe(false);
  });
});

describe('a gift', () => {
  const gift = (over: Partial<Deal> = {}) => deal({ offer: GIFT, gk: LOG, gn: 0, wk: LOG, wn: 1, n: 5, ...over });
  it('is a deal with nothing given back', () => {
    const raw = { u: 'b', h: 'B', s: '1', o: GIFT, gk: LOG, gn: 1, wk: LOG, wn: 1, n: 5, at: T0 };
    expect(readDeal('d', 'S', raw, Number)).toEqual(gift());
    expect([owing(gift({ a: 5, p: 2 })), owed(gift({ a: 5, p: 2 }))]).toEqual([3, 0]);
    expect(settled(gift({ a: 5, p: 5 }))).toBe(true);
  });
  it('is taken whole, put away as it comes, and stays a while for the log', () => {
    expect(sellerStep(gift(), undefined, 0, T0, false)).toMatchObject({ a: 5, take: 0, pay: 0, end: false });
    expect(sellerStep(gift({ a: 5 }), undefined, 0, T0, false)).toBeNull();
    expect(sellerStep(gift({ a: 5, p: 3, r: 1 }), undefined, 0, T0, false)).toMatchObject({ a: 5, pay: 2, back: 0, end: false });
    expect(sellerStep(gift({ a: 5, p: 5, r: 5 }), undefined, 0, T0 + GIFT_SHOWN, false)).toBeNull();
    expect(sellerStep(gift({ a: 5, p: 5, r: 5 }), undefined, 0, T0 + GIFT_SHOWN + 1, false)).toMatchObject({ end: true });
  });
  it('called off, or with nobody bringing it any more, is what was brought', () => {
    expect(sellerStep(gift({ n: 0 }), undefined, 0, T0, false)).toMatchObject({ end: true });
    expect(sellerStep(gift({ n: 0, a: 5 }), undefined, 0, T0, false)).toMatchObject({ a: 0, end: true });
    expect(sellerStep(gift({ n: 2, a: 5, p: 2, r: 2 }), undefined, 0, T0, false)).toMatchObject({ a: 2, back: 0, end: false });
    expect(sellerStep(gift({ a: 5, p: 2, r: 2 }), undefined, 0, T0 + DEAL_WAITS + 1, false)).toMatchObject({ a: 2, end: false });
    expect(sellerStep(gift({ a: 5, p: 2, r: 2 }), undefined, 0, T0, true)).toMatchObject({ a: 2, end: false });
  });
  it('is told of in the log', () => {
    expect(giftText(false, 'колоди', 5, 5)).toEqual(['', ' подарував вам колоди\u00a05']);
    expect(giftText(true, 'колоди', 5, 2)).toEqual(['Ви даруєте колоди\u00a05 для ', ', принесено 2']);
  });
});

describe('the way there', () => {
  it('goes round what cannot be crossed, and is none across the sea', () => {
    const wall = (c: number, r: number) => (c === 20 && r !== 9 ? 0 : 1);
    const way = tradeWay([[40, 0]], { col: 0, row: 0 }, wall, wrap)!;
    expect(way.cells.some(([c, r]) => c === 20 && r === 9)).toBe(true);
    expect(way.cells.every(([c, r]) => wall(c, r) > 0)).toBe(true);
    expect(tradeWay([[40, 0]], { col: 0, row: 0 }, (c, r) => (c === 20 || r < -40 || r > 40 ? 0 : 1), wrap)).toBeNull();
    expect(tradeWay([[900, 0]], { col: 0, row: 0 }, () => 1, wrap)).toBeNull();
  });
});

const seller = { key: 'S', col: 1060, row: 500 };
const buyer = { key: 'B', col: 1000, row: 500 };
const code = () => 1;

/** A country with an ordinary warehouse (1) and one more (2) by it, two by two cells each, with things in the first. */
function land(things: [number, number][], trade: boolean): { zones: Uint8Array; items: Items; stores: StoreData } {
  const zones = new Uint8Array(ZONE_CELLS);
  const cells = new Uint8Array(ZONE_CELLS);
  const items = noItems();
  const at = (dc: number, dr: number, id: number) => {
    const i = cellIndex(dc, dr);
    zones[i] = WAREHOUSE;
    cells[i] = id;
    return i;
  };
  const first = [at(-6, 5, 1), at(-5, 5, 1), at(-6, 6, 1), at(-5, 6, 1)];
  if (trade) for (const [c, r] of [[5, 5], [6, 5], [5, 6], [6, 6]]) at(c, r, 2);
  things.forEach(([kind, n], k) => setThings(items, first[k], kind, n));
  return { zones, items, stores: { ...NO_STORES, cells } };
}

/** Both countries live, with the deal between them as the database would hold it. */
function market(n: number, sells: [number, number][], buys: [number, number][]) {
  const S = land(sells, true);
  const B = land(buys, false);
  const state = { deal: null as Deal | null, offers: [offer] as Offer[], over: false };
  const from: [number, number][] = [[4, 5], [4, 6], [7, 5]].map(([c, r]) => [seller.col + c, seller.row + r]);
  const under = (c: number, r: number) => [seller, buyer].some((h) => Math.abs(c - h.col) <= 1 && Math.abs(r - h.row) <= 1);
  const way = tradeWay(from, buyer, (c, r) => (under(c, r) ? 0 : 1), wrap)!;
  const walk = { cells: way.cells, stands: from, length: way.length };
  const common = { jobs: { transport: 4 }, founded: OLD, staff: null, mixed: true };
  let trade = new Map([[2, state.offers]]);
  let deals: TownData['deals'] = null;
  const sell = new Town(seller, true, code);
  const buy = new Town(buyer, true, code, () => {}, undefined, {
    onDeal: (_, p, t) => {
      Object.assign(state.deal!, { p, t, last: now });
      share();
    },
  });
  const share = () => {
    deals = state.deal?.a ? [{ id: 'd', gk: FLOUR, gn: 2, wk: LOG, wn: 3, a: state.deal.a, p: state.deal.p, t: state.deal.t, way: walk, ...(state.deal.offer === GIFT ? { gk: LOG, gn: 0, wn: 1 } : {}) }] : null;
  };
  const sync = () => {
    sell.sync({ ...common, zones: S.zones, items: S.items, stores: S.stores, others: OTHERS[0], trade }, 0);
    buy.sync({ ...common, zones: B.zones, items: B.items, stores: B.stores, others: OTHERS[1], deals }, 0);
  };
  /** The seller's runner, every few seconds. */
  const settle = () => {
    const d = state.deal;
    if (!d) return;
    const own = state.offers.find((o) => o.id === d.offer);
    const step = sellerStep(d, own, sell.goodsIn(2, d.gk), now, false);
    if (!step) return;
    if (step.take) expect(sell.giveOut(2, d.gk, step.take)).toBe(true);
    expect(sell.takeIn(2, d.gk, step.back)).toBe(step.back);
    d.r += sell.takeIn(2, d.wk, step.pay);
    d.a = step.a;
    if (step.left) {
      state.offers = state.offers.map((o) => ({ ...o, left: o.left + step.left }));
      trade = new Map([[2, state.offers]]);
    }
    if (step.end) {
      state.deal = null;
      state.over = true;
    }
    share();
  };
  let now = T0;
  /** Things of a kind there are in all: in either country, in someone's hands, or the deal's. */
  const total = (kind: number) => {
    let sum = 0;
    for (const t of [sell, buy]) {
      const v = t.view(now);
      sum += totalOf(v.items, kind);
      for (const w of v.walkers) if (w.load === kind) sum++;
    }
    const d = state.deal;
    if (d && kind === d.gk) sum += (d.a ?? 0) * d.gn - d.t; // Nothing, for a gift.
    if (d && kind === d.wk) sum += d.p - d.r;
    return sum;
  };
  const run = (seconds: number, each?: () => void) => {
    for (let k = 0; k < seconds * 10; k++) {
      now += 100;
      if (k % 5 === 0) sync();
      sell.advance(now);
      buy.advance(now);
      if (k % 30 === 0) {
        settle();
        each?.();
      }
    }
  };
  sync();
  return { state, sell, buy, run, total, order: (over: Partial<Deal> = {}) => (state.deal = deal({ n, at: now, last: now, ...over })), now: () => now };
}
const OTHERS = [[{ col: buyer.col, row: buyer.row }], [{ col: seller.col, row: seller.row }]];

describe('two countries', () => {
  it('trade: goods go one way, payment the other, and nothing is lost or doubled on the way', () => {
    const m = market(2, [[FLOUR, 12]], [[LOG, 9]]);
    // The seller's carriers put what is offered in the trade warehouse first.
    m.run(150);
    expect(m.sell.goodsIn(2, FLOUR)).toBe(10);
    m.order();
    m.run(900, () => {
      expect(m.total(FLOUR)).toBe(12);
      expect(m.total(LOG)).toBe(9);
    });
    expect(m.state.over).toBe(true);
    expect(m.state.offers[0].left).toBe(3);
    m.run(60);
    const at = (t: Town, kind: number) => totalOf(t.view(m.now()).items, kind);
    expect(at(m.buy, FLOUR)).toBe(4);
    expect(at(m.buy, LOG)).toBe(3);
    expect(at(m.sell, FLOUR)).toBe(8);
    expect(at(m.sell, LOG)).toBe(6);
    // What was paid does not stay among the goods, and the buyer's people are all home again.
    expect(m.sell.goodsIn(2, LOG)).toBe(0);
    expect(m.buy.view(m.now()).walkers.every((w) => Math.hypot(w.x, w.y) < 17)).toBe(true);
  }, 60_000);

  it('give: things go one way only, none lost, and the carriers come home', () => {
    const m = market(5, [[FLOUR, 4]], [[LOG, 7]]);
    m.run(5);
    m.order({ offer: GIFT, gk: LOG, gn: 0, wk: LOG, wn: 1 });
    m.run(600, () => expect(m.total(LOG)).toBe(7));
    const at = (t: Town, kind: number) => totalOf(t.view(m.now()).items, kind);
    expect(m.state.deal).toMatchObject({ a: 5, p: 5, t: 0, r: 5 });
    expect([at(m.sell, LOG), at(m.buy, LOG), at(m.sell, FLOUR), at(m.buy, FLOUR)]).toEqual([5, 2, 4, 0]);
    expect(m.buy.view(m.now()).walkers.every((w) => Math.hypot(w.x, w.y) < 17)).toBe(true);
  }, 60_000);

  it('do not set off with less than a deal costs', () => {
    const m = market(1, [[FLOUR, 4]], [[LOG, 2]]);
    m.run(100);
    m.order();
    m.run(120);
    expect(m.state.deal).toMatchObject({ a: 1, p: 0, t: 0 });
    expect(totalOf(m.buy.view(m.now()).items, LOG)).toBe(2);
  }, 60_000);
});

describe('time away', () => {
  it('the buyer’s carriers go on trading, as far as was agreed', () => {
    const B = land([[LOG, 9]], false);
    const way = { cells: [], stands: [[1055, 505]] as [number, number][], length: 60 };
    let after: { deals?: { id: string; p: number; t: number }[] } | null = null;
    const town = new Town(buyer, true, code, () => {}, undefined, { onCatchUp: (a) => (after = a) });
    town.sync({ zones: B.zones, items: B.items, stores: B.stores, jobs: { transport: 4 }, founded: OLD, staff: null, mixed: true, clock: T0 - 3_600_000, ready: true, deals: [{ id: 'd', gk: FLOUR, gn: 2, wk: LOG, wn: 3, a: 2, p: 1, t: 0, way }] }, 0);
    town.advance(T0);
    town.advance(T0 + 100);
    expect(after!.deals).toEqual([{ id: 'd', p: 6, t: 4 }]);
    const { items } = town.view(T0 + 100);
    expect([totalOf(items, LOG), totalOf(items, FLOUR)]).toEqual([4, 4]);
  });

  it('the giver’s carriers go on bringing a gift, while away', () => {
    const B = land([[LOG, 9]], false);
    const way = { cells: [], stands: [[1055, 505]] as [number, number][], length: 60 };
    let after: { deals?: { id: string; p: number; t: number }[] } | null = null;
    const town = new Town(buyer, true, code, () => {}, undefined, { onCatchUp: (a) => (after = a) });
    town.sync({ zones: B.zones, items: B.items, stores: B.stores, jobs: { transport: 4 }, founded: OLD, staff: null, mixed: true, clock: T0 - 3_600_000, ready: true, deals: [{ id: 'd', gk: LOG, gn: 0, wk: LOG, wn: 1, a: 6, p: 1, t: 0, way }] }, 0);
    town.advance(T0);
    town.advance(T0 + 100);
    expect(after!.deals).toEqual([{ id: 'd', p: 6, t: 0 }]);
    expect(totalOf(town.view(T0 + 100).items, LOG)).toBe(4);
  });

  it('the seller’s carriers fill the trade warehouse, and nothing else goes there', () => {
    const S = land([[FLOUR, 12], [STONE, 5]], true);
    const town = new Town(seller, true, code);
    town.sync({ zones: S.zones, items: S.items, stores: S.stores, jobs: { transport: 2 }, founded: OLD, staff: null, mixed: true, clock: T0 - 3_600_000, ready: true, trade: new Map([[2, [offer]]]) }, 0);
    town.advance(T0);
    town.advance(T0 + 100);
    expect(town.goodsIn(2, FLOUR)).toBe(10);
    expect(town.goodsIn(2, STONE)).toBe(0);
    expect(totalOf(town.view(T0 + 100).items, FLOUR)).toBe(12);
  });
});
