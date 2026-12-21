import * as THREE from 'three';

// What the walls and roofs of buildings in 3D are made of, drawn once as small
// pictures that repeat: logs of oak and fir, palm poles, boards, rubble stone,
// sandstone blocks, bricks, ice blocks and plaster for walls; thatch, wooden
// shingles, clay tiles, palm fronds, slate, packed clay and snow for roofs.
// Each picture is a pattern in greys (and a touch of warmth or cold) that the
// building's own colour is multiplied by, so every look keeps its colours and
// gains the grain of what it is built from.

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
  | 'deck';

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

/** Soft blotches: some lighter, some darker, for weathering. */
function blotches(ctx: CanvasRenderingContext2D, r: () => number, count: number, size: number, strength: number): void {
  for (let i = 0; i < count; i++) {
    const x = r() * N;
    const y = r() * N;
    const s = size * (0.5 + r());
    const light = r() < 0.5;
    wrapped((dx, dy) => {
      const g = ctx.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, s);
      g.addColorStop(0, light ? `rgba(255,255,255,${strength})` : `rgba(0,0,0,${strength})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x + dx - s, y + dy - s, 2 * s, 2 * s);
    });
  }
}

type Painter = (ctx: CanvasRenderingContext2D, r: () => number) => void;

/** Logs lying one on another: round in shade, bark streaks, a dark seam between. */
const logs: Painter = (ctx, r) => {
  const rows = 4;
  const h = N / rows;
  for (let k = 0; k < rows; k++) {
    const y = k * h;
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    const base = 215 + r() * 25;
    g.addColorStop(0, grey(base - 95, 4));
    g.addColorStop(0.18, grey(base - 20, 6));
    g.addColorStop(0.45, grey(base + 15, 6));
    g.addColorStop(0.8, grey(base - 25, 6));
    g.addColorStop(1, grey(base - 110, 4));
    ctx.fillStyle = g;
    ctx.fillRect(0, y, N, h);
    // Bark: short dark streaks along the log.
    for (let i = 0; i < 70; i++) {
      const sx = r() * N;
      const sy = y + h * (0.15 + r() * 0.7);
      const len = 10 + r() * 40;
      ctx.strokeStyle = `rgba(40,25,10,${0.15 + r() * 0.25})`;
      ctx.lineWidth = 1 + r() * 1.5;
      wrapped((dx) => {
        ctx.beginPath();
        ctx.moveTo(sx + dx, sy);
        ctx.lineTo(sx + dx + len, sy + (r() - 0.5) * 2);
        ctx.stroke();
      });
    }
    // A knot now and then.
    if (r() < 0.8) {
      const kx = r() * N;
      const ky = y + h * (0.35 + r() * 0.3);
      ctx.fillStyle = 'rgba(50,30,15,0.45)';
      wrapped((dx) => {
        ctx.beginPath();
        ctx.ellipse(kx + dx, ky, 5 + r() * 4, 3 + r() * 2, 0, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  }
  speckle(ctx, r, 8);
};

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

/** Upright boards: grain lines, a dark seam between, a nail at top and bottom. */
const planks: Painter = (ctx, r) => {
  const cols = 6;
  const w = Math.round(N / cols);
  for (let k = 0; k < cols; k++) {
    const x = k * w;
    const ww = k === cols - 1 ? N - x : w;
    ctx.fillStyle = grey(222 + r() * 26, 6);
    ctx.fillRect(x, 0, ww, N);
    for (let i = 0; i < 9; i++) {
      const gx = x + 3 + r() * (ww - 6);
      ctx.strokeStyle = `rgba(70,45,20,${0.1 + r() * 0.18})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      for (let y = 0; y <= N; y += 32) ctx.lineTo(gx + Math.sin(y / 30 + i) * 1.5, y);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(30,18,8,0.65)';
    ctx.fillRect(x, 0, 2, N);
    ctx.fillStyle = 'rgba(255,250,235,0.25)';
    ctx.fillRect(x + 2, 0, 1, N);
    ctx.fillStyle = 'rgba(40,40,45,0.6)';
    for (const ny of [24, N - 24]) ctx.fillRect(x + ww / 2 - 1.5, ny, 3, 3);
  }
  speckle(ctx, r, 6);
};

/** Courses of stones of every size, mortar between, each stone its own shade. */
function masonry(ctx: CanvasRenderingContext2D, r: () => number, rows: number[], width: () => number, rough: number, warm: number, mortar: string): void {
  ctx.fillStyle = mortar;
  ctx.fillRect(0, 0, N, N);
  let y = 0;
  for (const h of rows) {
    let x = r() * 40;
    const start = x;
    while (x < start + N) {
      let w = width();
      if (x + w > start + N - 12) w = start + N - x;
      const base = 205 + r() * 45;
      const sx = x;
      const sy = y;
      const shade = warm + (r() - 0.5) * 8;
      wrapped((dx, dy) => {
        const gap = 2.5;
        const x0 = sx + dx + gap;
        const y0 = sy + dy + gap;
        const ww = w - 2 * gap;
        const hh = h - 2 * gap;
        ctx.beginPath();
        ctx.roundRect(x0, y0, ww, hh, rough);
        const g = ctx.createLinearGradient(x0, y0, x0, y0 + hh);
        g.addColorStop(0, grey(base + 18, shade));
        g.addColorStop(0.6, grey(base, shade));
        g.addColorStop(1, grey(base - 40, shade));
        ctx.fillStyle = g;
        ctx.fill();
      });
      x += w;
    }
    y += h;
  }
}

const rowsOf = (r: () => number, min: number, max: number): number[] => {
  const rows: number[] = [];
  let left = N;
  while (left > 0) {
    let h = Math.round(min + r() * (max - min));
    if (left - h < min) h = left;
    rows.push(h);
    left -= h;
  }
  return rows;
};

const stone: Painter = (ctx, r) => {
  masonry(ctx, r, rowsOf(r, 28, 52), () => 34 + r() * 60, 10, -3, grey(120, -2));
  blotches(ctx, r, 14, 30, 0.08);
  speckle(ctx, r, 14, 2);
};

const ashlar: Painter = (ctx, r) => {
  masonry(ctx, r, [64, 64, 64, 64], () => 128, 2, 6, grey(160, 8));
  // Layers in the sandstone.
  for (let i = 0; i < 40; i++) {
    const y = r() * N;
    ctx.fillStyle = `rgba(120,80,40,${0.05 + r() * 0.07})`;
    ctx.fillRect(0, y, N, 1 + r() * 2);
  }
  speckle(ctx, r, 10);
};

const brick: Painter = (ctx, r) => {
  ctx.fillStyle = grey(200, 4);
  ctx.fillRect(0, 0, N, N);
  const h = 32;
  const w = 64;
  for (let k = 0; k < N / h; k++) {
    const off = k % 2 ? w / 2 : 0;
    for (let x = -w; x < N + w; x += w) {
      const base = 185 + r() * 50;
      ctx.fillStyle = grey(base, 10);
      ctx.fillRect(x + off + 2, k * h + 2, w - 4, h - 4);
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(x + off + 2, k * h + h - 7, w - 4, 5);
    }
  }
  speckle(ctx, r, 12);
};

const ice: Painter = (ctx, r) => {
  ctx.fillStyle = grey(190, -10);
  ctx.fillRect(0, 0, N, N);
  const h = 64;
  for (let k = 0; k < N / h; k++) {
    const off = k % 2 ? 64 : 0;
    for (let x = -128; x < N + 128; x += 128) {
      const g = ctx.createLinearGradient(x + off, k * h, x + off + 128, k * h + h);
      g.addColorStop(0, grey(255, -6));
      g.addColorStop(0.5, grey(238, -10));
      g.addColorStop(1, grey(222, -14));
      ctx.fillStyle = g;
      ctx.fillRect(x + off + 2, k * h + 2, 124, h - 4);
    }
  }
  // Cracks and glints.
  for (let i = 0; i < 22; i++) {
    let x = r() * N;
    let y = r() * N;
    ctx.strokeStyle = `rgba(90,130,170,${0.18 + r() * 0.2})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 4; s++) {
      x += (r() - 0.5) * 24;
      y += (r() - 0.5) * 24;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  blotches(ctx, r, 10, 26, 0.12);
};

const plaster: Painter = (ctx, r) => {
  ctx.fillStyle = grey(236, 3);
  ctx.fillRect(0, 0, N, N);
  blotches(ctx, r, 30, 40, 0.07);
  // Where the plaster has come off, the wattle shows.
  for (let i = 0; i < 3; i++) {
    const x = r() * N;
    const y = r() * N;
    const w = 20 + r() * 26;
    const h = 12 + r() * 14;
    wrapped((dx, dy) => {
      ctx.fillStyle = 'rgba(110,80,50,0.35)';
      ctx.beginPath();
      ctx.ellipse(x + dx, y + dy, w / 2, h / 2, r() * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(80,55,30,0.35)';
      for (let k = -2; k <= 2; k++) {
        ctx.beginPath();
        ctx.moveTo(x + dx - w / 3, y + dy + k * 3);
        ctx.lineTo(x + dx + w / 3, y + dy + k * 3);
        ctx.stroke();
      }
    });
  }
  speckle(ctx, r, 9, 2);
};

/** Thatch: straws running down the roof, laid in layers, each layer's edge in shade. */
const thatch: Painter = (ctx, r) => {
  ctx.fillStyle = grey(200, 6);
  ctx.fillRect(0, 0, N, N);
  const layers = 4;
  const h = N / layers;
  for (let k = 0; k < layers; k++) {
    const y = k * h;
    for (let i = 0; i < 520; i++) {
      const x = r() * N;
      const len = h * (0.6 + r() * 0.6);
      const v = 170 + r() * 85;
      ctx.strokeStyle = grey(v, 10);
      ctx.lineWidth = 1 + r() * 1.2;
      const lean = (r() - 0.5) * 6;
      wrapped((dx) => {
        ctx.beginPath();
        ctx.moveTo(x + dx, y - 4);
        ctx.lineTo(x + dx + lean, y + len);
        ctx.stroke();
      });
    }
    const g = ctx.createLinearGradient(0, y + h - 14, 0, y + h);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(40,25,5,0.45)');
    ctx.fillStyle = g;
    ctx.fillRect(0, y + h - 14, N, 14);
  }
};

/** Wooden shingles in rows, each overlapping the one below, its own shade and a dark lower edge. */
const shingles: Painter = (ctx, r) => {
  const rows = 8;
  const h = N / rows;
  ctx.fillStyle = grey(110, 4);
  ctx.fillRect(0, 0, N, N);
  for (let k = 0; k < rows; k++) {
    let x = -r() * 30;
    while (x < N) {
      const w = 22 + r() * 18;
      const v = 190 + r() * 60;
      const sx = x;
      wrapped((dx) => {
        const g = ctx.createLinearGradient(0, k * h, 0, k * h + h);
        g.addColorStop(0, grey(v - 30, 6));
        g.addColorStop(0.7, grey(v, 6));
        g.addColorStop(1, grey(v - 70, 4));
        ctx.fillStyle = g;
        ctx.fillRect(sx + dx + 1, k * h, w - 2, h - 2);
        ctx.strokeStyle = 'rgba(60,40,20,0.2)';
        ctx.beginPath();
        ctx.moveTo(sx + dx + w * 0.4, k * h + 2);
        ctx.lineTo(sx + dx + w * 0.4, k * h + h - 4);
        ctx.stroke();
      });
      x += w;
    }
  }
  speckle(ctx, r, 7);
};

/** Clay tiles: rows of half-round tiles, light on their crowns, dark between. */
const tiles: Painter = (ctx, r) => {
  const rows = 8;
  const h = N / rows;
  const w = 32;
  for (let k = 0; k < rows; k++) {
    for (let x = 0; x < N; x += w) {
      const v = 205 + r() * 45;
      const g = ctx.createLinearGradient(x, 0, x + w, 0);
      g.addColorStop(0, grey(v - 90, 8));
      g.addColorStop(0.3, grey(v, 10));
      g.addColorStop(0.55, grey(v + 15, 10));
      g.addColorStop(1, grey(v - 80, 8));
      ctx.fillStyle = g;
      ctx.fillRect(x, k * h, w, h);
      ctx.fillStyle = 'rgba(30,10,0,0.35)';
      ctx.fillRect(x, k * h + h - 4, w, 4);
    }
  }
  speckle(ctx, r, 8);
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

/** Slate: thin rectangular slates in staggered rows. */
const slate: Painter = (ctx, r) => {
  ctx.fillStyle = grey(95, -4);
  ctx.fillRect(0, 0, N, N);
  const rows = 8;
  const h = N / rows;
  const w = 42.67;
  for (let k = 0; k < rows; k++) {
    const off = k % 2 ? w / 2 : 0;
    for (let i = -1; i < 7; i++) {
      const x = off + i * w;
      const v = 195 + r() * 55;
      const g = ctx.createLinearGradient(0, k * h, 0, k * h + h);
      g.addColorStop(0, grey(v - 20, -5));
      g.addColorStop(0.8, grey(v, -5));
      g.addColorStop(1, grey(v - 60, -5));
      ctx.fillStyle = g;
      ctx.fillRect(x + 1.5, k * h + 1, w - 3, h - 3);
    }
  }
  speckle(ctx, r, 10);
};

const clay: Painter = (ctx, r) => {
  ctx.fillStyle = grey(228, 6);
  ctx.fillRect(0, 0, N, N);
  blotches(ctx, r, 40, 34, 0.08);
  for (let i = 0; i < 16; i++) {
    let x = r() * N;
    let y = r() * N;
    ctx.strokeStyle = 'rgba(80,50,20,0.2)';
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 3; s++) {
      x += (r() - 0.5) * 30;
      y += (r() - 0.5) * 30;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  speckle(ctx, r, 12, 2);
};

const snow: Painter = (ctx, r) => {
  ctx.fillStyle = grey(244, -4);
  ctx.fillRect(0, 0, N, N);
  blotches(ctx, r, 40, 30, 0.07);
  speckle(ctx, r, 6, 2);
};

const paving: Painter = (ctx, r) => {
  masonry(ctx, r, [64, 64, 64, 64], () => 64, 4, 2, grey(170, 2));
  speckle(ctx, r, 10, 2);
};

/** Deck boards across the pier. */
const deck: Painter = (ctx, r) => {
  const rows = 8;
  const h = N / rows;
  for (let k = 0; k < rows; k++) {
    ctx.fillStyle = grey(215 + r() * 35, 6);
    ctx.fillRect(0, k * h, N, h);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = `rgba(70,45,20,${0.08 + r() * 0.12})`;
      ctx.fillRect(0, k * h + 3 + r() * (h - 6), N, 1);
    }
    ctx.fillStyle = 'rgba(25,15,5,0.6)';
    ctx.fillRect(0, k * h, N, 2);
    // Board ends, staggered.
    const end = r() * N;
    ctx.fillRect(end, k * h, 2, h);
  }
  speckle(ctx, r, 6);
};

const PAINTERS: Record<Skin, Painter> = { logs, poles, planks, stone, ashlar, brick, ice, plaster, thatch, shingles, tiles, fronds, slate, clay, snow, paving, deck };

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
