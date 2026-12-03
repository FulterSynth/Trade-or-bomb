// The whole map is one full-screen triangle. The fragment shader works out
// which cell each pixel falls in, so drawing cost does not grow with the
// number of cells.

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
uniform float uZoom;         // device pixels per cell
uniform float uDpr;          // device pixels per CSS pixel
uniform vec2 uGrid;          // columns, rows
uniform sampler2D uLand;     // RGBA: grass, desert, tundra weights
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

float sdRoundBox(vec2 p, vec2 halfSize, float radius) {
  vec2 q = abs(p) - halfSize + radius;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
}

// Outline around a cell, sized in pixels so it stays visible when zoomed out.
float cellOutline(vec2 world, vec2 cell, float thickness) {
  if (cell.x < 0.0) return 0.0;
  vec2 d = world - (cell + 0.5);
  d.x -= uGrid.x * floor(d.x / uGrid.x + 0.5);   // nearest copy across the date line
  float halfSize = max(0.5 * uZoom, 6.0 * uDpr);
  float sd = sdRoundBox(d * uZoom, vec2(halfSize), halfSize * 0.4);
  return 1.0 - smoothstep(0.5 * thickness - 0.75, 0.5 * thickness + 0.75, abs(sd - 0.5 * thickness));
}

void main() {
  vec2 frag = vec2(gl_FragCoord.x, uViewport.y - gl_FragCoord.y);
  vec2 world = uCenter + (frag - 0.5 * uViewport) / uZoom;
  float px = 1.0 / uZoom;                           // one device pixel, in cells

  vec3 color = uSpace;
  if (world.y >= 0.0 && world.y < uGrid.y) {
    vec2 w = vec2(mod(world.x, uGrid.x), world.y);
    vec2 cell = floor(w);
    vec2 local = w - cell;

    // Zoomed out: smooth coastlines from the mipmaps. Zoomed in: crisp cells.
    vec3 b = textureGrad(uLand, w / uGrid, vec2(px / uGrid.x, 0.0), vec2(0.0, px / uGrid.y)).rgb;
    color = uSea * (1.0 - b.r - b.g - b.b) + uGrass * b.r + uDesert * b.g + uTundra * b.b;

    // Zoomed in: thin grid lines over solid land.
    float grid = smoothstep(4.0, 10.0, uZoom / uDpr);
    if (grid > 0.0) {
      vec3 t = texelFetch(uLand, ivec2(cell), 0).rgb;
      float isLand = step(0.5, t.r + t.g + t.b);
      vec2 edge = min(local, 1.0 - local) * uZoom;   // distance to the cell border, device px
      float d = min(edge.x, edge.y);
      float line = 1.0 - smoothstep(0.5 * uDpr - 0.5, 0.5 * uDpr + 0.5, d);
      color = mix(color, color * 0.86, line * grid * isLand);
    }

    if (cell == uSelected) color = mix(color, uSelectedColor, 0.35);
  }

  color = mix(color, uHoverColor, 0.85 * cellOutline(world, uHover, 2.0 * uDpr));
  color = mix(color, uSelectedColor, cellOutline(world, uSelected, 3.0 * uDpr));
  outColor = vec4(color, 1.0);
}
`;
