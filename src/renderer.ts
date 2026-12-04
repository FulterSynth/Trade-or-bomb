import {
  COARSE_COLS,
  COARSE_ROWS,
  CODES,
  HEIGHT_LEVELS,
  MID_TILE_COLS,
  MID_TILE_ROWS,
  SEA_DEPTH,
  TILE_COLS,
  TILE_ROWS,
  TILE_SIZE,
} from './config';
import type { Camera } from './camera';
import type { Cell } from './grid';
import { ATLAS_SLOTS_X, ATLAS_SLOTS_Y, type LandMask, MID_BASE } from './land';
import { tilesInView } from './view-tiles';
import { MountainBlocks } from './blocks';
import { FRAGMENT_SHADER, MAX_TERRITORIES, SNOW_SHARE, VERTEX_SHADER } from './shaders';
import { HALL_TOP, type HallDraw, HallRenderer } from './halls';
import { TERRITORY_RADIUS } from './config';
import { wrapDx } from './territory';

export type Rgb = [number, number, number];

/** What the game puts on the map besides the land itself. */
export interface Scene {
  /** Every town hall, with its country's colour. */
  halls: HallDraw[];
  /** Where the player is about to found a country, and whether the place is free. */
  preview: (HallDraw & { valid: boolean }) | null;
}

export interface Palette {
  space: Rgb;
  sea: Rgb;
  grass: Rgb;
  desert: Rgb;
  tundra: Rgb;
  hover: Rgb;
  selected: Rgb;
}

const UNIFORMS = [
  'uViewport',
  'uCenterCell',
  'uCenterFrac',
  'uZoom',
  'uDpr',
  'uPitch',
  'uFocal',
  'uGrid',
  'uCoarse',
  'uOverview',
  'uAtlas',
  'uTiles',
  'uMidTiles',
  'uSeaDepth',
  'uHallCount',
  'uHallAt',
  'uHallColor',
  'uHallInner',
  'uPreview',
  'uPreviewColor',
  'uPreviewInner',
  'uHover',
  'uSelected',
  'uSpace',
  'uSea',
  'uGrass',
  'uDesert',
  'uTundra',
  'uHoverColor',
  'uSelectedColor',
] as const;

type UniformName = (typeof UNIFORMS)[number];

/** What main.ts draws the map with: the 3D WebGL 2 renderer, or the flat one on the 2D canvas. */
export interface MapPainter {
  /** Set by the owner: asks for one more frame, for work spread over several frames. */
  onRedraw: () => void;
  /** Creates GPU resources again after a lost context is restored. */
  init(): void;
  /** Matches the drawing buffer to the canvas' CSS size times the pixel ratio. */
  resize(cssWidth: number, cssHeight: number, pixelRatio: number): void;
  render(camera: Camera, hover: Cell | null, selected: Cell | null, palette: Palette, scene: Scene): void;
}

/** Draws the map with WebGL2: one draw call per frame, whatever the zoom. */
export class MapRenderer implements MapPainter {
  onRedraw: () => void = () => {};
  private readonly gl: WebGL2RenderingContext;
  private program: WebGLProgram | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private coarseTexture: WebGLTexture | null = null;
  private overviewTexture: WebGLTexture | null = null;
  private atlasTexture: WebGLTexture | null = null;
  private tileTable: WebGLTexture | null = null;
  private midTable: WebGLTexture | null = null;
  private readonly tableData = new Uint8Array(TILE_COLS * TILE_ROWS * 4);
  private readonly midTableData = new Uint8Array(MID_TILE_COLS * MID_TILE_ROWS * 4);
  private tableVersion = -1;
  private uniforms = {} as Record<UniformName, WebGLUniformLocation | null>;
  private blocks: MountainBlocks | null = null;
  private halls: HallRenderer | null = null;

  /**
   * Throws when the browser has no WebGL 2, or (unless `allowSoftware`) only
   * draws it without the graphics card, which is too slow for this map: the
   * flat 2D map is quicker then.
   */
  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly land: LandMask,
    allowSoftware = false,
  ) {
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: true,
      stencil: false,
      powerPreference: 'high-performance',
      failIfMajorPerformanceCaveat: !allowSoftware,
    });
    if (!gl) throw new Error('WebGL2 is not available, or only without the graphics card');
    this.gl = gl;
    this.init();
  }

  /** Creates GPU resources. Called again after a lost WebGL context is restored. */
  init(): void {
    const gl = this.gl;
    this.program = linkProgram(gl, VERTEX_SHADER, FRAGMENT_SHADER);
    for (const name of UNIFORMS) this.uniforms[name] = gl.getUniformLocation(this.program, name);
    this.vao = gl.createVertexArray();

    const { coarse, index, midIndex } = this.land;
    const limit = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
    if (COARSE_ROWS > limit || ATLAS_SLOTS_Y * TILE_SIZE > limit) {
      throw new Error(`Відеокарта не тягне мапу (максимум текстури ${limit})`);
    }
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);

    // Coarse map: each texel packs four neighbouring map bytes (code plus
    // height), so the whole Earth fits in one texture no side of which exceeds 4096.
    this.coarseTexture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.coarseTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, COARSE_COLS / CELLS_PER_TEXEL, COARSE_ROWS, 0, gl.RGBA, gl.UNSIGNED_BYTE, coarse);
    setFilter(gl, gl.NEAREST, gl.NEAREST);

    // Zoomed out: a quarter-size overview of the coarse map with one channel per
    // biome (R grass, G desert, B tundra) and A for mountains, so mipmaps blend
    // colours smoothly.
    const ow = COARSE_COLS / OVERVIEW_STEP;
    const oh = COARSE_ROWS / OVERVIEW_STEP;
    const sums = new Uint16Array(ow * oh * 4);
    const snowLevel = SNOW_SHARE * HEIGHT_LEVELS;
    // What each map byte adds to its overview texel: the colour channel (0 grass,
    // 1 desert, 2 tundra), plus 4 for a mountain that darkens; -1 for water.
    // Snowy summits count as tundra, the closest colour.
    const kind = new Int8Array(256).map((_, v) => {
      const code = v % CODES;
      if (!code) return -1;
      if (code > 3 && code !== 5 && ((v / CODES) | 0) > snowLevel) return 2;
      return ((code - 1) % 3) + (code > 3 ? 4 : 0);
    });
    // Startup waits for this pass over the coarse map, so it reads every other
    // row only, four cells (one texel's width) at a time, and skips all-water runs.
    const words = new Uint32Array(coarse.buffer, coarse.byteOffset, coarse.length >> 2);
    const rowWords = COARSE_COLS / OVERVIEW_STEP;
    for (let r = 0; r < COARSE_ROWS; r += 2) {
      const orow = ((r / OVERVIEW_STEP) | 0) * ow * 4;
      const line = r * rowWords;
      for (let oc = 0; oc < ow; oc++) {
        if (words[line + oc] === 0) continue;
        const o = orow + oc * 4;
        for (let c = (line + oc) * 4, end = c + 4; c < end; c++) {
          const k = kind[coarse[c]];
          if (k < 0) continue;
          sums[o + (k & 3)]++;
          if (k & 4) sums[o + 3]++;
        }
      }
    }
    const overview = new Uint8Array(sums.length);
    const area = (OVERVIEW_STEP * OVERVIEW_STEP) / 2; // every other row was read
    for (let i = 0; i < sums.length; i++) overview[i] = Math.round((sums[i] * 255) / area);
    this.overviewTexture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.overviewTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, ow, oh, 0, gl.RGBA, gl.UNSIGNED_BYTE, overview);
    setFilter(gl, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);

    // Tiles near the camera, of both the middle level and full detail, live in
    // slots of one atlas texture, packed four cells per texel like the coarse map.
    this.atlasTexture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.atlasTexture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, (ATLAS_SLOTS_X * TILE_SIZE) / CELLS_PER_TEXEL, ATLAS_SLOTS_Y * TILE_SIZE);
    setFilter(gl, gl.NEAREST, gl.NEAREST);

    // One texel per tile, a table per level: R = 0 not loaded, 1 in the atlas,
    // 2 uniform; G = slot or the uniform byte.
    const table = (data: Uint8Array, uniform: number[], cols: number, rows: number) => {
      data.fill(0);
      uniform.forEach((v, id) => {
        if (v >= 0) {
          data[id * 4] = 2;
          data[id * 4 + 1] = v;
        }
      });
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
      setFilter(gl, gl.NEAREST, gl.NEAREST);
      return texture;
    };
    this.tileTable = table(this.tableData, index.uniform, TILE_COLS, TILE_ROWS);
    this.midTable = table(this.midTableData, midIndex.uniform, MID_TILE_COLS, MID_TILE_ROWS);
    this.tableVersion = -1;
    this.land.reuploadAll();

    if (this.blocks) this.blocks.init();
    else this.blocks = new MountainBlocks(gl, this.land, linkProgram);
    if (this.halls) this.halls.init();
    else this.halls = new HallRenderer(gl, linkProgram);
  }

  /** Matches the drawing buffer to the canvas' CSS size times the pixel ratio. */
  resize(cssWidth: number, cssHeight: number, pixelRatio: number): void {
    const width = Math.max(1, Math.round(cssWidth * pixelRatio));
    const height = Math.max(1, Math.round(cssHeight * pixelRatio));
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
  }

  render(camera: Camera, hover: Cell | null, selected: Cell | null, palette: Palette, scene: Scene): void {
    const gl = this.gl;
    if (gl.isContextLost() || !this.program) return;
    const u = this.uniforms;
    const scale = this.canvas.width / camera.width; // device pixels per CSS pixel

    this.land.want(tilesInView(camera, scale));
    this.syncTiles();

    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);
    const textures = [this.coarseTexture, this.overviewTexture, this.atlasTexture, this.tileTable, this.midTable];
    textures.forEach((texture, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, texture);
    });

    gl.uniform2f(u.uViewport, this.canvas.width, this.canvas.height);
    // The centre is split into a whole cell and a fraction: 32-bit floats on the
    // GPU are not precise enough for positions on a 28800-cell-wide map.
    const cx = Math.floor(camera.x);
    const cy = Math.floor(camera.y);
    gl.uniform2f(u.uCenterCell, cx, cy);
    gl.uniform2f(u.uCenterFrac, camera.x - cx, camera.y - cy);
    gl.uniform1f(u.uZoom, camera.zoom * scale);
    gl.uniform1f(u.uDpr, scale);
    gl.uniform1f(u.uPitch, camera.pitch);
    gl.uniform1f(u.uFocal, camera.focal * scale);
    gl.uniform2i(u.uGrid, this.land.cols, this.land.rows);
    gl.uniform1i(u.uCoarse, 0);
    gl.uniform1i(u.uOverview, 1);
    gl.uniform1i(u.uAtlas, 2);
    gl.uniform1i(u.uTiles, 3);
    gl.uniform1i(u.uMidTiles, 4);
    gl.uniform1f(u.uSeaDepth, SEA_DEPTH);

    // Territories near the view, nearest first, as cells relative to the centre cell.
    const near = hallsInView(camera, scene.halls, TERRITORY_RADIUS + HALL_TOP);
    const count = Math.min(near.length, MAX_TERRITORIES);
    const at = new Float32Array(MAX_TERRITORIES * 2);
    const colors = new Float32Array(MAX_TERRITORIES * 3);
    const inners = new Float32Array(MAX_TERRITORIES * 3);
    const rel = (h: HallDraw) => [wrapDx(h.col - cx), h.row - cy];
    for (let i = 0; i < count; i++) {
      at.set(rel(near[i]), i * 2);
      colors.set(near[i].color, i * 3);
      inners.set(near[i].inner, i * 3);
    }
    gl.uniform1i(u.uHallCount, count);
    gl.uniform2fv(u.uHallAt, at);
    gl.uniform3fv(u.uHallColor, colors);
    gl.uniform3fv(u.uHallInner, inners);
    const preview = scene.preview;
    const [px, py] = preview ? rel(preview) : [0, 0];
    gl.uniform4f(u.uPreview, px, py, preview ? (preview.valid ? 1 : 2) : 0, 0);
    gl.uniform3fv(u.uPreviewColor, preview?.color ?? [1, 1, 1]);
    gl.uniform3fv(u.uPreviewInner, preview?.inner ?? [1, 1, 1]);
    gl.uniform2f(u.uHover, hover ? hover.col : -1, hover ? hover.row : -1);
    gl.uniform2f(u.uSelected, selected ? selected.col : -1, selected ? selected.row : -1);
    gl.uniform3fv(u.uSpace, palette.space);
    gl.uniform3fv(u.uSea, palette.sea);
    gl.uniform3fv(u.uGrass, palette.grass);
    gl.uniform3fv(u.uDesert, palette.desert);
    gl.uniform3fv(u.uTundra, palette.tundra);
    gl.uniform3fv(u.uHoverColor, palette.hover);
    gl.uniform3fv(u.uSelectedColor, palette.selected);

    // Mountain blocks go first, so the ground (the costly shader) then skips
    // every pixel they cover: it lies at the far end of the depth range.
    gl.clear(gl.DEPTH_BUFFER_BIT);
    const viewport: [number, number] = [this.canvas.width, this.canvas.height];
    this.blocks?.draw(camera, scale, viewport, hover, selected, palette, near);
    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(false);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.depthMask(true);
    gl.depthFunc(gl.LESS);
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(null);
    const haze: Rgb = [0, 1, 2].map((k) => palette.sea[k] + (0.97 - palette.sea[k]) * 0.55) as Rgb;
    this.halls?.draw(camera, scale, viewport, near, preview?.valid ? preview : null, haze);
  }

  /** Copies newly arrived tiles into the atlas and refreshes the tile tables. */
  private syncTiles(): void {
    const gl = this.gl;
    const uploads = this.land.takeUploads();
    if (uploads.length) {
      gl.bindTexture(gl.TEXTURE_2D, this.atlasTexture);
      for (const { slot, data } of uploads) {
        const x = (slot % ATLAS_SLOTS_X) * (TILE_SIZE / CELLS_PER_TEXEL);
        const y = ((slot / ATLAS_SLOTS_X) | 0) * TILE_SIZE;
        gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, TILE_SIZE / CELLS_PER_TEXEL, TILE_SIZE, gl.RGBA, gl.UNSIGNED_BYTE, data);
      }
    }
    if (this.tableVersion === this.land.version) return;
    this.tableVersion = this.land.version;
    const slots = this.land.slots();
    const update = (texture: WebGLTexture | null, data: Uint8Array, uniform: number[], base: number, cols: number, rows: number) => {
      uniform.forEach((v, id) => {
        if (v >= 0) return;
        const slot = slots.get(base + id);
        data[id * 4] = slot === undefined ? 0 : 1;
        data[id * 4 + 1] = slot ?? 0;
      });
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, cols, rows, gl.RGBA, gl.UNSIGNED_BYTE, data);
    };
    update(this.tileTable, this.tableData, this.land.index.uniform, 0, TILE_COLS, TILE_ROWS);
    update(this.midTable, this.midTableData, this.land.midIndex.uniform, MID_BASE, MID_TILE_COLS, MID_TILE_ROWS);
  }
}

/**
 * Halls whose territory or building may show on screen, nearest to the camera
 * first. `margin` widens the ground area the screen covers, in cells.
 */
export function hallsInView(camera: Camera, halls: HallDraw[], margin: number): HallDraw[] {
  const corners = [
    camera.screenToWorld(0, 0),
    camera.screenToWorld(camera.width, 0),
    camera.screenToWorld(0, camera.height),
    camera.screenToWorld(camera.width, camera.height),
  ];
  const xs = corners.map((p) => p.x - camera.x);
  const ys = corners.map((p) => p.y - camera.y);
  const x0 = Math.min(...xs) - margin;
  const x1 = Math.max(...xs) + margin;
  const y0 = Math.min(...ys) - margin;
  const y1 = Math.max(...ys) + margin;
  const found: [number, HallDraw][] = [];
  for (const hall of halls) {
    const dx = wrapDx(hall.col + 0.5 - camera.x);
    const dy = hall.row + 0.5 - camera.y;
    if (dx >= x0 && dx <= x1 && dy >= y0 && dy <= y1) found.push([dx * dx + dy * dy, hall]);
  }
  return found.sort((a, b) => a[0] - b[0]).map(([, hall]) => hall);
}

/** Cells packed into one RGBA texel of the cell texture. */
const CELLS_PER_TEXEL = 4;
/** The overview texture is this many times smaller than the coarse map on each side. */
const OVERVIEW_STEP = 4;

function setFilter(gl: WebGL2RenderingContext, min: number, mag: number): void {
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag);
}

function compileShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('Could not create shader');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
    throw new Error(`Shader compile error: ${gl.getShaderInfoLog(shader)}`);
  }
  return shader;
}

function linkProgram(gl: WebGL2RenderingContext, vertex: string, fragment: string): WebGLProgram {
  const program = gl.createProgram();
  if (!program) throw new Error('Could not create program');
  gl.attachShader(program, compileShader(gl, gl.VERTEX_SHADER, vertex));
  gl.attachShader(program, compileShader(gl, gl.FRAGMENT_SHADER, fragment));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
    throw new Error(`Program link error: ${gl.getProgramInfoLog(program)}`);
  }
  return program;
}
