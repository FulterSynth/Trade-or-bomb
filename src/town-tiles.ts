import type { Camera } from './camera';
import { GRID_COLS } from './config';
import { EASEL } from './easel';
import { type Gpu, type Tex, wipe } from './gpu';

// The towns as the graphics chip draws them. What stands still in them
// (zones, roads, beds, buildings, borders) is painted with the plain canvas,
// by the same art as ever, into square pictures; those are kept on the chip
// and laid on the map every frame, so that moving it costs next to nothing.
// A picture is painted again only when something in it changed, and while
// work goes on just the part of it where that shows. While the map
// zooms, pictures painted a little before are stretched, and once it rests
// they are painted at just its size, so that it is as sharp as ever.

/** Device pixels along each side of a picture. */
export const TOWN_TILE = 512;
/** Pictures drawn larger or smaller than this are painted anew even while the map still zooms. */
const LARGER = 1.25;
const SMALLER = 1 / 1.6;
/** Pictures kept beyond those on screen, and clear ones kept to paint on. */
const SPARE = 16;
/** Work going on in a town changes a picture a part at a time: parts along each side of it, and device pixels along each side of one. */
const PARTS = 4;
const PART = TOWN_TILE / PARTS;

/** The layers of a town, one over the other: what lies on the ground; roofs and borders over the things lying about; and town halls. */
export type TownLayer = 'floor' | 'roofs' | 'halls';
export const TOWN_LAYERS: readonly TownLayer[] = ['floor', 'roofs', 'halls'];

/** Who paints the towns (see renderer.ts). */
export interface TownPainter {
  /** All that a layer over these cells is painted from, but for `work`, to tell when it changes; null where nothing of it is. */
  deps(layer: TownLayer, zoom: number, col0: number, row0: number, col1: number, row1: number): unknown[] | null;
  /** What changes there by itself, little by little (beds growing, work under way), as one number. */
  work(layer: TownLayer, col0: number, row0: number, col1: number, row1: number): number;
  /** Paints a layer on a canvas `side` pixels square whose corner is (left, top), in device pixels from the map's own corner at `zoom` of them a cell. */
  paint(ctx: CanvasRenderingContext2D, layer: TownLayer, zoom: number, left: number, top: number, side: number): void;
}

interface Tile {
  /** Null where nothing is. */
  picture: Tex | null;
  deps: unknown[] | null;
  /** The work it was painted from: all over it, and by its parts, row by row. */
  work: number;
  parts: number[];
  used: number;
}

/** Pictures painted at one zoom (device pixels per cell). */
interface Sheet {
  zoom: number;
  tiles: Map<string, Tile>;
  /** Every picture the screen needed was there when last drawn. */
  whole: boolean;
}

interface Seen {
  tx: number;
  ty: number;
  d: number;
}

export class TownTiles {
  private sheet: Sheet | null = null;
  /** The sheet before it, standing in while this one is painted. */
  private last: Sheet | null = null;
  private seen: Seen[] = [];
  private spare: Tex[] = [];
  /** Canvases to paint on, by their side. */
  private readonly easels = new Map<number, CanvasRenderingContext2D>();
  private frame = 0;

  constructor(
    private readonly gpu: Gpu,
    private readonly painter: TownPainter,
  ) {}

  /** Paints every picture again (the letters they are written in have loaded, say). */
  repaint(): void {
    for (const tile of this.sheet?.tiles.values() ?? []) tile.deps = [NaN];
  }

  /**
   * Before drawing: paints what is missing or changed, nearest the middle of
   * the screen first, until `until` (performance.now()), at least one picture.
   * `rests`: the map does not zoom now. True when some are still to be painted.
   */
  update(camera: Camera, width: number, height: number, zoom: number, rests: boolean, until: number): boolean {
    this.frame++;
    let { sheet } = this;
    const stretch = sheet ? zoom / sheet.zoom : 0;
    if (!sheet || (stretch !== 1 && (rests || stretch > LARGER || stretch < SMALLER))) {
      if (sheet) {
        // A sheet half painted is no better a stand-in than the one before it.
        if (sheet.whole || !this.last) {
          this.drop(this.last);
          this.last = sheet;
        } else this.drop(sheet);
      }
      sheet = this.sheet = { zoom, tiles: new Map(), whole: false };
    }
    const z = sheet.zoom;
    const n = TOWN_TILE / z; // cells along each side of a picture
    const halfW = width / 2 / zoom;
    const halfH = height / 2 / zoom;
    const seen: Seen[] = [];
    for (let tx = Math.floor((camera.x - halfW) / n); tx * n < camera.x + halfW; tx++) {
      for (let ty = Math.floor((camera.y - halfH) / n); ty * n < camera.y + halfH; ty++) {
        const dx = (tx + 0.5) * n - camera.x;
        const dy = (ty + 0.5) * n - camera.y;
        seen.push({ tx, ty, d: dx * dx + dy * dy });
      }
    }
    seen.sort((a, b) => a.d - b.d);
    this.seen = seen;
    const todo: { key: string; layer: TownLayer; tx: number; ty: number; deps: unknown[]; work: number; tile: Tile | undefined }[] = [];
    for (const { tx, ty } of seen) {
      for (const layer of TOWN_LAYERS) {
        const key = `${layer}/${tx}/${ty}`;
        const tile = sheet.tiles.get(key);
        if (tile) tile.used = this.frame;
        const deps = this.painter.deps(layer, z, tx * n, ty * n, (tx + 1) * n, (ty + 1) * n);
        if (deps) {
          const work = this.painter.work(layer, tx * n, ty * n, (tx + 1) * n, (ty + 1) * n);
          if (!tile || tile.work !== work || !same(tile.deps, deps)) todo.push({ key, layer, tx, ty, deps, work, tile });
        } else if (!tile || tile.picture) {
          if (tile?.picture) this.give(tile.picture);
          sheet.tiles.set(key, { picture: null, deps: null, work: 0, parts: [], used: this.frame });
        }
      }
    }
    // Those not there at all before those only out of date.
    todo.sort((a, b) => Number(a.tile !== undefined) - Number(b.tile !== undefined));
    let done = 0;
    for (const { key, layer, tx, ty, deps, work, tile } of todo) {
      if (done && performance.now() > until) break;
      done++;
      const parts = this.partsOf(layer, tx, ty, n);
      const picture = tile?.picture ?? this.spare.pop() ?? this.gpu.texture(TOWN_TILE, TOWN_TILE);
      // Only work went on: just the square it shows in is painted again.
      const { x, y, side } = tile?.picture && same(tile.deps, deps) ? squareOf(parts, tile.parts) : { x: 0, y: 0, side: TOWN_TILE };
      if (side) {
        const ctx = this.easelOf(side);
        ctx.save();
        wipe(ctx, side, side);
        this.painter.paint(ctx, layer, z, tx * TOWN_TILE + x, ty * TOWN_TILE + y, side);
        ctx.restore();
        this.gpu.put(picture, ctx.canvas, x, y, side, side);
      }
      sheet.tiles.set(key, { picture, deps, work, parts, used: this.frame });
    }
    sheet.whole = todo.slice(done).every((t) => t.tile !== undefined);
    if (sheet.whole) {
      this.drop(this.last);
      this.last = null;
    }
    this.evict(sheet);
    return done < todo.length;
  }

  /** The work in each part of a picture (n cells wide), row by row. */
  private partsOf(layer: TownLayer, tx: number, ty: number, n: number): number[] {
    const m = n / PARTS;
    return Array.from({ length: PARTS * PARTS }, (_, k) => {
      const col = tx * n + (k % PARTS) * m;
      const row = ty * n + Math.floor(k / PARTS) * m;
      return this.painter.work(layer, col, row, col + m, row + m);
    });
  }

  private easelOf(side: number): CanvasRenderingContext2D {
    let ctx = this.easels.get(side);
    if (!ctx) this.easels.set(side, (ctx = easel(side)));
    return ctx;
  }

  /**
   * Lays a layer on the map: X and Y say where a cell's corner is on screen.
   * With `only`, just the part of it within those cells: from the west and
   * north edge to the east and south one, to the nearest pixel of the pictures.
   */
  draw(layer: TownLayer, X: (col: number) => number, Y: (row: number) => number, only?: readonly [number, number, number, number]): void {
    const { sheet, last } = this;
    if (!sheet) return;
    const n = TOWN_TILE / sheet.zoom;
    const [west, north, east, south] = only ? only.map((v) => Math.round(v * sheet.zoom) / sheet.zoom) : [-Infinity, -Infinity, Infinity, Infinity];
    for (const { tx, ty } of this.seen) {
      const [c0, r0, c1, r1] = [Math.max(tx * n, west), Math.max(ty * n, north), Math.min((tx + 1) * n, east), Math.min((ty + 1) * n, south)];
      if (c0 >= c1 || r0 >= r1) continue;
      const tile = sheet.tiles.get(`${layer}/${tx}/${ty}`);
      if (tile) {
        if (tile.picture) this.lay(tile.picture, n, tx, ty, c0, r0, c1, r1, X, Y);
        continue;
      }
      if (!last) continue;
      // Not painted yet: the parts of the pictures of the sheet before it that were there.
      const m = TOWN_TILE / last.zoom;
      for (let lx = Math.floor(c0 / m); lx * m < c1; lx++) {
        for (let ly = Math.floor(r0 / m); ly * m < r1; ly++) {
          const picture = last.tiles.get(`${layer}/${lx}/${ly}`)?.picture;
          if (picture) this.lay(picture, m, lx, ly, Math.max(c0, lx * m), Math.max(r0, ly * m), Math.min(c1, (lx + 1) * m), Math.min(r1, (ly + 1) * m), X, Y);
        }
      }
    }
  }

  /** Lays the part of a picture (n cells wide, the tx-th and ty-th of its sheet) between two cells' corners. */
  private lay(picture: Tex, n: number, tx: number, ty: number, col0: number, row0: number, col1: number, row1: number, X: (col: number) => number, Y: (row: number) => number): void {
    // Whole device pixels at both edges, so neighbouring pictures meet without seams.
    const x0 = Math.round(X(col0));
    const y0 = Math.round(Y(row0));
    const x1 = Math.round(X(col1));
    const y1 = Math.round(Y(row1));
    if (x1 <= x0 || y1 <= y0) return;
    const k = TOWN_TILE / n;
    this.gpu.image(picture, (col0 - tx * n) * k, (row0 - ty * n) * k, (col1 - col0) * k, (row1 - row0) * k, (x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0);
  }

  private give(picture: Tex): void {
    if (this.spare.length < SPARE) this.spare.push(picture);
    else this.gpu.free(picture);
  }

  private drop(sheet: Sheet | null): void {
    if (!sheet) return;
    for (const { picture } of sheet.tiles.values()) if (picture) this.give(picture);
  }

  /** Lets go of the pictures off screen, all but the last few looked at. */
  private evict(sheet: Sheet): void {
    const off = [...sheet.tiles].filter(([, t]) => t.used < this.frame);
    if (off.length <= SPARE) return;
    off.sort((a, b) => a[1].used - b[1].used);
    for (const [key, { picture }] of off.slice(0, off.length - SPARE)) {
      sheet.tiles.delete(key);
      if (picture) this.give(picture);
    }
  }
}

/** The square of a picture (one, two or all of its parts wide, in device pixels) with all the parts that changed; `side` 0 with none. */
export function squareOf(now: readonly number[], before: readonly number[]): { x: number; y: number; side: number } {
  let [x0, y0, x1, y1] = [PARTS, PARTS, -1, -1];
  now.forEach((v, k) => {
    if (v === before[k]) return;
    const [x, y] = [k % PARTS, Math.floor(k / PARTS)];
    [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
  });
  if (x1 < 0) return { x: 0, y: 0, side: 0 };
  const wide = Math.max(x1 - x0, y1 - y0) + 1;
  if (wide > 2) return { x: 0, y: 0, side: TOWN_TILE };
  return { x: Math.min(x0, PARTS - wide) * PART, y: Math.min(y0, PARTS - wide) * PART, side: wide * PART };
}

function easel(side: number): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = side;
  const ctx = canvas.getContext('2d', EASEL);
  if (!ctx) throw new Error('Canvas 2D is not available');
  return ctx;
}

function same(a: unknown[] | null, b: unknown[]): boolean {
  if (!a || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/** Columns run on round the world: the copy of `col` nearest to `mid`. */
export const nearCol = (col: number, mid: number): number => col - GRID_COLS * Math.round((col - mid) / GRID_COLS);
