import { describe, expect, it } from 'vitest';
import { linkArrows } from '../src/art';

const straight = (length: number, march = 0, scale = 1) => linkArrows(0, 0, length / 2, 0, length, 0, scale, march);

describe("a link's arrows", () => {
  it('fill the whole link, one after another, all pointing to its end', () => {
    const arrows = straight(200);
    expect(arrows.length).toBeGreaterThan(9);
    for (const [k, a] of arrows.entries()) {
      expect(a.ux).toBeCloseTo(1);
      expect(a.uy).toBeCloseTo(0);
      expect(a.x).toBeGreaterThan(0);
      expect(a.x).toBeLessThan(200);
      if (k) expect(a.x - arrows[k - 1].x).toBeCloseTo(16);
    }
  });

  it('follow the curve and turn with it', () => {
    const arrows = linkArrows(0, 0, 100, 20, 200, 0, 1);
    expect(arrows[1].uy).toBeGreaterThan(0);
    expect(arrows[arrows.length - 1].uy).toBeLessThan(0);
    expect(Math.max(...arrows.map((a) => a.y))).toBeCloseTo(10, 0);
  });

  it('march towards the end', () => {
    expect(straight(200, 7)[3].x - straight(200, 6)[3].x).toBeCloseTo(1);
  });

  it('are one arrow on a short link, whenever looked at, and none where there is no way', () => {
    for (const march of [0, 5, 11]) {
      const arrows = straight(20, march);
      expect(arrows).toHaveLength(1);
      expect(arrows[0].x).toBeCloseTo(10);
    }
    expect(straight(0)).toEqual([]);
  });

  it('are as many on a sharper screen', () => {
    expect(straight(400, 0, 2)).toHaveLength(straight(200).length);
  });
});
