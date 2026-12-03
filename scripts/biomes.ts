// Splits land into three biomes with simple, recognisable geography:
// tundra in the far north and south (plus Greenland and Tibet), deserts from
// hand-drawn outlines of the world's big dry regions, grassland everywhere else.
// Outline edges are roughened with noise so borders look natural.

export const WATER = 0;
export const GRASS = 1;
export const DESERT = 2;
export const TUNDRA = 3;
export type Biome = typeof WATER | typeof GRASS | typeof DESERT | typeof TUNDRA;

type Outline = [number, number][]; // [lon, lat]

const DESERTS: Outline[] = [
  // Sahara
  [[-17, 21], [-13, 27], [-8, 30], [0, 31], [10, 32], [20, 31], [30, 31], [34, 29], [34, 22], [37, 18], [32, 15], [23, 15], [15, 15], [5, 16], [-5, 15], [-16, 16]],
  // Arabian Peninsula
  [[35, 28], [38, 32], [47, 30], [50, 26], [56, 23], [55, 18], [50, 17], [44, 15], [39, 19], [36, 24]],
  // Iran, Afghanistan, Pakistan and the Thar
  [[50, 33], [61, 36], [66, 32], [72, 29], [74, 25], [69, 23], [62, 25], [56, 27], [51, 29]],
  // Karakum and Kyzylkum
  [[52, 45], [62, 46], [68, 43], [66, 38], [58, 37], [53, 39]],
  // Taklamakan
  [[76, 40], [82, 42], [90, 41], [92, 38], [84, 36], [77, 37]],
  // Gobi
  [[95, 44], [103, 46], [112, 45], [117, 43], [110, 40], [102, 39], [96, 41]],
  // Australian outback
  [[115, -22], [120, -19], [131, -18], [140, -20], [142, -26], [139, -31], [132, -32], [124, -30], [116, -27]],
  // Kalahari and Namib
  [[12, -17], [20, -18], [26, -20], [26, -26], [20, -29], [15, -29], [12, -21]],
  // Horn of Africa
  [[41, 12], [51, 12], [49, 6], [43, 4], [40, 8]],
  // Atacama
  [[-71, -17], [-69, -17], [-69, -27], [-71, -29]],
  // North American deserts
  [[-120, 35], [-114, 39], [-108, 36], [-104, 31], [-106, 27], [-111, 26], [-115, 29], [-118, 33]],
];

const TUNDRA_AREAS: Outline[] = [
  // Greenland
  [[-75, 76], [-60, 84], [-20, 84], [-15, 70], [-40, 59], [-55, 63]],
  // Tibetan Plateau
  [[78, 35], [86, 36], [95, 35], [100, 32], [97, 29], [88, 28], [80, 30]],
];

function inside(lon: number, lat: number, outline: Outline): boolean {
  let hit = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [xi, yi] = outline[i];
    const [xj, yj] = outline[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

// Smooth value noise in degrees, deterministic.
function hash(x: number, y: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function valueNoise(x: number, y: number, seed: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash(x0, y0, seed);
  const b = hash(x0 + 1, y0, seed);
  const c = hash(x0, y0 + 1, seed);
  const d = hash(x0 + 1, y0 + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

/** Fractal noise in roughly [-1, 1]. */
function noise(lon: number, lat: number, seed: number): number {
  let sum = 0;
  let amp = 1;
  let freq = 0.25;
  for (let o = 0; o < 4; o++) {
    sum += amp * (valueNoise(lon * freq, lat * freq, seed + o) * 2 - 1);
    amp *= 0.5;
    freq *= 2;
  }
  return sum / 1.875;
}

/** Biome of a land point. */
export function landBiome(lon: number, lat: number): Biome {
  // Roughen borders by testing a slightly displaced point.
  const jLon = lon + 2.2 * noise(lon, lat, 11);
  const jLat = lat + 1.6 * noise(lon, lat, 23);

  const north = jLat + 2.5 * noise(lon, lat, 37);
  // The tundra reaches further south in North America (around Hudson Bay) than in Europe.
  const tundraLine = lon < -50 ? 60 : lon < 40 ? 69 : 67;
  if (north > tundraLine || jLat < -56) return TUNDRA;
  if (TUNDRA_AREAS.some((o) => inside(jLon, jLat, o))) return TUNDRA;
  if (DESERTS.some((o) => inside(jLon, jLat, o))) return DESERT;
  return GRASS;
}
