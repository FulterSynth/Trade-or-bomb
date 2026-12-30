import type { Trunk } from './herd-room';

// Animals and roofs. A roof lies over whatever part of an animal is under it,
// so one by a wall never shows on top of it; one indoors shows outside only
// where it goes through a door or an opening onto its pasture, not through
// the wall.

/** A roof on the map, in cells: its north-west corner and size, and the ways in and out under it. */
export interface Roof {
  x: number;
  y: number;
  w: number;
  h: number;
  /** The middle of each, and how far to either side of it one may pass. */
  ways: readonly { x: number; y: number; reach: number }[];
}

/** An animal: where its middle is, which way it looks and the ground it takes up. */
export interface Under {
  x: number;
  y: number;
  turn: number;
  trunk?: Trunk;
}

/** How far a tail, ears and horns reach past the ground an animal takes up. */
const PAST = 0.15;

const within = (r: Roof, x: number, y: number) => x > r.x && y > r.y && x < r.x + r.w && y < r.y + r.h;

/** Whether the middle of an animal is under a roof. */
export const underRoof = (roofs: readonly Roof[], b: Under) => roofs.some((r) => within(r, b.x, b.y));

/** Whether an animal shows at all: not when it is indoors, but for one with its head or hind quarters out through a door or an opening. */
export function showsUnder(roofs: readonly Roof[], b: Under): boolean {
  const roof = roofs.find((r) => within(r, b.x, b.y));
  if (!roof) return true;
  if (!b.trunk) return false;
  const [c, s] = [Math.cos(b.turn), Math.sin(b.turn)];
  return [b.trunk.front + b.trunk.r, b.trunk.back - b.trunk.r].some((far) => {
    const [dx, dy] = [c * far, s * far];
    if (within(roof, b.x + dx, b.y + dy)) return false;
    // Where along the wall it comes out.
    const out = Math.min(dx ? ((dx > 0 ? roof.x + roof.w : roof.x) - b.x) / dx : Infinity, dy ? ((dy > 0 ? roof.y + roof.h : roof.y) - b.y) / dy : Infinity);
    const [x, y] = [b.x + dx * out, b.y + dy * out];
    return roof.ways.some((w) => Math.max(Math.abs(w.x - x), Math.abs(w.y - y)) < w.reach);
  });
}

/** The roofs that some of these animals reach under. */
export function roofsOver(roofs: readonly Roof[], beasts: readonly Under[]): Roof[] {
  return roofs.filter((r) =>
    beasts.some((b) => {
      const reach = (b.trunk ? Math.max(b.trunk.front, -b.trunk.back) + b.trunk.r : 0.35) + PAST;
      return b.x > r.x - reach && b.y > r.y - reach && b.x < r.x + r.w + reach && b.y < r.y + r.h + reach;
    }),
  );
}
