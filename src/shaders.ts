// The whole map is one full-screen triangle. The fragment shader casts each
// pixel onto the (possibly tilted) ground plane and works out which cell it
// hits, so drawing cost does not grow with the number of cells.

export const VERTEX_SHADER = /* glsl */ `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`;

export const FRAGMENT_SHADER = /* glsl */ `#version 300 es
precision highp float;
precision highp int;

uniform vec2 uViewport;      // device pixels
uniform vec2 uCenter;        // world point at the screen centre, in cells
uniform float uZoom;         // device pixels per cell at the screen centre
uniform float uDpr;          // device pixels per CSS pixel
uniform float uPitch;        // camera tilt, radians
uniform float uFocal;        // focal length, device pixels
uniform vec2 uGrid;          // columns, rows
uniform sampler2D uLand;     // RGBA: grass, desert, tundra weights; A = mountain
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

float sdRoundBox(vec2 p, vec2 halfSize, float radius) {
  vec2 q = abs(p) - halfSize + radius;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
}

// Outline around a cell, sized in pixels so it stays visible when zoomed out.
float cellOutline(vec2 world, vec2 cell, float px, float thickness) {
  if (cell.x < 0.0) return 0.0;
  vec2 d = world - (cell + 0.5);
  d.x -= uGrid.x * floor(d.x / uGrid.x + 0.5);   // nearest copy across the date line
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
  vec2 world = uCenter + vec2(t * s.x, dist * sn + t * (s.y * cs - uFocal * sn));

  vec2 dx = dFdx(world);
  vec2 dy = dFdy(world);
  float px = max(length(dx), length(dy));          // cells per device pixel here
  float cellPx = 1.0 / px;                         // device pixels per cell here

  vec3 color = uSpace;
  if (world.y >= 0.0 && world.y < uGrid.y) {
    vec2 w = vec2(mod(world.x, uGrid.x), world.y);
    vec2 cell = floor(w);
    vec2 local = w - cell;

    // Zoomed out: smooth blend from the mipmaps. Zoomed in: crisp cells.
    vec4 b = textureGrad(uLand, w / uGrid, dx / uGrid, dy / uGrid);
    color = uSea * (1.0 - b.r - b.g - b.b) + uGrass * b.r + uDesert * b.g + uTundra * b.b;
    color = mix(color, color * 0.82, 0.7 * b.a);    // mountains are a shade darker

    vec4 c = texelFetch(uLand, ivec2(cell), 0);
    float isLand = step(0.5, c.r + c.g + c.b);
    vec3 biome = uGrass * c.r + uDesert * c.g + uTundra * c.b;

    // Close up: each mountain cell gets a little two-tone peak, snowy unless in the desert.
    float peaks = smoothstep(8.0 * uDpr, 16.0 * uDpr, cellPx) * step(0.5, c.a);
    if (peaks > 0.0) {
      float apex = 0.16;
      float base = 0.86;
      float h = clamp((local.y - apex) / (base - apex), 0.0, 1.0);
      float sdx = abs(local.x - 0.5) - 0.38 * h;
      float sd = max(sdx, max(apex - local.y, local.y - base));
      float inside = 1.0 - smoothstep(-0.75 * px, 0.75 * px, sd);
      vec3 face = local.x < 0.5 ? biome * 0.9 : biome * 0.68;
      float snow = (1.0 - c.g) * (1.0 - smoothstep(0.30 - px, 0.30 + px, h));
      face = mix(face, SNOW, snow);
      color = mix(color, face, inside * peaks);
    }

    // Close up: thin grid lines over solid land.
    float grid = smoothstep(4.0 * uDpr, 10.0 * uDpr, cellPx);
    if (grid > 0.0) {
      vec2 edge = min(local, 1.0 - local) / px;     // distance to the cell border, device px
      float line = 1.0 - smoothstep(0.5 * uDpr - 0.5, 0.5 * uDpr + 0.5, min(edge.x, edge.y));
      color = mix(color, color * 0.86, line * grid * isLand);
    }

    if (cell == uSelected) color = mix(color, uSelectedColor, 0.35);
  }

  // A light haze towards the horizon when the camera is tilted.
  float far = clamp((t * uFocal / dist - 1.0) * 0.6, 0.0, 1.0);
  color = mix(color, mix(uSea, SNOW, 0.55), 0.35 * far * sn);

  color = mix(color, uHoverColor, 0.85 * cellOutline(world, uHover, px, 2.0 * uDpr));
  color = mix(color, uSelectedColor, cellOutline(world, uSelected, px, 3.0 * uDpr));
  outColor = vec4(color, 1.0);
}
`;
