import { CORE_SIDE } from '../src/cells';
import { afterEach, describe, expect, it } from 'vitest';
import { bedCount, bedMade, bedsOf, noBeds, OLD_BED, storeyAdded, storeyOff } from '../src/beds';
import { DAY } from '../src/daytime';
import { housingOf } from '../src/folk';
import { REACH_CELLS } from '../src/gather';
import { FIR_LOG, type Items, LOG, noItems, setThings, STONE, totalOf, WOOD } from '../src/items';
import { STONE_WALLS } from '../src/looks';
import { catchUp } from '../src/offline';
import { readOvens } from '../src/ovens';
import { HALL, setCrowd, Town, type TownData } from '../src/people';
import { cellIndex } from '../src/routes';
import { planSites } from '../src/sites';
import { NO_STORES, storeIds } from '../src/stores';
import { homeKind, HOME_PART, layoutOf, ZONE_CELLS } from '../src/zones';

// Beds of homes: made by the builders, one a person.

const T0 = 1_800_000_000_000;
const hall = { key: '27_13', col: 1000, row: 500 };
const code = () => 1;
const ANCHOR = cellIndex(4, 3);
const zones = new Uint8Array(ZONE_CELLS);
zones[ANCHOR] = homeKind(2, 2, 1);
for (const i of [ANCHOR + 1, ANCHOR + CORE_SIDE, ANCHOR + CORE_SIDE + 1]) zones[i] = HOME_PART;
const layout = layoutOf(zones);
const home = layout.buildings[0];
const none = () => new Map([[ANCHOR, noBeds(4)]]);
const plan = (ovens: Map<number, string> | null, over: { looks?: Uint8Array; storeys?: Map<number, string>; doomed?: (i: number) => boolean } = {}) =>
  planSites(zones, layout, 0, () => false, () => 0, 1, [], over.looks ?? null, null, over.doomed ?? null, over.storeys ?? null, ovens);
const stone = new Uint8Array(ZONE_CELLS);
stone[ANCHOR] = STONE_WALLS;

afterEach(() => setCrowd(null));

describe('beds', () => {
  it('are kept a cell and a storey each, in what the database takes', () => {
    let text: string | null = noBeds(4);
    expect(text).toBe('b00000000');
    text = bedMade(text, 4, 1, 2, 2);
    expect(bedsOf(text, 4, 1)).toEqual([0, 0, 2, 0]);
    // The storey above gets its bed once the one below has.
    text = bedMade(text, 4, 2, 2, 5);
    expect(bedsOf(text, 4, 2)).toEqual([0, 0, 2, 0, 0, 0, 5, 0]);
    let full: string | null = noBeds(9);
    for (let n = 0; n < 3; n++) for (let k = 0; k < 9; k++) full = bedMade(full, 9, 3, k, 5);
    expect(bedsOf(full, 9, 3)).toEqual(new Array(27).fill(5));
    expect(full!.length).toBeLessThanOrEqual(25);
    expect(full).toMatch(/^[0-9a-z]+$/);
    expect(readOvens(full)).toBe(full);
  });

  it('all stand in homes from before, a storey more on one has none', () => {
    expect(bedCount(home, null, null)).toBe(4);
    expect(plan(null)).toEqual([]);
    expect(housingOf(zones, layout, () => true)).toEqual({ homes: 4, room: 4 });
    const text = storeyAdded(null, 4, 1);
    expect(bedsOf(text, 4, 2)).toEqual([OLD_BED, OLD_BED, OLD_BED, OLD_BED, 0, 0, 0, 0]);
    expect(bedsOf(storeyOff(text, 4, 1), 4, 1)).toEqual(new Array(4).fill(OLD_BED));
    expect(storeyOff(null, 4, 1)).toBeNull();
  });

  it('are made of what the home was to be built of, or of any log, before one more storey', () => {
    expect(housingOf(zones, layout, () => true, null, none())).toEqual({ homes: 0, room: 4 });
    const storeys = new Map([[ANCHOR, '12']]);
    expect(plan(none(), { storeys }).map((s) => [s.kind, s.need, s.shop])).toEqual(new Array(4).fill(['oven', [WOOD], ANCHOR]));
    expect(plan(none(), { looks: stone })[0].need).toEqual([STONE]);
    expect(plan(null, { storeys }).map((s) => s.kind)).toEqual(['storey']);
  });

  it('come back when the home is pulled down', () => {
    let text: string | null = noBeds(4);
    text = bedMade(text, 4, 1, 0, 4);
    text = bedMade(text, 4, 1, 1, 2);
    expect(plan(new Map([[ANCHOR, text!]]), { doomed: (i) => i === ANCHOR })[0].extra).toEqual([STONE, FIR_LOG]);
    expect(plan(null, { doomed: (i) => i === ANCHOR })[0].extra).toBeUndefined();
  });

  it('are made while the player watches, and people move in as they are', () => {
    setCrowd(4);
    const items = noItems();
    setThings(items, cellIndex(0, 4), LOG, 3);
    const state: { items: Items; ovens: Map<number, string> } = { items, ovens: none() };
    let n = 0;
    const data = (): TownData => ({ zones, jobs: { build: 2 }, founded: T0 - 10 * DAY * 1000, items: state.items, staff: null, mixed: true, stores: { ...NO_STORES, ovens: state.ovens } });
    const town: Town = new Town(hall, true, code, undefined, undefined, {
      onItems: (next) => void (state.items = next.slice()),
      onOven: (anchor, k, built, material) => {
        expect(built).toBe(true);
        state.ovens = new Map([[anchor, bedMade(state.ovens.get(anchor), 4, 1, k, material)!]]);
        town.sync(data(), ++n);
      },
    });
    town.sync(data(), 0);
    let now = T0;
    const run = (seconds: number) => {
      for (let k = 0; k < seconds * 10; k++) town.advance((now += 100));
    };
    run(1);
    expect(town.residents(ANCHOR).living).toBe(0);
    run(300);
    expect(n).toBe(3);
    expect(totalOf(state.items, LOG)).toBe(0);
    expect(bedsOf(state.ovens.get(ANCHOR), 4, 1).filter((m) => m === 1)).toHaveLength(3);
    expect(town.residents(ANCHOR).living).toBe(3);
    expect(town.snapshot().filter((p) => p.home === HALL)).toHaveLength(1);
  });

  it('are made while nobody watches too, on each storey', () => {
    const items = noItems();
    setThings(items, cellIndex(0, 4), STONE, 9);
    setThings(items, cellIndex(1, 4), STONE, 9);
    const away = { zones, looks: stone, items, felled: null, staff: null, jobs: { build: 2 }, people: 4, seed: 7, grown: new Uint8Array(REACH_CELLS), flat: () => true, door: cellIndex(0, 2) };
    const after = catchUp({ ...away, stores: { ids: storeIds(zones, null), quotas: new Map(), ovens: none(), storeys: new Map([[ANCHOR, '12']]) } }, 4 * 3600);
    expect(after.storeys?.get(ANCHOR)).toBe('22');
    expect(bedsOf(after.beds?.get(ANCHOR), 4, 2)).toEqual(new Array(8).fill(STONE_WALLS));
    // Four beds, a storey and four beds more.
    expect(totalOf(after.items, STONE)).toBe(18 - 12);
  });
});
