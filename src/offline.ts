import { copyCrops, type Crops, cutKind, GATHER_SEED, GROW_SECONDS, HARVEST_UNIT, noCrops, PLANTS, unitsOf } from './crops';
import { GATHERED, gatherKindOf, type GatherGrid, isOut, REACH_CELLS, reachAt, reachMiddle, SALVAGE } from './gather';
import { copyLoot, type Loot, lootKinds, lootOn, PICK_UP, takeLoot } from './salvage';
import { accepts, type Items, LOG, SAPLING, SEED, STONE, woodIndex, WOODS, WORKSHOP_INPUT, WORKSHOP_OUTPUT } from './items';
import { copyGrove, DIG_SAPLING, GROW_TREE, type Grove, logOf, PLANT_TREE, saplingOf, saplingsLeft } from './grove';
import { bear, birthDue, censusUntil, copyFolk, couplesOf, extinctAt, type Folk, FULL, GROW_UP, housingOf, hungryAt, newSettlers, parentsOf, prune, roomForChild } from './folk';
import { cellAt, middle, type Point } from './routes';
import { planSites, siteChanges, siteKey, type SitePlan, woodOfLogs } from './sites';
import { doorCells, Stock, STORE_GROUND } from './stock';
import { CLEARING, standing, wildLeft } from './trees';
import type { Quotas } from './stores';
import { BAKE_BREAD, BUILD_ROAD, CATCH_FISH, CHOP_TREE, GRIND_WHEAT, jobCounts, type Jobs, MINE_STONE, PACE, SOW_FIELD } from './work';
import { WAY_ROAD, wayFell, wayTrees } from './ways';
import {
  type Building,
  farmOf,
  FIELD_SOWN,
  isWorkplace,
  isWorkshop,
  type Workshop,
  FIELD_TO_SOW,
  keepsTrees,
  layoutOf,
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
// done meanwhile, job by job: builders clear the ground, bring what a
// building is built of (a thing at a time, from wherever the nearest lies),
// build, and lay the planned road (past the border too), the workers of farms till, sow a seed
// at a time (from where it lies or from wild wheat) and cut the ripe wheat,
// the wheat grows, sawmills' workers fell, mills grind wheat into flour and
// bakeries bake it into bread, free workers gather what was
// marked (trees, boulders, wild wheat), and carriers stack things in the
// warehouses; children are born, grow up and take jobs, and people die (see
// folk.ts), the hungry eat the bread there is or starve, until perhaps nobody is left and the country falls (see
// ruins.ts), and all work there ends. It keeps to the rules
// the people themselves follow (what gets built first, where things go
// down, that a full yard stops the work) in steps of a few seconds of work,
// and stops as soon as there is nothing left to do.

/** The longest time away that is caught up on: a week. */
export const MAX_AWAY = 7 * 24 * 3600;
/** Share of a builder's or farm worker's time spent at work, the rest walking to it. */
const EFF = 0.75;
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
  /**
   * Trees growing on each cell of the hall's reach (see gather.ts), by index:
   * before any were felled or cleared away, none outside the territory but
   * past it where its people walk (none there under road or in another
   * country); felled ones are counted in `felled` the same way.
   */
  grown: Uint8Array;
  /** Open flat land, by index. */
  flat: (i: number) => boolean;
  /** The cell in front of the town hall's door. */
  door: number;
  /** What grows on the fields; per cell how good it is for wheat, and where wild wheat grows; which warehouse each cell belongs to and what each keeps cells for. */
  crops?: Crops | null;
  fert?: Float32Array;
  /** Tufts of wild wheat that grow on each cell of the hall's reach (see wildSeeds), as `grown`; those gathered are counted in `felled` after its trees. */
  wild?: Uint8Array;
  /** …and which working buildings (by north-west cell) are tied to which warehouse. */
  stores?: { ids: Uint8Array; quotas: Quotas; binds?: Map<number, number> };
  /** What the player marked to gather on each cell (see gather.ts). */
  gather?: Uint8Array | null;
  /** Things lying in the ruins of the player's countries that died out, where the people reach them (see salvage.ts). */
  loot?: Loot | null;
  /**
   * Planned road past the border (see ways.ts) that people can get to:
   * where each cell is (dc, dr from the hall), nearest by way first, what is
   * on it, and whether it is near enough to carry the logs home from.
   */
  ways?: AwayWays | null;
  /** Boulders lying on each cell of the hall's reach before any were mined, where they count (see Town.rocksAt), and how many were mined; without them nobody mines (the server keeps no mined stone). */
  rocks?: Uint8Array;
  mined?: Uint8Array | null;
  /** Per cell of the hall's reach, 1 where people can get to work at it (see Town.workable); everywhere when left out. */
  reach?: Uint8Array | null;
  /**
   * The log the k-th tree (from 0) on the cell at (dc, dr) from the town
   * hall gives (the last one standing is felled first). Left out where the
   * server keeps no logs of other woods: every tree gives an oak log then,
   * and homes are of no wood.
   */
  woodAt?: (dc: number, dr: number, k: number) => number;
  /** The stone the k-th boulder (from 0) on the cell at (dc, dr) from the town hall gives (the last one lying is mined first): sandstone or ordinary stone. Ordinary stone for all when left out. */
  stoneAt?: (dc: number, dr: number, k: number) => number;
  /** Whether a warehouse's cells take things of several kinds together (the server keeps such cells); each holds one kind otherwise. */
  mixed?: boolean;
  /** What the foresters planted round the hall, and the saplings dug from the wild trees on each cell of its reach; without them nobody plants or digs (the server keeps no grove). */
  grove?: Grove | null;
  dug?: Uint8Array | null;
  /**
   * Who was born when (see folk.ts): children are born and people die while
   * nobody watches. Without it the `people` stay as they are (the server
   * keeps nobody's births). Where it has until when each one is full
   * (people need food), the hungry eat the country's bread meanwhile.
   */
  folk?: Folk | null;
  /** The hall's key (how long each person lives comes of it, see lifeOf), and when the time away began (server seconds). */
  key?: string;
  start?: number;
  /** Whether the server keeps ruins (see ruins.ts): a country left with nobody falls then, instead of getting four settlers. */
  ruins?: boolean;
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
  /** Boulders mined on each cell of the hall's reach. */
  mined: Uint8Array;
  items: Items;
  /** What lies in the player's ruins after it (null where nothing did). */
  loot: Loot | null;
  crops: Crops;
  /** The planned road past the border after it, cell for cell as it was given (null when there was none to work on). */
  ways: AwayWays | null;
  /** Filled in by the town: the chunks of road it changed, in the database's form (see ways.ts), to store with the rest. */
  wayChunks?: Map<number, string | null>;
  /** The marks to gather after it: those of cells done gone (see gather.ts). */
  gather: GatherGrid | null;
  /** What the foresters planted after it, and the saplings dug per cell of the hall's reach (null where the server keeps no grove). */
  grove: Grove | null;
  dug: Uint8Array | null;
  /** Who was born when after it, the children born meanwhile with them, and until when each is full (null where nobody's births are kept). */
  folk: Folk | null;
  /** When the country died out meanwhile (server seconds: its last person died), and so fell; null if it did not. Nothing was done there after that. */
  fell: number | null;
  changed: {
    zones: boolean;
    felled: boolean;
    items: boolean;
    crops: boolean;
    ways: boolean;
    gather: boolean;
    /** Things were fetched from the player's ruins. */
    loot: boolean;
    mined: boolean;
    grove: boolean;
    dug: boolean;
    folk: boolean;
    /** Somebody ate. */
    meals: boolean;
  };
  /** Seconds reckoned: the time away, or less when everything was done before it was over. */
  seconds: number;
  /** The time away (seconds, at most MAX_AWAY). */
  away: number;
}

/** How far apart two cells of the hall's reach are (see gather.ts): of its square, or past its border. */
const dist = (a: number, b: number) => {
  const [ax, ay] = reachMiddle(a);
  const [bx, by] = reachMiddle(b);
  return Math.hypot(ax - bx, ay - by);
};

/** What the people of a country got done in `seconds` while nobody watched. */
export function catchUp(away: Away, seconds: number): CaughtUp {
  const zones = away.zones ? away.zones.slice() : new Uint8Array(ZONE_CELLS);
  const felled = new Uint8Array(REACH_CELLS);
  if (away.felled) felled.set(away.felled.subarray(0, REACH_CELLS));
  const mined = new Uint8Array(REACH_CELLS);
  if (away.mined) mined.set(away.mined.subarray(0, REACH_CELLS));
  const stock = new Stock();
  stock.mixing = away.mixed === true;
  if (away.items) stock.items = away.items.slice();
  const total = Math.max(0, Math.min(seconds, MAX_AWAY));
  /**
   * Who was born when, with the children born meanwhile; the people alive
   * and how many of them are grown up (only they work), as the record has
   * them at the time reckoned up to (or as given, when it keeps none); when
   * ages next change that; births looked at up to then; room for people.
   */
  const folk = away.folk ? copyFolk(away.folk) : null;
  const key = away.key ?? '';
  const start = away.start ?? 0;
  let living = away.people;
  let adults = away.people;
  let parents = away.people;
  let old = 0;
  let hungry = 0;
  let lifeAt = Infinity;
  if (folk) {
    const c = censusUntil(folk, key, start);
    living = c.living;
    adults = c.adults;
    parents = parentsOf(c);
    old = c.old;
    hungry = c.hungry;
    lifeAt = c.until;
  }
  let bornAt = start;
  /** When the country died out, if it did (see ruins.ts). */
  let fell: number | null = null;
  let housing = { homes: 0, room: 0 };
  let [, carriers, builders, workers] = jobCounts(adults, away.jobs);
  const tick = Math.max(5, Math.min(60, total / 3000));
  const dcs = new Int8Array(ZONE_CELLS);
  const drs = new Int8Array(ZONE_CELLS);
  for (let i = 0; i < ZONE_CELLS; i++) [dcs[i], drs[i]] = cellAt(i);
  let mask = treeMask(zones);
  // Past the border nothing is built: only the trees felled there go.
  const trees = (i: number) => (isOut(i) ? Math.max(0, (away.grown[i] ?? 0) - felled[i]) : standing(away.grown[i], dcs[i], drs[i], keepsTrees(mask, i), felled[i]));
  /** Boulders still lying on a cell. */
  const rocks = (i: number) => Math.max(0, (away.rocks?.[i] ?? 0) - mined[i]);
  /** What the foresters planted, and the saplings dug (see grove.ts): only where the server keeps them. */
  const grove = away.grove && away.dug ? copyGrove(away.grove) : null;
  const dug = new Uint8Array(REACH_CELLS);
  if (away.dug) dug.set(away.dug.subarray(0, REACH_CELLS));
  const groveCells: number[] = [];
  if (grove) for (let i = 0; i < ZONE_CELLS; i++) if (grove.wood[i]) groveCells.push(i);
  const planted = (i: number) => (grove && i < ZONE_CELLS && grove.wood[i] ? 1 : 0);
  /** A grown planted tree, to be felled. */
  const ripe = (i: number) => !!grove && i < ZONE_CELLS && grove.wood[i] > 0 && grove.growth[i] >= 1;
  /** Nothing is put down where trees stand (planted ones too) or boulders lie. */
  const blocks = (i: number) => trees(i) + rocks(i) + planted(i);
  /** The log the next tree felled on a cell of the hall's reach gives. */
  const stoneAt = (i: number) => {
    if (!away.stoneAt) return STONE;
    const [dc, dr] = reachAt(i);
    return away.stoneAt(dc, dr, rocks(i) - 1);
  };
  const woodAt = (i: number) => {
    if (!away.woodAt) return LOG;
    const [dc, dr] = reachAt(i);
    return away.woodAt(dc, dr, trees(i) - 1);
  };
  const changed = { zones: false, felled: false, items: false, crops: false, ways: false, gather: false, loot: false, mined: false, grove: false, dug: false, folk: false, meals: false };
  const loot = away.loot ? copyLoot(away.loot) : null;
  const ways = away.ways ? { ...away.ways, values: away.ways.values.slice() } : null;
  /** Cells of planned road past the border people can get to, nearest first (by their place in `ways`). */
  const wayPlan = ways ? ways.cells.map((_, k) => k) : [];
  /** How far a cell past the border is from the town hall's door. */
  const doorAt = middle(away.door);
  const wayDist = (k: number) => Math.hypot(ways!.cells[k][0] + 0.5 - doorAt[0], ways!.cells[k][1] + 0.5 - doorAt[1]);
  const crops: Crops = away.crops ? copyCrops(away.crops) : noCrops();

  let sites: SitePlan[] = [];
  let mills: { b: Building; hands: number; reach: number[] }[] = [];
  let farms: { b: Building; hands: number; fields: number[] }[] = [];
  let shops: { b: Building; kind: Workshop; hands: number }[] = [];
  /** Workers in no working building's slot: they gather what the player marked. */
  let free = 0;
  /** The marks to gather, each gone once its cell is done (its trees felled, then its boulders mined or its wild wheat gathered). */
  const gather = away.gather ? away.gather.slice() : null;
  const marked: number[] = [];
  if (gather) for (let i = 0; i < gather.length; i++) if (GATHERED.includes(gather[i])) marked.push(i);
  /** Tufts of wild wheat left on a cell (see wildLeft): its trees are counted in `felled` first, then its tufts gathered. */
  const tufts = (i: number) => (away.wild?.[i] ? wildLeft(away.wild[i], away.grown[i] ?? 0, felled[i]) : 0);
  const wildHere = (i: number) => tufts(i) > 0 && (isOut(i) || zones[i] === 0);
  /** Wild wheat that gives seed: tufts left and no tree standing among them. */
  const wildReady = (i: number) => wildHere(i) && felled[i] >= (away.grown[i] ?? 0);
  /** A marked cell done: what comes next there (boulders after its trees, wild wheat after either), otherwise no mark. */
  const markDone = (i: number) => {
    if (!gather?.[i]) return;
    gather[i] =
      gather[i] === SALVAGE
        ? gatherKindOf(trees(i), away.rocks ? rocks(i) : 0, wildHere(i))
        : gather[i] === LOG
          ? gatherKindOf(0, rocks(i), wildHere(i))
          : gather[i] === STONE
            ? gatherKindOf(0, 0, wildHere(i))
            : 0;
    changed.gather = true;
  };
  /** Whether a marked cell is done: nothing of what it is marked for left there. */
  const doneHere = (i: number) =>
    gather![i] === SALVAGE
      ? lootOn(loot, i) <= 0
      : gather![i] === LOG
        ? trees(i) <= 0
        : gather![i] === STONE
          ? !!away.rocks && rocks(i) <= 0
          : gather![i] === SEED
            ? !wildHere(i)
            : false;
  let stores: number[] = [];
  /** Seconds of work put in and not yet used up, by site (or `mill:<anchor>`, `carry`). */
  const banks = new Map<string, number>();
  /** Seconds of building done on each site whose ground is clear. */
  const built = new Map<string, number>();
  let dirty = true;
  /** Whether any field may be sown (its wheat growing or ripe): with none, the wheat has nothing to do (a big town has no fields to look over at every step). */
  let sown = zones.includes(FIELD_SOWN);

  /** The buildings of the zones as last laid out. */
  let layout = layoutOf(zones);
  const refresh = () => {
    dirty = false;
    layout = layoutOf(zones);
    mask = treeMask(zones);
    // Built over: the trees planted there are gone.
    if (grove) {
      for (let i = 0; i < ZONE_CELLS; i++) {
        if (!zones[i] || !grove.wood[i]) continue;
        grove.wood[i] = 0;
        grove.growth[i] = 0;
        changed.grove = true;
      }
    }
    stock.lay(zones, away.flat, doorCells(layout, away.door));
    if (away.stores) stock.layStores(away.stores.ids, away.stores.quotas, away.stores.binds, layout.buildings);
    stores = [];
    for (let i = 0; i < ZONE_CELLS; i++) if (stock.ground[i] === STORE_GROUND) stores.push(i);
    if (folk) housing = housingOf(zones, layout, away.flat);
    replan(Math.max(living, plannedFor));
    restaff();
  };

  /**
   * Homes for `people`, children too: the building sites, homes under way
   * (or with logs brought for them) staying where they are. As children are
   * born, homes are planned for a few more than there are (see live), so
   * that they are not all planned afresh at every birth.
   */
  let plannedFor = living;
  const replan = (people: number) => {
    plannedFor = people;
    const going = sites
      .filter((s) => s.kind === 'home' && (built.has(siteKey(s.kind, s.anchor, s.w, s.h)) || s.need.some((kind, k) => kind > 0 && stock.amount(s.cells[k], kind) > 0)))
      .map((s) => ({ ...s, progress: (built.get(siteKey(s.kind, s.anchor, s.w, s.h)) ?? 0) / s.seconds }));
    sites = planSites(zones, layout, people, away.flat, trees, away.seed, going);
    stock.laySites(sites);
    // Builders start from the town hall: the nearest work first.
    sites.sort((a, b) => dist(a.anchor, away.door) - dist(b.anchor, away.door));
  };

  /** Jobs for the grown-ups, and workers in the slots building by building. */
  const restaff = (anew = true) => {
    const before = workers;
    [, carriers, builders, workers] = jobCounts(adults, away.jobs);
    // Who works in which building changes only with how many work in them (or with the town, see refresh).
    if (!anew && workers === before) return;
    let left = workers;
    mills = [];
    farms = [];
    shops = [];
    for (const b of layout.buildings) {
      if (!isWorkplace(b.kind) || b.planned) continue;
      const hands = Math.min(left, SLOTS, away.staff?.get(b.anchor) ?? (b.worked ? 1 : 0));
      left -= hands;
      if (!hands) continue;
      if (isWorkshop(b.kind)) shops.push({ b, kind: b.kind, hands });
      else if (b.kind === 'sawmill') mills.push({ b, hands, reach: sawReach(zones, b) });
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
    const yard = stock.yardOf(b, kind, blocks);
    return yard >= 0 ? yard : stock.dropNear(middle(from)[0], middle(from)[1], kind, blocks, undefined, stock.needFrom(b));
  };

  /** The nearest wild wheat that gives seed, or -1. */
  const wildNear = (cell: number): number => {
    if (!away.wild) return -1;
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < ZONE_CELLS; i++) {
      if (!away.wild[i] || zones[i] !== 0 || !wildReady(i)) continue;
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
    // Road laid already this step.
    if (site.kind === 'road' && zones[site.anchor] !== ROAD_PLAN) return 0;
    const key = siteKey(site.kind, site.anchor, site.w, site.h);
    let bank = (banks.get(key) ?? 0) + budget;
    let did = false;
    for (;;) {
      // The ground first: trees felled, their logs and whatever lies there put down nearby (a log into the building, where a cell of it waits for one).
      const tree = site.cells.find((i) => trees(i) > 0);
      const thing = tree === undefined && !site.keepThings ? site.cells.find((i) => stock.extraKind(i) > 0) : undefined;
      const from = tree ?? thing;
      if (from !== undefined) {
        const kind = tree !== undefined ? woodAt(tree) : stock.extraKind(from);
        const [x, y] = middle(from);
        const into = site.cells.find((i) => i !== from && accepts(stock.want[i], kind) && stock.waiting(i) && blocks(i) <= 0);
        const to = into ?? stock.dropNear(x, y, kind, blocks, (i) => !site.cells.includes(i));
        if (to < 0) break;
        did = true;
        const cost = (tree !== undefined ? CHOP_TREE : 0) + (2 * dist(from, to)) / PACE + 2 * HANDLE;
        if (bank < cost) break;
        bank -= cost;
        if (tree !== undefined) {
          felled[tree]++;
          changed.felled = true;
        } else stock.take(from, kind);
        stock.put(to, kind);
        changed.items = true;
        continue;
      }
      if (site.kind === 'clear') break;
      // Then what it is built of: a thing to each of its cells, carried over from wherever the nearest lies.
      const waiting = site.cells.find((i) => stock.waiting(i));
      if (waiting !== undefined) {
        const [x, y] = middle(waiting);
        // For WOOD, a log of whichever wood lies nearest.
        const source = stock.freeNear(x, y, stock.want[waiting]);
        // Nothing of it anywhere: the building waits.
        if (source < 0) break;
        did = true;
        const cost = (2 * dist(source, waiting)) / PACE + 2 * HANDLE;
        if (bank < cost) break;
        bank -= cost;
        const kind = stock.take(source, stock.want[waiting]);
        stock.put(waiting, kind);
        changed.items = true;
        continue;
      }
      did = true;
      const done = built.get(key) ?? 0;
      if (bank < site.seconds - done) {
        built.set(key, done + bank);
        bank = 0;
        break;
      }
      // Built: what was brought goes into it (a home is of the wood most of its logs were).
      const logs: number[] = [];
      site.need.forEach((kind, k) => {
        const has = kind ? stock.take(site.cells[k], kind) : 0;
        if (has) {
          logs.push(has);
          changed.items = true;
        }
      });
      for (const c of siteChanges(zones, site, away.woodAt ? woodOfLogs(logs) : 0)) {
        zones[c.index] = c.to;
        if (c.to === FIELD_SOWN) sown = true;
      }
      changed.zones = true;
      built.delete(key);
      banks.delete(key);
      // A cell of road laid changes nothing else the work depends on (its ground was clear already): the others carry on.
      if (site.kind !== 'road') dirty = true;
      return budget;
    }
    banks.set(key, did ? bank : 0);
    return did ? budget : 0;
  };

  /** The standing tree nearest a sawmill within its reach (a wild one, or a grown one the foresters planted), or -1. */
  const nearestTree = (mill: { b: Building; reach: number[] }, yardOnly: boolean): number => {
    const x = mill.b.dc + mill.b.w / 2;
    const y = mill.b.dr + mill.b.h / 2;
    let best = -1;
    let bestD = Infinity;
    for (const i of mill.reach) {
      if ((trees(i) <= 0 && !ripe(i)) || (yardOnly && !stock.inYard(mill.b, i))) continue;
      const [mx, my] = middle(i);
      const d = Math.hypot(mx - x, my - y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  };

  /** Whether a sawmill's foresters plant on a cell (see Town.plantSpot). */
  const plantSpot = (b: Building, i: number) =>
    !!grove &&
    zones[i] === 0 &&
    away.flat(i) &&
    !grove.wood[i] &&
    !gather?.[i] &&
    !stock.inYard(b, i) &&
    trees(i) <= 0 &&
    rocks(i) <= 0 &&
    stock.count(i) <= 0 &&
    (Math.abs(dcs[i]) > CLEARING || Math.abs(drs[i]) > CLEARING);
  /** The open spot round a sawmill nearest it, or -1. */
  const spotNear = (mill: { b: Building; reach: number[] }): number => {
    const x = mill.b.dc + mill.b.w / 2;
    const y = mill.b.dr + mill.b.h / 2;
    let best = -1;
    let bestD = Infinity;
    for (const i of mill.reach) {
      if (!plantSpot(mill.b, i)) continue;
      const [mx, my] = middle(i);
      const d = Math.hypot(mx - x, my - y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  };
  /** Cells with saplings to dig under their wild trees, where people get to (worked out when first wanted: they only ever get fewer). */
  let wildSaplings: number[] | null = null;
  const saplingNear = (to: number): number => {
    if (!wildSaplings) {
      wildSaplings = [];
      for (let i = 0; i < REACH_CELLS; i++) if ((!away.reach || away.reach[i]) && saplingsLeft(trees(i), dug[i]) > 0) wildSaplings.push(i);
    }
    let best = -1;
    let bestD = Infinity;
    for (const i of wildSaplings) {
      if (saplingsLeft(trees(i), dug[i]) <= 0) continue;
      const d = dist(i, to);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    if (best < 0) wildSaplings = [];
    return best;
  };
  /** The sapling dug next under the wild trees of a cell (see Town.nextSapling). */
  const nextSapling = (i: number) => {
    if (!away.woodAt) return saplingOf(1);
    const [dc, dr] = reachAt(i);
    return saplingOf(woodIndex(away.woodAt(dc, dr, dug[i])));
  };

  /**
   * Who is born, grows up and dies by the end of a step at `now` (server
   * seconds): children born as they were due (couples living in homes, room
   * in the residential zone); a country left with nobody falls (or, where the
   * server keeps no ruins, gets settlers). When the people changed, the work
   * is shared out again.
   */
  const live = (now: number): void => {
    if (!folk) return;
    const was = adults;
    const count = () => {
      const c = censusUntil(folk, key, now);
      living = c.living;
      adults = c.adults;
      parents = parentsOf(c);
      old = c.old;
      hungry = c.hungry;
      lifeAt = c.until;
    };
    // A child is born no sooner than there is room for it and a couple to have it: where it took a change in the people (someone grew up or old, or died), from that change on.
    const could = roomForChild(living, old, housing.room) && couplesOf(parents, housing.homes) > 0;
    const change = lifeAt;
    if (now >= lifeAt) count();
    // The hungry eat, the hungriest first, a loaf or a fish each from the food nearest the town hall, while there is any.
    if (hungry && folk.fed) {
      let ate = 0;
      for (const k of hungryAt(folk, key, now)) {
        const food = stock.foodNear(doorAt[0], doorAt[1]);
        if (!food || !stock.take(food.cell, food.kind)) break;
        folk.fed[k] = Math.floor(now) + FULL;
        ate++;
      }
      if (ate) {
        changed.meals = true;
        changed.items = true;
        count();
      }
    }
    const from = could ? bornAt : Math.max(bornAt, Math.min(change, now));
    let born = 0;
    if (living) born = bear(folk, from, now, couplesOf(parents, housing.homes), housing.room, living, old);
    else if (away.ruins) {
      fell = extinctAt(folk, key, now) ?? now;
      return;
    } else {
      newSettlers(folk, now);
      born = 1;
    }
    bornAt = now;
    if (born) {
      // The dead and gone drop off the record, so it stays short however long the time away.
      prune(folk, key, now);
      changed.folk = true;
      // Those just born are children till they grow up, and nothing else changed (those dropped counted for nothing): there is no need to count everyone again.
      const n = folk.born.length;
      const first = folk.born[n - born];
      if (living && folk.born[n - 1] <= now && now - first < GROW_UP) {
        living += born;
        lifeAt = Math.min(lifeAt, first + GROW_UP);
      } else count();
    }
    // Homes planned for everyone there is (and a quarter more), and the work shared out among the grown-ups, again.
    // (Those beyond the room live in the town hall: no more homes for them.)
    if (Math.min(living, housing.room) > plannedFor) replan(Math.min(housing.room, living + Math.max(2, Math.floor(living / 4))));
    if (adults !== was) restaff(false);
  };
  /** When anything about the people can next change by itself: someone grows up or dies, or a child is due (with room for one), or settlers come to nobody. */
  const lifeNext = (): number => {
    if (!folk) return Infinity;
    if (!living) return bornAt;
    const due = roomForChild(living, old, housing.room) ? birthDue(folk, couplesOf(parents, housing.homes)) : Infinity;
    return Math.min(lifeAt, Math.max(due, bornAt));
  };

  const started = typeof performance !== 'undefined' ? performance.now() : Date.now();
  let t = 0;
  for (; t < total; t += tick) {
    if (dirty) refresh();
    const h = Math.min(tick, total - t);
    let busy = false;
    live(start + t + h);
    // Nobody left: the country fell, and nothing more is done there.
    if (fell !== null) break;

    // Builders: the nearest site with room first, a few on each.
    let hands = builders * h * EFF;
    for (const site of sites) {
      if (hands <= 1e-6 || dirty) break;
      if (site.kind === 'field' || site.kind === 'sow') continue;
      const used = workOn(site, Math.min(hands, Math.min(site.room, builders) * h * EFF));
      hands -= used;
      if (used) busy = true;
    }

    // Builders left with time to spare work on road past the border, nearest the town hall first: they fell its trees (near home they carry the logs back, further out they leave them by the road), then lay it cell by cell.
    if (hands > 1e-6 && ways && wayPlan.length) {
      let bank = (banks.get('ways') ?? 0) + hands;
      let did = false;
      for (const k of wayPlan) {
        if (ways.values[k] === WAY_ROAD) continue;
        let stop = false;
        while (wayTrees(ways.values[k]) > 0) {
          const x = ways.cells[k][0] + 0.5;
          const y = ways.cells[k][1] + 0.5;
          const wood = away.woodAt ? away.woodAt(ways.cells[k][0], ways.cells[k][1], wayTrees(ways.values[k]) - 1) : LOG;
          let to = -1;
          let cost = CHOP_TREE + HANDLE + wayDist(k) / (5 * PACE);
          if (ways.home[k]) {
            to = stock.dropNear(x, y, wood, blocks);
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
            stock.put(to, wood);
            changed.items = true;
          }
        }
        if (stop) break;
        did = true;
        const cost = BUILD_ROAD + wayDist(k) / (5 * PACE);
        if (bank < cost) break;
        bank -= cost;
        ways.values[k] = WAY_ROAD;
        changed.ways = true;
      }
      banks.set('ways', did ? bank : 0);
      if (did) busy = true;
    }

    // The trees the foresters planted grow.
    if (grove) {
      for (const i of groveCells) {
        if (!grove.wood[i] || grove.growth[i] >= 1) continue;
        busy = true;
        grove.growth[i] = Math.min(1, grove.growth[i] + h / GROW_TREE);
        changed.grove = true;
      }
    }

    // The wheat grows, and ripens.
    if (sown) {
      sown = false;
      for (let i = 0; i < ZONE_CELLS; i++) {
        if (zones[i] !== FIELD_SOWN) continue;
        sown = true;
        if (crops.units[i] > 0) continue;
        busy = true;
        crops.plants[i] = Math.max(1, crops.plants[i]);
        crops.growth[i] = Math.min(1, crops.growth[i] + h / GROW_SECONDS);
        if (crops.growth[i] >= 1) crops.units[i] = unitsOf(crops.plants[i], away.fert?.[i] || 1);
        changed.crops = true;
      }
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
          const wild = seed < 0 ? wildNear(i) : -1;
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
            stock.take(seed, SEED);
            changed.items = true;
          } else {
            felled[wild]++;
            changed.felled = true;
            if (gather?.[wild] === SEED && !wildHere(wild)) markDone(wild);
          }
          if (zones[i] === FIELD_TO_SOW) {
            zones[i] = FIELD_SOWN;
            sown = true;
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
      /** Set when the time ran out on a tree to fell: no planting then. */
      let spent = false;
      for (;;) {
        // With the yard full, its own trees are cleared first and those logs go wherever there is room.
        const room = WOODS.some((w) => stock.yardOf(mill.b, w, blocks) >= 0);
        const tree = nearestTree(mill, !room);
        if (tree < 0) break;
        const wild = trees(tree) > 0;
        const wood = wild ? woodAt(tree) : logOf(grove!.wood[tree]);
        let to = room ? stock.yardOf(mill.b, wood, blocks) : -1;
        if (to < 0) to = stock.dropNear(middle(tree)[0], middle(tree)[1], wood, blocks, (i) => i !== tree, stock.needFrom(mill.b));
        if (to < 0) break;
        did = true;
        const cost = CHOP_TREE + (2 * dist(tree, to)) / PACE + 2 * HANDLE;
        if (bank < cost) {
          spent = true;
          break;
        }
        bank -= cost;
        if (wild) {
          felled[tree]++;
          changed.felled = true;
        } else {
          // A planted tree gives its sapling back: one of its wood is planted where it stood.
          grove!.growth[tree] = 0;
          changed.grove = true;
        }
        stock.put(to, wood);
        changed.items = true;
      }
      // Nothing (more) to fell: saplings planted on the open ground round the sawmill, one lying about fetched, else one dug under the nearest wild tree.
      while (grove && !spent) {
        const spot = spotNear(mill);
        if (spot < 0) break;
        const [sx, sy] = middle(spot);
        const from = stock.freeNear(sx, sy, SAPLING);
        const source = from >= 0 ? -1 : saplingNear(spot);
        if (from < 0 && source < 0) break;
        did = true;
        const cost = from >= 0 ? PLANT_TREE + (2 * dist(from, spot)) / PACE + 2 * HANDLE : DIG_SAPLING + PLANT_TREE + (2 * dist(source, spot)) / PACE + HANDLE;
        if (bank < cost) break;
        bank -= cost;
        let kind: number;
        if (from >= 0) {
          kind = stock.take(from, SAPLING);
          changed.items = true;
        } else {
          kind = nextSapling(source);
          dug[source]++;
          changed.dug = true;
        }
        grove.wood[spot] = woodIndex(kind);
        grove.growth[spot] = 0;
        groveCells.push(spot);
        changed.grove = true;
      }
      banks.set(key, did ? bank : 0);
      if (did) busy = true;
    }

    // Mills, bakeries and ports: the nearest sheaf (or sack of flour) fetched, ground (or baked), or a fish caught, and what it makes laid down by the building while there is room.
    for (const shop of shops) {
      const key = `shop:${shop.b.anchor}`;
      let bank = (banks.get(key) ?? 0) + shop.hands * h;
      let did = false;
      const input = WORKSHOP_INPUT[shop.kind];
      const output = WORKSHOP_OUTPUT[shop.kind];
      const work = shop.kind === 'mill' ? GRIND_WHEAT : shop.kind === 'bakery' ? BAKE_BREAD : CATCH_FISH;
      for (;;) {
        const to = stock.yardOf(shop.b, output, blocks);
        if (to < 0) break;
        // A port's fishers bring nothing: they walk out to the hut and back with the catch.
        const from = input ? stock.freeNear(middle(to)[0], middle(to)[1], input) : to;
        if (from < 0) break;
        did = true;
        const cost = work + (2 * dist(from, shop.b.anchor)) / PACE + 2 * HANDLE;
        if (bank < cost) break;
        bank -= cost;
        if (input) stock.take(from, input);
        stock.put(to, output);
        changed.items = true;
      }
      banks.set(key, did ? bank : 0);
      if (did) busy = true;
    }

    // Workers in no slot: the marked trees nearest the town hall felled, boulders mined and wild wheat gathered, each thing put down nearby.
    if (free > 0 && marked.length) {
      let bank = (banks.get('gather') ?? 0) + free * h * EFF;
      let did = false;
      for (;;) {
        let best = -1;
        let bestD = Infinity;
        for (const i of marked) {
          // Cells done some other way (trees felled by others, wild wheat gone under a zone) lose their marks too: a mark goes on to what is next there.
          while (gather![i] && doneHere(i)) markDone(i);
          const kind = gather![i];
          if (!kind || (away.reach && !away.reach[i]) || (kind === STONE && !away.rocks)) continue;
          if (kind === SEED && !wildReady(i)) continue;
          // Things lying in the ruins first (see Town.gatherWork).
          const d = dist(i, away.door) * (kind === SALVAGE ? 0.05 : 1);
          if (d < bestD) {
            bestD = d;
            best = i;
          }
        }
        if (best < 0) break;
        // From past the border too: they carry it home, onto open ground of the country.
        const kind = gather![best];
        const lying = kind === SALVAGE ? lootKinds(loot, best) : [];
        const thing = kind === LOG ? woodAt(best) : kind === STONE ? stoneAt(best) : kind === SALVAGE ? lying[lying.length - 1] : kind;
        const [x, y] = reachMiddle(best);
        const to = stock.dropNear(x, y, thing, blocks, (i) => i !== best);
        if (to < 0) break;
        did = true;
        const cost = (kind === LOG ? CHOP_TREE : kind === STONE ? MINE_STONE : kind === SALVAGE ? PICK_UP : GATHER_SEED) + (2 * dist(best, to)) / PACE + 2 * HANDLE;
        if (bank < cost) break;
        bank -= cost;
        if (kind === SALVAGE) {
          takeLoot(loot, best);
          changed.loot = true;
        } else if (kind === STONE) {
          mined[best]++;
          changed.mined = true;
        } else {
          // A tree felled or a tuft of wild wheat gathered: both counted in `felled` (see wildLeft).
          felled[best]++;
          changed.felled = true;
        }
        if (doneHere(best)) markDone(best);
        stock.put(to, thing);
        changed.items = true;
      }
      banks.set('gather', did ? bank : 0);
      if (did) busy = true;
    }

    // Carriers: whatever lies nearest a warehouse with room goes there.
    if (carriers > 0 && stores.length) {
      let bank = (banks.get('carry') ?? 0) + carriers * h;
      let did = false;
      for (;;) {
        let from = -1;
        let to = -1;
        let bestD = Infinity;
        let kind = 0;
        for (let i = 0; i < ZONE_CELLS; i++) {
          if (!stock.count(i) || stock.ground[i] === STORE_GROUND) continue;
          // What lies there (one kind, mostly): each kind in turn; from a yard tied to a warehouse, only to that one.
          const need = stock.needOf(i);
          for (const k of stock.kindsAt(i)) {
            for (const j of stores) {
              if (!stock.admits(j, need) || stock.room(j, k, trees(j)) <= 0) continue;
              const d = dist(i, j) - stock.pullOf(j, k, 1.2);
              if (d < bestD) {
                bestD = d;
                from = i;
                to = j;
                kind = k;
              }
            }
          }
        }
        if (from < 0) break;
        did = true;
        const cost = (2 * dist(from, to)) / PACE + 2 * HANDLE;
        const n = Math.min(stock.amount(from, kind), stock.room(to, kind, 0), Math.floor(bank / cost));
        if (n <= 0) break;
        for (let k = 0; k < n; k++) stock.put(to, stock.take(from, kind));
        bank -= n * cost;
        changed.items = true;
      }
      banks.set('carry', did ? bank : 0);
      if (did) busy = true;
    }

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - started > BUDGET_MS) break;
    if (!busy) {
      // Nothing to do: on to when the people next change, if that comes before the end.
      const next = lifeNext() - start;
      if (!(next < total)) break;
      t = Math.max(t, Math.ceil((next - tick) / tick) * tick - tick);
    }
  }
  // Births and deaths were looked at to the end of the last step.
  if (folk && changed.folk) prune(folk, key, start + Math.min(total, t + tick));
  // Marks of cells done meanwhile by others (trees felled by builders or a sawmill) go too, on to what is next there.
  if (gather) for (const i of marked) while (gather[i] && doneHere(i)) markDone(i);
  return { zones, felled, mined, items: stock.items, loot, crops, ways, gather, grove, dug: grove ? dug : null, folk, fell, changed, seconds: Math.min(total, t), away: total };
}
