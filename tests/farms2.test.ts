import { describe, expect, it } from 'vitest';
import { REACH_CELLS, UNBUILD, applyGather, decodeGather, encodeGather, gatherCount } from '../src/gather';
import { LOG, type Items, noItems, totalOf } from '../src/items';
import { catchUp } from '../src/offline';
import { Town, type TownData } from '../src/people';
import { cellIndex } from '../src/routes';
import { planSites, siteChanges } from '../src/sites';
import { decodeStores } from '../src/stores';
import {
  applyFields,
  applyRoads,
  applyWork,
  applyZones,
  bedsByFarm,
  farmOf,
  fieldsOf,
  fieldTieChanges,
  FIELD,
  homeKind,
  HOME_PART,
  layoutOf,
  looseTies,
  RESIDENTIAL,
  ROAD,
  strayFields,
  withHome,
  workArea,
  type ZoneGrid,
  zoneIndex,
} from '../src/zones';

// Fields tied to the farm they were marked from, and road and homes pulled
// down by builders.

const hall = { key: '27_13', col: 1000, row: 500 };
const T0 = 1_800_000_000_000;
const OLD = T0 - 3_600_000;
const at = (col: number, row: number) => zoneIndex(hall, col, row);
const FLAT = () => 1;

describe('beds of one farm each', () => {
  const two = (() => {
    let zones = applyWork(null, hall, 1003, 501, 2, 2, 2, FLAT, 'farm')!;
    zones = applyWork(zones, hall, 1009, 501, 2, 2, 2, FLAT, 'farm')!;
    for (const [c, r] of [[1006, 501], [1008, 501], [990, 510]]) zones[at(c, r)] = FIELD;
    return zones;
  })();
  const [a, b] = [at(1003, 501), at(1009, 501)];

  it('ties loose ones to the farm they go to, and leaves tied and far ones alone', () => {
    expect([...looseTies(two, new Map([[at(1006, 501), b]]))]).toEqual([[at(1008, 501), b]]);
    expect([...looseTies(two, null)]).toEqual([[at(1006, 501), a], [at(1008, 501), b]]);
    // A tie to a farm that is gone counts for nothing.
    expect(looseTies(two, new Map([[at(1006, 501), at(1000, 510)]])).get(at(1006, 501))).toBe(a);
  });

  it('lists each bed under its own farm only', () => {
    const beds = bedsByFarm(two, new Map([[at(1006, 501), b], [at(990, 510), a]]));
    expect(beds.get(a)).toEqual([at(990, 510)]);
    expect(beds.get(b)).toEqual([at(1006, 501), at(1008, 501)]);
  });

  it('finds those with no farm', () => {
    const rect = { col0: 988, row0: 500, col1: 1010, row1: 512 };
    expect(strayFields(two, hall, rect, new Map())).toEqual([at(990, 510)]);
    expect(strayFields(two, hall, rect, new Map([[at(990, 510), a]]))).toEqual([]);
  });
});

describe('fields tied to their farm', () => {
  const farmZones = () => {
    const zones = applyWork(null, hall, 1003, 501, 2, 2, 2, FLAT, 'farm')!;
    zones[at(1003, 501)] += 4;
    return zones;
  };

  it('go to the farm they were marked from, however far from it', () => {
    const zones = farmZones();
    const [farm] = layoutOf(zones).buildings;
    const far = { col0: 990, row0: 510, col1: 991, row1: 511 };
    // Before fields were tied: nothing beyond FIELD_REACH.
    expect(applyFields(zones, hall, far, farm.anchor, false, FLAT)).toEqual(zones);
    const ties = new Map<number, number>();
    const after = applyFields(zones, hall, far, farm.anchor, false, FLAT, ties);
    expect(after[at(990, 510)]).toBe(FIELD);
    const changes = fieldTieChanges(zones, after, farm.anchor, ties);
    expect([...changes.values()]).toEqual([farm.anchor, farm.anchor, farm.anchor, farm.anchor]);
    for (const [cell, f] of changes) ties.set(cell, f!);
    const layout = layoutOf(after);
    expect(farmOf(layout, at(990, 510), ties)).toBe(0);
    expect(farmOf(layout, at(990, 510))).toBe(-1);
    expect(fieldsOf(after, farm.anchor, ties).length).toBe(4);
    expect(workArea(after, farm, ties).length).toBe(4);
    // Taken off again: the ties go.
    const gone = applyFields(after, hall, far, farm.anchor, true, FLAT, ties);
    expect(gone[at(990, 510)]).toBe(0);
    expect([...fieldTieChanges(after, gone, farm.anchor, ties).values()]).toEqual([null, null, null, null]);
    // Kept in the database as the farm's cell + 1.
    expect(decodeStores({ f: { [`a${at(990, 510)}`]: farm.anchor + 1, a5: 0, b7: 3 } }).fields).toEqual(new Map([[at(990, 510), farm.anchor]]));
  });

  it('are tilled by that farm wherever they lie', () => {
    const zones = farmZones();
    const [farm] = layoutOf(zones).buildings;
    const after = applyFields(zones, hall, { col0: 990, row0: 510, col1: 990, row1: 510 }, farm.anchor, false, FLAT, new Map());
    const ties = new Map([[at(990, 510), farm.anchor]]);
    const sites = planSites(after, layoutOf(after), 0, () => false, () => 0, 1, [], null, ties);
    expect(sites.filter((s) => s.kind === 'field').map((s) => [s.anchor, s.farm])).toEqual([[at(990, 510), farm.anchor]]);
    expect(planSites(after, layoutOf(after), 0, () => false, () => 0, 1).filter((s) => s.kind === 'field')).toEqual([]);
  });
});

describe('road and homes pulled down', () => {
  it('stay till builders take them apart, then give back what they were built of', () => {
    let zones: ZoneGrid = applyRoads(null, hall, [{ col: 996, row: 503 }, { col: 997, row: 503 }], false, FLAT).grid;
    zones = zones.map((v) => (v ? ROAD : 0));
    zones = applyZones(zones, hall, { col0: 994, row0: 505, col1: 995, row1: 505 }, RESIDENTIAL, false, FLAT);
    zones = withHome(zones, at(994, 505), 2, 1, 1);
    const marks = new Uint8Array(REACH_CELLS);
    marks[at(996, 503)] = UNBUILD;
    marks[at(994, 505)] = UNBUILD;
    // The marks keep in the database, gatherers and the gathering tool leave them be.
    expect(decodeGather(encodeGather(marks))).toEqual(marks);
    expect(gatherCount(marks)).toBe(0);
    expect(applyGather(marks, hall, { col0: 990, row0: 500, col1: 999, row1: 509 }, true, () => 0)).toBe(marks);
    const doomed = (i: number) => marks[i] === UNBUILD;
    const sites = planSites(zones, layoutOf(zones), 2, () => false, () => 0, 1, [], null, null, doomed).filter((s) => s.kind === 'unbuild');
    expect(sites.map((s) => [s.anchor, s.w, s.h])).toEqual([
      [at(994, 505), 2, 1],
      [at(996, 503), 1, 1],
    ]);
    // The home: the cell marked goes, the other stays a plot; its logs come back.
    expect(sites[0].gives).toEqual([LOG, LOG]);
    expect(siteChanges(zones, sites[0])).toEqual([
      { index: at(994, 505), from: homeKind(2, 1, 1), to: 0 },
      { index: at(995, 505), from: HOME_PART, to: RESIDENTIAL },
    ]);
    expect(siteChanges(zones, sites[1])).toEqual([{ index: at(996, 503), from: ROAD, to: 0 }]);
  });

  it('by builders at work, a while each, the marks going with them', () => {
    let zones: ZoneGrid = new Uint8Array(applyRoads(null, hall, [{ col: 996, row: 503 }], false, FLAT).grid).map((v) => (v ? ROAD : 0));
    zones = applyZones(zones, hall, { col0: 994, row0: 505, col1: 994, row1: 505 }, RESIDENTIAL, false, FLAT);
    zones = withHome(zones, at(994, 505), 1, 1, 1);
    let marks = new Uint8Array(REACH_CELLS);
    marks[at(996, 503)] = UNBUILD;
    marks[at(994, 505)] = UNBUILD;
    let items: Items = noItems();
    const state = { zones };
    let version = 0;
    const data = (): TownData => ({ zones: state.zones, jobs: { build: 2 }, founded: OLD, items, gather: marks });
    const town: Town = new Town(
      hall,
      true,
      FLAT,
      (changes) => {
        const next = state.zones.slice();
        for (const { index, to } of changes) next[index] = to;
        state.zones = next;
        town.sync(data(), ++version);
      },
      undefined,
      {
        onItems: (next) => {
          items = next.slice();
        },
        onGather: (next) => {
          marks = next.slice();
          town.sync(data(), ++version);
        },
      },
    );
    town.sync(data(), version);
    let now = T0;
    // Not at once: it takes the builders a while.
    for (let k = 0; k < 100; k++) town.advance((now += 100));
    expect(state.zones[at(996, 503)]).toBe(ROAD);
    for (let k = 0; k < 3000 && (state.zones[at(996, 503)] || state.zones[at(994, 505)]); k++) town.advance((now += 100));
    expect(state.zones[at(996, 503)]).toBe(0);
    expect(state.zones[at(994, 505)]).toBe(0);
    expect(marks[at(996, 503)]).toBe(0);
    expect(marks[at(994, 505)]).toBe(0);
    expect(totalOf(items, LOG)).toBe(1);
  });

  it('while nobody watches too', () => {
    let zones: ZoneGrid = new Uint8Array(applyRoads(null, hall, [{ col: 996, row: 503 }], false, FLAT).grid).map((v) => (v ? ROAD : 0));
    zones = applyZones(zones, hall, { col0: 994, row0: 505, col1: 994, row1: 505 }, RESIDENTIAL, false, FLAT);
    zones = withHome(zones, at(994, 505), 1, 1, 1);
    const marks = new Uint8Array(REACH_CELLS);
    marks[at(996, 503)] = UNBUILD;
    marks[at(994, 505)] = UNBUILD;
    const after = catchUp(
      {
        zones,
        felled: null,
        items: noItems(),
        staff: new Map(),
        jobs: { build: 2 },
        people: 2,
        seed: 7,
        grown: new Uint8Array(REACH_CELLS),
        flat: () => true,
        door: cellIndex(0, 2),
        mixed: true,
        gather: marks,
      },
      30 * 60,
    );
    expect(after.zones[at(996, 503)]).toBe(0);
    expect(after.zones[at(994, 505)]).toBe(0);
    expect(after.gather?.[at(996, 503)]).toBe(0);
    expect(totalOf(after.items, LOG)).toBe(1);
  });
});
