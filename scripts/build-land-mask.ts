// Builds public/world/land-<cols>x<rows>.png from Natural Earth 1:10m land
// polygons (via the world-atlas package), with a biome per land cell. Run with `npm run map` after
// changing CELL_DEG in src/config.ts.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import { CELL_DEG, CODES, GRID_COLS, GRID_ROWS, HEIGHT_LEVELS, LAND_MASK_FILE } from '../src/config';
import { landBiome, mountainHeight } from './biomes';
import { encodeGrayPng } from './png';
import { rasterizeLand, ringsOf } from './rasterize';

const started = performance.now();
const require = createRequire(import.meta.url);
const topology = JSON.parse(
  readFileSync(require.resolve('world-atlas/land-10m.json'), 'utf8'),
) as Topology<{ land: GeometryCollection }>;
const land = feature(topology, topology.objects.land);
const rings = land.features.flatMap((f) => ringsOf(f.geometry));

const mask = rasterizeLand(rings, { cols: GRID_COLS, rows: GRID_ROWS, supersample: 3, threshold: 0.4 });
// Each pixel stores the cell's code plus CODES times its mountain height level.
const counts = [0, 0, 0, 0];
let mountains = 0;
for (let row = 0; row < GRID_ROWS; row++) {
  const lat = 90 - (row + 0.5) * CELL_DEG;
  for (let col = 0; col < GRID_COLS; col++) {
    const i = row * GRID_COLS + col;
    if (!mask[i]) continue;
    const lon = -180 + (col + 0.5) * CELL_DEG;
    const biome = landBiome(lon, lat);
    const h = mountainHeight(lon, lat);
    const level = h > 0 ? Math.max(1, Math.round(h * HEIGHT_LEVELS)) : 0;
    counts[biome]++;
    if (level > 0) mountains++;
    mask[i] = biome + (level > 0 ? 3 : 0) + CODES * level;
  }
}
const png = encodeGrayPng(mask, GRID_COLS, GRID_ROWS);

const outDir = fileURLToPath(new URL('../public/world/', import.meta.url));
mkdirSync(outDir, { recursive: true });
writeFileSync(outDir + LAND_MASK_FILE, png);

const landCells = counts[1] + counts[2] + counts[3];
console.log(
  `${LAND_MASK_FILE}: ${GRID_COLS}×${GRID_ROWS} cells, ${landCells} land ` +
    `(${((100 * landCells) / mask.length).toFixed(1)}%), ${(png.length / 1024).toFixed(1)} KB, ` +
    `grass ${counts[1]}, desert ${counts[2]}, tundra ${counts[3]}, mountains ${mountains}, ${Math.round(performance.now() - started)} ms`,
);
