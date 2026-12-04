import { describe, expect, it } from 'vitest';
import { TERRITORY_R2 } from '../src/config';
import { jeepAt, planJeep } from '../src/jeep';
import { BASE_PEOPLE, BUILDING, HALL, jobCounts, MAX_PEOPLE, population, Sim, Town, TRANSPORT, type TownData } from '../src/people';
import { groundOf } from '../src/routes';
import { applyRoads, applyZones, COMMERCIAL, HOME, RESIDENTIAL, ROAD, ROAD_PLAN, zoneCount, type ZoneGrid, zoneIndex } from '../src/zones';

const hall = { key: '27_13', col: 1000, row: 500 };
// Flat land with a sea east of column 1008.
const code = (col: number) => (col < 1008 ? 1 : 0);
const T0 = 1_800_000_000_000;
/** A country founded long ago, so no jeep comes. */
const OLD = T0 - 3_600_000;

/** Runs a town for `seconds`, 0.1 s at a time, calling `each` after every step. */
function run(town: Town, from: number, seconds: number, each?: (now: number) => void): number {
  let now = from;
  for (let k = 0; k < seconds * 10; k++) {
    now += 100;
    town.advance(now);
    each?.(now);
  }
  return now;
}

/** A town whose finished building sites go straight into its zones, as the database would have them. */
function liveTown(zones: ZoneGrid | null, jobs: TownData['jobs'], founded = OLD) {
  const state = { zones, done: 0 };
  let version = 0;
  const town: Town = new Town(hall, true, code, (index, from, to) => {
    const next = state.zones!.slice();
    expect(next[index]).toBe(from);
    next[index] = to;
    state.zones = next;
    state.done++;
    town.sync({ zones: state.zones, jobs, founded }, version);
  });
  town.sync({ zones, jobs, founded }, version);
  return { town, state, setJobs: (j: TownData['jobs']) => town.sync({ zones: state.zones, jobs: (jobs = j), founded }, ++version) };
}

/** People's moves between steps stay within walking pace: nobody jumps. */
function watchJumps(town: Town) {
  let last = new Map<number, { x: number; y: number }>();
  let worst = 0;
  return {
    check() {
      const next = new Map<number, { x: number; y: number }>();
      for (const p of town.snapshot()) {
        const before = last.get(p.id);
        if (before) worst = Math.max(worst, Math.hypot(p.x - before.x, p.y - before.y));
        next.set(p.id, { x: p.x, y: p.y });
      }
      last = next;
    },
    get worst() {
      return worst;
    },
  };
}

describe('people', () => {
  it('number four plus two for every home, and two of them build until jobs are shared out', () => {
    expect(BASE_PEOPLE).toBe(4);
    expect(population(null)).toBe(4);
    const zones = applyZones(null, hall, { col0: 990, row0: 490, col1: 996, row1: 496 }, RESIDENTIAL, false, code);
    expect(population(zones)).toBe(4); // plots, no homes yet
    zones[zoneIndex(hall, 990, 490)] = HOME;
    zones[zoneIndex(hall, 991, 490)] = HOME;
    expect(population(zones)).toBe(8);
    zones.fill(HOME);
    expect(population(zones)).toBe(MAX_PEOPLE);
    expect(jobCounts(4, null)).toEqual([2, 0, 2, 0]);
    expect(jobCounts(10, { transport: 3, build: 4, work: 9 })).toEqual([0, 3, 4, 3]);
  });

  it('stay on land inside the territory, never in the town hall, and never jump', () => {
    let zones = applyZones(null, hall, { col0: 990, row0: 490, col1: 994, row1: 494 }, RESIDENTIAL, false, code);
    zones = applyZones(zones, hall, { col0: 1003, row0: 503, col1: 1006, row1: 506 }, COMMERCIAL, false, code);
    const { town, state } = liveTown(zones, { transport: 1, build: 2, work: 1 });
    const jumps = watchJumps(town);
    let seen = 0;
    run(town, T0, 300, (now) => {
      jumps.check();
      for (const p of town.view(now).walkers) {
        seen++;
        const col = hall.col + Math.floor(p.x);
        expect(code(col)).not.toBe(0);
        expect(Math.hypot(p.x - 0.5, p.y - 0.5)).toBeLessThan(Math.sqrt(TERRITORY_R2) + 0.8);
        // Not on the town hall (by the door, keeping to the right, they may brush its edge).
        expect(Math.abs(p.x - 0.5) < 1.35 && Math.abs(p.y - 0.5) < 1.35).toBe(false);
      }
    });
    expect(seen).toBeGreaterThan(1000);
    expect(state.done).toBeGreaterThan(0); // homes went up meanwhile
    expect(jumps.worst).toBeLessThan(0.25);
  });

  it('carry on from where they are when road is planned and jobs change under their feet', () => {
    const zones = applyZones(null, hall, { col0: 990, row0: 490, col1: 993, row1: 493 }, RESIDENTIAL, false, code);
    const { town, state, setJobs } = liveTown(zones, { transport: 2, build: 2, work: 0 });
    const jumps = watchJumps(town);
    let now = run(town, T0, 60, () => jumps.check());
    // A road across the middle, then another, then everyone changes job.
    for (const row of [497, 504]) {
      const cells = [];
      for (let col = 990; col <= 1006; col++) cells.push({ col, row });
      state.zones = applyRoads(state.zones, hall, cells, false, Infinity, code).grid;
      town.sync({ zones: state.zones, jobs: { transport: 2, build: 2, work: 0 }, founded: OLD }, 0);
      now = run(town, now, 15, () => jumps.check());
    }
    setJobs({ transport: 0, build: 0, work: 4 });
    now = run(town, now, 30, () => jumps.check());
    setJobs({ transport: 4, build: 0, work: 0 });
    run(town, now, 30, () => jumps.check());
    expect(jumps.worst).toBeLessThan(0.25);
  });

  it('build planned road and homes, and newcomers move into the homes', () => {
    let zones = applyZones(null, hall, { col0: 994, row0: 504, col1: 995, row1: 505 }, RESIDENTIAL, false, code);
    const road = [];
    for (let col = 994; col <= 1004; col++) road.push({ col, row: 503 });
    zones = applyRoads(zones, hall, road, false, Infinity, code).grid;
    const planned = zoneCount(zones, ROAD_PLAN);
    expect(planned).toBe(11);
    const { town, state } = liveTown(zones, null);
    let now = run(town, T0, 240);
    expect(zoneCount(state.zones, ROAD_PLAN)).toBe(0);
    expect(zoneCount(state.zones, ROAD)).toBe(planned);
    expect(zoneCount(state.zones, HOME)).toBe(4);
    expect(zoneCount(state.zones, RESIDENTIAL)).toBe(0);
    // The newcomers walk in and settle down.
    now = run(town, now, 60);
    expect(town.count).toBe(4 + 2 * 4);
    const homes = new Set([...town.view(now).inside.keys()].filter((k) => k !== HALL));
    expect(homes.size).toBeGreaterThan(0);
  });

  it('do nothing to building sites without builders, and only the owner stores what is built', () => {
    const zones = applyRoads(null, hall, [{ col: 995, row: 503 }], false, Infinity, code).grid;
    const idle = liveTown(zones, { transport: 0, build: 0, work: 0 });
    run(idle.town, T0, 60);
    expect(idle.state.done).toBe(0);
    let calls = 0;
    const viewer = new Town(hall, false, code, () => calls++);
    viewer.sync({ zones, jobs: null, founded: OLD }, 0);
    run(viewer, T0, 60);
    expect(calls).toBe(0);
    expect(viewer.view(T0 + 60_000).progress.size).toBeGreaterThanOrEqual(0);
  });

  it('keep to roads when they have somewhere to be', () => {
    // Homes to the west, shops to the east, a road along their south side past the town hall door.
    let zones = applyZones(null, hall, { col0: 988, row0: 502, col1: 990, row1: 504 }, RESIDENTIAL, false, code);
    zones = applyZones(zones, hall, { col0: 1004, row0: 502, col1: 1006, row1: 504 }, COMMERCIAL, false, code);
    for (let i = 0; i < zones.length; i++) if (zones[i] === RESIDENTIAL) zones[i] = HOME;
    const cells = [];
    for (let col = 988; col <= 1006; col++) cells.push({ col, row: 505 });
    zones = applyRoads(zones, hall, cells, false, Infinity, code).grid;
    for (let i = 0; i < zones.length; i++) if (zones[i] === ROAD_PLAN) zones[i] = ROAD;
    const town = new Town(hall, true, code);
    town.sync({ zones, jobs: { transport: 6, build: 0, work: 10 }, founded: OLD }, 0);
    let onRoad = 0;
    let total = 0;
    run(town, T0, 400, (now) => {
      for (const p of town.view(now).walkers) {
        total++;
        if (Math.floor(p.y) === 5) onRoad++;
      }
    });
    // One row of the whole country, yet a good share of everyone out is on it.
    expect(total).toBeGreaterThan(2000);
    expect(onRoad / total).toBeGreaterThan(0.25);
  });

  it('arrive in a jeep: four get out by the door and the driver drives on', () => {
    const ground = groundOf(hall, null, code);
    const plan = planJeep(ground, 7)!;
    expect(plan).not.toBeNull();
    expect(plan.exits).toHaveLength(4);
    expect(jeepAt(plan, -1)).toBeNull();
    expect(jeepAt(plan, plan.tEnd + 0.1)).toBeNull();
    const parked = jeepAt(plan, plan.tLeave - 0.1)!;
    expect(parked.seated).toEqual([true, false, false, false, false]);
    expect(jeepAt(plan, plan.tStop - 0.1)!.seated.every(Boolean)).toBe(true);

    const town = new Town(hall, true, code);
    town.sync({ zones: null, jobs: null, founded: T0 }, 0);
    town.advance(T0 + 100);
    expect(town.count).toBe(0); // all still in the jeep
    const times = town.jeepTimes!;
    expect(times.end).toBeGreaterThan(times.leave);
    let now = run(town, T0 + 100, (times.leave - T0) / 1000);
    expect(town.count).toBe(4);
    expect(town.view(now).jeep).not.toBeNull();
    now = run(town, now, (times.end - now) / 1000 + 1);
    expect(town.view(now).jeep).toBeNull();
    // And off to work: two builders, two unemployed.
    expect(town.snapshot().filter((p) => p.job === BUILDING)).toHaveLength(2);
  });

  it('skip the jeep: the founders stand by the door at once', () => {
    const town = new Town(hall, true, code);
    town.sync({ zones: null, jobs: { transport: 1, build: 0, work: 0 }, founded: T0 }, 0);
    town.advance(T0 + 500);
    town.skip(T0 + 600);
    expect(town.jeepTimes).toBeNull();
    expect(town.count).toBe(4);
    expect(town.view(T0 + 600).jeep).toBeNull();
    expect(town.snapshot().filter((p) => p.job === TRANSPORT)).toHaveLength(1);
  });

  it('keeps one town per hall', () => {
    const sim = new Sim(code, () => {});
    const a = sim.town(hall, true);
    expect(sim.town(hall, true)).toBe(a);
    expect(sim.town(hall, false)).not.toBe(a);
    sim.keep(new Set());
    expect(sim.town(hall, false)).not.toBe(a);
  });
});
