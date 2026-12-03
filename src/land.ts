import { BIOME_STEP } from './config';
import type { Cell } from './grid';

export type Biome = 0 | 1 | 2 | 3; // water, grass, desert, tundra

/** Code of every cell (see BIOME_STEP), one byte per cell, row-major. */
export class LandMask {
  constructor(
    readonly cols: number,
    readonly rows: number,
    readonly data: Uint8Array,
  ) {}

  biome({ col, row }: Cell): Biome {
    const code = this.data[row * this.cols + col];
    return (code > 3 ? code - 3 : code) as Biome;
  }

  isMountain({ col, row }: Cell): boolean {
    return this.data[row * this.cols + col] > 3;
  }

  isLand(cell: Cell): boolean {
    return this.biome(cell) !== 0;
  }
}

export async function loadLandMask(url: string, cols: number, rows: number): Promise<LandMask> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Не вдалося завантажити мапу (${response.status})`);
  const bitmap = await createImageBitmap(await response.blob(), {
    colorSpaceConversion: 'none',
    premultiplyAlpha: 'none',
  });
  if (bitmap.width !== cols || bitmap.height !== rows) {
    throw new Error(
      `Мапа ${bitmap.width}×${bitmap.height} не збігається з сіткою ${cols}×${rows}: запустіть npm run map`,
    );
  }
  const canvas = document.createElement('canvas');
  canvas.width = cols;
  canvas.height = rows;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D недоступний');
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  const rgba = ctx.getImageData(0, 0, cols, rows).data;
  const data = new Uint8Array(cols * rows);
  for (let i = 0; i < data.length; i++) data[i] = Math.min(6, Math.round(rgba[i * 4] / BIOME_STEP));
  return new LandMask(cols, rows, data);
}
