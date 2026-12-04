import { cellHash, css, drawHall, drawPeople, drawZone, roundRect, ZONE_STYLE } from './art';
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
import { LandMask } from './land';
import { People } from './people';
import { wrapDx } from './territory';
import { tilesInView } from './view-tiles';
import { type CellRect, ZONE_CELLS, ZONE_SIDE, type ZoneGrid } from './zones';

// The map, drawn flat from straight above on the plain 2D canvas. The land is
// cut into small pictures of 64 × 64 samples, each sample one cell or, zoomed
// out, one cell out of a block of cells; pictures are kept and reused while
// the map moves. Countries, zones, town halls and people go on top every frame.

export type Rgb = [number, number, number];

/** A town hall to draw, with its country's colours and zones. */
export interface HallDraw {
  key: string;
  col: number;
  row: number;
  /** Outer colour: the border's outer side, the hall's roof, the flag's upper half. */
  color: Rgb;
  /** Inner colour: the border's inner side, the faint fill, the dome, the flag's lower half. */
  inner: Rgb;
  zones: ZoneGrid | null;
}

/** What the game puts on the map besides the land itself. */
export interface Scene {
  halls: HallDraw[];
  /** Where the player is about to found a country, and whether the place is free. */
  preview: { col: number; row: number; color: Rgb; inner: Rgb; valid: boolean } | null;
  /** A rectangle of cells being marked as a zone (or cleared of it). */
  selection: (CellRect & { kind: 1 | 2; erase: boolean }) | null;
}

export interface Palette {
  space: Rgb;
  sea: Rgb;
  grass: Rgb;
  desert: Rgb;
  tundra: Rgb;
  hover: Rgb;
  selected: Rgb;
}

/** Below this zoom (CSS pixels per cell) town halls are too small to draw; the overlay marks countries instead. */
export const HALLS_MIN_ZOOM = 1.5;
/** From this zoom (CSS pixels per cell) on, people walk the streets. */
export const PEOPLE_MIN_ZOOM = 2.5;

/** Samples along each side of one picture of the land. */
const PIECE = 64;
/** Pictures kept at once (about 16 KB each). */
const MAX_PIECES = 600;
/** Time per frame for painting pictures; the rest wait for the next frame and show a coarser one meanwhile. */
const BUDGET_MS = 6;
/** The coarsest sampling: one sample per this many cells along each side. */
const MAX_STEP = 512;
/** Mountains above this share of the height levels are white with snow. */
const SNOW_SHARE = 0.55;
const SNOW: Rgb = [0.97, 0.98, 1.0];
const ROCK: Rgb = [0.6, 0.57, 0.52];
const SAND_ROCK: Rgb = [0.74, 0.6, 0.44];
/** Mountain peaks are drawn this many CSS pixels apart or more: one per block of cells that wide. */
const PEAK_SPACING = 26;
/** Peaks show from this zoom (CSS pixels per cell) on. */
const PEAKS_MIN_ZOOM = 0.7;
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

const smoothstep = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * Halls whose territory or building may show on screen, nearest to the camera
 * first. `margin` widens the area the screen covers, in cells.
 */
export function hallsInView<T extends { col: number; row: number }>(camera: Camera, halls: T[], margin: number): T[] {
  const halfW = camera.width / 2 / camera.zoom + margin;
  const halfH = camera.height / 2 / camera.zoom + margin;
  const found: [number, T][] = [];
  for (const hall of halls) {
    const dx = wrapDx(hall.col + 0.5 - camera.x);
    const dy = hall.row + 0.5 - camera.y;
    if (Math.abs(dx) <= halfW && Math.abs(dy) <= halfH) found.push([dx * dx + dy * dy, hall]);
  }
  return found.sort((a, b) => a[0] - b[0]).map(([, hall]) => hall);
}

export class MapRenderer {
  /** Set by the owner: asks for one more frame, for work spread over several frames. */
  onRedraw: () => void = () => {};
  /** The last frame showed people, who keep walking: draw again soon. */
  animating = false;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly pieces = new Map<string, Piece>();
  private readonly spare: HTMLCanvasElement[] = [];
  private readonly image = new ImageData(PIECE, PIECE);
  private readonly pixels = new Uint32Array(this.image.data.buffer);
  private readonly row = new Uint8Array(PIECE);
  private readonly colors = new Uint32Array(256);
  private readonly people = new People();
  private colorsKey = '';
  private frame = 0;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly land: LandMask,
  ) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D is not available');
    this.ctx = ctx;
  }

  resize(cssWidth: number, cssHeight: number, pixelRatio: number): void {
    const width = Math.max(1, Math.round(cssWidth * pixelRatio));
    const height = Math.max(1, Math.round(cssHeight * pixelRatio));
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
  }

  render(camera: Camera, hover: Cell | null, selected: Cell | null, palette: Palette, scene: Scene, now = Date.now()): void {
    const { ctx, canvas } = this;
    const scale = canvas.width / camera.width; // device pixels per CSS pixel
    const zoom = camera.zoom * scale; // device pixels per cell
    this.frame++;
    this.animating = false;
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
    this.drawPeaks(camera, zoom, X, Y);
    const halls = hallsInView(camera, scene.halls, TERRITORY_RADIUS + 1);
    // Thin two-coloured borders: about 3 CSS pixels close up, never under 2 device pixels.
    const border = Math.min(3.5 * scale, Math.max(2, 0.14 * zoom));
    // Zoomed far out the overlay marks countries with dots instead.
    if (TERRITORY_RADIUS * camera.zoom >= 4) {
      for (const hall of halls) this.fillTerritory(near(hall.col), Y(hall.row), zoom, hall.inner, TERRITORY_FILL);
      for (const hall of halls) this.drawZones(hall, zoom, scale, near, Y);
      for (const hall of halls) this.drawBorder(near(hall.col), Y(hall.row), zoom, border, hall.color, hall.inner);
    }
    const preview = scene.preview;
    if (preview) {
      const taken = !preview.valid;
      const outer: Rgb = taken ? [0.88, 0.22, 0.24] : preview.color;
      const inner: Rgb = taken ? [1, 0.62, 0.62] : preview.inner;
      const x = near(preview.col);
      const y = Y(preview.row);
      this.fillTerritory(x, y, zoom, inner, 2 * TERRITORY_FILL);
      this.drawBorder(x, y, zoom, border, outer, inner);
      if (taken || camera.zoom < HALLS_MIN_ZOOM) {
        ctx.fillStyle = css(outer, 0.5);
        ctx.fillRect(x - HALF * zoom, y - HALF * zoom, HALL_SIZE * zoom, HALL_SIZE * zoom);
      }
    }
    if (selected) {
      ctx.fillStyle = css(palette.selected, 0.35);
      ctx.fillRect(near(selected.col), Y(selected.row), zoom, zoom);
    }
    if (camera.zoom >= HALLS_MIN_ZOOM) {
      for (const hall of halls) drawHall(ctx, near(hall.col) - HALF * zoom, Y(hall.row) - HALF * zoom, zoom, hall.color, hall.inner);
      if (preview?.valid) drawHall(ctx, near(preview.col) - HALF * zoom, Y(preview.row) - HALF * zoom, zoom, preview.color, preview.inner, 0.6);
    }
    if (camera.zoom >= PEOPLE_MIN_ZOOM && halls.length) this.drawPeople(halls, zoom, scale, near, Y, now);
    if (scene.selection) this.drawSelection(scene.selection, zoom, scale, near, Y);
    if (hover) this.outline(near(hover.col), Y(hover.row), zoom, scale, 2, css(palette.hover, 0.85));
    if (selected) this.outline(near(selected.col), Y(selected.row), zoom, scale, 3, css(palette.selected));
  }

  /** Byte to colour (as one 32-bit RGBA pixel). */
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
        // Mountains: the biome's colour turned to bare rock.
        const rock = biome === 2 ? SAND_ROCK : ROCK;
        c = c.map((v, i) => v * 0.55 + rock[i] * 0.45) as Rgb;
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

  /**
   * Sharp peaks over mountains, a sunny and a shaded slope each, with snow
   * caps up high: one peak per block of cells, blocks sized so peaks stay
   * about the same size on screen. Higher ground carries more and bigger peaks.
   */
  private drawPeaks(camera: Camera, zoom: number, X: (c: number) => number, Y: (r: number) => number): void {
    const alpha = smoothstep(PEAKS_MIN_ZOOM, PEAKS_MIN_ZOOM * 1.8, camera.zoom);
    if (alpha <= 0) return;
    // Cells per block: a power of two, so blocks only change when the zoom doubles.
    // Never more than one peak per two cells: close up a mountain is a few big peaks, not a pattern.
    let span = 2;
    while (span * camera.zoom < PEAK_SPACING) span *= 2;
    const blockPx = span * zoom;
    const halfW = this.canvas.width / 2 / zoom;
    const halfH = this.canvas.height / 2 / zoom;
    const bx0 = Math.floor((camera.x - halfW) / span) - 1;
    const bx1 = Math.floor((camera.x + halfW) / span) + 1;
    const by0 = Math.max(0, Math.floor((camera.y - halfH) / span) - 1);
    const by1 = Math.min(Math.ceil(GRID_ROWS / span) - 1, Math.floor((camera.y + halfH) / span) + 1);
    const blocksAround = GRID_COLS / span;
    const snowCap = 0.36 * HEIGHT_LEVELS;
    const { ctx } = this;
    ctx.globalAlpha = alpha;
    // One row of blocks at a time, north to south, so nearer (southern) peaks cover the feet of those behind.
    for (let by = by0; by <= by1; by++) {
      // Paths are made only for the colours this row uses.
      const paths: Record<'light' | 'dark' | 'sandLight' | 'sandDark' | 'snow' | 'snowDark', Path2D | null> = {
        light: null, dark: null, sandLight: null, sandDark: null, snow: null, snowDark: null,
      };
      const get = (k: keyof typeof paths) => (paths[k] ??= new Path2D());
      for (let bx = bx0; bx <= bx1; bx++) {
        const wrapped = ((bx % blocksAround) + blocksAround) % blocksAround;
        const h = cellHash(wrapped * 31 + span, by * 131 + span);
        const col = bx * span + Math.floor(span * (0.1 + 0.8 * ((h & 255) / 255)));
        const row = Math.min(GRID_ROWS - 1, by * span + Math.floor(span * (0.1 + 0.8 * (((h >>> 8) & 255) / 255))));
        const b = this.land.sampleByte(((col % GRID_COLS) + GRID_COLS) % GRID_COLS, row, span);
        const code = b % CODES;
        if (code < 4) continue;
        const level = (b / CODES) | 0;
        const t = Math.min(1, level / 18); // 0 in the foothills, 1 on the highest ridges
        // Foothills: peaks here and there; high ground: everywhere.
        if (((h >>> 16) & 127) >= 50 + 64 * t) continue;
        const size = blockPx * (0.5 + 0.5 * t) * (0.9 + ((h >>> 24) & 15) / 75);
        const x = X(col + 0.5);
        const base = Y(row + 0.5) + size * 0.42;
        const top = base - size * 0.9;
        const left = x - size / 2;
        const right = x + size / 2;
        const mid = x + size * 0.1; // the ridge meets the ground right of the middle: more shade than sun
        const sand = code === 5;
        const lit = get(sand ? 'sandLight' : 'light');
        const shaded = get(sand ? 'sandDark' : 'dark');
        lit.moveTo(x, top);
        lit.lineTo(left, base);
        lit.lineTo(mid, base);
        lit.closePath();
        // The whole peak in shade, then its sunny side over it: no seam between the halves.
        shaded.moveTo(x, top);
        shaded.lineTo(left, base);
        shaded.lineTo(right, base);
        shaded.closePath();
        if (sand || level < snowCap) continue;
        // A snow cap with a jagged lower edge, bigger the higher the peak.
        const k = 0.3 + 0.2 * Math.min(1, (level - snowCap) / 8);
        const capY = top + (base - top) * k;
        const capL = x + (left - x) * k;
        const capR = x + (right - x) * k;
        const capM = x + (mid - x) * k;
        const notch = size * 0.06;
        const snow = get('snow');
        snow.moveTo(x, top);
        snow.lineTo(capL, capY);
        snow.lineTo((capL + capM) / 2, capY - notch);
        snow.lineTo(capM, capY + notch * 0.5);
        snow.closePath();
        const snowDark = get('snowDark');
        snowDark.moveTo(x, top);
        snowDark.lineTo(capL, capY);
        snowDark.lineTo((capL + capM) / 2, capY - notch);
        snowDark.lineTo(capM, capY + notch * 0.5);
        snowDark.lineTo((capM + capR) / 2, capY - notch);
        snowDark.lineTo(capR, capY);
        snowDark.closePath();
      }
      for (const [path, color] of [
        [paths.dark, '#7b7368'],
        [paths.light, '#b7b0a4'],
        [paths.sandDark, '#a9845a'],
        [paths.sandLight, '#e0c293'],
        [paths.snowDark, '#d2dce8'],
        [paths.snow, '#ffffff'],
      ] as const) {
        if (!path) continue;
        ctx.fillStyle = color;
        ctx.fill(path);
      }
    }
    ctx.globalAlpha = 1;
  }

  /** Close up: thin darker lines along the edges of land cells, the streets people walk. */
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
    this.ctx.strokeStyle = `rgba(0, 0, 0, ${0.11 * alpha})`;
    this.ctx.stroke(path);
  }

  /** The cells of a territory around the hall whose centre cell's corner is at (x, y), as one path. */
  private territoryPath(x: number, y: number, zoom: number): Path2D {
    const area = new Path2D();
    for (let i = 0; i < SPANS.length; i++) {
      const span = SPANS[i];
      const top = Math.round(y + (i - RADIUS) * zoom);
      const bottom = Math.round(y + (i - RADIUS + 1) * zoom);
      const left = Math.round(x - span * zoom);
      area.rect(left, top, Math.round(x + (span + 1) * zoom) - left, bottom - top);
    }
    return area;
  }

  /** A faint wash of the inner colour over a territory. */
  private fillTerritory(x: number, y: number, zoom: number, inner: Rgb, fill: number): void {
    this.ctx.fillStyle = css(inner, fill);
    this.ctx.fill(this.territoryPath(x, y, zoom));
  }

  /** A territory's border in two stripes inside its edge: the outer colour along the edge, the inner one within it. */
  private drawBorder(x: number, y: number, zoom: number, width: number, outer: Rgb, inner: Rgb): void {
    const { ctx } = this;
    // Inner stripe first, then the outer one over it: a point near any edge takes the outer colour.
    const stripes = (from: number, to: number) => {
      const a = Math.min(from, zoom);
      const b = Math.min(to, zoom);
      if (b <= a) return null;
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

  /** A hall's zones: plots, and buildings on them close up. */
  private drawZones(hall: HallDraw, zoom: number, scale: number, near: (c: number) => number, Y: (r: number) => number): void {
    const grid = hall.zones;
    if (!grid) return;
    const { width, height } = this.canvas;
    const byKind: Record<1 | 2, { x: number; y: number; col: number; row: number }[]> = { 1: [], 2: [] };
    const x0 = near(hall.col);
    const y0 = Y(hall.row);
    for (let i = 0; i < ZONE_CELLS; i++) {
      const kind = grid[i];
      if (kind !== 1 && kind !== 2) continue;
      const dc = (i % ZONE_SIDE) - TERRITORY_RADIUS;
      const dr = Math.floor(i / ZONE_SIDE) - TERRITORY_RADIUS;
      const x = x0 + dc * zoom;
      const y = y0 + dr * zoom;
      if (x + zoom < 0 || y + zoom < 0 || x > width || y > height) continue;
      byKind[kind].push({ x, y, col: hall.col + dc, row: hall.row + dr });
    }
    drawZone(this.ctx, 1, byKind[1], zoom, scale);
    drawZone(this.ctx, 2, byKind[2], zoom, scale);
  }

  /** People on the streets of every country in view. */
  private drawPeople(halls: HallDraw[], zoom: number, scale: number, near: (c: number) => number, Y: (r: number) => number, now: number): void {
    const land = this.land;
    const walkable = (col: number, row: number) => {
      const code = land.byte(col, row) % CODES;
      return code >= 1 && code <= 3;
    };
    const points: { x: number; y: number }[] = [];
    const { width, height } = this.canvas;
    for (const hall of halls) {
      const x0 = near(hall.col);
      const y0 = Y(hall.row);
      // Territory off screen: nobody to show there.
      const reach = (TERRITORY_RADIUS + 1) * zoom;
      if (x0 + reach < 0 || y0 + reach < 0 || x0 - reach > width || y0 - reach > height) continue;
      this.animating = true;
      for (const w of this.people.walkers(hall, hall.zones, walkable, now, land.version)) {
        points.push({ x: x0 + (w.x - hall.col) * zoom, y: y0 + (w.y - hall.row) * zoom });
      }
    }
    // Fade in as they come into view, so they do not pop up.
    this.ctx.globalAlpha = smoothstep(2.5 * scale, 4 * scale, zoom);
    drawPeople(this.ctx, points, Math.min(3.2 * scale, Math.max(1.6 * scale, 0.12 * zoom)));
    this.ctx.globalAlpha = 1;
  }

  /** The rectangle being marked as a zone: a dashed frame in the zone's colour. */
  private drawSelection(sel: NonNullable<Scene['selection']>, zoom: number, scale: number, near: (c: number) => number, Y: (r: number) => number): void {
    const { ctx } = this;
    const a = near(sel.col0);
    const b = a + wrapDx(sel.col1 - sel.col0) * zoom;
    const x = Math.min(a, b);
    const w = Math.abs(b - a) + zoom;
    const y = Y(Math.min(sel.row0, sel.row1));
    const h = (Math.abs(sel.row1 - sel.row0) + 1) * zoom;
    const color = ZONE_STYLE[sel.kind].edge;
    // Just outside the cells, so the frame does not hide the plots' own edges.
    const pad = 2 * scale;
    ctx.beginPath();
    roundRect(ctx, x - pad, y - pad, w + 2 * pad, h + 2 * pad, Math.min(0.2 * zoom, 6 * scale) + pad);
    ctx.fillStyle = sel.erase ? 'rgba(255, 255, 255, 0.3)' : `${color}2e`;
    ctx.fill();
    ctx.lineWidth = 4 * scale;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.stroke();
    ctx.setLineDash([6 * scale, 4 * scale]);
    ctx.lineWidth = 2 * scale;
    ctx.strokeStyle = sel.erase ? '#c0392b' : color;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  /** A rounded square around a cell, big enough to see when zoomed out. */
  private outline(x: number, y: number, zoom: number, scale: number, thickness: number, color: string): void {
    const half = Math.max(zoom / 2, 6 * scale) + (thickness * scale) / 2;
    const { ctx } = this;
    ctx.beginPath();
    roundRect(ctx, x + zoom / 2 - half, y + zoom / 2 - half, 2 * half, 2 * half, half * 0.4);
    ctx.lineWidth = thickness * scale;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
}
