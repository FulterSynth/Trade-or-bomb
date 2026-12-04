import {
  COARSE_COLS,
  COARSE_FILE,
  COARSE_ROWS,
  COARSE_STEP,
  CODES,
  GRID_COLS,
  GRID_ROWS,
  HEIGHT_LEVELS,
  MAX_MOUNTAIN_HEIGHT,
  TILE_COLS,
  TILE_INDEX_FILE,
  TILE_SIZE,
  type TileIndex,
  tileFile,
} from './config';
import type { Cell } from './grid';
import { fetchGrayPng } from './png';

export type Biome = 0 | 1 | 2 | 3; // water, grass, desert, tundra

/** Mountain height in cells for one height level. */
export const CELLS_PER_LEVEL = MAX_MOUNTAIN_HEIGHT / HEIGHT_LEVELS;

/** Tiles kept in memory and on the GPU at once (the atlas has this many slots). */
export const ATLAS_SLOTS_X = 16;
export const ATLAS_SLOTS_Y = 6;
const MAX_TILES = ATLAS_SLOTS_X * ATLAS_SLOTS_Y;
const PARALLEL_LOADS = 6;

interface Tile {
  data: Uint8Array;
  slot: number;
  used: number;
}

/**
 * The map: one byte per cell (code + CODES * height level, see CODES). The
 * coarse copy of the whole Earth is always there; full-detail tiles are loaded
 * around the camera and dropped again when the cache is full. Lookups in a
 * tile that has not arrived yet fall back to the coarse copy.
 */
export class LandMask {
  readonly cols = GRID_COLS;
  readonly rows = GRID_ROWS;
  /** Bumped whenever a tile arrives or is dropped, so cached views can refresh. */
  version = 0;
  /** Called when a tile has arrived. */
  onChange: () => void = () => {};

  private readonly tiles = new Map<number, Tile>();
  private readonly loading = new Set<number>();
  private readonly failed = new Set<number>();
  private queue: number[] = [];
  private wanted = new Set<number>();
  private readonly freeSlots = Array.from({ length: MAX_TILES }, (_, i) => MAX_TILES - 1 - i);
  private uploads = new Set<number>();
  private clock = 0;

  constructor(
    readonly coarse: Uint8Array,
    readonly index: TileIndex,
    private readonly baseUrl: string,
  ) {}

  /** Map byte of a cell; `col` may lie outside 0..cols and wraps around. */
  byte(col: number, row: number): number {
    col = col < 0 ? col + GRID_COLS : col >= GRID_COLS ? col - GRID_COLS : col;
    const tx = (col / TILE_SIZE) | 0;
    const id = ((row / TILE_SIZE) | 0) * TILE_COLS + tx;
    const uniform = this.index.uniform[id];
    if (uniform >= 0) return uniform;
    const tile = this.tiles.get(id);
    if (tile) return tile.data[(row % TILE_SIZE) * TILE_SIZE + (col - tx * TILE_SIZE)];
    return this.coarse[((row / COARSE_STEP) | 0) * COARSE_COLS + ((col / COARSE_STEP) | 0)];
  }

  /** Copies the bytes of `count` cells of a row, from column `col0` on (wrapping), into `out`. */
  readRow(row: number, col0: number, count: number, out: Uint8Array): void {
    let i = 0;
    while (i < count) {
      let col = (col0 + i) % GRID_COLS;
      if (col < 0) col += GRID_COLS;
      const tx = (col / TILE_SIZE) | 0;
      const id = ((row / TILE_SIZE) | 0) * TILE_COLS + tx;
      const run = Math.min(count - i, (tx + 1) * TILE_SIZE - col);
      const uniform = this.index.uniform[id];
      const tile = uniform >= 0 ? null : this.tiles.get(id);
      if (uniform >= 0) out.fill(uniform, i, i + run);
      else if (tile) {
        const start = (row % TILE_SIZE) * TILE_SIZE + (col - tx * TILE_SIZE);
        out.set(tile.data.subarray(start, start + run), i);
      } else {
        const base = ((row / COARSE_STEP) | 0) * COARSE_COLS;
        for (let k = 0; k < run; k++) out[i + k] = this.coarse[base + (((col + k) / COARSE_STEP) | 0)];
      }
      i += run;
    }
  }

  /** False while the full-detail tile of a cell is still loading (lookups fall back to the coarse map). */
  isDetailed(col: number, row: number): boolean {
    col = col < 0 ? col + GRID_COLS : col >= GRID_COLS ? col - GRID_COLS : col;
    const id = ((row / TILE_SIZE) | 0) * TILE_COLS + ((col / TILE_SIZE) | 0);
    return this.index.uniform[id] >= 0 || this.tiles.has(id);
  }

  code({ col, row }: Cell): number {
    return this.byte(col, row) % CODES;
  }

  /** Mountain height in cells, 0 for flat land and water. */
  height({ col, row }: Cell): number {
    return Math.floor(this.byte(col, row) / CODES) * CELLS_PER_LEVEL;
  }

  biome(cell: Cell): Biome {
    const code = this.code(cell);
    return (code > 3 ? code - 3 : code) as Biome;
  }

  isMountain(cell: Cell): boolean {
    return this.code(cell) > 3;
  }

  isLand(cell: Cell): boolean {
    return this.code(cell) !== 0;
  }

  /** Tiles to load, nearest to the camera first. Tiles no longer wanted stop queueing. */
  want(ids: number[]): void {
    const now = ++this.clock;
    this.wanted = new Set(ids);
    this.queue = [];
    for (const id of ids) {
      const tile = this.tiles.get(id);
      if (tile) tile.used = now;
      else if (this.index.uniform[id] < 0 && !this.loading.has(id) && !this.failed.has(id)) this.queue.push(id);
    }
    this.pump();
  }

  /** GPU slot of every loaded tile, for the renderer's tile table. */
  slots(): Map<number, number> {
    return new Map([...this.tiles].map(([id, t]) => [id, t.slot]));
  }

  /** Tiles that still have to be copied to the GPU, with their data and slot. */
  takeUploads(): { slot: number; data: Uint8Array }[] {
    const out = [...this.uploads].flatMap((id) => {
      const tile = this.tiles.get(id);
      return tile ? [{ slot: tile.slot, data: tile.data }] : [];
    });
    this.uploads.clear();
    return out;
  }

  /** After the GPU lost its memory: every loaded tile has to be uploaded again. */
  reuploadAll(): void {
    this.uploads = new Set(this.tiles.keys());
  }

  private pump(): void {
    while (this.loading.size < PARALLEL_LOADS && this.queue.length) {
      const id = this.queue.shift()!;
      this.loading.add(id);
      const tx = id % TILE_COLS;
      const ty = (id / TILE_COLS) | 0;
      fetchGrayPng(this.baseUrl + tileFile(tx, ty))
        .then(({ width, height, pixels }) => {
          if (width !== TILE_SIZE || height !== TILE_SIZE) throw new Error(`Bad tile ${tx},${ty}`);
          this.store(id, pixels);
        })
        .catch((error) => {
          console.error(error);
          this.failed.add(id);
        })
        .finally(() => {
          this.loading.delete(id);
          this.pump();
        });
    }
  }

  private store(id: number, data: Uint8Array): void {
    let slot = this.freeSlots.pop();
    if (slot === undefined) {
      // Drop the least recently wanted tile that is not on screen now.
      let oldest: [number, Tile] | null = null;
      for (const entry of this.tiles) {
        if (this.wanted.has(entry[0])) continue;
        if (!oldest || entry[1].used < oldest[1].used) oldest = entry;
      }
      if (!oldest) return; // everything cached is on screen: the coarse map stands in
      this.tiles.delete(oldest[0]);
      this.uploads.delete(oldest[0]);
      slot = oldest[1].slot;
    }
    this.tiles.set(id, { data, slot, used: this.clock });
    this.uploads.add(id);
    this.version++;
    this.onChange();
  }
}

export async function loadLandMask(baseUrl: string): Promise<LandMask> {
  const [coarse, index] = await Promise.all([
    fetchGrayPng(baseUrl + COARSE_FILE),
    fetch(baseUrl + TILE_INDEX_FILE).then((r) => {
      if (!r.ok) throw new Error(`Не вдалося завантажити мапу (${r.status})`);
      return r.json() as Promise<TileIndex>;
    }),
  ]);
  if (coarse.width !== COARSE_COLS || coarse.height !== COARSE_ROWS) {
    throw new Error(`Мапа ${coarse.width}×${coarse.height} не збігається з сіткою: запустіть npm run map`);
  }
  return new LandMask(coarse.pixels, index, baseUrl);
}
