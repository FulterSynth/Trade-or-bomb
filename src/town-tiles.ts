import type { Camera } from './camera';
import { GRID_COLS } from './config';
import { type Gpu, type Tex, wipe } from './gpu';

// The towns as the graphics chip draws them. What stands still in them
// (zones, roads, beds, buildings, borders) is painted with the plain canvas,
// by the same art as ever, into square pictures; those are kept on the chip
// and laid on the map every frame, so that moving it costs next to nothing.
// A picture is painted again only when something in it changed. While the map
// zooms, pictures painted a little before are stretched, and once it rests
// they are painted at just its size, so that it is as sharp as ever.

/** Device pixels along each side of a picture. */
export const TOWN_TILE = 512;
/** Pictures drawn larger or smaller than this are painted anew even while the map still zooms. */
const LARGER = 1.25;
const SMALLER = 1 / 1.6;
/** Pictures kept beyond those on screen, and clear ones kept to paint on. */
const SPARE = 16;

/** The layers of a town, one over the other: what lies on the ground; roofs and borders over the things lying about; and town halls. */
export type TownLayer = 'floor' | 'roofs' | 'halls';
export const TOWN_LAYERS: readonly TownLayer[] = ['floor', 'roofs', 'halls'];

/** Who paints the towns (see renderer.ts). */
export interface TownPainter {
  /** All that a layer over these cells is painted from, to tell when it changes; null where nothing of it is. */
  deps(layer: TownLayer, zoom: number, col0: number, row0: number, col1: number, row1: number): unknown[] | null;
  /** Paints a layer on a canvas TOWN_TILE pixels square whose corner is (left, top), in device pixels from the map's own corner at `zoom` of them a cell. */
  paint(ctx: CanvasRenderingContext2D, layer: TownLayer, zoom: number, left: number, top: number): void;
}

interface Tile {
  /** Null where nothing is. */
  picture: Tex | null;
  deps: unknown[] | null;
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
  private easel: CanvasRenderingContext2D | null = null;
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
    const todo: { key: string; layer: TownLayer; tx: number; ty: number; deps: unknown[]; tile: Tile | undefined }[] = [];
    for (const { tx, ty } of seen) {
      for (const layer of TOWN_LAYERS) {
        const key = `${layer}/${tx}/${ty}`;
        const tile = sheet.tiles.get(key);
        if (tile) tile.used = this.frame;
        const deps = this.painter.deps(layer, z, tx * n, ty * n, (tx + 1) * n, (ty + 1) * n);
        if (deps) {
          if (!tile || !same(tile.deps, deps)) todo.push({ key, layer, tx, ty, deps, tile });
        } else if (!tile || tile.picture) {
          if (tile?.picture) this.give(tile.picture);
          sheet.tiles.set(key, { picture: null, deps: null, used: this.frame });
        }
      }
    }
    // Those not there at all before those only out of date.
    todo.sort((a, b) => Number(a.tile !== undefined) - Number(b.tile !== undefined));
    let done = 0;
    for (const { key, layer, tx, ty, deps, tile } of todo) {
      if (done && performance.now() > until) break;
      done++;
      const picture = tile?.picture ?? this.spare.pop() ?? this.gpu.texture(TOWN_TILE, TOWN_TILE);
      this.easel ??= easel();
      const ctx = this.easel;
      ctx.save();
      wipe(ctx, TOWN_TILE, TOWN_TILE);
      this.painter.paint(ctx, layer, z, tx * TOWN_TILE, ty * TOWN_TILE);
      ctx.restore();
      this.gpu.put(picture, ctx.canvas, 0, 0, TOWN_TILE, TOWN_TILE);
      sheet.tiles.set(key, { picture, deps, used: this.frame });
    }
    sheet.whole = todo.slice(done).every((t) => t.tile !== undefined);
    if (sheet.whole) {
      this.drop(this.last);
      this.last = null;
    }
    this.evict(sheet);
    return done < todo.length;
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

function easel(): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = TOWN_TILE;
  const ctx = canvas.getContext('2d');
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
