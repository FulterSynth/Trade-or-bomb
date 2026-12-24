import type { Camera } from './camera';
import { CODES, GRID_COLS, GRID_ROWS, TERRITORY_R2, TERRITORY_RADIUS } from './config';
import type { Gpu, Tex } from './gpu';
import type { LandMask } from './land';
import { wrapDx } from './territory';
import { BROADLEAF, FIR, hash, PALM, SIZES, SNOWY_FIR, type Tree, standing, treeCount, treesOn, unit, wheatTufts, wildLeft, wildPotato, wildSeeds, wildWheat } from './trees';
import { cutMask, type Grove, sizeOf, thirdsCut, treeOfWood } from './grove';
import { reachIndex } from './gather';
import { type Rock, ROCK_CORNERS, rockCount, rocksLeft, rocksOn } from './rocks';
import { chunkId, WAY_R, isWayRoad, wayAtCell, type WayChunks, wayLoad } from './ways';
import { keepsTrees, openGround, treeMask, ZONE_SIDE } from './zones';

// The trees (and wild wheat and boulders), drawn close up. Painting thousands of little trees every frame
// would be far too slow, so they are painted once into square pictures of
// TILE × TILE device pixels at a few fixed scales (device pixels per cell,
// powers of two) and the pictures are drawn, scaled a little, every frame.
// Within a country the pictures are painted again when its zones, felled
// trees or mined boulders change.

/** Device pixels along each side of a picture of trees. */
const TILE = 256;
/** Pictures kept at once (up to 256 KB each; empty ones hold no canvas). */
const MAX_TILES = 120;
/** Painting scales, device pixels per cell. */
const MIN_SCALE = 8;
const MAX_SCALE = 128;
/** Pictures are drawn at most this much larger than painted, before the next scale up takes over. */
const STRETCH = 1.4;
const R = TERRITORY_RADIUS;

/** A town hall as the trees need it: where it is, its zones and how many trees were felled (and boulders mined) on each cell of its reach. */
export interface ForestHall {
  key: string;
  col: number;
  row: number;
  zones: Uint8Array | null;
  /** When its country died out, for a town in ruins: nobody's land any more (see ruins.ts). */
  fell?: number;
  felled: Uint8Array | null;
  mined?: Uint8Array | null;
  /** Road past its border (see ways.ts), chunk by chunk: the trees on it felled. */
  ways?: WayChunks | null;
  /** The trees its foresters planted (see grove.ts). */
  grove?: Grove | null;
  /** Saplings taken from the wild trees of each cell of its reach (see grove.ts): thirds of their crowns cut off. */
  cut?: Uint8Array | null;
}

/** A picture of trees: a canvas, or one on the graphics chip (see gpu.ts). */
type Picture = HTMLCanvasElement | Tex;

interface TreeTile {
  /** Null when no tree stands in it. */
  canvas: Picture | null;
  /** What it was painted from: [key, col, row, zones, felled, mined] of each hall reaching into it. */
  deps: unknown[];
  used: number;
}

const wrapCol = (col: number) => ((col % GRID_COLS) + GRID_COLS) % GRID_COLS;

const CROWNS: Record<number, string[]> = {
  [BROADLEAF]: ['#5b9e47', '#67aa4f', '#52923f'],
  [FIR]: ['#3f8350', '#488d58', '#3a7749'],
  [PALM]: ['#70b04c', '#63a244', '#7bbb57'],
  [SNOWY_FIR]: ['#4d7c66', '#57836f', '#46725e'],
};
const LIGHTS: Record<number, string> = {
  [BROADLEAF]: '#86c467',
  [FIR]: '#5fa56b',
  [PALM]: '#8b6a42',
  [SNOWY_FIR]: '#f2f7f5',
};
const SHADOW = 'rgba(28, 52, 30, 0.2)';
/** A trunk left where its crown was cut off (saplings taken, see grove.ts): its bark, and the light wood of the cut. */
const BARK = '#6e4b2e';
const CUT_FACE = '#d2ad74';
/** A third of a crown, as an angle. */
const THIRD = (2 * Math.PI) / 3;
/** Boulders: grey stone, or sandstone (most of the desert's) (body, lit top, edge), and the shade they cast. */
const ROCK_LOOKS = [
  { body: '#8f8a83', top: '#b6b1a8', edge: '#4c4843', dot: '#7c776f' },
  { body: '#b09068', top: '#d0b68e', edge: '#6c5338', dot: '#9c7f5a' },
];
const ROCK_SHADOW = 'rgba(34, 36, 40, 0.26)';
/** Wild wheat: the grass of each tuft, and its ears. */
const WHEAT_GRASS = '#93b852';
const WHEAT_EARS = '#d9b84f';
/** Wild potato: a low bush of dark leaves, pale violet flowers on top. */
const POTATO_LEAVES = '#4f7f35';
const POTATO_FLOWERS = '#efe4fb';

/** What takes the trees, tufts and boulders of the land, one by one (positions and sizes in its own units). */
export interface ForestSink {
  /** A tree; `cut`: the thirds of its crown cut off (see cutMask), all three for a bare trunk. */
  add(t: Tree, x: number, y: number, r: number, cut?: number): void;
  wheat(x: number, y: number, r: number, turn: number): void;
  potato(x: number, y: number, r: number, turn: number): void;
  rock(rock: Rock, x: number, y: number, r: number, sandy: boolean): void;
}

/** Collects the shapes of many trees, one path per colour, and fills them in one go. */
class TreePainter implements ForestSink {
  private shadow = new Path2D();
  private crowns: Path2D[] = [];
  private lights: Path2D[] = [];
  private ears = new Path2D();
  private hearts = new Path2D();
  private leaves = new Path2D();
  private flowers = new Path2D();
  private barks = new Path2D();
  private faces = new Path2D();
  private piths = new Path2D();
  private rockShadow = new Path2D();
  private rockBodies = [new Path2D(), new Path2D()];
  private rockTops = [new Path2D(), new Path2D()];
  private rockDots = [new Path2D(), new Path2D()];
  private rockEdge = 0.6;
  private any = false;

  constructor() {
    for (let i = 0; i < 12; i++) this.crowns.push(new Path2D());
    for (let i = 0; i < 4; i++) this.lights.push(new Path2D());
  }

  get empty(): boolean {
    return !this.any;
  }

  /**
   * A tree with its middle at (x, y) and crown radius r, in device pixels;
   * `px` is the radius' size on screen deciding how much detail. `cut`: the
   * thirds of its crown cut off with saplings taken (bit j, see cutMask),
   * where its trunk shows; with all three, the bare trunk alone.
   */
  add(t: Tree, x: number, y: number, r: number, cut = 0): void {
    this.any = true;
    if (cut) {
      this.cutTree(t, x, y, r, cut);
      return;
    }
    const crown = this.crowns[t.kind * 3 + t.shade];
    const light = this.lights[t.kind];
    const detail = r >= 4.5;
    circle(this.shadow, x + 0.2 * r, y + 0.26 * r, r * (t.kind === PALM ? 0.8 : 0.95));
    if (!detail) {
      circle(crown, x, y, t.kind === PALM ? 0.85 * r : r);
      if (r >= 2.5) {
        if (t.kind === BROADLEAF) circle(light, x - 0.28 * r, y - 0.3 * r, 0.4 * r);
        else if (t.kind === PALM || t.kind === SNOWY_FIR) circle(light, x, y, 0.3 * r);
      }
      return;
    }
    switch (t.kind) {
      case BROADLEAF: {
        // A round crown with a soft scalloped edge, lit from the north-west.
        circle(crown, x, y, 0.72 * r);
        for (let k = 0; k < 6; k++) {
          const a = t.turn + (k * Math.PI) / 3;
          circle(crown, x + Math.cos(a) * 0.6 * r, y + Math.sin(a) * 0.6 * r, 0.4 * r);
        }
        circle(light, x - 0.24 * r, y - 0.28 * r, 0.42 * r);
        break;
      }
      case FIR: {
        // Seen from above a fir is a star of branches around its lighter top.
        star(crown, x, y, r, 0.66 * r, 7, t.turn);
        star(light, x - 0.08 * r, y - 0.08 * r, 0.58 * r, 0.36 * r, 7, t.turn + Math.PI / 7);
        break;
      }
      case SNOWY_FIR: {
        // The same star of branches, snow lying on all but their tips.
        star(crown, x, y, r, 0.66 * r, 7, t.turn);
        star(light, x - 0.06 * r, y - 0.06 * r, 0.74 * r, 0.46 * r, 7, t.turn + Math.PI / 7);
        break;
      }
      case PALM: {
        // Broad fronds from the top of the trunk.
        const fronds = 7;
        for (let k = 0; k < fronds; k++) frond(crown, x, y, r, 0.36 * r, t.turn + (k * 2 * Math.PI) / fronds);
        circle(light, x, y, 0.16 * r);
        break;
      }
    }
  }

  /**
   * A tree with thirds of its crown cut off (bit j of `cut`: the third round
   * its turn + j·120°): the rest of the crown as it was, cut straight to the
   * middle, where the trunk shows, sawn off, its light wood up.
   */
  private cutTree(t: Tree, x: number, y: number, r: number, cut: number): void {
    const crown = this.crowns[t.kind * 3 + t.shade];
    const light = this.lights[t.kind];
    // The thirds start half a lobe before the turn, so a broadleaf's lobes (two a third) and a palm's fronds keep whole.
    const base = t.turn - Math.PI / 6;
    const kept = (a: number) => {
      const j = Math.floor((((a - base) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) / THIRD) % 3;
      return !(cut & (1 << j));
    };
    const pies = (path: Path2D, cx: number, cy: number, radius: number) => {
      for (let j = 0; j < 3; j++) if (!(cut & (1 << j))) pie(path, cx, cy, radius, base + j * THIRD, base + (j + 1) * THIRD);
    };
    const bare = (cut & 7) === 7;
    const trunk = (t.kind === PALM ? 0.15 : 0.19) * r * (bare ? 1.35 : 1);
    if (bare) circle(this.shadow, x + 0.2 * r, y + 0.26 * r, trunk * 1.2);
    else pies(this.shadow, x + 0.2 * r, y + 0.26 * r, r * (t.kind === PALM ? 0.8 : 0.95));
    if (!bare) {
      if (r < 4.5) {
        pies(crown, x, y, t.kind === PALM ? 0.85 * r : r);
        if (r >= 2.5 && t.kind === BROADLEAF) pies(light, x - 0.28 * r, y - 0.3 * r, 0.4 * r);
      } else {
        switch (t.kind) {
          case BROADLEAF: {
            pies(crown, x, y, 0.72 * r);
            for (let k = 0; k < 6; k++) {
              const a = t.turn + (k * Math.PI) / 3;
              if (kept(a)) circle(crown, x + Math.cos(a) * 0.6 * r, y + Math.sin(a) * 0.6 * r, 0.4 * r);
            }
            pies(light, x - 0.24 * r, y - 0.28 * r, 0.42 * r);
            break;
          }
          case FIR:
          case SNOWY_FIR: {
            const snow = t.kind === SNOWY_FIR;
            spokes(crown, x, y, r, 0.66 * r, 7, t.turn, kept);
            spokes(light, x, y, (snow ? 0.74 : 0.58) * r, (snow ? 0.46 : 0.36) * r, 7, t.turn + Math.PI / 7, kept);
            break;
          }
          case PALM: {
            const fronds = 7;
            for (let k = 0; k < fronds; k++) {
              const a = t.turn + (k * 2 * Math.PI) / fronds;
              if (kept(a)) frond(crown, x, y, r, 0.36 * r, a);
            }
            break;
          }
        }
      }
    }
    // The trunk, sawn off: bark round the light wood of the cut.
    circle(this.barks, x, y, trunk);
    if (trunk >= 1.6) {
      circle(this.faces, x - 0.08 * trunk, y - 0.1 * trunk, 0.72 * trunk);
      if (trunk >= 4) circle(this.piths, x - 0.08 * trunk, y - 0.1 * trunk, 0.16 * trunk);
    }
  }

  /** A tuft of wild wheat with its middle at (x, y), `r` from its middle to the tips of its ears, in device pixels: long ears leaning out of a clump of grass. */
  wheat(x: number, y: number, r: number, turn: number): void {
    this.any = true;
    if (r < 2) {
      circle(this.ears, x, y, Math.max(0.7, 0.6 * r));
      return;
    }
    circle(this.hearts, x, y, 0.42 * r);
    for (let k = 0; k < 5; k++) {
      const a = turn + (k * 2 * Math.PI) / 5;
      const c = Math.cos(a);
      const s = Math.sin(a);
      this.ears.moveTo(x + c * r, y + s * r);
      this.ears.ellipse(x + c * 0.58 * r, y + s * 0.58 * r, 0.42 * r, 0.15 * r, a, 0, 2 * Math.PI);
    }
  }

  /** A wild potato bush with its middle at (x, y), `r` from its middle to its leaf tips, in device pixels: rounded leaves round about, a few flowers on top. */
  potato(x: number, y: number, r: number, turn: number): void {
    this.any = true;
    if (r < 2) {
      circle(this.leaves, x, y, Math.max(0.7, 0.6 * r));
      return;
    }
    circle(this.leaves, x, y, 0.45 * r);
    for (let k = 0; k < 6; k++) {
      const a = turn + (k * 2 * Math.PI) / 6;
      const c = Math.cos(a);
      const s = Math.sin(a);
      this.leaves.moveTo(x + c * r, y + s * r);
      this.leaves.ellipse(x + c * 0.6 * r, y + s * 0.6 * r, 0.36 * r, 0.24 * r, a, 0, 2 * Math.PI);
    }
    for (let k = 0; k < 3; k++) {
      const a = turn * 1.7 + (k * 2 * Math.PI) / 3;
      circle(this.flowers, x + Math.cos(a) * 0.3 * r, y + Math.sin(a) * 0.3 * r, 0.17 * r);
    }
  }

  /**
   * A boulder with its middle at (x, y), `r` from its middle to its rim, in
   * device pixels: a lumpy outline (see Rock.corners) lit from the
   * north-west, with its shade to the south-east; yellowish for sandstone.
   */
  rock(rock: Rock, x: number, y: number, r: number, sandy: boolean): void {
    this.any = true;
    const k = sandy ? 1 : 0;
    if (r < 2.6) {
      // Small on screen: a speck the colour of the stone, no more.
      circle(this.rockDots[k], x, y, Math.max(0.6, 0.85 * r));
      return;
    }
    outline(this.rockShadow, rock, x + 0.22 * r, y + 0.28 * r, r);
    outline(this.rockBodies[k], rock, x, y, r);
    outline(this.rockTops[k], rock, x - 0.22 * r, y - 0.26 * r, 0.42 * r);
    this.rockEdge = Math.max(this.rockEdge, Math.min(2.5, 0.12 * r));
  }

  fill(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = WHEAT_GRASS;
    ctx.fill(this.hearts);
    ctx.fillStyle = WHEAT_EARS;
    ctx.fill(this.ears);
    ctx.fillStyle = POTATO_LEAVES;
    ctx.fill(this.leaves);
    ctx.fillStyle = POTATO_FLOWERS;
    ctx.fill(this.flowers);
    ctx.fillStyle = ROCK_SHADOW;
    ctx.fill(this.rockShadow);
    ctx.lineWidth = this.rockEdge;
    ctx.lineJoin = 'round';
    ROCK_LOOKS.forEach((look, k) => {
      ctx.fillStyle = look.dot;
      ctx.fill(this.rockDots[k]);
      ctx.fillStyle = look.body;
      ctx.fill(this.rockBodies[k]);
      ctx.strokeStyle = look.edge;
      ctx.stroke(this.rockBodies[k]);
      ctx.fillStyle = look.top;
      ctx.fill(this.rockTops[k]);
    });
    ctx.fillStyle = SHADOW;
    ctx.fill(this.shadow);
    for (const kind of [BROADLEAF, FIR, PALM, SNOWY_FIR]) {
      for (let shade = 0; shade < 3; shade++) {
        ctx.fillStyle = CROWNS[kind][shade];
        ctx.fill(this.crowns[kind * 3 + shade]);
      }
      ctx.fillStyle = LIGHTS[kind];
      ctx.fill(this.lights[kind]);
    }
    ctx.fillStyle = BARK;
    ctx.fill(this.barks);
    ctx.fillStyle = CUT_FACE;
    ctx.fill(this.faces);
    ctx.fillStyle = BARK;
    ctx.fill(this.piths);
  }
}

/** A few trees drawn straight onto a canvas, as on the map (pictures in windows): each at its middle, with its crown's radius, in pixels; `cuts`, the thirds of each one's crown cut off (see cutMask). */
export function drawTrees(ctx: CanvasRenderingContext2D, trees: Tree[], cuts?: number[]): void {
  const painter = new TreePainter();
  trees.forEach((t, k) => painter.add(t, t.x, t.y, t.r, cuts?.[k] ?? 0));
  painter.fill(ctx);
}

function circle(path: Path2D, x: number, y: number, r: number): void {
  path.moveTo(x + r, y);
  path.arc(x, y, r, 0, 2 * Math.PI);
}

/** A boulder's lumpy outline round (x, y), `r` from its middle to its rim. */
function outline(path: Path2D, rock: Rock, x: number, y: number, r: number): void {
  for (let k = 0; k < ROCK_CORNERS; k++) {
    const a = rock.turn + (k * 2 * Math.PI) / ROCK_CORNERS;
    const d = r * rock.corners[k];
    if (k) path.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    else path.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  path.closePath();
}

/** A slice of a disc round (x, y), radius r, from angle a0 to a1. */
function pie(path: Path2D, x: number, y: number, r: number, a0: number, a1: number): void {
  path.moveTo(x, y);
  path.arc(x, y, r, a0, a1);
  path.closePath();
}

/** The points of a star (see star) that `kept` keeps, each from the middle: what is left of a fir with thirds of its crown cut off. */
function spokes(path: Path2D, x: number, y: number, outer: number, inner: number, points: number, turn: number, kept: (a: number) => boolean): void {
  for (let k = 0; k < points; k++) {
    const a = turn + (k * 2 * Math.PI) / points;
    if (!kept(a)) continue;
    const b0 = a - Math.PI / points;
    const b1 = a + Math.PI / points;
    path.moveTo(x, y);
    path.lineTo(x + Math.cos(b0) * inner, y + Math.sin(b0) * inner);
    path.lineTo(x + Math.cos(a) * outer, y + Math.sin(a) * outer);
    path.lineTo(x + Math.cos(b1) * inner, y + Math.sin(b1) * inner);
    path.closePath();
  }
}

function star(path: Path2D, x: number, y: number, outer: number, inner: number, points: number, turn: number): void {
  for (let k = 0; k < 2 * points; k++) {
    const a = turn + (k * Math.PI) / points;
    const d = k % 2 ? inner : outer;
    if (k) path.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    else path.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  path.closePath();
}

/** A palm frond: a leaf from (x, y) out to `length` in direction `a`, `width` wide in the middle. */
function frond(path: Path2D, x: number, y: number, length: number, width: number, a: number): void {
  const dx = Math.cos(a);
  const dy = Math.sin(a);
  const tx = x + dx * length;
  const ty = y + dy * length;
  const mx = x + dx * length * 0.5;
  const my = y + dy * length * 0.5;
  path.moveTo(x, y);
  path.quadraticCurveTo(mx - dy * width, my + dx * width, tx, ty);
  path.quadraticCurveTo(mx + dy * width * 0.6, my - dx * width * 0.6, x, y);
}

export class TreeLayer {
  private readonly tiles = new Map<string, TreeTile>();
  private readonly spare: Picture[] = [];
  /** Where pictures for the graphics chip are painted, one after another. */
  private easel: HTMLCanvasElement | null = null;
  private readonly trees: Tree[] = [];
  private readonly plantedTree: Tree = { x: 0, y: 0, r: 0, kind: BROADLEAF, shade: 0, turn: 0 };

  /** Whether a country near planted a tree on a cell of the map. */
  private plantedNear(near: ForestHall[], col: number, row: number): boolean {
    for (const hall of near) {
      if (!hall.grove) continue;
      const dc = wrapDx(col - hall.col);
      const dr = row - hall.row;
      if (Math.abs(dc) > R || Math.abs(dr) > R || dc * dc + dr * dr > TERRITORY_R2) continue;
      if (hall.grove.wood[(dr + R) * ZONE_SIDE + dc + R]) return true;
    }
    return false;
  }
  private readonly rocks: Rock[] = [];

  /** With `gpu` the pictures are kept on the graphics chip and drawn by it. */
  constructor(
    private readonly land: LandMask,
    private readonly gpu: Gpu | null = null,
  ) {}

  /** Draws part of a picture (from (sx, sy), `side` pixels square) on a square of the map. */
  private show(ctx: CanvasRenderingContext2D, picture: Picture, sx: number, sy: number, side: number, x: number, y: number, size: number, alpha: number): void {
    if ('tex' in picture) this.gpu!.image(picture, sx, sy, side, side, x + size / 2, y + size / 2, size, size, alpha);
    else ctx.drawImage(picture, sx, sy, side, side, x, y, size, size);
  }

  /**
   * Draws the trees over the screen, `zoom` device pixels per cell, faded by
   * `alpha`; paints missing pictures for as long as there is until `until`
   * (performance.now()) when it starts, the time drawing those already
   * painted takes aside (on a big screen that alone could use it all up, and
   * the last pictures would never get painted). Returns true when some are
   * still to be painted.
   */
  draw(
    ctx: CanvasRenderingContext2D,
    camera: Camera,
    width: number,
    height: number,
    zoom: number,
    alpha: number,
    halls: ForestHall[],
    X: (c: number) => number,
    Y: (r: number) => number,
    frame: number,
    until: number,
  ): boolean {
    let scale = MIN_SCALE;
    while (scale < MAX_SCALE && scale * STRETCH < zoom) scale *= 2;
    const n = TILE / scale; // cells along each side of a picture
    const down = GRID_ROWS / n;
    const halfW = width / 2 / zoom;
    const halfH = height / 2 / zoom;
    const t0 = Math.floor((camera.x - halfW) / n);
    const t1 = Math.floor((camera.x + halfW) / n);
    const r0 = Math.max(0, Math.floor((camera.y - halfH) / n));
    const r1 = Math.min(down - 1, Math.floor((camera.y + halfH) / n));
    const todo: { tx: number; ty: number; d: number }[] = [];
    for (let tx = t0; tx <= t1; tx++) {
      for (let ty = r0; ty <= r1; ty++) {
        const dx = (tx + 0.5) * n - camera.x;
        const dy = (ty + 0.5) * n - camera.y;
        todo.push({ tx, ty, d: dx * dx + dy * dy });
      }
    }
    todo.sort((a, b) => a.d - b.d);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.imageSmoothingEnabled = true;
    const size = n * zoom;
    let waiting = false;
    let budget = until - performance.now();
    for (const { tx, ty } of todo) {
      const wtx = wrapCol(tx * n) / n;
      const key = `${scale}/${wtx}/${ty}`;
      const deps = this.depsOf(wtx * n, ty * n, n, halls);
      let tile = this.tiles.get(key);
      const x = X(tx * n);
      const y = Y(ty * n);
      if (!tile || !sameDeps(tile.deps, deps)) {
        if (!this.ready(wtx * n, ty * n, n)) {
          // The land here is still loading: no trees yet (they would move once it arrives).
          if (tile?.canvas) {
            tile.used = frame;
            this.show(ctx, tile.canvas, 0, 0, TILE, x, y, size, alpha);
          }
          continue;
        }
        if (budget > 0) {
          const started = performance.now();
          tile = this.paint(scale, wtx, ty, deps, halls, tile);
          this.tiles.set(key, tile);
          budget -= performance.now() - started;
        } else {
          waiting = true;
          if (!tile) {
            this.standIn(ctx, scale, wtx, ty, x, y, size, frame, alpha);
            continue;
          }
        }
      }
      tile.used = frame;
      if (tile.canvas) this.show(ctx, tile.canvas, 0, 0, TILE, x, y, size, alpha);
    }
    ctx.restore();
    this.evict(frame);
    return waiting;
  }

  /** Forgets every picture, for when the trees themselves change. */
  clear(): void {
    for (const tile of this.tiles.values()) if (tile.canvas) this.drop(tile.canvas);
    this.tiles.clear();
  }

  /** True when the land under a picture (and the cell around it) is loaded in full detail. */
  private ready(col0: number, row0: number, n: number): boolean {
    const { land } = this;
    const top = Math.max(0, row0 - 1);
    const bottom = Math.min(GRID_ROWS - 1, row0 + n);
    return land.isDetailed(col0 - 1, top) && land.isDetailed(col0 + n, top) && land.isDetailed(col0 - 1, bottom) && land.isDetailed(col0 + n, bottom);
  }

  /**
   * What the trees of a picture (with the cell around it) depend on: the halls
   * whose square reaches into it, and the chunks of road past a border that do.
   */
  private depsOf(col0: number, row0: number, n: number, halls: ForestHall[]): unknown[] {
    const deps: unknown[] = [];
    const mid = n / 2;
    // Trees felled past a border, where its people walk, count too.
    const reach = mid + WAY_R + 2;
    // A picture with the cell around it is never wider than a chunk of road, so it lies on at most four of them.
    const top = Math.max(0, row0 - 1);
    const bottom = Math.min(GRID_ROWS - 1, row0 + n);
    const corners = [chunkId(col0 - 1, top), chunkId(col0 + n, top), chunkId(col0 - 1, bottom), chunkId(col0 + n, bottom)];
    const ids = corners.filter((id, k) => corners.indexOf(id) === k);
    for (const hall of halls) {
      let near = Math.abs(wrapDx(hall.col - (col0 + mid))) <= reach && Math.abs(hall.row - (row0 + mid)) <= reach;
      if (near) deps.push(hall.key, hall.col, hall.row, hall.zones, hall.felled, hall.mined ?? null, hall.grove ?? null, hall.cut ?? null);
      const ways = hall.ways;
      if (!ways) continue;
      for (const id of ids) {
        const chunk = ways.get(id);
        if (!chunk) continue;
        if (!near) deps.push(hall.key);
        near = true;
        deps.push(id, chunk);
      }
    }
    return deps;
  }

  private paint(scale: number, wtx: number, ty: number, deps: unknown[], halls: ForestHall[], old?: TreeTile): TreeTile {
    const n = TILE / scale;
    const painter = new TreePainter();
    this.visit(wtx * n, ty * n, n, deps, halls, painter, scale, true);
    let canvas = old?.canvas ?? null;
    if (painter.empty) {
      if (canvas) this.drop(canvas);
      canvas = null;
    } else {
      canvas ??= this.spare.pop() ?? (this.gpu ? this.gpu.texture(TILE, TILE) : document.createElement('canvas'));
      const on = 'tex' in canvas ? (this.easel ??= document.createElement('canvas')) : canvas;
      if (on.width !== TILE || on.height !== TILE) {
        on.width = TILE;
        on.height = TILE;
      }
      const ctx = on.getContext('2d')!;
      ctx.clearRect(0, 0, TILE, TILE);
      painter.fill(ctx);
      if ('tex' in canvas) this.gpu!.put(canvas, on, 0, 0, TILE, TILE);
    }
    return { canvas, deps, used: 0 };
  }

  /**
   * Whether the land under n × n cells from (col0, row0) is loaded, and what
   * its trees depend on (see depsOf): for the 3D trees (see world3d.ts).
   */
  square(col0: number, row0: number, n: number, halls: ForestHall[]): unknown[] | null {
    return this.ready(col0, row0, n) ? this.depsOf(col0, row0, n, halls) : null;
  }

  /** Lists the trees, wild wheat and boulders on n × n cells from (col0, row0) to `sink`, in cells from (col0, row0). */
  list(col0: number, row0: number, n: number, deps: unknown[], halls: ForestHall[], sink: ForestSink): void {
    this.visit(col0, row0, n, deps, halls, sink, 1, false);
  }

  /**
   * Hands every tree, tuft of wild wheat and boulder on n × n cells from
   * (col0, row0) to `painter`, `scale` units a cell from that corner; with
   * `edge` those on the cells just round them too (a picture's trees reach
   * over its edge).
   */
  private visit(col0: number, row0: number, n: number, deps: unknown[], halls: ForestHall[], painter: ForestSink, scale: number, edge: boolean): void {
    const { land, trees, rocks: rockList } = this;
    const near = halls.filter((h) => deps.includes(h.key));
    const masks = near.map((h) => treeMask(h.zones));
    const e = edge ? 1 : 0;
    for (let r = Math.max(0, row0 - e); r <= Math.min(GRID_ROWS - 1, row0 + n - 1 + e); r++) {
      for (let c = col0 - e; c <= col0 + n - 1 + e; c++) {
        const col = wrapCol(c);
        const byte = land.byte(col, r);
        if (byte % CODES === 0) continue;
        const grown = treeCount(col, r, byte);
        const wild = wildWheat(col, r, byte, grown);
        const rocks = rockCount(col, r, byte, grown);
        if (!grown && !wild && !rocks && !this.plantedNear(near, col, r)) continue;
        let count = grown;
        /** Tufts of wild wheat left: each country's gatherers take them from its own count (see wildLeft). */
        let tufts = wild ? wildSeeds(col, r, grown) : 0;
        const seeds = tufts;
        /** Boulders left: likewise, from each country's count of those it mined. */
        let stones = rocks;
        let zoned = false;
        let inside = false;
        /** A tree the country's foresters planted there: its wood and how far it has grown. */
        let plantedWood = 0;
        let plantedGrowth = 0;
        /** Saplings taken from the trees there (see grove.ts): thirds of their crowns cut off, from the first tree on. */
        let cutN = 0;
        for (let k = 0; k < near.length; k++) {
          const hall = near[k];
          const dc = wrapDx(col - hall.col);
          const dr = r - hall.row;
          if (Math.abs(dc) > R || Math.abs(dr) > R || dc * dc + dr * dr > TERRITORY_R2) continue;
          const i = (dr + R) * ZONE_SIDE + dc + R;
          count = standing(grown, dc, dr, keepsTrees(masks[k], i), hall.felled ? hall.felled[i] : 0);
          tufts = wildLeft(seeds, grown, hall.felled ? hall.felled[i] : 0);
          // Wild wheat goes where a country marks anything, and under its town hall; boulders too, (but not where only road is planned) and off the ground cleared round it.
          zoned = (Math.abs(dc) <= 1 && Math.abs(dr) <= 1) || (hall.zones !== null && hall.zones[i] !== 0);
          stones = rocksLeft(rocks, dc, dr, hall.zones !== null && !openGround(hall.zones[i]), hall.mined ? hall.mined[i] : 0);
          cutN = hall.cut ? hall.cut[i] : 0;
          if (hall.grove?.wood[i] && !(hall.zones !== null && !openGround(hall.zones[i]))) {
            plantedWood = hall.grove.wood[i];
            plantedGrowth = hall.grove.growth[i];
          }
          // The ground of a town in ruins is nobody's: other countries lay road over it and gather there.
          inside = hall.fell === undefined;
          break;
        }
        // Past every border: road there of any country, with the trees and boulders its builders have not cleared yet, and trees felled and boulders mined there by any country's gatherers.
        let way = 0;
        for (let k = 0; !inside && k < near.length; k++) {
          const hall = near[k];
          const v = wayAtCell(hall.ways, col, r);
          if (v) {
            way = Math.max(way, v);
            zoned = true;
            // A tree planted by foresters of a country that died out goes as the road is laid.
            if (isWayRoad(v)) plantedWood = 0;
            continue;
          }
          if (!hall.felled && !hall.mined && !hall.cut) continue;
          const g = reachIndex(wrapDx(col - hall.col), r - hall.row);
          if (g < 0) continue;
          if (hall.cut) cutN = Math.max(cutN, hall.cut[g] ?? 0);
          if (hall.felled) {
            count = Math.min(count, Math.max(0, grown - (hall.felled[g] ?? 0)));
            tufts = Math.min(tufts, wildLeft(seeds, grown, hall.felled[g] ?? 0));
          }
          if (hall.mined) stones = Math.min(stones, Math.max(0, rocks - (hall.mined[g] ?? 0)));
        }
        if (way) {
          const load = wayLoad(way, count, stones);
          count = Math.min(count, load.trees);
          stones = load.rocks;
        }
        if (wild && !zoned) {
          // Gathered tufts go from the last drawn, the same for everyone.
          const potato = wildPotato(col, r);
          for (const [u, v] of wheatTufts(col, r).slice(0, tufts)) {
            if (potato) painter.potato((c - col0 + u) * scale, (r - row0 + v) * scale, 0.17 * scale, (u + v) * 7);
            else painter.wheat((c - col0 + u) * scale, (r - row0 + v) * scale, 0.13 * scale, (u + v) * 7);
          }
        }
        if (stones > 0) {
          // Mined boulders go from the last drawn, the same for everyone.
          const k = rocksOn(col, r, byte, rocks, grown, stones, rockList);
          for (let j = 0; j < k; j++) {
            const rock = rockList[j];
            painter.rock(rock, (c - col0 + rock.x) * scale, (r - row0 + rock.y) * scale, rock.r * scale, rock.sand);
          }
        }
        if (plantedWood) {
          // A planted tree stands in the middle of its cell, as big as it has grown.
          const kind = treeOfWood(plantedWood, byte % CODES === 3);
          const h = hash(col, r, 401);
          const [, hi] = SIZES[kind];
          const t = this.plantedTree;
          t.x = 0.5 + ((h & 255) / 255 - 0.5) * 0.12;
          t.y = 0.5 + (((h >>> 8) & 255) / 255 - 0.5) * 0.12;
          t.r = hi * 1.1 * sizeOf(plantedGrowth);
          t.kind = kind;
          t.shade = (h >>> 16) % 3;
          t.turn = unit(hash(col, r, 409)) * Math.PI * 2;
          painter.add(t, (c - col0 + t.x) * scale, (r - row0 + t.y) * scale, t.r * scale);
        }
        if (!count) continue;
        const k = treesOn(col, r, byte, grown, count, trees);
        for (let j = 0; j < k; j++) {
          const t = trees[j];
          const cut = cutN ? cutMask(col, r, j, thirdsCut(cutN, j, k)) : 0;
          painter.add(t, (c - col0 + t.x) * scale, (r - row0 + t.y) * scale, t.r * scale, cut);
        }
      }
    }
  }

  /** While a picture is being painted, one at the next scale up or down stands in for it, if there is one. */
  private standIn(ctx: CanvasRenderingContext2D, scale: number, wtx: number, ty: number, x: number, y: number, size: number, frame: number, alpha: number): void {
    // Finer pictures: four of them cover this one.
    if (scale < MAX_SCALE) {
      const half = size / 2;
      for (let j = 0; j < 2; j++) {
        for (let i = 0; i < 2; i++) {
          const tile = this.tiles.get(`${scale * 2}/${wtx * 2 + i}/${ty * 2 + j}`);
          if (!tile) continue;
          tile.used = frame;
          if (tile.canvas) this.show(ctx, tile.canvas, 0, 0, TILE, x + i * half, y + j * half, half, alpha);
        }
      }
    }
    // A coarser one: this picture is a quarter of it.
    if (scale > MIN_SCALE) {
      const tile = this.tiles.get(`${scale / 2}/${Math.floor(wtx / 2)}/${Math.floor(ty / 2)}`);
      if (tile) {
        tile.used = frame;
        const q = TILE / 2;
        if (tile.canvas) this.show(ctx, tile.canvas, (wtx % 2) * q, (ty % 2) * q, q, x, y, size, alpha);
      }
    }
  }

  /**
   * Keeps a picture no longer needed for the next one, or else lets its
   * memory go at once: Safari on iPhone frees a dropped canvas's memory only
   * much later and, past its limit, freezes or stops drawing.
   */
  private drop(canvas: Picture): void {
    if (this.spare.length < 16) {
      this.spare.push(canvas);
      return;
    }
    if ('tex' in canvas) {
      this.gpu!.free(canvas);
      return;
    }
    canvas.width = 0;
    canvas.height = 0;
  }

  private evict(frame: number): void {
    if (this.tiles.size <= MAX_TILES) return;
    const old = [...this.tiles].filter(([, t]) => t.used < frame).sort((a, b) => a[1].used - b[1].used);
    for (const [key, tile] of old.slice(0, this.tiles.size - MAX_TILES)) {
      this.tiles.delete(key);
      if (tile.canvas) this.drop(tile.canvas);
    }
  }
}

function sameDeps(a: unknown[], b: unknown[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/** Colour of the shade woods cast on the land seen from afar, by biome code (RGB 0–255). */
export const WOOD_TINTS: [number, number, number][] = [0, 1, 2, 3, 4, 5, 6].map((code) => {
  const biome = code > 3 ? code - 3 : code;
  return biome === 3 ? [62, 104, 84] : biome === 2 ? [84, 132, 62] : [52, 110, 46];
});
/** How strongly a fully wooded cell is shaded. */
export const WOOD_SHADE = 0.38;
