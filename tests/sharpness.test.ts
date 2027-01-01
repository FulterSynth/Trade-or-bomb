import { describe, expect, it } from 'vitest';
import { Sharpness } from '../src/sharpness';

/** Moves the map for `frames` frames, each as long as `ms` says for the share of pixels drawn; how often the sharpness changed. */
function move(s: Sharpness, frames: number, ms: (share: number) => number): number {
  let changes = 0;
  for (let k = 0; k < frames; k++) if (s.frame(ms(s.share), () => true)) changes++;
  return changes;
}

describe('how sharp the map is drawn', () => {
  it('goes down where that makes frames quicker, and stays there', () => {
    const s = new Sharpness();
    move(s, 250, (share) => Math.max(16.7, 45 * share * share));
    expect(s.share).toBe(0.65);
  });

  it('stays full on a screen that gives thirty frames a second whatever is drawn', () => {
    const s = new Sharpness();
    move(s, 200, () => 33.3);
    expect(s.share).toBe(1);
    expect(move(s, 5000, () => 33.3)).toBe(0);
  });

  it('goes down again when such a screen turns quick and drawing is what is slow', () => {
    const s = new Sharpness();
    move(s, 200, () => 33.3);
    move(s, 30, () => 16.7);
    move(s, 60, (share) => 40 * share);
    expect(s.share).toBeLessThan(1);
  });

  it('goes back up after a long smooth stretch', () => {
    const s = new Sharpness();
    move(s, 30, () => 40);
    expect(s.share).toBe(0.8);
    move(s, 301, () => 16.7);
    expect(s.share).toBe(1);
  });
});
