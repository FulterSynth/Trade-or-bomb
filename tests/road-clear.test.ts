import { describe, expect, it } from 'vitest';
import { decodeGrove, type Grove, noGrove } from '../src/grove';
import { REACH_CELLS } from '../src/gather';
import { type Items, LOG, OAK_SAPLING, STACK, STONE, thingsOn, totalOf } from '../src/items';
import { Town, type TownData, type TownState } from '../src/people';
import { CHUNK_CELLS, chunkId, decodeChunk, inChunk, WAY_ROAD, wayAtCell, type WayChunks, wayClear, wayLoad, wayPlanned } from '../src/ways';
import { isHome, RESIDENTIAL, ROAD, ROAD_PLAN, ZONE_CELLS, zoneIndex } from '../src/zones';

// Nothing in the way of a road is lost: its builders fell the trees (planted
// ones too), mine the boulders, and all of it is the country's. The same goes
// for plots marked for homes.

const hall = { key: '27_13', col: 1000, row: 500 };
const T0 = 1_800_000_000_000;
const OLD = T0 - 3_600_000;
const at = (col: number, row: number) => zoneIndex(hall, col, row);
type Land = Record<string, [trees: number, rocks: number]>;

/** A town on flat grass with trees and boulders on some cells, its road planned; what it stores comes back to it. */
function townOf(land: Land, inner: [number, number][], outer: [number, number][] = [], planted?: Grove, clock?: number, kind = ROAD_PLAN) {
  const ways = new Map<number, Uint8Array>();
  for (const [col, row] of outer) {
    const id = chunkId(col, row);
    if (!ways.has(id)) ways.set(id, new Uint8Array(CHUNK_CELLS));
    const [trees, rocks] = land[`${col},${row}`] ?? [0, 0];
    ways.get(id)![inChunk(col, row)] = wayPlanned(trees + rocks);
  }
  const zones = new Uint8Array(ZONE_CELLS);
  for (const [col, row] of inner) zones[at(col, row)] = kind;
  const state = {
    zones: zones as Uint8Array,
    felled: new Uint8Array(REACH_CELLS) as Uint8Array,
    mined: new Uint8Array(REACH_CELLS) as Uint8Array,
    items: null as Items | null,
    grove: planted ?? noGrove(),
    ways: (ways.size ? ways : null) as WayChunks | null,
  };
  const data = (): TownData => ({
    zones: state.zones,
    jobs: { build: 2 },
    founded: OLD,
    felled: state.felled,
    mined: state.mined,
    items: null,
    staff: null,
    grove: planted ?? null,
    dug: null,
    ways: state.ways,
    woods: true,
    ...(clock ? { clock, ready: true } : {}),
  });
  const add = (a: Uint8Array, i: number) => {
    const out = a.slice();
    out[i]++;
    return out;
  };
  const town: Town = new Town(
    hall,
    true,
    () => 1,
    (changes) => {
      state.zones = state.zones.slice();
      for (const { index, to } of changes) state.zones[index] = to;
      town.sync(data(), 0);
    },
    {
      grown: (col, row) => land[`${col},${row}`]?.[0] ?? 0,
      rocks: (col, row) => land[`${col},${row}`]?.[1] ?? 0,
      felled: (i) => {
        state.felled = add(state.felled, i);
        town.sync(data(), 0);
      },
      mined: (i) => {
        state.mined = add(state.mined, i);
        town.sync(data(), 0);
      },
    },
    {
      onItems: (items) => (state.items = items),
      onGrove: (text) => (state.grove = decodeGrove(text) ?? noGrove()),
      onWays: (id, text) => {
        const next = new Map(state.ways ?? []);
        const chunk = text === null ? null : decodeChunk(text);
        if (chunk) next.set(id, chunk);
        else next.delete(id);
        state.ways = next.size ? next : null;
        town.sync(data(), 0);
      },
      onCatchUp: (after) => {
        state.zones = after.zones;
        state.felled = after.felled;
        state.mined = after.mined;
      },
    },
  );
  town.sync(data(), 0);
  return { town, state };
}

const run = (town: Town, seconds: number) => {
  let now = T0;
  for (let k = 0; k < seconds * 5; k++) town.advance((now += 200));
  return now;
};
/** Things of some kinds the town has, lying or carried. */
const have = (town: Town, now: number, kinds: (kind: number) => boolean) => {
  const { items, walkers } = town.view(now);
  let n = walkers.filter((w) => w.load && kinds(w.load)).length;
  for (let i = 0; i < ZONE_CELLS; i++) n += items.subarray(i * STACK, i * STACK + thingsOn(items, i)).filter(kinds).length;
  return n;
};
const isLog = (kind: number) => kind === LOG || (kind !== STONE && kind !== OAK_SAPLING && kind > 0);
const isStone = (kind: number) => kind === STONE;

const LAND: Land = { '1006,500': [1, 2], '1007,500': [0, 1], '1018,500': [1, 2], '1019,500': [2, 3], '1040,500': [1, 1] };
const INNER: [number, number][] = [5, 6, 7, 8].map((d) => [1000 + d, 500]);
const OUTER: [number, number][] = Array.from({ length: 24 }, (_, k) => [1017 + k, 500]);

describe('what is in the way of a road', () => {
  it('counts trees and boulders together, the trees going first, none lost when there is one too many to count', () => {
    let v = wayPlanned(3);
    expect(wayLoad(v, 1, 2)).toEqual({ trees: 1, rocks: 2 });
    expect(wayLoad((v = wayClear(v)), 1, 2)).toEqual({ trees: 0, rocks: 2 });
    expect(wayLoad(wayClear(v), 1, 2)).toEqual({ trees: 0, rocks: 1 });
    expect(wayLoad(wayPlanned(5), 2, 3)).toEqual({ trees: 2, rocks: 3 });
    expect(wayLoad(WAY_ROAD, 2, 3)).toEqual({ trees: 0, rocks: 0 });
    // Planned before boulders counted: as many trees as it says where no boulders lie.
    expect(wayLoad(wayPlanned(2), 3, 0)).toEqual({ trees: 2, rocks: 0 });
  });

  it('stays till builders clear it: every tree gives its log and every boulder its stone, within the border', () => {
    const { town, state } = townOf(LAND, INNER);
    expect(town.rocksAt(at(1006, 500))).toBe(2);
    expect(town.resourceAt(at(1006, 500))).toMatchObject({ trees: 1, rocks: 2 });
    const now = run(town, 1500);
    expect(INNER.every(([c, r]) => state.zones[at(c, r)] === ROAD)).toBe(true);
    expect(state.mined[at(1006, 500)]).toBe(2);
    expect(have(town, now, isStone)).toBe(3);
    expect(have(town, now, isLog)).toBe(1);
  });

  it('and past the border, however far out', () => {
    const { town, state } = townOf(LAND, [], OUTER);
    const now = run(town, 2700);
    expect(OUTER.every(([c, r]) => wayAtCell(state.ways, c, r) === WAY_ROAD)).toBe(true);
    expect(have(town, now, isStone)).toBe(6);
    expect(have(town, now, isLog)).toBe(4);
  });

  it('a grown planted tree gives its log and a young one its sapling, and none is planted there again', () => {
    const grove = noGrove();
    grove.wood[at(1006, 500)] = 1;
    grove.growth[at(1006, 500)] = 1;
    grove.wood[at(1007, 500)] = 1;
    grove.growth[at(1007, 500)] = 0.3;
    const { town, state } = townOf({}, INNER, [], grove);
    expect(town.plantedAt(at(1006, 500))).not.toBeNull();
    const now = run(town, 700);
    expect(INNER.every(([c, r]) => state.zones[at(c, r)] === ROAD)).toBe(true);
    expect(have(town, now, (k) => k === LOG)).toBe(1);
    expect(have(town, now, (k) => k === OAK_SAPLING)).toBe(1);
    expect(state.grove.wood.some((w) => w > 0)).toBe(false);
  });

  it('nothing is lost while nobody watches either', () => {
    const grove = noGrove();
    grove.wood[at(1005, 500)] = 1;
    grove.growth[at(1005, 500)] = 1;
    const { town } = townOf(LAND, INNER, OUTER, grove, T0 - 6 * 3_600_000);
    town.advance(T0);
    town.advance(T0 + 100);
    const saved: TownState | null = town.state();
    expect(saved).not.toBeNull();
    const { items } = town.view(T0 + 100);
    expect(INNER.every(([c, r]) => (town as unknown as { data: TownData }).data.zones![at(c, r)] === ROAD)).toBe(true);
    expect(totalOf(items, STONE)).toBe(9);
    expect(have(town, T0 + 100, isLog)).toBe(6);
  });
});

describe('what is in the way of homes', () => {
  // Plots with something on each: a tree and two boulders, a boulder, a grown planted tree, a young one.
  const PLOTS: [number, number][] = [6, 7].flatMap((d): [number, number][] => [[1000 + d, 500], [1000 + d, 501]]);
  const ON: Land = { '1006,500': [1, 2], '1007,500': [0, 1] };
  const planted = () => {
    const grove = noGrove();
    grove.wood[at(1006, 501)] = 1;
    grove.growth[at(1006, 501)] = 1;
    grove.wood[at(1007, 501)] = 1;
    grove.growth[at(1007, 501)] = 0.3;
    return grove;
  };

  it('stays on a plot once it is marked', () => {
    const { town } = townOf(ON, PLOTS, [], planted(), undefined, RESIDENTIAL);
    expect(town.resourceAt(at(1006, 500))).toMatchObject({ trees: 1, rocks: 2 });
    expect(town.rocksAt(at(1007, 500))).toBe(1);
    expect(town.plantedAt(at(1006, 501))).not.toBeNull();
    expect(town.plantedAt(at(1007, 501))).not.toBeNull();
  });

  it('is cleared by the builders, who keep the stone', () => {
    const { town, state } = townOf(ON, PLOTS, [], planted(), undefined, RESIDENTIAL);
    const now = run(town, 1500);
    expect(state.mined[at(1006, 500)]).toBe(2);
    expect(state.mined[at(1007, 500)]).toBe(1);
    expect(have(town, now, isStone)).toBe(3);
    expect(have(town, now, (k) => k === OAK_SAPLING)).toBe(1);
    expect(state.grove.wood.some((w) => w > 0)).toBe(false);
  });

  it('is cleared while nobody watches too, and homes go up there', () => {
    const { town } = townOf({ '1006,500': [2, 2], '1007,500': [2, 1], '1006,501': [1, 0], '1007,501': [1, 0] }, PLOTS, [], undefined, T0 - 6 * 3_600_000, RESIDENTIAL);
    town.advance(T0);
    town.advance(T0 + 100);
    const zones = (town as unknown as { data: TownData }).data.zones!;
    expect(PLOTS.some(([c, r]) => isHome(zones[at(c, r)]))).toBe(true);
    expect(have(town, T0 + 100, isStone)).toBe(3);
  });
});
