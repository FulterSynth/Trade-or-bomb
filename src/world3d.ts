import * as THREE from 'three';
import type { Camera } from './camera';
import { portBox, workBox, farmBox, SHOP_BOX, SAWMILL_BOX, type Box } from './buildings';
import { wrapDx } from './territory';
import { GRID_COLS } from './config';
import { windowsOf, type WindowPlan } from './windows';
import type { ForestHall, TreeLayer } from './forest';
import { Trees3D } from './trees3d';
import { textureOf, skinned, markCurved, type Skin } from './textures3d';
import { LOG, logWalls, stoneWalls } from './walls3d';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// The world in 3D: buildings, trees, boulders and people stand on the flat
// map (drawn by renderer.ts on the canvas under this one) as solid shapes,
// lit by a low sun from the south-west, seen by the same camera (camera.ts:
// it leans, turns, and sees in parallel lines). One unit is one cell; x runs
// east, z south and y up. Everything is placed relative to the camera, so
// the copy of a place nearest to it across the date line is the one drawn.

/** A cell's number in Solids.clear. */
export const worldCell = (col: number, row: number) => row * GRID_COLS + (((col % GRID_COLS) + GRID_COLS) % GRID_COLS);

/** How tall one storey is, in cells. */
export const STOREY_H = 0.36;

export type Rgb = [number, number, number];

/** A town hall: its square of 3 × 3 cells from (col, row), its country's colours, and its door's side (0 north … 3 west). */
export interface SolidHall {
  key: string;
  col: number;
  row: number;
  color: Rgb;
  inner: Rgb;
  door: number;
  alpha: number;
  /** Of a town in ruins: how far it has fallen apart (see ruins.ts), 0 as left. */
  stage?: number;
}

/** How a home is built (art.ts homeLook): 1 grass, 2 desert, 3 tundra, 4 oak, 5 fir, 6 palm, 7 stone. */
export interface SolidHome {
  key: string;
  col: number;
  row: number;
  w: number;
  h: number;
  look: number;
  /** In the tundra: snow on the roof. */
  snowy: boolean;
  door: number;
  seed: number;
  /** The windows its player set (see windows.ts); null: its people choose. */
  windows: string | null;
  /** Of a town in ruins: how far it has fallen apart (see ruins.ts). */
  stage?: number;
}

/** A shop on a cell of commercial zone. */
export interface SolidShop {
  col: number;
  row: number;
  seed: number;
}

/** A working building: farm, sawmill, mill, bakery or pier. */
export interface SolidWork {
  key: string;
  kind: string;
  col: number;
  row: number;
  w: number;
  h: number;
  /** Being built: how far along (0–1); -1 built. */
  progress: number;
  material: number;
  door: number;
  /** A pier: the side made fast to the shore. */
  shore?: number;
  /** Old farms and sawmills of a fixed shape. */
  old: boolean;
  windows: string | null;
  /** Of a town in ruins: how far it has fallen apart (see ruins.ts). */
  stage?: number;
  /** What it built inside and round it (see mods.ts). */
  props?: SolidProp[];
}

/**
 * One work place or helper a working building built (see mods.ts): its
 * character ('in' and 'out' the first kinds inside and out of doors, 'pen'
 * a farm's animal pen, else the modification's own), its cell from the
 * building's north-west corner (-1 and w/h round it), whether out of doors,
 * and on open water.
 */
export interface SolidProp {
  id: string;
  c: number;
  r: number;
  outside: boolean;
  water: boolean;
}

/** A thing lying about: where (cells), its kind (items.ts), how turned, and its place in its pile of three (-1 lying loose). */
export interface SolidThing {
  x: number;
  y: number;
  kind: number;
  angle: number;
  pile: number;
}

/** A home being built on a residential plot: its cells and how far along (0–1). */
export interface SolidSite {
  key: string;
  col: number;
  row: number;
  w: number;
  h: number;
  progress: number;
}

/** Someone out and about: where (cells), job, what they carry, how big, pale and hungry, how faint, and their country's colour. */
export interface SolidPerson {
  x: number;
  y: number;
  job: number;
  load: number;
  work: boolean;
  bob: number;
  size: number;
  pale: number;
  alpha: number;
  hunger: number;
  nation: Rgb;
}

/** What stands on the map: kept between frames (the flat map lists it when it draws), but for the people. */
/**
 * What stands round a homestead (homestead.ts): its fence (cells from the
 * hall's middle and the side, 0 north…3 west), gate, flowers, the clumps of
 * them along the path and a bench (cells, the bench's side of the house).
 */
export interface SolidYard {
  key: string;
  col: number;
  row: number;
  fence: [number, number, number][];
  gate: [number, number, number] | null;
  level: number;
  flowers: [number, number][];
  beds: [number, number][];
  bench: [number, number, number] | null;
  seed: number;
}

export interface Solids {
  halls: SolidHall[];
  homes: SolidHome[];
  shops: SolidShop[];
  works: SolidWork[];
  people: SolidPerson[];
  things: SolidThing[];
  sites: SolidSite[];
  yards: SolidYard[];
  /** Work places someone works at now: `<building key>#<prop index>` (or `#old` for an old mill or bakery). */
  busy: Set<string>;
  /** Cells where no tree stands in 3D (see worldCell): homesteads and what was built round buildings. */
  clear: Set<number>;
  /** Roofs off: the insides show. */
  open: boolean;
  /** The trees of the land, when they stand in 3D (close up), and the countries whose felling they show. */
  trees: TreeLayer | null;
  forest: ForestHall[];
  /** Bumped whenever the lists of buildings change. */
  version: number;
}

export const emptySolids = (): Solids => ({ halls: [], homes: [], shops: [], works: [], people: [], things: [], sites: [], yards: [], busy: new Set(), clear: new Set(), open: false, trees: null, forest: [], version: 0 });

const JOB_COLORS = ['#3a4652', '#2f7bd6', '#ef8a1f', '#8a5a3c', '#7b4fc9'];
/** Walls, roofs and doors of each look of home (colours as in art.ts). */
const HOME_LOOKS: Record<number, { wall: string; roof: string; door: string; roofKind: RoofKind; glass: string } & Skins> = {
  1: { wall: '#e9d8b4', roof: '#d9a957', door: '#4a3020', roofKind: 'hip', glass: '#3d4f5e', walls: 'plaster', top: 'thatch' },
  2: { wall: '#ddb07a', roof: '#e2b77d', door: '#6b4423', roofKind: 'flat', glass: '#3a2c22', walls: 'ashlar', top: 'clay' },
  3: { wall: '#cfe6f3', roof: '#e4f3fb', door: '#4f7389', roofKind: 'dome', glass: '#7fb3d0', walls: 'ice', top: 'snow' },
  4: { wall: '#7a4c2c', roof: '#d9a957', door: '#3a2414', roofKind: 'hip', glass: '#2f3b45', walls: 'logs', top: 'thatch' },
  5: { wall: '#b98050', roof: '#a2603a', door: '#4a2c18', roofKind: 'gable', glass: '#33424f', walls: 'logs', top: 'shingles' },
  6: { wall: '#cdb487', roof: '#a9b862', door: '#5c4630', roofKind: 'steep', glass: '#3a3226', walls: 'poles', top: 'fronds' },
  7: { wall: '#a8a39a', roof: '#76838f', door: '#3e3a36', roofKind: 'gable', glass: '#33414d', walls: 'stone', top: 'slate' },
};

/** What walls and roof are made of (textures3d.ts). */
interface Skins {
  walls: Skin;
  top: Skin;
}

/** Working buildings by material (looks.ts: 1 oak, 2 fir, 3 palm, 4 stone, 5 sandstone): walls, roof. */
const MATERIAL_LOOKS: Record<number, { wall: string; roof: string; roofKind: RoofKind } & Skins> = {
  1: { wall: '#6f4528', roof: '#d9a957', roofKind: 'hip', walls: 'logs', top: 'thatch' },
  2: { wall: '#b77d4b', roof: '#a2603a', roofKind: 'gable', walls: 'logs', top: 'shingles' },
  3: { wall: '#c4aa7a', roof: '#a9b862', roofKind: 'steep', walls: 'poles', top: 'fronds' },
  4: { wall: '#8b8780', roof: '#76838f', roofKind: 'gable', walls: 'stone', top: 'slate' },
  5: { wall: '#cf9a5f', roof: '#e2b77d', roofKind: 'flat', walls: 'ashlar', top: 'clay' },
};
/** And of no material picked, by kind. */
const KIND_LOOKS: Record<string, { wall: string; roof: string; roofKind: RoofKind } & Skins> = {
  farm: { wall: '#8a5a34', roof: '#c8463c', roofKind: 'gable', walls: 'logs', top: 'shingles' },
  sawmill: { wall: '#8a5a34', roof: '#7d5a3c', roofKind: 'gable', walls: 'logs', top: 'shingles' },
  mill: { wall: '#a8a39a', roof: '#8a8f96', roofKind: 'gable', walls: 'stone', top: 'slate' },
  bakery: { wall: '#b0a89a', roof: '#c9a160', roofKind: 'gable', walls: 'stone', top: 'thatch' },
  port: { wall: '#8a6a48', roof: '#41657a', roofKind: 'gable', walls: 'logs', top: 'shingles' },
};

type RoofKind = 'hip' | 'gable' | 'steep' | 'flat' | 'dome';

/** Stages of a town in ruins (see ruins.ts): the roofs fall in, the walls break, and at last only low walls stand. */
const ROOFLESS = 3;
const BROKEN = 4;
const FALLEN = 5;
/** The dust over a town in ruins, and how much of it there is at each stage. */
const DUST = '#8f8676';
const DUST_MIX = [0, 0.16, 0.28, 0.36, 0.44, 0.5];

/** A sheet on the ground, darkest in the middle and fading at its edges: the shade at a building's foot. */
const footGeometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
let foot: THREE.Material | null = null;
function footMaterial(): THREE.Material {
  if (foot) return foot;
  const n = 64;
  const canvas = document.createElement('canvas');
  canvas.width = n;
  canvas.height = n;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(n, n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      // Rounded-box falloff: full inside, fading over the outer fifth.
      const dx = Math.max(0, Math.abs(x + 0.5 - n / 2) / (n / 2) - 0.62) / 0.38;
      const dy = Math.max(0, Math.abs(y + 0.5 - n / 2) / (n / 2) - 0.62) / 0.38;
      const t = Math.min(1, Math.hypot(dx, dy));
      img.data[(y * n + x) * 4 + 3] = Math.round(255 * (1 - t) ** 2);
    }
  }
  ctx.putImageData(img, 0, 0);
  const map = new THREE.CanvasTexture(canvas);
  foot = new THREE.MeshBasicMaterial({ color: 0x1d2414, map, transparent: true, opacity: 0.3, depthWrite: false });
  return foot;
}

/** A number from a text, the same every time. */
function seedOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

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

/** How a working building looks: walls, roof and what they are made of. */
type Look = { wall: string; roof: string; roofKind: RoofKind } & Skins;


/**
 * Where the sun is, as the camera looks: from the left of the screen and a
 * little beyond, fairly high, so shadows fall to the right and towards the
 * viewer, where they show, however the map is turned.
 */
const SUN_LEFT = 0.75;
const SUN_BEYOND = 0.35;
const SUN_UP = 1.05;

/** Cached materials, one per colour, what it is made of, and see-through or not. */
class Paints {
  private readonly cache = new Map<string, THREE.Material>();
  get(color: string | Rgb, alpha = 1, skin?: Skin, shaded = false): THREE.Material {
    const hex = typeof color === 'string' ? color : css(color);
    const key = `${hex}/${alpha}/${skin ?? ''}/${shaded}`;
    let m = this.cache.get(key);
    if (!m) {
      const c = new THREE.Color(hex);
      const tex = skin ? textureOf(skin) : null;
      if (tex) c.multiplyScalar(tex.gain);
      // `shaded`: each part its own shade too (vertex colours, as the stones of a wall).
      m = new THREE.MeshLambertMaterial({ color: c, map: tex?.map ?? null, transparent: alpha < 1, opacity: alpha, flatShading: true, vertexColors: shaded });
      m.userData = { hex, alpha, skin, shaded };
      this.cache.set(key, m);
    }
    return m;
  }
}

/** A roof over a w × d box (x along w, z along d), `h` tall, its ridge along the longer side. */
function roofGeometry(kind: RoofKind, w: number, d: number, h: number): THREE.BufferGeometry {
  if (kind === 'dome') {
    const g = new THREE.SphereGeometry(0.5, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    g.scale(w, h * 2, d);
    return g;
  }
  if (kind === 'flat') {
    const g = new THREE.BoxGeometry(w, 0.05, d);
    g.translate(0, 0.025, 0);
    return g;
  }
  const along = w >= d;
  const L = along ? w : d;
  const S = along ? d : w;
  // Hip: the ridge is shorter than the roof; gable: it runs its whole length.
  const inset = kind === 'gable' ? 0 : Math.min(L / 2, S / 2) * (kind === 'steep' ? 0.9 : 0.8);
  const r = L / 2 - inset;
  // In (along, across, up) then turned.
  const P = [
    [-L / 2, -S / 2, 0],
    [L / 2, -S / 2, 0],
    [L / 2, S / 2, 0],
    [-L / 2, S / 2, 0],
    [-r, 0, h],
    [r, 0, h],
  ];
  const tris = [
    [0, 1, 5], [0, 5, 4],
    [2, 3, 4], [2, 4, 5],
    [1, 2, 5],
    [3, 0, 4],
    [0, 3, 2], [0, 2, 1],
  ];
  const pos: number[] = [];
  for (const t of tris) {
    for (const k of t) {
      const [a, c, y] = P[k];
      if (along) pos.push(a, y, c);
      else pos.push(c, y, a);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  // Faces wound either way: both sides drawn below; normals point out of the middle.
  g.computeVertexNormals();
  fixNormals(g);
  return g;
}

/**
 * The trim along a roof's edges, as the flat map draws it (art.ts
 * materialRoof): a light or dark line along the ridge, and for all but
 * thatch along the eaves and down the hips and gable ends too.
 */
const TRIMS: Partial<Record<Skin, string>> = {
  thatch: '#7a5230',
  shingles: '#f2e6d2',
  tiles: '#f2e6d2',
  fronds: '#8a7552',
  slate: '#dfe5ea',
  clay: '#d29c62',
};
const trimBeam = new THREE.BoxGeometry(1, 1, 1);
const trimCache = new Map<string, THREE.BufferGeometry>();

/** The trim of a roof of `kind` over w × d, `h` tall (see roofGeometry), its ridge only for `ridgeOnly`. */
function trimGeometry(kind: RoofKind, w: number, d: number, h: number, ridgeOnly: boolean): THREE.BufferGeometry | null {
  const key = `${kind}/${w.toFixed(3)}/${d.toFixed(3)}/${h.toFixed(3)}/${ridgeOnly}`;
  const hit = trimCache.get(key);
  if (hit) return hit;
  const parts: THREE.BufferGeometry[] = [];
  const beam = (a: THREE.Vector3, b: THREE.Vector3, t: number) => {
    const len = a.distanceTo(b);
    if (len < 0.01) return;
    const g = trimBeam.clone();
    g.scale(t, t, len + t);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), b.clone().sub(a).normalize()));
    g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    parts.push(g);
  };
  if (kind === 'flat') {
    // A parapet round the flat roof.
    const t = 0.05;
    const y = 0.05 + t / 2;
    for (const [x0, z0, x1, z1] of [[-w / 2, -d / 2, w / 2, -d / 2], [w / 2, -d / 2, w / 2, d / 2], [w / 2, d / 2, -w / 2, d / 2], [-w / 2, d / 2, -w / 2, -d / 2]]) {
      const inX = x0 === x1 ? -Math.sign(x0) * (t / 2) : 0;
      const inZ = z0 === z1 ? -Math.sign(z0) * (t / 2) : 0;
      beam(new THREE.Vector3(x0 + inX, y, z0 + inZ), new THREE.Vector3(x1 + inX, y, z1 + inZ), t);
    }
  } else if (kind !== 'dome') {
    const along = w >= d;
    const L = along ? w : d;
    const S = along ? d : w;
    const inset = kind === 'gable' ? 0 : Math.min(L / 2, S / 2) * (kind === 'steep' ? 0.9 : 0.8);
    const r = L / 2 - inset;
    const P = (a: number, c: number, y: number) => (along ? new THREE.Vector3(a, y, c) : new THREE.Vector3(c, y, a));
    const corners = [P(-L / 2, -S / 2, 0), P(L / 2, -S / 2, 0), P(L / 2, S / 2, 0), P(-L / 2, S / 2, 0)];
    const ends = [P(-r, 0, h), P(r, 0, h)];
    beam(ends[0], ends[1], ridgeOnly ? 0.05 : 0.035);
    if (!ridgeOnly) {
      for (let k = 0; k < 4; k++) beam(corners[k], corners[(k + 1) % 4], 0.024);
      beam(corners[0], ends[0], 0.026);
      beam(corners[3], ends[0], 0.026);
      beam(corners[1], ends[1], 0.026);
      beam(corners[2], ends[1], 0.026);
    }
  }
  if (!parts.length) return null;
  const merged = mergeGeometries(parts)!;
  for (const g of parts) g.dispose();
  trimCache.set(key, merged);
  return merged;
}

/** Points every face's normal away from the middle of the shape (y up), whatever way it was wound. */
function fixNormals(g: THREE.BufferGeometry): void {
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  const n = g.getAttribute('normal') as THREE.BufferAttribute;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const mid = new THREE.Vector3();
  const nrm = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1);
    c.fromBufferAttribute(p, i + 2);
    nrm.subVectors(c, b).cross(a.clone().sub(b)).normalize();
    mid.copy(a).add(b).add(c).divideScalar(3);
    mid.y -= 0.0001;
    if (nrm.dot(mid) < 0) nrm.negate();
    for (let k = 0; k < 3; k++) n.setXYZ(i + k, nrm.x, nrm.y, nrm.z);
  }
  n.needsUpdate = true;
}

const unitBox: THREE.BufferGeometry = new THREE.BoxGeometry(1, 1, 1);
unitBox.translate(0, 0.5, 0);
const unitCylinder = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
unitCylinder.translate(0, 0.5, 0);
const unitCone = new THREE.ConeGeometry(0.5, 1, 12);
unitCone.translate(0, 0.5, 0);
const unitSphere = new THREE.SphereGeometry(0.5, 12, 8);
for (const g of [unitCylinder, unitCone, unitSphere]) markCurved(g);
/** A pediment: a triangle of width 1 and height 1 standing on y = 0, 1 deep (along z) from its middle. */
const pediment = (() => {
  const t = new THREE.Shape();
  t.moveTo(-0.5, 0);
  t.lineTo(0.5, 0);
  t.lineTo(0, 1);
  t.closePath();
  const g = new THREE.ExtrudeGeometry(t, { depth: 1, bevelEnabled: false });
  g.translate(0, 0, -0.5);
  return g;
})();
/** A round plate (a clock face, a round window), 1 across, facing south, 1 thick. */
const roundel = new THREE.CylinderGeometry(0.5, 0.5, 1, 24).rotateX(Math.PI / 2);
/** A dome a little swelling at its foot, 1 across and 1 high, standing on y = 0. */
const bellDome = new THREE.LatheGeometry(
  Array.from({ length: 10 }, (_, k) => {
    const t = k / 9;
    const a = (t * Math.PI) / 2;
    return new THREE.Vector2(Math.max(0.001, 0.5 * Math.cos(a) * (1 + 0.12 * Math.sin(a * 2))), Math.sin(a));
  }),
  16,
);


/** Builds the shapes of things, from shared geometry and paints. */
class Maker {
  constructor(private readonly paints: Paints) {}

  box(parent: THREE.Object3D, color: string | Rgb, x: number, y: number, z: number, w: number, h: number, d: number, alpha = 1, skin?: Skin): THREE.Mesh {
    const m = new THREE.Mesh(unitBox, this.paints.get(color, alpha, skin));
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    if (skin) m.geometry = skinned(unitBox, m.scale, skin, true);
    m.castShadow = alpha >= 1;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  shape(parent: THREE.Object3D, geo: THREE.BufferGeometry, color: string | Rgb, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, alpha = 1, skin?: Skin): THREE.Mesh {
    const m = new THREE.Mesh(geo, this.paints.get(color, alpha, skin));
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    if (skin) m.geometry = skinned(geo, m.scale, skin, true);
    m.castShadow = alpha >= 1;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  /** The walls of a box w × d, `h` tall from its middle: solid, or with `open` (roofs off) only the walls, the inside showing. */
  walls(parent: THREE.Object3D, color: string | Rgb, w: number, h: number, d: number, open: boolean, skin?: Skin): void {
    if (!open) {
      this.box(parent, color, 0, 0, 0, w, h, d, 1, skin);
      return;
    }
    const t = 0.05;
    this.box(parent, color, 0, 0, -d / 2 + t / 2, w, h, t, 1, skin);
    this.box(parent, color, 0, 0, d / 2 - t / 2, w, h, t, 1, skin);
    this.box(parent, color, -w / 2 + t / 2, 0, 0, t, h, d - 2 * t, 1, skin);
    this.box(parent, color, w / 2 - t / 2, 0, 0, t, h, d - 2 * t, 1, skin);
  }

  /**
   * The broken walls of a box w × d that stood `h` tall, now at most `frac`
   * of it, the stone fallen about it; every break in its place by `seed`.
   */
  broken(parent: THREE.Object3D, color: string | Rgb, w: number, h: number, d: number, skin: Skin | undefined, seed: number, frac: number): void {
    const rnd = random(seed);
    const t = 0.05;
    for (let side = 0; side < 4; side++) {
      const len = side % 2 ? d : w;
      const n = Math.max(2, Math.round(len / 0.18));
      for (let k = 0; k < n; k++) {
        const tall = h * frac * (0.15 + 0.85 * rnd() ** 1.5);
        if (tall < 0.02) continue;
        const along = -len / 2 + ((k + 0.5) * len) / n;
        const seg = len / n + 0.002;
        if (side === 0) this.box(parent, color, along, 0, -d / 2 + t / 2, seg, tall, t, 1, skin);
        else if (side === 2) this.box(parent, color, along, 0, d / 2 - t / 2, seg, tall, t, 1, skin);
        else if (side === 1) this.box(parent, color, w / 2 - t / 2, 0, along, t, tall, seg, 1, skin);
        else this.box(parent, color, -w / 2 + t / 2, 0, along, t, tall, seg, 1, skin);
      }
    }
    // Rubble: fallen stones and beams inside and by the walls.
    for (let k = 0; k < 7; k++) {
      const x = (rnd() - 0.5) * (w + 0.2);
      const z = (rnd() - 0.5) * (d + 0.2);
      const s = 0.04 + rnd() * 0.06;
      const r = this.box(parent, shade(hex(typeof color === 'string' ? color : css(color)), 0.8 + rnd() * 0.2), x, 0, z, s * 1.4, s * 0.7, s, 1, skin);
      r.rotation.y = rnd() * Math.PI;
    }
  }

  /**
   * Walls of what they are made of: logs laid and notched together, stones
   * in courses (rubble for stone, squared blocks for sandstone), or plain
   * walls with the material's picture on them (see walls).
   */
  wallsOf(parent: THREE.Object3D, color: string | Rgb, w: number, h: number, d: number, open: boolean, skin: Skin | undefined, variant = 0): void {
    if (h < 0.02) return;
    const hexColor = typeof color === 'string' ? color : css(color);
    if (skin === 'logs') {
      const { sides, ends } = logWalls(w, h, d, variant % 3);
      // The chinking between the logs.
      this.walls(parent, shade(hex(hexColor), 0.45), w - LOG * 0.9, h, d - LOG * 0.9, true);
      this.add(parent, sides, this.paints.get(hexColor, 1, 'bark'));
      this.add(parent, ends, this.paints.get(mix(hexColor, '#e8c890', 0.55), 1, 'rings'));
      return;
    }
    if (skin === 'stone' || skin === 'ashlar') {
      const squared = skin === 'ashlar';
      // The mortar behind the stones.
      this.walls(parent, squared ? '#e2cfa6' : '#c9c2b4', w - 0.07, h, d - 0.07, true);
      this.add(parent, stoneWalls(w, h, d, squared, variant % 3), this.paints.get(hexColor, 1, squared ? 'grain' : 'rock', true));
      return;
    }
    this.walls(parent, color, w, h, d, open, skin);
  }

  /** A shape of its own (not shared, scaled or moved) under `parent`. */
  private add(parent: THREE.Object3D, geo: THREE.BufferGeometry, material: THREE.Material): THREE.Mesh {
    const m = new THREE.Mesh(geo, material);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  roof(parent: THREE.Object3D, kind: RoofKind, color: string, x: number, y: number, z: number, w: number, d: number, h: number, skin?: Skin): THREE.Mesh {
    const geo = roofGeometry(kind, w, d, h);
    if (skin) skinned(geo, new THREE.Vector3(1, 1, 1), skin, false);
    const m = new THREE.Mesh(geo, this.paints.get(color, 1, skin));
    (m.material as THREE.Material).side = THREE.DoubleSide;
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    m.userData.roof = true;
    const trim = skin ? TRIMS[skin] : undefined;
    const trimGeo = trim ? trimGeometry(kind, w, d, h, skin === 'thatch') : null;
    // The trim goes with the roof: it comes off with it.
    if (trim && trimGeo) this.add(m, trimGeo, this.paints.get(trim)).castShadow = false;
    parent.add(m);
    return m;
  }

  /**
   * A door on side `side` (0 north, 1 east, 2 south, 3 west) of a box w × d
   * (from its middle), `at` along that side from its west or north end.
   */
  door(parent: THREE.Object3D, color: string, side: number, w: number, d: number, at: number, dw = 0.16, dh = 0.22): void {
    const t = 0.03;
    if (side === 0) this.box(parent, color, -w / 2 + at, 0, -d / 2 - t / 2, dw, dh, t);
    else if (side === 2) this.box(parent, color, -w / 2 + at, 0, d / 2 + t / 2, dw, dh, t);
    else if (side === 1) this.box(parent, color, w / 2 + t / 2, 0, -d / 2 + at, t, dh, dw);
    else this.box(parent, color, -w / 2 - t / 2, 0, -d / 2 + at, t, dh, dw);
  }

  /** Windows on a box w × d of `storeys`, as planned (see windows.ts). */
  windows(parent: THREE.Object3D, plan: WindowPlan, w: number, d: number, storeys: number, glass: string, frame: string): void {
    const t = 0.025;
    const ww = 0.11;
    const wh = 0.12;
    for (let side = 0; side < 4; side++) {
      const count = plan[side];
      if (!count) continue;
      const len = side % 2 ? d : w;
      for (let s = 0; s < storeys; s++) {
        const y = s * STOREY_H + STOREY_H * 0.45;
        for (let k = 0; k < count; k++) {
          const along = -len / 2 + (len * (k + 1)) / (count + 1);
          const out = (side % 2 ? w : d) / 2 + t / 2;
          const [x, z, sx, sz] =
            side === 0 ? [along, -out, ww, t] : side === 2 ? [along, out, ww, t] : side === 1 ? [out, along, t, ww] : [-out, along, t, ww];
          this.box(parent, frame, x, y - 0.015, z, sx + (side % 2 ? 0 : 0.03), wh + 0.03, sz + (side % 2 ? 0.03 : 0));
          const g = this.box(parent, glass, x * 1.001 + (side === 1 ? 0.004 : side === 3 ? -0.004 : 0), y, z * 1.001 + (side === 2 ? 0.004 : side === 0 ? -0.004 : 0), sx, wh, sz);
          g.castShadow = false;
        }
      }
    }
  }
}

/** Where the door of a box on side `side` goes along it: in the middle. */
const middle = (side: number, w: number, d: number) => (side % 2 ? d : w) / 2;

/** The 3D scene, drawn over the flat map. */
export class World3D {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 4000);
  private readonly sun: THREE.DirectionalLight;
  private readonly paints = new Paints();
  private readonly make = new Maker(this.paints);
  private readonly shadowCatcher: THREE.Mesh;
  /** Buildings by key, with the description they were built from. */
  private readonly built = new Map<string, { obj: THREE.Object3D; sig: string; col: number; row: number; used: number; anim: THREE.Object3D[] }>();
  private readonly root = new THREE.Group();
  private readonly trees = new Trees3D();
  private readonly things = new Things3D();
  private frame = 0;
  private version = -1;
  private open = false;
  private readonly bodies: THREE.InstancedMesh;
  /** The band round each, in their country's colour: whole, or broken the more the hungrier they are. */
  private readonly bands: THREE.InstancedMesh[];
  private readonly shades: THREE.InstancedMesh;
  /** What they carry on their heads, by shape. */
  private readonly loads = new Map<ThingShape, THREE.InstancedMesh>();
  private readonly matrix = new THREE.Matrix4();
  private readonly color = new THREE.Color();
  private readonly at = new THREE.Vector3();
  private readonly scale = new THREE.Vector3();
  private readonly still = new THREE.Quaternion();
  private readonly turn = new THREE.Quaternion();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private width = 1;
  private height = 1;
  /** What the sun's view was last drawn for. */
  private shadowKey = '';

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, premultipliedAlpha: true });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    // The sun's view is drawn again only when the camera or what stands changed, not for every step people take.
    this.renderer.shadowMap.autoUpdate = false;
    this.scene.add(new THREE.HemisphereLight(0xf4f8ff, 0x8a8f70, 1.55));
    this.sun = new THREE.DirectionalLight(0xfff3dc, 1.9);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.025;
    // Soft edges.
    this.sun.shadow.radius = 2.5;
    this.scene.add(this.sun, this.sun.target);
    this.scene.add(this.root);
    this.scene.add(this.trees.group);
    this.scene.add(this.things.group);
    // Shadows fall on the flat map through a clear sheet over it.
    this.shadowCatcher = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.42 }));
    this.shadowCatcher.rotation.x = -Math.PI / 2;
    this.shadowCatcher.receiveShadow = true;
    this.scene.add(this.shadowCatcher);
    // People are balls, as round as the flat map drew them: a ball of one
    // radius (scaled to each), the band round its middle, its shade below.
    this.bodies = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 18, 12), new THREE.MeshLambertMaterial({ color: 0xffffff }), MAX_PEOPLE);
    this.bands = Array.from({ length: HUNGER_STEPS }, (_, step) => new THREE.InstancedMesh(bandGeometry(step), new THREE.MeshLambertMaterial({ color: 0xffffff }), MAX_PEOPLE));
    this.shades = new THREE.InstancedMesh(footGeometry, roundShade(), MAX_PEOPLE);
    for (const m of [this.shades, this.bodies, ...this.bands]) {
      m.castShadow = false;
      m.count = 0;
      m.frustumCulled = false;
      this.scene.add(m);
    }
  }

  /** The batch of carried things of `shape`. */
  private loadOf(shape: ThingShape): THREE.InstancedMesh {
    let m = this.loads.get(shape);
    if (!m) {
      m = new THREE.InstancedMesh(thingGeometry(shape).geo, new THREE.MeshLambertMaterial({ color: 0xffffff }), MAX_PEOPLE);
      m.castShadow = false;
      m.count = 0;
      m.frustumCulled = false;
      this.scene.add(m);
      this.loads.set(shape, m);
    }
    return m;
  }

  resize(width: number, height: number, pixelRatio: number): void {
    this.width = width;
    this.height = height;
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height, false);
  }

  /**
   * Draws what stands on the map, as the camera sees it now (`time` in
   * seconds, for what moves). Returns true when some of it is still to be
   * worked out: draw again soon.
   */
  render(eye: Camera, solids: Solids, time: number): boolean {
    this.frame++;
    const zoom = eye.zoom;
    const pitch = eye.pitchNow;
    const yaw = eye.yawNow;
    const cam = this.camera;
    cam.left = -this.width / 2 / zoom;
    cam.right = this.width / 2 / zoom;
    cam.top = this.height / 2 / zoom;
    cam.bottom = -this.height / 2 / zoom;
    const D = 1000;
    cam.position.set(-Math.sin(yaw) * Math.cos(pitch) * D, Math.sin(pitch) * D, Math.cos(yaw) * Math.cos(pitch) * D);
    cam.up.set(Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), -Math.cos(yaw) * Math.sin(pitch));
    cam.lookAt(0, 0, 0);
    cam.near = 1;
    cam.far = 2 * D;
    cam.updateProjectionMatrix();

    // The sun's shadows over the ground in view, at a resolution that keeps them soft but sharp enough.
    const reach = Math.hypot(this.width, this.height) / zoom / 2 / Math.max(0.35, Math.sin(pitch)) + 2;
    const shadows = zoom >= 8 && reach < 140;
    // Far out no shadows: the sun then sees almost nothing (turning shadows off and on would rebuild every material).
    const span = shadows ? reach : 0.01;
    const sc = this.sun.shadow.camera;
    if (sc.right !== span) {
      sc.left = -span;
      sc.right = span;
      sc.top = span;
      sc.bottom = -span;
      sc.near = 1;
      sc.far = 400;
      sc.updateProjectionMatrix();
    }
    this.shadowCatcher.visible = shadows;
    this.shadowCatcher.scale.set(reach * 2.2, reach * 2.2, 1);
    const yawNow = eye.yawNow;
    const right = [Math.cos(yawNow), Math.sin(yawNow)];
    const ahead = [Math.sin(yawNow), -Math.cos(yawNow)];
    this.sun.position.set(-SUN_LEFT * right[0] + SUN_BEYOND * ahead[0], SUN_UP, -SUN_LEFT * right[1] + SUN_BEYOND * ahead[1]).normalize().multiplyScalar(200);
    this.sun.target.position.set(0, 0, 0);

    this.updateBuildings(eye, solids);
    this.animate(solids.busy, time);
    this.updatePeople(eye, solids, time);
    this.things.update(eye, solids.things, solids.version);
    const more = this.trees.update(eye, solids.trees, solids.forest, shadows, solids.clear);
    const key = `${eye.x}/${eye.y}/${zoom}/${pitch}/${yaw}/${this.width}/${this.height}/${solids.version}/${this.trees.shownKey}`;
    if (key !== this.shadowKey) {
      this.shadowKey = key;
      this.renderer.shadowMap.needsUpdate = true;
    }
    this.renderer.render(this.scene, cam);
    return more;
  }

  /** Builds what is new, drops what is gone, and places all of it about the camera. */
  private updateBuildings(eye: Camera, solids: Solids): void {
    const frame = this.frame;
    if (solids.version !== this.version || solids.open !== this.open) {
      this.version = solids.version;
      this.open = solids.open;
      const open = solids.open ? '/open' : '';
      for (const hall of solids.halls) this.keep(`h:${hall.key}`, JSON.stringify(hall) + open, hall.col, hall.row, () => this.hallShape(hall));
      for (const home of solids.homes) this.keep(`m:${home.key}`, JSON.stringify(home) + open, home.col, home.row, () => this.homeShape(home));
      for (const shop of solids.shops) this.keep(`s:${shop.col}:${shop.row}`, open, shop.col, shop.row, () => this.shopShape(shop));
      for (const work of solids.works) this.keep(`w:${work.key}`, JSON.stringify(work) + open, work.col, work.row, () => this.workShape(work));
      for (const site of solids.sites) this.keep(`b:${site.key}`, `${site.w}/${site.h}/${Math.round(site.progress * 20)}`, site.col, site.row, () => this.siteShape(site));
      for (const yard of solids.yards) this.keep(`y:${yard.key}`, JSON.stringify(yard), yard.col, yard.row, () => this.yardShape(yard));
      for (const [key, b] of this.built) {
        if (b.used === frame) continue;
        this.root.remove(b.obj);
        this.built.delete(key);
      }
    }
    for (const b of this.built.values()) b.obj.position.set(wrapDx(b.col - eye.x), 0, b.row - eye.y);
  }

  private keep(key: string, sig: string, col: number, row: number, build: () => THREE.Object3D): void {
    const old = this.built.get(key);
    if (old && old.sig === sig) {
      old.used = this.frame;
      return;
    }
    if (old) this.root.remove(old.obj);
    const obj = build();
    // Roofs off (or fallen in): what is on the roof goes with it.
    if (this.open || obj.userData.roofless) obj.traverse((o) => (o.visible = o.visible && !o.userData.roof));
    const stage = (obj.userData.stage as number | undefined) ?? 0;
    if (stage > 0) this.dust(obj, stage);
    const anim: THREE.Object3D[] = [];
    obj.traverse((o) => {
      if (o.userData.spin || o.userData.smoke) anim.push(o);
    });
    // A soft darkening of the ground round its foot, so it sits on the land.
    if (!obj.userData.flat) {
      const box = new THREE.Box3().setFromObject(obj);
      if (!box.isEmpty()) {
        const foot = new THREE.Mesh(footGeometry, footMaterial());
        foot.position.set((box.min.x + box.max.x) / 2, 0.003, (box.min.z + box.max.z) / 2);
        foot.scale.set(box.max.x - box.min.x + 0.35, 1, box.max.z - box.min.z + 0.35);
        foot.renderOrder = -1;
        obj.add(foot);
      }
    }
    this.root.add(obj);
    this.built.set(key, { obj, sig, col, row, used: this.frame, anim });
  }

  /** Dust settles over a building of a town in ruins, the more the longer it has stood empty. */
  private dust(obj: THREE.Object3D, stage: number): void {
    const k = DUST_MIX[Math.min(stage, DUST_MIX.length - 1)];
    const dust = hex(DUST);
    obj.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const mat = o.material as THREE.Material;
      const info = mat.userData as { hex?: string; alpha?: number; skin?: Skin; shaded?: boolean };
      if (!info.hex) return;
      const c = hex(info.hex);
      o.material = this.paints.get(css([c[0] + (dust[0] - c[0]) * k, c[1] + (dust[1] - c[1]) * k, c[2] + (dust[2] - c[2]) * k]), info.alpha ?? 1, info.skin, info.shaded);
    });
  }

  /** Sails and wheels turn and smoke rises where someone works. */
  private animate(busy: Set<string>, time: number): void {
    for (const b of this.built.values()) {
      for (const o of b.anim) {
        const spin = o.userData.spin as { key: string; axis: 'x' | 'z'; speed: number; phase: number } | undefined;
        if (spin) {
          if (busy.has(spin.key)) o.rotation[spin.axis] = time * spin.speed + spin.phase;
          continue;
        }
        const smoke = o.userData.smoke as { key: string; phase: number };
        o.visible = busy.has(smoke.key);
        if (!o.visible) continue;
        o.children.forEach((puff, k) => {
          const t = (time * 0.45 + k / o.children.length + smoke.phase) % 1;
          puff.position.set(t * 0.1, t * 0.5, -t * 0.04);
          puff.scale.setScalar(0.05 + t * 0.1);
          ((puff as THREE.Mesh).material as THREE.MeshLambertMaterial).opacity = 0.6 * (1 - t);
        });
      }
    }
  }

  /**
   * The town hall: on a stone plinth in its paved square, two storeys of
   * plaster in a light shade of the country's colour with white pilasters,
   * cornice and tall windows; a portico of four columns under a pediment
   * before the door; a hipped roof in the country's colour; and over it a
   * clock tower with a belfry, a dome in the country's second colour and a
   * gilt spire. The flag flies at the corner of the square.
   */
  private hallShape(hall: SolidHall): THREE.Object3D {
    const g = new THREE.Group();
    const m = this.make;
    m.box(g, '#e4ddd0', 1.5, 0, 1.5, 2.88, 0.04, 2.88, 1, 'paving');
    // Built facing south, then turned to face its door.
    const body = new THREE.Group();
    body.position.set(1.5, 0.04, 1.42);
    body.rotation.y = [Math.PI, Math.PI / 2, 0, -Math.PI / 2][hall.door] ?? 0;
    g.add(body);
    const W = 2.0;
    const D = 1.56;
    const plinth = 0.07;
    const tall = 2 * STOREY_H + 0.04;
    const stage = hall.stage ?? 0;
    g.userData.stage = stage;
    g.userData.roofless = stage >= ROOFLESS;
    const wall = mix(css(hall.color), '#f3ead8', 0.62);
    const white = '#f6f1e7';
    const stone = '#d6cebf';
    const inner = css(hall.inner);
    // The plinth under the hall and its portico, and the steps up to it.
    m.box(body, stone, 0, 0, 0.14, W + 0.16, plinth, D + 0.44, 1, 'stone');
    for (let k = 0; k < 3; k++) m.box(body, stone, 0, 0, D / 2 + 0.36 + 0.05 * (k + 1), 0.86 + 0.08 * k, plinth * (1 - k / 3), 0.05, 1, 'stone');
    const main = new THREE.Group();
    main.position.y = plinth;
    body.add(main);
    if (stage >= BROKEN) {
      m.broken(main, wall, W, tall, D, 'plaster', seedOf(hall.key), stage >= FALLEN ? 0.3 : 0.75);
      return g;
    }
    m.walls(main, wall, W, tall, D, this.open || stage >= ROOFLESS, 'plaster');
    // Pilasters between the bays, a band between the storeys, the cornice.
    const bays = (len: number) => (len > 1.8 ? 5 : 4);
    for (let side = 0; side < 4; side++) {
      const len = side % 2 ? D : W;
      const n = bays(len);
      const out = (side % 2 ? W : D) / 2;
      for (let k = 0; k <= n; k++) {
        const along = -len / 2 + (k * len) / n;
        const [x, z, sx, sz] = side === 0 ? [along, -out, 0.07, 0.04] : side === 2 ? [along, out, 0.07, 0.04] : side === 1 ? [out, along, 0.04, 0.07] : [-out, along, 0.04, 0.07];
        m.box(main, white, x, 0, z, sx, tall, sz);
      }
      // Tall windows, two to a bay's storey, but where the portico stands.
      for (let k = 0; k < n; k++) {
        const along = -len / 2 + ((k + 0.5) * len) / n;
        for (let storey = 0; storey < 2; storey++) {
          if (side === 2 && storey === 0 && k === Math.floor(n / 2)) continue;
          const y = 0.08 + storey * (STOREY_H + 0.02);
          const ww = 0.13;
          const wh = 0.22;
          const t = 0.02;
          const [x, z, sx, sz] = side === 0 ? [along, -out - t / 2, ww, t] : side === 2 ? [along, out + t / 2, ww, t] : side === 1 ? [out + t / 2, along, t, ww] : [-out - t / 2, along, t, ww];
          m.box(main, white, x, y - 0.025, z, sx + (side % 2 ? 0 : 0.04), wh + 0.05, sz + (side % 2 ? 0.04 : 0));
          const glass = m.box(main, '#3d4f5e', x + (side === 1 ? 0.004 : side === 3 ? -0.004 : 0), y, z + (side === 2 ? 0.004 : side === 0 ? -0.004 : 0), sx, wh, sz);
          glass.castShadow = false;
          // A small pediment over each window of the upper storey.
          if (storey === 1) m.box(main, white, x, y + wh + 0.03, z, sx + (side % 2 ? 0.01 : 0.06), 0.03, sz + (side % 2 ? 0.06 : 0.01));
        }
      }
    }
    m.box(main, white, 0, STOREY_H, 0, W + 0.04, 0.035, D + 0.04);
    m.box(main, white, 0, tall - 0.07, 0, W + 0.1, 0.07, D + 0.1).userData.roof = true;
    // The door, framed, under the portico.
    m.box(main, white, 0, 0, D / 2 + 0.006, 0.36, 0.38, 0.012);
    m.box(main, '#5a4632', 0, 0, D / 2 + 0.014, 0.26, 0.32, 0.012);
    // The portico: four columns, the beam over them, the pediment.
    const front = D / 2 + 0.34;
    const span = 1.08;
    for (let k = 0; k < 4; k++) {
      const x = -span / 2 + (k * span) / 3;
      m.shape(main, unitCylinder, white, x, 0, front, 0.08, tall - 0.08, 0.08);
      m.box(main, white, x, 0, front, 0.11, 0.03, 0.11);
      m.box(main, white, x, tall - 0.11, front, 0.11, 0.03, 0.11);
    }
    m.box(main, white, 0, tall - 0.08, D / 2 + 0.17, span + 0.2, 0.08, 0.44);
    const gableH = 0.26;
    const ped = m.shape(main, pediment, wall, 0, tall, D / 2 + 0.17, span + 0.2, gableH, 0.44);
    ped.userData.roof = true;
    const slope = Math.atan2(gableH, (span + 0.2) / 2);
    const half = Math.hypot(gableH, (span + 0.2) / 2);
    for (const sgn of [-1, 1]) {
      const plate = m.box(main, css(shade(hall.color, 0.78)), 0, 0, 0, half + 0.03, 0.03, 0.5, 1, 'slate');
      plate.geometry = plate.geometry.clone().translate(0, -0.5, 0);
      plate.position.set((sgn * (span + 0.2)) / 4, tall + gableH / 2 + 0.02, D / 2 + 0.17);
      plate.rotation.z = -sgn * slope;
      plate.userData.roof = true;
    }
    m.box(main, white, 0, tall, D / 2 + 0.17 + 0.225, span + 0.22, 0.03, 0.02).userData.roof = true;
    // A round window in the pediment.
    m.shape(main, roundel, white, 0, tall + gableH * 0.36, D / 2 + 0.17 + 0.222, 0.1, 0.1, 0.02).userData.roof = true;
    // The hipped roof in the country's colour.
    m.roof(main, 'hip', css(shade(hall.color, 0.78)), 0, tall, 0, W + 0.12, D + 0.12, 0.36, 'slate');
    // The clock tower over the middle of the roof.
    const tower = new THREE.Group();
    tower.position.y = tall;
    tower.userData.roof = true;
    main.add(tower);
    const tw = 0.44;
    const base = 0.72;
    m.box(tower, wall, 0, 0, 0, tw, base, tw, 1, 'plaster');
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.box(tower, white, (x * tw) / 2, 0, (z * tw) / 2, 0.05, base, 0.05);
    m.box(tower, white, 0, base - 0.05, 0, tw + 0.06, 0.05, tw + 0.06);
    // A clock on each face.
    for (let side = 0; side < 4; side++) {
      const face = new THREE.Group();
      face.rotation.y = (side * Math.PI) / 2;
      face.position.y = base - 0.2;
      tower.add(face);
      m.shape(face, roundel, '#2f3a44', 0, 0, tw / 2 + 0.006, 0.27, 0.27, 0.012);
      m.shape(face, roundel, '#fbf8f0', 0, 0, tw / 2 + 0.014, 0.23, 0.23, 0.012);
      m.box(face, '#2f3a44', 0, 0, tw / 2 + 0.024, 0.014, 0.08, 0.006).position.y = -0.004;
      const hand = m.box(face, '#2f3a44', 0.03, 0, tw / 2 + 0.024, 0.07, 0.012, 0.006);
      hand.position.y = -0.006;
      hand.rotation.z = 0.5;
    }
    // The belfry: eight columns round the bell, a ring over them.
    const belfry = base;
    const bh = 0.24;
    m.shape(tower, unitCylinder, '#5b4a3a', 0, belfry, 0, 0.26, bh, 0.26);
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      m.shape(tower, unitCylinder, white, Math.cos(a) * 0.17, belfry, Math.sin(a) * 0.17, 0.04, bh, 0.04);
    }
    m.shape(tower, unitCylinder, white, 0, belfry + bh, 0, 0.42, 0.04, 0.42);
    m.shape(tower, bellDome, inner, 0, belfry + bh + 0.04, 0, 0.4, 0.3, 0.4);
    m.shape(tower, unitCone, inner, 0, belfry + bh + 0.3, 0, 0.07, 0.26, 0.07);
    m.shape(tower, unitSphere, '#e8c35a', 0, belfry + bh + 0.55, 0, 0.05, 0.05, 0.05);
    // The flag on its pole, at the north-east corner of the square (taken down when the country is gone).
    if (stage === 0) {
      m.shape(g, unitCylinder, '#e2e2e2', 2.7, 0, 0.3, 0.035, 1.4, 0.035);
      m.shape(g, unitSphere, '#e8c35a', 2.7, 1.4, 0.3, 0.06, 0.06, 0.06);
      m.box(g, hall.color, 2.97, 1.17, 0.3, 0.5, 0.15, 0.02);
      m.box(g, hall.inner, 2.97, 1.02, 0.3, 0.5, 0.15, 0.02);
    }
    g.traverse((o) => {
      if (hall.alpha < 1 && o instanceof THREE.Mesh) o.material = (o.material as THREE.MeshLambertMaterial).clone();
      if (hall.alpha < 1 && o instanceof THREE.Mesh) {
        (o.material as THREE.Material).transparent = true;
        (o.material as THREE.Material).opacity = hall.alpha;
      }
    });
    return g;
  }

  private homeShape(home: SolidHome): THREE.Object3D {
    const g = new THREE.Group();
    const m = this.make;
    const look = HOME_LOOKS[home.look] ?? HOME_LOOKS[1];
    // Room in front of a door on the south side only: the walls stand in the middle of their cells otherwise.
    const b: Box = { x: 0.15, y: 0.15, w: home.w - 0.3, h: home.h - 0.3 - (home.door === 2 ? 0.1 : 0) };
    const storeys = home.w * home.h >= 4 ? 2 : 1;
    const tall = storeys * STOREY_H;
    const body = new THREE.Group();
    body.position.set(b.x + b.w / 2, 0, b.y + b.h / 2);
    g.add(body);
    const round = home.w === 1 && home.h === 1 && (home.look === 1 || home.look === 3);
    const stage = home.stage ?? 0;
    g.userData.stage = stage;
    g.userData.roofless = stage >= ROOFLESS;
    const open = this.open || stage >= ROOFLESS;
    if (stage >= BROKEN) {
      m.broken(body, look.wall, b.w, tall, b.h, look.walls, home.seed, stage >= FALLEN ? 0.35 : 0.75);
      return g;
    }
    if (round && home.look === 3) {
      // An igloo.
      m.shape(body, unitSphere, look.wall, 0, 0, 0, b.w, b.w * 0.9, b.h, 1, look.walls);
      m.door(body, look.door, home.door, b.w * 0.7, b.h * 0.7, middle(home.door, b.w * 0.7, b.h * 0.7), 0.16, 0.16);
      return g;
    }
    if (round) {
      // A round hut under a cone of thatch.
      m.shape(body, unitCylinder, look.wall, 0, 0, 0, b.w * 0.9, tall, b.h * 0.9, 1, look.walls);
      m.door(body, look.door, home.door, b.w * 0.86, b.h * 0.86, middle(home.door, b.w * 0.86, b.h * 0.86));
      m.windows(body, windowsOf(home.windows, home.seed, home.w, home.h, home.door), b.w * 0.86, b.h * 0.86, 1, look.glass, '#efe4cc');
      const cone = m.shape(body, unitCone, look.roof, 0, tall, 0, b.w * 1.08, 0.42, b.h * 1.08, 1, look.top);
      cone.userData.roof = true;
      return g;
    }
    m.wallsOf(body, look.wall, b.w, tall, b.h, open, look.walls, home.seed);
    m.door(body, look.door, home.door, b.w, b.h, middle(home.door, b.w, b.h));
    m.windows(body, windowsOf(home.windows, home.seed, home.w, home.h, home.door), b.w, b.h, storeys, look.glass, '#efe4cc');
    const kind = look.roofKind === 'dome' ? 'flat' : look.roofKind;
    const snowed = home.snowy && (home.look === 5 || home.look === 7);
    const roofColor = snowed ? '#f2f7f5' : look.roof;
    const lift = kind === 'flat' ? 0 : Math.min(b.w, b.h) * (kind === 'steep' ? 0.62 : 0.36);
    m.roof(body, kind, roofColor, 0, tall, 0, b.w + 0.1, b.h + 0.1, lift, snowed ? 'snow' : look.top);
    if (kind === 'flat') m.box(body, shade(hex(look.wall), 0.9), 0, tall, 0, b.w + 0.04, 0.07, b.h + 0.04, 1, look.walls).userData.roof = true;
    return g;
  }

  /**
   * What stands round a homestead, as the flat map drew it from above: a
   * fence of woven withies on stakes (white pickets round a fine one), the
   * gate's two posts, flowers in clumps, and a bench by the door. All of it
   * one shape, each piece its own colour.
   */
  private yardShape(yard: SolidYard): THREE.Object3D {
    const g = new THREE.Group();
    g.userData.flat = true;
    const b = new Batch();
    const picket = yard.level >= 2;
    const ends = (c: number, r: number, side: number): [number, number, number, number] =>
      side === 0 ? [c, r, c + 1, r] : side === 1 ? [c + 1, r, c + 1, r + 1] : side === 2 ? [c, r + 1, c + 1, r + 1] : [c, r, c, r + 1];
    // A bar along a side from (ax, az) to (bx, bz), `t` thick and `h` high, its foot `y` up.
    const along = (color: string, ax: number, az: number, bx: number, bz: number, y: number, t: number, h: number) =>
      b.add(unitBox, color, (ax + bx) / 2, y, (az + bz) / 2, Math.abs(bx - ax) || t, h, Math.abs(bz - az) || t);
    for (const [c, r, side] of yard.fence) {
      const [ax, az, bx, bz] = ends(c, r, side);
      if (picket) {
        for (let t = 0; t <= 1; t += 0.25) b.add(unitBox, '#fbf8ef', ax + (bx - ax) * t, 0, az + (bz - az) * t, 0.035, 0.15, 0.035);
        along('#efe8d6', ax, az, bx, bz, 0.04, 0.018, 0.02);
        along('#efe8d6', ax, az, bx, bz, 0.1, 0.018, 0.02);
      } else {
        for (const t of [0, 0.5, 1]) b.add(unitCylinder, '#5a3c22', ax + (bx - ax) * t, 0, az + (bz - az) * t, 0.032, 0.15, 0.032);
        along('#8a6238', ax, az, bx, bz, 0.025, 0.026, 0.08);
        along('#a57a4a', ax, az, bx, bz, 0.105, 0.03, 0.014);
      }
    }
    if (yard.gate) {
      const [ax, az, bx, bz] = ends(...yard.gate);
      for (const [x, z] of [[ax, az], [bx, bz]]) b.add(unitBox, picket ? '#e8e0cc' : '#5a3c22', x, 0, z, 0.06, 0.2, 0.06);
    }
    const colors = ['#e2574c', '#f2c94c', '#bb6bd9', '#f7f7f7', '#f08ab0'];
    yard.flowers.forEach(([x, z], k) => {
      for (let n = 0; n < 7; n++) {
        const a = (yard.seed * 7 + k * 41 + n * 23) % 101;
        const fx = x + 0.15 + ((a * 13) % 70) / 100;
        const fz = z + 0.15 + ((a * 29) % 70) / 100;
        b.add(unitSphere, '#4f8a3c', fx, 0.02, fz, 0.1, 0.07, 0.1);
        b.add(unitSphere, colors[(a + n) % colors.length], fx, 0.065, fz, 0.05, 0.045, 0.05);
      }
    });
    yard.beds.forEach(([x, z], k) => {
      b.add(unitSphere, '#4f8a3c', x, 0.02, z, 0.26, 0.08, 0.18);
      for (let n = 0; n < 4; n++) {
        const a = (yard.seed * 5 + k * 19 + n * 37) % 89;
        b.add(unitSphere, colors[(a + n) % colors.length], x + (n % 2 ? 0.06 : -0.06) + ((a % 5) - 2) * 0.01, 0.06, z + (n < 2 ? -0.03 : 0.04), 0.055, 0.05, 0.055);
      }
    });
    if (yard.bench) {
      const [x, z, side] = yard.bench;
      const [w, d] = side % 2 ? [0.1, 0.4] : [0.4, 0.1];
      b.add(unitBox, '#8a5a32', x, 0.07, z, w, 0.03, d);
      for (const t of [-0.4, 0.4]) b.add(unitBox, '#5c3b22', x + (side % 2 ? 0 : t * w), 0, z + (side % 2 ? t * d : 0), 0.03, 0.07, 0.03);
    }
    const geo = b.build();
    if (geo) {
      const mesh = new THREE.Mesh(geo, this.paints.get('#ffffff', 1, undefined, true));
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      g.add(mesh);
    }
    return g;
  }

  /** A home going up: its footing, the posts at its corners and its walls rising in light timber as the work goes on. */
  private siteShape(site: SolidSite): THREE.Object3D {
    const g = new THREE.Group();
    const m = this.make;
    const b: Box = { x: 0.15, y: 0.15, w: site.w - 0.3, h: site.h - 0.3 };
    const body = new THREE.Group();
    body.position.set(b.x + b.w / 2, 0, b.y + b.h / 2);
    g.add(body);
    const tall = (site.w * site.h >= 4 ? 2 : 1) * STOREY_H;
    m.box(body, '#c8bba4', 0, 0, 0, b.w, 0.03, b.h, site.progress > 0 ? 1 : 0.55, 'paving');
    if (site.progress <= 0) return g;
    const posts = tall * Math.min(1, site.progress * 1.5);
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.box(body, '#8a6542', (sx * (b.w - 0.04)) / 2, 0.03, (sz * (b.h - 0.04)) / 2, 0.04, posts, 0.04);
    if (site.progress > 0.3) m.wallsOf(body, '#9a6a40', b.w - 0.02, (tall - 0.03) * ((site.progress - 0.3) / 0.7), b.h - 0.02, true, 'logs', seedOf(site.key));
    return g;
  }

  private shopShape(shop: SolidShop): THREE.Object3D {
    const g = new THREE.Group();
    const m = this.make;
    const w = (0.66 + ((shop.seed >>> 4) % 2) * 0.06);
    const d = (0.54 + ((shop.seed >>> 6) % 2) * 0.06);
    const b = SHOP_BOX;
    const body = new THREE.Group();
    body.position.set(0.5, 0, b.y + d / 2);
    g.add(body);
    m.walls(body, '#e9edf2', w, STOREY_H, d, this.open, 'plaster');
    m.box(body, '#f5f7fa', 0, STOREY_H, 0, w + 0.04, 0.04, d + 0.04).userData.roof = true;
    // A blue awning over the shopfront, wide glass, and the door.
    const awn = m.box(body, '#3f86de', 0, STOREY_H * 0.62, d / 2 + 0.08, w, 0.03, 0.18);
    awn.rotation.x = 0.35;
    m.box(body, '#5b88b8', 0, 0.05, d / 2 + 0.005, w * 0.8, 0.12, 0.02);
    m.door(body, '#2f5f99', 2, w, d, w / 2);
    m.box(body, '#c9d3de', ((shop.seed >>> 8) & 1 ? -1 : 1) * w * 0.25, STOREY_H + 0.04, -d * 0.15, 0.16, 0.08, 0.12).userData.roof = true;
    return g;
  }

  private workShape(work: SolidWork): THREE.Object3D {
    const g = new THREE.Group();
    const m = this.make;
    const look = MATERIAL_LOOKS[work.material] ?? KIND_LOOKS[work.kind] ?? KIND_LOOKS.farm;
    if (work.kind === 'port') return this.pierShape(work, look);
    const b = work.old ? (work.kind === 'farm' ? farmBox(work.w, work.h) : work.kind === 'sawmill' ? SAWMILL_BOX : workBox(work.w, work.h)) : workBox(work.w, work.h);
    const storeys = work.kind === 'farm' ? 1.5 : 1;
    const tall = storeys * STOREY_H;
    const body = new THREE.Group();
    body.position.set(b.x + b.w / 2, 0, b.y + b.h / 2);
    g.add(body);
    if (work.progress >= 0) {
      // Being built: the foundation, posts at the corners, and the walls rising as the work goes on.
      m.box(body, '#c8bba4', 0, 0, 0, b.w, 0.03, b.h);
      for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.box(body, '#8a6a48', (sx * (b.w - 0.06)) / 2, 0, (sz * (b.h - 0.06)) / 2, 0.05, tall, 0.05);
      // The walls going up, course by course, of what it is built of.
      if (work.progress > 0) m.wallsOf(body, look.wall, b.w - 0.04, (tall - 0.03) * work.progress, b.h - 0.04, true, look.walls, seedOf(work.key));
      return g;
    }
    const stage = work.stage ?? 0;
    g.userData.stage = stage;
    g.userData.roofless = stage >= ROOFLESS;
    if (stage >= BROKEN) {
      m.broken(body, look.wall, b.w, tall, b.h, look.walls, seedOf(work.key), stage >= FALLEN ? 0.35 : 0.75);
      return g;
    }
    m.wallsOf(body, look.wall, b.w, tall, b.h, this.open || stage >= ROOFLESS, look.walls, seedOf(work.key));
    m.door(body, '#4f3320', work.door, b.w, b.h, middle(work.door, b.w, b.h), work.kind === 'farm' ? 0.3 : 0.18, work.kind === 'farm' ? 0.3 : 0.24);
    m.windows(body, windowsOf(work.windows, 0, work.w, work.h, work.door, true), b.w, b.h, Math.floor(storeys), '#33414d', '#efe4cc');
    const lift = look.roofKind === 'flat' ? 0 : Math.min(b.w, b.h) * (look.roofKind === 'steep' ? 0.5 : 0.32);
    m.roof(body, look.roofKind === 'dome' ? 'gable' : look.roofKind, look.roof, 0, tall, 0, b.w + 0.12, b.h + 0.12, lift, look.top);
    if (work.kind === 'bakery' && work.old) {
      // An old bakery's chimney.
      m.box(body, '#9a958c', b.w * 0.25, tall, -b.h * 0.15, 0.14, lift + 0.22, 0.14, 1, 'stone');
      body.add(this.smokeAt(`${work.key}#old`, b.w * 0.25, tall + lift + 0.24, -b.h * 0.15));
    }
    if (work.kind === 'mill' && work.old) {
      // An old mill's tower over its roof, with its sails.
      const tower = new THREE.Group();
      tower.position.set(0, tall + lift * 0.6, 0);
      body.add(tower);
      this.windmill(tower, look, `${work.key}#old`, 0.32, 0.55, 0.9);
    }
    if (work.kind === 'sawmill' && work.old) {
      // A pile of logs by the door.
      m.box(body, '#9a6a40', 0, 0, b.h / 2 + 0.22, 0.5, 0.1, 0.14, 1, 'logs');
    }
    this.addProps(g, work, look, tall, lift);
    return g;
  }

  private pierShape(work: SolidWork, look: Look): THREE.Object3D {
    const g = new THREE.Group();
    const m = this.make;
    const shore = work.shore ?? 2;
    if (work.progress >= 0) {
      m.box(g, '#a88a62', work.w / 2, 0.02, work.h / 2, work.w - 0.2, 0.04, work.h - 0.2, 0.5 + 0.5 * work.progress);
      return g;
    }
    // The deck on its piles, the fishers' hut at the far end.
    m.box(g, '#a88a62', work.w / 2, 0.06, work.h / 2, work.w - 0.1, 0.05, work.h - 0.1, 1, 'deck');
    for (let x = 0.15; x < work.w; x += 0.7) for (let z = 0.15; z < work.h; z += 0.7) m.box(g, '#6e5236', x, -0.05, z, 0.06, 0.12, 0.06);
    const b = portBox(shore, work.w, work.h);
    const hut = new THREE.Group();
    hut.position.set(b.x + b.w / 2, 0.11, b.y + b.h / 2);
    g.add(hut);
    m.wallsOf(hut, look.wall, b.w, STOREY_H, b.h, this.open, look.walls, seedOf(work.key));
    m.door(hut, '#3a2a1c', shore, b.w, b.h, middle(shore, b.w, b.h));
    m.roof(hut, 'gable', look.roof, 0, STOREY_H, 0, b.w + 0.1, b.h + 0.1, Math.min(b.w, b.h) * 0.35, look.top);
    g.userData.stage = work.stage ?? 0;
    g.userData.roofless = (work.stage ?? 0) >= ROOFLESS;
    this.addProps(g, work, look, 0.11, 0);
    return g;
  }

  /** What the building built inside and round it, each on its cell. */
  private addProps(g: THREE.Object3D, work: SolidWork, look: Look, tall: number, lift: number): void {
    const stage = work.stage ?? 0;
    work.props?.forEach((p, k) => {
      if (stage > 0 && p.id !== 'pen') return;
      const node = this.propShape(work, p, `${work.key}#${k}`, look, tall, lift);
      if (!node) return;
      node.position.x += p.c + 0.5;
      node.position.z += p.r + 0.5;
      g.add(node);
    });
  }

  /** Smoke going up from (x, y, z) while someone works at `key`. */
  private smokeAt(key: string, x: number, y: number, z: number): THREE.Object3D {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    for (let k = 0; k < 4; k++) {
      const puff = new THREE.Mesh(unitSphere, new THREE.MeshLambertMaterial({ color: 0xe9e6df, transparent: true, opacity: 0.5, depthWrite: false }));
      puff.castShadow = false;
      g.add(puff);
    }
    g.visible = false;
    g.userData.smoke = { key, phase: (seedOf(key) % 100) / 100 };
    return g;
  }

  /** A small mill tower `tall` high: walls of the building's material, a cap, and four sails turning while someone grinds at `key`. */
  private windmill(parent: THREE.Object3D, look: Look, key: string, r: number, tall: number, size: number): void {
    const m = this.make;
    m.shape(parent, unitCylinder, look.wall, 0, 0, 0, r * 2, tall, r * 2, 1, look.walls);
    m.shape(parent, unitCone, look.roof, 0, tall, 0, r * 2.3, r * 1.3, r * 2.3, 1, look.top);
    const hub = new THREE.Group();
    hub.position.set(0, tall * 0.92, r + 0.03);
    parent.add(hub);
    const sails = new THREE.Group();
    hub.add(sails);
    m.box(sails, '#5a4632', 0, -0.03, 0, 0.06, 0.06, 0.04);
    for (let k = 0; k < 4; k++) {
      const arm = new THREE.Group();
      arm.rotation.z = (k * Math.PI) / 2;
      sails.add(arm);
      m.box(arm, '#6b5238', 0, 0, 0.01, 0.025, 0.46 * size, 0.02);
      m.box(arm, '#efe7d4', 0.045, 0.1 * size, 0.012, 0.07, 0.34 * size, 0.008);
    }
    const phase = (seedOf(key) % 628) / 100;
    sails.rotation.z = 0.4 + phase;
    sails.userData.spin = { key, axis: 'z', speed: 1.15, phase };
  }

  /**
   * One work place or helper (see SolidProp) in the middle of its cell, at
   * ground level; inside a building with its roof on only what goes up
   * through the roof shows (an oven's chimney), the rest is seen with the
   * roofs off on the flat map.
   */
  private propShape(work: SolidWork, p: SolidProp, key: string, look: Look, tall: number, lift: number): THREE.Object3D | null {
    const m = this.make;
    const g = new THREE.Group();
    const rnd = random(seedOf(key));
    const id = `${work.kind}:${p.id}`;
    if (!p.outside && work.kind !== 'port') {
      if (this.open || (id !== 'bakery:in' && id !== 'bakery:a')) return null;
      // An oven's chimney through the roof, smoking while the baker bakes.
      const top = tall + lift + 0.2;
      const s = id === 'bakery:a' ? 0.17 : 0.13;
      m.box(g, '#9a958c', 0, tall - 0.05, 0, s, top - tall + 0.05, s, 1, 'stone');
      g.add(this.smokeAt(key, 0, top + 0.03, 0));
      return g;
    }
    // A pier's work places stand on its deck.
    if (work.kind === 'port' && !p.outside) g.position.y = 0.085;
    const ground = (r: number, color = '#cdb683') => m.shape(g, unitCylinder, color, 0, 0, 0, r * 2, 0.015, r * 2, 1, 'clay');
    switch (id) {
      case 'mill:out':
        this.windmill(g, look, key, 0.2, 0.6, 0.9);
        break;
      case 'mill:a': {
        // A water wheel by the bank, turning in the stream.
        const wheel = new THREE.Group();
        wheel.position.set(0, 0.2, 0);
        g.add(wheel);
        const rim = m.shape(wheel, unitCylinder, '#6e5236', 0, -0.03, 0, 0.5, 0.06, 0.5, 1, 'bark');
        rim.rotation.z = Math.PI / 2;
        rim.position.set(-0.03, 0, 0);
        for (let k = 0; k < 8; k++) {
          const paddle = new THREE.Group();
          paddle.rotation.x = (k * Math.PI) / 4;
          wheel.add(paddle);
          m.box(paddle, '#8a6a48', 0, 0.2, 0, 0.12, 0.1, 0.03, 1, 'bark');
        }
        wheel.userData.spin = { key, axis: 'x', speed: 1.6, phase: rnd() * 6 };
        m.box(g, '#5c4630', -0.1, 0, 0, 0.04, 0.24, 0.04);
        m.box(g, '#5c4630', 0.1, 0, 0, 0.04, 0.24, 0.04);
        break;
      }
      case 'mill:c':
        // A grain bin of boards with its lid.
        m.box(g, '#9a7448', 0, 0, 0, 0.42, 0.26, 0.3, 1, 'bark');
        m.box(g, '#7d5a3c', 0, 0.26, 0, 0.46, 0.04, 0.34, 1, 'bark');
        break;
      case 'bakery:out': {
        // A clay oven on a stone footing, its little chimney at the back.
        m.box(g, '#a8a39a', 0, 0, 0, 0.56, 0.08, 0.56, 1, 'stone');
        m.shape(g, unitSphere, '#c98a5a', 0, 0.08, 0, 0.48, 0.42, 0.48, 1, 'clay');
        m.box(g, '#3a2418', 0, 0.08, 0.2, 0.14, 0.1, 0.06);
        m.box(g, '#9a958c', 0, 0.2, -0.14, 0.08, 0.18, 0.08, 1, 'stone');
        g.add(this.smokeAt(key, 0, 0.4, -0.14));
        break;
      }
      case 'bakery:c':
        // A woodshed: a lean-to roof over stacked logs.
        for (const [x, z] of [[-0.25, -0.15], [0.25, -0.15], [-0.25, 0.15], [0.25, 0.15]]) m.box(g, '#5c4630', x, 0, z, 0.04, z < 0 ? 0.34 : 0.26, 0.04);
        m.box(g, '#9a6a40', 0, 0, 0, 0.46, 0.2, 0.24, 1, 'logs');
        m.box(g, '#7d5a3c', 0, 0.3, 0, 0.6, 0.03, 0.42, 1, 'shingles').rotation.x = 0.2;
        break;
      case 'farm:out':
      case 'farm:a': {
        // A threshing floor of trodden clay with sheaves on it.
        const big = id === 'farm:a';
        ground(big ? 0.46 : 0.38);
        for (let k = 0; k < (big ? 3 : 2); k++) {
          const sh = m.shape(g, unitCylinder, '#e8c35a', (rnd() - 0.5) * 0.4, 0.04, (rnd() - 0.5) * 0.4, 0.09, 0.2, 0.09, 1, 'thatch');
          sh.rotation.z = Math.PI / 2;
          sh.rotation.y = rnd() * Math.PI;
        }
        break;
      }
      case 'farm:b':
        m.box(g, '#8a6a48', 0, 0, 0, 0.4, 0.3, 0.3, 1, 'bark');
        break;
      case 'farm:c': {
        // A well: a ring of stone, two posts and a little roof.
        m.shape(g, unitCylinder, '#a8a39a', 0, 0, 0, 0.34, 0.16, 0.34, 1, 'stone');
        m.shape(g, unitCylinder, '#2c4a5e', 0, 0.155, 0, 0.26, 0.01, 0.26);
        m.box(g, '#5c4630', -0.16, 0, 0, 0.035, 0.36, 0.035);
        m.box(g, '#5c4630', 0.16, 0, 0, 0.035, 0.36, 0.035);
        m.roof(g, 'gable', '#7d5a3c', 0, 0.36, 0, 0.42, 0.24, 0.1, 'shingles');
        break;
      }
      case 'sawmill:in':
      case 'sawmill:out': {
        // A sawhorse with a log across it.
        for (const x of [-0.16, 0.16]) {
          for (const lean of [-0.35, 0.35]) {
            const leg = m.box(g, '#6e5236', x, 0, 0, 0.03, 0.22, 0.03);
            leg.rotation.x = lean;
          }
        }
        const lg = m.shape(g, unitCylinder, '#8a5a34', -0.25, 0.22, 0, 0.1, 0.5, 0.1, 1, 'logs');
        lg.rotation.z = -Math.PI / 2;
        break;
      }
      case 'sawmill:a':
        // A saw pit: a dark pit with a log over it on its frame.
        m.box(g, '#3d2f22', 0, 0, 0, 0.6, 0.012, 0.3);
        m.box(g, '#6e5236', 0, 0, -0.17, 0.62, 0.05, 0.04);
        m.box(g, '#6e5236', 0, 0, 0.17, 0.62, 0.05, 0.04);
        m.shape(g, unitCylinder, '#8a5a34', -0.32, 0.08, 0, 0.11, 0.64, 0.11, 1, 'logs').rotation.z = -Math.PI / 2;
        break;
      case 'sawmill:b': {
        // A grindstone on its frame.
        m.box(g, '#6e5236', 0, 0, 0, 0.3, 0.12, 0.08, 1, 'bark');
        const st = m.shape(g, unitCylinder, '#b3aea6', 0, 0.2, -0.03, 0.22, 0.06, 0.22, 1, 'stone');
        st.rotation.x = Math.PI / 2;
        break;
      }
      case 'port:in':
      case 'port:out': {
        if (p.water) {
          // A boat on the water.
          const boat = new THREE.Group();
          boat.rotation.y = rnd() * Math.PI;
          g.add(boat);
          m.box(boat, '#7a5232', 0, -0.02, 0, 0.6, 0.1, 0.24, 1, 'bark');
          m.box(boat, '#5c3b22', 0, 0.06, 0, 0.08, 0.02, 0.22);
          m.box(boat, '#7a5232', 0.33, -0.01, 0, 0.1, 0.09, 0.14, 1, 'bark');
          break;
        }
        // A bench with a rod leaning out.
        m.box(g, '#8a6a48', 0, 0.06, 0, 0.36, 0.03, 0.12, 1, 'bark');
        m.box(g, '#5c4630', -0.14, 0, 0, 0.03, 0.06, 0.1);
        m.box(g, '#5c4630', 0.14, 0, 0, 0.03, 0.06, 0.1);
        const rod = m.box(g, '#4a3a2a', 0, 0.1, 0.12, 0.015, 0.5, 0.015);
        rod.rotation.x = 1.0;
        break;
      }
      case 'port:a':
        // A rack with nets hung to dry.
        m.box(g, '#5c4630', -0.22, 0, 0, 0.035, 0.34, 0.035);
        m.box(g, '#5c4630', 0.22, 0, 0, 0.035, 0.34, 0.035);
        m.box(g, '#6e5236', 0, 0.32, 0, 0.5, 0.03, 0.03);
        m.box(g, '#9aa3a6', 0, 0.1, 0, 0.42, 0.22, 0.01, 0.8);
        break;
      case 'port:b': {
        // A wicker fish trap, half under water.
        const trap = m.shape(g, unitCone, '#a5814f', 0, 0.02, 0, 0.18, 0.36, 0.18, 1, 'thatch');
        trap.rotation.z = Math.PI / 2;
        trap.position.y = 0.06;
        break;
      }
      case 'farm:pen':
      case 'pen': {
        // A fenced pen with a trough.
        const h = 0.16;
        for (const [x, z, w, d] of [[0, -0.44, 0.88, 0.03], [0, 0.44, 0.88, 0.03], [-0.44, 0, 0.03, 0.88], [0.44, 0, 0.03, 0.88]]) {
          m.box(g, '#8a6a48', x, h * 0.45, z, w, 0.025, d, 1, 'bark');
          m.box(g, '#8a6a48', x, h * 0.85, z, w, 0.025, d, 1, 'bark');
        }
        for (const [x, z] of [[-0.44, -0.44], [0.44, -0.44], [0.44, 0.44], [-0.44, 0.44], [0, -0.44], [0, 0.44]]) m.box(g, '#5c4630', x, 0, z, 0.04, h + 0.03, 0.04);
        m.box(g, '#6e5236', 0.2, 0, 0.25, 0.26, 0.06, 0.1, 1, 'bark');
        break;
      }
      default:
        return null;
    }
    return g;
  }

  /** Everyone out and about, where they are now: a ball in their job's colour, whitening with age, the band of their country round it, and what they carry on top. */
  private updatePeople(eye: Camera, solids: Solids, time: number): void {
    const people = solids.people;
    const n = Math.min(people.length, MAX_PEOPLE);
    let k = 0;
    const bands = new Array<number>(HUNGER_STEPS).fill(0);
    const loads = new Map<ThingShape, number>();
    const white = new THREE.Color('#f6f7f8');
    // Carried things lie across the screen, however the map is turned.
    this.turn.setFromAxisAngle(this.up, -eye.yawNow);
    for (let i = 0; i < n; i++) {
      const p = people[i];
      if (p.alpha < 0.3) continue;
      const r = BALL * p.size;
      // A hop with every step; builders hammer away with a quicker one.
      const lift = p.work ? Math.abs(Math.sin(time * 9 + p.x)) * 0.45 * r : p.bob * 0.32 * r;
      const x = wrapDx(p.x - eye.x);
      const z = p.y - eye.y;
      this.at.set(x, r + lift, z);
      this.scale.set(r, r, r);
      this.matrix.compose(this.at, this.still, this.scale);
      this.bodies.setMatrixAt(k, this.matrix);
      this.color.set(JOB_COLORS[p.job] ?? JOB_COLORS[0]).lerp(white, p.pale);
      this.bodies.setColorAt(k, this.color);
      const step = hungerStep(p.hunger);
      const band = this.bands[step];
      band.setMatrixAt(bands[step], this.matrix);
      this.color.setRGB(p.nation[0], p.nation[1], p.nation[2], THREE.SRGBColorSpace);
      band.setColorAt(bands[step]++, this.color);
      // The shade stays on the ground, a touch smaller while they are up.
      const sr = r * (1.25 - 0.3 * (lift / r));
      this.at.set(x, 0.004, z);
      this.scale.set(2 * sr, 1, 2 * sr);
      this.matrix.compose(this.at, this.still, this.scale);
      this.shades.setMatrixAt(k, this.matrix);
      if (p.load) {
        const look = THING_LOOKS[p.load] ?? CRATE;
        const m = this.loadOf(look.shape);
        const c = loads.get(look.shape) ?? 0;
        this.at.set(x, 2 * r + lift - 0.012, z);
        this.scale.set(p.size, p.size, p.size);
        this.matrix.compose(this.at, this.turn, this.scale);
        m.setMatrixAt(c, this.matrix);
        this.color.set(look.color);
        m.setColorAt(c, this.color);
        loads.set(look.shape, c + 1);
      }
      k++;
    }
    this.bodies.count = k;
    this.shades.count = k;
    this.bands.forEach((m, step) => (m.count = bands[step]));
    for (const [shape, m] of this.loads) m.count = loads.get(shape) ?? 0;
    for (const m of [this.bodies, this.shades, ...this.bands, ...this.loads.values()]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }
}

/** The most people drawn at once. */
const MAX_PEOPLE = 4096;
/** How big a grown-up's ball is (its radius, in cells): a little smaller than the flat map's round figures (PERSON_RADIUS, people.ts), as a ball stands taller. */
const BALL = 0.1;
/** How many steps of hunger a band is drawn in (as art.ts): whole when full, then broken more and more. */
const HUNGER_STEPS = 6;
const HUNGER_DASHES = 8;
const hungerStep = (hunger = 0) => (hunger > 0 ? Math.min(HUNGER_STEPS - 1, 1 + Math.floor(hunger * (HUNGER_STEPS - 1))) : 0);
/** A thing of no look of its own: a crate. */
const CRATE = { shape: 'block' as ThingShape, color: '#e8b85a' };

/** A band round a ball of radius 1, flat round its middle: whole (step 0) or in dashes, the gaps wider at each step. */
function bandGeometry(step: number): THREE.BufferGeometry {
  const radius = 1.0;
  const tube = 0.17;
  if (!step) return new THREE.TorusGeometry(radius, tube, 6, 40).rotateX(Math.PI / 2);
  const slice = (Math.PI * 2) / HUNGER_DASHES;
  const gap = slice * (0.2 + (0.55 * (step - 1)) / (HUNGER_STEPS - 2));
  const parts = Array.from({ length: HUNGER_DASHES }, (_, k) => new THREE.TorusGeometry(radius, tube, 6, 6, slice - gap).rotateZ(k * slice).rotateX(Math.PI / 2));
  const merged = mergeGeometries(parts)!;
  for (const g of parts) g.dispose();
  return merged;
}

let personShade: THREE.Material | null = null;
/** A soft round shade on the ground. */
function roundShade(): THREE.Material {
  if (personShade) return personShade;
  const n = 64;
  const canvas = document.createElement('canvas');
  canvas.width = n;
  canvas.height = n;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  g.addColorStop(0, 'rgba(0,0,0,1)');
  g.addColorStop(0.6, 'rgba(0,0,0,0.8)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, n, n);
  personShade = new THREE.MeshBasicMaterial({ color: 0x1e242c, map: new THREE.CanvasTexture(canvas), transparent: true, opacity: 0.3, depthWrite: false });
  return personShade;
}

const hex = (c: string): Rgb => {
  const color = new THREE.Color(c);
  const out = { r: 0, g: 0, b: 0 };
  color.getRGB(out, THREE.SRGBColorSpace);
  return [out.r, out.g, out.b];
};
const shade = (c: Rgb, k: number): Rgb => [c[0] * k, c[1] * k, c[2] * k];
/** Colour `a` taken `k` of the way to `b`. */
const mix = (a: string, b: string, k: number): string => {
  const x = hex(a);
  const y = hex(b);
  return css([x[0] + (y[0] - x[0]) * k, x[1] + (y[1] - x[1]) * k, x[2] + (y[2] - x[2]) * k]);
};
const css = (c: Rgb) => `#${new THREE.Color().setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace).getHexString()}`;

/** Whether this browser can draw in 3D. */
export function canDraw3D(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') ?? c.getContext('webgl'));
  } catch {
    return false;
  }
}

/** How each kind of thing (items.ts) is shaped and coloured when it lies about. */
const THING_LOOKS: Record<number, { shape: ThingShape; color: string }> = {
  1: { shape: 'log', color: '#8a5a34' },
  2: { shape: 'sack', color: '#d8b765' },
  3: { shape: 'sheaf', color: '#e8c35a' },
  4: { shape: 'block', color: '#b3aea6' },
  5: { shape: 'log', color: '#b8733c' },
  6: { shape: 'log', color: '#9d9479' },
  7: { shape: 'sapling', color: '#67aa4f' },
  8: { shape: 'sapling', color: '#3f8350' },
  9: { shape: 'sapling', color: '#70b04c' },
  10: { shape: 'sack', color: '#f1ead8' },
  11: { shape: 'loaf', color: '#c98a3a' },
  12: { shape: 'block', color: '#d4b27c' },
  13: { shape: 'fish', color: '#8fb6c9' },
  14: { shape: 'sack', color: '#b08a5a' },
  15: { shape: 'fish', color: '#c98f4a' },
  19: { shape: 'sack', color: '#c9a060' },
  // Wheat on the fields (CROP_KIND + growth), coloured as the flat map grew it (art.ts WHEAT_STAGES).
  100: { shape: 'shoot', color: '#7cc35f' },
  101: { shape: 'young', color: '#5fae4f' },
  102: { shape: 'tall', color: '#8aa944' },
  103: { shape: 'ripe', color: '#e3b84c' },
};

type ThingShape = 'log' | 'sheaf' | 'block' | 'sack' | 'loaf' | 'fish' | 'sapling' | 'shoot' | 'young' | 'tall' | 'ripe';

/** Pieces of one colour each, put together into one shape with the colours on its corners: one draw for all of them. */
class Batch {
  private readonly parts: THREE.BufferGeometry[] = [];
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly c = new THREE.Color();

  /** A copy of `geo` scaled by (sx, sy, sz), turned `turn` about the upright and moved to (x, y, z), all in `color`. */
  add(geo: THREE.BufferGeometry, color: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, turn = 0): void {
    const g = geo.clone();
    this.q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn);
    this.m.compose(new THREE.Vector3(x, y, z), this.q, new THREE.Vector3(sx, sy, sz));
    g.applyMatrix4(this.m);
    this.c.set(color);
    const n = g.getAttribute('position').count;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) colors.set([this.c.r, this.c.g, this.c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.parts.push(g);
  }

  build(): THREE.BufferGeometry | null {
    if (!this.parts.length) return null;
    const merged = mergeGeometries(this.parts);
    for (const g of this.parts) g.dispose();
    return merged;
  }
}

/** Wheat standing on sown fields comes as things of these kinds (CROP_KIND + how far grown: shoots, young, tall, ripe). */
export const CROP_KIND = 100;

/** A tuft of wheat `h` high: blades fanning out from its foot, and once ripe, stalks with heavy ears leaning over. */
function tuft(h: number, ripe: boolean): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const n = ripe ? 6 : 5;
  for (let k = 0; k < n; k++) {
    const a = (k * Math.PI * 2) / n + 0.3;
    const lean = ripe ? 0.32 : 0.28;
    const blade = ripe ? new THREE.CylinderGeometry(0.004, 0.005, h, 4) : new THREE.ConeGeometry(0.013, h, 4);
    blade.translate(0, h / 2, 0);
    if (ripe) {
      const ear = new THREE.SphereGeometry(0.5, 6, 4);
      ear.scale(0.022, 0.06, 0.022);
      ear.translate(0, h + 0.02, 0);
      parts.push(ear);
    }
    parts.push(blade);
    for (const g of ripe ? parts.slice(-2) : [blade]) {
      g.rotateZ(lean);
      g.rotateY(a);
      g.translate(Math.cos(a) * 0.012, 0, -Math.sin(a) * 0.012);
    }
  }
  // All alike in having or lacking an index, as merging needs.
  const flat = parts.map((g) => (g.index ? g.toNonIndexed() : g));
  const merged = mergeGeometries(flat)!;
  for (const g of [...parts, ...flat]) g.dispose();
  return merged;
}

/** Each shape: its geometry (lying along x, resting on y = 0), how wide it is across, and how high one on top of two lies. */
function thingGeometry(shape: ThingShape): { geo: THREE.BufferGeometry; across: number; top: number } {
  switch (shape) {
    case 'log':
    case 'sheaf': {
      const r = shape === 'log' ? 0.045 : 0.05;
      const g = new THREE.CylinderGeometry(r, r, shape === 'log' ? 0.26 : 0.22, 10);
      g.rotateZ(Math.PI / 2);
      g.translate(0, r, 0);
      return { geo: g, across: 2 * r, top: r * 1.7 };
    }
    case 'block': {
      const g = new THREE.BoxGeometry(0.14, 0.09, 0.11);
      g.translate(0, 0.045, 0);
      return { geo: g, across: 0.11, top: 0.09 };
    }
    case 'shoot':
    case 'young':
    case 'tall':
    case 'ripe': {
      const h = { shoot: 0.06, young: 0.1, tall: 0.15, ripe: 0.17 }[shape];
      return { geo: tuft(h, shape === 'ripe'), across: 0.05, top: h };
    }
    case 'sapling': {
      const g = new THREE.ConeGeometry(0.055, 0.17, 8);
      g.translate(0, 0.085, 0);
      return { geo: g, across: 0.11, top: 0.05 };
    }
    default: {
      const [x, y, z] = shape === 'sack' ? [0.1, 0.08, 0.08] : shape === 'loaf' ? [0.11, 0.055, 0.075] : [0.13, 0.035, 0.055];
      const g = new THREE.SphereGeometry(0.5, 10, 7);
      g.scale(x, y, z);
      g.translate(0, y / 2, 0);
      return { geo: g, across: z, top: y * 0.8 };
    }
  }
}

/**
 * Things lying about in piles of three on warehouses and the ground, as
 * solid shapes: one batch a shape, every thing a copy in its own colour.
 */
class Things3D {
  readonly group = new THREE.Group();
  private readonly meshes = new Map<ThingShape, { mesh: THREE.InstancedMesh; across: number; top: number }>();
  private version = -1;
  private x = 0;
  private y = 0;
  private readonly matrix = new THREE.Matrix4();
  private readonly turn = new THREE.Quaternion();
  private readonly at = new THREE.Vector3();
  private readonly one = new THREE.Vector3(1, 1, 1);
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly color = new THREE.Color();

  private meshOf(shape: ThingShape, need: number) {
    let m = this.meshes.get(shape);
    if (!m || m.mesh.instanceMatrix.count < need) {
      if (m) {
        this.group.remove(m.mesh);
        m.mesh.dispose();
      }
      const { geo, across, top } = thingGeometry(shape);
      const size = Math.max(256, 2 ** Math.ceil(Math.log2(need)));
      const mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0xffffff }), size);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.count = 0;
      this.group.add(mesh);
      m = { mesh, across, top };
      this.meshes.set(shape, m);
    }
    return m;
  }

  update(eye: Camera, things: SolidThing[], version: number): void {
    if (version !== this.version) {
      this.version = version;
      this.x = Math.floor(eye.x);
      this.y = Math.floor(eye.y);
      const counts = new Map<ThingShape, number>();
      for (const t of things) {
        const shape = (THING_LOOKS[t.kind] ?? THING_LOOKS[1]).shape;
        counts.set(shape, (counts.get(shape) ?? 0) + 1);
      }
      for (const m of this.meshes.values()) m.mesh.count = 0;
      for (const [shape, n] of counts) this.meshOf(shape, n);
      for (const t of things) {
        const look = THING_LOOKS[t.kind] ?? THING_LOOKS[1];
        const m = this.meshOf(look.shape, 0);
        const c = Math.cos(t.angle);
        const s = Math.sin(t.angle);
        // Two side by side below, one on top of them.
        const side = t.pile === 0 ? -0.55 : t.pile === 1 ? 0.55 : 0;
        const ax = -s * side * m.across;
        const az = c * side * m.across;
        this.at.set(wrapDx(t.x - this.x) + ax, t.pile === 2 ? m.top : 0, t.y - this.y + az);
        this.turn.setFromAxisAngle(this.up, -t.angle);
        this.matrix.compose(this.at, this.turn, this.one);
        const k = m.mesh.count++;
        m.mesh.setMatrixAt(k, this.matrix);
        m.mesh.setColorAt(k, this.color.set(look.color));
      }
      for (const m of this.meshes.values()) {
        m.mesh.instanceMatrix.needsUpdate = true;
        if (m.mesh.instanceColor) m.mesh.instanceColor.needsUpdate = true;
      }
    }
    this.group.position.set(wrapDx(this.x - eye.x), 0, this.y - eye.y);
  }
}
