import { COARSE_STEP, CODES, HALL_SIZE, HEIGHT_LEVELS, MID_STEP, TERRITORY_FILL, TERRITORY_R2, TILE_SIZE } from './config';
import { ATLAS_SLOTS_X } from './land';
import { FINE_MIN_PX, MID_MIN_PX } from './view-tiles';

/** Mountains above this share of the top height have snowy summits (outside deserts). */
export const SNOW_SHARE = 0.45;
const SNOW_LEVEL = (SNOW_SHARE * HEIGHT_LEVELS).toFixed(2);

/** Territories passed to the map shaders at once (the ones nearest the camera). */
export const MAX_TERRITORIES = 32;

// The whole map is one full-screen triangle. The fragment shader casts each
// pixel onto the (possibly tilted) ground and works out which cell it hits, so
// drawing cost does not grow with the number of cells.

export const VERTEX_SHADER = /* glsl */ `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.99999, 1.0);   // behind everything, see MapRenderer.render
}
`;

export const FRAGMENT_SHADER = /* glsl */ `#version 300 es
precision highp float;
precision highp int;

uniform vec2 uViewport;      // device pixels
uniform vec2 uCenterCell;    // whole cell at the screen centre
uniform vec2 uCenterFrac;    // position of the screen centre inside that cell
uniform float uZoom;         // device pixels per cell at the screen centre
uniform float uDpr;          // device pixels per CSS pixel
uniform float uPitch;        // camera tilt, radians
uniform float uFocal;        // focal length, device pixels
uniform ivec2 uGrid;         // columns, rows
uniform highp sampler2D uCoarse;    // coarse map bytes, four cells per texel
uniform sampler2D uOverview;        // RGBA: grass, desert, tundra weights; A = mountain
uniform highp sampler2D uAtlas;     // loaded tiles' map bytes, four cells per texel
uniform highp sampler2D uTiles;     // per full tile: R 0 missing / 1 in atlas / 2 uniform; G slot or byte
uniform highp sampler2D uMidTiles;  // the same for the tiles of the middle level
uniform float uSeaDepth;     // the sea lies this many cells below the land
uniform int uHallCount;                     // territories in view
uniform vec2 uHallAt[${MAX_TERRITORIES}];   // their halls' centre cells, relative to the centre cell
uniform vec3 uHallColor[${MAX_TERRITORIES}];   // outer side of their borders
uniform vec3 uHallInner[${MAX_TERRITORIES}];   // inner side of their borders, and their fill
uniform vec4 uPreview;       // xy: centre cell of a hall about to be founded, relative; z: 0 none, 1 free, 2 taken
uniform vec3 uPreviewColor;
uniform vec3 uPreviewInner;
uniform vec2 uHover;         // hovered cell, or (-1, -1)
uniform vec2 uSelected;      // selected cell, or (-1, -1)

uniform vec3 uSpace;
uniform vec3 uSea;
uniform vec3 uGrass;
uniform vec3 uDesert;
uniform vec3 uTundra;
uniform vec3 uHoverColor;
uniform vec3 uSelectedColor;

out vec4 outColor;

const vec3 SNOW = vec3(0.97, 0.98, 1.0);
const int CODES = ${CODES};
const int TILE = ${TILE_SIZE};
const int SLOTS_X = ${ATLAS_SLOTS_X};
const int STEP = ${COARSE_STEP};
const int MID = ${MID_STEP};
const float FINE_PX = ${FINE_MIN_PX.toFixed(3)};
const float MID_PX = ${MID_MIN_PX.toFixed(3)};
const float FADE = 1.5;        // a level that has arrived fades in between its threshold and FADE times it
const float TERRITORY_R2 = ${TERRITORY_R2.toFixed(1)};
const float HALL_HALF = ${((HALL_SIZE - 1) / 2).toFixed(1)};
const float FILL = ${TERRITORY_FILL.toFixed(2)};          // how strongly a territory tints what it holds

int byteIn(highp sampler2D tex, ivec2 c) {
  return int(texelFetch(tex, ivec2(c.x >> 2, c.y), 0)[c.x & 3] * 255.0 + 0.5);
}

// Map byte at c in one level's tiles (c counted in that level's cells), or -1
// while its tile loads. The level's table gives each tile's atlas slot.
int tileByte(highp sampler2D table, ivec2 c) {
  ivec2 t = c / TILE;
  ivec2 entry = ivec2(texelFetch(table, t, 0).rg * 255.0 + 0.5);
  if (entry.x == 2) return entry.y;
  if (entry.x != 1) return -1;
  ivec2 slot = ivec2(entry.y % SLOTS_X, entry.y / SLOTS_X);
  return byteIn(uAtlas, slot * TILE + c - t * TILE);
}

// The most detailed byte of a cell that has arrived: full detail (if fine),
// else the middle level (if mid), else the coarse map.
int bestByte(ivec2 c, bool fine, bool mid) {
  int b = fine ? tileByte(uTiles, c) : -1;
  if (b < 0 && mid) b = tileByte(uMidTiles, c / MID);
  return b >= 0 ? b : byteIn(uCoarse, c / STEP);
}

vec3 cellColor(int b) {
  int code = b % CODES;
  int biome = code > 3 ? code - 3 : code;
  vec3 c = biome == 1 ? uGrass : biome == 2 ? uDesert : biome == 3 ? uTundra : uSea;
  if (code > 3) {
    c = mix(c, c * 0.82, 0.7);                                  // mountains are a shade darker
    if (biome != 2 && float(b / CODES) > ${SNOW_LEVEL}) c = SNOW; // with snowy summits, as the blocks
  }
  return c;
}

ivec2 wrapCell(ivec2 c) {
  c.x -= uGrid.x * int(floor(float(c.x) / float(uGrid.x)));
  c.y = clamp(c.y, 0, uGrid.y - 1);
  return c;
}

// The wrapped cell under a point given relative to the centre cell.
ivec2 cellAt(vec2 local) {
  return wrapCell(ivec2(uCenterCell) + ivec2(floor(local)));
}

bool inDisc(ivec2 rel, vec2 hall) {
  vec2 d = vec2(rel) - hall;
  return dot(d, d) <= TERRITORY_R2;
}

// How far (in cells) a point at position at inside cell rel lies from the
// nearest edge that cell shares with a cell outside the territory; 9 when it
// shares none.
float borderDist(ivec2 rel, vec2 at, vec2 hall) {
  ivec2 n[4] = ivec2[4](ivec2(-1, 0), ivec2(1, 0), ivec2(0, -1), ivec2(0, 1));
  float near[4] = float[4](at.x, 1.0 - at.x, at.y, 1.0 - at.y);
  float best = 9.0;
  for (int k = 0; k < 4; k++) {
    if (near[k] < best && !inDisc(rel + n[k], hall)) best = near[k];
  }
  return best;
}

// A border w cells wide in two stripes: the outer colour along the edge, the inner one inside it.
vec3 border(vec3 c, float e, float w, vec3 outer, vec3 inner) {
  return e < 0.5 * w ? outer : e < w ? inner : c;
}

float sdRoundBox(vec2 p, vec2 halfSize, float radius) {
  vec2 q = abs(p) - halfSize + radius;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
}

// Outline around a cell, sized in pixels so it stays visible when zoomed out.
float cellOutline(vec2 local, vec2 cell, float px, float thickness) {
  if (cell.x < 0.0) return 0.0;
  vec2 d = local - (cell - uCenterCell + 0.5);
  d.x -= float(uGrid.x) * floor(d.x / float(uGrid.x) + 0.5);   // nearest copy across the date line
  float halfSize = max(0.5 / px, 6.0 * uDpr);
  float sd = sdRoundBox(d / px, vec2(halfSize), halfSize * 0.4);
  return 1.0 - smoothstep(0.5 * thickness - 0.75, 0.5 * thickness + 0.75, abs(sd - 0.5 * thickness));
}

void main() {
  // Cast the pixel onto the ground plane of a camera tilted towards the north.
  vec2 s = vec2(gl_FragCoord.x, uViewport.y - gl_FragCoord.y) - 0.5 * uViewport;
  float sn = sin(uPitch);
  float cs = cos(uPitch);
  float dist = uFocal / uZoom;
  float t = dist * cs / max(uFocal * cs + s.y * sn, 1e-3 * uFocal);
  vec2 eye = vec2(0.0, dist * sn);                       // the camera, above this point
  vec2 rel = vec2(t * s.x, dist * sn + t * (s.y * cs - uFocal * sn));
  vec2 local = uCenterFrac + rel;                        // relative to the centre cell

  vec2 dx = dFdx(local);
  vec2 dy = dFdy(local);
  float px = max(length(dx), length(dy));          // cells per device pixel here
  float cellPx = 1.0 / px;                         // device pixels per cell here

  vec3 color = uSpace;
  float worldY = uCenterCell.y + local.y;
  if (worldY >= 0.0 && worldY < float(uGrid.y)) {
    // Far away: smooth blend from the overview mipmaps, until crisp cells cover it.
    float crisp = smoothstep(0.7, 1.6, cellPx * float(STEP));
    if (crisp < 1.0) {
      vec2 grid = vec2(uGrid);
      vec2 w = vec2(mod(uCenterCell.x + local.x, grid.x), worldY);
      vec4 b = textureGrad(uOverview, w / grid, dx / grid, dy / grid);
      color = uSea * (1.0 - b.r - b.g - b.b) + uGrass * b.r + uDesert * b.g + uTundra * b.b;
      color = mix(color, color * 0.82, 0.7 * b.a);
    }

    // Closer: crisp cells, from the coarse map, then the middle level, then
    // full-detail tiles, each where its cells are big enough and once it has
    // arrived. Each level fades in over the one below it; once a level has
    // fully faded in, the coarser ones are not looked up at all.
    if (crisp > 0.0) {
      ivec2 cell = cellAt(local);
      bool mid = cellPx > MID_PX;
      bool fine = cellPx > FINE_PX;
      int detail = fine ? tileByte(uTiles, cell) : -1;
      float fineMix = detail >= 0 ? smoothstep(FINE_PX, FADE * FINE_PX, cellPx) : 0.0;
      int cellByte = detail;
      vec3 c = detail >= 0 ? cellColor(detail) : vec3(0.0);
      if (fineMix < 1.0) {
        int rough = mid ? tileByte(uMidTiles, cell / MID) : -1;
        float midMix = rough >= 0 ? smoothstep(MID_PX, FADE * MID_PX, cellPx) : 0.0;
        vec3 under = rough >= 0 ? cellColor(rough) : vec3(0.0);
        if (midMix < 1.0) {
          int coarse = byteIn(uCoarse, cell / STEP);
          under = mix(cellColor(coarse), under, midMix);
          if (rough < 0) rough = coarse;
        }
        if (detail < 0) cellByte = rough;
        c = mix(under, c, fineMix);
      }
      vec2 inCell = fract(local);
      float isLand = cellByte % CODES > 0 ? 1.0 : 0.0;

      // The sea lies below the land. Follow the view ray from the land level
      // down to the sea surface, crossing cell borders one by one: if it runs
      // into a land cell on the way, it hit that cell's shore wall, which
      // stands exactly under the cell's edge.
      float sea = smoothstep(2.0, 5.0, cellPx) * step(0.001, sn);
      if (isLand == 0.0 && sea > 0.0) {
        vec2 dir = (rel - eye) / (dist * cs);       // sideways travel per cell of descent
        ivec2 cur = ivec2(floor(local));
        vec2 at = local - vec2(cur);                // position inside the current cell
        float depth = 0.0;
        for (int i = 0; i < 8; i++) {
          float tx = dir.x > 0.0 ? (1.0 - at.x) / dir.x : dir.x < 0.0 ? at.x / -dir.x : 1e9;
          float ty = dir.y > 0.0 ? (1.0 - at.y) / dir.y : dir.y < 0.0 ? at.y / -dir.y : 1e9;
          float advance = min(tx, ty);
          if (depth + advance >= uSeaDepth) break;  // reached the sea surface first
          depth += advance;
          at += dir * advance;
          bool sideways = tx < ty;
          if (sideways) {
            cur.x += dir.x > 0.0 ? 1 : -1;
            at.x = dir.x > 0.0 ? 0.0 : 1.0;
          } else {
            cur.y += dir.y > 0.0 ? 1 : -1;
            at.y = dir.y > 0.0 ? 0.0 : 1.0;
          }
          int wall = bestByte(wrapCell(ivec2(uCenterCell) + cur), fine, mid);
          if (wall % CODES > 0) {
            // South faces catch more light than the east and west ones, like the mountain blocks.
            vec3 face = cellColor(wall) * (sideways ? 0.62 : 0.74);
            c = mix(c, face, sea);
            break;
          }
        }
      }

      // Close up: thin grid lines over solid land.
      float lines = smoothstep(4.0 * uDpr, 10.0 * uDpr, cellPx);
      if (lines > 0.0) {
        vec2 edge = min(inCell, 1.0 - inCell) / px;   // distance to the cell border, device px
        float line = 1.0 - smoothstep(0.5 * uDpr - 0.5, 0.5 * uDpr + 0.5, min(edge.x, edge.y));
        c = mix(c, c * 0.86, line * lines * isLand);
      }
      // Countries: a faint wash of their inner colour over all they hold,
      // water included, and a two-coloured border around it.
      ivec2 rc = ivec2(floor(local));
      float bw = clamp(0.4 * cellPx, 4.0 * uDpr, 12.0 * uDpr) * px;   // border width, in cells
      for (int i = 0; i < ${MAX_TERRITORIES}; i++) {
        if (i >= uHallCount) break;
        if (!inDisc(rc, uHallAt[i])) continue;
        c = mix(c, uHallInner[i], FILL);
        c = border(c, borderDist(rc, inCell, uHallAt[i]), bw, uHallColor[i], uHallInner[i]);
        break;
      }
      // Where the player is about to found a country: the hall's footprint and
      // the area it would rule, in red when the place is taken.
      if (uPreview.z > 0.5) {
        bool taken = uPreview.z > 1.5;
        vec3 po = taken ? vec3(0.88, 0.22, 0.24) : uPreviewColor;
        vec3 pi = taken ? vec3(1.0, 0.62, 0.62) : uPreviewInner;
        vec2 d = vec2(rc) - uPreview.xy;
        if (abs(d.x) <= HALL_HALF && abs(d.y) <= HALL_HALF) {
          c = mix(c, po, 0.5);
        } else if (inDisc(rc, uPreview.xy)) {
          c = mix(c, pi, 2.0 * FILL);
          c = border(c, borderDist(rc, inCell, uPreview.xy), bw, po, pi);
        }
      }
      if (vec2(cell) == uSelected) c = mix(c, uSelectedColor, 0.35);
      color = mix(color, c, crisp);
    }
  }

  // A light haze towards the horizon when the camera is tilted.
  float far = clamp((t * uFocal / dist - 1.0) * 0.6, 0.0, 1.0);
  color = mix(color, mix(uSea, SNOW, 0.55), 0.35 * far * sn);

  color = mix(color, uHoverColor, 0.85 * cellOutline(local, uHover, px, 2.0 * uDpr));
  color = mix(color, uSelectedColor, cellOutline(local, uSelected, px, 3.0 * uDpr));
  outColor = vec4(color, 1.0);
}
`;
