import { afterEach, describe, expect, it } from 'vitest';
import { GRID_COLS } from '../src/config';
import { clockText, darkness, DAY, HOUR, hourAt, sleepier, sleepinessAt, sleepLeft, upUntil, WORN_OUT } from '../src/daytime';
import { reachIndex, REACH_CELLS } from '../src/gather';
import { LOG, noItems, setThings, totalOf } from '../src/items';
import { type Away, catchUp } from '../src/offline';
import { HALL, setCrowd, Town, type TownData } from '../src/people';
import { cellIndex } from '../src/routes';
import { HOME, HOME_BIG, HOME_PART, zoneIndex, ZONE_CELLS } from '../src/zones';

// Day and night go round the map, an hour of the game in ten real minutes,
// and people sleep at night in their homes.

const hall = { key: '27_13', col: 1000, row: 500 };
const FLAT = () => 1;

/** The first moment (server seconds) after `t` that it is `hour` at the hall. */
const when = (hour: number, t = 1_800_000_000) => t + ((((hour - hourAt(hall.col, t)) % 24) + 24) % 24) * HOUR;

describe('the time of day', () => {
  it('goes by in ten real minutes an hour, and round the map from east to west', () => {
    const t = when(12);
    expect(hourAt(hall.col, t)).toBeCloseTo(12, 6);
    expect(hourAt(hall.col, t + 600)).toBeCloseTo(13, 6);
    expect(hourAt(hall.col, t + 4 * 3600)).toBeCloseTo(12, 6);
    expect(hourAt(hall.col + GRID_COLS / 2, t)).toBeCloseTo(0, 6);
    // Further east it is later.
    expect(hourAt(hall.col + GRID_COLS / 24, t)).toBeCloseTo(13, 6);
    // Across the date line it goes on without a jump.
    expect(hourAt(GRID_COLS, t)).toBeCloseTo(hourAt(0, t), 6);
  });

  it('is dark while people sleep and light by day', () => {
    expect([0, 3, 22, 23.9].map(darkness)).toEqual([1, 1, 1, 1]);
    expect([8, 12, 19].map(darkness)).toEqual([0, 0, 0]);
    expect(darkness(21)).toBeGreaterThan(0);
    expect(darkness(21)).toBeLessThan(1);
  });

  it('sends everyone to bed for eight hours, not all at once', () => {
    for (let id = 0; id < 50; id++) {
      expect(sleepLeft(id, 12)).toBe(0);
      expect(sleepLeft(id, 21.4)).toBe(0);
      expect(sleepLeft(id, 6.6)).toBe(0);
      expect(sleepLeft(id, 2)).toBeGreaterThan(3 * HOUR);
      expect(sleepLeft(id, 22.6)).toBeLessThanOrEqual(8 * HOUR);
      expect(sleepLeft(id, 22.6)).toBeGreaterThan(6.8 * HOUR);
    }
    expect(new Set(Array.from({ length: 50 }, (_, id) => sleepLeft(id, 22) > 0)).size).toBe(2);
  });

  it('makes people sleepy by evening and rested by morning', () => {
    for (let id = 0; id < 20; id++) {
      expect(sleepinessAt(id, 14)).toBeCloseTo(0.5, 1);
      expect(sleepinessAt(id, 21.4)).toBeGreaterThan(0.9);
      expect(sleepinessAt(id, 5.4)).toBeLessThan(0.05);
    }
    expect(sleepier(1, 1e6, false)).toBe(WORN_OUT);
  });

  it('is shown to ten minutes', () => {
    expect([0, 7.67, 23.99].map(clockText)).toEqual(['00:00', '07:40', '23:50']);
  });
});

describe('people at night', () => {
  afterEach(() => setCrowd(null));

  const zones = () => {
    const out = new Uint8Array(ZONE_CELLS);
    out[zoneIndex(hall, 1003, 502)] = HOME;
    out[zoneIndex(hall, 1005, 502)] = HOME;
    return out;
  };
  const town = (from: number, more: Partial<TownData> = {}, trees = true) => {
    const grown = (col: number, row: number) => (trees && col === 1006 && row >= 496 && row <= 499 ? 3 : 0);
    const gather = new Uint8Array(REACH_CELLS);
    for (let r = 496; r <= 499; r++) gather[reachIndex(6, r - 500)] = LOG;
    let felled = 0;
    const t = new Town(hall, true, FLAT, () => {}, { grown, felled: () => felled++ });
    t.sync({ zones: zones(), jobs: { work: 4 }, founded: null, nights: true, gather, ...more }, 0);
    let now = from * 1000;
    const run = (seconds: number) => {
      for (let k = 0; k < seconds * 10; k++) t.advance((now += 100));
    };
    return { t, run, felled: () => felled };
  };

  it('leave their work and sleep where they live till morning, then go back to it', () => {
    const { t, run, felled } = town(when(21));
    run(200);
    expect(t.sleeping).toBe(0);
    expect(t.snapshot().some((p) => p.chop >= 0)).toBe(true);
    // Half past ten, and a while to walk home.
    run(1.5 * HOUR - 200 + 60);
    expect(t.sleeping).toBe(4);
    const night = t.snapshot();
    expect(night.filter((p) => p.home !== HALL).length).toBe(2);
    expect(night.every((p) => p.inside && !p.work)).toBe(true);
    const before = felled();
    run(4 * HOUR);
    expect(t.sleeping).toBe(4);
    expect(felled()).toBe(before);
    run(4.5 * HOUR);
    expect(t.sleeping).toBe(0);
    expect(felled()).toBeGreaterThan(before);
  });

  it('sleep in beds of their own, also once the page is opened again at night', () => {
    const night = when(23);
    const grid = new Uint8Array(ZONE_CELLS);
    // Three homes of four beds, for twelve people.
    for (const [col, row] of [[1003, 502], [1006, 502], [1003, 505]]) for (const [c, r] of [[0, 0], [1, 0], [0, 1], [1, 1]]) grid[zoneIndex(hall, col + c, row + r)] = c || r ? HOME_PART : HOME_BIG;
    const born = Array.from({ length: 12 }, (_, k) => night - 20 * 3600 + k * 60);
    const open = (at: number, state: ReturnType<Town['state']>, owner = true) => {
      const t = new Town(hall, owner, FLAT, () => {}, undefined, { saved: () => state });
      t.sync({ zones: grid, jobs: { work: 6 }, founded: null, nights: true, items: null, folk: { first: 0, born }, clock: at * 1000 - 1000, ready: true }, 0);
      let now = at * 1000;
      for (let k = 0; k < 20; k++) t.advance((now += 100));
      return t;
    };
    const apart = (t: Town) => {
      const at = t.snapshot();
      expect(at.length).toBe(12);
      expect(t.sleeping).toBe(12);
      let least = Infinity;
      at.forEach((p, k) => at.slice(0, k).forEach((q) => (least = Math.min(least, Math.hypot(p.x - q.x, p.y - q.y)))));
      expect(least).toBeGreaterThan(0.5);
      return at;
    };
    const first = open(night, null);
    const homes = apart(first).map((p) => p.home);
    const saved = first.state()!;
    // They wake where they went to bed, in the same homes, whatever the order they were given them in.
    saved.people.forEach((row) => expect(row[14]).toBe(homes[row[9]]));
    const swap = [saved.people[0], saved.people[11]];
    [swap[0][7], swap[1][7]] = [swap[1][7], swap[0][7]];
    [swap[0][14], swap[1][14]] = [swap[1][14], swap[0][14]];
    const again = apart(open(night + 10, saved));
    expect(again[0].home).toBe(homes[11]);
    expect(again[11].home).toBe(homes[0]);
    // What a page from before kept, without homes.
    apart(open(night + 10, { ...saved, people: saved.people.map((row) => row.slice(0, 14)) }));
    // Kept too long ago to go by (the country was played elsewhere since): in bed all the same, not coming out of the town hall.
    apart(open(night + 60, saved));
    // Someone else's browser.
    apart(open(night, null, false));
  });

  it('put down what they carry before they go to bed', () => {
    const { t, run } = town(when(21));
    run(2 * HOUR);
    expect(t.snapshot().every((p) => p.load === 0)).toBe(true);
  });

  it('take a new job without getting up', () => {
    const { t, run } = town(when(23), {}, false);
    run(120);
    expect(t.sleeping).toBe(4);
    t.sync({ zones: zones(), jobs: { build: 4 }, founded: null, nights: true }, 0);
    run(5);
    expect(t.sleeping).toBe(4);
    expect(t.snapshot().every((p) => p.job === 2)).toBe(true);
  });

  it('stay up on the first day of their country, and where nobody told them to sleep', () => {
    const now = when(23);
    const fresh = town(now, { founded: (now - 3600) * 1000 });
    fresh.run(200);
    expect(fresh.t.sleeping).toBe(0);
    expect(fresh.t.snapshot().some((p) => p.chop >= 0)).toBe(true);
    const never = town(now, { nights: undefined });
    never.run(200);
    expect(never.t.sleeping).toBe(0);
  });

  const away = (start: number, night: Away['night']): Away => {
    const items = noItems();
    // Logs to carry to and fro: trees marked to fell.
    const grown = new Uint8Array(REACH_CELLS);
    const gather = new Uint8Array(REACH_CELLS);
    for (let c = -8; c <= 8; c++) for (const r of [-6, -7, -8, 6, 7, 8]) {
      grown[reachIndex(c, r)] = 4;
      gather[reachIndex(c, r)] = LOG;
    }
    return { zones: null, felled: null, items, staff: null, jobs: { work: 4 }, people: 4, seed: 1, grown, gather, flat: () => true, door: cellIndex(0, 2), start, night };
  };
  const logs = (start: number, seconds: number, night: Away['night']) => catchUp(away(start, night), seconds).report.logs;

  it('sleep while nobody watches too: about a third less gets done in a day', () => {
    const night = { col: hall.col, from: -Infinity };
    const start = when(12);
    const all = logs(start, DAY, null);
    const some = logs(start, DAY, night);
    expect(all).toBeGreaterThan(100);
    expect(some / all).toBeGreaterThan(0.62);
    expect(some / all).toBeLessThan(0.71);
    // Nothing in the middle of the night, and as much as ever on a first day.
    expect(logs(when(23), 6 * HOUR, night)).toBe(0);
    expect(logs(when(23), 6 * HOUR, { col: hall.col, from: upUntil(when(22) * 1000) })).toBe(logs(when(23), 6 * HOUR, null));
  });

  it('live through the time away as if the page had stayed open', () => {
    // Away over a night, back in the middle of the next one: everyone in bed.
    setCrowd(4);
    const end = when(2, when(12) + DAY);
    const t = new Town(hall, true, FLAT, () => {});
    t.sync({ zones: zones(), jobs: { work: 4 }, founded: null, nights: true, items: null, clock: (end - DAY) * 1000 }, 0);
    t.advance(end * 1000);
    t.advance(end * 1000 + 100);
    expect(t.sleeping).toBe(4);
  });

  it('nothing they had is lost over the night', () => {
    const items = noItems();
    setThings(items, cellIndex(3, 3), LOG, 5);
    const a = away(when(20), { col: hall.col, from: -Infinity });
    const after = catchUp({ ...a, items }, DAY);
    expect(totalOf(after.items, LOG)).toBe(5 + after.report.logs);
  });
});
