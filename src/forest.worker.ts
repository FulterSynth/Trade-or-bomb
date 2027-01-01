import type { PictureAsked, PicturePainted } from './forest-artist';
import { EASEL, READS_BACK } from './easel';
import { paintList, TreePainter } from './tree-painter';

// Paints the pictures of the woods (see forest-artist.ts). An error here reaches the page, which then paints by itself.

let easel: OffscreenCanvas | null = null;

self.onmessage = ({ data }: MessageEvent<PictureAsked>) => {
  const { id, side, list } = data;
  if (!easel || easel.width !== side) easel = new OffscreenCanvas(side, side);
  const ctx = easel.getContext('2d', EASEL);
  if (!ctx) throw new Error('Canvas 2D is not available');
  const painter = new TreePainter();
  paintList(list, painter);
  painter.fill(ctx);
  if (READS_BACK) {
    // Safari puts a bitmap on the graphics chip with its see-through parts too bright, and now and then a torn one: plain pixels go there right.
    const bitmap = ctx.getImageData(0, 0, side, side);
    ctx.clearRect(0, 0, side, side);
    (self as unknown as Worker).postMessage({ id, bitmap } satisfies PicturePainted, [bitmap.data.buffer]);
    return;
  }
  // Leaves the canvas clear for the next one.
  const bitmap = easel.transferToImageBitmap();
  (self as unknown as Worker).postMessage({ id, bitmap } satisfies PicturePainted, [bitmap]);
};
