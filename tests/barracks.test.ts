import { describe, expect, it } from 'vitest';
import { drivesOff } from '../src/army';
import { CHASED, DRIVEN, entryId, entryText, readEntry, STOLEN } from '../src/events';
import { LOG, STONE } from '../src/items';
import { Town, type TownData } from '../src/people';
import { planSites, siteChanges } from '../src/sites';
import { ARMY } from '../src/work';
import { applyWork, decodeZones, encodeZones, layoutOf, ZONE_KINDS, ZONE_SIDE, isPasture, FEEDER, PASTURE_PLAN } from '../src/zones';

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

describe('soldiers against thieves', () => {
  const cell = 16 * ZONE_SIDE + 5;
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

  it('they are woken at night', () => {
    const { grid, anchor } = built();
    // A quarter of a game day apart, so that one of them is night.
    const woken = [0, 1, 2, 3].map((k) => {
      const t0 = T0 + k * 3600_000;
      const town = new Town(hall, true, code);
      const over = { zones: grid, staff: new Map([[anchor, 1]]), nights: true, founded: T0 - 10 * 86400_000 };
      town.sync(data(over), 0);
      const now = run(town, t0, 120);
      const asleep = town.sleeping;
      town.sync(data({ ...over, alarms: [{ id: 'a', cell }] }), 0);
      run(town, now, 60);
      return { asleep, watch: town.watchOf('a') };
    });
    expect(woken.some((w) => w.asleep > 0)).toBe(true);
    for (const w of woken) expect(w.watch).toBe('there');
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
  it('says who stole what, and whom the army drove off', () => {
    expect(entryText({ what: STOLEN, n: 3 }, 'Петро', 'пшеницю')).toBe('Петро вкрав пшеницю 3');
    expect(entryText({ what: DRIVEN, n: 1 }, 'Петро', 'пшеницю')).toBe('Петро намагався вкрасти пшеницю, але його зупинило військо');
    expect(entryText({ what: CHASED, n: 1 }, 'Петро', 'хліб')).toContain('Петро');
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
