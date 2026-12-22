import { describe, expect, it } from 'vitest';
import { roadJoins } from '../src/art';

// How a road cell joins the road and the hall's square round it: no ground
// shows between a road that runs along the square and the square itself.

const square = (x: number, y: number) => Math.abs(x) <= 1 && Math.abs(y) <= 1;
const joins = (road: [number, number][], x: number, y: number) => {
  const leads = (a: number, b: number) => square(a, b) || road.some(([p, q]) => p === a && q === b);
  return roadJoins((dx, dy) => leads(x + dx, y + dy), (dx, dy) => square(x + dx, y + dy));
};

describe('road round the hall', () => {
  const ring: [number, number][] = [[2, 0], [2, 1], [2, 2], [1, 2], [0, 2]];

  it('fills the corners towards the square along its side', () => {
    expect(joins(ring, 2, 1)).toEqual({ sides: 1 | 4 | 8, corners: 4 | 8, square: 8 });
  });

  it('fills the corner cell towards the square, which it touches only at a corner', () => {
    expect(joins(ring, 2, 2)).toEqual({ sides: 1 | 8, corners: 8, square: 0 });
  });

  it('leaves the open end of the road as an arm', () => {
    expect(joins(ring, 2, 0)).toEqual({ sides: 4 | 8, corners: 4, square: 8 });
  });

  it('keeps a road that comes straight up to the square narrow', () => {
    expect(joins([[0, -2], [0, -3]], 0, -2)).toEqual({ sides: 1 | 4, corners: 0, square: 4 });
  });

  it('leaves a bend and a crossing without filled corners, and fills road two cells wide', () => {
    expect(joins([[5, 5], [6, 5], [5, 6]], 5, 5).corners).toBe(0);
    expect(joins([[5, 5], [6, 5], [5, 6], [6, 6]], 5, 5).corners).toBe(2);
  });
});
