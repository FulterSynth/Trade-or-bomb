import * as THREE from 'three';
import type { Camera } from './camera';
import { GRID_COLS, GRID_ROWS } from './config';
import type { ForestHall, ForestSink, TreeLayer } from './forest';
import type { Rock } from './rocks';
import { wrapDx } from './territory';
import { BROADLEAF, FIR, PALM, SNOWY_FIR, type Tree } from './trees';

// Trees, tufts of wild wheat and potato, and boulders standing on the map in
// 3D, close up: the same ones the flat map shows (forest.ts lists them, a
// square of SQUARE × SQUARE cells at a time), as low shapes of a few faces,
// many of each drawn at once (instancing).

/** Cells along a side of the squares the trees are listed by. */
const SQUARE = 16;
/** Squares kept listed at once. */
const MAX_SQUARES = 600;

/** Crown colours by kind of tree and shade (as forest.ts). */
const CROWNS: Record<number, string[]> = {
  [BROADLEAF]: ['#5b9e47', '#67aa4f', '#52923f'],
  [FIR]: ['#3f8350', '#488d58', '#3a7749'],
  [PALM]: ['#70b04c', '#63a244', '#7bbb57'],
  [SNOWY_FIR]: ['#4d7c66', '#57836f', '#46725e'],
};
const BARK = '#7a5232';
const ROCKS = ['#9a958d', '#c4a679'];

/** The shapes, each drawn for many at once: what stands where, by part. */
const PARTS = ['trunk', 'leafy', 'fir', 'snow', 'palm', 'rock', 'wheat', 'potato'] as const;
type Part = (typeof PARTS)[number];

/** One thing's part: where (cells from the square's corner), how big each way, turned, and its colour. */
type Piece = [x: number, y: number, z: number, sx: number, sy: number, sz: number, turn: number, color: number];

/** The pieces of a square of the land, listed once. */
interface Square {
  deps: unknown[];
  col0: number;
  row0: number;
  parts: Map<Part, Piece[]>;
  used: number;
}

function geometryOf(part: Part): THREE.BufferGeometry {
  let g: THREE.BufferGeometry;
  switch (part) {
    case 'trunk':
      g = new THREE.CylinderGeometry(0.5, 0.6, 1, 6);
      g.translate(0, 0.5, 0);
      return g;
    case 'leafy':
      g = new THREE.IcosahedronGeometry(1, 0);
      return g;
    case 'fir':
      g = new THREE.ConeGeometry(1, 1, 7);
      g.translate(0, 0.5, 0);
      return g;
    case 'snow':
      g = new THREE.ConeGeometry(1, 1, 7);
      g.translate(0, 0.5, 0);
      return g;
    case 'palm':
      // A star of fronds: a low wide cone, drooping.
      g = new THREE.ConeGeometry(1, 0.5, 7, 1, true);
      g.rotateX(Math.PI);
      g.translate(0, 0.25, 0);
      return g;
    case 'rock':
      g = new THREE.DodecahedronGeometry(1, 0);
      return g;
    case 'wheat':
      g = new THREE.ConeGeometry(1, 1, 5);
      g.translate(0, 0.5, 0);
      return g;
    case 'potato':
      g = new THREE.SphereGeometry(1, 7, 5);
      return g;
  }
}

/** Takes what forest.ts lists into pieces. */
class Lister implements ForestSink {
  parts = new Map<Part, Piece[]>();
  private readonly color = new THREE.Color();

  private put(part: Part, piece: Piece): void {
    let list = this.parts.get(part);
    if (!list) this.parts.set(part, (list = []));
    list.push(piece);
  }

  private hex(c: string): number {
    return this.color.set(c).getHex();
  }

  add(t: Tree, x: number, y: number, r: number, cut = 0): void {
    const bare = (cut & 7) === 7;
    const left = 1 - 0.22 * ((cut & 1) + ((cut >> 1) & 1) + ((cut >> 2) & 1));
    const crown = this.hex(CROWNS[t.kind][t.shade] ?? CROWNS[t.kind][0]);
    const bark = this.hex(BARK);
    if (t.kind === PALM) {
      const tall = 2.4 * r;
      this.put('trunk', [x, 0, y, 0.12 * r, bare ? 0.8 * r : tall, 0.12 * r, 0, bark]);
      if (!bare) this.put('palm', [x, tall - 0.1 * r, y, 1.1 * r * left, 0.9 * r, 1.1 * r * left, t.turn, crown]);
      return;
    }
    if (t.kind === BROADLEAF) {
      this.put('trunk', [x, 0, y, 0.16 * r, bare ? 0.8 * r : 1.1 * r, 0.16 * r, 0, bark]);
      if (!bare) this.put('leafy', [x, 1.55 * r, y, r * left, 0.95 * r * left, r * left, t.turn, crown]);
      return;
    }
    // Firs: a cone on a short trunk; snowed over in the tundra.
    this.put('trunk', [x, 0, y, 0.14 * r, bare ? 0.8 * r : 0.5 * r, 0.14 * r, 0, bark]);
    if (bare) return;
    this.put('fir', [x, 0.35 * r, y, r * left, 2.6 * r * left, r * left, t.turn, crown]);
    if (t.kind === SNOWY_FIR) this.put('snow', [x, 0.35 * r + 1.45 * r * left, y, 0.55 * r * left, 1.2 * r * left, 0.55 * r * left, t.turn, this.hex('#f2f7f5')]);
  }

  wheat(x: number, y: number, r: number, turn: number): void {
    this.put('wheat', [x, 0, y, 0.7 * r, 2.4 * r, 0.7 * r, turn, this.hex('#d9b84f')]);
  }

  potato(x: number, y: number, r: number, turn: number): void {
    this.put('potato', [x, 0.2 * r, y, r, 0.55 * r, r, turn, this.hex('#4f7f35')]);
  }

  rock(rock: Rock, x: number, y: number, r: number, sandy: boolean): void {
    this.put('rock', [x, 0.15 * r, y, r, 0.62 * r, 0.85 * r, rock.turn, this.hex(ROCKS[sandy ? 1 : 0])]);
  }
}

/** The trees and boulders in 3D: added to a scene, brought up to date each frame. */
export class Trees3D {
  readonly group = new THREE.Group();
  private readonly squares = new Map<string, Square>();
  private readonly meshes = new Map<Part, THREE.InstancedMesh>();
  private readonly geometries = new Map<Part, THREE.BufferGeometry>();
  private readonly material = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
  private readonly palmMaterial = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true, side: THREE.DoubleSide });
  /** The squares drawn now, and the corner the pieces were placed from. */
  private shown = '';
  /** Changes whenever other trees are shown. */
  get shownKey(): string {
    return this.shown;
  }
  /** Cells kept clear of trees (see Solids.clear). */
  private clear: Set<number> = new Set();
  private originCol = 0;
  private originRow = 0;
  private frame = 0;
  private readonly matrix = new THREE.Matrix4();
  private readonly quat = new THREE.Quaternion();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly pos = new THREE.Vector3();
  private readonly size = new THREE.Vector3();
  private readonly color = new THREE.Color();

  constructor() {
    for (const part of PARTS) this.geometries.set(part, geometryOf(part));
    this.group.visible = false;
  }

  /**
   * Shows the trees on the ground in view (and `margin` cells round it), or
   * none when `trees` is null. Lists squares not yet listed for up to
   * `budget` milliseconds; returns true while some are left to list.
   */
  update(eye: Camera, trees: TreeLayer | null, halls: ForestHall[], shadows: boolean, clear: Set<number> = new Set(), budget = 8): boolean {
    this.frame++;
    if (!trees) {
      this.group.visible = false;
      return false;
    }
    this.group.visible = true;
    const { view } = eye.flatView(3);
    const halfW = view.width / 2 / eye.zoom;
    const halfH = view.height / 2 / eye.zoom;
    const t0 = Math.floor((view.x - halfW) / SQUARE);
    const t1 = Math.floor((view.x + halfW) / SQUARE);
    const r0 = Math.max(0, Math.floor((view.y - halfH) / SQUARE));
    const r1 = Math.min(Math.floor(GRID_ROWS / SQUARE) - 1, Math.floor((view.y + halfH) / SQUARE));
    const until = performance.now() + budget;
    let waiting = false;
    const keys: string[] = [];
    const list: Square[] = [];
    for (let ty = r0; ty <= r1; ty++) {
      for (let tx = t0; tx <= t1; tx++) {
        const wrapped = (((tx * SQUARE) % GRID_COLS) + GRID_COLS) % GRID_COLS;
        const col0 = wrapped;
        const row0 = ty * SQUARE;
        const key = `${col0}/${row0}`;
        const deps = trees.square(col0, row0, SQUARE, halls);
        let sq = this.squares.get(key);
        if (!deps) {
          // The land is still loading here: keep what was listed.
          if (sq) {
            sq.used = this.frame;
            keys.push(`${key}:${version(sq)}`);
            list.push(sq);
          }
          waiting = true;
          continue;
        }
        if (!sq || !sameDeps(sq.deps, deps)) {
          if (performance.now() > until && sq) {
            waiting = true;
          } else if (performance.now() > until) {
            waiting = true;
            continue;
          } else {
            const lister = new Lister();
            trees.list(col0, row0, SQUARE, deps, halls, lister);
            sq = { deps, col0, row0, parts: lister.parts, used: this.frame };
            this.squares.set(key, sq);
          }
        }
        sq.used = this.frame;
        keys.push(key + ':' + version(sq));
        list.push(sq);
      }
    }
    let cleared = 0;
    for (const c of clear) cleared = (Math.imul(cleared, 31) + c) | 0;
    const shown = `${keys.join('|')}#${clear.size}/${cleared}`;
    if (shown !== this.shown) {
      this.shown = shown;
      this.clear = clear;
      this.rebuild(list, eye);
    }
    this.group.position.set(wrapDx(this.originCol - eye.x), 0, this.originRow - eye.y);
    for (const mesh of this.meshes.values()) mesh.castShadow = shadows;
    this.evict();
    return waiting;
  }

  /** Lays every piece of the squares in view into the shapes drawn many at once. */
  private rebuild(list: Square[], eye: Camera): void {
    this.originCol = Math.floor(eye.x);
    this.originRow = Math.floor(eye.y);
    for (const part of PARTS) {
      let count = 0;
      for (const sq of list) count += sq.parts.get(part)?.length ?? 0;
      let mesh = this.meshes.get(part);
      if (!mesh || mesh.instanceMatrix.count < count) {
        if (mesh) {
          this.group.remove(mesh);
          mesh.dispose();
        }
        const capacity = Math.max(64, Math.ceil(count * 1.5));
        mesh = new THREE.InstancedMesh(this.geometries.get(part)!, part === 'palm' ? this.palmMaterial : this.material, capacity);
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        this.meshes.set(part, mesh);
        this.group.add(mesh);
      }
      let k = 0;
      for (const sq of list) {
        const pieces = sq.parts.get(part);
        if (!pieces) continue;
        const dx = wrapDx(sq.col0 - this.originCol);
        const dz = sq.row0 - this.originRow;
        for (const [x, y, z, sx, sy, sz, turn, color] of pieces) {
          if (this.clear.size && this.clear.has((sq.row0 + Math.floor(z)) * GRID_COLS + ((sq.col0 + Math.floor(x)) % GRID_COLS))) continue;
          this.quat.setFromAxisAngle(this.up, turn);
          this.pos.set(dx + x, y, dz + z);
          this.size.set(sx, sy, sz);
          this.matrix.compose(this.pos, this.quat, this.size);
          mesh.setMatrixAt(k, this.matrix);
          mesh.setColorAt(k, this.color.setHex(color));
          k++;
        }
      }
      mesh.count = k;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  private evict(): void {
    if (this.squares.size <= MAX_SQUARES) return;
    const old = [...this.squares].filter(([, s]) => s.used < this.frame).sort((a, b) => a[1].used - b[1].used);
    for (const [key] of old.slice(0, this.squares.size - MAX_SQUARES)) this.squares.delete(key);
  }
}

/** A number that changes whenever a square is listed afresh. */
const versions = new WeakMap<Square, number>();
let next = 1;
function version(sq: Square): number {
  let v = versions.get(sq);
  if (!v) versions.set(sq, (v = next++));
  return v;
}

function sameDeps(a: unknown[], b: unknown[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}
