import {
  aroundTable,
  avoidBuildings,
  type Box,
  depthIn,
  doorwayOf,
  frontOf,
  HALL_BOX,
  hallSpot,
  HOME_BOX,
  homeSpot,
  type Rect,
  roomOf,
  SHOP_BOX,
  shopSpot,
} from './buildings';
import { jeepAt, type JeepPlan, type JeepView, planJeep, seatAt } from './jeep';
import {
  cellAt,
  cellIndex,
  cellOfPoint,
  COST_ROAD,
  curve,
  type Door,
  type Ground,
  groundOf,
  middle,
  type Point,
  route,
  type Side,
  smooth,
  underHall,
} from './routes';
import { COMMERCIAL, HOME, RESIDENTIAL, ROAD, ROAD_PLAN, ZONE_CELLS, type ZoneGrid } from './zones';

// People: the population of a country, each one walking about on their own.
// The four founders arrive in a jeep with no job. The player gives jobs in the
// town hall window, and people take a new job on in the town hall itself:
// they walk in and come out as builders, carriers or workers. Builders build
// planned road, and homes on residential plots for whoever has no home yet;
// carriers take goods from the town hall to shops and building sites; workers
// work in shops (or in the town hall); the unemployed stroll about. They cross
// open land wherever they like, but take roads when they have somewhere to be,
// and go inside buildings, where they are hidden under the roof.
//
// Every player's browser runs its own copy, so people only look the same
// for everyone in broad strokes; what lasts (a finished road, a new home) is
// stored by the owner's browser and reaches everyone through the database.

/** Jobs, in the order of the town hall window: 0 unemployed, 1 transport, 2 building, 3 workers. */
export type Job = 0 | 1 | 2 | 3;
export const UNEMPLOYED = 0;
export const TRANSPORT = 1;
export const BUILDING = 2;
export const WORKERS = 3;

/** How many people the player has put to each job (the rest are unemployed). */
export interface Jobs {
  transport: number;
  build: number;
  work: number;
}

/** A new country's four founders. */
export const BASE_PEOPLE = 4;
/** People living in each home. */
export const PEOPLE_PER_HOME = 2;
/** The most people the database lets a job have. */
export const MAX_PEOPLE = 60;
/** The town hall, as somebody's home or a building to be inside. */
export const HALL = -1;
/** Not inside any building. */
const NOWHERE = -2;
/** Seconds of a builder's work for one cell of road, and for a home. */
export const BUILD_ROAD = 2.5;
export const BUILD_HOME = 9;
/** Walking pace in cells a second: on open land, on a road (a tenth faster), and indoors. */
const PACE = 1;
const ROAD_PACE = 1.1 * PACE;
const INDOOR_PACE = 0.6 * PACE;
/** Ways planned per country per step, so a busy moment is spread over a few frames. */
const PLANS_PER_STEP = 6;
/** A finished building site waits this long for the database to say so before builders take it on again. */
const CONFIRM_SECONDS = 30;

/**
 * People in a country: its four founders. Homes give them somewhere to live;
 * they do not bring more people.
 */
export function population(): number {
  return BASE_PEOPLE;
}

/**
 * How many of `total` people do each job: [unemployed, transport, building,
 * workers]. Jobs asked for beyond the people there are go unfilled, the last
 * ones first. Until the player shares jobs out, everyone is unemployed.
 */
export function jobCounts(total: number, jobs: Partial<Jobs> | null | undefined): [number, number, number, number] {
  let left = total;
  const take = (n: unknown) => {
    const want = typeof n === 'number' && Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
    const got = Math.min(left, want);
    left -= got;
    return got;
  };
  const transport = take(jobs?.transport);
  const build = take(jobs?.build);
  const work = take(jobs?.work);
  return [left, transport, build, work];
}

export function hashString(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** A person to draw: where (cells, relative to the hall's centre cell's corner), their job, what they do. */
export interface Walker {
  x: number;
  y: number;
  job: Job;
  /** Carrying goods. */
  carry: boolean;
  /** Building. */
  work: boolean;
  /** Fades in when they first appear. */
  alpha: number;
  /** How far inside a building (0 out of doors, 1 well in): under its roof they are hidden. */
  inside: number;
  /** How high they are in their step (0–1), while they walk. */
  bob: number;
}

/** A country as it should be drawn at a moment. */
export interface TownView {
  /** Everyone, out of doors and in. */
  walkers: Walker[];
  /** Building sites under way: cell → share done (0–1). */
  progress: Map<number, number>;
  /** The jeep of the founding, while it is in the country. */
  jeep: JeepView | null;
  /** Which side of the town hall its door is on. */
  door: Side;
}

type Then =
  | { kind: 'enter'; building: number; stay: number }
  | { kind: 'stay'; building: number; stay: number }
  | { kind: 'out' }
  | { kind: 'build'; site: number }
  | { kind: 'idle'; stay: number }
  | { kind: 'pickup' }
  | { kind: 'drop' };

interface Walk {
  kind: 'walk';
  path: Point[];
  /** Per point of `path`: how far it is from there to the end. */
  tail: Float32Array;
  /** The next point of `path` to head for. */
  at: number;
  /** The ground the path was planned on; when it changes, the rest of the way is planned again. */
  version: number;
  /** Cell walked to (-1: a fixed way, not planned again). */
  goal: number;
  end: Point;
  then: Then;
}

type Doing = Walk | { kind: 'inside'; building: number; until: number } | { kind: 'idle'; until: number } | { kind: 'build'; site: number };

interface Person {
  id: number;
  /** The job they do, the job they are given (taken on in the town hall), and the one they last set off to take on. */
  job: Job;
  want: Job;
  seen: Job;
  /** A home cell, or HALL. */
  home: number;
  x: number;
  y: number;
  /** Way they face, and their drawn sideways step off the line they walk (to the right, so people pass each other). */
  dx: number;
  dy: number;
  ox: number;
  oy: number;
  /** Walking speed now (they speed up and slow down), and how far they have walked (for their step). */
  speed: number;
  walked: number;
  doing: Doing;
  /** The building they are in or going into, and their place in it. */
  place: number;
  spot: number;
  carry: boolean;
  /** Trips since they last rested (carriers), and whether they come from work (workers). */
  loops: number;
  worked: boolean;
  alpha: number;
}

interface Site {
  kind: typeof ROAD_PLAN | typeof RESIDENTIAL;
  progress: number;
  /** The builder on it, or -1. */
  by: number;
  /** When it was finished here (0: not yet), and until when nobody takes it on (it could not be reached). */
  doneAt: number;
  skipUntil: number;
}

/** What a Town needs to know about its country. */
export interface TownData {
  zones: ZoneGrid | null;
  jobs: Partial<Jobs> | null;
  /** When the country was founded (server milliseconds), if known. */
  founded: number | null;
}

/**
 * The people of one country, stepped forward in time as it is drawn. `owner`
 * is set in the browser of the country's player: only there do finished
 * building sites get stored, through `onComplete`.
 */
export class Town {
  private people: Person[] = [];
  private data: TownData = { zones: null, jobs: null, founded: null };
  private ground: Ground;
  private landVersion = -1;
  /** Changes with the ground; walks planned on an older one are planned again. */
  private version = 0;
  private sites = new Map<number, Site>();
  private homes: number[] = [];
  private shops: number[] = [];
  private roads: number[] = [];
  private clock = 0;
  private lastMs = 0;
  private started = false;
  private plans = 0;
  private rand: () => number;
  private jeep: JeepPlan | null = null;
  private skipped = false;

  constructor(
    readonly hall: { key: string; col: number; row: number },
    readonly owner: boolean,
    private readonly code: (col: number, row: number) => number,
    private readonly onComplete: (index: number, from: number, to: number) => void = () => {},
  ) {
    this.rand = random(hashString(hall.key));
    this.ground = groundOf(hall, null, code);
  }

  /** The town hall's door. */
  get door(): Door {
    return this.ground.door;
  }

  /** Brings the town in line with its country's data and the land under it. */
  sync(data: TownData, landVersion: number): void {
    const changed = data.zones !== this.data.zones || landVersion !== this.landVersion;
    this.data = data;
    if (!changed) return;
    this.landVersion = landVersion;
    this.ground = groundOf(this.hall, data.zones, this.code);
    this.version++;
    const zones = data.zones;
    this.homes = [];
    this.shops = [];
    this.roads = [];
    const plots: number[] = [];
    for (let i = 0; i < ZONE_CELLS; i++) {
      const kind = zones ? zones[i] : 0;
      if (kind === HOME) this.homes.push(i);
      else if (kind === COMMERCIAL) this.shops.push(i);
      else if (kind === ROAD) this.roads.push(i);
      else if (kind === RESIDENTIAL && this.ground.cost[i]) plots.push(i);
    }
    // Homes go up for whoever has none, on the plots nearest the town hall.
    const wanted = Math.max(0, Math.ceil(population() / PEOPLE_PER_HOME) - this.homes.length);
    const near = (i: number) => {
      const [dc, dr] = cellAt(i);
      return dc * dc + dr * dr;
    };
    const homeSites = new Set(plots.sort((a, b) => near(a) - near(b)).slice(0, wanted));
    const sites = new Map<number, Site>();
    for (let i = 0; i < ZONE_CELLS; i++) {
      const kind = zones ? zones[i] : 0;
      if (kind === ROAD_PLAN || (kind === RESIDENTIAL && homeSites.has(i))) {
        const old = this.sites.get(i);
        sites.set(i, old && old.kind === kind ? old : { kind, progress: 0, by: -1, doneAt: 0, skipUntil: 0 });
      }
    }
    this.sites = sites;
    this.house();
  }

  /** Steps the town forward to `nowMs` (server milliseconds). */
  advance(nowMs: number): void {
    if (!this.started) {
      this.started = true;
      this.lastMs = nowMs;
      this.planJeep(nowMs);
      this.settle(nowMs);
      return;
    }
    // Long gaps (a hidden tab, a country out of view) are not caught up on.
    let dt = Math.min(2, Math.max(0, (nowMs - this.lastMs) / 1000));
    this.lastMs = nowMs;
    while (dt > 1e-4) {
      const h = Math.min(0.1, dt);
      dt -= h;
      this.clock += h;
      this.plans = 0;
      this.settle(nowMs);
      for (const p of this.people) this.step(p, h);
    }
  }

  /** The founding is cut short: the jeep is gone and its passengers stand by the door. */
  skip(nowMs: number): void {
    this.skipped = true;
    this.settle(nowMs);
  }

  /**
   * The founding jeep's timetable in server milliseconds: when it stops by
   * the door, drives off again and is gone; null when there is none.
   */
  get jeepTimes(): { stop: number; leave: number; end: number } | null {
    const founded = this.data.founded;
    if (!this.jeep || founded === null || this.skipped) return null;
    return { stop: founded + this.jeep.tStop * 1000, leave: founded + this.jeep.tLeave * 1000, end: founded + this.jeep.tEnd * 1000 };
  }

  /** Where the jeep is now, if it is still in the country. */
  jeepView(nowMs: number): JeepView | null {
    if (!this.jeep || this.skipped || this.data.founded === null) return null;
    return jeepAt(this.jeep, (nowMs - this.data.founded) / 1000);
  }

  view(nowMs: number): TownView {
    const walkers: Walker[] = [];
    for (const p of this.people) {
      const moving = p.doing.kind === 'walk' && p.speed > 0.05;
      walkers.push({
        x: p.x + p.ox,
        y: p.y + p.oy,
        job: p.job,
        carry: p.carry,
        work: p.doing.kind === 'build',
        alpha: p.alpha,
        inside: Math.min(1, this.depth(p.x, p.y) / 0.12),
        bob: moving ? Math.abs(Math.sin(p.walked * Math.PI * 2.4)) * Math.min(1, p.speed / PACE) : 0,
      });
    }
    const progress = new Map<number, number>();
    for (const [i, site] of this.sites) if (site.progress > 0) progress.set(i, site.progress);
    return { walkers, progress, jeep: this.jeepView(nowMs), door: this.ground.door.side };
  }

  /** How many people live here now. */
  get count(): number {
    return this.people.length;
  }

  /** Everyone by id: where they are, their job and the one they are given, their home, and whether they are indoors (for tests). */
  snapshot(): { id: number; x: number; y: number; job: Job; want: Job; home: number; inside: boolean }[] {
    return this.people.map((p) => ({ id: p.id, x: p.x, y: p.y, job: p.job, want: p.want, home: p.home, inside: this.depth(p.x, p.y) > 0 }));
  }

  /** How far a point is inside a building (the town hall, a home or a shop), in cells; 0 out of doors. */
  private depth(x: number, y: number): number {
    const hall = depthIn(HALL_BOX, 0, 0, x, y);
    if (hall > 0) return hall;
    const i = cellOfPoint(x, y);
    const box = this.boxOf(i);
    return box ? depthIn(box, Math.floor(x), Math.floor(y), x, y) : 0;
  }

  /** The room the home or shop on cell (dc, dr) takes, to walk round; null for any other cell. */
  private readonly roomAt = (dc: number, dr: number): Rect | null => {
    const box = this.boxOf(cellIndex(dc, dr));
    return box ? roomOf(dc, dr, box) : null;
  };

  /** The walls of the home or shop on a cell, or null for any other cell. */
  private boxOf(i: number): Box | null {
    const kind = i >= 0 && this.data.zones ? this.data.zones[i] : 0;
    return kind === HOME ? HOME_BOX : kind === COMMERCIAL ? SHOP_BOX : null;
  }

  // Population, homes and jobs

  private planJeep(nowMs: number): void {
    const founded = this.data.founded;
    if (founded === null || nowMs - founded > 30_000) return;
    this.jeep = planJeep(this.ground, hashString(this.hall.key));
  }

  /** Brings in the founders as they arrive, and has people take on the jobs they are given. */
  private settle(nowMs: number): void {
    const target = population();
    const t = this.data.founded === null ? Infinity : (nowMs - this.data.founded) / 1000;
    let added = false;
    for (let id = this.people.length; id < target; id++) {
      const p = this.spawn(id, t);
      if (!p) break;
      this.people.push(p);
      added = true;
    }
    if (added) this.house();
    this.assign(jobCounts(target, this.data.jobs));
    for (const p of this.people) {
      if (p.want === p.seen) continue;
      p.seen = p.want;
      const d = p.doing;
      if (p.want === p.job) continue;
      if (d.kind === 'inside') {
        // In the town hall they take the new job on at once; elsewhere they come out soon to go there.
        if (d.building === HALL) this.change(p);
        d.until = Math.min(d.until, this.clock + 0.4 + this.rand() * 1.2);
      } else if (d.kind === 'walk' && (d.then.kind === 'enter' || d.then.kind === 'stay') && d.then.building === HALL) {
        // Already on the way into the town hall: they take the job on in there, without staying long.
        d.then.stay = Math.min(d.then.stay, 1 + this.rand() * 1.2);
      } else if (d.kind === 'walk' && d.goal < 0) {
        // Out of the jeep or through a doorway: they carry on, and do not stay long where they are going.
        if (d.then.kind === 'stay') d.then.stay = Math.min(d.then.stay, 0.4 + this.rand());
      } else {
        this.release(p);
        this.think(p);
      }
    }
  }

  /**
   * Gives out the jobs: everyone keeps the job they are given as long as it
   * is still wanted, and the rest are given what is short, so as few people
   * as can be have to go and change.
   */
  private assign(counts: [number, number, number, number]): void {
    const need = counts.slice();
    const free: Person[] = [];
    for (const p of this.people) {
      if (need[p.want] > 0) need[p.want]--;
      else free.push(p);
    }
    for (const p of free) {
      const job = ([TRANSPORT, BUILDING, WORKERS, UNEMPLOYED] as Job[]).find((j) => need[j] > 0) ?? UNEMPLOYED;
      need[job]--;
      p.want = job;
    }
  }

  /** Takes on the job they are given (in the town hall). */
  private change(p: Person): void {
    p.job = p.want;
    p.carry = false;
    p.loops = 0;
    p.worked = false;
    this.release(p);
  }

  /** Who lives where: everyone keeps their home while it stands, and those without one move into homes with room. */
  private house(): void {
    const room = new Map<number, number>();
    for (const h of this.homes) room.set(h, PEOPLE_PER_HOME);
    for (const p of this.people) {
      const left = room.get(p.home);
      if (left) room.set(p.home, left - 1);
      else p.home = HALL;
    }
    for (const p of this.people) {
      if (p.home !== HALL) continue;
      const home = this.homes.find((h) => (room.get(h) ?? 0) > 0);
      if (home === undefined) break;
      room.set(home, room.get(home)! - 1);
      p.home = home;
    }
  }

  /** A founder, or null while they are still in the jeep. Without a jeep they are in the town hall from the start. */
  private spawn(id: number, t: number): Person | null {
    const p: Person = {
      id,
      job: UNEMPLOYED,
      want: UNEMPLOYED,
      seen: UNEMPLOYED,
      home: HALL,
      x: 0,
      y: 0,
      dx: 0,
      dy: 1,
      ox: 0,
      oy: 0,
      speed: 0,
      walked: 0,
      doing: { kind: 'idle', until: 0 },
      place: NOWHERE,
      spot: -1,
      carry: false,
      loops: 0,
      worked: false,
      alpha: 1,
    };
    const exit = this.jeep ? this.jeep.exits[id] : null;
    if (!exit || t > exit.t + 6) {
      [p.x, p.y] = this.takeSpot(p, HALL);
      p.doing = { kind: 'inside', building: HALL, until: this.clock + this.rand() * 5 };
      return p;
    }
    if (t < exit.t && !this.skipped) return null;
    // Out of the jeep and over to stand by the door.
    const at = jeepAt(this.jeep!, exit.t);
    const seat = at && !this.skipped ? seatAt(at, exit.seat) : exit.spot;
    const gone = Math.max(0, t - exit.t);
    const len = Math.hypot(exit.spot[0] - seat[0], exit.spot[1] - seat[1]);
    const k = Math.min(1, len ? (gone * PACE) / len : 1);
    p.x = seat[0] + (exit.spot[0] - seat[0]) * k;
    p.y = seat[1] + (exit.spot[1] - seat[1]) * k;
    p.doing = this.walk([[p.x, p.y], exit.spot], -1, exit.spot, { kind: 'idle', stay: 1 + 0.4 * id });
    return p;
  }

  /** Lets go of the building site a person had. */
  private release(p: Person): void {
    for (const site of this.sites.values()) if (site.by === p.id) site.by = -1;
  }

  // What people do

  private step(p: Person, h: number): void {
    if (p.alpha < 1) p.alpha = Math.min(1, p.alpha + h * 1.5);
    const d = p.doing;
    let tx = 0;
    let ty = 0;
    switch (d.kind) {
      case 'inside':
        if (this.clock >= d.until) this.leave(p, d.building);
        break;
      case 'idle':
        if (this.clock >= d.until) this.think(p);
        break;
      case 'build': {
        const site = this.sites.get(d.site);
        if (!site || site.by !== p.id || site.doneAt) {
          this.think(p);
          break;
        }
        site.progress = Math.min(1, site.progress + h / (site.kind === ROAD_PLAN ? BUILD_ROAD : BUILD_HOME));
        if (site.progress >= 1) {
          site.by = -1;
          site.doneAt = this.clock;
          if (this.owner) this.onComplete(d.site, site.kind, site.kind === ROAD_PLAN ? ROAD : HOME);
          this.think(p);
        }
        break;
      }
      case 'walk':
        this.move(p, d, h);
        if (p.doing === d && d.goal >= 0) {
          // Out of doors they keep to the right of the way they walk, each a little differently, so people going the same way do not cover each other.
          const side = 0.06 + ((p.id * 0.618) % 1) * 0.1;
          tx = -p.dy * side;
          ty = p.dx * side;
        }
        break;
    }
    const k = Math.min(1, h * 5);
    p.ox += (tx - p.ox) * k;
    p.oy += (ty - p.oy) * k;
  }

  private move(p: Person, walk: Walk, h: number): void {
    const cell = cellOfPoint(p.x, p.y);
    const indoors = walk.then.kind === 'stay' || walk.then.kind === 'out';
    let target = indoors ? INDOOR_PACE : cell >= 0 && this.ground.cost[cell] === COST_ROAD ? ROAD_PACE : PACE;
    // Easing off over the last few steps, and speeding up gently from a standstill.
    const [nx, ny] = walk.path[Math.min(walk.at, walk.path.length - 1)];
    const rest = Math.hypot(nx - p.x, ny - p.y) + walk.tail[Math.min(walk.at, walk.path.length - 1)];
    target *= Math.min(1, 0.35 + rest / 0.5);
    p.speed += (target - p.speed) * Math.min(1, h * 5);
    let left = Math.max(0.05, p.speed) * h;
    while (left > 1e-6 && walk.at < walk.path.length) {
      const [x, y] = walk.path[walk.at];
      const dx = x - p.x;
      const dy = y - p.y;
      const d = Math.hypot(dx, dy);
      if (d > 1e-6) {
        p.dx = dx / d;
        p.dy = dy / d;
      }
      if (d <= left) {
        p.x = x;
        p.y = y;
        left -= d;
        p.walked += d;
        walk.at++;
        // The ground changed since the way was planned: plan the rest again from here.
        if (walk.version !== this.version && walk.goal >= 0 && walk.at < walk.path.length && this.plans < PLANS_PER_STEP) {
          this.plans++;
          const way = this.way(p, walk.goal, walk.end);
          if (way) {
            walk.path = way;
            walk.tail = tailOf(way);
            walk.at = 1;
          }
          walk.version = this.version;
        }
      } else {
        p.x += (dx / d) * left;
        p.y += (dy / d) * left;
        p.walked += left;
        left = 0;
      }
    }
    if (walk.at >= walk.path.length) this.arrive(p, walk.then);
  }

  private arrive(p: Person, then: Then): void {
    switch (then.kind) {
      case 'enter': {
        const b = then.building;
        if (b !== HALL && !this.homes.includes(b) && !this.shops.includes(b)) {
          this.idle(p, 1);
          break;
        }
        // In through the door to a free place inside.
        const spot = this.takeSpot(p, b);
        let path: Point[];
        if (b === HALL) {
          const door = this.ground.door;
          path = curve([[p.x, p.y], door.in, ...aroundTable(door.in, spot), spot], 0.3);
        } else {
          const [dc, dr] = cellAt(b);
          path = curve([[p.x, p.y], doorwayOf(dc, dr, this.boxOf(b) ?? HOME_BOX), spot], 0.12);
        }
        p.doing = this.walk(path, -1, spot, { kind: 'stay', building: b, stay: then.stay });
        break;
      }
      case 'stay':
        p.speed = 0;
        p.doing = { kind: 'inside', building: then.building, until: this.clock + then.stay };
        if (then.building === HALL && p.want !== p.job) this.change(p);
        break;
      case 'out':
        this.think(p);
        break;
      case 'build': {
        const site = this.sites.get(then.site);
        p.speed = 0;
        if (site && site.by === p.id && !site.doneAt) p.doing = { kind: 'build', site: then.site };
        else this.think(p);
        break;
      }
      case 'idle':
        this.idle(p, then.stay);
        break;
      case 'pickup':
        p.carry = true;
        this.idle(p, 0.8);
        break;
      case 'drop':
        p.carry = false;
        p.loops++;
        this.idle(p, 0.8);
        break;
    }
  }

  /** Out of a building through its door, to stand in front of it. */
  private leave(p: Person, building: number): void {
    p.place = NOWHERE;
    p.spot = -1;
    if (building === HALL) {
      const door = this.ground.door;
      p.doing = this.walk(curve([[p.x, p.y], ...aroundTable([p.x, p.y], door.in), door.in, door.out], 0.3), -1, door.out, { kind: 'out' });
      return;
    }
    const [dc, dr] = cellAt(building);
    const front = frontOf(dc, dr);
    p.doing = this.walk(curve([[p.x, p.y], doorwayOf(dc, dr, this.boxOf(building) ?? HOME_BOX), front], 0.12), -1, front, { kind: 'out' });
  }

  /** A free place inside a building, taken for a person. */
  private takeSpot(p: Person, building: number): Point {
    const used = new Set<number>();
    for (const q of this.people) if (q !== p && q.place === building) used.add(q.spot);
    let k = 0;
    while (used.has(k)) k++;
    p.place = building;
    p.spot = k;
    if (building === HALL) return hallSpot(k);
    const [dc, dr] = cellAt(building);
    return this.homes.includes(building) ? homeSpot(dc, dr, k) : shopSpot(dc, dr, k);
  }

  private idle(p: Person, seconds: number): void {
    p.speed = 0;
    p.doing = { kind: 'idle', until: this.clock + seconds };
  }

  /** Decides what a person does next. */
  private think(p: Person): void {
    p.place = NOWHERE;
    p.spot = -1;
    if (this.plans >= PLANS_PER_STEP) {
      // A busy moment: decide in a moment.
      this.idle(p, 0.1 + this.rand() * 0.2);
      return;
    }
    if (p.want !== p.job) {
      // Off to the town hall to take on the new job; with no way in, they take it on where they are.
      if (this.enterHall(p, 1 + this.rand() * 1.2)) return;
      this.change(p);
    }
    const r = this.rand();
    switch (p.job) {
      case BUILDING: {
        const site = this.claim(p);
        if (site >= 0) {
          const s = this.sites.get(site)!;
          // Road is built standing on it; a home from in front of it.
          const [dc, dr] = cellAt(site);
          const at: Point = s.kind === ROAD_PLAN ? middle(site) : [dc + 0.5, dr + 0.92];
          if (this.go(p, site, at, { kind: 'build', site })) return;
          // Cannot get there: leave it for a while.
          s.by = -1;
          s.skipUntil = this.clock + 20;
          this.idle(p, 1);
          return;
        }
        if (r < 0.6) this.rest(p, 4 + this.rand() * 6);
        else this.stroll(p, 3);
        return;
      }
      case TRANSPORT: {
        if (p.loops >= 3 + (p.id % 3)) {
          p.loops = 0;
          this.rest(p, 5 + this.rand() * 5);
          return;
        }
        if (!p.carry) {
          const door = this.ground.door;
          if (!this.go(p, door.cell, door.out, { kind: 'pickup' })) this.stroll(p, 3);
          return;
        }
        const busy = [...this.sites].filter(([, s]) => s.by >= 0).map(([i]) => i);
        const targets = this.shops.length ? this.shops : busy.length ? busy : this.roads;
        const to = targets.length ? targets[Math.floor(r * targets.length)] : this.near(p, 6);
        if (to < 0 || !this.go(p, to, this.boxOf(to) ? this.front(to) : middle(to), { kind: 'drop' })) {
          p.carry = false;
          this.idle(p, 1);
        }
        return;
      }
      case WORKERS: {
        if (p.worked) {
          p.worked = false;
          this.rest(p, 8 + this.rand() * 5);
          return;
        }
        p.worked = true;
        const stay = 16 + this.rand() * 10;
        const shop = this.shops.length ? this.shops[p.id % this.shops.length] : HALL;
        const ok = shop === HALL ? this.enterHall(p, stay) : this.go(p, shop, this.front(shop), { kind: 'enter', building: shop, stay });
        if (!ok) this.stroll(p, 3);
        return;
      }
      default: {
        if (r < 0.5) this.stroll(p, 6);
        else if (r < 0.72) this.rest(p, 6 + this.rand() * 6);
        else if (r < 0.86) {
          // Over to the town hall square.
          const spot = this.near(p, 0, 3);
          if (spot < 0 || !this.go(p, spot, jitter(middle(spot), this.rand), { kind: 'idle', stay: 3 + this.rand() * 3 })) this.stroll(p, 6);
        } else if (this.shops.length) {
          const shop = this.shops[Math.floor(this.rand() * this.shops.length)];
          if (!this.go(p, shop, this.front(shop), { kind: 'enter', building: shop, stay: 3 + this.rand() * 3 })) this.stroll(p, 6);
        } else this.stroll(p, 6);
      }
    }
  }

  /** Into the town hall for a while. */
  private enterHall(p: Person, seconds: number): boolean {
    const door = this.ground.door;
    return this.go(p, door.cell, door.out, { kind: 'enter', building: HALL, stay: seconds });
  }

  /** Home for a while: their own home, or the town hall while they have none. */
  private rest(p: Person, seconds: number): void {
    const ok = p.home === HALL ? this.enterHall(p, seconds) : this.go(p, p.home, this.front(p.home), { kind: 'enter', building: p.home, stay: seconds });
    if (!ok) this.stroll(p, 4);
  }

  /** A walk to somewhere near and a look around. */
  private stroll(p: Person, reach: number): void {
    const to = this.near(p, reach);
    if (to < 0 || !this.go(p, to, jitter(middle(to), this.rand), { kind: 'idle', stay: 1.5 + this.rand() * 3 })) this.idle(p, 1 + this.rand() * 2);
  }

  /**
   * An open cell within `reach` of a person (or, with `aroundHall`, within
   * that many cells of the town hall), or -1.
   */
  private near(p: Person, reach: number, aroundHall = 0): number {
    const [cx, cy] = aroundHall ? [0, 0] : [Math.floor(p.x), Math.floor(p.y)];
    const span = aroundHall || reach;
    for (let k = 0; k < 10; k++) {
      const dc = cx + Math.floor(this.rand() * (2 * span + 1)) - span;
      const dr = cy + Math.floor(this.rand() * (2 * span + 1)) - span;
      if (underHall(dc, dr)) continue;
      const i = cellIndex(dc, dr);
      // Open ground or road, not into a building.
      if (i >= 0 && this.ground.cost[i] && this.ground.cost[i] <= 6) return i;
    }
    return -1;
  }

  /** Takes the nearest building site nobody is on; -1 when there is none. */
  private claim(p: Person): number {
    let best = -1;
    let bestD = Infinity;
    for (const [i, site] of this.sites) {
      if (site.by >= 0 && site.by !== p.id) continue;
      if (site.doneAt && this.clock - site.doneAt < CONFIRM_SECONDS) continue;
      if (site.skipUntil > this.clock) continue;
      const [x, y] = middle(i);
      // Planned road a little before homes: the player drew it to be used.
      const d = ((x - p.x) ** 2 + (y - p.y) ** 2) * (site.kind === ROAD_PLAN ? 0.7 : 1);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    if (best >= 0) {
      this.release(p);
      const site = this.sites.get(best)!;
      site.by = p.id;
      site.doneAt = 0;
    }
    return best;
  }

  /** Sets a person walking to a cell (ending at `end`); false when there is no way. */
  private go(p: Person, goal: number, end: Point, then: Then): boolean {
    this.plans++;
    const path = this.way(p, goal, end);
    if (!path) return false;
    p.doing = this.walk(path, goal, end, then);
    return true;
  }

  private walk(path: Point[], goal: number, end: Point, then: Then): Walk {
    return { kind: 'walk', path, tail: tailOf(path), at: 1, version: this.version, goal, end, then };
  }

  /** Where people stand in front of a home or shop. */
  private front(i: number): Point {
    const [dc, dr] = cellAt(i);
    return frontOf(dc, dr);
  }

  /**
   * The way from where a person is to a cell and on to `end`, with its corners
   * rounded, or null. Homes and shops are walked round, not through.
   */
  private way(p: Person, goal: number, end: Point): Point[] | null {
    const from = this.startCell(p);
    if (from < 0) return null;
    const cells = from === goal ? [goal] : route(this.ground.cost, from, goal);
    if (!cells) return null;
    const path = cells.length > 1 ? smooth(this.ground.cost, cells) : [middle(goal)];
    path[0] = [p.x, p.y];
    // The middle of a home or shop is inside it: they go to its front instead.
    if (this.boxOf(goal) && path.length > 1) path.pop();
    const last = path[path.length - 1];
    if (path.length === 1 || Math.hypot(last[0] - end[0], last[1] - end[1]) > 1e-3) path.push(end);
    return curve(avoidBuildings(path, this.roomAt), 0.4);
  }

  /** The cell a person sets off from: the one they are on, or the nearest open one. */
  private startCell(p: Person): number {
    const here = cellOfPoint(p.x, p.y);
    if (here >= 0 && this.ground.cost[here]) return here;
    let best = -1;
    let bestD = Infinity;
    const cx = Math.floor(p.x);
    const cy = Math.floor(p.y);
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        const i = cellIndex(cx + dc, cy + dr);
        if (i < 0 || !this.ground.cost[i]) continue;
        const [x, y] = middle(i);
        const d = (x - p.x) ** 2 + (y - p.y) ** 2;
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
    }
    return best;
  }
}

/** Every country's town, made the first time it is needed. */
export class Sim {
  private towns = new Map<string, Town>();

  constructor(
    private readonly code: (col: number, row: number) => number,
    private readonly onComplete: (hallKey: string, index: number, from: number, to: number) => void,
  ) {}

  town(hall: { key: string; col: number; row: number }, owner: boolean): Town {
    let town = this.towns.get(hall.key);
    if (!town || town.owner !== owner || town.hall.col !== hall.col || town.hall.row !== hall.row) {
      town = new Town(hall, owner, this.code, (index, from, to) => this.onComplete(hall.key, index, from, to));
      this.towns.set(hall.key, town);
    }
    return town;
  }

  /** Forgets towns of halls that are gone. */
  keep(keys: Set<string>): void {
    for (const key of this.towns.keys()) if (!keys.has(key)) this.towns.delete(key);
  }
}

/** Per point of a line: how far it is from there to its end. */
function tailOf(path: Point[]): Float32Array {
  const tail = new Float32Array(path.length);
  for (let i = path.length - 2; i >= 0; i--) tail[i] = tail[i + 1] + Math.hypot(path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1]);
  return tail;
}

/** A point a little off the middle of a cell, so people standing about do not stack up. */
function jitter([x, y]: Point, rand: () => number): Point {
  return [x + (rand() - 0.5) * 0.5, y + (rand() - 0.5) * 0.5];
}

/** Small fast random numbers from a seed (mulberry32). */
function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
