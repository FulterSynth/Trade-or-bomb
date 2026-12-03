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

// Mountain ranges as centre lines [lon, lat] with a half-width in degrees.
// Mountains keep the biome around them: green, desert or snowy.
const RANGES: { line: [number, number][]; width: number; height?: number }[] = [
  { line: [[73, 35], [77, 33], [81, 30], [85, 28], [89, 27.8], [93, 28], [96, 29]], width: 1.6, height: 1.0 }, // Himalaya
  { line: [[66, 34.5], [70, 36], [74, 36.5], [77, 35.5]], width: 1.3, height: 0.95 }, // Hindu Kush, Karakoram
  { line: [[72, 38.5], [75, 38.5]], width: 1.2, height: 0.9 }, // Pamir
  { line: [[78, 36.5], [85, 36], [92, 35.5], [98, 35.5]], width: 1.2, height: 0.8 }, // Kunlun
  { line: [[69, 41.5], [75, 41.5], [80, 42], [86, 43], [92, 43.5]], width: 1.4, height: 0.75 }, // Tian Shan
  { line: [[85, 50], [89, 49], [93, 47], [97, 46]], width: 1.3, height: 0.6 }, // Altai
  { line: [[45, 35.5], [48, 33], [51, 30.5], [55, 28], [57, 27]], width: 1.2, height: 0.5 }, // Zagros
  { line: [[49, 36.5], [53, 36.2], [57, 37]], width: 0.8, height: 0.55 }, // Alborz
  { line: [[38, 44], [42, 43], [45, 42.3], [48, 41.3]], width: 0.9, height: 0.7 }, // Caucasus
  { line: [[30, 37], [34, 37], [38, 38], [42, 38.5]], width: 0.9, height: 0.45 }, // Taurus
  { line: [[6, 44], [7, 46], [10, 46.5], [13, 47], [16, 47.5]], width: 0.8, height: 0.7 }, // Alps
  { line: [[-1.5, 43], [1, 42.6], [3, 42.4]], width: 0.5, height: 0.5 }, // Pyrenees
  { line: [[18, 49.3], [22, 49], [25, 47.7], [26, 45.8], [23, 45.4]], width: 0.7, height: 0.4 }, // Carpathians
  { line: [[6, 59], [8, 62], [13, 65], [17, 68], [20, 69.5]], width: 1.2, height: 0.4 }, // Scandinavian Mountains
  { line: [[59, 51], [59, 55], [60, 60], [60, 64], [63, 67], [66, 68.5]], width: 1.0, height: 0.3 }, // Urals
  { line: [[127, 66], [130, 63], [134, 62], [140, 64], [150, 66], [160, 67]], width: 1.2, height: 0.4 }, // Verkhoyansk, Chersky
  { line: [[-9, 30.5], [-6, 32], [-3, 33.5], [2, 35], [8, 35.5]], width: 1.0, height: 0.55 }, // Atlas
  { line: [[35.5, 28], [38, 24], [40, 20], [43, 16]], width: 0.8, height: 0.4 }, // Hejaz
  { line: [[37, 7], [38, 9], [39, 12], [38.5, 14]], width: 1.8, height: 0.55 }, // Ethiopian Highlands
  { line: [[27, -29], [29.5, -29.5], [30, -27]], width: 0.8, height: 0.45 }, // Drakensberg
  { line: [[47, -14], [47, -22]], width: 0.6, height: 0.35 }, // Madagascar
  { line: [[-150, 62], [-140, 61], [-130, 58], [-124, 54], [-118, 50], [-114, 47], [-111, 44], [-107, 40], [-106, 36]], width: 2.2, height: 0.7 }, // Rockies
  { line: [[-121, 48], [-121.5, 44], [-121, 40], [-118.5, 36.5]], width: 0.9, height: 0.6 }, // Cascades, Sierra Nevada
  { line: [[-160, 68], [-150, 68.3], [-142, 68.8]], width: 0.8, height: 0.45 }, // Brooks Range
  { line: [[-108, 28], [-104, 24], [-100, 20], [-97, 17]], width: 1.2, height: 0.5 }, // Sierra Madre
  { line: [[-85, 34], [-81, 37], [-78, 39.5], [-75, 41.5], [-72, 44], [-69, 46]], width: 1.0, height: 0.3 }, // Appalachians
  { line: [[-75, 10], [-77, 5], [-78, 0], [-79, -5], [-76, -12], [-70, -17], [-68, -22], [-69, -28], [-70, -33], [-71, -38], [-72, -44], [-73, -48], [-73, -52]], width: 1.6, height: 0.9 }, // Andes
  { line: [[146, -17], [147, -21], [150, -26], [151, -30], [149, -35], [147, -37.5]], width: 1.0, height: 0.3 }, // Great Dividing Range
  { line: [[167, -45.5], [170, -43.5], [172, -42]], width: 0.6, height: 0.55 }, // Southern Alps
  { line: [[131, 33], [135, 35], [138, 36], [140, 39], [141, 42]], width: 0.8, height: 0.45 }, // Japan
  { line: [[135, -3.5], [140, -4.5], [145, -6]], width: 1.0, height: 0.6 }, // New Guinea
];

const RANGE_BOXES = RANGES.map(({ line, width }) => {
  const lons = line.map((p) => p[0]);
  const lats = line.map((p) => p[1]);
  const pad = width * 2;
  return [Math.min(...lons) - pad, Math.max(...lons) + pad, Math.min(...lats) - pad, Math.max(...lats) + pad];
});

function distanceToLine(lon: number, lat: number, line: [number, number][]): number {
  const k = Math.cos((lat * Math.PI) / 180); // degrees of longitude shrink towards the poles
  let best = Infinity;
  for (let i = 0; i + 1 < line.length; i++) {
    const ax = line[i][0] * k;
    const ay = line[i][1];
    const bx = line[i + 1][0] * k;
    const by = line[i + 1][1];
    const px = lon * k;
    const vx = bx - ax;
    const vy = by - ay;
    const t = Math.max(0, Math.min(1, ((px - ax) * vx + (lat - ay) * vy) / (vx * vx + vy * vy)));
    best = Math.min(best, Math.hypot(px - ax - t * vx, lat - ay - t * vy));
  }
  return best;
}

/**
 * Mountain height of a land point, 0 (flat) to 1 (the highest peaks). Height
 * is greatest along a range's centre line and falls off towards its edges.
 */
export function mountainHeight(lon: number, lat: number): number {
  let best = 0;
  for (let r = 0; r < RANGES.length; r++) {
    const [w, e, s, n] = RANGE_BOXES[r];
    if (lon < w || lon > e || lat < s || lat > n) continue;
    const { line, width, height = 0.5 } = RANGES[r];
    const reach = width * (1 + 0.45 * noise(lon * 2, lat * 2, 51));
    const closeness = 1 - distanceToLine(lon, lat, line) / reach;
    if (closeness <= 0) continue;
    const rugged = 0.7 + 0.3 * (noise(lon * 6, lat * 6, 67) * 0.5 + 0.5);
    best = Math.max(best, height * Math.pow(closeness, 1.6) * rugged);
  }
  return Math.min(1, best);
}

export function isMountain(lon: number, lat: number): boolean {
  return mountainHeight(lon, lat) > 0;
}
