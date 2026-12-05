import {
  aroundTable,
  avoidBuildings,
  boxOf,
  depthIn,
  doorwayOf,
  frontOf,
  HALL_BOX,
  hallSpot,
  type Rect,
  roomOf,
  spotIn,
  workSpot,
} from './buildings';
import { planHomes, random } from './homes';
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
import {
  type Building,
  farmOf,
  FIELD,
  FIELD_SOWN,
  footprint,
  HOME_PART,
  homeKind,
  homeRoom,
  type Layout,
  layoutOf,
  RESIDENTIAL,
  ROAD,
  ROAD_PLAN,
  ZONE_CELLS,
  type ZoneGrid,
} from './zones';

// People: the population of a country, each one walking about on their own.
// The four founders arrive in a jeep with no job. The player gives jobs in the
// town hall window, and people take a new job on in the town hall itself:
// they walk in and come out as builders, carriers or workers. Builders build
// planned road and farms, and homes on residential plots for whoever has no
// home yet; carriers take goods from the town hall to shops and building
// sites; workers work in shops (or in the town hall), or on a farm when the
// player puts one there, tilling its fields; the unemployed stroll about.
// They cross open land wherever they like, but take roads when they have
// somewhere to be, go inside buildings, where they are hidden under the
// roof, and step out of each other's way.
//
// Every player's browser runs its own copy, so people only look the same
// for everyone in broad strokes; what lasts (a finished road, a new home, a
// sown field) is stored by the owner's browser and reaches everyone through
// the database.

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
/** The most people the database lets a job have. */
export const MAX_PEOPLE = 60;
/** The town hall, as somebody's home or a building to be inside. */
export const HALL = -1;
/** Not inside any building. */
const NOWHERE = -2;
/** Seconds of one person's work: a cell of road, a cell of a building (a home or a farm), and a field. */
export const BUILD_ROAD = 10;
export const BUILD_CELL = 15;
export const TILL_FIELD = 10;
/** How big people are, in cells: the same out of doors, indoors and in the jeep. */
export const PERSON_RADIUS = 0.115;
/** How close two people come before they step out of each other's way. */
const PERSONAL_SPACE = 2 * PERSON_RADIUS + 0.03;
/** Walking pace in cells a second: on open land, on a road (a tenth faster), and indoors. */
const PACE = 1;
const ROAD_PACE = 1.1 * PACE;
const INDOOR_PACE = 0.6 * PACE;
/** Ways planned per country per step, so a busy moment is spread over a few frames. */
const PLANS_PER_STEP = 6;
/** A finished building site waits this long for the database to say so before builders take it on again. */
const CONFIRM_SECONDS = 30;
/** Most builders on one building site. */
const MAX_CREW = 4;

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
  /** Building, or working a field. */
  work: boolean;
  /** Fades in when they first appear. */
  alpha: number;
  /** How far inside a building (0 out of doors, 1 well in): under its roof they are hidden. */
  inside: number;
  /** How high they are in their step (0–1), while they walk. */
  bob: number;
}

/** A home being built, or waiting for builders: where, how big, how far along. */
export interface HomeSite {
  anchor: number;
  w: number;
  h: number;
  progress: number;
}

/** A country as it should be drawn at a moment. */
export interface TownView {
  /** Everyone, out of doors and in. */
  walkers: Walker[];
  /** Work under way: a cell of road or a field by its cell, a farm by its north-west cell → share done (0–1). */
  progress: Map<number, number>;
  /** Homes the builders will put up, and how far along they are. */
  homeSites: HomeSite[];
  /** The jeep of the founding, while it is in the country. */
  jeep: JeepView | null;
  /** Which side of the town hall its door is on. */
  door: Side;
}

/** A change to a hall's grid: cell `index` turns from `from` to `to`. */
export interface CellChange {
  index: number;
  from: number;
  to: number;
}

type Then =
  | { kind: 'enter'; building: number; stay: number }
  | { kind: 'stay'; building: number; stay: number }
  | { kind: 'out' }
  | { kind: 'build'; site: string }
  | { kind: 'idle'; stay: number }
  | { kind: 'tend'; stay: number }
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

type Doing =
  | Walk
  | { kind: 'inside'; building: number; until: number }
  | { kind: 'idle'; until: number }
  | { kind: 'tend'; until: number }
  | { kind: 'build'; site: string };

interface Person {
  id: number;
  /** The job they do, the job they are given (taken on in the town hall), and the one they last set off to take on. */
  job: Job;
  want: Job;
  seen: Job;
  /** A home (its north-west cell), or HALL. */
  home: number;
  /** The farm (its north-west cell) a worker works on, or -1. */
  farm: number;
  x: number;
  y: number;
  /** Way they face, and their drawn sideways step off the line they walk (to the right, so people pass each other). */
  dx: number;
  dy: number;
  ox: number;
  oy: number;
  /** How far others have pushed them aside (drawn only). */
  cx: number;
  cy: number;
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
  kind: 'road' | 'home' | 'farm' | 'field';
  /** The cell (road, a field) or the north-west cell (a building), and its size in cells. */
  anchor: number;
  dc: number;
  dr: number;
  w: number;
  h: number;
  /** Seconds of one person's work it takes, and the share done. */
  seconds: number;
  progress: number;
  /** Who works on it, and how many can at once. */
  by: number[];
  room: number;
  /** When it was finished here (0: not yet), and until when nobody takes it on (it could not be reached). */
  doneAt: number;
  skipUntil: number;
  /** A field: the farm (its north-west cell) whose worker tills it; -1 for anything else. */
  farm: number;
}

/** What a Town needs to know about its country. */
export interface TownData {
  zones: ZoneGrid | null;
  jobs: Partial<Jobs> | null;
  /** When the country was founded (server milliseconds), if known. */
  founded: number | null;
}

const siteKey = (kind: Site['kind'], anchor: number, w = 1, h = 1) => `${kind}:${anchor}:${w}x${h}`;

/**
 * The people of one country, stepped forward in time as it is drawn. `owner`
 * is set in the browser of the country's player: only there do finished
 * building sites get stored, through `onComplete`.
 */
export class Town {
  private people: Person[] = [];
  private data: TownData = { zones: null, jobs: null, founded: null };
  private ground: Ground;
  private layout: Layout = layoutOf(null);
  private landVersion = -1;
  /** Changes with the ground; walks planned on an older one are planned again. */
  private version = 0;
  private sites = new Map<string, Site>();
  private homes: Building[] = [];
  private shops: Building[] = [];
  private roads: number[] = [];
  /** Each farm's fields (by the farm's north-west cell): marked and sown. */
  private fields = new Map<number, { marked: number[]; sown: number[] }>();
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
    private readonly onComplete: (changes: CellChange[]) => void = () => {},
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
    const layout = (this.layout = layoutOf(zones));
    this.homes = layout.buildings.filter((b) => b.kind === 'home');
    this.shops = layout.buildings.filter((b) => b.kind === 'shop');
    this.roads = [];
    this.fields = new Map();
    const sites = new Map<string, Site>();
    const keep = (kind: Site['kind'], anchor: number, w: number, h: number, seconds: number, room: number, farm = -1) => {
      const key = siteKey(kind, anchor, w, h);
      const [dc, dr] = cellAt(anchor);
      sites.set(key, this.sites.get(key) ?? { kind, anchor, dc, dr, w, h, seconds, progress: 0, by: [], room, doneAt: 0, skipUntil: 0, farm });
    };
    for (const b of layout.buildings) {
      if (b.kind !== 'farm') continue;
      if (b.planned) keep('farm', b.anchor, b.w, b.h, BUILD_CELL * b.w * b.h, Math.min(MAX_CREW, b.w * b.h));
      else this.fields.set(b.anchor, { marked: [], sown: [] });
    }
    const free = new Uint8Array(ZONE_CELLS);
    for (let i = 0; i < ZONE_CELLS; i++) {
      const kind = zones ? zones[i] : 0;
      if (kind === ROAD) this.roads.push(i);
      else if (kind === ROAD_PLAN) keep('road', i, 1, 1, BUILD_ROAD, 1);
      else if (kind === RESIDENTIAL && this.ground.cost[i]) free[i] = 1;
      else if (kind === FIELD || kind === FIELD_SOWN) {
        const farm = farmOf(layout, i);
        const field = farm >= 0 ? this.fields.get(layout.buildings[farm].anchor) : undefined;
        if (!field) continue;
        if (kind === FIELD_SOWN) field.sown.push(i);
        else {
          field.marked.push(i);
          keep('field', i, 1, 1, TILL_FIELD, 1, layout.buildings[farm].anchor);
        }
      }
    }
    // Homes go up for whoever has none: those under way carry on while they
    // are still needed and their plots are still open, and the rest are
    // planned on the plots nearest the town hall.
    let need = Math.max(0, population() - this.homes.reduce((n, b) => n + homeRoom(b), 0));
    const going = [...this.sites.values()].filter((s) => s.kind === 'home' && s.progress > 0).sort((a, b) => b.progress - a.progress);
    for (const s of going) {
      const cells = footprint(s.anchor, s.w, s.h);
      if (!cells || s.w * s.h > need || cells.some((i) => !free[i])) continue;
      for (const i of cells) free[i] = 0;
      need -= s.w * s.h;
      sites.set(siteKey('home', s.anchor, s.w, s.h), s);
    }
    for (const plan of planHomes(free, need, hashString(this.hall.key))) {
      keep('home', plan.anchor, plan.w, plan.h, BUILD_CELL * plan.w * plan.h, Math.min(MAX_CREW, plan.w * plan.h));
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
      this.makeRoom(h);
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
        x: p.x + p.ox + p.cx,
        y: p.y + p.oy + p.cy,
        job: p.job,
        carry: p.carry,
        work: p.doing.kind === 'build' || p.doing.kind === 'tend',
        alpha: p.alpha,
        inside: Math.min(1, this.depth(p.x, p.y) / 0.12),
        bob: moving ? Math.abs(Math.sin(p.walked * Math.PI * 2.4)) * Math.min(1, p.speed / PACE) : 0,
      });
    }
    const progress = new Map<number, number>();
    const homeSites: HomeSite[] = [];
    for (const site of this.sites.values()) {
      if (site.kind === 'home') homeSites.push({ anchor: site.anchor, w: site.w, h: site.h, progress: site.progress });
      else if (site.progress > 0) progress.set(site.anchor, site.progress);
    }
    return { walkers, progress, homeSites, jeep: this.jeepView(nowMs), door: this.ground.door.side };
  }

  /** How many people live here now. */
  get count(): number {
    return this.people.length;
  }

  /** Who lives in the home at `anchor`, and how many of them are in it now. */
  residents(anchor: number): { living: number; in: number } {
    let living = 0;
    let inside = 0;
    for (const p of this.people) {
      if (p.home !== anchor) continue;
      living++;
      if (p.place === anchor && this.depth(p.x, p.y) > 0) inside++;
    }
    return { living, in: inside };
  }

  /** Whether someone works on the farm at `anchor` now. */
  farmWorker(anchor: number): boolean {
    return this.people.some((p) => p.farm === anchor && p.job === WORKERS);
  }

  /** Everyone by id: where they are, their job and the one they are given, their home and farm, and whether they are indoors (for tests). */
  snapshot(): { id: number; x: number; y: number; job: Job; want: Job; home: number; farm: number; inside: boolean; work: boolean }[] {
    return this.people.map((p) => ({
      id: p.id,
      x: p.x,
      y: p.y,
      job: p.job,
      want: p.want,
      home: p.home,
      farm: p.farm,
      inside: this.depth(p.x, p.y) > 0,
      work: p.doing.kind === 'build' || p.doing.kind === 'tend',
    }));
  }

  /** Where everyone is drawn, pushed aside by others (for tests). */
  drawn(): Point[] {
    return this.people.map((p) => [p.x + p.ox + p.cx, p.y + p.oy + p.cy]);
  }

  /** The building that stands (built, not planned) on a cell, or null. */
  private builtAt(i: number): Building | null {
    const k = i >= 0 ? this.layout.at[i] : -1;
    const b = k >= 0 ? this.layout.buildings[k] : null;
    return b && !b.planned ? b : null;
  }

  /** The building whose north-west cell is `anchor`, if it still stands there. */
  private building(anchor: number): Building | null {
    const b = this.builtAt(anchor);
    return b && b.anchor === anchor ? b : null;
  }

  /** How far a point is inside a building (the town hall, a home, a shop or a farm), in cells; 0 out of doors. */
  private depth(x: number, y: number): number {
    const hall = depthIn(HALL_BOX, 0, 0, x, y);
    if (hall > 0) return hall;
    const b = this.builtAt(cellOfPoint(x, y));
    return b ? depthIn(boxOf(b), b.dc, b.dr, x, y) : 0;
  }

  /** The room the building on cell (dc, dr) takes, to walk round; null for any other cell. */
  private readonly roomAt = (dc: number, dr: number): Rect | null => {
    const b = this.builtAt(cellIndex(dc, dr));
    return b ? roomOf(b.dc, b.dr, boxOf(b)) : null;
  };

  // Population, homes and jobs

  private planJeep(nowMs: number): void {
    const founded = this.data.founded;
    if (founded === null || nowMs - founded > 30_000) return;
    this.jeep = planJeep(this.ground, hashString(this.hall.key));
  }

  /** Brings in the founders as they arrive, has people take on the jobs they are given, and sends workers to the farms that want them. */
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
    this.farmHands();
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

  /** Workers for the farms the player gave one: the first workers there are, one a farm, those already on a farm staying there. */
  private farmHands(): void {
    const farms = this.layout.buildings.filter((b) => b.kind === 'farm' && b.worked && !b.planned).map((b) => b.anchor);
    const workers = this.people.filter((p) => p.job === WORKERS);
    const left = new Set(farms);
    const hands = new Map<Person, number>();
    for (const p of workers) {
      if (left.has(p.farm)) {
        hands.set(p, p.farm);
        left.delete(p.farm);
      }
    }
    for (const p of workers) {
      if (hands.has(p) || !left.size) continue;
      const farm = left.values().next().value as number;
      hands.set(p, farm);
      left.delete(farm);
    }
    for (const p of this.people) {
      const farm = hands.get(p) ?? -1;
      if (farm === p.farm) continue;
      p.farm = farm;
      // Off a field of another farm, or off to the new one.
      const d = p.doing;
      const site = d.kind === 'build' ? this.sites.get(d.site) : d.kind === 'walk' && d.then.kind === 'build' ? this.sites.get(d.then.site) : undefined;
      if (site?.kind === 'field' || d.kind === 'tend' || (d.kind === 'idle' && p.job === WORKERS)) {
        this.release(p);
        this.idle(p, 0.2 + this.rand() * 0.5);
      }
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
    for (const h of this.homes) room.set(h.anchor, homeRoom(h));
    for (const p of this.people) {
      const left = room.get(p.home);
      if (left) room.set(p.home, left - 1);
      else p.home = HALL;
    }
    for (const p of this.people) {
      if (p.home !== HALL) continue;
      const home = this.homes.find((h) => (room.get(h.anchor) ?? 0) > 0);
      if (!home) break;
      room.set(home.anchor, room.get(home.anchor)! - 1);
      p.home = home.anchor;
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
      farm: -1,
      x: 0,
      y: 0,
      dx: 0,
      dy: 1,
      ox: 0,
      oy: 0,
      cx: 0,
      cy: 0,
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

  /** Lets go of the building site or field a person had. */
  private release(p: Person): void {
    for (const site of this.sites.values()) {
      const k = site.by.indexOf(p.id);
      if (k >= 0) site.by.splice(k, 1);
    }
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
      case 'tend':
        if (this.clock >= d.until) this.think(p);
        break;
      case 'build': {
        const site = this.sites.get(d.site);
        if (!site || !site.by.includes(p.id) || site.doneAt) {
          this.think(p);
          break;
        }
        // Everyone on a site adds their share: two builders build twice as fast.
        site.progress = Math.min(1, site.progress + h / site.seconds);
        if (site.progress >= 1) {
          this.finish(site);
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

  /** A building site or field is done: the owner's browser stores what now stands there. */
  private finish(site: Site): void {
    site.by = [];
    site.doneAt = this.clock;
    const zones = this.data.zones;
    if (!this.owner || !zones) return;
    const changes: CellChange[] = [];
    if (site.kind === 'road') changes.push({ index: site.anchor, from: ROAD_PLAN, to: ROAD });
    else if (site.kind === 'field') changes.push({ index: site.anchor, from: FIELD, to: FIELD_SOWN });
    else if (site.kind === 'farm') changes.push({ index: site.anchor, from: zones[site.anchor], to: zones[site.anchor] + 2 });
    else {
      for (const i of footprint(site.anchor, site.w, site.h) ?? []) {
        changes.push({ index: i, from: RESIDENTIAL, to: i === site.anchor ? homeKind(site.w, site.h) : HOME_PART });
      }
    }
    this.onComplete(changes);
  }

  private move(p: Person, walk: Walk, h: number): void {
    const cell = cellOfPoint(p.x, p.y);
    const indoors = walk.then.kind === 'stay' || walk.then.kind === 'out';
    let target = indoors ? INDOOR_PACE : cell >= 0 && this.ground.cost[cell] === COST_ROAD ? ROAD_PACE : PACE;
    // Easing off over the last few steps, and speeding up gently from a standstill.
    const [nx, ny] = walk.path[Math.min(walk.at, walk.path.length - 1)];
    const rest = Math.hypot(nx - p.x, ny - p.y) + walk.tail[Math.min(walk.at, walk.path.length - 1)];
    target *= Math.min(1, 0.35 + rest / 0.5);
    // Slower behind someone in the way.
    target *= this.wayAhead(p);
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

  /**
   * How freely a person can walk on (1 clear, down to 0.3): someone standing
   * or slower right in front of them holds them up until they get round.
   */
  private wayAhead(p: Person): number {
    let k = 1;
    const px = p.x + p.ox + p.cx;
    const py = p.y + p.oy + p.cy;
    for (const q of this.people) {
      if (q === p || q.alpha < 0.05) continue;
      const rx = q.x + q.ox + q.cx - px;
      const ry = q.y + q.oy + q.cy - py;
      const along = rx * p.dx + ry * p.dy;
      if (along <= 0 || along > 0.45) continue;
      if (Math.abs(rx * p.dy - ry * p.dx) > PERSONAL_SPACE * 0.8) continue;
      // Someone ahead going the same way at least as fast is no hindrance.
      const going = q.doing.kind === 'walk' && q.speed > 0.05;
      if (going && q.dx * p.dx + q.dy * p.dy > 0.5 && q.speed >= p.speed * 0.9) continue;
      k = Math.min(k, Math.max(0.3, (along - PERSONAL_SPACE * 0.8) / 0.25));
    }
    return k;
  }

  /**
   * People do not walk through each other: whoever comes too close to someone
   * is pushed aside, those on the move more than those standing still, and
   * eases back onto their way once there is room. Only people on the same side
   * of a wall meet.
   */
  private makeRoom(h: number): void {
    const n = this.people.length;
    if (n < 2) return;
    const inside = this.people.map((p) => this.depth(p.x, p.y) > 0);
    const touching = new Uint8Array(n);
    const k = Math.min(1, h * 12);
    // Twice over, so a crowd sorts itself out too.
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < n; i++) {
        const a = this.people[i];
        if (a.alpha < 0.05) continue;
        for (let j = i + 1; j < n; j++) {
          const b = this.people[j];
          if (b.alpha < 0.05 || inside[i] !== inside[j]) continue;
          let dx = a.x + a.ox + a.cx - (b.x + b.ox + b.cx);
          let dy = a.y + a.oy + a.cy - (b.y + b.oy + b.cy);
          const d2 = dx * dx + dy * dy;
          if (d2 >= PERSONAL_SPACE * PERSONAL_SPACE) continue;
          touching[i] = touching[j] = 1;
          let d = Math.sqrt(d2);
          const gap = PERSONAL_SPACE - d;
          if (d < 1e-4) {
            // Right on top of each other: apart in a way of their own.
            const angle = (a.id * 7 + b.id * 3) * 0.9;
            dx = Math.cos(angle);
            dy = Math.sin(angle);
            d = 1;
          }
          const push = (gap * k) / d;
          // A little to one side as well, so a crowd spreads out round them rather than into a line.
          const turn = (a.id + b.id) % 2 ? 0.3 : -0.3;
          const px = (dx - dy * turn) * push;
          const py = (dy + dx * turn) * push;
          const wa = a.doing.kind === 'walk' ? 1 : 0.35;
          const wb = b.doing.kind === 'walk' ? 1 : 0.35;
          const sa = wa / (wa + wb);
          a.cx += px * sa;
          a.cy += py * sa;
          b.cx -= px * (1 - sa);
          b.cy -= py * (1 - sa);
        }
      }
    }
    const back = Math.min(1, h * 1.5);
    for (let i = 0; i < n; i++) {
      const p = this.people[i];
      // Back onto their way once nobody is in it.
      if (!touching[i]) {
        p.cx -= p.cx * back;
        p.cy -= p.cy * back;
      }
      // Indoors there is little room to step aside.
      const most = inside[i] ? 0.06 : 0.36;
      const len = Math.hypot(p.cx, p.cy);
      if (len > most) {
        p.cx *= most / len;
        p.cy *= most / len;
      }
    }
  }

  private arrive(p: Person, then: Then): void {
    switch (then.kind) {
      case 'enter': {
        const b = then.building === HALL ? null : this.building(then.building);
        if (then.building !== HALL && !b) {
          this.idle(p, 1);
          break;
        }
        // In through the door to a free place inside.
        const spot = this.takeSpot(p, then.building);
        let path: Point[];
        if (!b) {
          const door = this.ground.door;
          path = curve([[p.x, p.y], door.in, ...aroundTable(door.in, spot), spot], 0.3);
        } else path = curve([[p.x, p.y], doorwayOf(b), spot], 0.12);
        p.doing = this.walk(path, -1, spot, { kind: 'stay', building: then.building, stay: then.stay });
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
        if (site && site.by.includes(p.id) && !site.doneAt) p.doing = { kind: 'build', site: then.site };
        else this.think(p);
        break;
      }
      case 'idle':
        this.idle(p, then.stay);
        break;
      case 'tend':
        p.speed = 0;
        p.doing = { kind: 'tend', until: this.clock + then.stay };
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
    const b = this.building(building);
    if (!b) {
      // It is gone: they are out already.
      this.think(p);
      return;
    }
    const front = frontOf(b);
    p.doing = this.walk(curve([[p.x, p.y], doorwayOf(b), front], 0.12), -1, front, { kind: 'out' });
  }

  /** A free place inside a building, taken for a person. */
  private takeSpot(p: Person, building: number): Point {
    const used = new Set<number>();
    for (const q of this.people) if (q !== p && q.place === building) used.add(q.spot);
    let k = 0;
    while (used.has(k)) k++;
    p.place = building;
    p.spot = k;
    const b = building === HALL ? null : this.building(building);
    return b ? spotIn(b, k) : hallSpot(k);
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
        const claimed = this.claim(p, false);
        if (claimed) {
          if (this.goWork(p, claimed)) return;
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
        // Goods for the shops, or for builders at work.
        const busy = [...this.sites.values()].filter((s) => s.by.length && s.kind !== 'field');
        let ok = false;
        if (this.shops.length) {
          const shop = this.shops[Math.floor(r * this.shops.length)];
          ok = this.go(p, this.doorCell(shop), frontOf(shop), { kind: 'drop' });
        } else if (busy.length) {
          const site = busy[Math.floor(r * busy.length)];
          const at: Point = site.kind === 'road' ? middle(site.anchor) : [site.dc + site.w / 2, site.dr + site.h - 0.3];
          ok = this.go(p, cellOfPoint(at[0], at[1]), at, { kind: 'drop' });
        } else {
          const to = this.roads.length ? this.roads[Math.floor(r * this.roads.length)] : this.near(p, 6);
          ok = to >= 0 && this.go(p, to, middle(to), { kind: 'drop' });
        }
        if (!ok) {
          p.carry = false;
          this.idle(p, 1);
        }
        return;
      }
      case WORKERS: {
        if (p.farm >= 0 && this.farmWork(p, r)) return;
        if (p.worked) {
          p.worked = false;
          this.rest(p, 8 + this.rand() * 5);
          return;
        }
        p.worked = true;
        const stay = 16 + this.rand() * 10;
        const shop = this.shops.length ? this.shops[p.id % this.shops.length] : null;
        const ok = shop ? this.go(p, this.doorCell(shop), frontOf(shop), { kind: 'enter', building: shop.anchor, stay }) : this.enterHall(p, stay);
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
          if (!this.go(p, this.doorCell(shop), frontOf(shop), { kind: 'enter', building: shop.anchor, stay: 3 + this.rand() * 3 })) this.stroll(p, 6);
        } else this.stroll(p, 6);
      }
    }
  }

  /**
   * A day on the farm: tilling and sowing the farm's marked fields one by
   * one, and once they are all sown, tending the crops and working in the
   * barn, with a rest at home now and then. False when there is no farm.
   */
  private farmWork(p: Person, r: number): boolean {
    const farm = this.building(p.farm);
    if (!farm) return false;
    const field = this.claim(p, true);
    if (field) {
      if (this.goWork(p, field)) return true;
      this.idle(p, 1);
      return true;
    }
    if (p.worked) {
      p.worked = false;
      this.rest(p, 8 + this.rand() * 5);
      return true;
    }
    p.worked = true;
    const sown = this.fields.get(farm.anchor)?.sown ?? [];
    if (sown.length && r < 0.65) {
      const cell = sown[Math.floor(this.rand() * sown.length)];
      if (this.go(p, cell, jitter(middle(cell), this.rand), { kind: 'tend', stay: 4 + this.rand() * 3 })) return true;
    }
    if (!this.go(p, this.doorCell(farm), frontOf(farm), { kind: 'enter', building: farm.anchor, stay: 10 + this.rand() * 6 })) this.stroll(p, 3);
    return true;
  }

  /** Sets off to work on a site just taken; false (and the site left for a while) when it cannot be reached. */
  private goWork(p: Person, site: Site): boolean {
    const k = Math.max(0, site.by.indexOf(p.id));
    // Road is built and fields tilled standing on them; a building from along its edges.
    const at: Point = site.kind === 'road' || site.kind === 'field' ? jitter(middle(site.anchor), this.rand, 0.3) : workSpot(site, k);
    if (this.go(p, cellOfPoint(at[0], at[1]), at, { kind: 'build', site: siteKey(site.kind, site.anchor, site.w, site.h) })) return true;
    // Cannot get there: leave it for a while.
    this.release(p);
    site.skipUntil = this.clock + 20;
    return false;
  }

  /** The cell in front of a building's door. */
  private doorCell(b: Building): number {
    const [x, y] = frontOf(b);
    return cellOfPoint(x, y);
  }

  /** Into the town hall for a while. */
  private enterHall(p: Person, seconds: number): boolean {
    const door = this.ground.door;
    return this.go(p, door.cell, door.out, { kind: 'enter', building: HALL, stay: seconds });
  }

  /** Home for a while: their own home, or the town hall while they have none. */
  private rest(p: Person, seconds: number): void {
    const home = p.home === HALL ? null : this.building(p.home);
    const ok = home ? this.go(p, this.doorCell(home), frontOf(home), { kind: 'enter', building: home.anchor, stay: seconds }) : this.enterHall(p, seconds);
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
      // Open ground or road, not into a building or over the fields.
      if (i >= 0 && this.ground.cost[i] && this.ground.cost[i] <= 6) return i;
    }
    return -1;
  }

  /**
   * Takes the nearest building site with room for one more builder (or, for
   * a farm's worker, the nearest field of their farm still to till); null
   * when there is none. Sites others already work on come a little first, so
   * homes get finished one by one.
   */
  private claim(p: Person, field: boolean): Site | null {
    let best: Site | null = null;
    let bestD = Infinity;
    for (const site of this.sites.values()) {
      if ((site.kind === 'field') !== field || (field && site.farm !== p.farm)) continue;
      const mine = site.by.includes(p.id);
      if (!mine && site.by.length >= site.room) continue;
      if (site.doneAt && this.clock - site.doneAt < CONFIRM_SECONDS) continue;
      if (site.skipUntil > this.clock) continue;
      const x = site.dc + site.w / 2;
      const y = site.dr + site.h / 2;
      let d = (x - p.x) ** 2 + (y - p.y) ** 2;
      // Planned road a little before homes: the player drew it to be used.
      if (site.kind === 'road') d *= 0.7;
      if (site.by.length && !mine) d *= 0.6;
      if (d < bestD) {
        bestD = d;
        best = site;
      }
    }
    if (best && !best.by.includes(p.id)) {
      this.release(p);
      best.by.push(p.id);
      best.doneAt = 0;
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

  /**
   * The way from where a person is to a cell and on to `end`, with its corners
   * rounded, or null. Buildings are walked round, not through.
   */
  private way(p: Person, goal: number, end: Point): Point[] | null {
    const from = this.startCell(p);
    if (from < 0 || goal < 0) return null;
    const cells = from === goal ? [goal] : route(this.ground.cost, from, goal);
    if (!cells) return null;
    const path = cells.length > 1 ? smooth(this.ground.cost, cells) : [middle(goal)];
    path[0] = [p.x, p.y];
    // The middle of a building's cell may be inside it: they go straight to its door instead.
    if (this.builtAt(goal) && path.length > 1) path.pop();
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
    private readonly onComplete: (hallKey: string, changes: CellChange[]) => void,
  ) {}

  town(hall: { key: string; col: number; row: number }, owner: boolean): Town {
    let town = this.towns.get(hall.key);
    if (!town || town.owner !== owner || town.hall.col !== hall.col || town.hall.row !== hall.row) {
      town = new Town(hall, owner, this.code, (changes) => this.onComplete(hall.key, changes));
      this.towns.set(hall.key, town);
    }
    return town;
  }

  /** The town of a hall, if it has been made. */
  peek(key: string): Town | null {
    return this.towns.get(key) ?? null;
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
function jitter([x, y]: Point, rand: () => number, spread = 0.5): Point {
  return [x + (rand() - 0.5) * spread, y + (rand() - 0.5) * spread];
}
