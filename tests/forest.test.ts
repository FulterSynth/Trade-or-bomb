import { describe, expect, it } from 'vitest';
import { type ForestHall, type ForestSink, TreeLayer } from '../src/forest';
import { treeCount, wildSeeds, wildWheat } from '../src/trees';
import { CHUNK_CELLS, chunkId, inChunk, WAY_DOOMED, WAY_PLAN, WAY_ROAD, wayPlanned } from '../src/ways';
import { rockCount } from '../src/rocks';
import { paintList, TreeList } from '../src/tree-painter';
import { FIELD, HOME, RESIDENTIAL, ROAD, ROAD_PLAN, ZONE_CELLS, zoneIndex } from '../src/zones';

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
    // Plots for homes likewise, till the home stands.
    expect(drawn(col, row, own(RESIDENTIAL)).rocks).toBe(lying);
    expect(drawn(col, row, own(HOME)).rocks).toBe(0);
    expect(drawn(col, row, own(FIELD)).rocks).toBe(0);
  });

  it('and past it, going one by one as they are mined', () => {
    const out = (v: number): ForestHall[] => [{ key: 'home', col: col - 40, row, zones: null, felled: null, ways: wayOn(col, row, v) }];
    expect(drawn(col, row, out(wayPlanned(lying))).rocks).toBe(lying);
    expect(drawn(col, row, out(wayPlanned(lying - 1))).rocks).toBe(lying - 1);
    expect(drawn(col, row, out(WAY_ROAD)).rocks).toBe(0);
  });
});

describe('pictures of the woods', () => {
  /** Draws the woods round a hall as the graphics chip would, and counts the pictures painted. */
  function woods() {
    const [col, row] = find((grown) => grown >= 2);
    const painted: number[] = [];
    const layer = new TreeLayer(land);
    const inner = layer as unknown as { paint: (...args: unknown[]) => unknown; visit: () => void; show: () => void; sumOf: (...args: unknown[]) => number };
    inner.show = () => {};
    inner.paint = (_key, scale, wtx, ty, deps, halls) => {
      const n = 256 / (scale as number);
      painted.push(((col - (wtx as number) * n) >= 0 && (col - (wtx as number) * n) < n && (row - (ty as number) * n) >= 0 && (row - (ty as number) * n) < n) ? 1 : 0);
      return { canvas: null, deps, sum: inner.sumOf((wtx as number) * n, (ty as number) * n, n, deps, halls), used: 0 };
    };
    const camera = { x: col, y: row } as Parameters<TreeLayer['draw']>[1];
    const ctx = { save() {}, restore() {} } as unknown as CanvasRenderingContext2D;
    let frame = 0;
    const draw = (halls: ForestHall[]) => {
      painted.length = 0;
      layer.draw(ctx, camera, 900, 600, 30, 1, halls, (c) => c, (r) => r, ++frame, performance.now() + 1000);
      return [...painted];
    };
    return { col, row, draw };
  }

  it('are painted again only where something changed', () => {
    const { col, row, draw } = woods();
    const hall: ForestHall = { key: 'home', col: col - 5, row, zones: new Uint8Array(ZONE_CELLS), felled: new Uint8Array(ZONE_CELLS) };
    expect(draw([hall]).length).toBeGreaterThan(4);
    expect(draw([hall])).toEqual([]);
    // The same again in new lists, as the database sends them.
    expect(draw([{ ...hall, zones: hall.zones!.slice(), felled: hall.felled!.slice() }])).toEqual([]);
    // One tree felled: the picture it stood in, and those by its edge if it stood there.
    const i = zoneIndex(hall, col, row);
    const felled = hall.felled!.slice();
    felled[i] = 1;
    const again = draw([{ ...hall, felled }]);
    expect(again).toContain(1);
    expect(again.length).toBeLessThanOrEqual(4);
    // Road laid there; boulders mined and saplings taken.
    const zones = hall.zones!.slice();
    zones[i] = ROAD;
    expect(draw([{ ...hall, felled, zones }])).toContain(1);
    expect(draw([{ ...hall, felled, zones, mined: felled }])).toContain(1);
    expect(draw([{ ...hall, felled, zones, mined: felled, cut: felled }])).toContain(1);
    const grove = { wood: felled, growth: new Float32Array(ZONE_CELLS) };
    expect(draw([{ ...hall, felled, zones, mined: felled, cut: felled, grove }])).toContain(1);
    // The country gone.
    expect(draw([]).length).toBeGreaterThan(0);
  });

  it('stay as they are when another country comes to be the nearest', () => {
    const { col, row, draw } = woods();
    const felled = new Uint8Array(ZONE_CELLS).fill(1);
    const a: ForestHall = { key: 'a', col: col - 17, row, zones: null, felled };
    const b: ForestHall = { key: 'b', col: col + 17, row, zones: null, felled };
    expect(draw([a, b]).length).toBeGreaterThan(4);
    expect(draw([b, a])).toEqual([]);
  });

  it('come out of the list for the worker as they went in', () => {
    const calls = (to: (sink: ForestSink) => void) => {
      const out: unknown[] = [];
      const near = (v: number) => Math.fround(v);
      to({
        add: (t, x, y, r, cut = 0) => out.push(['tree', t.kind, t.shade, near(t.turn), near(x), near(y), near(r), cut]),
        wheat: (...args) => out.push(['wheat', ...args.map(near)]),
        potato: (...args) => out.push(['potato', ...args.map(near)]),
        rock: (rock, x, y, r, sandy) => out.push(['rock', near(rock.turn), rock.corners.map(near), near(x), near(y), near(r), sandy]),
      });
      return out;
    };
    const all = (sink: ForestSink) => {
      const layer = new TreeLayer(land);
      const [col, row] = find((_, __, rocks) => rocks > 0);
      layer.list(col - 20, row - 20, 40, layer.square(col - 20, row - 20, 40, [])!, [], sink);
      sink.potato(1, 2, 3, 4);
    };
    const list = new TreeList();
    all(list);
    const was = calls(all);
    expect(new Set(was.map((c) => (c as unknown[])[0]))).toEqual(new Set(['tree', 'wheat', 'potato', 'rock']));
    expect(calls((sink) => paintList(new Float32Array(list.list), sink))).toEqual(was);
  });
});
