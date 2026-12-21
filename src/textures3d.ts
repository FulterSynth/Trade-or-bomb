import * as THREE from 'three';

// What the walls and roofs of buildings in 3D are made of, drawn once as small
// pictures that repeat: logs of oak and fir, palm poles, boards, rubble stone,
// sandstone blocks, bricks, ice blocks and plaster for walls; thatch, wooden
// shingles, clay tiles, palm fronds, slate, packed clay and snow for roofs.
// Each picture is a pattern in greys (and a touch of warmth or cold) that the
// building's own colour is multiplied by, so every look keeps its colours and
// shows what it is built from, in the clean lines the flat map drew it with.

export type Skin =
  | 'logs'
  | 'poles'
  | 'planks'
  | 'stone'
  | 'ashlar'
  | 'brick'
  | 'ice'
  | 'plaster'
  | 'thatch'
  | 'shingles'
  | 'tiles'
  | 'fronds'
  | 'slate'
  | 'clay'
  | 'snow'
  | 'paving'
  | 'deck'
  | 'bark'
  | 'rings'
  | 'rock'
  | 'grain';

/** How big one repeat of each picture is on a building, in cells. */
export const TILE: Record<Skin, number> = {
  logs: 0.24, // four logs: six to a storey
  poles: 0.3,
  planks: 0.36,
  stone: 0.42,
  ashlar: 0.48,
  brick: 0.3,
  ice: 0.5,
  plaster: 0.9,
  thatch: 0.4,
  shingles: 0.3,
  tiles: 0.3,
  fronds: 0.45,
  slate: 0.32,
  clay: 0.8,
  snow: 0.8,
  paving: 0.75,
  deck: 0.6,
  bark: 0.3,
  rings: 1,
  rock: 0.3,
  grain: 0.3,
};

const N = 256;

/** A small random number source with a fixed start, so the pictures are the same everywhere. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const grey = (v: number, warm = 0) => {
  const c = (x: number) => Math.max(0, Math.min(255, Math.round(x)));
  return `rgb(${c(v + warm)},${c(v)},${c(v - warm)})`;
};

/** Draws `fn` at every offset the picture repeats by, so what crosses an edge comes in at the other. */
function wrapped(fn: (dx: number, dy: number) => void): void {
  for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) fn(dx, dy);
}

/** Fine speckle over the whole picture, ±`amount`. */
function speckle(ctx: CanvasRenderingContext2D, r: () => number, amount: number, size = 1): void {
  const img = ctx.getImageData(0, 0, N, N);
  const d = img.data;
  for (let y = 0; y < N; y += size) {
    for (let x = 0; x < N; x += size) {
      const k = (r() - 0.5) * 2 * amount;
      for (let yy = y; yy < y + size; yy++) {
        for (let xx = x; xx < x + size; xx++) {
          const i = (yy * N + xx) * 4;
          d[i] += k;
          d[i + 1] += k;
          d[i + 2] += k;
        }
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

type Painter = (ctx: CanvasRenderingContext2D, r: () => number) => void;

// The pictures are drawn as the flat map draws its buildings (art.ts): one
// clean colour with thin lines laid in courses, no grain or weathering, so
// the town in 3D keeps the look it had from above.

/** One flat colour over the whole picture. */
function flat(ctx: CanvasRenderingContext2D, v: number, warm = 0): void {
  ctx.fillStyle = grey(v, warm);
  ctx.fillRect(0, 0, N, N);
}

/** Straight lines in `color`, `width` pixels thick, each from (x0, y0) to (x1, y1), wrapping round the picture's edges. */
function strokes(ctx: CanvasRenderingContext2D, color: string, width: number, segments: [number, number, number, number][]): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  wrapped((dx, dy) => {
    for (const [x0, y0, x1, y1] of segments) {
      ctx.moveTo(x0 + dx, y0 + dy);
      ctx.lineTo(x1 + dx, y1 + dy);
    }
  });
  ctx.stroke();
}

/** Courses `rows` high, each cut into blocks `cols` to a course, every other course shifted half a block: the lines between them. */
function courses(rows: number, cols: number): [number, number, number, number][] {
  const h = N / rows;
  const w = N / cols;
  const out: [number, number, number, number][] = [];
  for (let k = 0; k < rows; k++) {
    out.push([0, k * h, N, k * h]);
    for (let i = 0; i < cols; i++) {
      const x = i * w + (k % 2 ? w / 2 : 0);
      out.push([x, k * h, x, (k + 1) * h]);
    }
  }
  return out;
}

/** The darker lines between logs and stones, and on roofs, as the flat map draws them. */
const SEAM = 'rgba(70, 40, 15, 0.42)';
const JOINT = 'rgba(45, 35, 25, 0.3)';

/** Logs one on another: a seam between, a little light along each top. */
const logs: Painter = (ctx) => {
  flat(ctx, 232, 4);
  const h = N / 4;
  strokes(ctx, 'rgba(255, 240, 210, 0.28)', 6, Array.from({ length: 4 }, (_, k) => [0, k * h + 10, N, k * h + 10] as [number, number, number, number]));
  strokes(ctx, SEAM, 12, Array.from({ length: 4 }, (_, k) => [0, k * h, N, k * h] as [number, number, number, number]));
};

/** Upright boards side by side. */
const planks: Painter = (ctx) => {
  flat(ctx, 234, 4);
  strokes(ctx, SEAM, 7, Array.from({ length: 6 }, (_, k) => [(k * N) / 6, 0, (k * N) / 6, N] as [number, number, number, number]));
};

/** Stone in courses, joints staggered. */
const stone: Painter = (ctx) => {
  flat(ctx, 234, -2);
  strokes(ctx, JOINT, 7, courses(8, 4));
};

/** Sandstone: bigger blocks. */
const ashlar: Painter = (ctx) => {
  flat(ctx, 236, 5);
  strokes(ctx, 'rgba(120, 75, 35, 0.3)', 6, courses(4, 2));
};

const brick: Painter = (ctx) => {
  flat(ctx, 232, 6);
  strokes(ctx, 'rgba(255, 245, 230, 0.6)', 6, courses(8, 4));
};

/** Ice blocks, the joints a light blue. */
const ice: Painter = (ctx) => {
  flat(ctx, 244, -6);
  strokes(ctx, 'rgba(90, 140, 180, 0.35)', 5, courses(8, 4));
};

const plaster: Painter = (ctx) => flat(ctx, 238, 3);

/** Thatch: straws running down the roof, every other one from a little lower, and a course line across. */
const thatch: Painter = (ctx) => {
  flat(ctx, 234, 6);
  const step = N / 6;
  const straws: [number, number, number, number][] = [];
  for (let k = 0; k < 6; k++) {
    const x = step / 2 + k * step;
    straws.push([x, k % 2 ? 26 : 10, x + 3, N - 6]);
  }
  strokes(ctx, 'rgba(110, 75, 25, 0.5)', 9, straws);
  strokes(ctx, 'rgba(110, 75, 25, 0.5)', 9, [[0, 0, N, 0]]);
};

/** Wooden shingles: courses along the eaves, the joints staggered. */
const shingles: Painter = (ctx) => {
  flat(ctx, 232, 5);
  strokes(ctx, 'rgba(60, 28, 10, 0.45)', 11, courses(2, 2));
};

/** Clay tiles: smaller courses. */
const tiles: Painter = (ctx) => {
  flat(ctx, 232, 4);
  strokes(ctx, 'rgba(70, 25, 10, 0.4)', 8, courses(4, 4));
};

/** Slate: courses of slates, the joints staggered. */
const slate: Painter = (ctx) => {
  flat(ctx, 232, -3);
  strokes(ctx, 'rgba(25, 35, 45, 0.35)', 8, courses(3, 2));
};

const clay: Painter = (ctx) => flat(ctx, 236, 5);

const snow: Painter = (ctx) => flat(ctx, 246, -3);

/** Paving: square slabs. */
const paving: Painter = (ctx) => {
  flat(ctx, 236, 2);
  strokes(ctx, 'rgba(60, 50, 40, 0.22)', 6, courses(4, 4));
};

/** Deck boards across the pier, their ends staggered. */
const deck: Painter = (ctx) => {
  flat(ctx, 232, 5);
  strokes(ctx, SEAM, 8, courses(8, 1));
};

/** Bark along a log (the picture's height runs along it): one clean colour, a line or two along. */
const bark: Painter = (ctx) => {
  flat(ctx, 232, 5);
  strokes(ctx, 'rgba(60, 35, 15, 0.2)', 6, [[N * 0.3, 0, N * 0.3, N], [N * 0.72, 0, N * 0.72, N]]);
};

/** A log's cut end: light wood, a ring in it, bark round the edge. */
const rings: Painter = (ctx) => {
  const c = N / 2;
  flat(ctx, 120, 8);
  ctx.fillStyle = grey(246, 8);
  ctx.beginPath();
  ctx.arc(c, c, c * 0.86, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(150, 100, 50, 0.4)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(c, c, c * 0.45, 0, Math.PI * 2);
  ctx.stroke();
};

/** Stone of a stone wall: each stone its own shape, so one clean colour. */
const rock: Painter = (ctx) => flat(ctx, 236, 0);

/** Sandstone blocks: one clean colour too. */
const grain: Painter = (ctx) => flat(ctx, 238, 5);

/** Palm poles standing side by side, with rings where the fronds grew. */
const poles: Painter = (ctx, r) => {
  const cols = 8;
  const w = N / cols;
  for (let k = 0; k < cols; k++) {
    const x = k * w;
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    const base = 220 + r() * 25;
    g.addColorStop(0, grey(base - 100, 8));
    g.addColorStop(0.25, grey(base - 10, 10));
    g.addColorStop(0.5, grey(base + 12, 10));
    g.addColorStop(0.85, grey(base - 35, 8));
    g.addColorStop(1, grey(base - 110, 6));
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, w, N);
    // Rings up the pole, closer and further.
    let y = r() * 20;
    while (y < N) {
      ctx.fillStyle = `rgba(60,40,15,${0.35 + r() * 0.2})`;
      ctx.fillRect(x + 2, y, w - 4, 2);
      ctx.fillStyle = 'rgba(255,245,220,0.25)';
      ctx.fillRect(x + 2, y + 2, w - 4, 1);
      y += 14 + r() * 12;
    }
  }
  speckle(ctx, r, 7);
};

/** Palm fronds laid in rows: long leaves fanning down the roof. */
const fronds: Painter = (ctx, r) => {
  ctx.fillStyle = grey(150, 0);
  ctx.fillRect(0, 0, N, N);
  const rows = 4;
  const h = N / rows;
  for (let k = 0; k < rows; k++) {
    for (let i = 0; i < 60; i++) {
      const x = r() * N;
      const y = k * h - 6;
      const v = 170 + r() * 80;
      const lean = (r() - 0.5) * 26;
      ctx.strokeStyle = grey(v, 2);
      ctx.lineWidth = 3 + r() * 3;
      wrapped((dx) => {
        ctx.beginPath();
        ctx.moveTo(x + dx, y);
        ctx.quadraticCurveTo(x + dx + lean / 2, y + h * 0.6, x + dx + lean, y + h + 8);
        ctx.stroke();
        // The midrib.
        ctx.strokeStyle = 'rgba(255,255,220,0.25)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.strokeStyle = grey(v, 2);
        ctx.lineWidth = 3 + r() * 3;
      });
    }
    const g = ctx.createLinearGradient(0, k * h + h - 12, 0, k * h + h);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(20,30,0,0.4)');
    ctx.fillStyle = g;
    ctx.fillRect(0, k * h + h - 12, N, 12);
  }
};

const PAINTERS: Record<Skin, Painter> = { logs, poles, planks, stone, ashlar, brick, ice, plaster, thatch, shingles, tiles, fronds, slate, clay, snow, paving, deck, bark, rings, rock, grain };

const made = new Map<Skin, { map: THREE.Texture; gain: number }>();

const linear = (v: number) => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

/**
 * The repeating picture of a skin, drawn the first time it is needed, and
 * how much to brighten a colour laid over it so that on the whole it looks as
 * light as the plain colour did.
 */
export function textureOf(skin: Skin): { map: THREE.Texture; gain: number } {
  const old = made.get(skin);
  if (old) return old;
  const canvas = document.createElement('canvas');
  canvas.width = N;
  canvas.height = N;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  PAINTERS[skin](ctx, rng(Object.keys(PAINTERS).indexOf(skin) * 7919 + 17));
  const d = ctx.getImageData(0, 0, N, N).data;
  let sum = 0;
  for (let i = 0; i < d.length; i += 4) sum += (linear(d[i]) + linear(d[i + 1]) + linear(d[i + 2])) / 3;
  const gain = Math.min(2.2, (N * N) / Math.max(1, sum));
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const out = { map: t, gain };
  made.set(skin, out);
  return out;
}

const UP = new THREE.Vector3(0, 1, 0);
const curved = new WeakSet<THREE.BufferGeometry>();

/** Marks shared round shapes (cylinders, cones, spheres) whose own wrap-around mapping is kept, only scaled. */
export function markCurved(g: THREE.BufferGeometry): void {
  curved.add(g);
}

const cache = new Map<string, THREE.BufferGeometry>();

/**
 * A copy of `geo` as scaled by `scale`, its picture laid on each face at the
 * skin's size: on a wall across and up, on a roof along the eaves and up the
 * slope, on flat tops east and south. Round shapes keep their own mapping,
 * repeated a whole number of times around.
 */
export function skinned(geo: THREE.BufferGeometry, scale: THREE.Vector3, skin: Skin, shared: boolean): THREE.BufferGeometry {
  const tile = TILE[skin];
  const key = shared ? `${geo.uuid}/${scale.x.toFixed(3)}/${scale.y.toFixed(3)}/${scale.z.toFixed(3)}/${tile}` : '';
  if (key) {
    const hit = cache.get(key);
    if (hit) return hit;
  }
  const out = shared ? geo.clone() : geo;
  const pos = out.getAttribute('position') as THREE.BufferAttribute;
  if (curved.has(geo)) {
    const uv = out.getAttribute('uv') as THREE.BufferAttribute;
    const around = Math.max(1, Math.round((Math.PI * Math.max(scale.x, scale.z)) / tile));
    const up = (scale.y * (geo.type === 'SphereGeometry' ? Math.PI / 2 : 1)) / tile;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * around, uv.getY(i) * up);
    uv.needsUpdate = true;
  } else {
    const nrm = out.getAttribute('normal') as THREE.BufferAttribute;
    const uvs = new Float32Array(pos.count * 2);
    const p = new THREE.Vector3();
    const n = new THREE.Vector3();
    const t = new THREE.Vector3();
    const b = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).multiply(scale);
      n.fromBufferAttribute(nrm, i).divide(scale).normalize();
      if (Math.abs(n.y) > 0.98) t.set(1, 0, 0);
      else t.crossVectors(UP, n).normalize();
      b.crossVectors(n, t).normalize();
      uvs[2 * i] = p.dot(t) / tile;
      uvs[2 * i + 1] = p.dot(b) / tile;
    }
    out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  }
  if (key) cache.set(key, out);
  return out;
}
