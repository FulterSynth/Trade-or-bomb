import { CORE_CELLS } from '../src/cells';
import { describe, expect, it } from 'vitest';
import { type ForestHall, type ForestSink, TreeLayer } from '../src/forest';
import { REACH_CELLS, reachAt, reachOf } from '../src/gather';
import { type Gone, goneRound, ownCount, type Taker, takesNear, withGone } from '../src/gone';
import { SEED } from '../src/items';
import { Town, type TownData } from '../src/people';
import { rockCount } from '../src/rocks';
import { treeCount, wildSeeds, wildWheat } from '../src/trees';
import { CHUNK_CELLS, chunkId, inChunk, WAY_ROAD, wayPlanned } from '../src/ways';
import { FIELD, HOME, ZONE_CELLS } from '../src/zones';

// Grassland in the middle of Ukraine: a country, a living neighbour and a town in ruins near.
const home = { key: 'home', col: 67780, row: 13680 };
const beside = { key: 'beside', col: home.col + 38, row: home.row + 3 };
const ruin = { key: 'ruin', col: home.col - 26, row: home.row + 9, fell: 1 };
const T0 = 1_800_000_000_000;
const land = { byte: () => 1, isDetailed: () => true } as unknown as ConstructorParameters<typeof TreeLayer>[0];
const grown = (col: number, row: number) => treeCount(col, row, 1);
const rocks = (col: number, row: number) => rockCount(col, row, 1, grown(col, row));

/** Counts 0 to `most` here and there. */
const some = (n: number, most: number, seed: number) => Uint8Array.from({ length: n }, (_, i) => ((i * 7919 + seed) % 5 < 2 ? 0 : (i * 31 + seed) % (most + 1)));
const taker = (at: { col: number; row: number; fell?: number }, over: Partial<Taker> = {}): Taker => ({ zones: null, felled: null, mined: null, dug: null, ways: null, ...at, ...over });

/** The neighbour's road, planned and laid, in the chunks along the country's east. */
function roads(): Map<number, Uint8Array> {
  const out = new Map<number, Uint8Array>();
  for (let row = home.row - 20; row < home.row + 20; row++) {
    const col = home.col + 20;
    const id = chunkId(col, row);
    if (!out.has(id)) out.set(id, new Uint8Array(CHUNK_CELLS));
    out.get(id)![inChunk(col, row)] = row % 2 ? WAY_ROAD : wayPlanned(row % 3);
  }
  return out;
}

const takers = () => [
  taker(beside, { felled: some(REACH_CELLS, 4, 1), mined: some(REACH_CELLS, 3, 2), ways: roads() }),
  taker(ruin, { felled: some(REACH_CELLS, 4, 3), mined: some(REACH_CELLS, 3, 4), zones: Uint8Array.from({ length: ZONE_CELLS }, (_, i) => (i % 7 === 0 ? HOME : i % 11 === 0 ? FIELD : 0)) }),
];

function townWith(gone: Gone | null, own: Uint8Array | null, gather: Uint8Array | null = null, fell?: (index: number) => void): { town: Town; data: () => TownData } {
  const data = (): TownData => ({
    zones: null,
    jobs: { transport: 0, build: 0, work: 10 },
    founded: T0 - 3_600_000,
    felled: withGone(own, gone, 'felled'),
    mined: withGone(null, gone, 'mined'),
    items: null,
    staff: null,
    gather,
    others: [beside],
  });
  const town = new Town(home, true, () => 1, () => {}, { grown, rocks, felled: (i) => fell?.(i) }, {});
  town.sync(data(), 0);
  return { town, data };
}

describe('what others took past the border', () => {
  it('is gone for the people of a country just as on the map', () => {
    const others = takers();
    const own = some(REACH_CELLS, 2, 5).map((n, g) => (g < CORE_CELLS ? 0 : n));
    const halls: ForestHall[] = [{ ...home, zones: null, felled: own }, { ...beside, ...others[0] }, { ...ruin, ...others[1] }];
    const layer = new TreeLayer(land);
    const { town } = townWith(goneRound(home, others, grown, rocks), own);
    const unaware = townWith(null, own).town;
    let wheat = 0;
    let before = 0;
    for (let g = CORE_CELLS; g < REACH_CELLS; g++) {
      const [dc, dr] = reachAt(g);
      const [col, row] = [home.col + dc, home.row + dr];
      // The neighbour's own land is off limits.
      if ((col - beside.col) ** 2 + (row - beside.row) ** 2 <= 17 ** 2) continue;
      const n = { trees: 0, tufts: 0, rocks: 0 };
      const sink = { add: () => n.trees++, wheat: () => n.tufts++, potato: () => n.tufts++, rock: () => n.rocks++ } as unknown as ForestSink;
      layer.list(col, row, 1, layer.square(col, row, 1, halls)!, halls, sink);
      const at = town.resourceAt(g);
      expect({ g, trees: at.trees, tufts: at.tufts, rocks: at.rocks }).toEqual({ g, ...n });
      wheat += n.tufts;
      if (unaware.resourceAt(g).tufts !== n.tufts) before++;
    }
    expect(wheat).toBeGreaterThan(0);
    // People who go by their own country's count alone see wheat the map does not show.
    expect(before).toBeGreaterThan(0);
  });

  it('takes the marks off, and nobody goes to gather there', () => {
    const cell = Array.from({ length: REACH_CELLS }, (_, g) => g).find((g) => {
      if (g < CORE_CELLS) return false;
      const [dc, dr] = reachAt(g);
      const [col, row] = [home.col + dc, home.row + dr];
      return (col - beside.col) ** 2 + (row - beside.row) ** 2 > 17 ** 2 && wildWheat(col, row, 1, grown(col, row)) && !grown(col, row) && reachOf(beside, col, row) >= 0;
    })!;
    expect(cell).toBeGreaterThan(0);
    const [dc, dr] = reachAt(cell);
    const [col, row] = [home.col + dc, home.row + dr];
    const seeds = wildSeeds(col, row, 0);
    const gather = new Uint8Array(REACH_CELLS);
    gather[cell] = SEED;
    for (const left of [0, 1]) {
      const felled = new Uint8Array(REACH_CELLS);
      felled[reachOf(beside, col, row)] = seeds - left;
      const taken: number[] = [];
      const { town } = townWith(goneRound(home, [taker(beside, { felled })], grown, rocks), null, gather.slice(), (i) => taken.push(i));
      expect(town.resourceAt(cell).tufts).toBe(left);
      let now = T0;
      for (let k = 0; k < 6000; k++) town.advance((now += 100));
      expect(taken).toEqual(left ? [cell] : []);
    }
  });

  it('is not stored as taken by the country itself', () => {
    const own = new Uint8Array(REACH_CELLS);
    const theirs = new Uint8Array(REACH_CELLS);
    const [a, b, c] = [CORE_CELLS + 5, CORE_CELLS + 6, CORE_CELLS + 7];
    own[c] = 1;
    theirs[a] = 2;
    theirs[b] = 2;
    const gone: Gone = { felled: theirs, mined: new Uint8Array(REACH_CELLS), dug: new Uint8Array(REACH_CELLS), bare: new Uint8Array(REACH_CELLS) };
    const from = withGone(own, gone, 'felled');
    expect([from[a], from[b], from[c]]).toEqual([2, 2, 1]);
    const after = from.slice();
    after[a]++;
    after[c]++;
    const stored = ownCount(after, from, own);
    expect([stored[a], stored[b], stored[c]]).toEqual([3, 0, 2]);
    // A country nobody took anything round keeps its very own list, and one with no count none.
    expect(withGone(own, null, 'felled')).toBe(own);
    expect(withGone(undefined, gone, 'dug')).toBeUndefined();
  });

  it('counts only near', () => {
    expect(takesNear(home, taker(beside))).toBe(true);
    expect(takesNear(home, taker({ col: home.col + 500, row: home.row }))).toBe(false);
    expect(takesNear(home, taker({ col: home.col + 500, row: home.row }, { ways: roads() }))).toBe(true);
  });
});
