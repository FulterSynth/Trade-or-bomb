import { describe, expect, it } from 'vitest';
import {
  copyFolk,
  deathOf,
  decodeFolk,
  decodeMeals,
  encodeFolk,
  encodeMeals,
  feedFrom,
  type Folk,
  founders,
  FULL,
  haveMeal,
  HEAL,
  HEAL_HOME,
  HEALTH,
  healthAt,
  type Meals,
  moveWounded,
  prune,
  shownHealth,
  STARVE,
  starvesAt,
  woundedAt,
} from '../src/folk';
import { REACH_CELLS } from '../src/gather';
import { BREAD, noItems, setThings } from '../src/items';
import { catchUp } from '../src/offline';
import { Town, type TownData } from '../src/people';
import { cellIndex } from '../src/routes';
import { HOME, ZONE_CELLS, zoneIndex } from '../src/zones';

// Everyone has 100 hit points: hunger takes them all over STARVE, those who
// eat heal (twice as fast living in a home), and the wounded are shown.

const hall = { key: '27_13', col: 1000, row: 500 };
const code = (col: number) => (col < 1008 ? 1 : 0);
const T0 = 1_800_000_000_000;
const NOW = T0 / 1000;
const HOUR = 3600;

/** The founders, person 0 having gone hungry `ago` seconds before NOW, the rest full for long. */
const oneHungry = (ago: number): Folk => feedFrom(founders(NOW), { first: 0, fed: [NOW - ago, NOW + 20 * HOUR, NOW + 20 * HOUR, NOW + 20 * HOUR] }, 0);
const health = (f: Folk, id: number, t: number) => healthAt(f.fed![id - f.first], f.wounds?.get(id), t);

describe('health', () => {
  it('goes from 100 to 0 over the hours of hunger, and they die when they always did', () => {
    expect(healthAt(undefined, undefined, NOW)).toBe(HEALTH);
    expect(healthAt(NOW, undefined, NOW - 1)).toBe(HEALTH);
    expect(healthAt(NOW, undefined, NOW + STARVE / 4)).toBeCloseTo(75);
    expect(healthAt(NOW, undefined, NOW + STARVE)).toBe(0);
    expect(starvesAt(NOW)).toBe(NOW + STARVE);
    expect(deathOf(NOW - HOUR, 72 * HOUR, NOW)).toBe(NOW + STARVE);
    expect(shownHealth(0.2)).toBe(1);
  });

  it('comes back once they ate, twice as fast in a home', () => {
    const at = (hp: number) => Math.min(HEALTH, hp);
    for (const [home, pace] of [[false, HEAL], [true, HEAL_HOME]] as const) {
      const f = oneHungry(STARVE / 2);
      haveMeal(f, 0, NOW, home);
      expect(health(f, 0, NOW)).toBeCloseTo(50, 1);
      expect(health(f, 0, NOW + HOUR)).toBeCloseTo(50 + pace, 1);
      // Hungry again before they are whole: they have less to lose.
      expect(health(f, 0, NOW + FULL)).toBeCloseTo(at(50 + 3 * pace), 1);
      const dies = starvesAt(f.fed![0], f.wounds!.get(0));
      expect(dies).toBeCloseTo(NOW + FULL + (STARVE * at(50 + 3 * pace)) / 100, -1);
      expect(health(f, 0, dies)).toBeCloseTo(0);
      // Fed on time they go on healing from where they were, to 100 and no further.
      haveMeal(f, 0, NOW + FULL, home);
      expect(health(f, 0, NOW + FULL)).toBeCloseTo(at(50 + 3 * pace), 1);
      haveMeal(f, 0, NOW + 2 * FULL, home);
      expect(health(f, 0, NOW + 3 * FULL)).toBeCloseTo(HEALTH);
    }
  });

  it('someone who ate a moment late is not wounded', () => {
    const f = oneHungry(60);
    haveMeal(f, 0, NOW, false);
    expect(f.wounds?.size ?? 0).toBe(0);
  });

  it('moving into a home changes only how fast they heal', () => {
    const f = oneHungry(STARVE / 2);
    haveMeal(f, 0, NOW, false);
    expect(moveWounded(f, 0, NOW + HOUR, false)).toBe(false);
    expect(moveWounded(f, 0, NOW + HOUR, true)).toBe(true);
    expect(health(f, 0, NOW + HOUR)).toBeCloseTo(60, 1);
    expect(health(f, 0, NOW + 2 * HOUR)).toBeCloseTo(80, 1);
  });

  it('is kept with the meals, in the form the server takes', () => {
    const f = oneHungry(STARVE / 2);
    expect(encodeMeals(f)).not.toContain('.00');
    haveMeal(f, 0, NOW, true);
    const text = encodeMeals(f);
    expect(text).toMatch(/^[0-9a-z]{1,8}([.][0-9a-z]{1,8})+$/);
    const meals = decodeMeals(text)!;
    expect(meals.fed).toEqual(f.fed);
    expect(meals.wounds).toEqual(f.wounds);
    const back = feedFrom(decodeFolk(encodeFolk(f))!, meals, 0);
    expect(health(back, 0, NOW + HOUR)).toBe(health(f, 0, NOW + HOUR));
    expect(decodeMeals('00.1.2')).toBeNull();
    // A copy is its own.
    const copy = copyFolk(f);
    copy.wounds!.get(0)!.home = false;
    expect(f.wounds!.get(0)!.home).toBe(true);
  });

  it('a wound comes from where the later meal does', () => {
    const own = oneHungry(STARVE / 2);
    const stale: Meals = { first: 0, fed: own.fed!.slice() };
    haveMeal(own, 0, NOW, false);
    expect(feedFrom(founders(NOW), stale, 0, own).wounds?.has(0)).toBe(true);
    // The database is further on, and has them whole.
    const later: Meals = { first: 0, fed: own.fed!.map((t) => t + HOUR) };
    expect(feedFrom(founders(NOW), later, 0, own).wounds).toBeUndefined();
  });

  it('the wounded are counted while alive, and forgotten once dead and gone', () => {
    const f = oneHungry(STARVE / 2);
    expect(woundedAt(f, hall.key, NOW - STARVE)).toBe(0);
    expect(woundedAt(f, hall.key, NOW)).toBe(1);
    expect(woundedAt(f, hall.key, NOW + STARVE)).toBe(0);
    haveMeal(f, 0, NOW, false);
    expect(woundedAt(f, hall.key, NOW + HOUR)).toBe(1);
    expect(prune(f, hall.key, NOW + 20 * HOUR)).toBe(true);
    expect(f.wounds!.size).toBe(0);
  });
});

describe('health in a town', () => {
  const HOMES = new Uint8Array(ZONE_CELLS);
  for (const col of [994, 996]) for (const row of [504, 506]) HOMES[zoneIndex(hall, col, row)] = HOME;
  const bread = () => {
    const items = noItems();
    setThings(items, cellIndex(-6, 3), BREAD, 9);
    return items;
  };

  function watch(items: TownData['items']) {
    const state = { folk: founders(NOW) as Folk | null, meals: { first: 0, fed: [NOW - STARVE / 2, NOW + 20 * HOUR, NOW + 20 * HOUR, NOW + 20 * HOUR] } as Meals | null, stored: 0 };
    const data = (): TownData => ({ zones: HOMES, jobs: { transport: 0 }, founded: T0 - HOUR * 1000, items, folk: state.folk, meals: state.meals });
    const town: Town = new Town(hall, true, code, () => {}, undefined, {
      onFolk: (text) => {
        state.folk = decodeFolk(text);
        town.sync(data(), 0);
      },
      onMeals: (text) => {
        state.stored++;
        state.meals = decodeMeals(text);
        town.sync(data(), 0);
      },
    });
    town.sync(data(), 0);
    let now = T0;
    const run = (seconds: number) => {
      for (let k = 0; k < seconds * 10; k++) town.advance((now += 100));
    };
    const shown = () => town.view(now).walkers.find((w) => w.id === 0)!.health;
    return { state, town, run, shown, hurt: () => town.view(now).walkers.filter((w) => w.health < HEALTH).length };
  }

  it('someone hungry with nothing to eat shows less and less health', () => {
    const { run, shown, hurt } = watch(null);
    run(1);
    const before = shown();
    expect(before).toBeCloseTo(50, 0);
    expect(hurt()).toBe(1);
    run(20);
    expect(shown()).toBeLessThan(before);
  });

  it('someone hungry eats and heals at the pace of a home, and it is stored', () => {
    const { state, run, shown } = watch(bread());
    run(62);
    expect(state.stored).toBeGreaterThan(0);
    expect(state.meals!.wounds!.get(0)!.home).toBe(true);
    expect(shown()).toBeCloseTo(50, 0);
    // Nothing more is stored while they heal.
    const stored = state.stored;
    run(70);
    expect(state.stored).toBe(stored);
  });

  it('those hungry while nobody plays heal from the bread there is', () => {
    const after = catchUp(
      {
        zones: HOMES,
        felled: null,
        items: bread(),
        staff: null,
        jobs: { transport: 0 },
        people: 4,
        seed: 7,
        grown: new Uint8Array(REACH_CELLS),
        flat: () => true,
        door: cellIndex(0, 2),
        folk: oneHungry(STARVE / 2),
        key: hall.key,
        start: NOW,
        ruins: true,
      },
      HOUR,
    );
    expect(health(after.folk!, 0, NOW + HOUR)).toBeCloseTo(50 + HEAL_HOME, 0);
  });
});
