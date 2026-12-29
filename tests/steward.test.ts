import { describe, expect, it } from 'vitest';
import { censusOf, feedFrom, founders, type Folk } from '../src/folk';
import { REACH_CELLS } from '../src/gather';
import { BREAD, FLOUR, LOG, noItems, setThings, totalOf, WHEAT } from '../src/items';
import { catchUp } from '../src/offline';
import { hydrateAway, type WorkerAway } from '../src/offline.worker';
import { allJobCounts, jobCounts, STEWARD, stewardCount, Town, type TownData } from '../src/people';
import { cellIndex } from '../src/routes';
import { storeIds } from '../src/stores';
import { BAKERY, FARM_PART, HOME, MILL, ROAD, WAREHOUSE, ZONE_CELLS, type ZoneGrid, zoneIndex } from '../src/zones';
import { fitGrid, ovensFor } from './fit';

const HOUR = 3600;
const T0 = 1_800_000_000_000;
const NOW = T0 / 1000;
const hall = { key: '27_13', col: 1000, row: 500 };
const at = (col: number, row: number) => zoneIndex(hall, col, row);

function place2x2(zones: ZoneGrid, anchor: number, kind: number): void {
  const dc = (anchor % 33) - 16;
  const dr = Math.floor(anchor / 33) - 16;
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 2; c++) {
      const i = cellIndex(dc + c, dr + r);
      zones[i] = r === 0 && c === 0 ? kind : FARM_PART;
    }
  }
}

describe('steward job counts and live town hall role', () => {
  it('reserves one real adult for the steward, who has all the others to give out', () => {
    expect(stewardCount(4, { steward: 1 })).toBe(1);
    expect(stewardCount(0, { steward: 1 })).toBe(0);
    expect(allJobCounts(4, { steward: 1, transport: 1, build: 1, work: 2 })).toEqual([3, 0, 0, 0, 1, 0]);
    expect(jobCounts(4, { steward: 1, transport: 1, build: 1, work: 2 })).toEqual([3, 0, 0, 0]);
    // The player's own numbers hold again once there is no steward.
    expect(allJobCounts(4, { steward: 0, transport: 1, build: 1, work: 2 })).toEqual([0, 1, 1, 2, 0, 0]);
  });

  it('assigns one living person as STEWARD inside the town hall', () => {
    const zones: ZoneGrid = new Uint8Array(ZONE_CELLS);
    const data: TownData = {
      zones,
      jobs: { steward: 1, transport: 1, build: 1, work: 1 },
      founded: T0 - HOUR * 1000,
      items: null,
      staff: null,
    };
    const town = new Town(hall, true, () => 1, () => {});
    town.sync(data, 0);
    let now = T0;
    for (let k = 0; k < 200; k++) {
      now += 100;
      town.advance(now);
    }
    const view = town.view(now);
    const stewards = view.walkers.filter((w) => w.job === STEWARD);
    expect(stewards.length).toBe(1);
  });
});

describe('discrete-event offline simulation with steward', () => {
  it('steward saves a town from starvation even when manual sliders and building slots are left at zero', () => {
    const zones: ZoneGrid = new Uint8Array(ZONE_CELLS);
    for (const [dc, dr] of [
      [-5, 3],
      [-4, 3],
      [-3, 3],
      [-2, 3],
      [-5, 4],
      [-4, 4],
    ])
      zones[cellIndex(dc, dr)] = HOME;
    const millAt = cellIndex(3, 2);
    const bakeryAt = cellIndex(6, 2);
    place2x2(zones, millAt, MILL);
    place2x2(zones, bakeryAt, BAKERY);
    zones[cellIndex(3, 6)] = WAREHOUSE;
    zones[cellIndex(4, 6)] = WAREHOUSE;
    // The mill and the bakery made of any size, with millstones and ovens built in them (see fit.ts): nobody works in an empty one.
    zones.set(fitGrid(zones));

    const items = noItems();
    // A meal every three hours and death three hours into hunger: enough wheat to feed everyone, the children born too, for the 36 hours.
    for (let dc = -2; dc <= 2; dc++) setThings(items, cellIndex(dc, 6), WHEAT, 9);
    for (let dc = -4; dc <= 2; dc++) setThings(items, cellIndex(dc, 8), WHEAT, 9);

    const folk: Folk = feedFrom(founders(NOW), null, NOW + 2 * HOUR);
    const ids = storeIds(zones, null);

    // Without steward (0 manual workers/staff, though there are work places): everyone starves over 36 hours.
    const withoutSteward = catchUp(
      {
        zones,
        felled: null,
        items,
        staff: new Map(),
        jobs: { transport: 0, build: 0, work: 0 },
        people: 4,
        seed: 7,
        grown: new Uint8Array(REACH_CELLS),
        flat: () => true,
        door: cellIndex(0, 2),
        stores: { ids, quotas: new Map(), ovens: ovensFor(zones) },
        mixed: true,
        folk,
        key: hall.key,
        start: NOW,
        ruins: true,
      },
      36 * HOUR,
    );
    expect(withoutSteward.fell).not.toBeNull();
    expect(withoutSteward.report.bread).toBe(0);

    // With steward appointed (still 0 manual sliders and 0 manual staff slots!):
    // steward staffs mill + bakery + carrier, bakes bread, feeds everyone, and town survives!
    const playerJobs = { transport: 0, build: 0, work: 0, steward: 1 };
    const playerStaff = new Map<number, number>();
    const withSteward = catchUp(
      {
        zones,
        felled: null,
        items,
        staff: playerStaff,
        jobs: playerJobs,
        people: 4,
        seed: 7,
        grown: new Uint8Array(REACH_CELLS),
        flat: () => true,
        door: cellIndex(0, 2),
        stores: { ids, quotas: new Map(), ovens: ovensFor(zones) },
        mixed: true,
        folk,
        key: hall.key,
        start: NOW,
        ruins: true,
      },
      36 * HOUR,
    );

    expect(withSteward.fell).toBeNull();
    expect(censusOf(withSteward.folk!, hall.key, NOW + 36 * HOUR).living).toBeGreaterThanOrEqual(4);
    expect(withSteward.report.stewardActive).toBe(true);
    expect(withSteward.report.flour).toBeGreaterThanOrEqual(10);
    expect(withSteward.report.bread).toBeGreaterThanOrEqual(10);
    expect(withSteward.report.ate).toBeGreaterThanOrEqual(4);
    expect(withSteward.agents.some((a) => a.job === STEWARD)).toBe(true);
    // Player's manual settings were never mutated.
    expect(playerJobs).toEqual({ transport: 0, build: 0, work: 0, steward: 1 });
    expect(playerStaff.size).toBe(0);
  });

  it('goes on when every grown-up dies and only a child is left', () => {
    // Four grown-ups who starve in an hour, and a child who grows up half an hour after that and is full for four hours.
    const folk: Folk = founders(NOW - 10 * HOUR);
    folk.born.push(NOW - 1.5 * HOUR);
    folk.fed = [0, 1, 2, 3].map(() => NOW - 2 * HOUR).concat(NOW + 4 * HOUR);
    folk.floor = NOW;
    const zones: ZoneGrid = new Uint8Array(ZONE_CELLS);
    const away = (seconds: number) =>
      catchUp(
        {
          zones,
          felled: null,
          items: noItems(),
          staff: new Map(),
          jobs: { transport: 0, build: 0, work: 0, steward: 1 },
          people: 5,
          seed: 7,
          grown: new Uint8Array(REACH_CELLS),
          flat: () => true,
          door: cellIndex(0, 2),
          stores: { ids: storeIds(zones, null), quotas: new Map() },
          mixed: true,
          folk,
          key: hall.key,
          start: NOW,
          ruins: true,
        },
        seconds,
      );
    // The child grows up and is the steward then.
    const grown = away(3 * HOUR);
    expect(grown.fell).toBeNull();
    expect(censusOf(grown.folk!, hall.key, NOW + 3 * HOUR)).toMatchObject({ living: 1, adults: 1 });
    expect(grown.agents.filter((a) => a.job === STEWARD).length).toBe(1);
    // With nothing to eat they die too, and the country falls.
    expect(away(24 * HOUR).fell).toBe(NOW + 7 * HOUR);
  });

  it('WorkerAway hydration reproduces offline simulation identically without closures', () => {
    const zones: ZoneGrid = new Uint8Array(ZONE_CELLS);
    const millAt = cellIndex(3, 2);
    const bakeryAt = cellIndex(6, 2);
    place2x2(zones, millAt, MILL);
    place2x2(zones, bakeryAt, BAKERY);
    zones.set(fitGrid(zones));
    const items = noItems();
    setThings(items, cellIndex(-4, 4), WHEAT, 6);

    const payload: WorkerAway = {
      zones,
      felled: null,
      items,
      staff: [
        [millAt, 1],
        [bakeryAt, 1],
      ],
      jobs: { work: 2 },
      people: 4,
      seed: 11,
      grown: new Uint8Array(REACH_CELLS),
      flatMask: new Uint8Array(ZONE_CELLS).fill(1),
      reachCode: new Uint8Array(REACH_CELLS).fill(1),
      hallCol: hall.col,
      hallRow: hall.row,
      woods: true,
      door: cellIndex(0, 2),
      mixed: true,
      stores: { ids: new Uint8Array(ZONE_CELLS), quotas: [], ovens: [...ovensFor(zones)!] },
    };

    const progress: number[] = [];
    const after = catchUp(
      hydrateAway(payload, (s) => progress.push(s)),
      2 * HOUR,
    );
    expect(totalOf(after.items, WHEAT)).toBe(0);
    expect(totalOf(after.items, FLOUR)).toBe(0);
    expect(totalOf(after.items, BREAD)).toBe(6);
    expect(after.report.flour).toBe(6);
    expect(after.report.bread).toBe(6);
    expect(progress[progress.length - 1]).toBe(1);
  });

  it('built roads speed up offline carrying compared to walking through woods', () => {
    const make = (withRoad: boolean) => {
      const zones: ZoneGrid = new Uint8Array(ZONE_CELLS);
      zones[at(1010, 500)] = WAREHOUSE;
      if (withRoad) {
        for (let col = 992; col < 1010; col++) zones[at(col, 500)] = ROAD;
      }
      const items = noItems();
      setThings(items, at(992, 500), LOG, 9);
      const grown = new Uint8Array(REACH_CELLS);
      if (!withRoad) {
        for (let col = 993; col < 1010; col++) grown[at(col, 500)] = 2;
      }
      return catchUp(
        {
          zones,
          felled: null,
          items,
          staff: null,
          jobs: { transport: 1 },
          people: 4,
          seed: 3,
          grown,
          flat: () => true,
          door: cellIndex(0, 2),
          stores: { ids: storeIds(zones, null), quotas: new Map() },
        },
        3600,
      );
    };
    const roadRun = make(true);
    const woodRun = make(false);
    expect(totalOf(roadRun.items, LOG)).toBe(9);
    expect(totalOf(woodRun.items, LOG)).toBe(9);
    expect(roadRun.seconds).toBeLessThan(woodRun.seconds);
  });
});
