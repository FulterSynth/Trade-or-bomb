import { describe, expect, it } from 'vitest';
import { landmassOf } from '../src/landmass';

describe('the land without water between', () => {
  const map = [
    '##....#####..###',
    '##....#...#..###',
    '......#.#.#.....',
    '##....#...#...##',
    '......#####.....',
  ];
  const cols = map[0].length;
  const from = (c: number, r: number) => landmassOf(cols, map.length, (i) => map[Math.floor(i / cols)][i % cols] === '.', c, r);
  it('goes round the sides of the map, and not over the sea', () => {
    const at = from(0, 0);
    expect([at(1, 1), at(14, 0), at(0, 3), at(7, 0)]).toEqual([true, true, false, false]);
  });
  it('is found from a place by the shore, and tells an island in a lake apart', () => {
    const at = from(5, 1);
    expect([at(6, 3), at(8, 2), at(0, 0)]).toEqual([true, false, false]);
  });
});
