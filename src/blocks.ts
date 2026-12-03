import { MAX_MOUNTAIN_HEIGHT } from './config';
import type { Camera } from './camera';
import type { Cell } from './grid';
import type { LandMask } from './land';
import type { Palette } from './renderer';

// Mountain cells are drawn as raised blocks, each at its own height, so ranges
// stand out in 3D when the camera tilts. Only blocks around the view are sent
// to the GPU, and that list is reused until the view moves out of it.

/** Below this zoom (CSS px per cell) the camera looks straight down and blocks are skipped. */
export const BLOCKS_MIN_ZOOM = 1.5;

const VERTEX = /* glsl */ `#version 300 es
layout(location = 0) in vec4 aCorner;   // x, y, z in 0..1 and the face id
layout(location = 1) in vec4 aBlock;    // column, row, height in cells, biome (1 grass, 2 desert, 3 tundra)

uniform vec2 uViewport;
uniform vec2 uCenter;
uniform float uZoom;
uniform float uPitch;
uniform float uFocal;
uniform vec2 uGrid;
uniform vec2 uHover;
uniform vec2 uSelected;
uniform vec3 uGrass;
uniform vec3 uDesert;
uniform vec3 uTundra;

out vec3 vColor;
out vec2 vUv;
out float vFar;
flat out float vFace;
flat out float vMark;

const vec3 SNOW = vec3(0.97, 0.98, 1.0);

void main() {
  float sn = sin(uPitch);
  float cs = cos(uPitch);
  float dist = uFocal / uZoom;
  float dx = aBlock.x - uCenter.x;
  dx -= uGrid.x * floor(dx / uGrid.x + 0.5);       // nearest copy across the date line
  vec3 p = vec3(dx + aCorner.x, aBlock.y - uCenter.y + aCorner.y, aCorner.z * aBlock.z);
  vec3 v = p - vec3(0.0, dist * sn, dist * cs);   // from the eye
  float depth = -v.y * sn - v.z * cs;
  float right = v.x;
  float down = v.y * cs - v.z * sn;
  float near = dist * 0.02;
  float far = dist * 20.0;
  gl_Position = vec4(
    uFocal * right / (0.5 * uViewport.x),
    -uFocal * down / (0.5 * uViewport.y),
    ((far + near) * depth - 2.0 * far * near) / (far - near),
    depth
  );

  int biome = int(aBlock.w + 0.5);
  vec3 base = biome == 2 ? uDesert : biome == 3 ? uTundra : uGrass;
  float tall = aBlock.z / ${MAX_MOUNTAIN_HEIGHT.toFixed(1)};
  if (biome != 2 && tall > 0.45) base = SNOW;      // snowy summits, except in the desert
  vFace = aCorner.w;
  // Flat shading: lit top, the south face towards the camera, darker east, west and north faces.
  float shade = vFace < 0.5 ? 1.0 : vFace < 1.5 ? 0.6 : vFace < 2.5 ? 0.8 : 0.7;
  vColor = base * shade;
  vUv = vFace < 0.5 ? aCorner.xy : vFace < 2.5 ? vec2(aCorner.x, aCorner.z * aBlock.z) : vec2(aCorner.y, aCorner.z * aBlock.z);
  vFar = clamp((depth / dist - 1.0) * 0.6, 0.0, 1.0) * 0.35 * sn;
  vMark = aBlock.xy == uSelected ? 2.0 : aBlock.xy == uHover ? 1.0 : 0.0;
}
`;

const FRAGMENT = /* glsl */ `#version 300 es
precision highp float;

uniform vec3 uSea;
uniform vec3 uHoverColor;
uniform vec3 uSelectedColor;

in vec3 vColor;
in vec2 vUv;
in float vFar;
flat in float vFace;
flat in float vMark;
out vec4 outColor;

void main() {
  vec3 color = vColor;
  // Thin darker edges keep the blocks readable as separate cells.
  vec2 w = fwidth(vUv);
  vec2 edge = min(vUv, 1.0 - vUv) / max(w, vec2(1e-5));
  float line = 1.0 - smoothstep(0.5, 1.5, vFace < 0.5 ? min(edge.x, edge.y) : edge.x);
  color = mix(color, color * 0.82, line);
  if (vMark > 1.5) color = mix(color, uSelectedColor, 0.45);
  else if (vMark > 0.5) color = mix(color, uHoverColor, 0.35);
  color = mix(color, mix(uSea, vec3(0.97, 0.98, 1.0), 0.55), vFar);
  outColor = vec4(color, 1.0);
}
`;

// Five faces of a unit block (no bottom): 0 top, 1 north, 2 south, 3 west, 4 east.
const FACES: [number, number, number][][] = [
  [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]],
  [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]],
  [[0, 1, 0], [1, 1, 0], [1, 1, 1], [0, 1, 1]],
  [[0, 0, 0], [0, 1, 0], [0, 1, 1], [0, 0, 1]],
  [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]],
];

function cubeCorners(): Float32Array {
  const out: number[] = [];
  FACES.forEach((quad, face) => {
    for (const i of [0, 1, 2, 0, 2, 3]) out.push(...quad[i], face);
  });
  return new Float32Array(out);
}

const UNIFORMS = [
  'uViewport', 'uCenter', 'uZoom', 'uPitch', 'uFocal', 'uGrid', 'uHover', 'uSelected',
  'uGrass', 'uDesert', 'uTundra', 'uSea', 'uHoverColor', 'uSelectedColor',
] as const;

export class MountainBlocks {
  private program: WebGLProgram | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private instances: WebGLBuffer | null = null;
  private uniforms = {} as Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;
  private count = 0;
  private cached: [number, number, number, number] | null = null; // x0, x1, y0, y1 in cells

  constructor(
    private readonly gl: WebGL2RenderingContext,
    private readonly land: LandMask,
    private readonly link: (gl: WebGL2RenderingContext, v: string, f: string) => WebGLProgram,
  ) {
    this.init();
  }

  init(): void {
    const gl = this.gl;
    this.program = this.link(gl, VERTEX, FRAGMENT);
    for (const name of UNIFORMS) this.uniforms[name] = gl.getUniformLocation(this.program, name);
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, cubeCorners(), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    this.instances = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instances);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(1, 1);
    gl.bindVertexArray(null);
    this.cached = null;
  }

  /** Makes sure the blocks around the current view are on the GPU. */
  private update(camera: Camera): void {
    const corners = [
      camera.screenToWorld(0, 0),
      camera.screenToWorld(camera.width, 0),
      camera.screenToWorld(0, camera.height),
      camera.screenToWorld(camera.width, camera.height),
    ];
    const xs = corners.map((c) => c.x);
    const ys = corners.map((c) => c.y);
    const margin = MAX_MOUNTAIN_HEIGHT * 3 + 2;
    const view = [Math.min(...xs) - margin, Math.max(...xs) + margin, Math.min(...ys) - margin, Math.max(...ys) + margin];
    const c = this.cached;
    if (c && view[0] >= c[0] && view[1] <= c[1] && view[2] >= c[2] && view[3] <= c[3]) return;

    // Cache a box half again as big as the view, so small moves need no rebuild.
    const padX = (view[1] - view[0]) * 0.25;
    const padY = (view[3] - view[2]) * 0.25;
    const box: [number, number, number, number] = [view[0] - padX, view[1] + padX, view[2] - padY, view[3] + padY];
    const { cols, rows, data, heights } = this.land;
    const r0 = Math.max(0, Math.floor(box[2]));
    const r1 = Math.min(rows - 1, Math.ceil(box[3]));
    const c0 = Math.floor(box[0]);
    const c1 = Math.min(c0 + cols - 1, Math.ceil(box[1]));
    const out: number[] = [];
    for (let r = r0; r <= r1; r++) {
      for (let cx = c0; cx <= c1; cx++) {
        const col = ((cx % cols) + cols) % cols;
        const i = r * cols + col;
        const code = data[i];
        if (code > 3) out.push(col, r, heights[i], code - 3);
      }
    }
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instances);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.DYNAMIC_DRAW);
    this.count = out.length / 4;
    this.cached = box;
  }

  draw(camera: Camera, scale: number, viewport: [number, number], hover: Cell | null, selected: Cell | null, palette: Palette): void {
    if (camera.zoom < BLOCKS_MIN_ZOOM || !this.program) return;
    this.update(camera);
    if (!this.count) return;
    const gl = this.gl;
    const u = this.uniforms;
    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);
    gl.uniform2f(u.uViewport, viewport[0], viewport[1]);
    gl.uniform2f(u.uCenter, camera.x, camera.y);
    gl.uniform1f(u.uZoom, camera.zoom * scale);
    gl.uniform1f(u.uPitch, camera.pitch);
    gl.uniform1f(u.uFocal, camera.focal * scale);
    gl.uniform2f(u.uGrid, this.land.cols, this.land.rows);
    gl.uniform2f(u.uHover, hover ? hover.col : -1, hover ? hover.row : -1);
    gl.uniform2f(u.uSelected, selected ? selected.col : -1, selected ? selected.row : -1);
    gl.uniform3fv(u.uGrass, palette.grass);
    gl.uniform3fv(u.uDesert, palette.desert);
    gl.uniform3fv(u.uTundra, palette.tundra);
    gl.uniform3fv(u.uSea, palette.sea);
    gl.uniform3fv(u.uHoverColor, palette.hover);
    gl.uniform3fv(u.uSelectedColor, palette.selected);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 30, this.count);
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(null);
  }
}
