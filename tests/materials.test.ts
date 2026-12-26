import { describe, expect, it } from 'vitest';
import { REACH_CELLS } from '../src/gather';
import { FIR_LOG, type Items, LOG, noItems, PALM_LOG, SANDSTONE, setThings, STONE, totalOf } from '../src/items';
import { decodeLooks, encodeLooks, FIR_WOOD, materialOfItem, PALM_WOOD, SANDSTONE_WALLS, STONE_WALLS } from '../src/looks';
import { catchUp } from '../src/offline';
import { Town, type TownData } from '../src/people';
import { cellAt, cellIndex } from '../src/routes';
import { costOf, materialsOf, planSites } from '../src/sites';
import { applyFarm, applyZones, HOME_WIDE, homeWood, layoutOf, RESIDENTIAL, ZONE_CELLS, type ZoneGrid, zoneIndex } from '../src/zones';

// A building is built of the material its player picked: as many things as
// it takes otherwise, all of that material (see looks.ts).

const hall = { key: '27_13', col: 1000, row: 500 };
const code = (col: number) => (col < 1008 ? 1 : 0);
const T0 = 1_800_000_000_000;
const OLD = T0 - 3_600_000;
const at = (col: number, row: number) => zoneIndex(hall, col, row);
const PAIR = applyZones(null, hall, { col0: 1004, row0: 503, col1: 1005, row1: 503 }, RESIDENTIAL, false, code);
const homesOf = (zones: ZoneGrid) => layoutOf(zones).buildings.filter((b) => b.kind === 'home');

function looksWith(cells: number[], material: number): Uint8Array {
  const looks = new Uint8Array(ZONE_CELLS);
  for (const i of cells) looks[i] = material;
  return looks;
}

function lying(...piles: [number, number, number, number][]): Items {
  const items = noItems();
  for (const [kind, n, col, row] of piles) setThings(items, at(col, row), kind, n);
  return items;
}

describe('materials', () => {
  it('a building of one material takes as many things as it would otherwise, all of that material', () => {
    expect(costOf('farm', 3, 2, STONE_WALLS)).toEqual([[STONE, 6]]);
    expect(costOf('sawmill', 2, 2, FIR_WOOD)).toEqual([[FIR_LOG, 4]]);
    expect(costOf('port', 2, 4, SANDSTONE_WALLS)).toEqual([[SANDSTONE, 8]]);
    expect(costOf('home', 2, 1, PALM_WOOD)).toEqual([[PALM_LOG, 2]]);
    expect(costOf('road', 1, 1, STONE_WALLS)).toEqual([]);
    expect(materialsOf('mill', 2, 2, STONE_WALLS)).toEqual([STONE, STONE, STONE, STONE]);
    expect(materialOfItem(SANDSTONE)).toBe(SANDSTONE_WALLS);
    expect(materialOfItem(LOG)).toBe(1);
  });

  it('keeps the material of each cell as a digit', () => {
    const looks = looksWith([0, 5, ZONE_CELLS - 1], STONE_WALLS);
    const text = encodeLooks(looks)!;
    expect(text).toHaveLength(ZONE_CELLS);
    expect(decodeLooks(text)).toEqual(looks);
    expect(encodeLooks(new Uint8Array(ZONE_CELLS))).toBeNull();
    expect(decodeLooks('12')).toBeNull();
    // A digit from a newer version reads as any.
    expect(decodeLooks('9'.repeat(ZONE_CELLS))).toEqual(new Uint8Array(ZONE_CELLS));
  });

  it('plans sites to be brought the material picked at their north-west cell', () => {
    const zones = applyFarm(PAIR, hall, 990, 502, true, code)!;
    const looks = looksWith([at(990, 502), at(1004, 503), at(1005, 503)], STONE_WALLS);
    const sites = planSites(zones, layoutOf(zones), 4, () => true, () => 0, 7, [], looks);
    const farm = sites.find((s) => s.kind === 'farm')!;
    expect(farm.need).toEqual([STONE, STONE, STONE, STONE, STONE, STONE]);
    expect(farm.material).toBe(STONE_WALLS);
    const home = sites.find((s) => s.kind === 'home')!;
    expect(home.need).toEqual([STONE, STONE]);
  });

  it('builders bring only the material picked: a home of stone is built of stone with logs lying by', () => {
    const items0 = lying([LOG, 4, 996, 503], [STONE, 3, 996, 505]);
    const state = { zones: PAIR, items: items0 };
    const looks = looksWith([at(1004, 503), at(1005, 503)], STONE_WALLS);
    const data = (): TownData => ({ zones: state.zones, jobs: { build: 2 }, founded: OLD, items: items0, looks });
    const town: Town = new Town(
      hall,
      true,
      code,
      (changes) => {
        const next = state.zones.slice();
        for (const { index, to } of changes) next[index] = to;
        state.zones = next;
        town.sync(data(), 0);
      },
      undefined,
      { onItems: (next) => (state.items = next) },
    );
    town.sync(data(), 0);
    let now = T0;
    for (let k = 0; k < 3000; k++) town.advance((now += 100));
    const homes = homesOf(state.zones);
    expect(homes).toHaveLength(1);
    // Of no wood: its look comes from the stone it is built of.
    expect(state.zones[homes[0].anchor]).toBe(HOME_WIDE);
    expect(homeWood(state.zones[homes[0].anchor])).toBe(0);
    expect(totalOf(state.items, STONE)).toBe(1);
    expect(totalOf(state.items, LOG)).toBe(4);
  });

  it('while the player is away too', () => {
    const looks = looksWith([at(1004, 503), at(1005, 503)], SANDSTONE_WALLS);
    const run = (items: Items) =>
      catchUp(
        {
          zones: PAIR,
          felled: null,
          items,
          staff: null,
          jobs: { build: 1 },
          people: 4,
          seed: 7,
          grown: new Uint8Array(REACH_CELLS),
          flat: (i) => code(hall.col + cellAt(i)[0]) === 1,
          door: cellIndex(0, 2),
          looks,
        },
        3600,
      );
    // Logs and ordinary stone will not do.
    expect(homesOf(run(lying([LOG, 5, 995, 503], [STONE, 5, 995, 505])).zones)).toHaveLength(0);
    const after = run(lying([LOG, 5, 995, 503], [SANDSTONE, 3, 995, 505]));
    expect(homesOf(after.zones)).toHaveLength(1);
    // Two blocks for the home, the third for a bed: no log will do for one either.
    expect(totalOf(after.items, SANDSTONE)).toBe(0);
    expect(totalOf(after.items, LOG)).toBe(5);
  });
});
