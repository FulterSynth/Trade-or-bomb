import * as THREE from 'three';
import type { Camera } from './camera';
import { portBox, workBox, farmBox, SHOP_BOX, SAWMILL_BOX, type Box } from './buildings';
import { wrapDx } from './territory';
import { GRID_COLS } from './config';
import { windowsOf, type WindowPlan } from './windows';
import type { ForestHall, TreeLayer } from './forest';
import { Trees3D } from './trees3d';
import { textureOf, skinned, markCurved, type Skin } from './textures3d';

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

/** Someone out and about: where (cells), job, what they carry, how big and pale, and how faint. */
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
}

/** What stands on the map: kept between frames (the flat map lists it when it draws), but for the people. */
export interface Solids {
  halls: SolidHall[];
  homes: SolidHome[];
  shops: SolidShop[];
  works: SolidWork[];
  people: SolidPerson[];
  things: SolidThing[];
  sites: SolidSite[];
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

export const emptySolids = (): Solids => ({ halls: [], homes: [], shops: [], works: [], people: [], things: [], sites: [], busy: new Set(), clear: new Set(), open: false, trees: null, forest: [], version: 0 });

const JOB_COLORS = ['#3a4652', '#2f7bd6', '#ef8a1f', '#8a5a3c', '#7b4fc9'];
/** What people carry, by kind of thing (items.ts): its colour. */
const LOAD_COLORS: Record<number, string> = {
  1: '#8a5a34', 2: '#e2c36a', 3: '#e6c25a', 4: '#9a968e', 5: '#b77d4b', 6: '#c4aa7a', 7: '#5b9e47', 8: '#3f8350', 9: '#70b04c',
  10: '#f1ead8', 11: '#c98a3a', 12: '#d0b68e', 13: '#8fb6c9', 14: '#b08a5a', 15: '#c98f4a', 19: '#c9a060',
};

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
  farm: { wall: '#a8443a', roof: '#c8463c', roofKind: 'gable', walls: 'planks', top: 'shingles' },
  sawmill: { wall: '#8a5a34', roof: '#7d5a3c', roofKind: 'gable', walls: 'planks', top: 'shingles' },
  mill: { wall: '#9a978e', roof: '#8a8f96', roofKind: 'gable', walls: 'stone', top: 'slate' },
  bakery: { wall: '#b4553a', roof: '#c9653e', roofKind: 'gable', walls: 'brick', top: 'tiles' },
  port: { wall: '#5b7f93', roof: '#41657a', roofKind: 'gable', walls: 'planks', top: 'tiles' },
};

type RoofKind = 'hip' | 'gable' | 'steep' | 'flat' | 'dome';

/** Stages of a town in ruins (see ruins.ts): the roofs fall in, the walls break, and at last only low walls stand. */
const ROOFLESS = 3;
const BROKEN = 4;
const FALLEN = 5;
/** The dust over a town in ruins, and how much of it there is at each stage. */
const DUST = '#8f8676';
const DUST_MIX = [0, 0.16, 0.28, 0.36, 0.44, 0.5];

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


const SUN = new THREE.Vector3(-0.55, 1, 0.75).normalize();

/** Cached materials, one per colour, what it is made of, and see-through or not. */
class Paints {
  private readonly cache = new Map<string, THREE.Material>();
  get(color: string | Rgb, alpha = 1, skin?: Skin): THREE.Material {
    const hex = typeof color === 'string' ? color : css(color);
    const key = `${hex}/${alpha}/${skin ?? ''}`;
    let m = this.cache.get(key);
    if (!m) {
      const c = new THREE.Color(hex);
      const tex = skin ? textureOf(skin) : null;
      if (tex) c.multiplyScalar(tex.gain);
      m = new THREE.MeshLambertMaterial({ color: c, map: tex?.map ?? null, transparent: alpha < 1, opacity: alpha, flatShading: true });
      m.userData = { hex, alpha, skin };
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

  roof(parent: THREE.Object3D, kind: RoofKind, color: string, x: number, y: number, z: number, w: number, d: number, h: number, skin?: Skin): THREE.Mesh {
    const geo = roofGeometry(kind, w, d, h);
    if (skin) skinned(geo, new THREE.Vector3(1, 1, 1), skin, false);
    const m = new THREE.Mesh(geo, this.paints.get(color, 1, skin));
    (m.material as THREE.Material).side = THREE.DoubleSide;
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    m.userData.roof = true;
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
  private readonly heads: THREE.InstancedMesh;
  private readonly loads: THREE.InstancedMesh;
  private readonly matrix = new THREE.Matrix4();
  private readonly color = new THREE.Color();
  private width = 1;
  private height = 1;
  /** What the sun's view was last drawn for. */
  private shadowKey = '';

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, premultipliedAlpha: true });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // The sun's view is drawn again only when the camera or what stands changed, not for every step people take.
    this.renderer.shadowMap.autoUpdate = false;
    this.scene.add(new THREE.HemisphereLight(0xf4f8ff, 0x8a8f70, 1.55));
    this.sun = new THREE.DirectionalLight(0xfff3dc, 1.9);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0008;
    this.sun.shadow.normalBias = 0.01;
    this.scene.add(this.sun, this.sun.target);
    this.scene.add(this.root);
    this.scene.add(this.trees.group);
    this.scene.add(this.things.group);
    // Shadows fall on the flat map through a clear sheet over it.
    this.shadowCatcher = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.42 }));
    this.shadowCatcher.rotation.x = -Math.PI / 2;
    this.shadowCatcher.receiveShadow = true;
    this.scene.add(this.shadowCatcher);
    const MAX_PEOPLE = 4096;
    const body = new THREE.CylinderGeometry(0.06, 0.075, 0.17, 8);
    body.translate(0, 0.085, 0);
    this.bodies = new THREE.InstancedMesh(body, new THREE.MeshLambertMaterial({ color: 0xffffff }), MAX_PEOPLE);
    const head = new THREE.SphereGeometry(0.055, 10, 8);
    head.translate(0, 0.215, 0);
    this.heads = new THREE.InstancedMesh(head, new THREE.MeshLambertMaterial({ color: 0xffffff }), MAX_PEOPLE);
    const load = new THREE.BoxGeometry(0.11, 0.07, 0.07);
    load.translate(0, 0.3, 0);
    this.loads = new THREE.InstancedMesh(load, new THREE.MeshLambertMaterial({ color: 0xffffff }), MAX_PEOPLE);
    for (const m of [this.bodies, this.heads, this.loads]) {
      m.castShadow = false;
      m.count = 0;
      m.frustumCulled = false;
      this.scene.add(m);
    }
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
    this.sun.position.copy(SUN).multiplyScalar(200);
    this.sun.target.position.set(0, 0, 0);

    this.updateBuildings(eye, solids);
    this.animate(solids.busy, time);
    this.updatePeople(eye, solids, time);
    this.things.update(eye, solids.things, solids.version);
    const more = this.trees.update(eye, solids.trees, solids.forest, shadows && zoom >= 14, solids.clear);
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
      const info = mat.userData as { hex?: string; alpha?: number; skin?: Skin };
      if (!info.hex) return;
      const c = hex(info.hex);
      o.material = this.paints.get(css([c[0] + (dust[0] - c[0]) * k, c[1] + (dust[1] - c[1]) * k, c[2] + (dust[2] - c[2]) * k]), info.alpha ?? 1, info.skin);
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

  private hallShape(hall: SolidHall): THREE.Object3D {
    const g = new THREE.Group();
    const m = this.make;
    // The stone square, the hall of two storeys in the country's colour, its roof and dome, and the flag.
    m.box(g, '#e4ddd0', 1.5, 0, 1.5, 2.88, 0.04, 2.88, 1, 'paving');
    const body = new THREE.Group();
    body.position.set(1.5, 0.04, 1.42);
    g.add(body);
    const w = 2.24;
    const d = 2.04;
    const tall = 2 * STOREY_H + 0.04;
    const stage = hall.stage ?? 0;
    g.userData.stage = stage;
    g.userData.roofless = stage >= ROOFLESS;
    if (stage >= BROKEN) {
      m.broken(body, shade(hall.color, 0.86), w, tall, d, 'plaster', seedOf(hall.key), stage >= FALLEN ? 0.3 : 0.75);
      return g;
    }
    m.walls(body, shade(hall.color, 0.86), w, tall, d, this.open || stage >= ROOFLESS, 'plaster');
    // White pilasters and a cornice.
    for (let k = 0; k <= 6; k++) m.box(body, '#f4efe6', -w / 2 + (k * w) / 6, 0, d / 2, 0.06, tall, 0.04);
    m.box(body, '#f4efe6', 0, tall - 0.06, 0, w + 0.08, 0.06, d + 0.08).userData.roof = true;
    m.door(body, '#5a4632', hall.door, w, d, middle(hall.door, w, d), 0.3, 0.34);
    m.roof(body, 'hip', css(hall.color), 0, tall, 0, w + 0.1, d + 0.1, 0.32, 'tiles');
    const dome = m.shape(body, unitSphere, hall.inner, 0, tall + 0.22, 0, 0.9, 0.9, 0.9);
    dome.userData.roof = true;
    m.box(body, '#f4efe6', 0, tall + 0.2, 0, 0.7, 0.1, 0.7).userData.roof = true;
    // The flag on its pole, at the north-east corner of the square (taken down when the country is gone).
    if (stage === 0) m.box(g, '#d8d8d8', 2.7, 0, 0.3, 0.04, 1.3, 0.04);
    if (stage === 0) m.box(g, hall.color, 2.97, 1.12, 0.3, 0.5, 0.15, 0.02);
    if (stage === 0) m.box(g, hall.inner, 2.97, 0.97, 0.3, 0.5, 0.15, 0.02);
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
    m.walls(body, look.wall, b.w, tall, b.h, open, look.walls);
    // Corner posts of a log house.
    if (home.look === 4 || home.look === 5) for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.box(body, shade(hex(look.wall), 0.75), (sx * b.w) / 2, 0, (sz * b.h) / 2, 0.06, tall, 0.06);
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
    if (site.progress > 0.3) m.walls(body, '#d6b280', b.w - 0.02, (tall - 0.03) * ((site.progress - 0.3) / 0.7), b.h - 0.02, true, 'planks');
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
      if (work.progress > 0) m.box(body, look.wall, 0, 0.03, 0, b.w - 0.04, (tall - 0.03) * work.progress, b.h - 0.04, 0.85, look.walls);
      return g;
    }
    const stage = work.stage ?? 0;
    g.userData.stage = stage;
    g.userData.roofless = stage >= ROOFLESS;
    if (stage >= BROKEN) {
      m.broken(body, look.wall, b.w, tall, b.h, look.walls, seedOf(work.key), stage >= FALLEN ? 0.35 : 0.75);
      return g;
    }
    m.walls(body, look.wall, b.w, tall, b.h, this.open || stage >= ROOFLESS, look.walls);
    m.door(body, '#4f3320', work.door, b.w, b.h, middle(work.door, b.w, b.h), work.kind === 'farm' ? 0.3 : 0.18, work.kind === 'farm' ? 0.3 : 0.24);
    m.windows(body, windowsOf(work.windows, 0, work.w, work.h, work.door, true), b.w, b.h, Math.floor(storeys), '#33414d', '#efe4cc');
    const lift = look.roofKind === 'flat' ? 0 : Math.min(b.w, b.h) * (look.roofKind === 'steep' ? 0.5 : 0.32);
    m.roof(body, look.roofKind === 'dome' ? 'gable' : look.roofKind, look.roof, 0, tall, 0, b.w + 0.12, b.h + 0.12, lift, look.top);
    if (work.kind === 'bakery' && work.old) {
      // An old bakery's chimney.
      m.box(body, '#8a4a36', b.w * 0.25, tall, -b.h * 0.15, 0.14, lift + 0.22, 0.14, 1, 'brick');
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
    m.walls(hut, look.wall, b.w, STOREY_H, b.h, this.open, look.walls);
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
      m.box(g, '#8a4a36', 0, tall - 0.05, 0, s, top - tall + 0.05, s, 1, 'brick');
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
        const rim = m.shape(wheel, unitCylinder, '#6e5236', 0, -0.03, 0, 0.5, 0.06, 0.5, 1, 'planks');
        rim.rotation.z = Math.PI / 2;
        rim.position.set(-0.03, 0, 0);
        for (let k = 0; k < 8; k++) {
          const paddle = new THREE.Group();
          paddle.rotation.x = (k * Math.PI) / 4;
          wheel.add(paddle);
          m.box(paddle, '#8a6a48', 0, 0.2, 0, 0.12, 0.1, 0.03, 1, 'planks');
        }
        wheel.userData.spin = { key, axis: 'x', speed: 1.6, phase: rnd() * 6 };
        m.box(g, '#5c4630', -0.1, 0, 0, 0.04, 0.24, 0.04);
        m.box(g, '#5c4630', 0.1, 0, 0, 0.04, 0.24, 0.04);
        break;
      }
      case 'mill:c':
        // A grain bin of boards with its lid.
        m.box(g, '#9a7448', 0, 0, 0, 0.42, 0.26, 0.3, 1, 'planks');
        m.box(g, '#7d5a3c', 0, 0.26, 0, 0.46, 0.04, 0.34, 1, 'planks');
        break;
      case 'bakery:out': {
        // A clay oven on a stone footing, its little chimney at the back.
        m.box(g, '#a8a39a', 0, 0, 0, 0.56, 0.08, 0.56, 1, 'stone');
        m.shape(g, unitSphere, '#c98a5a', 0, 0.08, 0, 0.48, 0.42, 0.48, 1, 'clay');
        m.box(g, '#3a2418', 0, 0.08, 0.2, 0.14, 0.1, 0.06);
        m.box(g, '#8a4a36', 0, 0.2, -0.14, 0.08, 0.18, 0.08, 1, 'brick');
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
        m.box(g, '#8a6a48', 0, 0, 0, 0.4, 0.3, 0.3, 1, 'planks');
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
        m.box(g, '#6e5236', 0, 0, 0, 0.3, 0.12, 0.08, 1, 'planks');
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
          m.box(boat, '#7a5232', 0, -0.02, 0, 0.6, 0.1, 0.24, 1, 'planks');
          m.box(boat, '#5c3b22', 0, 0.06, 0, 0.08, 0.02, 0.22);
          m.box(boat, '#7a5232', 0.33, -0.01, 0, 0.1, 0.09, 0.14, 1, 'planks');
          break;
        }
        // A bench with a rod leaning out.
        m.box(g, '#8a6a48', 0, 0.06, 0, 0.36, 0.03, 0.12, 1, 'planks');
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
          m.box(g, '#8a6a48', x, h * 0.45, z, w, 0.025, d, 1, 'planks');
          m.box(g, '#8a6a48', x, h * 0.85, z, w, 0.025, d, 1, 'planks');
        }
        for (const [x, z] of [[-0.44, -0.44], [0.44, -0.44], [0.44, 0.44], [-0.44, 0.44], [0, -0.44], [0, 0.44]]) m.box(g, '#5c4630', x, 0, z, 0.04, h + 0.03, 0.04);
        m.box(g, '#6e5236', 0.2, 0, 0.25, 0.26, 0.06, 0.1, 1, 'planks');
        break;
      }
      default:
        return null;
    }
    return g;
  }

  /** Everyone out and about, where they are now. */
  private updatePeople(eye: Camera, solids: Solids, time: number): void {
    const people = solids.people;
    const n = Math.min(people.length, this.bodies.instanceMatrix.count);
    let k = 0;
    let carried = 0;
    const white = new THREE.Color('#f6f7f8');
    for (let i = 0; i < n; i++) {
      const p = people[i];
      if (p.alpha < 0.3) continue;
      const lift = p.work ? Math.abs(Math.sin(time * 9 + p.x)) * 0.05 : p.bob * 0.04;
      const s = p.size * 1.35;
      this.matrix.makeScale(s, s, s);
      this.matrix.setPosition(wrapDx(p.x - eye.x), lift, p.y - eye.y);
      this.bodies.setMatrixAt(k, this.matrix);
      this.heads.setMatrixAt(k, this.matrix);
      this.color.set(JOB_COLORS[p.job] ?? JOB_COLORS[0]).lerp(white, p.pale);
      this.bodies.setColorAt(k, this.color);
      this.color.set('#f1c9a5').lerp(white, p.pale * 0.6);
      this.heads.setColorAt(k, this.color);
      if (p.load) {
        this.loads.setMatrixAt(carried, this.matrix);
        this.color.set(LOAD_COLORS[p.load] ?? '#c0a070');
        this.loads.setColorAt(carried, this.color);
        carried++;
      }
      k++;
    }
    this.bodies.count = k;
    this.heads.count = k;
    this.loads.count = carried;
    for (const m of [this.bodies, this.heads, this.loads]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }
}

const hex = (c: string): Rgb => {
  const color = new THREE.Color(c);
  const out = { r: 0, g: 0, b: 0 };
  color.getRGB(out, THREE.SRGBColorSpace);
  return [out.r, out.g, out.b];
};
const shade = (c: Rgb, k: number): Rgb => [c[0] * k, c[1] * k, c[2] * k];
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
};

type ThingShape = 'log' | 'sheaf' | 'block' | 'sack' | 'loaf' | 'fish' | 'sapling';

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
