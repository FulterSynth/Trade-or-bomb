import { FIR_WOOD, OAK_WOOD, PALM_WOOD, SANDSTONE_WALLS, STONE_WALLS } from './looks';

// Beds as the map draws them, seen from above with the roof off: those of
// homes and the bunks of barracks alike. A white sheet, pillow and blanket
// in a frame of what the bed was made of: the colours are those of the logs
// and stones themselves.

const FRAMES: Record<number, { fill: string; edge: string }> = {
  [OAK_WOOD]: { fill: '#8a5a34', edge: '#5c3b22' },
  [FIR_WOOD]: { fill: '#b8733c', edge: '#7a4420' },
  [PALM_WOOD]: { fill: '#9d9479', edge: '#5f5847' },
  [STONE_WALLS]: { fill: '#b3aea6', edge: '#625d57' },
  [SANDSTONE_WALLS]: { fill: '#d4b27c', edge: '#7c5d34' },
};

/** A bed in the box (x, y, w × h) in device pixels, its foot to `side` (0 north, 1 east, 2 south, 3 west), of a material (see looks.ts; oak when nobody knows). */
export function drawBed(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, side: number, material: number, u: number): void {
  const frame = FRAMES[material] ?? FRAMES[OAK_WOOD];
  const lying = side % 2 === 1;
  const flip = side === 0 || side === 3;
  const [long, wide] = lying ? [w, h] : [h, w];
  /** The part of the bed from `from` to `to` along it (from the head), `aside` in from its long edges. */
  const part = (from: number, to: number, aside: number, r: number, color: string) => {
    const start = flip ? long - to : from;
    ctx.beginPath();
    if (lying) ctx.roundRect(x + start, y + aside, to - from, wide - 2 * aside, r);
    else ctx.roundRect(x + aside, y + start, wide - 2 * aside, to - from, r);
    ctx.fillStyle = color;
    ctx.fill();
  };
  const rim = 0.045 * u;
  const head = 0.07 * u;
  part(0, long, 0, 0.045 * u, frame.edge);
  part(0.01 * u, long - 0.01 * u, 0.01 * u, 0.04 * u, frame.fill);
  part(head, long - rim, rim, 0.02 * u, '#e9e6df');
  part(head + 0.02 * u, long * 0.42, rim + 0.025 * u, 0.03 * u, '#ffffff');
  part(long * 0.47, long - rim, rim, 0.02 * u, '#ffffff');
  part(long * 0.47, long * 0.47 + 0.035 * u, rim, 0.01 * u, '#cfd3d8');
}
