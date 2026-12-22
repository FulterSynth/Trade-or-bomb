import { describe, expect, it } from 'vitest';
import { REACH_CELLS } from '../src/gather';
import { FLOUR, type Items, noItems, STACK, setThings, totalOf, WHEAT } from '../src/items';
import { catchUp } from '../src/offline';
import { Town, type TownData } from '../src/people';
import { cellIndex } from '../src/routes';
import { NO_STORES } from '../src/stores';
import {
  applyWork,
  defaultZone,
  layoutOf,
  markedZone,
  ROAD,
  SAW_REACH,
  sawReach,
  withTies,
  workAnchor,
  workArea,
  YARD,
  type ZoneGrid,
  zoneIndex,
  zoneTieChanges,
} from '../src/zones';

// The work zones players mark for their working buildings.

const hall = { key: '27_13', col: 1000, row: 500 };
const T0 = 1_800_000_000_000;
const at = (col: number, row: number) => zoneIndex(hall, col, row);
const FLAT = () => 1;
const rect = (col0: number, row0: number, col1: number, row1: number) => ({ col0, row0, col1, row1 });

const built = (kind: 'mill' | 'sawmill'): ZoneGrid => {
  const zones = applyWork(null, hall, 1003, 501, 2, 2, 2, FLAT, kind)!;
  zones[at(1003, 501)] = workAnchor(kind, true, 2);
  return zones;
};

describe('the work zone of a working building', () => {
  it('is the land round it until one is marked, then only what is marked', () => {
    const zones = built('mill');
    const [mill] = layoutOf(zones).buildings;
    expect(defaultZone(mill)).toHaveLength((2 + 2 * YARD) ** 2 - 4);
    expect(workArea(zones, mill, new Map())).toEqual(defaultZone(mill));
    const ties = withTies(null, zoneTieChanges(zones, hall, rect(1008, 505, 1009, 506), mill, false, FLAT, null));
    expect(workArea(zones, mill, ties)).toEqual([at(1008, 505), at(1009, 505), at(1008, 506), at(1009, 506)]);
    // More of it added, some taken off, and all of it: round the building again.
    const more = withTies(ties, zoneTieChanges(zones, hall, rect(1010, 505, 1010, 505), mill, false, FLAT, ties));
    expect(markedZone(mill, more)).toHaveLength(5);
    const less = withTies(more, zoneTieChanges(zones, hall, rect(1008, 505, 1008, 506), mill, true, FLAT, more));
    expect(markedZone(mill, less)).toEqual([at(1009, 505), at(1010, 505), at(1009, 506)]);
    const none = withTies(less, zoneTieChanges(zones, hall, rect(1000, 500, 1012, 510), mill, true, FLAT, less));
    expect(none.size).toBe(0);
    expect(workArea(zones, mill, none)).toEqual(defaultZone(mill));
  });

  it('takes open land only, and a cell of another building’s goes over', () => {
    let zones = built('mill');
    zones = applyWork(zones, hall, 1003, 505, 1, 1, 2, FLAT, 'sawmill')!;
    zones[at(1003, 505)] = workAnchor('sawmill', true, 2);
    zones[at(1008, 505)] = ROAD;
    const [mill, saw] = layoutOf(zones).buildings;
    const mine = withTies(null, zoneTieChanges(zones, hall, rect(1008, 505, 1009, 505), mill, false, FLAT, null));
    expect(markedZone(mill, mine)).toEqual([at(1009, 505)]);
    const both = withTies(mine, zoneTieChanges(zones, hall, rect(1009, 505, 1010, 505), saw, false, FLAT, mine));
    expect(markedZone(mill, both)).toEqual([]);
    expect(markedZone(saw, both)).toEqual([at(1009, 505), at(1010, 505)]);
    // Water and mountains are not to be marked.
    expect(zoneTieChanges(zones, hall, rect(1008, 506, 1009, 506), mill, false, () => 0, null).size).toBe(0);
  });

  it('is where a sawmill’s people fell and plant', () => {
    const zones = built('sawmill');
    const [saw] = layoutOf(zones).buildings;
    expect(sawReach(zones, saw, new Map())).toHaveLength((2 + 2 * SAW_REACH) ** 2 - 4);
    const ties = new Map([[at(1012, 503), saw.anchor], [at(990, 498), saw.anchor]]);
    expect(sawReach(zones, saw, ties)).toEqual([at(990, 498), at(1012, 503)]);
  });

  it('is where a mill lays its flour, watched or not', () => {
    const zones = built('mill');
    const anchor = at(1003, 501);
    const zone = [at(1008, 505), at(1009, 505)];
    const fields = new Map(zone.map((i) => [i, anchor]));
    const start = (): Items => {
      const items = noItems();
      setThings(items, cellIndex(-6, 4), WHEAT, 3);
      return items;
    };
    const inZone = (items: Items) => zone.reduce((n, i) => n + items.subarray(i * STACK, (i + 1) * STACK).filter((k) => k === FLOUR).length, 0);
    let kept = start();
    const data = (): TownData => ({ zones, jobs: { work: 2 }, founded: T0 - 3_600_000, staff: new Map([[anchor, 2]]), items: kept, mixed: true, stores: { ...NO_STORES, fields } });
    const town = new Town(hall, true, FLAT, () => {}, undefined, { onItems: (next) => (kept = next.slice()) });
    town.sync(data(), 0);
    let now = T0;
    for (let k = 0; k < 4000; k++) town.advance((now += 100));
    expect(totalOf(kept, FLOUR)).toBe(3);
    expect(inZone(kept)).toBe(3);
    const away = catchUp(
      {
        zones,
        felled: null,
        items: start(),
        staff: new Map([[anchor, 2]]),
        jobs: { work: 2 },
        people: 4,
        seed: 7,
        grown: new Uint8Array(REACH_CELLS),
        flat: () => true,
        door: cellIndex(0, 2),
        mixed: true,
        stores: { ids: new Uint8Array(1089), quotas: new Map(), fields },
      },
      3600,
    );
    expect(totalOf(away.items, FLOUR)).toBe(3);
    expect(inZone(away.items)).toBe(3);
  });
});
