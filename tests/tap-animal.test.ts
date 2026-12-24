import { describe, expect, it } from 'vitest';
import { FINGER_NEAR, MapRenderer, TAP_NEAR } from '../src/renderer';

// A cow small on the screen (as the game opens on a phone), looking east at (100, 100): its body reaches 4 pixels round the point.
const trunk = { front: 0, back: 0, r: 0.2 };
const cow = (key: string, x: number) => ({ key, x, y: 100, r: 4, turn: 0, trunk });
const at = (spots: unknown[], x: number, y: number, reach: number) => MapRenderer.prototype.animalAt.call({ beastSpots: spots } as never, x, y, reach);
const person = (x: number, y: number, rival?: number) => MapRenderer.prototype.tapPerson.call({ tappable: [{ hall: 'h', id: 1, x: 100, y: 100, r: 3 }], tapped: null } as never, x, y, rival);

describe('a tap on an animal', () => {
  it('takes it from farther off with a finger than with a mouse', () => {
    expect(at([cow('a', 100)], 100, 118, TAP_NEAR)).toBeNull();
    const near = at([cow('a', 100)], 100, 118, FINGER_NEAR);
    expect(near?.animal.key).toBe('a');
    expect(near?.off).toBeCloseTo(14);
    expect(at([cow('a', 100)], 100, 130, FINGER_NEAR)).toBeNull();
  });

  it('takes the nearest of several', () => {
    expect(at([cow('a', 100), cow('b', 115)], 110, 100, FINGER_NEAR)?.animal.key).toBe('b');
  });

  it('takes a person instead only when they are no farther from it', () => {
    expect(person(100, 108)).toBe(true);
    expect(person(100, 108, 2)).toBe(false);
    expect(person(100, 108, 6)).toBe(true);
  });
});
