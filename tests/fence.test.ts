import { expect, it } from 'vitest';
import { feederInside, fenceOf, type PastureCorner, type PastureSide, stakes } from '../src/animal-art';
import { WALL_THICK, workBox } from '../src/buildings';

const AROUND = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const CORNERS = [[1, -1], [1, 1], [-1, 1], [-1, -1]];
/** The fence of a map of cells: P pasture, F farm; G pasture with its gate to the south. */
function fence(map: string[], u: number, x0: number, y0: number) {
  const at = (c: number, r: number) => map[r]?.[c] ?? '.';
  const all = map.flatMap((row, r) => [...row].flatMap((ch, c) => {
    if (ch !== 'P' && ch !== 'G') return [];
    const sides = AROUND.map(([x, y], k): PastureSide => (at(c + x, r + y) === 'F' ? 'wall' : 'PG'.includes(at(c + x, r + y)) ? '' : ch === 'G' && k === 2 ? 'gate' : 'fence'));
    const corners = CORNERS.map(([x, y]): PastureCorner => (at(c + x, r + y) === 'F' ? 'farm' : 'PG'.includes(at(c + x, r + y)) ? 'pasture' : ''));
    return [fenceOf({ x: x0 + c * u, y: y0 + r * u, sides, corners }, u)];
  }));
  const rails = all.flatMap((f) => f.rails).map((r) => r.map((v, k) => (v - (k % 2 ? y0 : x0)) / u));
  return { rails, posts: stakes(all.flatMap((f) => f.ends), u) };
}

it('has a stake at each joint of its cells, the same at any zoom and place', () => {
  for (let u = 11; u < 96; u += 0.37) {
    for (let k = 0; k < 20; k++) expect(fence(['PG'], u, k * 0.731 * u - 211.3, 97.7 - k * 1.13 * u).posts).toHaveLength(6 + 2);
  }
});

it.each([
  ['beside', ['FP']],
  ['longer than the farm', ['FP', '.P']],
  ['round its corner', ['FP', 'PP']],
  ['under it', ['F', 'P']],
  ['wider under it', ['.F', 'PP']],
  ['over it', ['PP', '.F']],
  ['past both ends', ['PPP', 'PFP']],
])('goes from wall to wall without a loose end: %s', (_, map) => {
  const { rails } = fence(map, 50, 0, 0);
  const near = (a: number, b: number) => Math.abs(a - b) < 1e-6;
  // Inside the farm's walls (its box, and the dark side under it), or where another rail ends or passes.
  const walled = (x: number, y: number) => {
    const [c, r] = [Math.floor(x), Math.floor(y)];
    return map[r]?.[c] === 'F' && x - c > 0.09 && x - c < 0.91 && y - r > 0.09;
  };
  rails.forEach(([ax, ay, bx, by], k) => {
    for (const [x, y] of [[ax, ay], [bx, by]]) {
      const met = rails.some(([cx, cy, dx, dy], j) => j !== k && ((near(x, cx) && near(y, cy)) || (near(x, dx) && near(y, dy))));
      expect(walled(x, y) || met, `${x}, ${y}`).toBe(true);
    }
  });
});

it('keeps a feeder inside a farm on the floor between its walls and on its own cell, whatever cell it is on', () => {
  for (const [w, h] of [[1, 1], [1, 3], [2, 1], [3, 3]]) {
    const box = workBox(w, h);
    for (let k = 0; k < w * h; k++) {
      const [c, r] = [k % w, Math.floor(k / w)];
      const { dx, dy, size } = feederInside(w, h, k);
      // Its frame, with the dark side under it.
      const [x0, y0, x1, y1] = [c + dx + 0.05 * size, r + dy + 0.05 * size, c + dx + 0.95 * size, r + dy + 0.99 * size];
      expect(x0).toBeGreaterThan(Math.max(c, box.x + WALL_THICK));
      expect(y0).toBeGreaterThan(Math.max(r, box.y + WALL_THICK));
      expect(x1).toBeLessThan(Math.min(c + 1, box.x + box.w - WALL_THICK));
      expect(y1).toBeLessThan(Math.min(r + 1, box.y + box.h - WALL_THICK));
    }
  }
  // In the middle of the farm it is as anywhere else.
  const middle = feederInside(3, 3, 4);
  expect(middle.size).toBeCloseTo(1);
  expect(middle.dx).toBeCloseTo(0);
  expect(middle.dy).toBeCloseTo(0);
});
