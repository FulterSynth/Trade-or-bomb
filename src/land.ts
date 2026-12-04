import {
  COARSE_COLS,
  COARSE_FILE,
  COARSE_ROWS,
  COARSE_STEP,
  CODES,
  GRID_COLS,
  GRID_ROWS,
  MID_INDEX_FILE,
  MID_STEP,
  MID_TILE_COLS,
  TILE_COLS,
  TILE_INDEX_FILE,
  TILE_ROWS,
  TILE_SIZE,
  type TileIndex,
  midTileFile,
  tileFile,
} from './config';
import type { Cell } from './grid';
import { fetchGrayPng } from './png';

export type Biome = 0 | 1 | 2 | 3; // water, grass, desert, tundra

/** Tiles (of both levels) kept in memory at once. */
const MAX_TILES = 128;
const PARALLEL_LOADS = 8;
/** A tile that has not arrived after this long is given up on and asked for again. */
const LOAD_TIMEOUT_MS = 20000;

/**
 * Tile ids: full-detail tiles are numbered row-major from 0, and the tiles of
 * the middle level (see MID_STEP) follow from MID_BASE on.
 */
export const MID_BASE = TILE_COLS * TILE_ROWS;

interface Tile {
  data: Uint8Array;
  used: number;
}

/**
 * The map: one byte per cell (code + CODES * height level, see CODES). The
 * coarse copy of the whole Earth is always there; tiles of the middle level
 * and full-detail tiles are loaded around the camera and dropped again when
 * the cache is full. Lookups in a tile that has not arrived yet fall back to
 * the next coarser level.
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
  /** Tiles whose last load failed, waiting to be tried again. */
  private readonly failed = new Set<number>();
  private readonly tries = new Map<number, number>();
  private queue: number[] = [];
  private wanted = new Set<number>();
  private clock = 0;
  /** Tiles that arrived or were dropped since takeChanged(). */
  private changed: number[] = [];

  constructor(
    readonly coarse: Uint8Array,
    readonly index: TileIndex,
    readonly midIndex: TileIndex,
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
    return this.roughByte(col, row);
  }

  /** Map byte of a cell (0 <= col < cols) from the middle level, or from the coarse map while that loads. */
  private roughByte(col: number, row: number): number {
    const mc = (col / MID_STEP) | 0;
    const mr = (row / MID_STEP) | 0;
    const mx = (mc / TILE_SIZE) | 0;
    const mid = ((mr / TILE_SIZE) | 0) * MID_TILE_COLS + mx;
    const uniform = this.midIndex.uniform[mid];
    if (uniform >= 0) return uniform;
    const tile = this.tiles.get(MID_BASE + mid);
    if (tile) return tile.data[(mr % TILE_SIZE) * TILE_SIZE + (mc - mx * TILE_SIZE)];
    return this.coarse[((row / COARSE_STEP) | 0) * COARSE_COLS + ((col / COARSE_STEP) | 0)];
  }

  /**
   * Map byte for a picture with one sample per `step` cells (0 <= col < cols):
   * from the coarsest level whose cells are no bigger than a sample, so a
   * zoomed-out picture needs no detailed tiles.
   */
  sampleByte(col: number, row: number, step: number): number {
    if (step >= COARSE_STEP) return this.coarse[((row / COARSE_STEP) | 0) * COARSE_COLS + ((col / COARSE_STEP) | 0)];
    if (step >= MID_STEP) return this.roughByte(col, row);
    return this.byte(col, row);
  }

  /** The cells a tile covers (by id, either level): first column and row, and its side in cells. */
  static tileArea(id: number): { col: number; row: number; size: number; mid: boolean } {
    if (id < MID_BASE) return { col: (id % TILE_COLS) * TILE_SIZE, row: ((id / TILE_COLS) | 0) * TILE_SIZE, size: TILE_SIZE, mid: false };
    const mid = id - MID_BASE;
    const size = TILE_SIZE * MID_STEP;
    return { col: (mid % MID_TILE_COLS) * size, row: ((mid / MID_TILE_COLS) | 0) * size, size, mid: true };
  }

  /** Tiles (by id) that arrived or were dropped since the last call, for the renderer's cached pictures. */
  takeChanged(): number[] {
    const out = this.changed;
    this.changed = [];
    return out;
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
        for (let k = 0; k < run; k++) out[i + k] = this.roughByte(col + k, row);
      }
      i += run;
    }
  }

  /** False while the full-detail tile of a cell is still loading (lookups fall back to coarser levels). */
  isDetailed(col: number, row: number): boolean {
    col = col < 0 ? col + GRID_COLS : col >= GRID_COLS ? col - GRID_COLS : col;
    const id = ((row / TILE_SIZE) | 0) * TILE_COLS + ((col / TILE_SIZE) | 0);
    return this.index.uniform[id] >= 0 || this.tiles.has(id);
  }

  code({ col, row }: Cell): number {
    return this.byte(col, row) % CODES;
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

  /** The byte of a uniform tile (by id, either level), or -1 when the tile has a file. */
  private uniformOf(id: number): number {
    return id < MID_BASE ? this.index.uniform[id] : this.midIndex.uniform[id - MID_BASE];
  }

  /** Tiles to load, the most urgent first. Tiles no longer wanted stop queueing. */
  want(ids: number[]): void {
    const now = ++this.clock;
    this.wanted = new Set(ids);
    this.queue = [];
    for (const id of ids) {
      const tile = this.tiles.get(id);
      if (tile) tile.used = now;
      else if (this.uniformOf(id) < 0 && !this.loading.has(id) && !this.failed.has(id)) this.queue.push(id);
    }
    this.pump();
  }

  private urlOf(id: number): string {
    if (id < MID_BASE) return this.baseUrl + tileFile(id % TILE_COLS, (id / TILE_COLS) | 0);
    const mid = id - MID_BASE;
    return this.baseUrl + midTileFile(mid % MID_TILE_COLS, (mid / MID_TILE_COLS) | 0);
  }

  private pump(): void {
    while (this.loading.size < PARALLEL_LOADS && this.queue.length) {
      const id = this.queue.shift()!;
      this.loading.add(id);
      const abort = new AbortController();
      const timer = setTimeout(() => abort.abort(), LOAD_TIMEOUT_MS);
      fetchGrayPng(this.urlOf(id), abort.signal)
        .then(({ width, height, pixels }) => {
          if (width !== TILE_SIZE || height !== TILE_SIZE) throw new Error(`Bad map tile ${id}`);
          this.tries.delete(id);
          this.store(id, pixels);
        })
        .catch((error) => {
          console.error(error);
          this.retryLater(id);
        })
        .finally(() => {
          clearTimeout(timer);
          this.loading.delete(id);
          this.pump();
        });
    }
  }

  /** A load failed (a network hiccup, say): try that tile again a little later, waiting longer each time. */
  private retryLater(id: number): void {
    const tries = (this.tries.get(id) ?? 0) + 1;
    this.tries.set(id, tries);
    this.failed.add(id);
    setTimeout(() => {
      this.failed.delete(id);
      if (this.wanted.has(id) && !this.tiles.has(id) && !this.loading.has(id) && !this.queue.includes(id)) {
        this.queue.push(id);
        this.pump();
      }
    }, Math.min(30000, 1000 * 2 ** Math.min(tries, 5)));
  }

  private store(id: number, data: Uint8Array): void {
    if (this.tiles.size >= MAX_TILES) {
      // Drop the least recently wanted tile that is not on screen now.
      let oldest: [number, Tile] | null = null;
      for (const entry of this.tiles) {
        if (this.wanted.has(entry[0])) continue;
        if (!oldest || entry[1].used < oldest[1].used) oldest = entry;
      }
      if (!oldest) return; // everything cached is on screen: the coarser levels stand in
      this.tiles.delete(oldest[0]);
      this.changed.push(oldest[0]);
    }
    this.tiles.set(id, { data, used: this.clock });
    this.changed.push(id);
    this.version++;
    this.onChange();
  }
}

export async function loadLandMask(baseUrl: string): Promise<LandMask> {
  const index = (file: string) =>
    fetch(baseUrl + file).then((r) => {
      if (!r.ok) throw new Error(`Не вдалося завантажити мапу (${r.status})`);
      return r.json() as Promise<TileIndex>;
    });
  const [coarse, tiles, mid] = await Promise.all([fetchGrayPng(baseUrl + COARSE_FILE), index(TILE_INDEX_FILE), index(MID_INDEX_FILE)]);
  if (coarse.width !== COARSE_COLS || coarse.height !== COARSE_ROWS) {
    throw new Error(`Мапа ${coarse.width}×${coarse.height} не збігається з сіткою: запустіть npm run map`);
  }
  return new LandMask(coarse.pixels, tiles, mid, baseUrl);
}
