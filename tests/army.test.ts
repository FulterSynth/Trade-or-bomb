import { describe, expect, it } from 'vitest';
import { LOG, noItems, setThings } from '../src/items';
import { crewOf } from '../src/market';
import { catchUp } from '../src/offline';
import { allJobCounts, jobCounts, STEWARD, Town, type TownData } from '../src/people';
import { cellIndex } from '../src/routes';
import { ARMY, BUILDING, type Jobs, TRANSPORT, UNEMPLOYED } from '../src/work';
import { HOME, WAREHOUSE, ZONE_CELLS, zoneIndex } from '../src/zones';
import { REACH_CELLS } from '../src/gather';
import { NO_STORES, storeIds } from '../src/stores';

const T0 = 1_800_000_000_000;
const hall = { key: '27_13', col: 1000, row: 500 };

/** A warehouse, logs lying about and a home to build: work for carriers and builders. */
function busyLand() {
  const zones = new Uint8Array(ZONE_CELLS);
  for (let c = 0; c < 3; c++) zones[zoneIndex(hall, 1005 + c, 505)] = WAREHOUSE;
  zones[zoneIndex(hall, 995, 503)] = HOME;
  const items = noItems();
  for (let c = 0; c < 4; c++) setThings(items, zoneIndex(hall, 1003 + c, 501), LOG, 3);
  return { zones, items };
}

describe('soldiers', () => {
  it('are counted apart from what the sliders of the town hall hand out', () => {
    expect(allJobCounts(6, { transport: 1, build: 1, work: 1, army: 2 })).toEqual([1, 1, 1, 1, 0, 2]);
    // The steward first, then the soldiers; the rest are the steward's to give out, whatever the sliders say.
    expect(allJobCounts(4, { steward: 1, army: 2, transport: 3, build: 1 })).toEqual([1, 0, 0, 0, 1, 2]);
    expect(allJobCounts(2, { army: 5 })).toEqual([0, 0, 0, 0, 0, 2]);
    // They are not among the unemployed.
    expect(jobCounts(3, { army: 2 })[UNEMPLOYED]).toBe(1);
  });

  it('are not taken on by the boss of a building', () => {
    const crew = crewOf([0, 0, 0, 0, 0, 3], [{ anchor: 1, kind: 'mill', want: 0, boss: true }], null, new Map(), 0);
    expect(crew.jobs).toEqual([0, 0, 0, 0, 0, 3]);
    expect(crew.wants.get(1)).toBe(0);
  });

  it('do no work about the country while the player watches', () => {
    const { zones, items } = busyLand();
    const data: TownData = { zones, items, jobs: { transport: 0, build: 0, work: 0, army: 3 }, founded: T0 - 3_600_000, staff: null, stores: NO_STORES };
    const town = new Town(hall, true, () => 1, () => {});
    town.sync(data, 0);
    let now = T0;
    for (let k = 0; k < 3000; k++) {
      now += 100;
      town.advance(now);
      for (const w of town.view(now).walkers) expect([w.load, w.work]).toEqual([0, false]);
    }
    const jobs = town.view(now).walkers.map((w) => w.job).sort();
    expect(jobs).toEqual([UNEMPLOYED, ARMY, ARMY, ARMY]);
  });

  it('do none while the player is away either, whether or not a steward shares the rest out', () => {
    const jobsAfter = (jobs: Partial<Jobs>) => {
      const { zones, items } = busyLand();
      const caught = catchUp(
        {
          zones,
          items,
          felled: null,
          staff: null,
          jobs,
          people: 5,
          seed: 7,
          grown: new Uint8Array(REACH_CELLS),
          flat: () => true,
          door: cellIndex(0, 2),
          stores: { ids: storeIds(zones, null), quotas: new Map() },
        },
        3600,
      );
      return { jobs: caught.agents.map((a) => a.job).sort(), done: caught.report };
    };
    expect(jobsAfter({ army: 5 }).jobs).toEqual([ARMY, ARMY, ARMY, ARMY, ARMY]);
    const led = jobsAfter({ army: 3, steward: 1 }).jobs;
    expect(led.filter((j) => j === ARMY)).toHaveLength(3);
    expect(led.filter((j) => j === STEWARD)).toHaveLength(1);
    // The others still work.
    expect(jobsAfter({ army: 3, transport: 1, build: 1 }).jobs).toEqual([TRANSPORT, BUILDING, ARMY, ARMY, ARMY]);
  });
});
