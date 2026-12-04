const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const mod = (v: number, m: number) => ((v % m) + m) % m;
const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Tilt grows from 0 at ZOOM_FLAT to MAX_PITCH at ZOOM_TILTED (CSS pixels per cell). */
const ZOOM_FLAT = 2;
const ZOOM_TILTED = 40;
const MAX_PITCH = (42 * Math.PI) / 180;

/**
 * Camera over the cell grid. `x`, `y` is the world point (in cells) at the
 * centre of the screen and `zoom` is CSS pixels per cell there. Zoomed out the
 * map is seen straight from above; zooming in tilts the camera towards the
 * north for a light 3D look. The map wraps east-west and stops at the poles.
 */
export class Camera {
  x: number;
  y: number;
  zoom = 1;
  width = 1;
  height = 1;
  readonly maxZoom = 96;
  /** Always straight down: the simple 2D map has no 3D to tilt for. */
  flat = false;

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

  /** Camera tilt in radians for the current zoom. */
  get pitch(): number {
    if (this.flat) return 0;
    return MAX_PITCH * smoothstep(Math.log(ZOOM_FLAT), Math.log(ZOOM_TILTED), Math.log(this.zoom));
  }

  /** Focal length in CSS pixels (about a 45° vertical field of view). */
  get focal(): number {
    return 1.2 * this.height;
  }

  resize(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.clamp();
  }

  /** World offset from the camera centre of the ground point under a screen point. */
  offset(sx: number, sy: number): { x: number; y: number } {
    const dx = sx - this.width / 2;
    const dy = sy - this.height / 2;
    const pitch = this.pitch;
    const sin = Math.sin(pitch);
    const cos = Math.cos(pitch);
    const f = this.focal;
    const d = f / this.zoom;
    const t = (d * cos) / Math.max(f * cos + dy * sin, 1e-3 * f);
    return { x: t * dx, y: d * sin + t * (dy * cos - f * sin) };
  }

  screenToWorld(sx: number, sy: number): { x: number; y: number } {
    const o = this.offset(sx, sy);
    return { x: this.x + o.x, y: this.y + o.y };
  }

  /** Screen position of a world point `wz` cells above the ground; `behind` when it is not in front of the camera. */
  worldToScreen(wx: number, wy: number, wz = 0): { x: number; y: number; behind: boolean } {
    const pitch = this.pitch;
    const sin = Math.sin(pitch);
    const cos = Math.cos(pitch);
    const f = this.focal;
    const d = f / this.zoom;
    let vx = wx - this.x;
    vx -= this.cols * Math.round(vx / this.cols);
    const vy = wy - (this.y + d * sin);
    const vz = wz - d * cos;
    const depth = -vy * sin - vz * cos;
    return {
      x: this.width / 2 + (f * vx) / depth,
      y: this.height / 2 + (f * (vy * cos - vz * sin)) / depth,
      behind: depth <= 1e-6,
    };
  }

  /** Drag: the ground point under (sx - dx, sy - dy) follows the pointer to (sx, sy). */
  panBy(dx: number, dy: number, sx = this.width / 2 + dx, sy = this.height / 2 + dy): void {
    const grabbed = this.screenToWorld(sx - dx, sy - dy);
    const o = this.offset(sx, sy);
    this.x = grabbed.x - o.x;
    this.y = grabbed.y - o.y;
    this.clamp();
  }

  /** Zoom by `factor`, keeping the world point under (sx, sy) in place. */
  zoomAt(sx: number, sy: number, factor: number): void {
    const anchor = this.screenToWorld(sx, sy);
    this.zoom = clamp(this.zoom * factor, this.minZoom, this.maxZoom);
    const o = this.offset(sx, sy);
    this.x = anchor.x - o.x;
    this.y = anchor.y - o.y;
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
    const top = this.offset(this.width / 2, 0).y;
    const bottom = this.offset(this.width / 2, this.height).y;
    this.y = bottom - top >= this.rows ? this.rows / 2 - (top + bottom) / 2 : clamp(this.y, -top, this.rows - bottom);
  }
}
