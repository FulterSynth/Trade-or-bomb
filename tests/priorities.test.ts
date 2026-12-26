import { describe, expect, it } from 'vitest';
import { REACH_CELLS } from '../src/gather';
import { amountOn, type Items, BREAD, FLOUR, LOG, noItems, setThings, STONE, totalOf } from '../src/items';
import type { CaughtUp } from '../src/offline';
import { Town, type TownData } from '../src/people';
import { decodePlansOf } from '../src/plans';
import { BUILD_HOMES, BUILD_RAZE, BUILD_ROADS, BUILD_WORKS, buildTask, CARRY_FOOD, CARRY_GOODS, CARRY_TRADE, decodeFirst, encodeFirst, type First, FIRST_PLACE, shareHands, WORK_FOOD, WORK_STONE, WORK_WOOD } from '../src/priorities';
import { cellIndex } from '../src/routes';
import { NO_STORES, type StoreData } from '../src/stores';
import { applyWork, type FreeWork, RESIDENTIAL, ROAD, ROAD_PLAN, WAREHOUSE, workAnchor, type WorkKind, ZONE_CELLS, type ZoneGrid } from '../src/zones';

// What the people of each job do first, for those walking about and for the time away.

const at = (dc: number, dr: number) => cellIndex(dc, dr);
const hall = { key: '27_13', col: 1000, row: 500 };
const T0 = 1_800_000_000_000;
const run = (town: Town, seconds: number) => {
  for (let s = 0; s <= seconds; s += 0.5) town.advance(T0 + s * 1000);
  return T0 + seconds * 1000;
};
const plans = (first: First) => ({ plans: new Map(), made: null, first });
/** How many things of a kind are on the cells marked `id`. */
const inStore = (items: Items, ids: Uint8Array, id: number, kind: number) => [...ids.keys()].reduce((n, i) => n + (ids[i] === id ? amountOn(items, i, kind) : 0), 0);
/** Runs a country for `seconds`, walking about or reckoned at once. */
const after = (data: Partial<TownData>, first: First, seconds: number, away: boolean) => {
  let zones = data.zones!;
  const town = new Town(hall, true, () => 1, (cells) => {
    zones = zones.slice();
    for (const { index, to } of cells) zones[index] = to;
  });
  town.sync({ founded: T0 - 9e9, staff: null, mixed: true, ready: true, ...data, plans: plans(first) } as TownData, 0);
  if (!away) {
    const { items } = town.view(run(town, seconds));
    return { zones, items };
  }
  // The broad strokes alone, with nothing lived through step by step after.
  town.advance(T0);
  const done = (town as unknown as { catchUp(seconds: number, from: number): CaughtUp }).catchUp(seconds, T0 / 1000);
  return { zones: done.zones ?? zones, items: done.items! };
};

describe('what goes first', () => {
  it('is kept among the plans, and is no plan itself', () => {
    const first = { transport: CARRY_TRADE, build: BUILD_RAZE, work: WORK_STONE };
    const text = encodeFirst(first)!;
    // As the live rules let a plan be.
    expect(text).toMatch(/^[dw]([.][0-9]{1,2}-[0-9]{1,4})*$/);
    expect(`a${FIRST_PLACE}`).toMatch(/^a[0-9]{1,4}$/);
    expect(FIRST_PLACE).toBeGreaterThanOrEqual(ZONE_CELLS);
    expect(decodeFirst(text)).toEqual(first);
    expect(encodeFirst({ work: undefined })).toBeNull();
    for (const bad of [null, 'x', 'd.1-9', 'd.7-1']) expect(decodeFirst(bad)).toEqual({});
    expect([...decodePlansOf({ [`a${FIRST_PLACE}`]: text, a5: 'd.7-3' }).keys()]).toEqual([5]);
  });

  it('knows which task a site is', () => {
    expect([buildTask({ kind: 'storey' }, false), buildTask({ kind: 'oven' }, true), buildTask({ kind: 'oven' }, false), buildTask({ kind: 'road' }, false), buildTask({ kind: 'unoven' }, true)]).toEqual([BUILD_HOMES, BUILD_HOMES, BUILD_WORKS, BUILD_ROADS, BUILD_RAZE]);
  });

  it('fills the buildings of the first task first', () => {
    const posts: { anchor: number; kind: WorkKind; want: number }[] = [{ anchor: 1, kind: 'sawmill', want: 2 }, { anchor: 2, kind: 'farm', want: 2 }, { anchor: 3, kind: 'mine', want: 1 }];
    const wants = (hands: number, first?: First) => shareHands(posts, hands, first).map((p) => [p.anchor, p.want]);
    expect(shareHands(posts, 3, {})).toBe(posts);
    expect(wants(3, { work: WORK_FOOD })).toEqual([[2, 2], [1, 1], [3, 0]]);
    expect(wants(1, { work: WORK_STONE })).toEqual([[3, 1], [1, 0], [2, 0]]);
    expect(wants(9, { work: WORK_WOOD })).toEqual([[1, 2], [2, 2], [3, 1]]);
  });
});

for (const away of [false, true]) {
  describe(away ? 'time away' : 'people walking about', () => {
    it('carriers bring what is first, near or far', () => {
      const zones = new Uint8Array(ZONE_CELLS);
      const ids = new Uint8Array(ZONE_CELLS);
      for (let c = 0; c < 4; c++) for (const r of [3, 4]) [zones[at(c, r)], ids[at(c, r)]] = [WAREHOUSE, 1];
      const items: Items = noItems();
      // Bread lies far off, stones close by.
      for (let c = 0; c < 4; c++) {
        setThings(items, at(c, 6), STONE, 1);
        setThings(items, at(-11, c), BREAD, 1);
      }
      const stores: StoreData = { ...NO_STORES, cells: ids };
      const kept = (first: First, seconds: number) => {
        const { items: now } = after({ zones, items, stores, jobs: { transport: 1 } }, first, seconds, away);
        const n = (kind: number) => inStore(now, ids, 1, kind);
        return { bread: n(BREAD), stone: n(STONE) };
      };
      expect(kept({ transport: CARRY_GOODS }, 45).bread).toBe(0);
      expect(kept({ transport: CARRY_GOODS }, 45).stone).toBeGreaterThan(0);
      const food = kept({ transport: CARRY_FOOD }, 60);
      expect(food.bread).toBeGreaterThan(0);
      expect(food.stone).toBe(0);
      // The rest is done too, afterwards.
      expect(kept({ transport: CARRY_FOOD }, 400)).toEqual({ bread: 4, stone: 4 });
    });

    it('carriers with the trade first all fill the trade warehouse before they fetch what lies about', () => {
      const zones = new Uint8Array(ZONE_CELLS);
      const ids = new Uint8Array(ZONE_CELLS);
      for (let c = 0; c < 3; c++) {
        [zones[at(c, 3)], ids[at(c, 3)]] = [WAREHOUSE, 1];
        [zones[at(c, 7)], ids[at(c, 7)]] = [WAREHOUSE, 2];
      }
      const items = noItems();
      setThings(items, at(0, 3), FLOUR, 6);
      for (let c = -6; c < 6; c++) setThings(items, at(c, 5), STONE, 1);
      const trade = new Map([[2, [{ id: 'a', gk: FLOUR, gn: 2, wk: LOG, wn: 1, left: 9 }]]]);
      const got = (first: First) => inStore(after({ zones, items, stores: { ...NO_STORES, cells: ids }, trade, jobs: { transport: 2 } }, first, 40, away).items, ids, 2, FLOUR);
      expect(got({ transport: CARRY_TRADE })).toBeGreaterThan(got({ transport: CARRY_GOODS }));
      expect(got({ transport: CARRY_GOODS })).toBe(0);
    });

    it('builders lay road first, or put up homes first', () => {
      const zones = new Uint8Array(ZONE_CELLS);
      for (const [c, r] of [[3, 3], [4, 3], [3, 4], [4, 4]]) zones[at(c, r)] = RESIDENTIAL;
      for (let c = -4; c < -1; c++) zones[at(c, 3)] = ROAD_PLAN;
      const items = noItems();
      for (let c = 3; c < 7; c++) setThings(items, at(c, 6), LOG, 1);
      const done = (first: First, seconds: number) => {
        const { zones: now, items: left } = after({ zones, items, jobs: { build: 1 } }, first, seconds, away);
        return { road: now.filter((k) => k === ROAD).length, logs: totalOf(left, LOG) };
      };
      const road = done({ build: BUILD_ROADS }, 100);
      expect(road.road).toBeGreaterThan(0);
      expect(road.logs).toBe(4);
      const homes = done({ build: BUILD_HOMES }, 240);
      expect(homes.logs).toBe(0);
      expect(homes.road).toBeLessThan(3);
      // And then the road.
      expect(done({ build: BUILD_HOMES }, 700)).toEqual({ road: 3, logs: 0 });
    });

    it('workers gather what is first, and go to its buildings when there are too few of them', () => {
      const gather = new Uint8Array(ZONE_CELLS);
      gather[at(4, 4)] = LOG;
      gather[at(-9, 4)] = STONE;
      const woods = { grown: (c: number, r: number) => (c === 1004 && r === 504 ? 1 : 0), felled: () => {}, rocks: (c: number, r: number) => (c === 991 && r === 504 ? 1 : 0), mined: () => {} };
      let zones: ZoneGrid = new Uint8Array(ZONE_CELLS);
      const [saw, farm] = [at(5, 5), at(5, -7)];
      for (const [kind, anchor, dc, dr] of [['farm', farm, 5, -7], ['sawmill', saw, 5, 5]] as [FreeWork, number, number, number][]) {
        zones = applyWork(zones, hall, hall.col + dc, hall.row + dr, 2, 2, 2, () => 1, kind)!;
        zones[anchor] = workAnchor(kind, true, 2);
      }
      const go = (data: Partial<TownData>, first: First, seconds: number) => {
        const town = new Town(hall, true, () => 1, () => {}, woods);
        town.sync({ founded: T0 - 9e9, staff: null, mixed: true, ready: true, jobs: { work: 1 }, mined: new Uint8Array(REACH_CELLS), ...data, plans: plans(first) } as TownData, 0);
        if (!away) {
          const view = town.view(run(town, seconds));
          return { items: view.items, posts: town.posts().filter((p) => p.workers > 0).map((p) => p.anchor) };
        }
        town.advance(T0);
        const done = (town as unknown as { catchUp(seconds: number, from: number): CaughtUp }).catchUp(seconds, T0 / 1000);
        return { items: done.items!, posts: done.agents.map((a) => a.post).filter((p) => p >= 0) };
      };
      const got = (first: First) => {
        const { items } = go({ zones: new Uint8Array(ZONE_CELLS), gather }, first, 330);
        return [totalOf(items, LOG), totalOf(items, STONE)];
      };
      expect(got({ work: WORK_WOOD })).toEqual([1, 0]);
      expect(got({ work: WORK_STONE })).toEqual([0, 1]);
      const staff = new Map([[saw, 1], [farm, 1]]);
      expect(go({ zones, staff }, { work: WORK_WOOD }, 60).posts).toEqual([saw]);
      expect(go({ zones, staff }, { work: WORK_FOOD }, 60).posts).toEqual([farm]);
    });
  });
}
