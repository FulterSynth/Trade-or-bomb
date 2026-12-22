import { afterEach, describe, expect, it } from 'vitest';
import { REACH_CELLS } from '../src/gather';
import { FLOUR, type Items, noItems, setThings, totalOf, WHEAT } from '../src/items';
import { catchUp } from '../src/offline';
import { setCrowd, Town, type TownData } from '../src/people';
import { cellIndex } from '../src/routes';
import { inputBindsOf, movedInputBinds, NO_STORES, outBindsOf, setOutBindsInMap, applyInputBind } from '../src/stores';
import { GRIND_WHEAT } from '../src/work';
import {
  applyFarm,
  applyPort,
  applySawmill,
  applyWork,
  applyWorkshop,
  decodeZones,
  encodeZones,
  FARM_WIDE,
  isOldWork,
  layoutOf,
  MILL,
  modernized,
  PORT,
  workAnchor,
  type ZoneGrid,
  zoneIndex,
} from '../src/zones';

// Any number of people work in a working building, whatever its size. The
// old ones of a fixed size are made of any size to have their doors moved.

const hall = { key: '27_13', col: 1000, row: 500 };
const T0 = 1_800_000_000_000;
const OLD = T0 - 3_600_000;
const at = (col: number, row: number) => zoneIndex(hall, col, row);
const FLAT = () => 1;
/** Water west of column 1000, flat land from it east. */
const shore = (col: number) => (col < 1000 ? 0 : 1);

function lying(kind: number, n: number, dc: number, dr: number): Items {
  const items = noItems();
  setThings(items, cellIndex(dc, dr), kind, n);
  return items;
}

describe('a working building', () => {
  afterEach(() => setCrowd(null));

  const zones = () => {
    const out = applyWork(null, hall, 1003, 501, 2, 2, 2, FLAT, 'mill')!;
    out[at(1003, 501)] = workAnchor('mill', true, 2);
    return out;
  };
  const anchor = at(1003, 501);

  it('takes as many workers as its player wants, with nothing built in it first', () => {
    const live = (want: number, people: number) => {
      setCrowd(people);
      let kept = lying(WHEAT, 27, -6, 4);
      const data = (): TownData => ({ zones: zones(), jobs: { work: people }, founded: OLD, staff: new Map([[anchor, want]]), items: kept, mixed: true, stores: NO_STORES });
      const town = new Town(hall, true, FLAT, () => {}, undefined, { onItems: (next) => (kept = next.slice()) });
      town.sync(data(), 0);
      let now = T0;
      let most = 0;
      for (let k = 0; k < 2 * (GRIND_WHEAT + 40) * 10; k++) {
        town.advance((now += 100));
        most = Math.max(most, town.workersAt(anchor));
      }
      return { most, flour: totalOf(kept, FLOUR), want: town.view(now).posts.find((p) => p.anchor === anchor)!.want };
    };
    expect(live(0, 14)).toEqual({ most: 0, flour: 0, want: 0 });
    const crowd = live(14, 14);
    expect(crowd.want).toBe(14);
    expect(crowd.most).toBe(14);
    expect(crowd.flour).toBeGreaterThan(9);
  });

  it('so while nobody watches: more workers, more done', () => {
    const away = (staff: number) =>
      totalOf(
        catchUp(
          {
            zones: zones(),
            felled: null,
            items: lying(WHEAT, 27, -6, 4),
            staff: new Map([[anchor, staff]]),
            jobs: { work: 14 },
            people: 14,
            seed: 7,
            grown: new Uint8Array(REACH_CELLS),
            flat: () => true,
            door: cellIndex(0, 2),
            mixed: true,
            stores: { ids: new Uint8Array(1089), quotas: new Map() },
          },
          GRIND_WHEAT + 60,
        ).items,
        FLOUR,
      );
    expect(away(0)).toBe(0);
    expect(away(1)).toBeLessThanOrEqual(2);
    expect(away(14)).toBeGreaterThan(9);
  });
});

describe('an old working building of a fixed size', () => {
  const read = (zones: ZoneGrid) => layoutOf(decodeZones(encodeZones(zones))).buildings[0];

  it('is made one of any size on the same cells, its door to the south', () => {
    const mills = applyWorkshop(null, hall, 1003, 501, FLAT, 'mill')!;
    mills[at(1003, 501)] = MILL;
    const [mill] = layoutOf(mills).buildings;
    const made = read(modernized(mills, mill)!);
    expect(made).toMatchObject({ kind: 'mill', anchor: mill.anchor, w: 2, h: 2, door: 2, free: true, planned: false });
    expect(made.cells).toEqual(mill.cells);
    expect(isOldWork(made)).toBe(false);
    // Once of any size, it is not made so again.
    expect(modernized(modernized(mills, mill)!, made)).toBeNull();
    // Still to be built: still to be built.
    const plan = applyWorkshop(null, hall, 1003, 501, FLAT, 'bakery')!;
    expect(read(modernized(plan, layoutOf(plan).buildings[0])!)).toMatchObject({ kind: 'bakery', planned: true, door: 2, w: 2, h: 2 });
    // A farm of 3 × 2.
    const farms = applyFarm(null, hall, 1003, 501, true, FLAT)!;
    farms[at(1003, 501)] = FARM_WIDE;
    const [farm] = layoutOf(farms).buildings;
    expect(read(modernized(farms, farm)!)).toMatchObject({ kind: 'farm', w: 3, h: 2, door: 2, free: true, planned: false });
    // An old 2 × 2 sawmill becomes one of any size too, its door to the south.
    const saw = applySawmill(null, hall, 1003, 501, FLAT)!;
    expect(read(modernized(saw, layoutOf(saw).buildings[0])!)).toMatchObject({ kind: 'sawmill', w: 2, h: 2, door: 2, free: true, planned: true });
  });

  it('a port of 4 × 2 becomes a pier of 4 × 2, made fast to the same shore', () => {
    const ports = applyPort(null, hall, 996, 501, 1, shore)!;
    const [port] = layoutOf(ports).buildings;
    ports[port.anchor] = PORT + 1;
    const built = layoutOf(ports).buildings[0];
    expect(built).toMatchObject({ kind: 'port', w: 4, h: 2, shore: 1, planned: false });
    const made = read(modernized(ports, built)!);
    expect(made).toMatchObject({ kind: 'port', anchor: built.anchor, w: 4, h: 2, shore: 1, free: true, planned: false });
    expect(made.cells).toEqual(built.cells);
    // And one of 2 × 4, made fast to the south, still to be built.
    const tall = applyPort(null, hall, 1002, 490, 2, (_col, row) => (row < 494 ? 0 : 1))!;
    const [p] = layoutOf(tall).buildings;
    expect(read(modernized(tall, p)!)).toMatchObject({ kind: 'port', w: 2, h: 4, shore: 2, free: true, planned: true });
  });

  it('keeps a mill’s ties to where it fetches from, moved to the corner slots', () => {
    const anchor = at(1003, 501);
    const binds = new Map<number, number>();
    setOutBindsInMap(binds, anchor, [2]);
    applyInputBind(binds, anchor, { kind: 'store', id: 3 });
    expect(inputBindsOf(anchor, binds, true)).toEqual([{ kind: 'store', id: 3 }]);
    const next = movedInputBinds(binds, anchor)!;
    expect(inputBindsOf(anchor, next, false)).toEqual([{ kind: 'store', id: 3 }]);
    // Its own cells next to the anchor hold nothing now; where it takes its flour to stays.
    expect(next.has(anchor + 1)).toBe(false);
    expect(outBindsOf(anchor, next)).toEqual([2]);
    // None of its own: nothing to move.
    expect(movedInputBinds(new Map([[anchor, 2]]), anchor)).toBeNull();
  });
});
