import { describe, expect, it } from 'vitest';
import { encodeFolk, founders } from '../src/folk';
import { BREAD, encodeItems, FLOUR, LOG, noItems, setThings, STONE } from '../src/items';
import { headsIn, paid, THINGS_BRIM, THINGS_HOUR, weightOf } from '../src/purse';

describe('purses of cities', () => {
  it('weigh what lies about', () => {
    const items = noItems();
    setThings(items, 3, BREAD, 27);
    setThings(items, 4, STONE, 9);
    expect(weightOf(encodeItems(items))).toBe(36);
    setThings(items, 5, LOG, 4);
    setThings(items, 6, FLOUR, 2);
    expect(weightOf(encodeItems(items))).toBe(36 + 3 + 2);
    expect(weightOf(null)).toBe(0);
  });

  it('count the people', () => {
    expect(headsIn(encodeFolk(founders(1_800_000_000)))).toBe(4);
    expect(headsIn(undefined)).toBe(0);
  });

  it('fill as time goes by, up to the brim, and are paid from', () => {
    const t = 1_800_000_000_000;
    const at = (hours: number, more: number) => paid({ w: 100, t }, 0, t + hours * 3_600_000 + 5000, 10, more, THINGS_BRIM, THINGS_HOUR);
    expect(at(0, 40)).toBe(60);
    expect(at(1, 0)).toBe(400);
    expect(at(1, 450)).toBe(50);
    expect(at(0, 101)).toBeLessThan(0);
    // A week away: no less than a busy city of its size makes.
    expect(at(168, 40_000)).toBeGreaterThan(0);
    // None yet: full since the city was last worked on.
    expect(paid(undefined, t, t + 5000, 10, 0, THINGS_BRIM, THINGS_HOUR)).toBe(THINGS_BRIM);
  });
});
