import type { PictureAsked, PicturePainted } from './forest-artist';
import { paintList, TreePainter } from './tree-painter';

// Paints the pictures of the woods (see forest-artist.ts). An error here reaches the page, which then paints by itself.

let easel: OffscreenCanvas | null = null;

self.onmessage = ({ data }: MessageEvent<PictureAsked>) => {
  const { id, side, list } = data;
  if (!easel || easel.width !== side) easel = new OffscreenCanvas(side, side);
  const ctx = easel.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D is not available');
  const painter = new TreePainter();
  paintList(list, painter);
  painter.fill(ctx);
  // Leaves the canvas clear for the next one.
  const bitmap = easel.transferToImageBitmap();
  (self as unknown as Worker).postMessage({ id, bitmap } satisfies PicturePainted, [bitmap]);
};
