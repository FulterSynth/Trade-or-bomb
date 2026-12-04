import type { Camera } from './camera';
import { HALL_SIZE } from './config';
import type { Rgb } from './renderer';

// Town halls are small 3D models: a stone base, the main hall with a roof in
// the country's colour, a clock tower with a white clock face, and the
// country's two-coloured flag on top. Flat colours and a fixed light keep them
// in the map's simple style while staying easy to recognise.

// The model is drawn on a 9 × 9 grid and scaled to the hall's real footprint.
const MODEL_SIZE = 9;
/** Model units per cell. */
export const HALL_SCALE = HALL_SIZE / MODEL_SIZE;
const MODEL_TOP = 12.4;
/** Height of the flag's top above the ground, in cells (labels go above it). */
export const HALL_TOP = MODEL_TOP * HALL_SCALE;
/** Where the flag pole stands, south of the hall's centre, in cells. */
export const HALL_FLAG_Y = 2 * HALL_SCALE;

/** A hall to draw: its centre cell and the owner's two colours. */
export interface HallDraw {
  col: number;
  row: number;
  /** Outer colour: roof and the flag's upper half. */
  color: Rgb;
  /** Inner colour: the flag's lower half. */
  inner: Rgb;
}

// Materials: colour slots the shader fills in.
const WALL = 0;
const ROOF = 1; // country colour, a little darker
const STONE = 2;
const DARK = 3; // windows, door, clock rim
const WHITE = 4; // clock face
const FLAG = 5; // country colour
const POLE = 6; // flag pole, clock hands
const TOWER = 7;
const FLAG_INNER = 8; // country's inner colour

type V3 = [number, number, number];

// Light from the south-east and above (x east, y south, z up).
const LIGHT: V3 = (() => {
  const l: V3 = [0.35, 0.55, 0.76];
  const n = Math.hypot(...l);
  return [l[0] / n, l[1] / n, l[2] / n];
})();

class MeshBuilder {
  readonly data: number[] = [];

  /** A flat polygon (convex, in order) facing `normal`. */
  face(points: V3[], normal: V3, material: number): void {
    const shade = 0.6 + 0.4 * Math.max(0, normal[0] * LIGHT[0] + normal[1] * LIGHT[1] + normal[2] * LIGHT[2]);
    for (let i = 1; i + 1 < points.length; i++) {
      for (const p of [points[0], points[i], points[i + 1]]) {
        this.data.push(p[0] * HALL_SCALE, p[1] * HALL_SCALE, p[2] * HALL_SCALE, shade, material);
      }
    }
  }

  /** A box without its bottom. */
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, material: number): void {
    this.face([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], material);
    this.face([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [0, 1, 0], material);
    this.face([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], material);
    this.face([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], [1, 0, 0], material);
    this.face([[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]], [-1, 0, 0], material);
  }

  /** A gable roof whose ridge runs west to east. */
  gable(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, material: number): void {
    const ym = (y0 + y1) / 2;
    const slope = (z1 - z0) / (ym - y0);
    const n = Math.hypot(1, slope);
    this.face([[x0, y1, z0], [x1, y1, z0], [x1, ym, z1], [x0, ym, z1]], [0, slope / n, 1 / n], material);
    this.face([[x0, y0, z0], [x1, y0, z0], [x1, ym, z1], [x0, ym, z1]], [0, -slope / n, 1 / n], material);
    this.face([[x1, y0, z0], [x1, y1, z0], [x1, ym, z1]], [1, 0, 0], material);
    this.face([[x0, y0, z0], [x0, y1, z0], [x0, ym, z1]], [-1, 0, 0], material);
  }

  /** A four-sided pyramid roof. */
  pyramid(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, material: number): void {
    const apex: V3 = [(x0 + x1) / 2, (y0 + y1) / 2, z1];
    const sx = (z1 - z0) / ((x1 - x0) / 2);
    const sy = (z1 - z0) / ((y1 - y0) / 2);
    const nx = Math.hypot(1, sx);
    const ny = Math.hypot(1, sy);
    this.face([[x0, y1, z0], [x1, y1, z0], apex], [0, sy / ny, 1 / ny], material);
    this.face([[x0, y0, z0], [x1, y0, z0], apex], [0, -sy / ny, 1 / ny], material);
    this.face([[x1, y0, z0], [x1, y1, z0], apex], [sx / nx, 0, 1 / nx], material);
    this.face([[x0, y0, z0], [x0, y1, z0], apex], [-sx / nx, 0, 1 / nx], material);
  }

  /** A rectangle on a south-facing wall at depth y. */
  southPanel(x0: number, x1: number, y: number, z0: number, z1: number, material: number): void {
    this.face([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], [0, 1, 0], material);
  }

  /** A rectangle on a wall facing east (dir 1) or west (dir -1) at x. */
  sidePanel(x: number, dir: 1 | -1, y0: number, y1: number, z0: number, z1: number, material: number): void {
    this.face([[x, y0, z0], [x, y1, z0], [x, y1, z1], [x, y0, z1]], [dir, 0, 0], material);
  }

  /** A disc on a south-facing wall. */
  southDisc(cx: number, y: number, cz: number, r: number, material: number, segments = 20): void {
    const points: V3[] = [];
    for (let i = 0; i < segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      points.push([cx + r * Math.cos(a), y, cz + r * Math.sin(a)]);
    }
    this.face(points, [0, 1, 0], material);
  }
}

/** The town hall model, centred on its footprint, in model units (9 across). */
function buildHall(): Float32Array {
  const m = new MeshBuilder();
  m.box(-4.5, 4.5, -4.5, 4.5, 0, 0.45, STONE);
  // Main hall and its roof.
  m.box(-3.9, 3.9, -3.4, 1.6, 0.45, 3.4, WALL);
  m.gable(-4.2, 4.2, -3.75, 1.95, 3.4, 5.3, ROOF);
  // Clock tower at the front (south, towards the camera).
  m.box(-1.4, 1.4, 0.6, 3.4, 0.45, 7.4, TOWER);
  m.box(-1.6, 1.6, 0.4, 3.6, 7.4, 7.7, STONE);
  m.pyramid(-1.6, 1.6, 0.4, 3.6, 7.7, 10.2, ROOF);
  // Door, window and clock on the tower's front.
  m.southPanel(-0.55, 0.55, 3.42, 0.45, 2.3, DARK);
  m.southPanel(-0.35, 0.35, 3.42, 3.3, 4.3, DARK);
  m.southDisc(0, 3.42, 6.05, 1.08, DARK);
  m.southDisc(0, 3.44, 6.05, 0.9, WHITE);
  m.southPanel(-0.07, 0.07, 3.46, 6.0, 6.75, POLE); // minute hand
  m.southPanel(0, 0.5, 3.46, 6.0, 6.12, POLE); // hour hand
  // Windows along the main hall's front and sides.
  for (const x of [-3.1, -2.2, 2.2, 3.1]) m.southPanel(x - 0.3, x + 0.3, 1.62, 1.4, 2.7, DARK);
  for (const y of [-2.4, -1.2, 0.0]) {
    m.sidePanel(3.92, 1, y - 0.3, y + 0.3, 1.4, 2.7, DARK);
    m.sidePanel(-3.92, -1, y - 0.3, y + 0.3, 1.4, 2.7, DARK);
  }
  // Two-coloured flag on the tower's spire.
  m.box(-0.07, 0.07, 1.93, 2.07, 10.0, MODEL_TOP, POLE);
  m.box(0.07, 1.95, 1.97, 2.03, MODEL_TOP - 0.55, MODEL_TOP - 0.05, FLAG);
  m.box(0.07, 1.95, 1.97, 2.03, MODEL_TOP - 1.05, MODEL_TOP - 0.55, FLAG_INNER);
  return new Float32Array(m.data);
}

const VERTEX = /* glsl */ `#version 300 es
layout(location = 0) in vec3 aPos;     // model position in cells, z up
layout(location = 1) in vec2 aLook;    // light shade, material
layout(location = 2) in vec2 aAt;      // hall centre relative to uOrigin, in cells
layout(location = 3) in vec4 aColor;   // country's outer colour, opacity
layout(location = 4) in vec3 aInner;   // country's inner colour

uniform vec2 uViewport;
uniform vec2 uCenter;      // camera centre relative to uOrigin
uniform float uZoom;
uniform float uPitch;
uniform float uFocal;

out vec3 vColor;
out float vAlpha;
out float vFar;

void main() {
  float sn = sin(uPitch);
  float cs = cos(uPitch);
  float dist = uFocal / uZoom;
  vec3 p = vec3(aAt + aPos.xy - uCenter, aPos.z);
  vec3 v = p - vec3(0.0, dist * sn, dist * cs);
  float depth = -v.y * sn - v.z * cs;
  float down = v.y * cs - v.z * sn;
  float near = dist * 0.02;
  float far = dist * 20.0;
  gl_Position = vec4(
    uFocal * v.x / (0.5 * uViewport.x),
    -uFocal * down / (0.5 * uViewport.y),
    ((far + near) * depth - 2.0 * far * near) / (far - near),
    depth
  );

  int m = int(aLook.y + 0.5);
  vec3 c =
    m == ${WALL} ? vec3(0.95, 0.9, 0.81) :
    m == ${ROOF} ? aColor.rgb * 0.88 :
    m == ${STONE} ? vec3(0.78, 0.75, 0.69) :
    m == ${DARK} ? vec3(0.3, 0.36, 0.42) :
    m == ${WHITE} ? vec3(1.0) :
    m == ${FLAG} ? aColor.rgb :
    m == ${POLE} ? vec3(0.22, 0.26, 0.3) :
    m == ${FLAG_INNER} ? aInner :
    vec3(0.92, 0.85, 0.73);
  vColor = c * aLook.x;
  vAlpha = aColor.a;
  vFar = clamp((depth / dist - 1.0) * 0.6, 0.0, 1.0) * 0.35 * sn;
}
`;

const FRAGMENT = /* glsl */ `#version 300 es
precision highp float;

uniform vec3 uHaze;

in vec3 vColor;
in float vAlpha;
in float vFar;
out vec4 outColor;

void main() {
  outColor = vec4(mix(vColor, uHaze, vFar), vAlpha);
}
`;

const UNIFORMS = ['uViewport', 'uCenter', 'uZoom', 'uPitch', 'uFocal', 'uHaze'] as const;

/** Below this zoom (CSS px per cell) halls are too small to draw; the overlay marks them instead. */
export const HALLS_MIN_ZOOM = 1.5;

// Per hall: position (2), outer colour and opacity (4), inner colour (3).
const INSTANCE_FLOATS = 9;
const INSTANCE_BYTES = INSTANCE_FLOATS * 4;

/** Draws every town hall in view, plus a see-through one where the player is about to found a country. */
export class HallRenderer {
  private program: WebGLProgram | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private instances: WebGLBuffer | null = null;
  private uniforms = {} as Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;
  private vertexCount = 0;

  constructor(
    private readonly gl: WebGL2RenderingContext,
    private readonly link: (gl: WebGL2RenderingContext, v: string, f: string) => WebGLProgram,
  ) {
    this.init();
  }

  init(): void {
    const gl = this.gl;
    this.program = this.link(gl, VERTEX, FRAGMENT);
    for (const name of UNIFORMS) this.uniforms[name] = gl.getUniformLocation(this.program, name);
    const mesh = buildHall();
    this.vertexCount = mesh.length / 5;
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
    this.instances = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instances);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, INSTANCE_BYTES, 0);
    gl.vertexAttribDivisor(2, 1);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 4, gl.FLOAT, false, INSTANCE_BYTES, 8);
    gl.vertexAttribDivisor(3, 1);
    gl.enableVertexAttribArray(4);
    gl.vertexAttribPointer(4, 3, gl.FLOAT, false, INSTANCE_BYTES, 24);
    gl.vertexAttribDivisor(4, 1);
    gl.bindVertexArray(null);
  }

  draw(
    camera: Camera,
    scale: number,
    viewport: [number, number],
    halls: HallDraw[],
    ghost: HallDraw | null,
    haze: Rgb,
  ): void {
    if (camera.zoom < HALLS_MIN_ZOOM || !this.program || (!halls.length && !ghost)) return;
    const gl = this.gl;
    const u = this.uniforms;
    // Positions relative to the camera's cell keep 32-bit floats precise.
    const ox = Math.floor(camera.x);
    const oy = Math.floor(camera.y);
    const cols = camera.cols;
    const rel = (h: HallDraw) => {
      let x = h.col + 0.5 - ox;
      x -= cols * Math.round(x / cols);
      return [x, h.row + 0.5 - oy];
    };

    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);
    gl.uniform2f(u.uViewport, viewport[0], viewport[1]);
    gl.uniform2f(u.uCenter, camera.x - ox, camera.y - oy);
    gl.uniform1f(u.uZoom, camera.zoom * scale);
    gl.uniform1f(u.uPitch, camera.pitch);
    gl.uniform1f(u.uFocal, camera.focal * scale);
    gl.uniform3fv(u.uHaze, haze);
    gl.enable(gl.DEPTH_TEST);

    if (halls.length) {
      const data = new Float32Array(halls.length * INSTANCE_FLOATS);
      halls.forEach((h, i) => data.set([...rel(h), ...h.color, 1, ...h.inner], i * INSTANCE_FLOATS));
      gl.bindBuffer(gl.ARRAY_BUFFER, this.instances);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
      gl.depthMask(true);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, this.vertexCount, halls.length);
    }
    if (ghost) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.instances);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([...rel(ghost), ...ghost.color, 0.6, ...ghost.inner]), gl.DYNAMIC_DRAW);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, this.vertexCount, 1);
      gl.disable(gl.BLEND);
      gl.depthMask(true);
    }
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(null);
  }
}
