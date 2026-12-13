import { describe, expect, it } from 'vitest';
import { TERRITORY_R2 } from '../src/config';
import { cellIndex, groundOf } from '../src/routes';
import { applyGather } from '../src/gather';
import { LOG } from '../src/items';
import { Town } from '../src/people';
import { inLand, landMask } from '../src/territory';
import { applyRoads, applyZones, RESIDENTIAL, zoneable } from '../src/zones';

// Territories may meet: a new country stands right up against an older one
// and gets only the land the older one's territory does not reach.

const old = { key: '27_13', col: 982, row: 500, at: 100 };
const young = { key: '28_13', col: 1000, row: 500, at: 200 };
const land = landMask(young, [old, young])!;
const hall = { ...young, land };
const flat = () => 1;
const T0 = 1_800_000_000_000;
const OLD = T0 - 3_600_000;
const lost = (dc: number, dr: number) => !inLand(hall, young.col + dc, young.row + dr);

describe('borders that meet', () => {
  it('cuts the newer territory where the older one reaches', () => {
    expect(land).not.toBeNull();
    expect(lost(-10, 0)).toBe(true);
    expect(lost(-2, 0)).toBe(true);
    // Its town hall stands on its own land.
    expect(lost(-1, 0)).toBe(false);
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) expect(inLand({ ...old, land: null }, young.col + dc, young.row + dr)).toBe(false);
    expect(lost(5, 0)).toBe(false);
  });

  it('marks zones, roads and gathering only on the country’s own land', () => {
    expect(zoneable(hall, young.col - 5, young.row, flat)).toBe(false);
    expect(zoneable(hall, young.col + 5, young.row, flat)).toBe(true);
    const zones = applyZones(null, hall, { col0: young.col - 8, row0: young.row + 3, col1: young.col + 8, row1: young.row + 3 }, RESIDENTIAL, false, flat);
    const { grid: roads } = applyRoads(null, hall, [{ col: young.col - 6, row: young.row - 3 }, { col: young.col + 6, row: young.row - 3 }], false, flat);
    for (let dc = -8; dc <= 8; dc++) {
      const i = cellIndex(dc, 3);
      expect(zones[i] !== 0).toBe(!lost(dc, 3));
    }
    expect(roads[cellIndex(-6, -3)]).toBe(0);
    expect(roads[cellIndex(6, -3)]).not.toBe(0);
    const marks = applyGather(null, hall, { col0: young.col - 8, row0: young.row, col1: young.col + 8, row1: young.row }, false, () => LOG);
    for (let dc = -8; dc <= 8; dc++) if (Math.abs(dc) > 1) expect(marks[cellIndex(dc, 0)] !== 0).toBe(!lost(dc, 0));
  });

  it('keeps its people off the older country’s land', () => {
    const ground = groundOf(young, null, flat, undefined, undefined, land);
    for (let dr = -16; dr <= 16; dr++) {
      for (let dc = -16; dc <= 16; dc++) {
        if (dc * dc + dr * dr > TERRITORY_R2) continue;
        if (lost(dc, dr)) expect(ground.cost[cellIndex(dc, dr)]).toBe(0);
      }
    }
    // Trees everywhere: none of those on the older country's land are the town's.
    const woods = { grown: () => 2, felled: () => {} };
    const town = new Town(young, true, flat, () => {}, woods);
    town.sync({ zones: null, jobs: null, founded: OLD, land, others: [old] }, 0);
    expect(town.treesAt(cellIndex(-10, 0))).toBe(0);
    expect(town.treesAt(cellIndex(8, 0))).toBe(2);
    let now = T0;
    for (let k = 0; k < 3000; k++) {
      now += 100;
      town.advance(now);
      for (const [x, y] of town.drawn()) {
        const dc = Math.floor(x);
        const dr = Math.floor(y);
        if (dc * dc + dr * dr <= TERRITORY_R2) expect(lost(dc, dr)).toBe(false);
      }
    }
    expect(town.drawn().length).toBeGreaterThan(0);
  });

  it('turns the town hall’s door away from an older neighbour right below it', () => {
    const below = { key: '27_14', col: 1000, row: 518, at: 100 };
    const mask = landMask(young, [below, young])!;
    const south = groundOf(young, null, flat);
    const cut = groundOf(young, null, flat, undefined, undefined, mask);
    expect(mask[south.door.cell]).toBe(0);
    expect(mask[cut.door.cell]).toBe(1);
    expect(cut.cost[cut.door.cell]).toBeGreaterThan(0);
  });
});
