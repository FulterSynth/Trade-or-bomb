import { describe, expect, it } from 'vitest';
import { Pace } from '../src/pace';

/** Which refreshes of a screen are drawn on, once it is known how quick it is. */
function drawnAt(hertz: number, jitter = 0): number[] {
  const pace = new Pace();
  const out: number[] = [];
  for (let k = 0; k < 600; k++) {
    pace.tick(1000 + (k * 1000) / hertz + (k % 2 ? jitter : 0));
    if (pace.skips()) continue;
    pace.drawn();
    if (k >= 300) out.push(k);
  }
  return out;
}
const steps = (at: number[]) => [...new Set(at.slice(1).map((k, i) => k - at[i]))];

describe('the pace people walk at on the screen', () => {
  it('is even on any screen, some sixty times a second or more', () => {
    for (const [hertz, every] of [[50, 1], [60, 1], [75, 1], [90, 1], [100, 1], [120, 2], [144, 2], [165, 2], [240, 4]]) {
      expect([hertz, steps(drawnAt(hertz))]).toEqual([hertz, [every]]);
      expect([hertz, steps(drawnAt(hertz, 0.15))]).toEqual([hertz, [every]]);
    }
  });
});
