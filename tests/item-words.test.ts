import { describe, expect, it } from 'vitest';
import { BAKED_FISH, BREAD, COAL, FLOUR, itemsTextAcc, IRON_ORE, LOG, STONE, STRAW } from '../src/items';

describe('things given or got', () => {
  it('are named in the accusative', () => {
    expect([BREAD, BAKED_FISH, LOG, COAL, IRON_ORE, STRAW, FLOUR, STONE].map((k) => itemsTextAcc(k, 1))).toEqual([
      '1 хлібину', '1 печену рибину', '1 дубову колоду', '1 брилу вугілля', '1 брилу залізної руди', "1 в'язку соломи", '1 мішок борошна', '1 камінь',
    ]);
    expect([2, 5, 11, 21].map((n) => itemsTextAcc(BREAD, n))).toEqual(['2 хлібини', '5 хлібин', '11 хлібин', '21 хлібину']);
  });
});
