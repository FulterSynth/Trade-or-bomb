import { TERRITORY_RADIUS } from './config';
import { jeepAt, type JeepPlan, type JeepView, planJeep, seatAt } from './jeep';
import {
  cellAt,
  cellIndex,
  cellOfPoint,
  COST_ROAD,
  DOOR,
  DOOR_CELL,
  type Ground,
  groundOf,
  middle,
  type Point,
  route,
  smooth,
  spread,
  underHall,
  wayBack,
} from './routes';
import { COMMERCIAL, HOME, RESIDENTIAL, ROAD, ROAD_PLAN, ZONE_CELLS, type ZoneGrid, zoneCount } from './zones';

// People: the population of a country, each one walking about on their own.
// They live in the town hall (the first four) or in homes, two to a home, and
// do the job the player gives them in the town hall window: builders build
// planned road and homes on residential plots, carriers take goods from the
// town hall to shops and building sites, workers work in shops (or in the
// town hall), and the unemployed stroll about. They cross open land wherever
// they like, but take roads when they have somewhere to be.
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

/** A new country's four founders live in the town hall. */
export const BASE_PEOPLE = 4;
/** People living in each home. */
export const PEOPLE_PER_HOME = 2;
export const MAX_PEOPLE = 60;
/** Builders put to work in a country whose player has not shared out jobs yet. */
const DEFAULT_BUILDERS = 2;
/** The town hall, as somebody's home or a building to be inside. */
export const HALL = -1;
/** Seconds of a builder's work for one cell of road, and for a home. */
export const BUILD_ROAD = 2.5;
export const BUILD_HOME = 9;
/** Walking pace in cells a second, on open land and on a road. */
const PACE = 1;
const ROAD_PACE = 1.7;
/** Ways planned per country per step, so a busy moment is spread over a few frames. */
const PLANS_PER_STEP = 6;
/** A finished building site waits this long for the database to say so before builders take it on again. */
const CONFIRM_SECONDS = 30;

/** People in a country with these zones: the founders and two for every home. */
export function population(zones: ZoneGrid | null | undefined): number {
  return Math.min(MAX_PEOPLE, BASE_PEOPLE + PEOPLE_PER_HOME * zoneCount(zones, HOME));
}

/**
 * How many of `total` people do each job: [unemployed, transport, building,
 * workers]. Jobs asked for beyond the people there are go unfilled, the last
 * ones first. Until the player shares jobs out, two are builders.
 */
export function jobCounts(total: number, jobs: Partial<Jobs> | null | undefined): [number, number, number, number] {
  let left = total;
  const take = (n: unknown) => {
    const want = typeof n === 'number' && Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
    const got = Math.min(left, want);
    left -= got;
    return got;
  };
  const asked = jobs ?? { transport: 0, build: DEFAULT_BUILDERS, work: 0 };
  const transport = take(asked.transport);
  const build = take(asked.build);
  const work = take(asked.work);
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

/** A person out of doors: where (cells, relative to the hall's centre cell's corner), their job, what they do. */
export interface Walker {
  x: number;
  y: number;
  job: Job;
  /** Carrying goods. */
  carry: boolean;
  /** Building. */
  work: boolean;
  /** Fades in while they come into the country. */
  alpha: number;
}

/** A country as it should be drawn at a moment. */
export interface TownView {
  walkers: Walker[];
  /** People inside buildings: by home or shop cell (HALL for the town hall), the jobs of those inside. */
  inside: Map<number, Job[]>;
  /** Building sites under way: cell → share done (0–1). */
  progress: Map<number, number>;
  /** The jeep of the founding, while it is in the country. */
  jeep: JeepView | null;
}

type Then =
  | { kind: 'enter'; building: number; stay: number }
  | { kind: 'build'; site: number }
  | { kind: 'idle'; stay: number }
  | { kind: 'pickup' }
  | { kind: 'drop' };

interface Walk {
  kind: 'walk';
  path: Point[];
  /** The next point of `path` to head for. */
  at: number;
  /** The ground the path was planned on; when it changes, the rest of the way is planned again. */
  version: number;
  /** Cell walked to (-1: a fixed point, not planned again). */
  goal: number;
  end: Point;
  then: Then;
}

type Doing = Walk | { kind: 'inside'; building: number; until: number } | { kind: 'idle'; until: number } | { kind: 'build'; site: number };

interface Person {
  id: number;
  job: Job;
  /** A home cell, or HALL. */
  home: number;
  x: number;
  y: number;
  /** Way they face, and their drawn sideways step off the line they walk (to the right, so people pass each other). */
  dx: number;
  dy: number;
  ox: number;
  oy: number;
  doing: Doing;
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
    const sites = new Map<number, Site>();
    const roomForMore = population(zones) < MAX_PEOPLE;
    for (let i = 0; i < ZONE_CELLS; i++) {
      const kind = zones ? zones[i] : 0;
      if (kind === HOME) this.homes.push(i);
      else if (kind === COMMERCIAL) this.shops.push(i);
      else if (kind === ROAD) this.roads.push(i);
      if (kind === ROAD_PLAN || (kind === RESIDENTIAL && roomForMore && this.ground.cost[i])) {
        const old = this.sites.get(i);
        sites.set(i, old && old.kind === kind ? old : { kind, progress: 0, by: -1, doneAt: 0, skipUntil: 0 });
      }
    }
    this.sites = sites;
  }

  /** Steps the town forward to `nowMs` (server milliseconds). */
  advance(nowMs: number): void {
    if (!this.started) {
      this.started = true;
      this.lastMs = nowMs;
      this.planJeep(nowMs);
      this.settle(nowMs, true);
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
      this.settle(nowMs, false);
      for (const p of this.people) this.step(p, h);
    }
  }

  /** The founding is cut short: the jeep is gone and its passengers stand by the door. */
  skip(nowMs: number): void {
    this.skipped = true;
    this.settle(nowMs, false);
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
    const inside = new Map<number, Job[]>();
    for (const p of this.people) {
      if (p.doing.kind === 'inside') {
        const list = inside.get(p.doing.building);
        if (list) list.push(p.job);
        else inside.set(p.doing.building, [p.job]);
        continue;
      }
      walkers.push({ x: p.x + p.ox, y: p.y + p.oy, job: p.job, carry: p.carry, work: p.doing.kind === 'build', alpha: p.alpha });
    }
    const progress = new Map<number, number>();
    for (const [i, site] of this.sites) if (site.progress > 0) progress.set(i, site.progress);
    return { walkers, inside, progress, jeep: this.jeepView(nowMs) };
  }

  /** How many people live here now. */
  get count(): number {
    return this.people.length;
  }

  /** Everyone by id: where they are and whether they are indoors (for tests). */
  snapshot(): { id: number; x: number; y: number; job: Job; inside: boolean }[] {
    return this.people.map((p) => ({ id: p.id, x: p.x, y: p.y, job: p.job, inside: p.doing.kind === 'inside' }));
  }

  // Population and jobs

  private planJeep(nowMs: number): void {
    const founded = this.data.founded;
    if (founded === null || nowMs - founded > 30_000) return;
    this.jeep = planJeep(this.ground, hashString(this.hall.key));
  }

  /** Adds and removes people to match the homes, and gives everyone their job. */
  private settle(nowMs: number, first: boolean): void {
    const target = population(this.data.zones);
    while (this.people.length && this.people[this.people.length - 1].id >= target) {
      this.release(this.people.pop()!);
    }
    const counts = jobCounts(target, this.data.jobs);
    const t = this.data.founded === null ? Infinity : (nowMs - this.data.founded) / 1000;
    for (let id = 0; id < target; id++) {
      if (this.people[id]?.id === id) continue;
      const p = this.spawn(id, t, first);
      if (!p) break;
      p.job = jobFor(id, counts);
      this.people.splice(id, 0, p);
    }
    for (const p of this.people) {
      p.home = p.id < BASE_PEOPLE ? HALL : (this.homes[(p.id - BASE_PEOPLE) >> 1] ?? HALL);
      const job = jobFor(p.id, counts);
      if (job === p.job) continue;
      p.job = job;
      this.release(p);
      p.carry = false;
      p.loops = 0;
      p.worked = false;
      // Those indoors come out soon; those outside turn to the new job from where they are.
      if (p.doing.kind === 'inside') p.doing.until = Math.min(p.doing.until, this.clock + 0.3 + this.rand() * 1.5);
      else if (!(p.doing.kind === 'walk' && p.doing.goal < 0)) this.think(p);
    }
  }

  /**
   * A new person, or null while they are not here yet (the founders arrive
   * in the jeep). At the start everyone is at home; later, new people walk
   * in from the edge of the country to their new home.
   */
  private spawn(id: number, t: number, first: boolean): Person | null {
    const p: Person = {
      id,
      job: UNEMPLOYED,
      home: HALL,
      x: DOOR[0],
      y: DOOR[1],
      dx: 0,
      dy: 1,
      ox: 0,
      oy: 0,
      doing: { kind: 'inside', building: HALL, until: this.clock + this.rand() * 5 },
      carry: false,
      loops: 0,
      worked: false,
      alpha: 1,
    };
    if (id < BASE_PEOPLE) {
      const exit = this.jeep ? this.jeep.exits[id] : null;
      if (!exit || t > exit.t + 6) return p;
      if (t < exit.t && !this.skipped) return null;
      // Out of the jeep and over to stand by the door.
      const at = jeepAt(this.jeep!, exit.t);
      const seat = at && !this.skipped ? seatAt(at, exit.seat) : exit.spot;
      const gone = Math.max(0, t - exit.t);
      const len = Math.hypot(exit.spot[0] - seat[0], exit.spot[1] - seat[1]);
      const k = Math.min(1, len ? (gone * PACE) / len : 1);
      p.x = seat[0] + (exit.spot[0] - seat[0]) * k;
      p.y = seat[1] + (exit.spot[1] - seat[1]) * k;
      p.doing = {
        kind: 'walk',
        path: [[p.x, p.y], exit.spot],
        at: 1,
        version: this.version,
        goal: -1,
        end: exit.spot,
        then: { kind: 'idle', stay: 1 + 0.4 * id },
      };
      return p;
    }
    const home = this.homes[(id - BASE_PEOPLE) >> 1];
    if (home === undefined) return p;
    [p.x, p.y] = middle(home);
    p.doing = { kind: 'inside', building: home, until: this.clock + 1 + this.rand() * 6 };
    if (first) return p;
    // A newcomer: from the edge of the country to their home.
    const { dist, prev } = spread(this.ground.cost, home);
    const rim = (TERRITORY_RADIUS - 1.5) ** 2;
    const edges: number[] = [];
    for (let i = 0; i < ZONE_CELLS; i++) {
      if (dist[i] === Infinity) continue;
      const [dc, dr] = cellAt(i);
      if (dc * dc + dr * dr >= rim) edges.push(i);
    }
    const edge = edges.length ? edges[Math.floor(this.rand() * edges.length)] : -1;
    const cells = wayBack(prev, dist, edge);
    if (!cells || cells.length < 2) return p;
    const path = smooth(this.ground.cost, cells);
    [p.x, p.y] = path[0];
    p.alpha = 0;
    p.doing = { kind: 'walk', path, at: 1, version: this.version, goal: home, end: middle(home), then: { kind: 'enter', building: home, stay: 2 + this.rand() * 3 } };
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
        if (p.doing === d) {
          // Keep to the right of the way they walk.
          tx = -p.dy * 0.1;
          ty = p.dx * 0.1;
        }
        break;
    }
    const k = Math.min(1, h * 6);
    p.ox += (tx - p.ox) * k;
    p.oy += (ty - p.oy) * k;
  }

  private move(p: Person, walk: Walk, h: number): void {
    const cell = cellOfPoint(p.x, p.y);
    const pace = (cell >= 0 && this.ground.cost[cell] === COST_ROAD ? ROAD_PACE : PACE) * (p.job === TRANSPORT ? 1.2 : 1);
    let left = pace * h;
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
        walk.at++;
        // The ground changed since the way was planned: plan the rest again from here.
        if (walk.version !== this.version && walk.goal >= 0 && walk.at < walk.path.length && this.plans < PLANS_PER_STEP) {
          this.plans++;
          const rest = this.way(p, walk.goal, walk.end);
          if (rest) {
            walk.path = rest;
            walk.at = 1;
          }
          walk.version = this.version;
        }
      } else {
        p.x += (dx / d) * left;
        p.y += (dy / d) * left;
        left = 0;
      }
    }
    if (walk.at >= walk.path.length) this.arrive(p, walk.then);
  }

  private arrive(p: Person, then: Then): void {
    switch (then.kind) {
      case 'enter':
        if (then.building === HALL || this.homes.includes(then.building) || this.shops.includes(then.building)) {
          p.doing = { kind: 'inside', building: then.building, until: this.clock + then.stay };
        } else this.idle(p, 1);
        break;
      case 'build': {
        const site = this.sites.get(then.site);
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

  private idle(p: Person, seconds: number): void {
    p.doing = { kind: 'idle', until: this.clock + seconds };
  }

  /** Decides what a person does next. */
  private think(p: Person): void {
    if (this.plans >= PLANS_PER_STEP) {
      // A busy moment: decide in a moment.
      this.idle(p, 0.1 + this.rand() * 0.2);
      return;
    }
    const r = this.rand();
    switch (p.job) {
      case BUILDING: {
        const site = this.claim(p);
        if (site >= 0) {
          if (this.go(p, site, middle(site), { kind: 'build', site })) return;
          // Cannot get there: leave it for a while.
          const s = this.sites.get(site)!;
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
          if (!this.go(p, DOOR_CELL, DOOR, { kind: 'pickup' })) this.stroll(p, 3);
          return;
        }
        const busy = [...this.sites].filter(([, s]) => s.by >= 0).map(([i]) => i);
        const targets = this.shops.length ? this.shops : busy.length ? busy : this.roads;
        const to = targets.length ? targets[Math.floor(r * targets.length)] : this.near(p, 6);
        if (to < 0 || !this.go(p, to, middle(to), { kind: 'drop' })) {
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
        const ok =
          shop === HALL
            ? this.go(p, DOOR_CELL, DOOR, { kind: 'enter', building: HALL, stay })
            : this.go(p, shop, middle(shop), { kind: 'enter', building: shop, stay });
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
          if (!this.go(p, shop, middle(shop), { kind: 'enter', building: shop, stay: 3 + this.rand() * 3 })) this.stroll(p, 6);
        } else this.stroll(p, 6);
      }
    }
  }

  /** Home for a while: the town hall or their own home. */
  private rest(p: Person, seconds: number): void {
    const ok =
      p.home === HALL
        ? this.go(p, DOOR_CELL, DOOR, { kind: 'enter', building: HALL, stay: seconds })
        : this.go(p, p.home, middle(p.home), { kind: 'enter', building: p.home, stay: seconds });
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
    p.doing = { kind: 'walk', path, at: 1, version: this.version, goal, end, then };
    return true;
  }

  /** The way from where a person is to a cell and on to `end`, or null. */
  private way(p: Person, goal: number, end: Point): Point[] | null {
    const from = this.startCell(p);
    if (from < 0) return null;
    const cells = from === goal ? [goal] : route(this.ground.cost, from, goal);
    if (!cells) return null;
    const path = cells.length > 1 ? smooth(this.ground.cost, cells) : [middle(goal)];
    path[0] = [p.x, p.y];
    const last = path[path.length - 1];
    if (path.length === 1 || Math.hypot(last[0] - end[0], last[1] - end[1]) > 1e-3) path.push(end);
    return path;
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

/** The job of person `id` when the counts are [unemployed, transport, building, workers]: by turn, in that order. */
function jobFor(id: number, [, transport, build, work]: [number, number, number, number]): Job {
  if (id < transport) return TRANSPORT;
  if (id < transport + build) return BUILDING;
  if (id < transport + build + work) return WORKERS;
  return UNEMPLOYED;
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
