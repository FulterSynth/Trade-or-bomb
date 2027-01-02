import { joyAt } from '../src/mood';
import { describe, expect, it } from 'vitest';
import {
  censusOf,
  decodeFolk,
  decodeMeals,
  encodeMeals,
  extinctAt,
  fedFloorOf,
  feedFrom,
  type Folk,
  founders,
  FULL,
  GRACE,
  HUNGER_FROM,
  hungerAt,
  lifeOf,
  type Meals,
  nextChange,
  housedAt,
  reckonBirths,
  STARVE,
} from '../src/folk';
import { REACH_CELLS } from '../src/gather';
import { BREAD, type Items, noItems, setThings, totalOf } from '../src/items';
import { catchUp } from '../src/offline';
import { Town, type TownData } from '../src/people';
import { cellIndex } from '../src/routes';
import { HOME, ZONE_CELLS, type ZoneGrid, zoneIndex } from '../src/zones';

// People need food: a loaf of bread keeps someone full for FULL (three hours),
// then they eat another from the country's stock; with none they go hungry
// (their ring drawn broken), and after STARVE (three hours) of hunger they die.

const hall = { key: '27_13', col: 1000, row: 500 };
const code = (col: number) => (col < 1008 ? 1 : 0);
const T0 = 1_800_000_000_000;
const NOW = T0 / 1000;
const OLD = T0 - 3_600_000;
const HOUR = 3600;

function homes(cells: [number, number][]): ZoneGrid {
  const zones: ZoneGrid = new Uint8Array(ZONE_CELLS);
  for (const [col, row] of cells) zones[zoneIndex(hall, col, row)] = HOME;
  return zones;
}
const FOUR_HOMES = homes([
  [994, 504],
  [996, 504],
  [994, 506],
  [996, 506],
]);

/** The founders arriving now, full until `until` (the youngest maybe longer: FULL after they were born). */
const fedFounders = (until: number): Folk => feedFrom(founders(NOW), null, until);

/** Loaves lying on open ground a little way from the town hall. */
function breadItems(n: number): Items {
  const items = noItems();
  let cell = 0;
  while (n > 0) {
    setThings(items, cellIndex(-6 + cell, 3), BREAD, Math.min(9, n));
    n -= 9;
    cell++;
  }
  return items;
}

function run(town: Town, from: number, seconds: number): number {
  let now = from;
  for (let k = 0; k < seconds * 10; k++) {
    now += 100;
    town.advance(now);
  }
  return now;
}

describe('meals', () => {
  it('are kept in a few characters a person, and read back', () => {
    const f = fedFounders(NOW + 5 * HOUR);
    const text = encodeMeals(f);
    expect(text).toMatch(/^[0-9a-z]+(\.[0-9a-z]+)+$/);
    const meals = decodeMeals(text)!;
    expect(meals.first).toBe(0);
    expect(meals.fed).toEqual(f.fed!.map(Math.floor));
    expect(decodeMeals('0')).toBeNull();
    expect(decodeMeals('0.Z')).toBeNull();
  });

  it('nobody kept: full for a day after people began to need food, or after the country was founded', () => {
    expect(fedFloorOf(null)).toBe(HUNGER_FROM + GRACE);
    expect(fedFloorOf(NOW)).toBe(NOW + GRACE);
    const f = feedFrom(founders(NOW), null, fedFloorOf(NOW));
    // The youngest founder was born three hours ago: full a day from now like the rest.
    expect(f.fed).toEqual([0, 1, 2, 3].map(() => NOW + GRACE));
    // A baby born later is born full.
    const baby = feedFrom({ first: 0, born: [NOW + 2 * GRACE] }, null, fedFloorOf(NOW));
    expect(baby.fed).toEqual([NOW + 2 * GRACE + FULL]);
  });

  it('as kept, never less than this browser has them (meals eaten here not stored yet)', () => {
    const meals: Meals = { first: 1, fed: [NOW + HOUR, NOW + 2 * HOUR] };
    const own = feedFrom(founders(NOW), null, NOW);
    own.fed![2] = NOW + 7 * HOUR;
    const f = feedFrom(founders(NOW), meals, NOW, own);
    // Person 0 has nothing kept: the floor (or FULL after birth); 1 as kept; 2 as eaten here; 3 not kept, born full.
    expect(f.fed).toEqual([NOW, NOW + HOUR, NOW + 7 * HOUR, Math.max(NOW, f.born[3] + FULL)]);
  });
});

describe('hunger', () => {
  it('the hungry are counted, and starve STARVE after they got hungry', () => {
    const f = fedFounders(NOW + HOUR);
    // Everyone is full for an hour: even the youngest was born longer than FULL ago (three hours).
    expect(f.fed).toEqual([NOW + HOUR, NOW + HOUR, NOW + HOUR, NOW + HOUR]);
    expect(censusOf(f, hall.key, NOW).hungry).toBe(0);
    // The next change: someone gets hungry.
    expect(nextChange(f, hall.key, NOW)).toBe(NOW + HOUR);
    // The hungry have no children.
    expect(censusOf(f, hall.key, NOW + 2 * HOUR)).toMatchObject({ hungry: 4, hungryYoung: 4 });
    expect(hungerAt(NOW + HOUR, NOW + HOUR + STARVE / 2)).toBeCloseTo(0.5);
    // Dead at the end of STARVE, long before old age.
    const dies = NOW + HOUR + STARVE;
    expect(censusOf(f, hall.key, dies - 1).living).toBe(4);
    expect(censusOf(f, hall.key, dies).living).toBe(0);
    expect(dies).toBeLessThan(f.born[0] + lifeOf(hall.key, 0));
    // Nobody left once the youngest starves too.
    const last = f.fed![3] + STARVE;
    expect(extinctAt(f, hall.key, last)).toBe(last);
  });

  /** An owner's town with its meals kept as the database would have them. */
  function fedTown(record: Folk, meals: Meals | null, items: Items | null) {
    const state = { folk: record as Folk | null, meals, stored: [] as string[] };
    const data = (): TownData => ({ zones: null, jobs: { transport: 0 }, founded: OLD, items, folk: state.folk, meals: state.meals });
    const town: Town = new Town(hall, true, code, () => {}, undefined, {
      onFolk: (text) => {
        state.folk = decodeFolk(text);
        town.sync(data(), 0);
      },
      onMeals: (text) => {
        state.stored.push(text);
        state.meals = decodeMeals(text);
        town.sync(data(), 0);
      },
    });
    town.sync(data(), 0);
    return { town, state };
  }

  it('someone hungry goes to the country’s bread and eats a loaf there, and is full for FULL', () => {
    const record = founders(NOW);
    // Person 0 went hungry an hour ago; the rest are full for a while yet.
    const meals: Meals = { first: 0, fed: [NOW - HOUR, NOW + 5 * HOUR, NOW + 5 * HOUR, NOW + 5 * HOUR] };
    const { town, state } = fedTown(record, meals, breadItems(2));
    let now = T0;
    // The bread lies there till they are at it: on its cell or one next to it.
    while (town.bread === 2 && now < T0 + 60_000) now = run(town, now, 0.1);
    const w = town.view(now).walkers.find((p) => p.id === 0)!;
    expect(Math.abs(Math.floor(w.x) + 6)).toBeLessThanOrEqual(1);
    expect(Math.abs(Math.floor(w.y) - 3)).toBeLessThanOrEqual(1);
    expect(town.bread).toBe(1);
    expect(now).toBeGreaterThan(T0 + 2000);
    now = run(town, now, 3);
    expect(town.folkState!.fed![0]).toBeGreaterThanOrEqual(NOW + FULL);
    expect(state.stored.length).toBe(1);
    expect(decodeMeals(state.stored[0])!.fed[0]).toBe(town.folkState!.fed![0]);
    // Nobody shown hungry.
    expect(town.view(now).walkers.every((w) => w.hunger === 0)).toBe(true);
  });

  it('people set off in time, so that nobody gets hungry while there is bread, and all eat a loaf each', () => {
    const fed = [0, 1, 2, 3].map(() => NOW + 90);
    const { town } = fedTown(founders(NOW), { first: 0, fed }, breadItems(5));
    let now = T0;
    for (let k = 0; k < 120; k++) {
      now = run(town, now, 1);
      expect(town.view(now).walkers.every((w) => w.hunger === 0)).toBe(true);
    }
    expect(town.bread).toBe(1);
    expect(town.folkState!.fed!.every((f) => f >= NOW + FULL)).toBe(true);
  });

  it('with no bread they go hungry, their ring broken more and more, and die STARVE on', () => {
    const record = founders(NOW);
    const meals: Meals = { first: 0, fed: [NOW - STARVE + HOUR / 4, NOW + 20 * HOUR, NOW + 20 * HOUR, NOW + 20 * HOUR] };
    const { town } = fedTown(record, meals, null);
    let now = run(town, T0, 1);
    expect(town.count).toBe(4);
    const hungry = town.view(now).walkers.filter((w) => w.hunger > 0);
    expect(hungry.length).toBe(1);
    expect(hungry[0].hunger).toBeGreaterThan(0.9);
    // Twenty minutes on they starved: three left, one lying where they fell.
    now = run(town, now + (HOUR / 3) * 1000, 0.2);
    expect(town.count).toBe(3);
    expect(town.view(now).dead.length).toBe(1);
  });

  it('where the server keeps no meals nobody goes hungry', () => {
    const record = founders(NOW - 30 * HOUR);
    const data: TownData = { zones: null, jobs: { transport: 0 }, founded: OLD, items: null, folk: record };
    const town = new Town(hall, true, code, () => {}, undefined, {});
    town.sync(data, 0);
    run(town, T0, 1);
    expect(town.hungerOn).toBe(false);
    expect(town.folkState!.fed).toBeUndefined();
    expect(censusOf(town.folkState!, hall.key, NOW + 40 * HOUR).hungry).toBe(0);
  });
});

describe('hunger while nobody watches', () => {
  function away(zones: ZoneGrid, folk: Folk, items: Items | null, seconds: number, ruins = true) {
    return catchUp(
      {
        zones,
        felled: null,
        items,
        staff: null,
        jobs: { transport: 0 },
        people: 4,
        seed: 7,
        grown: new Uint8Array(REACH_CELLS),
        flat: () => true,
        door: cellIndex(0, 2),
        folk,
        key: hall.key,
        start: NOW,
        ruins,
      },
      seconds,
    );
  }

  it('the hungry eat the bread there is, and starve once it is gone', () => {
    const after = away(FOUR_HOMES, fedFounders(NOW + HOUR), breadItems(5), 3 * 24 * HOUR);
    expect(after.changed.meals).toBe(true);
    expect(totalOf(after.items, BREAD)).toBe(0);
    const f = after.folk!;
    // Five loaves, then nothing: everyone (the children born meanwhile too) starves within a day and a half of the last meal.
    const end = NOW + 3 * 24 * HOUR;
    expect(censusOf(f, hall.key, end).living).toBe(0);
  });

  it('a country whose people all starve falls when the last of them dies', () => {
    const f = fedFounders(NOW + HOUR);
    const after = away(new Uint8Array(ZONE_CELLS), f, null, 2 * 24 * HOUR, true);
    // Nobody ate: the youngest founder, full longest, starves last.
    expect(after.fell).toBe(Math.max(...f.fed!) + STARVE);
  });

  it('everyone else reckons who eats and who starves while its player is away, just as their browser does', () => {
    for (const bread of [0, 3, 12, 40]) {
      for (const away_ of [12 * HOUR, 30 * HOUR, 3 * 24 * HOUR]) {
        const after = away(FOUR_HOMES, fedFounders(NOW + HOUR), breadItems(bread), away_);
        const reckoned = fedFounders(NOW + HOUR);
        const food = { bread, ate: 0 };
        reckonBirths(reckoned, hall.key, NOW, NOW + away_, 4, 4, (f, t) => joyAt(f, hall.key, t, housedAt(f, hall.key, t, 4), { kinds: Math.min(1, food.bread) }), food);
        expect(censusOf(reckoned, hall.key, NOW + away_)).toEqual(censusOf(after.folk!, hall.key, NOW + away_));
        // The same loaves eaten.
        expect(food.bread).toBe(totalOf(after.items, BREAD));
      }
    }
  });

  it('another player’s browser shows the same', () => {
    const days = 2 * 24 * HOUR;
    const items = breadItems(6);
    const theirs = away(FOUR_HOMES, feedFrom(founders(NOW), null, fedFloorOf(OLD / 1000)), items, days).folk!;
    const data: TownData = { zones: FOUR_HOMES, jobs: { transport: 0 }, founded: OLD, items, folk: founders(NOW), meals: null, clock: T0 };
    const other = new Town(hall, false, code, () => {}, undefined, {});
    other.sync(data, 0);
    const later = run(other, T0 + days * 1000, 1) / 1000;
    expect(other.count).toBe(censusOf(theirs, hall.key, later).living);
    expect(censusOf(other.folkState!, hall.key, later)).toEqual(censusOf(theirs, hall.key, later));
  });
});
