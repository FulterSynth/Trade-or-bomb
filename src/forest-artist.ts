// The pictures of the woods (see forest.ts) are painted by a worker, off the page's own thread: thousands of
// small shapes go into one, which took the page longer than a frame lasts and showed as a hitch while the map moved.

/** What the worker is asked: the things to paint (see TreeList) on a picture `side` pixels square. */
export interface PictureAsked {
  id: number;
  side: number;
  list: Float32Array<ArrayBuffer>;
}
/** The picture painted: a bitmap, or its plain pixels (see forest.worker.ts). */
export type PaintedPicture = ImageBitmap | ImageData;
/** Lets go of a picture's memory. */
export const closePicture = (picture: PaintedPicture): void => {
  if ('close' in picture) picture.close();
};
export interface PicturePainted {
  id: number;
  bitmap: PaintedPicture;
}

let worker: Worker | null = null;
/** Not to be had in this browser, or it broke: the page paints by itself. */
let failed = false;
let count = 0;
const asked = new Map<number, (bitmap: PaintedPicture | null) => void>();

function artist(): Worker | null {
  if (failed || worker) return worker;
  if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') {
    failed = true;
    return null;
  }
  try {
    worker = new Worker(new URL('./forest.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }: MessageEvent<PicturePainted>) => {
      const done = asked.get(data.id);
      asked.delete(data.id);
      if (done) done(data.bitmap);
      else closePicture(data.bitmap);
    };
    worker.onerror = (event) => {
      console.warn('The woods are painted by the page itself:', event.message);
      failed = true;
      worker?.terminate();
      worker = null;
      const left = [...asked.values()];
      asked.clear();
      for (const done of left) done(null);
    };
  } catch {
    failed = true;
  }
  return worker;
}

/**
 * Has the worker paint a picture; `done` gets it, or null if the worker broke
 * meanwhile. False when there is no worker: the page has to paint it itself.
 */
export function askPicture(list: readonly number[], side: number, done: (bitmap: PaintedPicture | null) => void): boolean {
  const to = artist();
  if (!to) return false;
  const id = ++count;
  const numbers = new Float32Array(list);
  asked.set(id, done);
  to.postMessage({ id, side, list: numbers } satisfies PictureAsked, [numbers.buffer]);
  return true;
}
