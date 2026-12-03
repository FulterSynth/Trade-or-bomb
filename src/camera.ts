const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const mod = (v: number, m: number) => ((v % m) + m) % m;

/**
 * 2D camera over the cell grid. `x`, `y` is the world point (in cells) at the
 * centre of the screen, `zoom` is CSS pixels per cell. The map wraps east-west
 * and stops at the poles.
 */
export class Camera {
  x: number;
  y: number;
  zoom = 1;
  width = 1;
  height = 1;
  readonly maxZoom = 96;

  constructor(
    readonly cols: number,
    readonly rows: number,
  ) {
    this.x = cols / 2;
    this.y = rows / 2;
  }

  /** Smallest zoom: the whole world fits on screen. */
  get minZoom(): number {
    return Math.min(this.width / this.cols, this.height / this.rows);
  }

  resize(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.clamp();
  }

  screenToWorld(sx: number, sy: number): { x: number; y: number } {
    return {
      x: this.x + (sx - this.width / 2) / this.zoom,
      y: this.y + (sy - this.height / 2) / this.zoom,
    };
  }

  worldToScreen(wx: number, wy: number): { x: number; y: number } {
    return {
      x: (wx - this.x) * this.zoom + this.width / 2,
      y: (wy - this.y) * this.zoom + this.height / 2,
    };
  }

  panBy(dx: number, dy: number): void {
    this.x -= dx / this.zoom;
    this.y -= dy / this.zoom;
    this.clamp();
  }

  /** Zoom by `factor`, keeping the world point under (sx, sy) in place. */
  zoomAt(sx: number, sy: number, factor: number): void {
    const anchor = this.screenToWorld(sx, sy);
    this.zoom = clamp(this.zoom * factor, this.minZoom, this.maxZoom);
    this.x = anchor.x - (sx - this.width / 2) / this.zoom;
    this.y = anchor.y - (sy - this.height / 2) / this.zoom;
    this.clamp();
  }

  set(x: number, y: number, zoom: number): void {
    this.x = x;
    this.y = y;
    this.zoom = zoom;
    this.clamp();
  }

  clamp(): void {
    this.zoom = clamp(this.zoom, this.minZoom, this.maxZoom);
    this.x = mod(this.x, this.cols);
    const halfHeight = this.height / 2 / this.zoom;
    this.y = halfHeight * 2 >= this.rows ? this.rows / 2 : clamp(this.y, halfHeight, this.rows - halfHeight);
  }
}
