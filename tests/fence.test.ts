import { expect, it } from 'vitest';
import { stakes } from '../src/animal-art';

it('a fence has a stake at each joint of its cells, the same at any zoom and place', () => {
  for (let u = 11; u < 96; u += 0.37) {
    for (let k = 0; k < 20; k++) {
      const [x, y] = [k * 0.731 * u - 211.3, 97.7 - k * 1.13 * u];
      // Round two cells side by side, with a gate in the second's south side.
      const at = (c: number, r: number): [number, number] => [x + c * u, y + r * u];
      const runs = [
        [...at(0, 0), ...at(1, 0)], [...at(1, 0), ...at(2, 0)], [...at(2, 0), ...at(2, 1)],
        [...at(2, 1), ...at(1.74, 1)], [...at(1.26, 1), ...at(1, 1)], [...at(1, 1), ...at(0, 1)], [...at(0, 1), ...at(0, 0)],
      ] as [number, number, number, number][];
      expect(stakes(runs, u)).toHaveLength(6 + 2);
    }
  }
});
