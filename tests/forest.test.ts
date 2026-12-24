import { describe, expect, it } from 'vitest';
import { type ForestHall, type ForestSink, TreeLayer } from '../src/forest';
import { treeCount, wildSeeds, wildWheat } from '../src/trees';
import { CHUNK_CELLS, chunkId, inChunk, WAY_DOOMED, WAY_PLAN, WAY_ROAD, wayPlanned } from '../src/ways';
import { rockCount } from '../src/rocks';
import { FIELD, ROAD, ROAD_PLAN, ZONE_CELLS, zoneIndex } from '../src/zones';

// Grassland everywhere, loaded in full.
const land = { byte: () => 1, isDetailed: () => true } as unknown as ConstructorParameters<typeof TreeLayer>[0];

/** A cell in the middle of Ukraine that grows what `ok` asks for. */
function find(ok: (grown: number, wheat: boolean, rocks: number) => boolean): [number, number] {
  for (let row = 13600; row < 13760; row++) {
    for (let col = 67700; col < 67860; col++) {
      const grown = treeCount(col, row, 1);
      if (ok(grown, wildWheat(col, row, 1, grown), rockCount(col, row, 1, grown))) return [col, row];
    }
  }
  throw new Error('no such cell');
}

/** What is drawn on a cell. */
function drawn(col: number, row: number, halls: ForestHall[]) {
  const n = { trees: 0, wheat: 0, rocks: 0 };
  const sink = { add: () => n.trees++, wheat: () => n.wheat++, potato: () => n.wheat++, rock: () => n.rocks++ } as unknown as ForestSink;
  const layer = new TreeLayer(land);
  layer.list(col, row, 1, layer.square(col, row, 1, halls)!, halls, sink);
  return n;
}

const wayOn = (col: number, row: number, v: number) => {
  const chunk = new Uint8Array(CHUNK_CELLS);
  chunk[inChunk(col, row)] = v;
  return new Map([[chunkId(col, row), chunk]]);
};

describe('road past the border over the ground of a town in ruins', () => {
  /** A country 40 cells west of the cell, with road on it, and a town in ruins right by it. */
  const halls = (col: number, row: number, v: number): ForestHall[] => [
    { key: 'home', col: col - 40, row, zones: null, felled: null, ways: v ? wayOn(col, row, v) : null },
    { key: 'ruin', col: col + 5, row, zones: new Uint8Array(ZONE_CELLS), felled: null, fell: 1 },
  ];

  it('no wild wheat shows on it', () => {
    const [col, row] = find((grown, wheat) => wheat && !grown);
    expect(drawn(col, row, halls(col, row, 0)).wheat).toBe(wildSeeds(col, row, 0));
    for (const v of [WAY_PLAN, WAY_ROAD, WAY_DOOMED]) expect(drawn(col, row, halls(col, row, v)).wheat).toBe(0);
  });

  it('its trees go as they are felled, and none stands on laid road', () => {
    const [col, row] = find((grown) => grown >= 2);
    const grown = treeCount(col, row, 1);
    expect(drawn(col, row, halls(col, row, 0)).trees).toBe(grown);
    expect(drawn(col, row, halls(col, row, wayPlanned(grown))).trees).toBe(grown);
    expect(drawn(col, row, halls(col, row, wayPlanned(1))).trees).toBe(1);
    expect(drawn(col, row, halls(col, row, WAY_ROAD)).trees).toBe(0);
  });
});

describe('boulders in the way of a road', () => {
  const [col, row] = find((grown, _wheat, rocks) => !grown && rocks >= 2);
  const lying = rockCount(col, row, 1, 0);

  it('lie on road planned within the border till it is laid', () => {
    const own = (kind: number): ForestHall[] => {
      const hall = { key: 'home', col: col - 8, row };
      const zones = new Uint8Array(ZONE_CELLS);
      zones[zoneIndex(hall, col, row)] = kind;
      return [{ ...hall, zones, felled: null }];
    };
    expect(drawn(col, row, own(0)).rocks).toBe(lying);
    expect(drawn(col, row, own(ROAD_PLAN)).rocks).toBe(lying);
    expect(drawn(col, row, own(ROAD)).rocks).toBe(0);
    expect(drawn(col, row, own(FIELD)).rocks).toBe(0);
  });

  it('and past it, going one by one as they are mined', () => {
    const out = (v: number): ForestHall[] => [{ key: 'home', col: col - 40, row, zones: null, felled: null, ways: wayOn(col, row, v) }];
    expect(drawn(col, row, out(wayPlanned(lying))).rocks).toBe(lying);
    expect(drawn(col, row, out(wayPlanned(lying - 1))).rocks).toBe(lying - 1);
    expect(drawn(col, row, out(WAY_ROAD)).rocks).toBe(0);
  });
});
