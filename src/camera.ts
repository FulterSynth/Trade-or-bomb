const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const mod = (v: number, m: number) => ((v % m) + m) % m;
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Pitch of a camera looking straight down. */
export const TOP_DOWN = Math.PI / 2;
/** How far the camera may lean over: never flatter than this above the ground. */
export const MIN_PITCH = (30 * Math.PI) / 180;
/** The lean the game starts with: that of the isometric view (a cube's three faces seen alike). */
export const START_PITCH = Math.atan(Math.SQRT1_2);
/** And its turn: the map seen corner on, as in the isometric view. */
export const START_YAW = Math.PI / 4;
/** The flat map's lean (no 3D): a light tilt, north still up, so the buildings drawn from a little south of overhead (art.ts) keep their look. */
export const FLAT_LEAN = (58 * Math.PI) / 180;
/** Turning by the buttons and keys goes a quarter round, from one corner-on view to the next. */
export const TURN_STEP = Math.PI / 2;
/** Zoomed out further than this (CSS pixels per cell) the map is seen straight from above, as a map; closer in the camera leans and turns as set. */
export const FLAT_ZOOM = 1.5;
export const TILT_ZOOM = 6;

/** A rectangle of the map seen straight from above: the part the screen shows, and the cells round it. */
export interface FlatView {
  /** The world point at its middle, in cells. */
  x: number;
  y: number;
  /** Its size in CSS pixels, at the camera's zoom. */
  width: number;
  height: number;
}

/**
 * Camera over the cell grid. `x`, `y` is the world point (in cells) at the
 * centre of the screen and `zoom` is CSS pixels per cell. The camera looks
 * down at the map from `pitch` above the ground (π/2: straight down) and is
 * turned by `yaw` (0: north up); it sees in parallel lines (an orthographic
 * view), so the ground keeps one scale over the whole screen. Far out it
 * looks straight down whatever is set (see tilt). The map wraps east-west and
 * stops at the poles.
 */
export class Camera {
  x: number;
  y: number;
  zoom = 1;
  width = 1;
  height = 1;
  readonly maxZoom = 96;
  /** The lean set by the player, and the turn (radians, clockwise seen from above). */
  pitch = TOP_DOWN;
  yaw = 0;

  constructor(
    readonly cols: number,
    readonly rows: number,
  ) {
    this.x = cols / 2;
    this.y = rows / 2;
  }

  /** How much of the set lean and turn shows at this zoom: none far out, all of it close up. */
  get tilt(): number {
    return smooth(FLAT_ZOOM, TILT_ZOOM, this.zoom);
  }

  /** The lean the view has now (straight down far out). */
  get pitchNow(): number {
    return TOP_DOWN + (this.pitch - TOP_DOWN) * this.tilt;
  }

  /** The turn the view has now (none far out). */
  get yawNow(): number {
    const yaw = Math.atan2(Math.sin(this.yaw), Math.cos(this.yaw));
    return yaw * this.tilt;
  }

  /** Straight down and north up: screen and map line up. */
  get flat(): boolean {
    return this.pitchNow >= TOP_DOWN - 1e-6 && Math.abs(this.yawNow) < 1e-6;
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

  /** The point on the ground under a screen point. */
  screenToWorld(sx: number, sy: number): { x: number; y: number } {
    const sin = Math.sin(this.pitchNow);
    const yaw = this.yawNow;
    const u = (sx - this.width / 2) / this.zoom;
    const v = (sy - this.height / 2) / (this.zoom * sin);
    return { x: this.x + u * Math.cos(yaw) - v * Math.sin(yaw), y: this.y + u * Math.sin(yaw) + v * Math.cos(yaw) };
  }

  /** Screen position of a world point `h` cells above the ground, taking the copy across the date line nearest to the camera. */
  worldToScreen(wx: number, wy: number, h = 0): { x: number; y: number } {
    let dx = wx - this.x;
    dx -= this.cols * Math.round(dx / this.cols);
    const dy = wy - this.y;
    const pitch = this.pitchNow;
    const yaw = this.yawNow;
    const u = dx * Math.cos(yaw) + dy * Math.sin(yaw);
    const v = (-dx * Math.sin(yaw) + dy * Math.cos(yaw)) * Math.sin(pitch) - h * Math.cos(pitch);
    return { x: this.width / 2 + u * this.zoom, y: this.height / 2 + v * this.zoom };
  }

  /**
   * The map seen straight from above that holds all the ground on screen,
   * `margin` cells more round it, and how its CSS pixels lie on the screen:
   * screen = (a·x + c·y + e, b·x + d·y + f), as canvas setTransform takes it.
   */
  flatView(margin = 0): { view: FlatView; transform: [number, number, number, number, number, number] } {
    const pitch = this.pitchNow;
    const yaw = this.yawNow;
    const corners = [
      this.screenToWorld(0, 0),
      this.screenToWorld(this.width, 0),
      this.screenToWorld(0, this.height),
      this.screenToWorld(this.width, this.height),
    ];
    const xs = corners.map((p) => p.x);
    const ys = corners.map((p) => p.y);
    const x0 = Math.min(...xs) - margin;
    const x1 = Math.max(...xs) + margin;
    const y0 = Math.min(...ys) - margin;
    const y1 = Math.max(...ys) + margin;
    const view = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, width: (x1 - x0) * this.zoom, height: (y1 - y0) * this.zoom };
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const lean = Math.sin(pitch);
    const a = cos;
    const b = -sin * lean;
    const c = sin;
    const d = cos * lean;
    // Where the flat view's top-left corner lands.
    const corner = this.worldToScreen(x0, y0);
    return { view, transform: [a, b, c, d, corner.x, corner.y] };
  }

  /** Drag the map by (dx, dy) CSS pixels: the ground under the pointer follows it. */
  panBy(dx: number, dy: number): void {
    const sin = Math.sin(this.pitchNow);
    const yaw = this.yawNow;
    const u = dx / this.zoom;
    const v = dy / (this.zoom * sin);
    this.x -= u * Math.cos(yaw) - v * Math.sin(yaw);
    this.y -= u * Math.sin(yaw) + v * Math.cos(yaw);
    this.clamp();
  }

  /** Zoom by `factor`, keeping the world point under (sx, sy) in place. */
  zoomAt(sx: number, sy: number, factor: number): void {
    const anchor = this.screenToWorld(sx, sy);
    this.zoom = clamp(this.zoom * factor, this.minZoom, this.maxZoom);
    const now = this.screenToWorld(sx, sy);
    this.x += anchor.x - now.x;
    this.y += anchor.y - now.y;
    this.clamp();
  }

  /** Turn by `angle` (radians, clockwise seen from above) round the ground under (sx, sy). */
  turnAt(sx: number, sy: number, angle: number): void {
    const anchor = this.screenToWorld(sx, sy);
    this.yaw = mod(this.yaw + angle + Math.PI, 2 * Math.PI) - Math.PI;
    const now = this.screenToWorld(sx, sy);
    this.x += anchor.x - now.x;
    this.y += anchor.y - now.y;
    this.clamp();
  }

  /** Lean the camera to `pitch`, keeping the middle of the screen where it is. */
  leanTo(pitch: number): void {
    this.pitch = clamp(pitch, MIN_PITCH, TOP_DOWN);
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
    // How far the screen reaches north and south of its middle, on the ground.
    const yaw = this.yawNow;
    const half = (Math.abs(Math.cos(yaw)) * this.height) / 2 / this.zoom / Math.sin(this.pitchNow) + (Math.abs(Math.sin(yaw)) * this.width) / 2 / this.zoom;
    this.y = 2 * half >= this.rows ? this.rows / 2 : clamp(this.y, half, this.rows - half);
  }
}
