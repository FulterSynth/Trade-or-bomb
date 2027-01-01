// Drawing by the graphics chip (WebGL 2). Everything on the map is one kind
// of thing to it: a small rectangle of a given shape, colour or picture.
// Those are collected in a list, in the order they lie over each other, and
// thousands of them are drawn with one command. Discs, rings and rectangles
// are worked out by the chip itself, with edges as soft as the plain canvas
// makes them, so they are sharp at any size and place; everything else is a
// picture painted once with the plain canvas (see sprites.ts, town-tiles.ts).
//
// Where there is no WebGL 2, or only a slow stand-in for it on the
// processor, renderer.ts draws it all on the plain canvas instead.

import { CELL_PARTS } from './config';

/** A picture on the graphics chip. */
export interface Tex {
  readonly tex: WebGLTexture;
  readonly width: number;
  readonly height: number;
}

/** A picture that can be drawn on again: a texture with a frame to draw into. */
export interface Surface extends Tex {
  readonly frame: WebGLFramebuffer;
}

/**
 * How what is drawn goes with what is under it. `over`: laid over it. For a
 * layer of its own, see-through where nothing is (the night): `layer` laid
 * over it, `erase` taken away from it. `shade`: only noted down, the
 * strongest where several lie over each other (see shadeDone).
 */
export type Blend = 'over' | 'layer' | 'erase' | 'shade';

const RECT = 0;
const DISC = 1;
const RING = 2;
const CORNER = 3;
const PICTURE = 4;
const OVAL = 5;
const TILE = 6;

/** Numbers per shape: middle and half size, four of its own, colour, turn and kind. */
const FLOATS = 11;
const BYTES = FLOATS * 4;
/** Shapes drawn with one command at most. */
const MOST = 8192;

const VERTEX = `#version 300 es
precision highp float;
layout(location = 0) in vec4 a_box;
layout(location = 1) in vec4 a_own;
layout(location = 2) in vec4 a_color;
layout(location = 3) in vec2 a_turnKind;
uniform vec2 u_size;
uniform float u_up;
out vec2 v_at;
out vec2 v_uv;
flat out vec2 v_half;
flat out vec4 v_own;
flat out vec4 v_color;
flat out int v_kind;
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  v_kind = int(a_turnKind.y + 0.5);
  // Shapes get a pixel more round them for their soft edges; pictures are just as big as they are.
  float more = v_kind == ${PICTURE} || v_kind == ${TILE} ? 0.0 : 1.0;
  vec2 at = (corner * 2.0 - 1.0) * (a_box.zw + more);
  float c = cos(a_turnKind.x);
  float s = sin(a_turnKind.x);
  vec2 p = a_box.xy + vec2(at.x * c - at.y * s, at.x * s + at.y * c);
  v_at = at;
  v_uv = mix(a_own.xy, a_own.zw, corner);
  v_half = a_box.zw;
  v_own = a_own;
  v_color = a_color;
  gl_Position = vec4(p.x / u_size.x * 2.0 - 1.0, (p.y / u_size.y * 2.0 - 1.0) * u_up, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D u_picture;
in vec2 v_at;
in vec2 v_uv;
flat in vec2 v_half;
flat in vec4 v_own;
flat in vec4 v_color;
flat in int v_kind;
out vec4 color;
// How much of the pixel a rectangle covers.
float box(vec2 lo, vec2 hi) {
  vec2 in_ = clamp(min(v_at + 0.5, hi) - max(v_at - 0.5, lo), 0.0, 1.0);
  return in_.x * in_.y;
}
void main() {
  if (v_kind == ${PICTURE}) {
    color = texture(u_picture, v_uv) * v_color.a;
    return;
  }
  if (v_kind == ${TILE}) {
    // Never mixed with what lies beside it on its page.
    vec2 half_ = 0.5 / vec2(textureSize(u_picture, 0));
    color = texture(u_picture, clamp(v_uv, v_own.xy + half_, v_own.zw - half_)) * v_color.a;
    return;
  }
  float cover = 0.0;
  if (v_kind == ${RECT}) cover = box(-v_half, v_half);
  else if (v_kind == ${DISC}) cover = clamp(v_own.x + 0.5 - length(v_at), 0.0, 1.0);
  else if (v_kind == ${RING}) {
    // Radius, width, and for a broken one how long a dash and its gap are, and the dash alone.
    float d = length(v_at);
    float half_ = v_own.y * 0.5;
    cover = clamp(min(d + 0.5, v_own.x + half_) - max(d - 0.5, v_own.x - half_), 0.0, 1.0);
    if (v_own.w > 0.0) {
      float a = atan(v_at.y, v_at.x);
      float along = mod((a < 0.0 ? a + 6.28318530718 : a) * v_own.x, v_own.z);
      cover *= clamp(min(along, v_own.w - along) + 0.5, 0.0, 1.0);
    }
  } else if (v_kind == ${CORNER}) {
    // A square less the quarter of a disc that rounds it off, away from its corner (v_own.xy: the way in).
    vec2 middle = v_own.xy * v_half;
    cover = box(-v_half, v_half) * clamp(length(v_at - middle) - v_half.x * 2.0 + 0.5, 0.0, 1.0);
  } else {
    float f = length(v_at / v_half);
    cover = clamp((1.0 - f) / max(fwidth(f), 1e-5) + 0.5, 0.0, 1.0);
  }
  float a = v_color.a * cover;
  color = vec4(v_color.rgb * a, a);
}`;

/** A plain picture-wide program: the lines of the grid, or the dark of the night. */
const WHOLE_VERTEX = `#version 300 es
precision highp float;
uniform vec4 u_area;
uniform vec2 u_size;
uniform float u_up;
out vec2 v_at;
out float v_across;
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vec2 p = mix(u_area.xy, u_area.zw, corner);
  v_at = p;
  v_across = corner.x;
  gl_Position = vec4(p.x / u_size.x * 2.0 - 1.0, (p.y / u_size.y * 2.0 - 1.0) * u_up, 0.0, 1.0);
}`;

const GRID_FRAGMENT = `#version 300 es
precision highp float;
uniform vec4 u_grid;
uniform float u_alpha;
uniform float u_fine;
in vec2 v_at;
out vec4 color;
// How much of a pixel the lines across it cover, one every step pixels, u_grid.w wide.
float line(float at, float step) {
  float d = abs(at - floor(at / step + 0.5) * step);
  return clamp(min(d + 0.5, u_grid.w * 0.5) - max(d - 0.5, -u_grid.w * 0.5), 0.0, 1.0);
}
float lines(vec2 at, float step) {
  return 1.0 - (1.0 - line(at.x, step)) * (1.0 - line(at.y, step));
}
void main() {
  vec2 at = v_at - u_grid.xy;
  float a = u_alpha * lines(at, u_grid.z);
  // The fine lines never darken the cells' own.
  if (u_fine > 0.0) a = max(a, u_fine * lines(at, u_grid.z / ${CELL_PARTS}.0));
  color = vec4(0.0, 0.0, 0.0, a);
}`;

const NIGHT_FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 u_hours;
uniform vec4 u_dusk;
uniform vec3 u_from;
uniform vec3 u_to;
uniform float u_deepest;
in float v_across;
out vec4 color;
void main() {
  float hour = mod(u_hours.x + u_hours.y * v_across, 24.0);
  float dark = hour < 12.0 ? 1.0 - smoothstep(u_dusk.x, u_dusk.y, hour) : smoothstep(u_dusk.z, u_dusk.w, hour);
  float a = u_deepest * dark;
  color = vec4(mix(u_from, u_to, dark) * a, a);
}`;

/** The night, as its shader takes it: colours 0 to 1. */
export interface NightLook {
  /** The hour at the left edge, and how many more there are on to the right one. */
  hours: [number, number];
  /** When it begins to get light and is light, begins to get dark and is dark. */
  dusk: [number, number, number, number];
  from: [number, number, number];
  to: [number, number, number];
  deepest: number;
}

/** A colour as one number, four bytes (red lowest), from its parts: red, green and blue 0 to 255, alpha 0 to 1. */
export const packed = (r: number, g: number, b: number, a = 1): number => ((Math.round(a * 255) << 24) | (b << 16) | (g << 8) | r) >>> 0;

const known = new Map<string, number>();
/** The same from a CSS colour as the art writes them: #rrggbb or rgba(r, g, b, a). */
export function packedCss(css: string): number {
  let v = known.get(css);
  if (v !== undefined) return v;
  if (css[0] === '#') {
    const n = parseInt(css.slice(1, 7), 16);
    v = packed(n >> 16, (n >> 8) & 255, n & 255);
  } else {
    const [r, g, b, a = 1] = css.slice(css.indexOf('(') + 1, -1).split(',').map(Number);
    v = packed(r, g, b, a);
  }
  if (known.size > 2000) known.clear();
  known.set(css, v);
  return v;
}

/** A colour made fainter by `alpha` (0 to 1). */
export const faint = (color: number, alpha: number): number => (alpha >= 1 ? color : ((Math.round((color >>> 24) * alpha) << 24) | (color & 0xffffff)) >>> 0);

const WHITE = 0xffffffff;

/**
 * Wipes the top left width × height of a canvas whose picture then goes to
 * the chip (see Gpu.put). Not clearRect: where nothing is drawn after it,
 * Chromium may still hand over the picture from before it.
 */
export function wipe(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

export class Gpu {
  /** Called once the chip has forgotten everything (the system took it for something else), and once it is back. */
  onLost: () => void = () => {};
  onBack: () => void = () => {};
  /** The chip took away what was drawn: nothing can be drawn till it is back. */
  lost = false;
  /** How many times it started over with nothing on it: pictures from before are gone. */
  born = 0;
  /** Shapes drawn since the start of the frame, and commands it took (for measuring). */
  shapes = 0;
  commands = 0;
  private shapeProgram!: WebGLProgram;
  private gridProgram!: WebGLProgram;
  private nightProgram!: WebGLProgram;
  private readonly places = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>();
  private buffer!: WebGLBuffer;
  private shapeArray!: WebGLVertexArrayObject;
  private emptyArray!: WebGLVertexArrayObject;
  private readonly data = new Float32Array(MOST * FLOATS);
  private readonly words = new Uint32Array(this.data.buffer);
  private count = 0;
  private picture: Tex | null = null;
  /** Size of what is drawn on, and which way is up on it (a surface is kept top down as pictures are, the screen bottom up). */
  private width = 1;
  private height = 1;
  private up = -1;

  private constructor(
    readonly canvas: HTMLCanvasElement,
    private readonly gl: WebGL2RenderingContext,
  ) {
    this.start();
    canvas.addEventListener('webglcontextlost', (e) => {
      // Asks for it back.
      e.preventDefault();
      this.lost = true;
      this.onLost();
    });
    canvas.addEventListener('webglcontextrestored', () => {
      try {
        this.start();
      } catch (error) {
        console.warn('WebGL did not come back:', error);
        return;
      }
      this.lost = false;
      this.onBack();
    });
  }

  /** The graphics chip drawing on a canvas; null where there is none to use. `slow`: even one the processor stands in for. */
  static on(canvas: HTMLCanvasElement, slow = false): Gpu | null {
    try {
      const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, stencil: false, failIfMajorPerformanceCaveat: !slow });
      return gl ? new Gpu(canvas, gl) : null;
    } catch (error) {
      console.warn('No WebGL:', error);
      return null;
    }
  }

  private start(): void {
    const { gl } = this;
    this.born++;
    this.places.clear();
    this.shapeProgram = this.program(VERTEX, FRAGMENT);
    this.gridProgram = this.program(WHOLE_VERTEX, GRID_FRAGMENT);
    this.nightProgram = this.program(WHOLE_VERTEX, NIGHT_FRAGMENT);
    this.buffer = gl.createBuffer()!;
    this.shapeArray = gl.createVertexArray()!;
    this.emptyArray = gl.createVertexArray()!;
    gl.bindVertexArray(this.shapeArray);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    const own = (place: number, size: number, type: number, normalized: boolean, offset: number) => {
      gl.enableVertexAttribArray(place);
      gl.vertexAttribPointer(place, size, type, normalized, BYTES, offset);
      gl.vertexAttribDivisor(place, 1);
    };
    own(0, 4, gl.FLOAT, false, 0);
    own(1, 4, gl.FLOAT, false, 16);
    own(2, 4, gl.UNSIGNED_BYTE, true, 32);
    own(3, 2, gl.FLOAT, false, 36);
    gl.enable(gl.BLEND);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    this.count = 0;
    this.picture = null;
    this.setBlend('over');
  }

  private program(vertex: string, fragment: string): WebGLProgram {
    const { gl } = this;
    const program = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`WebGL program: ${gl.getProgramInfoLog(program)}`);
    return program;
  }

  private place(program: WebGLProgram, name: string): WebGLUniformLocation | null {
    let all = this.places.get(program);
    if (!all) this.places.set(program, (all = new Map()));
    let at = all.get(name);
    if (at === undefined) all.set(name, (at = this.gl.getUniformLocation(program, name)));
    return at;
  }

  // Pictures

  /** A new picture, clear, or holding `image`; `smooth` when it is drawn at any size, not sample by sample. */
  texture(width: number, height: number, smooth = true, image?: TexImageSource): Tex {
    const { gl } = this;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    const how = smooth ? gl.LINEAR : gl.NEAREST;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, how);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, how);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, width, height);
    if (image) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, image);
    return { tex, width, height };
  }

  /** Puts the top left width × height pixels of an image into a picture at (x, y). What was to be drawn of the picture as it was is drawn first. */
  put(to: Tex, image: TexImageSource, x: number, y: number, width: number, height: number): void {
    if (this.picture === to) this.flush();
    const { gl } = this;
    gl.bindTexture(gl.TEXTURE_2D, to.tex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, width, height, gl.RGBA, gl.UNSIGNED_BYTE, image);
  }

  free(picture: Tex): void {
    if (this.picture === picture) this.flush();
    this.gl.deleteTexture(picture.tex);
  }

  /** A picture to draw into (see drawOn). */
  surface(width: number, height: number, smooth = false): Surface {
    const { gl } = this;
    const picture = this.texture(width, height, smooth);
    const frame = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, picture.tex, 0);
    return { ...picture, frame };
  }

  freeSurface(surface: Surface): void {
    this.free(surface);
    this.gl.deleteFramebuffer(surface.frame);
  }

  // Drawing

  /** Draws on a surface from here on, or (null) on the screen. */
  drawOn(surface: Surface | null): void {
    this.flush();
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, surface?.frame ?? null);
    this.width = surface?.width ?? this.canvas.width;
    this.height = surface?.height ?? this.canvas.height;
    this.up = surface ? 1 : -1;
    if (surface) {
      // Never read from while it is drawn on (the chip refuses that).
      this.picture = null;
      gl.bindTexture(gl.TEXTURE_2D, null);
    }
    gl.viewport(0, 0, this.width, this.height);
  }

  /** Fills all of it with one colour (premultiplied parts, 0 to 1), drawing over nothing. */
  clear(r: number, g: number, b: number, a: number): void {
    this.flush();
    this.gl.clearColor(r, g, b, a);
    this.gl.clear(this.gl.COLOR_BUFFER_BIT);
  }

  /** How what comes next goes with what is under it. */
  setBlend(blend: Blend): void {
    this.flush();
    const { gl } = this;
    // The alpha of the map itself is where shades are noted down (see shadeDone): nothing else touches it.
    gl.blendEquationSeparate(gl.FUNC_ADD, blend === 'shade' ? gl.MAX : gl.FUNC_ADD);
    if (blend === 'over') gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    else if (blend === 'layer') gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    else if (blend === 'erase') gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
    else gl.blendFuncSeparate(gl.ZERO, gl.ONE, gl.ONE, gl.ONE);
  }

  /**
   * Lays down the shades drawn since setBlend('shade') in one colour, each
   * place once, however many of them lie over each other there (as one path
   * filled on the plain canvas), and goes back to laying things over.
   */
  shadeDone(color: number): void {
    this.setBlend('over');
    const { gl } = this;
    gl.blendFuncSeparate(gl.DST_ALPHA, gl.ONE_MINUS_DST_ALPHA, gl.ZERO, gl.ZERO);
    this.rect(0, 0, this.width, this.height, (color | 0xff000000) >>> 0);
    this.setBlend('over');
  }

  /** The canvas's alpha is only for shades: solid again before the page shows it, or none at the start (`a`). */
  setAlpha(a: 0 | 1): void {
    this.flush();
    const { gl } = this;
    gl.colorMask(false, false, false, true);
    gl.clearColor(0, 0, 0, a);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.colorMask(true, true, true, true);
  }

  private push(x: number, y: number, hw: number, hh: number, a: number, b: number, c: number, d: number, color: number, turn: number, kind: number): void {
    if (this.count === MOST) this.flush();
    const { data } = this;
    let at = this.count++ * FLOATS;
    data[at++] = x;
    data[at++] = y;
    data[at++] = hw;
    data[at++] = hh;
    data[at++] = a;
    data[at++] = b;
    data[at++] = c;
    data[at++] = d;
    this.words[at++] = color;
    data[at++] = turn;
    data[at] = kind;
  }

  /** A rectangle from its top left corner. */
  rect(x: number, y: number, w: number, h: number, color: number): void {
    this.push(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, 0, 0, color, 0, RECT);
  }

  disc(x: number, y: number, r: number, color: number): void {
    this.push(x, y, r, r, r, 0, 0, 0, color, 0, DISC);
  }

  /** A line round (x, y), `r` from it, `line` wide; broken into dashes `dash` long with gaps of `gap`, if given, from the east on clockwise. */
  ring(x: number, y: number, r: number, line: number, color: number, dash = 0, gap = 0): void {
    const out = r + line / 2;
    this.push(x, y, out, out, r, line, dash + gap, dash, color, 0, RING);
  }

  /** A corner rounded off: the square of side `r` at (x, y) going the way (sx, sy) (1 or -1), less the round of that radius in it. */
  corner(x: number, y: number, sx: number, sy: number, r: number, color: number): void {
    this.push(x + (sx * r) / 2, y + (sy * r) / 2, r / 2, r / 2, sx, sy, 0, 0, color, 0, CORNER);
  }

  /** An oval, `rx` and `ry` from its middle to its rim, turned by `turn`. */
  oval(x: number, y: number, rx: number, ry: number, turn: number, color: number): void {
    this.push(x, y, rx, ry, 0, 0, 0, 0, color, turn, OVAL);
  }

  /** Part of a picture (sx, sy, sw, sh in its pixels) on the rectangle with its middle at (x, y), turned round it. */
  image(picture: Tex, sx: number, sy: number, sw: number, sh: number, x: number, y: number, w: number, h: number, alpha = 1, turn = 0, kind = PICTURE): void {
    if (this.picture !== picture) {
      this.flush();
      this.picture = picture;
    }
    const color = alpha >= 1 ? WHITE : ((Math.round(Math.max(0, alpha) * 255) << 24) | 0xffffff) >>> 0;
    this.push(x, y, w / 2, h / 2, sx / picture.width, sy / picture.height, (sx + sw) / picture.width, (sy + sh) / picture.height, color, turn, kind);
  }

  /** The same for one of many pictures side by side on a page: none of those beside it shows at its edges. */
  tile(page: Tex, sx: number, sy: number, sw: number, sh: number, x: number, y: number, w: number, h: number, alpha = 1): void {
    this.image(page, sx, sy, sw, sh, x, y, w, h, alpha, 0, TILE);
  }

  /** Draws what was collected so far. */
  flush(): void {
    const { gl, count } = this;
    if (!count) return;
    this.count = 0;
    this.shapes += count;
    this.commands++;
    gl.useProgram(this.shapeProgram);
    gl.uniform2f(this.place(this.shapeProgram, 'u_size'), this.width, this.height);
    gl.uniform1f(this.place(this.shapeProgram, 'u_up'), this.up);
    if (this.picture) gl.bindTexture(gl.TEXTURE_2D, this.picture.tex);
    gl.bindVertexArray(this.shapeArray);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    // A new store each time: the chip may still be drawing from the last one.
    gl.bufferData(gl.ARRAY_BUFFER, this.data, gl.DYNAMIC_DRAW, 0, count * FLOATS);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
  }

  private whole(program: WebGLProgram, x: number, y: number, w: number, h: number): void {
    this.flush();
    const { gl } = this;
    gl.useProgram(program);
    gl.uniform4f(this.place(program, 'u_area'), x, y, x + w, y + h);
    gl.uniform2f(this.place(program, 'u_size'), this.width, this.height);
    gl.uniform1f(this.place(program, 'u_up'), this.up);
    gl.bindVertexArray(this.emptyArray);
    this.commands++;
  }

  /**
   * Thin black lines along the cells over a rectangle: one runs through (x0, y0),
   * the next `cell` further each way. `fine` is how dark the lines that divide
   * every cell into CELL_PARTS × CELL_PARTS are.
   */
  grid(x: number, y: number, w: number, h: number, x0: number, y0: number, cell: number, line: number, alpha: number, fine: number): void {
    const { gl, gridProgram: program } = this;
    this.whole(program, x, y, w, h);
    // The line nearest the corner of the rectangle, so that the numbers stay small.
    const near = (from: number, to: number) => from + Math.floor((to - from) / cell) * cell;
    gl.uniform4f(this.place(program, 'u_grid'), near(x0, x), near(y0, y), cell, line);
    gl.uniform1f(this.place(program, 'u_alpha'), alpha);
    gl.uniform1f(this.place(program, 'u_fine'), fine);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  /** The dark of the night over a rectangle, by the hour across it. */
  night(x: number, y: number, w: number, h: number, look: NightLook): void {
    const { gl, nightProgram: program } = this;
    this.whole(program, x, y, w, h);
    gl.uniform2f(this.place(program, 'u_hours'), ...look.hours);
    gl.uniform4f(this.place(program, 'u_dusk'), ...look.dusk);
    gl.uniform3f(this.place(program, 'u_from'), ...look.from);
    gl.uniform3f(this.place(program, 'u_to'), ...look.to);
    gl.uniform1f(this.place(program, 'u_deepest'), look.deepest);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}
