import { describe, expect, it } from 'vitest';
import { type GatherGrid, REACH_CELLS } from '../src/gather';
import { type Grove, noGrove } from '../src/grove';
import { FIR_LOG, LOG, STACK, thingsOn, totalOf } from '../src/items';
import { catchUp } from '../src/offline';
import { Town, type TownData } from '../src/people';
import { cellIndex } from '../src/routes';
import { ROAD_PLAN, ZONE_CELLS, zoneIndex } from '../src/zones';

// A tree the foresters planted, marked to gather by the player: felled once
// by a worker with no building, when it is grown, and one grows in its place.

const hall = { key: '27_13', col: 1000, row: 500 };
const T0 = 1_800_000_000_000;
const cell = zoneIndex(hall, 1005, 503);

function setup(growth: number): { grove: Grove; gather: GatherGrid } {
  const grove = noGrove();
  grove.wood[cell] = 2;
  grove.growth[cell] = growth;
  const gather = new Uint8Array(REACH_CELLS);
  gather[cell] = LOG;
  return { grove, gather };
}

function live(growth: number, seconds: number) {
  const { grove, gather } = setup(growth);
  const state = { gather: gather as GatherGrid | null, felled: 0 };
  const data = (): TownData => ({
    zones: new Uint8Array(ZONE_CELLS),
    jobs: { work: 2 },
    founded: T0 - 3_600_000,
    felled: new Uint8Array(REACH_CELLS),
    items: null,
    staff: null,
    woods: true,
    grove,
    dug: new Uint8Array(REACH_CELLS),
    saplings: true,
    gather: state.gather,
  });
  const town: Town = new Town(hall, true, () => 1, () => {}, { grown: () => 0, felled: () => state.felled++ }, {
    onGather: (marks) => {
      state.gather = marks;
      town.sync(data(), 0);
    },
  });
  town.sync(data(), 0);
  let now = T0;
  for (let k = 0; k < seconds * 10; k++) town.advance((now += 100));
  const view = town.view(now);
  let logs = view.walkers.filter((w) => w.load === FIR_LOG).length;
  for (let i = 0; i < ZONE_CELLS; i++) logs += view.items.subarray(i * STACK, i * STACK + thingsOn(view.items, i)).filter((k) => k === FIR_LOG).length;
  return { town, state, logs };
}

function away(growth: number, seconds: number, zone = 0) {
  const zones = new Uint8Array(ZONE_CELLS);
  zones[cell] = zone;
  return catchUp(
    {
      zones,
      felled: null,
      items: null,
      staff: null,
      jobs: { work: 2 },
      people: 4,
      seed: 7,
      grown: new Uint8Array(REACH_CELLS),
      flat: () => true,
      door: cellIndex(0, 2),
      woodAt: () => LOG,
      dug: new Uint8Array(REACH_CELLS),
      saplings: true,
      ...setup(growth),
    },
    seconds,
  );
}

describe('a planted tree marked to gather', () => {
  it('grown, it is felled once for a log of its wood; one grows in its place, not marked', () => {
    const { town, state, logs } = live(1, 900);
    expect(logs).toBe(1);
    // No wild tree is counted as felled.
    expect(state.felled).toBe(0);
    expect(state.gather?.[cell]).toBe(0);
    expect(town.plantedAt(cell)?.wood).toBe(2);
    expect(town.plantedAt(cell)!.growth).toBeLessThan(0.1);
  });

  it('growing, it keeps its mark till it is grown', () => {
    const young = live(0.5, 60);
    expect(young.logs).toBe(0);
    expect(young.state.gather?.[cell]).toBe(LOG);
    const { state, logs } = live(0.99, 1200);
    expect(logs).toBe(1);
    expect(state.gather?.[cell]).toBe(0);
  });

  it('while away, too', () => {
    const grown = away(1, 3600);
    expect(totalOf(grown.items, FIR_LOG)).toBe(1);
    expect(grown.felled[cell]).toBe(0);
    expect(grown.gather?.[cell]).toBe(0);
    expect(grown.grove!.wood[cell]).toBe(2);
    expect(totalOf(away(0.5, 3600).items, FIR_LOG)).toBe(0);
    expect(away(0.5, 3600).gather?.[cell]).toBe(LOG);
    // Grown an hour and a half on: felled then, and only once.
    const later = away(0.5, 6 * 3600);
    expect(totalOf(later.items, FIR_LOG)).toBe(1);
    expect(later.gather?.[cell]).toBe(0);
  });

  it('while away, none grows again where road is to go', () => {
    const after = away(1, 3600, ROAD_PLAN);
    expect(after.grove!.wood[cell]).toBe(0);
    expect(totalOf(after.items, FIR_LOG)).toBe(1);
  });
});
