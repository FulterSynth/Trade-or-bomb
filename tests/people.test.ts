import { describe, expect, it } from 'vitest';
import { avoidBuildings, type Box, depthIn, HALL_BOX, HOME_BOX, roomOf, SHOP_BOX } from '../src/buildings';
import { TERRITORY_R2 } from '../src/config';
import { jeepAt, planJeep } from '../src/jeep';
import { BASE_PEOPLE, BUILDING, HALL, jobCounts, population, Sim, Town, TRANSPORT, type TownData, UNEMPLOYED } from '../src/people';
import { cellAt, cellOfPoint, DOORS, doorSide, groundOf } from '../src/routes';
import { applyRoads, applyZones, COMMERCIAL, HOME, RESIDENTIAL, ROAD, ROAD_PLAN, zoneCount, type ZoneGrid } from '../src/zones';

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
function liveTown(zones: ZoneGrid | null, jobs: TownData['jobs'], founded = OLD, land: (col: number, row: number) => number = code) {
  const state = { zones, done: 0 };
  let version = 0;
  const town: Town = new Town(hall, true, land, (index, from, to) => {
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

/**
 * Checks that people only go into buildings through their doors: whenever
 * someone is well inside a building, the last place they stood out of doors
 * was by its door.
 */
function watchDoors(town: Town, zones: () => ZoneGrid | null, hallDoor: [number, number]) {
  const outside = new Map<number, [number, number]>();
  let entries = 0;
  const box = (i: number): Box | null => {
    const kind = zones()?.[i];
    return kind === HOME ? HOME_BOX : kind === COMMERCIAL ? SHOP_BOX : null;
  };
  return {
    check() {
      for (const p of town.snapshot()) {
        let door: [number, number] | null = null;
        let depth = depthIn(HALL_BOX, 0, 0, p.x, p.y);
        if (depth > 0) door = hallDoor;
        else {
          const i = cellOfPoint(p.x, p.y);
          const b = i >= 0 ? box(i) : null;
          if (b) {
            const [dc, dr] = cellAt(i);
            depth = depthIn(b, dc, dr, p.x, p.y);
            door = [dc + 0.5, dr + b.y + b.h];
          }
        }
        if (depth === 0) {
          outside.set(p.id, [p.x, p.y]);
          continue;
        }
        if (depth < 0.08) continue;
        const from = outside.get(p.id);
        if (!from) continue; // inside from the start
        entries++;
        expect(Math.hypot(from[0] - door![0], from[1] - door![1]), `came in at ${from} instead of by the door at ${door}`).toBeLessThan(0.4);
        outside.delete(p.id);
      }
    },
    get entries() {
      return entries;
    },
  };
}

describe('people', () => {
  it('are the four founders, all unemployed until given jobs', () => {
    expect(BASE_PEOPLE).toBe(4);
    expect(population()).toBe(4);
    expect(jobCounts(4, null)).toEqual([4, 0, 0, 0]);
    expect(jobCounts(4, { build: 2 })).toEqual([2, 0, 2, 0]);
    expect(jobCounts(10, { transport: 3, build: 4, work: 9 })).toEqual([0, 3, 4, 3]);
  });

  it('stay on land inside the territory, go into buildings only through their doors, and never jump', () => {
    let zones = applyZones(null, hall, { col0: 990, row0: 490, col1: 994, row1: 494 }, RESIDENTIAL, false, code);
    zones = applyZones(zones, hall, { col0: 1003, row0: 503, col1: 1006, row1: 506 }, COMMERCIAL, false, code);
    const { town, state } = liveTown(zones, { transport: 1, build: 2, work: 1 });
    const jumps = watchJumps(town);
    const doors = watchDoors(town, () => state.zones, [0.5, HALL_BOX.y + HALL_BOX.h]);
    let seen = 0;
    run(town, T0, 300, (now) => {
      jumps.check();
      doors.check();
      for (const p of town.view(now).walkers) {
        seen++;
        const col = hall.col + Math.floor(p.x);
        expect(code(col)).not.toBe(0);
        expect(Math.hypot(p.x - 0.5, p.y - 0.5)).toBeLessThan(Math.sqrt(TERRITORY_R2) + 0.8);
      }
    });
    expect(seen).toBeGreaterThan(1000);
    expect(state.done).toBe(2); // two homes for four people
    expect(doors.entries).toBeGreaterThan(5);
    expect(jumps.worst).toBeLessThan(0.25);
  });

  it('walk round buildings, down the gaps between them', () => {
    // A block of four shops, walked across from west to east.
    const room = (dc: number, dr: number) => (dc >= 2 && dc <= 3 && dr >= 2 && dr <= 3 ? roomOf(dc, dr, SHOP_BOX) : null);
    const path = avoidBuildings(
      [
        [0.5, 3.0],
        [2.5, 3.5],
        [5.5, 3.0],
      ],
      room,
    );
    expect(path[0]).toEqual([0.5, 3.0]);
    expect(path[path.length - 1]).toEqual([5.5, 3.0]);
    // No point and no stretch goes through a shop.
    for (let i = 1; i < path.length; i++) {
      for (let k = 0; k <= 50; k++) {
        const x = path[i - 1][0] + ((path[i][0] - path[i - 1][0]) * k) / 50;
        const y = path[i - 1][1] + ((path[i][1] - path[i - 1][1]) * k) / 50;
        const r = room(Math.floor(x), Math.floor(y));
        if (r) expect(x > r[0] + 0.01 && x < r[2] - 0.01 && y > r[1] + 0.01 && y < r[3] - 0.01).toBe(false);
      }
    }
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

  it('build planned road and only the homes people need, then live in them', () => {
    let zones = applyZones(null, hall, { col0: 994, row0: 504, col1: 995, row1: 505 }, RESIDENTIAL, false, code);
    const road = [];
    for (let col = 994; col <= 1004; col++) road.push({ col, row: 503 });
    zones = applyRoads(zones, hall, road, false, Infinity, code).grid;
    const planned = zoneCount(zones, ROAD_PLAN);
    expect(planned).toBe(11);
    const { town, state } = liveTown(zones, { build: 2 });
    let now = run(town, T0, 240);
    expect(zoneCount(state.zones, ROAD_PLAN)).toBe(0);
    expect(zoneCount(state.zones, ROAD)).toBe(planned);
    // Two homes house all four; the other two plots stay empty.
    expect(zoneCount(state.zones, HOME)).toBe(2);
    expect(zoneCount(state.zones, RESIDENTIAL)).toBe(2);
    expect(town.count).toBe(4);
    const people = town.snapshot();
    expect(people.every((p) => p.home !== HALL)).toBe(true);
    // Homes give nobody new, and their people go home now and then.
    let atHome = 0;
    now = run(town, now, 120, () => {
      for (const p of town.snapshot()) if (p.inside && cellOfPoint(p.x, p.y) === p.home) atHome++;
    });
    expect(town.count).toBe(4);
    expect(atHome).toBeGreaterThan(0);
  });

  it('do nothing to building sites without builders, and only the owner stores what is built', () => {
    const zones = applyRoads(null, hall, [{ col: 995, row: 503 }], false, Infinity, code).grid;
    const idle = liveTown(zones, null);
    run(idle.town, T0, 60);
    expect(idle.state.done).toBe(0);
    let calls = 0;
    const viewer = new Town(hall, false, code, () => calls++);
    viewer.sync({ zones, jobs: { build: 4 }, founded: OLD }, 0);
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
    town.sync({ zones, jobs: { transport: 2, build: 0, work: 2 }, founded: OLD }, 0);
    let onRoad = 0;
    let total = 0;
    run(town, T0, 400, (now) => {
      for (const p of town.view(now).walkers) {
        if (p.inside > 0) continue;
        total++;
        if (Math.floor(p.y) === 5) onRoad++;
      }
    });
    // One row of the whole country, yet a good share of everyone out is on it.
    expect(total).toBeGreaterThan(1000);
    expect(onRoad / total).toBeGreaterThan(0.25);
  });

  it('arrive in a jeep: four unemployed get out by the door and the driver drives on', () => {
    const ground = groundOf(hall, null, code);
    expect(ground.door.side).toBe(0);
    const plan = planJeep(ground, 7)!;
    expect(plan).not.toBeNull();
    expect(plan.exits).toHaveLength(4);
    expect(jeepAt(plan, -1)).toBeNull();
    expect(jeepAt(plan, plan.tEnd + 0.1)).toBeNull();
    const parked = jeepAt(plan, plan.tLeave - 0.1)!;
    expect(parked.seated).toEqual([true, false, false, false, false]);
    expect(jeepAt(plan, plan.tStop - 0.1)!.seated.every(Boolean)).toBe(true);
    // They get out on the south side, by the door.
    for (const e of plan.exits) expect(e.spot[1]).toBeGreaterThan(2);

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
    expect(town.snapshot().every((p) => p.job === UNEMPLOYED)).toBe(true);
  });

  it('take a new job on inside the town hall', () => {
    const { town, setJobs } = liveTown(null, null);
    let now = run(town, T0, 20);
    expect(town.snapshot().every((p) => p.job === UNEMPLOYED)).toBe(true);
    setJobs({ build: 2 });
    now = run(town, now, 0.1);
    expect(town.snapshot().filter((p) => p.want === BUILDING)).toHaveLength(2);
    const jobs = new Map(town.snapshot().map((p) => [p.id, p.job]));
    let changes = 0;
    now = run(town, now, 40, () => {
      for (const p of town.snapshot()) {
        if (jobs.get(p.id) === p.job) continue;
        // The moment someone's job changes they are in the town hall.
        expect(depthIn(HALL_BOX, 0, 0, p.x, p.y)).toBeGreaterThan(0);
        jobs.set(p.id, p.job);
        changes++;
      }
    });
    expect(changes).toBe(2);
    expect(town.snapshot().filter((p) => p.job === BUILDING)).toHaveLength(2);
    // And back again.
    setJobs({ build: 0 });
    run(town, now, 40);
    expect(town.snapshot().every((p) => p.job === UNEMPLOYED)).toBe(true);
  });

  it('skip the jeep: the founders stand by the door at once', () => {
    const town = new Town(hall, true, code);
    town.sync({ zones: null, jobs: { transport: 1, build: 0, work: 0 }, founded: T0 }, 0);
    town.advance(T0 + 500);
    town.skip(T0 + 600);
    expect(town.jeepTimes).toBeNull();
    expect(town.count).toBe(4);
    expect(town.view(T0 + 600).jeep).toBeNull();
    expect(town.snapshot().filter((p) => p.want === TRANSPORT)).toHaveLength(1);
    expect(town.snapshot().filter((p) => p.job === TRANSPORT)).toHaveLength(0);
    run(town, T0 + 600, 30);
    expect(town.snapshot().filter((p) => p.job === TRANSPORT)).toHaveLength(1);
  });

  it('turn the town hall door to the open side and bring the jeep that way, with a mountain below the hall', () => {
    // Mountains (code 4) south and south-west of the hall, flat land elsewhere.
    const hills = (col: number, row: number) => (row >= hall.row + 2 && col <= hall.col + 1 ? 4 : 1);
    expect(doorSide(hall, hills)).toBe(1); // east
    const ground = groundOf(hall, null, hills);
    expect(ground.door).toBe(DOORS[1]);
    for (const seed of [1, 2, 7, 12]) {
      const plan = planJeep(ground, seed)!;
      expect(plan).not.toBeNull();
      // It stops east of the hall, and the founders get out there.
      const stop = jeepAt(plan, (plan.tStop + plan.tLeave) / 2)!;
      expect(stop.x).toBeGreaterThan(2.5);
      for (const e of plan.exits) expect(e.spot[0]).toBeGreaterThan(1.6);
      // It never drives over the mountains.
      for (let t = 0; t < plan.tEnd; t += 0.05) {
        const at = jeepAt(plan, t);
        if (!at) continue;
        const i = cellOfPoint(at.x, at.y);
        if (i < 0) continue;
        const [dc, dr] = cellAt(i);
        if (dc * dc + dr * dr > TERRITORY_R2) continue;
        expect(hills(hall.col + dc, hall.row + dr), `jeep on a mountain at ${at.x}, ${at.y}`).toBe(1);
      }
    }
    // Mountains reaching round the south-east corner too: no room to drive past the door, so it turns off there.
    const ridge = (col: number, row: number) => (row >= hall.row + 2 && col <= hall.col + row - hall.row ? 4 : 1);
    const steep = groundOf(hall, null, ridge);
    expect(steep.door.side).toBe(1);
    for (const seed of [1, 2, 7, 12]) {
      const plan = planJeep(steep, seed)!;
      expect(plan).not.toBeNull();
      const stop = jeepAt(plan, (plan.tStop + plan.tLeave) / 2)!;
      expect(Math.hypot(stop.x - 3.5, stop.y - 0.5)).toBeLessThan(0.4);
      for (let t = 0; t < plan.tEnd; t += 0.05) {
        const at = jeepAt(plan, t);
        if (!at) continue;
        const i = cellOfPoint(at.x, at.y);
        if (i < 0) continue;
        const [dc, dr] = cellAt(i);
        if (dc * dc + dr * dr > TERRITORY_R2) continue;
        expect(ridge(hall.col + dc, hall.row + dr), `jeep on a mountain at ${at.x}, ${at.y}`).toBe(1);
      }
    }
    // Shut in on all sides but one: it backs out the way it came.
    const pass = (_col: number, row: number) => (Math.abs(row - hall.row) <= 1 ? 1 : 4);
    const narrow = planJeep(groundOf(hall, null, pass), 3)!;
    expect(narrow).not.toBeNull();
    expect(narrow.back).toBe(true);
    const parked = jeepAt(narrow, (narrow.tStop + narrow.tLeave) / 2)!;
    const leaving = jeepAt(narrow, narrow.tLeave + 1)!;
    // Backing away from the hall, still facing it.
    expect(Math.hypot(leaving.x - 0.5, leaving.y - 0.5)).toBeGreaterThan(Math.hypot(parked.x - 0.5, parked.y - 0.5));
    expect(leaving.dx * (leaving.x - parked.x) + leaving.dy * (leaving.y - parked.y)).toBeLessThan(0);
    // The founders get out, walk in and out by the east door.
    const { town } = liveTown(null, null, T0, hills);
    const doors = watchDoors(town, () => null, [HALL_BOX.x + HALL_BOX.w, 0.34]);
    run(town, T0, 120, () => doors.check());
    expect(town.count).toBe(4);
    expect(doors.entries).toBeGreaterThan(0);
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
