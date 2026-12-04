import {
  type CellSpot,
  css,
  drawHall,
  drawHomeSites,
  drawJeep,
  drawPeople,
  drawPlaces,
  drawRoads,
  drawZone,
  hallPlaces,
  homePlaces,
  type PersonSpot,
  type RoadSpot,
  roundRect,
  shopPlaces,
  ZONE_STYLE,
} from './art';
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
import { JEEP_SIZE, SEATS } from './jeep';
import { HALL, type TownView } from './people';
import { wrapDx } from './territory';
import { tilesInView } from './view-tiles';
import { type CellRect, COMMERCIAL, HOME, isRoad, RESIDENTIAL, ROAD, ZONE_CELLS, ZONE_SIDE, type ZoneGrid } from './zones';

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
  /** The people, building sites and founding jeep of a country at `now` (milliseconds), stepped forward to then. */
  town(hall: HallDraw, now: number): TownView | null;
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
const SNOW_SHARE = 0.6;
const SNOW: Rgb = [0.97, 0.98, 1.0];
const ROCK: Rgb = [0.6, 0.57, 0.54];
const SAND_ROCK: Rgb = [0.74, 0.6, 0.44];
/** Height levels per step of a mountain's terraces: each step a shade lighter than the one below. */
const TERRACE = 3;
/** The rock along the edge of a mountain range: a thick dark rim around it. */
const RIM: Rgb = [0.34, 0.31, 0.29];
const SAND_RIM: Rgb = [0.5, 0.38, 0.26];
/** Width of that rim, in samples (cells close up). */
const RIM_WIDTH = 3;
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
  private readonly rows = Array.from({ length: 7 }, () => new Uint8Array(PIECE + 6));
  private readonly colors = new Uint32Array(256);
  /** Colours of mountain cells on the edge of their range. */
  private readonly rimColors = new Uint32Array(256);
  /** Colours of mountain cells in the shadow of a higher terrace to the north or west. */
  private readonly shadeColors = new Uint32Array(256);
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

    this.smoothEdges(camera, zoom, scale, X, Y);
    this.drawGrid(camera, zoom, scale, X, Y);
    const halls = hallsInView(camera, scene.halls, TERRITORY_RADIUS + 1);
    // People and building work in the countries on screen, close enough to see them.
    const views = new Map<string, TownView>();
    if (camera.zoom >= PEOPLE_MIN_ZOOM) {
      const reach = (TERRITORY_RADIUS + 2) * zoom;
      for (const hall of halls) {
        const x = near(hall.col);
        const y = Y(hall.row);
        if (x + reach < 0 || y + reach < 0 || x - reach > canvas.width || y - reach > canvas.height) continue;
        const view = scene.town(hall, now);
        if (!view) continue;
        views.set(hall.key, view);
        this.animating = true;
      }
    }
    // Thin two-coloured borders: about 3 CSS pixels close up, never under 2 device pixels.
    const border = Math.min(3.5 * scale, Math.max(2, 0.14 * zoom));
    // Zoomed far out the overlay marks countries with dots instead.
    if (TERRITORY_RADIUS * camera.zoom >= 4) {
      for (const hall of halls) this.fillTerritory(near(hall.col), Y(hall.row), zoom, hall.inner, TERRITORY_FILL);
      for (const hall of halls) this.drawZones(hall, views.get(hall.key) ?? null, zoom, scale, near, Y);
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
      for (const hall of halls) {
        const x = near(hall.col) - HALF * zoom;
        const y = Y(hall.row) - HALF * zoom;
        drawHall(ctx, x, y, zoom, hall.color, hall.inner);
        // Who is in: the founders' places along the roof, and any workers.
        const view = views.get(hall.key);
        if (view && zoom >= 10 * scale) {
          const jobs = view.inside.get(HALL) ?? [];
          drawPlaces(ctx, [{ points: hallPlaces(x, y, zoom, jobs.length), jobs }], 0.11 * zoom);
        }
      }
      if (preview?.valid) drawHall(ctx, near(preview.col) - HALF * zoom, Y(preview.row) - HALF * zoom, zoom, preview.color, preview.inner, 0.6);
    }
    if (views.size) this.drawPeople(halls, views, zoom, scale, near, Y, now);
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
        // Mountains: bare rock in terraces, each higher step a shade lighter; snow on top.
        const level = Math.floor(b / CODES);
        const rock = biome === 2 ? SAND_ROCK : ROCK;
        const lift = 0.78 + 0.075 * Math.floor(level / TERRACE);
        c = c.map((v, i) => (v * 0.15 + rock[i] * 0.85) * lift) as Rgb;
        if (biome !== 2 && level > snowLevel) c = SNOW; // snowy summits
      }
      const pack = (c: Rgb) => {
        const [r, g, bl] = c.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255));
        return ((255 << 24) | (bl << 16) | (g << 8) | r) >>> 0;
      };
      this.colors[b] = pack(c);
      this.rimColors[b] = code > 3 ? pack(biome === 2 ? SAND_RIM : RIM) : this.colors[b];
      this.shadeColors[b] = code > 3 ? pack(c.map((v) => v * 0.87) as Rgb) : this.colors[b];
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
    const { pixels, land } = this;
    const col0 = tx * PIECE * step;
    const row0 = ty * PIECE * step;
    // Rows are read with `pad` extra samples either side, and `pad` rows above
    // and below are kept, so mountain cells near the edge of their range can
    // take the rim colour: a thick rim three samples wide.
    const half = step >> 1;
    const pad = RIM_WIDTH;
    const read = (r: number, out: Uint8Array) => {
      if (step === 1) {
        land.readRow(Math.min(GRID_ROWS - 1, Math.max(0, row0 + r)), col0 - pad, w + 2 * pad, out);
        return;
      }
      const row = Math.min(GRID_ROWS - 1, Math.max(0, row0 + r * step + half));
      for (let k = -pad; k < w + pad; k++) {
        let col = col0 + k * step + half;
        if (col < 0) col += GRID_COLS;
        else if (col >= GRID_COLS) col -= GRID_COLS;
        out[k + pad] = land.sampleByte(col, row, step);
      }
    };
    const ring = this.rows;
    for (let i = -pad; i < pad; i++) read(i, ring[i + pad]);
    for (let r = 0; r < h; r++) {
      read(r + pad, ring[2 * pad]);
      const at = r * PIECE;
      for (let k = 0; k < w; k++) pixels[at + k] = this.colorAt(ring, pad, k + pad);
      ring.push(ring.shift()!);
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

  /**
   * The colour a cell is shown in, from its byte and its neighbours
   * (`rows[r + dr][x + dk]` for steps up to RIM_WIDTH): mountains near their
   * edge show the dark rim, and mountain cells just below a higher terrace to
   * the north or west lie in its shadow (light comes from the north-west).
   */
  private colorAt(rows: Uint8Array[], r: number, x: number): number {
    const b = rows[r][x];
    if (b % CODES < 4) return this.colors[b];
    const flat = (v: number) => v % CODES < 4;
    for (let d = 1; d <= RIM_WIDTH; d++) {
      if (flat(rows[r - d][x]) || flat(rows[r + d][x]) || flat(rows[r][x - d]) || flat(rows[r][x + d])) return this.rimColors[b];
    }
    const terrace = Math.floor(b / CODES / TERRACE);
    const north = rows[r - 1][x];
    const west = rows[r][x - 1];
    if (Math.floor(north / CODES / TERRACE) > terrace || Math.floor(west / CODES / TERRACE) > terrace) return this.shadeColors[b];
    return this.colors[b];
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
   * Close up: rounds off the steps between areas of different colour, where
   * water meets land, around mountains and between their terraces. A cell
   * whose neighbours on two sides at a corner share another colour gets that
   * corner slightly rounded in their colour: the cell stays almost whole, the
   * edge just loses its sharp steps.
   */
  private smoothEdges(camera: Camera, zoom: number, scale: number, X: (c: number) => number, Y: (r: number) => number): void {
    const alpha = smoothstep(2.5 * scale, 3.5 * scale, zoom);
    if (alpha <= 0) return;
    const halfW = this.canvas.width / 2 / zoom;
    const halfH = this.canvas.height / 2 / zoom;
    const c0 = Math.floor(camera.x - halfW) - 1;
    const r0 = Math.max(0, Math.floor(camera.y - halfH) - 1);
    const r1 = Math.min(GRID_ROWS - 1, Math.floor(camera.y + halfH) + 1);
    const count = Math.floor(camera.x + halfW) + 1 - c0 + 1;
    const rows = r1 - r0 + 1;
    if (rows < 3 || count < 3) return;
    // Bytes with RIM_WIDTH extra cells all round, then the colour each cell shows.
    const P = RIM_WIDTH;
    const lines = Array.from({ length: rows + 2 * P }, (_, i) => {
      const line = new Uint8Array(count + 2 * P);
      this.land.readRow(Math.min(GRID_ROWS - 1, Math.max(0, r0 - P + i)), c0 - P, count + 2 * P, line);
      return line;
    });
    const shown = new Uint32Array(rows * count);
    for (let r = 0; r < rows; r++) for (let k = 0; k < count; k++) shown[r * count + k] = this.colorAt(lines, r + P, k + P);
    const paths = new Map<number, Path2D>();
    const round = zoom * 0.35;
    for (let r = 1; r < rows - 1; r++) {
      const y = Y(r0 + r);
      for (let k = 1; k < count - 1; k++) {
        const i = r * count + k;
        const own = shown[i];
        const west = shown[i - 1];
        const east = shown[i + 1];
        const north = shown[i - count];
        const south = shown[i + count];
        if (west === own && east === own && north === own && south === own) continue;
        const x = X(c0 + k);
        for (const [side, vert, cx, cy, sx, sy] of [
          [west, north, x, y, 1, 1],
          [east, north, x + zoom, y, -1, 1],
          [west, south, x, y + zoom, 1, -1],
          [east, south, x + zoom, y + zoom, -1, -1],
        ] as const) {
          if (side === own || side !== vert) continue;
          let path = paths.get(side);
          if (!path) paths.set(side, (path = new Path2D()));
          // A small rounded corner: the corner square outside a quarter circle.
          path.moveTo(cx, cy);
          path.lineTo(cx + sx * round, cy);
          path.arcTo(cx, cy, cx, cy + sy * round, round);
          path.closePath();
        }
      }
    }
    const { ctx } = this;
    ctx.globalAlpha = alpha;
    for (const [color, path] of paths) {
      ctx.fillStyle = `rgb(${color & 255}, ${(color >>> 8) & 255}, ${(color >>> 16) & 255})`;
      ctx.fill(path);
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

  /**
   * A hall's zones, roads and buildings: roads first, then plots, homes and
   * shops, homes being built, and close up who is inside.
   */
  private drawZones(hall: HallDraw, view: TownView | null, zoom: number, scale: number, near: (c: number) => number, Y: (r: number) => number): void {
    const grid = hall.zones;
    if (!grid) return;
    const { width, height } = this.canvas;
    const plots: Record<1 | 2, CellSpot[]> = { 1: [], 2: [] };
    const built: Record<1 | 2, CellSpot[]> = { 1: [], 2: [] };
    const roads: RoadSpot[] = [];
    const planned: (RoadSpot & { progress: number })[] = [];
    const sites: (CellSpot & { progress: number })[] = [];
    const places: { points: [number, number][]; jobs: number[] }[] = [];
    const showPlaces = view !== null && zoom >= 14 * scale;
    const x0 = near(hall.col);
    const y0 = Y(hall.row);
    // Road (built or planned), or the town hall's square, which roads lead into.
    const leads = (dc: number, dr: number) => {
      if (Math.abs(dc) <= HALF && Math.abs(dr) <= HALF) return true;
      if (Math.abs(dc) > TERRITORY_RADIUS || Math.abs(dr) > TERRITORY_RADIUS) return false;
      return isRoad(grid[(dr + TERRITORY_RADIUS) * ZONE_SIDE + dc + TERRITORY_RADIUS]);
    };
    for (let i = 0; i < ZONE_CELLS; i++) {
      const kind = grid[i];
      if (!kind) continue;
      const dc = (i % ZONE_SIDE) - TERRITORY_RADIUS;
      const dr = Math.floor(i / ZONE_SIDE) - TERRITORY_RADIUS;
      const x = x0 + dc * zoom;
      const y = y0 + dr * zoom;
      if (x + zoom < 0 || y + zoom < 0 || x > width || y > height) continue;
      if (isRoad(kind)) {
        const sides = (leads(dc, dr - 1) ? 1 : 0) | (leads(dc + 1, dr) ? 2 : 0) | (leads(dc, dr + 1) ? 4 : 0) | (leads(dc - 1, dr) ? 8 : 0);
        if (kind === ROAD) roads.push({ x, y, sides });
        else planned.push({ x, y, sides, progress: view?.progress.get(i) ?? 0 });
        continue;
      }
      const zone = kind === COMMERCIAL ? 2 : 1;
      const spot = { x, y, col: hall.col + dc, row: hall.row + dr };
      plots[zone].push(spot);
      if (kind === HOME || kind === COMMERCIAL) built[zone].push(spot);
      if (kind === RESIDENTIAL) {
        const progress = view?.progress.get(i);
        if (progress) sites.push({ ...spot, progress });
      }
      if (!showPlaces) continue;
      const jobs = view.inside.get(i) ?? [];
      if (kind === HOME) places.push({ points: homePlaces(x, y, zoom), jobs });
      else if (kind === COMMERCIAL && jobs.length) places.push({ points: shopPlaces(x, y, zoom, jobs.length), jobs });
    }
    drawRoads(this.ctx, roads, planned, zoom, scale);
    drawZone(this.ctx, 1, plots[1], built[1], zoom, scale);
    drawZone(this.ctx, 2, plots[2], built[2], zoom, scale);
    drawHomeSites(this.ctx, sites, zoom, scale);
    if (places.length) drawPlaces(this.ctx, places, 0.085 * zoom);
  }

  /** People out and about in every country in view, and the jeep of a country being founded. */
  private drawPeople(
    halls: HallDraw[],
    views: Map<string, TownView>,
    zoom: number,
    scale: number,
    near: (c: number) => number,
    Y: (r: number) => number,
    now: number,
  ): void {
    const people: PersonSpot[] = [];
    const r = Math.min(9 * scale, Math.max(2.8 * scale, 0.25 * zoom));
    // Fade in as they come into view, so they do not pop up.
    const fade = smoothstep(2.5 * scale, 4 * scale, zoom);
    for (const hall of halls) {
      const view = views.get(hall.key);
      if (!view) continue;
      const x0 = near(hall.col);
      const y0 = Y(hall.row);
      for (const w of view.walkers) people.push({ x: x0 + w.x * zoom, y: y0 + w.y * zoom, job: w.job, carry: w.carry, work: w.work, alpha: w.alpha });
    }
    drawPeople(this.ctx, people, r, now / 1000, fade);
    for (const hall of halls) {
      const jeep = views.get(hall.key)?.jeep;
      if (!jeep) continue;
      const seats = SEATS.map(([u, v], k) => ({ u, v, taken: jeep.seated[k] }));
      drawJeep(this.ctx, near(hall.col) + jeep.x * zoom, Y(hall.row) + jeep.y * zoom, jeep.dx, jeep.dy, zoom, JEEP_SIZE, seats, r, jeep.alpha * fade);
    }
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
