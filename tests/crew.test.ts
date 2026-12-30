import { describe, expect, it } from 'vitest';
import { carryOf, HORSE, newPen } from '../src/animals';
import { FLOUR, LOG, noItems, setThings, totalOf } from '../src/items';
import { Town, type TownData } from '../src/people';
import { cellIndex } from '../src/routes';
import { NO_STORES, type StoreData } from '../src/stores';
import { type Crew, crewOpen, packOffer, readDeal, type TownDeal, tradeWay, tripsFor, unpackOffer } from '../src/trade';
import { applyWork, FEEDER, PASTURE, WAREHOUSE, workAnchor, zoneIndex } from '../src/zones';

// Who the player sends for an offer: so many carriers, each with the animal
// chosen (or on foot), and nobody besides them.

const T0 = 1_800_000_000_000;
const FLAT = () => 1;
const hall = { key: 'B', col: 1000, row: 500 };

describe('who is sent for a deal', () => {
  it('is kept with the offer taken up, in what the database has room for', () => {
    for (const crew of [{ people: 1, beast: 0 }, { people: 26, beast: 8 }, undefined]) {
      const text = packOffer('zzzzzz', crew);
      expect(text.length).toBeLessThanOrEqual(8);
      expect(unpackOffer(text)).toEqual({ offer: 'zzzzzz', ...(crew ? { crew } : {}) });
    }
    expect(unpackOffer('*gift')).toEqual({ offer: '*gift' });
    const raw = { u: 'b', h: 'B', s: '1', o: 'a1C2', gk: FLOUR, gn: 2, wk: LOG, wn: 3, n: 2, at: T0 };
    expect(readDeal('d', 'S', raw, Number)).toMatchObject({ offer: 'a1', crew: { people: 3, beast: HORSE } });
    expect([crewOpen({ crew: { people: 2, beast: 0 } }, 1), crewOpen({ crew: { people: 2, beast: 0 } }, 2), crewOpen({}, 0)]).toEqual([true, false, false]);
  });

  it('goes there as often as it takes', () => {
    // Three logs one by one, the last of them back with flour; then once more for the other.
    expect(tripsFor({ gn: 2, wn: 3 }, 1, 1)).toBe(4);
    expect(tripsFor({ gn: 2, wn: 3 }, 1, 4)).toBe(1);
    expect(tripsFor({ gn: 2, wn: 3 }, 4, 4)).toBe(3);
  });
});

/** The buyer's country: a warehouse with logs, a farm with horses (`horses` of them), four carriers, and a deal its crew is to see to. */
function country(crew: Crew, horses: number, clock?: number) {
  const zones = applyWork(null, hall, hall.col + 3, hall.row + 3, 2, 2, 2, FLAT, 'farm')!;
  const anchor = zoneIndex(hall, hall.col + 3, hall.row + 3);
  zones[anchor] = workAnchor('farm', true, 2);
  for (const [dc, dr] of [[5, 3], [6, 3], [5, 4]]) zones[cellIndex(dc, dr)] = PASTURE;
  zones[cellIndex(6, 4)] = FEEDER;
  const items = noItems();
  for (const [dc, dr] of [[-6, 5], [-5, 5], [-6, 6], [-5, 6]]) zones[cellIndex(dc, dr)] = WAREHOUSE;
  setThings(items, cellIndex(-6, 5), LOG, 27);
  const from: [number, number][] = [[1030, 500], [1030, 501]];
  const way = tradeWay(from, hall, (c, r) => (Math.abs(c - hall.col) <= 1 && Math.abs(r - hall.row) <= 1 ? 0 : 1), (c) => c)!;
  const deal: TownDeal = { id: 'd', crew, gk: FLOUR, gn: 2, wk: LOG, wn: 3, a: clock ? 9 : 4, p: 0, t: 0, way: { cells: way.cells, stands: from, length: way.length } };
  const state = { deal, now: T0, after: null as { deals?: { id: string; p: number; t: number }[] } | null };
  const data = (): TownData => ({
    zones,
    items,
    jobs: { transport: 4 },
    founded: T0 - 3_600_000,
    staff: null,
    mixed: true,
    stores: { ...NO_STORES } as StoreData,
    herds: { plans: new Map([[anchor, { species: HORSE, keep: 2 }]]), state: { pens: new Map([[anchor, { ...newPen(HORSE), adults: horses, feed: horses ? 50 : 0 }]]), caught: [], orders: [], wounds: [] } },
    deals: [state.deal],
    ...(clock ? { clock, ready: true } : {}),
  });
  const town = new Town(hall, true, FLAT, () => {}, undefined, {
    onDeal: (_, p, t) => void (state.deal = { ...state.deal, p, t }),
    onCatchUp: (after) => void (state.after = after),
  });
  const once = data();
  town.sync(once, 0);
  /** Everyone who went for the deal, the most at once, and the animals they went with. */
  const go = (seconds: number) => {
    let most = 0;
    const beasts = new Set<number>();
    for (let k = 0; k < seconds * 10 && state.deal.t < 8; k++) {
      town.advance((state.now += 100));
      const off = town.snapshot().filter((p) => p.deal === 'd');
      most = Math.max(most, off.length);
      for (const p of off) if (p.load) beasts.add(p.beast);
      if (k % 10 === 0) town.sync({ ...once, deals: [state.deal] }, 0);
    }
    return { most, beasts: [...beasts] };
  };
  return { town, state, go };
}

describe('the carriers sent', () => {
  it('are as many as were chosen, on foot when so chosen, though there are horses', () => {
    const c = country({ people: 2, beast: 0 }, 3);
    expect(c.go(1500)).toEqual({ most: 2, beasts: [0] });
    expect(c.state.deal).toMatchObject({ p: 12, t: 8 });
  }, 60_000);

  it('go with the animal chosen', () => {
    const c = country({ people: 1, beast: HORSE }, 2);
    expect(c.town.helpers(HORSE)).toBe(2);
    expect(c.go(900)).toEqual({ most: 1, beasts: [HORSE] });
    expect(c.state.deal).toMatchObject({ p: 12, t: 8 });
  }, 60_000);

  it('go on foot when there is no such animal any more', () => {
    const c = country({ people: 2, beast: HORSE }, 0);
    expect(c.go(1500)).toEqual({ most: 2, beasts: [0] });
    expect(c.state.deal).toMatchObject({ p: 12, t: 8 });
  }, 60_000);

  it('do as much in the time away as they would have, no more of them', () => {
    const done = (crew: Crew, horses: number) => {
      const c = country(crew, horses, T0 - 600_000);
      c.town.advance(T0);
      c.town.advance(T0 + 100);
      const [d] = c.state.after!.deals ?? [{ p: 0, t: 0 }];
      // One of them may have handed theirs over since.
      const { items, walkers } = c.town.view(T0 + 100);
      expect(totalOf(items, LOG) + walkers.reduce((n, w) => n + (w.load === LOG ? 1 + w.more : 0), 0)).toBe(27 - Math.max(d.p, c.state.deal.p));
      return d.p + d.t;
    };
    const one = done({ people: 1, beast: 0 }, 2);
    const four = done({ people: 4, beast: 0 }, 2);
    const horse = done({ people: 1, beast: HORSE }, 2);
    expect(four).toBeGreaterThan(one);
    expect(horse).toBeGreaterThan(one);
    expect(horse).toBeGreaterThanOrEqual(carryOf(HORSE));
  });
});
