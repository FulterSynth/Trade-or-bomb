import { EASEL } from './easel';
import { type Gpu, type Tex, wipe } from './gpu';

// Small things the map is full of (what people carry, things lying about,
// plants on their beds), each painted once with the plain canvas and then
// drawn by the graphics chip as often as it is there, thousands with one
// command. They are painted twice as big as they show, so that they stay
// smooth wherever between pixels they stand and however they are turned.

/** Pixels along each side of a page of pictures. */
const PAGE = 2048;
/** How many times bigger than shown they are painted. */
const FINER = 2;
/** While the map zooms they are stretched, at most this much either way, and painted anew once it rests. */
const STRETCH = 1.4;

/** How far a picture reaches from the point it is placed by, in device pixels at the size it is painted for. */
export interface Reach {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** The same all round. */
export const around = (r: number): Reach => ({ left: r, top: r, right: r, bottom: r });

interface Sprite {
  page: Tex;
  x: number;
  y: number;
  w: number;
  h: number;
  /** The size it was painted for (see draw), and how many times finer. */
  size: number;
  finer: number;
  /** From the point it is placed by to its middle, as painted for. */
  dx: number;
  dy: number;
}

export class Sprites {
  private readonly pages: Tex[] = [];
  private readonly known = new Map<string, Sprite>();
  /** Where the next picture goes: rows of them, page by page. */
  private page = 0;
  private x = 0;
  private y = 0;
  private row = 0;
  private scale = 0;
  private easel: CanvasRenderingContext2D | null = null;

  constructor(private readonly gpu: Gpu) {}

  /** Before drawing at `scale` (device pixels a cell): once the map `rests` at a new one every picture is painted anew for it. */
  at(scale: number, rests: boolean): void {
    if (!rests || scale === this.scale) return;
    this.scale = scale;
    this.clear();
  }

  /** Forgets the pictures; their pages are used again. */
  clear(): void {
    this.gpu.flush();
    this.known.clear();
    this.page = this.x = this.y = this.row = 0;
  }

  /**
   * Draws the picture called `name` at (x, y), `size` device pixels big in
   * whatever `paint` counts in: it paints it round (0, 0) at that size,
   * within `reach`, the first time it is needed.
   */
  draw(name: string, x: number, y: number, size: number, reach: () => Reach, paint: (ctx: CanvasRenderingContext2D) => void, alpha = 1, turn = 0): void {
    let s = this.known.get(name);
    if (!s || size > s.size * STRETCH || size * STRETCH < s.size) this.known.set(name, (s = this.paint(size, reach(), paint)));
    const k = size / s.size;
    const dx = s.dx * k;
    const dy = s.dy * k;
    const c = turn ? Math.cos(turn) : 1;
    const n = turn ? Math.sin(turn) : 0;
    this.gpu.image(s.page, s.x, s.y, s.w, s.h, x + dx * c - dy * n, y + dx * n + dy * c, (s.w / s.finer) * k, (s.h / s.finer) * k, alpha, turn);
  }

  private paint(size: number, reach: Reach, paint: (ctx: CanvasRenderingContext2D) => void): Sprite {
    const wide = reach.left + reach.right;
    const high = reach.top + reach.bottom;
    const finer = Math.max(wide, high) * FINER > PAGE / 2 ? 1 : FINER;
    // A clear pixel or two round it, so that pictures side by side never run into each other.
    const w = Math.min(PAGE, Math.ceil(wide * finer) + 4);
    const h = Math.min(PAGE, Math.ceil(high * finer) + 4);
    if (this.x + w > PAGE) {
      this.x = 0;
      this.y += this.row;
      this.row = 0;
    }
    if (this.y + h > PAGE) {
      this.page++;
      this.x = this.y = this.row = 0;
    }
    const page = (this.pages[this.page] ??= this.gpu.texture(PAGE, PAGE));
    const x = this.x;
    const y = this.y;
    this.x += w;
    this.row = Math.max(this.row, h);
    this.easel ??= document.createElement('canvas').getContext('2d', EASEL)!;
    const ctx = this.easel;
    const { canvas } = ctx;
    if (canvas.width < w || canvas.height < h) {
      canvas.width = Math.max(canvas.width, w);
      canvas.height = Math.max(canvas.height, h);
    }
    const dx = (reach.right - reach.left) / 2;
    const dy = (reach.bottom - reach.top) / 2;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    wipe(ctx, canvas.width, canvas.height);
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.clip();
    ctx.setTransform(finer, 0, 0, finer, w / 2 - dx * finer, h / 2 - dy * finer);
    paint(ctx);
    ctx.restore();
    this.gpu.put(page, canvas, x, y, w, h);
    // Drawn without its outermost pixels: between the last two the chip mixes, and past them may be what the page held before.
    return { page, x: x + 1, y: y + 1, w: w - 2, h: h - 2, size, finer, dx, dy };
  }
}
