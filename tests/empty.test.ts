import { describe, expect, it } from 'vitest';
import { REACH_CELLS } from '../src/gather';
import { FLOUR, type Items, noItems, setThings, totalOf, WHEAT } from '../src/items';
import { catchUp } from '../src/offline';
import { Town, type TownData } from '../src/people';
import { cellIndex } from '../src/routes';
import { inputBindsOf, movedInputBinds, NO_STORES, outBindsOf, setOutBindsInMap, slotsOf, applyInputBind } from '../src/stores';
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
  SAWMILL,
  workAnchor,
  type ZoneGrid,
  zoneIndex,
} from '../src/zones';

// A working building stands empty until its player builds work places in
// it: nobody works there till then, and as many work there as there are
// work places. The old ones of a fixed size are made of any size first.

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

describe('an empty working building', () => {
  it('takes no workers, whatever it is, until work places are built in it', () => {
    const kinds = ['mill', 'bakery', 'farm', 'port'] as const;
    for (const kind of kinds) {
      const zones = applyWork(null, hall, kind === 'port' ? 997 : 1003, 501, 2, 2, kind === 'port' ? 1 : 2, kind === 'port' ? shore : FLAT, kind)!;
      const [b] = layoutOf(zones).buildings;
      expect(slotsOf({ ...b, planned: false }, NO_STORES)).toBe(0);
    }
    const saw = applySawmill(null, hall, 1003, 501, FLAT)!;
    saw[at(1003, 501)] = SAWMILL;
    const [sawmill] = layoutOf(saw).buildings;
    expect(slotsOf(sawmill, NO_STORES)).toBe(0);
    expect(slotsOf(sawmill, { yards: new Map([[sawmill.anchor, 0b11]]) })).toBe(2);
    // The old ones of a fixed size have none built in them.
    const old = applyWorkshop(null, hall, 1003, 501, FLAT, 'mill')!;
    old[at(1003, 501)] = MILL;
    const [mill] = layoutOf(old).buildings;
    expect(isOldWork(mill)).toBe(true);
    expect(slotsOf(mill, { ovens: new Map([[mill.anchor, 0b1111]]) })).toBe(0);
  });

  it('nobody grinds in a mill with no millstones, however many are wanted there; one miller at each once built', () => {
    const zones = applyWork(null, hall, 1003, 501, 2, 2, 2, FLAT, 'mill')!;
    zones[at(1003, 501)] = workAnchor('mill', true, 2);
    const anchor = at(1003, 501);
    const live = (ovens: number) => {
      let kept = lying(WHEAT, 6, -6, 4);
      const data = (): TownData => ({
        zones,
        jobs: { work: 3 },
        founded: OLD,
        staff: new Map([[anchor, 3]]),
        items: kept,
        mixed: true,
        stores: { ...NO_STORES, ovens: new Map(ovens ? [[anchor, ovens]] : []) },
      });
      const town = new Town(hall, true, FLAT, () => {}, undefined, { onItems: (next) => (kept = next.slice()) });
      town.sync(data(), 0);
      let now = T0;
      let most = 0;
      for (let k = 0; k < 2 * (GRIND_WHEAT + 40) * 10; k++) {
        town.advance((now += 100));
        most = Math.max(most, town.workersAt(anchor));
      }
      return { most, flour: totalOf(kept, FLOUR), post: town.view(now).posts.find((p) => p.anchor === anchor)! };
    };
    const empty = live(0);
    expect(empty.most).toBe(0);
    expect(empty.flour).toBe(0);
    expect(empty.post.want).toBe(0);
    // Two millstones: two millers, no more, though three are wanted.
    const two = live(0b11);
    expect(two.most).toBe(2);
    expect(two.post.want).toBe(2);
    expect(two.flour).toBeGreaterThanOrEqual(2);
    // And so while nobody watches.
    const away = catchUp(
      {
        zones,
        felled: null,
        items: lying(WHEAT, 6, -6, 4),
        staff: new Map([[anchor, 3]]),
        jobs: { work: 3 },
        people: 4,
        seed: 7,
        grown: new Uint8Array(REACH_CELLS),
        flat: () => true,
        door: cellIndex(0, 2),
        mixed: true,
        stores: { ids: new Uint8Array(1089), quotas: new Map() },
      },
      3600,
    );
    expect(totalOf(away.items, FLOUR)).toBe(0);
    expect(totalOf(away.items, WHEAT)).toBe(6);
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
