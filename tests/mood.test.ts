import { describe, expect, it } from 'vitest';
import { FULL, founders, HEALTH, LIE, STARVE } from '../src/folk';
import { cityMood, countryMood, moodOf, soulsOf, starvedLately } from '../src/mood';

const NOW = 1_800_000_000;
const all = { kinds: 4, starved: false };

describe('a person’s happiness', () => {
  it('is 100 with a home, food, health and every kind of food, and adds up from its causes', () => {
    expect(moodOf({ home: true, fed: NOW + 60 }, all, NOW).total).toBe(100);
    const poor = moodOf({ home: false, fed: NOW + 60 }, { kinds: 1, starved: false }, NOW);
    expect(poor.points).toEqual({ home: 0, full: 30, health: 20, food: 5, calling: 0, hunger: 0, starved: 0, foreign: 0 });
    expect(poor.total).toBe(55);
  });

  it('falls the longer they are hungry, and never below 0', () => {
    const at = (share: number, home = true) => moodOf({ home, fed: NOW - share * STARVE }, { kinds: 0, starved: true }, NOW);
    expect(at(0.1).total).toBeGreaterThan(at(0.3).total);
    for (const share of [0.1, 0.5, 0.99]) for (const home of [true, false]) {
      const { total, points } = at(share, home);
      expect(total).toBeGreaterThanOrEqual(0);
      expect(Object.values(points).reduce((a, b) => a + b)).toBe(total);
    }
  });

  it('gives the wounded their share for health', () => {
    // Half their hit points left, healing in a home (20 an hour).
    const wound = { whole: NOW + (HEALTH / 2 / 20) * 3600, home: true };
    expect(moodOf({ home: true, fed: NOW + FULL, wound }, all, NOW).points.health).toBe(10);
  });

  it('asks for no food where nobody needs it', () => {
    expect(moodOf({ home: true }, all, NOW).points.full).toBe(30);
  });
});

describe('a city’s happiness', () => {
  it('is its people’s average, the sum of what it comes from', () => {
    const m = cityMood([{ home: true, fed: NOW + 1 }, { home: false, fed: NOW + 1 }, { home: false, fed: NOW - STARVE / 2 }], all, NOW);
    expect(m).toMatchObject({ people: 3, housed: 1, full: 2, hungry: 1, whole: 2, happy: 2, soso: 0, sad: 1 });
    expect(Object.values(m.points).reduce((a, b) => a + b)).toBe(m.total);
    expect(cityMood([], all, NOW).total).toBe(0);
  });

  it('counts the living only, and mourns those who starved while they lie there', () => {
    const f = founders(NOW);
    f.fed = f.born.map(() => NOW + FULL);
    f.fed[1] = NOW - STARVE;
    expect(soulsOf(f, 'k', NOW, (_, k) => k === 0)).toHaveLength(3);
    expect(soulsOf(f, 'k', NOW, (_, k) => k === 0).filter((s) => s.home)).toHaveLength(1);
    expect(starvedLately(f, 'k', NOW - 1)).toBe(false);
    expect(starvedLately(f, 'k', NOW + 1)).toBe(true);
    expect(starvedLately(f, 'k', NOW + LIE + 1)).toBe(false);
  });

  it('does not mourn those who died of old age', () => {
    expect(starvedLately({ first: 0, born: [NOW - 100 * 3600, NOW - 71 * 3600 * 1.15], fed: [NOW + 9, NOW + 9] }, 'k', NOW)).toBe(false);
  });
});

describe('a country’s happiness', () => {
  it('is the average of everyone in its cities, not of the cities', () => {
    const big = cityMood(Array.from({ length: 9 }, () => ({ home: true, fed: NOW + 1 })), all, NOW);
    const small = cityMood([{ home: false, fed: NOW - STARVE }], { kinds: 0, starved: true }, NOW);
    expect([big.total, small.total]).toEqual([100, 0]);
    expect(countryMood([big, small])).toEqual({ people: 10, total: 90, happy: 9, soso: 0, sad: 1 });
  });

  it('is that of its only city, and 0 with nobody', () => {
    const only = cityMood([{ home: true, fed: NOW + 1 }, { home: false, fed: NOW - STARVE / 2 }], all, NOW);
    expect(countryMood([only]).total).toBe(only.total);
    expect(countryMood([]).total).toBe(0);
  });
});
