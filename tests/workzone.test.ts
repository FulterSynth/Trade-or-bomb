import { describe, expect, it } from 'vitest';
import { ovensFor } from './fit';
import { REACH_CELLS } from '../src/gather';
import { FLOUR, type Items, noItems, STACK, setThings, totalOf, WHEAT } from '../src/items';
import { catchUp } from '../src/offline';
import { Town, type TownData } from '../src/people';
import { cellIndex } from '../src/routes';
import { NO_STORES } from '../src/stores';
import {
  applyWork,
  gapTo,
  hasWorkZone,
  layoutOf,
  markedZone,
  ROAD,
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
  it('of a sawmill is only what its player marked, none until then', () => {
    const zones = built('sawmill');
    const [saw] = layoutOf(zones).buildings;
    expect(workArea(zones, saw, new Map())).toEqual([]);
    expect(sawReach(zones, saw, new Map())).toEqual([]);
    const ties = withTies(null, zoneTieChanges(zones, hall, rect(1008, 505, 1009, 506), saw, false, FLAT, null));
    expect(workArea(zones, saw, ties)).toEqual([at(1008, 505), at(1009, 505), at(1008, 506), at(1009, 506)]);
    expect(sawReach(zones, saw, ties)).toEqual(workArea(zones, saw, ties));
    // More of it added, some taken off, and all of it: none again.
    const more = withTies(ties, zoneTieChanges(zones, hall, rect(1010, 505, 1010, 505), saw, false, FLAT, ties));
    expect(markedZone(saw, more)).toHaveLength(5);
    const less = withTies(more, zoneTieChanges(zones, hall, rect(1008, 505, 1008, 506), saw, true, FLAT, more));
    expect(markedZone(saw, less)).toEqual([at(1009, 505), at(1010, 505), at(1009, 506)]);
    const none = withTies(less, zoneTieChanges(zones, hall, rect(1000, 500, 1012, 510), saw, true, FLAT, less));
    expect(none.size).toBe(0);
    expect(workArea(zones, saw, none)).toEqual([]);
  });

  it('takes open land only, and a cell of another building’s goes over', () => {
    let zones = built('sawmill');
    zones = applyWork(zones, hall, 1003, 505, 1, 1, 2, FLAT, 'sawmill')!;
    zones[at(1003, 505)] = workAnchor('sawmill', true, 2);
    zones[at(1008, 505)] = ROAD;
    const [one, two] = layoutOf(zones).buildings;
    const mine = withTies(null, zoneTieChanges(zones, hall, rect(1008, 505, 1009, 505), one, false, FLAT, null));
    expect(markedZone(one, mine)).toEqual([at(1009, 505)]);
    const both = withTies(mine, zoneTieChanges(zones, hall, rect(1009, 505, 1010, 505), two, false, FLAT, mine));
    expect(markedZone(one, both)).toEqual([]);
    expect(markedZone(two, both)).toEqual([at(1009, 505), at(1010, 505)]);
    // Water and mountains are not to be marked.
    expect(zoneTieChanges(zones, hall, rect(1008, 506, 1009, 506), one, false, () => 0, null).size).toBe(0);
  });

  it('is none of a mill: a zone marked for one before counts for nothing, its flour lies round it, watched or not', () => {
    const zones = built('mill');
    const anchor = at(1003, 501);
    const [mill] = layoutOf(zones).buildings;
    const fields = new Map([[at(1008, 505), anchor], [at(1009, 505), anchor]]);
    expect(hasWorkZone('mill') || hasWorkZone('bakery')).toBe(false);
    expect(markedZone(mill, fields)).toEqual([]);
    expect(workArea(zones, mill, fields)).toEqual([]);
    const start = (): Items => {
      const items = noItems();
      setThings(items, cellIndex(-6, 4), WHEAT, 3);
      return items;
    };
    const near = (items: Items) => {
      let n = 0;
      for (let i = 0; i < items.length; i++) if (items[i] === FLOUR && gapTo(mill, Math.floor(i / STACK)) <= YARD) n++;
      return n;
    };
    let kept = start();
    const data = (): TownData => ({ zones, jobs: { work: 2 }, founded: T0 - 3_600_000, staff: new Map([[anchor, 2]]), items: kept, mixed: true, stores: { ...NO_STORES, fields, ovens: ovensFor(zones) } });
    const town = new Town(hall, true, FLAT, () => {}, undefined, { onItems: (next) => (kept = next.slice()) });
    town.sync(data(), 0);
    let now = T0;
    for (let k = 0; k < 4000; k++) town.advance((now += 100));
    expect(totalOf(kept, FLOUR)).toBe(3);
    expect(near(kept)).toBe(3);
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
        stores: { ids: new Uint8Array(1089), quotas: new Map(), fields, ovens: ovensFor(zones) },
      },
      3600,
    );
    expect(totalOf(away.items, FLOUR)).toBe(3);
    expect(near(away.items)).toBe(3);
  });
});
