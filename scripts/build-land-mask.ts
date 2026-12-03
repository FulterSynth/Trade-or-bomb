// Builds public/world/land-<cols>x<rows>.png from Natural Earth 1:10m land
// polygons (via the world-atlas package), with a biome per land cell. Run with `npm run map` after
// changing CELL_DEG in src/config.ts.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import { BIOME_STEP, CELL_DEG, GRID_COLS, GRID_ROWS, LAND_MASK_FILE } from '../src/config';
import { isMountain, landBiome } from './biomes';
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
// Each pixel stores the cell's biome code times BIOME_STEP (0 = water).
const counts = [0, 0, 0, 0];
let mountains = 0;
for (let row = 0; row < GRID_ROWS; row++) {
  const lat = 90 - (row + 0.5) * CELL_DEG;
  for (let col = 0; col < GRID_COLS; col++) {
    const i = row * GRID_COLS + col;
    if (!mask[i]) continue;
    const lon = -180 + (col + 0.5) * CELL_DEG;
    const biome = landBiome(lon, lat);
    const mountain = isMountain(lon, lat);
    counts[biome]++;
    if (mountain) mountains++;
    mask[i] = (biome + (mountain ? 3 : 0)) * BIOME_STEP;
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
