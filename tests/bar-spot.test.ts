import { describe, expect, it } from 'vitest';
import { barSpot } from '../src/bar-spot';

const screen = { width: 390, height: 664 };
const cell = (x: number, y: number) => ({ x, y, w: 18, h: 18 });

describe('the buttons beside a picked cell', () => {
  it('stand right of it, and left of it near the right edge', () => {
    expect(barSpot(cell(100, 300), 90, 34, screen, [])).toEqual({ x: 126, y: 292 });
    expect(barSpot(cell(340, 300), 90, 34, screen, [])).toEqual({ x: 242, y: 292 });
  });

  it('keep off the buttons that are always there', () => {
    // «Журнал» on a phone, right of the cell.
    const log = { x: 260, y: 74, w: 114, h: 44 };
    expect(barSpot(cell(212, 86), 90, 34, screen, [log])).toEqual({ x: 114, y: 78 });
    // With something on the left as well, under it.
    expect(barSpot(cell(212, 86), 90, 34, screen, [log, { x: 0, y: 60, w: 200, h: 60 }])).toEqual({ x: 176, y: 112 });
  });

  it('stay on the screen, where they cover least, for a cell out of sight', () => {
    const spot = barSpot(cell(500, -200), 90, 34, screen, [{ x: 330, y: 0, w: 60, h: 60 }]);
    expect(spot.x).toBe(292);
    expect(spot.y).toBe(8);
  });
});
