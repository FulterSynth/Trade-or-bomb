import { CODES, MAX_MOUNTAIN_HEIGHT, TERRITORY_FILL, TERRITORY_R2 } from './config';
import type { Camera } from './camera';
import type { Cell } from './grid';
import { CELLS_PER_LEVEL, type LandMask } from './land';
import { MAX_TERRITORIES, SNOW_SHARE } from './shaders';
import type { HallDraw } from './halls';
import type { Palette } from './renderer';

// Mountain cells are drawn as raised blocks, each at its own height, so ranges
// stand out in 3D when the camera tilts. Only blocks around the view are sent
// to the GPU, and that list is reused until the view moves out of it.

/**
 * Below this zoom (CSS px per cell) the camera is nearly straight down, so the
 * ground shader's flat colours look the same and blocks are skipped.
 */
export const BLOCKS_MIN_ZOOM = 4;

const VERTEX = /* glsl */ `#version 300 es
layout(location = 0) in vec4 aCorner;   // x, y, z in 0..1 and the face id
layout(location = 1) in vec4 aBlock;    // column, row, height in cells, biome (1–3) + 4 × hidden sides (1 south, 2 west, 4 east)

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
uniform int uHallCount;                     // territories near the view
uniform vec2 uHallAt[${MAX_TERRITORIES}];   // their halls' centre cells, relative to the box corner
uniform vec3 uHallColor[${MAX_TERRITORIES}];   // outer side of their borders
uniform vec3 uHallInner[${MAX_TERRITORIES}];   // inner side of their borders, and their fill

out vec3 vColor;
out vec2 vUv;
out float vFar;
flat out float vFace;
flat out float vMark;
flat out vec4 vOwner;   // country's outer colour, a = 1 when the block stands in a territory
flat out vec3 vInner;   // country's inner colour
flat out vec4 vEdges;   // 1 where the top's west, east, north, south edge is the territory's border

const vec3 SNOW = vec3(0.97, 0.98, 1.0);

void main() {
  float sn = sin(uPitch);
  float cs = cos(uPitch);
  float dist = uFocal / uZoom;
  float dx = aBlock.x - uCenter.x;
  dx -= uGrid.x * floor(dx / uGrid.x + 0.5);       // nearest copy across the date line
  // The camera looks north, so a block shows its top, its south face and the
  // west or east face, whichever is turned towards the screen centre.
  int hidden = int(aBlock.w + 0.5) >> 2;
  bool west = dx + 0.5 > 0.0;
  vec3 corner = aCorner.xyz;
  if (aCorner.w > 1.5) corner.x = west ? 0.0 : 1.0;
  bool skip = (aCorner.w > 0.5 && aCorner.w < 1.5 && (hidden & 1) != 0)
    || (aCorner.w > 1.5 && (hidden & (west ? 2 : 4)) != 0);
  vec3 p = vec3(dx + corner.x, aBlock.y - uCenter.y + corner.y, corner.z * aBlock.z);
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
  if (skip) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);   // a face hidden behind a neighbour: outside the clip box

  int biome = int(aBlock.w + 0.5) & 3;
  vec3 base = biome == 2 ? uDesert : biome == 3 ? uTundra : uGrass;
  float tall = aBlock.z / ${MAX_MOUNTAIN_HEIGHT.toFixed(1)};
  if (biome != 2 && tall > ${SNOW_SHARE.toFixed(2)}) base = SNOW;      // snowy summits, except in the desert
  vFace = aCorner.w;
  // Flat shading: lit top, the south face towards the camera, darker east and west faces.
  float shade = vFace < 0.5 ? 1.0 : vFace < 1.5 ? 0.8 : 0.7;
  vColor = base * shade;
  vUv = vFace < 0.5 ? corner.xy : vFace < 1.5 ? vec2(corner.x, corner.z * aBlock.z) : vec2(corner.y, corner.z * aBlock.z);
  vFar = clamp((depth / dist - 1.0) * 0.6, 0.0, 1.0) * 0.35 * sn;
  vMark = aBlock.xy == uSelected ? 2.0 : aBlock.xy == uHover ? 1.0 : 0.0;

  vOwner = vec4(0.0);
  vInner = vec3(0.0);
  vEdges = vec4(0.0);
  for (int i = 0; i < ${MAX_TERRITORIES}; i++) {
    if (i >= uHallCount) break;
    vec2 d = aBlock.xy - uHallAt[i];
    if (dot(d, d) > ${TERRITORY_R2.toFixed(1)}) continue;
    vOwner = vec4(uHallColor[i], 1.0);
    vInner = uHallInner[i];
    vEdges = vec4(
      dot(d - vec2(1.0, 0.0), d - vec2(1.0, 0.0)),
      dot(d + vec2(1.0, 0.0), d + vec2(1.0, 0.0)),
      dot(d - vec2(0.0, 1.0), d - vec2(0.0, 1.0)),
      dot(d + vec2(0.0, 1.0), d + vec2(0.0, 1.0))
    );
    vEdges = step(${(TERRITORY_R2 + 0.5).toFixed(1)}, vEdges);
    break;
  }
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
flat in vec4 vOwner;
flat in vec3 vInner;
flat in vec4 vEdges;
out vec4 outColor;

void main() {
  vec3 color = vColor;
  // Thin darker edges keep the blocks readable as separate cells.
  vec2 w = fwidth(vUv);
  vec2 edge = min(vUv, 1.0 - vUv) / max(w, vec2(1e-5));
  float line = 1.0 - smoothstep(0.5, 1.5, vFace < 0.5 ? min(edge.x, edge.y) : edge.x);
  color = mix(color, color * 0.82, line);
  if (vOwner.a > 0.5) {
    color = mix(color, vInner, vFace < 0.5 ? ${TERRITORY_FILL.toFixed(2)} : ${(TERRITORY_FILL / 2).toFixed(2)});
    if (vFace < 0.5) {
      // The border runs over the tops too: outer colour at the edge, inner inside it.
      vec2 px = max(fwidth(vUv), vec2(1e-5));
      vec4 away = vec4(vUv.x, 1.0 - vUv.x, vUv.y, 1.0 - vUv.y) / px.xxyy;   // device px to each edge
      away = mix(vec4(1e9), away, vEdges);
      float e = min(min(away.x, away.y), min(away.z, away.w));
      float w = clamp(0.4 / max(px.x, px.y), 4.0, 12.0);
      if (e < 0.5 * w) color = vOwner.rgb;
      else if (e < w) color = vInner;
    }
  }
  if (vMark > 1.5) color = mix(color, uSelectedColor, 0.45);
  else if (vMark > 0.5) color = mix(color, uHoverColor, 0.35);
  color = mix(color, mix(uSea, vec3(0.97, 0.98, 1.0), 0.55), vFar);
  outColor = vec4(color, 1.0);
}
`;

// The three faces of a unit block a north-facing camera can see: 0 top,
// 1 south, 2 side (moved to the west or east edge in the vertex shader).
const FACES: [number, number, number][][] = [
  [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]],
  [[0, 1, 0], [1, 1, 0], [1, 1, 1], [0, 1, 1]],
  [[0, 0, 0], [0, 1, 0], [0, 1, 1], [0, 0, 1]],
];
const INDEX_COUNT = FACES.length * 6;

function blockCorners(): Float32Array {
  return new Float32Array(FACES.flatMap((quad, face) => quad.flatMap((corner) => [...corner, face])));
}

function blockIndices(): Uint16Array {
  return new Uint16Array(FACES.flatMap((_, face) => [0, 1, 2, 0, 2, 3].map((i) => face * 4 + i)));
}

const UNIFORMS = [
  'uViewport', 'uCenter', 'uZoom', 'uPitch', 'uFocal', 'uGrid', 'uHover', 'uSelected', 'uHallCount', 'uHallAt', 'uHallColor', 'uHallInner',
  'uGrass', 'uDesert', 'uTundra', 'uSea', 'uHoverColor', 'uSelectedColor',
] as const;

const levelOf = (v: number) => (v / CODES) | 0;

export class MountainBlocks {
  private program: WebGLProgram | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private instances: WebGLBuffer | null = null;
  private uniforms = {} as Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;
  private count = 0;
  private scratch = new Float32Array(1 << 16);
  private cached: [number, number, number, number] | null = null; // x0, x1, y0, y1 in cells
  private origin: [number, number] = [0, 0]; // the box corner, in cells
  private builtVersion = -1;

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
    gl.bufferData(gl.ARRAY_BUFFER, blockCorners(), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, blockIndices(), gl.STATIC_DRAW);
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
    // The ground the screen shows, and the same at the height of the tallest
    // block (the view rays meet that level nearer the camera): a block can
    // only show if it stands within the two.
    const ground = [
      camera.screenToWorld(0, 0),
      camera.screenToWorld(camera.width, 0),
      camera.screenToWorld(0, camera.height),
      camera.screenToWorld(camera.width, camera.height),
    ];
    const dist = camera.focal / camera.zoom;
    const eye = { x: camera.x, y: camera.y + dist * Math.sin(camera.pitch), z: dist * Math.cos(camera.pitch) };
    const k = Math.max(0, (eye.z - MAX_MOUNTAIN_HEIGHT) / eye.z);
    const corners = [...ground, ...ground.map((c) => ({ x: eye.x + (c.x - eye.x) * k, y: eye.y + (c.y - eye.y) * k }))];
    const xs = corners.map((c) => c.x);
    const ys = corners.map((c) => c.y);
    const margin = 2;
    const view = [Math.min(...xs) - margin, Math.max(...xs) + margin, Math.min(...ys) - margin, Math.max(...ys) + margin];
    const c = this.cached;
    const inside = c && view[0] >= c[0] && view[1] <= c[1] && view[2] >= c[2] && view[3] <= c[3];
    if (inside && this.builtVersion === this.land.version) return;

    // Cache a box half again as big as the view, so small moves need no rebuild.
    const padX = (view[1] - view[0]) * 0.25;
    const padY = (view[3] - view[2]) * 0.25;
    const box: [number, number, number, number] = [view[0] - padX, view[1] + padX, view[2] - padY, view[3] + padY];
    const { cols, rows } = this.land;
    const r0 = Math.max(0, Math.floor(box[2]));
    const r1 = Math.min(rows - 1, Math.ceil(box[3]));
    const c0 = Math.floor(box[0]);
    const c1 = Math.min(c0 + cols - 1, Math.ceil(box[1]));
    // Two rows of map bytes (this one and the one south of it), with one extra column each side.
    const width = c1 - c0 + 3;
    let row = new Uint8Array(width);
    let south = new Uint8Array(width);
    this.land.readRow(r0, c0 - 1, width, south);
    let out = this.scratch;
    let n = 0;
    for (let r = r0; r <= r1; r++) {
      [row, south] = [south, row];
      if (r + 1 < rows) this.land.readRow(r + 1, c0 - 1, width, south);
      else south.fill(0);
      for (let k = 1; k < width - 1; k++) {
        const v = row[k];
        const code = v % CODES;
        if (code <= 3) continue;
        if (n + 4 > out.length) {
          const grown = new Float32Array(out.length * 2);
          grown.set(out);
          out = this.scratch = grown;
        }
        // Positions are relative to the box corner: 32-bit floats on the GPU
        // are not precise enough for whole-map cell numbers.
        out[n++] = k - 1;
        out[n++] = r - r0;
        // A side is hidden when the neighbour there stands at least as tall.
        const level = (v / CODES) | 0;
        const hidden =
          (levelOf(south[k]) >= level ? 1 : 0) | (levelOf(row[k - 1]) >= level ? 2 : 0) | (levelOf(row[k + 1]) >= level ? 4 : 0);
        out[n++] = level * CELLS_PER_LEVEL;
        out[n++] = code - 3 + 4 * hidden;
      }
    }
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instances);
    gl.bufferData(gl.ARRAY_BUFFER, out.subarray(0, n), gl.DYNAMIC_DRAW);
    this.count = n / 4;
    this.cached = box;
    this.origin = [c0, r0];
    this.builtVersion = this.land.version;
  }

  /** A cell relative to the box corner, taking the copy of its column nearest the camera. */
  private relative(cell: Cell | null, camera: Camera): [number, number] {
    if (!cell) return [-1e6, -1e6];
    const cols = this.land.cols;
    let x = cell.col - this.origin[0];
    x -= cols * Math.round((x - (camera.x - this.origin[0])) / cols);
    return [x, cell.row - this.origin[1]];
  }

  draw(
    camera: Camera,
    scale: number,
    viewport: [number, number],
    hover: Cell | null,
    selected: Cell | null,
    palette: Palette,
    territories: HallDraw[],
  ): void {
    if (camera.zoom < BLOCKS_MIN_ZOOM || !this.program) return;
    this.update(camera);
    if (!this.count) return;
    const gl = this.gl;
    const u = this.uniforms;
    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);
    gl.uniform2f(u.uViewport, viewport[0], viewport[1]);
    let cx = camera.x - this.origin[0];
    cx -= this.land.cols * Math.round((cx - ((this.cached![0] + this.cached![1]) / 2 - this.origin[0])) / this.land.cols);
    gl.uniform2f(u.uCenter, cx, camera.y - this.origin[1]);
    gl.uniform1f(u.uZoom, camera.zoom * scale);
    gl.uniform1f(u.uPitch, camera.pitch);
    gl.uniform1f(u.uFocal, camera.focal * scale);
    gl.uniform2f(u.uGrid, this.land.cols, this.land.rows);
    gl.uniform2f(u.uHover, ...this.relative(hover, camera));
    gl.uniform2f(u.uSelected, ...this.relative(selected, camera));
    gl.uniform3fv(u.uGrass, palette.grass);
    gl.uniform3fv(u.uDesert, palette.desert);
    gl.uniform3fv(u.uTundra, palette.tundra);
    gl.uniform3fv(u.uSea, palette.sea);
    gl.uniform3fv(u.uHoverColor, palette.hover);
    gl.uniform3fv(u.uSelectedColor, palette.selected);
    const count = Math.min(territories.length, MAX_TERRITORIES);
    const at = new Float32Array(MAX_TERRITORIES * 2);
    const colors = new Float32Array(MAX_TERRITORIES * 3);
    const inners = new Float32Array(MAX_TERRITORIES * 3);
    for (let i = 0; i < count; i++) {
      at.set(this.relative({ col: territories[i].col, row: territories[i].row }, camera), i * 2);
      colors.set(territories[i].color, i * 3);
      inners.set(territories[i].inner, i * 3);
    }
    gl.uniform1i(u.uHallCount, count);
    gl.uniform2fv(u.uHallAt, at);
    gl.uniform3fv(u.uHallColor, colors);
    gl.uniform3fv(u.uHallInner, inners);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.drawElementsInstanced(gl.TRIANGLES, INDEX_COUNT, gl.UNSIGNED_SHORT, 0, this.count);
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(null);
  }
}
