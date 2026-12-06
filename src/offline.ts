import { copyCrops, type Crops, cutKind, GATHER_SEED, GROW_SECONDS, HARVEST_UNIT, noCrops, PLANTS, unitsOf, WILD_REGROW } from './crops';
import { gatherKindOf, type GatherGrid } from './gather';
import { itemCount, type Items, LOG, SEED } from './items';
import { cellAt, middle, type Point } from './routes';
import { planSites, siteChanges, siteKey, type SitePlan } from './sites';
import { doorCells, Stock, STORE_GROUND } from './stock';
import { standing } from './trees';
import type { Quotas } from './stores';
import { CHOP_TREE, jobCounts, type Jobs, PACE, SOW_FIELD } from './work';
import { WAY_ROAD, wayFell, wayTrees } from './ways';
import {
  type Building,
  farmOf,
  FIELD_SOWN,
  FIELD_TO_SOW,
  keepsTrees,
  layoutOf,
  ROAD,
  ROAD_PLAN,
  sawReach,
  SLOTS,
  treeMask,
  ZONE_CELLS,
  type ZoneGrid,
} from './zones';

// While nobody watches a country (its player away, their browser closed or
// the tab hidden) its people go on working. When the player is back, their
// people live through the last few minutes of it step by step (see
// Town.goOn), but walking every step of every person for hours would take
// far too long, so for anything before that their browser reckons what got
// done meanwhile, job by job: builders clear the ground and build, the
// workers of farms till, sow a seed at a time (from where it lies or from
// wild wheat) and cut the ripe wheat, the wheat grows, sawmills' workers fell,
// carriers stack things in the warehouses, and everyone treads the planned
// road. It keeps to the rules the people themselves follow (what gets built
// first, where things go down, that a full yard stops the work) in steps of
// a few seconds of work, and stops as soon as there is nothing left to do.

/** The longest time away that is caught up on: a week. */
export const MAX_AWAY = 7 * 24 * 3600;
/** Share of a builder's or farm worker's time spent at work, the rest walking to it. */
const EFF = 0.75;
/** Cells of planned road one person treads into road a second, on average. */
const TREAD_RATE = 0.005;
/** Seconds to pick something up, and to put it down. */
const HANDLE = 1;
/** Most milliseconds the reckoning may take; whatever is left after that is not caught up on. */
const BUDGET_MS = 400;

/** A country as it was left. */
export interface Away {
  zones: ZoneGrid | null;
  felled: Uint8Array | null;
  items: Items | null;
  /** Workers wanted in each working building's slots, by its north-west cell. */
  staff: Map<number, number> | null;
  jobs: Partial<Jobs> | null;
  people: number;
  /** Decides how people pair up into households (see planHomes). */
  seed: number;
  /** Trees growing on each cell, by index: before any were felled or cleared away, none outside the territory. */
  grown: Uint8Array;
  /** Open flat land, by index. */
  flat: (i: number) => boolean;
  /** The cell in front of the town hall's door. */
  door: number;
  /** What grows on the fields; per cell how good it is for wheat, and where wild wheat grows; which warehouse each cell belongs to and what each keeps cells for. */
  crops?: Crops | null;
  fert?: Float32Array;
  wild?: Uint8Array;
  stores?: { ids: Uint8Array; quotas: Quotas };
  /** What the player marked to gather on each cell (see gather.ts). */
  gather?: Uint8Array | null;
  /**
   * Planned road past the border (see ways.ts) that people can get to:
   * where each cell is (dc, dr from the hall), nearest by way first, what is
   * on it, and whether it is near enough to carry the logs home from.
   */
  ways?: AwayWays | null;
}

export interface AwayWays {
  cells: Point[];
  values: Uint8Array;
  home: Uint8Array;
}

/** The country after the time away. */
export interface CaughtUp {
  zones: ZoneGrid;
  felled: Uint8Array;
  items: Items;
  crops: Crops;
  /** The planned road past the border after it, cell for cell as it was given (null when there was none to work on). */
  ways: AwayWays | null;
  /** Filled in by the town: the chunks of road it changed, in the database's form (see ways.ts), to store with the rest. */
  wayChunks?: Map<number, string | null>;
  /** The marks to gather after it: those of cells done gone (see gather.ts). */
  gather: GatherGrid | null;
  changed: { zones: boolean; felled: boolean; items: boolean; crops: boolean; ways: boolean; gather: boolean };
  /** Seconds reckoned: the time away, or less when everything was done before it was over. */
  seconds: number;
  /** The time away (seconds, at most MAX_AWAY). */
  away: number;
}

const dist = (a: number, b: number) => {
  const [ax, ay] = middle(a);
  const [bx, by] = middle(b);
  return Math.hypot(ax - bx, ay - by);
};

/** What the people of a country got done in `seconds` while nobody watched. */
export function catchUp(away: Away, seconds: number): CaughtUp {
  const zones = away.zones ? away.zones.slice() : new Uint8Array(ZONE_CELLS);
  const felled = away.felled ? away.felled.slice() : new Uint8Array(ZONE_CELLS);
  const stock = new Stock();
  if (away.items) stock.items = away.items.slice();
  const [idle, carriers, builders, workers] = jobCounts(away.people, away.jobs);
  const total = Math.max(0, Math.min(seconds, MAX_AWAY));
  const tick = Math.max(5, Math.min(60, total / 3000));
  const dcs = new Int8Array(ZONE_CELLS);
  const drs = new Int8Array(ZONE_CELLS);
  for (let i = 0; i < ZONE_CELLS; i++) [dcs[i], drs[i]] = cellAt(i);
  let mask = treeMask(zones);
  const trees = (i: number) => standing(away.grown[i], dcs[i], drs[i], keepsTrees(mask, i), felled[i]);
  const things = (i: number) => itemCount(stock.items[i]);
  const changed = { zones: false, felled: false, items: false, crops: false, ways: false, gather: false };
  const ways = away.ways ? { ...away.ways, values: away.ways.values.slice() } : null;
  /** Cells of planned road past the border people can get to, nearest first (by their place in `ways`). */
  const wayPlan = ways ? ways.cells.map((_, k) => k) : [];
  /** How far a cell past the border is from the town hall's door. */
  const doorAt = middle(away.door);
  const wayDist = (k: number) => Math.hypot(ways!.cells[k][0] + 0.5 - doorAt[0], ways!.cells[k][1] + 0.5 - doorAt[1]);
  const crops: Crops = away.crops ? copyCrops(away.crops) : noCrops();
  /** Wild wheat picked during the time away: until when (seconds into it). */
  const picked = new Map<number, number>();

  let sites: SitePlan[] = [];
  let mills: { b: Building; hands: number; reach: number[] }[] = [];
  let farms: { b: Building; hands: number; fields: number[] }[] = [];
  /** Workers in no working building's slot: they gather what the player marked. */
  let free = 0;
  /** The marks to gather, each gone once its cell is done (its trees felled, then its wild wheat gathered). */
  const gather = away.gather ? away.gather.slice() : null;
  const marked: number[] = [];
  if (gather) for (let i = 0; i < ZONE_CELLS; i++) if (gather[i] === LOG || gather[i] === SEED) marked.push(i);
  const wildHere = (i: number) => !!away.wild?.[i] && zones[i] === 0;
  /** A marked cell done: its wild wheat next if its trees were done, otherwise no mark. */
  const markDone = (i: number) => {
    if (!gather?.[i]) return;
    gather[i] = gather[i] === LOG ? gatherKindOf(0, wildHere(i)) : 0;
    changed.gather = true;
  };
  let stores: number[] = [];
  /** Seconds of work put in and not yet used up, by site (or `mill:<anchor>`, `carry`). */
  const banks = new Map<string, number>();
  /** Seconds of building done on each site whose ground is clear. */
  const built = new Map<string, number>();
  let dirty = true;
  let treadBank = 0;

  const refresh = () => {
    dirty = false;
    const layout = layoutOf(zones);
    mask = treeMask(zones);
    stock.lay(zones, away.flat, doorCells(layout, away.door));
    if (away.stores) stock.layStores(away.stores.ids, away.stores.quotas);
    stores = [];
    for (let i = 0; i < ZONE_CELLS; i++) if (stock.ground[i] === STORE_GROUND) stores.push(i);
    const going = sites
      .filter((s) => s.kind === 'home' && built.has(siteKey(s.kind, s.anchor, s.w, s.h)))
      .map((s) => ({ ...s, progress: (built.get(siteKey(s.kind, s.anchor, s.w, s.h)) ?? 0) / s.seconds }));
    sites = planSites(zones, layout, away.people, away.flat, trees, things, away.seed, going);
    // Builders start from the town hall: the nearest work first.
    sites.sort((a, b) => dist(a.anchor, away.door) - dist(b.anchor, away.door));
    // Workers fill the slots building by building.
    let left = workers;
    mills = [];
    farms = [];
    for (const b of layout.buildings) {
      if ((b.kind !== 'farm' && b.kind !== 'sawmill') || b.planned) continue;
      const hands = Math.min(left, SLOTS, away.staff?.get(b.anchor) ?? (b.worked ? 1 : 0));
      left -= hands;
      if (!hands) continue;
      if (b.kind === 'sawmill') mills.push({ b, hands, reach: sawReach(zones, b) });
      else farms.push({ b, hands, fields: [] });
    }
    free = left;
    for (let i = 0; i < ZONE_CELLS; i++) {
      if (zones[i] !== FIELD_SOWN && zones[i] !== FIELD_TO_SOW) continue;
      const k = farmOf(layout, i);
      const farm = k >= 0 ? farms.find((f) => f.b === layout.buildings[k]) : undefined;
      farm?.fields.push(i);
    }
  };

  /** Where a farm's worker lays down what they cut: by the farm, or anywhere with room. */
  const farmDrop = (b: Building, kind: number, from: number): number => {
    const yard = stock.yardOf(b, kind, trees);
    return yard >= 0 ? yard : stock.dropNear(middle(from)[0], middle(from)[1], kind, trees);
  };

  /** The nearest wild wheat that gives seed at `t` seconds into the time away, or -1. */
  const wildNear = (cell: number, t: number): number => {
    if (!away.wild) return -1;
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < ZONE_CELLS; i++) {
      if (!away.wild[i] || zones[i] !== 0 || (picked.get(i) ?? -1) > t) continue;
      const d = dist(i, cell);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  };

  /** Puts `budget` seconds of work into a site: how many it took (none when nothing can be done there now). */
  const workOn = (site: SitePlan, budget: number): number => {
    const key = siteKey(site.kind, site.anchor, site.w, site.h);
    let bank = (banks.get(key) ?? 0) + budget;
    let did = false;
    for (;;) {
      // The ground first: trees felled, their logs and whatever lies there put down nearby.
      const tree = site.cells.find((i) => trees(i) > 0);
      const thing = tree === undefined && !site.keepThings ? site.cells.find((i) => things(i) > 0) : undefined;
      const from = tree ?? thing;
      if (from !== undefined) {
        const kind = tree !== undefined ? LOG : stock.kind(from);
        const [x, y] = middle(from);
        const to = stock.dropNear(x, y, kind, trees, (i) => !site.cells.includes(i));
        if (to < 0) break;
        did = true;
        const cost = (tree !== undefined ? CHOP_TREE : 0) + (2 * dist(from, to)) / PACE + 2 * HANDLE;
        if (bank < cost) break;
        bank -= cost;
        if (tree !== undefined) {
          felled[tree]++;
          changed.felled = true;
        } else stock.take(from);
        stock.put(to, kind);
        changed.items = true;
        continue;
      }
      if (site.kind === 'clear') break;
      did = true;
      const done = built.get(key) ?? 0;
      if (bank < site.seconds - done) {
        built.set(key, done + bank);
        bank = 0;
        break;
      }
      for (const c of siteChanges(zones, site)) zones[c.index] = c.to;
      changed.zones = true;
      built.delete(key);
      banks.delete(key);
      dirty = true;
      return budget;
    }
    banks.set(key, did ? bank : 0);
    return did ? budget : 0;
  };

  /** The standing tree nearest a sawmill within its reach, or -1. */
  const nearestTree = (mill: { b: Building; reach: number[] }, yardOnly: boolean): number => {
    const x = mill.b.dc + mill.b.w / 2;
    const y = mill.b.dr + mill.b.h / 2;
    let best = -1;
    let bestD = Infinity;
    for (const i of mill.reach) {
      if (trees(i) <= 0 || (yardOnly && !stock.inYard(mill.b, i))) continue;
      const [mx, my] = middle(i);
      const d = Math.hypot(mx - x, my - y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  };

  const started = typeof performance !== 'undefined' ? performance.now() : Date.now();
  let t = 0;
  for (; t < total; t += tick) {
    if (dirty) refresh();
    const h = Math.min(tick, total - t);
    let busy = false;

    // Builders: the nearest site with room first, a few on each.
    let hands = builders * h * EFF;
    for (const site of sites) {
      if (hands <= 1e-6 || dirty) break;
      if (site.kind === 'field' || site.kind === 'sow') continue;
      const used = workOn(site, Math.min(hands, Math.min(site.room, builders) * h * EFF));
      hands -= used;
      if (used) busy = true;
    }

    // Builders left with time to spare fell the trees on road past the border, nearest the town hall first: near home they carry the logs back, further out they leave them by the road and go on to the next.
    if (hands > 1e-6 && ways && wayPlan.length) {
      let bank = (banks.get('ways') ?? 0) + hands;
      let did = false;
      for (const k of wayPlan) {
        let stop = false;
        while (wayTrees(ways.values[k]) > 0) {
          const x = ways.cells[k][0] + 0.5;
          const y = ways.cells[k][1] + 0.5;
          let to = -1;
          let cost = CHOP_TREE + HANDLE + wayDist(k) / (5 * PACE);
          if (ways.home[k]) {
            to = stock.dropNear(x, y, LOG, trees);
            if (to < 0) {
              stop = true;
              break;
            }
            const [tx, ty] = middle(to);
            cost = CHOP_TREE + (2 * Math.hypot(tx - x, ty - y)) / PACE + 2 * HANDLE;
          }
          did = true;
          if (bank < cost) {
            stop = true;
            break;
          }
          bank -= cost;
          ways.values[k] = wayFell(ways.values[k]);
          changed.ways = true;
          if (to >= 0) {
            stock.put(to, LOG);
            changed.items = true;
          }
        }
        if (stop) break;
      }
      banks.set('ways', did ? bank : 0);
      if (did) busy = true;
    }

    // The wheat grows, and ripens.
    for (let i = 0; i < ZONE_CELLS; i++) {
      if (zones[i] !== FIELD_SOWN || crops.units[i] > 0) continue;
      busy = true;
      crops.plants[i] = Math.max(1, crops.plants[i]);
      crops.growth[i] = Math.min(1, crops.growth[i] + h / GROW_SECONDS);
      if (crops.growth[i] >= 1) crops.units[i] = unitsOf(crops.plants[i], away.fert?.[i] || 1);
      changed.crops = true;
    }

    // Farm workers: ripe wheat cut and laid by the farm, marked fields tilled, beds sown a seed at a time with seed fetched or gathered.
    for (const farm of farms) {
      const key = `farm:${farm.b.anchor}`;
      let bank = (banks.get(key) ?? 0) + farm.hands * h * EFF;
      let did = false;
      for (const i of farm.fields) {
        while (crops.units[i] > 0 && zones[i] === FIELD_SOWN) {
          const kind = cutKind(crops.units[i], Math.max(1, crops.plants[i]));
          const to = farmDrop(farm.b, kind, i);
          if (to < 0) break;
          did = true;
          const cost = HARVEST_UNIT + (2 * dist(i, to)) / PACE + 2 * HANDLE;
          if (bank < cost) break;
          bank -= cost;
          stock.put(to, kind);
          crops.units[i]--;
          changed.items = changed.crops = true;
          if (!crops.units[i]) {
            crops.growth[i] = 0;
            crops.plants[i] = 0;
            zones[i] = FIELD_TO_SOW;
            changed.zones = true;
          }
        }
      }
      for (const site of sites) {
        if (bank <= 1e-6 || dirty) break;
        if (site.farm !== farm.b.anchor || site.kind !== 'field') continue;
        const used = workOn(site, Math.min(bank, h * EFF));
        bank -= used;
        if (used) did = true;
      }
      // Beds marked to sow first, then those still short of plants while their wheat grows.
      const short = (i: number) => zones[i] === FIELD_SOWN && !crops.units[i] && crops.growth[i] < 1 && crops.plants[i] < PLANTS;
      const beds = [...farm.fields.filter((i) => zones[i] === FIELD_TO_SOW), ...farm.fields.filter(short)];
      let out = false;
      for (const i of beds) {
        while (!out && !dirty && (zones[i] === FIELD_TO_SOW || short(i))) {
          const seed = stock.freeNear(middle(i)[0], middle(i)[1], SEED);
          const wild = seed < 0 ? wildNear(i, t) : -1;
          if (seed < 0 && wild < 0) {
            out = true;
            break;
          }
          did = true;
          const cost = SOW_FIELD + (seed >= 0 ? (2 * dist(seed, i)) / PACE + HANDLE : GATHER_SEED + (2 * dist(wild, i)) / PACE);
          if (bank < cost) {
            out = true;
            break;
          }
          bank -= cost;
          if (seed >= 0) {
            stock.take(seed);
            changed.items = true;
          } else {
            picked.set(wild, t + WILD_REGROW);
            if (gather?.[wild] === SEED) markDone(wild);
          }
          if (zones[i] === FIELD_TO_SOW) {
            zones[i] = FIELD_SOWN;
            crops.growth[i] = 0;
            crops.units[i] = 0;
            crops.plants[i] = 1;
            changed.zones = true;
          } else crops.plants[i]++;
          changed.crops = true;
        }
        if (out || dirty) break;
      }
      banks.set(key, did ? bank : 0);
      if (did) busy = true;
    }

    // Sawmills: the nearest tree, its log laid down by the sawmill while there is room.
    for (const mill of mills) {
      const key = `mill:${mill.b.anchor}`;
      let bank = (banks.get(key) ?? 0) + mill.hands * h;
      let did = false;
      for (;;) {
        // With the yard full, its own trees are cleared first and those logs go wherever there is room.
        let to = stock.yardOf(mill.b, LOG, trees);
        const tree = nearestTree(mill, to < 0);
        if (tree >= 0 && to < 0) to = stock.dropNear(middle(tree)[0], middle(tree)[1], LOG, trees, (i) => i !== tree);
        if (tree < 0 || to < 0) break;
        did = true;
        const cost = CHOP_TREE + (2 * dist(tree, to)) / PACE + 2 * HANDLE;
        if (bank < cost) break;
        bank -= cost;
        felled[tree]++;
        stock.put(to, LOG);
        changed.felled = changed.items = true;
      }
      banks.set(key, did ? bank : 0);
      if (did) busy = true;
    }

    // Workers in no slot: the marked trees nearest the town hall felled and wild wheat gathered, each thing put down nearby.
    if (free > 0 && marked.length) {
      let bank = (banks.get('gather') ?? 0) + free * h * EFF;
      let did = false;
      // Wild wheat picked lately grows back: the work goes on then, while there is room to put the seed down.
      let regrowing = false;
      let full = false;
      for (;;) {
        let best = -1;
        let bestD = Infinity;
        for (const i of marked) {
          // Cells done some other way (trees felled by others, wild wheat gone under a zone) lose their marks too.
          if (gather![i] === LOG && trees(i) <= 0) markDone(i);
          if (gather![i] === SEED && !wildHere(i)) markDone(i);
          const kind = gather![i];
          if (!kind) continue;
          if (kind === SEED && (picked.get(i) ?? -1) > t) {
            regrowing = true;
            continue;
          }
          const d = dist(i, away.door);
          if (d < bestD) {
            bestD = d;
            best = i;
          }
        }
        if (best < 0) break;
        const kind = gather![best];
        const [x, y] = middle(best);
        const to = stock.dropNear(x, y, kind, trees, (i) => i !== best);
        if (to < 0) {
          full = true;
          break;
        }
        did = true;
        const cost = (kind === LOG ? CHOP_TREE : GATHER_SEED) + (2 * dist(best, to)) / PACE + 2 * HANDLE;
        if (bank < cost) break;
        bank -= cost;
        if (kind === LOG) {
          felled[best]++;
          changed.felled = true;
          if (trees(best) <= 0) markDone(best);
        } else {
          picked.set(best, t + WILD_REGROW);
          markDone(best);
        }
        stock.put(to, kind);
        changed.items = true;
      }
      banks.set('gather', did ? bank : 0);
      if (did || (regrowing && !full)) busy = true;
    }

    // Carriers: whatever lies nearest a warehouse with room goes there.
    if (carriers > 0 && stores.length) {
      let bank = (banks.get('carry') ?? 0) + carriers * h;
      let did = false;
      for (;;) {
        let from = -1;
        let to = -1;
        let bestD = Infinity;
        for (let i = 0; i < ZONE_CELLS; i++) {
          if (!stock.items[i] || stock.ground[i] === STORE_GROUND) continue;
          const kind = stock.kind(i);
          for (const j of stores) {
            if (stock.room(j, kind, trees(j)) <= 0) continue;
            const d = dist(i, j) - (stock.items[j] ? 1.2 : 0);
            if (d < bestD) {
              bestD = d;
              from = i;
              to = j;
            }
          }
        }
        if (from < 0) break;
        did = true;
        const kind = stock.kind(from);
        const cost = (2 * dist(from, to)) / PACE + 2 * HANDLE;
        const n = Math.min(stock.count(from), stock.room(to, kind, 0), Math.floor(bank / cost));
        if (n <= 0) break;
        for (let k = 0; k < n; k++) stock.put(to, stock.take(from));
        bank -= n * cost;
        changed.items = true;
      }
      banks.set('carry', did ? bank : 0);
      if (did) busy = true;
    }

    // Planned road clear of trees and things is trodden into road, nearest the town hall first.
    const road = () => {
      let best = -1;
      let bestD = Infinity;
      for (let i = 0; i < ZONE_CELLS; i++) {
        if (zones[i] !== ROAD_PLAN || trees(i) || things(i)) continue;
        const d = dist(i, away.door);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
      return best;
    };
    // Past the border too, once its trees are down: builders and those with no job walk out there.
    const wayRoad = () => (ways && idle + builders > 0 ? (wayPlan.find((k) => ways.values[k] !== WAY_ROAD && wayTrees(ways.values[k]) === 0) ?? -1) : -1);
    if (away.people > 0 && (road() >= 0 || wayRoad() >= 0)) {
      busy = true;
      treadBank += away.people * h * TREAD_RATE;
      for (let i = road(); treadBank >= 1 && i >= 0; i = road()) {
        treadBank -= 1;
        zones[i] = ROAD;
        changed.zones = true;
        dirty = true;
      }
      for (let k = wayRoad(); treadBank >= 1 && k >= 0; k = wayRoad()) {
        treadBank -= 1;
        ways!.values[k] = WAY_ROAD;
        changed.ways = true;
      }
    } else treadBank = 0;

    if (!busy) break;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - started > BUDGET_MS) break;
  }
  // Marks of cells done meanwhile by others (trees felled by builders or a sawmill) go too.
  if (gather) for (const i of marked) if ((gather[i] === LOG && trees(i) <= 0) || (gather[i] === SEED && !wildHere(i))) markDone(i);
  return { zones, felled, items: stock.items, crops, ways, gather, changed, seconds: Math.min(total, t), away: total };
}
