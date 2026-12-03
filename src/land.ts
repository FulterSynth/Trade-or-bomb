import { CODES, HEIGHT_LEVELS, MAX_MOUNTAIN_HEIGHT } from './config';
import type { Cell } from './grid';
import { fetchGrayPng } from './png';

export type Biome = 0 | 1 | 2 | 3; // water, grass, desert, tundra

/** Mountain height in cells for one height level. */
export const CELLS_PER_LEVEL = MAX_MOUNTAIN_HEIGHT / HEIGHT_LEVELS;

/**
 * Every cell of the map, one byte each, row-major: code + CODES * height level
 * (see CODES). One byte per cell keeps the whole Earth at 0.05° near 26 MB.
 */
export class LandMask {
  constructor(
    readonly cols: number,
    readonly rows: number,
    readonly cells: Uint8Array,
  ) {}

  /** 0 water, 1–3 land biomes, 4–6 mountains in those biomes. */
  code({ col, row }: Cell): number {
    return this.cells[row * this.cols + col] % CODES;
  }

  /** Mountain height in cells, 0 for flat land and water. */
  height({ col, row }: Cell): number {
    return Math.floor(this.cells[row * this.cols + col] / CODES) * CELLS_PER_LEVEL;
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
}

export async function loadLandMask(url: string, cols: number, rows: number): Promise<LandMask> {
  const { width, height, pixels } = await fetchGrayPng(url);
  if (width !== cols || height !== rows) {
    throw new Error(`Мапа ${width}×${height} не збігається з сіткою ${cols}×${rows}: запустіть npm run map`);
  }
  return new LandMask(cols, rows, pixels);
}
