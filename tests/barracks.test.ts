import { CORE_SIDE } from '../src/cells';
import { describe, expect, it } from 'vitest';
import { drivesOff, type Guard, levy, mostSoldiers, musterOf, restNow, soldiersText } from '../src/army';
import { KEEP_HIRED } from '../src/market';
import { LIMITED, noTally, type Plan } from '../src/plans';
import { CHASED, DRIVEN, entryId, type Happening, readEntry, STOLEN, storiesOf, storyText } from '../src/events';
import { LOG, noItems, STONE } from '../src/items';
import { catchUp } from '../src/offline';
import { Town, type TownData } from '../src/people';
import { REACH_CELLS } from '../src/gather';
import { cellIndex } from '../src/routes';
import { storeIds } from '../src/stores';
import { planSites, siteChanges } from '../src/sites';
import { ARMY, COMMANDER, type JobCounts, setCrowd, UNEMPLOYED } from '../src/work';
import { applyWork, decodeZones, encodeZones, layoutOf, ZONE_KINDS, isPasture, FEEDER, PASTURE_PLAN } from '../src/zones';

// Barracks, their soldiers, and what they do about thieves.

const T0 = 1_800_000_000_000;
const OLD = T0 - 3_600_000;
const hall = { key: '27_13', col: 1000, row: 500 };
const code = () => 1;
const planned = (w = 2, h = 2, door = 2) => applyWork(null, hall, 1004, 502, w, h, door, code, 'barracks')!;
const built = () => {
  const grid = planned();
  const b = layoutOf(grid).buildings[0];
  grid[b.anchor] += 4;
  return { grid, anchor: b.anchor };
};

function run(town: Town, from: number, seconds: number): number {
  let now = from;
  for (let k = 0; k < seconds * 10; k++) {
    now += 100;
    town.advance(now);
  }
  return now;
}

const data = (over: Partial<TownData> = {}): TownData => ({ zones: null, jobs: null, founded: OLD, items: null, staff: null, ...over });

describe('barracks', () => {
  it('are planned in any size with a door on any side, stored and read back', () => {
    for (let door = 0; door < 4; door++) {
      const grid = planned(3, 2, door);
      const back = decodeZones(encodeZones(grid))!;
      expect([...back]).toEqual([...grid]);
      expect(layoutOf(back).buildings).toMatchObject([{ kind: 'barracks', w: 3, h: 2, door, planned: true }]);
    }
    expect(Math.max(...planned())).toBeLessThan(ZONE_KINDS);
    // They do not run into the kinds of pasture.
    for (const kind of planned()) expect(isPasture(kind)).toBe(false);
    expect([PASTURE_PLAN, FEEDER]).toEqual([90, 93]);
  });

  it('are built from logs and stone by builders', () => {
    const grid = planned();
    const [site] = planSites(grid, layoutOf(grid), 0, () => true, () => 0, 1);
    expect(site).toMatchObject({ kind: 'barracks', w: 2, h: 2 });
    expect(site.need.length).toBe(4);
    for (const c of siteChanges(grid, site)) grid[c.index] = c.to;
    expect(layoutOf(grid).buildings).toMatchObject([{ kind: 'barracks', planned: false }]);
  });

  it('make soldiers of those they want, who stay by them, and let them go once gone', () => {
    const { grid, anchor } = built();
    const town = new Town(hall, true, code);
    town.sync(data({ zones: grid, staff: new Map([[anchor, 2]]) }), 0);
    const now = run(town, T0, 120);
    const soldiers = town.view(now).walkers.filter((w) => w.job === ARMY);
    expect(soldiers.length).toBe(2);
    const b = layoutOf(grid).buildings[0];
    for (const w of soldiers) expect(Math.hypot(w.x - b.dc - 1, w.y - b.dr - 1)).toBeLessThan(6);
    town.sync(data({ zones: planned(), staff: new Map([[anchor, 2]]) }), 1);
    const later = run(town, now, 60);
    expect(town.view(later).walkers.filter((w) => w.job === ARMY).length).toBe(0);
  });
});

describe('a commander', () => {
  const jobsOf = (free: number, army: number): JobCounts => [free, 0, 0, 0, 0, army];

  it('keeps a tenth of the grown-ups under arms in a war, the player\'s own among them', () => {
    expect(levy(50, null, 9)).toBe(0);
    expect(levy(50, 10, 9)).toBe(0);
    expect(levy(50, 10, 10)).toBe(5);
    expect(levy(41, 10, 10)).toBe(5);
    const kept = { needed: 0, since: null };
    expect([...musterOf(jobsOf(40, 2), new Map([[7, 2]]), [7], levy(50, 1, 2), kept, 0)]).toEqual([[7, 3]]);
    // Peace: they stay a little while, then go back to work.
    expect([...musterOf(jobsOf(40, 2), new Map([[7, 2]]), [7], 0, kept, 10)]).toEqual([[7, 3]]);
    expect([...musterOf(jobsOf(40, 2), new Map([[7, 2]]), [7], 0, kept, 10 + KEEP_HIRED)]).toEqual([]);
  });

  it('calls them up once a war is declared, watched or not', () => {
    const { grid, anchor } = built();
    const plans = new Map<number, Plan>([[anchor, { week: false, max: new Map(), boss: LIMITED }]]);
    setCrowd(45);
    try {
      const soldiers = (war: number | null) => {
        const town = new Town(hall, true, code);
        town.sync(data({ zones: grid, plans: { plans, made: null } as unknown as TownData['plans'], war }), 0);
        return town.view(run(town, T0, 5)).walkers.filter((w) => w.job === ARMY || w.job === COMMANDER).length;
      };
      expect(soldiers(null)).toBe(2);
      expect(soldiers(T0 - 1000)).toBe(5);
    } finally {
      setCrowd(null);
    }
    // The same while nobody watches, from the moment it was declared.
    const t = T0 / 1000;
    const born = Array.from({ length: 45 }, (_, k) => t - 30 * 3600 + k);
    const soldiersAway = (war: number | null) =>
      catchUp(
        {
          zones: grid, felled: null, items: noItems(), staff: null, jobs: { steward: 1 }, people: 45, seed: 1, flat: () => true, door: cellIndex(0, 2), mixed: true, start: t,
          folk: { first: 0, born, fed: born.map(() => t + 90_000) }, key: hall.key, ruins: true, plans: { col: hall.col, plans: [...plans], made: noTally() }, grown: new Uint8Array(REACH_CELLS * 5), war,
        },
        1800,
      ).agents.filter((a) => a.job === ARMY).length;
    expect([soldiersAway(null), soldiersAway(T0), soldiersAway(T0 + 900_000), soldiersAway(T0 + 7_200_000)]).toEqual([2, 5, 5, 2]);
  });

  it('takes on two to take turns, a soldier for each thief, and lets them go later', () => {
    const kept = { needed: 0, since: null };
    expect([...musterOf(jobsOf(5, 0), new Map(), [7], 0, kept, 0)]).toEqual([[7, 2]]);
    expect([...musterOf(jobsOf(5, 2), new Map([[7, 2]]), [7], 0, kept, 0)]).toEqual([]);
    expect([...musterOf(jobsOf(5, 2), new Map([[7, 2]]), [7], 4, kept, 1)]).toEqual([[7, 2]]);
    // Never more than there are with no job.
    expect([...musterOf(jobsOf(1, 2), new Map([[7, 2]]), [7], 4, kept, 1)]).toEqual([[7, 1]]);
    expect([...musterOf(jobsOf(5, 2), new Map([[7, 2]]), [7], 0, kept, 10)]).toEqual([[7, 2]]);
    expect([...musterOf(jobsOf(5, 2), new Map([[7, 2]]), [7], 0, kept, 10 + KEEP_HIRED)]).toEqual([]);
    // No commander, nobody taken on, whoever steals.
    expect([...musterOf(jobsOf(5, 0), new Map(), [], 4, kept, 0)]).toEqual([]);
    expect([...musterOf(jobsOf(5, 1), new Map([[7, 1]]), [7, 9], 4, kept, 0)]).toEqual([[9, 2], [7, 1]]);
  });

  it('is one of the soldiers, and has thieves met by people who had no job', () => {
    const { grid, anchor } = built();
    const town = new Town(hall, true, code);
    const over = { zones: grid, staff: null, plans: { plans: new Map([[anchor, { week: false, max: new Map(), boss: LIMITED }]]), made: null } } as Partial<TownData>;
    town.sync(data(over), 0);
    let now = run(town, T0, 60);
    const jobs = () => town.view(now).walkers.map((w) => w.job).sort();
    expect(jobs()).toEqual([UNEMPLOYED, UNEMPLOYED, ARMY, COMMANDER]);
    expect(town.commanderAt(anchor)).toEqual({ hired: 2 });
    expect(town.bossed[ARMY]).toBe(2);
    town.sync(data({ ...over, alarms: ['a', 'b'].map((id, k) => ({ id, cell: 16 * CORE_SIDE + 5 + 3 * k })) }), 0);
    now = run(town, now, 60);
    expect(['a', 'b'].map((id) => town.watchOf(id))).toEqual(['there', 'there']);
    expect(jobs()).toEqual([UNEMPLOYED, UNEMPLOYED, ARMY, COMMANDER]);
    town.sync(data({ ...over, plans: { plans: new Map(), made: null } }), 0);
    now = run(town, now, 60);
    expect(jobs()).toEqual([UNEMPLOYED, UNEMPLOYED, UNEMPLOYED, UNEMPLOYED]);
  });

  it('stays while the player is away, with one to relieve them', () => {
    const { grid, anchor } = built();
    const plans = { col: hall.col, plans: [[anchor, { week: false, max: new Map(), boss: LIMITED }]] as [number, { week: boolean; max: Map<number, number>; boss: typeof LIMITED }][], made: { day: 0, made: new Map() } };
    const { agents } = catchUp({ zones: grid, items: noItems(), felled: null, staff: null, jobs: null, people: 4, seed: 7, grown: new Uint8Array(REACH_CELLS), flat: () => true, door: cellIndex(0, 2), stores: { ids: storeIds(grid, null), quotas: new Map() }, plans }, 3600);
    expect(agents.map((a) => a.job).sort()).toEqual([UNEMPLOYED, UNEMPLOYED, ARMY, ARMY]);
  });
});

describe('soldiers against thieves', () => {
  const cell = 16 * CORE_SIDE + 5;
  const guarded = (soldiers: number, thieves: string[]) => {
    const { grid, anchor } = built();
    const town = new Town(hall, true, code);
    const over = { zones: grid, staff: new Map([[anchor, soldiers]]), alarms: null };
    town.sync(data(over), 0);
    const now = run(town, T0, 60);
    town.sync(data({ ...over, alarms: thieves.map((id, k) => ({ id, cell: cell + 3 * k })) }), 0);
    return { town, now, over };
  };

  it('one runs to each robbed cell and stays there till the raid is over', () => {
    const { town, now, over } = guarded(2, ['a', 'b', 'c']);
    let t = run(town, now, 2);
    expect(['a', 'b'].map((id) => town.watchOf(id))).toEqual(['coming', 'coming']);
    // More thieves than soldiers: the last one is let be.
    expect(town.watchOf('c')).toBe('none');
    t = run(town, t, 40);
    expect(['a', 'b'].map((id) => town.watchOf(id))).toEqual(['there', 'there']);
    town.sync(data({ ...over, alarms: null }), 0);
    run(town, t, 5);
    expect(town.watchOf('a')).toBe('none');
  });

  it('nobody comes without soldiers', () => {
    const { town, now } = guarded(0, ['a']);
    run(town, now, 30);
    expect(town.watchOf('a')).toBe('none');
  });

  it('one alone sleeps through the night, two are there at any time', () => {
    const { grid, anchor } = built();
    // A quarter of a game day apart, so that one of them is night.
    const over24 = (soldiers: number) => [0, 1, 2, 3].map((k) => {
      const t0 = T0 + k * 3600_000;
      const town = new Town(hall, true, code);
      const over = { zones: grid, staff: new Map([[anchor, soldiers]]), nights: true, founded: T0 - 10 * 86400_000 };
      town.sync(data(over), 0);
      const now = run(town, t0, 120);
      const asleep = town.watch.up === 0;
      town.sync(data({ ...over, alarms: [{ id: 'a', cell }] }), 0);
      run(town, now, 60);
      return { asleep, watch: town.watchOf('a') };
    });
    const alone = over24(1);
    expect(alone.some((w) => w.asleep)).toBe(true);
    for (const w of alone) expect(w.watch).toBe(w.asleep ? 'none' : 'there');
    for (const w of over24(2)) expect(w).toEqual({ asleep: false, watch: 'there' });
  });

  it('two relieve one another day and night, and neither goes short of sleep', () => {
    const { grid, anchor } = built();
    const town = new Town(hall, true, code);
    town.sync(data({ zones: grid, staff: new Map([[anchor, 2]]), nights: true, founded: T0 - 10 * 86400_000 }), 0);
    let now = run(town, T0, 120);
    const ids = town.view(now).walkers.filter((w) => w.job === ARMY).map((w) => w.id);
    const slept = new Map(ids.map((id) => [id, 0]));
    // Two days and nights.
    for (let k = 0; k < 8 * 60; k++) {
      now = run(town, now, 60);
      expect(town.watch.up).toBeGreaterThan(0);
      for (const id of ids) {
        const { sleepy, asleep } = town.sleepOf(id)!;
        expect(sleepy).toBeLessThan(1.01);
        if (asleep) slept.set(id, slept.get(id)! + 1);
      }
    }
    for (const n of slept.values()) expect(n).toBeGreaterThan(8 * 60 * 0.2);
  });

  it('carry on with their turns once the page is opened again', () => {
    const { grid, anchor } = built();
    const over = data({ zones: grid, staff: new Map([[anchor, 2]]), nights: true, founded: T0 - 10 * 86400_000, items: null, ready: true });
    const town = new Town(hall, true, code);
    town.sync(over, 0);
    let now = run(town, T0, 60);
    while (!town.watch.asleep || now < T0 + 4 * 3600_000) now = run(town, now, 60);
    const before = town.snapshot().map((p) => town.sleepOf(p.id)!);
    const saved = town.state()!;
    const again = new Town(hall, true, code, () => {}, undefined, { saved: () => saved });
    again.sync({ ...over, clock: now }, 0);
    run(again, now, 3);
    expect(again.watch).toEqual(town.watch);
    again.snapshot().forEach((p, k) => expect(again.sleepOf(p.id)!.sleepy).toBeCloseTo(before[k].sleepy, 1));
  });

  it('never all sleep, the sleepiest first, and those called are left up', () => {
    const g = (id: number, sleepy: number, more: Partial<Guard> = {}): Guard => ({ id, sleepy, called: false, abed: false, ...more });
    expect([...restNow([g(1, 0.6), g(2, 0.9)])]).toEqual([2]);
    expect([...restNow([g(1, 0.9), g(2, 0.3, { abed: true })])]).toEqual([2]);
    expect([...restNow([g(1, 0.9), g(2, 0, { abed: true })])]).toEqual([1]);
    expect([...restNow([g(1, 0.4), g(2, 0.9, { called: true })])]).toEqual([]);
    for (let n = 2; n < 12; n++) expect(restNow(Array.from({ length: n }, (_, k) => g(k, 1))).size).toBeLessThan(n);
    // Worn out: asleep whatever calls them.
    expect([...restNow([g(1, 0.1), g(2, 1.5, { called: true })])]).toEqual([2]);
  });

  it('thieves are driven off once they come, or had the time to come unseen', () => {
    expect(drivesOff(3, 30, 5)).toBe(true);
    expect(drivesOff(20, 30, 40)).toBe(false);
    expect(drivesOff(null, 30, 20)).toBe(false);
    expect(drivesOff(null, 30, 55)).toBe(true);
    expect(drivesOff(20, 30, 200)).toBe(true);
  });
});

describe('the log', () => {
  const NAMES: Record<number, string> = { [LOG]: 'колоди', [STONE]: 'каміння' };
  const entry = (at: number, who: string, what: Happening, kind: number, n: number, t: number) => ({ id: entryId(at, who, what, kind), what, who, kind, n, t });
  const told = (...entries: ReturnType<typeof entry>[]) => storiesOf(entries).map((s) => storyText(s, (kind) => NAMES[kind]).join('Петро').replaceAll('\u00a0', ' '));

  it('says whether they managed to steal, and how much', () => {
    expect(told(entry(T0, 'x', STOLEN, LOG, 3, T0 + 9))).toEqual(['Петро вкрав колоди 3']);
    expect(told(entry(T0, 'x', DRIVEN, LOG, 1, T0 + 9))).toEqual(['Петро намагався вкрасти колоди, але його зупинило військо. Нічого не вкрав']);
    expect(told(entry(T0, 'x', CHASED, LOG, 1, T0 + 9))).toEqual(['Ви намагалися вкрасти колоди, але вас зупинило військо Петро']);
  });

  it('tells one raid in one line, and different raids apart', () => {
    const taken = [entry(T0, 'x', STOLEN, LOG, 3, T0 + 5), entry(T0, 'x', STOLEN, STONE, 2, T0 + 7)];
    expect(told(...taken)).toEqual(['Петро вкрав колоди 3 і каміння 2']);
    expect(told(entry(T0, 'x', DRIVEN, STONE, 1, T0 + 9), ...taken)).toEqual(['Петро вкрав колоди 3 і каміння 2, а потім його зупинило військо']);
    const stories = storiesOf([...taken, entry(T0, 'y', DRIVEN, LOG, 1, T0 + 8), entry(T0 + 1000, 'x', DRIVEN, LOG, 1, T0 + 2000)]);
    expect(stories.map((s) => [s.who, s.what, s.taken.length])).toEqual([['x', DRIVEN, 0], ['y', DRIVEN, 0], ['x', STOLEN, 2]]);
  });

  it('entries lie in the order the raids began, one for each kind of thing', () => {
    const ids = [entryId(T0, 'x', STOLEN, LOG), entryId(T0, 'x', STOLEN, STONE), entryId(T0 + 1000, 'a', STOLEN, LOG)];
    expect(new Set(ids).size).toBe(3);
    expect([...ids].sort()).toEqual(ids);
    for (const id of ids) expect(id).toMatch(/^[0-9a-zA-Z_-]+$/);
  });

  it('what is not an entry is left out', () => {
    expect(readEntry('a', { d: 0, u: 'x', k: 1, n: 2, t: 5 })).toMatchObject({ what: 0, n: 2 });
    for (const bad of [null, {}, { d: 7, u: 'x', k: 1, n: 1, t: 5 }, { d: 0, k: 1, t: 5 }]) expect(readEntry('a', bad)).toBeNull();
  });
});

describe("the soldiers' slider", () => {
  it('goes from none to everyone with no job', () => {
    expect(mostSoldiers(0, 0, 0, 4, 999)).toBe(4);
    // As far with some of them soldiers already, the commander's too.
    expect(mostSoldiers(3, 3, 0, 1, 999)).toBe(4);
    expect(mostSoldiers(0, 0, 2, 2, 999)).toBe(4);
    expect(mostSoldiers(0, 0, 0, 0, 999)).toBe(0);
    expect(mostSoldiers(0, 0, 0, 40, 9)).toBe(9);
    // Those still awaited stay on it.
    expect(mostSoldiers(5, 3, 0, 0, 999)).toBe(5);
  });

  it('says how many there are, and how many the commander keeps beside them', () => {
    expect(soldiersText({ want: 2, here: 2, hired: 0, most: 4 }, 2)).toBe('2');
    expect(soldiersText({ want: 5, here: 3, hired: 0, most: 5 }, 5)).toBe('3/5');
    const led = { want: 0, here: 0, hired: 2, most: 4 };
    expect([0, 1, 2, 4].map((n) => soldiersText(led, n))).toEqual(['0+2', '1+1', '2', '4']);
  });
});
