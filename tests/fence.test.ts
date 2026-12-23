import { expect, it } from 'vitest';
import { fenceOf, type PastureCorner, type PastureSide, stakes } from '../src/animal-art';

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
