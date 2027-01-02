import type { Capture } from '../src/capture';
import { calledAt } from '../src/callings';
import { joyAt } from '../src/mood';
import { allJobCounts } from '../src/work';
import { describe, expect, it } from 'vitest';
import {
  BIRTH_EVERY,
  birthPace,
  EVEN_JOY,
  housedAt,
  type JoyOf,
  bear,
  censusOf,
  decodeFolk,
  encodeFolk,
  type Folk,
  founders,
  foundersSince,
  GROW_UP,
  growthOver,
  LIE,
  LIFE,
  lifeOf,
  nextChange,
  nextId,
  oldAge,
  palenessAt,
  parentsOf,
  prune,
  reckonBirths,
  roomForChild,
  sizeAt,
} from '../src/folk';
import { REACH_CELLS } from '../src/gather';
import { type Items, LOG, noItems, setThings, totalOf } from '../src/items';
import { catchUp } from '../src/offline';
import { Town, type TownData, TRANSPORT, UNEMPLOYED } from '../src/people';
import { cellIndex, cellOfPoint } from '../src/routes';
import { applyZones, HOME, RESIDENTIAL, WAREHOUSE, ZONE_CELLS, type ZoneGrid, zoneIndex } from '../src/zones';
import { MAX_PEOPLE } from '../src/work';

// People are born in homes, grow up in three hours, grow old and die,
// whitening as they do, and lie white where they fell for a while.

const hall = { key: '27_13', col: 1000, row: 500 };
// Flat land with a sea east of column 1008.
const code = (col: number) => (col < 1008 ? 1 : 0);
const T0 = 1_800_000_000_000;
const NOW = T0 / 1000;
/** A country founded long ago, so no jeep comes. */
const OLD = T0 - 3_600_000;
const HOUR = 3600;
const at = (col: number, row: number) => zoneIndex(hall, col, row);

/** Homes of a cell each (room for one), and plots of residential zone. */
function homesAnd(homes: [number, number][], plots: [number, number][] = []): ZoneGrid {
  const zones: ZoneGrid = new Uint8Array(ZONE_CELLS);
  for (const [col, row] of homes) zones[at(col, row)] = HOME;
  for (const [col, row] of plots) zones[at(col, row)] = RESIDENTIAL;
  return zones;
}
const FOUR_HOMES: [number, number][] = [
  [994, 504],
  [996, 504],
  [994, 506],
  [996, 506],
];
const TWO_PLOTS: [number, number][] = [
  [998, 504],
  [998, 506],
];

function run(town: Town, from: number, seconds: number, each?: (now: number) => void): number {
  let now = from;
  for (let k = 0; k < seconds * 10; k++) {
    now += 100;
    town.advance(now);
    each?.(now);
  }
  return now;
}

/** A town whose record of who was born when is stored as the database would have it. */
function folkTown(zones: ZoneGrid | null, jobs: TownData['jobs'], record: Folk | null, owner = true, items: Items | null = null) {
  const state = { folk: record, stored: [] as string[] };
  const data = (): TownData => ({ zones, jobs, founded: OLD, items, folk: state.folk });
  const town: Town = new Town(hall, owner, code, () => {}, undefined, {
    onFolk: (text) => {
      state.stored.push(text);
      state.folk = decodeFolk(text);
      town.sync(data(), 0);
    },
  });
  town.sync(data(), 0);
  return {
    town,
    state,
    /** The database's record changes (another browser stored it). */
    store(next: Folk) {
      state.folk = next;
      town.sync(data(), 0);
    },
  };
}

const byId = (town: Town, id: number) => town.snapshot().find((p) => p.id === id);

describe('who was born when', () => {
  it('is kept in a few characters a person, and read back', () => {
    const f = founders(NOW);
    expect(f.born).toEqual([NOW - 21 * HOUR, NOW - 15 * HOUR, NOW - 9 * HOUR, NOW - 3 * HOUR]);
    const text = encodeFolk(f);
    expect(text).toMatch(/^0(\.[0-9a-z]+){4}$/);
    expect(text.length).toBeLessThan(30);
    expect(decodeFolk(text)).toEqual(f);
    const later = { first: 37, born: [NOW, NOW + 5, NOW + 3600] };
    expect(decodeFolk(encodeFolk(later))).toEqual(later);
    expect(nextId(later)).toBe(40);
    for (const junk of ['', '0..1', '0.A', 'x'.repeat(9), 5, null]) expect(decodeFolk(junk)).toBeNull();
  });

  it('each lives about three days, give or take a tenth, the same in every browser', () => {
    const lives = Array.from({ length: 200 }, (_, id) => lifeOf(hall.key, id));
    expect(Math.min(...lives)).toBeGreaterThanOrEqual(LIFE * 0.9);
    expect(Math.max(...lives)).toBeLessThanOrEqual(LIFE * 1.1);
    expect(new Set(lives).size).toBeGreaterThan(150);
    expect(lifeOf(hall.key, 7)).toBe(lives[7]);
    expect(lifeOf('28_13', 7)).not.toBe(lives[7]);
  });

  it('counts the living, the grown-ups and the children, knows when that next changes, and drops the dead and gone', () => {
    const f = founders(NOW);
    f.born.push(NOW - HOUR);
    expect(censusOf(f, hall.key, NOW)).toEqual({ living: 5, adults: 4, children: 1, old: 0, hungry: 0, hungryYoung: 0 });
    // The child grows up two hours on.
    expect(nextChange(f, hall.key, NOW)).toBe(NOW + 2 * HOUR);
    expect(censusOf(f, hall.key, NOW + 2 * HOUR)).toEqual({ living: 5, adults: 5, children: 0, old: 0, hungry: 0, hungryYoung: 0 });
    // The eldest dies, lies their time, and is dropped.
    const death = f.born[0] + lifeOf(hall.key, 0);
    expect(censusOf(f, hall.key, death).living).toBe(4);
    expect(prune(f, hall.key, death + LIE - 1)).toBe(false);
    expect(prune(f, hall.key, death + LIE)).toBe(true);
    expect(f.first).toBe(1);
    expect(f.born.length).toBe(4);
    // Somebody always stays listed, to number the next one born.
    const gone = founders(NOW - 30 * 24 * HOUR);
    prune(gone, hall.key, NOW);
    expect(gone.born.length).toBe(1);
    expect(gone.first).toBe(3);
  });

  it('a couple has a child every two hours, two couples one every hour, while there is room', () => {
    const f = founders(NOW);
    // One couple: the youngest founder came three hours ago, so one is due at once, then two hours on.
    expect(bear(f, NOW, NOW + 3 * HOUR, 1, 10, 4)).toBe(2);
    expect(f.born.slice(4)).toEqual([NOW, NOW + BIRTH_EVERY]);
    const g = founders(NOW);
    expect(bear(g, NOW, NOW + 3 * HOUR, 2, 10, 4)).toBe(4);
    expect(g.born.slice(4)).toEqual([NOW, NOW + HOUR, NOW + 2 * HOUR, NOW + 3 * HOUR]);
    // Room for six: two are born.
    const h = founders(NOW);
    expect(bear(h, NOW, NOW + 10 * HOUR, 2, 6, 4)).toBe(2);
    // No couple, no child.
    expect(bear(founders(NOW), NOW, NOW + 10 * HOUR, 0, 10, 4)).toBe(0);
  });

  it('the old take up no room for children: a town full of homes renews itself', () => {
    // Four living in room for four: no room, unless some of them are old.
    expect(roomForChild(4, 0, 4)).toBe(false);
    expect(roomForChild(4, 2, 4)).toBe(true);
    expect(roomForChild(MAX_PEOPLE, MAX_PEOPLE, 2 * MAX_PEOPLE)).toBe(false);
    // Room for four, four living, two of them old: two more can be born.
    expect(bear(founders(NOW), NOW, NOW + 10 * HOUR, 2, 4, 4, 2)).toBe(2);
    expect(bear(founders(NOW), NOW, NOW + 10 * HOUR, 2, 4, 4)).toBe(0);
  });

  it('children are drawn smaller; the old whiter and whiter, the dead white', () => {
    expect(sizeAt(0)).toBeCloseTo(0.55);
    expect(sizeAt(GROW_UP / 2)).toBeGreaterThan(0.7);
    expect(sizeAt(GROW_UP)).toBe(1);
    expect(palenessAt(GROW_UP, LIFE)).toBe(0);
    const pale = [0.25, 0.5, 0.75, 0.99].map((k) => palenessAt(GROW_UP + k * (LIFE - GROW_UP), LIFE));
    expect(pale).toEqual([...pale].sort((a, b) => a - b));
    expect(pale[0]).toBeLessThan(0.15);
    expect(pale[3]).toBeGreaterThan(0.8);
    expect(palenessAt(LIFE, LIFE)).toBe(1);
  });
});

describe('births', () => {
  it('a child is born in a home as soon as one is due, smaller, and takes no job', () => {
    const { town, state } = folkTown(homesAnd(FOUR_HOMES, TWO_PLOTS), { transport: 5 }, founders(NOW));
    let born: { inside: boolean; cell: number } | null = null;
    let size = 1;
    run(town, T0, 5, (now) => {
      const child = byId(town, 4);
      if (!child || born) return;
      born = { inside: child.inside, cell: cellOfPoint(child.x, child.y) };
      size = town.view(now).walkers[4].size;
    });
    // Stored at once, born the moment it was due.
    expect(state.stored.length).toBe(1);
    const record = decodeFolk(state.stored[0])!;
    expect(record.born.length).toBe(5);
    expect(record.born[4]).toBe(NOW);
    expect(town.count).toBe(5);
    expect(born).not.toBeNull();
    expect(born!.inside).toBe(true);
    expect(FOUR_HOMES.map(([col, row]) => at(col, row))).toContain(born!.cell);
    expect(size).toBeLessThan(0.6);
    // The grown-ups take the jobs, the child does not.
    expect(byId(town, 4)!.job).toBe(UNEMPLOYED);
    expect(town.snapshot().filter((p) => p.job === TRANSPORT).length).toBe(4);
    // The next one comes an hour on (two couples), not before.
    run(town, T0 + 5000, 5);
    expect(state.stored.length).toBe(1);
  });

  it('a child grows up in three hours and takes a job then', () => {
    const f = founders(NOW);
    f.born.push(NOW - GROW_UP + 2);
    const { town } = folkTown(homesAnd(FOUR_HOMES), { transport: 5 }, f, false);
    run(town, T0, 1);
    expect(byId(town, 4)!.job).toBe(UNEMPLOYED);
    expect(town.view(T0 + 1000).walkers[4].size).toBeLessThan(1);
    run(town, T0 + 1000, 4);
    expect(town.view(T0 + 5000).walkers[4].size).toBe(1);
    run(town, T0 + 5000, 5);
    expect(byId(town, 4)!.want).toBe(TRANSPORT);
  });

  it('no child without two grown-ups living in homes, nor without room for one more, nor in anyone else’s browser', () => {
    // No homes.
    const homeless = folkTown(homesAnd([], TWO_PLOTS), null, founders(NOW));
    run(homeless.town, T0, 5);
    expect(homeless.state.stored).toEqual([]);
    expect(homeless.town.count).toBe(4);
    // Homes for the four, but no room for more.
    const full = folkTown(homesAnd(FOUR_HOMES), null, founders(NOW));
    run(full.town, T0, 5);
    expect(full.state.stored).toEqual([]);
    // Someone else's country: born only when its owner stores it.
    const other = folkTown(homesAnd(FOUR_HOMES, TWO_PLOTS), null, founders(NOW), false);
    run(other.town, T0, 5);
    expect(other.state.stored).toEqual([]);
    expect(other.town.count).toBe(4);
    const next = founders(NOW);
    next.born.push(NOW);
    other.store(next);
    run(other.town, T0 + 5000, 1);
    expect(other.town.count).toBe(5);
  });

  it('the next child comes sooner to happy people than to those just taken over', () => {
    // Two couples had their last child 50 minutes ago: at 50% the next one is due in ten more.
    const f = founders(NOW);
    f.born.push(NOW - 3000);
    const zones = homesAnd(FOUR_HOMES, TWO_PLOTS);
    const births = (capture: Capture | null) => {
      let n = 0;
      const town = new Town(hall, true, code, () => {}, undefined, { onFolk: () => void n++ });
      town.sync({ zones, jobs: null, founded: OLD, items: null, folk: f, capture }, 0);
      run(town, T0, 5);
      return n;
    };
    expect(births(null)).toBe(1);
    expect(births({ hall: hall.key, by: 'x', hold: 2, at: T0, battle: '', annexed: T0, rising: null, rose: null, jobs: null })).toBe(0);
  });

  it('the founders of a country nobody kept births for are listed as they arrive', () => {
    const { town, state } = folkTown(null, null, null);
    run(town, T0, 2);
    expect(state.stored.length).toBe(1);
    const record = decodeFolk(state.stored[0])!;
    expect(record.first).toBe(0);
    expect(record.born.length).toBe(4);
    expect(censusOf(record, hall.key, NOW).adults).toBe(4);
    expect(town.count).toBe(4);
  });

  it('they come when the country was last worked on, as every other browser shows them meanwhile', () => {
    // Its player last played three days ago, before people began to be born and die.
    const clock = T0 - 3 * 24 * HOUR * 1000;
    const stored: string[] = [];
    const data = (): TownData => ({ zones: null, jobs: null, founded: clock - HOUR * 1000, items: null, folk: null, clock });
    const town: Town = new Town(hall, true, code, () => {}, undefined, { onFolk: (text) => stored.push(text) });
    town.sync(data(), 0);
    run(town, T0, 1);
    // What the player's browser brings when they come back is what the others have shown all along.
    expect(decodeFolk(stored[0])).toEqual(foundersSince(clock));
    // And someone else's browser shows those founders, three days older now: the eldest are dead.
    const other = folkTown(null, null, foundersSince(clock), false);
    run(other.town, T0, 1);
    expect(other.town.count).toBe(censusOf(foundersSince(clock), hall.key, NOW).living);
    expect(other.town.count).toBeLessThan(4);
  });
});

describe('death', () => {
  it('the old die and lie white where they fell for half an hour; what they carried goes down by them', () => {
    // Logs to carry to a warehouse.
    const items = noItems();
    setThings(items, cellIndex(-4, 1), LOG, 9);
    const zones = applyZones(null, hall, { col0: 994, row0: 504, col1: 995, row1: 505 }, WAREHOUSE, false, code)!;
    const f = founders(NOW);
    const { town, store } = folkTown(zones, { transport: 4 }, f, false, items);
    let now = T0;
    let carrier = -1;
    for (let k = 0; k < 600 && carrier < 0; k++) {
      now = run(town, now, 0.1);
      carrier = town.snapshot().find((p) => p.load === LOG)?.id ?? -1;
    }
    expect(carrier).toBeGreaterThanOrEqual(0);
    const logs = () => totalOf(town.view(now).items, LOG) + town.snapshot().filter((p) => p.load === LOG).length;
    const before = logs();
    const where = byId(town, carrier)!;
    // Their time is up now.
    const dead = { first: f.first, born: f.born.slice() };
    dead.born[carrier] = Math.floor(now / 1000) - lifeOf(hall.key, carrier);
    store(dead);
    now = run(town, now, 0.1);
    expect(byId(town, carrier)).toBeUndefined();
    expect(town.count).toBe(3);
    expect(logs()).toBe(before);
    const bodies = town.view(now).dead;
    expect(bodies.length).toBe(1);
    expect(Math.hypot(bodies[0][0] - where.x, bodies[0][1] - where.y)).toBeLessThan(0.5);
    // Still there 29 minutes on, gone after half an hour.
    now = run(town, now + 29 * 60_000, 0.1);
    expect(town.view(now).dead.length).toBe(1);
    now = run(town, now + 60_000, 0.1);
    expect(town.view(now).dead.length).toBe(0);
  });

  it('a country left with nobody gets four settlers', () => {
    const { town, state } = folkTown(null, null, founders(NOW - 100 * HOUR));
    run(town, T0, 3);
    expect(state.stored.length).toBe(1);
    const record = decodeFolk(state.stored[0])!;
    // The dead and gone are dropped; the settlers are numbered on from them.
    expect(record.first).toBe(4);
    expect(record.born.length).toBe(4);
    expect(censusOf(record, hall.key, NOW + 3).adults).toBe(4);
    expect(town.snapshot().map((p) => p.id)).toEqual([4, 5, 6, 7]);
  });

  it('the page keeps everyone with their number', () => {
    const f = founders(NOW - 100 * HOUR);
    const { town } = folkTown(null, { transport: 2 }, f);
    run(town, T0, 3);
    const saved = town.state()!;
    expect(saved.people.map((row) => row[9])).toEqual([4, 5, 6, 7]);
  });
});

describe('while nobody watches', () => {
  function away(zones: ZoneGrid, folk: Folk, seconds: number, capture: Capture | null = null) {
    return catchUp(
      {
        zones,
        felled: null,
        items: null,
        staff: null,
        jobs: { transport: 2 },
        people: 4,
        seed: 7,
        grown: new Uint8Array(REACH_CELLS),
        flat: () => true,
        door: cellIndex(0, 2),
        folk,
        key: hall.key,
        start: NOW,
        capture,
      },
      seconds,
    );
  }
  // Four homes for the founders, room for six more.
  const town = () => homesAnd(FOUR_HOMES, [...TWO_PLOTS, [998, 508], [996, 508], [994, 508], [992, 508]]);

  /** How happy a country is with so many homes, nothing baked and two carriers, some of them born to carry (see callings.ts). */
  const content = (homes: number): JoyOf => (f, t) => joyAt(f, hall.key, t, housedAt(f, hall.key, t, homes), { kinds: 0 }, calledAt(f, hall.key, t, (adults) => allJobCounts(adults, { transport: 2 }), [], null));
  /** The same of the founders, with homes for all, as they come. */
  const atFirst = () => content(4)(founders(NOW), NOW);

  it('children are born as they are due while there is room, and grow up', () => {
    const after = away(town(), founders(NOW), 24 * HOUR);
    expect(after.changed.folk).toBe(true);
    const f = after.folk!;
    expect(f.first).toBe(0);
    // Two couples at 80% or a little more: 1.6 children an hour, until the ten have room (the last may come a little later: those without a home bring happiness down).
    const every = Math.floor(HOUR / birthPace(atFirst()));
    expect(f.born.slice(4, 9)).toEqual([0, 1, 2, 3, 4].map((k) => NOW + k * every));
    expect(f.born[9]).toBeGreaterThanOrEqual(NOW + 5 * every);
    expect(f.born[9]).toBeLessThan(NOW + 5 * HOUR);
    // Then one as each of the two eldest grows old (the old take up no room for the young), not before.
    expect(f.born.slice(10)).toEqual([0, 1].map((k) => Math.floor(f.born[k] + oldAge(lifeOf(hall.key, k)))));
    expect(censusOf(f, hall.key, NOW + 24 * HOUR)).toEqual({ living: 12, adults: 11, children: 1, old: 2, hungry: 0, hungryYoung: 0 });
  });

  it('the old die and the young are born in their place, for days on end, quickly', () => {
    const started = performance.now();
    const after = away(town(), founders(NOW), 7 * 24 * HOUR);
    expect(performance.now() - started).toBeLessThan(2000);
    const f = after.folk!;
    // The founders are dead and gone, and dropped.
    expect(f.first).toBeGreaterThanOrEqual(4);
    expect(nextId(f)).toBeGreaterThan(20);
    const end = NOW + after.seconds;
    const c = censusOf(f, hall.key, end);
    expect(c.living).toBeGreaterThan(4);
    // Room for ten young ones; the old live out their days besides.
    expect(c.living - c.old).toBeLessThanOrEqual(10);
    // Reckoned to the end of the week, or to when nothing more changes before it.
    expect(nextChange(f, hall.key, end)).toBeGreaterThan(end);
  });

  it('a big town grows for a week without the reckoning running out of time', () => {
    // Sixty homes and two hundred plots, every other cell round the town hall.
    const zones: ZoneGrid = new Uint8Array(ZONE_CELLS);
    let homes = 0;
    let plots = 0;
    for (let dr = -16; dr <= 16; dr++) {
      for (let dc = -16; dc <= 16; dc++) {
        if ((Math.abs(dc) <= 3 && Math.abs(dr) <= 3) || (dc + dr) % 2) continue;
        const i = zoneIndex(hall, hall.col + dc, hall.row + dr);
        if (homes < 60) {
          zones[i] = HOME;
          homes++;
        } else if (plots < 200) {
          zones[i] = RESIDENTIAL;
          plots++;
        }
      }
    }
    const started = performance.now();
    const after = away(zones, founders(NOW), 7 * 24 * HOUR);
    expect(performance.now() - started).toBeLessThan(1000);
    expect(after.seconds).toBeGreaterThan(6.9 * 24 * HOUR);
    const c = censusOf(after.folk!, hall.key, NOW + after.seconds);
    // Young ones are born in the place of those who grow old, who live out their days besides: the town keeps renewing itself.
    expect(c.living).toBeGreaterThan(260);
    expect(c.living - c.old).toBeLessThanOrEqual(260);
    expect(encodeFolk(after.folk!).length).toBeLessThan(2000);
  });

  it('fewer are born away from their player in a city just taken by someone else', () => {
    const taken: Capture = { hall: hall.key, by: 'x', hold: 2, at: T0, battle: '', annexed: T0, rising: null, rose: null, jobs: null };
    // The founders with homes, full and whole are at 80% or a little more, and 40 points less just annexed.
    const second = (capture: Capture | null) => away(town(), founders(NOW), 12 * HOUR, capture).folk!.born[5] - NOW;
    expect(second(null)).toBe(Math.floor(HOUR / birthPace(atFirst())));
    expect(second(taken)).toBe(Math.floor(HOUR / birthPace(atFirst() - 40)));
  });

  /** Who of a record is alive at `t` (server seconds), by number, with when they were born. */
  const alive = (f: Folk, t: number) => f.born.map((born, k) => [f.first + k, born]).filter(([id, born]) => born <= t && t < born + lifeOf(hall.key, id));

  it('everyone else reckons the children born while its player is away, just as their browser does when they come back', () => {
    // Four homes for the four founders, nowhere else to build: a child is born each time one of them grows old, and so on.
    const zones = homesAnd(FOUR_HOMES);
    const days = 3 * 24 * HOUR;
    const theirs = away(zones, founders(NOW), days).folk!;
    const reckoned = founders(NOW);
    expect(reckonBirths(reckoned, hall.key, NOW, NOW + days, 4, 4, content(4))).toBeGreaterThan(0);
    expect(alive(reckoned, NOW + days)).toEqual(alive(theirs, NOW + days));
    // With plots to build on (and no logs to build with), likewise.
    const withPlots = away(town(), founders(NOW), days).folk!;
    const plotted = founders(NOW);
    reckonBirths(plotted, hall.key, NOW, NOW + days, 4, 10, content(4));
    expect(alive(plotted, NOW + days)).toEqual(alive(withPlots, NOW + days));

    // Another player's browser, three days after the country was last worked on: the same people.
    const record = founders(NOW);
    let clock: number | null = T0;
    let folk = record;
    const data = (): TownData => ({ zones, jobs: { transport: 2 }, founded: OLD, items: null, folk, clock });
    const other: Town = new Town(hall, false, code, () => {}, undefined, {});
    other.sync(data(), 0);
    const later = run(other, T0 + days * 1000, 1) / 1000;
    expect(alive(other.folkState!, later)).toEqual(alive(theirs, later));
    expect(other.count).toBe(censusOf(theirs, hall.key, later).living);
    // Nothing of it is stored: that is for their browser.
    expect(folk).toBe(record);
    expect(record.born.length).toBe(4);

    // They come back and store the record their browser reckoned: everyone takes it up as it is.
    const back = founders(NOW - HOUR);
    folk = back;
    clock = T0 + days * 1000;
    other.sync(data(), 0);
    run(other, T0 + days * 1000 + 2000, 1);
    expect(other.folkState).toEqual(back);
  });

  it('someone else’s country, first seen, has its people already about their work, not all just out of the town hall', () => {
    // Its player left two days ago: the founders are old, and children have been born to take their place.
    const zones = homesAnd(FOUR_HOMES);
    const left = T0 - 50 * HOUR * 1000;
    const record = foundersSince(left);
    let loaded = false;
    // Until everything stored is in, nothing of the country is known yet (and nothing said it was not ready, as it used to be for others' countries).
    const data = (): TownData =>
      loaded
        ? { zones, jobs: { build: 1, transport: 1, work: 2 }, founded: OLD, items: null, folk: record, clock: left, ready: true }
        : { zones, jobs: null, founded: OLD, items: undefined, folk: undefined, clock: undefined };
    const other: Town = new Town(hall, false, code, () => {}, undefined, {});
    other.sync(data(), 0);
    let now = T0;
    for (let k = 0; k < 20; k++) other.advance((now += 100));
    loaded = true;
    other.sync(data(), 0);
    for (let k = 0; k < 80; k++) other.advance((now += 100));
    const people = other.snapshot();
    expect(people.length).toBe(censusOf(other.folkState!, hall.key, now / 1000).living);
    // They have been out and about for a while: not one bunch coming out of the town hall's door.
    const byHall = people.filter((p) => Math.hypot(p.x, p.y - 2) < 2).length;
    expect(byHall).toBeLessThanOrEqual(1);
    expect(people.some((p) => p.work || p.inside)).toBe(true);
  });

  it('while its player plays, everyone else shows its people as stored', () => {
    const zones = homesAnd(FOUR_HOMES);
    const record = founders(NOW - 40 * HOUR);
    // Worked on a minute ago: the player is still there, and their browser stores the children as they are born.
    const data = (): TownData => ({ zones, jobs: { transport: 2 }, founded: OLD, items: null, folk: record, clock: T0 - 60_000 });
    const other: Town = new Town(hall, false, code, () => {}, undefined, {});
    other.sync(data(), 0);
    run(other, T0, 2);
    expect(other.folkState).toEqual(record);
  });

  it('the old have no children', () => {
    // Two couples, all four grey: nobody is born, however long they are away.
    const greying = { first: 0, born: [0, 1, 2, 3].map((k) => NOW - oldAge(lifeOf(hall.key, k)) - k) };
    const c = censusOf(greying, hall.key, NOW);
    expect(c).toEqual({ living: 4, adults: 4, children: 0, old: 4, hungry: 0, hungryYoung: 0 });
    expect(parentsOf(c)).toBe(0);
    const after = away(town(), greying, 12 * HOUR);
    expect(after.folk!.born.length).toBe(4);
    // A young couple among them do.
    const mixed = { first: 0, born: [NOW - oldAge(lifeOf(hall.key, 0)), NOW - oldAge(lifeOf(hall.key, 1)), NOW - 5 * HOUR, NOW - 5 * HOUR] };
    expect(parentsOf(censusOf(mixed, hall.key, NOW))).toBe(2);
    expect(away(town(), mixed, 3 * HOUR).folk!.born.length).toBeGreaterThan(4);
  });

  it('grows old halfway through grown-up life, as they grey', () => {
    const life = lifeOf(hall.key, 0);
    const f = { first: 0, born: [NOW - GROW_UP] };
    expect(nextChange(f, hall.key, NOW)).toBe(NOW - GROW_UP + oldAge(life));
    expect(palenessAt(oldAge(life), life)).toBeGreaterThan(0.2);
  });

  it('settlers come to a country left with nobody', () => {
    const after = away(homesAnd([]), founders(NOW), 4 * 24 * HOUR);
    const f = after.folk!;
    expect(f.first).toBeGreaterThanOrEqual(4);
    const c = censusOf(f, hall.key, NOW + 4 * 24 * HOUR);
    expect(c.living).toBe(4);
    // Nobody with a home, so nobody born: only the four settlers after the founders.
    expect(nextId(f)).toBe(8);
  });

  it('nobody is born or dies where the server keeps no births', () => {
    const after = catchUp(
      {
        zones: town(),
        felled: null,
        items: null,
        staff: null,
        jobs: null,
        people: 4,
        seed: 7,
        grown: new Uint8Array(REACH_CELLS),
        flat: () => true,
        door: cellIndex(0, 2),
      },
      24 * HOUR,
    );
    expect(after.folk).toBeNull();
    expect(after.changed.folk).toBe(false);
  });
});

describe('growth of a city (growthOver)', () => {
  const even = () => EVEN_JOY;
  const food = (bread: number) => ({ bread, ate: 0 });
  const day = 4 * 3600;
  const people = (n: number, age: number): Folk => ({ first: 0, born: Array.from({ length: n }, () => NOW - age) });

  it('counts the children to be born while there are homes and room, and leaves the record alone', () => {
    const f = people(4, GROW_UP + 3600);
    // Two couples: a child an hour, the first one due at once.
    const g = growthOver(f, hall.key, NOW, NOW + day, 4, 50, even, food(0));
    expect(g.born).toBeGreaterThanOrEqual(4);
    expect(g).toMatchObject({ aged: 0, starved: 0 });
    expect(f.born.length).toBe(4);
    expect(growthOver(f, hall.key, NOW, NOW + day, 4, 4, even, food(0)).born).toBe(0);
  });

  it('tells those who die of old age from those who starve', () => {
    const old: Folk = { first: 0, born: [NOW - lifeOf(hall.key, 0) + 3600, NOW - GROW_UP] };
    expect(growthOver(old, hall.key, NOW, NOW + day, 0, 0, even, food(0))).toEqual({ born: 0, aged: 1, starved: 0 });
    const hungry = (): Folk => ({ first: 0, born: [NOW - GROW_UP, NOW - GROW_UP], fed: [NOW - 3600, NOW - 3600] });
    expect(growthOver(hungry(), hall.key, NOW, NOW + day, 0, 0, even, food(0))).toEqual({ born: 0, aged: 0, starved: 2 });
    expect(growthOver(hungry(), hall.key, NOW, NOW + day, 0, 0, even, food(9))).toEqual({ born: 0, aged: 0, starved: 0 });
  });
});

describe('happiness and births', () => {
  const grown = (n: number): Folk => ({ first: 0, born: Array.from({ length: n }, () => NOW - GROW_UP - 3600) });
  const born = (joy: number) => growthOver(grown(8), hall.key, NOW, NOW + 10 * HOUR, 8, 500, () => joy, { bread: 0, ate: 0 }).born;

  it('leaves a couple a child every BIRTH_EVERY at 50%, more above it and fewer below, none at 0', () => {
    expect([0, 25, 50, 75, 100].map(birthPace)).toEqual([0, 0.5, 1, 1.5, 2]);
    expect(born(0)).toBe(0);
    for (const joy of [20, 50, 60, 80]) expect(born(joy + 20)).toBeGreaterThan(born(joy));
  });
});
