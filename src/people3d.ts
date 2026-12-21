// People on the 3D map, drawn as the flat map draws them: a round figure in
// their job's colour with its ring, what they carry and the little flag of
// their country, each a picture standing up where they are. The pictures are
// drawn once into one sheet (by look, not by person) and the map stands a card
// with its picture at each person, turned to face the eye, so houses in front
// of them hide them and they hide what is behind them.

import * as THREE from 'three';
import { drawPersonPicture, type PersonSpot } from './art';
import { PERSON_RADIUS } from './people';

/** Pixels of a picture's radius on the sheet. */
const PX = 32;
/** A picture's place on the sheet: wide and tall enough for a log carried and the flag over the head. */
const CELL_W = 96;
const CELL_H = 112;
/** Where in its place the figure's middle is. */
const MID_X = 46;
const MID_Y = 70;
const SHEET = 2048;
const COLS = Math.floor(SHEET / CELL_W);
const ROWS = Math.floor(SHEET / CELL_H);
/** The most people drawn at once. */
const MOST = 4096;

/** Someone out and about, as people.ts steps them, with their country's two colours. */
export interface PersonCard {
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
  flag: [[number, number, number], [number, number, number]];
}

const VERTEX = /* glsl */ `
attribute vec4 rect;
attribute float faint;
varying vec2 vUv;
varying float vFaint;
void main() {
  vUv = rect.xy + uv * rect.zw;
  vFaint = faint;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
uniform sampler2D map;
varying vec2 vUv;
varying float vFaint;
void main() {
  vec4 c = texture2D(map, vUv);
  if (c.a * vFaint < 0.01) discard;
  gl_FragColor = vec4(c.rgb, c.a * vFaint);
}
`;

export class People3D {
  readonly mesh: THREE.InstancedMesh;
  private readonly sheet = document.createElement('canvas');
  private readonly ctx: CanvasRenderingContext2D;
  private readonly texture: THREE.CanvasTexture;
  /** Where each look is on the sheet. */
  private readonly places = new Map<string, number>();
  private readonly rects: THREE.InstancedBufferAttribute;
  private readonly faints: THREE.InstancedBufferAttribute;
  private readonly matrix = new THREE.Matrix4();
  private readonly right = new THREE.Vector3();
  private readonly lean = new THREE.Vector3();
  private readonly facing = new THREE.Vector3();
  private readonly at = new THREE.Vector3();

  constructor() {
    this.sheet.width = SHEET;
    this.sheet.height = SHEET;
    const ctx = this.sheet.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    this.ctx = ctx;
    this.texture = new THREE.CanvasTexture(this.sheet);
    this.texture.colorSpace = THREE.NoColorSpace;
    this.texture.anisotropy = 4;
    const geometry = new THREE.PlaneGeometry(1, 1);
    this.rects = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
    this.faints = new THREE.InstancedBufferAttribute(new Float32Array(MOST), 1);
    geometry.setAttribute('rect', this.rects);
    geometry.setAttribute('faint', this.faints);
    const material = new THREE.ShaderMaterial({
      uniforms: { map: { value: this.texture } },
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.InstancedMesh(geometry, material, MOST);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    this.mesh.renderOrder = 2;
  }

  /** Where the picture of `p` is on the sheet, drawn now if it is new there; -1 if the sheet is full. */
  private placeOf(p: PersonCard): number {
    const pale = Math.round(p.pale * 7);
    const hunger = p.hunger > 0 ? 1 + Math.floor(p.hunger * 5) : 0;
    const key = `${p.job}/${pale}/${hunger}/${p.load}/${p.flag.join()}`;
    let at = this.places.get(key);
    if (at !== undefined) return at;
    at = this.places.size;
    if (at >= COLS * ROWS) return -1;
    this.places.set(key, at);
    const spot: PersonSpot = { x: 0, y: 0, job: p.job, load: p.load, work: false, alpha: 1, bob: 0, size: 1, pale: pale / 7, hunger: p.hunger, flag: p.flag };
    const x = (at % COLS) * CELL_W;
    const y = Math.floor(at / COLS) * CELL_H;
    this.ctx.save();
    this.ctx.beginPath();
    this.ctx.rect(x, y, CELL_W, CELL_H);
    this.ctx.clip();
    drawPersonPicture(this.ctx, spot, x + MID_X, y + MID_Y, PX);
    this.ctx.restore();
    this.texture.needsUpdate = true;
    return at;
  }

  /**
   * Stands everyone up about the camera at (ex, ey), seen at `pitch` above
   * the ground and turned `yaw`: each card upright and square to the eye, as
   * tall as it shows the picture unsquashed, leaning back only as the view
   * nears straight down. `time` (seconds) makes them hop as they walk.
   */
  update(people: PersonCard[], ex: number, ey: number, cols: number, pitch: number, yaw: number, time: number): void {
    // A full sheet starts again with the looks wanted now.
    if (this.places.size >= COLS * ROWS - 8) {
      this.places.clear();
      this.ctx.clearRect(0, 0, SHEET, SHEET);
    }
    const sin = Math.sin(pitch);
    const cos = Math.cos(pitch);
    // Up the card: as upright as it can be while it shows the picture at its own height.
    const up = Math.min(2, 1 / Math.max(cos, 1e-3));
    const back = (1 - up * cos) / Math.max(sin, 1e-3);
    this.right.set(Math.cos(yaw), 0, Math.sin(yaw));
    const ahead = [Math.sin(yaw), -Math.cos(yaw)];
    this.lean.set(ahead[0] * back, up, ahead[1] * back);
    this.facing.crossVectors(this.right, this.lean).normalize();
    // Those furthest from the eye first, so the nearer are drawn over them.
    const order = people
      .filter((p) => p.alpha >= 0.05)
      .map((p) => {
        let dx = p.x - ex;
        dx -= cols * Math.round(dx / cols);
        return { p, dx, dz: p.y - ey };
      })
      .sort((a, b) => b.dx * ahead[0] + b.dz * ahead[1] - (a.dx * ahead[0] + a.dz * ahead[1]));
    let k = 0;
    for (const { p, dx, dz } of order) {
      if (k >= MOST) break;
      const at = this.placeOf(p);
      if (at < 0) continue;
      const r = PERSON_RADIUS * p.size;
      const unit = r / PX;
      const lift = p.work ? Math.abs(Math.sin(time * 9 + p.x)) * 0.45 * r : p.bob * 0.32 * r;
      // The figure's middle a radius (and a hop) up the card from the ground, the card's middle from there.
      const along = r + lift + (MID_Y - CELL_H / 2) * unit;
      const aside = (CELL_W / 2 - MID_X) * unit;
      this.at.set(dx, 0, dz).addScaledVector(this.lean, along).addScaledVector(this.right, aside);
      this.matrix.makeBasis(this.right.clone().multiplyScalar(CELL_W * unit), this.lean.clone().multiplyScalar(CELL_H * unit), this.facing);
      this.matrix.setPosition(this.at);
      this.mesh.setMatrixAt(k, this.matrix);
      const u = (at % COLS) * CELL_W;
      const v = Math.floor(at / COLS) * CELL_H;
      // The sheet's rows count down from its top; the texture's up from its bottom.
      this.rects.setXYZW(k, u / SHEET, 1 - (v + CELL_H) / SHEET, CELL_W / SHEET, CELL_H / SHEET);
      this.faints.setX(k, p.alpha);
      k++;
    }
    this.mesh.count = k;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.rects.needsUpdate = true;
    this.faints.needsUpdate = true;
  }
}
