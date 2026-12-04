import { describe, expect, it } from 'vitest';
import { TERRITORY_R2 } from '../src/config';
import { BASE_PEOPLE, People } from '../src/people';
import { applyZones, COMMERCIAL, RESIDENTIAL } from '../src/zones';

const hall = { key: '27_13', col: 1000, row: 500 };
// Land with a sea to the east of column 1008.
const walkable = (col: number) => col < 1008;
const code = (col: number) => (walkable(col) ? 1 : 0);

/** The cells either side of a point on the streets: it lies on a line between cells. */
function besideLand(x: number, y: number): boolean {
  const cols = [Math.floor(x - 0.2), Math.floor(x + 0.2)];
  const rows = [Math.floor(y - 0.2), Math.floor(y + 0.2)];
  return cols.some((c) => rows.some(() => walkable(c)));
}

describe('people', () => {
  it('are where the clock says, for everyone', () => {
    const t = 1_800_000_000_000;
    const a = new People().walkers(hall, null, walkable, t);
    const b = new People().walkers(hall, null, walkable, t);
    expect(a).toEqual(b);
    expect(a.length).toBeLessThanOrEqual(BASE_PEOPLE);
  });

  it('walk along streets by land, inside the territory, never through the town hall', () => {
    let zones = applyZones(null, hall, { col0: 990, row0: 490, col1: 996, row1: 496 }, RESIDENTIAL, false, code);
    zones = applyZones(zones, hall, { col0: 1003, row0: 503, col1: 1006, row1: 506 }, COMMERCIAL, false, code);
    const people = new People();
    let seen = 0;
    for (let t = 0; t < 600_000; t += 700) {
      for (const p of people.walkers(hall, zones, walkable, t)) {
        seen++;
        // On a street: a whole number of cells along one of the axes (give or take the lane offset).
        const onLine = Math.abs(p.x - Math.round(p.x)) < 0.1 || Math.abs(p.y - Math.round(p.y)) < 0.1;
        expect(onLine).toBe(true);
        expect(besideLand(p.x, p.y)).toBe(true);
        const dx = p.x - (hall.col + 0.5);
        const dy = p.y - (hall.row + 0.5);
        expect(dx * dx + dy * dy).toBeLessThan(TERRITORY_R2 + 40);
        // Not inside the 3 × 3 hall (its edges are streets).
        const inside = p.x > hall.col - 1 + 0.15 && p.x < hall.col + 2 - 0.15 && p.y > hall.row - 1 + 0.15 && p.y < hall.row + 2 - 0.15;
        expect(inside).toBe(false);
      }
    }
    expect(seen).toBeGreaterThan(1000);
  });

  it('grow in number with homes', () => {
    const zones = applyZones(null, hall, { col0: 990, row0: 490, col1: 996, row1: 496 }, RESIDENTIAL, false, code);
    const people = new People();
    let most = 0;
    for (let t = 0; t < 120_000; t += 1000) most = Math.max(most, people.walkers(hall, zones, walkable, t).length);
    expect(most).toBeGreaterThan(BASE_PEOPLE * 2);
  });
});
