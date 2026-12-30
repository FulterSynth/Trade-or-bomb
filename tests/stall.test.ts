import { describe, expect, it } from 'vitest';
import { BREAD, COAL, IRON_ORE, LOG, STONE } from '../src/items';
import { giftOf, offersOf, restall, starving, type Stores } from '../src/stall';
import { decodeOffers, encodeOffers } from '../src/trade';

const city = (have: Record<number, number>, fed = 2): Stores => {
  const list: number[] = [];
  for (const [kind, n] of Object.entries(have)) list[Number(kind)] = n;
  return { have: list, people: 100, fed };
};

describe('what the steward sells', () => {
  it('is only what is to spare, for what there is least of', () => {
    expect(offersOf(city({ [LOG]: 40, [STONE]: 40, [BREAD]: 100 }, 1.2))).toEqual([]);
    const offers = offersOf(city({ [LOG]: 72, [STONE]: 10, [COAL]: 49, [BREAD]: 100 }, 1.2));
    expect(offers).toEqual([{ id: 's14', gk: LOG, gn: 5, wk: STONE, wn: 5, left: 7 }]);
    expect(decodeOffers(encodeOffers(offers))).toEqual(offers);
    expect(offersOf(city({ [IRON_ORE]: 12, [LOG]: 40, [STONE]: 40, [COAL]: 0, [BREAD]: 100 }, 1.2))[0]).toMatchObject({ gk: IRON_ORE, wk: COAL, left: 2 });
  });
  it('is food only past what a day takes of it', () => {
    const food = (fed: number) => offersOf(city({ [BREAD]: 300, [LOG]: 30, [STONE]: 30 }, fed)).filter((o) => o.gk === BREAD);
    expect(food(1.2)).toEqual([]);
    expect(food(1.6)).toMatchObject([{ left: 12 }]);
  });
  it('stays till sold out, goes at once when it runs low, and is never touched where the player made an offer', () => {
    const plenty = city({ [LOG]: 200, [STONE]: 10, [COAL]: 49, [BREAD]: 100 }, 1.2);
    const on = offersOf(plenty);
    expect(restall(on, plenty)).toBeNull();
    expect(restall(on, city({ [LOG]: 10, [BREAD]: 100 }, 1.2))).toEqual([]);
    expect(restall([{ ...on[0], left: 0 }], plenty)).toEqual(on);
    expect(restall([{ ...on[0], left: 0 }], city({ [LOG]: 10, [BREAD]: 100 }, 1.2))).toBeNull();
    expect(restall([...on, { id: 'abc', gk: BREAD, gn: 1, wk: LOG, wn: 1, left: 3 }], city({}))).toBeNull();
  });
});

describe('gifts', () => {
  it('are food past what a day takes of it, as much as the hungry need', () => {
    expect(giftOf(city({ [BREAD]: 300 }, 1.2), 10)).toBeNull();
    expect(giftOf(city({ [BREAD]: 400 }, 1.6), 3)).toEqual({ kind: BREAD, n: 6 });
    expect(giftOf(city({ [BREAD]: 400 }, 1.6), 90)).toEqual({ kind: BREAD, n: 20 });
  });
  it('go where more than a few starve', () => {
    expect(starving([], 100)).toBe(0);
    expect(starving([50, 200, 200], 100)).toBe(0);
    expect(starving([50, 60, 200], 100)).toBe(2);
    expect(starving([50, 60, ...new Array<number>(30).fill(200)], 100)).toBe(0);
  });
});
