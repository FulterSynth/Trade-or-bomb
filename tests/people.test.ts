import { describe, expect, it } from 'vitest';
import { TERRITORY_R2 } from '../src/config';
import { BASE_PEOPLE, jobCounts, People, population, TRANSPORT } from '../src/people';
import { applyRoads, applyZones, COMMERCIAL, RESIDENTIAL } from '../src/zones';

const hall = { key: '27_13', col: 1000, row: 500 };
// Land with a sea to the east of column 1008.
const ground = (col: number) => (col < 1008 ? 1 : 0);

/** Whether a point stands on a cell people can be on. */
const onLand = (x: number) => ground(Math.floor(x)) !== 0;
const inHall = (x: number, y: number) => x > hall.col - 1 + 0.05 && x < hall.col + 2 - 0.05 && y > hall.row - 1 + 0.05 && y < hall.row + 2 - 0.05;

describe('people', () => {
  it('start four to a country and are where the clock says, for everyone', () => {
    expect(BASE_PEOPLE).toBe(4);
    const t = 1_800_000_000_000;
    const a = new People().walkers(hall, null, ground, t);
    const b = new People().walkers(hall, null, ground, t);
    expect(a).toEqual(b);
    expect(a.length).toBeLessThanOrEqual(4);
  });

  it('walk on land inside the territory, never through the town hall', () => {
    let zones = applyZones(null, hall, { col0: 990, row0: 490, col1: 996, row1: 496 }, RESIDENTIAL, false, ground);
    zones = applyZones(zones, hall, { col0: 1003, row0: 503, col1: 1006, row1: 506 }, COMMERCIAL, false, ground);
    const people = new People();
    let seen = 0;
    for (let t = 0; t < 600_000; t += 700) {
      for (const p of people.walkers(hall, zones, ground, t)) {
        seen++;
        expect(onLand(p.x)).toBe(true);
        const dx = p.x - (hall.col + 0.5);
        const dy = p.y - (hall.row + 0.5);
        expect(dx * dx + dy * dy).toBeLessThan(TERRITORY_R2 + 40);
        expect(inHall(p.x, p.y)).toBe(false);
      }
    }
    expect(seen).toBeGreaterThan(1000);
  });

  it('go off the grid lines, not only along them', () => {
    const zones = applyZones(null, hall, { col0: 990, row0: 490, col1: 996, row1: 496 }, RESIDENTIAL, false, ground);
    const people = new People();
    let diagonal = 0;
    for (let t = 0; t < 300_000; t += 900) {
      for (const p of people.walkers(hall, zones, ground, t)) {
        const fx = p.x - Math.floor(p.x);
        const fy = p.y - Math.floor(p.y);
        if (Math.abs(fx - 0.5) > 0.2 && Math.abs(fy - 0.5) > 0.2) diagonal++;
      }
    }
    expect(diagonal).toBeGreaterThan(50);
  });

  it('prefer roads', () => {
    // Homes to the west, shops to the east, a road between them along row 505.
    let zones = applyZones(null, hall, { col0: 988, row0: 494, col1: 991, row1: 497 }, RESIDENTIAL, false, ground);
    zones = applyZones(zones, hall, { col0: 1004, row0: 494, col1: 1006, row1: 497 }, COMMERCIAL, false, ground);
    const road = [];
    for (let c = 988; c <= 1006; c++) road.push({ col: c, row: 499 });
    zones = applyRoads(zones, hall, road, false, Infinity, ground).grid;
    const people = new People();
    let onRoad = 0;
    let total = 0;
    for (let t = 0; t < 600_000; t += 500) {
      for (const p of people.walkers(hall, zones, ground, t, 0, { transport: 4, build: 0, work: 10 })) {
        total++;
        if (Math.floor(p.y) === 499) onRoad++;
      }
    }
    // One row of the whole territory, yet a good share of everyone out is on it.
    expect(onRoad / total).toBeGreaterThan(0.2);
  });

  it('grow in number with homes and take the jobs they are given', () => {
    const zones = applyZones(null, hall, { col0: 990, row0: 490, col1: 996, row1: 496 }, RESIDENTIAL, false, ground);
    expect(population(null)).toBe(4);
    expect(population(zones)).toBe(60);
    expect(jobCounts(10, { transport: 3, build: 4, work: 9 })).toEqual([0, 3, 4, 3]);
    expect(jobCounts(10, null)).toEqual([10, 0, 0, 0]);
    const people = new People();
    let most = 0;
    const jobs = new Set<number>();
    for (let t = 0; t < 120_000; t += 1000) {
      const out = people.walkers(hall, zones, ground, t, 0, { transport: 5, build: 0, work: 5 });
      most = Math.max(most, out.length);
      for (const w of out) jobs.add(w.job);
    }
    expect(most).toBeGreaterThan(BASE_PEOPLE * 4);
    expect(jobs.has(TRANSPORT)).toBe(true);
  });
});
