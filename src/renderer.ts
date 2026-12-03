import type { Camera } from './camera';
import type { Cell } from './grid';
import type { LandMask } from './land';
import { MountainBlocks } from './blocks';
import { FRAGMENT_SHADER, VERTEX_SHADER } from './shaders';

export type Rgb = [number, number, number];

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
  'uCenter',
  'uZoom',
  'uDpr',
  'uPitch',
  'uFocal',
  'uGrid',
  'uLand',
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

/** Draws the map with WebGL2: one draw call per frame, whatever the zoom. */
export class MapRenderer {
  private readonly gl: WebGL2RenderingContext;
  private program: WebGLProgram | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private landTexture: WebGLTexture | null = null;
  private uniforms = {} as Record<UniformName, WebGLUniformLocation | null>;
  private blocks: MountainBlocks | null = null;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly land: LandMask,
  ) {
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: true,
      stencil: false,
      powerPreference: 'high-performance',
    });
    if (!gl) throw new Error('WebGL2 is not available');
    this.gl = gl;
    this.init();
  }

  /** Creates GPU resources. Called again after a lost WebGL context is restored. */
  init(): void {
    const gl = this.gl;
    this.program = linkProgram(gl, VERTEX_SHADER, FRAGMENT_SHADER);
    for (const name of UNIFORMS) this.uniforms[name] = gl.getUniformLocation(this.program, name);
    this.vao = gl.createVertexArray();

    this.landTexture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.landTexture);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    // One channel per biome (R grass, G desert, B tundra) plus A for mountains,
    // so mipmaps blend colours smoothly when zoomed out.
    const { cols, rows, data } = this.land;
    const rgba = new Uint8Array(cols * rows * 4);
    for (let i = 0; i < data.length; i++) {
      const code = data[i];
      if (!code) continue;
      rgba[i * 4 + ((code - 1) % 3)] = 255;
      if (code > 3) rgba[i * 4 + 3] = 255;
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.generateMipmap(gl.TEXTURE_2D);

    if (this.blocks) this.blocks.init();
    else this.blocks = new MountainBlocks(gl, this.land, linkProgram);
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

  render(camera: Camera, hover: Cell | null, selected: Cell | null, palette: Palette): void {
    const gl = this.gl;
    if (gl.isContextLost() || !this.program) return;
    const u = this.uniforms;
    const scale = this.canvas.width / camera.width; // device pixels per CSS pixel

    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.landTexture);

    gl.uniform2f(u.uViewport, this.canvas.width, this.canvas.height);
    gl.uniform2f(u.uCenter, camera.x, camera.y);
    gl.uniform1f(u.uZoom, camera.zoom * scale);
    gl.uniform1f(u.uDpr, scale);
    gl.uniform1f(u.uPitch, camera.pitch);
    gl.uniform1f(u.uFocal, camera.focal * scale);
    gl.uniform2f(u.uGrid, this.land.cols, this.land.rows);
    gl.uniform1i(u.uLand, 0);
    gl.uniform2f(u.uHover, hover ? hover.col : -1, hover ? hover.row : -1);
    gl.uniform2f(u.uSelected, selected ? selected.col : -1, selected ? selected.row : -1);
    gl.uniform3fv(u.uSpace, palette.space);
    gl.uniform3fv(u.uSea, palette.sea);
    gl.uniform3fv(u.uGrass, palette.grass);
    gl.uniform3fv(u.uDesert, palette.desert);
    gl.uniform3fv(u.uTundra, palette.tundra);
    gl.uniform3fv(u.uHoverColor, palette.hover);
    gl.uniform3fv(u.uSelectedColor, palette.selected);

    gl.bindVertexArray(this.vao);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.blocks?.draw(camera, scale, [this.canvas.width, this.canvas.height], hover, selected, palette);
  }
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
