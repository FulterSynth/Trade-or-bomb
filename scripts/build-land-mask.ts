// Builds the map in public/world/<WORLD_DIR>/ from Natural Earth 1:10m land
// polygons (via the world-atlas package), with a biome and mountain height per
// land cell:
//   <ty>/<tx>.png  one 8-bit PNG per TILE_SIZE² tile (uniform tiles get no file)
//   tiles.json     which tiles are uniform, and their byte
//   coarse.png     the whole map at COARSE_STEP× lower resolution
// Run with `npm run map` after changing the grid settings in src/config.ts.
// The work is split over worker processes, one band of tile rows each.
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import {
  CELL_DEG,
  CODES,
  COARSE_COLS,
  COARSE_FILE,
  COARSE_ROWS,
  COARSE_STEP,
  GRID_COLS,
  GRID_ROWS,
  HEIGHT_LEVELS,
  TILE_COLS,
  TILE_INDEX_FILE,
  TILE_ROWS,
  TILE_SIZE,
  type TileIndex,
  WORLD_DIR,
  tileFile,
} from '../src/config';
import { landBiome, mountainHeight } from './biomes';
import { encodeGrayPng } from './png';
import { prepareRings, rasterizeBand, ringsOf } from './rasterize';

const outDir = fileURLToPath(new URL('../public/world/', import.meta.url));
const tmpDir = fileURLToPath(new URL('../.map-build/', import.meta.url));
const RASTER = { cols: GRID_COLS, rows: GRID_ROWS, supersample: 3, threshold: 0.4 };

interface BandResult {
  ty: number;
  uniform: number[];
  counts: number[];
  mountains: number;
  bytes: number;
}

/** Map byte for every cell of tile row `ty`. */
function buildBand(rings: ReturnType<typeof prepareRings>, ty: number, counts: number[]): { cells: Uint8Array; mountains: number } {
  const row0 = ty * TILE_SIZE;
  const cells = rasterizeBand(rings, RASTER, row0, row0 + TILE_SIZE);
  let mountains = 0;
  for (let r = 0; r < TILE_SIZE; r++) {
    const lat = 90 - (row0 + r + 0.5) * CELL_DEG;
    for (let col = 0; col < GRID_COLS; col++) {
      const i = r * GRID_COLS + col;
      if (!cells[i]) continue;
      const lon = -180 + (col + 0.5) * CELL_DEG;
      const biome = landBiome(lon, lat);
      const h = mountainHeight(lon, lat);
      const level = h > 0 ? Math.max(1, Math.round(h * HEIGHT_LEVELS)) : 0;
      counts[biome]++;
      if (level > 0) mountains++;
      cells[i] = biome + (level > 0 ? 3 : 0) + CODES * level;
    }
  }
  return { cells, mountains };
}

/** Coarse rows for a band: the most common code of each block, at its blocks' mean height. */
function coarsen(cells: Uint8Array): Uint8Array {
  const rows = TILE_SIZE / COARSE_STEP;
  const out = new Uint8Array(COARSE_COLS * rows);
  const count = new Uint16Array(CODES);
  const levels = new Uint32Array(CODES);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < COARSE_COLS; c++) {
      count.fill(0);
      levels.fill(0);
      for (let dy = 0; dy < COARSE_STEP; dy++) {
        const base = (r * COARSE_STEP + dy) * GRID_COLS + c * COARSE_STEP;
        for (let dx = 0; dx < COARSE_STEP; dx++) {
          const v = cells[base + dx];
          count[v % CODES]++;
          levels[v % CODES] += (v / CODES) | 0;
        }
      }
      let best = 0;
      for (let k = 1; k < CODES; k++) if (count[k] > count[best]) best = k;
      const level = best > 3 ? Math.max(1, Math.round(levels[best] / count[best])) : 0;
      out[r * COARSE_COLS + c] = best + CODES * level;
    }
  }
  return out;
}

function runWorker(index: number, total: number): void {
  const require = createRequire(import.meta.url);
  const topology = JSON.parse(
    readFileSync(require.resolve('world-atlas/land-10m.json'), 'utf8'),
  ) as Topology<{ land: GeometryCollection }>;
  const rings = prepareRings(
    feature(topology, topology.objects.land).features.flatMap((f) => ringsOf(f.geometry)),
    RASTER,
  );
  const tile = new Uint8Array(TILE_SIZE * TILE_SIZE);
  for (let ty = index; ty < TILE_ROWS; ty += total) {
    const counts = [0, 0, 0, 0];
    const { cells, mountains } = buildBand(rings, ty, counts);
    const uniform: number[] = [];
    let bytes = 0;
    mkdirSync(`${outDir}${WORLD_DIR}/${ty}`, { recursive: true });
    for (let tx = 0; tx < TILE_COLS; tx++) {
      for (let r = 0; r < TILE_SIZE; r++) {
        tile.set(cells.subarray(r * GRID_COLS + tx * TILE_SIZE, r * GRID_COLS + (tx + 1) * TILE_SIZE), r * TILE_SIZE);
      }
      if (tile.every((v) => v === tile[0])) {
        uniform.push(tile[0]);
        continue;
      }
      uniform.push(-1);
      const png = encodeGrayPng(tile, TILE_SIZE, TILE_SIZE);
      bytes += png.length;
      writeFileSync(outDir + tileFile(tx, ty), png);
    }
    writeFileSync(`${tmpDir}coarse-${ty}.bin`, coarsen(cells));
    const result: BandResult = { ty, uniform, counts, mountains, bytes };
    writeFileSync(`${tmpDir}band-${ty}.json`, JSON.stringify(result));
    process.stdout.write('.');
  }
}

async function runAll(): Promise<void> {
  const started = performance.now();
  // Drop the maps of earlier grid sizes too.
  for (const name of readdirSync(outDir)) {
    if (name.startsWith('world-') || name.startsWith('land-')) rmSync(outDir + name, { recursive: true, force: true });
  }
  rmSync(tmpDir, { recursive: true, force: true });
  mkdirSync(tmpDir, { recursive: true });
  const total = Math.max(1, Math.min(TILE_ROWS, cpus().length));
  const script = fileURLToPath(import.meta.url);
  await Promise.all(
    Array.from({ length: total }, (_, i) =>
      new Promise<void>((resolve, reject) => {
        const child = spawn(process.execPath, [...process.execArgv, script], {
          env: { ...process.env, MAP_WORKER: `${i}/${total}` },
          stdio: 'inherit',
        });
        child.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`map worker ${i} failed (${code})`))));
      }),
    ),
  );
  process.stdout.write('\n');

  const coarse = new Uint8Array(COARSE_COLS * COARSE_ROWS);
  const index: TileIndex = { uniform: [] };
  const counts = [0, 0, 0, 0];
  let mountains = 0;
  let bytes = 0;
  for (let ty = 0; ty < TILE_ROWS; ty++) {
    const band = JSON.parse(readFileSync(`${tmpDir}band-${ty}.json`, 'utf8')) as BandResult;
    index.uniform.push(...band.uniform);
    band.counts.forEach((n, k) => (counts[k] += n));
    mountains += band.mountains;
    bytes += band.bytes;
    coarse.set(readFileSync(`${tmpDir}coarse-${ty}.bin`), ty * (TILE_SIZE / COARSE_STEP) * COARSE_COLS);
  }
  const coarsePng = encodeGrayPng(coarse, COARSE_COLS, COARSE_ROWS);
  writeFileSync(outDir + COARSE_FILE, coarsePng);
  writeFileSync(outDir + TILE_INDEX_FILE, JSON.stringify(index));
  rmSync(tmpDir, { recursive: true, force: true });

  const files = index.uniform.filter((v) => v < 0).length;
  const landCells = counts[1] + counts[2] + counts[3];
  console.log(
    `${WORLD_DIR}: ${GRID_COLS}×${GRID_ROWS} cells, ${landCells} land (${((100 * landCells) / (GRID_COLS * GRID_ROWS)).toFixed(1)}%), ` +
      `grass ${counts[1]}, desert ${counts[2]}, tundra ${counts[3]}, mountains ${mountains}; ` +
      `${files} of ${index.uniform.length} tiles have files, ${(bytes / 1048576).toFixed(1)} MB; ` +
      `coarse ${COARSE_COLS}×${COARSE_ROWS} ${(coarsePng.length / 1024).toFixed(0)} KB; ${Math.round((performance.now() - started) / 1000)} s`,
  );
}

const worker = process.env.MAP_WORKER;
if (worker) {
  const [i, n] = worker.split('/').map(Number);
  runWorker(i, n);
} else {
  await runAll();
}
