import { type Capture, captureGrief } from './capture';
import { joyAt } from './mood';
import { atCalling, bornFor, calledAt, type Calling, callingOf, heedJobs, heedPosts, STEWARD_FINDS } from './callings';
import { bedsIn, bunked, commanded, garrisons, levy, type Muster, mustered, musterOf, withArmy } from './army';
import {
  type AnimalOrder,
  beastSpeed,
  BUTCHER,
  BUTT,
  CAREFUL,
  carryOf,
  type Caught,
  chaseTime,
  copyPen,
  eats,
  evolve,
  farmOfPen,
  feedGoal,
  feedShort,
  headOf,
  healthOf,
  helpersOf,
  type Herd,
  type Herds,
  HUNT,
  isMeatAnimal,
  isSame,
  isWildOrder,
  joinPen,
  layFeed,
  leftOf,
  LURE,
  mendWounds,
  MUSKOX,
  newPen,
  nextInPen,
  type PastureParts,
  PASTURES_MOST,
  type Pen,
  penKey,
  type PenPlan,
  roomOn,
  runsLow,
  slaughter,
  SPECIES,
  strikeTime,
  takeWild,
  toCatch,
  TURNS_ON,
  toKill,
  wantsFeed,
  worstOf,
  type Wound,
} from './animals';
import { DAY, hourAt, sleepLeft, workLeft } from './daytime';
import { clearBed, copyCrops, type Crops, cutAt, GATHER_SEED, GROW_SECONDS, HARVEST_UNIT, noCrops, plantBed, PLANTS, seedOf, yieldAt } from './crops';
import { asleepZones, awakeZones, type Border, covered, landWith, Offices, seatsIn } from './districts';
import { CELL_DC, CELL_DR, cellIndex, cellsOn, onLand, pastBorder, stepFrom } from './cells';
import { GATHERED, gatherKindOf, type GatherGrid, REACH_CELLS, reachAt, reachMiddle, SALVAGE, SAPLINGS_MARK, UNBUILD } from './gather';
import { copyLoot, type Loot, lootKinds, lootOn, PICK_UP, takeLoot } from './salvage';
import {
  accepts,
  BREAD,
  FISH,
  COAL,
  IRON,
  IRON_ORE,
  scatter,
  FLOUR,
  isStone,
  isWood,
  type Items,
  KINDS,
  LOG,
  SAPLING,
  SEED,
  POTATO,
  WOOD,
  BAKED_FISH,
  BAKED_MEAT,
  GRAIN,
  STRAW,
  BAKED_POTATO,
  MEAT,
  WORKSHOP_RECIPES,
  STACK,
  STORE_STACK,
  STONE,
  WHEAT,
  woodIndex,
  WOODS,
  WORKSHOP_INPUT,
  WORKSHOP_OUTPUT,
  FOODS,
} from './items';
import { copyGrove, cutTree, DIG_SAPLING, GROW_TREE, type Grove, logOf, MAX_CUT, OLD_MAX_CUT, PLANT_TREE, saplingOf, saplingsLeft } from './grove';
import {
  bear,
  birthDue,
  censusUntil,
  copyFolk,
  birthPace,
  couplesOf,
  deathOf,
  kill,
  killed,
  extinctAt,
  type Folk,
  FULL,
  GROW_UP,
  housingOf,
  haveMeal,
  healthAt,
  housedAt,
  moveWounded,
  strike,
  hungryAt,
  lifeOf,
  newSettlers,
  parentsOf,
  prune,
  roomForChild,
  starvesAt,
} from './folk';
import { placeDoors } from './buildings';
import { cellAt, middle, type Point } from './routes';
import { addPart, FORGE_ORDER, FORGED, FORGED_MOST, LAY, needsFire, partOf, partsIn } from './smithy';
import { addFuel, burnsFor, fuelIn, STOKE, STOKE_BELOW } from './fuel';
import { BAKERS_AN_OVEN, bakingOvens, encodeOvens, fitted, floorsIn, needsOven, ovensIn } from './ovens';
import { type City, type CityOrder, cityOrders, comingTo } from './mayor';
import { bedChange, type Estate, feederMarked, type Leaders, type Order, ordersOf } from './orders';
import { feedersOf, type Pasture, pasturesOf } from './pasture';
import { encodeStoreys, storeysOf } from './storeys';
import { bedMade, noBeds, storeyAdded, storeyOff } from './beds';
import { materialOfItem } from './looks';
import { bigHomesFirst, isDoomed, keyOfSite, planSites, siteChanges, type SitePlan, woodOfLogs } from './sites';
import { doorCells, Stock, SITE_GROUND, STORE_GROUND, type StoreNeed } from './stock';
import { CLEARING, standing, wildLeft } from './trees';
import { type Quotas, ownsInputSlots, setInputBindsInMap, setOutBindsInMap } from './stores';
import { crewOpen, goodsFor, type Offer, owed, owing, type TownDeal } from './trade';
import { waitsForThings, type Chores, choresOf, crewOf, type Hired, type Idle, FAMINE, marketOf, type Resting, type Shop, type Task as ShopTask } from './market';
import { digNext, DRAINED, FLOODED, kindsUnder, PUMP_SECONDS, SURVEY_SECONDS, type Surveys, wetShare } from './underground';
import { BUILD_ROADS, buildTask, CARRY_TRADE, carriedFirst, FIRST_PULL, type First, gathersFirst, shareHands } from './priorities';
import { BOSS_NAMED, DeedBook, PEOPLE_EVERY_AWAY, postedOf } from './deeds';
import { allowed, copyTally, countMade, dayAt, leftOfPeriod, LIMITED, madeBy, noTally, type Plan, planLeft, productsOf, type Tally, withBoss } from './plans';
import { cellSpared, type SparedCells } from './spare';
import {
  allJobCounts,
  ARMY,
  BUILD_ROAD,
  UNBUILD_ROAD,
  BUILDING,
  CARVE,
  CATCH_FISH,
  DIG_MINE,
  CATCH_WILD,
  CHOP_TREE,
  BAKE_BREAD,
  craftSeconds,
  THRESH,
  type Job,
  type Jobs,
  MINE_STONE,
  PACE,
  SOW_FIELD,
  type JobCounts,
  labours,
  STEWARD,
  EATING,
  RIDE_FROM,
  SADDLING,
  TRANSPORT,
  UNEMPLOYED,
  WORKERS,
} from './work';
import { isWayWork, WAY_DOOMED, WAY_ROAD, wayClear, wayLeft } from './ways';
import {
  type Building,
  farmOf,
  FEEDER_PLAN,
  FIELD_SOWN,
  FIELD_TO_SOW,
  isPlaced,
  isWorkplace,
  isWorkshop,
  keepsTrees,
  openGround,
  layoutOf,
  MAX_SLOTS,
  ROAD,
  ROAD_PLAN,
  toClear,
  sawReach,
  treeMask,
  type WorkKind,
  type Workshop,
  ZONE_CELLS,
  type ZoneGrid,
} from './zones';

// Discrete-event agent simulation for time spent away (offline or hidden tab).
//
// Each living grown-up is simulated individually: they walk from where they
// currently stand along terrain-aware paths (roads 12% faster, woods 10%
// slower, avoiding water and mountains), reserve the specific tree, boulder,
// item, or slot they are heading for, work on it, and move on to their next
// task the moment the current one completes. Demographic events (births,
// children growing up into new workers, ageing, eating, starvation, death),
// crop ripening, planted tree growth, and periodic Steward re-evaluations
// happen at their exact scheduled timestamps in one unified event loop. At
// night people sleep: whoever is done with a task then takes the next one on
// in the morning (see daytime.ts).

/** The longest time away that is caught up on: a week. */
export const MAX_AWAY = 7 * 24 * 3600;
/** Seconds to pick something up, and to put it down. */
const HANDLE = 1;
/**
 * How often the bosses of working buildings look at demand and supply again (seconds; see market.ts).
 * While the country is watched they do every few seconds: as often as this the city comes out the same,
 * any less often and it grows more slowly than it would have with the page open.
 */
const BOSS_EVERY = 60;
/** How often the steward looks at what the city itself needs (seconds; see mayor.ts): as with the bosses, no less often than it takes for the city to come out as if watched. */
const CITY_EVERY = 2 * 60;
/** Chunk of building (or pumping) work per agent step so several people share it smoothly (seconds). */
const BUILD_CHUNK = 20;
/** How far (cells) a carrier with an animal goes round for more of what they carry. */
const MORE_WITHIN = 7;
/** Maximum cached Dijkstra distance fields from hubs (door, warehouses, workplaces). */
const MAX_HUBS = 200;
/** Safety cap on total processed discrete events (enough for hundreds of people over a full week). */
const MAX_EVENTS = 2_500_000;

/** Summary of what happened while the player was away, shown as a return chronicle. */
export interface OfflineReport {
  /** Seconds actually simulated. */
  seconds: number;
  born: number;
  grownUp: number;
  diedOld: number;
  diedHunger: number;
  /** Drowned in flooded mines. */
  drowned: number;
  /** Places the ground was surveyed round. */
  surveyed: number;
  ate: number;
  homesBuilt: number;
  workplacesBuilt: number;
  roadsBuilt: number;
  logs: number;
  stone: number;
  wheat: number;
  /** Potatoes dug on farms' beds. */
  potato: number;
  flour: number;
  bread: number;
  fish: number;
  /** Coal and iron ore mines dug up. */
  coal: number;
  ironOre: number;
  /** What smithies made, by kind (iron and weapons). */
  forged: Record<number, number>;
  /** Sacks of grain farms threshed. */
  grain: number;
  /** Fish and potatoes baked in bakeries' ovens. */
  bakedFish: number;
  bakedPotato: number;
  /** Meat baked there; raw meat of the animals slaughtered in pens; wild animals caught, and young ones born (see animals.ts). */
  bakedMeat: number;
  meat: number;
  animalsCaught: number;
  animalsBorn: number;
  saplingsPlanted: number;
  salvaged: number;
  stewardActive: boolean;
  /** The most people with no job the steward (and the bosses) had taken on at once. */
  stewardHired: number;
  /** The most people taken from other work at once to see to the food, and the beds and ovens (or millstones) leaders ordered. */
  movedToFood: number;
  bedsOrdered: number;
  ovensOrdered: number;
  feedersOrdered: number;
  /** What the steward had done in the city (see mayor.ts): how many times each. */
  cityOrdered: Partial<Record<CityOrder['what'], number>>;
  /** Warehouse IDs that filled up while bound to a workplace and stalled its yard. */
  blockedStores: number[];
  fell: boolean;
}

/** Where an individual adult ended up after offline time, for seamless handoff to live rendering. */
export interface OfflineAgent {
  id: number;
  job: Job;
  cell: number;
  post: number;
}

/** A country as it was left. */
export interface Away {
  zones: ZoneGrid | null;
  /** The city's land (see territory.ts layLands); null or left out for the whole disc it was founded with. */
  land?: Uint8Array | null;
  /** What it takes to work out the land its offices of the border give (see districts.ts), and those at work with since when (server seconds); left out where the server keeps none. Then `flat`, `fert` and the rest tell of the ground past the border too. */
  border?: Border;
  seats?: [number, number][];
  felled: Uint8Array | null;
  items: Items | null;
  /** Workers wanted in each working building's slots, by its north-west cell. */
  staff: Map<number, number> | null;
  jobs: Partial<Jobs> | null;
  people: number;
  /** Decides how the town lays its homes out (see planHomes). */
  seed: number;
  /** Trees growing on each cell of the hall's reach before any were felled or cleared away. */
  grown: Uint8Array;
  /** Open flat land, by index. */
  flat: (i: number) => boolean;
  /** The cell in front of the town hall's door. */
  door: number;
  crops?: Crops | null;
  fert?: Float32Array;
  wild?: Uint8Array;
  /** Per cell of the hall's reach: 1 where the wild plants are potatoes (see trees.ts wildPotato). */
  potato?: Uint8Array;
  stores?: { ids: Uint8Array; quotas: Quotas; binds?: Map<number, number>; doors?: Map<number, number>; fields?: Map<number, number>; storeys?: Map<number, string>; ovens?: Map<number, string>; surveys?: Surveys };
  gather?: Uint8Array | null;
  loot?: Loot | null;
  ways?: AwayWays | null;
  rocks?: Uint8Array;
  mined?: Uint8Array | null;
  reach?: Uint8Array | null;
  woodAt?: (dc: number, dr: number, k: number) => number;
  stoneAt?: (dc: number, dr: number, k: number) => number;
  /** What lies under each cell of a mine, or (`dry`) under the water there (see underground.ts); left out: stone. */
  underAt?: (b: Pick<Building, 'anchor' | 'dc' | 'dr' | 'w' | 'h'>, dry: boolean) => number[];
  mixed?: boolean;
  /** What its buildings and homes are (to be) built of (see looks.ts). */
  looks?: Uint8Array | null;
  grove?: Grove | null;
  dug?: Uint8Array | null;
  /** Whether the server keeps three saplings a tree (see grove.ts): without it no more than 4 a cell. */
  saplings?: boolean;
  folk?: Folk | null;
  key?: string;
  start?: number;
  ruins?: boolean;
  /** How the city was taken in war (see captureGrief in capture.ts); null or left out: it is under its own. */
  capture?: Capture | null;
  /** When the earliest of the wars the country is in was declared (server milliseconds); null or left out: it is in none. */
  war?: number | null;
  /** When people sleep (see daytime.ts): by the time of day at column `col` of the map, from `from` (server seconds) on; null or left out for never. */
  night?: { col: number; from: number } | null;
  /** The country's animals (see animals.ts): its pens with the kind picked for each (its key, see penKey; the plan, what it holds, whether they are out of their own land there), the wild ones caught lately, the wild herds within reach by cell of it, and the land the country lies on. */
  herds?: { pens: [number, PenPlan, Pen, boolean][]; /** Which pasture of its farm a cell is of. */ parts?: PastureParts; caught: Caught[]; orders?: AnimalOrder[]; wounds?: Wound[]; wild: { herd: Herd; g: number }[]; land: number };
  /** What its working buildings are to make at most and made so far (see plans.ts), by the days of column `col` of the map. */
  plans?: { col: number; plans: [number, Plan][]; made: Tally; /** What the people of each job do first (see priorities.ts). */ first?: First; /** What its leaders did, as stored (see deeds.ts); left out: nothing is written down. */ deeds?: [number, string][] };
  /** Whether its bosses and steward may have ovens and beds marked (see orders.ts). */
  orders?: boolean;
  /** What its steward may do about the city itself (see mayor.ts; left out: nothing): what the server keeps, the open water (by cell of the hall's square), and the day the player took something off the map, if they did. */
  city?: { can: City['can']; water: Uint8Array; spared?: SparedCells };
  /** What its trade warehouses are to have of each kind of thing (see trade.ts), and what was agreed with other countries: how it stands, and how long the way there is (cells). */
  trade?: [number, [number, number][]][];
  /** The offers themselves, for the steward. */
  offers?: [number, Offer[]][];
  deals?: (Omit<TownDeal, 'way'> & { length: number })[];
  /** Optional progress callback (0–1), called occasionally during long offline runs (e.g. from a Web Worker). */
  onProgress?: (share: number) => void;
}

export interface AwayWays {
  cells: Point[];
  values: Uint8Array;
  home: Uint8Array;
  /** Per cell, how many of the things to clear there are boulders (the last ones), and 1 where there is one thing more than its value counts (see wayLoad). */
  rocks?: Uint8Array;
  extra?: Uint8Array;
}

/** The country after the time away. */
export interface CaughtUp {
  zones: ZoneGrid;
  felled: Uint8Array;
  mined: Uint8Array;
  items: Items;
  loot: Loot | null;
  crops: Crops;
  ways: AwayWays | null;
  wayChunks?: Map<number, string | null>;
  /**
   * The cells of the zones the time away changed, from what they were when
   * the reckoning started to what they are after it (set by the town as it
   * takes the result up): stored cell by cell, so whatever the player marked
   * meanwhile (road drawn while a long time away was being worked out, or on
   * another device) is kept.
   */
  zoneEdits?: { index: number; from: number; to: number }[];
  /** The storeys of homes, when builders put more on any or took some off while nobody watched (see storeys.ts): all of them, in the database's form, by home. */
  storeys?: Map<number, string>;
  /** The ovens builders built or took apart while nobody watched (see ovens.ts), in order: their bakery, and their cell in it. */
  ovens?: { anchor: number; k: number; built: boolean; material: number }[];
  /** Its offices of the border at work, when they are not those from before; and its land and what sleeps on land lost then (`zones` has that too). */
  border?: { seats: number[]; land: Uint8Array | null };
  /** What the leaders of buildings ordered meanwhile (see orders.ts), before any of it was built. */
  orders?: Order[];
  /** The beds of homes builders put up, made beds in or pulled down meanwhile, by home (null: it is gone; see beds.ts), in the database's form. */
  beds?: Map<number, string | null>;
  /** Mines that were flooded or pumped dry meanwhile, as they stand now (see underground.ts), and the cells the ground was surveyed round. */
  mines?: [number, string][];
  surveyed?: number[];
  /** What its leaders did meanwhile was written down (see deeds.ts): all that is kept, and what of it changed. */
  deeds?: { kept: Map<number, string>; changes: Map<number, string | null> };
  /** The deals with other countries its carriers paid for or fetched goods of meanwhile: how much of either by then. */
  deals?: { id: string; p: number; t: number }[];
  gather: GatherGrid | null;
  grove: Grove | null;
  dug: Uint8Array | null;
  /** What the pens hold and which wild animals were caught, if there are pens. */
  herds: Herds | null;
  /** What the working buildings made, if it is counted. */
  made: Tally | null;
  folk: Folk | null;
  fell: number | null;
  changed: {
    zones: boolean;
    felled: boolean;
    items: boolean;
    crops: boolean;
    ways: boolean;
    gather: boolean;
    loot: boolean;
    mined: boolean;
    grove: boolean;
    dug: boolean;
    herds: boolean;
    made: boolean;
    folk: boolean;
    meals: boolean;
  };
  seconds: number;
  away: number;
  /** Detailed summary of events that occurred while away. */
  report: OfflineReport;
  /** Final positions and roles of individual adults at the end of the simulation. */
  agents: OfflineAgent[];
}

/** As in the watched town (see Town.threshWork). */
const THRESHED_MOST = 2 * STORE_STACK;

/** Euclidean distance between two cells of the hall's reach. */
const dist = (a: number, b: number) => {
  const [ax, ay] = reachMiddle(a);
  const [bx, by] = reachMiddle(b);
  return Math.hypot(ax - bx, ay - by);
};

// 8-direction neighbours for Dijkstra distance fields over the numbered cells round the hall.
const DIRS: [number, number, number][] = [
  [-1, 0, 1],
  [1, 0, 1],
  [0, -1, 1],
  [0, 1, 1],
  [-1, -1, Math.SQRT2],
  [1, -1, Math.SQRT2],
  [-1, 1, Math.SQRT2],
  [1, 1, Math.SQRT2],
];

/**
 * Cached terrain-aware travel times over the city's land:
 * roads 12% faster, woods 10% slower, water/mountains routed around.
 */
class WalkNet {
  private readonly step = new Float32Array(ZONE_CELLS);
  private readonly fields = new Map<number, Float32Array>();

  rebuild(zones: ZoneGrid, flat: (i: number) => boolean, trees: (i: number) => number, door: number): void {
    let same = true;
    // A built port's pier is walked as a road, all its cells.
    const layout = layoutOf(zones);
    const pier = (i: number) => layout.at[i] >= 0 && layout.buildings[layout.at[i]].kind === 'port' && !layout.buildings[layout.at[i]].planned;
    for (let i = 0; i < ZONE_CELLS; i++) {
      const z = zones[i];
      const step = Math.fround(z === ROAD || pier(i) ? 1 / 1.12 : flat(i) || i === door || z > 0 ? (trees(i) > 0 ? 1 / 0.9 : 1) : 0);
      if (this.step[i] === step) continue;
      this.step[i] = step;
      same = false;
    }
    // With nothing changed for those on foot, the ways worked out already hold.
    if (!same) this.fields.clear();
  }

  /** Computes (and caches) travel cost in cell-equivalents from `origin` to every cell of the territory. */
  private field(origin: number): Float32Array {
    let out = this.fields.get(origin);
    if (out) return out;
    if (this.fields.size >= MAX_HUBS) {
      const first = this.fields.keys().next().value;
      if (first !== undefined) this.fields.delete(first);
    }
    out = new Float32Array(ZONE_CELLS);
    out.fill(Infinity);
    const step = this.step;
    // Binary min-heap storing (cost, cell) in parallel arrays for zero allocations.
    const hCell: number[] = [];
    const hDist: number[] = [];
    const push = (c: number, d: number) => {
      let i = hCell.length;
      hCell.push(c);
      hDist.push(d);
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (hDist[p] <= d) break;
        hCell[i] = hCell[p];
        hDist[i] = hDist[p];
        i = p;
      }
      hCell[i] = c;
      hDist[i] = d;
    };
    const pop = (): number => {
      const top = hCell[0];
      const lc = hCell.pop()!;
      const ld = hDist.pop()!;
      if (hCell.length) {
        let i = 0;
        const n = hCell.length;
        for (;;) {
          const l = (i << 1) + 1;
          if (l >= n) break;
          const r = l + 1;
          const s = r < n && hDist[r] < hDist[l] ? r : l;
          if (ld <= hDist[s]) break;
          hCell[i] = hCell[s];
          hDist[i] = hDist[s];
          i = s;
        }
        hCell[i] = lc;
        hDist[i] = ld;
      }
      return top;
    };

    out[origin] = 0;
    push(origin, 0);
    while (hCell.length) {
      const u = pop();
      const du = out[u];
      const ux = CELL_DC[u];
      const uy = CELL_DR[u];
      const su = step[u] || 1;
      for (let k = 0; k < DIRS.length; k++) {
        const [dx, dy, len] = DIRS[k];
        const v = cellIndex(ux + dx, uy + dy);
        if (v < 0) continue;
        const sv = step[v];
        if (sv <= 0) continue;
        const nd = du + len * 0.5 * (su + sv);
        if (nd < out[v]) {
          out[v] = nd;
          push(v, nd);
        }
      }
    }
    this.fields.set(origin, out);
    return out;
  }

  /** Walking time in seconds between two cells, respecting roads, woods and impassable terrain. */
  time(a: number, b: number, hubs: Set<number>): number {
    if (a === b) return 0;
    if (a >= 0 && a < ZONE_CELLS && b >= 0 && b < ZONE_CELLS) {
      let d = Infinity;
      if (hubs.has(a)) d = this.field(a)[b];
      else if (hubs.has(b)) d = this.field(b)[a];
      else {
        const dA = this.fields.get(a);
        if (dA) d = dA[b];
        else {
          const dB = this.fields.get(b);
          if (dB) d = dB[a];
        }
      }
      // Mountain edges / ports may be approached from an adjacent walkable cell.
      if (!Number.isFinite(d) && (hubs.has(a) || hubs.has(b))) {
        const f = hubs.has(a) ? this.field(a) : this.field(b);
        const target = hubs.has(a) ? b : a;
        for (const [dx, dy, len] of DIRS) {
          const near = stepFrom(target, dx, dy);
          if (near < 0) continue;
          const nd = f[near] + len * 0.5;
          if (nd < d) d = nd;
        }
      }
      if (Number.isFinite(d)) return d / PACE;
    }
    return dist(a, b) / PACE;
  }
}

type AgentTask =
  | { kind: 'carry'; from: number; to: number; item: number; pen: number }
  | { kind: 'trade'; deal: string; pay: number; carry: number; pen: number }
  | { kind: 'herd'; pen: number; act: 'feed' | 'kill' | 'meat' | 'catch'; to: number; sheaf: boolean }
  | { kind: 'order'; order: AnimalOrder; to: number }
  | { kind: 'site_free'; cell: number; to: number; thing: number; rock: boolean }
  | { kind: 'site_tree'; siteKey: string; cell: number; to: number; wood: number }
  | { kind: 'site_clear'; siteKey: string; cell: number; to: number; item: number }
  | { kind: 'site_bring'; siteKey: string; source: number; cell: number; item: number }
  | { kind: 'site_build'; siteKey: string; anchor: number; work: number }
  | { kind: 'way_clear'; index: number; to: number; thing: number; rock: boolean }
  | { kind: 'way_road'; index: number }
  | { kind: 'farm_harvest'; farm: number; field: number; to: number; item: number }
  | { kind: 'farm_sow'; farm: number; field: number; source: number; wild: boolean; potato: boolean }
  | { kind: 'saw_chop'; mill: number; tree: number; to: number; wood: number; wild: boolean }
  | { kind: 'saw_plant'; mill: number; spot: number; source: number; dig: boolean; sapling: number }
  | { kind: 'workshop'; shop: number; shopKind: Workshop; to: number; input: number; output: number; part?: number; bake?: { oven: number; from: number; until: number } }
  | { kind: 'thresh'; shop: number; to: number; bake: { oven: number; from: number; until: number } }
  | { kind: 'stoke'; shop: number; oven: number; fuel: number; tree: number }
  | { kind: 'pump'; shop: number }
  | { kind: 'office'; shop: number }
  | { kind: 'drill'; cell: number }
  | { kind: 'gather'; cell: number; gatherKind: number; to: number; thing: number };

interface Agent {
  id: number;
  /** What they were born to do (see callings.ts). */
  calling: Calling;
  job: Job;
  post: number;
  cell: number;
  /** Item currently carried by this agent (0 if none), used for safe rollback on death or end-of-away. */
  load: number;
  loadFrom: number;
  heldCell: number;
  /** What more of `load` goes with them on an animal: the warehouse cell held for each. */
  more: number[];
  task: AgentTask | null;
  /** The pen (its key) of the animal they ride for it, or -1 (carriers' is in their task). */
  ride: number;
  /** Simulated time (seconds since `start`) when the current action finishes, or Infinity while asleep. */
  nextAt: number;
  /** Index inside the agent event min-heap (-1 if not queued). */
  heapIndex: number;
  /** False once removed (died). */
  alive: boolean;
}

/** Min-heap of agents ordered by `nextAt`, supporting O(log N) updates and removals. */
class AgentHeap {
  readonly items: Agent[] = [];

  get size(): number {
    return this.items.length;
  }

  peek(): Agent | undefined {
    return this.items[0];
  }

  push(a: Agent): void {
    a.heapIndex = this.items.length;
    this.items.push(a);
    this.up(a.heapIndex);
  }

  update(a: Agent): void {
    if (a.heapIndex < 0) {
      if (Number.isFinite(a.nextAt)) this.push(a);
      return;
    }
    if (!Number.isFinite(a.nextAt)) {
      this.remove(a);
      return;
    }
    this.up(a.heapIndex);
    this.down(a.heapIndex);
  }

  remove(a: Agent): void {
    const i = a.heapIndex;
    if (i < 0) return;
    const last = this.items.pop()!;
    a.heapIndex = -1;
    if (i < this.items.length) {
      this.items[i] = last;
      last.heapIndex = i;
      this.up(i);
      this.down(i);
    }
  }

  pop(): Agent | undefined {
    const top = this.items[0];
    if (!top) return undefined;
    this.remove(top);
    return top;
  }

  private up(i: number): void {
    const a = this.items[i];
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.items[p].nextAt <= a.nextAt) break;
      this.items[i] = this.items[p];
      this.items[i].heapIndex = i;
      i = p;
    }
    this.items[i] = a;
    a.heapIndex = i;
  }

  private down(i: number): void {
    const n = this.items.length;
    const a = this.items[i];
    for (;;) {
      const l = (i << 1) + 1;
      if (l >= n) break;
      const r = l + 1;
      const s = r < n && this.items[r].nextAt < this.items[l].nextAt ? r : l;
      if (a.nextAt <= this.items[s].nextAt) break;
      this.items[i] = this.items[s];
      this.items[i].heapIndex = i;
      i = s;
    }
    this.items[i] = a;
    a.heapIndex = i;
  }
}

/** What the people of a country got done in `seconds` while nobody watched. */
export function catchUp(away: Away, seconds: number): CaughtUp {
  const zones = away.zones ? away.zones.slice() : new Uint8Array(ZONE_CELLS);
  /** The city's land, which its offices of the border widen (see districts.ts), and where its people gather. */
  let land = away.land ?? null;
  let reach = away.reach ?? null;
  const offices = away.border ? new Offices(away.seats) : null;
  /** What sleeps on land that was lost. */
  let asleep = away.border?.asleep ?? null;
  let officesMoved = false;
  /** How many cells there are to look through for what is done on the city's land. */
  let cells = cellsOn(land);
  /** Open flat land of the city's own. */
  const flat = (i: number) => onLand(land, i) && away.flat(i);
  const felled = new Uint8Array(REACH_CELLS);
  if (away.felled) felled.set(away.felled.subarray(0, REACH_CELLS));
  const mined = new Uint8Array(REACH_CELLS);
  if (away.mined) mined.set(away.mined.subarray(0, REACH_CELLS));
  const stock = new Stock();
  stock.mixing = away.mixed === true;
  if (away.trade) stock.trade = new Map(away.trade.map(([id, kinds]) => [id, new Map(kinds)]));
  const deals = (away.deals ?? []).map((d) => ({ ...d }));
  const dealsMoved = new Set<string>();
  if (away.items) stock.items = away.items.slice();
  const total = Math.max(0, Math.min(seconds, MAX_AWAY));

  const report: OfflineReport = {
    seconds: 0,
    born: 0,
    grownUp: 0,
    diedOld: 0,
    diedHunger: 0,
    drowned: 0,
    surveyed: 0,
    ate: 0,
    homesBuilt: 0,
    workplacesBuilt: 0,
    roadsBuilt: 0,
    logs: 0,
    stone: 0,
    wheat: 0,
    potato: 0,
    grain: 0,
    flour: 0,
    bread: 0,
    fish: 0,
    coal: 0,
    ironOre: 0,
    forged: {},
    bakedFish: 0,
    bakedPotato: 0,
    bakedMeat: 0,
    meat: 0,
    animalsCaught: 0,
    animalsBorn: 0,
    saplingsPlanted: 0,
    salvaged: 0,
    stewardActive: false,
    stewardHired: 0,
    movedToFood: 0,
    bedsOrdered: 0,
    ovensOrdered: 0,
    feedersOrdered: 0,
    cityOrdered: {},
    blockedStores: [],
    fell: false,
  };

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
  /** How happy the people are (see joyAt in mood.ts) since they last changed; null: to be worked out when it matters. */
  let joy: number | null = null;
  /** When that was (server seconds): no child comes sooner for it than that. */
  let joyFrom = -Infinity;
  let fell: number | null = null;
  let housing = { homes: 0, room: 0 };
  /** Those who have the work they were born for (see callings.ts). */
  let called = new Set<number>();
  /** How many soldiers live in barracks, and need no home (see army.ts). */
  let inBunks = 0;

  const dcs = CELL_DC;
  const drs = CELL_DR;
  let mask = treeMask(zones);

  const trees = (i: number) =>
    pastBorder(land, i) ? Math.max(0, (away.grown[i] ?? 0) - felled[i]) : standing(away.grown[i], dcs[i], drs[i], keepsTrees(mask, i), felled[i]);
  const rocks = (i: number) => Math.max(0, (away.rocks?.[i] ?? 0) - mined[i]);

  const grove = away.grove && away.dug ? copyGrove(away.grove) : null;
  const dug = new Uint8Array(REACH_CELLS);
  if (away.dug) dug.set(away.dug.subarray(0, REACH_CELLS));
  const groveCells = new Set<number>();
  if (grove) for (let i = 0; i < ZONE_CELLS; i++) if (grove.wood[i]) groveCells.add(i);
  const planted = (i: number) => (grove && i < ZONE_CELLS && grove.wood[i] ? 1 : 0);
  const ripe = (i: number) => !!grove && i < ZONE_CELLS && grove.wood[i] > 0 && grove.growth[i] >= 1;
  const blocks = (i: number) => trees(i) + rocks(i) + planted(i);

  const stoneAt = (i: number, offset = 0) => {
    if (!away.stoneAt) return STONE;
    const [dc, dr] = reachAt(i);
    return away.stoneAt(dc, dr, Math.max(0, rocks(i) - 1 - offset));
  };
  /** What each mine digs, by its anchor, what share of its cells has water under them, and how many blocks were set about so far. */
  const unders = new Map<number, number[]>();
  const underOf = (b: Building): number[] => {
    let under = unders.get(b.anchor);
    if (!under) unders.set(b.anchor, (under = away.underAt?.(b, true) ?? b.cells.map(() => STONE)));
    return under;
  };
  const wetOf = (b: Building): number => wetShare(away.underAt?.(b, false) ?? []);
  /** Mines flooded or pumped dry meanwhile, and the ground still to survey and surveyed. */
  const mineStates = new Map<number, string>();
  /** Seconds of pumping done in each flooded mine. */
  const pumped = new Map<number, number>();
  const surveyLeft = new Set([...(away.stores?.surveys ?? [])].filter(([, done]) => !done).map(([cell]) => cell));
  const surveyed: number[] = [];
  const offers = new Map<number, readonly Offer[]>(away.offers ?? []);
  const surveys = new Map(away.stores?.surveys ?? []);
  let digs = 0;
  const woodAt = (i: number, offset = 0) => {
    if (!away.woodAt) return LOG;
    const [dc, dr] = reachAt(i);
    return away.woodAt(dc, dr, Math.max(0, trees(i) - 1 - offset));
  };

  const changed = {
    zones: false,
    felled: false,
    items: false,
    crops: false,
    ways: false,
    gather: false,
    loot: false,
    mined: false,
    grove: false,
    dug: false,
    herds: false,
    made: false,
    folk: false,
    meals: false,
  };

  const loot = away.loot ? copyLoot(away.loot) : null;
  const ways = away.ways ? { ...away.ways, values: away.ways.values.slice(), extra: away.ways.extra?.slice() } : null;
  const wayPlan = ways ? ways.cells.map((_, k) => k) : [];
  const doorAt = middle(away.door);
  const wayDist = (k: number) => Math.hypot(ways!.cells[k][0] + 0.5 - doorAt[0], ways!.cells[k][1] + 0.5 - doorAt[1]);
  // The animals: what each pen holds, and the wild ones caught.
  const pens = new Map((away.herds?.pens ?? []).map(([anchor, plan, pen, foreign]) => [anchor, { plan, pen: copyPen(pen), foreign }]));
  const caught = (away.herds?.caught ?? []).map((c) => ({ ...c }));
  /** What the player wants done with single animals. */
  const orders = (away.herds?.orders ?? []).map((o) => ({ ...o }));
  const wildAnimals = away.herds?.wild ?? [];
  /** The animals struck but not dead yet, with the pens they may be of (see animals.ts): killing one takes as many blows as it has health for. */
  const struck: Pick<Herds, 'wounds' | 'pens'> = { wounds: (away.herds?.wounds ?? []).map((w) => ({ ...w })), pens: new Map([...pens].map(([key, { pen }]) => [key, pen])) };
  const parts = new Map(away.herds?.parts ?? []);
  // What the working buildings made, and are to make at most.
  // Counted where the server keeps no plans too, for the steward.
  const made = away.plans ? copyTally(away.plans.made) : away.jobs?.steward ? noTally() : null;
  const quotas = new Map(away.plans?.plans ?? []);
  const first = away.plans?.first;
  const kindsFirst = carriedFirst(first);
  // The buildings with a boss (see market.ts): how many of each thing they are to have made today, and whom the bosses took on.
  let bossy = made ? [...quotas].filter(([, plan]) => plan.boss).map(([anchor]) => anchor) : [];
  const goals = new Map<number, Map<number, number>>();
  const hired: Hired = new Map();
  const muster: Muster = { needed: 0, since: null };
  const idling: Idle = new Map();
  const resting: Resting = new Set();
  let shopTasks: ReadonlyMap<number, ShopTask> | null = null;
  let fedFor = Infinity;
  /** Logs builders leave to the ovens, as Town.fuelKept. */
  let fuelKept = 0;
  /** Whether the ovens are out of fuel: trees are felled before saplings are planted then. */
  let fuelShort = false;
  /** Logs the ovens are to burn soon (see City.fuel). */
  let burnt = 0;
  let bossNextAt = 0;
  let cityNextAt = 0;
  const dayNow = (now: number) => dayAt(away.plans?.col ?? 0, start + now);
  const count = (anchor: number, kind: number, now: number, n = 1) => {
    if (!made) return;
    countMade(made, dayNow(now), anchor, kind, n);
    if (away.plans) changed.made = true;
  };
  // The fuel in the ovens (see fuel.ts), as Town.burns and the like; what a bake takes is burnt once it is taken on.
  const burns = (b: Building) => b.kind === 'bakery' && !!away.plans;
  const fuelLeft = (b: Building, o: { k: number }) => (burns(b) ? fuelIn(made!, b.cells[o.k]) : Infinity);
  const refuel = (cell: number, seconds: number) => {
    addFuel(made!, cell, seconds);
    changed.made = true;
  };
  /** What lies ready in the smithies (see smithy.ts). */
  const smithies = made ?? noTally();
  const laid = (anchor: number, part: number, n: number) => {
    addPart(smithies, anchor, part, n);
    if (made) changed.made = true;
  };
  /** How many more things of `kind` a building is to make, by what it made already. */
  const planned = (anchor: number, kind: number, now: number): number => {
    // Seed cut off a bed is to sow it again, whatever is asked for: with none cut nothing would ever grow there again.
    if (kind === SEED) return Infinity;
    const goal = goals.get(anchor);
    if (goal && made) return Math.max(0, (goal.get(kind) ?? 0) - madeBy(made, dayNow(now), anchor, kind, false));
    return made && quotas.has(anchor) ? planLeft(quotas.get(anchor), made, dayNow(now), anchor, kind) : Infinity;
  };
  /** The same less what is being made there now: whether another may be started on. */
  const open = (anchor: number, kind: number, now: number): boolean => {
    const left = planned(anchor, kind, now);
    if (left === Infinity || left <= 0) return left > 0;
    let going = 0;
    for (const { task } of agents) {
      if (!task) continue;
      if (task.kind === 'saw_chop' ? task.mill === anchor && task.wood === kind : task.kind === 'farm_harvest' ? task.farm === anchor && task.item === kind : task.kind === 'workshop' ? task.shop === anchor && task.output === kind : task.kind === 'thresh' && task.shop === anchor && kind === GRAIN) going++;
    }
    return left > going;
  };
  const crops: Crops = away.crops ? copyCrops(away.crops) : noCrops();

  const gather = away.gather ? away.gather.slice() : away.city && away.jobs?.steward ? new Uint8Array(REACH_CELLS) : null;
  const marked: number[] = [];
  if (gather) for (let i = 0; i < gather.length; i++) if (GATHERED.includes(gather[i])) marked.push(i);
  const tufts = (i: number) => (away.wild?.[i] ? wildLeft(away.wild[i], away.grown[i] ?? 0, felled[i]) : 0);
  const wildHere = (i: number) => tufts(i) > 0 && (pastBorder(land, i) || zones[i] === 0);
  const wildReady = (i: number) => wildHere(i) && felled[i] >= (away.grown[i] ?? 0);

  const markDone = (i: number) => {
    if (!gather?.[i]) return;
    gather[i] =
      gather[i] === SALVAGE
        ? gatherKindOf(trees(i), away.rocks ? rocks(i) : 0, wildHere(i))
        : gather[i] === SAPLINGS_MARK
          ? 0
          : gather[i] === LOG
          ? gatherKindOf(0, rocks(i), wildHere(i))
          : gather[i] === STONE
            ? gatherKindOf(0, 0, wildHere(i))
            : 0;
    changed.gather = true;
  };
  const doneHere = (i: number) =>
    gather![i] === SALVAGE
      ? lootOn(loot, i) <= 0
      : gather![i] === SAPLINGS_MARK
        ? saplingsHere(i) <= 0
        : gather![i] === LOG
        ? trees(i) + planted(i) <= 0
        : gather![i] === STONE
          ? !!away.rocks && rocks(i) <= 0
          : gather![i] === SEED
            ? !wildHere(i)
            : false;

  // Fast incremental indices for items, crops, and incoming reservations.
  const counts = new Uint32Array(KINDS);
  const loose = new Set<number>();
  const heldRoom = new Int16Array(ZONE_CELLS);
  const heldKind = new Uint8Array(ZONE_CELLS);
  const sownCells = new Set<number>();
  for (let i = 0; i < ZONE_CELLS; i++) {
    for (let k = 0; k < STACK; k++) {
      const kind = stock.items[i * STACK + k];
      if (!kind) break;
      counts[kind]++;
    }
    if (zones[i] === FIELD_SOWN && crops.units[i] === 0) sownCells.add(i);
  }

  const syncLoose = (i: number) => {
    if (i < 0 || i >= ZONE_CELLS) return;
    if (stock.count(i) > 0 && stock.ground[i] !== STORE_GROUND) loose.add(i);
    else loose.delete(i);
  };
  const reserveRoom = (a: Agent, i: number, kind: number) => {
    a.heldCell = i;
    heldRoom[i]++;
    if (heldRoom[i] === 1) heldKind[i] = kind;
    else if (heldKind[i] !== kind) heldKind[i] = 255;
  };
  const releaseRoom = (a: Agent) => {
    for (const i of a.heldCell >= 0 ? [a.heldCell, ...a.more] : a.more) {
      heldRoom[i] = Math.max(0, heldRoom[i] - 1);
      if (heldRoom[i] === 0) heldKind[i] = 0;
    }
    a.heldCell = -1;
  };
  const putItem = (i: number, kind: number) => {
    let dest = i;
    if (stock.room(dest, kind, blocks(dest)) <= 0) {
      const alt = stock.dropNear(middle(dest)[0], middle(dest)[1], kind, blocks);
      if (alt >= 0) dest = alt;
      else return;
    }
    stock.put(dest, kind);
    // The first of a kind of food makes everyone happier.
    if (!counts[kind] && FOODS.includes(kind)) joy = null;
    counts[kind]++;
    syncLoose(dest);
    changed.items = true;
  };
  const takeItem = (i: number, want: number): number => {
    const kind = stock.take(i, want);
    if (kind > 0) {
      if (counts[kind] > 0) counts[kind]--;
      if (!counts[kind] && FOODS.includes(kind)) joy = null;
      syncLoose(i);
      changed.items = true;
    }
    return kind;
  };
  /** Effective free room for `kind` on cell `i`, accounting for incoming items already en route. */
  const availRoom = (i: number, kind: number): number => {
    const r = stock.room(i, kind, blocks(i));
    if (r <= 0) return 0;
    const canMix = stock.mixing && stock.ground[i] === STORE_GROUND;
    if (!canMix && heldRoom[i] > 0 && heldKind[i] !== kind) return 0;
    return Math.max(0, r - heldRoom[i]);
  };
  /** Drop cell near `(x, y)` that still has unreserved space. */
  const dropSpot = (x: number, y: number, kind: number, ok?: (i: number) => boolean, need: StoreNeed = null): number =>
    stock.dropNear(x, y, kind, blocks, (i) => availRoom(i, kind) > 0 && (!ok || ok(i)), need);
  /** Where the workers of `b` put a thing of `kind` they made: a yard cell with unreserved space, or one of the warehouse it is tied to (see Stock.yardOf). */
  const yardSpot = (b: Building, kind: number): number => {
    if (stock.carries(b, kind)) return stock.yardOf(b, kind, blocks, (i) => availRoom(i, kind) > 0);
    const first = stock.yardOf(b, kind, blocks);
    if (first >= 0 && availRoom(first, kind) > 0) return first;
    // Check other cells of the yard when the first one is already reserved to capacity.
    let best = -1;
    let bestScore = Infinity;
    const cx = b.dc + b.w / 2;
    const cy = b.dr + b.h / 2;
    const pad = 2;
    for (let r = b.dr - pad; r <= b.dr + b.h - 1 + pad; r++) {
      for (let c = b.dc - pad; c <= b.dc + b.w - 1 + pad; c++) {
        const i = cellIndex(c, r);
        if (i < 0 || !stock.inYard(b, i) || availRoom(i, kind) <= 0) continue;
        const [mx, my] = middle(i);
        const d = Math.hypot(mx - cx, my - cy) - (stock.count(i) > 0 ? 0.5 : 0);
        if (d < bestScore) {
          bestScore = d;
          best = i;
        }
      }
    }
    return best;
  };

  // Reservations so two individual agents never double-book the same tree, rock, site slot, or harvest unit.
  const busyTrees = new Map<number, number>();
  const busyRocks = new Map<number, number>();
  const busyWild = new Map<number, number>();
  const busySalvage = new Map<number, number>();
  const busyDig = new Map<number, number>();
  const busyPlant = new Set<number>();
  const busyCrops = new Map<number, number>();
  const busySow = new Map<number, number>();
  const busySites = new Map<string, number>();
  const busySiteNeed = new Set<number>();
  const busyWay = new Set<number>();
  const built = new Map<string, number>();

  const inc = (m: Map<number, number>, k: number) => m.set(k, (m.get(k) ?? 0) + 1);
  const dec = (m: Map<number, number>, k: number) => {
    const n = (m.get(k) ?? 0) - 1;
    if (n > 0) m.set(k, n);
    else m.delete(k);
  };
  const incS = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1);
  const decS = (m: Map<string, number>, k: string) => {
    const n = (m.get(k) ?? 0) - 1;
    if (n > 0) m.set(k, n);
    else m.delete(k);
  };

  const walkNet = new WalkNet();
  const hubs = new Set<number>();

  let sites: SitePlan[] = [];
  const siteByKey = new Map<string, SitePlan>();
  let buildingsByAnchor = new Map<number, Building>();
  let sawReaches = new Map<number, number[]>();
  let farmFields = new Map<number, number[]>();
  let stores: number[] = [];
  let layout = layoutOf(zones);
  let pastures = new Map<number, Pasture>();
  placeDoors(layout.buildings, away.stores?.doors);
  let dirty = true;
  // Storeys of homes, as builders put more on them.
  const storeys = new Map(away.stores?.storeys ?? []);
  let storeysChanged = false;
  // Ovens of bakeries, as builders build them, and until when each is baked in (by bakery, then by its cell in it).
  const ovens = new Map(away.stores?.ovens ?? []);
  const ovensDone: NonNullable<CaughtUp['ovens']> = [];
  // Which farm each bed is tied to, those ordered meanwhile too.
  const ties = away.stores?.fields || away.orders ? new Map(away.stores?.fields ?? []) : null;
  const ledOrders: Order[] = [];
  const deeds = away.plans?.deeds ? new DeedBook(new Map(away.plans.deeds)) : null;
  /** The city as it stands, for telling what of all that was ordered is built. */
  const stands = () => ({ zones, layout, ties, ovens, binds, storeys });
  // Which warehouse each cell is of, and what is built of what, as the steward has more marked.
  const binds = new Map(away.stores?.binds ?? []);
  const storeIds = away.stores?.ids.slice() ?? new Uint8Array(ZONE_CELLS);
  let looks = away.looks ?? null;
  const bedsDone = new Map<number, string | null>();
  /** Keeps the beds of a home as they are now. */
  const keepBeds = (anchor: number, text: string | null) => {
    if (text) ovens.set(anchor, text);
    else ovens.delete(anchor);
    bedsDone.set(anchor, text);
  };
  const ovenBusy = new Map<number, Map<number, number>>();
  let plannedFor = living;

  // Individual agents & event heap.
  const agents: Agent[] = [];
  const heap = new AgentHeap();
  const stewardWants = !!away.jobs?.steward;
  let jobsDirty = true;

  // Workforce targets (from player sliders, with those the bosses and the steward take on).
  /** Whether a cell is marked to pull down what stands on it. */
  const doomed = gather ? (i: number) => gather[i] === UNBUILD : null;
  /** The jobs the player shared out, with the soldiers the barracks want. */
  const wantedJobs = () => withArmy(away.jobs, garrisons(layout, away.staff, doomed));
  let wantJobs: JobCounts = allJobCounts(adults, wantedJobs());
  let wantStaff = new Map<number, number>();

  const replan = (people: number) => {
    plannedFor = people;
    const going = sites
      .filter((s) => s.kind === 'home' && (built.has(keyOfSite(s)) || s.need.some((kind, k) => kind > 0 && stock.amount(s.cells[k], kind) > 0)))
      .map((s) => ({ ...s, progress: (built.get(keyOfSite(s)) ?? 0) / s.seconds }));
    sites = planSites(zones, layout, Math.max(0, people - inBunks), flat, trees, away.seed, going, looks, ties, doomed, storeys, ovens);
    stock.laySites(sites);
    sites = bigHomesFirst(sites.sort((a, b) => dist(a.anchor, away.door) - dist(b.anchor, away.door)));
    siteByKey.clear();
    for (const s of sites) siteByKey.set(keyOfSite(s), s);
  };

  /** Counts the soldiers living in barracks, as they and their bunks are now; true when that changed. */
  const countBunks = (): boolean => {
    const beds = bedsIn(layout, ovens, doomed);
    const before = inBunks;
    inBunks = 0;
    if (beds.size) {
      const posts = garrisons(layout, away.staff, doomed);
      inBunks = bunked(beds, allJobCounts(adults, withArmy(away.jobs, posts)), posts, commanded(layout, quotas, doomed));
    }
    return inBunks !== before;
  };

  const buildStaffFromPlayer = () => {
    wantStaff = new Map();
    for (const b of layout.buildings) {
      // Nobody works in one being pulled down.
      if (!isWorkplace(b.kind) || b.planned || isDoomed(b, doomed)) continue;
      const w = Math.min(seatsIn(b.kind), away.staff?.get(b.anchor) ?? (b.worked ? 1 : 0));
      if (w > 0) wantStaff.set(b.anchor, w);
    }
  };

  const refresh = () => {
    dirty = false;
    layout = layoutOf(zones);
    placeDoors(layout.buildings, away.stores?.doors);
    mask = treeMask(zones);
    if (grove) {
      for (const i of [...groveCells]) {
        if (openGround(zones[i]) || !grove.wood[i]) continue;
        grove.wood[i] = 0;
        grove.growth[i] = 0;
        groveCells.delete(i);
        changed.grove = true;
      }
    }
    stock.lay(zones, flat, doorCells(layout, away.door));
    if (away.stores) stock.layStores(storeIds, away.stores.quotas, binds, layout.buildings, ties);
    stores = [];
    loose.clear();
    for (let i = 0; i < Math.max(cells, stock.reached); i++) {
      if (stock.ground[i] === STORE_GROUND) stores.push(i);
      else if (stock.count(i) > 0) loose.add(i);
    }
    if (folk) housing = housingOf(zones, layout, flat, storeys, ovens);
    countBunks();
    joy = null;
    buildingsByAnchor = new Map();
    sawReaches = new Map();
    farmFields = new Map();
    hubs.clear();
    hubs.add(away.door);
    for (const b of layout.buildings) {
      buildingsByAnchor.set(b.anchor, b);
      if (isWorkplace(b.kind) && !b.planned) {
        hubs.add(b.anchor);
        if (b.kind === 'sawmill') sawReaches.set(b.anchor, sawReach(zones, b, ties));
        else if (b.kind === 'farm') farmFields.set(b.anchor, []);
      }
    }
    for (let i = 0; i < cells; i++) {
      if (zones[i] !== FIELD_SOWN && zones[i] !== FIELD_TO_SOW) continue;
      const k = farmOf(layout, i, ties);
      if (k >= 0) farmFields.get(layout.buildings[k].anchor)?.push(i);
    }
    pastures = new Map();
    for (const b of layout.buildings) {
      if (b.kind === 'farm' && !b.planned && pens.size) for (const pasture of pasturesOf(zones, layout, b, ties, ovens, parts)) pastures.set(pasture.key, pasture);
    }
    // Cache representative cells of warehouses as hubs so carrier lookups are O(1).
    const seenStore = new Set<number>();
    for (const s of stores) {
      const sid = stock.storeId[s];
      if (!seenStore.has(sid)) {
        seenStore.add(sid);
        hubs.add(s);
      }
    }
    walkNet.rebuild(zones, flat, trees, away.door);
    replan(Math.max(living, plannedFor));
    buildStaffFromPlayer();
    jobsDirty = true;
  };

  /** Looks which offices of the border somebody runs; with others than before, the city's land is another from now on, and what slept there wakes (or what stands there falls asleep). */
  const lookAtOffices = (now: number): boolean => {
    if (!offices || !away.border) return false;
    const built = new Set<number>();
    for (const b of layout.buildings) if (b.kind === 'district' && !b.planned && !isDoomed(b, doomed)) built.add(b.anchor);
    if (!built.size && !offices.active.size) return false;
    const heads = new Map<number, Agent>();
    for (const a of agents) if (a.alive && a.job === WORKERS && built.has(a.post)) heads.set(a.post, a);
    if (!offices.look(start + now, built, (anchor) => heads.has(anchor), (anchor) => heads.get(anchor)!.cell === anchor)) return false;
    officesMoved = true;
    // (Times as the server has them, in milliseconds.)
    const next = landWith(away.border.claims, new Map([...offices.active].map(([anchor, since]) => [anchor, since * 1000])));
    if (next === land) return false;
    const whole = asleep ? covered(zones, asleep) : zones.slice();
    land = next;
    asleep = asleepZones(whole, land);
    zones.set(awakeZones(whole, land));
    cells = cellsOn(land);
    reach = reach && reach.map((ok, i) => (ok || (onLand(land, i) && away.flat(i)) ? 1 : 0));
    dirty = true;
    return true;
  };

  /** The nearest wild wheat (or, for `seed` POTATO, wild potatoes) with tufts left and no trees standing there. */
  const wildNear = (cell: number, seed: number = SEED): number => {
    if (!away.wild) return -1;
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < cells; i++) {
      if (!away.wild[i] || seedOf(away.potato?.[i] ?? 0) !== seed || zones[i] !== 0 || !wildReady(i)) continue;
      if (tufts(i) <= (busyWild.get(i) ?? 0)) continue;
      const d = dist(i, cell);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  };

  const plantSpot = (b: Building, i: number) =>
    !!grove &&
    zones[i] === 0 &&
    flat(i) &&
    !grove.wood[i] &&
    !busyPlant.has(i) &&
    !gather?.[i] &&
    !stock.kept[i] &&
    !stock.keptClear(b, i) &&
    trees(i) <= 0 &&
    rocks(i) <= 0 &&
    stock.count(i) <= 0 &&
    heldRoom[i] <= 0 &&
    (Math.abs(dcs[i]) > CLEARING || Math.abs(drs[i]) > CLEARING);

  const cutCap = away.saplings ? MAX_CUT : OLD_MAX_CUT;
  /** Saplings left to take from the wild trees of a cell: three a tree, a third of its crown each. */
  const saplingsHere = (i: number) => (grove ? saplingsLeft(trees(i), dug[i], cutCap) : 0);
  /** The log of the tree felled next on a cell, besides those someone is at: a wild one while any stands there, otherwise the one planted there. */
  const logOn = (i: number) => (trees(i) > (busyTrees.get(i) ?? 0) ? woodAt(i, busyTrees.get(i) ?? 0) : logOf(grove!.wood[i]));
  /** A grown planted tree was felled: one of its wood is planted in its place, unless road or a home goes there; its second sapling lies down by it, while the sawmills have open ground for more than lie ready. */
  const fellPlanted = (i: number, now: number) => {
    if (!grove) return;
    if (toClear(zones[i])) {
      grove.wood[i] = 0;
      groveCells.delete(i);
    }
    grove.growth[i] = 0;
    changed.grove = true;
    if (!grove.wood[i]) return;
    const ground = new Set<number>();
    for (const b of layout.buildings) if (b.kind === 'sawmill' && !b.planned) for (const k of sawReaches.get(b.anchor) ?? []) if (plantSpot(b, k)) ground.add(k);
    if (ground.size <= stock.freeCount(SAPLING)) return;
    const kind = saplingOf(grove.wood[i]);
    const to = dropSpot(middle(i)[0], middle(i)[1], kind);
    if (to < 0) return;
    putItem(to, kind);
    wakeForItem(now, to, kind);
  };
  let wildSaplings: number[] | null = null;
  const saplingNear = (to: number): number => {
    if (!wildSaplings) {
      wildSaplings = [];
      for (let i = 0; i < REACH_CELLS; i++) if ((!reach || reach[i]) && saplingsHere(i) > 0) wildSaplings.push(i);
    }
    let best = -1;
    let bestD = Infinity;
    for (const i of wildSaplings) {
      if (saplingsHere(i) <= (busyDig.get(i) ?? 0)) continue;
      const d = dist(i, to);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    if (best < 0 && busyDig.size === 0) wildSaplings = [];
    return best;
  };

  const nextSapling = (i: number) => {
    if (!away.woodAt) return saplingOf(1);
    const [dc, dr] = reachAt(i);
    return saplingOf(woodIndex(away.woodAt(dc, dr, cutTree(dug[i]))));
  };

  const farmDrop = (b: Building, kind: number, from: number): number => {
    const yard = yardSpot(b, kind);
    return yard >= 0 || stock.carries(b, kind) ? yard : dropSpot(middle(from)[0], middle(from)[1], kind, undefined, stock.needFrom(b));
  };

  /** What a pasture holds (by its key, see penKey), if it stands and a kind was picked for it; with the room and the feeders on it. */
  const penAt = (key: number) => {
    const it = pens.get(key);
    const b = it ? buildingsByAnchor.get(farmOfPen(key)) : undefined;
    const pasture = pastures.get(key);
    return it && b && pasture ? { ...it, key, b, room: roomOn(pasture.cells.length, feedersOf(pasture)), feeders: feedersOf(pasture) } : null;
  };
  /** What each of a farm's pastures holds. */
  const pensOf = (farm: number) => Array.from({ length: pens.size && PASTURES_MOST }, (_, n) => penAt(penKey(farm, n))).filter((it) => it !== null);
  /** Herders at `act` for a pen now. */
  const herdersAt = (pen: number, act: string) => agents.filter((q) => q.task?.kind === 'herd' && q.task.pen === pen && q.task.act === act).length;
  /** The nearest wild herd of a kind with one left that nobody is after. */
  const herdNear = (cell: number, species: number, now: number): number => {
    let best = -1;
    let bestD = Infinity;
    for (let k = 0; k < wildAnimals.length; k++) {
      const { herd, g } = wildAnimals[k];
      if (herd.species !== species) continue;
      const going =
        agents.filter((q) => q.task?.kind === 'herd' && q.task.act === 'catch' && q.task.to === k).length + orders.filter((o) => isWildOrder(o) && o.sx === herd.sx && o.sy === herd.sy).length;
      if (leftOf(herd, caught, (start + now) * 1000) <= going) continue;
      const d = dist(g, cell);
      if (d < bestD) {
        bestD = d;
        best = k;
      }
    }
    return best;
  };
  /** A worker off to do what the player wants done with an animal, before their other work (see People.orderWork); false when there is nothing of the kind for them. */
  const ordered = (a: Agent, b: Building | undefined, now: number, walk: (from: number, to: number) => number): boolean => {
    if (!orders.length) return false;
    const herder = (q: Agent) => q.job === WORKERS && (q.post < 0 || buildingsByAnchor.get(q.post)?.kind === 'farm');
    if (b && b.kind !== 'farm' && agents.some(herder)) return false;
    for (const order of orders) {
      if (agents.some((q) => q.task?.kind === 'order' && q.task.order === order)) continue;
      let seconds: number;
      let to = -1;
      if (order.kind === BUTCHER) {
        if (!penAt(order.pen)) continue;
        seconds = walk(a.cell, farmOfPen(order.pen)) + strikeTime(healthOf(struck, order, (start + now) * 1000)) + CARVE;
      } else {
        to = wildAnimals.findIndex(({ herd }) => herd.sx === order.sx && herd.sy === order.sy);
        if (to < 0) continue;
        const { herd, g } = wildAnimals[to];
        if (order.kind === HUNT && herd.species === MUSKOX && careful(a, now)) continue;
        if (order.kind === HUNT) seconds = walk(a.cell, g) + chaseTime(herd.species) + strikeTime(healthOf(struck, { sx: order.sx, sy: order.sy, k: order.k }, (start + now) * 1000)) + HANDLE;
        else {
          const it = penAt(order.pen);
          if (it?.pen.species !== herd.species || headOf(it.pen) >= it.room) continue;
          const [x, y] = middle(a.cell);
          const kind = [STRAW, WHEAT].find((k) => stock.freeNear(x, y, k) >= 0);
          const from = kind ? stock.freeNear(x, y, kind) : -1;
          if (from < 0 || !takeItem(from, kind!)) continue;
          a.load = kind!;
          a.loadFrom = from;
          seconds = walk(a.cell, from) + HANDLE + walk(from, g) + CATCH_WILD + 2 + walk(g, farmOfPen(order.pen)) + HANDLE;
        }
      }
      a.task = { kind: 'order', order, to };
      a.nextAt = now + Math.max(1, seconds);
      heap.update(a);
      return true;
    }
    return false;
  };
  /** What came of it. */
  const finishOrder = (a: Agent, order: AnimalOrder, to: number, now: number): void => {
    changed.herds = true;
    if (order.kind === BUTCHER) {
      a.cell = farmOfPen(order.pen);
      orders.splice(orders.indexOf(order), 1);
      const it = penAt(order.pen);
      if (!it || it.pen.adults <= 0) return;
      slaughter(struck, order);
      wake(now, WORKERS, farmOfPen(order.pen));
      return;
    }
    const { herd, g } = wildAnimals[to];
    const at = (start + now) * 1000;
    const there = order.k < leftOf(herd, caught, at);
    if (there) {
      const all = { pens: new Map(), caught, orders, wounds: struck.wounds };
      takeWild(all, herd, order.k, at);
      caught.splice(0, caught.length, ...all.caught);
      orders.splice(0, orders.length, ...all.orders);
      struck.wounds = all.wounds;
    } else orders.splice(orders.indexOf(order), 1);
    if (order.kind === LURE) {
      a.cell = farmOfPen(order.pen);
      const it = penAt(order.pen);
      if (there && it && it.pen.species === herd.species && headOf(it.pen) < it.room) {
        joinPen(it.pen);
        report.animalsCaught++;
        wake(now, WORKERS, farmOfPen(order.pen));
      }
      return;
    }
    a.cell = g;
    if (!there) return;
    butted(a, herd.species, now);
    const [x, y] = reachMiddle(g);
    for (let n = SPECIES[herd.species].kill; n > 0; n--) {
      const spot = dropSpot(x, y, MEAT);
      if (spot < 0) break;
      putItem(spot, MEAT);
      wakeForItem(now, spot, MEAT);
      a.cell = spot;
    }
  };
  /** Whether somebody is too hurt to go for a muskox. */
  const careful = (a: Agent, now: number): boolean => {
    const fed = folk?.fed?.[a.id - folk.first];
    return fed !== undefined && healthAt(fed, folk!.wounds?.get(a.id), start + now) < CAREFUL;
  };
  /** A muskox somebody went for (but did not lure) may have turned on them: a blow they heal of, as Town.hurt. */
  const butted = (a: Agent, species: number, now: number): void => {
    if (species !== MUSKOX || !folk || scatter(a.id, Math.floor(start + now), 23) >= TURNS_ON) return;
    if (!strike(folk, a.id, start + now, BUTT, housedAt(folk, key, start + now, housing.homes + inBunks)(a.id - folk.first))) return;
    changed.meals = true;
    // Hurt, they starve sooner.
    lifeAt = Math.min(lifeAt, start + now);
  };
  /** What herders have to do at a pen now, the most pressing first: carry meat out, bring straw or a sheaf, slaughter one, catch one; with `low`, only to feed animals that have next to nothing left. */
  const herdWork = (key: number, now: number, low = false): { act: 'feed' | 'kill' | 'meat' | 'catch'; to: number } | null => {
    const it = penAt(key);
    if (!it) return null;
    const { pen, plan, foreign, b, room, feeders } = it;
    const { anchor } = b;
    const coming = herdersAt(key, 'feed');
    if (low && !runsLow(pen, foreign, coming)) return null;
    if (!low && pen.meat > 0 && planned(anchor, MEAT, now) > 0) {
      const to = yardSpot(b, MEAT);
      if (to >= 0) return { act: 'meat', to };
    }
    if (wantsFeed(pen, foreign, feeders, coming)) {
      // Straw first, sheaves while there is none.
      let from = stock.freeNear(b.dc + b.w / 2, b.dr + b.h / 2, STRAW);
      if (from < 0) from = stock.freeNear(b.dc + b.w / 2, b.dr + b.h / 2, WHEAT);
      if (from >= 0) return { act: 'feed', to: from };
    }
    if (low) return null;
    if (toKill(pen, plan) && !herdersAt(key, 'kill') && !orders.some((o) => o.kind === BUTCHER && o.pen === key) && planned(anchor, MEAT, now) > 0) return { act: 'kill', to: -1 };
    if (toCatch(pen, plan, room, herdersAt(key, 'catch') + orders.filter((o) => o.kind === LURE && o.pen === key).length)) {
      const k = herdNear(anchor, pen.species, now);
      if (k >= 0) return { act: 'catch', to: k };
    }
    return null;
  };
  /** The pen with an animal free to go with a carrier that takes the most, and its kind; null when there is none. */
  const freeBeast = (kind = 0): { pen: number; species: number } | null => {
    let best: { pen: number; species: number } | null = null;
    for (const [anchor, { pen }] of pens) {
      const n = penAt(anchor) ? helpersOf(pen) : 0;
      if (!n || (kind && pen.species !== kind) || (best && carryOf(best.species) >= carryOf(pen.species))) continue;
      if (n > agents.filter((q) => q.ride === anchor || ((q.task?.kind === 'carry' || q.task?.kind === 'trade') && q.task.pen === anchor)).length) best = { pen: anchor, species: pen.species };
    }
    return best;
  };

  /** A thing brought from another country (or back) goes into a warehouse, or down by the town hall when they are full. */
  const bringHome = (kind: number) => {
    const [x, y] = middle(away.door);
    let to = stock.storeNear(x, y, kind, blocks);
    if (to < 0) to = stock.dropNear(x, y, kind, blocks);
    putItem(to >= 0 ? to : away.door, kind);
  };

  /** A carrier off for what was agreed with another country (see trade.ts), as Town.tradeWork; false when there is nothing to do. */
  const tradeTask = (a: Agent, now: number, crewed: boolean): boolean => {
    for (const d of deals) {
      if (!!d.crew !== crewed || (crewed && !crewOpen(d, agents.filter((q) => q.task?.kind === 'trade' && q.task.deal === d.id).length))) continue;
      let paying = 0;
      let fetching = 0;
      for (const { task } of agents) {
        if (task?.kind !== 'trade' || task.deal !== d.id) continue;
        if (task.pay) paying += task.pay;
        else fetching += task.carry;
      }
      const fetch = owed(d) > fetching;
      // Nowhere at home to put what they would bring (nothing, for a gift): it waits where it is.
      const [hx, hy] = middle(away.door);
      if (d.gn && stock.storeNear(hx, hy, d.gk, blocks) < 0 && stock.dropNear(hx, hy, d.gk, blocks) < 0) continue;
      if (!fetch && (owing(d) <= paying || stock.freeCount(d.wk) < d.wn - ((d.p + paying) % d.wn))) continue;
      // The animal the player chose, while there is any fit to go: when all are out, it is waited for.
      const kind = d.crew?.beast ?? 0;
      const fit = kind > 0 && [...pens].some(([anchor, { pen }]) => pen.species === kind && penAt(anchor) && helpersOf(pen) > 0);
      const beast = d.crew && !kind ? null : freeBeast(fit ? kind : 0);
      if (fit && !beast) continue;
      const carry = beast ? carryOf(beast.species) : 1;
      let pay = 0;
      let first = -1;
      const most = fetch ? 0 : Math.min(carry, owing(d) - paying);
      while (pay < most) {
        const [x, y] = middle(a.cell);
        const from = stock.freeNear(x, y, d.wk);
        if (from < 0 || !takeItem(from, d.wk)) break;
        if (first < 0) first = from;
        pay++;
      }
      if (!fetch && !pay) continue;
      a.task = { kind: 'trade', deal: d.id, pay, carry, pen: beast ? beast.pen : -1 };
      const there = first < 0 ? walkNet.time(a.cell, away.door, hubs) : walkNet.time(a.cell, first, hubs) + walkNet.time(first, away.door, hubs);
      a.nextAt = now + (there + (2 * d.length) / PACE) / beastSpeed(beast?.species ?? 0, away.herds?.land ?? 0) + 4 * HANDLE;
      heap.update(a);
      return true;
    }
    return false;
  };
  /** A carrier sees to the trade warehouses (see Stock.restock); false when there is nothing to do. */
  const restockTask = (a: Agent, now: number): boolean => {
    const [x, y] = middle(a.cell);
    const job = stock.restock(x, y, blocks);
    // Places others are on their way to are held apart from the stock here.
    const to = !job ? -1 : availRoom(job.to, job.kind) > 0 ? job.to : -1;
    if (!job || to < 0 || !takeItem(job.from, job.kind)) return false;
    a.load = job.kind;
    a.loadFrom = job.from;
    reserveRoom(a, to, job.kind);
    a.task = { kind: 'carry', from: job.from, to, item: job.kind, pen: -1 };
    a.nextAt = now + Math.max(1, walkNet.time(a.cell, job.from, hubs) + walkNet.time(job.from, to, hubs) + 2 * HANDLE);
    heap.update(a);
    return true;
  };

  /** Release any reservations held by an agent (on death, cancellation, or end of offline time). */
  const releaseAgent = (a: Agent, returnLoad: boolean) => {
    releaseRoom(a);
    a.ride = -1;
    const task = a.task;
    if (task) {
      switch (task.kind) {
        case 'trade': {
          // They are not there yet: the payment comes back.
          const d = deals.find((o) => o.id === task.deal);
          for (let n = 0; d && n < task.pay; n++) bringHome(d.wk);
          break;
        }
        case 'site_tree':
          dec(busyTrees, task.cell);
          break;
        case 'site_free':
          dec(task.rock ? busyRocks : busyTrees, task.cell);
          break;
        case 'thresh':
        case 'workshop': {
          // The oven they were to bake in is free again, unless another waits for it after them.
          const busy = task.bake && ovenBusy.get(task.shop);
          if (busy && busy.get(task.bake!.oven) === task.bake!.until) busy.set(task.bake!.oven, task.bake!.from);
          const shop = buildingsByAnchor.get(task.shop);
          if (shop && task.bake && burns(shop)) refuel(shop.cells[task.bake.oven], BAKE_BREAD);
          // The coal or the log for it stays in the smithy.
          if (task.kind === 'workshop' && task.part) laid(task.shop, task.part, 1);
          break;
        }
        case 'site_bring':
          busySiteNeed.delete(task.cell);
          break;
        case 'site_build':
          decS(busySites, task.siteKey);
          break;
        case 'way_clear':
        case 'way_road':
          busyWay.delete(task.index);
          break;
        case 'farm_harvest':
          dec(busyCrops, task.field);
          break;
        case 'farm_sow':
          dec(busySow, task.field);
          if (task.wild) dec(busyWild, task.source);
          break;
        case 'saw_chop':
          dec(busyTrees, task.tree);
          break;
        case 'saw_plant':
          busyPlant.delete(task.spot);
          if (task.dig) dec(busyDig, task.source);
          break;
        case 'stoke':
          if (task.tree >= 0) dec(busyTrees, task.tree);
          break;
        case 'drill':
          surveyLeft.add(task.cell);
          break;
        case 'gather':
          if (task.gatherKind === SALVAGE) dec(busySalvage, task.cell);
          else if (task.gatherKind === SAPLINGS_MARK) dec(busyDig, task.cell);
          else if (task.gatherKind === STONE) dec(busyRocks, task.cell);
          else if (task.gatherKind === LOG) dec(busyTrees, task.cell);
          else if (task.gatherKind === SEED) dec(busyWild, task.cell);
          break;
      }
      a.task = null;
    }
    if (returnLoad && a.load > 0) {
      for (let n = 1 + a.more.length; n > 0; n--) {
        const target = a.loadFrom >= 0 && a.loadFrom < ZONE_CELLS && stock.room(a.loadFrom, a.load, blocks(a.loadFrom)) > 0
          ? a.loadFrom
          : stock.dropNear(middle(a.cell)[0], middle(a.cell)[1], a.load, blocks);
        if (target >= 0) putItem(target, a.load);
      }
      a.load = 0;
      a.loadFrom = -1;
    }
    a.more = [];
  };

  /** Wake up to `limit` sleeping agents matching optional job/post filters at `now`. */
  const wake = (now: number, job?: Job, post?: number, limit = Infinity) => {
    if (limit <= 0) return;
    let woken = 0;
    for (let i = 0; i < agents.length; i++) {
      const a = agents[i];
      if (a.task !== null || Number.isFinite(a.nextAt)) continue;
      if (!labours(a.job)) continue;
      if (job !== undefined && a.job !== job) continue;
      if (post !== undefined && a.post !== post) continue;
      a.nextAt = now;
      heap.update(a);
      if (++woken >= limit) break;
    }
  };
  /** Wake relevant agents when an item of `kind` becomes available on cell `cell`. */
  const wakeForItem = (now: number, cell: number, kind: number) => {
    // Food: the hungry eat it right away.
    if (hungry && FOODS.includes(kind)) lifeAt = Math.min(lifeAt, start + now);
    if (stock.ground[cell] !== STORE_GROUND && stores.length) wake(now, TRANSPORT, undefined, 1);
    if (isWood(kind) || isStone(kind)) wake(now, BUILDING, undefined, 1);
    if (burnsFor(kind)) for (const b of layout.buildings) if (b.kind === 'bakery' && !b.planned) wake(now, WORKERS, b.anchor, 1);
    if (kind === COAL || kind === IRON_ORE || kind === IRON || isWood(kind) || isStone(kind)) for (const b of layout.buildings) if (b.kind === 'smithy' && !b.planned) wake(now, WORKERS, b.anchor, 1);
    if (kind === WHEAT || kind === GRAIN || kind === FLOUR || kind === FISH || kind === POTATO || kind === MEAT || kind === SEED || kind === SAPLING || kind === 7 || kind === 8 || kind === 9) {
      wake(now, WORKERS, undefined, 2);
    }
    if (kind === WHEAT || kind === STRAW) for (const [anchor, { pen, foreign }] of pens) if (wantsFeed(pen, foreign, penAt(anchor)?.feeders ?? 0)) wake(now, WORKERS, farmOfPen(anchor), 1);
  };

  /** More plants a bed takes: marked to sow, or growing and short of them. */
  const plantsShort = (i: number): number =>
    zones[i] === FIELD_TO_SOW
      ? PLANTS - (busySow.get(i) ?? 0)
      : zones[i] === FIELD_SOWN && !crops.units[i] && crops.growth[i] < 1
        ? PLANTS - crops.plants[i] - (busySow.get(i) ?? 0)
        : 0;
  /** What is planted on a bed that takes more plants (see plantsShort): a seed, or a potato. */
  const bedSeed = (i: number) => seedOf(zones[i] === FIELD_TO_SOW ? crops.next[i] : crops.potato[i]);
  /** Whether there are potatoes for a bakery's oven, more than farms with workers have yet to plant. */
  const potatoesSpare = (): boolean => {
    if (!counts[POTATO]) return false;
    let kept = 0;
    for (const [farm, fields] of farmFields) {
      if (!agents.some((q) => q.post === farm && q.job === WORKERS)) continue;
      for (const i of fields) if (bedSeed(i) === POTATO) kept += Math.max(0, plantsShort(i));
    }
    return stock.freeCount(POTATO) > kept;
  };

  /** Sheaves mills leave for the animals of farms that somebody leads, as Town.fodderKept. */
  const fodderKept = (): number => {
    if (!pens.size || fedFor < FAMINE) return 0;
    let n = 0;
    for (const [anchor, { pen, foreign }] of pens) {
      if (!goals.has(farmOfPen(anchor)) || !agents.some((q) => q.post === farmOfPen(anchor) && q.job === WORKERS)) continue;
      n += feedShort(pen, foreign, penAt(anchor)?.feeders ?? 0, herdersAt(anchor, 'feed'));
    }
    return n ? Math.max(0, n - stock.freeCount(STRAW)) : 0;
  };

  /** Whether a farm has a thresher with nobody at it, a sheaf to thresh, and use for more grain and straw. */
  const canThresh = (b: Building, now: number): boolean => {
    const threshers = bakingOvens(ovensIn(b, ovens)).length;
    if (!threshers || !open(b.anchor, GRAIN, now) || counts[GRAIN] >= THRESHED_MOST || counts[STRAW] >= THRESHED_MOST) return false;
    return agents.filter((q) => q.task?.kind === 'thresh' && q.task.shop === b.anchor).length < threshers * BAKERS_AN_OVEN && stock.freeCount(WHEAT) > 0 && yardSpot(b, GRAIN) >= 0;
  };
  /** The oven (or thresher) free soonest is somebody's from when they are at it, for `work` seconds; when they are done with it. */
  const takeOven = (shop: number, those: { k: number }[], there: number, work: number) => {
    let busy = ovenBusy.get(shop);
    if (!busy) ovenBusy.set(shop, (busy = new Map()));
    const free = (k: number) => busy.get(k) ?? 0;
    const oven = those.reduce((best, o) => (free(o.k) < free(best.k) ? o : best)).k;
    const from = Math.max(there, free(oven));
    busy.set(oven, from + work);
    return { oven, from, until: from + work };
  };

  /** A baker brings fuel for an oven that is running out of it, or fells a tree for it, as Town.stokeWork. */
  const stoking = (a: Agent, b: Building, now: number, walk: (from: number, to: number) => number): boolean => {
    const built = bakingOvens(ovensIn(b, ovens));
    const coming = new Set(agents.flatMap((q) => (q.task?.kind === 'stoke' && q.task.shop === b.anchor ? [q.task.oven] : [])));
    const low = built.filter((o) => fuelLeft(b, o) < STOKE_BELOW && !coming.has(o.k)).sort((x, y) => fuelLeft(b, x) - fuelLeft(b, y))[0];
    if (!low) return false;
    if (!WORKSHOP_RECIPES.bakery.some(([from, out]) => open(b.anchor, out, now) && (from !== POTATO || potatoesSpare()) && stock.freeCount(from, (i) => !stock.fromInput(b, i)) > 0)) return false;
    const [x, y] = middle(a.cell);
    let from = -1;
    let fuel = 0;
    for (const want of [COAL, WOOD]) {
      from = stock.freeNear(x, y, want);
      if (from >= 0 && (fuel = takeItem(from, want))) break;
    }
    if (fuel) {
      a.load = fuel;
      a.loadFrom = from;
      a.task = { kind: 'stoke', shop: b.anchor, oven: low.k, fuel, tree: -1 };
      a.nextAt = now + walk(a.cell, from) + HANDLE + walk(from, b.anchor) + STOKE;
      heap.update(a);
      return true;
    }
    if (built.some((o) => fuelLeft(b, o) >= BAKE_BREAD)) return false;
    let tree = -1;
    let bestD = Infinity;
    for (let i = 0; i < cells; i++) {
      if ((reach && !reach[i]) || trees(i) <= (busyTrees.get(i) ?? 0)) continue;
      const [tx, ty] = middle(i);
      const d = Math.hypot(tx - b.dc - b.w / 2, ty - b.dr - b.h / 2);
      if (d < bestD) [tree, bestD] = [i, d];
    }
    if (tree < 0) return false;
    const wood = woodAt(tree, busyTrees.get(tree) ?? 0);
    inc(busyTrees, tree);
    a.task = { kind: 'stoke', shop: b.anchor, oven: low.k, fuel: wood, tree };
    a.nextAt = now + walk(a.cell, tree) + CHOP_TREE + walk(tree, b.anchor) + STOKE;
    heap.update(a);
    return true;
  };

  /** A smith makes the next thing, as Town.forgeWork: what goes with it is brought on the same trip, unless some lies ready. */
  const forging = (a: Agent, b: Building, now: number, walk: (from: number, to: number) => number): boolean => {
    const smelters = bakingOvens(ovensIn(b, ovens));
    const tasks = agents.flatMap((q) => (q.task?.kind === 'workshop' && q.task.shop === b.anchor ? [q.task] : []));
    const there = (kind: number) => counts[kind] + tasks.filter((t) => t.output === kind).length;
    const fires = tasks.filter((t) => needsFire(t.output)).length < smelters.length * BAKERS_AN_OVEN;
    const led = goals.has(b.anchor);
    const max = quotas.get(b.anchor)?.max;
    const [x, y] = middle(b.anchor);
    const near = (kind: number): number => ((isWood(kind) || kind === WOOD) && fuelKept && stock.freeCount(WOOD) <= fuelKept) || (kind === COAL && led && fuelShort) ? -1 : stock.freeNear(x, y, kind);
    const kinds = FORGE_ORDER.filter((kind) => (!needsFire(kind) || fires) && open(b.anchor, kind, now) && (led || max?.has(kind) || there(kind) < FORGED_MOST)).sort((p, q) => there(p) - there(q));
    for (const output of kinds) {
      const to = yardSpot(b, output);
      if (to < 0) continue;
      let from = -1;
      let take = 0;
      for (const [raw, out] of WORKSHOP_RECIPES.smithy) {
        const cell = out === output ? near(raw) : -1;
        if (cell >= 0 && (from < 0 || dist(cell, b.anchor) < dist(from, b.anchor))) [from, take] = [cell, raw];
      }
      if (from < 0) continue;
      const part = partOf(output);
      const lies = !part || partsIn(smithies, b.anchor, part) > 0;
      const other = lies ? -1 : near(part);
      if (!lies && other < 0) continue;
      const taken = takeItem(from, take);
      if (!taken) continue;
      if (part && lies) laid(b.anchor, part, -1);
      else if (part && !takeItem(other, part)) {
        putItem(from, taken);
        continue;
      }
      const work = craftSeconds('smithy', taken);
      a.load = taken;
      a.loadFrom = from;
      reserveRoom(a, to, output);
      const back = walk(b.anchor, to) + HANDLE;
      const there = now + (lies ? walk(a.cell, from) : walk(a.cell, other) + HANDLE + walk(other, b.anchor) + LAY + walk(b.anchor, from)) + HANDLE + walk(from, b.anchor);
      const bake = needsFire(output) ? takeOven(b.anchor, smelters, there, work) : undefined;
      a.task = { kind: 'workshop', shop: b.anchor, shopKind: b.kind as Workshop, to, input: taken, output, ...(part ? { part } : {}), ...(bake ? { bake } : {}) };
      a.nextAt = (bake ? bake.until : there + work) + back;
      heap.update(a);
      return true;
    }
    return false;
  };

  /** Demand and supply now, and what the buildings with a boss are to make by it, as Town.reckon. */
  const reckon = (now: number, steward: boolean) => {
    bossNextAt = now + BOSS_EVERY;
    const shops: Shop[] = [];
    let feed = 0;
    let sow = 0;
    let found: boolean | null = null;
    const stocked = !!grove && stock.freeNear(0, 0, SAPLING) >= 0;
    const sapling = () => (found ??= !!grove && (stocked || dug.some((_, i) => (!reach || !!reach[i]) && saplingsHere(i) > 0)));
    for (const b of layout.buildings) {
      // (An office of the border makes nothing.)
      if (!isWorkplace(b.kind) || b.kind === 'district' || b.planned || isDoomed(b, doomed)) continue;
      const baking = b.kind === 'port' || b.kind === 'mine' || b.kind === 'sawmill' ? 0 : bakingOvens(ovensIn(b, ovens)).length;
      let makes: readonly number[] = productsOf(b.kind);
      let chores = false;
      let ripeNow: Set<number> | null = null;
      let tends = false;
      if (b.kind === 'sawmill') {
        const kinds = new Set<number>();
        for (const i of sawReaches.get(b.anchor) ?? []) {
          for (let k = trees(i) - 1; k >= 0; k--) kinds.add(woodAt(i, k));
          if (grove?.wood[i]) kinds.add(logOf(grove.wood[i]));
          if (kinds.size === WOODS.length) break;
        }
        makes = [...kinds];
        const reach = sawReaches.get(b.anchor) ?? [];
        ripeNow = new Set(reach.some((i) => trees(i) > 0 || ripe(i)) ? WOODS : []);
        tends = sapling() && reach.some((i) => plantSpot(b, i));
        // Saplings lie ready and there is ground for them: somebody is to plant them.
        chores = tends && stocked;
      } else if (b.kind === 'mine') makes = kindsUnder(underOf(b));
      else if (b.kind === 'smithy') makes = FORGED.filter((kind) => baking || !needsFire(kind));
      else if (b.kind === 'farm') {
        const kinds = new Set<number>();
        const posted = agents.some((q) => q.post === b.anchor && q.job === WORKERS);
        for (const i of farmFields.get(b.anchor) ?? []) {
          if (zones[i] === FIELD_SOWN) kinds.add(crops.potato[i] ? POTATO : WHEAT);
          kinds.add(crops.next[i] ? POTATO : WHEAT);
          const short = Math.max(0, plantsShort(i));
          if (short) chores = true;
          if (posted && bedSeed(i) === POTATO) sow += short;
        }
        if (baking) kinds.add(GRAIN);
        ripeNow = new Set([MEAT]);
        for (const i of farmFields.get(b.anchor) ?? []) {
          if (!crops.units[i]) continue;
          const kind = cutAt(crops, i);
          // Nothing left on a bed but its seed: to be cut, so that it is sown again.
          if (kind === SEED) chores = true;
          else ripeNow.add(kind);
        }
        for (const it of pensOf(b.anchor)) {
          chores = true;
          feed += (eats(it.pen, it.foreign) * DAY) / 3600;
          if (isMeatAnimal(it.pen.species)) kinds.add(MEAT);
        }
        makes = [...kinds];
        chores ||= sites.some((s) => s.farm === b.anchor);
      }
      shops.push({
        anchor: b.anchor,
        kind: b.kind,
        led: steward || bossy.includes(b.anchor),
        makes,
        allows: (kind) => (made ? allowed(quotas.get(b.anchor), made, dayNow(now), b.anchor, kind, steward) : Infinity),
        ...(burns(b) ? { fuel: bakingOvens(ovensIn(b, ovens)).reduce((n, o) => n + fuelLeft(b, o), 0) } : {}),
        slots: needsOven(b.kind) ? baking * BAKERS_AN_OVEN : MAX_SLOTS,
        ...(b.kind === 'smithy' ? { fire: baking * BAKERS_AN_OVEN, parts: (part: number) => partsIn(smithies, b.anchor, part) } : {}),
        chores,
        beds: b.kind === 'farm' ? farmFields.get(b.anchor)?.length : 0,
        ripe: (kind) => !ripeNow || ripeNow.has(kind),
        tends,
      });
    }
    const have = stock.own();
    for (const a of agents) if (a.load) have[a.load] += 1 + a.more.length;
    const hour = away.plans ? hourAt(away.plans.col, start + now) : 0;
    const eaters = !!folk?.fed;
    const market = marketOf({
      people: eaters ? living : 0,
      hungry: eaters ? hungry : 0,
      meals: DAY / FULL,
      rest: 1 - hour / 24,
      work: workLeft(hour, !!away.night),
      have,
      sites: stock.sitesShort(),
      trade: [...stock.tradeShort(), ...deals.map((d) => [d.wk, owing(d)] as const)],
      feed,
      sow,
      shops,
      resting,
      soldiers: agents.filter((q) => q.alive && q.job === ARMY).length,
      ample: steward ? ample : 0,
    });
    shopTasks = market.tasks;
    fedFor = market.fed;
    fuelKept = shops.some((s) => s.led) ? market.fuelKept : 0;
    burnt = Math.max(market.fuelKept, market.fuelShort);
    fuelShort = market.fuelShort > 0;
    goals.clear();
    for (const s of shops) {
      if (!s.led) continue;
      const goal = new Map<number, number>();
      for (const [kind, n] of market.tasks.get(s.anchor)!.left) goal.set(kind, madeBy(made!, dayNow(now), s.anchor, kind, false) + n);
      goals.set(s.anchor, goal);
    }
    if (away.orders && eaters && (steward || shops.some((s) => s.led))) order(now, steward, have, sow);
  };

  /** What the steward goes by in the city itself, as Town.cityNow. */
  const cityNow = (now: number): City => ({
    fed: fedFor,
    hungry,
    people: living,
    room: housing.room + inBunks,
    storeys,
    sites: stock.sitesShort(),
    fuel: burnt,
    door: away.door,
    reach: (g) => !reach || !!reach[g],
    water: (i) => !!away.city!.water[i],
    trees,
    rocks: (g) => (away.rocks ? rocks(g) : 0),
    saplings: saplingsHere,
    planted: groveCells.size,
    wild: (g) => (wildReady(g) ? seedOf(away.potato?.[g] ?? 0) : 0),
    marks: gather,
    stores: storeIds,
    stored: stores.reduce((n, s) => n + stock.count(s), 0),
    held: (i) => stock.count(i),
    binds,
    inStore: (id, kind) => stock.inStore(id, kind),
    quotas: (id) => !!stock.quotas.get(id)?.size,
    owns: (what, i) => deeds?.owns(what, i) ?? false,
    looks,
    can: away.city!.can,
    surveys,
    trade: offers,
    outer: (i) => away.flat(i),
    under: (i) => {
      const [dc, dr] = cellAt(i);
      return away.underAt?.({ anchor: i, dc, dr, w: 1, h: 1 }, false)[0] ?? STONE;
    },
    wilds: () => {
      const left = new Map<number, number>();
      for (const { herd } of wildAnimals) left.set(herd.species, (left.get(herd.species) ?? 0) + leftOf(herd, caught, (start + now) * 1000));
      return [...left];
    },
    spared: (g) => cellSpared(away.city!.spared, g, dayNow(now)),
    jobless,
    children: living - adults,
  });
  /** Has something the steward wants marked in the city. */
  const runCity = (o: CityOrder) => {
    for (const { index, to } of o.edits) zones[index] = to;
    changed.zones ||= o.edits.length > 0;
    for (const [i, anchor] of o.ties ?? []) {
      ties?.set(i, anchor);
      parts.delete(i);
    }
    for (const [g, kind] of o.marks ?? []) {
      gather![g] = kind;
      if (kind !== UNBUILD && !marked.includes(g)) marked.push(g);
      changed.gather = true;
    }
    if (o.look) {
      looks = looks ? looks.slice() : new Uint8Array(ZONE_CELLS);
      for (const [i, material] of o.look) looks[i] = material;
    }
    if (o.store) for (const { index } of o.edits) storeIds[index] = o.store;
    if (o.what === 'move') for (const { index, to } of o.edits) if (!to) storeIds[index] = 0;
    if (o.bind) setOutBindsInMap(binds, ...o.bind);
    if (o.input) {
      const [anchor, from] = o.input;
      setInputBindsInMap(binds, anchor, from.map((id) => ({ kind: 'store', id })), ownsInputSlots(buildingsByAnchor.get(anchor)!));
    }
    if (o.trade) {
      offers.set(...o.trade);
      stock.trade = new Map(stock.trade).set(o.trade[0], goodsFor(o.trade[1]));
    }
    if (o.commander !== undefined) quotas.set(o.commander, { week: false, max: new Map(), ...quotas.get(o.commander), boss: LIMITED });
    if (o.boss !== undefined) {
      quotas.set(o.boss, withBoss(quotas.get(o.boss)));
      bossy = [...bossy, o.boss];
    }
    if (o.survey !== undefined) {
      surveys.set(o.survey, false);
      surveyLeft.add(o.survey);
    }
    if (o.storey !== undefined) {
      const { built, wanted } = storeysOf(storeys, o.storey);
      storeys.set(o.storey, encodeStoreys({ built, wanted: wanted + 1 })!);
      storeysChanged = true;
    }
    if (o.pen) {
      const [anchor, plan] = o.pen;
      pens.set(anchor, { plan, pen: newPen(plan.species), foreign: SPECIES[plan.species].land !== away.herds?.land });
      struck.pens.set(anchor, pens.get(anchor)!.pen);
      changed.herds = true;
    }
    report.cityOrdered[o.what] = (report.cityOrdered[o.what] ?? 0) + (o.what === 'home' || o.what === 'gather' || o.what === 'road' ? (o.marks ?? o.edits).length : 1);
  };

  /** The buildings with a boss, as the crew was last put together. */
  let inCharge: { has(anchor: number): boolean } = new Set(bossy);

  /** Marks the ovens, feeders and beds the leaders want (see orders.ts), and what the steward wants in the city, as Town.order. */
  const order = (now: number, steward: boolean, have: readonly number[], sow: number) => {
    const estate: Estate = {
      zones, land, layout, ties, ovens, doomed, crops, fert: away.fert, people: living, coming: steward && away.city ? comingTo(living, housing.room + inBunks) : 0, nights: !!away.night, have, sow,
      fishers: (b) => (steward ? crewed : wantStaff).get(b.anchor) ?? 0,
      parts,
      pens: (b) => pensOf(b.anchor).map(({ key, pen, foreign }) => ({ key, pen, eats: (eats(pen, foreign) * DAY) / 3600 })),
    };
    const leaders: Leaders = {
      led: (anchor) => steward || bossy.includes(anchor),
      plan: (anchor) => quotas.get(anchor),
      day: dayNow(now),
      tasks: shopTasks!,
      clear: (i) => (!flat(i) || (steward && cellSpared(away.city?.spared, i, dayNow(now))) || rocks(i) || planted(i) || gather?.[i] ? -1 : trees(i)),
      doors: new Set(doorCells(layout, away.door)),
      planned: steward && !!away.city,
    };
    const orders = ordersOf(estate, leaders);
    if (steward && away.city && gather && now >= cityNextAt) {
      cityNextAt = now + CITY_EVERY;
      orders.push(...cityOrders(estate, leaders, cityNow(now)));
    }
    deeds?.order(orders, stands(), (anchor) => inCharge.has(anchor), start + now);
    for (const o of orders) {
      if (o.kind === 'city') {
        runCity(o);
        ledOrders.push(o);
        dirty = true;
        continue;
      }
      if (o.kind === 'oven') {
        const b = buildingsByAnchor.get(o.anchor)!;
        ovens.set(o.anchor, encodeOvens([...ovensIn(b, ovens), { k: o.k, side: o.side, state: 'plan' }], b.cells.length)!);
        if (b.kind !== 'barracks') report.ovensOrdered++;
      } else if (o.kind === 'feeder') {
        const b = buildingsByAnchor.get(o.farm)!;
        if (o.k >= 0) ovens.set(o.farm, encodeOvens(ovensIn(b, ovens), b.cells.length, feederMarked(floorsIn(b, ovens), o.k))!);
        else {
          zones[o.i] = FEEDER_PLAN;
          changed.zones = true;
        }
        report.feedersOrdered++;
      } else {
        for (const i of o.cells) {
          zones[i] = bedChange(o.sow).to;
          if (!o.sow) ties?.set(i, o.farm);
        }
        changed.zones = true;
        if (!o.sow) report.bedsOrdered += o.cells.length;
      }
      ledOrders.push(o);
      dirty = true;
    }
  };

  /** What the city has to do besides its working buildings, for its steward, as Town.choresNow. */
  const choresNow = (): Chores => {
    const going = sites.filter((s) => s.farm < 0 && !stock.stuck(s.cells, trees)).length;
    const way = ways && wayPlan.some((k) => isWayWork(ways.values[k])) ? 1 : 0;
    return choresOf(adults - wantJobs[ARMY], stores.length && loose.size ? stock.toBring(blocks) : 0, deals.length > 0, going + way, marksNow(), waitsForThings(stock.sitesShort(), stock.own()));
  };

  /** How many marked cells there is something to gather on. */
  const marksNow = (): number => {
    let marks = 0;
    for (const i of marked) {
      while (gather![i] && doneHere(i)) markDone(i);
      const kind = gather![i];
      if (!kind || (reach && !reach[i]) || (kind === STONE && !away.rocks) || (kind === SEED && !wildReady(i))) continue;
      marks++;
    }
    return marks;
  };

  /** How many there is no work for, and the part of the people the steward has no need of, as they were last shared out. */
  let jobless = 0;
  /** How many the steward had in each building then. */
  let crewed: ReadonlyMap<number, number> = new Map();
  let ample = 0;

  /** Shares the people out: as the player did, with those the bosses and the steward take on. */
  const shareJobs = (now: number) => {
    jobsDirty = false;
    const posts = garrisons(layout, away.staff, doomed);
    wantJobs = allJobCounts(adults, withArmy(away.jobs, posts));
    // Nobody steals while the country is not run: its commanders take on only themselves, and soldiers for a war.
    wantJobs = mustered(wantJobs, musterOf(wantJobs, posts, commanded(layout, quotas, doomed), levy(adults, away.war, (start + now) * 1000), muster, now));
    // More or fewer live in barracks: homes are planned again.
    if (countBunks()) dirty = true;
    buildStaffFromPlayer();
    const steward = wantJobs[STEWARD] > 0;
    // The player's own numbers wait while the steward shares everybody out.
    if (steward) wantStaff = new Map();
    if (!steward && !bossy.length) {
      deeds?.post(null, start + now);
      // Nobody leads now (a steward was wanted, but no grown-up lives): asked for again once somebody grows up. A time gone by here would be the next event for ever.
      bossNextAt = Infinity;
      return;
    }
    reckon(now, steward);
    const shops = layout.buildings
      .filter((b) => isWorkplace(b.kind) && !b.planned && !isDoomed(b, doomed))
      .map((b) => ({ anchor: b.anchor, kind: b.kind as WorkKind, want: wantStaff.get(b.anchor) ?? 0, boss: bossy.includes(b.anchor), dismissed: deeds?.owns(BOSS_NAMED, b.anchor) }));
    const crew = crewOf(wantJobs, shops, shopTasks, hired, now, steward ? choresNow() : null, marksNow(), idling, fedFor, first, steward ? bornFor(agents.map((a) => a.calling)) : null);
    report.movedToFood = Math.max(report.movedToFood, crew.moved);
    if (steward) {
      report.stewardActive = true;
      report.stewardHired = Math.max(report.stewardHired, wantJobs[UNEMPLOYED] - crew.jobs[UNEMPLOYED]);
    }
    wantJobs = crew.jobs;
    jobless = crew.unplaced;
    ample = crew.spare / Math.max(1, adults);
    wantStaff = crew.wants;
    crewed = crew.wants;
    inCharge = crew.bosses;
    deeds?.settle(stands(), (anchor) => crew.bosses.has(anchor), start + now);
    deeds?.post(postedOf(crew, steward), start + now, PEOPLE_EVERY_AWAY);
  };

  const lifeMap = new Map<number, number>();
  const lifeCached = (id: number) => {
    let v = lifeMap.get(id);
    if (v === undefined) {
      v = lifeOf(key, id);
      lifeMap.set(id, v);
    }
    return v;
  };

  /** Syncs the active `agents` list with living adult IDs, assigns their jobs & workplace slots, and wakes newly available agents. */
  const syncAgents = (now: number) => {
    const aliveIds = new Set<number>();
    if (folk) {
      for (let k = 0; k < folk.born.length; k++) {
        const id = folk.first + k;
        const born = folk.born[k];
        const death = deathOf(born, lifeCached(id), folk.fed?.[k], folk.wounds?.get(id));
        if (born + GROW_UP <= start + now && start + now < death) aliveIds.add(id);
      }
    } else {
      for (let id = 0; id < adults; id++) aliveIds.add(id);
    }

    // Remove agents who died (dropping any item they carried).
    for (let i = agents.length - 1; i >= 0; i--) {
      const a = agents[i];
      if (!aliveIds.has(a.id)) {
        a.alive = false;
        releaseAgent(a, true);
        heap.remove(a);
        agents.splice(i, 1);
      }
    }

    // Add newly grown-up (or initial) adult agents.
    const existing = new Set<number>();
    for (let i = 0; i < agents.length; i++) existing.add(agents[i].id);
    for (const id of aliveIds) {
      if (existing.has(id)) continue;
      agents.push({
        id,
        calling: callingOf(key, id),
        job: UNEMPLOYED,
        post: -1,
        cell: away.door,
        load: 0,
        loadFrom: -1,
        heldCell: -1,
        more: [],
        task: null,
        ride: -1,
        nextAt: now,
        heapIndex: -1,
        alive: true,
      });
    }

    // Assign jobs preserving existing assignments where still wanted.
    const need = wantJobs.slice();
    const free: Agent[] = [];
    for (const a of agents) {
      if (need[a.job] > 0) need[a.job]--;
      else free.push(a);
    }
    const given = new Map<Agent, Job>();
    for (const a of free) {
      const nextJob = ([STEWARD, ARMY, TRANSPORT, BUILDING, WORKERS, UNEMPLOYED] as Job[]).find((j) => need[j] > 0) ?? UNEMPLOYED;
      need[nextJob]--;
      given.set(a, nextJob);
    }
    // Those born for other work trade theirs for it (as Town.assign).
    const open: { anchor: number; kind: WorkKind; want: number }[] = [];
    for (const b of layout.buildings) {
      if (!isWorkplace(b.kind) || b.planned) continue;
      const want = wantStaff.get(b.anchor) ?? 0;
      if (want > 0) open.push({ anchor: b.anchor, kind: b.kind, want });
    }
    const jobs = agents.map((a) => given.get(a) ?? a.job);
    const orderedPosts = shareHands(open, jobs.filter((job) => job === WORKERS).length, first);
    heedJobs(agents.map((a) => a.calling), jobs, orderedPosts);
    for (const [k, a] of agents.entries()) {
      const nextJob = jobs[k];
      if (a.job !== nextJob) {
        a.job = nextJob;
        a.post = -1;
        if (nextJob === STEWARD) a.cell = away.door;
        if (a.task === null) {
          a.nextAt = !labours(nextJob) ? Infinity : now;
          heap.update(a);
        }
      }
    }

    // Assign workplace slots to WORKERS, preserving existing slots where still wanted.
    const places = new Map(orderedPosts.map((post) => [post.anchor, post.want]));
    const filled = new Map<number, number>();
    const unassigned: Agent[] = [];
    for (const a of agents) {
      if (a.job !== WORKERS) {
        a.post = -1;
        continue;
      }
      if (a.post >= 0 && (filled.get(a.post) ?? 0) < (places.get(a.post) ?? 0)) {
        filled.set(a.post, (filled.get(a.post) ?? 0) + 1);
      } else {
        unassigned.push(a);
      }
    }
    let idx = 0;
    for (const { anchor, want } of orderedPosts) {
      while (idx < unassigned.length && (filled.get(anchor) ?? 0) < want) {
        const a = unassigned[idx++];
        const prev = a.post;
        a.post = anchor;
        filled.set(anchor, (filled.get(anchor) ?? 0) + 1);
        if (prev !== anchor && a.task === null) {
          a.nextAt = now;
          heap.update(a);
        }
      }
    }
    while (idx < unassigned.length) {
      const a = unassigned[idx++];
      const prev = a.post;
      a.post = -1;
      if (prev !== -1 && a.task === null) {
        a.nextAt = now;
        heap.update(a);
      }
    }

    // Those born for the work of another building trade places for it (as Town.staffing).
    const workers = agents.filter((a) => a.job === WORKERS);
    const workplaces = workers.map((a) => a.post);
    const kinds = new Map<number, WorkKind>(open.map((post) => [post.anchor, post.kind]));
    heedPosts(workers.map((a) => a.calling), workplaces, (anchor) => kinds.get(anchor));
    for (const [k, a] of workers.entries()) {
      if (a.post === workplaces[k]) continue;
      a.post = workplaces[k];
      if (a.task !== null) continue;
      a.nextAt = now;
      heap.update(a);
    }
    const content = new Set<number>();
    for (const a of agents) if (atCalling(a.calling, a.job, kinds.get(a.post))) content.add(a.id);
    if (content.size !== called.size || [...content].some((id) => !called.has(id))) {
      called = content;
      joy = null;
    }

    // Queue any idle working agents that have not been scheduled yet.
    for (const a of agents) {
      if (!labours(a.job)) {
        if (a.task === null && Number.isFinite(a.nextAt)) {
          a.nextAt = Infinity;
          heap.update(a);
        }
      } else if (a.task === null && a.heapIndex < 0 && Number.isFinite(a.nextAt)) {
        heap.push(a);
      }
    }
    // Their boss may have more for them to make now.
    for (const anchor of goals.keys()) wake(now, WORKERS, anchor);
  };

  /** A carrier brings the thing lying about (of the kinds `only` lets through) that is soonest carried to a warehouse with room for it; false when there is none. */
  const haulTask = (a: Agent, now: number, only?: (kind: number) => boolean): boolean => {
    if (!stores.length || !loose.size) return false;
    const walk = (from: number, to: number) => walkNet.time(from, to, hubs);
    let bestFrom = -1;
    let bestTo = -1;
    let bestKind = 0;
    let bestScore = Infinity;
    for (const i of loose) {
      if (!stock.count(i)) {
        loose.delete(i);
        continue;
      }
      // What was brought to build with stays there for the builders.
      if (stock.ground[i] === SITE_GROUND) continue;
      const need = stock.needOf(i);
      const leg1 = walk(a.cell, i);
      for (const k of stock.kindsAt(i)) {
        if (only && !only(k)) continue;
        for (const j of stores) {
          if (!stock.admits(j, need) || availRoom(j, k) <= 0) continue;
          const score = leg1 * 0.25 + walk(i, j) - stock.pullOf(j, k, 1.2);
          if (score < bestScore) {
            bestScore = score;
            bestFrom = i;
            bestTo = j;
            bestKind = k;
          }
        }
      }
    }
    if (bestFrom < 0) return false;
    const item = takeItem(bestFrom, bestKind);
    if (!item) return false;
    a.load = item;
    a.loadFrom = bestFrom;
    reserveRoom(a, bestTo, item);
    // With an animal: more of the same from there and round it, as much as it takes and there is room for.
    const beast = freeBeast();
    let last = bestFrom;
    let round = 0;
    if (beast) {
      const need = stock.needOf(bestFrom);
      while (a.more.length + 1 < carryOf(beast.species)) {
        let from = -1;
        let fromD = MORE_WITHIN;
        for (const i of loose) {
          if (stock.ground[i] === SITE_GROUND || stock.needOf(i) !== need || stock.free(i, item) <= 0) continue;
          const d = i === last ? 0 : dist(i, last);
          if (d < fromD) {
            fromD = d;
            from = i;
          }
        }
        if (from < 0) break;
        let to = -1;
        let toD = Infinity;
        for (const j of stores) {
          if (!stock.admits(j, need) || availRoom(j, item) <= 0) continue;
          const d = dist(j, bestTo);
          if (d < toD) {
            toD = d;
            to = j;
          }
        }
        if (to < 0 || !takeItem(from, item)) break;
        const first = a.heldCell;
        reserveRoom(a, to, item);
        a.heldCell = first;
        a.more.push(to);
        if (from !== last) round += walk(last, from) + HANDLE;
        last = from;
      }
    }
    a.task = { kind: 'carry', from: bestFrom, to: bestTo, item, pen: beast ? beast.pen : -1 };
    a.nextAt = now + Math.max(1, (walk(a.cell, bestFrom) + round + walk(last, bestTo)) / beastSpeed(beast?.species ?? 0, away.herds?.land ?? 0) + 2 * HANDLE);
    heap.update(a);
    return true;
  };

  /** Which of the builders' tasks a site is (see priorities.ts). */
  const taskOf = (site: SitePlan) => buildTask(site, site.shop !== undefined && buildingsByAnchor.get(site.shop)?.kind === 'home');
  /** A builder does what is next on a site (of those `only` lets through); false when there is nothing to do on any. */
  const siteTask = (a: Agent, now: number, only?: (site: SitePlan) => boolean): boolean => {
    const walk = (from: number, to: number) => walkNet.time(from, to, hubs);
    for (const site of sites) {
      if (site.kind === 'field' || site.kind === 'sow' || (only && !only(site))) continue;
      if (site.kind === 'road' && zones[site.anchor] !== ROAD_PLAN) continue;
      // Pulled down already: its marks are gone.
      if (site.kind === 'unbuild' && doomed && !site.cells.some(doomed)) continue;
      const sk = keyOfSite(site);
      // 1. Clear standing trees on the site first.
      const treeCell = site.cells.find((c) => trees(c) > (busyTrees.get(c) ?? 0));
      if (treeCell !== undefined) {
        const wood = woodAt(treeCell, busyTrees.get(treeCell) ?? 0);
        const into = site.cells.find((c) => c !== treeCell && accepts(stock.want[c], wood) && stock.waiting(c) && !busySiteNeed.has(c) && blocks(c) <= 0 && availRoom(c, wood) > 0);
        const to = into ?? dropSpot(middle(treeCell)[0], middle(treeCell)[1], wood, (c) => !site.cells.includes(c));
        if (to < 0) continue;
        inc(busyTrees, treeCell);
        reserveRoom(a, to, wood);
        a.task = { kind: 'site_tree', siteKey: sk, cell: treeCell, to, wood };
        a.nextAt = now + walk(a.cell, treeCell) + CHOP_TREE + walk(treeCell, to) + 2 * HANDLE;
        heap.update(a);
        return true;
      }
      // Wait if trees are still being felled by another builder on this site.
      if (site.cells.some((c) => trees(c) > 0)) continue;

      // Then what else is in the way of a road or a home: trees foresters planted (young ones are dug up) and boulders.
      const inWay = site.cells.find((c) => planted(c) > (busyTrees.get(c) ?? 0) || rocks(c) > (busyRocks.get(c) ?? 0));
      if (inWay !== undefined) {
        const rock = !planted(inWay);
        const wood = rock ? 0 : grove!.wood[inWay];
        const thing = rock ? stoneAt(inWay, busyRocks.get(inWay) ?? 0) : ripe(inWay) ? logOf(wood) : saplingOf(wood);
        const work = rock ? MINE_STONE : ripe(inWay) ? CHOP_TREE : DIG_SAPLING;
        const to = dropSpot(middle(inWay)[0], middle(inWay)[1], thing, (c) => !site.cells.includes(c));
        if (to < 0) continue;
        inc(rock ? busyRocks : busyTrees, inWay);
        reserveRoom(a, to, thing);
        a.task = { kind: 'site_free', cell: inWay, to, thing, rock };
        a.nextAt = now + walk(a.cell, inWay) + work + walk(inWay, to) + 2 * HANDLE;
        heap.update(a);
        return true;
      }
      if (site.cells.some((c) => planted(c) > 0 || rocks(c) > 0)) continue;

      // 2. Clear extra items lying on the site.
      if (!site.keepThings) {
        const extraCell = site.cells.find((c) => stock.extraKind(c) > 0);
        if (extraCell !== undefined) {
          const extraKind = stock.extraKind(extraCell);
          const to = dropSpot(middle(extraCell)[0], middle(extraCell)[1], extraKind, (c) => !site.cells.includes(c));
          if (to < 0) continue;
          const taken = takeItem(extraCell, extraKind);
          if (!taken) continue;
          a.load = taken;
          a.loadFrom = extraCell;
          reserveRoom(a, to, taken);
          a.task = { kind: 'site_clear', siteKey: sk, cell: extraCell, to, item: taken };
          a.nextAt = now + Math.max(1, walk(a.cell, extraCell) + HANDLE + walk(extraCell, to) + HANDLE);
          heap.update(a);
          return true;
        }
      }
      if (site.kind === 'clear') continue;

      // 3. Bring required materials to waiting cells of the site.
      const waitingCell = site.cells.find((c) => stock.waiting(c) && !busySiteNeed.has(c));
      if (waitingCell !== undefined) {
        const want = stock.want[waitingCell];
        if ((want === WOOD || isWood(want)) && fuelKept && stock.freeCount(WOOD) <= fuelKept) continue;
        const [wx, wy] = middle(waitingCell);
        const source = stock.freeNear(wx, wy, want);
        if (source < 0) continue;
        const taken = takeItem(source, want);
        if (!taken) continue;
        busySiteNeed.add(waitingCell);
        a.load = taken;
        a.loadFrom = source;
        a.task = { kind: 'site_bring', siteKey: sk, source, cell: waitingCell, item: taken };
        a.nextAt = now + Math.max(1, walk(a.cell, source) + HANDLE + walk(source, waitingCell) + HANDLE);
        heap.update(a);
        return true;
      }
      if (site.cells.some((c) => stock.waiting(c))) continue;

      // 4. Construct the site (multiple builders cooperate up to site.room).
      if ((busySites.get(sk) ?? 0) >= site.room) continue;
      const done = built.get(sk) ?? 0;
      const rem = Math.max(1, site.seconds - done);
      const work = Math.min(rem, BUILD_CHUNK);
      incS(busySites, sk);
      a.task = { kind: 'site_build', siteKey: sk, anchor: site.anchor, work };
      const travel = a.cell === site.anchor ? 0 : walk(a.cell, site.anchor);
      a.nextAt = now + travel + work;
      heap.update(a);
      return true;
    }
    return false;
  };
  /** A builder off to road past the border; false when none waits. */
  const wayTask = (a: Agent, now: number): boolean => {
    if (ways && wayPlan.length) {
      for (const k of wayPlan) {
        if (!isWayWork(ways.values[k]) || busyWay.has(k)) continue;
        const left = wayLeft(ways.values[k]) + (ways.extra?.[k] ?? 0);
        if (left > 0) {
          const [wx, wy] = ways.cells[k];
          // The trees first, then the boulders.
          const lying = ways.rocks?.[k] ?? 0;
          const rock = left <= lying;
          const thing = rock ? (away.stoneAt?.(wx, wy, left - 1) ?? STONE) : away.woodAt ? away.woodAt(wx, wy, left - lying - 1) : LOG;
          let to = -1;
          let travel = wayDist(k) / (5 * PACE) + HANDLE;
          if (ways.home[k]) {
            to = dropSpot(wx + 0.5, wy + 0.5, thing);
            if (to < 0) continue;
            const [tx, ty] = middle(to);
            travel = (2 * Math.hypot(tx - (wx + 0.5), ty - (wy + 0.5))) / PACE + 2 * HANDLE;
            reserveRoom(a, to, thing);
          }
          busyWay.add(k);
          a.task = { kind: 'way_clear', index: k, to, thing, rock };
          a.nextAt = now + (rock ? MINE_STONE : CHOP_TREE) + travel;
          heap.update(a);
          return true;
        }
        busyWay.add(k);
        a.task = { kind: 'way_road', index: k };
        a.nextAt = now + (ways.values[k] === WAY_DOOMED ? UNBUILD_ROAD : BUILD_ROAD) + wayDist(k) / (5 * PACE);
        heap.update(a);
        return true;
      }
    }
    return false;
  };

  /** Picks and reserves the next real task for individual agent `a` at time `now`. Returns true if scheduled. */
  const takeTask = (a: Agent, now: number): boolean => {
    const walk = (from: number, to: number) => walkNet.time(from, to, hubs);

    if (a.job === TRANSPORT) {
      // Those sent to buy something go before all else.
      if (deals.length && tradeTask(a, now, true)) return true;
      // What the player has done first: things of some kinds, or the trade.
      if (kindsFirst && haulTask(a, now, kindsFirst)) return true;
      if (deals.length && tradeTask(a, now, false)) return true;
      if (stock.trade.size && (a.id % 2 || first?.transport === CARRY_TRADE) && restockTask(a, now)) return true;
      return haulTask(a, now) || restockTask(a, now);
    }

    if (a.job === BUILDING) {
      // What the player has done first, if there is any of it (road also past the border), then the rest.
      const task = first?.build;
      if (task && siteTask(a, now, (site) => taskOf(site) === task)) return true;
      if (task === BUILD_ROADS && wayTask(a, now)) return true;
      return siteTask(a, now) || wayTask(a, now);
    }

    if (a.job === WORKERS) {
      const b = a.post >= 0 ? buildingsByAnchor.get(a.post) : undefined;
      if (b?.kind === 'district') {
        // The head of an office sits in it; the land it gives is there once they have come in.
        if (offices?.active.has(b.anchor)) return false;
        a.task = { kind: 'office', shop: b.anchor };
        a.nextAt = now + walk(a.cell, b.anchor);
        heap.update(a);
        return true;
      }
      if (ordered(a, b, now, walk)) return true;
      if (b?.kind === 'mine' && ovens.get(b.anchor) === FLOODED) {
        // Under water: pumped dry before anything more is dug.
        // Everyone at it adds their share, as Town does.
        a.task = { kind: 'pump', shop: b.anchor };
        a.nextAt = now + walk(a.cell, b.anchor) + BUILD_CHUNK;
        heap.update(a);
        return true;
      }
      if (b?.kind === 'smithy') return forging(a, b, now, walk);
      if (b && isWorkshop(b.kind)) {
        const input = WORKSHOP_INPUT[b.kind];
        // A bakery bakes in its ovens and a mill grinds with its millstones, a thing in each at a time.
        if (burns(b) && stoking(a, b, now, walk)) return true;
        const baking = needsOven(b.kind) ? bakingOvens(ovensIn(b, ovens)).filter((o) => fuelLeft(b, o) >= BAKE_BREAD) : null;
        if (baking && agents.filter((q) => q.task?.kind === 'workshop' && q.task.shop === b.anchor).length >= baking.length * BAKERS_AN_OVEN) return false;
        let output: number = WORKSHOP_OUTPUT[b.kind];
        let to = -1;
        let from = -1;
        let taken = 0;
        if (input) {
          // The nearest thing there is to work (a bakery bakes flour, fish and potatoes alike), with room for what is made of it.
          let bestD = Infinity;
          let take = 0;
          for (const [inKind, outKind] of WORKSHOP_RECIPES[b.kind]) {
            const room = yardSpot(b, outKind);
            if (room < 0 || (inKind === POTATO && !potatoesSpare()) || (inKind === WHEAT && stock.freeCount(WHEAT) <= fodderKept()) || !open(b.anchor, outKind, now)) continue;
            const [tx, ty] = middle(room);
            const cell = stock.freeNear(tx, ty, inKind, (i) => !stock.fromInput(b, i));
            if (cell < 0) continue;
            // Grain is ground before whole sheaves.
            const d = dist(cell, room) - (inKind === GRAIN ? 100 : 0);
            if (d < bestD) {
              bestD = d;
              from = cell;
              to = room;
              take = inKind;
              output = outKind;
            }
          }
          if (from < 0) return false;
          taken = takeItem(from, take);
          if (!taken) return false;
        } else {
          if (b.kind === 'mine') output = digNext(underOf(b), (kind) => open(b.anchor, kind, now) && yardSpot(b, kind) >= 0, scatter(b.anchor, digs++, 17));
          to = output ? yardSpot(b, output) : -1;
          if (to < 0 || !open(b.anchor, output, now)) return false;
          from = to;
        }
        const work = b.kind === 'port' ? CATCH_FISH : b.kind === 'mine' ? DIG_MINE : craftSeconds(b.kind, taken);
        a.load = taken;
        a.loadFrom = input ? from : -1;
        reserveRoom(a, to, output);
        a.task = { kind: 'workshop', shop: b.anchor, shopKind: b.kind, to, input: taken, output };
        const travel = input
          ? walk(a.cell, from) + HANDLE + walk(from, b.anchor) + walk(b.anchor, to) + HANDLE
          : walk(a.cell, b.anchor) + walk(b.anchor, to) + HANDLE;
        a.nextAt = now + work + travel;
        if (baking && a.task.kind === 'workshop') {
          // Baked once they are there and the oven free soonest is.
          const back = walk(b.anchor, to) + HANDLE;
          a.task.bake = takeOven(b.anchor, baking, a.nextAt - work - back, work);
          if (burns(b)) refuel(b.cells[a.task.bake.oven], -BAKE_BREAD);
          a.nextAt = a.task.bake.until + back;
        }
        heap.update(a);
        return true;
      }

      /** What there is to do on a farm's pastures. */
      const herding = (b: Building, low = false): boolean => pensOf(b.anchor).some(({ key }) => herdingAt(b, key, low));
      const herdingAt = (b: Building, key: number, low: boolean): boolean => {
        const work = herdWork(key, now, low);
        const it = pens.get(key);
        if (!work || !it) return false;
        const { act, to } = work;
        // Nobody hurt goes for a muskox.
        if (act === 'catch' && it.pen.species === MUSKOX && careful(a, now)) return false;
        let seconds: number;
        if (act === 'meat') {
          it.pen.meat--;
          count(b.anchor, MEAT, now);
          report.meat++;
          changed.herds = true;
          a.load = MEAT;
          reserveRoom(a, to, MEAT);
          seconds = walk(a.cell, b.anchor) + walk(b.anchor, to) + 2 * HANDLE;
        } else if (act === 'feed') {
          const kind = takeItem(to, STRAW) || takeItem(to, WHEAT);
          if (!kind) return false;
          a.load = kind;
          a.loadFrom = to;
          seconds = walk(a.cell, to) + walk(to, b.anchor) + 2 * HANDLE;
        } else if (act === 'kill') seconds = walk(a.cell, b.anchor) + strikeTime(healthOf(struck, worstOf(struck, key, (start + now) * 1000) ?? { pen: key, x: 0, y: 0 }, (start + now) * 1000)) + CARVE;
        else seconds = walk(a.cell, wildAnimals[to].g) + chaseTime(it.pen.species) + CATCH_WILD + walk(wildAnimals[to].g, b.anchor) + HANDLE;
        a.task = { kind: 'herd', pen: key, act, to, sheaf: a.load === WHEAT };
        a.nextAt = now + Math.max(1, seconds);
        heap.update(a);
        return true;
      };

      if (b && b.kind === 'farm') {
        const fields = farmFields.get(b.anchor) ?? [];
        // Animals with next to nothing left in their feeders come before all else.
        if (herding(b, true)) return true;
        // 1. Harvest ripe crops.
        for (const i of fields) {
          const remUnits = crops.units[i] - (busyCrops.get(i) ?? 0);
          if (remUnits <= 0 || zones[i] !== FIELD_SOWN) continue;
          const kind = cutAt(crops, i, remUnits);
          if (!open(b.anchor, kind, now)) continue;
          const to = farmDrop(b, kind, i);
          if (to < 0) continue;
          inc(busyCrops, i);
          reserveRoom(a, to, kind);
          a.task = { kind: 'farm_harvest', farm: b.anchor, field: i, to, item: kind };
          a.nextAt = now + walk(a.cell, i) + HARVEST_UNIT + walk(i, to) + 2 * HANDLE;
          heap.update(a);
          return true;
        }
        // The animals on its pasture next.
        if (herding(b)) return true;
        // 2. Clear & till marked fields belonging to this farm.
        for (const site of sites) {
          if (site.kind !== 'field' || site.farm !== b.anchor) continue;
          const sk = keyOfSite(site);
          const treeCell = site.cells.find((c) => trees(c) > (busyTrees.get(c) ?? 0));
          if (treeCell !== undefined) {
            const wood = woodAt(treeCell, busyTrees.get(treeCell) ?? 0);
            const to = dropSpot(middle(treeCell)[0], middle(treeCell)[1], wood, (c) => c !== treeCell);
            if (to < 0) continue;
            inc(busyTrees, treeCell);
            reserveRoom(a, to, wood);
            a.task = { kind: 'site_tree', siteKey: sk, cell: treeCell, to, wood };
            a.nextAt = now + walk(a.cell, treeCell) + CHOP_TREE + walk(treeCell, to) + 2 * HANDLE;
            heap.update(a);
            return true;
          }
          if (site.cells.some((c) => trees(c) > 0)) continue;
          const extraCell = site.cells.find((c) => stock.extraKind(c) > 0);
          if (extraCell !== undefined) {
            const extraKind = stock.extraKind(extraCell);
            const to = dropSpot(middle(extraCell)[0], middle(extraCell)[1], extraKind, (c) => c !== extraCell);
            if (to < 0) continue;
            const taken = takeItem(extraCell, extraKind);
            if (!taken) continue;
            a.load = taken;
            a.loadFrom = extraCell;
            reserveRoom(a, to, taken);
            a.task = { kind: 'site_clear', siteKey: sk, cell: extraCell, to, item: taken };
            a.nextAt = now + Math.max(1, walk(a.cell, extraCell) + HANDLE + walk(extraCell, to) + HANDLE);
            heap.update(a);
            return true;
          }
          if ((busySites.get(sk) ?? 0) >= site.room) continue;
          const done = built.get(sk) ?? 0;
          const work = Math.max(1, site.seconds - done);
          incS(busySites, sk);
          a.task = { kind: 'site_build', siteKey: sk, anchor: site.anchor, work };
          a.nextAt = now + walk(a.cell, site.anchor) + work;
          heap.update(a);
          return true;
        }
        // 3. Sow beds marked to sow, or growing beds with fewer than PLANTS plants.
        const short = fields.filter((i) => plantsShort(i) > 0);
        const beds = [...short.filter((i) => zones[i] === FIELD_TO_SOW), ...short.filter((i) => zones[i] === FIELD_SOWN)];
        // Seeds, and potatoes, there are none of.
        const none = new Set<number>();
        for (const i of beds) {
          const seed = bedSeed(i);
          if (none.has(seed)) continue;
          const [mx, my] = middle(i);
          let take = seed;
          let seedCell = stock.freeNear(mx, my, seed);
          if (seedCell < 0 && seed === SEED) seedCell = stock.freeNear(mx, my, (take = GRAIN));
          const wildCell = seedCell < 0 ? wildNear(i, seed) : -1;
          if (seedCell < 0 && wildCell < 0) {
            none.add(seed);
            continue;
          }
          let source = seedCell;
          let wild = false;
          if (seedCell >= 0) {
            const taken = takeItem(seedCell, take);
            if (!taken) continue;
            a.load = taken;
            a.loadFrom = seedCell;
          } else {
            source = wildCell;
            wild = true;
            inc(busyWild, source);
          }
          inc(busySow, i);
          a.task = { kind: 'farm_sow', farm: b.anchor, field: i, source, wild, potato: seed === POTATO };
          a.nextAt = now + walk(a.cell, source) + (wild ? GATHER_SEED : HANDLE) + walk(source, i) + SOW_FIELD;
          heap.update(a);
          return true;
        }
        // 4. Thresh sheaves into grain and straw.
        if (canThresh(b, now)) {
          const to = yardSpot(b, GRAIN);
          const from = stock.freeNear(b.dc + b.w / 2, b.dr + b.h / 2, WHEAT);
          if (to < 0 || from < 0 || !takeItem(from, WHEAT)) return false;
          a.load = WHEAT;
          a.loadFrom = from;
          reserveRoom(a, to, GRAIN);
          const back = walk(b.anchor, to) + HANDLE;
          const bake = takeOven(b.anchor, bakingOvens(ovensIn(b, ovens)), now + walk(a.cell, from) + HANDLE + walk(from, b.anchor), THRESH);
          a.task = { kind: 'thresh', shop: b.anchor, to, bake };
          a.nextAt = bake.until + back;
          heap.update(a);
          return true;
        }
        return false;
      }

      if (b && b.kind === 'sawmill') {
        const reach = sawReaches.get(b.anchor) ?? [];
        const fits = WOODS.filter((w) => yardSpot(b, w) >= 0);
        const room = fits.length > 0;
        // Tied to a warehouse, only trees whose logs there is room for in it are felled.
        const tied = stock.needFrom(b) !== null;
        const cuts = quotas.has(b.anchor) ? WOODS.filter((w) => open(b.anchor, w, now)) : null;
        const cx = b.dc + b.w / 2;
        const cy = b.dr + b.h / 2;
        // Forestry: plant a sapling on open ground around the sawmill: one lying in a warehouse or anywhere else, or (`digs`) one dug under a wild tree.
        const plant = (digs: boolean): boolean => {
          if (!grove || (!digs && stock.freeNear(cx, cy, SAPLING) < 0)) return false;
          let bestSpot = -1;
          let bestSD = Infinity;
          for (const i of reach) {
            if (!plantSpot(b, i)) continue;
            const [mx, my] = middle(i);
            const d = Math.hypot(mx - cx, my - cy);
            if (d < bestSD) {
              bestSD = d;
              bestSpot = i;
            }
          }
          if (bestSpot >= 0) {
            const [sx, sy] = middle(bestSpot);
            const from = stock.freeNear(sx, sy, SAPLING);
            const source = from >= 0 || !digs ? -1 : saplingNear(bestSpot);
            if (from >= 0 || source >= 0) {
              let sapling = 0;
              let dig = false;
              if (from >= 0) {
                sapling = takeItem(from, SAPLING);
                if (!sapling) return false;
                a.load = sapling;
                a.loadFrom = from;
              } else {
                dig = true;
                sapling = nextSapling(source);
                inc(busyDig, source);
              }
              busyPlant.add(bestSpot);
              a.task = { kind: 'saw_plant', mill: b.anchor, spot: bestSpot, source: dig ? source : from, dig, sapling };
              a.nextAt =
                now +
                (dig
                  ? walk(a.cell, source) + DIG_SAPLING + walk(source, bestSpot) + PLANT_TREE
                  : walk(a.cell, from) + HANDLE + walk(from, bestSpot) + PLANT_TREE + HANDLE);
              heap.update(a);
              return true;
            }
          }
          return false;
        };
        // The saplings there are come first, unless the ovens are out of fuel.
        if (!fuelShort && plant(false)) return true;
        let bestTree = -1;
        let bestD = Infinity;
        for (const i of reach) {
          const avail = trees(i) + (ripe(i) ? 1 : 0) - (busyTrees.get(i) ?? 0);
          if (avail <= 0 || (cuts && !cuts.includes(logOn(i))) || (tied ? !fits.includes(logOn(i)) : !room && !stock.inYard(b, i))) continue;
          const [mx, my] = middle(i);
          const d = Math.hypot(mx - cx, my - cy);
          if (d < bestD) {
            bestD = d;
            bestTree = i;
          }
        }
        if (bestTree >= 0) {
          const wild = trees(bestTree) > (busyTrees.get(bestTree) ?? 0);
          const wood = logOn(bestTree);
          let to = room ? yardSpot(b, wood) : -1;
          if (to < 0 && !tied) to = dropSpot(middle(bestTree)[0], middle(bestTree)[1], wood, (i) => i !== bestTree, stock.needFrom(b));
          if (to >= 0) {
            inc(busyTrees, bestTree);
            reserveRoom(a, to, wood);
            a.task = { kind: 'saw_chop', mill: b.anchor, tree: bestTree, to, wood, wild };
            a.nextAt = now + walk(a.cell, bestTree) + CHOP_TREE + walk(bestTree, to) + 2 * HANDLE;
            heap.update(a);
            return true;
          }
        }
        return plant(true);
      }

      // Free workers: gather marked resources and salvage ruins loot.
      if (!b && marked.length) {
        let best = -1;
        let bestD = Infinity;
        for (const i of marked) {
          while (gather![i] && doneHere(i)) markDone(i);
          const gk = gather![i];
          if (!gk || (reach && !reach[i]) || (gk === STONE && !away.rocks)) continue;
          if (gk === SEED && !wildReady(i)) continue;
          const avail =
            gk === SALVAGE
              ? lootOn(loot, i) - (busySalvage.get(i) ?? 0)
              : gk === SAPLINGS_MARK
                ? saplingsHere(i) - (busyDig.get(i) ?? 0)
                : gk === STONE
                ? rocks(i) - (busyRocks.get(i) ?? 0)
                : gk === LOG
                  ? trees(i) + (ripe(i) ? 1 : 0) - (busyTrees.get(i) ?? 0)
                  : tufts(i) - (busyWild.get(i) ?? 0);
          if (avail <= 0) continue;
          const d = dist(i, away.door) * (gk === SALVAGE ? 0.05 : 1) * (gathersFirst(gk, first) ? FIRST_PULL : 1);
          if (d < bestD) {
            bestD = d;
            best = i;
          }
        }
        if (best >= 0) {
          const gk = gather![best];
          const lying = gk === SALVAGE ? lootKinds(loot, best) : [];
          const salvBusy = busySalvage.get(best) ?? 0;
          const thing =
            gk === LOG
              ? logOn(best)
              : gk === STONE
                ? stoneAt(best, busyRocks.get(best) ?? 0)
                : gk === SALVAGE
                  ? lying[Math.max(0, lying.length - 1 - salvBusy)]
                  : gk === SAPLINGS_MARK
                    ? nextSapling(best)
                    : gk === SEED && away.potato?.[best]
                      ? POTATO
                      : gk;
          if (!thing) return false;
          const [x, y] = reachMiddle(best);
          const to = dropSpot(x, y, thing, (i) => i !== best);
          if (to < 0) return false;
          if (gk === SALVAGE) inc(busySalvage, best);
          else if (gk === SAPLINGS_MARK) inc(busyDig, best);
          else if (gk === STONE) inc(busyRocks, best);
          else if (gk === LOG) inc(busyTrees, best);
          else inc(busyWild, best);
          reserveRoom(a, to, thing);
          a.task = { kind: 'gather', cell: best, gatherKind: gk, to, thing };
          const work = gk === LOG ? CHOP_TREE : gk === STONE ? MINE_STONE : gk === SALVAGE ? PICK_UP : gk === SAPLINGS_MARK ? DIG_SAPLING : GATHER_SEED;
          a.nextAt = now + walk(a.cell, best) + work + walk(best, to) + 2 * HANDLE;
          heap.update(a);
          return true;
        }
      }
    }

    return false;
  };

  /** The cells someone goes to out of doors for a task, in turn, when it is work people ride to (see Town.ride). */
  const stopsOf = (a: Agent): number[] => {
    const { task } = a;
    switch (task?.kind) {
      case 'site_free':
      case 'site_tree':
      case 'site_clear':
      case 'gather':
        return [task.cell, task.to];
      case 'site_bring':
        return [task.source, task.cell];
      case 'site_build':
        return [task.anchor];
      case 'farm_harvest':
        return [task.field, task.to];
      case 'farm_sow':
        return [task.source, task.field];
      case 'saw_chop':
        return [task.tree, task.to];
      case 'saw_plant':
        return [task.source, task.spot];
      case 'drill':
        return [task.cell];
      default:
        return [];
    }
  };

  /** Gives agent `a` something to do at `now`; with a long way to it they go by a pen for an animal to ride, when one is to spare and it is sooner that way, as Town.ride. */
  const assignTask = (a: Agent, now: number): boolean => {
    if (!takeTask(a, now)) return false;
    const stops = pens.size ? stopsOf(a) : [];
    if (!stops.length || stops.some((i) => i < 0 || i >= ZONE_CELLS)) return true;
    const walk = (from: number, to: number) => walkNet.time(from, to, hubs);
    const first = walk(a.cell, stops[0]);
    if (first < RIDE_FROM) return true;
    const beast = freeBeast();
    if (!beast) return true;
    const field = pastures.get(beast.pen);
    const pen = field?.gate ? field.cells[field.gate.at].i : farmOfPen(beast.pen);
    const speed = beastSpeed(beast.species, away.herds?.land ?? 0);
    const there = walk(a.cell, pen) + SADDLING + walk(pen, stops[0]) / speed;
    if (there > first) return true;
    const rest = stops.length > 1 ? walk(stops[0], stops[1]) : 0;
    a.ride = beast.pen;
    a.nextAt = Math.max(now + 1, a.nextAt - (first - there) - rest * (1 - 1 / speed));
    heap.update(a);
    return true;
  };

  /** Sends agent `a` to bed at `now` when it is night for them: they take nothing on till morning. Returns true if they sleep. */
  const toBed = (a: Agent, now: number): boolean => {
    const { night } = away;
    if (!night || start + now < night.from) return false;
    const left = sleepLeft(a.id, hourAt(night.col, start + now));
    if (left <= 0) return false;
    a.nextAt = now + left + 1;
    heap.update(a);
    return true;
  };

  /** Whether the block just dug in the mine at `anchor` lets the water in: as likely as it has water under its cells, until it was pumped dry once. */
  const letsIn = (anchor: number): boolean => {
    const b = buildingsByAnchor.get(anchor);
    return !!b && !ovens.get(anchor) && scatter(anchor, digs + Math.floor(start), 19) < wetOf(b);
  };
  /** Water breaks into the mine at `anchor` at `now`: everyone at work there drowns. */
  const flood = (anchor: number, now: number): void => {
    ovens.set(anchor, FLOODED);
    mineStates.set(anchor, FLOODED);
    for (const q of agents) {
      if (q.task?.kind !== 'workshop' || q.task.shop !== anchor) continue;
      releaseAgent(q, true);
      q.nextAt = Infinity;
      heap.update(q);
      if (!folk || !kill(folk, q.id, start + now)) continue;
      q.alive = false;
      report.drowned++;
      changed.meals = true;
      jobsDirty = true;
      // Counted, and gone from their work, right away.
      lifeAt = Math.min(lifeAt, start + now);
    }
    wake(now, WORKERS, anchor);
  };

  /** Applies the result of agent `a`'s finished task at `now`. */
  const finishTask = (a: Agent, now: number) => {
    const task = a.task;
    if (!task) return;
    a.task = null;
    a.ride = -1;
    releaseRoom(a);
    a.load = 0;
    a.loadFrom = -1;
    const more = a.more;
    a.more = [];

    switch (task.kind) {
      case 'order':
        finishOrder(a, task.order, task.to, now);
        break;
      case 'herd': {
        const it = penAt(task.pen);
        a.cell = task.act === 'meat' ? task.to : farmOfPen(task.pen);
        if (task.act === 'meat') {
          putItem(task.to, MEAT);
          wakeForItem(now, task.to, MEAT);
        } else if (!it) {
          // The pen went meanwhile: the sheaf is laid down there, a wild one runs off.
          if (task.act === 'feed') putItem(farmOfPen(task.pen), task.sheaf ? WHEAT : STRAW);
        } else if (task.act === 'feed') {
          layFeed(it.pen, task.sheaf);
          changed.herds = true;
          // What was kept for the animals may be ground now.
          if (stock.freeCount(WHEAT) > 0) for (const b of layout.buildings) if (b.kind === 'mill' && !b.planned) wake(now, WORKERS, b.anchor, 1);
          wake(now, TRANSPORT, undefined, 1);
        } else if (task.act === 'kill') {
          if (!toKill(it.pen, it.plan)) break;
          slaughter(struck, worstOf(struck, task.pen, (start + now) * 1000) ?? { pen: task.pen, x: 0, y: 0 });
          changed.herds = true;
          wake(now, WORKERS, farmOfPen(task.pen));
        } else {
          const { herd } = wildAnimals[task.to];
          butted(a, herd.species, now);
          // The last of them: its wounds go with it.
          const last = leftOf(herd, caught, (start + now) * 1000) - 1;
          struck.wounds = struck.wounds.filter((w) => !isSame(w, { sx: herd.sx, sy: herd.sy, k: last }));
          caught.push({ sx: herd.sx, sy: herd.sy, at: (start + now) * 1000 });
          if (headOf(it.pen) < it.room) {
            joinPen(it.pen);
            report.animalsCaught++;
          }
          changed.herds = true;
          wake(now, WORKERS, farmOfPen(task.pen));
        }
        break;
      }
      case 'trade': {
        const d = deals.find((o) => o.id === task.deal)!;
        d.p += task.pay;
        const took = Math.min(task.carry, owed(d));
        d.t += took;
        dealsMoved.add(d.id);
        for (let n = 0; n < took; n++) bringHome(d.gk);
        a.cell = away.door;
        wake(now, TRANSPORT, undefined, 2);
        break;
      }
      case 'carry':
        putItem(task.to, task.item);
        for (const to of more) putItem(to, task.item);
        a.cell = task.to;
        wakeForItem(now, task.to, task.item);
        // Freed space where item was picked up: wake 1 worker if a workplace yard was blocked.
        wake(now, WORKERS, undefined, 1);
        break;
      case 'site_tree':
        dec(busyTrees, task.cell);
        felled[task.cell]++;
        changed.felled = true;
        putItem(task.to, task.wood);
        report.logs++;
        a.cell = task.to;
        wakeForItem(now, task.to, task.wood);
        break;
      case 'site_free':
        dec(task.rock ? busyRocks : busyTrees, task.cell);
        if (task.rock) {
          mined[task.cell]++;
          changed.mined = true;
          report.stone++;
        } else if (grove) {
          grove.wood[task.cell] = 0;
          grove.growth[task.cell] = 0;
          groveCells.delete(task.cell);
          changed.grove = true;
          if (WOODS.includes(task.thing)) report.logs++;
        }
        putItem(task.to, task.thing);
        a.cell = task.to;
        wakeForItem(now, task.to, task.thing);
        break;
      case 'site_clear':
        putItem(task.to, task.item);
        a.cell = task.to;
        wakeForItem(now, task.to, task.item);
        break;
      case 'site_bring':
        busySiteNeed.delete(task.cell);
        putItem(task.cell, task.item);
        a.cell = task.cell;
        wake(now, BUILDING, undefined, 2);
        break;
      case 'site_build': {
        decS(busySites, task.siteKey);
        a.cell = task.anchor;
        const site = siteByKey.get(task.siteKey);
        if (!site) break;
        if (site.kind === 'road' && zones[site.anchor] !== ROAD_PLAN) break;
        if (site.kind === 'unbuild' && !site.cells.some((c) => gather?.[c] === UNBUILD)) break;
        const done = (built.get(task.siteKey) ?? 0) + task.work;
        if (done < site.seconds - 1e-6) {
          built.set(task.siteKey, done);
          break;
        }
        const logs: number[] = [];
        site.need.forEach((kind, k) => {
          for (let n = 0; n < (site.each ?? 1); n++) {
            const has = kind ? takeItem(site.cells[k], kind) : 0;
            if (has) logs.push(has);
          }
        });
        for (const c of siteChanges(zones, site, away.woodAt ? woodOfLogs(logs) : 0)) {
          zones[c.index] = c.to;
          if (c.to === FIELD_SOWN) sownCells.add(c.index);
        }
        if (site.kind === 'storey') {
          const { built: was, wanted } = storeysOf(storeys, site.anchor);
          keepBeds(site.anchor, storeyAdded(ovens.get(site.anchor), site.w * site.h, was));
          const next = encodeStoreys({ built: was + 1, wanted });
          if (next) storeys.set(site.anchor, next);
          storeysChanged = true;
        }
        if (site.kind === 'home') keepBeds(site.anchor, noBeds(site.w * site.h));
        if (site.kind === 'unbuild') {
          // Pulled down: what it was built of lies where it stood, and its marks go.
          site.gives?.forEach((kind, k) => {
            if (kind) putItem(site.cells[k], kind);
          });
          if (site.floor) {
            // The top storey of a home: the rest stands on, and comes down next.
            const next = encodeStoreys({ built: site.floor - 1, wanted: site.floor - 1 });
            if (next) storeys.set(site.anchor, next);
            else storeys.delete(site.anchor);
            storeysChanged = true;
            keepBeds(site.anchor, storeyOff(ovens.get(site.anchor), site.w * site.h, site.floor - 1));
          } else {
            for (const c of site.cells) if (gather?.[c] === UNBUILD) gather[c] = 0;
            changed.gather = true;
            storeys.delete(site.anchor);
          }
        }
        // What ovens and the like taken apart were built of, or what was pulled down with their building.
        for (const kind of site.extra ?? []) {
          const [x, y] = middle(site.anchor);
          const to = dropSpot(x, y, kind);
          if (to >= 0) putItem(to, kind);
        }
        if (site.kind === 'unbuild' && !site.floor) {
          if (buildingsByAnchor.get(site.anchor)?.kind === 'home') keepBeds(site.anchor, null);
          else ovens.delete(site.anchor);
        }
        const shop = site.shop === undefined ? undefined : buildingsByAnchor.get(site.shop);
        if (shop) {
          const k = shop.cells.indexOf(site.anchor);
          const material = materialOfItem(logs[0] ?? 0);
          if (shop.kind === 'home') {
            keepBeds(shop.anchor, bedMade(ovens.get(shop.anchor), shop.cells.length, storeysOf(storeys, shop.anchor).built, k, material));
          } else {
            const text = fitted(ovens.get(shop.anchor), shop.cells.length, k, shop.kind === 'barracks' ? material : 0);
            if (text) ovens.set(shop.anchor, text);
            else ovens.delete(shop.anchor);
            // An oven just built has no fuel in it, and what was in one taken apart is gone.
            if (made?.fuel?.delete(site.anchor)) changed.made = true;
            ovensDone.push({ anchor: shop.anchor, k, built: site.kind === 'oven', material });
          }
        }
        if (!site.floor && !shop) changed.zones = true;
        built.delete(task.siteKey);
        if (site.kind === 'home') report.homesBuilt++;
        else if (site.kind === 'road') report.roadsBuilt++;
        else if (isPlaced(site.kind)) report.workplacesBuilt++;
        if (site.kind === 'road' || (site.kind === 'unbuild' && layout.at[site.anchor] < 0 && !site.extra)) {
          walkNet.rebuild(zones, flat, trees, away.door);
          wake(now, BUILDING, undefined, 2);
        } else {
          dirty = true;
        }
        break;
      }
      case 'way_clear':
        busyWay.delete(task.index);
        if (ways!.extra?.[task.index]) ways!.extra[task.index] = 0;
        else ways!.values[task.index] = wayClear(ways!.values[task.index]);
        changed.ways = true;
        if (task.rock) report.stone++;
        else report.logs++;
        if (task.to >= 0) {
          putItem(task.to, task.thing);
          a.cell = task.to;
          wakeForItem(now, task.to, task.thing);
        }
        wake(now, BUILDING, undefined, 1);
        break;
      case 'way_road':
        busyWay.delete(task.index);
        changed.ways = true;
        // Taken up, or laid.
        if (ways!.values[task.index] === WAY_DOOMED) ways!.values[task.index] = 0;
        else {
          ways!.values[task.index] = WAY_ROAD;
          report.roadsBuilt++;
        }
        wake(now, BUILDING, undefined, 1);
        break;
      case 'farm_harvest':
        dec(busyCrops, task.field);
        putItem(task.to, task.item);
        a.cell = task.to;
        if (task.item !== SEED) count(task.farm, task.item, now);
        if (task.item === WHEAT) report.wheat++;
        else if (task.item === POTATO) report.potato++;
        if (crops.units[task.field] > 0) {
          crops.units[task.field]--;
          changed.crops = true;
          if (!crops.units[task.field]) {
            clearBed(crops, task.field);
            zones[task.field] = FIELD_TO_SOW;
            changed.zones = true;
          }
        }
        wakeForItem(now, task.to, task.item);
        break;
      case 'farm_sow':
        dec(busySow, task.field);
        if (task.wild) {
          dec(busyWild, task.source);
          felled[task.source]++;
          changed.felled = true;
          if (gather?.[task.source] === SEED && !wildHere(task.source)) markDone(task.source);
        }
        if (zones[task.field] === FIELD_TO_SOW) {
          zones[task.field] = FIELD_SOWN;
          plantBed(crops, task.field, task.potato);
          sownCells.add(task.field);
          changed.zones = true;
        } else if (zones[task.field] === FIELD_SOWN && crops.plants[task.field] < PLANTS) {
          crops.plants[task.field]++;
        }
        changed.crops = true;
        a.cell = task.field;
        wake(now, WORKERS, task.farm, 2);
        break;
      case 'saw_chop':
        dec(busyTrees, task.tree);
        if (task.wild) {
          felled[task.tree]++;
          changed.felled = true;
        } else fellPlanted(task.tree, now);
        if (gather?.[task.tree] === LOG && trees(task.tree) <= 0) markDone(task.tree);
        putItem(task.to, task.wood);
        count(task.mill, task.wood, now);
        report.logs++;
        a.cell = task.to;
        wakeForItem(now, task.to, task.wood);
        break;
      case 'saw_plant':
        busyPlant.delete(task.spot);
        if (task.dig) {
          dec(busyDig, task.source);
          dug[task.source]++;
          changed.dug = true;
        }
        if (grove && !zones[task.spot] && !grove.wood[task.spot]) {
          grove.wood[task.spot] = woodIndex(task.sapling);
          grove.growth[task.spot] = 0;
          groveCells.add(task.spot);
          changed.grove = true;
          report.saplingsPlanted++;
        }
        a.cell = task.spot;
        wake(now, WORKERS, task.mill, 1);
        break;
      case 'thresh': {
        putItem(task.to, GRAIN);
        a.cell = task.to;
        const [x, y] = middle(task.shop);
        const straw = dropSpot(x, y, STRAW);
        if (straw >= 0) putItem(straw, STRAW);
        report.grain++;
        count(task.shop, GRAIN, now);
        wakeForItem(now, task.to, GRAIN);
        if (straw >= 0) wakeForItem(now, straw, STRAW);
        break;
      }
      case 'stoke': {
        if (task.tree >= 0) {
          dec(busyTrees, task.tree);
          felled[task.tree]++;
          changed.felled = true;
          report.logs++;
          if (gather?.[task.tree] && doneHere(task.tree)) markDone(task.tree);
        }
        const shop = buildingsByAnchor.get(task.shop);
        if (shop) refuel(shop.cells[task.oven], burnsFor(task.fuel));
        a.cell = task.shop;
        wake(now, WORKERS, task.shop, BAKERS_AN_OVEN);
        break;
      }
      case 'office':
        a.cell = task.shop;
        lookAtOffices(now);
        break;
      case 'pump': {
        a.cell = task.shop;
        // Pumped dry by the others meanwhile.
        if (ovens.get(task.shop) !== FLOODED) break;
        const done = (pumped.get(task.shop) ?? 0) + BUILD_CHUNK;
        pumped.set(task.shop, done);
        if (done < PUMP_SECONDS) break;
        pumped.delete(task.shop);
        ovens.set(task.shop, DRAINED);
        mineStates.set(task.shop, DRAINED);
        wake(now, WORKERS, task.shop);
        break;
      }
      case 'drill':
        surveyed.push(task.cell);
        surveys.set(task.cell, true);
        report.surveyed++;
        a.cell = task.cell;
        break;
      case 'workshop':
        if (task.shopKind === 'mine' && letsIn(task.shop)) {
          a.task = task;
          flood(task.shop, now);
          break;
        }
        putItem(task.to, task.output);
        a.cell = task.to;
        count(task.shop, task.output, now);
        if (task.output === FLOUR) report.flour++;
        else if (task.output === BREAD) report.bread++;
        else if (task.output === FISH) report.fish++;
        else if (isStone(task.output)) report.stone++;
        else if (task.output === COAL) report.coal++;
        else if (task.output === IRON_ORE) report.ironOre++;
        else if (FORGED.includes(task.output)) report.forged[task.output] = (report.forged[task.output] ?? 0) + 1;
        else if (task.output === BAKED_FISH) report.bakedFish++;
        else if (task.output === BAKED_POTATO) report.bakedPotato++;
        else if (task.output === BAKED_MEAT) report.bakedMeat++;
        wakeForItem(now, task.to, task.output);
        break;
      case 'gather':
        if (task.gatherKind === SALVAGE) {
          dec(busySalvage, task.cell);
          takeLoot(loot, task.cell);
          changed.loot = true;
          report.salvaged++;
        } else if (task.gatherKind === SAPLINGS_MARK) {
          dec(busyDig, task.cell);
          dug[task.cell]++;
          changed.dug = true;
        } else if (task.gatherKind === STONE) {
          dec(busyRocks, task.cell);
          mined[task.cell]++;
          changed.mined = true;
          report.stone++;
        } else if (task.gatherKind === LOG) {
          dec(busyTrees, task.cell);
          if (trees(task.cell) > 0) {
            felled[task.cell]++;
            changed.felled = true;
          } else fellPlanted(task.cell, now);
          // The tree planted is felled once: the one growing in its place is not marked.
          if (trees(task.cell) <= 0) markDone(task.cell);
          report.logs++;
        } else {
          dec(busyWild, task.cell);
          felled[task.cell]++;
          changed.felled = true;
        }
        if (gather?.[task.cell] && doneHere(task.cell)) markDone(task.cell);
        putItem(task.to, task.thing);
        a.cell = task.to;
        wakeForItem(now, task.to, task.thing);
        break;
    }
  };

  /** The couples who can have children at `now` (server seconds), each counted for as much as how happy everyone is makes it (see birthPace). */
  const bearing = (now: number): number => {
    const couples = couplesOf(parents, housing.homes);
    if (!folk || !couples || !roomForChild(living, old, housing.room + inBunks)) return 0;
    if (joy === null) {
      joy = joyAt(folk, key, now, housedAt(folk, key, now, housing.homes + inBunks), {
        kinds: FOODS.filter((kind) => counts[kind] > 0).length,
        foreign: captureGrief(away.capture, now * 1000),
      }, (id) => called.has(id));
      joyFrom = now;
    }
    return couples * birthPace(joy);
  };

  /**
   * Processes births, ageing, eating and deaths up to `now` (server seconds),
   * updating demographics, chronicle counts, and agent roster.
   */
  const live = (now: number): void => {
    if (!folk) return;
    const prevAdults = adults;
    const count = () => {
      const c = censusUntil(folk, key, now);
      living = c.living;
      adults = c.adults;
      parents = parentsOf(c);
      old = c.old;
      hungry = c.hungry;
      lifeAt = c.until;
      joy = null;
    };

    const could = roomForChild(living, old, housing.room + inBunks) && couplesOf(parents, housing.homes) > 0;
    const change = lifeAt;
    if (now >= lifeAt) {
      // Track deaths (old age vs starvation) and children growing up between bornAt and now.
      for (let k = 0; k < folk.born.length; k++) {
        const id = folk.first + k;
        const b = folk.born[k];
        const g = b + GROW_UP;
        if (g > bornAt && g <= now) report.grownUp++;
        const oldDeath = b + lifeCached(id);
        const fed = folk.fed?.[k];
        const hungerDeath = fed !== undefined ? starvesAt(fed, folk.wounds?.get(id)) : Infinity;
        const d = Math.min(oldDeath, hungerDeath);
        if (d > bornAt && d <= now) {
          if (killed(fed, folk.wounds?.get(id))) continue;
          if (hungerDeath < oldDeath) report.diedHunger++;
          else report.diedOld++;
        }
      }
      count();
    }

    if (hungry && folk.fed) {
      let ate = 0;
      const housed = housedAt(folk, key, now, housing.homes + inBunks);
      const eaters = new Map(agents.map((a) => [a.id, a]));
      for (const k of hungryAt(folk, key, now)) {
        // The nearest to where they are: they go there for it, and what they were doing takes that much longer (as Town.eatWork).
        const a = eaters.get(folk.first + k);
        const at = a && a.cell >= 0 && a.cell < ZONE_CELLS ? a.cell : away.door;
        const food = stock.foodNear(...middle(at));
        if (!food || !takeItem(food.cell, food.kind)) break;
        if (a?.task && Number.isFinite(a.nextAt)) {
          a.nextAt += 2 * walkNet.time(at, food.cell, hubs) + EATING;
          heap.update(a);
        }
        haveMeal(folk, k, now, housed(k));
        ate++;
      }
      if (ate) {
        report.ate += ate;
        changed.meals = true;
        count();
        wake(now - start, WORKERS, undefined, 2);
      }
    }

    // The wounded who moved into a home, or out of one, heal at the other pace (as Town.nurse).
    if (folk.wounds?.size) {
      const housed = housedAt(folk, key, now, housing.homes + inBunks);
      let moved = false;
      for (const id of [...folk.wounds.keys()]) if (moveWounded(folk, id, now, housed(id - folk.first))) moved = true;
      if (moved) {
        changed.meals = true;
        count();
      }
    }

    const from = could ? bornAt : Math.max(bornAt, Math.min(change, now));
    const couples = bearing(now);
    let born = 0;
    if (living) born = bear(folk, Math.max(from, joyFrom), now, couples, housing.room + inBunks, living, old);
    else if (away.ruins) {
      fell = extinctAt(folk, key, now) ?? now;
      report.fell = true;
      return;
    } else {
      newSettlers(folk, now);
      born = 1;
    }
    bornAt = now;
    if (born) {
      report.born += born;
      prune(folk, key, now);
      changed.folk = true;
      const n = folk.born.length;
      const first = folk.born[n - born];
      if (living && folk.born[n - 1] <= now && now - first < GROW_UP) {
        living += born;
        lifeAt = Math.min(lifeAt, first + GROW_UP);
      } else count();
    }
    if (Math.min(living, housing.room + inBunks) > plannedFor) {
      replan(Math.min(housing.room + inBunks, living + Math.max(2, Math.floor(living / 4))));
      wake(now - start, BUILDING, undefined, 4);
    }
    if (adults !== prevAdults) {
      jobsDirty = true;
    }
  };

  /** Exact next demographic timestamp (server seconds), as things stand at `now`. */
  const lifeNext = (now: number): number => {
    if (!folk) return Infinity;
    if (!living) return bornAt;
    const due = birthDue(folk, bearing(now));
    return Math.min(lifeAt, Math.max(due, bornAt, joyFrom));
  };

  /** Earliest relative time `t` when any growing crop ripens. */
  const nextCropAt = (now: number): number => {
    let best = Infinity;
    for (const i of sownCells) {
      if (zones[i] !== FIELD_SOWN || crops.units[i] > 0) {
        sownCells.delete(i);
        continue;
      }
      const rem = Math.max(0, (1 - crops.growth[i]) * GROW_SECONDS);
      if (now + rem < best) best = now + rem;
    }
    return best;
  };

  /** Earliest relative time `t` when any planted tree finishes growing. */
  const nextGroveAt = (now: number): number => {
    if (!grove) return Infinity;
    let best = Infinity;
    for (const i of groveCells) {
      if (!grove.wood[i] || grove.growth[i] >= 1) continue;
      const rem = Math.max(0, (1 - grove.growth[i]) * GROW_TREE);
      if (now + rem < best) best = now + rem;
    }
    return best;
  };

  /** The next moment something happens in a pen by itself: one grows up or is born, or its trough is to be filled again (a second later at the least). */
  const nextPenAt = (now: number): number => {
    let best = Infinity;
    for (const [anchor, { pen, foreign }] of pens) {
      const it = penAt(anchor);
      if (!it) continue;
      let hours = nextInPen(pen, it.room, foreign);
      const spare = pen.feed - feedGoal(pen, foreign, it.feeders);
      if (spare > 0) hours = Math.min(hours, spare / eats(pen, foreign));
      best = Math.min(best, now + Math.max(1, hours * 3600 + 0.01));
    }
    return best;
  };

  /** The next midnight, when plans start afresh (none set: never). */
  const nextPlanAt = (now: number): number => (made && quotas.size ? now + leftOfPeriod(away.plans!.col, start + now, false) + 1e-3 : Infinity);

  /** Advances continuous crop, grove and pen growth by `dt` seconds. */
  const advanceGrowth = (dt: number, now: number) => {
    if (dt <= 0) return;
    for (const [anchor, { pen, foreign }] of pens) {
      const it = penAt(anchor);
      if (!it || !headOf(pen)) continue;
      const short = wantsFeed(pen, foreign, it.feeders);
      const { born, grown } = evolve(pen, dt / 3600, it.room, foreign);
      report.animalsBorn += born;
      changed.herds = true;
      if (!born && !grown && wantsFeed(pen, foreign, it.feeders) === short) continue;
      wake(now, WORKERS, farmOfPen(anchor));
    }
    if (sownCells.size) {
      let ripened = false;
      for (const i of [...sownCells]) {
        if (zones[i] !== FIELD_SOWN || crops.units[i] > 0) {
          sownCells.delete(i);
          continue;
        }
        crops.plants[i] = Math.max(1, crops.plants[i]);
        crops.growth[i] = Math.min(1, crops.growth[i] + dt / GROW_SECONDS);
        changed.crops = true;
        if (crops.growth[i] >= 1 - 1e-9) {
          crops.growth[i] = 1;
          crops.units[i] = yieldAt(crops, i, away.fert?.[i] || 1);
          sownCells.delete(i);
          ripened = true;
        }
      }
      if (ripened) {
        wake(now, WORKERS);
      }
    }
    if (grove && groveCells.size) {
      let ripened = false;
      for (const i of groveCells) {
        if (!grove.wood[i] || grove.growth[i] >= 1) continue;
        grove.growth[i] = Math.min(1, grove.growth[i] + dt / GROW_TREE);
        changed.grove = true;
        if (grove.growth[i] >= 1 - 1e-9) {
          grove.growth[i] = 1;
          ripened = true;
        }
      }
      if (ripened) {
        wake(now, WORKERS);
      }
    }
  };

  /** Sends free people out to survey the ground at `now`: the unemployed first, then builders and workers with nothing to do. */
  const survey = (now: number): void => {
    for (const cell of surveyLeft) {
      const idle = (a: Agent) => a.alive && a.task === null && !Number.isFinite(a.nextAt);
      const free = agents.filter((a) => idle(a) && (a.job === UNEMPLOYED || a.job === BUILDING || (a.job === WORKERS && a.post < 0)));
      const a = free.sort((p, q) => Number(p.job !== UNEMPLOYED) - Number(q.job !== UNEMPLOYED)).find((q) => !toBed(q, now));
      if (!a) return;
      surveyLeft.delete(cell);
      a.task = { kind: 'drill', cell };
      a.nextAt = now + walkNet.time(a.cell, cell, hubs) + SURVEY_SECONDS;
      heap.update(a);
    }
  };

  // Initialize state, steward/jobs, and agents at t = 0.
  refresh();
  if (folk) {
    // Till they have been shared out, those who would have the work they were born for count as having it.
    buildStaffFromPlayer();
    const posts = layout.buildings.filter((b) => wantStaff.has(b.anchor)).map((b) => ({ kind: b.kind as WorkKind, want: wantStaff.get(b.anchor)! }));
    const jobs = withArmy(away.jobs, garrisons(layout, away.staff, doomed));
    const has = calledAt(folk, key, start, (n) => allJobCounts(n, jobs), posts, allJobCounts(1, jobs)[STEWARD] ? STEWARD_FINDS : null);
    called = new Set(folk.born.map((_, k) => folk.first + k).filter(has));
  }
  live(start);
  if (fell === null) {
    shareJobs(0);
    syncAgents(0);
    for (const a of agents) {
      if (labours(a.job) && !toBed(a, 0) && !assignTask(a, 0)) {
        a.nextAt = Infinity;
        heap.update(a);
      }
    }
  }

  let t = 0;
  let events = 0;
  // Kept until it comes: something else may happen right at midnight.
  let nextPlan = nextPlanAt(0);
  let lastProgressMs = typeof performance !== 'undefined' ? performance.now() : Date.now();

  while (fell === null && t < total && events < MAX_EVENTS) {
    if (dirty) {
      refresh();
      shareJobs(t);
      syncAgents(t);
      wake(t, WORKERS);
      wake(t, BUILDING, undefined, Math.max(4, sites.length * 2));
      if (loose.size && stores.length) wake(t, TRANSPORT, undefined, Math.min(loose.size * 2, 16));
    } else if (jobsDirty) {
      shareJobs(t);
      syncAgents(t);
    }

    if (surveyLeft.size) survey(t);

    // Dispatch any agents woken right at `t`.
    while (heap.peek() && heap.peek()!.nextAt <= t + 1e-6) {
      const a = heap.pop()!;
      if (a.task !== null) finishTask(a, t);
      if (dirty) {
        refresh();
        shareJobs(t);
        syncAgents(t);
        wake(t, WORKERS);
        wake(t, BUILDING, undefined, Math.max(4, sites.length * 2));
        if (loose.size && stores.length) wake(t, TRANSPORT, undefined, Math.min(loose.size * 2, 16));
      }
      if (a.alive && labours(a.job)) {
        if (!toBed(a, t) && !assignTask(a, t)) a.nextAt = Infinity;
      } else {
        a.nextAt = Infinity;
      }
      // Queued again meanwhile (see syncAgents) with nothing to do: off the queue, or it would hold up everyone behind it.
      if (!Number.isFinite(a.nextAt)) heap.update(a);
      events++;
      if (events >= MAX_EVENTS) break;
    }
    if (events >= MAX_EVENTS) break;

    const nextAgent = heap.peek()?.nextAt ?? Infinity;
    const nextLife = lifeNext(start + t) - start;
    const nextCrop = nextCropAt(t);
    const nextGrove = nextGroveAt(t);
    const nextPen = nextPenAt(t);
    const nextBoss = bossy.length || stewardWants ? bossNextAt : Infinity;
    if (lookAtOffices(t)) continue;
    const nextOffice = offices ? offices.nextAt() - start : Infinity;
    const nextEvent = Math.min(nextAgent, nextLife, nextCrop, nextGrove, nextPen, nextPlan, nextBoss, nextOffice);
    if (!Number.isFinite(nextEvent)) break;

    const nextT = Math.min(total, Math.max(t, nextEvent));
    const dt = nextT - t;
    if (dt > 0) {
      advanceGrowth(dt, nextT);
      t = nextT;
    }

    if (nextPlan <= t) {
      // A new day: what was not to be made any more is again.
      jobsDirty = true;
      wake(t, WORKERS);
      nextPlan = nextPlanAt(t);
    }

    if (folk && nextLife <= t + 1e-6) {
      live(start + t);
      if (fell !== null) break;
      if (jobsDirty) {
        shareJobs(t);
        syncAgents(t);
      }
    }

    if (nextBoss <= t) jobsDirty = true;

    if (away.onProgress && (events & 255) === 0) {
      const wall = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (wall - lastProgressMs >= 50) {
        lastProgressMs = wall;
        away.onProgress(total > 0 ? Math.min(1, t / total) : 1);
      }
    }

    // If we hit `total` and no remaining events are due right at `total`, we're done.
    if (t >= total - 1e-6 && nextAgent > total + 1e-6 && nextLife > total + 1e-6) break;
  }

  // Safely return any item still being carried mid-trip at the end of offline time so nothing is ever lost.
  for (const a of agents) releaseAgent(a, true);

  if (folk && changed.folk) prune(folk, key, start + Math.min(total, t));
  if (gather) for (const i of marked) while (gather[i] && doneHere(i)) markDone(i);

  const finalSeconds = fell !== null ? Math.max(0, Math.min(total, fell - start)) : Math.min(total, t);
  report.seconds = finalSeconds;
  const blocked = new Set<number>();
  for (const b of layout.buildings) {
    if (!isWorkplace(b.kind) || b.kind === 'district' || b.planned) continue;
    const need = stock.needFrom(b);
    if (!need?.size) continue;
    const outKind = b.kind === 'sawmill' ? LOG : b.kind === 'farm' ? WHEAT : WORKSHOP_OUTPUT[b.kind];
    const hasStoreSpace = stores.some((s) => need.has(stock.storeId[s]) && stock.room(s, outKind, 0) > 0);
    if (!hasStoreSpace && yardSpot(b, outKind) < 0) for (const id of need) blocked.add(id);
  }
  report.blockedStores = [...blocked].sort((x, y) => x - y);
  mendWounds(struck, (start + finalSeconds) * 1000);
  away.onProgress?.(1);

  if (asleep) zones.set(covered(zones, asleep));
  return {
    zones,
    ...(officesMoved ? { border: { seats: [...offices!.active.keys()], land } } : {}),
    felled,
    mined,
    items: stock.items,
    loot,
    crops,
    ways,
    gather,
    grove,
    dug: grove ? dug : null,
    herds: away.herds ? { pens: new Map([...pens].map(([anchor, { pen }]) => [anchor, pen])), caught, orders, wounds: struck.wounds } : null,
    made: away.plans ? made : null,
    folk,
    fell,
    changed,
    ...(storeysChanged ? { storeys } : {}),
    ...(ledOrders.length ? { orders: ledOrders } : {}),
    ...(deeds ? { deeds: { kept: new Map(deeds.kept), changes: deeds.takeChanges() ?? new Map() } } : {}),
    ...(ovensDone.length ? { ovens: ovensDone } : {}),
    ...(bedsDone.size ? { beds: bedsDone } : {}),
    ...(mineStates.size ? { mines: [...mineStates] } : {}),
    ...(surveyed.length ? { surveyed } : {}),
    ...(dealsMoved.size ? { deals: deals.filter((d) => dealsMoved.has(d.id)).map(({ id, p, t }) => ({ id, p, t })) } : {}),
    seconds: finalSeconds,
    away: total,
    report,
    agents: agents.map((a) => ({ id: a.id, job: a.job, cell: a.cell, post: a.post })),
  };
}
