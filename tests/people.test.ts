import { describe, expect, it } from 'vitest';
import { avoidBuildings, type Box, boxOf, depthIn, HALL_BOX, roomOf, SHOP_BOX, doorwayOf } from '../src/buildings';
import { TERRITORY_R2 } from '../src/config';
import { households, planHomes, random } from '../src/homes';
import { jeepAt, planJeep } from '../src/jeep';
import {
  BASE_PEOPLE,
  BUILD_CELL,
  BUILD_ROAD,
  BUILDING,
  CHOP_TREE,
  HALL,
  jobCounts,
  PERSON_RADIUS,
  population,
  Sim,
  TILL_FIELD,
  Town,
  TRANSPORT,
  type TownData,
  UNEMPLOYED,
  WORKERS,
} from '../src/people';
import { CLEARING } from '../src/trees';
import { ANY_STONE, type Items, LOG, noItems, setThings, STONE, WOOD } from '../src/items';
import { materialsOf } from '../src/sites';
import { cellAt, cellIndex, cellOfPoint, DOORS, doorSide, groundOf } from '../src/routes';
import {
  applyFarm,
  applyFields,
  applyRoads,
  applySawmill,
  applyZones,
  COMMERCIAL,
  farmWorked,
  FIELD,
  FIELD_TILLED,
  fieldsOf,
  footprint,
  homeRoom,
  isHome,
  layoutOf,
  RESIDENTIAL,
  ROAD,
  ROAD_PLAN,
  SAWMILL,
  sawReach,
  ZONE_CELLS,
  zoneCount,
  type ZoneGrid,
  zoneIndex,
} from '../src/zones';
import { NO_STORES } from '../src/stores';
import { fitGrid, sawTies } from './fit';

/** People homes have room for. */
const homeRoomOf = (zones: ZoneGrid | null) => layoutOf(zones).buildings.reduce((n, b) => n + (b.kind === 'home' ? homeRoom(b) : 0), 0);
/** Cells taken by homes. */
const homeCells = (zones: ZoneGrid | null) => (zones ? zones.filter((k) => isHome(k)).length : 0);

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

/** Things lying about to build with: per entry a kind, how many, and the cell (relative to the hall) they lie on. */
function lying(...piles: [number, number, number, number][]): Items {
  const items = noItems();
  for (const [kind, n, dc, dr] of piles) setThings(items, cellIndex(dc, dr), kind, n);
  return items;
}

/** Logs and stone enough for a few buildings, lying west of the town hall. */
const SUPPLIES = lying([LOG, 9, -4, 1], [LOG, 9, -4, 2], [STONE, 9, -4, 3]);

/** The things a building takes, already lying on its cells (as its builders would have brought them). */
function onSite(kind: 'home' | 'farm' | 'sawmill', anchor: number, w: number, h: number, items = noItems()): Items {
  materialsOf(kind, w, h).forEach((thing, k) => {
    // Logs of any wood: oak ones here; stone of any rock: ordinary stone here.
    if (thing) setThings(items, footprint(anchor, w, h)![k], thing === WOOD ? LOG : thing === ANY_STONE ? STONE : thing, 1);
  });
  return items;
}

/** A town whose finished building sites go straight into its zones, as the database would have them. */
function liveTown(
  zones: ZoneGrid | null,
  jobs: TownData['jobs'],
  founded = OLD,
  land: (col: number, row: number) => number = code,
  items: Items | null = SUPPLIES,
) {
  const state = { zones, done: 0, staff: null as Map<number, number> | null };
  let version = 0;
  // Its working buildings with work places built in them (see fit.ts), and the workers wanted there.
  const data = (): TownData => ({ zones: state.zones, jobs, founded, items, staff: state.staff, stores: state.zones ? NO_STORES : null });
  const town: Town = new Town(hall, true, land, (changes) => {
    const next = state.zones!.slice();
    for (const { index, from, to } of changes) {
      expect(next[index]).toBe(from);
      next[index] = to;
    }
    state.zones = next;
    state.done++;
    town.sync(data(), version);
  });
  town.sync(data(), version);
  return {
    town,
    state,
    setJobs: (j: TownData['jobs']) => {
      jobs = j;
      town.sync(data(), ++version);
    },
    resync: () => town.sync(data(), ++version),
  };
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
  const building = (i: number) => {
    const layout = layoutOf(zones());
    const k = layout.at[i];
    const b = k >= 0 ? layout.buildings[k] : null;
    return b && !b.planned ? b : null;
  };
  return {
    check() {
      for (const p of town.snapshot()) {
        let door: [number, number] | null = null;
        let depth = depthIn(HALL_BOX, 0, 0, p.x, p.y);
        if (depth > 0) door = hallDoor;
        else {
          const i = cellOfPoint(p.x, p.y);
          const b = i >= 0 ? building(i) : null;
          if (b) {
            const box: Box = boxOf(b);
            depth = depthIn(box, b.dc, b.dr, p.x, p.y);
            door = doorwayOf(b);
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
    // Homes for all four: a cell each.
    expect(homeRoomOf(state.zones)).toBe(4);
    expect(homeCells(state.zones)).toBe(4);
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
      state.zones = applyRoads(state.zones, hall, cells, false, code).grid;
      town.sync({ zones: state.zones, jobs: { transport: 2, build: 2, work: 0 }, founded: OLD }, 0);
      now = run(town, now, 15, () => jumps.check());
    }
    setJobs({ transport: 0, build: 0, work: 4 });
    now = run(town, now, 30, () => jumps.check());
    setJobs({ transport: 4, build: 0, work: 0 });
    run(town, now, 30, () => jumps.check());
    expect(jumps.worst).toBeLessThan(0.25);
  });

  it('lay planned road and build only the homes people need, then live in them', () => {
    let zones = applyZones(null, hall, { col0: 994, row0: 504, col1: 995, row1: 505 }, RESIDENTIAL, false, code);
    const road = [];
    for (let col = 994; col <= 1004; col++) road.push({ col, row: 503 });
    zones = applyRoads(zones, hall, road, false, code).grid;
    const planned = zoneCount(zones, ROAD_PLAN);
    expect(planned).toBe(11);
    const { town, state } = liveTown(zones, { build: 2 });
    let now = run(town, T0, 420);
    expect(zoneCount(state.zones, ROAD_PLAN)).toBe(0);
    expect(zoneCount(state.zones, ROAD)).toBe(planned);
    // Homes with room for all four take the four plots: a cell a person.
    expect(homeRoomOf(state.zones)).toBe(4);
    expect(zoneCount(state.zones, RESIDENTIAL)).toBe(0);
    expect(town.count).toBe(4);
    const people = town.snapshot();
    expect(people.every((p) => p.home !== HALL)).toBe(true);
    // Homes give nobody new, and their people go home now and then.
    let atHome = 0;
    now = run(town, now, 120, () => {
      const layout = layoutOf(state.zones);
      for (const p of town.snapshot()) {
        const k = layout.at[cellOfPoint(p.x, p.y)];
        if (p.inside && k >= 0 && layout.buildings[k].anchor === p.home) atHome++;
      }
    });
    expect(town.count).toBe(4);
    expect(atHome).toBeGreaterThan(0);
  });

  it('are out at their work at once when the page opens on a country founded a while ago', () => {
    const { town } = liveTown(null, { build: 2, transport: 1 });
    run(town, T0, 0.3);
    const people = town.snapshot();
    expect(people.length).toBe(4);
    expect(people.filter((p) => p.inside).length).toBeLessThan(2);
  });

  it('carry on from exactly where they were when the page opens again', () => {
    const jobs = { build: 1, transport: 1 };
    const { town } = liveTown(null, jobs);
    const now = run(town, T0, 40);
    const saved = town.state()!;
    expect(saved.people.length).toBe(4);
    const outdoors = saved.people.filter((q) => q[7] === -2);
    expect(outdoors.length).toBeGreaterThan(0);
    // The page opens again at once: nobody shows until the country's data is in, then everyone is back as they were (a fifth of a second on).
    const again = new Town(hall, true, code, () => {}, undefined, { saved: () => saved });
    again.sync({ zones: null, jobs, founded: OLD, clock: saved.at - 20_000, items: null, ready: false }, 0);
    again.advance(now);
    again.advance(now + 100);
    expect(again.count).toBe(0);
    again.sync({ zones: null, jobs, founded: OLD, clock: saved.at - 20_000, items: null, ready: true }, 0);
    again.advance(now + 200);
    const back = again.snapshot();
    expect(back.length).toBe(4);
    for (const p of back) {
      const [x, y, , , job, want, load, place] = saved.people[p.id];
      expect(p.job).toBe(job);
      expect(p.want).toBe(want);
      expect(p.load).toBe(load);
      if (place === -2) expect(Math.hypot(p.x - x, p.y - y)).toBeLessThan(0.25);
    }
    // A page kept from before the country was worked on elsewhere is not taken up: they come out to their work instead.
    const elsewhere = new Town(hall, true, code, () => {}, undefined, { saved: () => saved });
    elsewhere.sync({ zones: null, jobs, founded: OLD, clock: saved.at + 60_000, items: null }, 0);
    run(elsewhere, now, 0.5);
    expect(elsewhere.count).toBe(4);
    const moved = elsewhere.snapshot().filter((p) => {
      const [x, y] = saved.people[p.id];
      return Math.hypot(p.x - x, p.y - y) > 0.1;
    });
    expect(moved.length).toBeGreaterThan(0);
  });

  it('do nothing to building sites without builders, and only the owner stores what is built', () => {
    const zones = applyZones(null, hall, { col0: 995, row0: 503, col1: 996, row1: 504 }, RESIDENTIAL, false, code);
    const idle = liveTown(zones, null);
    run(idle.town, T0, 60);
    expect(idle.state.done).toBe(0);
    let calls = 0;
    // Someone else's country: with the logs still in the warehouse there (as its owner stored them) its builders build nothing yet.
    const viewer = new Town(hall, false, code, () => calls++);
    viewer.sync({ zones, jobs: { build: 4 }, founded: OLD, items: SUPPLIES }, 0);
    run(viewer, T0, 120);
    expect(calls).toBe(0);
    expect(viewer.view(T0 + 120_000).homeSites.some((s) => s.progress > 0)).toBe(false);
    // Once the owner's builders have brought them, they build too, but only the owner stores what is built.
    const watching = new Town(hall, false, code, () => calls++);
    watching.sync({ zones, jobs: { build: 4 }, founded: OLD, items: onSite('home', zoneIndex(hall, 995, 503), 2, 2, SUPPLIES.slice()) }, 0);
    run(watching, T0, 120);
    expect(calls).toBe(0);
    expect(watching.view(T0 + 120_000).homeSites.some((s) => s.progress > 0)).toBe(true);
  });

  it('lay planned road only as builders, a cell a minute, its progress showing as it goes', () => {
    const road = [];
    for (let col = 995; col <= 1003; col++) road.push({ col, row: 504 });
    const zones = applyRoads(null, hall, road, false, code).grid;
    // Walking it does not make it road: with nobody given a job it stays a plan.
    const idle = liveTown(zones, null);
    run(idle.town, T0, 200);
    expect(zoneCount(idle.state.zones, ROAD_PLAN)).toBe(road.length);
    // One builder lays it a cell at a time, a minute each, and the cell being laid shows how far along it is.
    const { town, state } = liveTown(zones, { build: 1 });
    const seen = new Map<number, number>();
    let now = run(town, T0, 100, (t) => {
      for (const [i, share] of town.view(t).progress) if (zones[i] === ROAD_PLAN) seen.set(i, Math.max(seen.get(i) ?? 0, share));
    });
    expect(seen.size).toBeGreaterThan(0);
    expect(zoneCount(state.zones, ROAD)).toBe(1);
    now = run(town, now, (road.length - 1) * BUILD_ROAD + 40);
    expect(zoneCount(state.zones, ROAD)).toBe(road.length);
    expect(zoneCount(state.zones, ROAD_PLAN)).toBe(0);
    void now;
  });

  it('keep to roads when they have somewhere to be', () => {
    // Homes to the west, shops to the east, a road along their south side past the town hall door.
    let zones = applyZones(null, hall, { col0: 988, row0: 502, col1: 990, row1: 504 }, RESIDENTIAL, false, code);
    zones = applyZones(zones, hall, { col0: 1004, row0: 502, col1: 1006, row1: 504 }, COMMERCIAL, false, code);
    for (let i = 0; i < zones.length; i++) if (zones[i] === RESIDENTIAL) zones[i] = 5; // 1 × 1 homes
    const cells = [];
    for (let col = 988; col <= 1006; col++) cells.push({ col, row: 505 });
    zones = applyRoads(zones, hall, cells, false, code).grid;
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

  it('plan homes for households of one, two and four: a cell a person, every shape, nearest the town hall', () => {
    const free = new Uint8Array(ZONE_CELLS);
    for (let dr = 2; dr <= 4; dr++) for (let dc = 3; dc <= 6; dc++) free[cellIndex(dc, dr)] = 1;
    const shapes = new Set<string>();
    for (let seed = 0; seed < 60; seed++) {
      const plans = planHomes(free, 4, seed);
      const used = new Set<number>();
      let room = 0;
      for (const p of plans) {
        for (const i of footprint(p.anchor, p.w, p.h)!) {
          expect(free[i]).toBe(1);
          expect(used.has(i)).toBe(false);
          used.add(i);
        }
        expect([1, 2, 4]).toContain(p.w * p.h);
        room += p.w * p.h;
        shapes.add(`${p.w}x${p.h}`);
      }
      expect(room).toBe(4);
      // The plots nearest the hall go first: nothing on the far column while the near one has room.
      expect([...used].some((i) => i % 33 === 16 + 6) && [...used].filter((i) => i % 33 === 16 + 3).length < 3).toBe(false);
    }
    expect(shapes).toEqual(new Set(['1x1', '2x1', '1x2', '2x2']));
    expect(planHomes(free, 4, 7)).toEqual(planHomes(free, 4, 7));
    // A strip one cell wide has no room for a 2 × 2 home or one standing up: households split up to fit.
    const strip = new Uint8Array(ZONE_CELLS);
    for (let dc = 3; dc <= 8; dc++) strip[cellIndex(dc, 4)] = 1;
    for (let seed = 0; seed < 20; seed++) {
      const plans = planHomes(strip, 4, seed);
      expect(plans.reduce((n, p) => n + p.w * p.h, 0)).toBe(4);
      expect(plans.every((p) => p.h === 1)).toBe(true);
    }
    // Room for two only: as many as fit.
    const two = new Uint8Array(ZONE_CELLS);
    two[cellIndex(3, 3)] = 1;
    two[cellIndex(9, 9)] = 1;
    expect(planHomes(two, 4, 1).reduce((n, p) => n + p.w * p.h, 0)).toBe(2);
    for (let seed = 0; seed < 20; seed++) expect(households(4, random(seed)).reduce((a, b) => a + b, 0)).toBe(4);
  });

  it('build at 15 seconds a cell of one builder’s work', () => {
    expect(BUILD_CELL).toBe(15);
    // Builder-seconds of work until each thing is done.
    const workFor = (zones: ZoneGrid, builders: number, seconds: number, items: Items) => {
      const { town, state } = liveTown(zones, { build: builders }, OLD, code, items);
      let work = 0;
      let done = -1;
      run(town, T0, seconds, () => {
        if (done >= 0) return;
        work += town.snapshot().filter((p) => p.work && p.job === BUILDING).length * 0.1;
        if (state.done) done = work;
      });
      return done;
    };
    // Two plots side by side: the four founders get one home of 2 × 1 there (the rest split up and find no room).
    // The logs it takes lie there already, so the time is all building.
    const pair = applyZones(null, hall, { col0: 1004, row0: 503, col1: 1005, row1: 503 }, RESIDENTIAL, false, code);
    expect(workFor(pair, 1, 90, onSite('home', zoneIndex(hall, 1004, 503), 2, 1))).toBeCloseTo(30, 0);
    // A farm, 2 × 3 cells, with two builders on it at once.
    const farm = applyFarm(null, hall, 1003, 503, false, code)!;
    expect(workFor(farm, 2, 150, onSite('farm', zoneIndex(hall, 1003, 503), 2, 3))).toBeCloseTo(90, 0);
  });

  it('build a farm, then its worker tills and sows the fields marked by it', () => {
    const anchor = zoneIndex(hall, 1002, 502);
    // Of any size, so that its threshing floors are built in it once it stands (see fit.ts).
    const zones = fitGrid(applyFarm(null, hall, 1002, 502, false, code)!);
    const jobs = { transport: 0, build: 2, work: 1 };
    const { town, state, resync } = liveTown(zones, jobs);
    let now = run(town, T0, 150);
    expect(layoutOf(state.zones).buildings[0]).toMatchObject({ kind: 'farm', planned: false, worked: false });
    expect(town.snapshot().every((p) => p.farm === -1)).toBe(true);
    // Six cells of field east of it, and the worker put on it.
    const next = applyFields(state.zones!, hall, { col0: 1004, row0: 502, col1: 1006, row1: 503 }, anchor, false, code);
    expect(fieldsOf(next, anchor)).toHaveLength(6);
    state.zones = next;
    state.staff = new Map([[anchor, 1]]);
    resync();
    now = run(town, now, 40);
    const hands = town.snapshot().filter((p) => p.farm === anchor);
    expect(hands).toHaveLength(1);
    expect(hands[0].job).toBe(WORKERS);
    // Nobody but the farm's worker works on the fields.
    const layout = layoutOf(next);
    let tilling = 0;
    run(town, now, 6 * TILL_FIELD + 80, () => {
      for (const p of town.snapshot()) {
        const i = cellOfPoint(p.x, p.y);
        if (!p.work || i < 0 || (next[i] !== FIELD && next[i] !== FIELD_TILLED) || layout.at[i] >= 0) continue;
        expect(p.farm).toBe(anchor);
        tilling++;
      }
    });
    expect(tilling).toBeGreaterThan(TILL_FIELD * 10);
    expect(zoneCount(state.zones, FIELD)).toBe(0);
    expect(zoneCount(state.zones, FIELD_TILLED)).toBe(6);
  });

  it('step out of each other’s way', () => {
    const town = new Town(hall, true, code);
    town.sync({ zones: null, jobs: null, founded: OLD }, 0);
    town.advance(T0);
    // All four put on the same spot out of doors, standing about.
    const people = (town as unknown as { people: { x: number; y: number; doing: unknown; alpha: number }[] }).people;
    for (const p of people) {
      p.x = 4.5;
      p.y = 4.5;
      p.doing = { kind: 'idle', until: 1e9 };
    }
    let now = run(town, T0, 3);
    const drawn = town.drawn();
    for (let i = 0; i < drawn.length; i++) {
      for (let j = i + 1; j < drawn.length; j++) {
        expect(Math.hypot(drawn[i][0] - drawn[j][0], drawn[i][1] - drawn[j][1])).toBeGreaterThan(2 * PERSON_RADIUS);
      }
    }
    // Their own places stay where they were; only where they are drawn moves aside, and not far.
    for (const p of town.snapshot()) expect([p.x, p.y]).toEqual([4.5, 4.5]);
    for (const [x, y] of drawn) expect(Math.hypot(x - 4.5, y - 4.5)).toBeLessThan(0.37);
    // Walking about, people out of doors hardly ever overlap.
    for (const p of people) p.doing = { kind: 'idle', until: 0 };
    let close = 0;
    let pairs = 0;
    now = run(town, now, 300, () => {
      const at = town.drawn();
      const inside = town.snapshot().map((p) => p.inside);
      for (let i = 0; i < at.length; i++) {
        for (let j = i + 1; j < at.length; j++) {
          if (inside[i] || inside[j]) continue;
          pairs++;
          if (Math.hypot(at[i][0] - at[j][0], at[i][1] - at[j][1]) < 1.4 * PERSON_RADIUS) close++;
        }
      }
    });
    expect(pairs).toBeGreaterThan(1000);
    expect(close / pairs).toBeLessThan(0.002);
  });

  it('drive the jeep like a car: at a steady speed, braking to the stop, turning smoothly', () => {
    for (const seed of [1, 7, 12]) {
      const plan = planJeep(groundOf(hall, null, code), seed)!;
      const dt = 0.05;
      let prev = jeepAt(plan, 0)!;
      let prevSpeed = -1;
      let worstTurn = 0;
      let worstChange = 0;
      for (let t = dt; t < plan.tEnd - dt; t += dt) {
        const v = jeepAt(plan, t)!;
        worstTurn = Math.max(worstTurn, Math.acos(Math.min(1, prev.dx * v.dx + prev.dy * v.dy)));
        const speed = Math.hypot(v.x - prev.x, v.y - prev.y) / dt;
        if (prevSpeed >= 0) worstChange = Math.max(worstChange, Math.abs(speed - prevSpeed));
        prevSpeed = speed;
        prev = v;
      }
      // No sudden turns or jolts.
      expect(worstTurn).toBeLessThan(0.3);
      expect(worstChange).toBeLessThan(0.4);
      // Well before the stop it still cruises; just before it, it has nearly stopped.
      const a = jeepAt(plan, plan.tStop * 0.3)!;
      const b = jeepAt(plan, plan.tStop * 0.3 + dt)!;
      expect(Math.hypot(b.x - a.x, b.y - a.y) / dt).toBeGreaterThan(3);
      const c = jeepAt(plan, plan.tStop - 0.1)!;
      const d = jeepAt(plan, plan.tStop - 0.05)!;
      expect(Math.hypot(d.x - c.x, d.y - c.y) / 0.05).toBeLessThan(0.4);
    }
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

/** People by their inside: for tests that move them about by hand. */
type Inner = {
  people: { id: number; x: number; y: number; cx: number; cy: number; ox: number; oy: number; side: number; speed: number; doing: unknown; alpha: number; dx: number; dy: number }[];
  walk: (path: [number, number][], goal: number, end: [number, number], then: unknown) => unknown;
};

/** A town of four founders standing about far apart, idle for ever, for moving them by hand. */
function quietTown(): { town: Town; inner: Inner; now: number } {
  const town = new Town(hall, true, code);
  town.sync({ zones: null, jobs: null, founded: OLD }, 0);
  town.advance(T0);
  const inner = town as unknown as Inner;
  inner.people.forEach((p, k) => {
    p.x = -10 + k * 0.5;
    p.y = -10.5;
    p.doing = { kind: 'idle', until: 1e9 };
  });
  return { town, inner, now: T0 };
}

/** Sends person `id` along a line of points out of doors, to stand there for a long while at its end. */
function sendAlong(inner: Inner, id: number, path: [number, number][]): void {
  const p = inner.people[id];
  [p.x, p.y] = path[0];
  p.cx = p.cy = p.ox = p.oy = p.side = 0;
  p.speed = 1;
  const end = path[path.length - 1];
  p.doing = inner.walk(path, cellOfPoint(end[0], end[1]), end, { kind: 'idle', stay: 1e6 });
}

/** Puts person `id` standing still at a point. */
function standAt(inner: Inner, id: number, x: number, y: number): void {
  const p = inner.people[id];
  p.x = x;
  p.y = y;
  p.cx = p.cy = p.ox = p.oy = p.side = 0;
  p.speed = 0;
  p.doing = { kind: 'idle', until: 1e9 };
}

/** The least distance between two people as drawn, over a run. */
function closest(town: Town, a: number, b: number, from: number, seconds: number): { least: number; now: number } {
  let least = Infinity;
  const now = run(town, from, seconds, () => {
    const at = town.drawn();
    least = Math.min(least, Math.hypot(at[a][0] - at[b][0], at[a][1] - at[b][1]));
  });
  return { least, now };
}

describe('people finding their way', () => {
  it('coming head on, both keep right and pass without bumping', () => {
    const { town, inner, now } = quietTown();
    sendAlong(inner, 0, [[-4.5, 6.5], [4.5, 6.5]]);
    sendAlong(inner, 1, [[4.5, 6.5], [-4.5, 6.5]]);
    const { least } = closest(town, 0, 1, now, 12);
    expect(least).toBeGreaterThan(2 * PERSON_RADIUS);
    const [a, b] = town.snapshot();
    expect(Math.hypot(a.x - 4.5, a.y - 6.5)).toBeLessThan(0.05);
    expect(Math.hypot(b.x + 4.5, b.y - 6.5)).toBeLessThan(0.05);
  });

  it('go round someone standing in the way, early, and get there', () => {
    const { town, inner, now } = quietTown();
    standAt(inner, 1, 0.5, 6.5);
    sendAlong(inner, 0, [[-4.5, 6.5], [5.5, 6.5]]);
    let leastAhead = Infinity;
    const end = run(town, now, 14, () => {
      const at = town.drawn();
      const d = Math.hypot(at[0][0] - at[1][0], at[0][1] - at[1][1]);
      leastAhead = Math.min(leastAhead, d);
    });
    expect(leastAhead).toBeGreaterThan(2 * PERSON_RADIUS);
    // The one standing hardly had to move.
    const [x, y] = town.drawn()[1];
    expect(Math.hypot(x - 0.5, y - 6.5)).toBeLessThan(0.1);
    expect(Math.hypot(town.snapshot()[0].x - 5.5, town.snapshot()[0].y - 6.5)).toBeLessThan(0.05);
    expect(end).toBeGreaterThan(now);
  });

  it('at a crossing, the one with the other on their right lets them go first', () => {
    const { town, inner, now } = quietTown();
    // 0 walks east, 1 walks south: 1 comes from 0's left, so 0 has the right of way... and 1 has 0 on its right.
    sendAlong(inner, 0, [[-4.5, 6.5], [5.5, 6.5]]);
    sendAlong(inner, 1, [[0.5, 1.5], [0.5, 11.5]]);
    const { least } = closest(town, 0, 1, now, 16);
    expect(least).toBeGreaterThan(2 * PERSON_RADIUS);
    // Both get where they were going.
    const [a, b] = town.snapshot();
    expect(Math.hypot(a.x - 5.5, a.y - 6.5)).toBeLessThan(0.05);
    expect(Math.hypot(b.x - 0.5, b.y - 11.5)).toBeLessThan(0.05);
  });

  it('overtake someone slower going the same way', () => {
    const { town, inner, now } = quietTown();
    sendAlong(inner, 1, [[-3.5, 6.5], [7.5, 6.5]]);
    sendAlong(inner, 0, [[-5.5, 6.5], [7.5, 6.5]]);
    // The one ahead dawdles, at about a third of the pace.
    const slow = inner.people[1];
    let least = Infinity;
    let x = slow.x;
    run(town, now, 6, () => {
      x += 0.035;
      slow.x = Math.min(slow.x, x);
      slow.speed = 0.35;
      const at = town.drawn();
      least = Math.min(least, Math.hypot(at[0][0] - at[1][0], at[0][1] - at[1][1]));
    });
    expect(least).toBeGreaterThan(2 * PERSON_RADIUS);
    // Past them by now, and not held up behind them for long.
    expect(town.snapshot()[0].x).toBeGreaterThan(town.snapshot()[1].x + 0.5);
  });

  it('a crowd crossing a square in all directions hardly ever touches, and nobody stalls', () => {
    const { town, inner, now } = quietTown();
    sendAlong(inner, 0, [[-4.5, 6.5], [5.5, 6.5]]);
    sendAlong(inner, 1, [[5.5, 6.8], [-4.5, 6.8]]);
    sendAlong(inner, 2, [[0.5, 1.5], [0.8, 11.5]]);
    sendAlong(inner, 3, [[0.8, 11.5], [0.2, 1.5]]);
    let touching = 0;
    let steps = 0;
    run(town, now, 20, () => {
      const at = town.drawn();
      for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) if (Math.hypot(at[i][0] - at[j][0], at[i][1] - at[j][1]) < 1.8 * PERSON_RADIUS) touching++;
      steps++;
    });
    expect(touching / steps).toBeLessThan(0.02);
    const ends: [number, number][] = [[5.5, 6.5], [-4.5, 6.8], [0.8, 11.5], [0.2, 1.5]];
    town.snapshot().forEach((p, k) => expect(Math.hypot(p.x - ends[k][0], p.y - ends[k][1]), `person ${k}`).toBeLessThan(0.05));
  });

  it('wait at the door for whoever is coming out', () => {
    const { town, inner, now } = quietTown();
    const t = town as unknown as { enterHall: (p: unknown, s: number) => boolean; leave: (p: unknown, b: number) => void; takeSpot: (p: unknown, b: number) => [number, number] };
    const door = DOORS[0];
    // One inside by the door, about to come out; one outside, about to go in.
    const out = inner.people[0];
    [out.x, out.y] = t.takeSpot(out, HALL);
    t.leave(out, HALL);
    standAt(inner, 1, door.out[0] + 0.1, door.out[1] + 1.2);
    expect(t.enterHall(inner.people[1], 30)).toBe(true);
    const p = inner.people as unknown as { doing: { kind: string; then?: { kind: string } } }[];
    let least = Infinity;
    let outAt = -1;
    let inAt = -1;
    run(town, now, 10, (t) => {
      const at = town.drawn();
      least = Math.min(least, Math.hypot(at[0][0] - at[1][0], at[0][1] - at[1][1]));
      if (outAt < 0 && p[0].doing.then?.kind !== 'out') outAt = t;
      if (inAt < 0 && town.snapshot()[1].inside) inAt = t;
    });
    expect(least).toBeGreaterThan(1.8 * PERSON_RADIUS);
    // The one coming out got out first; the other went in after, and is in.
    expect(outAt).toBeGreaterThan(0);
    expect(inAt).toBeGreaterThan(outAt);
    expect(p[1].doing.kind === 'inside' || p[1].doing.then?.kind === 'stay').toBe(true);
  });
});

/** Trees for the tests: three on every cell east of column 1003 and north of row 500, inside the territory. */
const woodsGrown = (col: number, row: number) => (col >= 1003 && row <= 499 ? 3 : 0);

/** A town with woods, whose felled trees and finished sites go straight into its data, as the database would have them. */
function woodTown(zones: ZoneGrid, jobs: TownData['jobs'], staff: Map<number, number>) {
  const state = { zones, felled: new Uint8Array(ZONE_CELLS), staff, cut: [] as number[] };
  let version = 0;
  // Its working buildings with work places built in them (see fit.ts).
  const data = () => ({ zones: state.zones, jobs, founded: OLD, felled: state.felled, staff: state.staff, items: SUPPLIES, stores: { ...NO_STORES, fields: sawTies(state.zones) } });
  const town: Town = new Town(
    hall,
    true,
    code,
    (changes) => {
      const next = state.zones.slice();
      for (const { index, from, to } of changes) {
        expect(next[index]).toBe(from);
        next[index] = to;
      }
      state.zones = next;
      town.sync(data(), version);
    },
    {
      grown: woodsGrown,
      felled: (index, grown) => {
        expect(state.felled[index]).toBeLessThan(grown);
        const next = state.felled.slice();
        next[index]++;
        state.felled = next;
        state.cut.push(index);
        town.sync(data(), version);
      },
    },
  );
  town.sync(data(), version);
  return { town, state, resync: () => town.sync(data(), ++version) };
}

describe('sawmills and slots', () => {
  it('builders build a sawmill; the workers in its slots fell the trees near it one by one and carry the logs in', () => {
    const zones = applySawmill(null, hall, 1003, 501, code)!;
    const anchor = zoneIndex(hall, 1003, 501);
    const jobs = { transport: 0, build: 2, work: 2 };
    const { town, state, resync } = woodTown(zones, jobs, new Map());
    let now = run(town, T0, 120);
    expect(state.zones[anchor]).toBe(SAWMILL);
    // Nobody fells anything until the player puts workers in its slots.
    now = run(town, now, 20);
    expect(state.cut).toHaveLength(0);
    state.staff = new Map([[anchor, 2]]);
    resync();
    now = run(town, now, 5);
    expect(town.workersAt(anchor)).toBe(2);
    let chopping = 0;
    let logs = 0;
    const mill = layoutOf(state.zones).buildings.find((b) => b.kind === 'sawmill')!;
    const reach = new Set(sawReach(state.zones, mill, sawTies(state.zones)));
    run(town, now, 12 * CHOP_TREE, () => {
      for (const p of town.snapshot()) {
        if (p.chop >= 0) {
          chopping++;
          expect(p.farm).toBe(anchor);
          expect(reach.has(p.chop)).toBe(true);
        }
        if (p.load) logs++;
      }
    });
    expect(chopping).toBeGreaterThan(CHOP_TREE * 10);
    expect(logs).toBeGreaterThan(10);
    // Two workers for two minutes: a good few trees, each on a cell within reach that grows them, never more than grow there.
    expect(state.cut.length).toBeGreaterThanOrEqual(8);
    for (const i of state.cut) {
      expect(reach.has(i)).toBe(true);
      const [dc, dr] = cellAt(i);
      expect(woodsGrown(hall.col + dc, hall.row + dr)).toBe(3);
      expect(Math.max(Math.abs(dc), Math.abs(dr))).toBeGreaterThan(CLEARING);
    }
    expect(Math.max(...state.felled)).toBeLessThanOrEqual(3);
    expect(town.treesNear(anchor)).toBe([...reach].reduce((n, i) => n + town.treesAt(i), 0));
    // Nearest first: the trees felled are on cells next to the sawmill before those further off.
    const gaps = state.cut.map((i) => {
      const [dc, dr] = cellAt(i);
      return Math.max(mill.dc - dc, dc - (mill.dc + 1), mill.dr - dr, dr - (mill.dr + 1), 0);
    });
    expect(gaps[0]).toBe(Math.min(...gaps));
    expect(gaps.slice(0, 4).every((g) => g <= gaps[0] + 1)).toBe(true);
    expect(Math.max(...gaps)).toBeLessThanOrEqual(4);
  });

  it('fill each building’s slots with the workers there are, and let them go when a slot is emptied', () => {
    let zones = applySawmill(null, hall, 1003, 501, code)!;
    const mill = zoneIndex(hall, 1003, 501);
    zones[mill] = SAWMILL;
    zones = applyFarm(zones, hall, 994, 502, true, code)!;
    const farm = zoneIndex(hall, 994, 502);
    zones = zones.slice();
    zones[farm] = farmWorked(zones[farm] + 2, true); // built, with its worker the old way
    expect(layoutOf(zones).buildings.find((b) => b.kind === 'farm')).toMatchObject({ planned: false, worked: true });
    const jobs = { transport: 0, build: 0, work: 3 };
    // Made of any size with work places built in it (see fit.ts), its worker wanted there.
    const { town, state, resync } = woodTown(fitGrid(zones), jobs, new Map([[farm, 1]]));
    let now = run(town, T0, 5);
    // The farm has its one; the sawmill none yet.
    expect(town.workersAt(farm)).toBe(1);
    expect(town.workersAt(mill)).toBe(0);
    state.staff = new Map([
      [mill, 3],
      [farm, 0],
    ]);
    resync();
    now = run(town, now, 3);
    expect(town.workersAt(farm)).toBe(0);
    expect(town.workersAt(mill)).toBe(3);
    // More wanted than there are workers: the first building gets them, in order.
    state.staff = new Map([
      [mill, 3],
      [farm, 2],
    ]);
    resync();
    now = run(town, now, 3);
    expect(town.workersAt(farm) + town.workersAt(mill)).toBe(3);
    state.staff = new Map([
      [mill, 1],
      [farm, 2],
    ]);
    resync();
    now = run(town, now, 3);
    expect(town.workersAt(mill)).toBe(1);
    expect(town.workersAt(farm)).toBe(2);
    expect(town.snapshot().filter((p) => p.job === WORKERS && p.farm < 0)).toHaveLength(0);
  });
});
