import type { Camera } from './camera';
import {
  COARSE_STEP,
  CODES,
  GRID_COLS,
  GRID_ROWS,
  HALL_SIZE,
  HEIGHT_LEVELS,
  MID_STEP,
  TERRITORY_FILL,
  TERRITORY_R2,
  TERRITORY_RADIUS,
} from './config';
import type { Cell } from './grid';
import { HALLS_MIN_ZOOM, type HallDraw } from './halls';
import { LandMask } from './land';
import { type MapPainter, type Palette, type Rgb, type Scene, hallsInView } from './renderer';
import { SNOW_SHARE } from './shaders';
import { wrapDx } from './territory';
import { tilesInView } from './view-tiles';

// The simple map for browsers without WebGL 2 (old or weak phones): a flat,
// top-down picture drawn with the plain 2D canvas. The land is cut into small
// pictures of 64 × 64 samples, each sample one cell or, zoomed out, one cell
// out of a block of cells; pictures are kept and reused while the map moves.
// Countries, town halls and selection are drawn on top every frame.

/** Samples along each side of one picture of the land. */
const PIECE = 64;
/** Pictures kept at once (about 16 KB each). */
const MAX_PIECES = 600;
/** Time per frame for painting pictures; the rest wait for the next frame and show a coarser one meanwhile. */
const BUDGET_MS = 6;
/** The coarsest sampling: one sample per this many cells along each side. */
const MAX_STEP = 512;
const SNOW: Rgb = [0.97, 0.98, 1.0];
const HALF = (HALL_SIZE - 1) / 2;
const RADIUS = Math.floor(Math.sqrt(TERRITORY_R2));
/** Cells either side of a territory's middle column, for each row from the hall's row - RADIUS down. */
const SPANS = Array.from({ length: 2 * RADIUS + 1 }, (_, i) => Math.floor(Math.sqrt(TERRITORY_R2 - (i - RADIUS) ** 2)));

interface Piece {
  canvas: HTMLCanvasElement;
  step: number;
  /** Position in the grid of pictures at this step (columns wrap around the world). */
  tx: number;
  ty: number;
  /** Samples it holds across and down (the last pictures of a row or column are smaller). */
  w: number;
  h: number;
  /** Land changed under it since it was painted: repaint it soon, show it meanwhile. */
  stale: boolean;
  used: number;
}

const css = ([r, g, b]: Rgb, a = 1) => `rgba(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)}, ${a})`;
const smoothstep = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export class FlatRenderer implements MapPainter {
  onRedraw: () => void = () => {};
  private readonly ctx: CanvasRenderingContext2D;
  private readonly pieces = new Map<string, Piece>();
  private readonly spare: HTMLCanvasElement[] = [];
  private readonly image = new ImageData(PIECE, PIECE);
  private readonly pixels = new Uint32Array(this.image.data.buffer);
  private readonly row = new Uint8Array(PIECE);
  private readonly colors = new Uint32Array(256);
  private colorsKey = '';
  private frame = 0;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly land: LandMask,
  ) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D is not available');
    this.ctx = ctx;
    land.trackChanges();
  }

  init(): void {}

  resize(cssWidth: number, cssHeight: number, pixelRatio: number): void {
    const width = Math.max(1, Math.round(cssWidth * pixelRatio));
    const height = Math.max(1, Math.round(cssHeight * pixelRatio));
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
  }

  render(camera: Camera, hover: Cell | null, selected: Cell | null, palette: Palette, scene: Scene): void {
    const { ctx, canvas } = this;
    const scale = canvas.width / camera.width; // device pixels per CSS pixel
    const zoom = camera.zoom * scale; // device pixels per cell
    this.frame++;
    this.land.want(tilesInView(camera, scale));
    this.updateColors(palette);
    this.markStale();

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = css(palette.space);
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Screen position (device pixels) of a world point; columns are taken
    // relative to the camera, so the copy across the date line nearest to it.
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    const X = (col: number) => cx + (col - camera.x) * zoom;
    const Y = (row: number) => cy + (row - camera.y) * zoom;
    const near = (col: number) => X(camera.x + wrapDx(col - camera.x));

    // The land, clipped to the map between the poles.
    ctx.save();
    const top = Math.max(0, Y(0));
    ctx.beginPath();
    ctx.rect(0, top, canvas.width, Math.min(canvas.height, Y(GRID_ROWS)) - top);
    ctx.clip();
    this.drawLand(camera, zoom, X, Y);
    ctx.restore();

    this.drawGrid(camera, zoom, scale, X, Y);
    const halls = hallsInView(camera, scene.halls, TERRITORY_RADIUS + 1);
    const border = Math.min(12 * scale, Math.max(4 * scale, 0.4 * zoom));
    // Zoomed far out the overlay marks countries with dots instead.
    if (TERRITORY_RADIUS * camera.zoom >= 4) {
      for (const hall of halls) {
        this.drawTerritory(near(hall.col), Y(hall.row), zoom, border, hall.color, hall.inner, TERRITORY_FILL);
      }
    }
    const preview = scene.preview;
    if (preview) {
      const taken = !preview.valid;
      const outer: Rgb = taken ? [0.88, 0.22, 0.24] : preview.color;
      const inner: Rgb = taken ? [1, 0.62, 0.62] : preview.inner;
      const x = near(preview.col);
      const y = Y(preview.row);
      this.drawTerritory(x, y, zoom, border, outer, inner, 2 * TERRITORY_FILL);
      ctx.fillStyle = css(outer, 0.5);
      ctx.fillRect(x - HALF * zoom, y - HALF * zoom, HALL_SIZE * zoom, HALL_SIZE * zoom);
    }
    if (selected) {
      ctx.fillStyle = css(palette.selected, 0.35);
      ctx.fillRect(near(selected.col), Y(selected.row), zoom, zoom);
    }
    if (camera.zoom >= HALLS_MIN_ZOOM) {
      for (const hall of halls) this.drawHall(near(hall.col), Y(hall.row), zoom, hall, 1);
      if (preview?.valid) this.drawHall(near(preview.col), Y(preview.row), zoom, preview, 0.6);
    }
    if (hover) this.outline(near(hover.col), Y(hover.row), zoom, scale, 2, css(palette.hover, 0.85));
    if (selected) this.outline(near(selected.col), Y(selected.row), zoom, scale, 3, css(palette.selected));
  }

  /** Byte to colour (as one 32-bit RGBA pixel), the same colours as the 3D map uses. */
  private updateColors(palette: Palette): void {
    const key = [palette.sea, palette.grass, palette.desert, palette.tundra].join();
    if (key === this.colorsKey) return;
    this.colorsKey = key;
    for (const piece of this.pieces.values()) piece.stale = true;
    const snowLevel = SNOW_SHARE * HEIGHT_LEVELS;
    for (let b = 0; b < 256; b++) {
      const code = b % CODES;
      const biome = code > 3 ? code - 3 : code;
      let c = biome === 1 ? palette.grass : biome === 2 ? palette.desert : biome === 3 ? palette.tundra : palette.sea;
      if (code > 3) {
        c = c.map((v) => v * 0.874) as Rgb; // mountains a shade darker
        if (biome !== 2 && Math.floor(b / CODES) > snowLevel) c = SNOW; // snowy summits
      }
      const [r, g, bl] = c.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255));
      this.colors[b] = ((255 << 24) | (bl << 16) | (g << 8) | r) >>> 0;
    }
  }

  /** Marks pictures that show land whose tiles arrived or were dropped. */
  private markStale(): void {
    for (const id of this.land.takeChanged()) {
      const area = LandMask.tileArea(id);
      for (const piece of this.pieces.values()) {
        // Pictures sampled coarser than a level's cells never read it.
        if (piece.step >= (area.mid ? COARSE_STEP : MID_STEP)) continue;
        const span = PIECE * piece.step;
        const col = piece.tx * span;
        const row = piece.ty * span;
        if (col < area.col + area.size && col + span > area.col && row < area.row + area.size && row + span > area.row) {
          piece.stale = true;
        }
      }
    }
  }

  /** Draws the pictures of the land that cover the screen, painting missing ones within the frame budget. */
  private drawLand(camera: Camera, zoom: number, X: (c: number) => number, Y: (r: number) => number): void {
    // One sample per (at least) one device pixel, in powers of two so pictures can be reused while zooming.
    let step = 1;
    while (step < MAX_STEP && step * zoom < 1) step *= 2;
    const across = GRID_COLS / step; // samples around the world
    const down = Math.ceil(GRID_ROWS / step);
    const piecesDown = Math.ceil(down / PIECE);
    const halfW = this.canvas.width / 2 / zoom;
    const halfH = this.canvas.height / 2 / zoom;
    const s0 = Math.floor((camera.x - halfW) / step);
    const s1 = Math.floor((camera.x + halfW) / step);
    const ty0 = Math.max(0, Math.floor((camera.y - halfH) / step / PIECE));
    const ty1 = Math.min(piecesDown - 1, Math.floor((camera.y + halfH) / step / PIECE));

    // Pictures to draw, nearest the middle of the screen first.
    const todo: { tx: number; ty: number; start: number; d: number }[] = [];
    for (let k = Math.floor(s0 / across); k <= Math.floor(s1 / across); k++) {
      const lo = Math.max(0, s0 - k * across);
      const hi = Math.min(across - 1, s1 - k * across);
      for (let tx = Math.floor(lo / PIECE); tx <= Math.floor(hi / PIECE); tx++) {
        const start = k * across + tx * PIECE; // first sample, counted from the world copy at 0
        for (let ty = ty0; ty <= ty1; ty++) {
          const dx = (start + PIECE / 2) * step - camera.x;
          const dy = (ty + 0.5) * PIECE * step - camera.y;
          todo.push({ tx, ty, start, d: dx * dx + dy * dy });
        }
      }
    }
    todo.sort((a, b) => a.d - b.d);

    const until = performance.now() + BUDGET_MS;
    let waiting = false;
    for (const { tx, ty, start } of todo) {
      let piece = this.pieces.get(`${step}/${tx}/${ty}`);
      if (!piece || piece.stale) {
        if (performance.now() < until) {
          piece = this.paint(step, tx, ty, Math.min(PIECE, across - tx * PIECE), Math.min(PIECE, down - ty * PIECE), piece);
        } else {
          // Out of time this frame: an out-of-date picture, or a coarser one, stands in until the next.
          waiting = true;
          if (!piece && this.fallback(step, tx, ty, start, X, Y)) continue;
          piece ??= this.paint(step, tx, ty, Math.min(PIECE, across - tx * PIECE), Math.min(PIECE, down - ty * PIECE));
        }
      }
      piece.used = this.frame;
      this.blit(piece, piece.w, piece.h, 0, 0, start * step, ty * PIECE * step, step, X, Y);
    }
    this.evict();
    if (waiting) this.onRedraw();
  }

  /** Draws a coarser picture's part in place of a missing one; false if there is none yet. */
  private fallback(step: number, tx: number, ty: number, start: number, X: (c: number) => number, Y: (r: number) => number): boolean {
    for (let k = 1, s = step * 2; k <= 3 && s <= MAX_STEP; k++, s *= 2) {
      const f = 1 << k; // samples of this level per sample of the coarser one, along each side
      const piece = this.pieces.get(`${s}/${Math.floor(tx / f)}/${Math.floor(ty / f)}`);
      if (!piece) continue;
      const sub = PIECE / f;
      const ox = (tx % f) * sub;
      const oy = (ty % f) * sub;
      const w = Math.min(sub, piece.w - ox);
      const h = Math.min(sub, piece.h - oy);
      if (w <= 0 || h <= 0) return false;
      piece.used = this.frame;
      this.blit(piece, w, h, ox, oy, start * step, ty * PIECE * step, s, X, Y);
      return true;
    }
    return false;
  }

  /** Draws w × h samples of a picture from (ox, oy), the first landing on the cell (col, row); a sample is `step` cells. */
  private blit(piece: Piece, w: number, h: number, ox: number, oy: number, col: number, row: number, step: number, X: (c: number) => number, Y: (r: number) => number): void {
    // Whole device pixels at both edges, so neighbouring pictures meet without seams.
    const x0 = Math.round(X(col));
    const y0 = Math.round(Y(row));
    const x1 = Math.round(X(col + w * step));
    const y1 = Math.round(Y(row + h * step));
    if (x1 <= 0 || y1 <= 0 || x0 >= this.canvas.width || y0 >= this.canvas.height) return;
    this.ctx.drawImage(piece.canvas, ox, oy, w, h, x0, y0, x1 - x0, y1 - y0);
  }

  /** Paints one picture of the land: w × h samples, each the cell `step` apart (or the cell itself at step 1). */
  private paint(step: number, tx: number, ty: number, w: number, h: number, piece?: Piece): Piece {
    const { pixels, colors, land } = this;
    const col0 = tx * PIECE * step;
    const row0 = ty * PIECE * step;
    if (step === 1) {
      for (let r = 0; r < h; r++) {
        land.readRow(row0 + r, col0, w, this.row);
        const at = r * PIECE;
        for (let k = 0; k < w; k++) pixels[at + k] = colors[this.row[k]];
      }
    } else {
      const half = step >> 1;
      for (let r = 0; r < h; r++) {
        const row = Math.min(GRID_ROWS - 1, row0 + r * step + half);
        const at = r * PIECE;
        for (let k = 0; k < w; k++) pixels[at + k] = colors[land.sampleByte(col0 + k * step + half, row, step)];
      }
    }
    if (!piece) {
      const canvas = this.spare.pop() ?? document.createElement('canvas');
      canvas.width = PIECE;
      canvas.height = PIECE;
      piece = { canvas, step, tx, ty, w, h, stale: false, used: this.frame };
      this.pieces.set(`${step}/${tx}/${ty}`, piece);
    }
    piece.canvas.getContext('2d')!.putImageData(this.image, 0, 0);
    piece.stale = false;
    return piece;
  }

  /** Drops the pictures not drawn for the longest, beyond MAX_PIECES. */
  private evict(): void {
    if (this.pieces.size <= MAX_PIECES) return;
    const old = [...this.pieces].filter(([, p]) => p.used < this.frame).sort((a, b) => a[1].used - b[1].used);
    for (const [key, piece] of old.slice(0, this.pieces.size - MAX_PIECES)) {
      this.pieces.delete(key);
      if (this.spare.length < 64) this.spare.push(piece.canvas);
    }
  }

  /** Close up: thin darker lines along the edges of land cells, as on the 3D map. */
  private drawGrid(camera: Camera, zoom: number, scale: number, X: (c: number) => number, Y: (r: number) => number): void {
    const alpha = smoothstep(4 * scale, 10 * scale, zoom);
    if (alpha <= 0) return;
    const halfW = this.canvas.width / 2 / zoom;
    const halfH = this.canvas.height / 2 / zoom;
    const c0 = Math.floor(camera.x - halfW);
    const r0 = Math.max(0, Math.floor(camera.y - halfH));
    const r1 = Math.min(GRID_ROWS - 1, Math.floor(camera.y + halfH));
    const count = Math.floor(camera.x + halfW) - c0 + 1;
    const rows = r1 - r0 + 1;
    if (rows <= 0) return;
    // Which cells on screen are land.
    const land = new Uint8Array(rows * count);
    const bytes = new Uint8Array(count);
    for (let r = 0; r < rows; r++) {
      this.land.readRow(r0 + r, c0, count, bytes);
      for (let k = 0; k < count; k++) land[r * count + k] = bytes[k] % CODES === 0 ? 0 : 1;
    }
    const at = (r: number, k: number) => (r >= 0 && r < rows && k >= 0 && k < count ? land[r * count + k] : 0);
    // Each line runs as far as it can along cell edges that touch land, so a
    // screen full of land takes one line per row and per column.
    const path = new Path2D();
    for (let r = 0; r <= rows; r++) {
      const y = Y(r0 + r);
      for (let k = 0, from = -1; k <= count; k++) {
        const on = k < count && (at(r - 1, k) || at(r, k));
        if (on && from < 0) from = k;
        else if (!on && from >= 0) {
          path.moveTo(X(c0 + from), y);
          path.lineTo(X(c0 + k), y);
          from = -1;
        }
      }
    }
    for (let k = 0; k <= count; k++) {
      const x = X(c0 + k);
      for (let r = 0, from = -1; r <= rows; r++) {
        const on = r < rows && (at(r, k - 1) || at(r, k));
        if (on && from < 0) from = r;
        else if (!on && from >= 0) {
          path.moveTo(x, Y(r0 + from));
          path.lineTo(x, Y(r0 + r));
          from = -1;
        }
      }
    }
    this.ctx.lineWidth = scale;
    this.ctx.strokeStyle = `rgba(0, 0, 0, ${0.14 * alpha})`;
    this.ctx.stroke(path);
  }

  /**
   * A territory around the hall whose centre cell's corner is at (x, y): a
   * faint wash of the inner colour, and the border in two stripes inside its
   * edge, the outer colour along the edge and the inner one within it.
   */
  private drawTerritory(x: number, y: number, zoom: number, width: number, outer: Rgb, inner: Rgb, fill: number): void {
    const { ctx } = this;
    const area = new Path2D();
    for (let i = 0; i < SPANS.length; i++) {
      const span = SPANS[i];
      const top = Math.round(y + (i - RADIUS) * zoom);
      const bottom = Math.round(y + (i - RADIUS + 1) * zoom);
      const left = Math.round(x - span * zoom);
      area.rect(left, top, Math.round(x + (span + 1) * zoom) - left, bottom - top);
    }
    ctx.fillStyle = css(inner, fill);
    ctx.fill(area);
    // Inner stripe first, then the outer one over it: a point near any edge takes the outer colour.
    const stripes = (from: number, to: number) => {
      const a = Math.min(from, zoom);
      const b = Math.min(to, zoom);
      if (b <= a) return;
      const path = new Path2D();
      for (let i = 0; i < SPANS.length; i++) {
        const span = SPANS[i];
        const above = i > 0 ? SPANS[i - 1] : -1;
        const below = i + 1 < SPANS.length ? SPANS[i + 1] : -1;
        const top = y + (i - RADIUS) * zoom;
        const left = x - span * zoom;
        const right = x + (span + 1) * zoom;
        // West and east edges of the row.
        path.rect(left + a, top, b - a, zoom);
        path.rect(right - b, top, b - a, zoom);
        // North edges where the row above is narrower, south edges where the row below is.
        for (const [next, edge, dir] of [
          [above, top, 1],
          [below, top + zoom, -1],
        ] as const) {
          if (next >= span) continue;
          const y0 = dir > 0 ? edge + a : edge - b;
          if (next < 0) {
            path.rect(left, y0, right - left, b - a);
          } else {
            path.rect(left, y0, (span - next) * zoom, b - a);
            path.rect(x + (next + 1) * zoom, y0, (span - next) * zoom, b - a);
          }
        }
      }
      return path;
    };
    const innerPath = stripes(width / 2, width);
    if (innerPath) {
      ctx.fillStyle = css(inner);
      ctx.fill(innerPath);
    }
    const outerPath = stripes(0, width / 2);
    if (outerPath) {
      ctx.fillStyle = css(outer);
      ctx.fill(outerPath);
    }
  }

  /** A town hall seen from above, on its 3 × 3 cells: stone base, roof in the country's colour, the tower and the flag. */
  private drawHall(x: number, y: number, zoom: number, hall: HallDraw, alpha: number): void {
    const { ctx } = this;
    const left = x - HALF * zoom;
    const top = y - HALF * zoom;
    const size = HALL_SIZE * zoom;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgb(199, 191, 176)';
    ctx.fillRect(left, top, size, size);
    ctx.fillStyle = css(hall.color.map((v) => v * 0.88) as Rgb);
    ctx.fillRect(left + 0.12 * size, top + 0.1 * size, 0.76 * size, 0.58 * size);
    ctx.fillStyle = 'rgb(235, 217, 186)';
    ctx.fillRect(x + 0.5 * zoom - 0.16 * size, top + 0.52 * size, 0.32 * size, 0.36 * size);
    if (zoom >= 6) {
      // Flag on the tower: outer colour above, inner below, on a dark pole.
      const fx = x + 0.5 * zoom;
      const fy = top + 0.2 * size;
      ctx.fillStyle = 'rgb(56, 66, 77)';
      ctx.fillRect(fx - 0.02 * size, fy, 0.04 * size, 0.5 * size);
      ctx.fillStyle = css(hall.color);
      ctx.fillRect(fx, fy, 0.22 * size, 0.08 * size);
      ctx.fillStyle = css(hall.inner);
      ctx.fillRect(fx, fy + 0.08 * size, 0.22 * size, 0.08 * size);
    }
    ctx.globalAlpha = 1;
  }

  /** A rounded square around a cell, big enough to see when zoomed out. */
  private outline(x: number, y: number, zoom: number, scale: number, thickness: number, color: string): void {
    const half = Math.max(zoom / 2, 6 * scale) + (thickness * scale) / 2;
    const r = half * 0.4;
    const x0 = x + zoom / 2 - half;
    const y0 = y + zoom / 2 - half;
    const x1 = x0 + 2 * half;
    const y1 = y0 + 2 * half;
    const { ctx } = this;
    ctx.beginPath();
    ctx.moveTo(x0 + r, y0);
    ctx.arcTo(x1, y0, x1, y1, r);
    ctx.arcTo(x1, y1, x0, y1, r);
    ctx.arcTo(x0, y1, x0, y0, r);
    ctx.arcTo(x0, y0, x1, y0, r);
    ctx.closePath();
    ctx.lineWidth = thickness * scale;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
}

