import type { Cell } from './grid';

/** Which cells are land. One byte per cell, row-major, 255 = land. */
export class LandMask {
  constructor(
    readonly cols: number,
    readonly rows: number,
    readonly data: Uint8Array,
  ) {}

  isLand({ col, row }: Cell): boolean {
    return this.data[row * this.cols + col] > 127;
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
  for (let i = 0; i < data.length; i++) data[i] = rgba[i * 4] > 127 ? 255 : 0;
  return new LandMask(cols, rows, data);
}
