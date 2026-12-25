import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Camera } from '../src/camera';
import { GRID_COLS } from '../src/config';
import { faint, type Gpu, packed, packedCss } from '../src/gpu';
import { nearCol, squareOf, TOWN_TILE, TownTiles } from '../src/town-tiles';

// What the graphics chip is given: colours, and the pictures of the towns.

describe('colours for the chip', () => {
  it('are one number, red lowest', () => {
    expect(packed(1, 2, 3)).toBe(0xff030201);
    expect(packedCss('#010203')).toBe(0xff030201);
    expect(packedCss('rgba(1, 2, 3, 0.2)')).toBe(0x33030201);
  });

  it('get fainter in their alpha alone', () => {
    expect(faint(0xff030201, 0.2)).toBe(0x33030201);
    expect(faint(0x33030201, 1)).toBe(0x33030201);
  });
});

describe('pictures of the towns', () => {
  afterEach(() => vi.unstubAllGlobals());

  const setUp = () => {
    // What was last drawn on the easel, and what each picture put on the chip held: clearing alone does not change it there (see wipe).
    let last = '';
    const put: string[] = [];
    const ctx = {
      save() {},
      restore() {},
      setTransform() {},
      clearRect() {},
      fillRect: () => void (last = ctx.globalCompositeOperation === 'destination-out' ? 'nothing' : 'something'),
      globalCompositeOperation: 'source-over',
      canvas: {},
    };
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
    const drawn: number[][] = [];
    const gpu = {
      texture: () => ({}),
      put: () => put.push(last),
      free() {},
      image: (_: unknown, ...at: number[]) => drawn.push(at),
    } as unknown as Gpu;
    const painted: string[] = [];
    let state = 0;
    /** Work on one cell. */
    let work = 0;
    const towns = new TownTiles(gpu, {
      // One town, on the cells round (10, 10), with floor alone.
      deps: (layer, _zoom, col0, row0, col1, row1) => (layer === 'floor' && col0 <= 10 && col1 > 10 && row0 <= 10 && row1 > 10 ? [state] : null),
      work: (_layer, col0, row0, col1, row1) => (col0 <= 10 && col1 > 10 && row0 <= 10 && row1 > 10 ? work : 0),
      paint: (_ctx, layer, zoom, x, y, side) => painted.push(`${layer} ${zoom} ${x / TOWN_TILE} ${y / TOWN_TILE}${side < TOWN_TILE ? ` ${side}` : ''}`),
    });
    const look = (x: number, zoom: number, rests = true) => towns.update({ x, y: 10 } as Camera, 800, 800, zoom, rests, Infinity);
    return { towns, painted, drawn, put, look, change: () => state++, build: () => work++ };
  };

  it('are painted once, and again only when what they show changes', () => {
    const { painted, look, change } = setUp();
    look(10, 16);
    look(12, 16);
    look(9, 16);
    expect(painted).toEqual(['floor 16 0 0']);
    change();
    look(9, 16);
    expect(painted).toHaveLength(2);
  });

  it('are painted again just where work goes on', () => {
    const { painted, look, change, build } = setUp();
    look(10, 16);
    build();
    look(10, 16);
    look(10, 16);
    // The cell 160 pixels from the corner each way, in the second of the four parts.
    expect(painted).toEqual(['floor 16 0 0', 'floor 16 0.25 0.25 128']);
    build();
    change();
    look(10, 16);
    expect(painted[2]).toBe('floor 16 0 0');
  });

  it('are painted whole where the work is spread out', () => {
    const marks = (...at: number[]) => Array.from({ length: 16 }, (_, k) => (at.includes(k) ? 1 : 0));
    expect(squareOf(marks(), marks()).side).toBe(0);
    expect(squareOf(marks(7), marks())).toEqual({ x: 384, y: 128, side: 128 });
    expect(squareOf(marks(15, 14), marks())).toEqual({ x: 256, y: 256, side: 256 });
    expect(squareOf(marks(0, 2), marks())).toEqual({ x: 0, y: 0, side: 512 });
  });

  it('are stretched while the map zooms and painted at its size once it rests', () => {
    const { towns, painted, drawn, look } = setUp();
    look(10, 16);
    look(10, 17, false);
    look(10, 18, false);
    expect(painted).toHaveLength(1);
    towns.draw('floor', (c) => c * 18, (r) => r * 18);
    expect(drawn[0].slice(6)).toEqual([576, 576]);
    look(10, 18);
    expect(painted[1]).toBe('floor 18 0 0');
  });

  it('are wiped by drawing before each is painted, so that an empty one never shows the one before it', () => {
    const { put, look, change } = setUp();
    look(10, 16);
    change();
    look(10, 16);
    expect(put).toEqual(['nothing', 'nothing']);
  });

  it('stand on the copy of the world nearest to the camera', () => {
    expect(nearCol(5, GRID_COLS - 3)).toBe(GRID_COLS + 5);
    expect(nearCol(5, 100)).toBe(5);
  });
});
