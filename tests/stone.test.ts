import { CORE_CELLS, pastBorder } from '../src/cells';
import { describe, expect, it } from 'vitest';
import { CODES, TERRITORY_R2 } from '../src/config';
import { decodeMined, encodeMined, type GatherGrid, REACH_CELLS, reachAt, reachOf } from '../src/gather';
import { type Items, LOG, STACK, STONE, thingsOn, totalOf } from '../src/items';
import { catchUp } from '../src/offline';
import { MINE_STONE, Town, type TownData } from '../src/people';
import { MAX_ROCKS, type Rock, rockCount, rocksLeft, rocksOn } from '../src/rocks';
import { cellAt, cellIndex } from '../src/routes';
import { CLEARING, treeCount, wildWheat } from '../src/trees';
import { ZONE_CELLS, zoneIndex } from '../src/zones';

const hall = { key: '27_13', col: 1000, row: 500 };
const T0 = 1_800_000_000_000;
const OLD = T0 - 3_600_000;
/** A mountain range north-east of the hall (rows 484 to 493), flat grass elsewhere. */
const mountain = (col: number, row: number) => col >= 1003 && col <= 1012 && row <= 493;
const code = (col: number, row: number) => (mountain(col, row) ? 4 : 1);
/** Boulders: three on every cell of the range, two on a rocky patch west of the hall. */
const patch = (col: number, row: number) => col >= 990 && col <= 991 && row >= 505 && row <= 506;
const rocksOf = (col: number, row: number) => (mountain(col, row) ? 3 : patch(col, row) ? 2 : 0);
const at = (col: number, row: number) => zoneIndex(hall, col, row);

function run(town: Town, from: number, seconds: number, each?: (now: number) => void): number {
  let now = from;
  for (let k = 0; k < seconds * 10; k++) {
    now += 100;
    town.advance(now);
    each?.(now);
  }
  return now;
}

/** A town whose felled trees, mined boulders and marks go straight into its data, as the database would have them. */
function liveTown(gather: GatherGrid, jobs: TownData['jobs'], over: { grown?: (col: number, row: number) => number; noStone?: boolean } = {}) {
  const state = {
    felled: new Uint8Array(REACH_CELLS),
    mined: new Uint8Array(REACH_CELLS),
    gather: gather as GatherGrid | null,
    marks: [] as GatherGrid[],
    dug: [] as number[],
    items: null as Items | null,
  };
  const data = (): TownData => ({
    zones: new Uint8Array(ZONE_CELLS),
    jobs,
    founded: OLD,
    felled: state.felled,
    mined: over.noStone ? undefined : state.mined,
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
      grown: over.grown ?? (() => 0),
      felled: (index, grown) => {
        expect(state.felled[index]).toBeLessThan(grown);
        state.felled = state.felled.slice();
        state.felled[index]++;
        town.sync(data(), 0);
      },
      rocks: rocksOf,
      mined: (index, rocks) => {
        expect(state.mined[index]).toBeLessThan(rocks);
        state.mined = state.mined.slice();
        state.mined[index]++;
        state.dug.push(index);
        town.sync(data(), 0);
      },
    },
    {
      onItems: (items) => (state.items = items),
      onGather: (marks) => {
        state.gather = marks;
        state.marks.push(marks);
        town.sync(data(), 0);
      },
    },
  );
  town.sync(data(), 0);
  return { town, state };
}

/** Things of a kind lying in a town, and carried by its people. */
function counted(town: Town, now: number, kind: number): { lying: number; carried: number; cells: number[] } {
  const view = town.view(now);
  let lying = 0;
  const cells: number[] = [];
  for (let i = 0; i < ZONE_CELLS; i++) {
    const here = view.items.subarray(i * STACK, i * STACK + thingsOn(view.items, i)).filter((v) => v === kind).length;
    if (!here) continue;
    lying += here;
    cells.push(i);
  }
  return { lying, carried: view.walkers.filter((w) => w.load === kind).length, cells };
}

describe('boulders on the land', () => {
  it('lie on every mountain cell and in rocky patches on flat land, never among wild wheat or in a thick wood, more in the desert than on grass', () => {
    const shares = [0, 0, 0, 0];
    const n = 20000;
    for (const c of [1, 2, 3]) {
      let rocky = 0;
      for (let k = 0; k < n; k++) {
        const col = 40000 + (k % 200);
        const row = 20000 + Math.floor(k / 200);
        const grown = treeCount(col, row, c);
        const rocks = rockCount(col, row, c, grown);
        expect(rocks).toBeGreaterThanOrEqual(0);
        expect(rocks).toBeLessThanOrEqual(MAX_ROCKS);
        if (rocks) {
          rocky++;
          expect(grown).toBeLessThan(3);
          expect(wildWheat(col, row, c, grown)).toBe(false);
        }
      }
      shares[c] = rocky / n;
    }
    // A few rocky patches on grass, more in the tundra and the desert.
    expect(shares[1]).toBeGreaterThan(0.005);
    expect(shares[1]).toBeLessThan(0.05);
    expect(shares[2]).toBeGreaterThan(shares[1]);
    expect(shares[3]).toBeGreaterThan(shares[1]);
    // Every mountain cell, at any height, has some; none in the sea.
    for (let k = 0; k < 2000; k++) {
      const col = 50000 + k;
      for (const byte of [4, 5 + 7 * 3, 6 + 7 * 8]) {
        const rocks = rockCount(col, 9000, byte, treeCount(col, 9000, byte));
        expect(rocks).toBeGreaterThanOrEqual(1);
        expect(rocks).toBeLessThanOrEqual(MAX_ROCKS);
      }
      expect(rockCount(col, 9000, 0, 0)).toBe(0);
      expect(rockCount(col, 9000, 7 * 5, 0)).toBe(0);
    }
  });

  it('are the same for everyone, each where it lies, and the last go first as they are mined', () => {
    const out: Rock[] = [];
    const again: Rock[] = [];
    let seen = 0;
    for (let k = 0; k < 400; k++) {
      const col = 777 + k * 13;
      const row = 4321 + k;
      const byte = k % 2 ? 4 + CODES * 2 : 2;
      const grown = treeCount(col, row, byte);
      const rocks = rockCount(col, row, byte, grown);
      if (!rocks) continue;
      seen++;
      expect(rocksOn(col, row, byte, rocks, grown, rocks, out)).toBe(rocks);
      for (let j = 0; j < rocks; j++) {
        const b = out[j];
        expect(b.x).toBeGreaterThan(0);
        expect(b.x).toBeLessThan(1);
        expect(b.y).toBeGreaterThan(0);
        expect(b.y).toBeLessThan(1);
        expect(b.r).toBeGreaterThan(0.05);
        expect(b.r).toBeLessThan(0.2);
      }
      // Fewer lying: the same boulders, less the last.
      const left = rocksOn(col, row, byte, rocks, grown, rocks - 1, again);
      expect(left).toBe(rocks - 1);
      for (let j = 0; j < left; j++) expect([again[j].x, again[j].y, again[j].r]).toEqual([out[j].x, out[j].y, out[j].r]);
    }
    expect(seen).toBeGreaterThan(150);
    // None on the cleared ground round a town hall, nor where its country marked anything.
    expect(rocksLeft(3, CLEARING, -CLEARING, false, 0)).toBe(0);
    expect(rocksLeft(3, CLEARING + 1, 0, false, 1)).toBe(2);
    expect(rocksLeft(3, 8, 8, true, 0)).toBe(0);
    expect(rocksLeft(3, 8, 8, false, 5)).toBe(0);
  });

  it('mined counts are stored a digit a cell, past the border only once any were mined there', () => {
    const mined = new Uint8Array(REACH_CELLS);
    expect(encodeMined(mined).length).toBe(CORE_CELLS);
    mined[5] = 3;
    const out = reachOf(hall, 1005, 482);
    expect(pastBorder(null, out)).toBe(true);
    mined[out] = 12;
    const text = encodeMined(mined);
    expect(text.length).toBe(REACH_CELLS);
    const back = decodeMined(text)!;
    expect(back[5]).toBe(3);
    expect(back[out]).toBe(9);
    expect(decodeMined('0'.repeat(ZONE_CELLS))!.length).toBe(REACH_CELLS);
    expect(decodeMined('0'.repeat(ZONE_CELLS - 1))).toBeNull();
    expect(decodeMined('a'.repeat(ZONE_CELLS))).toBeNull();
    expect(decodeMined(null)).toBeNull();
  });
});

describe('mining stone', () => {
  it('workers in no slot mine the boulders marked to gather, four minutes each, and put the stones down nearby, never where boulders lie', () => {
    const gather = new Uint8Array(ZONE_CELLS);
    const marked = [at(990, 505), at(991, 505)];
    for (const i of marked) gather[i] = STONE;
    const { town, state } = liveTown(gather, { work: 2 });
    expect(marked.every((i) => town.rocksAt(i) === 2 && town.resourceAt(i).reachable)).toBe(true);
    // Unmarked boulders of the same patch stay.
    const other = at(990, 506);
    expect(town.rocksAt(other)).toBe(2);
    let shown = 0;
    let most = 0;
    let now = run(town, T0, 4 * MINE_STONE + 300, (t) => {
      const mining = town.view(t).mining;
      shown = Math.max(shown, mining.size);
      for (const { share, rocks } of mining.values()) {
        most = Math.max(most, share);
        expect(rocks).toBeGreaterThan(0);
      }
    });
    expect(shown).toBeGreaterThan(0);
    expect(most).toBeGreaterThan(0.95);
    expect(state.dug.length).toBe(4);
    expect(state.dug.every((i) => marked.includes(i))).toBe(true);
    expect(marked.every((i) => town.rocksAt(i) === 0 && state.mined[i] === 2)).toBe(true);
    expect(town.rocksAt(other)).toBe(2);
    // Done once: the marks went.
    expect(state.gather?.some((v) => v !== 0)).toBe(false);
    const { lying, carried, cells } = counted(town, now, STONE);
    expect(lying + carried).toBe(4);
    for (const i of cells) {
      const [dc, dr] = cellAt(i);
      expect(Math.hypot(hall.col + dc - 990.5, hall.row + dr - 505.5)).toBeLessThan(5);
      expect(town.rocksAt(i)).toBe(0);
    }
    void now;
  });

  it('nobody walks into the mountains: a boulder on their edge is mined from beside it, and those further in are out of reach', () => {
    const edge = at(1005, 493);
    const inner = at(1005, 488);
    const gather = new Uint8Array(ZONE_CELLS);
    gather[edge] = STONE;
    gather[inner] = STONE;
    const { town, state } = liveTown(gather, { work: 1 });
    expect(town.resourceAt(edge)).toMatchObject({ rocks: 3, reachable: true });
    expect(town.resourceAt(inner)).toMatchObject({ rocks: 3, reachable: false });
    let working = 0;
    const now = run(town, T0, 3 * MINE_STONE + 300, (t) => {
      for (const w of town.view(t).walkers) {
        if (!w.work) continue;
        working++;
        // Standing on the flat land south of the range (its last row is 493, 7 rows north of the hall).
        expect(w.y).toBeGreaterThan(-7 + 0.05);
        expect(w.y).toBeLessThan(-5);
      }
    });
    expect(working).toBeGreaterThan(0);
    expect(state.mined[edge]).toBe(3);
    expect(state.mined[inner]).toBe(0);
    expect(town.rocksAt(inner)).toBe(3);
    // The edge's mark went; the one out of reach stays, untouched.
    expect(state.gather![edge]).toBe(0);
    expect(state.gather![inner]).toBe(STONE);
    const { lying, carried } = counted(town, now, STONE);
    expect(lying + carried).toBe(3);
  });

  it('a cell with a tree and boulders marked once gives both: the tree first, then each boulder, and its mark goes', () => {
    const cell = at(990, 505);
    const gather = new Uint8Array(ZONE_CELLS);
    gather[cell] = LOG;
    const { town, state } = liveTown(gather, { work: 1 }, { grown: (col, row) => (col === 990 && row === 505 ? 1 : 0) });
    expect(town.resourceAt(cell)).toMatchObject({ trees: 1, rocks: 2 });
    const now = run(town, T0, 180 + 2 * MINE_STONE + 300);
    expect(state.felled[cell]).toBe(1);
    expect(state.mined[cell]).toBe(2);
    expect(state.marks.some((g) => g[cell] === STONE)).toBe(true);
    expect(state.gather![cell]).toBe(0);
    const logs = counted(town, now, LOG);
    const stones = counted(town, now, STONE);
    expect([logs.lying + logs.carried, stones.lying + stones.carried]).toEqual([1, 2]);
  });

  it('nobody mines while the server keeps no mined stone: the boulders would only lie there again', () => {
    const gather = new Uint8Array(ZONE_CELLS);
    const stone = at(990, 505);
    const tree = at(991, 505);
    gather[stone] = STONE;
    gather[tree] = LOG;
    const { town, state } = liveTown(gather, { work: 2 }, { grown: (col, row) => (col === 991 && row === 505 ? 1 : 0), noStone: true });
    expect(town.rocksAt(stone)).toBe(2);
    run(town, T0, 180 + MINE_STONE + 120);
    expect(state.dug).toHaveLength(0);
    expect(town.rocksAt(stone)).toBe(2);
    // The tree is felled, and its mark goes rather than on to the boulders under it; the boulders' own mark waits.
    expect(state.felled[tree]).toBe(1);
    expect(state.gather![tree]).toBe(0);
    expect(state.gather![stone]).toBe(STONE);
  });

  it('a boulder half mined shows how far along it is and the page keeps it', () => {
    const cell = at(990, 505);
    const gather = new Uint8Array(ZONE_CELLS);
    gather[cell] = STONE;
    const { town } = liveTown(gather, { work: 1 });
    let now = T0;
    const share = () => [...town.view(now).mining.values()][0]?.share ?? 0;
    for (let k = 0; k < 6000 && share() < 0.5; k++) now = run(town, now, 0.1);
    expect(share()).toBeGreaterThanOrEqual(0.5);
    const kept = town.state()!.mining!;
    expect(kept).toHaveLength(1);
    expect(kept[0][0]).toBe(cell);
    expect(kept[0][1]).toBeGreaterThan(MINE_STONE / 2 - 1);
    expect(kept[0][1]).toBeLessThan(MINE_STONE);
  });
});

describe('mining while away', () => {
  /** What the free workers of a country left alone for `seconds` mine of what is marked. */
  function away(gather: GatherGrid, seconds: number, reach?: Uint8Array) {
    const rocks = new Uint8Array(REACH_CELLS);
    for (let g = 0; g < REACH_CELLS; g++) {
      const [dc, dr] = reachAt(g);
      const inside = dc * dc + dr * dr <= TERRITORY_R2;
      rocks[g] = pastBorder(null, g) || inside ? rocksLeft(rocksOf(hall.col + dc, hall.row + dr), dc, dr, false, 0) : 0;
    }
    return catchUp(
      {
        zones: new Uint8Array(ZONE_CELLS),
        felled: null,
        items: null,
        staff: null,
        jobs: { work: 2 },
        people: 4,
        seed: 7,
        grown: new Uint8Array(REACH_CELLS),
        flat: (i) => !mountain(hall.col + cellAt(i)[0], hall.row + cellAt(i)[1]),
        door: cellIndex(0, 2),
        gather,
        rocks,
        mined: null,
        reach,
      },
      seconds,
    );
  }
  const kindTotal = (items: Items, kind: number) => totalOf(items, kind);

  it('workers in no slot mine the marked boulders they can get to, and the stones lie nearby', () => {
    const gather = new Uint8Array(REACH_CELLS);
    const patchCells = [at(990, 505), at(991, 505)];
    const edge = at(1005, 493);
    const inner = at(1005, 488);
    for (const i of [...patchCells, edge, inner]) gather[i] = STONE;
    const reach = new Uint8Array(REACH_CELLS).fill(1);
    reach[inner] = 0;
    const after = away(gather, 3600, reach);
    expect(after.changed.mined).toBe(true);
    expect(patchCells.map((i) => after.mined[i])).toEqual([2, 2]);
    expect(after.mined[edge]).toBe(3);
    expect(after.mined[inner]).toBe(0);
    for (let g = 0; g < REACH_CELLS; g++) if (after.mined[g]) expect([...patchCells, edge]).toContain(g);
    expect(kindTotal(after.items, STONE)).toBe(7);
    expect(after.gather![edge]).toBe(0);
    expect(after.gather![inner]).toBe(STONE);
    expect(patchCells.every((i) => after.gather![i] === 0)).toBe(true);
    // Nothing went down where boulders lie.
    for (let i = 0; i < ZONE_CELLS; i++) {
      if (!thingsOn(after.items, i)) continue;
      const [dc, dr] = cellAt(i);
      expect(rocksOf(hall.col + dc, hall.row + dr) - after.mined[i]).toBeLessThanOrEqual(0);
    }
    // Not a minute's work more than it takes: seven boulders, four minutes each, two workers.
    expect(after.seconds).toBeLessThan(3600);
  });

  it('without the boulders (the server keeps no mined stone) nothing is mined and the marks wait', () => {
    const gather = new Uint8Array(REACH_CELLS);
    const cell = at(990, 505);
    gather[cell] = STONE;
    const after = catchUp(
      {
        zones: new Uint8Array(ZONE_CELLS),
        felled: null,
        items: null,
        staff: null,
        jobs: { work: 2 },
        people: 4,
        seed: 7,
        grown: new Uint8Array(REACH_CELLS),
        flat: () => true,
        door: cellIndex(0, 2),
        gather,
      },
      3600,
    );
    expect(after.changed.mined).toBe(false);
    expect(after.changed.gather).toBe(false);
    expect(after.gather![cell]).toBe(STONE);
    expect(after.items.some((v) => v !== 0)).toBe(false);
  });
});
