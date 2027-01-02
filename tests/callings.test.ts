import { describe, expect, it } from 'vitest';
import { atCalling, BORN_FOR, type Calling, CALLINGS, callingOf, heedJobs, heedPosts } from '../src/callings';
import { noItems } from '../src/items';
import { CALLING_JOY, cityMood, joyAt, moodOf } from '../src/mood';
import type { CaughtUp } from '../src/offline';
import { Town, type TownData } from '../src/people';
import { NO_STORES, type StoreData } from '../src/stores';
import { ARMY, BOSS, BUILDING, GENERAL, type Job, STEWARD, TRANSPORT, UNEMPLOYED, WORKERS } from '../src/work';
import { applyWork, workAnchor, ZONE_CELLS, type ZoneGrid } from '../src/zones';
import { cellIndex } from '../src/routes';

const NOW = 1_800_000_000;

describe('what people are born to do', () => {
  it('never changes, and is shared out as it should be', () => {
    expect(Object.values(BORN_FOR).reduce((n, k) => n + k, 0)).toBe(100);
    for (const key of ['27_13', '5_40', '118_9']) {
      const n = new Map<Calling, number>();
      for (let id = 0; id < 2000; id++) n.set(callingOf(key, id), (n.get(callingOf(key, id)) ?? 0) + 1);
      for (const c of CALLINGS) expect(Math.abs(n.get(c)! / 20 - BORN_FOR[c])).toBeLessThan(3);
      // Not one and the same for those born one after another.
      let alike = 0;
      for (let id = 1; id < 2000; id++) if (callingOf(key, id) === callingOf(key, id - 1)) alike++;
      expect(alike).toBeLessThan(400);
    }
  });

  it('is done by leaders of their own trade too', () => {
    expect(atCalling('bakery', BOSS, 'bakery')).toBe(true);
    expect(atCalling('bakery', WORKERS, 'mill')).toBe(false);
    expect(atCalling('bakery', WORKERS, undefined)).toBe(false);
    expect(atCalling('army', GENERAL, undefined)).toBe(true);
    expect(atCalling('transport', TRANSPORT, undefined)).toBe(true);
  });
});

describe('who does what', () => {
  it('goes by what they were born for, with as many at each job as before', () => {
    const born: Calling[] = ['transport', 'bakery', 'build', 'army', 'bakery', 'farm'];
    const jobs: Job[] = [WORKERS, TRANSPORT, UNEMPLOYED, BUILDING, UNEMPLOYED, ARMY];
    const before = [...jobs].sort();
    heedJobs(born, jobs, [{ kind: 'bakery', want: 1 }]);
    expect([...jobs].sort()).toEqual(before);
    expect(jobs[0]).toBe(TRANSPORT);
    expect(jobs[2]).toBe(BUILDING);
    expect(jobs[3]).toBe(ARMY);
    // One place in the bakery: the first baker has it, the other stays out of it.
    expect([jobs[1], jobs[4]].filter((job) => job === WORKERS)).toHaveLength(1);
    const settled = jobs.slice();
    heedJobs(born, jobs, [{ kind: 'bakery', want: 1 }]);
    expect(jobs).toEqual(settled);
  });

  it('leaves the steward and those off with an army where they are', () => {
    const jobs: Job[] = [STEWARD, ARMY, UNEMPLOYED];
    heedJobs(['army', 'transport', 'army'], jobs, [], (k) => k === 1);
    expect(jobs).toEqual([STEWARD, ARMY, UNEMPLOYED]);
  });

  it('has workers trade buildings', () => {
    const posts = [1, 2, -1, 2];
    heedPosts(['mill', 'farm', 'mill', 'farm'], posts, (a) => (a === 1 ? 'farm' : 'mill'));
    expect(posts).toEqual([2, 1, 2, -1]);
  });
});

describe('the joy of it', () => {
  const lot = { kinds: 0, starved: false };
  it('comes on top of the rest, to 100 at most', () => {
    expect(moodOf({ home: true, called: true }, lot, NOW).points.calling).toBe(CALLING_JOY);
    const all = moodOf({ home: true, called: true }, { kinds: 4, starved: false }, NOW);
    expect(all.total).toBe(100);
    expect(cityMood([{ home: true, called: true }, { home: true }], lot, NOW)).toMatchObject({ called: 1, total: 90 });
  });
  it('is counted alike for a whole record', () => {
    const f = { first: 7, born: [NOW - 9 * 3600, NOW - 8 * 3600] };
    expect(joyAt(f, '1_1', NOW, () => true, { kinds: 0 }, (id) => id === 8)).toBe(90);
  });
});

describe('a city', () => {
  const hall = { key: '27_13', col: 1000, row: 500 };
  /** A farm and a bakery with places for three each, and thirty people sharing those and other jobs. */
  const city = () => {
    let zones: ZoneGrid | null = null;
    const staff = new Map<number, number>();
    for (const [kind, dc] of [['farm', -6], ['bakery', 5]] as const) {
      zones = applyWork(zones, hall, hall.col + dc, hall.row + 4, 2, 2, 2, () => 1, kind)!;
      zones[cellIndex(dc, 4)] = workAnchor(kind, true, 2);
      staff.set(cellIndex(dc, 4), 3);
    }
    const born = Array.from({ length: 30 }, (_, k) => NOW - 30 * 3600 + k);
    const fed = born.map(() => NOW + 30 * 3600);
    const data: TownData = {
      zones, staff, jobs: { work: 6, transport: 5, build: 3 }, founded: (NOW - 90_000) * 1000, clock: NOW * 1000,
      folk: { first: 0, born, fed }, meals: { first: 0, fed } as TownData['meals'], items: noItems(), mixed: true, woods: true,
      stores: { ...NO_STORES, cells: new Uint8Array(ZONE_CELLS), fields: new Map(), ovens: new Map() } as StoreData,
    };
    const town = new Town(hall, true, () => 1, () => {}, { grown: () => 0, felled: () => {} }, {});
    town.sync(data, 0);
    town.advance(NOW * 1000);
    return { town, staff };
  };
  /** As many as can be at the work they were born for: those born for it, or the places there are. */
  const best = () => {
    const places: Partial<Record<Calling, number>> = { farm: 3, bakery: 3, transport: 5, build: 3 };
    const ids = Array.from({ length: 30 }, (_, id) => callingOf(hall.key, id));
    return CALLINGS.reduce((n, c) => n + Math.min(places[c] ?? 0, ids.filter((x) => x === c).length), 0);
  };

  it('has as many as can be at their calling, watched or not', () => {
    const { town } = city();
    for (let t = 1; t <= 180; t++) town.advance((NOW + t) * 1000);
    expect(best()).toBeGreaterThan(6);
    expect(town.calledIds.size).toBe(best());
    expect([...town.uncalled.values()].reduce((n, k) => n + k, 0)).toBe(30 - best());

    const away = (city().town as unknown as { catchUp(s: number, from: number): CaughtUp }).catchUp(1800, NOW);
    const kinds = new Map([[cellIndex(-6, 4), 'farm'], [cellIndex(5, 4), 'bakery']]);
    expect(away.agents!.filter((a) => atCalling(callingOf(hall.key, a.id), a.job, kinds.get(a.post)))).toHaveLength(best());
  });
});
