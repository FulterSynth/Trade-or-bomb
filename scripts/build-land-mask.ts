// Builds public/world/land-<cols>x<rows>.png from Natural Earth 1:10m land
// polygons (via the world-atlas package). Run with `npm run map` after
// changing CELL_DEG in src/config.ts.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import { GRID_COLS, GRID_ROWS, LAND_MASK_FILE } from '../src/config';
import { encodeMaskPng } from './png';
import { rasterizeLand, ringsOf } from './rasterize';

const started = performance.now();
const require = createRequire(import.meta.url);
const topology = JSON.parse(
  readFileSync(require.resolve('world-atlas/land-10m.json'), 'utf8'),
) as Topology<{ land: GeometryCollection }>;
const land = feature(topology, topology.objects.land);
const rings = land.features.flatMap((f) => ringsOf(f.geometry));

const mask = rasterizeLand(rings, { cols: GRID_COLS, rows: GRID_ROWS, supersample: 4, threshold: 0.4 });
const png = encodeMaskPng(mask, GRID_COLS, GRID_ROWS);

const outDir = fileURLToPath(new URL('../public/world/', import.meta.url));
mkdirSync(outDir, { recursive: true });
writeFileSync(outDir + LAND_MASK_FILE, png);

const landCells = mask.reduce((n, v) => n + (v ? 1 : 0), 0);
console.log(
  `${LAND_MASK_FILE}: ${GRID_COLS}×${GRID_ROWS} cells, ${landCells} land ` +
    `(${((100 * landCells) / mask.length).toFixed(1)}%), ${(png.length / 1024).toFixed(1)} KB, ` +
    `${Math.round(performance.now() - started)} ms`,
);
