import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { skinned } from './textures3d';

// Walls built of what they are built of: a log house of logs laid one on
// another, notched together at the corners with their ends sticking out; a
// stone house of stones in even courses, mortar showing between them (bigger
// squared blocks for sandstone). Every shape is put together once for each size of building and
// kept: houses of one size share it.

/** How thick a log is: six to a storey. */
export const LOG = 0.06;
/** How far log ends stick out past the corners. */
const OVERHANG = 0.05;

/** Numbers 0–1 one after another from `seed`, the same every time. */
function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const logSide = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);
logSide.rotateZ(Math.PI / 2);
const logEnd = new THREE.CircleGeometry(1, 8);

const logCache = new Map<string, { sides: THREE.BufferGeometry; ends: THREE.BufferGeometry }>();

/**
 * The logs of a log house's walls round a w × d floor, `h` tall, from the
 * floor's middle: the logs of the north and south walls and of the east and
 * west walls lie half a log apart in height, as they are notched together.
 * Bark and cut ends apart, for their own pictures.
 */
export function logWalls(w: number, h: number, d: number, variant: number): { sides: THREE.BufferGeometry; ends: THREE.BufferGeometry } {
  const key = `${w.toFixed(3)}/${h.toFixed(3)}/${d.toFixed(3)}/${variant}`;
  const hit = logCache.get(key);
  if (hit) return hit;
  const rnd = random(variant * 7919 + Math.round(w * 1000) * 31 + Math.round(d * 1000));
  const sides: THREE.BufferGeometry[] = [];
  const ends: THREE.BufferGeometry[] = [];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const size = new THREE.Vector3();
  const at = new THREE.Vector3();
  const along = new THREE.Quaternion();
  const across = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
  const courses = Math.max(1, Math.round(h / LOG));
  const r0 = LOG / 2;
  const log = (x: number, y: number, z: number, len: number, alongX: boolean) => {
    const r = r0 * (0.94 + rnd() * 0.12);
    const l = len + (rnd() - 0.5) * 0.03;
    q.copy(alongX ? along : across);
    // The side, its bark picture repeated along it.
    const side = logSide.clone();
    const uv = side.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i), uv.getY(i) * (l / 0.3));
    m.compose(at.set(x, y, z), q, size.set(l, r, r));
    side.applyMatrix4(m);
    sides.push(side);
    // Its two cut ends, facing out along it.
    for (const e of [-1, 1]) {
      const end = logEnd.clone();
      if (alongX) {
        end.rotateY((e * Math.PI) / 2);
        end.scale(1, r, r);
        end.translate(x + (e * l) / 2, y, z);
      } else {
        if (e < 0) end.rotateY(Math.PI);
        end.scale(r, r, 1);
        end.translate(x, y, z + (e * l) / 2);
      }
      ends.push(end);
    }
  };
  for (let k = 0; k < courses; k++) {
    const y = r0 + k * LOG;
    log(0, y, -d / 2 + r0, w + 2 * OVERHANG, true);
    log(0, y, d / 2 - r0, w + 2 * OVERHANG, true);
    if (y + LOG / 2 + r0 <= h + r0) {
      log(-w / 2 + r0, y + LOG / 2, 0, d + 2 * OVERHANG, false);
      log(w / 2 - r0, y + LOG / 2, 0, d + 2 * OVERHANG, false);
    }
  }
  const out = { sides: mergeGeometries(sides)!, ends: mergeGeometries(ends)! };
  for (const g of [...sides, ...ends]) g.dispose();
  logCache.set(key, out);
  return out;
}

const stoneCache = new Map<string, THREE.BufferGeometry>();
const unitBox = new THREE.BoxGeometry(1, 1, 1);

/**
 * The stones of a stone house's walls round a w × d floor, `h` tall, from
 * the floor's middle, as one shape with a shade for each stone (its vertex
 * colours) and its grain laid on each face: stones in even courses (`squared`
 * false), or bigger squared blocks (sandstone), their joints staggered. The mortar behind them is the walls' own core (see
 * Maker.stoneWalls).
 */
export function stoneWalls(w: number, h: number, d: number, squared: boolean, variant: number): THREE.BufferGeometry {
  const key = `${w.toFixed(3)}/${h.toFixed(3)}/${d.toFixed(3)}/${squared}/${variant}`;
  const hit = stoneCache.get(key);
  if (hit) return hit;
  const rnd = random(variant * 104729 + Math.round(w * 1000) * 17 + Math.round(d * 1000) + (squared ? 1 : 0));
  const parts: THREE.BufferGeometry[] = [];
  const depth = 0.045;
  const gap = squared ? 0.006 : 0.008;
  const stone = (cx: number, cy: number, cz: number, sx: number, sy: number, sz: number) => {
    const g = unitBox.clone();
    g.scale(Math.max(0.01, sx - gap), Math.max(0.01, sy - gap), Math.max(0.01, sz - gap));
    g.translate(cx, cy, cz);
    // Near enough one colour, as the flat map draws a stone wall: each stone only a touch lighter or darker.
    const shade = 0.95 + rnd() * 0.08;
    const warm = squared ? (rnd() - 0.5) * 0.03 : 0;
    const n = g.getAttribute('position').count;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      colors[3 * i] = shade + warm;
      colors[3 * i + 1] = shade;
      colors[3 * i + 2] = shade - warm;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    parts.push(g);
  };
  // One wall: its stones along `len` (from -len/2), course by course; `place` puts a stone of it where it goes.
  const wall = (len: number, place: (along: number, y: number, size: number, tall: number, out: number) => void, shift: number) => {
    // Even courses, as many as fit the wall's height.
    const rows = Math.max(1, Math.round(h / (squared ? 0.075 : 0.056)));
    const tall = h / rows;
    const block = squared ? 0.16 : 0.12;
    for (let row = 0, y = 0; row < rows; row++, y += tall) {
      let a = -len / 2;
      // Joints staggered course by course.
      let first = (row % 2 ? block / 2 : block) + shift;
      while (a < len / 2 - 0.005) {
        let size = first || block * (0.9 + rnd() * 0.2);
        first = 0;
        if (a + size > len / 2 - 0.03) size = len / 2 - a;
        const out = rnd() * 0.004;
        place(a + size / 2, y + tall / 2, size, tall, out);
        a += size;
      }
    }
  };
  // North and south walls the whole width, east and west between them.
  wall(w, (a, y, size, tall, out) => stone(a, y, -d / 2 + depth / 2 - out / 2, size, tall, depth + out), 0);
  wall(w, (a, y, size, tall, out) => stone(a, y, d / 2 - depth / 2 + out / 2, size, tall, depth + out), squared ? 0.04 : 0.02);
  wall(d - 2 * depth, (a, y, size, tall, out) => stone(-w / 2 + depth / 2 - out / 2, y, a, depth + out, tall, size), squared ? 0.02 : 0.03);
  wall(d - 2 * depth, (a, y, size, tall, out) => stone(w / 2 - depth / 2 + out / 2, y, a, depth + out, tall, size), squared ? 0.06 : 0.01);
  const merged = mergeGeometries(parts)!;
  for (const g of parts) g.dispose();
  skinned(merged, new THREE.Vector3(1, 1, 1), squared ? 'grain' : 'rock', false);
  stoneCache.set(key, merged);
  return merged;
}
