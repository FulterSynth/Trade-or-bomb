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
export class Atlas {
  private readonly pages: HTMLCanvasElement[] = [];
  private readonly contexts: CanvasRenderingContext2D[] = [];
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

  /** The canvas a slot is on. */
  page(id: number): HTMLCanvasElement {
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
  put(id: number, image: ImageData): void {
    this.contexts[(id / this.perPage) | 0].putImageData(image, this.x(id), this.y(id));
  }

  private addPage(): void {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = this.slot * this.across;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    const base = this.pages.length * this.perPage;
    this.pages.push(canvas);
    this.contexts.push(ctx);
    // Popped from the end: the slots of a page are taken from its first one on.
    for (let i = this.perPage - 1; i >= 0; i--) this.free.push(base + i);
  }
}
