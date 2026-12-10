import { describe, expect, it } from 'vitest';
import { CODES } from '../src/config';
import { type GatherGrid, REACH_CELLS } from '../src/gather';
import { accepts, amountOf, ANY_STONE, decodeItems, encodeItems, type Items, isStone, itemsText, LOG, noItems, SANDSTONE, setThings, STACK, STONE, thingsOn, totalOf } from '../src/items';
import { catchUp } from '../src/offline';
import { MINE_STONE, Town, type TownData } from '../src/people';
import { type Rock, rockCount, rockIsSand, rocksOn, SAND_SHARE, stoneOf } from '../src/rocks';
import { cellIndex } from '../src/routes';
import { treeCount } from '../src/trees';
import { ZONE_CELLS, zoneIndex } from '../src/zones';

const hall = { key: '27_13', col: 1000, row: 500 };
const T0 = 1_800_000_000_000;
const OLD = T0 - 3_600_000;
/** Desert all round; three boulders on each cell of a rocky patch west of the hall. */
const code = () => 2;
const patch = (col: number, row: number) => col >= 988 && col <= 991 && row >= 504 && row <= 506;
const rocksOf = (col: number, row: number) => (patch(col, row) ? 3 : 0);
const at = (col: number, row: number) => zoneIndex(hall, col, row);
const patchCells: number[] = [];
for (let row = 504; row <= 506; row++) for (let col = 988; col <= 991; col++) patchCells.push(at(col, row));
/** What the patch's boulders give, all told: sandstone and ordinary stone. */
function expected(): { sand: number; stone: number } {
  let sand = 0;
  for (let row = 504; row <= 506; row++) for (let col = 988; col <= 991; col++) for (let k = 0; k < 3; k++) if (rockIsSand(col, row, 2, k)) sand++;
  return { sand, stone: patchCells.length * 3 - sand };
}

describe('sandstone in the desert', () => {
  it('most desert boulders are sandstone, some ordinary stone; none elsewhere, the same for everyone', () => {
    let sand = 0;
    let all = 0;
    for (let k = 0; k < 4000; k++) {
      const col = 30000 + (k % 100);
      const row = 12000 + Math.floor(k / 100);
      for (const c of [2, 5]) {
        all++;
        if (rockIsSand(col, row, c, k % 4)) sand++;
        expect(rockIsSand(col, row, c, k % 4)).toBe(rockIsSand(col, row, c, k % 4));
      }
      for (const c of [1, 3, 4, 6]) expect(rockIsSand(col, row, c, k % 4)).toBe(false);
    }
    expect(sand / all).toBeGreaterThan(SAND_SHARE - 0.03);
    expect(sand / all).toBeLessThan(SAND_SHARE + 0.03);
    expect(SAND_SHARE).toBeLessThan(1);
  });

  it('each boulder drawn is sandstone or stone as it gives, on desert mountains too', () => {
    const out: Rock[] = [];
    let seen = 0;
    for (let k = 0; k < 400; k++) {
      const col = 555 + k * 17;
      const row = 2345 + k;
      const byte = k % 2 ? 5 + CODES * 3 : 2;
      const grown = treeCount(col, row, byte);
      const rocks = rockCount(col, row, byte, grown);
      if (!rocks) continue;
      seen++;
      rocksOn(col, row, byte, rocks, grown, rocks, out);
      for (let j = 0; j < rocks; j++) expect(out[j].sand).toBe(stoneOf(col, row, byte % CODES, j) === SANDSTONE);
    }
    expect(seen).toBeGreaterThan(150);
  });

  it('is a thing of its own, stored and named, and builds as any stone does', () => {
    expect(isStone(SANDSTONE)).toBe(true);
    expect(accepts(ANY_STONE, SANDSTONE)).toBe(true);
    expect(accepts(ANY_STONE, STONE)).toBe(true);
    expect(accepts(ANY_STONE, LOG)).toBe(false);
    expect(accepts(STONE, SANDSTONE)).toBe(false);
    const counts: number[] = [];
    counts[STONE] = 2;
    counts[SANDSTONE] = 3;
    expect(amountOf(counts, ANY_STONE)).toBe(5);
    expect(amountOf(counts, SANDSTONE)).toBe(3);
    expect(itemsText(SANDSTONE, 1)).toBe('1 пісковик');
    expect(itemsText(SANDSTONE, 3)).toBe('3 пісковики');
    expect(itemsText(SANDSTONE, 5)).toBe('5 пісковиків');
    const items = noItems();
    setThings(items, 7, SANDSTONE, 4);
    const text = encodeItems(items);
    // Kinds after the fourth are stored as how many and a letter: 'h' for the twelfth, which the rules already allow.
    expect(text).toContain('4h');
    expect(decodeItems(text)).toEqual(items);
  });
});

/** A desert town whose mined boulders go straight into its data, as the database would have them. */
function liveTown(gather: GatherGrid) {
  const state = { mined: new Uint8Array(REACH_CELLS), gather: gather as GatherGrid | null, items: null as Items | null };
  const data = (): TownData => ({
    zones: new Uint8Array(ZONE_CELLS),
    jobs: { work: 3 },
    founded: OLD,
    felled: new Uint8Array(REACH_CELLS),
    mined: state.mined,
    items: null,
    staff: null,
    gather: state.gather,
  });
  const town: Town = new Town(
    hall,
    true,
    code,
    () => {},
    {
      grown: () => 0,
      felled: () => {},
      rocks: rocksOf,
      mined: (index) => {
        state.mined = state.mined.slice();
        state.mined[index]++;
        town.sync(data(), 0);
      },
    },
    {
      onItems: (items) => (state.items = items),
      onGather: (marks) => {
        state.gather = marks;
        town.sync(data(), 0);
      },
    },
  );
  town.sync(data(), 0);
  return { town, state };
}

describe('mining in the desert', () => {
  it('gives sandstone from sandstone boulders and stone from the grey ones', () => {
    const { sand, stone } = expected();
    expect(sand).toBeGreaterThan(stone);
    expect(stone).toBeGreaterThan(0);
    const gather = new Uint8Array(ZONE_CELLS);
    for (const i of patchCells) gather[i] = STONE;
    const { town, state } = liveTown(gather);
    let now = T0;
    for (let k = 0; k < (12 * 3 * MINE_STONE + 1200) * 10; k++) {
      now += 100;
      town.advance(now);
    }
    expect(patchCells.every((i) => state.mined[i] === 3)).toBe(true);
    const view = town.view(now);
    const count = (kind: number) => {
      let n = view.walkers.filter((w) => w.load === kind).length;
      for (let i = 0; i < ZONE_CELLS; i++) n += view.items.subarray(i * STACK, i * STACK + thingsOn(view.items, i)).filter((v) => v === kind).length;
      return n;
    };
    expect([count(SANDSTONE), count(STONE)]).toEqual([sand, stone]);
  });

  it('while away, too', () => {
    const { sand, stone } = expected();
    const gather = new Uint8Array(REACH_CELLS);
    for (const i of patchCells) gather[i] = STONE;
    const rocks = new Uint8Array(REACH_CELLS);
    for (const i of patchCells) rocks[i] = 3;
    const after = catchUp(
      {
        zones: new Uint8Array(ZONE_CELLS),
        felled: null,
        items: null,
        staff: null,
        jobs: { work: 3 },
        people: 4,
        seed: 7,
        grown: new Uint8Array(REACH_CELLS),
        flat: () => true,
        door: cellIndex(0, 2),
        gather,
        rocks,
        mined: null,
        stoneAt: (dc, dr, k) => stoneOf(hall.col + dc, hall.row + dr, 2, k),
      },
      6 * 3600,
    );
    expect(patchCells.every((i) => after.mined[i] === 3)).toBe(true);
    expect([totalOf(after.items, SANDSTONE), totalOf(after.items, STONE)]).toEqual([sand, stone]);
  });
});
