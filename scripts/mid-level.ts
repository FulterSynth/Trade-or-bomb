// Builds the middle level of detail from the full map tiles in
// public/world/<WORLD_DIR>/: one cell per MID_STEP × MID_STEP map cells, cut
// into TILE_SIZE² tiles in mid/<ty>/<tx>.png, with mid.json saying which tiles
// are uniform. `npm run map` runs it at the end; on its own:
//   npx tsx scripts/mid-level.ts
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  CODES,
  MID_INDEX_FILE,
  MID_STEP,
  MID_TILE_COLS,
  MID_TILE_ROWS,
  TILE_COLS,
  TILE_INDEX_FILE,
  TILE_SIZE,
  type TileIndex,
  WORLD_DIR,
  midTileFile,
  tileFile,
} from '../src/config';
import { decodeGrayPng, encodeGrayPng } from './png';

/**
 * Shrinks a width × height map `step` times: each step × step block becomes
 * its most common code, at the mean height level of the cells with that code.
 */
export function downsample(cells: Uint8Array, width: number, height: number, step: number): Uint8Array {
  const w = width / step;
  const h = height / step;
  const out = new Uint8Array(w * h);
  const count = new Uint16Array(CODES);
  const levels = new Uint32Array(CODES);
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      count.fill(0);
      levels.fill(0);
      for (let dy = 0; dy < step; dy++) {
        const base = (r * step + dy) * width + c * step;
        for (let dx = 0; dx < step; dx++) {
          const v = cells[base + dx];
          count[v % CODES]++;
          levels[v % CODES] += (v / CODES) | 0;
        }
      }
      let best = 0;
      for (let k = 1; k < CODES; k++) if (count[k] > count[best]) best = k;
      const level = best > 3 ? Math.max(1, Math.round(levels[best] / count[best])) : 0;
      out[r * w + c] = best + CODES * level;
    }
  }
  return out;
}

/** Writes the middle level next to the full tiles in `outDir`; returns how many files it took. */
export function buildMidLevel(outDir: string): { files: number; bytes: number } {
  const index = JSON.parse(readFileSync(outDir + TILE_INDEX_FILE, 'utf8')) as TileIndex;
  rmSync(`${outDir}${WORLD_DIR}/mid`, { recursive: true, force: true });
  const mid: TileIndex = { uniform: [] };
  const part = TILE_SIZE / MID_STEP; // a full tile shrinks to part × part middle cells
  const tile = new Uint8Array(TILE_SIZE * TILE_SIZE);
  let files = 0;
  let bytes = 0;
  for (let my = 0; my < MID_TILE_ROWS; my++) {
    for (let mx = 0; mx < MID_TILE_COLS; mx++) {
      // A middle tile covers MID_STEP × MID_STEP full tiles.
      for (let sy = 0; sy < MID_STEP; sy++) {
        for (let sx = 0; sx < MID_STEP; sx++) {
          const tx = mx * MID_STEP + sx;
          const ty = my * MID_STEP + sy;
          const uniform = index.uniform[ty * TILE_COLS + tx];
          const small =
            uniform >= 0
              ? null
              : downsample(decodeGrayPng(readFileSync(outDir + tileFile(tx, ty))).pixels, TILE_SIZE, TILE_SIZE, MID_STEP);
          for (let r = 0; r < part; r++) {
            const at = (sy * part + r) * TILE_SIZE + sx * part;
            if (small) tile.set(small.subarray(r * part, (r + 1) * part), at);
            else tile.fill(uniform, at, at + part);
          }
        }
      }
      if (tile.every((v) => v === tile[0])) {
        mid.uniform.push(tile[0]);
        continue;
      }
      mid.uniform.push(-1);
      mkdirSync(`${outDir}${WORLD_DIR}/mid/${my}`, { recursive: true });
      const png = encodeGrayPng(tile, TILE_SIZE, TILE_SIZE);
      writeFileSync(outDir + midTileFile(mx, my), png);
      files++;
      bytes += png.length;
    }
  }
  writeFileSync(outDir + MID_INDEX_FILE, JSON.stringify(mid));
  return { files, bytes };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const started = performance.now();
  const { files, bytes } = buildMidLevel(fileURLToPath(new URL('../public/world/', import.meta.url)));
  console.log(
    `middle level: ${files} of ${MID_TILE_COLS * MID_TILE_ROWS} tiles have files, ${(bytes / 1048576).toFixed(1)} MB; ` +
      `${Math.round((performance.now() - started) / 1000)} s`,
  );
}
