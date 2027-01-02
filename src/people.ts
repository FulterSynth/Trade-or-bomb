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
  placeDoors,
  roomOf,
  spotIn,
  workSpot,
} from './buildings';
import { joyAt, type Soul } from './mood';
import { atCalling, bornFor, calledAt, type Calling, callingOf, heedJobs, heedPosts, STEWARD_FINDS } from './callings';
import { type Capture, captureGrief } from './capture';
import { asleepZones, awakeZones, type Border, covered, OFFICE_STAY, Offices, type Seats, seatsIn } from './districts';
import { CELL_DC, CELL_DR, CORE_CELLS, onLand, pastBorder } from './cells';
import { GRID_COLS, GRID_ROWS } from './config';
import { random } from './homes';
import type { Arms, Fighter } from './battle';
import { FIT, GENERAL_POST, MARCH_MOST } from './war';
import { type Alarm, bedsIn, bunked, commanded, garrisons, GUARD_NEAR, levy, type Muster, mustered, musterOf, restNow, RUN, type Watch, withArmy } from './army';
import { encodeLive, framesAt, type LiveFrame, type LivePerson, LIVE_HOLD, LIVE_STALE, playAt } from './live';
import {
  clearBed,
  copyCrops,
  type Crops,
  cutAt,
  decodeCrops,
  encodeCrops,
  fertility,
  GATHER_SEED,
  GROW_SECONDS,
  HARVEST_UNIT,
  isSeed,
  noCrops,
  plantBed,
  PLANTS,
  seedOf,
  yieldAt,
} from './crops';
import {
  type AnimalOrder,
  beastPace,
  beastSpeed,
  BUTCHER,
  BUTT,
  CAREFUL,
  carryOf,
  CATCH_AT,
  CHARGE,
  CHASE_MOST,
  CHASE_PACE,
  copyHerds,
  copyPen,
  decodeHerds,
  drivenOff,
  encodeHerds,
  evolve,
  fitPen,
  HANDS,
  headOf,
  helpersOf,
  type Herd,
  herdRange,
  type Herds,
  herdsIn,
  HUNT,
  hurtOf,
  isAbout,
  isPenned,
  isSame,
  isSpecies,
  isTooMany,
  isWildOrder,
  joinPen,
  landOf,
  layFeed,
  leftOf,
  LURE,
  LURE_AT,
  LURED_PACE,
  mendWounds,
  MUSKOX,
  noHerds,
  ORDER_LASTS,
  type Pen,
  type PenPlan,
  renumbered,
  restAt,
  roomOn,
  SCARED_AT,
  slaughter,
  SPECIES,
  storedSpot,
  STRIKE_FROM,
  strikeAt,
  takeWild,
  tireless,
  toCatch,
  toKill,
  TURNS_ON,
  farmOfPen,
  feedGoal,
  feedShort,
  lowFeed,
  type PastureParts,
  WORN,
  worstOf,
  type Wound as Struck,
  woundNow,
  eats,
  isMeatAnimal,
} from './animals';
import { roam, standingIn, yardOf } from './herd-way';
import { type Chain, chainsOf } from './chains';
import { waitsForThings, type Chores, choresOf, type Crew, crewOf, FAMINE, type FoodLacks, type Hired, type Idle, type Market, marketOf, type Resting, type Shop, type Trouble, troubleOf } from './market';
import { type City, cityOrders, comingTo } from './mayor';
import { type Estate, lacksOf, type Leaders, type Order, ordersOf } from './orders';
import { BUILD_ROADS, buildTask, CARRY_TRADE, carriedFirst, FIRST_PULL, type First, gathersFirst, shareHands } from './priorities';
import { BOSS_NAMED, DeedBook, type DeedTexts, postedOf } from './deeds';
import { allowed, copyTally, countMade, dayAt, decodeTally, encodeTally, madeBy, noTally, type Plan, planLeft, productsOf, type Tally } from './plans';
import { cellSpared, type SparedCells } from './spare';
import { isWood, COAL, WOOD, accepts, amountOn, decodeItems, DIGS, FISH, FOODS, POTATO, totalOf, encodeItems, isSapling, type Items, KNOWN_ITEMS, LOG, noItems, SAPLING, SEED, WHEAT, STACK, STONE, STORE_STACK, woodIndex, WOODS, WORKSHOP_INPUT, WORKSHOP_OUTPUT, WORKSHOP_RECIPES, madeOf, outputsOf, BREAD, BAKED_FISH, BAKED_MEAT, BAKED_POTATO, GRAIN, MEAT, STRAW } from './items';
import { copyGrove, cutTree, decodeGrove, DIG_SAPLING, encodeGrove, GROW_TREE, type Grove, logOf, MAX_CUT, noGrove, OLD_MAX_CUT, PLANT_TREE, saplingOf, saplingsLeft, stageOf } from './grove';
import {
  bear,
  censusOf,
  copyFolk,
  birthPace,
  couplesOf,
  deathOf,
  encodeFolk,
  encodeMeals,
  extinctAt,
  fedFloorOf,
  type Growth,
  growthOver,
  feedFrom,
  type Folk,
  founders,
  GROW_UP,
  housingOf,
  haveMeal,
  kill,
  HEALTH,
  healthAt,
  hungerAt,
  hungryAt,
  hurt,
  shownHealth,
  LIE,
  lifeOf,
  moveWounded,
  strike,
  nextHunger,
  type Meals,
  type Wound,
  newSettlers,
  nextId,
  palenessAt,
  parentsOf,
  prune,
  housedAt,
  type JoyOf,
  reckonBirths,
  roomForChild,
  sizeAt,
  FULL,
} from './folk';
import { DAY, hourAt, sleepier, sleepinessAt, sleepLeft, upUntil, workLeft, WORN_OUT } from './daytime';
import { jeepAt, type JeepPlan, type JeepView, planJeep, seatAt } from './jeep';
import { type Away, type CaughtUp, catchUp, MAX_AWAY, type OfflineAgent, type OfflineReport } from './offline';
import type { WorkerAway } from './offline.worker';
import {
  cellAt,
  cellIndex,
  cellOfPoint,
  COST_OUT,
  COST_OUT_WOOD,
  COST_PLAN,
  COST_ROAD,
  COST_SLOPE,
  COST_WOOD,
  curve,
  type Door,
  type Ground,
  groundOf,
  middle,
  type Point,
  route,
  type Side,
  smooth,
  spread,
  type Space,
  underHall,
} from './routes';
import { type Looks, materialOfItem } from './looks';
import { addPart, FORGE_ORDER, FORGED, FORGED_MOST, LAY, needsFire, partOf, partsIn } from './smithy';
import { addFuel, burnsFor, fuelIn, isFuel, STOKE, STOKE_BELOW } from './fuel';
import { BAKERS_AN_OVEN, bakerSpot, bakingOvens, bedSpot, besideSpot, fittingIn, floorsIn, needsOven, type Oven, ovensIn, wayInside } from './ovens';
import { besideFeeder, feedersOf, gatePoint, middleOf, type Pasture, pasturesOf, wayAcross } from './pasture';
import { bedCount, bedsIn as homeBeds } from './beds';
import { type CellChange, isDoomed, keyOfSite, planSites, siteChanges, type SiteKind, type SitePlan, woodOfLogs } from './sites';
import { gatherKindOf, type GatherGrid, REACH_CELLS, reachAt, reachIndex, reachMiddle, reachOf, reachWay, SALVAGE, SAPLINGS_MARK, UNBUILD } from './gather';
import { giftOf } from './stall';
import { crewOpen, goodsFor, type Offer, owed, owing, type TownDeal } from './trade';
import { copyLoot, type Loot, lootKinds, lootOn, PICK_UP, takeLoot } from './salvage';
import { doorCells, SITE_GROUND, SITE_THINGS, Stock, STORE_GROUND, THING_RADIUS } from './stock';
import { NO_STORES, type StoreData, storeIds } from './stores';
import { wrapDx } from './territory';
import { rocksLeft, stoneOf } from './rocks';
import { digNext, DRAINED, FLOODED, kindsUnder, PUMP_SECONDS, SURVEY_SECONDS, underMine, wetShare } from './underground';
import { CLEARING, standing, treeKindOf, wildLeft, wildPotato, wildSeeds, wildWheat, woodOfTree, wrapCol } from './trees';
import {
  anyWay,
  CHUNK_CELLS,
  chunkId,
  CORNER_CELLS,
  encodeChunk,
  foreignAt,
  inChunk,
  isWayPlan,
  isWayRoad,
  isWayWork,
  WAY_CELLS,
  WAY_R,
  regionsOf,
  WAY_DOOMED,
  WAY_ROAD,
  WAY_SIDE,
  zoneOf,
  wayAt,
  wayCells,
  type WayChunks,
  wayClear,
  wayLoad,
  MAX_LEFT,
  wayIndex,
  wayOf,
  wayLeft,
} from './ways';
import {
  allJobCounts,
  ARMY,
  BASE_PEOPLE,
  CATCH_FISH,
  DIG_MINE,
  CATCH_WILD,
  CARVE,
  BUILD_ROAD,
  UNBUILD_ROAD,
  BUILDING,
  CHOP_TREE,
  crowdSize,
  BAKE_BREAD,
  craftSeconds,
  THRESH,
  hashString,
  type Job,
  MINE_STONE,
  PACE,
  population,
  SOW_FIELD,
  BOSS,
  COMMANDER,
  GENERAL,
  type JobCounts,
  STEWARD,
  EATING,
  RIDE_FROM,
  SADDLE,
  SADDLING,
  TRANSPORT,
  UNEMPLOYED,
  WORKERS,
} from './work';
import {
  type Building,
  farmOf,
  isField,
  isWorkplace,
  isPasture,
  isWorkshop,
  MAX_SLOTS,
  type WorkKind,
  type Workshop,
  FIELD_SOWN,
  ROAD,
  FIELD_TO_SOW,
  keepsTrees,
  openGround,
  toClear,
  type Layout,
  layoutOf,
  sawReach,
  treeMask,
  ZONE_CELLS,
  type ZoneGrid,
  FEEDER,
  PASTURE,
} from './zones';

export {
  allJobCounts,
  ARMY,
  BASE_PEOPLE,
  BUILD_CELL,
  BUILD_ROAD,
  BUILDING,
  CHOP_TREE,
  crowdSize,
  hashString,
  type Job,
  type JobCounts,
  jobCounts,
  type Jobs,
  MAX_PEOPLE,
  MINE_STONE,
  population,
  setCrowd,
  SOW_FIELD,
  STEWARD,
  stewardCount,
  TILL_FIELD,
  TRANSPORT,
  UNEMPLOYED,
  WORKERS,
} from './work';
export type { CellChange } from './sites';

// People: the population of a country, each one walking about on their own.
// The four founders arrive in a jeep with no job. The player gives jobs in the
// town hall window, and people take a new job on in the town hall itself:
// they walk in and come out as builders, carriers or workers. Builders fell
// the trees and carry off whatever lies where something is to stand, then
// build planned farms and sawmills, homes on residential plots for whoever
// has no home yet, and planned road, a cell at a time (past the border too);
// carriers take what lies about to the warehouses;
// workers work in shops (or in the town hall), or in the slots of a farm
// (tilling its fields, sowing those marked to sow) or a sawmill (felling the
// trees around it and laying the logs down by it). Everything is carried one
// thing at a time and goes down on the ground, up to nine on a cell (of
// several kinds together only on a warehouse's ground, see Stock): a
// workplace keeps nothing inside, and with no room left by it its work waits
// for the carriers. The unemployed stroll about. They cross open land and
// woods wherever they like, but
// take roads when they have somewhere to be, go round whatever lies on the
// ground, and go inside buildings, where they are hidden under the roof. They
// see each other coming: they keep to the right of someone coming the other
// way, go round whoever stands in their way or walks slower, let those
// coming from their right go first, and wait for whoever is coming out of a
// door before they go in. At night, by their country's own time (see
// daytime.ts), they leave their work as far along as it is, put down what they
// carry and sleep in their homes till morning; soldiers take turns at it (see
// army.ts).
//
// Every player's browser runs its own copy, so people only look the same
// for everyone in broad strokes; what lasts (a finished building, a laid
// road, a felled tree, things moved about) is stored by the owner's browser
// and reaches everyone through the database. While the owner is away their
// browser catches up on the work when they come back (see offline.ts).

/** From this number on, the places in a building are the beds of barracks (see bedSpot in ovens.ts). */
const BED_SPOT = 1000;
/** The town hall, as somebody's home or a building to be inside. */
export const HALL = -1;
/** Not inside any building. */
const NOWHERE = -2;
/** What people do standing at their work (they move about a little while at it). */
const WORKING = new Set(['build', 'tend', 'chop', 'mine', 'harvest', 'gather', 'salvage', 'steal', 'trade', 'plant', 'setTree', 'dig', 'catch', 'fellWay', 'buildWay', 'drill', 'pump']);
/** Work left for the night as far along as it is: whoever comes back to it carries on. */
const LEFT_AT_NIGHT = new Set(['build', 'chop', 'mine', 'fellWay', 'buildWay', 'tend', 'drill', 'pump']);
/** How big people are, in cells: the same out of doors, indoors and in the jeep. */
export const PERSON_RADIUS = 0.115;
/** Seconds a thief waits at the robbed cell with nothing set out there before they give it a rest. */
const THIEF_WAITS = 60;
/** How close two people come before they step out of each other's way. */
const PERSONAL_SPACE = 2 * PERSON_RADIUS + 0.03;
/** How far apart people mean to pass each other, and how far ahead (seconds) they look for whoever they would run into. */
const PASSING = PERSONAL_SPACE + 0.05;
const LOOK_AHEAD = 1.6;
/** How far off (squared, cells) people look out for others at all. */
const SEE2 = 2.6;
/** How far out of doors people step off the line they walk to get by (cells either side), and how fast they step aside (cells a second). */
const SIDE_ROOM = 0.36;
const SIDE_PACE = 0.9;
/** Seconds of being held up before someone goes on anyway, so nobody waits for ever. */
const PATIENCE = 2.5;
/** How far indoors people can step aside at most (less near a wall, none in a doorway). */
const INDOOR_ROOM = 0.2;
/** How far before a door whoever goes in waits while someone comes out of it, and for how long at most (seconds). */
const DOOR_WAIT = 0.6;
/** From how far before a door (cells) whoever goes in comes back onto their way after they were pushed off it. */
const DOOR_NEAR = 1;
const DOOR_PATIENCE = 10;
/** Walking pace in cells a second: on a road (12% faster), among trees (10% slower), and indoors. */
const ROAD_PACE = 1.12 * PACE;
const WOOD_PACE = 0.9 * PACE;
const INDOOR_PACE = 0.6 * PACE;
/** How often (seconds) demand and supply are reckoned again, and the bosses look round (see market.ts). */
const MARKET_EVERY = 5;
/** How often (seconds) the bosses may have ovens and beds marked: what was marked last is stored by then. */
const ORDER_EVERY = 30;
/** Ways planned per country per step, so a busy moment is spread over a few frames. */
const PLANS_PER_STEP = 5;
/** A finished building site (a felled tree, trodden road) waits this long for the database to say so before it counts as not done after all: real time, since it is the database that is waited for. */
const CONFIRM_MS = 30_000;
/** Seconds a cell that could not be reached is left alone. */
const SKIP_SECONDS = 20;
/** Cells past the border are left alone under this plus their index of the bigger square round the hall. */
const SKIP_WAY = 100_000;
/** And one's pastures (by their keys, see penKey), from this on. */
const SKIP_PEN = 200_000;
/** People are sorted into squares this many cells wide, to find who is near someone without looking at everyone. */
const BUCKET = 1.7;
const MARGIN = WAY_R + 3;
const BUCKETS = Math.ceil((2 * MARGIN + 1) / BUCKET);
/** Finer squares for people bumping into each other, who only ever touch someone this close. */
const FINE = 0.5;
const FINES = Math.ceil((2 * MARGIN + 1) / FINE);
/** What those near someone see of them this step: that they are there at all (not fading in), indoors, on the move, coming in through a doorway. */
const SEEN = 1;
const INDOORS = 2;
const MOVING = 4;
const COMING_IN = 8;
/**
 * The owner's browser: its people live through time away (the page closed,
 * the tab hidden) of up to this many seconds step by step, just as if the
 * page had stayed open; of a longer time away only the last this many, the
 * rest reckoned in broad strokes before (see offline.ts). They go in steps of
 * this many seconds (what they stored is taken up between them, as between
 * two frames), and take at most this many milliseconds: whatever there was
 * no time for is reckoned in broad strokes too.
 */
const LIVE_AWAY = 600;
const LIVE_TAIL = 120;
const LIVE_CHUNK = 0.5;
const LIVE_AWAY_MS = 250;
/** Gaps between two steps (seconds) longer than this are lived through as time away; shorter ones are stepped through at once. */
const GAP_SECONDS = 2;
/** How long (milliseconds) at most someone else's country's people take to get going when first seen (see warmUp). */
const WARM_MS = 120;
/** How long (seconds) someone else's country waits for whoever runs it before this browser has its people carry on by themselves. */
const ALONE_AFTER = 25;
/** People drawn from somewhere else than before (another browser runs their country now) walk over to where they are: at this pace at least (cells a second), if it is no further than this (cells). */
const GLIDE_PACE = 1.5;
const GLIDE_MOST = 6;
/** The owner's browser stores things moved about at most this often, and the time worked up to this often (seconds). */
const ITEMS_EVERY = 2;
const CLOCK_EVERY = 30;
/** A player is away once their country has not been worked on for this long (seconds): their browser stores the time every CLOCK_EVERY while they play. */
const AWAY_AFTER = 5 * 60;
/** Seconds before the owner's browser looks again for bread for those who went hungry. */
const FEED_AGAIN = 5;
/** Seconds before they get hungry people set off to eat, so that most are there in time. */
const EAT_AHEAD = 60;
/** After how many seconds someone who found no way to any food looks again. */
const EAT_SKIP = 30;
/** Seconds the meals eaten are gathered for before they are stored. */
const MEALS_EVERY = 2;
/** What people ride to: whatever they do out of doors. */
const RIDDEN = new Set<Then['kind']>(['pickup', 'drop', 'build', 'chop', 'mine', 'harvest', 'gather', 'salvage', 'plant', 'setTree', 'dig', 'fellWay', 'buildWay', 'drill', 'eat']);
/** Seconds between two looks at which of the wounded live in homes. */
const NURSE_EVERY = 60;
/** How many kinds of food there are to eat among a country's things. */
/** Whether cell `i` is cell `j` or one next to it, corners too: as far as people reach. */
const besideCell = (i: number, j: number) => i >= 0 && j >= 0 && Math.abs(CELL_DC[i] - CELL_DC[j]) <= 1 && Math.abs(CELL_DR[i] - CELL_DR[j]) <= 1;

const kindsIn = (items: Items | null | undefined) => (items ? FOODS.filter((kind) => totalOf(items, kind) > 0).length : 0);
/** Food (loaves of bread and fish) among the things stored. */
const breadIn = (items: Items | null | undefined) => (items ? FOODS.reduce((n, kind) => n + totalOf(items, kind), 0) : 0);
/** Seconds between reports of how the wheat grows (only when something changed). */
const CROPS_EVERY = 3;
/** Seconds between two looks at the pens: their animals eat, grow and have young in steps of this many. */
const PENS_EVERY = 1;
/** As much grain, and as much straw, as threshers make ahead of its use: two warehouse cells of each. */
export const THRESHED_MOST = 2 * STORE_STACK;
/** Seconds after which the pens are stored although nothing but growing went on there. */
const PENS_STORED = 60;
/** How far (cells) a carrier with an animal goes round for more of what they carry before they bring it home. */
const MORE_WITHIN = 7;
/** How much later than the page's own record the database may say the country was last worked on, and the page still carry on from its record. */
const RESUME_SLACK_MS = 10_000;

/** A person to draw: where (cells, relative to the hall's centre cell's corner), their job, what they do. */
export interface Walker {
  x: number;
  y: number;
  job: Job | typeof BOSS | typeof COMMANDER | typeof GENERAL;
  /** What they carry (a kind of thing, 0 nothing). */
  load: number;
  /** Building, working a field or felling a tree. */
  work: boolean;
  /** Fades in when they first appear. */
  alpha: number;
  /** How far inside a building (0 out of doors, 1 well in): under its roof they are hidden. */
  inside: number;
  /** How high they are in their step (0–1), while they walk. */
  bob: number;
  /** How big they are drawn (a child is smaller, see sizeAt), and how white with age (0–1, see palenessAt). */
  size: number;
  pale: number;
  /** How hungry (0 full, up to 1 as they starve, see hungerAt): their ring is drawn broken, the more the hungrier. */
  hunger: number;
  /** How sleepy (0 rested, 1 time to sleep, see daytime.ts), and whether they are asleep in bed. */
  sleepy: number;
  asleep: boolean;
  /** Their number (see folk.ts), and how many hit points they have (0 to HEALTH, see healthAt): those not whole have a bar over them. */
  id: number;
  health: number;
  /** The animal going with a carrier (its kind, see animals.ts; 0 none) and how many more things of `load` it has on it; a wild one a herder leads home. */
  beast: number;
  more: number;
  lead: number;
  /** The pen that animal is of (its key, see penKey). */
  pen?: number;
  /** The wild one a herder is after, running from them (or at them). */
  prey?: Prey | null;
  /** The one of a pasture they slaughter, or go to slaughter. */
  victim?: Victim | null;
}

/** A wild animal somebody is catching: where it is (cells, as a walker) and which way it goes (radians), its kind, and its herd's square of the map (one fewer is in the herd meanwhile). */
export interface Prey {
  x: number;
  y: number;
  turn: number;
  species: number;
  sx: number;
  sy: number;
  /** Which of its herd it is; left out where a page from before there were orders (see animals.ts) shows it: the last. */
  k?: number;
  /** Hit points it has left while it is being killed; left out: whole. */
  health?: number;
}

/** An animal of a pasture somebody slaughters: the pasture (its key), where it stands for that (cells, as a walker), and the hit points it has left once it was struck. */
export interface Victim {
  pen: number;
  x: number;
  y: number;
  health?: number;
}

/** A herder's chase: the animal, how many seconds of breath it has left, whether it is to turn on them, since when it goes on, and till when it is held (one to be killed: till the next blow). */
interface Chase extends Prey {
  k: number;
  g: number;
  /** It comes for the food they hold out to it, instead of running. */
  lured: boolean;
  wind: number;
  angry: boolean;
  since: number;
  held: number;
}

/** Where one stands to kill the animal at a place on a cell of pasture: beside it, on the same cell. */
const besideOne = (cell: { dc: number; dr: number }, at: { x: number; y: number }): Point => [at.x < cell.dc + 0.5 ? at.x + 0.42 : at.x - 0.42, at.y];

/** A home being built, or waiting for builders: where, how big, how far along. */
export interface HomeSite {
  anchor: number;
  w: number;
  h: number;
  progress: number;
}

/** A working building's slots: its north-west cell and size, the workers there now and those wanted, and whether its work waits for room to put things down. */
export interface Post {
  anchor: number;
  kind: WorkKind;
  w: number;
  h: number;
  workers: number;
  want: number;
  stalled: boolean;
  /** An office of the border nobody runs (see districts.ts). */
  headless?: boolean;
  /** Whether a mill is actively grinding or a bakery is actively baking right now. */
  working?: boolean;
  /** A bakery's ovens (or a mill's millstones, or a farm's threshers) somebody works at right now, by their cell in it (see ovens.ts). */
  baking?: number[];
  /** Whether one of them is its boss (see market.ts), and how many of those wanted they took on; and what is wrong there. */
  boss?: boolean;
  hired?: number;
  trouble?: Trouble | null;
  /** Whether a mine is under water, and how far it is pumped dry (0–1; see underground.ts). */
  flooded?: boolean;
  pumped?: number;
  /** What each of a farm's pastures holds (see animals.ts; by its key, see penKey), and how many of its animals are out with carriers; none for one its player picked no kind for. */
  pens?: (Pen & { key: number; out: number; /** Single ones struck: the hit points each lacks besides, and by which place it is known. */ wounds: { x: number; y: number; hurt: number }[] })[];
}

/** A country as it should be drawn at a moment. */
export interface TownView {
  /** Everyone, out of doors and in. */
  walkers: Walker[];
  /** Work under way: a field or a cell of road being laid by its cell, a farm or sawmill by its north-west cell → share done (0–1). */
  progress: Map<number, number>;
  /** Homes the builders will put up, and how far along they are. */
  homeSites: HomeSite[];
  /** The jeep of the founding, while it is in the country. */
  jeep: JeepView | null;
  /** Which side of the town hall its door is on. */
  door: Side;
  /** What lies on each cell. */
  items: Items;
  /** The working buildings and their workers. */
  posts: Post[];
  /** What grows on the fields: per cell how far (0–1), and how many things are left to cut once ripe. */
  crops: Crops;
  /** Where each thing lies and which way, by cell * STACK + its place on the cell (see Stock). */
  things: { px: Float32Array; py: Float32Array; pa: Float32Array; ground: Uint8Array };
  /** How far each cell of road past the border is laid, by cell of the map (row * GRID_COLS + col). */
  wayProgress: Map<number, number>;
  /** Trees being felled, by cell of the map (row * GRID_COLS + col). */
  felling: Map<number, Felling>;
  /** Boulders being mined, by cell of the map. */
  mining: Map<number, Mining>;
  /** The dead lying where they fell (cells, as `walkers`). */
  dead: Point[];
  /** The homes somebody lives in, by north-west cell: a light burns there in the evening. */
  lived: Set<number>;
}

/** A tree being felled: how far along (0–1), and how many trees stand on its cell (it is the last of them, see treesOn). */
export interface Felling {
  share: number;
  trees: number;
}

/** A boulder being mined: how far along (0–1), and how many boulders lie on its cell (it is the last of them, see rocksOn). */
export interface Mining {
  share: number;
  rocks: number;
}

/** What a herder does on a pasture: lays straw or a sheaf in a feeder, slaughters one, takes a piece of meat to carry out, or lets in the wild one they lead. */
type PenAct = 'feed' | 'kill' | 'meat' | 'lead';

type Then =
  | { kind: 'enter'; building: number; stay: number; use?: number; make?: number; act?: PenAct; pen?: number; stoke?: true; lay?: true }
  | { kind: 'stay'; building: number; stay: number; use?: number; make?: number; act?: PenAct; pen?: number; stoke?: true; lay?: true }
  | { kind: 'out' }
  | { kind: 'in'; building: number; at: Point; next: Then }
  | { kind: 'build'; site: string }
  | { kind: 'idle'; stay: number }
  | { kind: 'tend'; stay: number }
  | { kind: 'pickup'; cell: number }
  | { kind: 'drop'; cell: number }
  | { kind: 'chop'; cell: number }
  | { kind: 'mine'; cell: number }
  | { kind: 'harvest'; cell: number }
  | { kind: 'gather'; cell: number }
  | { kind: 'salvage'; cell: number }
  | { kind: 'steal'; cell: number }
  | { kind: 'trade' }
  | { kind: 'plant'; cell: number }
  | { kind: 'setTree'; cell: number }
  | { kind: 'dig'; cell: number }
  | { kind: 'catch'; cell: number }
  | { kind: 'eat'; cell: number }
  | { kind: 'mount'; pen: number }
  | { kind: 'stable' }
  | { kind: 'fellWay'; cell: number }
  | { kind: 'buildWay'; cell: number }
  | { kind: 'drill'; cell: number }
  | { kind: 'pump'; building: number };

interface Walk {
  kind: 'walk';
  path: Point[];
  /** Per point of `path`: how far it is from there to the end. */
  tail: Float32Array;
  /** The next point of `path` to head for. */
  at: number;
  /** The ground the path was planned on; when it changes, the rest of the way is planned again. */
  version: number;
  /** Cell walked to, of the bigger square round the hall (see ways.ts; -1: a fixed way, not planned again). */
  goal: number;
  end: Point;
  then: Then;
  /** To a pen first, for an animal to ride on from there: to `goal` and `end`, or up to `cell` (see ride). */
  saddle?: { pen: number; cell: number; goal: number; end: Point };
  /** They stand till then (clock), while the animal comes up to them. */
  wait?: number;
}

type Doing =
  | Walk
  | { kind: 'inside'; building: number; until: number }
  | { kind: 'idle'; until: number }
  | { kind: 'tend'; until: number }
  | { kind: 'chop'; cell: number }
  | { kind: 'mine'; cell: number }
  | { kind: 'harvest'; cell: number; until: number }
  | { kind: 'gather'; cell: number; until: number }
  | { kind: 'salvage'; cell: number; until: number }
  | { kind: 'steal'; cell: number; until: number }
  | { kind: 'trade'; until: number }
  | { kind: 'plant'; cell: number; until: number }
  | { kind: 'setTree'; cell: number; until: number }
  | { kind: 'dig'; cell: number; until: number }
  | { kind: 'catch'; cell: number; until: number }
  | { kind: 'fellWay'; cell: number }
  | { kind: 'buildWay'; cell: number }
  | { kind: 'drill'; cell: number }
  | { kind: 'pump'; building: number }
  | { kind: 'build'; site: string };

interface Person {
  id: number;
  /** What they were born to do (see callings.ts). */
  calling: Calling;
  /** The job they do, the job they are given (taken on in the town hall), and the one they last set off to take on. */
  job: Job;
  want: Job;
  seen: Job;
  /** A home, or for a soldier barracks with a bunk for them (its north-west cell), or HALL. */
  home: number;
  /** The farm or sawmill (its north-west cell) whose slot a worker fills, or -1. */
  farm: number;
  x: number;
  y: number;
  /**
   * Way they face; how far they keep to the side of the line they walk
   * (right of it positive), to pass others; and that step drawn.
   */
  dx: number;
  dy: number;
  side: number;
  ox: number;
  oy: number;
  /** Seconds they have been held up by others. */
  held: number;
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
  /** The oven of that bakery they bake at, or the millstones they grind with (its cell in it, see ovens.ts), or -1. */
  oven: number;
  /**
   * What they carry (a kind of thing, 0 nothing), and the cells held for
   * them to take it from and to put it down on (-1: none), with the kind
   * of thing held on each (a cell can hold things of several kinds).
   */
  load: number;
  from: number;
  to: number;
  fetch: number;
  toKind: number;
  /** The cell a carrier picked up what they carry from (-1: none known): a thing from the yard of a working building tied to a warehouse goes only there. */
  src: number;
  /**
   * A carrier's animal (its kind, see animals.ts; 0 none), how many more
   * things of `load` go with them on it, and a wild one a herder leads home;
   * the pen (its key, see penKey) it is from or is led to.
   */
  beast: number;
  more: number;
  lead: number;
  pen: number;
  /** What a farm's worker carries (or fetches) a sheaf, straw or grain for: the thresher, the animals or the beds; '' for none of these. 'part': what a smith lays ready in the smithy (see smithy.ts). 'pay': a carrier's payment for a deal. */
  aim: '' | 'thresh' | 'stoke' | 'part' | 'feed' | 'sow' | 'lure' | 'pay';
  /** The deal with another country a carrier is off for (see trade.ts), '' for none. */
  deal: string;
  /** The deal they are one of those sent for (see crewWork), '' for none: kept between their trips there. */
  sentFor: string;
  /** What the player wants done with an animal that they are seeing to (see animals.ts). */
  order: AnimalOrder | null;
  /** The wild animal they are after. */
  chase: Chase | null;
  /** The one of a pasture they slaughter, and when they strike next (Infinity: they are not there yet). */
  victim: (Victim & { next: number }) | null;
  /** The hit points the one they lead lacks. */
  leadHurt: number;
  /** The marked cell they last gathered from: they see it done before they start on another. */
  patch: number;
  /** Trips since they last rested (carriers), and whether they come from work (workers). */
  loops: number;
  worked: boolean;
  alpha: number;
  /** When they were born (server seconds; -Infinity while nobody's births are kept, see folk.ts) and how long they live (seconds). */
  born: number;
  life: number;
  /** Until when they are full (server seconds; Infinity where nobody needs food), and when they die (of old age or hunger). */
  fed: number;
  death: number;
  /** Not whole when they last ate: how they heal (see folk.ts). */
  wound?: Wound;
  /** How sleepy they are (see daytime.ts). */
  sleepy: number;
  /** Their place in the list of people this step. */
  k: number;
}

/** A piece of work on the ground as it goes. */
interface Site extends SitePlan {
  /** Share done once the ground is clear. */
  progress: number;
  /** Who works on it. */
  by: number[];
  /** When it was finished here (server milliseconds; 0: not yet), and until when nobody takes it on (it could not be reached). */
  doneAt: number;
  skipUntil: number;
}

/** What a Town needs to know about its country. */
export interface TownData {
  zones: ZoneGrid | null;
  jobs: Partial<import('./work').Jobs> | null;
  /** When the country was founded (server milliseconds), if known. */
  founded: number | null;
  /** Trees felled on each cell of the hall's square, if any were. */
  felled?: Uint8Array | null;
  /** Boulders mined on each cell of the hall's reach (see gather.ts), if any were; left out where the server keeps none (nobody mines then). */
  mined?: Uint8Array | null;
  /** Whether the server keeps logs of every wood and homes built of them: without it every tree gives an oak log and homes are of no wood. */
  woods?: boolean;
  /** Whether the server keeps a warehouse's cells with things of several kinds together: without it each cell holds one kind. */
  mixed?: boolean;
  /** What its buildings and homes are (to be) built of (see looks.ts), if the server keeps it. */
  looks?: Looks | null;
  /** What the foresters planted round the hall (see grove.ts): undefined where the server keeps none (nothing is planted then), null when nothing is. */
  grove?: Grove | null;
  /** Saplings dug from the wild trees on each cell of the hall's reach: undefined where the server keeps none (none are dug then), null when none were. */
  dug?: Uint8Array | null;
  /** Whether the server keeps three saplings a tree (up to 12 a cell, the rules have features/saplings): without it no more than 4 a cell are taken. */
  saplings?: boolean;
  /** Workers wanted in each working building's slots, by its north-west cell. */
  staff?: Map<number, number> | null;
  /** Who was born when (see folk.ts): undefined where the server keeps none (nobody is born or dies then), null when none is kept yet. */
  folk?: Folk | null;
  /** Until when people are full (see folk.ts): undefined where the server keeps no meals (nobody needs food then), null when none is kept yet. */
  meals?: Meals | null;
  /** What lies on each cell (undefined: not known yet; null: nothing anywhere). */
  items?: Items | null;
  /** Changes when the owner's browser has to take up the stored things again (after catching up on time away). */
  itemsEpoch?: number;
  /** When the owner's browser last stored the country's work (server milliseconds; null: never; undefined: not known yet). */
  clock?: number | null;
  /** False until everything stored about the country has loaded: until then nobody touches things or trees. */
  ready?: boolean;
  /** What grows on the fields (undefined: not known yet; null: nothing). */
  crops?: Crops | null;
  /** Which warehouse each cell of warehouse ground belongs to, and the cells each keeps for kinds of things. */
  stores?: StoreData | null;
  /** The country's animals (see animals.ts): what its player chose for each pen, and what the pens hold as stored; undefined where the server keeps none (nobody herds then). */
  herds?: { plans: ReadonlyMap<number, PenPlan>; /** Which pasture of its farm a cell is of. */ parts?: PastureParts; state: Herds | null } | null;
  /** How much its working buildings are to make at most, and what they made as stored (see plans.ts); undefined where the server keeps none (nothing is counted then). */
  plans?: { plans: ReadonlyMap<number, Plan>; made: Tally | null; /** What the people of each job do first (see priorities.ts). */ first?: First; /** Where the player took something off the map lately (see spare.ts). */ spared?: SparedCells; /** What its leaders did, as stored (see deeds.ts). */ deeds?: DeedTexts } | null;
  /** Whether its bosses and steward may have ovens and beds marked (see orders.ts): once the server keeps all that takes. */
  orders?: boolean;
  /** What its steward may have marked in the city itself, by what the server keeps (see mayor.ts); left out: nothing. */
  city?: City['can'] | null;
  /** What the player marked to gather on each cell (see gather.ts), if anything. */
  gather?: GatherGrid | null;
  /** Things lying in the ruins of the player's countries that died out, where the hall's people reach them (see salvage.ts), if any. */
  loot?: Loot | null;
  /** Road past the border (see ways.ts), if any. */
  ways?: WayChunks | null;
  /**
   * The player's raid on another country (see raids.ts), if any: the cell of
   * the hall's reach its people go to steal from (across that country's land
   * too), and how many things the robbed country has set out there for them.
   */
  raid?: { cell: number; waiting: number } | null;
  /** Who robs this country now, the longest at it first (see army.ts). Kept the same array while nothing about it changes. */
  alarms?: readonly Alarm[] | null;
  /** When the earliest of the wars the country is in was declared (server milliseconds); null or left out: it is in none. */
  war?: number | null;
  /** Who of the country is off with an army or fights for the hall now (see outOf in war.ts), and where these were seen last; null or left out for nobody. */
  out?: ReadonlyMap<number, { x: number; y: number } | null> | null;
  /** The warehouses kept for trade and what each offers (see trade.ts), by their number. Kept the same object while nothing about them changes. */
  trade?: ReadonlyMap<number, readonly Offer[]> | null;
  /** What was agreed with other countries that the country's carriers are to pay for and fetch. Kept the same array while nothing about it changes. */
  deals?: readonly TownDeal[] | null;
  /** Whether the server keeps ruins (see ruins.ts): a country left with nobody falls then, instead of getting four settlers. */
  ruins?: boolean;
  /** How the city was taken in war, while its people are unhappy about it (see captureGrief in capture.ts); null or left out: it is under its own. */
  capture?: Capture | null;
  /** Whether people sleep at night (see daytime.ts). */
  nights?: boolean;
  /** What the owner's browser showed lately (see live.ts), oldest first: someone else's country is drawn from it while it keeps coming. */
  live?: readonly LiveFrame[] | null;
  /** Someone else's country, which another browser runs or this one is about to: its people are not made up here meanwhile. */
  awaited?: boolean;
  /** The middle cells of other countries' town halls near enough for their land to matter: nobody walks or lays road there. Kept the same object while they stay the same. */
  others?: readonly { col: number; row: number; land?: Uint8Array | null }[] | null;
  /** Which cells of the territory are the country's, where an older neighbour has part of it (see territory.ts landMask); null or left out for all. */
  land?: Uint8Array | null;
  /** What it takes to work out the land its offices of the border give (see districts.ts), and since when those at work give it (server milliseconds); left out where the server keeps none: none work then. */
  border?: Border | null;
  seats?: Seats;
  /** Other countries' built road its people may walk along as their own (roads of different countries join up, see ways.ts): cells of the map, [col, row]. Kept the same array while it stays the same. */
  roads?: readonly (readonly [number, number])[] | null;
}

/** What the owner's browser does with the work of its people besides finished sites and felled trees. */
export interface TownHooks {
  /** Things were moved about: what lies where now. */
  onItems?: (items: Items) => void;
  /** The work is done up to now (stored as the time the country was last worked on). */
  onClock?: () => void;
  /** Time away was caught up on: all it changed, to store in one go. */
  onCatchUp?: (after: CaughtUp) => void;
  /** What the page kept of the people and their work when it last closed, if anything. */
  saved?: () => TownState | null;
  /** What was shown last of the country, by whichever browser ran it (see live.ts). */
  lastLive?: () => LiveFrame | null;
  /** How the wheat grows changed: what grows where now, in the database's form. */
  onCrops?: (crops: string) => void;
  /** What the foresters planted, in the database's form. */
  onGrove?: (grove: string) => void;
  /** What the pens hold, and which wild animals were caught, in the database's form (see animals.ts). */
  onHerds?: (herds: string) => void;
  /** What the working buildings made, in the database's form (see plans.ts). */
  onMade?: (made: string) => void;
  /** Something its leaders did was written down (see deeds.ts): what is kept now, by the place it is kept under (null: nothing any more). */
  onDeeds?: (changes: ReadonlyMap<number, string | null>) => void;
  /** Somebody began to run an office of the border, or nobody does any more (see districts.ts): those at work now, and when that was (server seconds). Called before `onCatchUp` when it was while nobody watched. */
  onSeats?: (active: ReadonlySet<number>, at: number) => void;
  /** Children were born (or the founders came), in the database's form (see folk.ts): stored at once. */
  onFolk?: (folk: string) => void;
  /** People ate: until when everyone is full, in the database's form (see encodeMeals): stored at once. */
  onMeals?: (meals: string) => void;
  /** Nobody is left: the country fell when its last person died, at `at` (server seconds; see ruins.ts). Told once, unless the time away caught up on tells it (see CaughtUp.fell). */
  onFell?: (at: number) => void;
  /** Takes up what the database has now (what was just stored included), as between two frames: while time away is lived through. */
  refresh?: () => void;
  /** Time away was lived through (seconds), with an optional chronicle report, to tell the player. */
  onAway?: (seconds: number, report?: OfflineReport) => void;
  /** Runs a long offline catch-up asynchronously (e.g. in a Web Worker) without blocking the UI. */
  catchUpAsync?: (away: WorkerAway, seconds: number, onProgress: (share: number) => void) => Promise<CaughtUp>;
  /** Road past the border changed (a tree on it felled, a cell of it trodden): one chunk of it (see ways.ts) now, in the database's form (null: none left there). */
  onWays?: (chunk: number, text: string | null) => void;
  /** Marks to gather changed: a cell marked was done (its trees felled, its wild wheat gathered), so its mark went or moved on to its wild wheat. */
  onGather?: (marks: GatherGrid) => void;
  /** Something was picked up in the ruins of one of the player's countries that died out (see salvage.ts): what lies there now, by the ruin's hall key. */
  onLoot?: (ruinKey: string, items: Items) => void;
  /** A thief of the player's picked up one of the things set out for them on the cell they rob (see raids.ts): its kind, or 0 when none is left. */
  onSteal?: () => number;
  /** A carrier was at another country's trade warehouse: how much was paid for that deal and taken by now, all told. */
  onDeal?: (id: string, paid: number, taken: number) => void;
  /** Builders put one more storey on the home at `anchor` (`by` 1), or took its top one off (-1; see storeys.ts). */
  onStorey?: (anchor: number, by: 1 | -1) => void;
  /** Builders built the oven on cell `k` of the bakery at `anchor` (`built`), or took it apart (see ovens.ts), or made a bed in a home (see beds.ts); of what `material` (see looks.ts). */
  onOven?: (anchor: number, k: number, built: boolean, material: number) => void;
  /** Water broke into the mine at `anchor` (FLOODED) and `drowned` people died down there, or its workers pumped it dry (DRAINED; see underground.ts). */
  onMine?: (anchor: number, state: string, drowned: number) => void;
  /** The ground round a cell is surveyed (see underground.ts). */
  onSurvey?: (cell: number) => void;
  /** Bosses or the steward want ovens or beds marked (see orders.ts). */
  onOrder?: (orders: readonly Order[]) => void;
}

/**
 * What the owner's browser keeps of its people and their work when the page
 * closes, so that when it opens again everyone carries on from where they
 * were instead of starting afresh (see Town.state).
 */
export interface TownState {
  v: 1;
  /** When it was taken (server milliseconds), and when the country was founded (so a new country never takes up an old one's). */
  at: number;
  founded: number | null;
  /** What the pens hold (see animals.ts), in the database's form. */
  herds?: string;
  /** What the working buildings made (see plans.ts), in the database's form. */
  made?: string;
  /** Per person: x, y, the way they face (dx, dy), job, job given, what they carry, the building they are in (or NOWHERE), the workplace whose slot they fill, their number, the animal with them, how much more it carries, the wild one they lead, the pen it is of, the home they live in, or HALL, how sleepy they are and 1 if they are a soldier asleep between two watches (some pages before kept no sleepiness, and some no home; pages from before people were born and died kept them in order instead). */
  people: number[][];
  /** Work under way on the ground: share done by site. */
  sites: [string, number][];
  /** Steps onto cells of planned road (kept by pages from before road was laid by builders; not used). */
  treads?: [number, number][];
  /** What lies where, in the database's form (what people carry is not in it). */
  items: string;
  /** What grows on the fields, in the database's form; and, closer than that keeps it, how far along the wheat growing on each sown cell is. */
  crops?: string;
  growth?: [number, number][];
  /** Where the things lying loose on open ground lie: per cell, its index and then x, y (from the cell's north-west corner) and the way it lies, thing by thing. */
  spots?: number[][];
  /** Steps onto cells of planned road past the border (kept by pages from before road was laid by builders; not used). */
  wayTreads?: [number, number][];
  outTreads?: [number, number, number][];
  /** Trees being felled: per cell of the hall's square, seconds of work done on the one being felled there. */
  felling?: [number, number][];
  /** The same past the border (the cell as dc, dr from the hall, and the seconds). */
  outFelling?: [number, number, number][];
  /** Boulders being mined: per cell of the hall's reach (see gather.ts), seconds of work done on the one being mined there. */
  mining?: [number, number][];
  /** Mines being pumped dry (by north-west cell) and ground being surveyed (by the cell drilled at): seconds of work done. */
  pumping?: [number, number][];
  drilling?: [number, number][];
  /** Road being laid past the border: the cell (dc, dr from the hall) and seconds of work done on it. */
  outLaid?: [number, number, number][];
  /** What the foresters planted, in the database's form; and, closer than that keeps it, how far along each tree growing is. */
  grove?: string;
  groveGrowth?: [number, number][];
}

/** Where trees grow and boulders lie: how many on a cell of the map, and what the owner's browser does when one is felled or mined. */
export interface Woods {
  grown(col: number, row: number): number;
  felled(index: number, grown: number): void;
  rocks?(col: number, row: number): number;
  mined?(index: number, rocks: number): void;
  /** A sapling was dug from the wild trees on a cell of the hall's reach where `trees` stand. */
  dug?(index: number, trees: number): void;
}
/** Nothing to clear off a cell of road. */
const NOTHING_LEFT = { trees: 0, rocks: 0 };
const NO_PASTURES: readonly Pasture[] = [];
const NO_WOODS: Woods = { grown: () => 0, felled: () => {} };

/**
 * The people of one country, stepped forward in time as it is drawn. `owner`
 * is set in the browser of the country's player: only there does their work
 * get stored, through `onComplete`, `woods` and `hooks`.
 */
export class Town {
  /** Everyone alive, in the order they were born (by number). */
  private people: Person[] = [];
  /**
   * Who was born when (see folk.ts), as this browser has it (the owner's
   * own children in it at once), and the database's as last taken up; when
   * anyone next comes, grows up or dies (server seconds), to look again then;
   * the owner's browser: when births were last looked at, and the time now.
   */
  private folk: Folk | null = null;
  /** When the country died out, once this browser found it did (server seconds). */
  private fellAt: number | null = null;
  private folkSeen: Folk | null | undefined = undefined;
  private folkDue = -Infinity;
  /** The meals as last taken up from the database; the owner's browser: when to look for the hungry again (server seconds). */
  private mealsSeen: Meals | null | undefined = undefined;
  private feedDue = -Infinity;
  /** Those to go and eat (see feed), until when (clock) those who found no way to any food are left alone, and when the meals eaten are stored. */
  private readonly toEat = new Set<number>();
  private readonly noMeal = new Map<number, number>();
  private mealsDue = Infinity;
  /** The owner's browser: when to look again at which of the wounded live in homes (server seconds). */
  private nurseDue = -Infinity;
  private bornAt = -Infinity;
  /** Someone else's country: the things stored as last taken up, and the bread its people have to eat while its player is away (see othersBirths). */
  private breadSeen: Items | null | undefined = undefined;
  private food = { bread: 0, ate: 0 };
  /** Someone else's country: when it was last worked on (server seconds), as last taken up (see othersBirths). */
  private clockSeen: number | null | undefined = undefined;
  private nowSec = 0;
  /** The dead lying where they fell, until when (server seconds). */
  private corpses: { id: number; x: number; y: number; until: number }[] = [];
  /** Room for people (see housingOf), worked out for the zones of `housingVersion`. */
  private housed = { homes: 0, room: 0 };
  private housingVersion = -1;
  /** What the page kept of each person, by number (see TownState.people). */
  private resumeRows: Map<number, number[]> | null = null;
  private data: TownData = { zones: null, jobs: null, founded: null };
  private ground: Ground;
  /** Trees were felled or things moved: the ground is worked out again before the next step (ways already planned stay). */
  private groundStale = false;
  private layout: Layout = layoutOf(null);
  private landVersion = -1;
  /** Changes with the zones; walks planned on an older one are planned again. */
  private version = 0;
  private sites = new Map<string, Site>();
  private homes: Building[] = [];
  private shops: Building[] = [];
  /** Each farm's sown fields (by the farm's north-west cell), to tend. */
  private fields = new Map<number, number[]>();
  private clock = 0;
  private lastMs = 0;
  private started = false;
  /** Someone else's country: whether its people were got going when it was first seen (see warmUp). */
  private warmed = false;
  private plans = 0;
  private rand: () => number;
  private jeep: JeepPlan | null = null;
  private skipped = false;
  /** Per cell: open flat land, and the trees growing there before any were cleared away or felled (none outside the territory; past it, see below). */
  private flat = new Uint8Array(ZONE_CELLS);
  /**
   * Per cell of the hall's reach (its square, then past the border where its
   * people walk, see gather.ts): the trees growing there before any were
   * cleared away or felled, how many grow there (where nothing is built), and
   * how many still stand.
   */
  private rawGrown = new Uint8Array(REACH_CELLS);
  private grownAt = new Uint8Array(REACH_CELLS);
  private wood = new Uint8Array(REACH_CELLS);
  /**
   * Per cell of the hall's reach: the boulders lying there before any were
   * mined (none on the cleared ground round the hall or outside the
   * territory, but past it where its people walk; see rocksAt for where
   * they count now).
   */
  private rawRocks = new Uint8Array(REACH_CELLS);
  /** Boulders mined here and not yet in the database, as `cuts` for trees. */
  private rockCuts = new Map<number, { n: number; base: number; at: number }>();
  /** Boulder cells someone is mining (or on the way to), by who; seconds of work done on the boulder being mined on a cell (kept when they leave it). */
  private mines = new Map<number, number>();
  private mineDone = new Map<number, number>();
  /** Work done on mines being pumped dry and on surveys (seconds), and what became of either here before the database has it. */
  private pumpDone = new Map<number, number>();
  private drillDone = new Map<number, number>();
  private readonly mineHere = new Map<number, string>();
  private readonly surveyedHere = new Set<number>();
  /** Per cell of the hall's reach, 1 where people can work (see workable), and the version of the ways it was worked out for. */
  private reachable = new Uint8Array(REACH_CELLS);
  private reachVersion = -1;
  /** Trees felled here and not yet in the database: per cell, how many, the database's count then, and when (server milliseconds). */
  private cuts = new Map<number, { n: number; base: number; at: number }>();
  /** Tree cells someone is felling (or on the way to), by who; seconds of work done on the tree being felled on a cell (kept when they leave it); and cells left for a while, out of reach. */
  private chops = new Map<number, number>();
  private chopDone = new Map<number, number>();
  private skipCells = new Map<number, number>();
  /** What lies on the ground, and what is on its way. */
  private readonly stock = new Stock();
  /** Per cell: tufts of wild wheat that grow there (open grassland; by cell of the hall's reach, see wildSeeds), and how good it is for wheat. */
  private wild = new Uint8Array(REACH_CELLS);
  /** Per cell: 1 where the wild plants there are potatoes, not wheat (see trees.ts wildPotato): each gives a potato, not a seed. */
  private potato = new Uint8Array(REACH_CELLS);
  private fert = new Float32Array(ZONE_CELLS);
  /** Wheat growing on the fields; sown cells; ripe cells someone is cutting and wild wheat someone is gathering, by who. */
  private crops: Crops = noCrops();
  private sown: number[] = [];
  private harvests = new Map<number, number>();
  private gathers = new Map<number, number>();
  /** Things lying in the player's ruins as they are here (one picked up goes at once, before the database has it), the ones the database gave, and cells of them someone is on the way to, by who. */
  private loot: Loot | null = null;
  private lootSeen: Loot | null | undefined = undefined;
  private salvages = new Map<number, number>();
  /** The cell of the hall's reach the player's people steal from (-1: none), and how many things wait for them there. */
  private raidCell = -1;
  private raidWaiting = 0;
  /** When something last waited there, or the first of them came (this town's clock). */
  private raidSince = 0;
  private raidSeen: TownData['raid'] = undefined;
  /** Until when the player's people still walk home across the land of the country they robbed, the raid over. */
  private homeward = -1;
  /** The soldiers each barracks wants, and the jobs with them among them (see army.ts). */
  private garrison: ReadonlyMap<number, number> = new Map();
  /** The barracks with a commander, how many each took on, for how many thieves, and who the commanders are. */
  private commanders: readonly number[] = [];
  private recruits: ReadonlyMap<number, number> = new Map();
  private readonly muster: Muster = { needed: 0, since: null };
  private readonly leaders = new Map<number, number>();
  private jobs: TownData['jobs'] = null;
  /** How many soldiers live in barracks, of those there always are (see bunked in army.ts): no homes are planned for them. */
  private bunkedNow = 0;
  /** The barracks each soldier belongs to. */
  private readonly quarters = new Map<number, number>();
  /** Who is off with an army or fights for the hall (see TownData.out). */
  private readonly out = new Map<number, { x: number; y: number } | null>();
  /** Which soldier is off to guard each robbed cell, by who robs it, and until when a cell none of them could reach is left. */
  private readonly guards = new Map<string, number>();
  private readonly guardSkip = new Map<string, number>();
  /** The soldiers who take turns on watch, while there are two or more, and those of them who sleep now (see restNow). */
  private readonly turns = new Set<number>();
  private abed: ReadonlySet<number> = new Set();
  /** What the country's carriers are to pay for and fetch from others (see TownData.deals), as it stands here; until when each is left alone (it could not be reached); and the ways there, kept till everyone out on them is back. */
  private deals = new Map<string, TownDeal>();
  private dealsSeen: TownData['deals'] = undefined;
  private readonly dealSkip = new Map<string, number>();
  private readonly dealWays = new Map<string, TownDeal['way']>();
  /** Sown beds someone is on the way to sow another seed in, by who. */
  private plantings = new Map<number, number>();
  private cropsTaken: Crops | null | undefined = undefined;
  private cropsDirty = false;
  private cropsReported = 0;
  /**
   * The trees the foresters planted (see grove.ts), as they grow here, and
   * the cells they are on; cells someone is on the way to plant a sapling
   * on, or to dig one at, by who; saplings dug here and not yet in the
   * database, as `cuts` for trees.
   */
  private grove: Grove = noGrove();
  private groveCells: number[] = [];
  private groveTaken: Grove | null | undefined = undefined;
  private groveDirty = false;
  private groveReported = 0;
  private plants = new Map<number, number>();
  private digs = new Map<number, number>();
  private digCuts = new Map<number, { n: number; base: number; at: number }>();
  /** The country's animals as they are here: its pens and the wild ones caught lately; the database's as last taken up; when the pens were last looked at and stored, and whether something happened there since. */
  private herds: Herds = noHerds();
  private herdsTaken: Herds | null | undefined = undefined;
  private pensAt = 0;
  private herdsDirty = false;
  private herdsReported = 0;
  /** What the working buildings made, as it is here (see plans.ts); the database's as last taken up; and when it was last stored, and whether it changed since. */
  private made: Tally = noTally();
  private madeTaken: Tally | null | undefined = undefined;
  private madeDirty = false;
  private madeReported = 0;
  /** What the city's leaders did (see deeds.ts), while this page runs it. */
  private deeds: DeedBook | null = null;
  /**
   * Demand and supply (see market.ts) as last reckoned, the working buildings
   * it was for, on which day and when; how many of each thing the buildings
   * with a boss are to have made that day; how the people are shared out with
   * those the bosses took on (null without any boss); who each boss is.
   */
  private market: Market | null = null;
  /** When the leaders may next have something marked. */
  private orderAt = 0;
  /** The beds and ovens missing to feed everyone, reckoned along with it. */
  private lacks: (FoodLacks & { fuel: number }) | null = null;
  private marketShops: Shop[] = [];
  private marketDay = 0;
  private marketAt = -Infinity;
  private readonly goals = new Map<number, Map<number, number>>();
  private crew: Crew | null = null;
  /** What the city needs besides its working buildings, while it has a steward (see market.ts). */
  private chores: Chores | null = null;
  private readonly hired: Hired = new Map();
  private readonly idling: Idle = new Map();
  private readonly resting: Resting = new Set();
  private readonly bosses = new Map<number, number>();
  /** The wild herds within the hall's reach (by cell of it), worked out for the land of `wildVersion`. */
  private wildHerds: { herd: Herd; g: number }[] = [];
  private wildVersion = -1;
  private storesSeen: StoreData | null | undefined = undefined;
  /** The marks to gather from as they are here (one done goes at once, before the database has it), the cells marked, and the marks the database gave. */
  private marks: GatherGrid | null = null;
  private marked: number[] = [];
  private marksSeen: GatherGrid | null | undefined = undefined;
  /** When marks of cells done some other way (trees felled by others, wild wheat gone under a zone) were last looked for; marks changed here, to store. */
  private marksSwept = 0;
  private marksDirty = false;
  /**
   * What walking each cell of the bigger square round the hall costs (see
   * ways.ts): within the territory as `ground` has it, past the border the
   * land, the trees and road; other countries' land not at all. Road further
   * out follows, cell by cell (see far). People's walks are planned on it,
   * so they may go out of their country.
   */
  private walkCost = new Uint8Array(WAY_CELLS);
  /** Past the border it changed (road, the land, other countries): worked out again before the next step. */
  private walkStale = true;
  /** Past the border, by cell of the bigger square: what the land is, the trees growing there, and whether it is another country's. */
  private outCode = new Uint8Array(WAY_CELLS);
  private outGrown = new Uint8Array(WAY_CELLS);
  private outForeign = new Uint8Array(WAY_CELLS);
  private othersSeen: TownData['others'] = undefined;
  /** By cell of the bigger square and of road further out: 1 where another country has road built (people walk it as road). */
  private shared = new Uint8Array(WAY_CELLS);
  private roadsSeen: TownData['roads'] = undefined;
  /**
   * Road past the border as this browser has it now (its people's work in it
   * at once), by cell of the bigger square and then of road further out; the
   * same by chunk of the map, as it is stored; the database's as last taken
   * up; and its cells to lay or to take up.
   */
  private ways = new Uint8Array(WAY_CELLS);
  private wayChunks = new Map<number, Uint8Array>();
  private waysSeen: WayChunks | null | undefined = undefined;
  private wayPlanned: number[] = [];
  /** Planned road past the border: who works on which cell of it (clearing its trees and boulders, then laying it), seconds of work done on the tree or boulder being cleared on a cell, and seconds of laying done on a cell. */
  private wayChops = new Map<number, number>();
  private wayChopDone = new Map<number, number>();
  private wayLaid = new Map<number, number>();
  /** Cells of planned road that had one thing more to clear than is counted (see wayLoad), that one cleared. */
  private wayExtra = new Set<number>();
  /** Trees and boulders the land has on cells of road further out, as last looked up. */
  private farLand = new Map<number, [number, number]>();
  /** Road further out than the bigger square: its cells' numbers by where they are (see farKey), and where each is (by number past WAY_CELLS). Numbers are never reused, so walks under way keep theirs. */
  private farIndex = new Map<number, number>();
  private farAt: Point[] = [];
  /** What people's walks are planned on: the bigger square and the road further out. */
  private readonly space: Space = {
    side: WAY_SIDE,
    further: {
      index: (dc, dr) => this.farIndex.get(farKey(dc, dr)) ?? -1,
      at: (i) => this.farAt[i - WAY_CELLS],
    },
  };
  private itemsEpoch = -1;
  private lastItems: Items | null | undefined = undefined;
  /** The owner's browser: things moved since they were last reported, and when they were. */
  private itemsDirty = false;
  private itemsReported = 0;
  /** The owner's browser: time away caught up on, and when the time worked up to was last stored. */
  private caught = false;
  private clockAt = 0;
  /** Jobs and slots are shared out again at the latest by then, or at once when something changed. */
  private settleAt = 0;
  private unsettled = true;
  /** People of a country founded a while ago are spread out to their work once, when the page opens, instead of all starting in the town hall. */
  private scatterDue = true;
  /** Those who came just now and are not among `people` yet (see reconcile): the places they took indoors are taken. */
  private readonly coming: Person[] = [];
  /** The owner's browser: what the page last kept, to carry on from (undefined: not looked at yet). */
  private resumeData: TownState | null | undefined = undefined;
  /** What the town before this one, run by another browser or no longer by this one, leaves it to go on from (see takeOver). */
  private handed: TownState | LiveFrame | null = null;
  /** Someone else's country: people as they were drawn last by the town before this one, shown till the first frame comes. */
  private held = false;
  /** Someone else's country: when the last fresh frame came, or it was first seen (server milliseconds), and whether its people carry on by themselves here since none came. */
  private heardMs = 0;
  private alone = false;
  /** The moment drawn from the frames, and when that was (server milliseconds). */
  private playing: number | null = null;
  private playedMs = 0;
  /** Frames from before this browser ran the country itself are of no use: only those after this count (server milliseconds). */
  private framesFrom = 0;
  /** Where people were drawn last, when, how far each still is from where they should be, and whether what they are drawn from changed since. */
  private readonly drawnAt = new Map<number, Point>();
  private drawnMs = 0;
  private readonly glides = new Map<number, Point>();
  private switched = false;
  private fromLive = false;
  /** Per person (by id) each step: how far inside a building, and how much they are held up by others (1: not at all). */
  private depths = new Float32Array(0);
  private slows = new Float32Array(0);
  /** Where each person is drawn this step (their way, the side they keep to and how they were pushed), packed for the people near them to look at. */
  private posX = new Float32Array(0);
  private posY = new Float32Array(0);
  /** And how they move this step (their speed along the way they face, or none), packed the same way, with what else those near them look at (see SEEN). */
  private velX = new Float32Array(0);
  private velY = new Float32Array(0);
  private speeds = new Float32Array(0);
  private flags = new Uint8Array(0);
  /** The finer squares people are sorted into while they make room for each other (see makeRoom): each square's first, and the next in it. */
  private readonly fineHead = new Int32Array(FINES * FINES).fill(-1);
  private fineNext = new Int32Array(0);
  private fineOf = new Int32Array(0);
  /** What view() gives of everyone and of the work under way, kept to be filled in again next frame. */
  private walkers: Walker[] = [];
  /** Someone else's country drawn from what its owner's browser shows: those drawn, how faded in each is by id, and the things as last taken from a frame. */
  private liveWalkers: Walker[] = [];
  private liveAlpha = new Map<number, number>();
  private liveItems = '';
  private readonly shown = {
    progress: new Map<number, number>(),
    homeSites: [] as HomeSite[],
    wayProgress: new Map<number, number>(),
    felling: new Map<number, Felling>(),
    fells: [] as Felling[],
    lived: new Set<number>(),
    mining: new Map<number, Mining>(),
    mines: [] as Mining[],
    dead: [] as Point[],
  };
  /** People by square: the first in each, and the next in the same one. */
  private readonly head = new Int32Array(BUCKETS * BUCKETS);
  private next = new Int32Array(0);
  private readonly treesFn = (i: number) => this.treesAt(i);
  /** What keeps things from being put down on a cell: trees standing or boulders lying there. */
  /** Whether a cell is marked to pull down what stands on it. */
  private readonly doomedFn = (i: number) => this.marks?.[i] === UNBUILD;
  private readonly blockFn = (i: number) => this.treesAt(i) + this.rocksAt(i) + (i < ZONE_CELLS && this.grove.wood[i] ? 1 : 0);

  constructor(
    readonly hall: { key: string; col: number; row: number },
    readonly owner: boolean,
    private readonly code: (col: number, row: number) => number,
    private readonly onComplete: (changes: CellChange[]) => void = () => {},
    private readonly woods: Woods = NO_WOODS,
    private readonly hooks: TownHooks = {},
  ) {
    this.rand = random(hashString(hall.key));
    this.ground = groundOf(hall, null, code);
    this.buildWalk();
  }

  /**
   * A thief from another country takes one thing off a cell (see raids.ts):
   * one nobody here is on the way to take. Its kind, or 0 when there is none
   * (or this browser does not run the country, whose things are as its
   * runner's browser stores them).
   */
  stealFrom(i: number): number {
    if (!this.caught || i < 0 || i >= ZONE_CELLS) return 0;
    const kind = this.stock.freeKind(i);
    if (!kind || this.stock.take(i, kind) !== kind) return 0;
    this.moved(i);
    return kind;
  }

  /** What a soldier makes of a raid on this country (see army.ts), by who robs it. */
  watchOf(id: string): Watch {
    const p = this.guardOf(id);
    const alarm = this.data.alarms?.find((a) => a.id === id);
    if (!p || !alarm) return 'none';
    const [x, y] = middle(alarm.cell);
    return (p.x - x) ** 2 + (p.y - y) ** 2 <= GUARD_NEAR ** 2 ? 'there' : 'coming';
  }

  /** How many cells the nearest person out of doors is from (dc, dr), relative to the hall's centre cell; null with nobody there. */
  nearestTo(dc: number, dr: number, nowMs: number): number | null {
    let best: number | null = null;
    for (const w of this.view(nowMs).walkers) {
      const d = Math.hypot(w.x - dc, w.y - dr);
      if (best === null || d < best) best = d;
    }
    return best;
  }

  /** How many things of `kind` lie in one of the trade warehouses for those who buy. */
  goodsIn(store: number, kind: number): number {
    return this.stock.inStore(store, kind);
  }

  /** Goods of a deal leave a trade warehouse: all `n` of them, or none and false when there are not as many (or this browser does not run the country). */
  giveOut(store: number, kind: number, n: number): boolean {
    if (!this.caught || this.stock.inStore(store, kind) < n) return false;
    for (let i = 0; i < ZONE_CELLS && n > 0; i++) {
      if (this.stock.ground[i] !== STORE_GROUND || this.stock.storeId[i] !== store) continue;
      while (n > 0 && this.stock.free(i, kind) > 0 && this.stock.take(i, kind)) {
        n--;
        this.moved(i);
      }
    }
    return true;
  }

  /** What was paid, or what a buyer did not come for, is put in a trade warehouse; beside it when that is full. How many of the `n` found a place. */
  takeIn(store: number, kind: number, n: number): number {
    if (!this.caught) return 0;
    let done = 0;
    let [x, y] = this.ground.door.out;
    for (let i = 0; i < ZONE_CELLS && done < n; i++) {
      if (this.stock.ground[i] !== STORE_GROUND || this.stock.storeId[i] !== store) continue;
      [x, y] = middle(i);
      while (done < n && this.stock.count(i) + this.stock.incoming[i] < this.stock.cap(i) && this.stock.put(i, kind)) {
        done++;
        this.moved(i);
      }
    }
    while (done < n) {
      const to = this.stock.dropNear(x, y, kind, this.blockFn);
      if (to < 0 || !this.stock.put(to, kind)) break;
      done++;
      this.moved(to);
    }
    return done;
  }

  /** What lies round the hall now, to store. */
  itemsNow(): Items {
    return this.stock.items.slice();
  }

  /** Things on a cell that nobody here is on the way to take (what a thief can take). */
  freeAt(i: number): number {
    return i >= 0 && i < ZONE_CELLS ? this.stock.free(i) : 0;
  }

  /** The town hall's door. */
  get door(): Door {
    return this.ground.door;
  }

  /** Brings the town in line with its country's data and the land under it. */
  sync(data: TownData, landVersion: number): void {
    const before = this.data;
    this.data = data;
    if (data.jobs !== before.jobs || data.alarms !== before.alarms || data.war !== before.war || data.staff !== before.staff || data.plans?.plans !== before.plans?.plans) this.unsettled = true;
    this.stock.mixing = data.mixed === true;
    this.takeItems();
    this.takeCrops();
    this.takeGrove();
    this.takeHerds();
    this.takeMade();
    if (data.loot !== this.lootSeen) {
      this.lootSeen = data.loot;
      this.loot = data.loot ? copyLoot(data.loot) : null;
    }
    if (data.raid !== this.raidSeen) {
      this.raidSeen = data.raid;
      const cell = data.raid && data.raid.cell >= 0 && data.raid.cell < REACH_CELLS ? data.raid.cell : -1;
      if (cell !== this.raidCell) {
        // Thieves walk across the robbed country's land while the raid goes on, and for as long as it takes them to get home after it.
        if (cell < 0) this.homeward = this.clock + 120;
        this.raidCell = cell;
        this.walkStale = true;
        this.version++;
      }
      this.raidWaiting = cell >= 0 ? (data.raid?.waiting ?? 0) : 0;
      this.raidSince = this.clock;
    }
    const tradeMoved = (data.trade ?? null) !== (before.trade ?? null);
    if (tradeMoved) this.stock.trade = new Map([...(data.trade ?? [])].map(([id, offers]) => [id, goodsFor(offers)]));
    if (data.gather !== this.marksSeen) {
      this.marksSeen = data.gather;
      const doomed = this.doomedKey();
      this.takeMarks(data.gather ?? null);
      // Road or buildings marked to pull down (or no longer): the builders' work changes, and the workers there leave (or come back).
      if (this.doomedKey() !== doomed && this.data.zones) {
        this.planWork();
        this.unsettled = true;
      }
    }
    const grew = (data.land ?? null) !== (before.land ?? null);
    if (data.ways !== this.waysSeen) {
      this.waysSeen = data.ways;
      this.takeWays(data.ways ?? null);
    }
    // Where the border runs now, road past it begins elsewhere.
    if (grew) this.layWays();
    if (data.others !== this.othersSeen || grew) {
      this.othersSeen = data.others;
      this.markForeign();
    }
    if (data.roads !== this.roadsSeen) {
      this.roadsSeen = data.roads;
      this.takeShared();
    }
    this.takeDeals();
    const land = landVersion !== this.landVersion || (data.land ?? null) !== (before.land ?? null);
    // A door moved along its wall: people go in elsewhere and the cell kept clear before it changes, as when the zones change.
    const doorsMoved = data.stores !== this.storesSeen && !sameDoors(this.storesSeen?.doors, data.stores?.doors);
    // So do fields tied to another farm, whose workers till them changes, and the work zones marked for the rest.
    const tiesMoved = data.stores !== this.storesSeen && !sameDoors(this.storesSeen?.fields, data.stores?.fields);
    // And a home's storeys.
    const storeysChanged = data.stores !== this.storesSeen && !sameDoors(this.storesSeen?.storeys, data.stores?.storeys);
    // And the ovens of a bakery.
    const ovensChanged = data.stores !== this.storesSeen && !sameDoors(this.storesSeen?.ovens, data.stores?.ovens);
    const zonesChanged = data.zones !== before.zones || land || doorsMoved || tiesMoved || storeysChanged || ovensChanged;
    if (data.stores !== this.storesSeen) {
      this.mineHere.clear();
      this.surveyedHere.clear();
    }
    if (zonesChanged || tradeMoved || data.stores !== this.storesSeen) {
      this.storesSeen = data.stores;
      const stores = data.stores ?? NO_STORES;
      placeDoors(layoutOf(data.zones).buildings, stores.doors);
      this.stock.layStores(storeIds(data.zones, stores.cells), stores.quotas, stores.binds, layoutOf(data.zones).buildings, stores.fields ?? null);
    }
    if ((data.mined ?? null) !== (before.mined ?? null)) this.takeMined();
    // A material picked for a building or for homes: what its builders bring changes.
    const looksChanged = (data.looks ?? null) !== (before.looks ?? null);
    if (!zonesChanged && (data.felled ?? null) === (before.felled ?? null)) {
      if (looksChanged) this.planWork();
      return;
    }
    this.landVersion = landVersion;
    this.countTrees(land);
    if (!zonesChanged) {
      // Only trees were felled: the ground under them changes, and the ways people walk stay as planned.
      this.groundStale = true;
      if (looksChanged) this.planWork();
      return;
    }
    this.reground();
    this.version++;
    this.unsettled = true;
    const zones = data.zones;
    const layout = (this.layout = layoutOf(zones));
    this.homes = layout.buildings.filter((b) => b.kind === 'home');
    this.shops = layout.buildings.filter((b) => b.kind === 'shop');
    this.stock.lay(zones, (i) => this.flat[i] === 1, doorCells(layout, this.ground.door.cell));
    if (this.owner && this.stock.rebalance(this.blockFn)) this.itemsDirty = true;
    this.sown = [];
    this.fields = new Map();
    for (const b of layout.buildings) if (b.kind === 'farm' && !b.planned) this.fields.set(b.anchor, []);
    for (let i = 0; i < ZONE_CELLS; i++) {
      const kind = zones ? zones[i] : 0;
      if (kind === FIELD_SOWN) this.sown.push(i);
      else if (this.crops.growth[i] || this.crops.units[i] || this.crops.plants[i]) {
        // Cut, or no longer a field: nothing grows there.
        clearBed(this.crops, i);
      }
      // What is sown there next goes with the field.
      if (this.crops.next[i] && !isField(kind)) this.crops.next[i] = 0;
      if (!openGround(kind) && this.grove.wood[i]) {
        // Built over, or marked for something but road or homes: the tree planted there is gone.
        this.grove.wood[i] = 0;
        this.grove.growth[i] = 0;
        this.groveDirty = true;
      }
      if (kind === FIELD_SOWN) {
        const k = farmOf(layout, i, data.stores?.fields);
        if (k >= 0) this.fields.get(layout.buildings[k].anchor)?.push(i);
      }
    }
    this.planWork();
  }

  /**
   * The work to be done on the ground as it is now, homes for everyone
   * among it (children too: everyone needs a cell of home); work under way
   * keeps what was done on it. Planned again when the zones change, and
   * when people are born or die.
   */
  private planWork(): void {
    // Homes under way, or with logs brought for them, stay where they are.
    const going = [...this.sites.values()].filter((s) => s.kind === 'home' && (s.progress > 0 || this.brought(s)));
    const plans = planSites(
      this.data.zones,
      this.layout,
      Math.max(0, this.headcount() - this.bunkedNow),
      (i) => this.ground.cost[i] > 0,
      this.treesFn,
      hashString(this.hall.key),
      going,
      this.data.looks ?? null,
      this.data.stores?.fields,
      this.doomedFn,
      this.data.stores?.storeys ?? null,
      this.data.stores?.ovens ?? null,
    );
    const sites = new Map<string, Site>();
    for (const plan of plans) {
      const key = keyOfSite(plan);
      let old = this.sites.get(key);
      // Its material picked anew before any work on it: its builders bring what it is now to be built of.
      if (old && (old.material ?? 0) !== (plan.material ?? 0) && old.progress <= 0) old = undefined;
      // A cell to clear may have turned from planned road into warehouse ground, or back.
      if (old) old.keepThings = plan.keepThings;
      sites.set(key, old ?? { ...plan, progress: 0, by: [], doneAt: 0, skipUntil: 0 });
    }
    this.sites = sites;
    this.stock.laySites(sites.values());
    if (this.owner) this.clearInsides();
    this.house();
  }

  /** What was brought into a bakery, a farm or a home for an oven (or whatever is built inside) its player no longer wants there goes back out by it, for the carriers. */
  private clearInsides(): void {
    for (const b of this.layout.buildings) {
      if ((!fittingIn(b.kind) && b.kind !== 'home') || b.planned) continue;
      for (const i of b.cells) {
        while (!this.stock.want[i] && this.stock.count(i) > this.stock.outgoing[i]) {
          const kind = this.stock.take(i);
          const to = this.stock.dropNear(...frontOf(b), kind, this.blockFn);
          if (to < 0 || !this.stock.put(to, kind)) {
            this.stock.put(i, kind);
            break;
          }
          this.moved(to);
        }
      }
    }
  }

  /** The ground worked out again as it is now, and the walking costs with it. */
  private reground(): void {
    this.ground = this.groundNow();
    this.groundStale = false;
    this.buildWalk();
  }

  /** What walking each cell of the bigger square round the hall, and of road further out, costs now (see walkCost). */
  private buildWalk(): void {
    const cost = this.walkCost;
    const inner = this.ground.cost;
    const shared = this.shared;
    // Another country's road on an older neighbour's land within the territory: walked as road.
    const { inside, beyond } = regionsOf(this.data.land);
    for (const w of inside) {
      const own = inner[zoneOf(w)];
      cost[w] = shared[w] && !own ? (shared[w] === 1 ? COST_ROAD : COST_OUT) : own;
    }
    // On a raid, thieves cross the territory's land an older neighbour holds, where it is open flat land.
    const land = this.data.land;
    if (this.raidCell >= 0 && land) {
      for (const w of inside) {
        const z = zoneOf(w);
        if (cost[w] || land[z]) continue;
        const [dc, dr] = wayAt(w);
        const code = this.code(wrapCol(this.hall.col + dc), this.hall.row + dr);
        if (code >= 1 && code <= 3) cost[w] = COST_OUT;
      }
    }
    if (!this.walkStale) return;
    this.walkStale = false;
    const raiding = this.raidCell >= 0 || this.homeward > this.clock;
    for (const w of beyond) {
      if (this.outForeign[w] && !raiding) {
        cost[w] = 0;
        continue;
      }
      const land = this.outCode[w];
      const flat = land >= 1 && land <= 3;
      const v = this.ways[w];
      if (isWayRoad(v)) cost[w] = land ? COST_ROAD : 0;
      else if (v) cost[w] = !land ? 0 : !flat ? COST_SLOPE : wayLeft(v) ? COST_WOOD : COST_PLAN;
      else cost[w] = !flat ? 0 : this.outGrown[w] ? COST_OUT_WOOD : COST_OUT;
    }
    // Further from the border people go only by road: laid over land, where nobody else's country was.
    const road = (v: number) => (isWayRoad(v) ? COST_ROAD : v ? (wayLeft(v) ? COST_WOOD : COST_PLAN) : 0);
    for (const w of CORNER_CELLS) cost[w] = this.outForeign[w] ? (raiding && this.outCode[w] >= 1 && this.outCode[w] <= 3 ? COST_OUT : 0) : road(this.ways[w]);
    const end = WAY_CELLS + this.farAt.length;
    for (let w = WAY_CELLS; w < end; w++) cost[w] = this.outForeign[w] ? 0 : road(this.ways[w]);
    // Other countries' built road, in their land or past it: walked as road.
    // And the ways to where they trade (see takeShared), where there is no road.
    const share = (w: number) => {
      if (shared[w] === 1) cost[w] = COST_ROAD;
      else if (shared[w] && !cost[w]) cost[w] = COST_OUT;
    };
    for (const w of beyond) share(w);
    for (const w of CORNER_CELLS) share(w);
    for (let w = WAY_CELLS; w < end; w++) share(w);
  }

  /** Other countries' built road as it is now (see TownData.roads): by cell past the border, made where needed (1); and the ways to the warehouses its people trade at (2). Walks are planned again on it. */
  private takeShared(): void {
    this.shared.fill(0);
    for (const { cells } of this.dealWays.values()) this.share(cells, 2);
    this.share(this.data.roads ?? [], 1);
    this.walkStale = true;
    this.version++;
  }
  private share(cells: readonly (readonly [number, number])[], as: number): void {
    for (const [col, row] of cells) {
      const dc = wrapDx(col - this.hall.col);
      const dr = row - this.hall.row;
      // Within the territory only on land that is not the country's.
      if (this.mine(cellIndex(dc, dr))) continue;
      // The node first (it may grow the arrays), then the mark into the array as it is now.
      const w = this.wayNode(dc, dr);
      this.shared[w] = as;
    }
  }

  /** What was agreed with other countries as the database has it now: what was paid and taken here meanwhile stands. */
  private takeDeals(): void {
    let moved = false;
    if (this.data.deals !== this.dealsSeen) {
      this.dealsSeen = this.data.deals;
      const now = new Map<string, TownDeal>();
      for (const d of this.data.deals ?? []) {
        const old = this.deals.get(d.id);
        now.set(d.id, { ...d, p: Math.max(d.p, old?.p ?? 0), t: Math.max(d.t, old?.t ?? 0) });
        if (this.dealWays.get(d.id) === d.way) continue;
        this.dealWays.set(d.id, d.way);
        moved = true;
      }
      this.deals = now;
    }
    // Ways nobody needs any more go once everyone is back.
    if (this.dealWays.size > this.deals.size && !this.people.some((p) => this.abroad(p))) {
      for (const id of [...this.dealWays.keys()]) if (!this.deals.has(id)) this.dealWays.delete(id);
      moved = true;
    }
    if (moved) this.takeShared();
  }

  /** Road past the border as the database has it now: taken up, unless it is what this browser has already. */
  private takeWays(chunks: WayChunks | null): void {
    if (sameChunks(chunks, this.wayChunks)) return;
    this.wayChunks = new Map();
    for (const [id, chunk] of chunks ?? []) this.wayChunks.set(id, chunk.slice());
    this.layWays();
  }

  /** Road past the border by cell, from this browser's copy of it. */
  private layWays(): void {
    this.ways.fill(0);
    for (const [col, row, v] of wayCells(this.wayChunks)) {
      const dc = wrapDx(col - this.hall.col);
      const dr = row - this.hall.row;
      // Within the territory road is a zone.
      const i = cellIndex(dc, dr);
      if (i >= 0 && !this.outside(i)) continue;
      // The node first (it may grow the arrays), then the value into the array as it is now.
      const w = this.wayNode(dc, dr);
      this.ways[w] = v;
    }
    this.planWays();
  }

  /** The number of the cell (dc, dr) past the border: of the bigger square, or of road further out (made the first time it is needed). */
  private wayNode(dc: number, dr: number): number {
    const w = wayIndex(dc, dr);
    if (w >= 0) return w;
    const key = farKey(dc, dr);
    const known = this.farIndex.get(key);
    if (known !== undefined) return known;
    const made = WAY_CELLS + this.farAt.length;
    this.farIndex.set(key, made);
    this.farAt.push([dc, dr]);
    if (made >= this.ways.length) {
      // Room for more road further out: the arrays per cell grow.
      const size = WAY_CELLS + 2 * (made - WAY_CELLS + 64);
      const grow = (a: Uint8Array) => {
        const b = new Uint8Array(size);
        b.set(a);
        return b;
      };
      this.ways = grow(this.ways);
      this.walkCost = grow(this.walkCost);
      this.outForeign = grow(this.outForeign);
      this.shared = grow(this.shared);
    }
    this.outForeign[made] = this.foreignAt(dc, dr);
    return made;
  }

  /** Where a cell of the bigger square, or of road further out, is (dc, dr from the hall), and its middle. */
  private wayCell(w: number): Point {
    return w < WAY_CELLS ? wayAt(w) : this.farAt[w - WAY_CELLS];
  }
  private wayMid(w: number): Point {
    const [dc, dr] = this.wayCell(w);
    return [dc + 0.5, dr + 0.5];
  }

  /** The cell of the bigger square, or of road further out, a point is on (-1: neither). */
  private wayOfPoint(x: number, y: number): number {
    const dc = Math.floor(x);
    const dr = Math.floor(y);
    const w = wayIndex(dc, dr);
    return w >= 0 ? w : (this.farIndex.get(farKey(dc, dr)) ?? -1);
  }

  /** The cells of road past the border to lay or to take up listed again, after it changed; walks are planned again on it. */
  private planWays(): void {
    this.wayPlanned = [];
    const end = WAY_CELLS + this.farAt.length;
    for (let w = 0; w < end; w++) if (isWayWork(this.ways[w])) this.wayPlanned.push(w);
    for (const [w] of this.wayChops) if (!isWayWork(this.ways[w])) this.wayChops.delete(w);
    for (const [w] of this.wayChopDone) if (!isWayWork(this.ways[w])) this.wayChopDone.delete(w);
    for (const w of this.wayExtra) if (!isWayPlan(this.ways[w])) this.wayExtra.delete(w);
    for (const [w] of this.wayLaid) if (!isWayWork(this.ways[w])) this.wayLaid.delete(w);
    this.walkStale = true;
    this.version++;
  }

  /** Which cells of the bigger square past the border are other countries' land (nobody walks or lays road there). */
  private markForeign(): void {
    this.wideGround = null;
    for (const cells of [regionsOf(this.data.land).beyond, CORNER_CELLS]) {
      for (const w of cells) {
        const [dc, dr] = wayAt(w);
        this.outForeign[w] = this.foreignAt(dc, dr);
      }
    }
    const end = WAY_CELLS + this.farAt.length;
    for (let w = WAY_CELLS; w < end; w++) this.outForeign[w] = this.foreignAt(...this.farAt[w - WAY_CELLS]);
    this.walkStale = true;
    this.version++;
  }
  /** 1 on another country's land (off limits to this town's people), else 0, by place from the hall. */
  private foreignAt(dc: number, dr: number): number {
    const others = this.data.others;
    return others && others.length && foreignAt(others, this.hall.col + dc, this.hall.row + dr) ? 1 : 0;
  }

  /** A cell of road past the border changes (a tree on it felled, laid as road): here at once, and stored by the owner's browser. */
  private setWay(w: number, v: number): void {
    if (this.ways[w] === v) return;
    this.ways[w] = v;
    this.planWays();
    const id = this.putWay(w, v);
    if (this.owner && id >= 0) {
      const chunk = this.wayChunks.get(id);
      this.hooks.onWays?.(id, anyWay(chunk) ? encodeChunk(chunk!) : null);
    }
  }

  /** A cell of road past the border into this browser's copy by chunk; the chunk it is in (-1: off the map). */
  private putWay(w: number, v: number): number {
    const [dc, dr] = this.wayCell(w);
    const col = wrapCol(this.hall.col + dc);
    const row = this.hall.row + dr;
    const id = chunkId(col, row);
    if (id < 0) return -1;
    let chunk = this.wayChunks.get(id);
    if (!chunk) this.wayChunks.set(id, (chunk = new Uint8Array(CHUNK_CELLS)));
    chunk[inChunk(col, row)] = v;
    return id;
  }

  /** How long the work on a cell of road past the border takes: laying it, or taking it up. */
  private wayWorkTime(w: number): number {
    return this.ways[w] === WAY_DOOMED ? UNBUILD_ROAD : BUILD_ROAD;
  }

  /** Trees standing on a cell of the bigger square round the hall, or of road further out, now. */
  private treesAtWay(w: number): number {
    if (w < 0) return 0;
    const i = zoneOf(w);
    if (i >= 0 && !this.outside(i)) return this.treesAt(i);
    const v = this.ways[w];
    // Off the road, where people walk past the border: the woods there, less those felled.
    if (!v) return i >= 0 ? this.treesAt(i) : 0;
    return this.wayLoadAt(w).trees;
  }

  /** The trees and boulders left to clear off planned road past the border. */
  private wayLoadAt(w: number): { trees: number; rocks: number } {
    const v = this.ways[w];
    if (!wayLeft(v)) return NOTHING_LEFT;
    let grown: number;
    let rocks: number;
    const g = zoneOf(w);
    if (g >= 0) {
      grown = this.wood[g];
      rocks = Math.max(0, this.rawRocks[g] - this.minedNow(g));
    } else {
      let land = this.farLand.get(w);
      if (!land) {
        const [dc, dr] = this.wayCell(w);
        const col = wrapCol(this.hall.col + dc);
        const row = this.hall.row + dr;
        land = [this.woods.grown(col, row), this.woods.rocks?.(col, row) ?? 0];
        // None at all: the land there is still loading.
        if (land[0] || land[1]) this.farLand.set(w, land);
      }
      [grown, rocks] = land;
    }
    const load = wayLoad(v, grown, rocks);
    // One more than is counted, and cleared already.
    if (this.wayExtra.has(w) && load.trees + load.rocks > MAX_LEFT) {
      if (load.trees) load.trees--;
      else load.rocks--;
    }
    return load;
  }

  /** How long the tree or boulder cleared next off planned road takes. */
  private wayClearTime(w: number): number {
    return this.treesAtWay(w) > 0 ? CHOP_TREE : MINE_STONE;
  }

  /** A tree or a boulder was cleared off planned road. */
  private clearedWay(w: number): void {
    const { trees, rocks } = this.wayLoadAt(w);
    if (trees + rocks > MAX_LEFT) this.wayExtra.add(w);
    else {
      this.wayExtra.delete(w);
      this.setWay(w, wayClear(this.ways[w]));
    }
  }

  /** The ground as it is now: the zones, the trees standing and the things kept in the warehouses (things lying loose people walk through, pushing them aside). */
  private groundNow(): Ground {
    return groundOf(this.hall, this.data.zones, this.code, this.treesFn, (i) => (this.stock.ground[i] === STORE_GROUND ? this.stock.count(i) : 0), this.data.land ?? null);
  }

  /** Whether a cell of the hall's square is the country's land (not an older neighbour's). */
  private mine(i: number): boolean {
    return onLand(this.data.land, i);
  }
  /** Whether a cell is past the country's border, where its people only walk and gather. */
  private outside(i: number): boolean {
    return pastBorder(this.data.land, i);
  }

  /**
   * Takes up the things stored in the database: in the owner's browser once
   * (and again after catching up on time away), since from then on its own
   * people move them; elsewhere whenever they change.
   */
  private takeItems(): void {
    const items = this.data.items;
    if (items === undefined) return;
    if (this.owner) {
      const epoch = this.data.itemsEpoch ?? 0;
      if (epoch === this.itemsEpoch) return;
      this.itemsEpoch = epoch;
    } else if (items === this.lastItems || this.liveNow(this.lastMs)) return;
    // (Someone else's country while its owner is in the game: the things come with what their browser shows, see showLive.)
    this.lastItems = items;
    this.stock.items = items ? items.slice() : noItems();
    if (this.owner && this.stock.rebalance(this.blockFn)) this.itemsDirty = true;
    this.groundStale = true;
  }

  /**
   * What grows on the fields, as stored: taken up once by the owner's browser
   * (which then grows it itself and stores it), and every time it changes in
   * anyone else's.
   */
  private takeCrops(): void {
    const crops = this.data.crops;
    if (crops === undefined || crops === this.cropsTaken) return;
    if (this.owner && this.cropsTaken !== undefined) return;
    this.cropsTaken = crops;
    this.crops = crops ? copyCrops(crops) : noCrops();
  }

  /**
   * What the foresters planted, as stored: taken up once by the owner's
   * browser (which then grows it itself and stores it), and every time it
   * changes in anyone else's.
   */
  private takeGrove(): void {
    const grove = this.data.grove;
    if (grove === undefined || grove === this.groveTaken) return;
    if (this.owner && this.groveTaken !== undefined) return;
    this.groveTaken = grove;
    this.grove = grove ? copyGrove(grove) : noGrove();
    const zones = this.data.zones;
    if (zones) for (let i = 0; i < ZONE_CELLS; i++) if (!openGround(zones[i])) this.grove.wood[i] = 0;
    this.listGrove();
  }

  /** The cells trees are planted on, after the grove changed. */
  private listGrove(): void {
    this.groveCells = [];
    for (let i = 0; i < ZONE_CELLS; i++) if (this.grove.wood[i]) this.groveCells.push(i);
  }

  /** A tree was planted or felled: stored soon, not with the slow growth. */
  private groveChanged(): void {
    this.listGrove();
    this.groveDirty = true;
    this.groveReported = -Infinity;
  }

  /** The planted trees grow; stored as they show on the map (a ninth of the way at a time), not at every step, to keep writes few. */
  private growTrees(h: number): void {
    const g = this.grove;
    for (const i of this.groveCells) {
      if (!g.wood[i] || g.growth[i] >= 1) continue;
      const before = stageOf(g.growth[i]);
      g.growth[i] = Math.min(1, g.growth[i] + h / GROW_TREE);
      if (stageOf(g.growth[i]) !== before) this.groveDirty = true;
    }
  }

  /** What the foresters planted, as it grows here. */
  get groveState(): Grove {
    return this.grove;
  }

  /** The tree the foresters planted on a cell of the hall's square, if any: its wood (1 oak, 2 fir, 3 palm) and how far it has grown (1 grown). */
  plantedAt(i: number): { wood: number; growth: number } | null {
    return i >= 0 && i < ZONE_CELLS && this.grove.wood[i] ? { wood: this.grove.wood[i], growth: this.grove.growth[i] } : null;
  }

  /** The trees planted round a sawmill (by its north-west cell): growing and grown. */
  plantedAround(anchor: number): { growing: number; grown: number } {
    const mill = this.building(anchor);
    const out = { growing: 0, grown: 0 };
    if (mill?.kind !== 'sawmill') return out;
    for (const i of sawReach(this.data.zones, mill, this.data.stores?.fields)) {
      if (!this.grove.wood[i]) continue;
      if (this.grove.growth[i] >= 1) out.grown++;
      else out.growing++;
    }
    return out;
  }

  /** How many trees grow and stand on each cell, from the land, the zones and the felled trees (`land`: the land changed too). */
  private countTrees(land: boolean): void {
    const zones = this.data.zones;
    const felled = this.data.felled ?? null;
    const mask = treeMask(zones);
    for (let i = 0; i < ZONE_CELLS; i++) {
      if (this.outside(i)) {
        if (land) this.flat[i] = this.fert[i] = 0;
        continue;
      }
      const [dc, dr] = cellAt(i);
      if (land) {
        const col = this.hall.col + dc;
        const row = this.hall.row + dr;
        // An older neighbour's land within the territory is not this country's: nothing there is its.
        const inside = this.mine(i);
        this.rawGrown[i] = inside ? this.woods.grown(col, row) : 0;
        const code = this.code(col, row);
        this.flat[i] = inside && code >= 1 && code <= 3 ? 1 : 0;
        this.wild[i] = inside && wildWheat(col, row, code, this.rawGrown[i]) ? wildSeeds(col, row, this.rawGrown[i]) : 0;
        this.potato[i] = this.wild[i] && wildPotato(wrapCol(col), row) ? 1 : 0;
        this.rawRocks[i] = inside ? rocksLeft(this.woods.rocks?.(col, row) ?? 0, dc, dr, false, 0) : 0;
        this.fert[i] = inside && this.flat[i] ? fertility(col, row, this.code) : 0;
      }
      const keeps = keepsTrees(mask, i);
      this.grownAt[i] = standing(this.rawGrown[i], dc, dr, keeps, 0);
      this.wood[i] = standing(this.rawGrown[i], dc, dr, keeps, felled ? felled[i] : 0);
    }
    if (land) {
      this.farLand.clear();
      // Past the border: the land and its trees, as people walk there.
      for (const w of regionsOf(this.data.land).beyond) {
        const [dc, dr] = wayAt(w);
        const col = wrapCol(this.hall.col + dc);
        const row = this.hall.row + dr;
        const code = this.code(col, row);
        this.outCode[w] = code;
        this.outGrown[w] = this.woods.grown(col, row);
        const g = zoneOf(w);
        this.rawGrown[g] = this.outGrown[w];
        this.grownAt[g] = this.outGrown[w];
        this.wild[g] = wildWheat(col, row, code, this.outGrown[w]) ? wildSeeds(col, row, this.outGrown[w]) : 0;
        this.potato[g] = this.wild[g] && wildPotato(col, row) ? 1 : 0;
        this.rawRocks[g] = this.woods.rocks?.(col, row) ?? 0;
      }
      this.walkStale = true;
    }
    // Past the border nothing is built: the trees felled there are all that go.
    for (let g = CORE_CELLS; g < REACH_CELLS; g++) if (this.outside(g)) this.wood[g] = Math.max(0, this.rawGrown[g] - (felled?.[g] ?? 0));
    // Trees felled here that the database has counted by now.
    for (const [i, cut] of this.cuts) if ((felled?.[i] ?? 0) >= cut.base + cut.n) this.cuts.delete(i);
  }

  /**
   * Trees standing on a cell of the hall's reach now, the ones just felled
   * here aside. Past the border, none where road is planned or laid (those
   * go with the road) or where another country is.
   */
  treesAt(i: number): number {
    if (this.outside(i)) {
      const w = reachWay(i);
      if (this.ways[w] || this.outForeign[w]) return 0;
    }
    const cut = this.cuts.get(i);
    if (cut && this.lastMs - cut.at > CONFIRM_MS) this.cuts.delete(i);
    const felled = this.data.felled?.[i] ?? 0;
    const pending = cut && this.cuts.has(i) ? Math.max(0, cut.base + cut.n - felled) : 0;
    return Math.max(0, this.wood[i] - pending);
  }

  /** Whether the server keeps what the foresters plant and the saplings they dig: only then do they plant (else the trees would go again, and the saplings come back). */
  get groveOn(): boolean {
    return this.data.grove !== undefined && this.data.dug !== undefined;
  }

  /** Saplings dug from the wild trees of a cell of the hall's reach, the ones just dug here and not yet in the database too. */
  private dugAt(i: number): number {
    const dug = this.data.dug?.[i] ?? 0;
    const cut = this.digCuts.get(i);
    if (cut && this.lastMs - cut.at > CONFIRM_MS) this.digCuts.delete(i);
    return cut && this.digCuts.has(i) ? Math.max(dug, cut.base + cut.n) : dug;
  }

  /** Saplings left to take on a cell of the hall's reach: three a wild tree standing there, a third of its crown each (none while the server keeps no grove). */
  saplingsAt(i: number): number {
    return this.groveOn ? saplingsLeft(this.treesAt(i), this.dugAt(i), this.data.saplings ? MAX_CUT : OLD_MAX_CUT) : 0;
  }

  /** The sapling taken next on a cell: of the wood of the tree it is cut from (they are cut from the first tree on, three each, and felled from the last). */
  private nextSapling(i: number): number {
    const [dc, dr] = reachAt(i);
    return saplingOf(woodIndex(this.woodOf(dc, dr, cutTree(this.dugAt(i)))));
  }

  /** A sapling dug on a cell: counted here at once, until the database has it; which it is. */
  private digUp(cell: number): number {
    const kind = this.nextSapling(cell);
    const cut = this.digCuts.get(cell);
    if (cut) {
      cut.n++;
      cut.at = this.lastMs;
    } else this.digCuts.set(cell, { n: 1, base: this.data.dug?.[cell] ?? 0, at: this.lastMs });
    if (this.owner) this.woods.dug?.(cell, this.treesAt(cell));
    return kind;
  }

  /** Whether a grown tree the foresters planted stands on a cell, to be felled. */
  private ripeTree(i: number): boolean {
    return i < ZONE_CELLS && this.grove.wood[i] > 0 && this.grove.growth[i] >= 1;
  }

  /** Whether there is a tree to fell on a cell: a wild one, or a grown one the foresters planted. */
  private fellable(i: number): boolean {
    return this.treesAt(i) > 0 || this.ripeTree(i);
  }

  /** Whether any tree stands on a cell: a wild one, or one the foresters planted, grown or growing. */
  private woody(i: number): boolean {
    return this.treesAt(i) > 0 || (i < ZONE_CELLS && this.grove.wood[i] > 0);
  }

  /** Whether a young planted tree stands in the way of planned road or a home: its builders dig it up. */
  private sproutAt(i: number): boolean {
    return i < ZONE_CELLS && this.grove.wood[i] > 0 && this.grove.growth[i] < 1 && toClear(this.data.zones?.[i] ?? 0);
  }

  /** Whether there is a sapling to dig up on a cell. */
  private diggable(i: number): boolean {
    return this.saplingsAt(i) > 0 || this.sproutAt(i);
  }

  /** A planted tree is gone from a cell for good. */
  private uproot(i: number): void {
    this.grove.wood[i] = 0;
    this.grove.growth[i] = 0;
    this.groveChanged();
  }

  /** The log the tree felled next on a cell gives. */
  private logAt(i: number): number {
    return this.treesAt(i) > 0 ? this.woodAt(i) : logOf(this.grove.wood[i]);
  }

  /** Whether a sawmill's forester can plant on a cell: open flat ground in its reach, not its yard or round the town hall, with nothing on it or on its way there, and nothing marked. */
  private plantSpot(mill: Building, i: number): boolean {
    const zones = this.data.zones;
    if (!zones || zones[i] !== 0 || !this.flat[i] || this.grove.wood[i] || this.marks?.[i] || this.stock.kept[i] || this.stock.keptClear(mill, i)) return false;
    if (this.treesAt(i) > 0 || this.rocksAt(i) > 0 || this.stock.count(i) > 0 || this.stock.incoming[i] > 0) return false;
    const [dc, dr] = cellAt(i);
    return Math.abs(dc) > CLEARING || Math.abs(dr) > CLEARING;
  }

  /**
   * Boulders lying on a cell of the hall's reach now, the ones just mined
   * here aside: none where the country marked anything but road to lay
   * or plots for homes (nor there while they cannot be mined, or they would be in the way for good),
   * and past the border none where road is planned or laid or where another
   * country is.
   */
  rocksAt(i: number): number {
    const raw = this.rawRocks[i];
    if (!raw) return 0;
    if (this.outside(i)) {
      const w = reachWay(i);
      if (this.ways[w] || this.outForeign[w]) return 0;
    } else if (this.data.zones?.[i] && !(this.canMine && openGround(this.data.zones[i]))) return 0;
    return Math.max(0, raw - this.minedNow(i));
  }

  /** Whether the server keeps the boulders mined: only then are they mined (else they would lie there again, and again give stone). */
  private get canMine(): boolean {
    return this.data.mined !== undefined;
  }

  /** The log the k-th tree (from 0) on the cell at (dc, dr) from the town hall gives; oak for all until the server keeps logs of every wood. */
  private woodOf(dc: number, dr: number, k: number): number {
    if (!this.data.woods) return LOG;
    const col = wrapCol(this.hall.col + dc);
    const row = this.hall.row + dr;
    return woodOfTree(treeKindOf(col, row, this.code(col, row), Math.max(0, k)));
  }

  /** The log the next tree felled on a cell of the hall's reach gives (the last one standing goes first). */
  private woodAt(i: number): number {
    const [dc, dr] = reachAt(i);
    return this.woodOf(dc, dr, this.treesAt(i) - 1);
  }

  /** The stone the next boulder mined on a cell of the hall's reach gives (the last one lying goes first): sandstone or ordinary stone. */
  private stoneAt(i: number): number {
    const [dc, dr] = reachAt(i);
    const col = wrapCol(this.hall.col + dc);
    const row = this.hall.row + dr;
    return stoneOf(col, row, this.code(col, row), Math.max(0, this.rocksAt(i) - 1));
  }

  /** Boulders mined on a cell, the ones just mined here and not yet in the database too. */
  private minedNow(i: number): number {
    const mined = this.data.mined?.[i] ?? 0;
    const cut = this.rockCuts.get(i);
    if (!cut) return mined;
    if (this.lastMs - cut.at > CONFIRM_MS) {
      // The database never took it (the rules may not have it yet): it lies there again.
      this.rockCuts.delete(i);
      return mined;
    }
    return Math.max(mined, cut.base + cut.n);
  }

  /** Boulders mined that the database has counted by now are its to count. */
  private takeMined(): void {
    const mined = this.data.mined ?? null;
    for (const [i, cut] of this.rockCuts) if ((mined?.[i] ?? 0) >= cut.base + cut.n) this.rockCuts.delete(i);
  }

  /** Trees still standing within reach of the sawmill at `anchor`. */
  treesNear(anchor: number): number {
    const mill = this.building(anchor);
    if (!mill || mill.kind !== 'sawmill') return 0;
    let n = 0;
    for (const i of sawReach(this.data.zones, mill, this.data.stores?.fields)) n += this.treesAt(i);
    return n;
  }

  /** Things lying on a cell. */
  itemsAt(i: number): number {
    return this.stock.count(i);
  }

  /** What lies in the player's ruins on a cell of the hall's reach (see salvage.ts), by kind, in the order it lies. */
  lootAt(i: number): { kind: number; n: number }[] {
    const out: { kind: number; n: number }[] = [];
    for (const kind of lootKinds(this.loot, i)) {
      const row = out.find((r) => r.kind === kind);
      if (row) row.n++;
      else out.push({ kind, n: 1 });
    }
    return out;
  }

  /** What lies in one of the player's ruins as the people here have it (one picked up goes at once), if they reach it. */
  lootIn(ruinKey: string): Items | null {
    return this.loot?.ruins.find((r) => r.key === ruinKey)?.items ?? null;
  }

  /** What kinds of things lie on a cell, and how many of each, in the order they lie (none: nothing there). */
  thingsAt(i: number): { kind: number; n: number }[] {
    return this.stock.kindsAt(i).map((kind) => ({ kind, n: this.stock.amount(i, kind) }));
  }

  /** Things of each kind kept in the warehouses, brought to building sites and lying about elsewhere, and how many more the warehouses take. */
  stores(): { kept: number[]; loose: number[]; sites: number[]; room: number } {
    const { kept, loose, sites } = this.stock.totals();
    let room = 0;
    for (let i = 0; i < ZONE_CELLS; i++) if (this.stock.ground[i] === STORE_GROUND && !this.treesAt(i)) room += Math.max(0, STORE_STACK - this.stock.count(i));
    return { kept, loose, sites, room };
  }

  /**
   * What a building site (by its north-west cell) is built of: per kind of
   * thing, how many it takes and how many its builders have brought; null
   * when no building that takes anything is planned there.
   */
  materials(anchor: number): { kind: number; need: number; have: number }[] | null {
    for (const site of this.sites.values()) {
      if (site.anchor !== anchor || !site.need.length) continue;
      const out = new Map<number, { kind: number; need: number; have: number }>();
      site.cells.forEach((i, k) => {
        const kind = site.need[k];
        if (!kind) return;
        const row = out.get(kind) ?? { kind, need: 0, have: 0 };
        row.need += site.each ?? SITE_THINGS;
        row.have += Math.min(site.each ?? SITE_THINGS, this.stock.amount(i, kind));
        out.set(kind, row);
      });
      return [...out.values()];
    }
    return null;
  }

  /** The building site a cell is part of (a home, farm or sawmill to put up), or null. */
  siteAt(i: number): { kind: SiteKind; anchor: number } | null {
    for (const site of this.sites.values()) if (site.need.length && site.cells.includes(i)) return { kind: site.kind, anchor: site.anchor };
    return null;
  }

  /** A storey being put on the home at `anchor` (see storeys.ts): how many of the things it takes lie there, of how many, and how far its building is (0–1); null if none is. */
  storeyWork(anchor: number): { brought: number; need: number; progress: number } | null {
    for (const site of this.sites.values()) {
      if (site.kind !== 'storey' || site.anchor !== anchor) continue;
      const need = site.need.filter((kind) => kind > 0).length;
      const brought = site.need.filter((kind, k) => kind > 0 && this.stock.amount(site.cells[k], kind) >= SITE_THINGS).length;
      return { brought, need, progress: site.progress };
    }
    return null;
  }

  /** The ovens being built in the bakery at `anchor`, or taken apart (see ovens.ts): each by its cell in it, with the stones brought for it and how far the work is (0–1). */
  ovenWork(anchor: number): Map<number, { brought: number; progress: number }> {
    const out = new Map<number, { brought: number; progress: number }>();
    const b = this.building(anchor);
    for (const site of this.sites.values()) {
      if (site.shop !== anchor || !b) continue;
      out.set(b.cells.indexOf(site.anchor), { brought: site.need.length ? this.stock.amount(site.anchor, site.need[0]) : 0, progress: site.progress });
    }
    return out;
  }

  /** How far the builders are pulling down the building at `anchor` (0–1, of a home its top storey); null when it is not being pulled down. */
  razing(anchor: number): number | null {
    for (const site of this.sites.values()) if (site.kind === 'unbuild' && site.anchor === anchor) return site.progress;
    return null;
  }

  /** Whether anything was brought for a building site: a thing it takes lies on one of its cells. */
  private brought(site: SitePlan): boolean {
    return site.need.some((kind, k) => kind > 0 && this.stock.amount(site.cells[k], kind) > 0);
  }

  /** Whether everything a building site takes lies on its cells. */
  private stockedSite(site: SitePlan): boolean {
    return site.need.every((kind, k) => !kind || this.stock.amount(site.cells[k], kind) >= (site.each ?? SITE_THINGS));
  }

  /** Whether everything a building site takes lies on its cells as stored in the database (by the owner's browser). */
  private ownerStocked(site: SitePlan): boolean {
    const items = this.data.items;
    if (!site.need.length) return true;
    if (!items) return false;
    return site.need.every((kind, k) => !kind || amountOn(items, site.cells[k], kind) >= (site.each ?? SITE_THINGS));
  }

  /** Whether the workers of a working building carry what they make straight to the warehouse it is tied to (see Stock.carries). */
  carriesHome(anchor: number): boolean {
    const b = this.building(anchor);
    return !!b && this.stock.needFrom(b) !== null;
  }

  /** Things lying in a working building's yard (see Stock.yardCells); tied to warehouses, what it makes kept in those (`crops`: what a farm grows). */
  yardCount(anchor: number, crops: readonly number[] = [WHEAT]): number {
    const b = this.building(anchor);
    if (!b) return 0;
    let n = 0;
    const need = this.stock.needFrom(b);
    if (need) {
      const kinds = b.kind === 'farm' ? [...crops, GRAIN, MEAT] : isWorkshop(b.kind) ? outputsOf(b.kind) : WOODS;
      for (const [i, id] of this.stock.storeId.entries()) if (id && need.has(id)) for (const kind of kinds) n += this.stock.amount(i, kind);
      return n;
    }
    for (const i of this.stock.yardCells(b)) if (this.layout.at[i] < 0) n += this.stock.count(i);
    return n;
  }

  /** No room left for what a working building makes, by it or in the warehouse it is tied to: its work waits. */
  yardFull(anchor: number): boolean {
    const b = this.building(anchor);
    return !!b && this.stalled(b);
  }

  /** A sawmill's yard is full of logs while there are trees left to fell; a mill's or bakery's is full of what it makes while there is more to make it of. Of a building tied to a warehouse, that one is full (a farm's too, with wheat to cut). */
  private stalled(b: Building): boolean {
    if (b.kind === 'farm' && this.pastures(b).some((y) => (this.herds.pens.get(y.key)?.meat ?? 0) > 0) && this.planned(b.anchor, MEAT) > 0 && this.stock.yardOf(b, MEAT, this.blockFn) < 0) return true;
    if (b.kind === 'farm') return this.stock.carries(b, WHEAT) && (this.fields.get(b.anchor) ?? []).some((i) => this.crops.units[i] > 0) && !this.harvestRoom(b);
    if (isWorkshop(b.kind)) {
      const recipes = WORKSHOP_RECIPES[b.kind].filter(([, output]) => b.kind !== 'smithy' || !needsFire(output) || bakingOvens(this.ovens(b)).length);
      // Without an oven a bakery stands for want of that, not of room; so does a mill without millstones.
      if (needsOven(b.kind) && !this.ovens(b).length) return false;
      if (b.kind === 'mine') return this.mineState(b.anchor) !== FLOODED && this.kindsUnder(b).every((kind) => this.stock.yardOf(b, kind, this.blockFn) < 0);
      if (!recipes.length) return this.stock.yardOf(b, WORKSHOP_OUTPUT[b.kind], this.blockFn) < 0;
      // Full when nothing there is to work has room for what is made of it, and something there is.
      let any = false;
      for (const [input, output] of recipes) {
        if (this.stock.freeCount(input, (i) => !this.stock.fromInput(b, i)) <= 0) continue;
        if (this.stock.yardOf(b, output, this.blockFn) >= 0) return false;
        any = true;
      }
      return any;
    }
    if (WOODS.some((wood) => this.stock.yardOf(b, wood, this.blockFn) >= 0)) return false;
    let yardTrees = false;
    let trees = false;
    for (const i of sawReach(this.data.zones, b, this.data.stores?.fields)) {
      if (this.treesAt(i) <= 0) continue;
      trees = true;
      if (this.stock.inYard(b, i)) yardTrees = true;
    }
    return trees && (!yardTrees || this.stock.needFrom(b) !== null);
  }

  /** People who carry things for a living now. */
  get carriers(): number {
    let n = 0;
    for (const p of this.people) if (p.job === TRANSPORT) n++;
    return n;
  }

  /** Steps the town forward to `nowMs` (server milliseconds). */
  advance(nowMs: number): void {
    if (this.catchingUp) return;
    if (!this.started) {
      this.started = true;
      this.lastMs = nowMs;
      this.heardMs = nowMs;
      this.planJeep(nowMs);
      this.settle(nowMs);
      // Its people go on at once from where they were shown last.
      if (this.owner && (this.handed || this.hooks.lastLive) && this.catchUpIfDue(nowMs, 0) && !this.catchingUp) this.settle(nowMs);
      return;
    }
    const gap = Math.max(0, (nowMs - this.lastMs) / 1000);
    this.lastMs = nowMs;
    // Someone else's country while its owner is in the game: drawn as their browser shows it (see view), nothing worked out here.
    if (!this.owner && this.watching(nowMs, gap)) {
      this.settle(nowMs);
      this.restAll(this.nowSec);
      return;
    }
    // Someone else's country, once its things are in: its people have been about their work all along, not just come out of the town hall.
    if (!this.owner && !this.warmed && this.data.ready !== false && this.data.items !== undefined && this.data.clock !== undefined) {
      this.warmed = true;
      if (!this.jeep) {
        this.warmUp(nowMs);
        return;
      }
    }
    // The owner's people live through any time away; long gaps elsewhere (a country out of view) are not caught up on.
    if (!this.owner || !this.catchUpIfDue(nowMs, gap)) this.run(Math.min(GAP_SECONDS, gap), nowMs);
    if (this.owner) this.report();
  }

  /**
   * Someone else's country: whether it is drawn as whoever runs it shows it,
   * or waits for them. Once nobody has for long, its people carry on by
   * themselves from where they were seen last.
   */
  private watching(nowMs: number, gap: number): boolean {
    const live = this.liveNow(nowMs);
    const frames = this.data.live;
    const fresh = !!frames?.length && nowMs - frames[frames.length - 1].t <= LIVE_STALE;
    // Out of view for a while: whoever runs it is waited for anew.
    if (fresh || gap > GAP_SECONDS) {
      this.heardMs = nowMs;
      this.alone = false;
    }
    if (live) {
      this.warmed = true;
      return true;
    }
    if (this.data.awaited && !this.alone) {
      if (nowMs - this.heardMs < ALONE_AFTER * 1000) return true;
      this.alone = true;
    }
    if (this.fromLive) {
      this.fromLive = false;
      this.switched = true;
      this.stand();
    }
    return false;
  }

  /** Someone else's country, its frames gone: its people carry on from where they were shown last. */
  private stand(): void {
    const rows = new Map(this.shownRows().map((row) => [row[9], row]));
    for (const p of this.people) {
      const row = rows.get(p.id);
      if (!row) continue;
      this.release(p);
      p.place = NOWHERE;
      p.spot = -1;
      p.oven = -1;
      p.speed = p.ox = p.oy = p.cx = p.cy = p.side = 0;
      this.putBack(p, row);
    }
  }

  /** The people as shown last from the frames, as TownState.people has them. */
  private shownRows(): number[][] {
    return this.rowsOf(this.liveWalkers.map((w) => ({ id: w.id, x: w.x, y: w.y, job: w.job, load: w.load, work: w.work, inside: w.inside, beast: w.beast, more: w.more, lead: w.lead, ...this.posted.get(w.id) })));
  }
  /** Where those in the frame drawn last work and live, by number. */
  private readonly posted = new Map<number, { farm?: number; home?: number; pen?: number }>();

  /** People of a frame, as TownState.people has them. */
  private rowsOf(people: readonly LivePerson[]): number[][] {
    return people.map((w) => {
      const job = w.job === BOSS ? WORKERS : w.job === COMMANDER || w.job === GENERAL ? ARMY : w.job;
      let place = NOWHERE;
      if (w.inside > 0.5) {
        const b = this.builtAt(cellOfPoint(w.x, w.y));
        place = depthIn(HALL_BOX, 0, 0, w.x, w.y) > 0 ? HALL : (b?.anchor ?? NOWHERE);
      }
      return [w.x, w.y, 0, 1, job, job, w.load, place, w.farm ?? -1, w.id, w.beast ?? 0, w.more ?? 0, w.lead ?? 0, w.pen ?? -1, w.home ?? HALL];
    });
  }

  /** A frame (see live.ts) as what a page keeps of a town: its people and their work go on from there. */
  private stateOf(frame: LiveFrame): TownState {
    const sites: [string, number][] = [];
    const bars = new Map(frame.progress);
    for (const [key, site] of this.sites) {
      const done = site.kind === 'home' ? (frame.homes.find(([anchor, w, h]) => anchor === site.anchor && w === site.w && h === site.h)?.[3] ?? 0) : (bars.get(site.anchor) ?? 0);
      if (done > 0) sites.push([key, done]);
    }
    const felling: [number, number][] = [];
    const mining: [number, number][] = [];
    const outFelling: [number, number, number][] = [];
    const outLaid: [number, number, number][] = [];
    const place = (cell: number): Point => [wrapDx((cell % GRID_COLS) - this.hall.col), Math.floor(cell / GRID_COLS) - this.hall.row];
    const work = (list: [number, number][], cell: number, seconds: number) => {
      const [dc, dr] = place(cell);
      const g = reachIndex(dc, dr);
      if (g >= 0) list.push([g, seconds]);
      outFelling.push([dc, dr, seconds]);
    };
    for (const [cell, share] of frame.felling) work(felling, cell, share * CHOP_TREE);
    // (With no boulders: ground being surveyed.)
    for (const [cell, share, rocks] of frame.mining) if (rocks > 0) work(mining, cell, share * MINE_STONE);
    for (const [cell, share] of frame.ways) outLaid.push([...place(cell), share * Math.min(BUILD_ROAD, UNBUILD_ROAD)]);
    return { v: 1, at: frame.t, founded: this.data.founded, people: this.rowsOf(frame.people), sites, items: frame.itemsText, felling, mining, outFelling, outLaid };
  }

  /**
   * This town goes on from `old`, the same country as this page had it while
   * another browser ran it, or while it did itself: nobody moves for that.
   */
  takeOver(old: Town, nowMs: number): void {
    // Out of sight for a while: nobody would see them leap, and whoever ran it since knows better.
    const seen = nowMs - old.drawnMs < 1500;
    if (old.owner) this.handed = old.state();
    else if (old.fromLive && seen) this.handed = old.shownFrame(nowMs);
    else this.handed = old.handed;
    this.framesFrom = old.owner ? old.lastMs : old.framesFrom;
    if (!seen) return;
    this.drawnMs = old.drawnMs;
    for (const [id, at] of old.drawnAt) this.drawnAt.set(id, at);
    this.switched = true;
    if (this.owner) return;
    this.liveWalkers = (old.owner ? old.walkers : old.liveWalkers).map((w) => ({ ...w, prey: null, bob: 0, work: false }));
    for (const w of this.liveWalkers) this.liveAlpha.set(w.id, w.alpha);
    this.held = this.liveWalkers.length > 0;
  }

  /** What is shown now from the frames, as a frame of this moment. */
  private shownFrame(nowMs: number): LiveFrame | null {
    const live = this.liveNow(nowMs);
    if (!live) return null;
    const byId = new Map(this.liveWalkers.map((w) => [w.id, w]));
    return {
      ...live.a,
      t: nowMs,
      people: live.a.people.map((p) => {
        const w = byId.get(p.id);
        return w ? { ...p, x: w.x, y: w.y } : p;
      }),
    };
  }

  /**
   * People drawn from somewhere else than before (this browser took their
   * country on, or left it to another, or frames were missed) go over to
   * where they are now instead of leaping there.
   */
  private glide(walkers: Walker[], live: boolean, nowMs: number): void {
    const gone = (nowMs - this.drawnMs) / 1000;
    const { drawnAt, glides } = this;
    if (gone < 0 || gone > 1.5) {
      drawnAt.clear();
      glides.clear();
    } else {
      for (const [id, off] of glides) {
        const len = Math.hypot(off[0], off[1]);
        const left = len - Math.max(GLIDE_PACE, 1.5 * len) * gone;
        if (left <= 0.01) glides.delete(id);
        else {
          off[0] *= left / len;
          off[1] *= left / len;
        }
      }
      if (live || this.switched) {
        const most = 0.25 + 4 * PACE * gone;
        for (const w of walkers) {
          const was = drawnAt.get(w.id);
          if (!was) continue;
          const off = glides.get(w.id);
          const dx = was[0] - w.x;
          const dy = was[1] - w.y;
          const leap = Math.hypot(dx - (off?.[0] ?? 0), dy - (off?.[1] ?? 0));
          if (leap <= (this.switched ? 0.05 : most)) continue;
          if (Math.hypot(dx, dy) > GLIDE_MOST) glides.delete(w.id);
          else glides.set(w.id, [dx, dy]);
        }
      }
    }
    // (Nobody is there yet while the time away is still being lived through.)
    if (walkers.length) this.switched = false;
    this.drawnMs = nowMs;
    if (walkers.length < drawnAt.size) drawnAt.clear();
    for (const w of walkers) {
      const off = glides.get(w.id);
      if (off) {
        w.x += off[0];
        w.y += off[1];
      }
      const at = drawnAt.get(w.id);
      if (at) {
        at[0] = w.x;
        at[1] = w.y;
      } else drawnAt.set(w.id, [w.x, w.y]);
    }
  }

  /**
   * Someone else's country, first seen: its people live through the last
   * LIVE_TAIL seconds step by step, as the owner's browser has its own do
   * after time away (see goOn), so that they are out at their work, in
   * their homes and about the town, as if the page had been open all along.
   * At most WARM_MS milliseconds go on it.
   */
  private warmUp(nowMs: number): void {
    const started = performance.now();
    let left = LIVE_TAIL;
    while (left > 1e-4 && performance.now() - started < WARM_MS) {
      const h = Math.min(LIVE_CHUNK, left);
      left -= h;
      this.run(h, nowMs - left * 1000);
    }
    if (left > 1e-4) this.run(GAP_SECONDS, nowMs);
  }

  /** Steps everyone forward `seconds` up to `endMs` (server milliseconds), a tenth of a second at a time. */
  private run(seconds: number, endMs: number): void {
    let dt = seconds;
    while (dt > 1e-4) {
      const h = Math.min(0.1, dt);
      dt -= h;
      this.clock += h;
      this.plans = 0;
      if (this.groundStale) this.reground();
      else if (this.walkStale) this.buildWalk();
      this.settle(endMs - dt * 1000);
      for (const p of this.people) this.step(p, h);
      this.grow(h);
      this.growTrees(h);
      this.growPens();
      this.measure();
      this.steer(h);
      this.makeRoom(h);
      this.shoveThings();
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
    // The same objects every frame, filled in afresh: a view is drawn at once and not kept.
    const walkers = this.walkers;
    const n = this.people.length;
    const now = nowMs / 1000;
    for (let k = 0; k < n; k++) {
      const p = this.people[k];
      const moving = (p.doing.kind === 'walk' || p.doing.kind === 'catch') && p.speed > 0.05;
      const w = (walkers[k] ??= { x: 0, y: 0, job: p.job, load: 0, work: false, alpha: 0, inside: 0, bob: 0, size: 1, pale: 0, hunger: 0, sleepy: 0, asleep: false, id: -1, health: HEALTH, beast: 0, more: 0, lead: 0 });
      // Children are smaller, and everyone whitens with age.
      const age = now - p.born;
      w.size = age < GROW_UP ? sizeAt(age) : 1;
      w.pale = p.born > -Infinity ? palenessAt(age, p.life) : 0;
      w.hunger = hungerAt(p.fed, now);
      w.sleepy = p.sleepy;
      w.asleep = this.inBed(p);
      w.id = p.id;
      w.health = healthAt(p.fed, p.wound, now);
      w.x = p.x + p.ox + p.cx;
      w.y = p.y + p.oy + p.cy;
      w.job = this.isBoss(p) ? BOSS : this.isGeneral(p) ? GENERAL : this.isCommander(p) ? COMMANDER : p.job;
      w.load = p.load;
      w.beast = p.beast;
      w.more = p.more;
      w.lead = p.lead;
      w.pen = p.pen;
      w.prey = p.doing.kind === 'catch' ? p.chase : null;
      w.victim = p.victim;
      w.work = WORKING.has(p.doing.kind);
      w.alpha = p.alpha;
      w.inside = Math.min(1, this.depth(p.x, p.y) / 0.12);
      w.bob = moving ? Math.abs(Math.sin(p.walked * Math.PI * 2.4)) * Math.min(1, p.speed / PACE) : 0;
    }
    walkers.length = n;
    const { progress, homeSites, wayProgress, felling, mining } = this.shown;
    progress.clear();
    wayProgress.clear();
    felling.clear();
    mining.clear();
    let f = 0;
    const fell = (cell: number, done: number, trees: number) => {
      const it = (this.shown.fells[f++] ??= { share: 0, trees: 0 });
      it.share = Math.min(1, done / CHOP_TREE);
      it.trees = trees;
      felling.set(cell, it);
    };
    let k = 0;
    for (const site of this.sites.values()) {
      if (site.kind === 'home') {
        const h = (homeSites[k++] ??= { anchor: 0, w: 0, h: 0, progress: 0 });
        h.anchor = site.anchor;
        h.w = site.w;
        h.h = site.h;
        h.progress = site.progress;
      } else if (site.progress > 0) progress.set(site.anchor, site.progress);
    }
    homeSites.length = k;
    const mapCell = (dc: number, dr: number) => (this.hall.row + dr) * GRID_COLS + wrapCol(this.hall.col + dc);
    for (const [w, done] of this.wayLaid) {
      const [dc, dr] = this.wayCell(w);
      wayProgress.set(mapCell(dc, dr), Math.min(1, done / this.wayWorkTime(w)));
    }
    // A tree shows how far it is felled from the first stroke of the axe.
    // A planted tree too (no wild trees standing there: the bar goes over it, in the middle of the cell).
    for (const [i, done] of this.chopDone) {
      const trees = this.treesAt(i);
      if (done <= 0 || (trees <= 0 && !this.ripeTree(i))) continue;
      const [dc, dr] = reachAt(i);
      fell(mapCell(dc, dr), done, trees);
    }
    // So does a boulder being mined.
    let m = 0;
    const mine = (cell: number, done: number, rocks: number) => {
      const it = (this.shown.mines[m++] ??= { share: 0, rocks: 0 });
      it.share = Math.min(1, done / MINE_STONE);
      it.rocks = rocks;
      mining.set(cell, it);
    };
    for (const [w, done] of this.wayChopDone) {
      const { trees, rocks } = this.wayLoadAt(w);
      if (done <= 0) continue;
      const [dc, dr] = this.wayCell(w);
      if (trees > 0) fell(mapCell(dc, dr), done, trees);
      else if (rocks > 0) mine(mapCell(dc, dr), done, rocks);
    }
    for (const [i, done] of this.mineDone) {
      const rocks = this.rocksAt(i);
      if (done <= 0 || rocks <= 0) continue;
      const [dc, dr] = reachAt(i);
      mine(mapCell(dc, dr), done, rocks);
    }
    // And the ground being surveyed.
    for (const [i, done] of this.drillDone) {
      if (done <= 0 || !this.toSurvey(i)) continue;
      const [dc, dr] = cellAt(i);
      const cell = mapCell(dc, dr);
      if (!mining.has(cell)) mining.set(cell, { share: Math.min(1, done / SURVEY_SECONDS), rocks: 0 });
    }
    // The dead, where they lie.
    const dead = this.shown.dead;
    let c = 0;
    for (const body of this.corpses) {
      if (body.until <= now) continue;
      const at = (dead[c++] ??= [0, 0]);
      at[0] = body.x;
      at[1] = body.y;
    }
    dead.length = c;
    const live = this.owner ? null : this.liveNow(nowMs);
    // Held as they were, or nobody yet, while whoever runs the country is waited for.
    const waiting = !this.owner && !live && !!this.data.awaited && !this.alone;
    if (live) {
      this.showLive(live, nowMs);
      this.held = false;
      this.fromLive = true;
    } else if (waiting && !this.held && !this.fromLive) this.liveWalkers.length = 0;
    const others = live || waiting;
    // (Those held stand where they are drawn already.)
    if (!waiting) this.glide(others ? this.liveWalkers : walkers, !!live, nowMs);
    else this.drawnMs = nowMs;
    return {
      walkers: others ? this.liveWalkers : walkers,
      progress,
      homeSites,
      dead,
      lived: this.livedIn(),
      jeep: this.jeepView(nowMs),
      door: this.ground.door.side,
      items: this.stock.items,
      posts: this.posts(others ? this.liveWalkers : null),
      crops: this.crops,
      things: this.stock,
      wayProgress,
      felling,
      mining,
    };
  }

  /** Someone else's country: the frames from its owner's browser to draw between now, while they keep coming (null once the owner is gone, or if none came). */
  private liveNow(nowMs: number): { a: LiveFrame; b: LiveFrame; s: number } | null {
    let frames = this.data.live;
    if (frames?.length && frames[0].t <= this.framesFrom) frames = frames.filter((f) => f.t > this.framesFrom);
    const last = frames?.length ? frames[frames.length - 1].t : -Infinity;
    if (!frames || nowMs - last > (this.data.awaited && !this.alone ? LIVE_HOLD : LIVE_STALE)) {
      this.playing = null;
      return null;
    }
    if (this.playing === null || nowMs !== this.playedMs) this.playing = playAt(this.playing, this.playedMs, nowMs, last);
    this.playedMs = nowMs;
    return framesAt(frames, this.playing);
  }

  /**
   * Someone else's country as its owner's browser shows it, a moment ago:
   * its people where they were (moving smoothly from one frame to the next),
   * the work as far along, and the things where they lay. Who they are (how
   * old, how hungry) is as this browser has it.
   */
  private showLive({ a, b, s }: { a: LiveFrame; b: LiveFrame; s: number }, nowMs: number): void {
    const now = nowMs / 1000;
    const byId = new Map<number, Person>();
    for (const p of this.people) byId.set(p.id, p);
    const next = new Map<number, LivePerson>();
    for (const q of b.people) next.set(q.id, q);
    const out = this.liveWalkers;
    const alpha = new Map<number, number>();
    let n = 0;
    const span = Math.max(1, b.t - a.t) / 1000;
    for (const from of a.people) {
      const to = next.get(from.id) ?? from;
      const x = from.x + (to.x - from.x) * s;
      const y = from.y + (to.y - from.y) * s;
      const speed = Math.hypot(to.x - from.x, to.y - from.y) / span;
      const fade = Math.min(1, (this.liveAlpha.get(from.id) ?? 0) + 0.05);
      alpha.set(from.id, fade);
      this.posted.set(from.id, { farm: from.farm, home: from.home, pen: from.pen });
      const p = byId.get(from.id);
      const age = p ? now - p.born : Infinity;
      const w = (out[n++] ??= { x: 0, y: 0, job: 0, load: 0, work: false, alpha: 0, inside: 0, bob: 0, size: 1, pale: 0, hunger: 0, sleepy: 0, asleep: false, id: -1, health: HEALTH, beast: 0, more: 0, lead: 0 });
      w.x = x;
      w.y = y;
      w.job = (s < 0.5 ? from.job : to.job) as Job;
      w.load = s < 0.5 ? from.load : to.load;
      w.beast = (s < 0.5 ? from.beast : to.beast) ?? 0;
      w.more = (s < 0.5 ? from.more : to.more) ?? 0;
      w.lead = (s < 0.5 ? from.lead : to.lead) ?? 0;
      w.pen = from.pen;
      const [fled, flees] = [from.prey, to.prey];
      w.prey = fled ? { ...fled, ...(flees ? { x: fled.x + (flees.x - fled.x) * s, y: fled.y + (flees.y - fled.y) * s, turn: Math.atan2(flees.y - fled.y, flees.x - fled.x) } : {}) } : null;
      w.victim = (s < 0.5 ? from.victim : to.victim) ?? null;
      w.work = s < 0.5 ? from.work : to.work;
      w.inside = from.inside + (to.inside - from.inside) * s;
      w.alpha = fade;
      w.size = p && age < GROW_UP ? sizeAt(age) : 1;
      w.pale = p && p.born > -Infinity ? palenessAt(age, p.life) : 0;
      w.hunger = p ? hungerAt(p.fed, now) : 0;
      w.sleepy = p?.sleepy ?? 0;
      w.asleep = !!p && w.inside > 0.5 && this.asleep(p, now);
      w.id = from.id;
      w.health = p ? healthAt(p.fed, p.wound, now) : HEALTH;
      w.bob = speed > 0.1 ? Math.abs(Math.sin(nowMs / 1000 * Math.PI * 2.4 * PACE)) * Math.min(1, speed / PACE) : 0;
    }
    out.length = n;
    this.liveAlpha = alpha;
    const { progress, homeSites, wayProgress, felling, mining } = this.shown;
    progress.clear();
    wayProgress.clear();
    felling.clear();
    mining.clear();
    // Work goes on smoothly from one frame to the next too (where it is under way in both).
    const later = (list: readonly (readonly number[])[], key: number, at = 1) => {
      for (const row of list) if (row[0] === key) return row[at];
      return undefined;
    };
    const along = (from: number, to: number | undefined) => (to === undefined || to < from ? from : from + (to - from) * s);
    for (const [cell, done] of a.progress) progress.set(cell, along(done, later(b.progress, cell)));
    homeSites.length = 0;
    for (const [anchor, w, h, done] of a.homes) homeSites.push({ anchor, w, h, progress: along(done, later(b.homes, anchor, 3)) });
    for (const [cell, done] of a.ways) wayProgress.set(cell, along(done, later(b.ways, cell)));
    for (const [cell, share, trees] of a.felling) felling.set(cell, { share: along(share, later(b.felling, cell)), trees });
    for (const [cell, share, rocks] of a.mining) mining.set(cell, { share: along(share, later(b.mining, cell)), rocks });
    // The things as they lay then (the database's own record comes a little later, and is taken up as it changes).
    if (a.items && a.itemsText !== this.liveItems) {
      this.liveItems = a.itemsText;
      this.stock.items = a.items.slice();
      this.groundStale = true;
    }
  }

  /**
   * The owner's browser: what it shows of its country now, in the
   * database's form (see live.ts), for everyone else to draw it from.
   */
  liveText(nowMs: number): string {
    const view = this.view(nowMs);
    const mapProgress = (m: Map<number, number>) => [...m].map(([c, v]) => [c, v] as [number, number]);
    return encodeLive({
      t: nowMs,
      people: this.people.map((p, k) => {
        const w = view.walkers[k];
        return { id: p.id, x: w.x, y: w.y, job: w.job, load: w.load, work: w.work, inside: w.inside, beast: p.beast, more: p.more, lead: p.lead, farm: p.farm, home: p.home, pen: p.pen, prey: w.prey, victim: w.victim };
      }),
      homes: view.homeSites.map((h) => [h.anchor, h.w, h.h, h.progress] as [number, number, number, number]),
      progress: mapProgress(view.progress),
      ways: mapProgress(view.wayProgress),
      felling: [...view.felling].map(([c, f]) => [c, f.share, f.trees] as [number, number, number]),
      mining: [...view.mining].map(([c, m]) => [c, m.share, m.rocks] as [number, number, number]),
      itemsText: encodeItems(this.stock.items),
    });
  }

  /** True while an async Web Worker offline catch-up is currently running. */
  private catchingUp = false;
  /** Progress (0–1) and total duration (seconds) of an in-flight async offline catch-up. */
  catchUpShare = 0;
  catchUpSeconds = 0;

  /** In the owner's browser: the time away has been lived through, and the people are where they would be now. */
  get caughtUp(): boolean {
    return this.caught && !this.catchingUp;
  }

  /** When this town was last stepped to (server milliseconds). */
  get steppedAt(): number {
    return this.lastMs;
  }

  /** How many people live here now. */
  get count(): number {
    return this.people.length;
  }

  /** How many people live here now, and how many of them are grown up (they take jobs) or still children. */
  census(): { living: number; adults: number; children: number } {
    let children = 0;
    for (const p of this.people) if (!this.grown(p)) children++;
    return { living: this.people.length, adults: this.people.length - children, children };
  }

  /** Whether people here are born, grow old and die: the server keeps who was born when (and the game is not tried out with a fixed crowd). */
  get folkOn(): boolean {
    return this.data.folk !== undefined && crowdSize() === null;
  }

  /** Who was born when, as this browser has it (see folk.ts); null when nothing is kept. */
  get folkState(): Folk | null {
    return this.folk;
  }

  /** The numbers (see folk.ts) of those who live in homes; the rest live in the town hall. */
  get housedIds(): Set<number> {
    const out = new Set<number>();
    for (const p of this.people) if (p.home !== HALL) out.add(p.id);
    return out;
  }

  /** The numbers of those who have the work they were born for (see callings.ts), as they are shown here. */
  get calledIds(): Set<number> {
    const out = new Set<number>();
    const shown = new Map(!this.owner && this.fromLive ? this.liveWalkers.map((w) => [w.id, w.job]) : []);
    for (const p of this.people) {
      const farm = (shown.has(p.id) ? this.posted.get(p.id)?.farm : undefined) ?? p.farm;
      if (atCalling(p.calling, shown.get(p.id) ?? p.job, farm >= 0 ? this.building(farm)?.kind : undefined)) out.add(p.id);
    }
    return out;
  }

  /** What the grown-ups here were born to do: how many for each thing. */
  get born(): Map<Calling, number> {
    return bornFor(this.people.filter((p) => this.grown(p)).map((p) => p.calling));
  }

  /** What the grown-ups here without the work they were born for were born to do: how many for each thing. */
  get uncalled(): Map<Calling, number> {
    const called = this.calledIds;
    return bornFor(this.people.filter((p) => this.grown(p) && !called.has(p.id)).map((p) => p.calling));
  }

  /** Whether person `id` lives in barracks. */
  bunks(id: number): boolean {
    const home = this.people.find((p) => p.id === id)?.home ?? HALL;
    return home !== HALL && this.building(home)?.kind === 'barracks';
  }

  /** Food (loaves of bread and fish) the country has (in warehouses and wherever they lie), as this browser has it. */
  get bread(): number {
    return breadIn(this.stock.items);
  }

  /** That food by kind: loaves of bread, baked fish, baked potatoes, baked meat. */
  get foods(): { bread: number; fish: number; potatoes: number; meat: number } {
    const items = this.stock.items;
    return { bread: totalOf(items, BREAD), fish: totalOf(items, BAKED_FISH), potatoes: totalOf(items, BAKED_POTATO), meat: totalOf(items, BAKED_MEAT) };
  }

  /** Raw fish, potatoes and meat waiting for a bakery's oven: not eaten as they are. */
  get raw(): number {
    return totalOf(this.stock.items, FISH) + totalOf(this.stock.items, POTATO) + totalOf(this.stock.items, MEAT);
  }

  /** Whether people here need food: their births are kept, and the server keeps their meals. */
  get hungerOn(): boolean {
    return this.folkOn && this.data.meals !== undefined;
  }

  /**
   * Gives the people as this browser has them until when each is full (see
   * feedFrom): as the database keeps it, and never less than `own` had it
   * (meals eaten here not stored yet). Nothing where nobody needs food.
   */
  private fedUp(own: Folk | null = null): void {
    this.mealsSeen = this.data.meals;
    if (!this.folk) return;
    if (!this.hungerOn) {
      delete this.folk.fed;
      delete this.folk.wounds;
      delete this.folk.floor;
      return;
    }
    const founded = this.data.founded;
    feedFrom(this.folk, this.data.meals ?? null, fedFloorOf(founded === null ? null : founded / 1000), own);
    this.feedDue = -Infinity;
  }

  /** Whether someone is grown up, and takes a job. */
  private grown(p: Person): boolean {
    return this.nowSec - p.born >= GROW_UP;
  }

  /** How many people there are, children too (everyone needs a cell of home): as many as live here, or the founders while nobody's births are kept. */
  private headcount(): number {
    return this.folkOn ? (this.folk ? this.people.length : Math.max(this.people.length, BASE_PEOPLE)) : population();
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

  /** How many workers fill the slots of the farm or sawmill at `anchor` now. */
  workersAt(anchor: number): number {
    let n = 0;
    for (const p of this.people) if (p.farm === anchor && p.job === WORKERS) n++;
    return n;
  }

  /** Workers in no working building's slot now: they gather what the player marked (see gatherWork). */
  freeWorkers(): number {
    let n = 0;
    for (const p of this.people) if (p.job === WORKERS && p.farm < 0) n++;
    return n;
  }

  /** Every working building with the workers in its slots now and those wanted, in building order. */
  posts(liveWalkers?: readonly Walker[] | null): Post[] {
    const workers = new Map<number, number>();
    const working = new Set<number>();
    if (liveWalkers) {
      for (const b of this.layout.buildings) {
        if (b.planned || (b.kind !== 'mill' && b.kind !== 'bakery' && b.kind !== 'smithy')) continue;
        const outKinds = outputsOf(b.kind);
        for (const w of liveWalkers) {
          if (w.inside > 0.3 && outKinds.includes(w.load) && w.x >= b.dc && w.x <= b.dc + b.w && w.y >= b.dr && w.y <= b.dr + b.h) {
            working.add(b.anchor);
            break;
          }
        }
      }
    }
    for (const p of this.people) {
      if (p.farm >= 0 && p.job === WORKERS) workers.set(p.farm, (workers.get(p.farm) ?? 0) + 1);
      if (!liveWalkers && p.doing.kind === 'inside' && p.doing.building >= 0 && p.load > 0) {
        const b = this.building(p.doing.building);
        if (b && (b.kind === 'mill' || b.kind === 'bakery' || b.kind === 'smithy') && outputsOf(b.kind).includes(p.load)) {
          working.add(b.anchor);
        }
      }
    }
    // A miller or a baker inside with what they are making.
    for (const p of this.people) {
      if (p.doing.kind !== 'inside' || p.place < 0 || p.place === HALL) continue;
      const b = this.building(p.place);
      if (b && (b.kind === 'mill' || b.kind === 'bakery' || b.kind === 'smithy') && outputsOf(b.kind).includes(p.load)) working.add(b.anchor);
    }
    const out: Post[] = [];
    for (const b of this.layout.buildings) {
      if (!isWorkplace(b.kind) || b.planned) continue;
      const boss = this.crew?.bosses.has(b.anchor) ?? false;
      const hired = this.crew?.hired.get(b.anchor) ?? 0;
      const want = isDoomed(b, this.doomedFn) ? 0 : this.playerWants(b) + hired;
      // A sawmill with trees to fell and no room left round it for the logs; a mill or bakery with no room left for what it makes.
      const stalled = want > 0 && this.stalled(b);
      const post: Post = { anchor: b.anchor, kind: b.kind, w: b.w, h: b.h, workers: workers.get(b.anchor) ?? 0, want, stalled, working: working.has(b.anchor), ...(boss ? { boss } : {}), ...(boss || hired ? { hired } : {}), trouble: this.troubleAt(b.anchor), ...(b.kind === 'district' && !this.officeAt(b.anchor).headed ? { headless: true } : {}), ...(b.kind === 'mine' && this.mineState(b.anchor) === FLOODED ? { flooded: true, pumped: Math.min(1, (this.pumpDone.get(b.anchor) ?? 0) / PUMP_SECONDS) } : {}) };
      if ((post.working && (needsOven(b.kind) || b.kind === 'smithy')) || b.kind === 'farm') {
        // An oven burns, and millstones turn, while somebody stands at them with what comes out; a farm's thresher goes while somebody threshes.
        const baked = needsOven(b.kind) || b.kind === 'smithy' ? outputsOf(b.kind) : [GRAIN];
        const bakers = (liveWalkers ?? this.people).filter((w) => baked.includes(w.load));
        post.baking = this.ovens(b)
          .filter((o) => {
            const [x, y] = bakerSpot(b, o);
            return bakers.some((w) => Math.abs(w.x - x) < 0.12 && Math.abs(w.y - y) < 0.12);
          })
          .map((o) => o.k);
      }
      const pens = this.pensOf(b);
      if (pens.length) post.pens = pens.map(({ key, pen }) => ({ ...copyPen(pen), key, wounds: this.woundsOn(key), out: liveWalkers ? this.outOf(key, pen, liveWalkers) : this.penOut(key) }));
      out.push(post);
    }
    return out;
  }

  /** Everyone by id: where they are, their job and the one they are given, their home and workplace, what they do and carry (for tests). */
  snapshot(): {
    id: number;
    x: number;
    y: number;
    job: Job;
    want: Job;
    home: number;
    farm: number;
    inside: boolean;
    work: boolean;
    chop: number;
    deal: string;
    load: number;
    beast: number;
    more: number;
    lead: number;
  }[] {
    return this.people.map((p) => ({
      id: p.id,
      x: p.x,
      y: p.y,
      job: p.job,
      want: p.want,
      home: p.home,
      farm: p.farm,
      inside: this.depth(p.x, p.y) > 0,
      work: WORKING.has(p.doing.kind),
      chop: p.doing.kind === 'chop' ? p.doing.cell : -1,
      deal: p.deal,
      load: p.load,
      beast: p.beast,
      more: p.more,
      lead: p.lead,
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

  // Time away, and storing what was done

  /**
   * In the owner's browser: once everything stored has loaded, its people
   * live through the time since the country was last worked on (from where
   * the page left them, when it kept that), and through any gap between two
   * steps longer than a moment (a hidden tab). True when that stepped the
   * town up to `nowMs`.
   */
  private catchUpIfDue(nowMs: number, gap: number): boolean {
    if (!this.caught) {
      if (this.data.ready === false) return false;
      this.caught = true;
      if (this.data.border) this.offices = new Offices([...(this.data.seats ?? [])].map(([anchor, at]) => [anchor, at / 1000] as const));
      const clock = this.data.clock;
      let since = typeof clock === 'number' ? clock : null;
      // What the page kept when it last closed, unless the country was worked on elsewhere since.
      const saved = this.resumeState();
      if (saved && saved.founded === this.data.founded && (since === null || saved.at >= since - RESUME_SLACK_MS)) {
        this.resumeWork(saved);
        since = saved.at;
        this.scatterDue = false;
      } else this.resumeData = null;
      const seconds = Math.max(Math.min(GAP_SECONDS, gap), since !== null ? (nowMs - since) / 1000 : 0);
      if (this.folkOn) this.startFolk(nowMs / 1000 - seconds);
      this.goOn(seconds, nowMs);
      if (!this.catchingUp) {
        this.clockAt = this.clock;
        this.hooks.onClock?.();
      }
      return true;
    }
    if (gap <= GAP_SECONDS) return false;
    this.goOn(gap, nowMs);
    return true;
  }

  /**
   * The owner's browser, about to live through the time since `at` (server
   * seconds): who was born when as stored, or the founders (arriving then)
   * when nothing is kept yet; children are born from then on.
   */
  private startFolk(at: number): void {
    const stored = this.data.folk ?? null;
    this.folkSeen = stored;
    const own = this.folk;
    if (stored && (!this.folk || nextId(stored) >= nextId(this.folk))) this.folk = copyFolk(stored);
    if (!this.folk) {
      this.folk = founders(at);
      this.hooks.onFolk?.(encodeFolk(this.folk));
    }
    this.fedUp(own);
    this.folkDue = -Infinity;
    this.bornAt = at;
  }

  /**
   * The owner's people live through `seconds` gone by unseen, up to `nowMs`:
   * the most recent of it step by step, just as if the page had stayed open
   * (so everyone is where they would be, at what they would be doing), and
   * anything before that via discrete-event agent simulation (in a Web Worker
   * when available so the UI stays smooth).
   */
  private goOn(seconds: number, nowMs: number): void {
    const live = seconds <= LIVE_AWAY ? seconds : LIVE_TAIL;
    const coarse = seconds - live;
    const from = nowMs / 1000 - seconds;
    if (coarse > 1 && this.hooks.catchUpAsync) {
      const payload = this.buildWorkerAway(from);
      // What was there as the reckoning started: the player may mark more (road, homes) while it runs.
      const base = { zones: payload.zones, ways: payload.ways ? payload.ways.values.slice() : null };
      this.catchingUp = true;
      this.catchUpShare = 0;
      this.catchUpSeconds = seconds;
      void this.hooks
        .catchUpAsync(payload, coarse, (share) => {
          this.catchUpShare = share;
        })
        .then(
          (after) => {
            this.catchingUp = false;
            this.catchUpShare = 1;
            this.applyCatchUp(after, from, coarse, base);
            this.placeAgents(after.agents, nowMs / 1000 - live);
            this.hooks.refresh?.();
            this.runLiveTail(live, nowMs, seconds, after.report);
            this.lastMs = nowMs;
            this.clockAt = this.clock;
            this.hooks.onClock?.();
          },
          (err) => {
            console.error('Async offline catch-up failed:', err);
            this.catchingUp = false;
            const after = this.catchUp(coarse, from);
            this.placeAgents(after.agents, nowMs / 1000 - live);
            this.hooks.refresh?.();
            this.runLiveTail(live, nowMs, seconds, after.report);
            this.lastMs = nowMs;
            this.clockAt = this.clock;
            this.hooks.onClock?.();
          },
        );
      return;
    }
    let report: OfflineReport | undefined;
    if (coarse > 1) {
      const after = this.catchUp(coarse, from);
      report = after.report;
      this.placeAgents(after.agents, nowMs / 1000 - live);
      this.hooks.refresh?.();
    }
    this.runLiveTail(live, nowMs, seconds, report);
  }

  /** Runs the final `live` seconds step-by-step so people smoothly walk into the live frame. */
  private runLiveTail(live: number, nowMs: number, totalSeconds: number, report?: OfflineReport): void {
    const started = performance.now();
    let left = live;
    while (left > 1e-4) {
      const h = Math.min(LIVE_CHUNK, left);
      left -= h;
      this.run(h, nowMs - left * 1000);
      this.hooks.refresh?.();
      if (performance.now() - started > LIVE_AWAY_MS) break;
    }
    if (left > 1) {
      const tail = this.catchUp(left, nowMs / 1000 - left);
      if (!report) report = tail.report;
    }
    if (totalSeconds >= 1) this.hooks.onAway?.(totalSeconds, report);
  }

  /**
   * The road past the border to lay or take up for the time away reckoning: the cells
   * people can get to from the town hall, nearest by way first, with what is
   * on them, and which of them the logs are carried home from (all of them).
   */
  private awayWays(): NonNullable<Away['ways']> | null {
    if (!this.wayPlanned.length) return null;
    if (this.walkStale) this.buildWalk();
    const door = wayOf(this.ground.door.cell);
    const { dist } = spread(this.walkCost, door, -1, this.space);
    // Road to take up comes after, the furthest first: the road to the rest of it stands meanwhile.
    const doomed = (w: number) => this.ways[w] === WAY_DOOMED;
    const cells = this.wayPlanned.filter((w) => dist[w] < Infinity).sort((a, b) => Number(doomed(a)) - Number(doomed(b)) || (doomed(a) ? dist[b] - dist[a] : dist[a] - dist[b]));
    if (!cells.length) return null;
    const loads = cells.map((w) => this.wayLoadAt(w));
    return {
      rocks: Uint8Array.from(loads, (l) => l.rocks),
      extra: Uint8Array.from(loads, (l) => (l.trees + l.rocks > MAX_LEFT ? 1 : 0)),
      cells: cells.map((w) => this.wayCell(w)),
      values: Uint8Array.from(cells, (w) => this.ways[w]),
      home: new Uint8Array(cells.length).fill(1),
    };
  }

  /** Trees growing on each cell of the hall's reach for the time away: past the border none where road is (its trees go with it) or another country. */
  private awayGrown(): Uint8Array {
    const out = this.rawGrown.slice();
    for (let g = CORE_CELLS; g < REACH_CELLS; g++) {
      if (!this.outside(g)) continue;
      const w = reachWay(g);
      if (this.ways[w] || this.outForeign[w]) out[g] = 0;
    }
    return out;
  }

  /** Where wild wheat grows for the time away, likewise. */
  private awayWild(): Uint8Array {
    const out = this.wild.slice();
    for (let g = CORE_CELLS; g < REACH_CELLS; g++) {
      if (!this.outside(g)) continue;
      const w = reachWay(g);
      if (this.ways[w] || this.outForeign[w]) out[g] = 0;
    }
    return out;
  }

  /** Boulders lying on each cell of the hall's reach for the time away, before any were mined: none where they do not count now (see rocksAt). */
  private awayRocks(): Uint8Array {
    const out = this.rawRocks.slice();
    const zones = this.data.zones;
    if (zones) for (let i = 0; i < ZONE_CELLS; i++) if (!openGround(zones[i])) out[i] = 0;
    for (let g = CORE_CELLS; g < REACH_CELLS; g++) {
      if (!this.outside(g)) continue;
      const w = reachWay(g);
      if (this.ways[w] || this.outForeign[w]) out[g] = 0;
    }
    return out;
  }

  /** Saplings dug per cell of the hall's reach for the time away: as stored, with the ones just dug here. */
  private awayDug(): Uint8Array {
    const out = new Uint8Array(REACH_CELLS);
    if (this.data.dug) out.set(this.data.dug.subarray(0, REACH_CELLS));
    for (const [i, cut] of this.digCuts) out[i] = Math.max(out[i], Math.min(4, cut.base + cut.n));
    return out;
  }

  /** What the time away reckoning needs to know to lay the land the offices of the border give. */
  private awayBorder(): Pick<Away, 'border' | 'seats'> {
    return this.data.border && this.offices ? { border: this.data.border, seats: [...this.offices.active] } : {};
  }

  /** The flat ground and how good it is for fields, past the border too: for a city whose land may grow while nobody watches. Null where it cannot. */
  private awayGround(): { version: number; land: Uint8Array | null; flat: Uint8Array; fert: Float32Array } | null {
    if (!this.data.border) return null;
    if (this.wideGround?.version === this.landVersion && this.wideGround.land === (this.data.land ?? null)) return this.wideGround;
    const flat = this.flat.slice();
    const fert = this.fert.slice();
    for (let i = CORE_CELLS; i < ZONE_CELLS; i++) {
      if (!this.outside(i)) continue;
      const [dc, dr] = cellAt(i);
      const code = this.code(wrapCol(this.hall.col + dc), this.hall.row + dr);
      if (code < 1 || code > 3 || this.foreignAt(dc, dr)) continue;
      flat[i] = 1;
      fert[i] = fertility(this.hall.col + dc, this.hall.row + dr, this.code);
    }
    return (this.wideGround = { version: this.landVersion, land: this.data.land ?? null, flat, fert });
  }
  private wideGround: { version: number; land: Uint8Array | null; flat: Uint8Array; fert: Float32Array } | null = null;

  /** The offices of the border, in the browser that runs the country (see districts.ts). */
  private offices: Offices | null = null;

  /** Looks which offices of the border somebody runs; the land goes with them. */
  private lookAtOffices(): void {
    if (!this.offices || !this.data.border || this.catchingUp) return;
    const built = new Set<number>();
    for (const b of this.layout.buildings) if (b.kind === 'district' && !b.planned && !isDoomed(b, this.doomedFn)) built.add(b.anchor);
    if (!built.size && !this.offices.active.size) return;
    const heads = new Map<number, Person>();
    for (const p of this.people) if (p.job === WORKERS && built.has(p.farm)) heads.set(p.farm, p);
    const inside = (p: Person) => p.doing.kind === 'inside' && p.doing.building === p.farm;
    if (this.offices.look(this.nowSec, built, (anchor) => heads.has(anchor), (anchor) => inside(heads.get(anchor)!))) this.hooks.onSeats?.(new Set(this.offices.active.keys()), this.nowSec);
  }

  /** How an office of the border does, for its window and the sign over it: whether it gives its land, whether somebody has its post, and how long (seconds) the land is kept without anybody (null: not running out). */
  officeAt(anchor: number): { active: boolean; headed: boolean; left: number | null } {
    return {
      active: this.offices ? this.offices.active.has(anchor) : !!this.data.seats?.has(anchor),
      headed: this.people.some((p) => p.job === WORKERS && p.farm === anchor),
      left: this.offices?.left(anchor, this.nowSec) ?? null,
    };
  }

  /** Builds a plain-data snapshot of the town suitable for sending to the offline Web Worker. */
  private buildWorkerAway(from: number): WorkerAway {
    const felled = new Uint8Array(REACH_CELLS);
    if (this.data.felled) felled.set(this.data.felled.subarray(0, REACH_CELLS));
    for (const [i, cut] of this.cuts) felled[i] = Math.max(felled[i], Math.min(4, cut.base + cut.n));
    const mined = new Uint8Array(REACH_CELLS);
    if (this.data.mined) mined.set(this.data.mined.subarray(0, REACH_CELLS));
    for (const [i, cut] of this.rockCuts) mined[i] = Math.max(mined[i], Math.min(9, cut.base + cut.n));
    const reachCode = new Uint8Array(REACH_CELLS);
    for (let g = 0; g < REACH_CELLS; g++) {
      const [dc, dr] = reachAt(g);
      reachCode[g] = this.code(wrapCol(this.hall.col + dc), this.hall.row + dr);
    }
    const ways = this.awayWays();
    let waysCodes: Uint8Array | undefined;
    if (ways) {
      waysCodes = new Uint8Array(ways.cells.length);
      for (let k = 0; k < ways.cells.length; k++) {
        const [dc, dr] = ways.cells[k];
        waysCodes[k] = this.code(wrapCol(this.hall.col + dc), this.hall.row + dr);
      }
    }
    const wide = this.awayGround();
    const quotas: [number, [number, number][]][] = [];
    for (const [sid, m] of this.stock.quotas) quotas.push([sid, [...m.entries()]]);
    return {
      zones: this.data.zones ? this.data.zones.slice() : null,
      land: this.data.land ?? null,
      ...this.awayBorder(),
      felled,
      items: this.stock.items.slice(),
      staff: this.data.staff ? [...this.data.staff.entries()] : null,
      jobs: this.data.jobs ? { ...this.data.jobs } : null,
      people: this.headcount(),
      seed: hashString(this.hall.key),
      grown: this.awayGrown(),
      flatMask: wide ? wide.flat : this.flat.slice(),
      reachCode,
      hallCol: this.hall.col,
      hallRow: this.hall.row,
      woods: this.data.woods === true,
      door: this.ground.door.cell,
      crops: copyCrops(this.crops),
      fert: wide ? wide.fert : this.fert.slice(),
      wild: this.awayWild(),
      potato: this.potato.slice(),
      stores: { ids: this.stock.storeId.slice(), quotas, binds: [...this.stock.binds.entries()], doors: [...(this.data.stores?.doors ?? new Map()).entries()], fields: [...(this.data.stores?.fields ?? new Map()).entries()], storeys: [...(this.data.stores?.storeys ?? new Map()).entries()], ovens: [...(this.data.stores?.ovens ?? new Map()).entries()], surveys: [...(this.data.stores?.surveys ?? new Map()).entries()] },
      gather: this.marks ? this.marks.slice() : null,
      loot: this.loot ? copyLoot(this.loot) : null,
      ways,
      waysCodes,
      rocks: this.canMine ? this.awayRocks() : undefined,
      mined,
      reach: this.workable().slice(),
      mixed: this.data.mixed === true,
      looks: this.data.looks ? this.data.looks.slice() : null,
      grove: this.groveOn ? copyGrove(this.grove) : undefined,
      dug: this.groveOn ? this.awayDug() : undefined,
      saplings: this.data.saplings === true,
      folk: this.folkOn && this.folk ? copyFolk(this.folk) : undefined,
      key: this.hall.key,
      start: from,
      ruins: this.data.ruins === true,
      capture: this.data.capture ?? null,
      war: this.data.war ?? null,
      night: this.awayNight(),
      herds: this.awayHerds(),
      plans: this.awayPlans(),
      orders: this.data.orders === true,
      city: this.awayCity(),
      trade: this.awayTrade(),
      offers: this.awayOffers(),
      deals: this.awayDeals(),
    };
  }

  private awayOffers(): Away['offers'] {
    return this.data.trade?.size ? [...this.data.trade].map(([id, offers]) => [id, [...offers]]) : undefined;
  }

  /** What the trade warehouses are to have, and what was agreed with other countries, for the time away reckoning. */
  private awayTrade(): Away['trade'] {
    return this.stock.trade.size ? [...this.stock.trade].map(([id, kinds]) => [id, [...kinds]]) : undefined;
  }
  private awayDeals(): Away['deals'] {
    const out = [...this.deals.values()].filter((d) => d.way.stands.length && (owing(d) || owed(d)));
    return out.length ? out.map(({ way, ...d }) => ({ ...d, length: way.length })) : undefined;
  }

  /** The animals, for the time away reckoning (undefined while there are none to look after). */
  private awayHerds(): Away['herds'] {
    if (!this.herdsOn || (!this.data.herds?.plans.size && !this.herds.orders.length && !this.awayCity()?.can.herds)) return undefined;
    const pens: [number, PenPlan, Pen, boolean][] = [];
    // Those still being built too: they may be done meanwhile.
    for (const [key, plan] of this.data.herds?.plans ?? [])
      if (this.building(farmOfPen(key))?.kind === 'farm') pens.push([key, plan, copyPen(fitPen(this.herds.pens.get(key), plan)), this.isForeign(key, plan.species)]);
    const ok = this.workable();
    return {
      pens,
      parts: this.data.herds?.parts,
      caught: this.herds.caught.map((c) => ({ ...c })),
      orders: this.herds.orders.map((o) => ({ ...o })),
      wounds: this.herds.wounds.map((w) => ({ ...w })),
      wild: this.herdsNear()
        .filter(({ herd, g }) => ok[g] && !this.herdGone(herd, g))
        .map(({ herd, g }) => ({ herd, g })),
      land: this.homeLand,
    };
  }

  /** The production plans, for the time away reckoning (undefined where nothing is counted). */
  private awayPlans(): Away['plans'] {
    return this.data.plans ? { col: this.hall.col, plans: [...this.data.plans.plans], made: copyTally(this.made), first: this.data.plans.first, ...(this.hooks.onDeeds ? { deeds: [...(this.deeds?.kept ?? this.data.plans.deeds ?? [])] } : {}) } : undefined;
  }

  /** When people sleep, for the time away reckoning (null: never). */
  private awayNight(): Away['night'] {
    return this.data.nights ? { col: this.hall.col, from: upUntil(this.data.founded) } : null;
  }

  /** Moves live people onto the cells their offline agents ended up on at `at` (server seconds), for seamless continuation: whoever sleeps then, into bed. */
  private placeAgents(agents: OfflineAgent[] | undefined, at: number): void {
    this.restAll(at);
    if (!agents?.length) return;
    const byId = new Map<number, OfflineAgent>();
    for (const a of agents) byId.set(a.id, a);
    for (const p of this.people) {
      const a = byId.get(p.id);
      if (!a) continue;
      if (this.asleep(p, at)) {
        this.putToBed(p);
        continue;
      }
      if (p.job === STEWARD) {
        [p.x, p.y] = this.takeSpot(p, HALL);
        p.doing = { kind: 'inside', building: HALL, until: this.clock + 8 + this.rand() * 12 };
        continue;
      }
      if (a.cell >= 0 && a.cell < ZONE_CELLS && this.flat[a.cell] === 1) {
        p.place = NOWHERE;
        p.spot = -1;
        [p.x, p.y] = jitter(middle(a.cell), this.rand, 0.35);
        this.idle(p, this.rand() * 1.5);
      }
    }
  }

  /** Works out what got done in `seconds` from `from` (server seconds) synchronously, and applies it. */
  private catchUp(seconds: number, from: number): CaughtUp {
    const zones = this.data.zones;
    const felled = new Uint8Array(REACH_CELLS);
    if (this.data.felled) felled.set(this.data.felled.subarray(0, REACH_CELLS));
    for (const [i, cut] of this.cuts) felled[i] = Math.max(felled[i], Math.min(4, cut.base + cut.n));
    const mined = new Uint8Array(REACH_CELLS);
    if (this.data.mined) mined.set(this.data.mined.subarray(0, REACH_CELLS));
    for (const [i, cut] of this.rockCuts) mined[i] = Math.max(mined[i], Math.min(9, cut.base + cut.n));
    const ways = this.awayWays();
    const base = { zones: zones ? zones.slice() : null, ways: ways ? ways.values.slice() : null };
    const wide = this.awayGround();
    const after = catchUp(
      {
        zones,
        land: this.data.land ?? null,
        ...this.awayBorder(),
        felled,
        items: this.stock.items,
        staff: this.data.staff ?? null,
        jobs: this.data.jobs,
        people: this.headcount(),
        seed: hashString(this.hall.key),
        grown: this.awayGrown(),
        flat: (i) => (wide?.flat ?? this.flat)[i] === 1,
        door: this.ground.door.cell,
        crops: this.crops,
        fert: wide?.fert ?? this.fert,
        wild: this.awayWild(),
      potato: this.potato.slice(),
        stores: { ids: this.stock.storeId, quotas: this.stock.quotas, binds: this.stock.binds, doors: this.data.stores?.doors, fields: this.data.stores?.fields, storeys: this.data.stores?.storeys, ovens: this.data.stores?.ovens, surveys: this.data.stores?.surveys },
        underAt: (b, dry) => (dry ? this.dryUnder(b) : this.underOf(b)),
        gather: this.marks,
        loot: this.loot,
        ways,
        rocks: this.canMine ? this.awayRocks() : undefined,
        mined,
        reach: this.workable().slice(),
        woodAt: this.data.woods ? (dc, dr, k) => this.woodOf(dc, dr, k) : undefined,
        stoneAt: (dc, dr, k) => {
          const col = wrapCol(this.hall.col + dc);
          const row = this.hall.row + dr;
          return stoneOf(col, row, this.code(col, row), Math.max(0, k));
        },
        mixed: this.data.mixed === true,
        looks: this.data.looks ?? null,
        grove: this.groveOn ? this.grove : undefined,
        dug: this.groveOn ? this.awayDug() : undefined,
        saplings: this.data.saplings === true,
        folk: this.folkOn && this.folk ? this.folk : undefined,
        key: this.hall.key,
        start: from,
        ruins: this.data.ruins === true,
        capture: this.data.capture ?? null,
        war: this.data.war ?? null,
        night: this.awayNight(),
        herds: this.awayHerds(),
        plans: this.awayPlans(),
        orders: this.data.orders === true,
        city: this.awayCity(),
        trade: this.awayTrade(),
        offers: this.awayOffers(),
        deals: this.awayDeals(),
      },
      seconds,
    );
    this.applyCatchUp(after, from, seconds, base);
    return after;
  }

  /** Applies the result of offline catch-up (sync or from Web Worker) to this town and persists it. */
  private applyCatchUp(after: CaughtUp, from: number, seconds: number, base: { zones: ZoneGrid | null; ways: Uint8Array | null }): void {
    // What sleeps on lost land is in what comes back, too (it may have woken, or something else may have fallen asleep).
    const asleep = this.data.border?.asleep;
    if (asleep) base.zones = covered(base.zones ?? new Uint8Array(ZONE_CELLS), asleep);
    let border: Pick<TownData, 'land' | 'border'> = {};
    let awake = (zones: ZoneGrid | null) => zones;
    if (after.border && this.data.border) {
      this.offices = new Offices(after.border.seats.map((anchor) => [anchor, this.offices?.active.get(anchor) ?? from + seconds] as const));
    }
    const tellSeats = () => after.border && this.hooks.onSeats?.(new Set(after.border.seats), from + seconds);
    const land = after.border ? after.border.land : (this.data.land ?? null);
    if (asleep || land !== (this.data.land ?? null)) {
      awake = (zones) => {
        border = { land, border: { ...this.data.border!, asleep: zones && asleepZones(zones, land) } };
        return zones && awakeZones(zones, land);
      };
    }
    const grown = land !== (this.data.land ?? null);
    if (after.changed.zones) {
      // Only the cells the time away changed, and only where the player has not changed them since it was set going: what they marked meanwhile stays.
      const now = asleep ? covered(this.data.zones ?? new Uint8Array(ZONE_CELLS), asleep) : this.data.zones;
      const zones = now ? now.slice() : new Uint8Array(ZONE_CELLS);
      const edits: NonNullable<CaughtUp['zoneEdits']> = [];
      for (let i = 0; i < zones.length; i++) {
        const was = base.zones?.[i] ?? 0;
        const to = after.zones[i];
        if (to === was || (now?.[i] ?? 0) !== was) continue;
        zones[i] = to;
        edits.push({ index: i, from: was, to });
      }
      after.zones = zones;
      after.zoneEdits = edits;
      if (!edits.length) after.changed.zones = false;
    }
    if (after.deeds) {
      this.deeds = new DeedBook(after.deeds.kept);
      if (after.deeds.changes.size) this.hooks.onDeeds?.(after.deeds.changes);
    }
    // Nobody left meanwhile: the country fell then (told once the rest of the catching up is stored).
    const fell = after.fell !== null && this.fellAt === null ? after.fell : null;
    if (fell !== null) this.fellAt = fell;
    // Children are born from where the reckoning got to on.
    if (this.folkOn) this.bornAt = Math.max(this.bornAt, from + seconds);
    const changed = after.changed;
    // Mines flooded or pumped dry, and ground surveyed: stored with the rest of the catching up.
    for (const [anchor, state] of after.mines ?? []) {
      this.mineHere.set(anchor, state);
      this.pumpDone.delete(anchor);
    }
    for (const cell of after.surveyed ?? []) {
      this.surveyedHere.add(cell);
      this.drillDone.delete(cell);
    }
    if ((changed.folk || changed.meals) && after.folk) {
      // Stored with the rest of the catching up; everyone comes and goes as it has it in a moment.
      this.folk = after.folk;
      this.folkDue = -Infinity;
      this.feedDue = -Infinity;
    }
    if (!changed.zones && !changed.felled && !changed.items && !changed.crops && !changed.ways && !changed.gather && !changed.mined && !changed.grove && !changed.dug && !changed.herds && !changed.made && !grown && !after.mines?.length && !after.surveyed?.length) {
      tellSeats();
      // Only children born (or settlers come): stored by themselves.
      if (changed.folk && after.folk) this.hooks.onFolk?.(encodeFolk(after.folk));
      if (changed.meals && after.folk?.fed) this.hooks.onMeals?.(encodeMeals(after.folk));
      if (fell !== null) this.hooks.onFell?.(fell);
      return;
    }
    if (changed.grove && after.grove) {
      // Stored with the rest of the catching up.
      this.grove = after.grove;
      this.groveDirty = false;
      this.listGrove();
    }
    if (changed.made && after.made) {
      // Stored with the rest of the catching up.
      this.made = after.made;
      this.madeDirty = false;
    }
    if (changed.herds && after.herds) {
      // Stored with the rest of the catching up; a pen whose plan the player changed meanwhile fits itself to it.
      const now = this.herds.pens;
      this.herds = copyHerds(after.herds);
      for (const [anchor, pen] of now) if (!this.herds.pens.has(anchor)) this.herds.pens.set(anchor, pen);
      this.herdsDirty = false;
    }
    if (after.changed.loot) {
      // Stored with the rest of the catching up.
      this.loot = after.loot;
      this.salvages.clear();
    }
    if (after.changed.gather) {
      // Stored with the rest of the catching up.
      this.takeMarks(after.gather);
      this.marksDirty = false;
    }
    if (after.changed.ways && after.ways) {
      // The road as it got: stored with the rest, chunk by chunk.
      const chunks = new Map<number, string | null>();
      after.ways.cells.forEach(([dc, dr], k) => {
        const w = this.wayNode(dc, dr);
        const v = after.ways!.values[k];
        // The player redrew or cleared this cell while the time away was being worked out: theirs stands.
        if (base.ways && k < base.ways.length && this.ways[w] !== base.ways[k]) return;
        if (this.ways[w] === v) return;
        this.ways[w] = v;
        const id = this.putWay(w, v);
        if (id >= 0) chunks.set(id, null);
      });
      for (const id of chunks.keys()) {
        const chunk = this.wayChunks.get(id);
        chunks.set(id, anyWay(chunk) ? encodeChunk(chunk!) : null);
      }
      after.wayChunks = chunks;
      this.planWays();
    }
    for (const { id, p, t } of after.deals ?? []) {
      // Stored with the rest of the catching up.
      const d = this.deals.get(id);
      if (d) [d.p, d.t] = [Math.max(d.p, p), Math.max(d.t, t)];
    }
    this.stock.items = after.items;
    // What the player picked to sow while the time away was being worked out stands.
    const picked = this.crops.next;
    this.crops = after.crops;
    this.cropsDirty = picked.some((v, i) => v !== after.crops.next[i]);
    this.crops.next = picked;
    this.harvests.clear();
    this.gathers.clear();
    this.salvages.clear();
    this.plantings.clear();
    this.plants.clear();
    this.digs.clear();
    this.stock.forget();
    this.chops.clear();
    this.chopDone.clear();
    this.mines.clear();
    this.mineDone.clear();
    this.wayChops.clear();
    this.wayChopDone.clear();
    this.wayLaid.clear();
    this.wayExtra.clear();
    for (const p of this.people) {
      p.from = -1;
      p.to = -1;
      p.fetch = p.toKind = 0;
      this.release(p);
    }
    this.groundStale = true;
    this.itemsDirty = false;
    // Everyone carries on in the country as it now is, with what got built and felled meanwhile (the database has it too once that is stored).
    if (changed.zones || changed.felled || changed.mined || changed.dug || grown) {
      const zones = awake(changed.zones ? after.zones : asleep ? covered(this.data.zones ?? new Uint8Array(ZONE_CELLS), asleep) : this.data.zones);
      this.digCuts.clear();
      this.sync(
        {
          ...this.data,
          zones,
          ...border,
          felled: changed.felled ? after.felled : this.data.felled,
          mined: changed.mined ? after.mined : this.data.mined,
          dug: changed.dug && after.dug ? after.dug : this.data.dug,
        },
        this.landVersion,
      );
    }
    this.orderAt = this.clock + ORDER_EVERY;
    tellSeats();
    this.hooks.onCatchUp?.(after);
    if (fell !== null) this.hooks.onFell?.(fell);
  }

  /** In the owner's browser: things moved about are reported now and then, and so is the time worked up to. */
  private report(): void {
    if (!this.caught || this.catchingUp) return;
    if (this.marked.length && this.clock - this.marksSwept >= 1) {
      this.marksSwept = this.clock;
      this.sweepMarks();
    }
    if (this.marksDirty && this.marks) {
      this.marksDirty = false;
      this.hooks.onGather?.(this.marks.slice());
    }
    if (this.itemsDirty && this.clock - this.itemsReported >= ITEMS_EVERY) {
      this.itemsDirty = false;
      this.itemsReported = this.clock;
      this.hooks.onItems?.(this.stock.items.slice());
    }
    if (this.cropsDirty && this.clock - this.cropsReported >= CROPS_EVERY) {
      this.cropsDirty = false;
      this.cropsReported = this.clock;
      this.hooks.onCrops?.(encodeCrops(this.crops, this.data.zones));
    }
    if (this.groveDirty && this.groveOn && this.clock - this.groveReported >= CROPS_EVERY) {
      this.groveDirty = false;
      this.groveReported = this.clock;
      this.hooks.onGrove?.(encodeGrove(this.grove));
    }
    if (this.herdsOn && (this.herdsDirty ? this.clock - this.herdsReported >= CROPS_EVERY : this.herds.pens.size > 0 && this.clock - this.herdsReported >= PENS_STORED)) {
      this.herdsDirty = false;
      this.herdsReported = this.clock;
      this.hooks.onHerds?.(encodeHerds(this.herds, this.nowSec * 1000));
    }
    if (this.madeDirty && this.data.plans && this.clock - this.madeReported >= CROPS_EVERY) {
      this.madeDirty = false;
      this.madeReported = this.clock;
      // Of buildings no longer there nothing is kept.
      for (const anchor of this.made.made.keys()) if (!this.building(anchor)) this.made.made.delete(anchor);
      for (const cell of this.made.fuel?.keys() ?? []) if (this.builtAt(cell)?.kind !== 'bakery') this.made.fuel!.delete(cell);
      for (const anchor of this.made.parts?.keys() ?? []) if (this.building(anchor)?.kind !== 'smithy') this.made.parts!.delete(anchor);
      this.hooks.onMade?.(encodeTally(this.made));
    }
    if (this.clock - this.clockAt >= CLOCK_EVERY) {
      this.clockAt = this.clock;
      this.hooks.onClock?.();
    }
  }

  // Population, homes and jobs

  private planJeep(nowMs: number): void {
    const founded = this.data.founded;
    if (founded === null || nowMs - founded > 30_000) return;
    // Through the woods if there is no other way.
    this.jeep = planJeep(this.ground, hashString(this.hall.key)) ?? planJeep(groundOf(this.hall, this.data.zones, this.code, undefined, undefined, this.data.land ?? null), hashString(this.hall.key));
  }

  /** Brings in the founders as they arrive, has people take on the jobs they are given, and sends workers to the farms that want them. */
  private settle(nowMs: number): void {
    this.nowSec = nowMs / 1000;
    if (this.homeward >= 0 && this.clock >= this.homeward) {
      this.homeward = -1;
      this.walkStale = true;
      this.version++;
    }
    const t = this.data.founded === null ? Infinity : (nowMs - this.data.founded) / 1000;
    let added = false;
    // People to be put back where the page left them come once the country's data is in, straight there.
    const holding = !this.caught && (this.owner && !this.jeep && this.data.ready === false && !!this.hooks.lastLive ? true : this.resumeState() !== null);
    if (this.folkOn) {
      // Born, grown up and dead as the record has it.
      if (!holding && this.liveOn(this.nowSec, t)) added = true;
    } else {
      for (let id = this.people.length; id < population() && !holding; id++) {
        const p = this.spawn(id, t);
        if (!p) break;
        this.people.push(p);
        added = true;
      }
    }
    if (this.caught && this.resumeData) {
      this.resumeData = null;
      this.resumeRows = null;
    }
    if (added) {
      this.reindex();
      // Homes for everyone (more or fewer of them now), and who lives where.
      if (this.folkOn) this.planWork();
      else this.house();
      this.unsettled = true;
    }
    if (this.corpses.length && this.corpses.some((body) => body.until <= this.nowSec)) this.corpses = this.corpses.filter((body) => body.until > this.nowSec);
    this.takeOut();
    // Jobs and slots change rarely: shared out again when they do, and once a second besides.
    if (!this.unsettled && this.clock < this.settleAt) return;
    this.unsettled = false;
    this.settleAt = this.clock + 1;
    this.garrison = garrisons(this.layout, this.data.staff, this.doomedFn);
    this.jobs = withArmy(this.data.jobs, this.garrison);
    // Only the grown-ups take jobs.
    const own = allJobCounts(this.census().adults, this.jobs);
    this.commanders = commanded(this.layout, this.data.plans?.plans, this.doomedFn);
    this.recruits = musterOf(own, this.garrison, this.commanders, Math.max(this.data.alarms?.length ?? 0, levy(this.census().adults, this.data.war, nowMs)), this.muster, this.clock);
    const jobs = mustered(own, this.recruits);
    const beds = bedsIn(this.layout, this.data.stores?.ovens, this.doomedFn);
    const abed = bunked(beds, own, this.garrison, this.commanders);
    if (abed !== this.bunkedNow) {
      this.bunkedNow = abed;
      this.planWork();
    }
    this.reckon(nowMs);
    this.crew = this.crewNow(jobs);
    // Until the steward knows what there is to do, everyone goes on as they are.
    if (!jobs[STEWARD] || this.chores) {
      this.assign(this.crew?.jobs ?? jobs);
      this.staffing();
    }
    this.lookAtOffices();
    this.writeDeeds();
    this.standGuard();
    // Whoever became a soldier, or is one no more, may live elsewhere now.
    if (beds.size) this.house();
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
      } else if (!p.load) {
        this.release(p);
        this.think(p);
      }
    }
    // (Not while they are still held back, see above: nobody is here yet.)
    if (this.scatterDue && !holding && this.data.ready !== false) {
      this.scatterDue = false;
      const founded = this.data.founded;
      if (founded === null || nowMs - founded > 60_000) this.scatter();
    }
  }

  /**
   * Brings the people in line with who was born when (see folk.ts), at `now`
   * (server seconds; `t` seconds since the founding): the owner's browser
   * has children born first, as they are due. True when anyone came or went.
   */
  private liveOn(now: number, t: number): boolean {
    const stored = this.data.folk ?? null;
    if (!this.owner) this.othersBirths(now, stored);
    else if (stored !== this.folkSeen || this.data.meals !== this.mealsSeen) {
      this.folkSeen = stored;
      // The database's, unless this browser's own is further on (its children not stored yet).
      const own = this.folk;
      if (stored && (!this.folk || nextId(stored) >= nextId(this.folk))) this.folk = copyFolk(stored);
      this.fedUp(own);
      this.folkDue = -Infinity;
    }
    if (this.owner && this.caught && this.folk && now - this.bornAt >= 1) this.births(now);
    if (this.owner && this.caught && this.folk?.fed && now >= this.feedDue) this.feed(now);
    if (now >= this.mealsDue && this.folk?.fed) this.storeMeals();
    if (this.owner && this.caught && this.folk?.wounds?.size && now >= this.nurseDue) this.nurse(now);
    if (now < this.folkDue) return false;
    return this.reconcile(now, t);
  }

  /**
   * Someone else's country: who was born when as stored and, while its
   * player is away, the children born since they left, as their browser
   * reckons them when they come back (see reckonBirths, and catchUp for at
   * most how long), so that everyone sees the same people meanwhile. Taken
   * up afresh whenever the database's record or the time the country was
   * last worked on changes.
   */
  private othersBirths(now: number, stored: Folk | null): void {
    const clock = typeof this.data.clock === 'number' ? this.data.clock / 1000 : null;
    if (stored !== this.folkSeen || clock !== this.clockSeen || this.data.meals !== this.mealsSeen || this.data.items !== this.breadSeen) {
      this.folkSeen = stored;
      this.clockSeen = clock;
      this.folk = stored ? copyFolk(stored) : null;
      this.fedUp();
      this.bornAt = clock ?? Infinity;
      this.folkDue = -Infinity;
      // The bread its people have to eat while their player is away: what the database has (nothing more is baked meanwhile).
      this.breadSeen = this.data.items;
      this.food = { bread: breadIn(this.data.items), ate: 0 };
    }
    if (!this.folk || clock === null || now - clock < AWAY_AFTER) return;
    const to = Math.min(now, clock + MAX_AWAY);
    if (to - this.bornAt < 1) return;
    const { homes, room } = this.housing();
    const ate = this.food.ate;
    const joy = this.joyLater(this.data.items, this.food);
    if (reckonBirths(this.folk, this.hall.key, this.bornAt, to, homes, room, joy, this.folk.fed ? this.food : undefined) || this.food.ate !== ate) this.folkDue = -Infinity;
    this.bornAt = to;
  }

  /**
   * The owner's browser: the children born since births were last looked
   * at, one whenever one was due (couples living in homes, room in the
   * residential zone). Stored at once. A country left with nobody falls
   * (told once); where the server keeps no ruins, settlers come instead.
   */
  private births(now: number): void {
    const f = this.folk!;
    const from = this.bornAt;
    this.bornAt = now;
    const c = censusOf(f, this.hall.key, now);
    if (c.living) {
      const { homes, room } = this.housing();
      const couples = couplesOf(parentsOf(c), homes);
      if (!couples || !roomForChild(c.living, c.old, room)) return;
      // The happier they are, the sooner the next one comes.
      const housed = this.housedIds;
      const called = this.calledIds;
      const joy = joyAt(f, this.hall.key, now, (k) => housed.has(f.first + k), { kinds: kindsIn(this.stock.items), foreign: captureGrief(this.data.capture, now * 1000) }, (id) => called.has(id));
      if (!bear(f, from, now, couples * birthPace(joy), room, c.living, c.old)) return;
    } else if (this.data.ruins) {
      if (this.fellAt === null) {
        this.fellAt = extinctAt(f, this.hall.key, now) ?? now;
        this.hooks.onFell?.(this.fellAt);
      }
      return;
    } else newSettlers(f, now);
    prune(f, this.hall.key, now);
    this.folkDue = -Infinity;
    this.hooks.onFolk?.(encodeFolk(f));
  }

  /**
   * The owner's browser: those who are hungry at `now` (server seconds), or
   * about to be, are to go and eat, the hungriest first, as many as there is
   * food for (see eatWork). Those off with an army eat from the country's
   * food where they are. Looked at again when the next one gets hungry, or in
   * a while while some are.
   */
  private feed(now: number): void {
    const f = this.folk!;
    const hungry = hungryAt(f, this.hall.key, now + EAT_AHEAD);
    this.toEat.clear();
    if (hungry.length) {
      const here = new Map(this.people.map((p) => [p.id, p]));
      let food = FOODS.reduce((n, kind) => n + this.stock.freeCount(kind), 0);
      if (!food && this.stock.foodNear(...this.ground.door.out)) food = hungry.length;
      for (const k of hungry) {
        const id = f.first + k;
        const p = here.get(id);
        if (p && p.doing.kind === 'walk' && p.doing.then.kind === 'eat') {
          this.toEat.add(id);
          continue;
        }
        if (food <= 0) break;
        if (p && !this.out.has(id)) {
          if ((this.noMeal.get(id) ?? -Infinity) > this.clock) continue;
          this.toEat.add(id);
        } else {
          if (f.fed![k] > now) continue;
          const meal = this.stock.foodNear(...this.ground.door.out);
          if (!meal || !this.stock.take(meal.cell, meal.kind)) break;
          this.moved(meal.cell);
          this.fill(id);
        }
        food--;
      }
    }
    this.feedDue = hungry.length ? now + FEED_AGAIN : nextHunger(f, now + EAT_AHEAD) - EAT_AHEAD;
  }

  /** Someone has eaten: full from now on, and stored in a moment. */
  private fill(id: number): void {
    const f = this.folk;
    const k = f ? id - f.first : -1;
    this.toEat.delete(id);
    if (!f?.fed || k < 0 || k >= f.fed.length) return;
    haveMeal(f, k, this.nowSec, this.housedIds.has(id));
    this.folkDue = -Infinity;
    this.mealsDue = Math.min(this.mealsDue, this.nowSec + MEALS_EVERY);
  }

  private storeMeals(): void {
    this.mealsDue = Infinity;
    if (this.owner && this.caught) this.hooks.onMeals?.(encodeMeals(this.folk!));
  }

  /** Someone hungry goes to the food nearest them that nobody else is coming for, to eat it there; false when there is none they can get to. */
  private eatWork(p: Person): boolean {
    this.unclaimFor(p);
    for (let tries = 0; tries < 4; tries++) {
      const food = this.stock.foodNear(p.x, p.y, false, (i) => this.skipping(i));
      if (!food || !this.claimFor(p, food.cell, food.kind)) break;
      if (this.goNextTo(p, food.cell, { kind: 'eat', cell: food.cell })) return true;
      this.unclaimFor(p);
      this.skipCells.set(food.cell, this.clock + SKIP_SECONDS);
    }
    this.toEat.delete(p.id);
    this.noMeal.set(p.id, this.clock + EAT_SKIP);
    return false;
  }

  /** The owner's browser: the wounded who moved into a home, or out of one, heal at the other pace from `now` (server seconds) on. Stored at once. */
  private nurse(now: number): void {
    this.nurseDue = now + NURSE_EVERY;
    const f = this.folk!;
    let moved = false;
    for (const p of this.people) if (p.wound && moveWounded(f, p.id, now, p.home !== HALL)) moved = true;
    if (!moved) return;
    this.hooks.onMeals?.(encodeMeals(f));
    this.folkDue = -Infinity;
  }

  /** How the people here change in the `seconds` after `now` (server seconds) as things stand (see growthOver); null where nobody is born or dies. */
  growth(now: number, seconds: number): Growth | null {
    if (!this.folkOn || !this.folk) return null;
    const { homes, room } = this.housing();
    const food = { bread: this.bread, ate: 0 };
    return growthOver(this.folk, this.hall.key, now, now + seconds, homes, room, this.joyLater(this.stock.items, food), food);
  }

  /** How happy the people here are (see joyAt) as time goes by with nothing more baked: what there is to eat among `items` comes to fewer kinds as `food.bread` is eaten up. Nobody knows who lives where by then: the first of them have the homes, and who has the work of their calling goes by the places there are for it (see calledAt). */
  private joyLater(items: Items | null | undefined, food: { bread: number }): JoyOf {
    const { homes } = this.housing();
    const key = this.hall.key;
    const kinds = kindsIn(items);
    const jobs = withArmy(this.data.jobs, garrisons(this.layout, this.data.staff, this.doomedFn));
    const posts = this.layout.buildings.filter((b) => isWorkplace(b.kind) && !b.planned && !isDoomed(b, this.doomedFn)).map((b) => ({ kind: b.kind as WorkKind, want: this.data.staff?.get(b.anchor) ?? (b.worked ? 1 : 0) }));
    // (Everybody else's browser says the same, whether it has shown the city for long or not.)
    const share = !allJobCounts(1, jobs)[STEWARD] ? null : this.owner && this.people.length ? this.calledIds.size / Math.max(1, this.census().adults) : STEWARD_FINDS;
    return (f, t) => joyAt(f, key, t, housedAt(f, key, t, homes + this.bunkedNow), { kinds: Math.min(kinds, food.bread), foreign: captureGrief(this.data.capture, t * 1000) }, calledAt(f, key, t, (adults) => allJobCounts(adults, jobs), posts, share));
  }

  /** Room for people in the country as it is now (see housingOf): the soldiers living in barracks leave theirs in the homes to others. */
  private housing(): { homes: number; room: number } {
    if (this.housingVersion !== this.version) {
      this.housingVersion = this.version;
      this.housed = housingOf(this.data.zones, this.layout, (i) => this.ground.cost[i] > 0, this.data.stores?.storeys ?? null, this.data.stores?.ovens ?? null);
    }
    return this.bunkedNow ? { homes: this.housed.homes, room: this.housed.room + this.bunkedNow } : this.housed;
  }

  /**
   * Everyone listed who is alive at `now` is here, in the order they were
   * born: those new come (the founders from the jeep, a child just born out
   * of a home, anyone else from where the page left them or the town hall),
   * and those whose time is up die. True when anyone came or went.
   */
  private reconcile(now: number, t: number): boolean {
    const f = this.folk;
    let changed = false;
    this.unsettled = true;
    if (!f) {
      // Nothing kept yet: the founders, as before.
      for (let id = this.people.length; id < BASE_PEOPLE; id++) {
        const p = this.spawn(id, t);
        if (!p) break;
        this.people.push(p);
        changed = true;
      }
      // Looked at again once the record comes, or while some are still in the jeep.
      this.folkDue = this.people.length < BASE_PEOPLE ? -Infinity : Infinity;
      return changed;
    }
    const key = this.hall.key;
    const out: Person[] = [];
    const before = this.people;
    let j = 0;
    let next = Infinity;
    for (let k = 0; k < f.born.length; k++) {
      const id = f.first + k;
      // Anyone here no longer listed (the record began again) is gone, without a trace.
      while (j < before.length && before[j].id < id) {
        this.gone(before[j++]);
        changed = true;
      }
      const p = j < before.length && before[j].id === id ? before[j++] : null;
      const born = f.born[k];
      const life = lifeOf(key, id);
      const fed = f.fed ? f.fed[k] : Infinity;
      const wound = f.wounds?.get(id);
      const death = deathOf(born, life, f.fed?.[k], wound);
      if (born > now) {
        // Not born yet here (the owner's clock is a little ahead).
        if (p) {
          this.gone(p);
          changed = true;
        }
        next = Math.min(next, born);
        continue;
      }
      if (now >= death) {
        if (p) {
          this.die(p, death + LIE);
          changed = true;
        }
        continue;
      }
      next = Math.min(next, death, born + GROW_UP > now ? born + GROW_UP : Infinity);
      if (p) {
        p.born = born;
        p.life = life;
        p.fed = fed;
        p.wound = wound;
        p.death = death;
        out.push(p);
        continue;
      }
      const q = this.spawn(id, t, born);
      if (!q) {
        // Still in the jeep: looked at again in a moment.
        next = -Infinity;
        continue;
      }
      q.born = born;
      q.life = life;
      q.fed = fed;
      q.wound = wound;
      q.death = death;
      out.push(q);
      this.coming.push(q);
      changed = true;
    }
    while (j < before.length) {
      this.gone(before[j++]);
      changed = true;
    }
    this.people = out;
    this.coming.length = 0;
    this.folkDue = next;
    return changed;
  }

  /** Someone no longer listed leaves without a trace: whatever they were at is let go. */
  private gone(p: Person): void {
    this.release(p);
    // Their place indoors is free for someone else.
    p.place = NOWHERE;
    p.spot = -1;
    for (const [cell, id] of this.plants) if (id === p.id) this.plants.delete(cell);
    for (const [cell, id] of this.digs) if (id === p.id) this.digs.delete(cell);
  }

  /**
   * Someone's time is up: whatever they were at is let go, what they carry
   * goes down by them, and they lie where they fell (out of the door of the
   * building they were in, so they can be seen) until `until`.
   */
  private die(p: Person, until: number): void {
    this.gone(p);
    let x = p.x + p.ox + p.cx;
    let y = p.y + p.oy + p.cy;
    if (depthIn(HALL_BOX, 0, 0, p.x, p.y) > 0) [x, y] = this.ground.door.out;
    else if (this.depth(p.x, p.y) > 0) {
      const b = this.builtAt(cellOfPoint(p.x, p.y));
      if (b) [x, y] = frontOf(b);
    }
    this.layDown(p, x, y);
    // Whoever fell in battle lies where they fought (see figuresOf).
    if (until > this.nowSec && !this.out.has(p.id)) this.corpses.push({ id: p.id, x, y, until });
  }

  /** What someone and their animal carried is laid by (x, y); the animal goes back to its pen by itself, a wild one runs off. */
  private layDown(p: Person, x: number, y: number): void {
    for (let n = p.load ? 1 + p.more : 0; n > 0; n--) {
      const cell = this.stock.dropNear(x, y, p.load, this.blockFn);
      if (cell >= 0 && this.stock.put(cell, p.load, x, y)) this.moved(cell);
    }
    p.load = p.more = p.beast = p.lead = 0;
  }

  /** The home a child is born in: the one where most grown-ups live (at least two), or any home. */
  private birthHome(): Building | null {
    const grown = new Map<number, number>();
    for (const p of this.people) if (p.home !== HALL && this.grown(p)) grown.set(p.home, (grown.get(p.home) ?? 0) + 1);
    let best: Building | null = null;
    let most = 1;
    for (const h of this.homes) {
      const n = grown.get(h.anchor) ?? 0;
      if (n > most) {
        most = n;
        best = h;
      }
    }
    return best ?? this.homes[0] ?? null;
  }

  /** Everyone's place in the list, after people came or went (what was worked out by place is worked out afresh). */
  private reindex(): void {
    this.people.forEach((p, k) => (p.k = k));
    this.slows.fill(1);
  }

  /**
   * What to keep of the owner's people and their work when the page closes:
   * everyone where they are, what they carry and what lies where, at the
   * moment the town was last stepped to. Null until it ran with all its data.
   */
  state(): TownState | null {
    if (!this.owner || !this.caught) return null;
    const r = (v: number) => Math.round(v * 1000) / 1000;
    return {
      v: 1,
      at: Math.round(this.lastMs),
      founded: this.data.founded,
      people: this.people.map((p) => [r(p.x), r(p.y), r(p.dx), r(p.dy), p.job, p.want, p.load, p.doing.kind === 'inside' ? p.doing.building : NOWHERE, p.farm, p.id, p.beast, p.more, p.lead, p.pen, p.home, r(p.sleepy), this.abed.has(p.id) ? 1 : 0]),
      ...(this.herdsOn ? { herds: encodeHerds(this.herds, this.nowSec * 1000) } : {}),
      ...(this.data.plans ? { made: encodeTally(this.made) } : {}),
      sites: [...this.sites].filter(([, site]) => site.progress > 0).map(([key, site]) => [key, r(site.progress)]),
      items: encodeItems(this.stock.items),
      crops: encodeCrops(this.crops, this.data.zones),
      growth: this.sown.filter((i) => !this.crops.units[i]).map((i) => [i, r(this.crops.growth[i])]),
      spots: this.looseSpots(),
      felling: [...this.chopDone].filter(([i, done]) => done > 0 && this.fellable(i)).map(([i, done]) => [i, r(done)]),
      outFelling: [...this.wayChopDone].filter(([w, done]) => done > 0 && wayLeft(this.ways[w]) > 0).map(([w, done]) => [...this.wayCell(w), r(done)]),
      outLaid: [...this.wayLaid].filter(([, done]) => done > 0).map(([w, done]) => [...this.wayCell(w), r(done)]),
      pumping: [...this.pumpDone].map(([i, done]) => [i, r(done)]),
      drilling: [...this.drillDone].map(([i, done]) => [i, r(done)]),
      mining: [...this.mineDone].filter(([i, done]) => done > 0 && this.rocksAt(i) > 0).map(([i, done]) => [i, r(done)]),
      ...(this.groveOn
        ? {
            grove: encodeGrove(this.grove),
            groveGrowth: this.groveCells.filter((i) => this.grove.wood[i] && this.grove.growth[i] < 1).map((i): [number, number] => [i, r(this.grove.growth[i])]),
          }
        : {}),
    };
  }

  /** Where the things lying loose on open ground lie, for the page to keep (see TownState.spots). */
  private looseSpots(): number[][] {
    const r = (v: number) => Math.round(v * 100) / 100;
    const s = this.stock;
    const out: number[][] = [];
    for (let i = 0; i < ZONE_CELLS; i++) {
      const n = s.count(i);
      if (!n || s.ground[i] === STORE_GROUND || s.ground[i] === SITE_GROUND) continue;
      const [dc, dr] = cellAt(i);
      const row = [i];
      for (let k = 0; k < n; k++) row.push(r(s.px[i * STACK + k] - dc), r(s.py[i * STACK + k] - dr), r(s.pa[i * STACK + k]));
      out.push(row);
    }
    return out;
  }

  /** What the page kept of person `id` when it last closed, if anything. */
  private resumeRow(id: number): number[] | null {
    const saved = this.resumeData;
    if (!saved) return null;
    if (!this.resumeRows) {
      const rows = new Map<number, number[]>();
      // Kept with their numbers; pages from before people were born and died kept them in order.
      saved.people.forEach((row, k) => rows.set(row.length > 9 ? row[9] : k, row));
      this.resumeRows = rows;
    }
    return this.resumeRows.get(id) ?? null;
  }

  /** What the page kept when it last closed, looked at once, if the owner's people are to carry on from it. */
  private resumeState(): TownState | null {
    if (this.resumeData === undefined) {
      // The page's own, what the town before this one left, or what any browser showed last: the newest.
      const all: TownState[] = [];
      if (this.owner && !this.jeep) {
        const frame = this.hooks.lastLive?.() ?? null;
        for (const s of [this.handed, this.hooks.saved?.() ?? null, frame]) {
          const state = s && ('t' in s ? this.stateOf(s) : s);
          if (state && validState(state) && state.founded === this.data.founded && state.at >= (state.founded ?? 0)) all.push(state);
        }
      }
      this.resumeData = all.reduce<TownState | null>((best, s) => (best && best.at >= s.at ? best : s), null);
    }
    return this.resumeData;
  }

  /** The work the page kept: things where they lay, building sites and roads as far along as they were. */
  private resumeWork(saved: TownState): void {
    const items = decodeItems(saved.items);
    if (items) {
      this.stock.items = items;
      this.stock.forget();
      this.itemsDirty = true;
      this.groundStale = true;
      // Each thing where it lay.
      for (const row of saved.spots ?? []) {
        const i = row[0];
        if (!Number.isInteger(i) || i < 0 || i >= ZONE_CELLS || row.length !== 1 + 3 * this.stock.count(i)) continue;
        const [dc, dr] = cellAt(i);
        for (let k = 0; 3 * k + 3 < row.length; k++) this.stock.setSpot(i, k, dc + row[3 * k + 1], dr + row[3 * k + 2], row[3 * k + 3]);
      }
    }
    for (const [key, progress] of saved.sites) {
      const site = this.sites.get(key);
      if (site && progress > site.progress) site.progress = Math.min(progress, 0.999);
    }
    // Trees as far felled, and road past the border as far laid, as they were.
    const below = (v: number, most: number) => Math.min(v, most - 0.01);
    for (const [i, done] of saved.felling ?? []) if (this.fellable(i)) this.chopDone.set(i, Math.max(this.chopDone.get(i) ?? 0, below(done, CHOP_TREE)));
    for (const [i, done] of saved.mining ?? []) if (this.rocksAt(i) > 0) this.mineDone.set(i, Math.max(this.mineDone.get(i) ?? 0, below(done, MINE_STONE)));
    for (const [i, done] of saved.pumping ?? []) this.pumpDone.set(i, Math.max(this.pumpDone.get(i) ?? 0, below(done, PUMP_SECONDS)));
    for (const [i, done] of saved.drilling ?? []) this.drillDone.set(i, Math.max(this.drillDone.get(i) ?? 0, below(done, SURVEY_SECONDS)));
    const outCell = (dc: number, dr: number) => {
      const w = wayIndex(dc, dr);
      return w >= 0 ? w : (this.farIndex.get(farKey(dc, dr)) ?? -1);
    };
    for (const [dc, dr, done] of saved.outFelling ?? []) {
      const w = outCell(dc, dr);
      if (w >= 0 && wayLeft(this.ways[w]) > 0) this.wayChopDone.set(w, Math.max(this.wayChopDone.get(w) ?? 0, below(done, this.wayClearTime(w))));
    }
    for (const [dc, dr, done] of saved.outLaid ?? []) {
      const w = outCell(dc, dr);
      if (w >= 0 && isWayWork(this.ways[w]) && wayLeft(this.ways[w]) <= 0) this.wayLaid.set(w, Math.max(this.wayLaid.get(w) ?? 0, below(done, this.wayWorkTime(w))));
    }
    const crops = saved.crops ? decodeCrops(saved.crops) : null;
    if (crops) for (const [i, g] of saved.growth ?? []) if (!crops.units[i]) crops.growth[i] = Math.max(crops.growth[i], Math.min(g, 0.999));
    if (crops) {
      // The page may have been left before what the player picked to sow was stored.
      const zones = this.data.zones;
      for (let i = 0; zones && i < ZONE_CELLS; i++) {
        if (!crops.next[i] || this.crops.next[i] || !isField(zones[i])) continue;
        this.crops.next[i] = 1;
        this.cropsDirty = true;
      }
      for (const i of this.sown) {
        // As far along as either the page or the database had it, with as many plants.
        if (crops.units[i] > this.crops.units[i] || (!this.crops.units[i] && crops.growth[i] > this.crops.growth[i])) {
          this.crops.growth[i] = crops.growth[i];
          this.crops.units[i] = crops.units[i];
          this.crops.plants[i] = Math.max(this.crops.plants[i], crops.plants[i]);
          this.crops.potato[i] = crops.potato[i];
          this.cropsDirty = true;
        } else if (!this.crops.units[i] && !crops.units[i] && crops.plants[i] > this.crops.plants[i]) {
          this.crops.plants[i] = crops.plants[i];
          this.cropsDirty = true;
        }
      }
    }
    const made = saved.made && this.data.plans ? decodeTally(saved.made) : null;
    if (made) {
      this.made = made;
      this.madeDirty = true;
    }
    const herds = saved.herds && this.herdsOn ? decodeHerds(saved.herds) : null;
    if (herds) {
      this.herds = herds;
      this.herdsDirty = true;
    }
    const grove = saved.grove && this.groveOn ? decodeGrove(saved.grove) : null;
    if (grove) {
      for (const [i, g] of saved.groveGrowth ?? []) if (grove.wood[i] && grove.growth[i] < 1) grove.growth[i] = Math.max(grove.growth[i], Math.min(g, 0.999));
      for (const i of this.groveCells) {
        // As far along as either the page or the database had it, where both have the same tree.
        if (grove.wood[i] === this.grove.wood[i] && grove.growth[i] > this.grove.growth[i]) {
          this.grove.growth[i] = grove.growth[i];
          this.groveDirty = true;
        }
      }
    }
  }

  /** Someone is back where the page left them, as they were, and carries on from there in a moment. */
  private putBack(p: Person, [x, y, dx, dy, job, want, load, place, farm, , beast = 0, more = 0, lead = 0, pen = -1, home = place, sleepy = p.sleepy, abed = 0]: number[]): void {
    p.x = x;
    p.y = y;
    const len = Math.hypot(dx, dy);
    if (len > 1e-3) {
      p.dx = dx / len;
      p.dy = dy / len;
    }
    p.job = job as Job;
    p.want = p.seen = want as Job;
    p.load = load;
    p.farm = farm;
    p.beast = beast;
    p.more = load ? more : 0;
    p.lead = lead;
    p.pen = pen;
    p.sleepy = sleepy;
    if (abed) this.abed = new Set([...this.abed, p.id]);
    // They keep the home they had (see house); pages from before it was kept tell it by the home they were in.
    const kind = home >= 0 ? this.building(home)?.kind : undefined;
    if (kind === 'home' || (kind === 'barracks' && p.job === ARMY)) p.home = home;
    if (place === HALL || (place >= 0 && this.building(place))) {
      [p.x, p.y] = this.takeSpot(p, place);
      p.doing = { kind: 'inside', building: place, until: this.clock + 0.3 + this.rand() * 2 };
    } else p.doing = { kind: 'idle', until: this.clock + this.rand() * 0.3 };
  }

  /**
   * The page has just opened on a town that has been going for a while: its
   * people are out at their work already, not all in the town hall. Workers
   * start in their workplace, some of the jobless at home, the rest out on
   * open ground round the town, and each carries on from there.
   */
  private scatter(): void {
    for (const p of this.people) {
      if (p.doing.kind !== 'inside' || p.place !== HALL || p.load) continue;
      if (this.asleep(p)) {
        this.putToBed(p);
        continue;
      }
      const post = p.job === WORKERS && p.farm >= 0 ? this.building(p.farm) : null;
      const home = p.job === UNEMPLOYED && p.home !== HALL && this.rand() < 0.5 ? this.building(p.home) : null;
      const inside = post ?? home;
      if (inside) {
        [p.x, p.y] = this.takeSpot(p, inside === post ? p.farm : p.home);
        p.doing = { kind: 'inside', building: p.place, until: this.clock + this.rand() * 3 };
        continue;
      }
      const cell = this.near(p, 0, 9);
      if (cell < 0) continue;
      p.place = NOWHERE;
      p.spot = -1;
      [p.x, p.y] = jitter(middle(cell), this.rand);
      this.idle(p, this.rand() * 2);
    }
  }

  /**
   * Gives out the jobs: everyone keeps the job they are given as long as it
   * is still wanted, and the rest are given what is short, so as few people
   * as can be have to go and change; then those born for other work trade
   * theirs for it (see callings.ts).
   */
  private assign(counts: JobCounts): void {
    const need = counts.slice();
    const free: Person[] = [];
    // Children have no job (they never had one): they take one once grown up.
    const grown = this.people.filter((p) => this.grown(p));
    for (const p of grown) {
      if (need[p.want] > 0) need[p.want]--;
      else free.push(p);
    }
    for (const p of free) {
      const job = ([STEWARD, ARMY, TRANSPORT, BUILDING, WORKERS, UNEMPLOYED] as Job[]).find((j) => need[j] > 0) ?? UNEMPLOYED;
      need[job]--;
      p.want = job;
    }
    const jobs = grown.map((p) => p.want);
    // (Whoever is off with an army stays a soldier.)
    heedJobs(grown.map((p) => p.calling), jobs, shareHands(this.slots(), counts[WORKERS], this.first), (k) => this.out.has(grown[k].id));
    grown.forEach((p, k) => void (p.want = jobs[k]));
  }

  /** What the people of each job do first, as the player picked (see priorities.ts). */
  private get first(): First | undefined {
    return this.data.plans?.first;
  }

  /** Workers wanted in the slots of each built farm and sawmill: as the player set them, or one on a farm given its worker the old way. */
  private slots(): { anchor: number; kind: WorkKind; want: number }[] {
    const out: { anchor: number; kind: WorkKind; want: number }[] = [];
    for (const b of this.layout.buildings) {
      if (!isWorkplace(b.kind) || b.planned || isDoomed(b, this.doomedFn)) continue;
      const want = this.crew?.wants.get(b.anchor) ?? this.playerWants(b);
      if (want > 0) out.push({ anchor: b.anchor, kind: b.kind, want });
    }
    return out;
  }

  /**
   * Fills the slots of the farms and sawmills with workers: those already in
   * a slot stay there while it is wanted, and the rest go to the slots still
   * empty, building by building. With too few for all, the buildings of what
   * the player has done first get theirs first (see priorities.ts). Then those
   * born for the work of another building trade places for it.
   */
  private staffing(): void {
    const workers = this.people.filter((p) => p.job === WORKERS);
    const posts = shareHands(this.slots(), workers.length, this.first);
    const want = new Map(posts.map((s) => [s.anchor, s.want]));
    const filled = new Map<number, number>();
    const hands = new Map<Person, number>();
    for (const p of workers) {
      const n = filled.get(p.farm) ?? 0;
      if (n < (want.get(p.farm) ?? 0)) {
        hands.set(p, p.farm);
        filled.set(p.farm, n + 1);
      }
    }
    let k = 0;
    for (const post of posts) {
      for (; k < workers.length && (filled.get(post.anchor) ?? 0) < post.want; k++) {
        const p = workers[k];
        if (hands.has(p)) continue;
        hands.set(p, post.anchor);
        filled.set(post.anchor, (filled.get(post.anchor) ?? 0) + 1);
      }
    }
    const places = workers.map((p) => hands.get(p) ?? -1);
    const kinds = new Map(posts.map((post) => [post.anchor, post.kind]));
    heedPosts(workers.map((p) => p.calling), places, (anchor) => kinds.get(anchor));
    workers.forEach((p, k) => hands.set(p, places[k]));
    for (const p of this.people) {
      const farm = hands.get(p) ?? -1;
      if (farm === p.farm) continue;
      p.farm = farm;
      // Off a field of another farm or a tree of another sawmill, or off to the new workplace (with whatever they carry put down first).
      const d = p.doing;
      const site = d.kind === 'build' ? this.sites.get(d.site) : d.kind === 'walk' && d.then.kind === 'build' ? this.sites.get(d.then.site) : d.kind === 'walk' && d.then.kind === 'in' && d.then.next.kind === 'build' ? this.sites.get(d.then.next.site) : undefined;
      const chopping = d.kind === 'chop' || (d.kind === 'walk' && d.then.kind === 'chop');
      if (site?.farm !== undefined && site.farm >= 0) this.drop(p);
      else if (chopping || d.kind === 'tend' || (d.kind === 'idle' && p.job === WORKERS)) this.drop(p);
    }
    this.seatBosses();
  }

  // Soldiers (see army.ts)

  /** The soldier off to guard the cell someone robs, while they are one. */
  private guardOf(id: string): Person | null {
    const who = this.guards.get(id);
    return (who !== undefined && this.people.find((p) => p.id === who && p.job === ARMY)) || null;
  }

  /** Soldiers the player's own wishes for the barracks make, those the commanders took on left out. */
  private get ownSoldiers(): number {
    return allJobCounts(this.census().adults, this.jobs)[ARMY];
  }

  /** Whether someone is the commander of their barracks. */
  private isCommander(p: Person): boolean {
    return p.job === ARMY && this.leaders.size > 0 && this.leaders.get(this.quarters.get(p.id) ?? -1) === p.id;
  }

  /** Whether someone is the country's general (see war.ts). */
  private isGeneral(p: Person): boolean {
    return p.job === ARMY && this.quarters.get(p.id) === GENERAL_POST;
  }

  // Armies and battles (see war.ts)

  /** Takes up who is off with an army or fights for the hall: they are drawn there (see figuresOf) and do nothing here till they are back. */
  private takeOut(): void {
    const out = this.data.out;
    if (!out?.size && !this.out.size) return;
    for (const p of this.people) {
      const at = out?.get(p.id);
      const was = this.out.get(p.id);
      if (at !== undefined) {
        this.out.set(p.id, at);
        if (was !== undefined) continue;
        this.layDown(p, p.x, p.y);
        this.gone(p);
        p.x = p.y = 0.5;
        p.ox = p.oy = p.cx = p.cy = p.side = p.speed = 0;
        p.place = HALL;
        p.alpha = 0;
        p.doing = { kind: 'inside', building: HALL, until: Infinity };
      } else if (was !== undefined) {
        this.out.delete(p.id);
        // Those who fought by the hall go on from there, where one can stand; an army is home as it comes out of the town hall.
        const cell = was ? cellOfPoint(was.x, was.y) : -1;
        if (was && cell >= 0 && this.depth(was.x, was.y) <= 0 && !this.blockFn(cell)) {
          [p.x, p.y] = [was.x, was.y];
          p.place = NOWHERE;
          p.alpha = 1;
          this.idle(p, 1 + this.rand() * 2);
        } else p.doing = { kind: 'inside', building: HALL, until: this.clock + 0.2 + this.rand() * 4 };
      }
    }
    for (const id of [...this.out.keys()]) if (!out?.has(id)) this.out.delete(id);
  }

  /** The soldiers who can fight now, wherever they are about the country, the commanders marked. The general stays in the town hall and gives the orders: only with nobody else (`last`) does he fight. */
  fighters(nowMs: number, last = false): Omit<Fighter, 'arm'>[] {
    const now = nowMs / 1000;
    const all = this.people.flatMap((p) => {
      const hp = shownHealth(healthAt(p.fed, p.wound, now));
      if (p.job !== ARMY || this.out.has(p.id) || !this.grown(p) || hp < FIT || p.death < now + (2.5 * MARCH_MOST) / 1000) return [];
      const [x, y] = this.depth(p.x, p.y) > 0 ? this.ground.door.out : [p.x, p.y];
      return [{ id: p.id, hp, x, y, leads: this.isCommander(p) }];
    });
    const others = all.filter((f) => this.quarters.get(f.id) !== GENERAL_POST);
    return others.length || !last ? others : all;
  }

  /** The grown-ups who could rise against those who hold their city, as they are now, with what their happiness depends on. */
  rebels(nowMs: number): (Omit<Fighter, 'arm'> & { soul: Soul })[] {
    const now = nowMs / 1000;
    const housed = this.housedIds;
    const called = this.calledIds;
    return this.people.flatMap((p) => {
      const hp = shownHealth(healthAt(p.fed, p.wound, now));
      if (this.out.has(p.id) || !this.grown(p) || hp < FIT || p.death < now + 1800) return [];
      const [x, y] = this.depth(p.x, p.y) > 0 ? this.ground.door.out : [p.x, p.y];
      return [{ id: p.id, hp, x, y, leads: false, soul: { home: housed.has(p.id), fed: p.fed, wound: p.wound, called: called.has(p.id) } }];
    });
  }

  /** What a battle did to people of this country goes into its record of meals (see hurt in folk.ts), which is returned to be stored; null when nothing changed. */
  suffer(toll: readonly { id: number; hp: number; t: number }[]): string | null {
    const f = this.folk;
    if (!f || !this.caught) return null;
    const housed = this.housedIds;
    let changed = false;
    for (const { id, hp, t } of toll) if (hurt(f, id, t, hp, housed.has(id))) changed = true;
    if (!changed) return null;
    this.folkDue = -Infinity;
    return encodeMeals(f);
  }

  /** Weapons are taken out of the country's things for an army: all of them, or none and false when there are not as many. */
  takeArms(arms: Arms): boolean {
    const wanted = Object.entries(arms).map(([kind, n]) => [Number(kind), n] as const);
    const free = (kind: number) => {
      let n = 0;
      for (let i = 0; i < ZONE_CELLS; i++) n += this.stock.free(i, kind);
      return n;
    };
    if (!this.caught || wanted.some(([kind, n]) => n > 0 && free(kind) < n)) return false;
    for (const [kind, n] of wanted) {
      let left = n;
      for (let i = 0; i < ZONE_CELLS && left > 0; i++) {
        while (left > 0 && this.stock.free(i, kind) > 0 && this.stock.take(i, kind)) {
          left--;
          this.moved(i);
        }
      }
    }
    return true;
  }

  /** An army's weapons are laid in the warehouses again, or by the town hall. */
  putArms(arms: Arms): void {
    const [x, y] = this.ground.door.out;
    for (const [kind, n] of Object.entries(arms)) {
      for (let k = 0; k < n; k++) {
        const store = this.stock.storeNear(x, y, Number(kind), this.blockFn);
        const to = store >= 0 ? store : this.stock.dropNear(x, y, Number(kind), this.blockFn);
        if (to < 0 || !this.stock.put(to, Number(kind))) break;
        this.moved(to);
      }
    }
  }

  /** Weapons of those killed fall by the town hall (never into a warehouse): people carry them away. */
  dropArms(arms: Arms): void {
    const [x, y] = this.ground.door.out;
    for (const [kind, n] of Object.entries(arms)) {
      for (let k = 0; k < n; k++) {
        const to = this.stock.dropNear(x, y, Number(kind), this.blockFn, (i) => this.stock.ground[i] !== STORE_GROUND);
        if (to < 0 || !this.stock.put(to, Number(kind))) break;
        this.moved(to);
      }
    }
  }

  /** How many soldiers all the commanders took on. */
  get recruited(): number {
    return [...this.recruits.values()].reduce((n, k) => n + k, 0);
  }

  /** How many soldiers a barracks' commander took on; null where there is no commander. */
  commanderAt(anchor: number): { hired: number } | null {
    return this.commanders.includes(anchor) ? { hired: this.recruits.get(anchor) ?? 0 } : null;
  }

  /** The cell a soldier is called to, or -1. */
  private calledTo(p: Person): number {
    if (p.job !== ARMY || !this.guards.size) return -1;
    for (const a of this.data.alarms ?? []) if (this.guards.get(a.id) === p.id) return a.cell;
    return -1;
  }

  /** How many of the country's soldiers are up, and how many sleep. */
  get watch(): { up: number; asleep: number } {
    const out = { up: 0, asleep: 0 };
    for (const p of this.people) if (p.job === ARMY) out[this.asleep(p) ? 'asleep' : 'up']++;
    return out;
  }

  /** Says which soldiers sleep now, while there are enough of them to take turns; whoever joins them asleep sleeps on. */
  private changeWatch(soldiers: readonly Person[]): void {
    if (soldiers.length < 2 || !this.sleepOn(this.nowSec)) {
      // One alone sleeps at night, and right away when worn out.
      this.turns.clear();
      const worn = soldiers.filter((p) => this.sleepOn(this.nowSec) && (p.sleepy >= WORN_OUT || (this.abed.has(p.id) && p.sleepy > 0 && this.calledTo(p) < 0)));
      if (worn.length || this.abed.size) this.abed = new Set(worn.map((p) => p.id));
      return;
    }
    const guards = soldiers.map((p) => ({
      id: p.id,
      sleepy: p.sleepy,
      called: this.calledTo(p) >= 0,
      abed: this.abed.has(p.id) || (!this.turns.has(p.id) && this.asleep(p)),
    }));
    this.turns.clear();
    for (const p of soldiers) this.turns.add(p.id);
    this.abed = restNow(guards);
  }

  /** Says which barracks each soldier belongs to, and sends the nearest free one to each cell being robbed: one who is up, or else one those on watch wake. */
  private standGuard(): void {
    const army = this.people.filter((p) => p.job === ARMY);
    const soldiers = this.out.size ? army.filter((p) => !this.out.has(p.id)) : army;
    this.quarters.clear();
    this.leaders.clear();
    let k = 0;
    const post = (anchor: number, n: number) => {
      for (let j = 0; j < n && k < army.length; j++, k++) {
        this.quarters.set(army[k].id, anchor);
        // The oldest of a barracks with a commander is the one (people are kept in the order they were born).
        if (this.commanders.includes(anchor) && !this.leaders.has(anchor)) this.leaders.set(anchor, army[k].id);
      }
    };
    for (const [anchor, n] of this.garrison) post(anchor, Math.min(n, this.ownSoldiers - k));
    for (const [anchor, n] of this.recruits) post(anchor, n);
    const alarms = this.data.alarms ?? [];
    const called = new Set<number>();
    for (const [id, who] of this.guards) {
      if (alarms.some((a) => a.id === id) && soldiers.some((p) => p.id === who && p.sleepy < WORN_OUT)) called.add(who);
      else this.guards.delete(id);
    }
    this.changeWatch(soldiers);
    const heard = soldiers.some((p) => !this.asleep(p));
    for (const a of alarms) {
      if (!heard) break;
      if (this.guards.has(a.id) || (this.guardSkip.get(a.id) ?? 0) > this.clock) continue;
      const [x, y] = middle(a.cell);
      let best: Person | null = null;
      let bestD = Infinity;
      for (const p of soldiers) {
        // Any of those up comes before any asleep.
        const d = (p.x - x) ** 2 + (p.y - y) ** 2 + (this.asleep(p) ? 1e9 : 0);
        if (d >= bestD || called.has(p.id) || p.sleepy >= (this.asleep(p) ? 1 : WORN_OUT)) continue;
        best = p;
        bestD = d;
      }
      if (!best) continue;
      called.add(best.id);
      this.guards.set(a.id, best.id);
      const d = best.doing;
      if (d.kind === 'inside') d.until = Math.min(d.until, this.clock + 0.3);
      else if ((d.kind !== 'walk' || d.goal >= 0) && !best.load) {
        this.release(best);
        this.think(best);
      }
    }
  }

  /** A soldier off to the cell they are called to, or standing by it. False when there is no way there: someone else may find one later. */
  private guardWork(p: Person, cell: number): boolean {
    const [x, y] = middle(cell);
    if ((p.x - x) ** 2 + (p.y - y) ** 2 <= GUARD_NEAR ** 2 * 0.8) {
      this.idle(p, 1);
      return true;
    }
    if (this.goTo(p, cell, { kind: 'idle', stay: 1 })) return true;
    for (const [id, who] of this.guards) {
      if (who !== p.id) continue;
      this.guards.delete(id);
      this.guardSkip.set(id, this.clock + SKIP_SECONDS);
    }
    return false;
  }

  // Demand, supply and bosses (see market.ts)

  /** Whether a building's player put a boss in charge of it. */
  private hasBoss(anchor: number): boolean {
    return this.data.plans?.plans.get(anchor)?.boss !== undefined;
  }

  /** Whether the city has its steward in the town hall, who leads all its buildings with no boss of their own. */
  private get stewarded(): boolean {
    return allJobCounts(this.census().adults, this.jobs)[STEWARD] > 0;
  }

  /** How many workers the player wants in a building: none of theirs while the steward shares everybody out. */
  private playerWants(b: Building | null | undefined): number {
    return !b || this.stewarded ? 0 : Math.min(seatsIn(b.kind), this.data.staff?.get(b.anchor) ?? (b.worked ? 1 : 0));
  }

  /** Whether someone is the boss of the building they are posted to. */
  private isBoss(p: Person): boolean {
    return this.bosses.size > 0 && p.farm >= 0 && p.job === WORKERS && this.bosses.get(p.farm) === p.id;
  }

  /** Reckons demand and supply afresh now and then, for the country's player and for its bosses. */
  private reckon(nowMs: number): void {
    // Nothing is built in a new city, and a steward sees to that (the server keeps the zones by then, see City).
    const zones = this.data.zones ?? (this.stewarded && this.data.city ? new Uint8Array(ZONE_CELLS) : null);
    if (!zones || this.data.ready === false || !(this.owner || [...(this.data.plans?.plans.values() ?? [])].some((plan) => plan.boss) || this.stewarded)) {
      this.market = null;
      this.lacks = null;
      this.goals.clear();
      return;
    }
    const day = this.day;
    const steward = this.stewarded;
    if (this.market && day === this.marketDay && this.clock - this.marketAt < MARKET_EVERY && !this.chores === !steward && this.marketShops.every((s) => s.led === (steward || this.hasBoss(s.anchor)))) return;
    this.chores = steward ? this.choresNow() : null;
    this.marketAt = this.clock;
    this.marketDay = day;
    const shops = this.shopsNow();
    this.marketShops = shops;
    const have = this.stock.own();
    for (const p of this.people) if (p.load) have[p.load] += 1 + (p.beast ? p.more : 0);
    const eaters = this.folkOn && !!this.folk?.fed;
    const hour = hourAt(this.hall.col, nowMs / 1000);
    const feed = this.layout.buildings.reduce((n, b) => n + this.pensOf(b).reduce((sum, it) => sum + this.eatenADay(it), 0), 0);
    this.market = marketOf({
      people: eaters ? this.people.length : 0,
      hungry: eaters ? this.people.filter((p) => p.fed < this.nowSec).length : 0,
      meals: DAY / FULL,
      rest: 1 - hour / 24,
      work: workLeft(hour, this.data.nights === true),
      have,
      sites: this.stock.sitesShort(),
      trade: [...this.stock.tradeShort(), ...[...this.deals.values()].map((d) => [d.wk, owing(d)] as const)],
      feed,
      sow: this.potatoesKept(),
      shops,
      resting: this.resting,
      // Those off with an army have theirs with them.
      soldiers: this.people.filter((p) => p.job === ARMY && !this.out.has(p.id)).length,
      ample: steward && this.crew ? this.crew.spare / Math.max(1, this.census().adults) : 0,
    });
    this.goals.clear();
    for (const s of shops) {
      if (!s.led) continue;
      const goal = new Map<number, number>();
      for (const [kind, n] of this.market.tasks.get(s.anchor)!.left) goal.set(kind, madeBy(this.made, day, s.anchor, kind, false) + n);
      this.goals.set(s.anchor, goal);
    }
    const estate = this.owner ? this.estate(zones, eaters ? this.people.length : 0, have) : null;
    this.lacks = estate && { ...lacksOf(estate), fuel: this.market.fuelShort };
    if (estate) this.order(estate);
  }

  /** How many sheaves (or bundles of straw) the animals of a pen eat in a day. */
  private eatenADay({ key, pen }: { key: number; pen: Pen }): number {
    return (eats(pen, this.isForeign(key, pen.species)) * DAY) / 3600;
  }

  /** What feeds `people`, with `have` of each thing (see orders.ts). */
  private estate(zones: ZoneGrid, people: number, have: readonly number[]): Estate {
    return {
      zones,
      land: this.data.land,
      layout: this.layout,
      ties: this.data.stores?.fields,
      ovens: this.data.stores?.ovens,
      doomed: this.doomedFn,
      crops: this.crops,
      fert: this.fert,
      people,
      nights: this.data.nights === true,
      have,
      sow: this.potatoesKept(),
      fishers: (b) => this.crew?.wants.get(b.anchor) ?? this.playerWants(b),
      parts: this.data.herds?.parts,
      pens: (b) => this.pensOf(b).map((it) => ({ key: it.key, pen: it.pen, eats: this.eatenADay(it) })),
    };
  }

  /** Has the ovens and beds the bosses and the steward want marked for the builders (see orders.ts), now and then. */
  private order(estate: Estate): void {
    if (!this.data.orders || !this.hooks.onOrder || !this.caught || this.clock < this.orderAt) return;
    this.orderAt = this.clock + ORDER_EVERY;
    const leaders: Leaders = {
      led: (anchor) => !!this.chores || this.hasBoss(anchor),
      plan: (anchor) => this.data.plans?.plans.get(anchor),
      day: this.day,
      tasks: this.market!.tasks,
      clear: (i) => (this.flat[i] !== 1 || (!!this.chores && cellSpared(this.data.plans?.spared, i, this.day)) || this.rocksAt(i) || this.grove.wood[i] || this.marks?.[i] ? -1 : this.treesAt(i)),
      doors: new Set(doorCells(this.layout, this.ground.door.cell)),
      planned: !!this.chores && !!this.data.city,
    };
    const city = this.chores && this.data.city && this.cityNow(this.data.city);
    if (city) estate = { ...estate, coming: comingTo(estate.people, city.room) };
    const orders = ordersOf(estate, leaders);
    if (city) orders.push(...cityOrders(estate, leaders, city));
    if (!orders.length) return;
    this.deeds?.order(orders, this.standing, (anchor) => this.crew?.bosses.has(anchor) ?? false, this.nowSec);
    this.hooks.onOrder(orders);
  }

  /** The city as it stands, for telling what of all that was ordered is built. */
  private get standing() {
    return { zones: this.data.zones ?? new Uint8Array(ZONE_CELLS), layout: this.layout, ties: this.data.stores?.fields, ovens: this.data.stores?.ovens, storeys: this.data.stores?.storeys, binds: this.data.stores?.binds };
  }

  /** Writes down what the leaders did, where this page runs the country and the server keeps plans. */
  private writeDeeds(): void {
    if (!this.owner || !this.caught || this.catchingUp || !this.data.plans || !this.hooks.onDeeds) return;
    this.deeds ??= new DeedBook(this.data.plans.deeds);
    this.deeds.settle(this.standing, (anchor) => this.crew?.bosses.has(anchor) ?? false, this.nowSec);
    this.deeds.post(postedOf(this.crew, this.stewarded), this.nowSec);
    const changes = this.deeds.takeChanges();
    if (changes) this.hooks.onDeeds(changes);
  }

  /** The food the city's steward gives a country where `hungry` people starve, null for none (see stall.ts); told of in the log once it is given. */
  giftFor(hungry: number): { kind: number; n: number } | null {
    if (!this.owner || !this.caught || !this.chores || !this.market || !this.data.city || !this.carriers || this.people.some((p) => p.fed < this.nowSec)) return null;
    const have = this.stock.own();
    // What is promised already is not to spare.
    for (const d of this.deals.values()) have[d.wk] = Math.max(0, have[d.wk] - owing(d));
    return giftOf({ have, people: this.people.length, fed: this.market.fed }, hungry);
  }
  gave(kind: number, n: number): void {
    this.deeds?.gave(kind, n, this.nowSec);
  }

  /** What the steward goes by in the city itself (see mayor.ts). */
  private cityNow(can: City['can']): City {
    const s = this.stock;
    const reach = this.workable();
    let stored = 0;
    for (let i = 0; i < ZONE_CELLS; i++) if (s.ground[i] === STORE_GROUND) stored += s.count(i);
    return {
      fed: this.market!.fed,
      hungry: this.people.filter((p) => p.fed < this.nowSec).length,
      people: this.people.length,
      room: this.housing().room,
      storeys: this.data.stores?.storeys,
      sites: s.sitesShort(),
      fuel: Math.max(this.market?.fuelKept ?? 0, this.market?.fuelShort ?? 0),
      door: this.ground.door.cell,
      reach: (g) => reach[g] === 1,
      water: (i) => this.waterAt(i),
      trees: (g) => this.treesAt(g),
      rocks: (g) => (this.canMine ? this.rocksAt(g) : 0),
      saplings: (g) => (this.groveOn ? this.saplingsAt(g) : 0),
      planted: this.groveOn ? this.grove.wood.reduce((n, wood) => n + (wood ? 1 : 0), 0) : 0,
      wild: (g) => (this.wild[g] && this.wildAt(g) ? seedOf(this.potato[g]) : 0),
      marks: this.marks,
      stores: s.storeId,
      stored,
      held: (i) => s.count(i),
      binds: s.binds,
      inStore: (id, kind) => s.inStore(id, kind),
      quotas: (id) => !!s.quotas.get(id)?.size,
      owns: (what, i) => this.deeds?.owns(what, i) ?? false,
      looks: this.data.looks,
      can: { ...can, herds: can.herds && this.herdsOn },
      surveys: this.surveyedHere.size ? new Map([...(this.data.stores?.surveys ?? []), ...[...this.surveyedHere].map((cell) => [cell, true] as const)]) : this.data.stores?.surveys,
      under: (i) => {
        const [dc, dr] = cellAt(i);
        return this.underOf({ anchor: i, dc, dr, w: 1, h: 1 })[0];
      },
      trade: this.data.trade,
      outer: (i) => this.awayGround()?.flat[i] === 1,
      wilds: () => {
        const kinds = new Set(this.herdsNear().map(({ herd }) => herd.species));
        return [...kinds].map((species) => [species, this.wildLeftOf(species)] as const);
      },
      spared: (g) => cellSpared(this.data.plans?.spared, g, this.day),
      jobless: this.crew?.unplaced ?? 0,
      children: this.people.length - this.census().adults,
    };
  }

  /** Whether a cell is open water of the country. */
  private waterAt(i: number): boolean {
    const [dc, dr] = cellAt(i);
    return this.mine(i) && this.code(this.hall.col + dc, this.hall.row + dr) === 0;
  }

  /** For the time away reckoning: what the steward may do in the city itself. */
  private awayCity(): Away['city'] {
    const can = this.data.city;
    // By the jobs as stored: as the page opens its people are not there yet, they come once the time away is reckoned.
    if (!can || !this.data.jobs?.steward) return undefined;
    const spared = this.data.plans?.spared;
    return { can: { ...can, herds: can.herds && this.herdsOn }, water: Uint8Array.from({ length: ZONE_CELLS }, (_, i) => (this.waterAt(i) ? 1 : 0)), ...(spared === undefined ? {} : { spared }) };
  }

  /** The working buildings that stand, for the market: what each can make as it is. */
  private shopsNow(): Shop[] {
    const out: Shop[] = [];
    // A sapling to plant, or one to dig up; looked for once, and only where some sawmill may ask.
    let found: boolean | null = null;
    const stocked = this.groveOn && this.stock.freeNear(0, 0, SAPLING) >= 0;
    const sapling = (): boolean => {
      if (found !== null) return found;
      const reach = this.workable();
      return (found = stocked || reach.some((ok, i) => !!ok && this.saplingsAt(i) > 0));
    };
    for (const b of this.layout.buildings) {
      // (An office of the border makes nothing.)
      if (!isWorkplace(b.kind) || b.kind === 'district' || b.planned || isDoomed(b, this.doomedFn)) continue;
      const plan = this.data.plans?.plans.get(b.anchor);
      const ovens = b.kind === 'port' || b.kind === 'mine' || b.kind === 'sawmill' ? 0 : bakingOvens(this.ovens(b)).length;
      let makes: readonly number[] = productsOf(b.kind);
      let chores = false;
      let tends = false;
      if (b.kind === 'sawmill') {
        makes = [...this.woodsRound(b.anchor)];
        tends = this.groveOn && sapling() && sawReach(this.data.zones, b, this.data.stores?.fields).some((i) => this.plantSpot(b, i));
        // Saplings lie ready and there is ground for them: somebody is to plant them, whether logs are wanted or not.
        chores = tends && stocked;
      } else if (b.kind === 'mine') makes = this.kindsUnder(b);
      else if (b.kind === 'smithy') makes = FORGED.filter((kind) => ovens || !needsFire(kind));
      else if (b.kind === 'farm') {
        const kinds = new Set<number>();
        for (const i of this.fields.get(b.anchor) ?? []) {
          if (this.data.zones?.[i] === FIELD_SOWN) kinds.add(this.crops.potato[i] ? POTATO : WHEAT);
          kinds.add(this.crops.next[i] ? POTATO : WHEAT);
        }
        // Beds still to be dug count as well, as they do while nobody watches: it is this farm that things are ordered of.
        for (const site of this.sites.values()) if (site.farm === b.anchor) for (const i of site.cells) if (this.data.zones?.[i] === FIELD_TO_SOW) kinds.add(this.crops.next[i] ? POTATO : WHEAT);
        if (ovens) kinds.add(GRAIN);
        const pens = this.pensOf(b);
        if (pens.some(({ pen }) => isMeatAnimal(pen.species))) kinds.add(MEAT);
        makes = [...kinds];
        // Beds to till or to sow, and those with nothing left on them but their seed, to be cut so that they are sown again.
        chores =
          pens.length > 0 ||
          [...this.sites.values()].some((site) => site.farm === b.anchor && !site.doneAt) ||
          !!this.fields.get(b.anchor)?.some((i) => this.crops.units[i] > 0 && cutAt(this.crops, i) === SEED);
      }
      const ripe = this.ripeAt(b);
      out.push({
        anchor: b.anchor,
        kind: b.kind,
        led: !!plan?.boss || !!this.chores,
        makes,
        allows: (kind) => allowed(plan, this.made, this.day, b.anchor, kind, !!this.chores),
        ...(this.burns(b) ? { fuel: bakingOvens(this.ovens(b)).reduce((n, o) => n + this.fuelLeft(b, o), 0) } : {}),
        slots: needsOven(b.kind) ? ovens * BAKERS_AN_OVEN : MAX_SLOTS,
        ...(b.kind === 'smithy' ? { fire: ovens * BAKERS_AN_OVEN, parts: (part: number) => partsIn(this.made, b.anchor, part) } : {}),
        chores,
        beds: b.kind === 'farm' ? this.fields.get(b.anchor)?.length : 0,
        ripe: (kind) => ripe === null || ripe.has(kind),
        tends: tends || (b.kind === 'farm' && !!this.fields.get(b.anchor)?.some((i) => this.plantable(i))),
      });
    }
    return out;
  }

  /** What stands round a farm or a sawmill to be brought in now; null for a building nothing grows for. */
  private ripeAt(b: Building): Set<number> | null {
    if (b.kind === 'sawmill') return new Set(sawReach(this.data.zones, b, this.data.stores?.fields).some((i) => this.fellable(i)) ? WOODS : []);
    if (b.kind !== 'farm') return null;
    const out = new Set<number>([MEAT]);
    for (const i of this.fields.get(b.anchor) ?? []) if (this.crops.units[i] > 0) out.add(cutAt(this.crops, i));
    return out;
  }

  /** What the city has to do besides its working buildings, for its steward. */
  private choresNow(): Chores {
    const s = this.stock;
    const now = this.lastMs;
    const sites = [...this.sites.values()].filter((site) => site.farm < 0 && !(site.doneAt && now - site.doneAt < CONFIRM_MS) && !s.stuck(site.cells, (i) => this.treesAt(i))).length;
    const ways = this.wayPlanned.some((w) => isWayWork(this.ways[w])) ? 1 : 0;
    return choresOf(this.census().adults - allJobCounts(this.census().adults, this.jobs)[ARMY], s.toBring(this.blockFn), this.deals.size > 0, sites + ways, this.marksNow(), waitsForThings(s.sitesShort(), s.own()));
  }

  /** How many marked cells there is something to gather on. */
  private marksNow(): number {
    const reach = this.marked.length ? this.workable() : null;
    return this.marks && reach ? this.marked.filter((i) => reach[i] && this.gatherable(i, this.marks![i])).length : 0;
  }

  /** Whether there is something to gather on a marked cell. */
  private gatherable(i: number, kind: number): boolean {
    if (kind === LOG) return this.fellable(i);
    if (kind === STONE) return this.canMine && this.rocksAt(i) > 0;
    if (kind === SALVAGE) return lootOn(this.loot, i) > 0;
    if (kind === SAPLINGS_MARK) return this.saplingsAt(i) > 0;
    return kind === SEED && this.wildAt(i);
  }

  /** How the people are shared out with the bosses, the steward and those they take on; null while there are none of these. */
  private crewNow(jobs: JobCounts): Crew | null {
    const staff = this.data.staff;
    const posts = this.layout.buildings
      .filter((b) => isWorkplace(b.kind) && !b.planned && !isDoomed(b, this.doomedFn))
      .map((b) => ({ anchor: b.anchor, kind: b.kind as WorkKind, want: jobs[STEWARD] ? 0 : Math.min(seatsIn(b.kind), staff?.get(b.anchor) ?? (b.worked ? 1 : 0)), boss: this.hasBoss(b.anchor), dismissed: this.deeds?.owns(BOSS_NAMED, b.anchor) }));
    const chores = jobs[STEWARD] ? this.chores : null;
    if (!chores && !this.recruits.size && !posts.some((post) => post.boss)) {
      this.hired.clear();
      this.idling.clear();
      return null;
    }
    return crewOf(jobs, posts, this.market?.tasks ?? null, this.hired, this.clock, chores, this.marksNow(), this.idling, this.market?.fed, this.first, chores && this.born);
  }

  /** Says who the bosses are: the oldest worker of each building with one (people are kept in the order they were born). */
  private seatBosses(): void {
    this.bosses.clear();
    for (const anchor of this.crew?.bosses ?? []) {
      const boss = this.people.find((p) => p.farm === anchor && p.job === WORKERS);
      if (boss) this.bosses.set(anchor, boss.id);
    }
  }

  /** What is wrong at a working building by demand and supply (only where that is reckoned: for the country's player). */
  private troubleAt(anchor: number): Trouble | null {
    const shop = this.owner && this.market ? this.marketShops.find((s) => s.anchor === anchor) : undefined;
    if (!shop) return null;
    const b = this.building(anchor);
    const staff = b ? this.playerWants(b) : 0;
    return troubleOf(this.market!, shop, this.crew?.wants.get(anchor) ?? staff);
  }

  /** Demand and supply in the country, for its player's windows (null where they are not reckoned), and what each building is to do. */
  get marketNow(): Market | null {
    return this.market;
  }

  /** The country's chains of production, for its player's window (null while they are not reckoned). */
  get chains(): Chain[] | null {
    if (!this.owner || !this.market) return null;
    return chainsOf(this.market, this.marketShops, (anchor) => this.crew?.wants.get(anchor) ?? this.playerWants(this.building(anchor)), this.lacks);
  }

  /** The beds, the ovens and the fuel missing to feed everyone, for the player's log (null while that is not reckoned). */
  get foodLacks(): (FoodLacks & { fuel: number }) | null {
    return this.lacks;
  }

  /** How a working building's boss (or the steward, where it has none) is doing: at their post, whom they took on, how many more they would, and what each thing's plan for the day is; null where nobody leads it. */
  bossAt(anchor: number): { steward: boolean; seated: boolean; appointed: boolean; hired: number; missing: number; goals: ReadonlyMap<number, number> } | null {
    const steward = !this.hasBoss(anchor);
    if (steward && !this.crew?.led.has(anchor)) return null;
    return { steward, seated: this.crew?.bosses.has(anchor) ?? false, appointed: this.crew?.appointed.has(anchor) ?? false, hired: this.crew?.hired.get(anchor) ?? 0, missing: this.crew?.missing.get(anchor) ?? 0, goals: this.goals.get(anchor) ?? new Map() };
  }

  /** Whether there is a famine, and how many people the steward took from other work to see to the food. */
  get hunger(): { famine: boolean; moved: number } {
    return { famine: this.crew?.famine ?? false, moved: this.crew?.moved ?? 0 };
  }

  /** How many more people each job has than the player gave it, by the bosses, the steward and the commanders: fewer (below 0) of those with no job, and of whom the steward sent to see to the food. */
  get bossed(): number[] {
    const own = allJobCounts(this.census().adults, this.jobs);
    return own.map((n, job) => (this.crew ? this.crew.jobs[job] - n : 0));
  }

  /** How many workers the player put in a building (or, for SPARE, in none) the bosses of others borrowed while there is nothing to do there. */
  lentFrom(anchor: number): number {
    return this.crew?.lent.get(anchor) ?? 0;
  }

  /** Lets go of what a person was at and has them decide again in a moment. */
  private drop(p: Person): void {
    this.release(p);
    this.idle(p, 0.2 + this.rand() * 0.5);
  }

  /** Takes on the job they are given (in the town hall). */
  private change(p: Person): void {
    p.job = p.want;
    p.sentFor = '';
    p.loops = 0;
    p.worked = false;
    this.release(p);
  }

  /**
   * Who lives where: everyone keeps their home while it stands, and those
   * without one move into homes with room. Soldiers live in barracks while
   * there are beds for them: their own barracks if they can, or any others.
   */
  private house(): void {
    const beds = bedsIn(this.layout, this.data.stores?.ovens, this.doomedFn);
    const housed = new Set<number>();
    const settle = (p: Person, anchor: number): boolean => {
      const left = beds.get(anchor) ?? 0;
      if (!left) return false;
      beds.set(anchor, left - 1);
      p.home = anchor;
      housed.add(p.id);
      return true;
    };
    if (beds.size) {
      const soldiers = this.people.filter((p) => p.job === ARMY && p.want === ARMY);
      const own = (p: Person) => this.quarters.get(p.id) ?? p.home;
      for (const p of soldiers) if (p.home === own(p)) settle(p, p.home);
      for (const p of soldiers) if (!housed.has(p.id)) settle(p, own(p));
      for (const p of soldiers) if (!housed.has(p.id)) settle(p, p.home);
      for (const p of soldiers) if (!housed.has(p.id)) for (const anchor of beds.keys()) if (settle(p, anchor)) break;
    }
    const room = new Map<number, number>();
    for (const h of this.homes) room.set(h.anchor, bedCount(h, this.data.stores?.storeys, this.data.stores?.ovens));
    for (const p of this.people) {
      if (housed.has(p.id)) continue;
      const left = room.get(p.home);
      if (left) room.set(p.home, left - 1);
      else p.home = HALL;
    }
    let k = 0;
    for (const p of this.people) {
      if (p.home !== HALL) continue;
      while (k < this.homes.length && !room.get(this.homes[k].anchor)) k++;
      if (k >= this.homes.length) break;
      const home = this.homes[k];
      room.set(home.anchor, room.get(home.anchor)! - 1);
      p.home = home.anchor;
    }
  }

  /**
   * Someone who comes (born at `born`, server seconds, when that is kept):
   * where the page left them; a founder from the jeep (null while they are
   * still in it); a child just born in the home they were born in; anyone
   * else in the town hall. Each comes out in a moment.
   */
  private spawn(id: number, t: number, born = -Infinity): Person | null {
    const p: Person = {
      id,
      calling: callingOf(this.hall.key, id),
      job: UNEMPLOYED,
      want: UNEMPLOYED,
      seen: UNEMPLOYED,
      home: HALL,
      farm: -1,
      x: 0,
      y: 0,
      dx: 0,
      dy: 1,
      side: 0,
      ox: 0,
      oy: 0,
      held: 0,
      cx: 0,
      cy: 0,
      speed: 0,
      walked: 0,
      doing: { kind: 'idle', until: 0 },
      place: NOWHERE,
      spot: -1,
      oven: -1,
      load: 0,
      from: -1,
      to: -1,
      fetch: 0,
      toKind: 0,
      src: -1,
      beast: 0,
      aim: '',
      deal: '',
      sentFor: '',
      order: null,
      chase: null,
      victim: null,
      leadHurt: 0,
      more: 0,
      lead: 0,
      pen: -1,
      patch: -1,
      loops: 0,
      worked: false,
      alpha: 1,
      born,
      life: Infinity,
      fed: Infinity,
      death: Infinity,
      sleepy: this.usualSleepiness(id, this.nowSec),
      k: this.people.length,
    };
    const saved = this.resumeRow(id);
    if (saved && this.caught) {
      this.putBack(p, saved);
      return p;
    }
    const exit = this.jeep ? this.jeep.exits[id] : null;
    if (!exit || t > exit.t + 6) {
      const home = this.nowSec - born < 60 ? this.birthHome() : null;
      [p.x, p.y] = this.takeSpot(p, home ? home.anchor : HALL);
      p.doing = { kind: 'inside', building: p.place, until: this.clock + (home ? 3 : 0) + this.rand() * 5 };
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

  /** Lets go of the building site, field or tree a person had, and of the things and places held for them. */
  private release(p: Person): void {
    for (const site of this.sites.values()) {
      const k = site.by.indexOf(p.id);
      if (k >= 0) site.by.splice(k, 1);
    }
    for (const [cell, id] of this.chops) if (id === p.id) this.chops.delete(cell);
    for (const [cell, id] of this.mines) if (id === p.id) this.mines.delete(cell);
    for (const [cell, id] of this.wayChops) if (id === p.id) this.wayChops.delete(cell);
    for (const [cell, id] of this.harvests) if (id === p.id) this.harvests.delete(cell);
    for (const [cell, id] of this.gathers) if (id === p.id) this.gathers.delete(cell);
    for (const [cell, id] of this.salvages) if (id === p.id) this.salvages.delete(cell);
    for (const [cell, id] of this.plantings) if (id === p.id) this.plantings.delete(cell);
    this.unclaimFor(p);
    this.unholdFor(p);
  }

  /** Holds a thing of what `want` asks for (anything, for 0) on cell `from` for a person to fetch (see Stock.claim); false when none is free there. */
  private claimFor(p: Person, from: number, want = 0): boolean {
    const kind = this.stock.claim(from, want);
    if (!kind) return false;
    p.from = from;
    p.fetch = kind;
    return true;
  }

  /** Lets go of the thing held for a person to fetch, if any. */
  private unclaimFor(p: Person): void {
    if (p.from >= 0) this.stock.unclaim(p.from, p.fetch);
    p.from = -1;
    p.fetch = 0;
  }

  /** Holds a place on cell `to` for a person to put a thing of `kind` down. */
  private holdFor(p: Person, to: number, kind: number): void {
    this.stock.hold(to, kind);
    p.to = to;
    p.toKind = kind;
  }

  /** Lets go of the place held for a person to put a thing down, if any. */
  private unholdFor(p: Person): void {
    if (p.to >= 0) this.stock.unhold(p.to, p.toKind);
    p.to = -1;
    p.toKind = 0;
  }

  /** The homes (and barracks) somebody lives in. */
  private livedIn(): Set<number> {
    const out = this.shown.lived;
    out.clear();
    for (const p of this.people) if (p.home !== HALL) out.add(p.home);
    return out;
  }

  /** Whether it is time for a person to sleep at `t` (server seconds; see daytime.ts). */
  private asleep(p: Person, t = this.nowSec): boolean {
    if (!this.sleepOn(t) || this.calledTo(p) >= 0) return false;
    if (p.job === ARMY && (this.abed.has(p.id) || this.turns.has(p.id))) return this.abed.has(p.id);
    return sleepLeft(p.id, hourAt(this.hall.col, t)) > 0;
  }

  /** Whether people here sleep at all at `t` (server seconds): not on their country's first day. */
  private sleepOn(t: number): boolean {
    return this.data.nights === true && t >= upUntil(this.data.founded);
  }

  /** Whether a person is asleep in their bed now. */
  private inBed(p: Person): boolean {
    return p.doing.kind === 'inside' && p.doing.building === p.home && this.asleep(p);
  }

  /** How sleepy person `id` is at `t` (server seconds) if they have slept every night. */
  private usualSleepiness(id: number, t: number): number {
    return this.sleepOn(t) ? sleepinessAt(id, hourAt(this.hall.col, t)) : 0;
  }

  /** Nobody saw how people slept till `t` (server seconds): as every night, and the soldiers begin their turns anew. */
  private restAll(t: number): void {
    for (const p of this.people) p.sleepy = this.usualSleepiness(p.id, t);
    this.turns.clear();
    this.abed = new Set();
  }

  /** How sleepy someone is, and whether they are asleep in bed; null where nobody sleeps, or they are not here. */
  sleepOf(id: number): { sleepy: number; asleep: boolean } | null {
    const p = this.people.find((q) => q.id === id);
    return p && this.sleepOn(this.nowSec) ? { sleepy: p.sleepy, asleep: this.inBed(p) } : null;
  }

  /** How many people are asleep in their beds now. */
  get sleeping(): number {
    return this.people.reduce((n, p) => n + (this.inBed(p) ? 1 : 0), 0);
  }

  /** Puts a person to bed where they live, without walking there. */
  private putToBed(p: Person): void {
    [p.x, p.y] = this.takeSpot(p, this.building(p.home) ? p.home : HALL);
    p.speed = 0;
    p.doing = { kind: 'inside', building: p.place, until: this.clock };
  }

  // What people do

  private step(p: Person, h: number): void {
    if (this.out.size && this.out.has(p.id)) {
      p.alpha = 0;
      return;
    }
    if (p.alpha < 1) p.alpha = Math.min(1, p.alpha + h * 1.5);
    p.sleepy = this.sleepOn(this.nowSec) ? sleepier(p.sleepy, h, this.inBed(p)) : 0;
    if (!p.load && LEFT_AT_NIGHT.has(p.doing.kind) && (this.asleep(p) || this.toEat.has(p.id))) {
      // Off to bed, or to eat: the work stays as far along as it is.
      this.release(p);
      this.think(p);
    }
    const d = p.doing;
    let tx = 0;
    let ty = 0;
    switch (d.kind) {
      case 'inside':
        if (p.victim) this.slaughterOn(p, p.victim, d);
        // The hungry get up to eat.
        if (this.toEat.has(p.id) && !p.victim && (this.clock >= d.until || this.inBed(p))) {
          this.leave(p, d.building);
          break;
        }
        if (this.clock < d.until) break;
        // They sleep on where they live till morning, and a new job is theirs without getting up for it.
        if (d.building === p.home && this.asleep(p)) {
          if (p.want !== p.job) this.change(p);
          else this.lieDown(p, d.building);
        } else if (this.watered(p, d.building)) this.flood(d.building);
        else if (!this.bakeNext(p, d)) this.leave(p, d.building);
        break;
      case 'idle':
      case 'tend':
        if (this.clock >= d.until) this.think(p);
        break;
      case 'chop': {
        if (!this.fellable(d.cell) || this.chops.get(d.cell) !== p.id || (p.aim !== 'stoke' && this.planMet(p, this.logAt(d.cell)))) {
          // Felled already (or let go, or no more such logs are planned): on to the next.
          if (this.chops.get(d.cell) === p.id) this.chops.delete(d.cell);
          this.think(p);
          break;
        }
        // The work on a tree stays done when they leave it: whoever comes back to it carries on.
        const done = (this.chopDone.get(d.cell) ?? 0) + h;
        if (done >= CHOP_TREE - 1e-6) this.fell(p, d.cell);
        else this.chopDone.set(d.cell, done);
        break;
      }
      case 'mine': {
        if (this.rocksAt(d.cell) <= 0 || this.mines.get(d.cell) !== p.id) {
          // Mined already (or let go): on to the next.
          if (this.mines.get(d.cell) === p.id) this.mines.delete(d.cell);
          this.think(p);
          break;
        }
        // As with trees, the work on a boulder stays done when they leave it.
        const done = (this.mineDone.get(d.cell) ?? 0) + h;
        if (done >= MINE_STONE - 1e-6) this.mineRock(p, d.cell);
        else this.mineDone.set(d.cell, done);
        break;
      }
      case 'fellWay': {
        if (wayLeft(this.ways[d.cell]) <= 0 || this.wayChops.get(d.cell) !== p.id) {
          // Cleared already (or let go): on to the next.
          if (this.wayChops.get(d.cell) === p.id) this.wayChops.delete(d.cell);
          this.think(p);
          break;
        }
        const done = (this.wayChopDone.get(d.cell) ?? 0) + h;
        if (done < this.wayClearTime(d.cell) - 1e-6) {
          this.wayChopDone.set(d.cell, done);
          break;
        }
        // The log or the stone is carried back, onto open ground of the country, however far out the road goes.
        const [wdc, wdr] = this.wayCell(d.cell);
        const { trees, rocks } = this.wayLoadAt(d.cell);
        const col = wrapCol(this.hall.col + wdc);
        const row = this.hall.row + wdr;
        const thing = trees > 0 ? this.woodOf(wdc, wdr, trees - 1) : stoneOf(col, row, this.code(col, row), rocks - 1);
        this.wayChopDone.delete(d.cell);
        this.wayChops.delete(d.cell);
        this.clearedWay(d.cell);
        p.load = thing;
        this.groundStale = true;
        this.think(p);
        break;
      }
      case 'buildWay': {
        if (!isWayWork(this.ways[d.cell]) || wayLeft(this.ways[d.cell]) > 0 || this.wayChops.get(d.cell) !== p.id) {
          // Laid already, taken away, or let go: on to the next.
          if (this.wayChops.get(d.cell) === p.id) this.wayChops.delete(d.cell);
          this.think(p);
          break;
        }
        const done = (this.wayLaid.get(d.cell) ?? 0) + h;
        if (done < this.wayWorkTime(d.cell) - 1e-6) {
          this.wayLaid.set(d.cell, done);
          break;
        }
        this.wayLaid.delete(d.cell);
        this.wayChops.delete(d.cell);
        // Laid, or taken up.
        this.setWay(d.cell, this.ways[d.cell] === WAY_DOOMED ? 0 : WAY_ROAD);
        this.think(p);
        break;
      }
      case 'pump': {
        // Everyone at it adds their share; what is done stays done.
        if (p.farm !== d.building || p.want !== p.job || this.mineState(d.building) !== FLOODED) {
          this.think(p);
          break;
        }
        const done = Math.min(PUMP_SECONDS, (this.pumpDone.get(d.building) ?? 0) + h);
        this.pumpDone.set(d.building, done);
        if (done < PUMP_SECONDS - 1e-6 || !this.owner) break;
        this.pumpDone.delete(d.building);
        this.mineHere.set(d.building, DRAINED);
        this.hooks.onMine?.(d.building, DRAINED, 0);
        this.think(p);
        break;
      }
      case 'drill': {
        if (p.want !== p.job || !this.toSurvey(d.cell)) {
          this.think(p);
          break;
        }
        const done = Math.min(SURVEY_SECONDS, (this.drillDone.get(d.cell) ?? 0) + h);
        this.drillDone.set(d.cell, done);
        if (done < SURVEY_SECONDS - 1e-6 || !this.owner) break;
        this.drillDone.delete(d.cell);
        this.surveyedHere.add(d.cell);
        this.hooks.onSurvey?.(d.cell);
        this.think(p);
        break;
      }
      case 'harvest':
        if (this.crops.units[d.cell] <= 0 || this.harvests.get(d.cell) !== p.id || this.planMet(p, cutAt(this.crops, d.cell))) {
          if (this.harvests.get(d.cell) === p.id) this.harvests.delete(d.cell);
          this.think(p);
        } else if (this.clock >= d.until) this.cut(p, d.cell);
        break;
      case 'gather':
        if (this.gathers.get(d.cell) !== p.id || !this.wildAt(d.cell)) {
          if (this.gathers.get(d.cell) === p.id) this.gathers.delete(d.cell);
          this.think(p);
        } else if (this.clock >= d.until) {
          this.gathers.delete(d.cell);
          // A tuft gives a seed and is gone, for everyone: counted like a felled tree (see wildLeft).
          this.take(d.cell);
          if (this.owner) this.woods.felled(d.cell, this.grownAt[d.cell] + this.wild[d.cell]);
          p.load = this.potato[d.cell] ? POTATO : SEED;
          if (this.marks?.[d.cell] === SEED && !this.wildHere(d.cell)) this.markDone(d.cell);
          this.think(p);
        }
        break;
      case 'steal':
        if (d.cell !== this.raidCell) this.think(p);
        else if (this.clock >= d.until) this.steal(p);
        break;
      case 'trade':
        if (this.clock >= d.until) this.trade(p);
        break;
      case 'salvage':
        if (this.salvages.get(d.cell) !== p.id || lootOn(this.loot, d.cell) <= 0) {
          if (this.salvages.get(d.cell) === p.id) this.salvages.delete(d.cell);
          this.think(p);
        } else if (this.clock >= d.until) this.pickUpLoot(p, d.cell);
        break;
      case 'plant':
        if (this.plantings.get(d.cell) !== p.id || !this.plantable(d.cell) || p.load !== seedOf(this.crops.potato[d.cell])) {
          if (this.plantings.get(d.cell) === p.id) this.plantings.delete(d.cell);
          this.think(p);
        } else if (this.clock >= d.until) {
          // One more plant on the bed: it grows with the rest.
          this.plantings.delete(d.cell);
          this.crops.plants[d.cell]++;
          p.load = 0;
          this.cropsDirty = true;
          this.think(p);
        }
        break;
      case 'setTree': {
        const mill = p.farm >= 0 ? this.building(p.farm) : null;
        if (this.plants.get(d.cell) !== p.id || !isSapling(p.load) || mill?.kind !== 'sawmill' || !this.plantSpot(mill, d.cell)) {
          if (this.plants.get(d.cell) === p.id) this.plants.delete(d.cell);
          this.think(p);
        } else if (this.clock >= d.until) {
          // Planted: it grows from now on.
          this.plants.delete(d.cell);
          this.grove.wood[d.cell] = woodIndex(p.load);
          this.grove.growth[d.cell] = 0;
          p.load = 0;
          this.groveChanged();
          this.think(p);
        }
        break;
      }
      case 'dig':
        if (this.digs.get(d.cell) !== p.id || p.load || !this.diggable(d.cell)) {
          if (this.digs.get(d.cell) === p.id) this.digs.delete(d.cell);
          this.think(p);
        } else if (this.clock >= d.until) {
          // A sapling cut from a wild tree, a third of its crown with it: a forester takes it to plant by the sawmill, a gatherer puts it down for the carriers.
          this.digs.delete(d.cell);
          if (this.sproutAt(d.cell)) {
            // A young planted tree in the way of a road.
            p.load = saplingOf(this.grove.wood[d.cell]);
            this.uproot(d.cell);
          } else p.load = this.digUp(d.cell);
          if (this.marks?.[d.cell] === SAPLINGS_MARK && this.saplingsAt(d.cell) <= 0) this.markDone(d.cell);
          this.think(p);
        }
        break;
      case 'catch':
        this.runDown(p, d.cell, h);
        break;
      case 'build': {
        const site = this.sites.get(d.site);
        if (!site || !site.by.includes(p.id) || site.doneAt) {
          this.think(p);
          break;
        }
        // Someone else's country: its owner's browser decides what gets built.
        // A building goes up here only once everything it takes lies on its
        // cells as the owner stored it (their builders brought it, and build
        // it now); till then those here wait by it, as they would for
        // whatever is still being brought.
        if (!this.owner && !this.ownerStocked(site)) {
          this.idle(p, 1 + this.rand());
          break;
        }
        // Everyone on a site adds their share: two builders build twice as fast.
        site.progress = Math.min(1, site.progress + h / site.seconds);
        if (site.progress >= 1) {
          if (site.kind === 'sow') {
            // The first seed (or potato) goes into the bed, and starts to grow.
            plantBed(this.crops, site.anchor, isSeed(p.load) ? p.load === POTATO : this.crops.next[site.anchor] === 1);
            if (isSeed(p.load)) p.load = 0;
            this.cropsDirty = true;
          }
          this.finish(site);
          this.think(p);
        }
        break;
      }
      case 'walk':
        this.move(p, d, h);
        if (p.doing === d) {
          // They keep to one side of the way they walk, as far as there is room (see steer).
          tx = -p.dy * p.side;
          ty = p.dx * p.side;
        }
        break;
    }
    if (p.doing.kind !== 'walk') p.side = 0;
    if (p.doing.kind !== 'catch') p.chase = null;
    if (p.victim && p.doing.kind !== 'inside' && !(p.doing.kind === 'walk' && 'act' in p.doing.then && p.doing.then.act === 'kill')) p.victim = null;
    const k = Math.min(1, h * 6);
    p.ox += (tx - p.ox) * k;
    p.oy += (ty - p.oy) * k;
  }

  /** Someone felled the tree they were at: counted (by the owner's browser), and they pick up its log to put it down. */
  private fell(p: Person, cell: number): void {
    // A grown tree the foresters planted (no wild one left there) gives two saplings: one is planted where it stood, unless road or a home goes there, and one is for more wood.
    const planted = this.treesAt(cell) <= 0 && this.ripeTree(cell);
    const wood = this.logAt(cell);
    if (this.postOf(p)?.kind === 'sawmill') this.countMade(p.farm, wood);
    this.chops.delete(cell);
    this.chopDone.delete(cell);
    if (planted && toClear(this.data.zones?.[cell] ?? 0)) this.uproot(cell);
    else if (planted) {
      this.grove.growth[cell] = 0;
      this.groveChanged();
      this.spareSapling(cell);
    } else {
      this.take(cell);
      if (this.owner) this.woods.felled(cell, this.grownAt[cell]);
    }
    p.load = wood;
    this.groundStale = true;
    if (this.marks?.[cell] === LOG && this.treesAt(cell) <= 0) this.markDone(cell);
    this.think(p);
  }

  /** The second sapling of a planted tree just felled lies down by it, while the sawmills have open ground for more than lie ready: nobody needs them in heaps. */
  private spareSapling(cell: number): void {
    const open = new Set<number>();
    for (const b of this.layout.buildings) {
      if (b.kind === 'sawmill' && !b.planned) for (const i of sawReach(this.data.zones, b, this.data.stores?.fields)) if (!this.plants.has(i) && this.plantSpot(b, i)) open.add(i);
    }
    if (open.size <= this.stock.freeCount(SAPLING)) return;
    const kind = saplingOf(this.grove.wood[cell]);
    const to = this.stock.dropNear(...middle(cell), kind, this.blockFn);
    if (to >= 0 && this.stock.put(to, kind)) this.moved(to);
  }

  /** Someone mined the boulder they were at: counted (by the owner's browser), and they carry the stone off to put it down. */
  private mineRock(p: Person, cell: number): void {
    const stone = this.stoneAt(cell);
    this.mines.delete(cell);
    this.mineDone.delete(cell);
    // Counted here at once, until the database has it (a count it never took is let go first).
    this.minedNow(cell);
    const cut = this.rockCuts.get(cell);
    if (cut) {
      cut.n++;
      cut.at = this.lastMs;
    } else this.rockCuts.set(cell, { n: 1, base: this.data.mined?.[cell] ?? 0, at: this.lastMs });
    if (this.owner) this.woods.mined?.(cell, this.rawRocks[cell]);
    p.load = stone;
    if (this.marks?.[cell] === STONE && this.rocksAt(cell) <= 0) this.markDone(cell);
    this.think(p);
  }

  /**
   * A carrier goes to the cell the player robs while things are set out
   * there for them (see raids.ts), across the robbed country's land, picks
   * one up and carries it home to a warehouse, as anything they carry. False
   * when there is nothing to fetch.
   */
  private stealWork(p: Person): boolean {
    const g = this.raidCell;
    if (g < 0 || !this.owner) return false;
    // As many go as things wait there, the nearest first.
    let going = 0;
    for (const q of this.people) {
      if (q === p) continue;
      const d = q.doing;
      if (d.kind === 'steal' || (d.kind === 'walk' && d.then.kind === 'steal')) going++;
    }
    // One goes as soon as the raid starts, to wait there for the first of them.
    if (going >= Math.max(1, this.raidWaiting) || this.skipping(g)) return false;
    if (!this.workable()[g]) return false;
    if (this.goTo(p, g, { kind: 'steal', cell: g })) return true;
    this.skipCells.set(g, this.clock + SKIP_SECONDS);
    return false;
  }

  /** A thief at the robbed cell picks up a thing set out there for them, if one is left, and carries it home. */
  private steal(p: Person): void {
    const kind = this.raidWaiting > 0 ? (this.hooks.onSteal?.() ?? 0) : 0;
    if (kind) {
      this.raidWaiting--;
      p.load = kind;
    } else {
      // Nothing yet: they wait there, but not for good nor through the night.
      if (this.asleep(p) || this.clock - this.raidSince > THIEF_WAITS) {
        this.skipCells.set(this.raidCell, this.clock + SKIP_SECONDS);
        this.think(p);
        return;
      }
      p.doing = { kind: 'steal', cell: this.raidCell, until: this.clock + PICK_UP };
      return;
    }
    this.think(p);
  }

  /**
   * A carrier off for what was agreed with another country (see trade.ts):
   * to fetch what is paid for already, or with payment from home, once there
   * is enough of it for one more deal. False when there is nothing to do.
   */
  private tradeWork(p: Person): boolean {
    if (!this.owner || !this.deals.size) return false;
    for (const d of this.deals.values()) {
      if (d.crew) continue;
      const due = this.dealDue(p, d);
      if (due && this.dealWork(p, d, due)) return true;
    }
    return false;
  }

  /** What there is to do for a deal besides what others are off for: goods paid for to fetch, payment to bring, or nothing (''). */
  private dealDue(p: Person, d: TownDeal): '' | 'fetch' | 'pay' {
    if (!d.way.stands.length || (this.dealSkip.get(d.id) ?? 0) > this.clock) return '';
    let paying = 0;
    let fetching = 0;
    for (const q of this.people) {
      if (q === p || q.deal !== d.id) continue;
      if (q.aim === 'pay') paying += q.load ? q.more + 1 : 1;
      else fetching += carryOf(q.beast);
    }
    if (owed(d) > fetching) return 'fetch';
    if (owing(d) <= paying) return '';
    const short = d.wn - ((d.p + paying) % d.wn);
    return this.stock.freeCount(d.wk) < short ? '' : 'pay';
  }

  /** Sets a carrier off to do it; false when they can not. */
  private dealWork(p: Person, d: TownDeal, due: 'fetch' | 'pay'): boolean {
    if (due === 'fetch') return this.goTrade(p, d);
    const from = this.stock.freeNear(p.x, p.y, d.wk, (i) => this.skipping(i));
    if (from < 0 || !this.claimFor(p, from, d.wk)) return false;
    p.aim = 'pay';
    p.deal = d.id;
    if (this.goNextTo(p, from, { kind: 'pickup', cell: from })) return true;
    p.aim = '';
    p.deal = '';
    this.release(p);
    this.skipCells.set(from, this.clock + SKIP_SECONDS);
    return false;
  }

  /**
   * A carrier is one of those the player sent for a deal: as many of them go
   * as were chosen, each with the animal chosen (fetched first; on foot, theirs
   * is taken back first), before anything else there is to carry. With none
   * of that kind fit to go in the country any more, they go as they are.
   */
  private crewWork(p: Person): boolean {
    if (!this.owner || !this.deals.size) return false;
    const was = p.sentFor;
    p.sentFor = '';
    for (const d of this.deals.values()) {
      if (!d.crew || (was && was !== d.id && this.deals.has(was) && this.dealDue(p, this.deals.get(was)!))) continue;
      if (!crewOpen(d, this.people.filter((q) => q !== p && q.sentFor === d.id && q.job === TRANSPORT).length)) continue;
      const due = this.dealDue(p, d);
      if (!due) continue;
      const { beast } = d.crew;
      if (p.beast !== beast && (!beast || this.helpers(beast))) {
        // The animal is out with somebody else: they will go, or this one once it is back.
        if (beast && !this.penWith(p, beast)) continue;
        p.sentFor = d.id;
        if (p.beast && this.stable(p)) return true;
        if (beast) {
          if (this.fetchBeast(p, beast)) return true;
          p.sentFor = '';
          continue;
        }
      }
      p.sentFor = d.id;
      if (this.dealWork(p, d, due)) return true;
      p.sentFor = '';
    }
    return false;
  }

  /** How many animals of a kind are fit to go with carriers, those out with them too. */
  helpers(species: number): number {
    let n = 0;
    if (this.herdsOn)
      for (const b of this.layout.buildings) {
        if (b.kind !== 'farm' || isDoomed(b, this.doomedFn)) continue;
        for (const { pen } of this.pensOf(b)) if (pen.species === species) n += helpersOf(pen);
      }
    return n;
  }

  /** How much more payment for a deal a carrier can take along, with what they have and others bring. */
  private payRoom(p: Person): number {
    const d = this.deals.get(p.deal);
    if (!d) return 0;
    let paying = p.more + 1;
    for (const q of this.people) if (q !== p && q.deal === d.id && q.aim === 'pay') paying += q.load ? q.more + 1 : 1;
    return owing(d) - paying;
  }

  /** Sets a carrier walking to the warehouse a deal was made at; false (and it is left alone for a while) when there is no way. */
  private goTrade(p: Person, d: TownDeal): boolean {
    const { stands } = d.way;
    // The way was closed meanwhile (something was built on it).
    if (!stands.length) return false;
    const [col, row] = stands[p.id % stands.length];
    const w = this.wayNode(wrapDx(col - this.hall.col), row - this.hall.row);
    p.deal = d.id;
    if (this.goWay(p, w, jitter(this.wayMid(w), this.rand, 0.4), { kind: 'trade' })) return true;
    p.deal = '';
    this.dealSkip.set(d.id, this.clock + SKIP_SECONDS);
    return false;
  }

  /** With the payment in hand, off to where it is due; false when it is not any more (they take it back home then). */
  private payWith(p: Person): boolean {
    const d = this.deals.get(p.deal);
    return !!d && p.load === d.wk && owing(d) > 0 && this.goTrade(p, d);
  }

  /** A carrier at another country's warehouse hands over what they brought, and takes what is paid for by now. */
  private trade(p: Person): void {
    const d = this.deals.get(p.deal);
    if (d && this.owner) {
      let gave = 0;
      if (p.aim === 'pay' && p.load === d.wk) {
        gave = Math.min(p.more + 1, owing(d));
        d.p += gave;
        if (gave > p.more) {
          p.load = 0;
          p.more = 0;
          p.src = -1;
        } else p.more -= gave;
      }
      const took = p.load ? 0 : Math.min(carryOf(p.beast), owed(d));
      if (took) {
        d.t += took;
        p.load = d.gk;
        p.more = took - 1;
        p.src = -1;
      }
      if (gave || took) this.hooks.onDeal?.(d.id, d.p, d.t);
      p.loops++;
    }
    p.aim = '';
    p.deal = '';
    this.think(p);
  }

  /**
   * A carrier with nothing lying about to fetch sees to the country's trade
   * warehouses: brings there what they offer, and takes what was paid there
   * to the other warehouses (see Stock.restock).
   */
  private restock(p: Person): boolean {
    const job = this.stock.restock(p.x, p.y, this.blockFn, (i) => this.skipping(i));
    if (!job || !this.claimFor(p, job.from, job.kind)) return false;
    this.holdFor(p, job.to, job.kind);
    if (this.goNextTo(p, job.from, { kind: 'pickup', cell: job.from })) return true;
    this.release(p);
    this.skipCells.set(job.from, this.clock + SKIP_SECONDS);
    return false;
  }

  /** Someone picked up a thing lying in the player's ruins: gone from there at once (stored by the owner's browser), and they carry it off to put it down in their country. */
  private pickUpLoot(p: Person, cell: number): void {
    this.salvages.delete(cell);
    const { kind, ruin } = takeLoot(this.loot, cell);
    if (kind) {
      if (this.owner) this.hooks.onLoot?.(this.loot!.ruins[ruin].key, this.loot!.ruins[ruin].items.slice());
      p.load = kind;
    }
    if (this.marks?.[cell] === SALVAGE && lootOn(this.loot, cell) <= 0) this.markDone(cell);
    this.think(p);
  }

  /** A tree felled or a tuft of wild wheat gathered on a cell: counted here at once, until the database has it. */
  private take(cell: number): void {
    const felled = this.data.felled?.[cell] ?? 0;
    const cut = this.cuts.get(cell);
    if (cut) {
      cut.n++;
      cut.at = this.lastMs;
    } else this.cuts.set(cell, { n: 1, base: felled, at: this.lastMs });
  }

  /** Trees felled and tufts gathered on a cell, the ones just taken here and not yet in the database too. */
  private taken(i: number): number {
    const felled = this.data.felled?.[i] ?? 0;
    const cut = this.cuts.get(i);
    return cut ? Math.max(felled, cut.base + cut.n) : felled;
  }

  /**
   * A building site or field is done: what was brought to build it with goes
   * into it, and the owner's browser stores what now stands there (and what
   * was used up, at once, so that nothing is built for free).
   */
  private finish(site: Site): void {
    site.by = [];
    site.doneAt = this.lastMs;
    // Someone else's country: what was built with stays as it lies until the owner's browser stores the building (and what it used up).
    if (!this.owner && site.need.length) return;
    let used = false;
    const logs: number[] = [];
    site.need.forEach((kind, k) => {
      for (let n = 0; n < (site.each ?? SITE_THINGS); n++) {
        const has = kind ? this.stock.take(site.cells[k], kind) : 0;
        if (!has) return;
        logs.push(has);
        used = true;
      }
    });
    if (used) this.itemsDirty = true;
    const zones = this.data.zones;
    if (!this.owner || !zones) return;
    if (site.kind === 'unbuild') {
      // Pulled down: what it was built of lies where it stood, for the carriers (by it, while the home stands on or off the water a pier stood on), and its marks go.
      const upper = (site.floor ?? 1) > 1;
      site.gives?.forEach((kind, k) => {
        if (!kind) return;
        const at = site.cells[k];
        if (!upper && this.flat[at] === 1 && this.stock.put(at, kind)) this.moved(at);
        else {
          const to = this.stock.dropNear(...middle(at), kind, this.blockFn);
          if (to >= 0 && this.stock.put(to, kind)) this.moved(to);
        }
        used = true;
      });
      if (this.marks && !upper) {
        for (const i of site.cells) if (this.marks[i] === UNBUILD) this.marks[i] = 0;
        this.marksDirty = true;
      }
    }
    if (site.extra) {
      // The stones of ovens taken apart, or pulled down with their bakery: by it, for the carriers.
      const shop = site.shop === undefined ? null : this.building(site.shop);
      const [x, y] = shop ? frontOf(shop) : [site.dc + site.w / 2, site.dr + site.h / 2];
      for (const kind of site.extra) {
        const to = this.stock.dropNear(x, y, kind, this.blockFn);
        if (to >= 0 && this.stock.put(to, kind)) this.moved(to);
        used = true;
      }
    }
    // A home is of the wood most of its logs were (once the server keeps homes of woods).
    const changes = siteChanges(zones, site, this.data.woods ? woodOfLogs(logs) : 0);
    if (used && this.caught) {
      this.itemsDirty = false;
      this.itemsReported = this.clock;
      this.hooks.onItems?.(this.stock.items.slice());
    }
    if (changes.length) this.onComplete(changes);
    if (site.kind === 'storey') this.hooks.onStorey?.(site.anchor, 1);
    else if (site.floor) this.hooks.onStorey?.(site.anchor, -1);
    else if (site.shop !== undefined) {
      const k = this.building(site.shop)?.cells.indexOf(site.anchor) ?? -1;
      // An oven just built has no fuel in it, and what was in one taken apart is gone.
      if (this.made.fuel?.delete(site.anchor)) this.madeDirty = true;
      if (k >= 0) this.hooks.onOven?.(site.shop, k, site.kind === 'oven', materialOfItem(logs[0] ?? 0));
    }
    // The marks are stored with it, so nothing put up there later is pulled down by them.
    if (site.kind === 'unbuild' && this.marksDirty && this.marks && this.caught) {
      this.marksDirty = false;
      this.hooks.onGather?.(this.marks.slice());
    }
  }

  private move(p: Person, walk: Walk, h: number): void {
    if (walk.wait && this.clock < walk.wait) {
      p.speed = 0;
      return;
    }
    const cell = this.wayOfPoint(p.x, p.y);
    const indoors = walk.then.kind === 'stay' || walk.then.kind === 'out' || walk.goal < 0;
    let target = indoors ? INDOOR_PACE : cell >= 0 && this.walkCost[cell] === COST_ROAD ? ROAD_PACE : cell >= 0 && this.treesAtWay(cell) > 0 ? WOOD_PACE : PACE;
    if (p.beast && !indoors) target = PACE * beastPace(p.beast, this.landAt(p.x, p.y), cell >= 0 && this.walkCost[cell] === COST_ROAD, cell >= 0 && this.treesAtWay(cell) > 0);
    if (!indoors && this.calledTo(p) >= 0) target *= RUN;
    // Easing off over the last few steps, and speeding up gently from a standstill.
    target *= Math.min(1, 0.35 + this.toGo(p, walk) / 0.5);
    // Slower, or waiting, for whoever is in the way (see steer).
    const slow = this.slows[p.k] ?? 1;
    target *= slow;
    p.speed += (target - p.speed) * Math.min(1, h * 5);
    // Creeping on at the least, unless they wait for someone.
    let left = Math.max(slow < 0.05 ? 0 : 0.05, p.speed) * h;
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
    if (walk.at < walk.path.length) return;
    if (walk.saddle) this.mount(p, walk.then, walk.saddle);
    else this.arrive(p, walk.then);
  }

  /** Works out, before people make way for each other, how far inside a building each one is and which square they are in. */
  private measure(): void {
    const n = this.people.length;
    if (this.depths.length !== n) {
      this.depths = new Float32Array(n);
      this.slows = new Float32Array(n).fill(1);
      this.next = new Int32Array(n);
      this.posX = new Float32Array(n);
      this.posY = new Float32Array(n);
      this.velX = new Float32Array(n);
      this.velY = new Float32Array(n);
      this.speeds = new Float32Array(n);
      this.flags = new Uint8Array(n);
      this.fineNext = new Int32Array(n);
      this.fineOf = new Int32Array(n);
    }
    this.head.fill(-1);
    for (let i = 0; i < n; i++) {
      const p = this.people[i];
      p.k = i;
      const depth = (this.depths[i] = this.depth(p.x, p.y));
      const x = (this.posX[i] = p.x + p.ox + p.cx);
      const y = (this.posY[i] = p.y + p.oy + p.cy);
      const d = p.doing;
      const moving = d.kind === 'walk' && p.speed > 0.05;
      this.velX[i] = moving ? p.dx * p.speed : 0;
      this.velY[i] = moving ? p.dy * p.speed : 0;
      this.speeds[i] = p.speed;
      this.flags[i] =
        (p.alpha >= 0.05 ? SEEN : 0) | (depth > 0 ? INDOORS : 0) | (moving ? MOVING : 0) | (d.kind === 'walk' && d.then.kind === 'stay' ? COMING_IN : 0);
      const b = this.bucket(x, y);
      this.next[i] = this.head[b];
      this.head[b] = i;
    }
  }

  private bucket(x: number, y: number): number {
    const bx = Math.max(0, Math.min(BUCKETS - 1, Math.floor((x + MARGIN) / BUCKET)));
    const by = Math.max(0, Math.min(BUCKETS - 1, Math.floor((y + MARGIN) / BUCKET)));
    return by * BUCKETS + bx;
  }

  /**
   * People see each other coming and make way, each by what they see, the
   * same rules for everyone so two who meet agree. For whoever they would run
   * into soonest within LOOK_AHEAD seconds: coming head on, both keep right;
   * standing in the way, or walking the same way slower than people walk,
   * they are passed on the side with more room (or followed, when there is
   * none); crossing, whoever has the other coming from their right lets them
   * go first. Doorways have no room to pass: whoever goes in waits a little
   * before the door, to its side, while someone comes out of it, and whoever
   * comes out waits inside for someone who has just come in. Nobody waits
   * longer than PATIENCE (at a door, DOOR_PATIENCE).
   */
  private steer(h: number): void {
    const people = this.people;
    const n = people.length;
    const depth = this.depths;
    this.slows.fill(1);
    // Who is coming out of a door: the point in front of it their walk ends at.
    const leaving: Point[] = [];
    for (const q of people) if (q.doing.kind === 'walk' && q.doing.then.kind === 'out' && q.alpha >= 0.05) leaving.push(q.doing.end);
    for (let i = 0; i < n; i++) {
      const p = people[i];
      const d = p.doing;
      if (d.kind !== 'walk' || p.alpha < 0.05) continue;
      const inside = depth[i] > 0;
      const outdoors = d.goal >= 0 && !inside;
      // Room to step aside: plenty out of doors, a little well inside a building, none in a doorway.
      const room = outdoors ? SIDE_ROOM : Math.max(0, Math.min(INDOOR_ROOM, depth[i] - 0.25));
      // By habit a little to the right of the way, each a bit differently, so people going the same way do not cover each other.
      const habit = outdoors ? 0.06 + ((p.id * 0.618) % 1) * 0.1 : 0;
      // Held up at a door (1: not at all), and by whoever they would run into soonest.
      let kDoor = 1;
      let door = false;
      if (d.then.kind === 'enter' && leaving.length) {
        // Going in where someone is coming out: they wait a little before the door, to its side, until whoever it is is out.
        const [ex, ey] = d.end;
        if (leaving.some(([x, y]) => Math.abs(x - ex) < 0.02 && Math.abs(y - ey) < 0.02)) {
          const rest = this.toGo(p, d);
          if (rest < DOOR_WAIT + 1) {
            kDoor = Math.max(0, Math.min(1, (rest - DOOR_WAIT) / 0.35));
            door = true;
          }
        }
      }
      const out = d.then.kind === 'out';
      const ux = p.dx;
      const uy = p.dy;
      const px = this.posX[i];
      const py = this.posY[i];
      // Their speed now, to see who they would run into, and the pace people walk here, to tell who walks slower.
      const pace = Math.max(p.speed, 0.5 * PACE);
      const usual = inside ? INDOOR_PACE : PACE;
      let want = habit;
      let kWay = 1;
      let soonest = Infinity;
      const { posX, posY, velX, velY, speeds, flags, head, next } = this;
      const seen = SEEN | INDOORS;
      const wanted = SEEN | (inside ? INDOORS : 0);
      const bx = Math.max(0, Math.min(BUCKETS - 1, Math.floor((px + MARGIN) / BUCKET)));
      const by = Math.max(0, Math.min(BUCKETS - 1, Math.floor((py + MARGIN) / BUCKET)));
      for (let yy = Math.max(0, by - 1); yy <= Math.min(BUCKETS - 1, by + 1); yy++) {
        for (let xx = Math.max(0, bx - 1); xx <= Math.min(BUCKETS - 1, bx + 1); xx++) {
          for (let j = head[yy * BUCKETS + xx]; j >= 0; j = next[j]) {
            const qx = posX[j] - px;
            const qy = posY[j] - py;
            const d2 = qx * qx + qy * qy;
            if (d2 > SEE2 || j === i) continue;
            const ahead = qx * ux + qy * uy;
            // Whoever is behind them minds them, not the other way round.
            if (ahead < -0.05) continue;
            const f = flags[j];
            if ((f & seen) !== wanted) continue;
            const moving = (f & MOVING) !== 0;
            const dist = Math.sqrt(d2);
            // Coming out, with someone who has just come in through the doorway on their way: they wait for them to get by.
            if (out && f & COMING_IN && dist < 1.3) {
              const q = people[j];
              const [sx, sy] = (q.doing as Walk).path[0];
              if (Math.hypot(q.x - sx, q.y - sy) < 1.2) {
                kDoor = Math.min(kDoor, Math.max(0, Math.min(1, (dist - PASSING - 0.1) / 0.35)));
                continue;
              }
            }
            const vx = ux * pace - velX[j];
            const vy = uy * pace - velY[j];
            const vv = vx * vx + vy * vy;
            const t = vv > 1e-6 ? Math.min(LOOK_AHEAD, Math.max(0, (qx * vx + qy * vy) / vv)) : 0;
            const mx = qx - vx * t;
            const my = qy - vy * t;
            // They would pass clear of each other anyway.
            if (mx * mx + my * my >= PASSING * PASSING || t >= soonest) continue;
            soonest = t;
            const across = qx * -uy + qy * ux; // how far to the right of them the other is
            const facing = moving ? (velX[j] * ux + velY[j] * uy) / speeds[j] : 0;
            want = habit;
            kWay = 1;
            if (moving && facing < -0.3) {
              // Head on: both keep right.
              want = Math.max(want, PASSING / 2 + 0.03);
            } else if (!moving || (facing > 0.5 && speeds[j] < usual * 0.85)) {
              // In the way: round them on the side they leave more room, or behind them while there is no room.
              const at = across + p.side; // the other's place across the way they walk
              want = at >= 0 ? at - PASSING : at + PASSING;
              if (Math.abs(want) > room) {
                want = Math.sign(want) * room;
                kWay = Math.max(0, Math.min(1, (dist - PASSING) / 0.4));
              }
            } else if (facing <= 0.5 && across > 0) {
              // Crossing, the other coming from their right: they go first.
              kWay = Math.max(0.15, Math.min(1, (dist - PASSING) / 0.7));
            }
          }
        }
      }
      // Waiting by a door they stand to its side, out of the way of whoever comes out.
      if (door) want = SIDE_ROOM;
      let k = Math.min(kDoor, kWay);
      if (k < 0.3) p.held += h;
      else p.held = Math.max(0, p.held - h);
      const patience = door && kDoor <= kWay ? DOOR_PATIENCE : PATIENCE;
      if (p.held > patience) {
        // Waited long enough: on they go, squeezing by.
        k = 1;
        if (p.held > patience + 1.5) p.held = 0;
      }
      this.slows[i] = k;
      want = Math.max(-room, Math.min(room, want));
      // No room (a doorway): straight onto the line they walk.
      p.side = Math.max(-room, Math.min(room, p.side));
      const most = SIDE_PACE * h;
      p.side += Math.max(-most, Math.min(most, want - p.side));
    }
  }

  /** How far a walker still has to go to the end of their walk. */
  private toGo(p: Person, walk: Walk): number {
    const at = Math.min(walk.at, walk.path.length - 1);
    const [nx, ny] = walk.path[at];
    return Math.hypot(nx - p.x, ny - p.y) + walk.tail[at];
  }

  /**
   * People do not walk through each other: whoever comes too close to someone
   * is pushed aside, those on the move more than those standing still, and
   * eases back onto their way once there is room. Only people on the same side
   * of a wall meet.
   */
  private makeRoom(h: number): void {
    const n = this.people.length;
    if (!n) return;
    const inside = this.depths;
    const touching = new Uint8Array(n);
    const k = Math.min(1, h * 12);
    const people = this.people;
    const head = this.fineHead;
    const next = this.fineNext;
    const of = this.fineOf;
    const fine = (v: number) => Math.max(0, Math.min(FINES - 1, Math.floor((v + MARGIN) / FINE)));
    // Twice over, so a crowd sorts itself out too.
    for (let pass = 0; pass < 2; pass++) {
      // Everyone into the finer squares, as they stand now.
      for (let i = 0; i < n; i++) {
        const p = people[i];
        const b = fine(p.y + p.oy + p.cy) * FINES + fine(p.x + p.ox + p.cx);
        of[i] = b;
        next[i] = head[b];
        head[b] = i;
      }
      for (let i = 0; i < n; i++) {
        const a = people[i];
        if (a.alpha < 0.05) continue;
        const bx = of[i] % FINES;
        const by = (of[i] - bx) / FINES;
        for (let yy = Math.max(0, by - 1); yy <= Math.min(FINES - 1, by + 1); yy++) {
          for (let xx = Math.max(0, bx - 1); xx <= Math.min(FINES - 1, bx + 1); xx++) {
            for (let j = head[yy * FINES + xx]; j >= 0; j = next[j]) {
              if (j <= i) continue;
              const b = people[j];
              if (b.alpha < 0.05 || inside[i] > 0 !== inside[j] > 0) continue;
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
      }
      // The squares emptied again for the next time.
      for (let i = 0; i < n; i++) head[of[i]] = -1;
    }
    const back = Math.min(1, h * 1.5);
    for (let i = 0; i < n; i++) {
      const p = this.people[i];
      // Back onto their way once nobody is in it.
      if (!touching[i]) {
        p.cx -= p.cx * back;
        p.cy -= p.cy * back;
      }
      // Indoors there is little room to step aside, and before a door ever less the nearer they are, so nobody snaps onto their way as they go in.
      const d = p.doing;
      const room = inside[i] > 0 ? 0 : d.kind === 'walk' && (d.then.kind === 'enter' || d.then.kind === 'in') ? Math.min(1, this.toGo(p, d) / DOOR_NEAR) : 1;
      const most = 0.06 + (SIDE_ROOM - 0.06) * room;
      const len = Math.hypot(p.cx, p.cy);
      if (len > most) {
        const to = Math.min(SIDE_ROOM, Math.max(most, len - SIDE_PACE * h));
        p.cx *= to / len;
        p.cy *= to / len;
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
        if (b && then.act) {
          // Onto the farm's pasture, by its gate if it has one.
          const path = this.ontoPasture(p, b, then.pen ?? b.anchor, then.act);
          p.doing = this.walk(curve(path, 0.12), -1, path[path.length - 1], { ...then, kind: 'stay' });
          break;
        }
        if (b && fittingIn(b.kind)) {
          // To a free oven with what they bring to bake; with none free, they wait beside for one (see bakeNext).
          // (What a smith makes without fire they work on beside the smelters.)
          const atOven = !!then.stoke || (!!then.make && !(b.kind === 'smithy' && !needsFire(then.make)));
          const oven = atOven && p.load === then.use ? this.freeOven(p, b) : null;
          if (oven) p.oven = oven.k;
          const spot = this.takeSpot(p, b.anchor);
          const then2: Then = atOven && !oven ? { kind: 'stay', building: b.anchor, stay: 1 } : { ...then, kind: 'stay' };
          p.doing = this.walk(curve([[p.x, p.y], doorwayOf(b), ...wayInside(b, this.ovens(b), doorwayOf(b), spot), spot], 0.12), -1, spot, then2);
          break;
        }
        // In through the door to a free place inside.
        const spot = this.takeSpot(p, then.building);
        let path: Point[];
        if (!b) {
          const door = this.ground.door;
          path = curve([[p.x, p.y], door.in, ...aroundTable(door.in, spot), spot], 0.3);
        } else path = curve([[p.x, p.y], doorwayOf(b), spot], 0.12);
        p.doing = this.walk(path, -1, spot, { ...then, kind: 'stay' });
        break;
      }
      case 'stay':
        p.speed = 0;
        // In a mill or a bakery: what they brought is ground or baked while they stay, and they carry out what it makes.
        if (then.stoke) this.stoke(p, then.building);
        else if (then.lay) this.layPart(p, then.building);
        else if (then.make && p.load === then.use && !this.planMet(p, then.make) && this.burn(p, then.building, then.make)) {
          p.load = then.make;
          // (Iron just made is no iron fetched to forge.)
          if (this.building(then.building)?.kind === 'smithy') p.src = -1;
          this.countMade(then.building, then.make);
        }
        if (then.act) this.actInPen(p, then.pen ?? then.building, then.act);
        // One they came to slaughter: they stay till it is dead and cut up.
        p.doing = { kind: 'inside', building: then.building, until: p.victim ? Infinity : this.clock + then.stay };
        if (then.building === HALL && p.want !== p.job) this.change(p);
        break;
      case 'out':
        this.think(p);
        break;
      case 'in': {
        // In through a bakery's door and round its ovens, to work on one.
        const b = this.building(then.building);
        if (!b) this.idle(p, 1);
        else p.doing = this.walk(curve([[p.x, p.y], doorwayOf(b), ...wayInside(b, this.ovens(b), doorwayOf(b), then.at), then.at], 0.12), -1, then.at, then.next);
        break;
      }
      case 'build': {
        const site = this.sites.get(then.site);
        p.speed = 0;
        if (site && site.by.includes(p.id) && !site.doneAt && this.stockedSite(site)) p.doing = { kind: 'build', site: then.site };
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
      case 'chop':
        p.speed = 0;
        if (this.fellable(then.cell) && this.chops.get(then.cell) === p.id) p.doing = { kind: 'chop', cell: then.cell };
        else {
          if (this.chops.get(then.cell) === p.id) this.chops.delete(then.cell);
          this.think(p);
        }
        break;
      case 'mine':
        p.speed = 0;
        if (this.rocksAt(then.cell) > 0 && this.mines.get(then.cell) === p.id) p.doing = { kind: 'mine', cell: then.cell };
        else {
          if (this.mines.get(then.cell) === p.id) this.mines.delete(then.cell);
          this.think(p);
        }
        break;
      case 'drill':
        p.speed = 0;
        p.doing = { kind: 'drill', cell: then.cell };
        break;
      case 'pump':
        p.speed = 0;
        p.doing = { kind: 'pump', building: then.building };
        break;
      case 'fellWay':
      case 'buildWay':
        p.speed = 0;
        if (this.wayChops.get(then.cell) === p.id && (then.kind === 'fellWay' ? wayLeft(this.ways[then.cell]) > 0 : isWayWork(this.ways[then.cell])))
          p.doing = { kind: then.kind, cell: then.cell };
        else {
          if (this.wayChops.get(then.cell) === p.id) this.wayChops.delete(then.cell);
          this.think(p);
        }
        break;
      case 'harvest':
        p.speed = 0;
        if (this.crops.units[then.cell] > 0 && this.harvests.get(then.cell) === p.id) p.doing = { kind: 'harvest', cell: then.cell, until: this.clock + HARVEST_UNIT };
        else {
          if (this.harvests.get(then.cell) === p.id) this.harvests.delete(then.cell);
          this.think(p);
        }
        break;
      case 'plant':
        p.speed = 0;
        if (this.plantable(then.cell) && this.plantings.get(then.cell) === p.id && p.load === seedOf(this.crops.potato[then.cell]))
          p.doing = {
            kind: 'plant',
            cell: then.cell,
            until: this.clock + SOW_FIELD,
          };
        else {
          if (this.plantings.get(then.cell) === p.id) this.plantings.delete(then.cell);
          this.think(p);
        }
        break;
      case 'gather':
        p.speed = 0;
        if (this.wildAt(then.cell) && this.gathers.get(then.cell) === p.id) p.doing = { kind: 'gather', cell: then.cell, until: this.clock + GATHER_SEED };
        else {
          if (this.gathers.get(then.cell) === p.id) this.gathers.delete(then.cell);
          this.think(p);
        }
        break;
      case 'steal':
        p.speed = 0;
        if (then.cell === this.raidCell) {
          p.doing = { kind: 'steal', cell: then.cell, until: this.clock + PICK_UP };
          this.raidSince = Math.max(this.raidSince, this.clock);
        }
        else this.think(p);
        break;
      case 'trade':
        p.speed = 0;
        p.doing = { kind: 'trade', until: this.clock + PICK_UP };
        break;
      case 'salvage':
        p.speed = 0;
        if (lootOn(this.loot, then.cell) > 0 && this.salvages.get(then.cell) === p.id) p.doing = { kind: 'salvage', cell: then.cell, until: this.clock + PICK_UP };
        else {
          if (this.salvages.get(then.cell) === p.id) this.salvages.delete(then.cell);
          this.think(p);
        }
        break;
      case 'setTree':
        p.speed = 0;
        if (this.plants.get(then.cell) === p.id && isSapling(p.load)) p.doing = { kind: 'setTree', cell: then.cell, until: this.clock + PLANT_TREE };
        else {
          if (this.plants.get(then.cell) === p.id) this.plants.delete(then.cell);
          this.think(p);
        }
        break;
      case 'dig':
        p.speed = 0;
        if (this.digs.get(then.cell) === p.id && !p.load && this.diggable(then.cell)) p.doing = { kind: 'dig', cell: then.cell, until: this.clock + DIG_SAPLING };
        else {
          if (this.digs.get(then.cell) === p.id) this.digs.delete(then.cell);
          this.think(p);
        }
        break;
      case 'catch':
        p.speed = 0;
        this.sightPrey(p, then.cell);
        p.doing = { kind: 'catch', cell: then.cell, until: Infinity };
        break;
      case 'eat': {
        // What is held for them, or another bit of food lying there.
        p.speed = 0;
        const want = p.from === then.cell ? p.fetch : 0;
        this.unclaimFor(p);
        const kind = this.toEat.has(p.id) && want ? this.stock.take(then.cell, want, p.x, p.y) : 0;
        if (kind) {
          this.moved(then.cell);
          this.fill(p.id);
        }
        this.idle(p, kind ? EATING : 0.3);
        break;
      }
      case 'mount': {
        // Out of the pen with one of its animals, if one is still there for them.
        const pen = this.penOn(then.pen);
        if (pen && p.job === TRANSPORT && !p.beast && helpersOf(pen) > this.penOut(then.pen, p)) {
          p.beast = pen.species;
          p.pen = then.pen;
        }
        this.idle(p, 0.5);
        break;
      }
      case 'stable':
        p.beast = 0;
        p.pen = -1;
        this.idle(p, 0.5);
        break;
      case 'pickup': {
        p.speed = 0;
        const cell = then.cell;
        // Their own thing (of the kind held for them), or one nobody else has come for.
        const want = p.from === cell ? p.fetch : this.stock.freeKind(cell);
        if (p.from === cell) this.unclaimFor(p);
        // With an animal, as many as it takes of the kind they carry already.
        const further = p.load > 0 && want === p.load && p.more + 1 < carryOf(p.beast);
        const kind = (!p.load || further) && want ? this.stock.take(cell, want, p.x, p.y) : 0;
        if (kind) {
          if (further) p.more++;
          else {
            // Grain is sown as seed is.
            p.load = kind === GRAIN && p.aim === 'sow' ? SEED : kind;
            p.more = 0;
            p.src = cell;
          }
          if (p.beast && p.job === TRANSPORT) {
            let room = p.aim === 'pay' ? this.payRoom(p) : this.storeRoom(p) - 1 - p.more;
            while (room-- > 0 && p.more + 1 < carryOf(p.beast) && this.stock.free(cell, kind) > 0 && this.stock.take(cell, kind, p.x, p.y)) p.more++;
          }
          this.moved(cell);
        } else if (!p.load) this.unholdFor(p);
        this.idle(p, kind ? 0.5 : 0.3);
        break;
      }
      case 'drop': {
        p.speed = 0;
        const cell = then.cell;
        const held = p.to === cell && p.toKind === p.load;
        const put = p.load > 0 && this.blockFn(cell) <= 0 && this.stock.fits(cell, p.load, held) && this.stock.put(cell, p.load, ...this.before(p, cell));
        if (p.to === cell) this.unholdFor(p);
        if (put) {
          // As much of what the animal carries as goes there; they go on with the rest.
          while (p.more > 0 && this.stock.room(cell, p.load, this.blockFn(cell)) > 0 && this.stock.put(cell, p.load, ...this.before(p, cell))) p.more--;
          if (p.more > 0) p.more--;
          else {
            p.load = 0;
            p.src = -1;
            p.loops++;
          }
          this.moved(cell);
        }
        this.idle(p, put ? 0.5 : 0.3);
        break;
      }
    }
  }

  /** Something was picked up from a cell or put down on it: the owner's browser reports it, and people go round what is kept in a warehouse. */
  private moved(cell: number): void {
    this.itemsDirty = true;
    if (this.stock.ground[cell] === STORE_GROUND && this.stock.count(cell) <= 1) this.groundStale = true;
  }

  /**
   * Things lying loose are solid: people out of doors push them aside (see
   * Stock.shove) and go round those that cannot give way, and the things push
   * each other along (see Stock.settle).
   */
  private shoveThings(): void {
    const people = this.people;
    let crossed = false;
    for (let i = 0; i < people.length; i++) {
      const p = people[i];
      if (p.alpha < 0.05 || this.depths[i] > 0) continue;
      const moving = p.doing.kind === 'walk' && p.speed >= 0.05;
      const hit = this.stock.shove(p.x + p.ox + p.cx, p.y + p.oy + p.cy, PERSON_RADIUS, moving ? p.dx : 0, moving ? p.dy : 0, this.blockFn, this.owner);
      if (hit.crossed) crossed = true;
      if (!hit.bx && !hit.by) continue;
      // A little to one side as well, so they get round it (makeRoom eases them back onto their way).
      const turn = p.id % 2 ? 0.5 : -0.5;
      p.cx += hit.bx - hit.by * turn;
      p.cy += hit.by + hit.bx * turn;
      const len = Math.hypot(p.cx, p.cy);
      if (len > SIDE_ROOM) {
        p.cx *= SIDE_ROOM / len;
        p.cy *= SIDE_ROOM / len;
      }
    }
    if (this.stock.settle(this.blockFn, this.owner)) crossed = true;
    if (crossed) this.itemsDirty = true;
  }

  /** Where someone puts down what they carry on a cell: just in front of them, towards its middle. */
  private before(p: Person, cell: number): Point {
    const x = p.x + p.ox + p.cx;
    const y = p.y + p.oy + p.cy;
    const [mx, my] = middle(cell);
    const d = Math.hypot(mx - x, my - y);
    const reach = PERSON_RADIUS + THING_RADIUS + 0.02;
    return d > 1e-3 ? [x + ((mx - x) / d) * reach, y + ((my - y) / d) * reach] : [x + reach, y];
  }

  /** Out of a building through its door, to stand in front of it. */
  private leave(p: Person, building: number): void {
    const threshed = p.oven >= 0 && p.load === GRAIN;
    p.place = NOWHERE;
    p.spot = -1;
    p.oven = -1;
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
    if (threshed && b.kind === 'farm') {
      // The straw of the sheaf they threshed is put out by the farm; they carry the grain.
      const [fx, fy] = frontOf(b);
      let to = this.stock.yardOf(b, STRAW, this.blockFn, (i) => besideCell(i, cellOfPoint(fx, fy)));
      if (to < 0) to = this.stock.dropNear(...frontOf(b), STRAW, this.blockFn);
      if (to >= 0 && this.stock.put(to, STRAW)) this.moved(to);
    }
    // Off a pasture with a gate they go out by that.
    const under = cellOfPoint(p.x, p.y);
    const pasture = this.pastures(b).find((y) => y.gate && y.cells.some((c) => c.i === under));
    if (pasture?.gate) {
      const on = pasture.cells.findIndex((c) => c.i === under);
      const out = gatePoint(pasture, 0.3);
      const cells = wayAcross(pasture, on, pasture.gate.at).slice(1);
      p.doing = this.walk(curve([[p.x, p.y], ...cells.map((n) => middleOf(pasture.cells[n])), gatePoint(pasture), out], 0.12), -1, out, { kind: 'out' });
      return;
    }
    const front = frontOf(b);
    const round = fittingIn(b.kind) ? wayInside(b, this.ovens(b), [p.x, p.y], doorwayOf(b)) : [];
    p.doing = this.walk(curve([[p.x, p.y], ...round, doorwayOf(b), front], 0.12), -1, front, { kind: 'out' });
  }

  /** A free place inside a building, taken for a person. */
  private takeSpot(p: Person, building: number): Point {
    const used = new Set<number>();
    for (const q of this.people) if (q !== p && q.place === building) used.add(q.spot);
    for (const q of this.coming) if (q !== p && q.place === building) used.add(q.spot);
    // A soldier who lives in these barracks goes to bed in a free bunk.
    const barracks = building !== HALL && p.home === building && this.asleep(p) ? this.building(building) : null;
    if (barracks?.kind === 'barracks') {
      let n = 0;
      while (used.has(BED_SPOT + n)) n++;
      const bed = bedSpot(barracks, this.ovens(barracks), n);
      if (bed) {
        p.place = building;
        p.spot = BED_SPOT + n;
        return bed;
      }
    }
    const b = building === HALL ? null : this.building(building);
    let k = 0;
    while (used.has(k)) k++;
    if (b?.kind === 'home') {
      // By a bed, while there is one free.
      const bed = homeBeds(b, this.data.stores?.storeys, this.data.stores?.ovens).findIndex((m, n) => m > 0 && !used.has(n));
      if (bed >= 0) k = bed;
    }
    p.place = building;
    p.spot = k;
    if (!b) return hallSpot(k);
    if (fittingIn(b.kind)) {
      // At the oven (or the millstones, or the thresher) they took, else beside the ovens.
      const ovens = this.ovens(b);
      const floors = floorsIn(b, this.data.stores?.ovens);
      const oven = ovens.find((o) => o.k === p.oven);
      return oven ? bakerSpot(b, oven) : ovens.length || floors.length ? besideSpot(b, ovens, k, floors) : spotIn(b, k);
    }
    return spotIn(b, k);
  }

  /** A soldier who fell asleep on their feet in the barracks they live in walks over to a free bunk. */
  private lieDown(p: Person, building: number): void {
    const b = p.spot < BED_SPOT ? this.building(building) : null;
    if (b?.kind !== 'barracks') return;
    const spot = this.takeSpot(p, building);
    if (p.spot < BED_SPOT) return;
    p.doing = this.walk(curve([[p.x, p.y], ...wayInside(b, this.ovens(b), [p.x, p.y], spot), spot], 0.12), -1, spot, { kind: 'stay', building, stay: 1 });
  }

  /** The ovens of a bakery, the millstones of a mill, the threshers of a farm, or the bunks of barracks, built and to be built (see ovens.ts). */
  private ovens(b: Building): Oven[] {
    return ovensIn(b, this.data.stores?.ovens);
  }

  // Fuel for the ovens (see fuel.ts)

  /** Whether the ovens of a building burn fuel: a bakery's, once the server keeps how much there is in them. */
  private burns(b: Building): boolean {
    return b.kind === 'bakery' && !!this.data.plans;
  }

  /** The fuel in an oven, in seconds of baking (Infinity: it needs none). */
  private fuelLeft(b: Building, o: Pick<Oven, 'k'>): number {
    return this.burns(b) ? fuelIn(this.made, b.cells[o.k]) : Infinity;
  }

  /** The fuel in an oven of a bakery for the player's windows, in seconds of baking; null where ovens need none. */
  ovenFuel(anchor: number, k: number): number | null {
    const b = this.building(anchor);
    return b && this.burns(b) ? this.fuelLeft(b, { k }) : null;
  }

  /** The ovens (or millstones, or threshers) that can be worked at now: built, and with fuel for a bake. */
  private hotOvens(b: Building): Oven[] {
    return bakingOvens(this.ovens(b)).filter((o) => this.fuelLeft(b, o) >= BAKE_BREAD);
  }

  /** The ovens that are to have more fuel. */
  private lowOvens(b: Building): Oven[] {
    return bakingOvens(this.ovens(b)).filter((o) => this.fuelLeft(b, o) < STOKE_BELOW);
  }

  /** How many others of a bakery's workers are bringing fuel for its ovens. */
  private stokers(p: Person, b: Building): number {
    return this.people.filter((q) => q !== p && q.farm === b.anchor && q.job === WORKERS && q.aim === 'stoke').length;
  }

  /** The ovens there will be to work at: those with fuel, and those it is being brought for. */
  private litOvens(p: Person, b: Building): number {
    const built = bakingOvens(this.ovens(b)).length;
    return this.burns(b) ? Math.min(built, this.hotOvens(b).length + this.stokers(p, b)) : built;
  }

  /** Someone puts the fuel they brought in the oven they are at. */
  private stoke(p: Person, building: number): void {
    const b = this.building(building);
    if (!b || p.oven < 0 || !isFuel(p.load) || !this.burns(b)) return;
    addFuel(this.made, b.cells[p.oven], burnsFor(p.load));
    this.madeDirty = true;
    p.load = 0;
    p.src = -1;
    p.aim = '';
  }

  /** The oven someone is about to bake in burns the fuel that takes; false when it has too little. What a smith makes `made` with, besides what they brought, is used up likewise. */
  private burn(p: Person, building: number, made: number): boolean {
    const b = this.building(building);
    if (b?.kind === 'smithy') {
      const part = partOf(made);
      if ((needsFire(made) && p.oven < 0) || (part && !partsIn(this.made, b.anchor, part))) return false;
      if (part) {
        addPart(this.made, b.anchor, part, -1);
        this.madeDirty = true;
      }
      return true;
    }
    if (!b || !this.burns(b)) return true;
    if (p.oven < 0 || this.fuelLeft(b, { k: p.oven }) < BAKE_BREAD) return false;
    addFuel(this.made, b.cells[p.oven], -BAKE_BREAD);
    this.madeDirty = true;
    return true;
  }

  // Smithies (see smithy.ts)

  /** What lies ready in a smithy, for the player's windows: lumps of coal and logs. */
  smithyParts(anchor: number): [coal: number, logs: number] {
    return this.made.parts?.get(anchor) ?? [0, 0];
  }

  /** What somebody makes in a workshop of what they carry or fetch (0: nothing); iron a smith has just made, and what they lay ready, is not for that. */
  private crafting(q: Person, kind: Workshop): number {
    if (kind === 'smithy' && (q.aim === 'part' || (q.load && q.src < 0))) return 0;
    return madeOf(kind, q.load || q.fetch);
  }

  /** Someone lays down in the smithy the coal or the log they brought for the next thing to be made. */
  private layPart(p: Person, building: number): void {
    if (this.building(building)?.kind !== 'smithy' || !p.load) return;
    addPart(this.made, building, p.load);
    this.madeDirty = true;
    p.load = 0;
    p.src = -1;
    p.aim = '';
  }

  /**
   * A smith goes for what is made next: of all that may be made and there is
   * everything for, what there is least of. What goes with it (coal or a log)
   * is fetched first, unless some lies ready in the smithy. 'full' when there
   * is no room for any of it, null when there is nothing to do.
   */
  private forgeWork(p: Person, shop: Building, open: (kind: number) => boolean): 'off' | 'full' | null {
    const others = this.people.filter((q) => q !== p && q.farm === shop.anchor && q.job === WORKERS);
    const making = others.map((q) => this.crafting(q, 'smithy'));
    const going = (made: number) => making.filter((k) => k === made).length;
    const fires = bakingOvens(this.ovens(shop)).length * BAKERS_AN_OVEN;
    const atFire = others.filter((q, k) => q.oven >= 0 || needsFire(making[k])).length;
    const have = this.stock.own();
    const there = (made: number) => have[made] + going(made);
    const max = this.data.plans?.plans.get(shop.anchor)?.max;
    const led = this.crew?.led.has(shop.anchor);
    const kinds = FORGE_ORDER.filter((made) => open(made) && (!needsFire(made) || atFire < fires) && (led || max?.has(made) || there(made) < FORGED_MOST)).sort((a, b) => there(a) - there(b));
    const skip = (i: number) => this.skipping(i);
    // Logs the ovens wait for are left to them, and coal while there is not enough to burn.
    const spare = (kind: number) => (kind === COAL ? !led || !this.market?.fuelShort : !(kind === WOOD || isWood(kind)) || this.stock.freeCount(WOOD) > this.fuelKept);
    const fetch = (from: number, kind: number): boolean => {
      if (!this.claimFor(p, from, kind)) return false;
      if (this.goNextTo(p, from, { kind: 'pickup', cell: from })) return true;
      this.release(p);
      this.skipCells.set(from, this.clock + SKIP_SECONDS);
      return false;
    };
    let full = false;
    for (const made of kinds) {
      let from = -1;
      let take = 0;
      let bestD = Infinity;
      for (const [raw, out] of WORKSHOP_RECIPES.smithy) {
        if (out !== made || !spare(raw)) continue;
        const cell = this.stock.freeNear(p.x, p.y, raw, skip);
        if (cell < 0) continue;
        const [mx, my] = middle(cell);
        const d = Math.hypot(mx - p.x, my - p.y);
        if (d < bestD) [from, take, bestD] = [cell, raw, d];
      }
      if (from < 0) continue;
      const yard = this.stock.yardOf(shop, made, this.blockFn);
      if (yard < 0) {
        full = true;
        continue;
      }
      const part = partOf(made);
      if (part && partsIn(this.made, shop.anchor, part) <= making.filter((k) => k && partOf(k) === part).length) {
        const at = spare(part) ? this.stock.freeNear(p.x, p.y, part, skip) : -1;
        if (at < 0) continue;
        p.aim = 'part';
        if (fetch(at, part)) return 'off';
        p.aim = '';
        continue;
      }
      this.holdFor(p, yard, made);
      if (fetch(from, take)) return 'off';
      this.unholdFor(p);
    }
    return full ? 'full' : null;
  }

  /**
   * A baker sees to an oven that is running out of fuel, while there is
   * something to bake: off for coal, or a log where there is none. With
   * neither anywhere and all the ovens cold, they fell the nearest tree.
   */
  private stokeWork(p: Person, b: Building, open: (kind: number) => boolean): boolean {
    if (!this.burns(b) || this.stokers(p, b) >= this.lowOvens(b).length) return false;
    if (!WORKSHOP_RECIPES.bakery.some(([from, made]) => open(made) && this.stock.freeCount(from, (i) => !this.stock.fromInput(b, i)) > (from === POTATO ? this.potatoesKept() : 0))) return false;
    const skip = (i: number) => this.skipping(i);
    for (const want of [COAL, WOOD]) {
      const from = this.stock.freeNear(p.x, p.y, want, skip);
      if (from < 0 || !this.claimFor(p, from, want)) continue;
      p.aim = 'stoke';
      if (this.goNextTo(p, from, { kind: 'pickup', cell: from })) return true;
      p.aim = '';
      this.release(p);
      this.skipCells.set(from, this.clock + SKIP_SECONDS);
    }
    if (this.hotOvens(b).length) return false;
    const reach = this.workable();
    let tree = -1;
    let bestD = Infinity;
    for (let i = 0; i < ZONE_CELLS; i++) {
      if (!reach[i] || this.treesAt(i) <= 0 || this.chops.has(i) || this.skipping(i)) continue;
      const [x, y] = middle(i);
      const d = Math.hypot(x - b.dc - b.w / 2, y - b.dr - b.h / 2);
      if (d < bestD) [tree, bestD] = [i, d];
    }
    if (tree < 0) return false;
    this.chops.set(tree, p.id);
    p.aim = 'stoke';
    if (this.goTo(p, tree, { kind: 'chop', cell: tree })) return true;
    p.aim = '';
    this.chops.delete(tree);
    this.skipCells.set(tree, this.clock + SKIP_SECONDS);
    return false;
  }

  /** The oven of a bakery nobody else is at that is nearest a person and has fuel for a bake, or for someone bringing fuel the one with least; null for none. */
  private freeOven(p: Person, b: Building): Oven | null {
    const busy = new Set<number>();
    for (const q of this.people) if (q !== p && q.place === b.anchor && q.oven >= 0) busy.add(q.oven);
    const away = (o: Oven) => Math.hypot(b.dc + (o.k % b.w) + 0.5 - p.x, b.dr + Math.floor(o.k / b.w) + 0.5 - p.y);
    const stoking = p.aim === 'stoke';
    return (stoking ? this.lowOvens(b) : this.hotOvens(b))
      .filter((o) => !busy.has(o.k))
      .sort((x, y) => (stoking ? this.fuelLeft(b, x) - this.fuelLeft(b, y) : 0) || away(x) - away(y))[0] ?? null;
  }

  /** A baker waiting in their bakery with something to bake goes to an oven that is free now, or waits on; false when they wait for none (they leave then). */
  private bakeNext(p: Person, d: { building: number; until: number }): boolean {
    const b = p.load && p.oven < 0 && p.job === WORKERS && p.farm === d.building ? this.building(d.building) : null;
    const make = b?.kind === 'smithy' ? (needsFire(this.crafting(p, 'smithy')) ? this.crafting(p, 'smithy') : 0) : b && needsOven(b.kind) ? madeOf(b.kind, p.load) : b?.kind === 'farm' && p.aim === 'thresh' && p.load === WHEAT ? GRAIN : 0;
    const stoke = !!b && p.aim === 'stoke' && isFuel(p.load) && this.lowOvens(b).length > 0;
    if (!b || (!stoke && (!make || !this.litOvens(p, b) || this.planMet(p, make)))) return false;
    const oven = this.freeOven(p, b);
    if (!oven) {
      d.until = this.clock + 0.5 + this.rand() * 0.5;
      return true;
    }
    p.oven = oven.k;
    const spot = this.takeSpot(p, b.anchor);
    p.doing = this.walk(curve([[p.x, p.y], ...wayInside(b, this.ovens(b), [p.x, p.y], spot), spot], 0.12), -1, spot, stoke ? { kind: 'stay', building: b.anchor, stay: STOKE, use: p.load, stoke } : { kind: 'stay', building: b.anchor, stay: needsOven(b.kind) || b.kind === 'smithy' ? craftSeconds(b.kind, p.load) : THRESH, use: p.load, make });
    return true;
  }

  /** Sends a builder into the bakery an oven's cell is in, to stand in front of it and do `next` there; false when there is no way. */
  private goIn(p: Person, b: Building, cell: number, next: Then): boolean {
    const oven = this.ovens(b).find((o) => b.cells[o.k] === cell);
    // A cell of pasture is worked on standing on it.
    const at = oven ? bakerSpot(b, oven) : b.cells.includes(cell) ? middle(cell) : null;
    return !!at && this.go(p, this.doorCell(b), frontOf(b), { kind: 'in', building: b.anchor, at, next });
  }

  /** The bakery an oven (or the home a bed) is being built in on cell `i`, or null. */
  private ovenShop(i: number): Building | null {
    if (!this.stock.want[i]) return null;
    const b = this.builtAt(i);
    return b && (fittingIn(b.kind) || (b.kind === 'home' && this.makingBeds(b))) ? b : null;
  }

  /** Whether a home still waits for beds: what is brought there is for them (see beds.ts). */
  private makingBeds(b: Building): boolean {
    return homeBeds(b, this.data.stores?.storeys, this.data.stores?.ovens).includes(0);
  }

  private idle(p: Person, seconds: number): void {
    p.speed = 0;
    p.doing = { kind: 'idle', until: this.clock + seconds };
  }

  /** Whether a cell is left alone for now (it could not be reached). */
  private skipping(i: number): boolean {
    const until = this.skipCells.get(i);
    if (until === undefined) return false;
    if (until > this.clock) return true;
    this.skipCells.delete(i);
    return false;
  }

  /** Whether a person is off the country's own land: past its border, or on a neighbour's land that reaches within it. */
  private abroad(p: Person): boolean {
    return !this.mine(cellOfPoint(p.x, p.y));
  }

  /** Whether a person can walk from where they are to the town hall's door. */
  private wayHome(p: Person): boolean {
    const from = this.startCell(p);
    const door = wayOf(this.ground.door.cell);
    return from >= 0 && (from === door || !!route(this.walkCost, from, door, this.space));
  }

  /** Decides what a person does next. */
  private think(p: Person): void {
    p.place = NOWHERE;
    p.spot = -1;
    p.oven = -1;
    if (this.plans >= PLANS_PER_STEP) {
      // A busy moment: decide in a moment.
      this.idle(p, 0.1 + this.rand() * 0.2);
      return;
    }
    // Out past the border with no way home left (the road was taken away, or the way to trade closed): they come home, to the town hall.
    if (this.abroad(p) && !this.wayHome(p)) {
      [p.x, p.y] = this.takeSpot(p, HALL);
      p.speed = 0;
      p.doing = { kind: 'inside', building: HALL, until: this.clock + 1 + this.rand() * 2 };
      return;
    }
    // In a bakery, from work on an oven: out through its door first.
    const within = this.builtAt(cellOfPoint(p.x, p.y));
    if (within && (fittingIn(within.kind) || within.kind === 'home') && depthIn(boxOf(within), within.dc, within.dr, p.x, p.y) > 0.03) {
      this.leave(p, within.anchor);
      return;
    }
    // A wild animal they lead home goes into its pen first.
    if (p.lead) {
      const pen = this.pastureOn(p.pen);
      if (pen && this.toPasture(p, pen, { kind: 'enter', building: pen.farm, stay: 1, act: 'lead', pen: pen.key })) return;
      // The pen is gone, or there is no way to it: they let it go.
      p.lead = 0;
      p.pen = -1;
    }
    // The hungry eat before anything else, whatever they have in their hands (but for those who drive off thieves).
    if (this.toEat.has(p.id) && this.calledTo(p) < 0 && this.eatWork(p)) return;
    // Whatever they carry, they put down first (a farm's worker sows the seed they carry, or plants the potato).
    if (p.load) {
      if (isSeed(p.load) && p.job === WORKERS && this.data.ready !== false && this.sowWith(p)) return;
      // A forester plants the sapling they carry.
      if (isSapling(p.load) && p.job === WORKERS && this.data.ready !== false && this.plantWith(p)) return;
      // A miller takes the sheaf they carry into the mill, a baker the flour into the bakery.
      if (p.job === WORKERS && this.data.ready !== false && this.craftWith(p)) return;
      // A herder takes the straw or the sheaf they carry to a feeder.
      if (p.aim === 'feed' && (p.load === WHEAT || p.load === STRAW) && p.job === WORKERS && this.data.ready !== false && this.feedWith(p)) return;
      // Food for a wild one the player wants lured: off to it.
      if (p.aim === 'lure' && p.job === WORKERS && this.lureWith(p)) return;
      // Payment for something another country sells: off with it (or back where it came from).
      if (p.aim === 'pay' && this.payWith(p)) return;
      p.deal = '';
      p.order = null;
      // A carrier's animal takes more of the same before they go home with it.
      if (p.beast && p.job === TRANSPORT && p.aim !== 'pay' && this.haulMore(p)) return;
      this.deliver(p);
      return;
    }
    p.aim = '';
    p.deal = '';
    p.order = null;
    // Places held for a plan that came to nothing are let go.
    this.unclaimFor(p);
    this.unholdFor(p);
    // A carrier's animal goes back to its pen for the night, before they take another job, or when it is to stay there.
    // Those of other work ride on while they have some out of doors (see ridesOn), and bring it back then.
    if (p.beast && (!this.ridesOn(p) || p.want !== p.job || this.asleep(p) || !this.keepsBeast(p)) && this.stable(p)) return;
    if (this.asleep(p)) {
      // Home to bed, till morning (see step).
      if (p.want !== p.job) this.change(p);
      this.rest(p, 1);
      return;
    }
    if (p.want !== p.job) {
      // Off to the town hall to take on the new job; with no way in, they take it on where they are.
      if (this.enterHall(p, 1 + this.rand() * 1.2)) return;
      this.change(p);
    }
    const r = this.rand();
    // Until everything stored about the country has loaded, nobody touches the trees or the things lying about.
    const job = this.data.ready === false ? UNEMPLOYED : p.job;
    switch (job) {
      case BUILDING: {
        // What the player has done first, if there is any of it.
        const task = this.first?.build;
        let site = task ? this.claim(p, -1, undefined, (s) => buildTask(s, s.shop !== undefined && this.building(s.shop)?.kind === 'home') === task) : null;
        if (!site && task === BUILD_ROADS && this.wayWork(p)) return;
        site ??= this.claim(p, -1);
        if (site) {
          if (!this.goWork(p, site)) this.idle(p, 1);
          return;
        }
        // Road past the border: the trees on it felled, then it is laid.
        if (this.wayWork(p)) return;
        if (this.surveyWork(p)) return;
        if (r < 0.7) this.rest(p, 4 + this.rand() * 6);
        else this.stroll(p, 3);
        return;
      }
      case TRANSPORT: {
        // Those sent to buy something go before all else (but for their rest).
        if (p.loops < (8 + (p.id % 4)) * tireless(p.beast) && this.crewWork(p)) return;
        if (!p.beast && this.fetchBeast(p)) return;
        if (p.loops >= (8 + (p.id % 4)) * tireless(p.beast)) {
          p.loops = 0;
          this.rest(p, 4 + this.rand() * 4);
          return;
        }
        if (this.stealWork(p)) return;
        // What the player has done first: things of some kinds, or the trade.
        const kinds = carriedFirst(this.first);
        if (kinds && this.haul(p, kinds)) return;
        // Every other one sees to the trade warehouses before what lies about.
        if (this.tradeWork(p) || (p.id % 2 || this.first?.transport === CARRY_TRADE ? this.restock(p) || this.haul(p) : this.haul(p) || this.restock(p))) return;
        // Nothing to carry: a rest, or a look around.
        if (r < 0.4) this.rest(p, 4 + this.rand() * 4);
        else this.stroll(p, 3);
        return;
      }
      case WORKERS: {
        const post = p.farm >= 0 ? this.building(p.farm) : null;
        // The head of an office of the border sits in it all day.
        if (post?.kind === 'district') {
          if (!this.go(p, this.doorCell(post), frontOf(post), { kind: 'enter', building: post.anchor, stay: OFFICE_STAY * (0.7 + 0.6 * this.rand()) })) this.idle(p, 3 + this.rand() * 2);
          return;
        }
        if (this.orderWork(p, post)) return;
        if (post?.kind === 'farm' && this.farmWork(p, r)) return;
        if (post?.kind === 'sawmill') {
          this.sawWork(p, post);
          return;
        }
        if (post && isWorkshop(post.kind)) {
          this.shopWork(p, post, post.kind);
          return;
        }
        if (!post && (this.surveyWork(p) || this.gatherWork(p))) return;
        if (this.dismount(p)) return;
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
      case STEWARD: {
        // The steward sits in the town hall around the round table, occasionally stepping onto the square.
        if (r < 0.8) {
          if (this.enterHall(p, 20 + this.rand() * 20)) return;
        } else {
          const spot = this.near(p, 0, 2);
          if (spot >= 0 && this.go(p, spot, jitter(middle(spot), this.rand), { kind: 'idle', stay: 3 + this.rand() * 3 })) return;
        }
        this.rest(p, 8 + this.rand() * 8);
        return;
      }
      case ARMY: {
        // To a cell being robbed, at a run.
        const called = this.calledTo(p);
        if (called >= 0 && this.guardWork(p, called)) return;
        // Soldiers do no work about the country: they stand guard round their barracks (the town hall while they have none), with a rest in there now and then.
        const post = this.building(this.quarters.get(p.id) ?? -1);
        if (post && r >= 0.85 && this.go(p, this.doorCell(post), frontOf(post), { kind: 'enter', building: post.anchor, stay: 6 + this.rand() * 6 })) return;
        const spot = r < 0.85 ? (post ? this.near(p, 0, 3, post) : this.near(p, 0, 4)) : -1;
        if (spot < 0 || !this.go(p, spot, jitter(middle(spot), this.rand), { kind: 'idle', stay: 8 + this.rand() * 10 })) this.rest(p, 6 + this.rand() * 6);
        return;
      }
      default: {
        if (this.data.ready !== false && this.surveyWork(p)) return;
        if (r < 0.6) this.stroll(p, 6);
        else if (r < 0.76) this.rest(p, 6 + this.rand() * 6);
        else if (r < 0.88) {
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

  /** Puts down what a person carries: held a place for and walking there, or waiting with it while there is none. */
  private deliver(p: Person): void {
    let to = p.to;
    if (to >= 0 && (p.toKind !== p.load || this.blockFn(to) > 0 || !this.stock.fits(to, p.load, true))) {
      this.unholdFor(p);
      to = -1;
    }
    if (to < 0) {
      to = this.placeFor(p);
      if (to >= 0) this.holdFor(p, to, p.load);
    }
    const shop = to >= 0 ? this.ovenShop(to) : null;
    if (shop ? this.goIn(p, shop, to, { kind: 'drop', cell: to }) : to >= 0 && this.goNextTo(p, to, { kind: 'drop', cell: to })) return;
    if (to >= 0) {
      this.unholdFor(p);
      this.skipCells.set(to, this.clock + SKIP_SECONDS);
    }
    // Nowhere to put it down for now: they wait with it, and try again (at night in bed).
    if (this.asleep(p)) {
      this.rest(p, 1);
      return;
    }
    this.idle(p, 1.5 + this.rand());
  }

  /**
   * Where a person puts down what they carry: a carrier on a warehouse's
   * ground, a workplace's worker by it or in the warehouse it is tied to
   * (nowhere when that is full: the work waits), anyone else on the nearest
   * open ground.
   */
  private placeFor(p: Person): number {
    const open = (i: number) => !this.skipping(i);
    if (p.job === BUILDING) {
      // A log from a site's own ground goes into what is built there, where a cell of it waits for one.
      const to = this.siteCellFor(p);
      if (to >= 0) return to;
    }
    if (p.job === TRANSPORT) {
      const need = this.stock.needOf(p.src);
      const to = this.stock.nearest(p.x, p.y, p.load, this.blockFn, (i) => this.stock.ground[i] === STORE_GROUND && this.stock.admits(i, need) && open(i), 1.2);
      if (to >= 0) return to;
    }
    const work = p.job === WORKERS && p.farm >= 0 ? this.building(p.farm) : null;
    if (work && isWorkplace(work.kind)) {
      // By the workplace; a log from clearing a sawmill's yard of trees, or a sheaf when a farm's yard is full, goes wherever there is room.
      const to = this.stock.yardOf(work, p.load, this.blockFn, open);
      if (to >= 0) return to;
      // Tied to a warehouse that is full, they wait with it rather than lay it on the ground (only one nobody can get to is no use waiting for).
      if (this.stock.carries(work, p.load) && this.stock.yardOf(work, p.load, this.blockFn) < 0) return -1;
    }
    return this.stock.dropNear(p.x, p.y, p.load, this.blockFn, open, work ? this.stock.needFrom(work) : 0);
  }

  /** A carrier sets off for the nearest thing lying about (of the kinds `only` lets through) that a warehouse has room for; false when there is none. */
  private haul(p: Person, only: (kind: number) => boolean = () => true): boolean {
    const skip = (i: number) => this.skipping(i);
    const other = (i: number) => skip(i) || !this.stock.kindsAt(i).some((k) => only(k) && this.stock.free(i, k) > 0);
    for (let tries = 0; tries < 6; tries++) {
      const from = this.stock.looseNear(p.x, p.y, other);
      if (from < 0) return false;
      const [x, y] = middle(from);
      // What lies there (one kind, mostly), the first a warehouse has room for: from a yard tied to a warehouse, only that one.
      const need = this.stock.needOf(from);
      let kind = 0;
      let to = -1;
      for (const k of this.stock.kindsAt(from)) {
        if (!only(k) || this.stock.free(from, k) <= 0) continue;
        to = this.stock.nearest(x, y, k, this.blockFn, (i) => this.stock.ground[i] === STORE_GROUND && this.stock.admits(i, need) && !skip(i), 1.2);
        if (to >= 0) {
          kind = k;
          break;
        }
      }
      if (to < 0) {
        // No warehouse it may go to has room: on to the next thing lying about.
        this.skipCells.set(from, this.clock + SKIP_SECONDS);
        continue;
      }
      if (!this.claimFor(p, from, kind)) return false;
      this.holdFor(p, to, kind);
      if (this.goNextTo(p, from, { kind: 'pickup', cell: from })) return true;
      this.release(p);
      this.skipCells.set(from, this.clock + SKIP_SECONDS);
    }
    return false;
  }

  /**
   * A builder off to road planned past the border, to the nearest cell of it
   * nobody else is at: to fell the trees and mine the boulders on it, then to lay it. With none to
   * lay, to road there marked to take up (see takeUpWay). False when there is
   * neither.
   */
  private wayWork(p: Person): boolean {
    if (!this.wayPlanned.length) return false;
    let best = -1;
    let bestD = Infinity;
    for (const w of this.wayPlanned) {
      if (!isWayPlan(this.ways[w]) || this.skipping(SKIP_WAY + w)) continue;
      const by = this.wayChops.get(w);
      if (by !== undefined && by !== p.id) continue;
      const [x, y] = this.wayMid(w);
      // A cell already begun first, so road gets laid cell after cell.
      let d = Math.hypot(x - p.x, y - p.y);
      if (this.wayLaid.has(w) || this.wayChopDone.has(w)) d *= 0.6;
      if (d < bestD) {
        bestD = d;
        best = w;
      }
    }
    if (best < 0) best = this.takeUpWay(p);
    if (best < 0) return false;
    this.wayChops.set(best, p.id);
    const then: Then = wayLeft(this.ways[best]) > 0 ? { kind: 'fellWay', cell: best } : { kind: 'buildWay', cell: best };
    if (this.goWay(p, best, jitter(this.wayMid(best), this.rand, 0.3), then)) return true;
    // No way there: left alone for a while.
    this.wayChops.delete(best);
    this.skipCells.set(SKIP_WAY + best, this.clock + SKIP_SECONDS);
    this.idle(p, 0.5);
    return true;
  }

  /**
   * The cell of road past the border marked to take up that is next: the
   * furthest by way from the town hall nobody else is at, so that the road to
   * the rest still stands; -1 when there is none. Marked road nobody can get
   * to (cut off from home) goes at once.
   */
  private takeUpWay(p: Person): number {
    const marked = this.wayPlanned.filter((w) => this.ways[w] === WAY_DOOMED);
    if (!marked.length) return -1;
    if (this.walkStale) this.buildWalk();
    const { dist } = spread(this.walkCost, wayOf(this.ground.door.cell), -1, this.space);
    let best = -1;
    for (const w of marked) {
      if (dist[w] === Infinity) {
        this.setWay(w, 0);
        continue;
      }
      const by = this.wayChops.get(w);
      if ((by !== undefined && by !== p.id) || this.skipping(SKIP_WAY + w)) continue;
      if (best < 0 || dist[w] > dist[best]) best = w;
    }
    return best;
  }

  /**
   * A day on the farm: tilling the farm's marked fields and sowing those
   * marked to sow, one by one (felling the trees on them and carrying off
   * whatever lies there first), and once that is done, tending the crops and
   * working in the barn, with a rest at home now and then. False when there
   * is no farm.
   */
  private farmWork(p: Person, r: number): boolean {
    const farm = this.building(p.farm);
    if (!farm) return false;
    // Animals with next to nothing left in their feeders come before all else.
    if (this.feedWork(p, farm, true)) return true;
    // Ripe wheat next: cut a sheaf at a time, each carried to the farm's yard.
    if (this.harvest(p, farm)) return true;
    // Then the animals on its pasture.
    if (this.penWork(p, farm)) return true;
    const field = this.claim(p, farm.anchor, 'field');
    if (field) {
      if (!this.goWork(p, field)) this.idle(p, 1);
      return true;
    }
    // Ground to sow: seed (or potatoes, on the beds they are for) from wherever it lies (a warehouse first, being nearer most of the time), or from where it grows wild.
    for (const seed of [SEED, POTATO]) if (this.seedShort(farm, seed) > 0 && (this.fetchSeed(p, seed) || this.gatherSeed(p, seed))) return true;
    if (this.threshWork(p, farm)) return true;
    if (p.worked) {
      p.worked = false;
      this.rest(p, 8 + this.rand() * 5);
      return true;
    }
    p.worked = true;
    const sown = this.fields.get(farm.anchor) ?? [];
    if (sown.length && r < 0.65) {
      const cell = sown[Math.floor(this.rand() * sown.length)];
      if (this.go(p, cell, jitter(middle(cell), this.rand), { kind: 'tend', stay: 4 + this.rand() * 3 })) return true;
    }
    if (!this.go(p, this.doorCell(farm), frontOf(farm), { kind: 'enter', building: farm.anchor, stay: 10 + this.rand() * 6 })) this.stroll(p, 3);
    return true;
  }

  /**
   * A farm's worker carrying seed (or a potato) sows it: on the nearest of
   * the farm's beds marked to sow with it, or else in the nearest bed still
   * short of such plants while they grow; false when there is none.
   */
  private sowWith(p: Person): boolean {
    const farm = p.farm >= 0 ? this.building(p.farm) : null;
    if (!farm || farm.kind !== 'farm') return false;
    const seed = p.load;
    const site = this.claim(p, farm.anchor, 'sow', (s) => seedOf(this.crops.next[s.anchor]) === seed);
    if (site) {
      if (!this.goWork(p, site)) this.idle(p, 1);
      return true;
    }
    let best = -1;
    let bestD = Infinity;
    for (const i of this.fields.get(farm.anchor) ?? []) {
      if (!this.plantable(i) || seedOf(this.crops.potato[i]) !== seed || this.plantings.has(i) || this.skipping(i)) continue;
      const [mx, my] = middle(i);
      const d = Math.hypot(mx - p.x, my - p.y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    if (best < 0) return false;
    this.plantings.set(best, p.id);
    if (
      this.go(p, best, jitter(middle(best), this.rand, 0.3), {
        kind: 'plant',
        cell: best,
      })
    )
      return true;
    this.plantings.delete(best);
    this.skipCells.set(best, this.clock + SKIP_SECONDS);
    return false;
  }

  /** A sown bed that takes another seed: growing, not ripe yet, short of plants. */
  private plantable(i: number): boolean {
    return this.data.zones?.[i] === FIELD_SOWN && !this.crops.units[i] && this.crops.growth[i] < 1 && this.crops.plants[i] > 0 && this.crops.plants[i] < PLANTS;
  }

  /**
   * How much more seed (or, for `seed` POTATO, potatoes) a farm needs than
   * its workers already have or are getting: beds marked to sow with it that
   * nobody is sowing yet (`bed` for each), and room for more such plants in
   * the beds growing.
   */
  private seedShort(farm: Building, seed: number, bed = 1): number {
    let open = 0;
    for (const site of this.sites.values()) if (site.farm === farm.anchor && site.kind === 'sow' && !site.by.length && !site.doneAt && seedOf(this.crops.next[site.anchor]) === seed) open += bed;
    for (const i of this.fields.get(farm.anchor) ?? []) if (this.plantable(i) && seedOf(this.crops.potato[i]) === seed) open += PLANTS - this.crops.plants[i] - (this.plantings.has(i) ? 1 : 0);
    if (open <= 0) return 0;
    let coming = 0;
    for (const q of this.people) {
      if (q.farm !== farm.anchor || q.job !== WORKERS) continue;
      const d = q.doing;
      const fetching = q.from >= 0 && (q.fetch === seed || (seed === SEED && q.aim === 'sow'));
      const at = d.kind === 'gather' ? d.cell : d.kind === 'walk' && d.then.kind === 'gather' ? d.then.cell : -1;
      const gathering = at >= 0 && seedOf(this.potato[at]) === seed;
      // Those on their way to sow are counted where they go.
      const sowing = d.kind === 'plant' || d.kind === 'build' || (d.kind === 'walk' && (d.then.kind === 'plant' || d.then.kind === 'build'));
      if ((q.load === seed && !sowing) || fetching || gathering) coming++;
    }
    return Math.max(0, open - coming);
  }

  /** Potatoes kept from the bakeries' ovens: as many as farms with workers have yet to plant. */
  private potatoesKept(): number {
    let n = 0;
    for (const farm of this.layout.buildings) {
      if (farm.kind !== 'farm' || farm.planned || !this.people.some((q) => q.farm === farm.anchor && q.job === WORKERS)) continue;
      n += this.seedShort(farm, POTATO, PLANTS);
    }
    return n;
  }

  /** The open spot round a sawmill nearest it (and a little nearer the forester) that nobody else is to plant on; -1 when there is none. */
  private spotFor(p: Person, mill: Building): number {
    const cx = mill.dc + mill.w / 2;
    const cy = mill.dr + mill.h / 2;
    let best = -1;
    let bestD = Infinity;
    for (const i of sawReach(this.data.zones, mill, this.data.stores?.fields)) {
      const by = this.plants.get(i);
      if ((by !== undefined && by !== p.id) || this.skipping(i) || !this.plantSpot(mill, i)) continue;
      const [x, y] = middle(i);
      const d = Math.hypot(x - cx, y - cy) + 0.3 * Math.hypot(x - p.x, y - p.y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  /** A sawmill's forester carrying a sapling plants it on an open spot round the sawmill; false when there is none (they put it down then). */
  private plantWith(p: Person): boolean {
    const mill = p.farm >= 0 ? this.building(p.farm) : null;
    if (mill?.kind !== 'sawmill' || !this.groveOn) return false;
    const spot = this.spotFor(p, mill);
    if (spot < 0) return false;
    this.plants.set(spot, p.id);
    if (this.goTo(p, spot, { kind: 'setTree', cell: spot })) return true;
    this.plants.delete(spot);
    this.skipCells.set(spot, this.clock + SKIP_SECONDS);
    return false;
  }

  /**
   * Whether a sawmill has open ground round it to plant on, more than its
   * foresters have saplings for already (carried, or on their way to get).
   */
  private plantWanted(mill: Building, p: Person): boolean {
    let open = 0;
    for (const i of sawReach(this.data.zones, mill, this.data.stores?.fields)) if (!this.plants.has(i) && this.plantSpot(mill, i)) open++;
    if (open <= 0) return false;
    let coming = 0;
    for (const q of this.people) {
      if (q === p || q.farm !== mill.anchor || q.job !== WORKERS) continue;
      const d = q.doing;
      const planting = d.kind === 'setTree' || (d.kind === 'walk' && d.then.kind === 'setTree');
      const digging = d.kind === 'dig' || (d.kind === 'walk' && d.then.kind === 'dig');
      const fetching = q.from >= 0 && isSapling(q.fetch);
      if ((isSapling(q.load) && !planting) || digging || fetching) coming++;
    }
    return coming < open;
  }

  /**
   * A sawmill's forester fetches a sapling lying in a warehouse or anywhere
   * else, to plant it on open ground of the sawmill's zone. False when there
   * is none, or nowhere to plant it.
   */
  private fetchSapling(p: Person, mill: Building): boolean {
    if (!this.groveOn) return false;
    const from = this.stock.freeNear(p.x, p.y, SAPLING, (i) => this.skipping(i));
    if (from < 0 || !this.plantWanted(mill, p) || !this.claimFor(p, from, SAPLING)) return false;
    if (this.goNextTo(p, from, { kind: 'pickup', cell: from })) return true;
    this.release(p);
    this.skipCells.set(from, this.clock + SKIP_SECONDS);
    return false;
  }

  /**
   * A sawmill's forester with no tree to fell gets a sapling to plant round
   * the sawmill, while there is open ground there: one lying about, else
   * one dug under the wild tree nearest them (the tree stands on; anywhere
   * its people work, past the border too). False when there is nowhere to
   * plant or nothing to plant.
   */
  private plantWork(p: Person, mill: Building): boolean {
    if (this.fetchSapling(p, mill)) return true;
    if (!this.groveOn || !this.plantWanted(mill, p)) return false;
    const reach = this.workable();
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < REACH_CELLS; i++) {
      if (!reach[i] || this.skipping(i) || this.saplingsAt(i) <= 0) continue;
      const by = this.digs.get(i);
      if (by !== undefined && by !== p.id) continue;
      const [x, y] = reachMiddle(i);
      const d = Math.hypot(x - p.x, y - p.y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    if (best < 0) return false;
    this.digs.set(best, p.id);
    if (this.goTo(p, best, { kind: 'dig', cell: best })) return true;
    this.digs.delete(best);
    this.skipCells.set(best, this.clock + SKIP_SECONDS);
    return false;
  }

  /** Off to the nearest seed (or potato) lying anywhere (a warehouse or not) to take it; false when there is none. */
  private fetchSeed(p: Person, seed: number): boolean {
    let from = this.stock.freeNear(p.x, p.y, seed, (i) => this.skipping(i));
    let take = seed;
    if (from < 0 && seed === SEED) {
      // Without seed, threshed grain is sown.
      from = this.stock.freeNear(p.x, p.y, GRAIN, (i) => this.skipping(i));
      take = GRAIN;
      p.aim = 'sow';
    }
    if (from < 0 || !this.claimFor(p, from, take)) return false;
    if (this.goNextTo(p, from, { kind: 'pickup', cell: from })) return true;
    this.release(p);
    this.skipCells.set(from, this.clock + SKIP_SECONDS);
    return false;
  }

  /** Marks as the database has them (or as the time away left them); marks to pull down are the builders', not the gatherers'. */
  private takeMarks(grid: GatherGrid | null): void {
    this.marks = grid ? grid.slice() : null;
    this.marked = [];
    if (grid) for (let i = 0; i < grid.length; i++) if (grid[i] && grid[i] !== UNBUILD) this.marked.push(i);
  }

  /** The cells marked to pull down, as a key to tell when they change. */
  private doomedKey(): string {
    const marks = this.marks;
    if (!marks) return '';
    let key = '';
    for (let i = 0; i < ZONE_CELLS; i++) if (marks[i] === UNBUILD) key += `${i},`;
    return key;
  }

  /**
   * A marked cell was done (its trees felled, its boulders mined or its wild
   * wheat gathered): marked for what comes next there (boulders after the
   * trees, wild wheat after either), otherwise its mark goes. Only the
   * owner's browser stores that.
   */
  private markDone(i: number): void {
    const marks = this.marks;
    if (!marks || !marks[i]) return;
    const wild = this.wildHere(i);
    marks[i] =
      marks[i] === SALVAGE
        ? gatherKindOf(this.treesAt(i), this.canMine ? this.rocksAt(i) : 0, wild)
        : marks[i] === SAPLINGS_MARK
          ? 0
          : marks[i] === LOG
          ? gatherKindOf(0, this.canMine ? this.rocksAt(i) : 0, wild)
          : marks[i] === STONE
            ? gatherKindOf(0, 0, wild)
            : 0;
    if (!marks[i]) this.marked = this.marked.filter((j) => j !== i);
    this.marksDirty = true;
  }

  /** Marks of cells done some other way: trees felled by builders or a sawmill, boulders or wild wheat gone under a zone. */
  private sweepMarks(): void {
    const marks = this.marks;
    if (!marks) return;
    for (const i of this.marked) {
      const kind = marks[i];
      const done =
        kind === SALVAGE
          ? lootOn(this.loot, i) <= 0 && !this.salvages.has(i)
          : kind === SAPLINGS_MARK
            ? this.saplingsAt(i) <= 0 && !this.digs.has(i)
            : kind === LOG
            ? !this.woody(i) && !this.chops.has(i)
            : kind === STONE
              ? this.canMine && this.rocksAt(i) <= 0 && !this.mines.has(i)
              : !this.wildHere(i);
      if (done) this.markDone(i);
    }
  }

  /**
   * A worker in no working building's slot gathers what the player marked:
   * at the nearest marked cell with something there that nobody else is at
   * (and that they can get to), they fell a tree, mine a boulder or gather
   * seed from wild wheat, and put it down on open ground nearby for the
   * carriers; with a rest at home now and then. A cell is gathered whole
   * before the next: the one they were at first, then any other begun. False
   * when nothing marked is left to gather.
   */
  private gatherWork(p: Person): boolean {
    const marks = this.marks;
    if (!marks || !this.marked.length) return false;
    if (p.loops >= 10 + (p.id % 4)) {
      p.loops = 0;
      this.rest(p, 6 + this.rand() * 4);
      return true;
    }
    const reach = this.workable();
    let best = -1;
    let bestD = Infinity;
    for (const i of this.marked) {
      const kind = marks[i];
      if (!reach[i] || this.skipping(i)) continue;
      let begun = false;
      if (kind === LOG) {
        const by = this.chops.get(i);
        // (A planted tree still growing waits there, marked, till it is grown.)
        if (!this.fellable(i) || (by !== undefined && by !== p.id)) continue;
        begun = this.chopDone.has(i) || (this.treesAt(i) > 0 && this.treesAt(i) < this.grownAt[i]);
      } else if (kind === STONE) {
        const by = this.mines.get(i);
        if (!this.canMine || this.rocksAt(i) <= 0 || (by !== undefined && by !== p.id)) continue;
        begun = this.mineDone.has(i) || this.minedNow(i) > 0;
      } else if (kind === SALVAGE) {
        const by = this.salvages.get(i);
        if (lootOn(this.loot, i) <= 0 || (by !== undefined && by !== p.id)) continue;
      } else if (kind === SAPLINGS_MARK) {
        const by = this.digs.get(i);
        if (this.saplingsAt(i) <= 0 || (by !== undefined && by !== p.id)) continue;
        begun = this.dugAt(i) > 0;
      } else if (kind !== SEED || this.gathers.has(i) || !this.wildAt(i)) continue;
      const [mx, my] = reachMiddle(i);
      let d = Math.hypot(mx - p.x, my - p.y);
      if (i === p.patch) d *= 0.25;
      else if (begun) d *= 0.6;
      // Things lying in the ruins are fetched before anything is felled or mined: they wait there for nothing else.
      if (kind === SALVAGE) d *= 0.05;
      // But what the player has done first goes before all.
      if (gathersFirst(kind, this.first)) d *= FIRST_PULL;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    if (best < 0) return false;
    p.patch = best;
    const kind = marks[best];
    const claims = kind === LOG ? this.chops : kind === STONE ? this.mines : kind === SALVAGE ? this.salvages : kind === SAPLINGS_MARK ? this.digs : this.gathers;
    claims.set(best, p.id);
    // Past the border too: they walk out, and carry what they get home.
    const then: Then =
      kind === LOG
        ? { kind: 'chop', cell: best }
        : kind === STONE
          ? { kind: 'mine', cell: best }
          : kind === SALVAGE
            ? { kind: 'salvage', cell: best }
            : kind === SAPLINGS_MARK
              ? { kind: 'dig', cell: best }
              : { kind: 'gather', cell: best };
    if (this.goTo(p, best, then)) return true;
    claims.delete(best);
    this.skipCells.set(best, this.clock + SKIP_SECONDS);
    this.idle(p, 0.5);
    return true;
  }

  /**
   * What there is on a cell of the hall's reach to gather (see gather.ts):
   * wild trees standing there, whether the foresters planted one there (grown
   * or growing), boulders lying there, whether wild wheat grows
   * there, whether it gives seed now and how many tufts of it are left, and
   * whether people can get to it (see workable).
   */
  resourceAt(i: number): { trees: number; planted: boolean; rocks: number; wild: boolean; potato: boolean; ready: boolean; tufts: number; loot: number; reachable: boolean } {
    const wild = this.wildHere(i);
    const tufts = wild ? wildLeft(this.wild[i], this.rawGrown[i], this.taken(i)) : 0;
    const loot = lootOn(this.loot, i);
    return { trees: this.treesAt(i), planted: this.plantedAt(i) !== null, rocks: this.rocksAt(i), wild, potato: this.potato[i] === 1, ready: wild && this.wildAt(i), tufts, loot, reachable: this.workable()[i] === 1 };
  }

  /**
   * Per cell of the hall's reach, 1 where people can work: a cell they can
   * walk onto from the town hall, or one they cannot (a mountain) next to one
   * they can, where they stand to work at it. Worked out again when the ways
   * people walk change.
   */
  private workable(): Uint8Array {
    if (this.walkStale) this.buildWalk();
    if (this.reachVersion === this.version) return this.reachable;
    this.reachVersion = this.version;
    const { dist } = spread(this.walkCost, wayOf(this.ground.door.cell), -1, this.space);
    const out = this.reachable;
    for (let g = 0; g < REACH_CELLS; g++) {
      const w = reachWay(g);
      let ok = dist[w] < Infinity;
      if (!ok && !this.walkCost[w]) {
        const [dc, dr] = reachAt(g);
        for (const [sx, sy] of SIDES) {
          const n = wayIndex(dc + sx, dr + sy);
          if (n >= 0 && dist[n] < Infinity) {
            ok = true;
            break;
          }
        }
      }
      out[g] = ok ? 1 : 0;
    }
    return out;
  }

  /**
   * Sets a person walking to work at a cell of the hall's reach: onto it
   * where it can be walked, otherwise (a mountain) up to its edge from the
   * side nearest them that can be, facing it; false when there is no way.
   */
  private goTo(p: Person, g: number, then: Then): boolean {
    const w = reachWay(g);
    if (this.walkCost[w]) return this.goWay(p, w, jitter(reachMiddle(g), this.rand, 0.3), then);
    this.plans++;
    const from = this.startCell(p);
    if (from < 0) return false;
    const [dc, dr] = reachAt(g);
    const sides = SIDES.filter(([sx, sy]) => {
      const n = wayIndex(dc + sx, dr + sy);
      return n >= 0 && this.walkCost[n] > 0;
    });
    const far = ([sx, sy]: Point) => (dc + 0.5 + sx - p.x) ** 2 + (dr + 0.5 + sy - p.y) ** 2;
    sides.sort((a, b) => far(a) - far(b));
    for (const [sx, sy] of sides) {
      const n = wayIndex(dc + sx, dr + sy);
      const cells = from === n ? [n] : route(this.walkCost, from, n, this.space);
      if (!cells) continue;
      // By the edge, a little along it.
      const along = (this.rand() - 0.5) * 0.5;
      const end: Point = [dc + 0.5 + sx * 0.65 + (sy ? along : 0), dr + 0.5 + sy * 0.65 + (sx ? along : 0)];
      p.doing = this.walk(this.pathOf(p, cells, end), n, end, then);
      return true;
    }
    return false;
  }

  /** Wild wheat grows on a cell of the hall's reach, tufts of it left: on open ground of the territory, or past the border off the road and out of other countries. */
  private wildHere(i: number): boolean {
    if (!this.wild[i] || wildLeft(this.wild[i], this.rawGrown[i], this.taken(i)) <= 0) return false;
    if (this.outside(i)) {
      const w = reachWay(i);
      return !this.ways[w] && !this.outForeign[w];
    }
    return !this.data.zones || this.data.zones[i] === 0;
  }

  /** Wild wheat that gives seed now: where it grows (see wildHere), with no tree left standing there (trees are counted first, see wildLeft). */
  private wildAt(i: number): boolean {
    if (!this.wildHere(i) || this.taken(i) < this.rawGrown[i]) return false;
    const [dc, dr] = reachAt(i);
    return !underHall(dc, dr);
  }

  /** Off to the nearest wild wheat (or, for `seed` POTATO, wild potatoes) nobody is at, to gather one; false when there is none. */
  private gatherSeed(p: Person, seed: number): boolean {
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < ZONE_CELLS; i++) {
      if (!this.wild[i] || this.outside(i) || seedOf(this.potato[i]) !== seed || this.gathers.has(i) || this.skipping(i) || !this.wildAt(i)) continue;
      const [mx, my] = middle(i);
      const d = Math.hypot(mx - p.x, my - p.y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    if (best < 0) return false;
    this.gathers.set(best, p.id);
    if (this.go(p, best, jitter(middle(best), this.rand, 0.3), { kind: 'gather', cell: best })) return true;
    this.gathers.delete(best);
    this.skipCells.set(best, this.clock + SKIP_SECONDS);
    return false;
  }

  /** Off to the nearest ripe cell of a farm's fields that nobody is cutting; false when there is none. */
  private harvest(p: Person, farm: Building): boolean {
    const open = this.openPlans(p, farm);
    let best = -1;
    let bestD = Infinity;
    for (const i of this.fields.get(farm.anchor) ?? []) {
      if (this.crops.units[i] <= 0 || this.skipping(i)) continue;
      const by = this.harvests.get(i);
      if (by !== undefined && by !== p.id) continue;
      if (!open(cutAt(this.crops, i))) continue;
      const [mx, my] = middle(i);
      const d = Math.hypot(mx - p.x, my - p.y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    if (best < 0) return false;
    // Tied to a warehouse, the place there for what is cut is held from now on; with none left the wheat stays standing.
    const kind = cutAt(this.crops, best);
    if (this.stock.carries(farm, kind)) {
      const to = this.stock.yardOf(farm, kind, this.blockFn, (i) => !this.skipping(i));
      if (to >= 0) this.holdFor(p, to, kind);
      else if (this.stock.yardOf(farm, kind, this.blockFn) < 0) return false;
    }
    this.harvests.set(best, p.id);
    if (this.go(p, best, jitter(middle(best), this.rand, 0.3), { kind: 'harvest', cell: best })) return true;
    this.unholdFor(p);
    this.harvests.delete(best);
    this.skipCells.set(best, this.clock + SKIP_SECONDS);
    return false;
  }

  /** Whether a farm tied to a warehouse has room there for the next thing its workers cut. */
  private harvestRoom(farm: Building): boolean {
    const kinds = new Set((this.fields.get(farm.anchor) ?? []).filter((i) => this.crops.units[i] > 0).map((i) => cutAt(this.crops, i)));
    return [...kinds].some((kind) => this.stock.yardOf(farm, kind, this.blockFn) >= 0);
  }

  /**
   * One thing cut off a ripe bed: a sheaf, and once the sheaves are cut, a
   * seed from each plant to sow it again (off a bed of potatoes, a potato);
   * once it is all cut the bed is to be
   * sown again (the owner's browser stores that).
   */
  private cut(p: Person, cell: number): void {
    this.harvests.delete(cell);
    const units = this.crops.units[cell];
    p.load = cutAt(this.crops, cell);
    if (p.load !== SEED && p.farm >= 0) this.countMade(p.farm, p.load);
    const left = Math.max(0, units - 1);
    this.crops.units[cell] = left;
    this.cropsDirty = true;
    if (!left) {
      clearBed(this.crops, cell);
      const zones = this.data.zones;
      if (this.owner && zones && zones[cell] === FIELD_SOWN) this.onComplete([{ index: cell, from: FIELD_SOWN, to: FIELD_TO_SOW }]);
    }
    this.think(p);
  }

  /** The wheat grows on the sown beds, and ripens: how many things a bed gives depends on its plants and its land. */
  private grow(h: number): void {
    for (const i of this.sown) {
      if (this.crops.units[i] > 0) continue;
      if (!this.crops.plants[i]) this.crops.plants[i] = 1;
      // Stored a ninth of the way at a time (every 20 minutes), as the database keeps it, not at every step, to keep writes few.
      const before = Math.floor(this.crops.growth[i] * 9);
      const g = Math.min(1, this.crops.growth[i] + h / GROW_SECONDS);
      this.crops.growth[i] = g;
      if (g >= 1) {
        this.crops.units[i] = yieldAt(this.crops, i, this.fert[i] || 1);
        this.cropsDirty = true;
      } else if (Math.floor(g * 9) !== before) this.cropsDirty = true;
    }
  }

  /** What grows on the fields now: per cell how far it has grown, and once ripe the things left to cut. */
  get cropState(): Crops {
    return this.crops;
  }

  /** What the player picked to sow next on beds: potatoes or wheat. What grows there now ripens and is cut first. */
  sowNext(cells: Iterable<number>, potato: boolean): void {
    for (const i of cells) {
      if (this.crops.next[i] === (potato ? 1 : 0)) continue;
      this.crops.next[i] = potato ? 1 : 0;
      this.cropsDirty = true;
      this.cropsReported = -Infinity;
    }
  }

  /** How good a cell of the territory is for wheat (see crops.ts fertility), by index. */
  fertilityAt(i: number): number {
    return this.fert[i];
  }

  /** Tufts of wild wheat in the territory that give seed now. */
  get wildCount(): number {
    return this.wildOf(SEED);
  }

  /** Wild plants in the territory that give `seed` now: tufts of wheat (SEED), or bushes of potatoes (POTATO). */
  wildOf(seed: number): number {
    let n = 0;
    for (let i = 0; i < ZONE_CELLS; i++) if (this.wild[i] && !this.outside(i) && seedOf(this.potato[i]) === seed && this.wildAt(i)) n += wildLeft(this.wild[i], this.rawGrown[i], this.taken(i));
    return n;
  }

  /** Seed lying anywhere that nobody has come for yet. */
  get seedCount(): number {
    return this.stock.freeCount(SEED);
  }

  /** What a warehouse holds now (see Stock.storeUse). */
  storeUse(id: number) {
    return this.stock.storeUse(id);
  }

  /**
   * A day at the sawmill: planting the saplings that lie in the warehouses
   * while there is open ground in its zone (unless the ovens are out of
   * fuel), then felling the trees around it one by one, nearest first, and
   * laying each log down by it. With no room left there, they first clear the sawmill's yard of trees (those logs go wherever there is
   * room), and once it is all logs they wait by the door for the carriers;
   * once no trees are left in reach, they work in the shed, with a rest at
   * home now and then. Tied to a warehouse, they carry each log there
   * instead, and with no room left in it the trees stay standing.
   */
  private sawWork(p: Person, mill: Building): void {
    if (!this.market?.fuelShort && this.fetchSapling(p, mill)) return;
    // Room by the sawmill for a log: an empty place, or one by a stack of its wood.
    const fits = WOODS.filter((wood) => this.stock.yardOf(mill, wood, this.blockFn) >= 0);
    const room = fits.length > 0;
    const tied = this.stock.needFrom(mill) !== null;
    const open = this.openPlans(p, mill);
    const tree = this.pickTree(p, mill, (i) => open(this.logAt(i)) && (tied ? fits.includes(this.logAt(i)) : room || this.stock.inYard(mill, i)));
    if (tree >= 0) {
      this.chops.set(tree, p.id);
      // The place by the sawmill for this log is held from now on, so two workers never count on the same one.
      const wood = this.logAt(tree);
      const yard = room ? this.stock.yardOf(mill, wood, this.blockFn) : -1;
      if (yard >= 0) this.holdFor(p, yard, wood);
      if (this.goTo(p, tree, { kind: 'chop', cell: tree })) return;
      // No way there: left for a while.
      this.chops.delete(tree);
      if (yard >= 0) this.unholdFor(p);
      this.skipCells.set(tree, this.clock + SKIP_SECONDS);
      this.idle(p, 0.5);
      return;
    }
    // Nothing to fell: a sapling planted, where there is open ground round the sawmill.
    if (this.plantWork(p, mill)) return;
    if (!room && this.treesNear(mill.anchor) > 0) {
      // Logs all round the sawmill: the work waits until the carriers take some away.
      const [x] = frontOf(mill);
      const at: Point = [x + (this.rand() - 0.5) * 0.8, mill.dr + mill.h + 0.3];
      const cell = cellOfPoint(at[0], at[1]);
      if (cell < 0 || !this.go(p, cell, at, { kind: 'idle', stay: 3 + this.rand() * 2 })) this.idle(p, 3);
      return;
    }
    if (p.worked) {
      p.worked = false;
      this.rest(p, 8 + this.rand() * 5);
      return;
    }
    p.worked = true;
    if (!this.go(p, this.doorCell(mill), frontOf(mill), { kind: 'enter', building: mill.anchor, stay: 10 + this.rand() * 6 })) this.stroll(p, 3);
  }

  /**
   * A day at a mill or a bakery: fetching a sheaf of wheat (a mill) or a
   * sack of flour (a bakery) from wherever the nearest lies, a warehouse
   * most of the time, and taking it in to grind or bake (see craftWith);
   * the place by the building for what it makes is held from the start, so
   * the work stops while there is no room for it. With nothing to work, they
   * work in the building, with a rest at home now and then.
   */
  private shopWork(p: Person, shop: Building, kind: Workshop): void {
    const open = this.openPlans(p, shop);
    const input = WORKSHOP_INPUT[kind];
    if (!input) {
      const mine = kind === 'mine';
      if (mine && this.mineState(shop.anchor) === FLOODED) {
        // Under water: they stand at the door and pump till it is dry.
        const [x, y] = frontOf(shop);
        if (!this.go(p, this.doorCell(shop), [x + (this.rand() - 0.5) * 0.7, y + (this.rand() - 0.5) * 0.3], { kind: 'pump', building: shop.anchor })) this.idle(p, 3 + this.rand() * 2);
        return;
      }
      const room = (made: number) => this.stock.yardOf(shop, made, this.blockFn);
      // A mine: whichever of the things under it there is room for and its plan takes.
      const output = mine ? digNext(this.dryUnder(shop), (made) => open(made) && room(made) >= 0, this.rand()) : WORKSHOP_OUTPUT[kind];
      const yard = output ? room(output) : this.stalled(shop) ? -1 : 0;
      // A port: out along the deck to the hut, and fishing there; a mine: down the shaft. The place for what they bring is held from the start.
      if (yard >= 0 && !p.load && output && open(output)) {
        this.holdFor(p, yard, output);
        if (this.go(p, this.doorCell(shop), frontOf(shop), { kind: 'enter', building: shop.anchor, stay: mine ? DIG_MINE : CATCH_FISH, use: 0, make: output })) return;
        this.unholdFor(p);
      }
      if (yard < 0) {
        // No room left on the shore for the catch (or by the mine for what is dug): they wait until the carriers take some away.
        this.idle(p, 3 + this.rand() * 2);
        return;
      }
    } else if (kind === 'smithy') {
      const to = this.forgeWork(p, shop, open);
      if (to === 'off') return;
      if (to === 'full') {
        this.waitByDoor(p, shop);
        return;
      }
    } else if (this.stokeWork(p, shop, open)) {
      return;
    } else if (this.bakersBusy(p, shop, kind) >= this.litOvens(p, shop) * BAKERS_AN_OVEN) {
      // No oven (or millstones) or no fuel for it, or a baker at each and another with the next to bake: nothing to do there for now.
      if (this.rand() < 0.4) this.rest(p, 8 + this.rand() * 5);
      else this.stroll(p, 3);
      return;
    } else {
      // The nearest thing there is to work (a bakery bakes flour, fish and potatoes alike; a mill grinds grain before whole sheaves), with room by the building for what is made of it.
      let from = -1;
      let take = 0;
      let made = 0;
      let yard = -1;
      let bestD = Infinity;
      let waiting = false;
      for (const [inKind, outKind] of WORKSHOP_RECIPES[kind]) {
        // Potatoes the farms have yet to plant are not baked.
        if (inKind === POTATO && this.stock.freeCount(POTATO) <= this.potatoesKept()) continue;
        // Nor are sheaves ground that hungry animals wait for.
        if (inKind === WHEAT && this.stock.freeCount(WHEAT) <= this.fodderKept()) continue;
        if (!open(outKind)) continue;
        const cell = this.stock.freeNear(p.x, p.y, inKind, (i) => this.skipping(i) || !this.stock.fromInput(shop, i));
        if (cell < 0) continue;
        const room = this.stock.yardOf(shop, outKind, this.blockFn);
        if (room < 0) {
          waiting = true;
          continue;
        }
        const [mx, my] = middle(cell);
        const d = Math.hypot(mx - p.x, my - p.y) - (inKind === GRAIN ? 100 : 0);
        if (d < bestD) {
          bestD = d;
          from = cell;
          take = inKind;
          made = outKind;
          yard = room;
        }
      }
      if (from >= 0 && this.claimFor(p, from, take)) {
        this.holdFor(p, yard, made);
        if (this.goNextTo(p, from, { kind: 'pickup', cell: from })) return;
        this.release(p);
        this.skipCells.set(from, this.clock + SKIP_SECONDS);
      } else if (from < 0 && waiting) {
        // No room by it for what it makes: the work waits by the door until the carriers take some away.
        this.waitByDoor(p, shop);
        return;
      }
    }
    if (p.worked) {
      p.worked = false;
      this.rest(p, 8 + this.rand() * 5);
      return;
    }
    p.worked = true;
    if (!this.go(p, this.doorCell(shop), frontOf(shop), { kind: 'enter', building: shop.anchor, stay: 10 + this.rand() * 6 })) this.stroll(p, 3);
  }

  /** Someone waits outside a workshop for the carriers to make room by it. */
  private waitByDoor(p: Person, shop: Building): void {
    const [x] = frontOf(shop);
    const at: Point = [x + (this.rand() - 0.5) * 0.8, shop.dr + shop.h + 0.3];
    const cell = cellOfPoint(at[0], at[1]);
    if (cell < 0 || !this.go(p, cell, at, { kind: 'idle', stay: 3 + this.rand() * 2 })) this.idle(p, 3);
  }

  /** How many others work for a bakery's ovens (or a mill's millstones) now: at one, or bringing something to bake or grind. */
  private bakersBusy(p: Person, b: Building, kind: Workshop): number {
    let n = 0;
    for (const q of this.people) {
      if (q === p || q.farm !== b.anchor || q.job !== WORKERS) continue;
      if (q.oven >= 0 || (q.load && madeOf(kind, q.load)) || (q.fetch && madeOf(kind, q.fetch))) n++;
    }
    return n;
  }

  /** A miller carrying a sheaf, or a baker carrying flour, takes it into their mill or bakery to make flour or bread of it; false otherwise (they put it down then). */
  private craftWith(p: Person): boolean {
    const shop = p.farm >= 0 ? this.building(p.farm) : null;
    // A farm's worker takes the sheaf they fetched for that to the thresher.
    if (shop?.kind === 'farm' && p.aim === 'thresh' && p.load === WHEAT && bakingOvens(this.ovens(shop)).length && !this.planMet(p, GRAIN))
      return this.go(p, this.doorCell(shop), frontOf(shop), { kind: 'enter', building: shop.anchor, stay: THRESH, use: WHEAT, make: GRAIN });
    if (!shop || !isWorkshop(shop.kind)) return false;
    // Fuel for an oven goes in as what is baked does.
    if (p.aim === 'stoke' && isFuel(p.load) && this.burns(shop) && this.lowOvens(shop).length)
      return this.go(p, this.doorCell(shop), frontOf(shop), { kind: 'enter', building: shop.anchor, stay: STOKE, use: p.load, stoke: true });
    if (shop.kind === 'smithy') {
      if (p.aim === 'part') return this.go(p, this.doorCell(shop), frontOf(shop), { kind: 'enter', building: shop.anchor, stay: LAY, use: p.load, lay: true });
      const forged = this.crafting(p, 'smithy');
      const part = partOf(forged);
      if (!forged || this.planMet(p, forged) || (needsFire(forged) && !bakingOvens(this.ovens(shop)).length) || (part && !partsIn(this.made, shop.anchor, part))) return false;
      return this.go(p, this.doorCell(shop), frontOf(shop), { kind: 'enter', building: shop.anchor, stay: craftSeconds('smithy', p.load), use: p.load, make: forged });
    }
    const make = madeOf(shop.kind, p.load);
    if (!make || this.planMet(p, make) || shop.kind === 'port' || shop.kind === 'mine' || !this.litOvens(p, shop)) return false;
    return this.go(p, this.doorCell(shop), frontOf(shop), { kind: 'enter', building: shop.anchor, stay: craftSeconds(shop.kind, p.load), use: p.load, make });
  }

  // Production plans (see plans.ts)

  /** Takes up what the database has of what was made: once for whoever runs the country, as it changes for everyone else. */
  private takeMade(): void {
    const made = this.data.plans?.made;
    if (made === undefined || made === this.madeTaken) return;
    if (this.owner && this.madeTaken !== undefined) return;
    this.madeTaken = made;
    this.made = made ? copyTally(made) : noTally();
  }

  /** Which day it is in the country. */
  private get day(): number {
    return dayAt(this.hall.col, this.nowSec);
  }

  /** What the working buildings made (only to look at). */
  get tally(): Tally {
    return this.made;
  }

  private countMade(anchor: number, kind: number, n = 1): void {
    if (!this.data.plans) return;
    countMade(this.made, this.day, anchor, kind, n);
    this.madeDirty = true;
  }

  /** How many more things of `kind` a building is to make, by what it made already (Infinity: as many as it can). */
  private planned(anchor: number, kind: number): number {
    // Seed cut off a bed is to sow it again, whatever is asked for: with none cut nothing would ever grow there again.
    if (kind === SEED) return Infinity;
    const plan = this.data.plans?.plans.get(anchor);
    // By the boss or the steward, whose plan has the player's own in it.
    const goals = this.crew?.led.has(anchor) ? this.goals.get(anchor) : undefined;
    if (goals && this.day === this.marketDay) return Math.max(0, (goals.get(kind) ?? 0) - madeBy(this.made, this.day, anchor, kind, false));
    return plan ? planLeft(plan, this.made, this.day, anchor, kind) : Infinity;
  }

  /** The working building a worker works in, or null. */
  private postOf(p: Person): Building | null {
    return p.job === WORKERS && p.farm >= 0 ? this.building(p.farm) : null;
  }

  /** Whether the building a worker works in has made all it is to of a kind: what they are at is left then. */
  private planMet(p: Person, kind: number): boolean {
    return p.job === WORKERS && p.farm >= 0 && this.planned(p.farm, kind) <= 0;
  }

  /** Tells whether one more thing of a kind may be started on by a worker of a building: its plan has room for it besides what the others there are making now. */
  private openPlans(p: Person, b: Building): (kind: number) => boolean {
    if (!this.data.plans?.plans.get(b.anchor)?.max.size && !this.crew?.led.has(b.anchor)) return () => true;
    const going = new Map<number, number>();
    for (const q of this.people) {
      const kind = q !== p && q.farm === b.anchor && q.job === WORKERS ? this.making(q, b) : 0;
      if (kind) going.set(kind, (going.get(kind) ?? 0) + 1);
    }
    return (kind) => this.planned(b.anchor, kind) > (going.get(kind) ?? 0);
  }

  /** What a worker of a building is about to make there, not counted yet; 0 for nothing. */
  private making(q: Person, b: Building): number {
    const at = q.doing.kind === 'walk' ? q.doing.then : q.doing;
    if (b.kind === 'sawmill') return at.kind === 'chop' && this.fellable(at.cell) ? this.logAt(at.cell) : 0;
    if (b.kind === 'farm') {
      if (at.kind === 'harvest') return this.crops.units[at.cell] > 0 ? cutAt(this.crops, at.cell) : 0;
      return q.aim === 'thresh' && (q.load || q.fetch) === WHEAT ? GRAIN : 0;
    }
    if (b.kind === 'port' || b.kind === 'mine') return !q.load && 'make' in at ? (at.make ?? 0) : 0;
    return isWorkshop(b.kind) ? this.crafting(q, b.kind) : 0;
  }

  /** What lies under each cell of each mine, by its anchor and size (it never changes). */
  private readonly unders = new Map<string, number[]>();
  private underOf(b: Pick<Building, 'anchor' | 'dc' | 'dr' | 'w' | 'h'>, dry = false): number[] {
    const key = `${b.anchor}/${b.w}/${b.h}/${dry}`;
    let under = this.unders.get(key);
    if (!under) this.unders.set(key, (under = underMine(this.hall, b, this.code, dry)));
    return under;
  }
  /** What a mine digs from each of its cells: what lies under the water too. */
  private dryUnder(b: Pick<Building, 'anchor' | 'dc' | 'dr' | 'w' | 'h'>): number[] {
    return this.underOf(b, true);
  }

  /** How a mine stands: FLOODED, DRAINED, or undefined when water never broke into it. */
  private mineState(anchor: number): string | undefined {
    return this.mineHere.get(anchor) ?? this.data.stores?.ovens?.get(anchor);
  }

  /** Whether the block a miner has just dug in a building lets the water in: as likely as it has water under its cells, until it was pumped dry once. Only the owner's browser tells. */
  private watered(p: Person, anchor: number): boolean {
    if (!this.owner || !DIGS.includes(p.load)) return false;
    const b = this.building(anchor);
    if (b?.kind !== 'mine' || this.mineState(anchor)) return false;
    const wet = wetShare(this.underOf(b));
    return wet > 0 && this.rand() < wet;
  }

  /** Water breaks into a mine: everyone down there drowns. */
  private flood(anchor: number): void {
    const down = this.people.filter((q) => q.doing.kind === 'inside' && q.doing.building === anchor);
    let drowned = 0;
    for (const q of down) if (this.folk && kill(this.folk, q.id, this.nowSec)) drowned++;
    this.mineHere.set(anchor, FLOODED);
    // Where nobody can die they all get out.
    if (!drowned) for (const q of down) this.leave(q, anchor);
    else {
      this.hooks.onMeals?.(encodeMeals(this.folk!));
      this.folkDue = -Infinity;
    }
    this.hooks.onMine?.(anchor, FLOODED, drowned);
  }

  /** Whether the ground round a cell is still to be surveyed. */
  private toSurvey(cell: number): boolean {
    return this.data.stores?.surveys?.get(cell) === false && !this.surveyedHere.has(cell);
  }

  /** Off to the nearest place to survey nobody drills at yet; false when there is none. */
  private surveyWork(p: Person): boolean {
    const surveys = this.data.stores?.surveys;
    if (!surveys?.size || !this.grown(p)) return false;
    let best = -1;
    let bestD = Infinity;
    for (const cell of surveys.keys()) {
      if (!this.toSurvey(cell) || this.skipping(cell)) continue;
      if (this.people.some((q) => q !== p && (q.doing.kind === 'walk' ? q.doing.then : q.doing).kind === 'drill' && ((q.doing.kind === 'walk' ? q.doing.then : q.doing) as { cell: number }).cell === cell)) continue;
      const [x, y] = middle(cell);
      const d = Math.hypot(x - p.x, y - p.y);
      if (d < bestD) {
        bestD = d;
        best = cell;
      }
    }
    if (best < 0) return false;
    if (this.goNextTo(p, best, { kind: 'drill', cell: best })) return true;
    this.skipCells.set(best, this.clock + SKIP_SECONDS);
    return false;
  }

  /** How far along the survey at a cell is (0–1). */
  surveyShare(cell: number): number {
    return Math.min(1, (this.drillDone.get(cell) ?? 0) / SURVEY_SECONDS);
  }

  /** Whether anyone can walk up to a cell to survey the ground there. */
  canSurvey(cell: number): boolean {
    const w = wayOf(cell);
    return w >= 0 && this.walkCost[w] > 0 && !this.builtAt(cell);
  }

  /** The kinds of things a mine can dig up. */
  kindsUnder(b: Building): number[] {
    return kindsUnder(this.dryUnder(b));
  }

  /** The woods of the trees a sawmill can fell, standing or growing in its work zone. */
  woodsRound(anchor: number): Set<number> {
    const out = new Set<number>();
    const b = this.building(anchor);
    if (b?.kind !== 'sawmill') return out;
    for (const i of sawReach(this.data.zones, b, this.data.stores?.fields)) {
      const [dc, dr] = cellAt(i);
      for (let k = this.treesAt(i) - 1; k >= 0; k--) out.add(this.woodOf(dc, dr, k));
      if (this.grove.wood[i]) out.add(WOODS[this.grove.wood[i] - 1]);
      if (out.size === WOODS.length) break;
    }
    return out;
  }

  // Animals (see animals.ts)

  /** Whether the server keeps the country's animals. */
  private get herdsOn(): boolean {
    return !!this.data.herds;
  }

  /** What the pens hold, as stored: taken up once by the owner's browser (which then goes on with it itself), and every time it changes in anyone else's. */
  private takeHerds(): void {
    const herds = this.data.herds?.state;
    if (herds === undefined || herds === this.herdsTaken) return;
    if (this.owner && this.herdsTaken !== undefined) return;
    this.herdsTaken = herds;
    this.herds = herds ? copyHerds(herds) : noHerds();
  }

  /** The land under the town hall, and at a place (cells from the hall; see animals.ts landOf). */
  private get homeLand(): number {
    return this.landAt(0.5, 0.5);
  }
  private landAt(x: number, y: number): number {
    return landOf(this.code(wrapCol(this.hall.col + Math.floor(x)), this.hall.row + Math.floor(y)));
  }

  /** Whether a kind of animal is out of its own land in a pen: it eats twice as much there. */
  private isForeign(key: number, species: number): boolean {
    return SPECIES[species].land !== this.landAt(...cellAt(farmOfPen(key)));
  }

  /** A farm's pastures as they stand (see pasture.ts); none of any other building. */
  private pastures(b: Building): readonly Pasture[] {
    if (b.kind !== 'farm' || b.planned) return NO_PASTURES;
    const parts = this.data.herds?.parts;
    if (this.pasturesVersion !== this.version || this.pasturesParts !== parts) {
      this.pasturesVersion = this.version;
      this.pasturesParts = parts;
      this.grounds.clear();
    }
    let got = this.grounds.get(b.anchor);
    if (!got) {
      const open = (dc: number, dr: number) => {
        const land = this.code(wrapCol(this.hall.col + dc), this.hall.row + dr);
        return land >= 1 && land <= 3;
      };
      got = pasturesOf(this.data.zones, this.layout, b, this.data.stores?.fields, this.data.stores?.ovens, parts, open);
      this.grounds.set(b.anchor, got);
    }
    return got;
  }
  private readonly grounds = new Map<number, readonly Pasture[]>();
  private pasturesVersion = -1;
  private pasturesParts: PastureParts | undefined = undefined;
  /** The pasture of a key (see penKey), or null. */
  private pastureOn(key: number): Pasture | null {
    const b = this.building(farmOfPen(key));
    return (b && this.pastures(b).find((y) => y.key === key)) ?? null;
  }

  /** Sends someone to a farm's pasture to do `then` there: up to its gate, or the farm's door while it has none. */
  private toPasture(p: Person, pasture: Pasture, then: Then): boolean {
    if (!pasture.gate) {
      const b = this.building(pasture.farm)!;
      return this.go(p, this.doorCell(b), frontOf(b), then);
    }
    const at = gatePoint(pasture, 0.3);
    return this.go(p, cellOfPoint(at[0], at[1]), at, then);
  }

  /** The way of someone at a pasture's gate (or the farm's door) to where they do `act`: to a feeder, or to one of its cells. */
  private ontoPasture(p: Person, b: Building, key: number, act: PenAct): Point[] {
    this.takeSpot(p, b.anchor);
    const pasture = this.pastureOn(key);
    if (!pasture) return [[p.x, p.y], doorwayOf(b)];
    const { cells, gate } = pasture;
    // In by the door they start from the cell inside nearest it.
    const door = doorwayOf(b);
    const near = (n: number) => (cells[n].k < 0 ? 100 : 0) + Math.hypot(cells[n].dc + 0.5 - door[0], cells[n].dr + 0.5 - door[1]);
    const from = gate ? gate.at : cells.reduce((best, _, n) => (near(n) < near(best) ? n : best), 0);
    const fits = cells.flatMap((c, n) => (c.feeder === (act === 'feed') ? [n] : []));
    // To the one the player picked, if one was.
    const picked = act === 'kill' && p.order?.kind === BUTCHER ? p.order : null;
    const wild = act === 'kill' && !picked;
    // One struck before is gone on with, where it was struck.
    const worst = wild ? worstOf(this.herds, key, this.nowSec * 1000) : null;
    const at = picked ?? (worst && !this.people.some((q) => q !== p && q.victim && isSame(q.victim, worst)) ? worst : null);
    const its = at ? cells.findIndex((c) => c.dc === Math.floor(at.x) && c.dr === Math.floor(at.y)) : -1;
    const to = its >= 0 ? its : act === 'lead' || !fits.length ? from : fits[Math.floor(this.rand() * fits.length)];
    const spot: Point = act === 'feed' && fits.length ? besideFeeder(pasture, to, from, (this.rand() - 0.5) * 0.5) : at && its >= 0 ? besideOne(cells[to], at) : jitter(middleOf(cells[to]), this.rand, 0.3);
    if (act === 'kill') {
      // It waits for them there.
      const [x, y] = at ? [at.x, at.y] : [spot[0] < cells[to].dc + 0.5 ? spot[0] + 0.42 : spot[0] - 0.42, spot[1]].map(storedSpot);
      p.victim = { pen: key, x, y, next: Infinity };
    }
    const way = wayAcross(pasture, from, to);
    const mids = way.slice(0, -1).map((n) => middleOf(cells[n]));
    if (gate) return [[p.x, p.y], gatePoint(pasture), ...mids, spot];
    return [[p.x, p.y], door, ...wayInside(b, this.ovens(b), door, mids[0] ?? spot), ...mids, spot];
  }

  /** What a pasture holds; null while its player picked no kind for it (or the server keeps none). */
  private penState({ key }: Pasture): Pen | null {
    const plan = this.data.herds?.plans.get(key);
    if (!plan) return null;
    const had = this.herds.pens.get(key);
    const pen = fitPen(had, plan);
    if (pen !== had) {
      this.herds.pens.set(key, pen);
      // The animals of another kind were let go.
      if (had) this.herds.wounds = this.herds.wounds.filter((w) => !isPenned(w) || w.pen !== key);
      this.herdsDirty = true;
    }
    return pen;
  }
  /** The same of the pasture of a key; null too where there is none. */
  private penOn(key: number): Pen | null {
    const pasture = this.pastureOn(key);
    return pasture && this.penState(pasture);
  }
  /** What each of a building's pastures holds, those with a kind picked for them. */
  private pensOf(b: Building): { key: number; pasture: Pasture; pen: Pen }[] {
    return this.pastures(b).flatMap((pasture) => {
      const pen = this.penState(pasture);
      return pen ? [{ key: pasture.key, pasture, pen }] : [];
    });
  }
  /** The animals a pasture has room for. */
  private penRoom(pasture: Pasture): number {
    return roomOn(pasture.cells.length, feedersOf(pasture));
  }

  /** How many of a pen's animals are out with carriers (`but` not counted). */
  private penOut(key: number, but?: Person): number {
    let n = 0;
    for (const p of this.people) if (p !== but && p.beast && p.pen === key) n++;
    return n;
  }

  /** The same as the owner's browser shows its carriers: those of the kind the pen keeps, the first pens of that kind first. */
  private outOf(key: number, pen: Pen, walkers: readonly Walker[]): number {
    let out = walkers.reduce((n, w) => n + (w.beast === pen.species ? 1 : 0), 0);
    for (const [other, theirs] of this.herds.pens) if (other < key && theirs.species === pen.species) out -= theirs.adults;
    return Math.max(0, Math.min(pen.adults, out));
  }

  /** The animals in the pens eat, grow and have young; what was in a pen that is gone went with it. */
  private growPens(): void {
    const h = this.clock - this.pensAt;
    if (h < PENS_EVERY) return;
    this.pensAt = this.clock;
    if (!this.herdsOn || !this.data.zones || this.data.ready === false) return;
    for (const key of this.herds.pens.keys()) {
      // (Those of a farm asleep on lost land are not gone for good.)
      if (this.pastureOn(key) || this.data.border?.asleep?.[farmOfPen(key)]) continue;
      this.herds.pens.delete(key);
      this.herdsDirty = true;
    }
    if (this.herds.orders.length) this.sweepOrders();
    mendWounds(this.herds, this.nowSec * 1000);
    for (const b of this.layout.buildings) {
      for (const { key, pasture, pen } of this.pensOf(b)) {
        const fed = pen.feed > 0;
        const { born, grown } = evolve(pen, h / 3600, this.penRoom(pasture), this.isForeign(key, pen.species));
        if (born || grown || (fed && pen.feed <= 0)) this.herdsDirty = true;
      }
    }
  }

  /** The wild herds within the hall's reach, those that may be there. */
  private herdsNear(): { herd: Herd; g: number }[] {
    if (this.wildVersion !== this.landVersion) {
      this.wildVersion = this.landVersion;
      const { col, row } = this.hall;
      const r = WAY_R;
      this.wildHerds = herdsIn(col - r, row - r, col + r, row + r, (c, w) => this.code(wrapCol(c), w))
        .map((herd) => ({ herd, g: reachOf(this.hall, wrapCol(herd.col), herd.row) }))
        .filter(({ g }) => g >= 0);
    }
    return this.wildHerds;
  }

  /** Whether a herd is not to be had: driven off by what stands on its cell, or on another country's land. */
  private herdGone(herd: Herd, g: number): boolean {
    const w = reachWay(g);
    return drivenOff(herd, this.hall, this.data.zones) || (this.outside(g) && this.outForeign[w] === 1) || (!this.outside(g) && !this.mine(g));
  }

  /** How many wild animals of a kind are left within reach (for the pen's window). */
  wildLeftOf(species: number): number {
    const now = this.nowSec * 1000;
    const ok = this.workable();
    let n = 0;
    for (const { herd, g } of this.herdsNear()) if (herd.species === species && ok[g] && !this.herdGone(herd, g)) n += leftOf(herd, this.herds.caught, now);
    return n;
  }

  /** What single animals of a pasture lack because of blows, and by which place each is known. */
  private woundsOn(key: number): { x: number; y: number; hurt: number }[] {
    const now = this.nowSec * 1000;
    return this.herds.wounds.flatMap((w) => (isPenned(w) && w.pen === key ? [{ x: w.x, y: w.y, hurt: woundNow(w, now) }] : []));
  }
  /** The single animals struck, for the map. */
  get animalWounds(): readonly Struck[] {
    return this.herds.wounds;
  }

  /** Which kinds were caught lately, for the map: the wild ones shown are that many fewer. */
  get caughtLately(): readonly import('./animals').Caught[] {
    return this.herds.caught;
  }

  /** What a pen holds (by its key), for its farm's window. */
  penAt(key: number): (Pen & { out: number; foreign: boolean }) | null {
    const pen = this.penOn(key);
    return pen && { ...copyPen(pen), out: this.penOut(key), foreign: this.isForeign(key, pen.species) };
  }

  /** A herder off to catch one of the nearest herd of the kind their pen keeps; false when there is none to be had. */
  private catchFor(p: Person, key: number, species: number): boolean {
    const now = this.nowSec * 1000;
    const ok = this.workable();
    const going = new Map<number, number>();
    for (const q of this.people) {
      const cell = q === p || q.order ? -1 : q.doing.kind === 'catch' ? q.doing.cell : q.doing.kind === 'walk' && q.doing.then.kind === 'catch' ? q.doing.then.cell : -1;
      if (cell >= 0) going.set(cell, (going.get(cell) ?? 0) + 1);
    }
    let best = -1;
    let bestD = Infinity;
    // Those the player picked are left to whoever sees to that.
    for (const { herd, g } of this.herdsNear()) for (const o of this.herds.orders) if (isWildOrder(o) && o.sx === herd.sx && o.sy === herd.sy) going.set(g, (going.get(g) ?? 0) + 1);
    for (const { herd, g } of this.herdsNear()) {
      if (herd.species !== species || !ok[g] || this.skipping(g) || this.herdGone(herd, g) || leftOf(herd, this.herds.caught, now) <= (going.get(g) ?? 0)) continue;
      const [x, y] = reachMiddle(g);
      const d = Math.hypot(x - p.x, y - p.y);
      if (d < bestD) {
        bestD = d;
        best = g;
      }
    }
    if (best < 0) return false;
    p.pen = key;
    if (this.goTo(p, best, { kind: 'catch', cell: best })) return true;
    this.skipCells.set(best, this.clock + SKIP_SECONDS);
    return false;
  }

  /** The herder has hold of the k-th of the herd on cell `g` of the reach, if it is there still: they lead it home, or bring its meat if it was to be killed. */
  private caughtOne(p: Person, { g, k }: Chase): void {
    const now = this.nowSec * 1000;
    const at = this.herdsNear().find((it) => it.g === g);
    const left = at ? leftOf(at.herd, this.herds.caught, now) : 0;
    const { order } = p;
    // Called off meanwhile: they let it go.
    if (!at || k >= left || (order && !this.herds.orders.includes(order))) return;
    const { herd } = at;
    if (order?.kind !== HUNT && this.building(farmOfPen(p.pen))?.kind !== 'farm') return;
    p.leadHurt = hurtOf(this.herds, { sx: herd.sx, sy: herd.sy, k }, now);
    takeWild(this.herds, herd, k, now);
    for (const q of this.people) if (q !== p && q.chase?.g === g) q.chase.k = renumbered(q.chase.k, k, left);
    this.herdsDirty = true;
    p.order = null;
    p.aim = '';
    if (order?.kind === HUNT) {
      // The whole of it at once, over their shoulder.
      p.load = MEAT;
      p.more = SPECIES[herd.species].kill - 1;
      return;
    }
    // It ate what they held out to it.
    if (order) p.load = 0;
    p.lead = herd.species;
  }

  /** The herder has come to a herd on cell `g` of the reach: they are after the one the player picked, or the last of those nobody is after. */
  private sightPrey(p: Person, g: number): void {
    const now = this.nowSec;
    const it = this.herdsNear().find((x) => x.g === g);
    if (!it) return;
    const { herd } = it;
    const { order } = p;
    const left = leftOf(herd, this.herds.caught, now * 1000);
    const taken = (n: number) => this.people.some((q) => q !== p && q.chase?.g === g && q.chase.k === n) || this.herds.orders.some((o) => isAbout(o, { sx: herd.sx, sy: herd.sy, k: n }));
    let k = left - 1;
    if (order) k = isWildOrder(order) && this.herds.orders.includes(order) && order.k < left ? order.k : -1;
    else while (k >= 0 && taken(k)) k--;
    if (k < 0) return;
    const lured = order?.kind === LURE;
    const [hc, hr] = reachMiddle(g).map(Math.floor);
    const home = landOf(this.code(wrapCol(herd.col), herd.row));
    const stands = standingIn(this.data.zones);
    const yard = yardOf(herd, (dc, dr) => stands(hc + dc, hr + dr), (dc, dr) => landOf(this.code(wrapCol(herd.col + dc), herd.row + dr)) === home);
    const at = roam(herd, k, now, this.herdReach(herd), (s) => restAt(hourAt(herd.col, s)), yard);
    const [x, y] = reachMiddle(g);
    p.chase = { x: x + at.x, y: y + at.y, turn: at.turn, species: herd.species, sx: herd.sx, sy: herd.sy, k, g, lured, wind: SPECIES[herd.species].wind, angry: !lured && herd.species === MUSKOX && this.rand() < TURNS_ON, since: this.clock, held: 0 };
    const hurt = hurtOf(this.herds, { sx: herd.sx, sy: herd.sy, k }, now * 1000);
    if (hurt > 0) p.chase.health = HEALTH - hurt;
  }

  /** How far a herd goes from its cell: hardly at all where the land round it is another or water (as the map shows it, see Renderer.beasts). */
  private herdReach(herd: Herd): number {
    return herdRange(herd, (c, r) => this.code(wrapCol(c), r));
  }

  /** Whether somebody running can be at a place: open ground, not in a building. */
  private runs(x: number, y: number): boolean {
    const w = this.wayOfPoint(x, y);
    return w >= 0 && this.walkCost[w] > 0 && !underHall(Math.floor(x), Math.floor(y)) && !this.builtAt(cellOfPoint(x, y));
  }

  /** Whether a place is on a fenced pasture. */
  private fenced(x: number, y: number): boolean {
    const zone = this.data.zones?.[cellOfPoint(x, y)];
    return zone === PASTURE || zone === FEEDER;
  }

  /** One who runs `step` cells towards `turn` (radians), or as near to that as the ground lets them; the way they went, or null when they are stuck. An animal does not get over a pasture's fence (`beast`). */
  private flee(at: { x: number; y: number }, turn: number, step: number, beast = false): number | null {
    const out = beast && !this.fenced(at.x, at.y);
    for (const off of [0, 0.5, -0.5, 1.1, -1.1, 1.8, -1.8, 2.6, -2.6]) {
      const [x, y] = [at.x + Math.cos(turn + off) * step, at.y + Math.sin(turn + off) * step];
      if (!this.runs(x, y) || (out && this.fenced(x, y))) continue;
      at.x = x;
      at.y = y;
      return turn + off;
    }
    return null;
  }

  /**
   * A herder after a wild animal: it runs from them as they come near, till
   * it is out of breath, and they run after it; once they have hold of it
   * they lead it home. A muskox may turn on them first, and hurt them.
   */
  private runDown(p: Person, g: number, h: number): void {
    const c = p.chase;
    if (!c) {
      this.think(p);
      return;
    }
    if (c.held) {
      p.speed = 0;
      if (this.clock < c.held) return;
      if (p.order?.kind === HUNT && this.herds.orders.includes(p.order)) {
        c.health = strikeAt(this.herds, { sx: c.sx, sy: c.sy, k: c.k }, this.nowSec * 1000);
        this.herdsDirty = true;
        if (c.health > 0) {
          c.held += HANDS.every;
          return;
        }
      }
      this.caughtOne(p, c);
      this.think(p);
      return;
    }
    const [dx, dy] = [c.x - p.x, c.y - p.y];
    const far = Math.hypot(dx, dy);
    if (far > 1e-6) [p.dx, p.dy] = [dx / far, dy / far];
    if (p.order && !this.herds.orders.includes(p.order)) {
      this.think(p);
      return;
    }
    if (c.lured) {
      // They stop near it and hold the food out, and it comes to them.
      if (far <= CATCH_AT || this.clock - c.since > CHASE_MOST) {
        c.held = this.clock + CATCH_WILD;
        return;
      }
      if (far < SCARED_AT) {
        const turn = this.flee(c, Math.atan2(-dy, -dx), Math.min(far, LURED_PACE * h), true);
        if (turn !== null) c.turn = turn;
      }
      p.speed = 0;
      if (far > LURE_AT) {
        const step = Math.min(far - LURE_AT, PACE * h);
        if (this.flee(p, Math.atan2(dy, dx), step) !== null) p.walked += step;
        p.speed = PACE;
      }
      return;
    }
    if (c.angry && far < SCARED_AT * 1.4) {
      // Head down, straight at them.
      const turn = this.flee(c, Math.atan2(-dy, -dx), Math.min(far, CHARGE * h), true);
      if (turn !== null) c.turn = turn;
      p.speed = 0;
      if (Math.hypot(c.x - p.x, c.y - p.y) > CATCH_AT && this.clock - c.since < CHASE_MOST) return;
      c.angry = false;
      this.hurt(p);
      // Knocked back.
      this.flee(p, c.turn, 0.5);
      return;
    }
    if (far <= (p.order?.kind === HUNT ? STRIKE_FROM : CATCH_AT) || this.clock - c.since > CHASE_MOST) {
      c.held = p.order?.kind === HUNT ? this.nextBlow() : this.clock + CATCH_WILD;
      return;
    }
    const s = SPECIES[c.species];
    if (far < SCARED_AT) {
      c.wind -= h;
      // Away from them, but not far from where its herd is.
      const [hx, hy] = reachMiddle(g);
      const home = Math.hypot(c.x - hx, c.y - hy);
      const pull = Math.max(0, (home - 4) / 3);
      const away = Math.atan2(dy / (far || 1) + ((hy - c.y) / (home || 1)) * pull, dx / (far || 1) + ((hx - c.x) / (home || 1)) * pull);
      const turn = this.flee(c, away + Math.sin(this.clock * 1.7 + p.id) * 0.4, s.flee * (c.wind > 0 ? 1 : WORN) * h, true);
      if (turn !== null) c.turn = turn;
    }
    const step = Math.min(far, CHASE_PACE * h);
    if (this.flee(p, Math.atan2(dy, dx), step) !== null) p.walked += step;
    p.speed = CHASE_PACE;
  }

  /** A muskox struck someone: it takes hit points, and they heal of that as of any wound. The owner's browser stores it at once. */
  private hurt(p: Person): void {
    const f = this.folk;
    if (!f || !this.owner || !strike(f, p.id, this.nowSec, BUTT, p.home !== HALL)) return;
    this.hooks.onMeals?.(encodeMeals(f));
    this.folkDue = -Infinity;
  }

  /** When somebody who begins to strike does so first: all strike in time with the clock, so that it is seen just then (see lunge in the renderer). */
  private nextBlow(): number {
    return this.clock + HANDS.every - (this.nowSec % HANDS.every);
  }

  /** Whether somebody is still to slaughter one in a pen: the player wants that one killed, or there are more than are kept. */
  private isDue(p: Person, key: number, pen: Pen): boolean {
    if (p.order) return this.herds.orders.includes(p.order) && pen.adults > this.penOut(key);
    const plan = this.data.herds?.plans.get(key);
    return !!plan && isTooMany(pen, plan);
  }

  /** A herder at the one they slaughter: blow after blow till it is dead, then they cut it up. */
  private slaughterOn(p: Person, victim: NonNullable<Person['victim']>, d: Extract<Doing, { kind: 'inside' }>): void {
    if (this.clock < victim.next) return;
    const { pen: key } = victim;
    const pen = this.penOn(key);
    const over = (rest: number) => {
      p.victim = null;
      p.order = null;
      d.until = Math.min(d.until, this.clock + rest);
    };
    // Called off, or no more to be killed: it is let go, wounded.
    if (!pen || !this.isDue(p, key, pen)) return over(0);
    this.herdsDirty = true;
    victim.health = strikeAt(this.herds, victim, this.nowSec * 1000);
    victim.next += HANDS.every;
    if (victim.health > 0) return;
    slaughter(this.herds, victim);
    const { order } = p;
    this.herds.orders = this.herds.orders.filter((o) => o !== order);
    over(CARVE);
  }

  /** What a herder does once in a pen. */
  private actInPen(p: Person, key: number, act: PenAct): void {
    const pasture = this.pastureOn(key);
    const pen = pasture && this.penState(pasture);
    const farm = farmOfPen(key);
    if (act === 'lead') {
      if (pen?.species === p.lead && headOf(pen) < this.penRoom(pasture!)) {
        joinPen(pen);
        if (p.leadHurt > 0) this.herds.wounds.push({ pen: key, ...this.freePlace(key, pasture!), hurt: p.leadHurt, at: this.nowSec * 1000 });
      }
      p.leadHurt = 0;
      p.lead = 0;
      p.pen = -1;
    } else if (!pen) return;
    else if (act === 'feed') {
      if ((p.load !== WHEAT && p.load !== STRAW) || !feedersOf(pasture!)) return;
      layFeed(pen, p.load === WHEAT);
      p.load = 0;
    } else if (act === 'kill') {
      const due = p.order ? this.isDue(p, key, pen) : toKill(pen, this.data.herds!.plans.get(key)!);
      if (due && p.victim) p.victim.next = this.nextBlow();
      else {
        const { order } = p;
        p.victim = null;
        p.order = null;
        // All the grown ones are out with carriers: nothing to be had of it.
        this.herds.orders = this.herds.orders.filter((o) => o !== order);
      }
    } else if (act === 'meat') {
      if (pen.meat <= 0 || p.load || this.planned(farm, MEAT) <= 0) return;
      pen.meat--;
      this.countMade(farm, MEAT);
      p.load = MEAT;
    }
    this.herdsDirty = true;
  }

  /** A place on a pasture where none of its wounded was struck, to know another by. */
  private freePlace(key: number, pasture: Pasture): { x: number; y: number } {
    const cell = pasture.cells.find((c) => !c.feeder) ?? pasture.cells[0];
    const place = { pen: key, x: cell.dc + 0.25, y: cell.dr + 0.5 };
    while (this.herds.wounds.some((w) => isSame(w, place))) place.x += 1 / 32;
    return { x: place.x, y: place.y };
  }

  /** A herder carrying straw or a sheaf takes it to a feeder of a pasture of their farm, where what is left (with what is being brought) lasts the least; false where no animals are to be fed (they put it down then). */
  private feedWith(p: Person): boolean {
    const b = p.farm >= 0 ? this.building(p.farm) : null;
    const hours = ({ key, pen }: { key: number; pen: Pen }) => (pen.feed + this.people.filter((q) => q !== p && this.isAt(q, key, 'feed')).length) / eats(pen, this.isForeign(key, pen.species));
    const left = b ? this.eatersOf(b).map((it) => ({ pasture: it.pasture, hours: hours(it) })).sort((x, y) => x.hours - y.hours) : [];
    return left.some(({ pasture }) => this.toPasture(p, pasture, { kind: 'enter', building: pasture.farm, stay: 2, act: 'feed', pen: pasture.key }));
  }
  /** The pastures of a farm with animals and a feeder for them. */
  private eatersOf(b: Building) {
    return this.pensOf(b).filter(({ pasture, pen }) => headOf(pen) && feedersOf(pasture));
  }
  /** Whether somebody is on their way to do something on a pasture. */
  private isAt(q: Person, key: number, act: PenAct): boolean {
    if (act === 'kill' && q.victim?.pen === key) return true;
    return q.doing.kind === 'walk' && 'act' in q.doing.then && q.doing.then.act === act && q.doing.then.pen === key;
  }

  /**
   * What a farm's pastures ask of its workers: the meat waiting there is
   * carried out first, then their feeders are filled from wherever the nearest
   * straw lies (or sheaves, while there is none), one more animal than are
   * kept is slaughtered, and wild ones are caught while there is no pair.
   * False when there is nothing to do.
   */
  private penWork(p: Person, b: Building): boolean {
    const pens = this.pensOf(b);
    if (!pens.length) return false;
    const enter = (pasture: Pasture, act: PenAct, stay: number) => this.toPasture(p, pasture, { kind: 'enter', building: b.anchor, stay, act, pen: pasture.key });
    const others = this.people.filter((q) => q !== p && q.farm === b.anchor && q.job === WORKERS);
    const at = (key: number, act: PenAct) => others.filter((q) => this.isAt(q, key, act)).length;
    const carried = pens.reduce((n, { key }) => n + at(key, 'meat'), 0);
    for (const { key, pasture, pen } of pens) {
      if (pen.meat <= at(key, 'meat') || this.planned(b.anchor, MEAT) <= carried) continue;
      const yard = this.stock.yardOf(b, MEAT, this.blockFn, (i) => !this.skipping(i));
      if (yard < 0) break;
      this.holdFor(p, yard, MEAT);
      if (enter(pasture, 'meat', 1)) return true;
      this.unholdFor(p);
    }
    if (this.feedWork(p, b)) return true;
    return pens.some(({ key, pasture, pen }) => {
      const plan = this.data.herds!.plans.get(key)!;
      if (toKill(pen, plan) && !at(key, 'kill') && !this.herds.orders.some((o) => o.kind === BUTCHER && o.pen === key) && this.planned(b.anchor, MEAT) > 0 && enter(pasture, 'kill', CARVE)) return true;
      // Nobody hurt goes for a muskox.
      if (pen.species === MUSKOX && healthAt(p.fed, p.wound, this.nowSec) < CAREFUL) return false;
      const lured = this.herds.orders.filter((o) => o.kind === LURE && o.pen === key).length;
      const led = lured + this.people.filter((q) => q !== p && !q.order && q.pen === key && !q.beast && (q.lead || q.doing.kind === 'catch' || (q.doing.kind === 'walk' && q.doing.then.kind === 'catch'))).length;
      return toCatch(pen, plan, this.penRoom(pasture), led) && this.catchFor(p, key, pen.species);
    });
  }

  /** Off to fetch straw (or a sheaf, while there is none) for the feeders of a farm's pastures; with `low`, only while hardly anything is left in some. False when there is no need, or nothing to fetch. */
  private feedWork(p: Person, b: Building, low = false): boolean {
    // What all of them are short of, less what is on its way.
    const short = this.eatersOf(b).reduce((n, { key, pasture, pen }) => {
      const foreign = this.isForeign(key, pen.species);
      const goal = feedGoal(pen, foreign, feedersOf(pasture));
      return n + Math.max(0, Math.ceil((low ? Math.min(goal, lowFeed(pen, foreign)) : goal) - pen.feed));
    }, 0);
    if (short <= this.feedComing(b, p)) return false;
    for (const kind of [STRAW, WHEAT]) {
      const from = this.stock.freeNear(p.x, p.y, kind, (i) => this.skipping(i));
      if (from < 0 || !this.claimFor(p, from, kind)) continue;
      p.aim = 'feed';
      if (this.goNextTo(p, from, { kind: 'pickup', cell: from })) return true;
      p.aim = '';
      this.release(p);
      this.skipCells.set(from, this.clock + SKIP_SECONDS);
    }
    return false;
  }

  /** How many of a farm's workers (`but` not counted) bring something for its feeders now. */
  private feedComing(b: Building, but?: Person): number {
    return this.people.filter((q) => q !== but && q.farm === b.anchor && q.job === WORKERS && q.aim === 'feed').length;
  }

  /** Logs builders leave to the ovens, where somebody leads. */
  private get fuelKept(): number {
    return this.crew?.led.size ? (this.market?.fuelKept ?? 0) : 0;
  }

  /** Sheaves mills leave for the animals of farms that somebody leads: what their feeders are short of and there is no straw for. In a famine people come first. */
  private fodderKept(): number {
    if (!this.crew?.led.size || (this.market?.fed ?? 0) < FAMINE) return 0;
    let n = 0;
    for (const b of this.layout.buildings) {
      if (b.kind !== 'farm' || b.planned || !this.crew.led.has(b.anchor) || !this.people.some((q) => q.farm === b.anchor && q.job === WORKERS)) continue;
      const short = this.pensOf(b).reduce((sum, { key, pasture, pen }) => sum + feedShort(pen, this.isForeign(key, pen.species), feedersOf(pasture)), 0);
      n += Math.max(0, short - this.feedComing(b));
    }
    return n ? Math.max(0, n - this.stock.freeCount(STRAW)) : 0;
  }

  /**
   * What the player wants done with single animals (see animals.ts, orders)
   * comes before a worker's other work: a wild one killed for its meat, one
   * lured onto a pasture with straw or a sheaf, one of a pasture's
   * slaughtered. Workers without a working building and farms' see to it,
   * those of other buildings only while there are none of these. False when
   * there is nothing of the kind for them.
   */
  private orderWork(p: Person, post: Building | null): boolean {
    if (!this.herdsOn || !this.herds.orders.length) return false;
    const herder = (q: Person) => q.job === WORKERS && (q.farm < 0 || this.building(q.farm)?.kind === 'farm');
    if (post && post.kind !== 'farm' && this.people.some(herder)) return false;
    const seen = new Set(this.people.flatMap((q) => (q !== p && q.order ? [q.order] : [])));
    const ok = this.workable();
    for (const order of this.herds.orders) {
      if (seen.has(order)) continue;
      if (order.kind === BUTCHER) {
        const pasture = this.pastureOn(order.pen);
        if (!pasture || !this.penState(pasture) || this.skipping(SKIP_PEN + order.pen)) continue;
        p.order = order;
        if (this.toPasture(p, pasture, { kind: 'enter', building: pasture.farm, stay: CARVE, act: 'kill', pen: order.pen })) return true;
        this.skipCells.set(SKIP_PEN + order.pen, this.clock + SKIP_SECONDS);
      } else {
        const at = this.herdsNear().find(({ herd }) => herd.sx === order.sx && herd.sy === order.sy);
        if (!at || !ok[at.g] || this.skipping(at.g) || this.herdGone(at.herd, at.g)) continue;
        // Nobody hurt goes after a muskox (one that is lured hurts nobody).
        if (order.kind === HUNT && at.herd.species === MUSKOX && healthAt(p.fed, p.wound, this.nowSec) < CAREFUL) continue;
        p.order = order;
        if (order.kind === HUNT ? this.goTo(p, at.g, { kind: 'catch', cell: at.g }) : this.fetchLure(p)) return true;
        if (order.kind === HUNT) this.skipCells.set(at.g, this.clock + SKIP_SECONDS);
      }
      p.order = null;
    }
    return false;
  }

  /** Off to fetch what a wild one is lured with: straw, or a sheaf while there is none; false with neither to be had. */
  private fetchLure(p: Person): boolean {
    for (const kind of [STRAW, WHEAT]) {
      const from = this.stock.freeNear(p.x, p.y, kind, (i) => this.skipping(i));
      if (from < 0 || !this.claimFor(p, from, kind)) continue;
      p.aim = 'lure';
      if (this.goNextTo(p, from, { kind: 'pickup', cell: from })) return true;
      p.aim = '';
      this.release(p);
      this.skipCells.set(from, this.clock + SKIP_SECONDS);
    }
    return false;
  }

  /** With the food in hand, to the herd of the one the player wants lured; false when that is not to be any more (they put it down then). */
  private lureWith(p: Person): boolean {
    const { order } = p;
    if (order?.kind !== LURE || !this.herds.orders.includes(order)) return false;
    const at = this.herdsNear().find(({ herd }) => herd.sx === order.sx && herd.sy === order.sy);
    if (!at || !this.workable()[at.g] || this.herdGone(at.herd, at.g) || !this.lureRoom(order.pen, at.herd.species, order)) return false;
    p.pen = order.pen;
    if (this.goTo(p, at.g, { kind: 'catch', cell: at.g })) return true;
    this.skipCells.set(at.g, this.clock + SKIP_SECONDS);
    return false;
  }

  /** Whether a pasture keeps animals of a kind (or none yet) and has room for one more, with those on their way there (`but`: not counting that order). */
  private lureRoom(key: number, species: number, but?: AnimalOrder): boolean {
    const pasture = this.pastureOn(key);
    if (!pasture) return false;
    const pen = this.penState(pasture);
    if (pen && pen.species !== species) return false;
    return this.penHead(key, but) < this.penRoom(pasture);
  }
  /** How many a pasture holds, with those being led and lured there. */
  private penHead(key: number, but?: AnimalOrder): number {
    const pen = this.herds.pens.get(key);
    return (pen ? headOf(pen) : 0) + this.people.filter((q) => q.lead && q.pen === key).length + this.herds.orders.filter((o) => o !== but && o.kind === LURE && o.pen === key).length;
  }

  /** The player's orders about animals, for the map. */
  get animalOrders(): readonly AnimalOrder[] {
    return this.herds.orders;
  }

  /** Why nothing can be done with a herd of the wild (by its square): it lives too far from here, on another country's land, or has moved off; null when it can. */
  herdTrouble(sx: number, sy: number): 'far' | 'foreign' | 'gone' | null {
    const at = this.herdsNear().find(({ herd }) => herd.sx === sx && herd.sy === sy);
    if (!at) return 'far';
    if (this.herdGone(at.herd, at.g)) return (this.outside(at.g) && this.outForeign[reachWay(at.g)] === 1) || (!this.outside(at.g) && !this.mine(at.g)) ? 'foreign' : 'gone';
    return this.workable()[at.g] ? null : 'far';
  }

  /** How a pasture stands for luring one more of a kind there: what it keeps, how many (with those on their way) and the room it has; null where none stands. */
  lurePlace(key: number): { species: number; head: number; room: number } | null {
    const pasture = this.pastureOn(key);
    return pasture && { species: this.penState(pasture)?.species ?? 0, head: this.penHead(key), room: this.penRoom(pasture) };
  }

  /** The player picked an animal and what is to be done with it (in place of what was to be done with it before). */
  orderAnimal(order: AnimalOrder): void {
    this.callOff(order);
    this.herds.orders.push({ ...order });
    this.herdsDirty = true;
    this.herdsReported = -Infinity;
  }
  /** Nothing is to be done with an animal after all; whoever was at it turns back. */
  callOff(order: AnimalOrder): void {
    const same = (o: AnimalOrder) => (isWildOrder(order) ? isAbout(o, order) : o.kind === BUTCHER && o.pen === order.pen && o.x === order.x && o.y === order.y);
    const kept = this.herds.orders.filter((o) => !same(o));
    if (kept.length === this.herds.orders.length) return;
    this.herds.orders = kept;
    this.herdsDirty = true;
    this.herdsReported = -Infinity;
  }
  /** Orders nobody can see to any more go: too old, the herd smaller by then, the pasture gone or empty. */
  private sweepOrders(): void {
    const now = this.nowSec * 1000;
    const kept = this.herds.orders.filter((o) => {
      if (now - o.at >= ORDER_LASTS) return false;
      if (o.kind === BUTCHER) return (this.herds.pens.get(o.pen)?.adults ?? 0) > 0;
      const at = this.herdsNear().find(({ herd }) => herd.sx === o.sx && herd.sy === o.sy);
      return !!at && !this.herdGone(at.herd, at.g) && o.k < leftOf(at.herd, this.herds.caught, now) && (o.kind === HUNT || !!this.pastureOn(o.pen));
    });
    if (kept.length === this.herds.orders.length) return;
    this.herds.orders = kept;
    this.herdsDirty = true;
  }
  /**
   * A farm's worker off to fetch a sheaf for its thresher: it makes a sack
   * of grain and a bundle of straw of it. False with no thresher free, no
   * sheaves, or as much grain or straw lying about already as is of use.
   */
  private threshWork(p: Person, farm: Building): boolean {
    const threshers = bakingOvens(this.ovens(farm)).length;
    if (!threshers || this.stock.freeCount(GRAIN) >= THRESHED_MOST || this.stock.freeCount(STRAW) >= THRESHED_MOST) return false;
    const busy = this.people.filter((q) => q !== p && q.farm === farm.anchor && q.job === WORKERS && (q.oven >= 0 || q.aim === 'thresh')).length;
    if (busy >= threshers * BAKERS_AN_OVEN || !this.openPlans(p, farm)(GRAIN)) return false;
    const yard = this.stock.yardOf(farm, GRAIN, this.blockFn, (i) => !this.skipping(i));
    const from = yard < 0 ? -1 : this.stock.freeNear(p.x, p.y, WHEAT, (i) => this.skipping(i));
    if (from < 0 || !this.claimFor(p, from, WHEAT)) return false;
    this.holdFor(p, yard, GRAIN);
    p.aim = 'thresh';
    if (this.goNextTo(p, from, { kind: 'pickup', cell: from })) return true;
    p.aim = '';
    this.release(p);
    this.skipCells.set(from, this.clock + SKIP_SECONDS);
    return false;
  }

  /** The nearest pasture with an animal free to go with a carrier (of one kind, or any); null when there is none. */
  private penWith(p: Person, species = 0): Pasture | null {
    if (!this.herdsOn) return null;
    let best: Pasture | null = null;
    let bestD = Infinity;
    for (const b of this.layout.buildings) {
      if (b.kind !== 'farm' || isDoomed(b, this.doomedFn)) continue;
      for (const { key, pasture, pen } of this.pensOf(b)) {
        if (!SPECIES[pen.species].carry || (species && pen.species !== species) || this.skipping(SKIP_PEN + key)) continue;
        const going = this.people.filter((q) => q !== p && q.doing.kind === 'walk' && (q.doing.saddle?.pen === key || (q.doing.then.kind === 'mount' && q.doing.then.pen === key))).length;
        if (helpersOf(pen) <= this.penOut(key) + going) continue;
        const [x, y] = pasture.gate ? gatePoint(pasture) : frontOf(b);
        const d = Math.hypot(x - p.x, y - p.y) - SPECIES[pen.species].carry;
        if (d < bestD) {
          bestD = d;
          best = pasture;
        }
      }
    }
    return best;
  }

  /** A carrier on foot off to a pen for an animal to go with them; false when there is none. */
  private fetchBeast(p: Person, species = 0): boolean {
    const best = this.penWith(p, species);
    if (!best) return false;
    if (this.toPasture(p, best, { kind: 'mount', pen: best.key })) return true;
    this.skipCells.set(SKIP_PEN + best.key, this.clock + SKIP_SECONDS);
    return false;
  }

  /** Whether a carrier keeps the animal with them: its pen stands and still has that many fit to go out. */
  private keepsBeast(p: Person): boolean {
    const b = this.building(farmOfPen(p.pen));
    const pen = this.penOn(p.pen);
    return !!b && pen?.species === p.beast && helpersOf(pen) >= this.penOut(p.pen) && !isDoomed(b, this.doomedFn);
  }

  /** A carrier takes their animal back to its pen; false when it has none any more or there is no way (it is off on its own then). */
  private stable(p: Person): boolean {
    const pasture = this.pastureOn(p.pen);
    if (pasture && this.toPasture(p, pasture, { kind: 'stable' })) return true;
    p.beast = 0;
    p.pen = -1;
    return false;
  }

  /** How many things of the kind a carrier has go into the warehouses it may go to (as many as an animal carries at most are counted). */
  private storeRoom(p: Person): number {
    const need = this.stock.needOf(p.src);
    let n = 0;
    for (let i = 0; i < ZONE_CELLS && n < 12; i++) {
      if (this.stock.ground[i] !== STORE_GROUND || !this.stock.admits(i, need)) continue;
      n += this.stock.room(i, p.load, this.blockFn(i));
    }
    // The place held for the first is theirs.
    return n + (p.to >= 0 ? 1 : 0);
  }

  /** A carrier whose animal has room yet goes on to more of the same lying near, for the same warehouse; false when there is none (they bring it home then). */
  private haulMore(p: Person): boolean {
    if (p.more + 1 >= carryOf(p.beast) || this.asleep(p) || p.src < 0) return false;
    if (this.storeRoom(p) < p.more + 2) return false;
    const need = this.stock.needOf(p.src);
    const from = this.stock.freeNear(p.x, p.y, p.load, (i) => {
      const [x, y] = middle(i);
      return this.stock.ground[i] === STORE_GROUND || this.stock.needOf(i) !== need || Math.hypot(x - p.x, y - p.y) > MORE_WITHIN || this.skipping(i);
    });
    if (from < 0 || !this.claimFor(p, from, p.load)) return false;
    if (this.goNextTo(p, from, { kind: 'pickup', cell: from })) return true;
    this.unclaimFor(p);
    this.skipCells.set(from, this.clock + SKIP_SECONDS);
    return false;
  }

  /** The cell of standing trees nearest a sawmill that nobody else has taken (of those `ok` lets through), or -1. */
  private pickTree(p: Person, mill: Building, ok: (i: number) => boolean = () => true): number {
    const cx = mill.dc + mill.w / 2;
    const cy = mill.dr + mill.h / 2;
    let best = -1;
    let bestD = Infinity;
    for (const i of sawReach(this.data.zones, mill, this.data.stores?.fields)) {
      if (!this.fellable(i) || !ok(i)) continue;
      const by = this.chops.get(i);
      if (by !== undefined && by !== p.id) continue;
      if (this.skipping(i)) continue;
      const [x, y] = middle(i);
      // Nearest the sawmill, and a little nearer the worker.
      const d = Math.hypot(x - cx, y - cy) + 0.3 * Math.hypot(x - p.x, y - p.y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  /** Boulders on a cell its builders are to mine before they build there. */
  private rocksInWay(i: number): number {
    return this.canMine ? this.rocksAt(i) : 0;
  }

  /** A tree on a site's ground that nobody else is felling, nearest the person; -1 when there is none. */
  private treeOn(site: Site, p: Person): number {
    let best = -1;
    let bestD = Infinity;
    for (const i of site.cells) {
      if (!this.fellable(i) || this.skipping(i)) continue;
      const by = this.chops.get(i);
      if (by !== undefined && by !== p.id) continue;
      const [x, y] = middle(i);
      const d = (x - p.x) ** 2 + (y - p.y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  /** A cell of a site's ground with something on it that nobody has come for yet; -1 when there is none (or what lies there stays). */
  private thingOn(site: Site): number {
    if (site.keepThings) return -1;
    // Not what was brought to build with.
    for (const i of site.cells) if (this.stock.extraKind(i) && !this.skipping(i)) return i;
    return -1;
  }

  /** Whether there are trees still standing, boulders or things still lying on a site's ground (others may be at them). */
  private uncleared(site: Site): boolean {
    for (const i of site.cells) if ((this.fellable(i) || this.sproutAt(i) || this.rocksInWay(i) > 0 || (!site.keepThings && this.stock.extra(i) > 0)) && !this.skipping(i)) return true;
    return false;
  }

  /**
   * Sets off to work on a site just taken: first its ground is cleared (its
   * trees felled and boulders mined, and their logs, stones and whatever else lies there put down
   * nearby), then it is built, tilled or sown. False (and the site left for
   * a while) when there is nothing to do there or it cannot be reached.
   */
  private goWork(p: Person, site: Site): boolean {
    const tree = this.treeOn(site, p);
    if (tree >= 0) {
      this.chops.set(tree, p.id);
      if (this.go(p, tree, jitter(middle(tree), this.rand, 0.3), { kind: 'chop', cell: tree })) return true;
      this.chops.delete(tree);
      this.skipCells.set(tree, this.clock + SKIP_SECONDS);
      return this.leaveSite(p, site);
    }
    for (const i of site.cells) {
      const sprout = this.sproutAt(i);
      if (this.skipping(i) || (!sprout && this.rocksInWay(i) <= 0)) continue;
      const claims = sprout ? this.digs : this.mines;
      const by = claims.get(i);
      if (by !== undefined && by !== p.id) continue;
      claims.set(i, p.id);
      if (this.go(p, i, jitter(middle(i), this.rand, 0.3), { kind: sprout ? 'dig' : 'mine', cell: i })) return true;
      claims.delete(i);
      this.skipCells.set(i, this.clock + SKIP_SECONDS);
      return this.leaveSite(p, site);
    }
    const thing = this.thingOn(site);
    if (thing >= 0 && this.claimFor(p, thing, this.stock.extraKind(thing))) {
      if (this.goNextTo(p, thing, { kind: 'pickup', cell: thing })) return true;
      this.skipCells.set(thing, this.clock + SKIP_SECONDS);
      return this.leaveSite(p, site);
    }
    if (this.uncleared(site)) {
      // Others are still at it: a moment's wait.
      this.idle(p, 1 + this.rand());
      return true;
    }
    if (site.kind === 'clear') {
      // All clear: nothing more to do here.
      site.doneAt = this.lastMs;
      this.release(p);
      return false;
    }
    if (!this.stockedSite(site)) {
      // What it is built of first: a thing to each of its cells, from wherever the nearest lies.
      if (this.fetchFor(p, site)) return true;
      // Others are bringing the rest: a moment's wait. Nothing of it anywhere: it waits, and they go to other work.
      if (site.cells.some((i) => this.stock.want[i] && this.stock.incoming[i] > 0)) {
        this.idle(p, 1 + this.rand());
        return true;
      }
      return this.leaveSite(p, site);
    }
    if (site.shop !== undefined) {
      // An oven is worked on from in front of it, inside its bakery.
      const b = this.building(site.shop);
      return (!!b && this.goIn(p, b, site.anchor, { kind: 'build', site: keyOfSite(site) })) || this.leaveSite(p, site);
    }
    const k = Math.max(0, site.by.indexOf(p.id));
    // Fields and road are worked standing on them; a building from along its edges.
    const onIt = site.kind === 'field' || site.kind === 'sow' || site.kind === 'road' || site.kind === 'pasture' || (site.kind === 'unbuild' && site.w * site.h === 1 && (this.data.zones?.[site.anchor] === ROAD || isPasture(this.data.zones?.[site.anchor] ?? 0)));
    const at: Point = onIt ? jitter(middle(site.anchor), this.rand, 0.3) : workSpot(site, k);
    if (this.go(p, cellOfPoint(at[0], at[1]), at, { kind: 'build', site: keyOfSite(site) })) return true;
    return this.leaveSite(p, site);
  }

  /** Cannot get to a site: it is left for a while. */
  private leaveSite(p: Person, site: Site): false {
    this.release(p);
    site.skipUntil = this.clock + SKIP_SECONDS;
    return false;
  }

  /**
   * A builder off to fetch a thing a cell of their site still waits for:
   * the nearest of its kind lying anywhere (a warehouse or not, never on
   * another site), to carry over and put down there. False when there is
   * nothing to fetch.
   */
  private fetchFor(p: Person, site: Site): boolean {
    const tried = new Set<number>();
    for (const cell of site.cells) {
      const kind = this.stock.want[cell];
      if (!kind || tried.has(kind) || !this.stock.waiting(cell) || this.blockFn(cell) > 0 || this.skipping(cell)) continue;
      tried.add(kind);
      if ((kind === WOOD || isWood(kind)) && this.fuelKept && this.stock.freeCount(WOOD) <= this.fuelKept) continue;
      const from = this.stock.freeNear(p.x, p.y, kind, (i) => this.skipping(i));
      if (from < 0 || !this.claimFor(p, from, kind)) continue;
      // Held for what lies there (for WOOD a log of whichever wood is nearest).
      this.holdFor(p, cell, p.fetch);
      if (this.goNextTo(p, from, { kind: 'pickup', cell: from })) return true;
      this.unclaimFor(p);
      this.unholdFor(p);
      this.skipCells.set(from, this.clock + SKIP_SECONDS);
    }
    return false;
  }

  /** A cell of the site a builder works on that waits for what they carry, or -1. */
  private siteCellFor(p: Person): number {
    for (const site of this.sites.values()) {
      if (!site.need.length || !site.by.includes(p.id)) continue;
      for (const i of site.cells) if (accepts(this.stock.want[i], p.load) && this.stock.waiting(i) && !this.blockFn(i) && !this.skipping(i)) return i;
    }
    return -1;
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

  /** Someone with nothing to ride for brings the animal back; carriers keep theirs. */
  private dismount(p: Person): boolean {
    return p.beast > 0 && p.job !== TRANSPORT && this.stable(p);
  }

  /** Home for a while: their own home, or the town hall while they have none. */
  private rest(p: Person, seconds: number): void {
    if (this.dismount(p)) return;
    const home = p.home === HALL ? null : this.building(p.home);
    const ok = home ? this.go(p, this.doorCell(home), frontOf(home), { kind: 'enter', building: home.anchor, stay: seconds }) : this.enterHall(p, seconds);
    if (!ok) this.stroll(p, 4);
  }

  /** A walk to somewhere near and a look around. */
  private stroll(p: Person, reach: number): void {
    if (this.dismount(p)) return;
    const to = this.near(p, reach);
    if (to < 0 || !this.go(p, to, jitter(middle(to), this.rand), { kind: 'idle', stay: 1.5 + this.rand() * 3 })) this.idle(p, 1 + this.rand() * 2);
  }

  /**
   * An open cell within `reach` of a person (or, with `aroundHall`, within
   * that many cells of the town hall, or of the building `by`), or -1.
   */
  private near(p: Person, reach: number, aroundHall = 0, by?: Building): number {
    const [cx, cy] = by ? [by.dc + (by.w >> 1), by.dr + (by.h >> 1)] : aroundHall ? [0, 0] : [Math.floor(p.x), Math.floor(p.y)];
    const span = aroundHall || reach;
    for (let k = 0; k < 10; k++) {
      const dc = cx + Math.floor(this.rand() * (2 * span + 1)) - span;
      const dr = cy + Math.floor(this.rand() * (2 * span + 1)) - span;
      if (underHall(dc, dr)) continue;
      const i = cellIndex(dc, dr);
      // Open ground or road, not into a building, over the fields or onto things lying about.
      if (i >= 0 && this.ground.cost[i] && this.ground.cost[i] <= 6) return i;
    }
    return -1;
  }

  /**
   * Takes the nearest piece of work with room for one more: for a builder
   * (`farm` -1) a building site or ground to clear, for a farm's worker one
   * of that farm's fields to till or sow; null when there is none. Sites
   * others already work on come a little first, so homes get finished one by
   * one. Of the homes a bigger one always comes before a smaller one, except
   * that a builder finishes the home they are at once it is begun.
   */
  private claim(p: Person, farm: number, only?: SiteKind, ok: (site: Site) => boolean = () => true): Site | null {
    let best: Site | null = null;
    let bestD = Infinity;
    let home: Site | null = null;
    let homeSize = 0;
    let homeD = Infinity;
    for (const site of this.sites.values()) {
      if (site.farm !== farm || (only && site.kind !== only) || !ok(site)) continue;
      const mine = site.by.includes(p.id);
      if (!mine && site.by.length >= site.room) continue;
      if (site.doneAt && this.lastMs - site.doneAt < CONFIRM_MS) continue;
      if (site.skipUntil > this.clock) continue;
      // Ground to clear only while something is left on it for them to do.
      if (site.kind === 'clear' && !mine && this.treeOn(site, p) < 0 && this.thingOn(site) < 0) continue;
      const x = site.dc + site.w / 2;
      const y = site.dr + site.h / 2;
      let d = (x - p.x) ** 2 + (y - p.y) ** 2;
      // Planned road and what is to be pulled down a little before homes: the player waits for it.
      if (site.kind === 'road' || site.kind === 'clear' || site.kind === 'unbuild') d *= 0.7;
      if (site.by.length && !mine) d *= 0.6;
      if (site.kind === 'home') {
        const size = mine && (site.progress > 0 || this.brought(site)) ? Infinity : site.w * site.h;
        if (size > homeSize || (size === homeSize && d < homeD)) {
          home = site;
          homeSize = size;
          homeD = d;
        }
      }
      if (d < bestD) {
        bestD = d;
        best = site;
      }
    }
    if (best?.kind === 'home') best = home;
    if (best && !best.by.includes(p.id)) {
      this.release(p);
      best.by.push(p.id);
      best.doneAt = 0;
    }
    return best;
  }

  /** Sets a person walking to a cell of the hall's square (ending at `end`); false when there is no way. */
  private go(p: Person, goal: number, end: Point, then: Then): boolean {
    return this.goWay(p, wayOf(goal), end, then);
  }

  /** Sets a person walking to a cell of the bigger square round the hall (ending at `end`); false when there is no way. */
  private goWay(p: Person, goal: number, end: Point, then: Then): boolean {
    this.plans++;
    const path = this.way(p, goal, end);
    if (!path) return false;
    this.ride(p, this.walk(path, goal, end, then));
    return true;
  }

  /**
   * Sets off on a walk: on foot, or on an animal they have with them. Someone
   * with a long way to go out of doors goes by a pen for one first, when there
   * is one to spare and it is sooner that way (see RIDE_FROM). `cell`: the
   * cell they go up to (see goNextTo).
   */
  private ride(p: Person, walk: Walk, cell = -1): void {
    p.doing = walk;
    const called = walk.then.kind === 'idle' && this.calledTo(p) >= 0;
    if (p.beast || p.lead || p.order || p.job === TRANSPORT || p.job === STEWARD || !this.herdsOn || walk.tail[0] < RIDE_FROM || !(called || RIDDEN.has(walk.then.kind)) || !this.grown(p)) return;
    const post = p.job === WORKERS && p.farm >= 0 ? this.building(p.farm) : null;
    if (post && isWorkshop(post.kind)) return;
    const pasture = this.penWith(p);
    if (!pasture) return;
    const b = this.building(pasture.farm)!;
    const at = pasture.gate ? gatePoint(pasture, 0.3) : frontOf(b);
    const straight = Math.hypot(walk.end[0] - p.x, walk.end[1] - p.y);
    const round = walk.tail[0] / Math.max(1, straight);
    const species = this.penOn(pasture.key)!.species;
    const riding = Math.hypot(at[0] - p.x, at[1] - p.y) * 1.1 + SADDLING + (Math.hypot(walk.end[0] - at[0], walk.end[1] - at[1]) * round) / beastSpeed(species, this.landAt(p.x, p.y));
    if (riding > walk.tail[0]) return;
    const gate = wayOf(pasture.gate ? cellOfPoint(at[0], at[1]) : this.doorCell(b));
    const path = this.way(p, gate, at);
    this.plans++;
    if (path) p.doing = { ...this.walk(path, gate, at, walk.then), saddle: { pen: pasture.key, cell, goal: walk.goal, end: walk.end } };
  }

  /** At the pen of the animal they go on with: up on it, if one is still there for them, and off to what they were to do. */
  private mount(p: Person, then: Then, to: NonNullable<Walk['saddle']>): void {
    const pen = this.penOn(to.pen);
    p.speed = 0;
    if (pen && !p.beast && !p.lead && helpersOf(pen) > this.penOut(to.pen, p)) {
      p.beast = pen.species;
      p.pen = to.pen;
    }
    // With none left they go on foot: no other pen now.
    const on = p.beast > 0;
    if (!on) this.skipCells.set(SKIP_PEN + to.pen, this.clock + SKIP_SECONDS);
    if (to.cell >= 0 ? this.goNextTo(p, to.cell, then) : this.goWay(p, to.goal, to.end, then)) {
      if (on && p.doing.kind === 'walk') p.doing.wait = this.clock + SADDLE;
      return;
    }
    this.release(p);
    this.idle(p, 0.5);
  }

  /** Whether someone keeps the animal they ride while awake: carriers, builders, foresters and those who gather, and soldiers after thieves; the others bring it back once they have done what they rode for. */
  private ridesOn(p: Person): boolean {
    if (p.job === TRANSPORT || p.job === BUILDING) return true;
    if (p.job === ARMY) return this.calledTo(p) >= 0;
    return p.job === WORKERS && !this.herds.orders.length && (p.farm < 0 || this.building(p.farm)?.kind === 'sawmill');
  }

  /**
   * Sets a person walking up to the edge of a cell, on the side they come
   * from, to pick something up there or put it down; false when there is no
   * way.
   */
  private goNextTo(p: Person, cell: number, then: Then): boolean {
    this.plans++;
    const from = this.startCell(p);
    const to = wayOf(cell);
    if (from < 0 || to < 0) return false;
    const cells = from === to ? [to] : route(this.walkCost, from, to, this.space);
    if (!cells) return false;
    const [bx, by] = middle(cell);
    let end: Point;
    if (cells.length > 1) {
      const [ax, ay] = this.wayMid(cells[cells.length - 2]);
      end = [bx + (ax - bx) * 0.42, by + (ay - by) * 0.42];
      cells.pop();
    } else {
      const dx = p.x - bx;
      const dy = p.y - by;
      const d = Math.hypot(dx, dy) || 1;
      end = [bx + (dx / d) * 0.42, by + (dy / d) * 0.42];
    }
    this.ride(p, this.walk(this.pathOf(p, cells, end), cells[cells.length - 1], end, then), cell);
    return true;
  }

  private walk(path: Point[], goal: number, end: Point, then: Then): Walk {
    return { kind: 'walk', path, tail: tailOf(path), at: 1, version: this.version, goal, end, then };
  }

  /**
   * The way from where a person is to a cell of the bigger square round the
   * hall and on to `end`, with its corners rounded, or null. Buildings are
   * walked round, not through.
   */
  private way(p: Person, goal: number, end: Point): Point[] | null {
    const from = this.startCell(p);
    if (from < 0 || goal < 0) return null;
    const cells = from === goal ? [goal] : route(this.walkCost, from, goal, this.space);
    if (!cells) return null;
    return this.pathOf(p, cells, end);
  }

  /** A walk over `cells` (of the bigger square round the hall) from where a person is, on to `end`, smoothed. */
  private pathOf(p: Person, cells: number[], end: Point): Point[] {
    const goal = cells[cells.length - 1];
    const path = cells.length > 1 ? smooth(this.walkCost, cells, this.space) : [this.wayMid(goal)];
    path[0] = [p.x, p.y];
    // The middle of a building's cell may be inside it: they go straight to its door instead.
    if (this.builtAt(zoneOf(goal)) && path.length > 1) path.pop();
    const last = path[path.length - 1];
    if (path.length === 1 || Math.hypot(last[0] - end[0], last[1] - end[1]) > 1e-3) path.push(end);
    return curve(avoidBuildings(path, this.roomAt), 0.4);
  }

  /** The cell of the bigger square round the hall a person sets off from: the one they are on, or the nearest open one. */
  private startCell(p: Person): number {
    const here = this.wayOfPoint(p.x, p.y);
    if (here >= 0 && this.walkCost[here]) return here;
    let best = -1;
    let bestD = Infinity;
    const cx = Math.floor(p.x);
    const cy = Math.floor(p.y);
    // Two cells round them, or further when a pier they stood on far out is gone.
    for (const reach of [2, 5]) {
      if (best >= 0) break;
      for (let dr = -reach; dr <= reach; dr++) for (let dc = -reach; dc <= reach; dc++) {
        const i = this.wayOfPoint(cx + dc, cy + dr);
        if (i < 0 || !this.walkCost[i]) continue;
        const [x, y] = this.wayMid(i);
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

/** What the browser does with the work of the people in the countries it shows (only for the player's own). */
export interface SimHooks {
  /** A building site, field or road was finished. */
  complete: (hallKey: string, changes: CellChange[]) => void;
  /** Builders put one more storey on the home at `anchor` in a hall's country. */
  storey?: (hallKey: string, anchor: number, by: 1 | -1) => void;
  /** Builders built an oven on cell `k` of the bakery at `anchor` in a hall's country, or took it apart. */
  oven?: (hallKey: string, anchor: number, k: number, built: boolean, material: number) => void;
  /** The leaders of a hall's country want ovens or beds marked (see orders.ts). */
  order?: (hallKey: string, orders: readonly Order[]) => void;
  /** Water broke into a mine and people drowned, or it was pumped dry (see TownHooks.onMine). */
  mined?: (hallKey: string, anchor: number, state: string, drowned: number) => void;
  /** The ground round a cell of a hall's country is surveyed. */
  surveyed?: (hallKey: string, cell: number) => void;
  /** Other offices of the border are at work in a hall's country than before (see TownHooks.onSeats). */
  seats?: (hallKey: string, active: ReadonlySet<number>, at: number) => void;
  /** Trees growing on a cell of the map. */
  grown?: (col: number, row: number) => number;
  /** A tree was felled on a cell (which grows `grown`). */
  fell?: (hallKey: string, index: number, grown: number) => void;
  /** Boulders lying on a cell of the map before any were mined. */
  rocks?: (col: number, row: number) => number;
  /** A boulder was mined on a cell (where `rocks` lay). */
  mine?: (hallKey: string, index: number, rocks: number) => void;
  /** A sapling was dug under the wild trees on a cell of a hall's reach where `trees` stand. */
  dig?: (hallKey: string, index: number, trees: number) => void;
  /** What the foresters planted round a hall changed (its database string). */
  grove?: (hallKey: string, grove: string) => void;
  /** Children were born in a hall's country, or its founders came (who was born when, its database string, see folk.ts). */
  folk?: (hallKey: string, folk: string) => void;
  /** People ate in the player's country: until when everyone is full, in the database's form (see encodeMeals). */
  meals?: (hallKey: string, meals: string) => void;
  /** What the player's pens hold, or which wild animals were caught, changed (its database string, see animals.ts encodeHerds). */
  herds?: (hallKey: string, herds: string) => void;
  /** What the player's working buildings made changed (its database string, see plans.ts encodeTally). */
  made?: (hallKey: string, made: string) => void;
  /** Nobody is left in a hall's country: it fell when its last person died, at `at` (server seconds; see ruins.ts). */
  fallen?: (hallKey: string, at: number) => void;
  /** Things were moved about. */
  items?: (hallKey: string, items: Items) => void;
  /** What a country's leaders did was written down (see deeds.ts). */
  deeds?: (hallKey: string, changes: ReadonlyMap<number, string | null>) => void;
  /** The work is done up to now. */
  clock?: (hallKey: string) => void;
  /** Time away was caught up on. */
  caughtUp?: (hallKey: string, after: CaughtUp) => void;
  /** What the page kept of a country's people and work when it last closed. */
  saved?: (hallKey: string) => TownState | null;
  /** What was shown last of a country, by whichever browser ran it. */
  lastLive?: (hallKey: string) => LiveFrame | null;
  /** How the wheat grows on a hall's fields changed (its database string). */
  crops?: (hallKey: string, crops: string) => void;
  /** What is known of a hall's country now, as a town is given it every frame (and the land's version): taken up again while time away is lived through. */
  data?: (hallKey: string) => { data: TownData; land: number } | null;
  /** Time away (seconds) was lived through in the player's own country, with an optional summary report. */
  away?: (hallKey: string, seconds: number, report?: OfflineReport) => void;
  /** Runs long offline catch-ups asynchronously (e.g. in a Web Worker). */
  catchUpAsync?: (away: WorkerAway, seconds: number, onProgress: (share: number) => void) => Promise<CaughtUp>;
  /** Road past the border of a hall changed: one chunk of it (see ways.ts) in the database's form (null: none left there). */
  ways?: (hallKey: string, chunk: number, text: string | null) => void;
  /** Marks to gather round a hall changed: cells marked were done. */
  gather?: (hallKey: string, marks: GatherGrid) => void;
  /** Something was picked up in the ruins of a country that died out, by the people of a hall (see salvage.ts): what lies there now. */
  loot?: (hallKey: string, ruinKey: string, items: Items) => void;
  steal?: (hallKey: string) => number;
  /** A carrier of a hall's country paid for a deal or took goods of it: how much of either by now. */
  deal?: (hallKey: string, id: string, paid: number, taken: number) => void;
}

/** Every country's town, made the first time it is needed. */
export class Sim {
  private towns = new Map<string, Town>();
  private readonly hooks: SimHooks;

  constructor(
    private readonly code: (col: number, row: number) => number,
    hooks: SimHooks | SimHooks['complete'],
  ) {
    this.hooks = typeof hooks === 'function' ? { complete: hooks } : hooks;
  }

  town(hall: { key: string; col: number; row: number }, owner: boolean, nowMs = 0): Town {
    let town = this.towns.get(hall.key);
    if (!town || town.owner !== owner || town.hall.col !== hall.col || town.hall.row !== hall.row) {
      const hooks = this.hooks;
      const made: Town = new Town(
        hall,
        owner,
        this.code,
        (changes) => hooks.complete(hall.key, changes),
        {
          grown: hooks.grown ?? (() => 0),
          felled: (index, grown) => hooks.fell?.(hall.key, index, grown),
          rocks: hooks.rocks,
          mined: (index, rocks) => hooks.mine?.(hall.key, index, rocks),
          dug: (index, trees) => hooks.dig?.(hall.key, index, trees),
        },
        {
          onItems: (items) => hooks.items?.(hall.key, items),
          onClock: () => hooks.clock?.(hall.key),
          onCatchUp: (after) => hooks.caughtUp?.(hall.key, after),
          saved: () => hooks.saved?.(hall.key) ?? null,
          ...(hooks.lastLive ? { lastLive: () => hooks.lastLive!(hall.key) } : {}),
          onCrops: (crops) => hooks.crops?.(hall.key, crops),
          onGrove: (grove) => hooks.grove?.(hall.key, grove),
          ...(hooks.seats ? { onSeats: (active, at) => hooks.seats!(hall.key, active, at) } : {}),
          onFolk: (folk) => hooks.folk?.(hall.key, folk),
          onMeals: (meals) => hooks.meals?.(hall.key, meals),
          onHerds: (herds) => hooks.herds?.(hall.key, herds),
          onMade: (made) => hooks.made?.(hall.key, made),
          ...(hooks.deeds ? { onDeeds: (changes) => hooks.deeds!(hall.key, changes) } : {}),
          onFell: (at) => hooks.fallen?.(hall.key, at),
          refresh: () => {
            const now = hooks.data?.(hall.key);
            if (now) made.sync(now.data, now.land);
          },
          onAway: (seconds, report) => hooks.away?.(hall.key, seconds, report),
          catchUpAsync: hooks.catchUpAsync,
          onWays: (chunk, text) => hooks.ways?.(hall.key, chunk, text),
          onGather: (marks) => hooks.gather?.(hall.key, marks),
          onLoot: (ruinKey, items) => hooks.loot?.(hall.key, ruinKey, items),
          onSteal: () => hooks.steal?.(hall.key) ?? 0,
          onDeal: (id, paid, taken) => hooks.deal?.(hall.key, id, paid, taken),
          onStorey: (anchor, by) => hooks.storey?.(hall.key, anchor, by),
          onOven: (anchor, k, built, material) => hooks.oven?.(hall.key, anchor, k, built, material),
          onMine: (anchor, state, drowned) => hooks.mined?.(hall.key, anchor, state, drowned),
          onSurvey: (cell) => hooks.surveyed?.(hall.key, cell),
          onOrder: (orders) => hooks.order?.(hall.key, orders),
        },
      );
      // Another browser runs it now, or this one does: its people go on from where they are.
      if (town && nowMs && town.hall.col === hall.col && town.hall.row === hall.row) made.takeOver(town, nowMs);
      town = made;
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


/** Whether two maps of cells hold the same (doors along their walls, the buildings cells are marked for). */
function sameDoors<T>(a: ReadonlyMap<number, T> | null | undefined, b: ReadonlyMap<number, T> | null | undefined): boolean {
  if ((a?.size ?? 0) !== (b?.size ?? 0)) return false;
  for (const [k, v] of a ?? []) if (b?.get(k) !== v) return false;
  return true;
}

/** A kept state of the right form, with numbers in range (it comes from the browser's storage). */
function validState(s: TownState): boolean {
  const ok = (v: unknown, lo: number, hi: number) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
  if (!s || s.v !== 1 || !ok(s.at, 0, Number.MAX_SAFE_INTEGER) || !(s.founded === null || typeof s.founded === 'number')) return false;
  if (!Array.isArray(s.people) || !Array.isArray(s.sites) || typeof s.items !== 'string') return false;
  // People may be out on the road, anywhere on the map.
  for (const q of s.people) {
    if (!Array.isArray(q) || (q.length !== 9 && q.length !== 10 && q.length !== 14 && q.length !== 15 && q.length !== 17)) return false;
    if (q.length === 17 && !(ok(q[15], 0, WORN_OUT) && (q[16] === 0 || q[16] === 1))) return false;
    if (q.length >= 15 && !(Number.isInteger(q[14]) && ok(q[14], NOWHERE, ZONE_CELLS - 1))) return false;
    if (q.length >= 14 && !([q[10], q[12]].every((v) => v === 0 || isSpecies(v)) && Number.isInteger(q[11]) && ok(q[11], 0, 20) && Number.isInteger(q[13]) && ok(q[13], -1, ZONE_CELLS - 1))) return false;
    if (q.length >= 10 && !(Number.isInteger(q[9]) && q[9] >= 0)) return false;
    const [x, y, dx, dy, job, want, load, place, farm] = q;
    if (!ok(x, -GRID_COLS, GRID_COLS) || !ok(y, -GRID_ROWS, GRID_ROWS) || !ok(dx, -1.01, 1.01) || !ok(dy, -1.01, 1.01)) return false;
    if (!ok(job, 0, ARMY) || !ok(want, 0, ARMY) || !(load === 0 || KNOWN_ITEMS.includes(load)) || !ok(place, NOWHERE, ZONE_CELLS - 1) || !ok(farm, -1, ZONE_CELLS - 1)) return false;
    if (![job, want, load, place, farm].every(Number.isInteger)) return false;
  }
  for (const q of s.sites) if (!Array.isArray(q) || typeof q[0] !== 'string' || !ok(q[1], 0, 1)) return false;
  if (s.herds !== undefined && typeof s.herds !== 'string') return false;
  if (s.made !== undefined && typeof s.made !== 'string') return false;
  if (s.crops !== undefined && typeof s.crops !== 'string') return false;
  if (s.grove !== undefined && typeof s.grove !== 'string') return false;
  if (
    s.groveGrowth !== undefined &&
    (!Array.isArray(s.groveGrowth) || !s.groveGrowth.every((q) => Array.isArray(q) && ok(q[0], 0, ZONE_CELLS - 1) && Number.isInteger(q[0]) && ok(q[1], 0, 1)))
  )
    return false;
  if (
    s.growth !== undefined &&
    (!Array.isArray(s.growth) || !s.growth.every((q) => Array.isArray(q) && ok(q[0], 0, ZONE_CELLS - 1) && Number.isInteger(q[0]) && ok(q[1], 0, 1)))
  )
    return false;
  if (s.spots !== undefined && (!Array.isArray(s.spots) || !s.spots.every((q) => Array.isArray(q) && q.every((v) => ok(v, -10, ZONE_CELLS))))) return false;
  if (
    s.felling !== undefined &&
    (!Array.isArray(s.felling) || !s.felling.every((q) => Array.isArray(q) && q.length === 2 && Number.isInteger(q[0]) && ok(q[0], 0, REACH_CELLS - 1) && ok(q[1], 0, CHOP_TREE)))
  )
    return false;
  // Past the border: the cell from the hall, and seconds of work on it.
  const out = (list: unknown, most: number) =>
    list === undefined ||
    (Array.isArray(list) &&
      list.every((q) => Array.isArray(q) && q.length === 3 && Number.isInteger(q[0]) && Number.isInteger(q[1]) && ok(q[0], -GRID_COLS, GRID_COLS) && ok(q[1], -GRID_ROWS, GRID_ROWS) && ok(q[2], 0, most)));
  if (
    s.mining !== undefined &&
    (!Array.isArray(s.mining) || !s.mining.every((q) => Array.isArray(q) && q.length === 2 && Number.isInteger(q[0]) && ok(q[0], 0, REACH_CELLS - 1) && ok(q[1], 0, MINE_STONE)))
  )
    return false;
  return out(s.outFelling, MINE_STONE) && out(s.outLaid, BUILD_ROAD);
}

/** Where a cell past the bigger square is (dc, dr from the hall), as one number. */
const farKey = (dc: number, dr: number) => (dr + GRID_ROWS) * 4 * GRID_COLS + dc + 2 * GRID_COLS;

/** Whether two sets of road chunks hold the same (none and empty alike). */
function sameChunks(a: WayChunks | null | undefined, b: WayChunks): boolean {
  const n = a ? a.size : 0;
  if (n !== b.size) return false;
  for (const [id, chunk] of a ?? []) {
    const other = b.get(id);
    if (!other) return false;
    for (let k = 0; k < CHUNK_CELLS; k++) if (chunk[k] !== other[k]) return false;
  }
  return true;
}

/** Per point of a line: how far it is from there to its end. */
function tailOf(path: Point[]): Float32Array {
  const tail = new Float32Array(path.length);
  for (let i = path.length - 2; i >= 0; i--) tail[i] = tail[i + 1] + Math.hypot(path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1]);
  return tail;
}

/** The four sides of a cell, as steps to the cell beyond each. */
const SIDES: Point[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/** A point a little off the middle of a cell, so people standing about do not stack up. */
function jitter([x, y]: Point, rand: () => number, spread = 0.5): Point {
  return [x + (rand() - 0.5) * spread, y + (rand() - 0.5) * spread];
}
