import type { Gpu, Tex } from './gpu';

/**
 * Many small square pictures kept as slots of a few big canvases, instead of
 * a canvas each. Zoomed out the map is drawn from hundreds of small pictures
 * of the land; as canvases of their own, every zoom out made hundreds of new
 * ones and dropped as many. Safari on iPhone frees a dropped canvas's memory
 * only much later, keeps small canvases off the graphics chip (each drawing
 * of one is copied to it again) and froze for a moment now and then while
 * zooming out. Slots are taken and given back, and the pages they live on
 * stay for good.
 */
abstract class Slots<Page> {
  protected readonly pages: Page[] = [];
  private readonly free: number[] = [];
  private readonly perPage: number;

  /** `slot`: side of one picture in pixels; `across`: slots along each side of a page. */
  constructor(
    readonly slot: number,
    private readonly across: number,
  ) {
    this.perPage = across * across;
  }

  /** A free slot, adding a page when all are taken. */
  take(): number {
    if (!this.free.length) this.addPage();
    return this.free.pop()!;
  }

  /** Gives a slot back, to be painted over by a later picture. */
  give(id: number): void {
    this.free.push(id);
  }

  /** The page a slot is on. */
  page(id: number): Page {
    return this.pages[(id / this.perPage) | 0];
  }

  /** Left edge of a slot on its page, in pixels. */
  x(id: number): number {
    return (id % this.across) * this.slot;
  }

  /** Top edge of a slot on its page, in pixels. */
  y(id: number): number {
    return (((id % this.perPage) / this.across) | 0) * this.slot;
  }

  /** Puts a picture (slot × slot pixels) into a slot. */
  abstract put(id: number, image: ImageData): void;
  /** A new page, `side` pixels square. */
  protected abstract newPage(side: number): Page;

  private addPage(): void {
    const page = this.newPage(this.slot * this.across);
    const base = this.pages.length * this.perPage;
    this.pages.push(page);
    // Popped from the end: the slots of a page are taken from its first one on.
    for (let i = this.perPage - 1; i >= 0; i--) this.free.push(base + i);
  }
}

/** Pages on canvases, for the plain canvas to draw from. */
export class Atlas extends Slots<HTMLCanvasElement> {
  private readonly contexts: CanvasRenderingContext2D[] = [];

  put(id: number, image: ImageData): void {
    this.contexts[this.pages.indexOf(this.page(id))].putImageData(image, this.x(id), this.y(id));
  }

  protected newPage(side: number): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = side;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    this.contexts.push(ctx);
    return canvas;
  }
}

/** Pages on the graphics chip (see gpu.ts). */
export class GpuAtlas extends Slots<Tex> {
  constructor(
    private readonly gpu: Gpu,
    slot: number,
    across: number,
    /** Whether its pictures are drawn at any size (with Gpu.tile, which keeps them apart), not sample by sample. */
    private readonly smooth = false,
  ) {
    super(slot, across);
  }

  put(id: number, image: TexImageSource): void {
    this.gpu.put(this.page(id), image, this.x(id), this.y(id), this.slot, this.slot);
  }

  protected newPage(side: number): Tex {
    return this.gpu.texture(side, side, this.smooth);
  }
}
