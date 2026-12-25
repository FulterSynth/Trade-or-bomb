import { oval } from './oval';
import { type Rock, ROCK_CORNERS } from './rocks';
import { BROADLEAF, FIR, PALM, SNOWY_FIR, type Tree } from './trees';

// How trees, wild plants and boulders look from above: used by the page itself and by the worker
// that paints the pictures of the woods (see forest-artist.ts).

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
export class TreePainter implements ForestSink {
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
      oval(this.ears, x + c * 0.58 * r, y + s * 0.58 * r, 0.42 * r, 0.15 * r, a);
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
      oval(this.leaves, x + c * 0.6 * r, y + s * 0.6 * r, 0.36 * r, 0.24 * r, a);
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

  fill(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D): void {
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

/** A star round (x, y), its points `outer` from the middle and the dents between them `inner`: a fir from above. */
export function star(path: Path2D, x: number, y: number, outer: number, inner: number, points: number, turn: number): void {
  for (let k = 0; k < 2 * points; k++) {
    const a = turn + (k * Math.PI) / points;
    const d = k % 2 ? inner : outer;
    if (k) path.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    else path.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  path.closePath();
}

/** A palm frond: a leaf from (x, y) out to `length` in direction `a`, `width` wide in the middle. */
export function frond(path: Path2D, x: number, y: number, length: number, width: number, a: number): void {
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

/** What a TreeList starts each thing with. */
const TREE = 0;
const WHEAT = 1;
const POTATO = 2;
const ROCK = 3;

/**
 * Notes down as plain numbers what is to be painted, to hand it over to the
 * worker (see forest-artist.ts); `paintList` hands it on to a painter there.
 */
export class TreeList implements ForestSink {
  readonly list: number[] = [];

  get empty(): boolean {
    return !this.list.length;
  }

  add(t: Tree, x: number, y: number, r: number, cut = 0): void {
    this.list.push(TREE, x, y, r, t.turn, t.kind, t.shade, cut);
  }

  wheat(x: number, y: number, r: number, turn: number): void {
    this.list.push(WHEAT, x, y, r, turn);
  }

  potato(x: number, y: number, r: number, turn: number): void {
    this.list.push(POTATO, x, y, r, turn);
  }

  rock(rock: Rock, x: number, y: number, r: number, sandy: boolean): void {
    this.list.push(ROCK, x, y, r, rock.turn, sandy ? 1 : 0);
    for (let k = 0; k < ROCK_CORNERS; k++) this.list.push(rock.corners[k]);
  }
}

/** Hands all that a TreeList noted down to `to`, in the same order. */
export function paintList(list: ArrayLike<number>, to: ForestSink): void {
  for (let i = 0; i < list.length; ) {
    const what = list[i];
    const x = list[i + 1];
    const y = list[i + 2];
    const r = list[i + 3];
    const turn = list[i + 4];
    i += 5;
    if (what === TREE) {
      to.add({ x: 0, y: 0, r: 0, kind: list[i] as Tree['kind'], shade: list[i + 1], turn }, x, y, r, list[i + 2]);
      i += 3;
    } else if (what === WHEAT) to.wheat(x, y, r, turn);
    else if (what === POTATO) to.potato(x, y, r, turn);
    else {
      const sand = list[i] === 1;
      const corners = Array.from({ length: ROCK_CORNERS }, (_, k) => list[i + 1 + k]);
      to.rock({ x: 0, y: 0, r: 0, turn, corners, sand }, x, y, r, sand);
      i += 1 + ROCK_CORNERS;
    }
  }
}
