import { BED_HOUR, clockText, DAY, HOUR, hourAt, RISE_HOUR, upUntil } from './daytime';
import { cellHash, drawItems, drawStores, EDGE_E, EDGE_N, EDGE_S, EDGE_W, GATHER_COLOR, JOB_COLORS, type PersonNote, pointsText, type RegionSpot, roundRect, type ThingSpot, TIE_COLOR, ZONE_STYLE } from './art';
import { BED_THINGS, bedCount, bedThings } from './beds';
import { bakingOvens, fittedLeaves, fittedOf, fittingIn, type Floor, floorsIn, needsOven, OVEN_STONES, ovenProblem, placeForOven, type OvenProblem, type Oven, ovensIn, ovensStand, roomForOven, sideFor } from './ovens';
import { MAX_STOREYS, type Storeys, storeysOf } from './storeys';
import { encodeWindows, MAX_WINDOWS, WALL_NAMES, windowsOf } from './windows';
import { drawTrees } from './forest';
import { ColorWheel } from './color-wheel';
import { foldText } from './note';
import { CELL_DC, CELL_DR, CORE_CELLS, landRadius, pastBorder, stepFrom } from './cells';
import { CHUNK_COLS, CLAIM_CHUNK, COARSE_COLS, COARSE_ROWS, COARSE_STEP, CODES, GRID_COLS, GRID_ROWS, HALL_SIZE, TILE_COLS, TILE_SIZE } from './config';
import { landmassOf } from './landmass';
import { type BorderColors, hexToHsv, hexToRgb, hsvToHex, randomBorderColors } from './colors';
import { type Crops, fertility, growText, MAX_FERTILITY, PLANTS, POTATO_YIELD, wheatOf } from './crops';
import type { Country, Game, Raid } from './game';
import type { Cell } from './grid';
import type { LandMask } from './land';
import type { Marker, Riot } from './overlay';
import { type Capture, captureGrief } from './capture';
import type { AnimalId, HallDraw, LogisticsBuildingMark, LogisticsLink, LogisticsOverlay, LogisticsStoreBadge, MapRenderer, RuinDraw, Scene, TradeSign } from './renderer';
import { agoText, DECAY_AT, DECAY_NAMES, decayOf, RUINS } from './ruins';
import { type Loot, lootFor } from './salvage';
import type { Battle } from './war';
import { WarRoom } from './war-ui';
import { type Alarm, bedsIn, bunked, commanded, drivesOff, type Force, garrisons, hiredBeside, mostSoldiers, soldiersText, withArmy } from './army';
import { BAKERY as BUILT_BAKERY, BARRACKS as BUILT_BARRACKS, BEDS, BOSS_NAMED, BOUND, BOUND_IN, BUNKS, COMMANDER as COMMANDER_NAMED, GIVEN, MARKET, CUT, type Deed, deedsOf, DISTRICT as BUILT_DISTRICT, FARM as BUILT_FARM, FEEDERS, HOME as BUILT_HOME, MILL as BUILT_MILL, MINE as BUILT_MINE, MOVED, OVEN as BUILT_OVEN, PASTURES, PICK, PORT as BUILT_PORT, QUARRY, ROADS, SAW_ZONE, SAWMILL as BUILT_SAWMILL, SMELTER as BUILT_SMELTER, SMITHY as BUILT_SMITHY, STEWARD_DID, STONES, STORE as BUILT_STORE, STOREY, SURVEY, TO_BUILD, TO_CARRY, TO_GATHER, UNBOUND, UNBOUND_IN } from './deeds';
import { giftText, type Lack, LACKS, lackText, type LackTimes, lackTimes, LOG_SHOWN_MS, readLackTimes, storiesOf, storyText } from './events';
import { ARMY, BAKE_BREAD, type Job, UNBUILD_CELL, UNBUILD_ROAD, UNEMPLOYED } from './work';
import {
  allJobCounts,
  BUILD_CELL,
  BUILD_ROAD,
  BUILDING,
  CHOP_TREE,
  crowdSize,
  type Jobs,
  jobCounts,
  MINE_STONE,
  population,
  type Post,
  Sim,
  stewardCount,
  type Town,
  type TownData,
  type TownState,
  TRANSPORT,
  WORKERS,
} from './people';
import type { OfflineReport } from './offline';
import { type Step, stepSays } from './chains';
import { type Ask, type Asker, type Good, isGlut, NOBODY, type DayOrder, signOf, SPARE, type Trouble } from './market';
import type { CityOrder } from './mayor';
import type { Order } from './orders';
import { BUILD_HOMES, BUILD_RAZE, BUILD_ROADS, BUILD_WORKS, CARRY_FOOD, CARRY_GOODS, CARRY_TRADE, type FirstJob, WORK_FOOD, WORK_STONE, WORK_WOOD } from './priorities';
import { ALONE, chainOf, leaderSets, LIMITED, madeByAll, madeOn, dayAt, leftOfPeriod, madeBy, type Plan, PLAN_MOST, productsOf, sparedFrom, withBoss } from './plans';
import { cellSpared, changedCells } from './spare';
import { type Deal, DEALS_MOST, dealsLeft, MAX_OFFERS, type Offer, OFFER_MOST, GIFT_SHOWN, CREW_MOST, isGift, owing, sellerStep, settled, type TownDeal, TRADE_WAY, tradeWay, tripsFor } from './trade';
import { runOfflineAsync } from './offline-runner';
import { paintAnimal } from './animal-art';
import { animalNames, type AnimalOrder, animalsText, BUTCHER, CAMEL, carryOf, eats, farmOfPen, headOf, HORSE, HUNT, isAbout, isFed, isMeatAnimal, landOf, LLAMA, llamaLook, LURE, PAIR, partOfPen, PASTURES_MOST, penHealth, penKey, PER_CELL, type PenPlan, REINDEER, roomOn, SPECIES, storedSpot } from './animals';
import { FORGED } from './smithy';
import { amountOf, amountOn, WOODS, COAL, IRON, IRON_ORE, SWORD, SPEAR, BOW, isStone, BAKED_FISH, BAKED_MEAT, BAKED_POTATO, isWood, MEAT, BREAD, POTATO, type Items, kindsOn, FISH, FIR_LOG, FIR_SAPLING, FLOUR, GRAIN, ITEM_ACC, ITEM_OF, ITEM_TITLES, itemsText, itemsTextAcc, KNOWN_ITEMS, LOG, OAK_SAPLING, PALM_LOG, PALM_SAPLING, ANY_STONE, SANDSTONE, SEED, STACK, STONE, STORE_STACK, STRAW, WHEAT, WOOD, WORKSHOP_OUTPUT, WORKSHOP_RECIPES, totalOf } from './items';
import { type Gone, goneRound, ownCount, type Taker, takesNear, withGone } from './gone';
import { GROW_TREE, logOf, treeOfWood } from './grove';
import { GIFT_AGAIN, starving } from './stall';
import {
  ALLIED, DECLARED, END_WAR, fighting, LEFT_ALLIANCE, MADE_ALLIANCE, MADE_PEACE, type Move, movesOf, newsOf, newsText, offerText, PEACE, REFUSED_ALLIANCE, type Relation, WAR as AT_WAR, WAR_BEGAN, WAR_DELAY, warFrom,
} from './relations';
import { DRAINED, FLOODED, kindsUnder, SURVEY_RADIUS, SURVEY_SECONDS, surveyed, underAt, WATER } from './underground';
import { type Calling, callingOf, CALLINGS } from './callings';
import { CALLING_JOY, cityMood, type CityMood, countryMood, FOOD_JOY, FOOD_KINDS, FOREIGN_GRIEF, FULL_JOY, HAPPY_FROM, HEALTH_JOY, HOME_JOY, HUNGER_GRIEF, type Lot, moodOf, SAD_BELOW, soulsOf, STARVED_GRIEF, starvedLately } from './mood';
import { BIRTH_EVERY, birthPace, EVEN_JOY, type Census, censusOf, FULL, GROW_UP, type Growth, LIE, LIFE, HEAL, HEAL_HOME, HEALTH, healthAt, housedAt, shownHealth, STARVE, woundedAt } from './folk';
import { rockCount, rockIsSand, rocksLeft } from './rocks';
import { costOf, districtPrice, givesBack, isDoomed } from './sites';
import { ANY_MATERIAL, MATERIAL_ITEMS, MATERIALS, materialAt } from './looks';
import { applyGather, gatherable, gatherCount, type GatherGrid, gatherKindOf, GATHERED, REACH_CELLS, reachAt, reachOf, SAPLINGS_MARK, UNBUILD } from './gather';
import { GuideWindow } from './guide-ui';
import { doorNear, frontOf } from './buildings';
import { clearPasture, markedPasture, markFeeders, markPasture, partsIn, PASTURE_LOGS, PASTURE_MOST, type PastureCell, type PastureGround, type PastureProblem } from './pasture';
import { doorCells } from './stock';
import { stretch } from './stretch';
import { paintThingIcons, rockIcon, thingIcon, treeIcon, WILD_POTATO_ICON, WILD_WHEAT_ICON } from './thing-icons';
import { inputBindsOf, type InputBind, newStoreId, outBindsOf, ownsInputSlots, quotaCells, sameInputBind, storeCells, storeIds, type StoreData } from './stores';
import { BROADLEAF, standing, type Tree, treeCount, type TreeKind, treeKindOf, wildLeft, wildPotato, wildSeeds, wildWheat, woodOfTree, wrapCol } from './trees';
import { applyWays, builtRoads, chunkCorner, isWayPlan, isWayRoad, WALK_BEYOND, WAY_CHUNK, WAY_DOOMED, WAY_R, wayAtCell, type WayEdit, wayLoad, wayReach } from './ways';
import { type Hall, type MapLookup, hallAt, freeLand, inLand, ownerOf, placementProblem, SEAT_REACH, SEAT_SIDE, seatCells, wrapDx } from './territory';
import type { LandSquare } from './art';
import { asleepZones, type Border, OFFICE_GRACE, seatsIn } from './districts';
import { CORE_LAND } from './cells';
import { cellAt } from './routes';
import {
  applyFarm,
  applyFields,
  applyRoads,
  applySawmill,
  applySow,
  applyWork,
  workAnchor,
  applyWorkshop,
  DOORS,
  WORK_MAX,
  applyPort,
  type FreeWork,
  portSize,
  isWorkplace,
  isWorkshop,
  SHOP_SIZE,
  type Workshop,
  applyZones,
  type Building,
  cellsBetween,
  COMMERCIAL,
  farmOf,
  rectCells,
  zoneable,
  type FieldTies,
  FEEDER_PLAN,
  fieldTieChanges,
  isPasture,
  PASTURE,
  PASTURE_PLAN,
  farmSize,
  FIELD,
  FIELD_REACH,
  FIELD_SOWN,
  FIELD_TILLED,
  FIELD_TO_SOW,
  fieldsOf,
  bedsByFarm,
  strayFields,
  homeRoom,
  inZone,
  isField,
  isRoad,
  keepsTrees,
  openGround,
  layoutOf,
  RESIDENTIAL,
  ROAD,
  SAWMILL_SIZE,
  sameZones,
  sawReach,
  isOldWork,
  treeMask,
  WAREHOUSE,
  withoutFarm,
  withTies,
  zoneTieChanges,
  hasWorkZone,
  markedZone,
  workArea,
  workCell,
  SLOTS,
  type ZoneGrid,
  zoneAt,
  zoneCell,
  zoneIndex,
  ZONE_CELLS, type PlacedKind, type WorkKind } from './zones';

/** From this zoom (CSS pixels per cell) on, a tap on the map picks the place for a new country. */
export const CHOOSE_MIN_ZOOM = 1.5;
/** Farther out, a tap first zooms in to this around the tapped point. */
const CHOOSE_ZOOM = 4;
/** Zoom to look at a town hall from. */
const HALL_VIEW_ZOOM = 12;
/** The roof and dome of a town hall in ruins, once its country's colours have faded off them. */
const RUIN_ROOF: [number, number, number] = [0.64, 0.6, 0.53];
const RUIN_DOME: [number, number, number] = [0.8, 0.77, 0.7];
/** What is left of each kind of building in a town in ruins: abandoned, then (once the roofs fall in) ruins. */
const RUIN_NAMES: Record<'hall' | Building['kind'], [string, string]> = {
  hall: ['Покинута ратуша', 'Руїни ратуші'],
  home: ['Покинутий дім', 'Руїни дому'],
  shop: ['Покинута крамниця', 'Руїни крамниці'],
  farm: ['Покинута ферма', 'Руїни ферми'],
  sawmill: ['Покинута лісопилка', 'Руїни лісопилки'],
  mill: ['Покинутий млин', 'Руїни млина'],
  bakery: ['Покинута пекарня', 'Руїни пекарні'],
  port: ['Покинутий рибацький пірс', 'Руїни рибацького пірсу'],
  barracks: ['Покинута казарма', 'Руїни казарми'],
  mine: ['Покинута шахта', 'Руїни шахти'],
  smithy: ['Покинута кузня', 'Руїни кузні'],
  district: ['Покинута управа', 'Руїни управи'],
};

// The database rules allow country names of 2 to 24 UTF-16 code units.
const NAME_MIN = 2;
const NAME_MAX = 24;
/** What the founding cutscene says while the jeep is on its way. */
const arriving = (city: string) => (city ? `Засновники прибувають до міста «${city}»` : 'Засновники прибувають до ратуші');
/** A name as it is kept: no spaces round it, one between words. */
const tidyName = (text: string) => text.trim().replace(/\s+/g, ' ');
const TOAST_MS = 3600;
/** The founding cutscene ends this long after the jeep drives off again, or at the latest after CUTSCENE_MAX_MS. */
const AFTER_LEAVE_MS = 3200;
const CUTSCENE_MAX_MS = 25_000;

const ZONE_NAMES = { [RESIDENTIAL]: 'Житлова', [COMMERCIAL]: 'Комерційна' } as const;
/**
 * Tools besides the zones and road: placing a farm, marking a farm's fields,
 * placing a sawmill, marking warehouse ground, marking fields to sow, and
 * marking where a working building works.
 */
const FARM_MODE = 4;
const FIELD_MODE = 5;
const SAWMILL_MODE = 6;
const STORE_MODE = 7;
const SOW_MODE = 8;
const AREA_MODE = 9;
const GATHER_MODE = 10;
const MILL_MODE = 11;
const BAKERY_MODE = 12;
const PORT_MODE = 13;
const BIND_OUT_MODE = 14;
const BIND_IN_MODE = 15;
const BIND_STORE_MODE = 16;
/** Moving the door of a working building of any size: a tap by one of its walls puts it there. */
const DOOR_MODE = 17;
/** Placing an oven in a bakery, picked with a tap on one of its cells. */
const OVEN_MODE = 18;
/** Marking a farm's pasture, inside it and round it, and the feeders on it. */
const PASTURE_MODE = 19;
const FEEDER_MODE = 20;
/** Picking the pasture an animal is lured onto. */
const LURE_MODE = 21;
/** Placing barracks. */
const BARRACKS_MODE = 22;
/** Placing a mine. */
const MINE_MODE = 23;
/** Picking where the ground is to be surveyed (see underground.ts); the dock's button has its number too. */
const SURVEY_MODE = 24;
/** Placing a smithy. */
const SMITHY_MODE = 25;
/** Placing an office of the border (see districts.ts). */
const DISTRICT_MODE = 26;
/** From this many pixels a cell on, a finger can aim at a single one. */
const AIM_ZOOM = 28;
/** The sides a door can be on, as the door button says them (in the order of DOORS). */
const DOOR_SIDES = ['північ', 'схід', 'південь', 'захід'];
const DOOR_ARROWS = ['↑', '→', '↓', '←'];
/** The workshop a tool places, if it places one (a port, a mine and a smithy are placed as a farm is, see freeKind). */
const workshopOf = (mode: Mode): 'mill' | 'bakery' | null => (mode === MILL_MODE ? 'mill' : mode === BAKERY_MODE ? 'bakery' : null);
/** A mill's and a bakery's names: on their own, as what is built ("звести млин"), and what it is ("він", "вона"). */
const SHOP_NAMES: Record<Workshop, { title: string; acc: string; it: string; ready: string }> = {
  mill: { title: 'Млин', acc: 'млин', it: 'його', ready: 'Коли він буде готовий' },
  bakery: { title: 'Пекарня', acc: 'пекарню', it: 'її', ready: 'Коли вона буде готова' },
  port: { title: 'Рибацький пірс', acc: 'рибацький пірс', it: 'його', ready: 'Коли він буде готовий' },
  mine: { title: 'Шахта', acc: 'шахту', it: 'її', ready: 'Коли вона буде готова' },
  smithy: { title: 'Кузня', acc: 'кузню', it: 'її', ready: 'Коли вона буде готова' },
};
/** How long a tree takes to fell and a cell of road to lay, in words. */
const CHOP_MINUTES = `${CHOP_TREE / 60} хв`;
const MINE_MINUTES = `${MINE_STONE / 60} хв`;
const ROAD_MINUTES = `${BUILD_ROAD / 60} хв`;
type Mode = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20 | 21 | 22 | 23 | 24 | 25 | 26;
/** Tools where a tap puts a building down (and drags move the map). */
const placing = (mode: Mode) => mode === FARM_MODE || mode === SAWMILL_MODE || mode === MILL_MODE || mode === BAKERY_MODE || mode === PORT_MODE || mode === BARRACKS_MODE || mode === MINE_MODE || mode === SMITHY_MODE || mode === DISTRICT_MODE;
/** Tools that mark a farm's pasture. */
const grazing = (mode: Mode) => mode === PASTURE_MODE || mode === FEEDER_MODE;
/** Tools where a tap picks a warehouse or building on the map to bind logistics. */
const pickingBind = (mode: Mode) => mode === BIND_OUT_MODE || mode === BIND_IN_MODE || mode === BIND_STORE_MODE;
/** Colours of what is being marked: fields like their soil, fields to sow like shoots, warehouses like the Економіка category. */
const FIELD_COLOR = '#9a6b45';
const SOW_COLOR = '#4f9e40';
const STORE_COLOR = '#d9a514';
/** A door being moved, on the map. */
const DOOR_COLOR = '#3f7fbf';
/** Working buildings that make something to carry to a warehouse: all but an office of the border. */
const bindable = (kind: string) => isWorkplace(kind) && kind !== 'district';
/** A working building of any size in the genitive: "клітинки самого …". */
const WORK_OF: Partial<Record<string, string>> = { mill: 'млина', bakery: 'пекарні', farm: 'ферми', port: 'пірса', sawmill: 'лісопилки', barracks: 'казарми', mine: 'шахти', smithy: 'кузні', district: 'управи' };
/** Where working buildings work, on the map, by kind. */
const AREA_COLORS: Partial<Record<Building['kind'], string>> = { farm: FIELD_COLOR, sawmill: '#3f8f3a', mill: '#a8842c', bakery: '#c2571f', port: '#2b6f95', barracks: '#b02a30', mine: '#5f5548', smithy: '#4a5a6a', district: '#7a5cb8' };
/** A pasture and its animals, on the map and in the farm's window. */
const PASTURE_COLOR = '#8f6a3a';
const STRAW_COLOR = '#c9ae4e';

/** Jobs in the town hall window. Those without a `key` have no slider there: whoever is left over, and the soldiers. */
const JOBS: { job: Job; name: string; key: 'transport' | 'build' | 'work' | null; icon: string }[] = [
  { job: UNEMPLOYED, name: 'Безробітні', key: null, icon: '<circle cx="12" cy="7.5" r="3.4"/><path d="M5.5 20.5c0-4 2.9-6.8 6.5-6.8s6.5 2.8 6.5 6.8"/>' },
  {
    job: TRANSPORT,
    name: 'Транспортування',
    key: 'transport',
    icon: '<path d="M4 8h10v8H4z"/><path d="M14 11h3.5l2.5 2.8V16h-6"/><circle cx="7.5" cy="17.5" r="1.6" fill="currentColor"/><circle cx="16.5" cy="17.5" r="1.6" fill="currentColor"/>',
  },
  { job: BUILDING, name: 'Будівництво', key: 'build', icon: '<path d="M4 20l8.5-8.5"/><path d="M11 6.5l3-3 6.5 6.5-3 3z"/>' },
  { job: WORKERS, name: 'Робітники', key: 'work', icon: '<path d="M4 20V11l5 3v-3l5 3V8h2V4h3v16z"/>' },
  { job: ARMY, name: 'Військо', key: null, icon: '<path d="M12 3.5l7 2.6v5.2c0 4.4-2.9 7.6-7 9.2-4.1-1.6-7-4.8-7-9.2V6.1z"/>' },
];

/** What the people of a job can be told to do first (see priorities.ts), under its slider in the town hall window; and what to say once they are. */
const FIRSTS: Record<FirstJob, { who: string; tasks: { task: number; name: string; does: string }[] }> = {
  transport: {
    who: 'Транспортувальники',
    tasks: [
      { task: CARRY_TRADE, name: 'Торгівля', does: 'займуться торгівлею' },
      { task: CARRY_FOOD, name: 'Їжа', does: 'носитимуть їжу й те, з чого її роблять' },
      { task: CARRY_GOODS, name: 'Матеріали', does: 'носитимуть колоди, каміння, вугілля й руду' },
    ],
  },
  build: {
    who: 'Будівельники',
    tasks: [
      { task: BUILD_HOMES, name: 'Домівки', does: 'зводитимуть домівки, поверхи й ліжка' },
      { task: BUILD_WORKS, name: 'Будівлі', does: 'зводитимуть робочі будівлі й усе, що в них' },
      { task: BUILD_ROADS, name: 'Дороги', does: 'прокладатимуть дороги' },
      { task: BUILD_RAZE, name: 'Знесення', does: 'зноситимуть позначене' },
    ],
  },
  work: {
    who: 'Робітники',
    tasks: [
      { task: WORK_FOOD, name: 'Їжа', does: 'підуть на ферми, пірси, у млини й пекарні' },
      { task: WORK_WOOD, name: 'Дерево', does: 'підуть на лісопилки й рубатимуть позначене' },
      { task: WORK_STONE, name: 'Каміння', does: 'підуть у шахти й добуватимуть позначене каміння' },
    ],
  },
};

/** Ukrainian word for "people" after a number. */
/** Whether the player last left the roofs on (the roofs button takes them off). */
function readRoofs(): boolean {
  try {
    return localStorage.getItem('roofs') !== 'off';
  } catch {
    return true;
  }
}

/** The word for `n` of something: one, few (2–4) or many. */
function wordFor(n: number, one: string, few: string, many: string): string {
  const d = n % 10;
  const dd = n % 100;
  if (d === 1 && dd !== 11) return one;
  if (d >= 2 && d <= 4 && (dd < 12 || dd > 14)) return few;
  return many;
}

const peopleWord = (n: number) => wordFor(n, 'людина', 'людини', 'людей');
const breadWord = (n: number) => wordFor(n, 'хлібина', 'хлібини', 'хлібин');
const hungryWord = (n: number) => wordFor(n, 'голодний', 'голодні', 'голодних');

/**
 * Building categories of the build window, each with its own colour that its
 * buildings will share. Buildings themselves come later.
 */
const CATEGORIES: { name: string; color: string; ink: string; ring: string; icon: string }[] = [
  {
    name: 'Ріст',
    color: '#45a85a',
    ink: '#ffffff',
    ring: '#45a85a',
    icon: '<path d="M12 20.5V12"/><path d="M12 12c0-4.2 2.9-6.8 7-6.8 0 4.2-2.9 6.8-7 6.8z"/><path d="M12 14.5c0-3.1-2.3-5.2-5.5-5.2 0 3.1 2.3 5.2 5.5 5.2z"/>',
  },
  {
    name: 'Промисловість',
    color: '#8a5a3c',
    ink: '#ffffff',
    ring: '#8a5a3c',
    icon: '<path d="M4 20V11l5 3v-3l5 3V8h2V4h3v16z"/>',
  },
  {
    name: 'Економіка',
    color: '#f2c12e',
    ink: '#18324a',
    ring: '#d9a514',
    icon:
      '<ellipse cx="12" cy="6.5" rx="7" ry="2.6"/><path d="M5 6.5v5c0 1.4 3.1 2.6 7 2.6s7-1.2 7-2.6v-5"/>' +
      '<path d="M5 11.5v5c0 1.4 3.1 2.6 7 2.6s7-1.2 7-2.6v-5"/>',
  },
  {
    name: 'Логістика',
    color: '#7d8791',
    ink: '#ffffff',
    ring: '#7d8791',
    // A lorry: cargo box, cab and two wheels.
    icon:
      '<path d="M2.5 6.5h11v9h-11z"/><path d="M13.5 9.5h3.8l3.2 3.4v2.6h-7"/>' +
      '<circle cx="7" cy="17.6" r="1.9" fill="currentColor"/><circle cx="17" cy="17.6" r="1.9" fill="currentColor"/>',
  },
  {
    name: 'Політика',
    color: '#ffffff',
    ink: '#18324a',
    ring: '#9aa8b4',
    icon: '<path d="M6 3.5h9l3 3v14H6z"/><path d="M9 9h6M9 12.5h6"/><circle cx="14.5" cy="16.8" r="1.8"/>',
  },
  {
    name: 'Війна',
    color: '#df4549',
    ink: '#ffffff',
    ring: '#df4549',
    // A sword, blade up to the right: blade, cross guard, grip and pommel.
    icon:
      '<path d="M20.5 3.5l-1.06 3.18-9.58 9.58-2.12-2.12 9.58-9.58z" fill="currentColor" stroke="none"/>' +
      '<path d="M6.4 12.8l4.8 4.8" stroke-width="2.2"/><path d="M8.4 15.6l-2.8 2.8" stroke-width="2.4"/>' +
      '<circle cx="4.6" cy="19.4" r="1.5" fill="currentColor" stroke="none"/>',
  },
  {
    name: 'Наука',
    color: '#3b7dd8',
    ink: '#ffffff',
    ring: '#3b7dd8',
    icon: '<path d="M9.5 3.5h5"/><path d="M10.5 3.5v5.2l-5 8.8a2 2 0 0 0 1.7 3h9.6a2 2 0 0 0 1.7-3l-5-8.8V3.5"/><path d="M8 14.5h8"/>',
  },
  {
    name: 'Культура',
    color: '#8c58cf',
    ink: '#ffffff',
    ring: '#8c58cf',
    icon: '<path d="M4 9l8-4.5L20 9z"/><path d="M6.5 11.5v6M10 11.5v6M14 11.5v6M17.5 11.5v6"/><path d="M4 20h16"/>',
  },
];

/** The Логістика category, where the road is, and Ріст, where the farm is. */
const LOGISTICS = CATEGORIES.findIndex((c) => c.name === 'Логістика');
const GROWTH = CATEGORIES.findIndex((c) => c.name === 'Ріст');
const INDUSTRY = CATEGORIES.findIndex((c) => c.name === 'Промисловість');

const WAR = CATEGORIES.findIndex((c) => c.name === 'Війна');
const POLITICS = CATEGORIES.findIndex((c) => c.name === 'Політика');

const ECONOMY = CATEGORIES.findIndex((c) => c.name === 'Економіка');

/**
 * The warehouse card's picture, drawn by the map's own art so that it looks
 * just as a warehouse does there: its ground marked out on the grass, see-
 * through, with trees still standing on part of it and logs lying in piles.
 */
function warehouseArt(): string {
  // Drawn in device pixels, as the map is, so the trees get their detail as they do there.
  const k = Math.min(3, Math.max(2, Math.ceil(window.devicePixelRatio || 1)));
  const canvas = document.createElement('canvas');
  canvas.width = 64 * k;
  canvas.height = 48 * k;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.beginPath();
  roundRect(ctx, 0, 0, 64 * k, 48 * k, 9 * k);
  ctx.fillStyle = '#a3cf7d';
  ctx.fill();
  // Three cells by two, a cell 14 CSS pixels across.
  const u = 14 * k;
  const x0 = 11 * k;
  const y0 = 10 * k;
  const trees: Tree[] = [];
  for (const [c, r, n] of [
    [1, 0, 0],
    [2, 0, 1],
    [2, 1, 2],
  ]) {
    for (const [tx, ty, shade] of [
      [0.3, 0.32, n % 3],
      [0.7, 0.66, (n + 1) % 3],
    ]) {
      trees.push({ x: x0 + (c + tx) * u, y: y0 + (r + ty) * u, r: 0.3 * u, kind: BROADLEAF, shade, turn: n + tx });
    }
  }
  drawTrees(ctx, trees);
  const cells: RegionSpot[] = [];
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 3; c++) {
      const edges = (r === 0 ? EDGE_N : EDGE_S) | (c === 0 ? EDGE_W : 0) | (c === 2 ? EDGE_E : 0);
      cells.push({ x: x0 + c * u, y: y0 + r * u, col: c, row: r, edges });
    }
  }
  drawStores(ctx, cells, u, k);
  // Logs in piles of three, bigger than on the map so they show on the card: four piles on a cell, the second cell half filled.
  const things: ThingSpot[] = [];
  for (const [c, n] of [
    [0, 12],
    [1, 5],
  ]) {
    for (let m = 0; m < n; m++) {
      const pile = Math.floor(m / 3);
      things.push({ x: x0 + (c + 0.27 + (pile % 2) * 0.46) * u, y: y0 + (1 + 0.27 + Math.floor(pile / 2) * 0.47) * u, kind: LOG, angle: 0, size: 1.2, pile: m % 3 });
    }
  }
  drawItems(ctx, [], things, u, k);
  return `<img src="${canvas.toDataURL()}" alt="" aria-hidden="true">`;
}

/**
 * The road card's picture, in the map's own colours: a road across grass,
 * built up to a builder and planned (faint, dashed) round the bend beyond.
 */
const ROAD_ART =
  '<svg viewBox="0 0 64 48" aria-hidden="true">' +
  '<rect width="64" height="48" rx="9" fill="#a3cf7d"/>' +
  '<g fill="none" stroke-width="12">' +
  '<path d="M21 33h2q11 0 11-11V-2" stroke="#e3d8c0" opacity="0.5"/>' +
  '<path d="M21 33h2q11 0 11-11V-2" stroke="#a39274" stroke-width="1.6" stroke-dasharray="3 3"/>' +
  '<path d="M-2 34.6h23" stroke="#a39274"/><path d="M-2 33h23" stroke="#e3d8c0"/>' +
  '</g>' +
  '<ellipse cx="21.6" cy="36.4" rx="4.2" ry="2" fill="rgba(0,0,0,0.16)"/>' +
  '<circle cx="21" cy="33" r="3.7" fill="#ef8a1f" stroke="#ffffff" stroke-width="1.7"/>' +
  '</svg>';

/**
 * The farm card's picture, in the map's own colours: a red barn with a white
 * ridge beside a sown field.
 */
const FARM_ART =
  '<svg viewBox="0 0 64 48" aria-hidden="true">' +
  '<rect width="64" height="48" rx="9" fill="#a3cf7d"/>' +
  '<rect x="35" y="7" width="23" height="34" rx="3" fill="#b5814f"/>' +
  '<path d="M37 13.5h19M37 20.5h19M37 27.5h19M37 34.5h19" stroke="#946535" stroke-width="1.6"/>' +
  '<g fill="#5fae4f"><circle cx="40" cy="11" r="1.4"/><circle cx="46" cy="11" r="1.4"/><circle cx="52" cy="11" r="1.4"/>' +
  '<circle cx="43" cy="18" r="1.4"/><circle cx="49" cy="18" r="1.4"/><circle cx="40" cy="25" r="1.4"/><circle cx="46" cy="25" r="1.4"/>' +
  '<circle cx="52" cy="25" r="1.4"/><circle cx="43" cy="32" r="1.4"/><circle cx="49" cy="32" r="1.4"/></g>' +
  '<rect x="7" y="10" width="23" height="30" fill="#7a2f22"/>' +
  '<rect x="7" y="7" width="11.5" height="30" fill="#c4473a"/><rect x="18.5" y="7" width="11.5" height="30" fill="#a63a2f"/>' +
  '<rect x="7" y="7" width="23" height="30" fill="none" stroke="#f4efe6" stroke-width="1.6"/>' +
  '<path d="M18.5 7v30" stroke="#f4efe6" stroke-width="1.6"/>' +
  '<rect x="14.5" y="37" width="8" height="3.4" fill="#8f3a2e" stroke="#f4efe6" stroke-width="0.9"/>' +
  '<circle cx="9.5" cy="43.5" r="2.6" fill="#e8c35a" stroke="#c49a3a"/><circle cx="27.5" cy="43.5" r="2.6" fill="#e8c35a" stroke="#c49a3a"/>' +
  '</svg>';

const MILL_ART =
  '<svg viewBox="0 0 64 48" aria-hidden="true">' +
  '<rect width="64" height="48" rx="9" fill="#a3cf7d"/>' +
  '<g fill="#e8c35a" stroke="#a8842c" stroke-width="0.8"><rect x="48" y="30" width="10" height="5" rx="2.5"/><rect x="50" y="36" width="10" height="5" rx="2.5"/></g>' +
  '<circle cx="24" cy="25.5" r="13" fill="#6d6c66"/><circle cx="24" cy="24" r="13" fill="#7a5c45" stroke="#f4efe6" stroke-width="1.6"/>' +
  '<g stroke="#5c3b22" stroke-width="1.6" fill="#f4ecd6"><path d="M24 24L8 8l-3 3z"/><path d="M24 24L40 8l3 3z"/><path d="M24 24L8 40l3 3z"/><path d="M24 24L40 40l-3 3z"/></g>' +
  '<circle cx="24" cy="24" r="2.2" fill="#3d2b1e"/>' +
  '</svg>';

const BAKERY_ART =
  '<svg viewBox="0 0 64 48" aria-hidden="true">' +
  '<rect width="64" height="48" rx="9" fill="#a3cf7d"/>' +
  '<rect x="8" y="9" width="32" height="24" fill="#7a3a26"/>' +
  '<rect x="8" y="6" width="32" height="12" fill="#d0654a"/><rect x="8" y="18" width="32" height="12" fill="#ae4b33"/>' +
  '<path d="M8 10h32M8 14h32M8 22h32M8 26h32" stroke="rgba(90,30,14,0.3)" stroke-width="1"/>' +
  '<rect x="8" y="6" width="32" height="24" fill="none" stroke="#f4efe6" stroke-width="1.6"/>' +
  '<rect x="31" y="8" width="5" height="5" fill="#8f3d28" stroke="#f4efe6" stroke-width="0.8"/>' +
  '<circle cx="38" cy="5" r="2.6" fill="rgba(235,238,240,0.8)"/><circle cx="42" cy="3" r="2" fill="rgba(235,238,240,0.6)"/>' +
  '<rect x="20" y="30" width="8" height="3.4" fill="#5c3b22" stroke="#f4efe6" stroke-width="0.9"/>' +
  '<g fill="#c9813a" stroke="#7d4a1d" stroke-width="0.9"><rect x="46" y="31" width="12" height="6" rx="3"/><rect x="48" y="38" width="12" height="6" rx="3"/></g>' +
  '</svg>';

const BARRACKS_ART =
  '<svg viewBox="0 0 64 48" aria-hidden="true">' +
  '<rect width="64" height="48" rx="9" fill="#a3cf7d"/>' +
  '<rect x="9" y="10" width="34" height="25" fill="#5a2523"/>' +
  '<rect x="9" y="7" width="34" height="12.5" fill="#96303a"/><rect x="9" y="19.5" width="34" height="12.5" fill="#76222b"/>' +
  '<rect x="9" y="7" width="34" height="25" fill="none" stroke="#f4efe6" stroke-width="1.6"/><path d="M9 19.5h34" stroke="#f4efe6" stroke-width="1.6"/>' +
  '<path d="M26 20.5l5 1.8v4c0 3.4-2.2 5.6-5 6.8-2.8-1.2-5-3.4-5-6.8v-4z" fill="#f4efe6" stroke="#3f1216" stroke-width="1"/>' +
  '<g fill="#b02a30" stroke="#ffffff" stroke-width="1.6"><circle cx="51" cy="24" r="4"/><circle cx="54" cy="36" r="4"/></g>' +
  '</svg>';

const MINE_ART =
  '<svg viewBox="0 0 64 48" aria-hidden="true">' +
  '<rect width="64" height="48" rx="9" fill="#a3cf7d"/>' +
  '<rect x="8" y="10" width="34" height="28" fill="#463e34"/>' +
  '<rect x="8" y="7" width="34" height="14" fill="#786c5c"/><rect x="8" y="21" width="34" height="14" fill="#5f5548"/>' +
  '<rect x="8" y="7" width="34" height="28" fill="none" stroke="#f4efe6" stroke-width="1.6"/>' +
  '<rect x="16" y="12" width="18" height="18" fill="#a5743f"/><rect x="18" y="14" width="14" height="14" fill="#3f3328"/><rect x="20" y="17" width="10" height="10" fill="#17120e"/>' +
  '<path d="M23 13v11M27 13v11M23 15.5h4M23 18.5h4M23 21h4" stroke="#d9a55c" stroke-width="1.2" fill="none"/>' +
  '<path d="M47 35l3-4h5l3 3-1 5h-8z" fill="#35353c" stroke="#131317"/><path d="M46 22l3-3h5l2 4-2 4h-6z" fill="#a4522f" stroke="#57260f"/>' +
  '</svg>';

const DISTRICT_ART =
  '<svg viewBox="0 0 64 48" aria-hidden="true">' +
  '<rect width="64" height="48" rx="9" fill="#a3cf7d"/>' +
  '<path d="M21 3h22v4h8v5h5v8h3v8h-3v8h-5v5h-8v4H21v-4h-8v-5H8v-8H5v-8h3v-8h5V7h8z" fill="#f2c230" fill-opacity=".28" stroke="#6a4bb0" stroke-width="1.8" stroke-dasharray="4 3"/>' +
  '<rect x="18" y="12" width="28" height="25" fill="#d9cdb4"/><rect x="18" y="10" width="28" height="10.500" fill="#8064bb"/><rect x="18" y="20.500" width="28" height="10" fill="#674ea0"/>' +
  '<rect x="18" y="10" width="28" height="20.500" fill="none" stroke="#f4efe6" stroke-width="1.600"/><path d="M18 20.500h28" stroke="#f4efe6" stroke-width="1.600"/>' +
  '<rect x="29" y="31" width="6" height="6" fill="#3f2f56"/>' +
  '<path d="M28 28V14h10l-2.600 3.400 2.600 3.400H28" fill="#f2c230" stroke="#2d2148" stroke-width="1.500" stroke-linejoin="round"/>' +
  '</svg>';
const SMITHY_ART =
  '<svg viewBox="0 0 64 48" aria-hidden="true">' +
  '<rect width="64" height="48" rx="9" fill="#a3cf7d"/>' +
  '<rect x="8" y="9" width="32" height="25" fill="#2f3a45"/>' +
  '<rect x="8" y="6" width="32" height="12.5" fill="#64768a"/><rect x="8" y="18.5" width="32" height="12.5" fill="#4a5a6a"/>' +
  '<rect x="8" y="6" width="32" height="25" fill="none" stroke="#f4efe6" stroke-width="1.6"/><path d="M8 18.5h32" stroke="#f4efe6" stroke-width="1.6"/>' +
  '<path d="M14 13.500h20v3.200c-4.200.4-6 1.800-6 4v1.300h3.500v3h-13v-3h3.500v-1.300c0-2.600-3.600-3.500-8-4.200z" fill="#f4efe6" stroke="#232b33" stroke-width="1"/>' +
  '<circle cx="38" cy="5" r="2.8" fill="#6a6f76"/><circle cx="42.500" cy="3" r="2" fill="#8b9097"/>' +
  '<g stroke-linecap="round"><path d="M46 39l10-17" stroke="#3f5160" stroke-width="4.200"/><path d="M46 39l10-17" stroke="#dbe5ee" stroke-width="2.200"/><path d="M45.500 33l6 3.600" stroke="#c9973c" stroke-width="2.600"/><path d="M46.500 38.500l-2 3.300" stroke="#6a4526" stroke-width="2.800"/></g>' +
  '</svg>';

const PORT_ART =
  '<svg viewBox="0 0 64 48" aria-hidden="true">' +
  '<rect width="64" height="48" rx="9" fill="#5f9fd0"/>' +
  '<path d="M0 9a9 9 0 0 1 9-9h46a9 9 0 0 1 9 9v5H0z" fill="#a3cf7d"/>' +
  '<path d="M6 24c3-1.4 5-1.4 8 0M40 36c3-1.4 5-1.4 8 0M48 22c3-1.4 5-1.4 8 0" stroke="#d6ecf8" stroke-width="1.4" fill="none" stroke-linecap="round"/>' +
  '<rect x="18" y="12" width="26" height="30" fill="#a77b4c" stroke="#f4efe6" stroke-width="1.4"/>' +
  '<path d="M18 17.5h26M18 23h26M18 28.5h26M18 34h26" stroke="#7a5532" stroke-width="1"/>' +
  '<rect x="22" y="15" width="18" height="12" fill="#3f6e8c" stroke="#f4efe6" stroke-width="1.2"/>' +
  '<path d="M22 21h18" stroke="#f4efe6" stroke-width="1"/>' +
  '<path d="M44 40l10 -8" stroke="#5c3b22" stroke-width="1.4"/><path d="M54 32v8" stroke="#e8eef2" stroke-width="0.7"/>' +
  '</svg>';

const SAWMILL_ART =
  '<svg viewBox="0 0 64 48" aria-hidden="true">' +
  '<rect width="64" height="48" rx="9" fill="#a3cf7d"/>' +
  '<g fill="#5b9e47"><circle cx="52" cy="10" r="6"/><circle cx="57" cy="20" r="5"/><circle cx="50" cy="38" r="5.5"/></g>' +
  '<g fill="#86c467"><circle cx="50.5" cy="8.5" r="2.4"/><circle cx="55.8" cy="18.6" r="2"/><circle cx="48.6" cy="36.4" r="2.2"/></g>' +
  '<rect x="8" y="9" width="30" height="22" fill="#5c3b22"/>' +
  '<rect x="8" y="6" width="30" height="11" fill="#b8824e"/><rect x="8" y="17" width="30" height="11" fill="#986537"/>' +
  '<path d="M14 6v22M20 6v22M26 6v22M32 6v22" stroke="rgba(70,40,16,0.3)" stroke-width="1"/>' +
  '<rect x="8" y="6" width="30" height="22" fill="none" stroke="#f4efe6" stroke-width="1.6"/>' +
  '<path d="M8 17h30" stroke="#f4efe6" stroke-width="1.6"/>' +
  '<circle cx="23" cy="17" r="4.2" fill="#d5dde4" stroke="#6b7782" stroke-width="1"/><circle cx="23" cy="17" r="1.2" fill="#6b7782"/>' +
  '<g fill="#8a5a34" stroke="#5c3b22" stroke-width="0.8"><rect x="22" y="34" width="18" height="4" rx="2"/><rect x="22" y="38.6" width="18" height="4" rx="2"/></g>' +
  '<g fill="#e7c48d"><circle cx="38" cy="36" r="1.5"/><circle cx="38" cy="40.6" r="1.5"/></g>' +
  '</svg>';

/** Small icons for the rows of the place windows: a tree as on the map, a field in furrows, a lorry. */
const TREE_ICON = treeIcon(BROADLEAF);
const FIELD_ICON =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
const OVEN_ICON =
  '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20v-8a8 8 0 0 1 16 0v8z" /><path d="M9 20v-3.5a3 3 0 0 1 6 0V20" /></svg>';
const MILLSTONES_ICON =
  '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.2"/><path d="M12 6.8V4.8M12 19.2v-2M6.8 12h-2M19.2 12h-2M8.3 8.3L6.9 6.9M17.1 17.1l-1.4-1.4M8.3 15.7l-1.4 1.4M17.1 6.9l-1.4 1.4"/></svg>';
const THRESHER_ICON =
  '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="14" rx="1.5"/><circle cx="10" cy="12" r="4"/><path d="M10 8v8M6 12h8M17.5 9.5v5"/></svg>';
const SMELTER_ICON =
  '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 20V8.500L11 5h7l2 3.500V20z"/><path d="M14.500 10.500c2 1.800 2.700 3 2.700 4.400a2.700 2.700 0 0 1-5.400 0c0-1.400 1.400-2.200 2.700-4.400z"/><path d="M9 14.500L3 10.500v8z"/></svg>';
const BUNK_ICON =
  '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5.5v13M3 15.5h18M21 18.5v-5a3 3 0 0 0-3-3h-8v5"/><circle cx="6.5" cy="11.5" r="1.8"/></svg>';
const HAMMER_ICON =
  '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M13.5 9.5L5 18a1.8 1.8 0 0 0 2.6 2.6l8.4-8.6" /><path d="M11 6.5l3-3 6.5 6.5-3 3z" /></svg>';
/** Why an oven cannot stand where it is being placed. */
const OVEN_PROBLEMS: Record<OvenProblem, string> = {
  taken: 'Тут уже стоїть піч.',
  front: 'З робочого боку немає місця для пекаря: поверніть піч.',
  baker: 'Тут має стояти пекар іншої печі: оберіть іншу клітинку або поверніть піч.',
  door: 'Так піч закриє прохід від входу: оберіть іншу клітинку або поверніть піч.',
};
const THRESHER_PROBLEMS: Record<OvenProblem, string> = {
  taken: 'Ця клітинка вже зайнята.',
  front: 'З робочого боку немає місця для робітника: поверніть молотарку.',
  baker: 'Тут має стояти робітник іншої молотарки: оберіть іншу клітинку або поверніть молотарку.',
  door: 'Так молотарка закриє прохід від входу: оберіть іншу клітинку або поверніть її.',
};
const MILLSTONES_PROBLEMS: Record<OvenProblem, string> = {
  taken: 'Тут уже стоять жорна.',
  front: 'З робочого боку немає місця для мірошника: поверніть жорна.',
  baker: 'Тут має стояти мірошник інших жорен: оберіть іншу клітинку або поверніть жорна.',
  door: 'Так жорна закриють прохід від входу: оберіть іншу клітинку або поверніть жорна.',
};
const BUNK_PROBLEMS: Record<OvenProblem, string> = {
  taken: 'Тут уже стоїть койка.',
  front: 'До койки не підійти: поверніть її.',
  baker: 'Тут підхід до іншої койки: оберіть іншу клітинку.',
  door: 'Так койка закриє прохід від входу: оберіть іншу клітинку або поверніть її.',
};
const SMELTER_PROBLEMS: Record<OvenProblem, string> = {
  taken: 'Тут уже стоїть плавильня.',
  front: 'З робочого боку немає місця для коваля: поверніть плавильню.',
  baker: 'Тут має стояти коваль іншої плавильні: оберіть іншу клітинку або поверніть плавильню.',
  door: 'Так плавильня закриє прохід від входу: оберіть іншу клітинку або поверніть її.',
};
/** What an oven is called where it is built: in a mill it is millstones (a plural), in a farm a thresher, in a smithy a smelter, in barracks a bunk. */
const FITTINGS = {
  bakery: { title: 'Піч', acc: 'піч', at: 'пекарні', who: 'пекар', stands: 'стоятиме', it: 'вона', waits: 'чекає', shuts: 'загородить', ready: 'Готова', does: 'Біля неї пече один пекар. Горить на колодах або вугіллі.', icon: OVEN_ICON, color: AREA_COLORS.bakery!, problems: OVEN_PROBLEMS },
  mill: { title: 'Жорна', acc: 'жорна', at: 'млина', who: 'мірошник', stands: 'стоятимуть', it: 'вони', waits: 'чекають', shuts: 'загородять', ready: 'Готові', does: 'Мелють снопи й зерно на борошно. Біля них працює один мірошник.', icon: MILLSTONES_ICON, color: AREA_COLORS.mill!, problems: MILLSTONES_PROBLEMS },
  farm: { title: 'Молотарка', acc: 'молотарку', at: 'ферми', who: 'робітник', stands: 'стоятиме', it: 'вона', waits: 'чекає', shuts: 'загородить', ready: 'Готова', does: 'Сніп дає мішок зерна і в’язку соломи. Біля неї працює один робітник.', icon: THRESHER_ICON, color: PASTURE_COLOR, problems: THRESHER_PROBLEMS },
  smithy: { title: 'Плавильня', acc: 'плавильню', at: 'кузні', who: 'коваль', stands: 'стоятиме', it: 'вона', waits: 'чекає', shuts: 'загородить', ready: 'Готова', does: 'Залізна руда й вугілля дають залізо, а з нього кують мечі. Біля неї працює один коваль.', icon: SMELTER_ICON, color: AREA_COLORS.smithy!, problems: SMELTER_PROBLEMS },
  barracks: { title: 'Койка', acc: 'койку', at: 'казарми', who: 'солдат', stands: 'стоятиме', it: 'вона', waits: 'чекає', shuts: 'загородить', ready: 'Готова', does: 'Домівка для одного солдата: тут він живе і спить.', icon: BUNK_ICON, color: AREA_COLORS.barracks!, problems: BUNK_PROBLEMS },
};
const fittingOf = (b: Pick<Building, 'kind'>) => FITTINGS[b.kind === 'farm' || b.kind === 'mill' || b.kind === 'barracks' || b.kind === 'smithy' ? b.kind : 'bakery'];
/** What each is built of, as costText takes it. */
const fittingCost = (b: Pick<Building, 'kind'>, material = 0): [number, number][] => [[fittedOf(b.kind, material), OVEN_STONES]];
/** Why pasture or a feeder cannot be where the player drew it, or be taken from there. */
const PASTURE_PROBLEMS: Record<PastureProblem, string> = {
  apart: 'Пасовище має бути суцільним.\nКлітинки, що не торкаються одна одної, позначте окремо: буде ще одне.',
  many: `На фермі вже ${PASTURES_MOST} пасовищ, більше не можна.`,
  way: 'Тут стоїть молотарка або її робітник.\nОберіть іншу клітинку ферми.',
  split: 'Так пасовище розпадеться на частини.\nПрибирайте його з краю.',
  unbuilt: 'Годівницю ставлять на вже готовому пасовищі.\nЗачекайте, поки будівельники огородять клітинку.',
  feeder: 'Спершу приберіть годівницю з цієї клітинки.',
  room: 'Хоча б одна клітинка пасовища має лишитися вільною для тварин.',
};
const STORE_ICON =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M4 9.5l8-5 8 5V20H4z"/><path d="M8 20v-6.5h8V20"/></svg>';
/** The arrow of a section that opens and closes. */
/** From one step of a production chain to the next. */
const CHAIN_ARROW =
  '<svg class="chain-arrow" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12h17M14 6l6 6-6 6"/></svg>';

/** Who asks for things, besides working buildings (see market.ts). */
const ASKERS: Record<Exclude<Asker, number>, string> = { people: 'Люди', store: 'Запас', build: 'Будівництво', trade: 'Торгівля', feed: 'Тварини', sow: 'Садіння' };
/** A person with a tie: the boss of a working building. */
const BOSS_ICON =
  '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><circle cx="12" cy="7" r="4"/><path d="M4 21c0-5 3-8 5.6-8L12 16l2.4-3C17 13 20 16 20 21z"/></svg>';

/** What is said as the player puts a boss in charge of a building. */
const BOSS_PUT = 'Начальником стає найстарший робітник.\nВін працює далі, ставить ліміти за попитом, кличе вільних людей і сам замовляє грядки, печі й жорна, коли бракує їжі, а тваринам годівницю.';

/** Whether the player set any limits in a plan (what is switched off aside). */
const hasNumbers = (plan: Plan | undefined): boolean => [...(plan?.max.values() ?? [])].some((n) => n > 0);

/** What a working building's window says when all it can make is switched off. */
const PLAN_ALL_OFF = 'Тут усе вимкнено, тому нічого не виробляють.';

/** What a working building's window opened besides the main things (one choice for all of them), kept in the browser. */
const WORK_FOLDS_KEY = 'work-folds';

function readWorkFolds(): { more: boolean; plan: boolean } {
  try {
    const kept = JSON.parse(localStorage.getItem(WORK_FOLDS_KEY) ?? '{}');
    return { more: kept?.more === true, plan: kept?.plan === true };
  } catch {
    return { more: false, plan: false };
  }
}

/** Where a workplace's raw things come from, for its window when it is short of them. */
const SOURCE_OF: Record<number, string> = {
  [WHEAT]: 'Її вирощують на фермах.',
  [GRAIN]: 'Його молотять на фермах із пшениці.',
  [FLOUR]: 'Його мелють у млині.',
  [FISH]: 'Її ловлять на пірсі.',
  [POTATO]: 'Її садять на фермах або копають у дикій природі.',
  [COAL]: 'Його добувають у шахтах.',
  [IRON_ORE]: 'Її добувають у шахтах.',
  [IRON]: 'Його плавлять у кузні з руди й вугілля.',
  [WOOD]: 'Їх рубають на лісопилках.',
  [ANY_STONE]: 'Його добувають у шахтах або з брил на землі.',
  [MEAT]: 'Його дають тварини на пасовищах ферм.',
};

/** Something wrong in a window: in a few words, and what to do about it. */
interface Alert {
  color: string;
  icon: string;
  title: string;
  text: string;
  yellow?: boolean;
  /** Its picture stands at the right end of the row. */
  iconRight?: boolean;
}

const alertRow = (a: Alert): string => {
  const icon = `<span class="job-icon" style="--job:${a.color}" aria-hidden="true">${a.icon}</span>`;
  const words = `<div class="place-text"><strong>${a.title}</strong>${a.text ? `<span>${a.text}</span>` : ''}</div>`;
  return `<div class="place-row alert${a.yellow ? ' warn' : ''}${a.iconRight ? ' icon-right' : ''}">${a.iconRight ? words + icon : icon + words}</div>`;
};

const actButton = (act: string, label: string, look = 'secondary', off = false): string =>
  `<button type="button" class="button ${look} place-action" data-act="${act}"${off ? ' disabled' : ''}>${label}</button>`;

const FOLD_ICON =
  '<svg class="fold-icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9.5l6 6 6-6"/></svg>';
const PLAN_ICON =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const FENCE_ICON =
  '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 5v15M12 5v15M19 5v15M2.5 9.5h19M2.5 15h19"/></svg>';
const WATER_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3c3.4 4.4 5.6 7.5 5.6 11a5.6 5.6 0 0 1-11.2 0C6.4 10.500 8.600 7.400 12 3z" fill="currentColor"/></svg>';
const FEEDER_ICON =
  '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11h18l-2.5 7h-13zM7 18v2.5M17 18v2.5"/><path d="M7 7.5l1.5-3M12 7.5v-4M17 7.5l-1.5-3"/></svg>';
const PAW_ICON =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><ellipse cx="12" cy="15.5" rx="5" ry="4.3"/><circle cx="5.8" cy="10.5" r="2"/><circle cx="9.7" cy="6.8" r="2.1"/><circle cx="14.3" cy="6.8" r="2.1"/><circle cx="18.2" cy="10.5" r="2"/></svg>';
/** Each kind of thing: its icon, as it looks on the map, and its colour in the windows. */
const ITEM_LOOKS: Record<number, { icon: string; color: string }> = {
  [LOG]: { icon: thingIcon(LOG), color: '#8a5a34' },
  [FIR_LOG]: { icon: thingIcon(FIR_LOG), color: '#b8733c' },
  [PALM_LOG]: { icon: thingIcon(PALM_LOG), color: '#9d9479' },
  [WOOD]: { icon: thingIcon(WOOD), color: '#8a5a34' },
  [SEED]: { icon: thingIcon(SEED), color: '#b0924a' },
  [WHEAT]: { icon: thingIcon(WHEAT), color: '#dca12a' },
  [STONE]: { icon: thingIcon(STONE), color: '#8b8780' },
  [SANDSTONE]: { icon: thingIcon(SANDSTONE), color: '#c19a5f' },
  [ANY_STONE]: { icon: thingIcon(ANY_STONE), color: '#8b8780' },
  [COAL]: { icon: thingIcon(COAL), color: '#35353c' },
  [IRON_ORE]: { icon: thingIcon(IRON_ORE), color: '#a4522f' },
  [IRON]: { icon: thingIcon(IRON), color: '#6d7f90' },
  [SWORD]: { icon: thingIcon(SWORD), color: '#5f7488' },
  [SPEAR]: { icon: thingIcon(SPEAR), color: '#8f6a42' },
  [BOW]: { icon: thingIcon(BOW), color: '#9a5b2c' },
  [OAK_SAPLING]: { icon: thingIcon(OAK_SAPLING), color: '#5f9e46' },
  [FIR_SAPLING]: { icon: thingIcon(FIR_SAPLING), color: '#3f8350' },
  [PALM_SAPLING]: { icon: thingIcon(PALM_SAPLING), color: '#7cb94f' },
  [FLOUR]: { icon: thingIcon(FLOUR), color: '#b59a6a' },
  [BREAD]: { icon: thingIcon(BREAD), color: '#c9813a' },
  [FISH]: { icon: thingIcon(FISH), color: '#6f8fa3' },
  [BAKED_FISH]: { icon: thingIcon(BAKED_FISH), color: '#b5763a' },
  [POTATO]: { icon: thingIcon(POTATO), color: '#a7875a' },
  [BAKED_POTATO]: { icon: thingIcon(BAKED_POTATO), color: '#8c5a2c' },
  [MEAT]: { icon: thingIcon(MEAT), color: '#d9404f' },
  [BAKED_MEAT]: { icon: thingIcon(BAKED_MEAT), color: '#8a4a22' },
  [GRAIN]: { icon: thingIcon(GRAIN), color: '#c9973c' },
  [STRAW]: { icon: thingIcon(STRAW), color: STRAW_COLOR },
};

/** How many of a pasture's cells have a feeder. */
const feedersOn = (cells: readonly PastureCell[]) => cells.filter((c) => c.feeder).length;

/** "4 колоди, 2 камені": what a building takes. */
function costText(cost: [number, number][]): string {
  return cost.map(([kind, n]) => itemsText(kind, n)).join(', ');
}

/** The price on a building's card in the build menu: each thing it takes, a small picture and how many. */
function priceHtml(cost: [number, number][], each = false): string {
  const items = cost.map(([kind, n]) => `<span class="price-item" style="--item:${ITEM_LOOKS[kind].color}">${ITEM_LOOKS[kind].icon}${n}</span>`);
  return `<span class="build-price" aria-label="Ціна: ${costText(cost)}">${items.join('')}${each ? '<small>за клітинку</small>' : ''}</span>`;
}
/** Trade: two arrows one over the other; and the arrow between what is given and what is got. */
const TRADE_COLOR = '#c4732a';
const TRADE_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8.5h15M15 4.5l4 4-4 4M20 15.5H5M9 11.5l-4 4 4 4"/></svg>';
const ARROW_ICON = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h15M13.5 6.5L19 12l-5.5 5.5"/></svg>';
/** War: crossed swords; peace: a flag; an alliance: two squares linked. */
const lineIcon = (d: string) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
const WAR_LOOK = { icon: lineIcon('M4 4l12 12M20 4L8 16M13.5 18.5l5-5M16 16l4 4M10.5 18.5l-5-5M8 16l-4 4'), color: '#c8412c' };
const PEACE_LOOK = { icon: lineIcon('M6 21V4M6 4.5h12l-3 4 3 4H6'), color: '#3f8f4f' };
const ALLY_LOOK = { icon: lineIcon('M3.5 3.5h11v11h-11zM9.5 9.5h11v11h-11z'), color: '#2f6fd0' };
/** An office of the border. */
const FLAG_ICON = lineIcon('M6 21V4M6 4.5h12.5l-3 3.5 3 3.5H6');
const TRUCK_ICON =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' +
  '<path d="M4 8h10v8H4z"/><path d="M14 11h3.5l2.5 2.8V16h-6"/><circle cx="7.5" cy="17.5" r="1.6" fill="currentColor"/><circle cx="16.5" cy="17.5" r="1.6" fill="currentColor"/></svg>';

/** A worker. */
const SLOT_PERSON = '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><circle cx="12" cy="7.5" r="3.6"/><path d="M5 20.5c0-4.2 3.1-7.2 7-7.2s7 3 7 7.2z"/></svg>';
/** The colours of the steward and of a building's boss, in the log. */
const STEWARD_COLOR = '#7b4fc9';
const BOSS_COLOR = '#8a5a3c';
/** The town hall's steward. */
const CROWN_ICON =
  '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 17l1.5-9 4.5 4 2-6 2 6 4.5-4L20 17z"/><path d="M5 20h14"/></svg>';
const SLOT_PLUS =
  '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';

/** A city's name, or a stand-in for one from before cities had names. */
const cityName = (hall: Hall) => hall.city || 'Місто без назви';

/** What the steward had done in the city (see mayor.ts), in words, how many times each. */
function cityDone(done: Iterable<readonly [CityOrder['what'], number]>): string[] {
  const sum = new Map<CityOrder['what'], number>();
  for (const [what, n] of done) sum.set(what, (sum.get(what) ?? 0) + n);
  const cells = (n: number) => `${n} ${cellsWord(n)}`;
  const words: Record<CityOrder['what'], (n: number) => string> = {
    port: (n) => `рибацький пірс${times(n)}`,
    farm: (n) => `ферма${times(n)}`,
    mill: (n) => `млин${times(n)}`,
    bakery: (n) => `пекарня${times(n)}`,
    sawmill: (n) => `лісопилка${times(n)}`,
    survey: (n) => `геологічна розвідка${times(n)}`,
    mine: (n) => `шахта${times(n)}`,
    smithy: (n) => `кузня${times(n)}`,
    district: (n) => `управа${times(n)}`,
    barracks: (n) => `казарма${times(n)}`,
    commander: () => 'командир у казармі',
    boss: (n) => `начальник робочого місця${times(n)}`,
    market: (n) => `виставлено на торгівлю${times(n)}`,
    home: (n) => `житло, ${cells(n)}`,
    storey: (n) => `новий поверх${times(n)}`,
    store: (n) => `склад${times(n)}`,
    zone: () => 'робоча зона лісопилки',
    pasture: (n) => `пасовище${times(n)}`,
    road: (n) => `дорога, ${cells(n)}`,
    gather: (n) => `видобуток, ${cells(n)}`,
    bind: (n) => `прив'язка до складу${times(n)}`,
    move: (n) => `перенесення на рівне місце${times(n)}`,
  };
  return (Object.keys(words) as CityOrder['what'][]).flatMap((what) => (sum.has(what) ? [words[what](sum.get(what)!)] : []));
}
const times = (n: number) => (n > 1 ? ` ×${n}` : '');

/** Puts HTML in an element, unless it is there already. */
function put(el: HTMLElement, html: string): void {
  if (el.dataset.html === html) return;
  el.dataset.html = html;
  el.innerHTML = html;
}

/** What makes people happy or not, in the happiness window (see mood.ts). */
const moodIcon = (inner: string) =>
  `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
const MOOD_ICONS = {
  city: moodIcon('<path d="M4 20V10h6v10M10 20V5h7v15M3 20h18M13.5 9v.01M13.5 13v.01M7 14v.01"/>'),
  home: moodIcon('<path d="M4 11.5L12 5l8 6.5"/><path d="M6.5 10.5V19h11v-8.5"/>'),
  full: thingIcon(BREAD),
  health: moodIcon('<path d="M12 19.5C6 15.4 3.8 12.4 3.8 9.3A4.1 4.1 0 0 1 12 7.8a4.1 4.1 0 0 1 8.2 1.5c0 3.1-2.2 6.1-8.2 10.2z" fill="currentColor"/>'),
  food: moodIcon('<path d="M7 4v16M4.5 4v4.5a2.5 2.5 0 0 0 5 0V4M17 20v-7M17 13c-2 0-3-1.8-3-4.5S15.2 4 17 4z"/>'),
  calling: moodIcon('<path d="M12 3.500l2.500 5.300 5.800.700-4.300 4 1.100 5.700L12 16.400l-5.100 2.800L8 13.500l-4.300-4 5.800-.700z"/>'),
  hunger: moodIcon('<path d="M4.5 11h15a7.5 7.5 0 0 1-15 0z"/><path d="M9 20h6"/>'),
  starved: moodIcon('<path d="M12 4v16M7 9h10"/>'),
  foreign: moodIcon('<path d="M7 21V4M7 5h11l-3 3.5 3 3.5H7"/>'),
};

/** Those born for each work (see callings.ts): one of them, and many. */
const CALLED: Record<Calling, [one: string, many: string]> = {
  transport: ['перевізник', 'перевізники'],
  build: ['будівельник', 'будівельники'],
  army: ['солдат', 'солдати'],
  farm: ['фермер', 'фермери'],
  sawmill: ['лісоруб', 'лісоруби'],
  mill: ['мельник', 'мельники'],
  bakery: ['пекар', 'пекарі'],
  port: ['рибалка', 'рибалки'],
  mine: ['шахтар', 'шахтарі'],
  smithy: ['коваль', 'ковалі'],
  district: ['керівник управи', 'керівники управ'],
};
/** How many of those without the work they were born for are named in the happiness window: the most numerous. */
const CALLED_NAMED = 3;

/** The figures of a city in its town hall's window. */
type Figure = 'people' | 'homes' | 'joy' | 'food' | 'made' | 'goods';
const GEAR_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M13.500 9.500L5 18a1.800 1.800 0 0 0 2.600 2.600l8.400-8.600"/><path d="M11 6.500l3-3 6.500 6.500-3 3z"/></svg>';
const JOY_ICON = moodIcon('<path d="M8.500 9v.01M15.500 9v.01M7 13.600c1.100 2.500 2.900 3.700 5 3.700s3.900-1.200 5-3.700"/>');
/** The change of a number of people, with its sign. */
const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');
/** All the food ready to eat, of every kind. */
const totalFood = (f: Foods) => f.bread + f.fish + f.potatoes + f.meat;
/** How happiness of `joy` percent tells on how often children are born (see birthPace). */
const birthsText = (joy: number) => `Народжуваність <b>×${String(Math.round(birthPace(joy) * 10) / 10).replace('.', ',')}</b>. На ${EVEN_JOY}% щастя вона ×1, вище росте, нижче падає.`;
const netOf = (g: Growth) => g.born - g.aged - g.starved;
/** How long the food ready to eat lasts (real hours), when each eats one every FULL. */
const foodLasts = (food: number, people: number) => (people ? (food * FULL) / 3600 / people : 0);

/** Food ready to eat, by kind. */
type Foods = { bread: number; fish: number; potatoes: number; meat: number };

/** What the food ready to eat is, of the four kinds there are. */
function foodKindsText(foods: Foods): string {
  const names = [foods.bread && 'хліб', foods.fish && 'риба', foods.potatoes && 'картопля', foods.meat && "м'ясо"].filter(Boolean);
  return names.length ? `є ${names.join(', ')}` : 'готової немає';
}

/** What the game UI needs from the map view. */
export interface MapView {
  /** Where an animal was just drawn (see MapRenderer.animalSpot); null while it is not in view. */
  animalSpot(key: string): ReturnType<MapRenderer['animalSpot']>;
  /** It is that one of a pasture that is to be slaughtered at a place (see MapRenderer.pickToKill). */
  pickToKill(key: string, at: { x: number; y: number }): void;
  /** CSS pixels per cell. */
  zoom(): number;
  /** The point of the map under a screen point, in cells (whole numbers at cell corners; x may be off by whole turns of the world). */
  worldAt(x: number, y: number): { x: number; y: number };
  /** Redraws the map and refreshes the info card. */
  refresh(): void;
  /** Zooms in to `zoom` around a screen point. */
  zoomInAt(x: number, y: number, zoom: number): void;
  /** Flies to a cell's centre at `zoom`. */
  flyTo(col: number, row: number, zoom: number, duration?: number): void;
  /** Pans so a cell shows clear of a panel that covers part of the screen. */
  reveal(col: number, row: number, cover: DOMRect, room?: number): void;
}

/** Who holds a cell. */
export interface Owner {
  name: string;
  nick: string;
  color: string;
  inner: string;
  /** The cell is under the country's town hall. */
  onHall: boolean;
  /** It is the player's own. */
  mine: boolean;
}

/** What the info panel says of a cell: what is on it (null: bare land or water, as the map shows), more about it, and whose it is (null: nobody's). */
export interface CellInfo {
  what: string | null;
  detail: string | null;
  owner: Owner | null;
}

/** A button beside a picked cell: its words, whether it is the main one, and what it does. */
export interface CellAction {
  label: string;
  primary?: boolean;
  /** It kills or robs: red. */
  danger?: boolean;
  /** A picture before the words. */
  icon?: string;
  run: () => void;
}

/** The button that opens a building's window, by what the building is. */
/** How often the steward looks whether people starve in other countries (milliseconds). */
const GIFTS_EVERY = 60_000;

/** What this device remembers under a name, where it may. */
function stored(name: string): string | null {
  try {
    return localStorage.getItem(name);
  } catch {
    return null;
  }
}
function keep(name: string, value: string): void {
  try {
    localStorage.setItem(name, value);
  } catch {
    // Not remembered, then.
  }
}

/** The day `t` was, as the log heads it. */
function dayName(t: number, now: number): string {
  const day = new Date(t).toDateString();
  const today = new Date(now);
  if (day === today.toDateString()) return 'Сьогодні';
  today.setDate(today.getDate() - 1);
  if (day === today.toDateString()) return 'Вчора';
  return new Date(t).toLocaleDateString('uk', { day: 'numeric', month: 'long' });
}

/** "о 18:40", with the day when it is another one than today. */
function whenText(t: number, now: number): string {
  const date = new Date(t);
  const clock = `${date.getHours() === 11 ? 'об' : 'о'}\u00a0${date.toLocaleTimeString('uk', { hour: '2-digit', minute: '2-digit' })}`;
  return date.toDateString() === new Date(now).toDateString() ? clock : `${date.toLocaleDateString('uk', { day: 'numeric', month: 'long' })} ${clock}`;
}

/** The answers to an offer, and what the moves of relations.ts are called on their buttons. */
const ANSWERS: readonly Move[] = ['accept', 'refuse', 'withdraw'];
const MOVE_NAMES: Record<Move, string> = {
  war: 'Оголосити війну',
  'offer-peace': 'Запропонувати мир',
  'offer-ally': 'Запропонувати союз',
  accept: 'Погодитись',
  refuse: 'Відмовити',
  withdraw: 'Скасувати',
  leave: 'Розірвати союз',
};

/** What is being pulled down, as the question before it names it. */
const RAZE_WHAT: Record<string, string> = { home: 'будинок', farm: 'ферму', sawmill: 'лісопилку', mill: 'млин', bakery: 'пекарню', port: 'рибацький пірс', barracks: 'казарму', mine: 'шахту', smithy: 'кузню', district: 'управу' };
const BUILDING_LABELS: Record<string, string> = {
  home: 'Будинок',
  farm: 'Ферма',
  sawmill: 'Лісопилка',
  mill: 'Млин',
  bakery: 'Пекарня',
  port: 'Рибацький пірс',
  barracks: 'Казарма',
  mine: 'Шахта',
  smithy: 'Кузня',
  district: 'Управа',
};
/** An animal as the map shows it, small, for its pasture's section. */
const animalPictures = new Map<string, string>();
function animalPicture(species: number, kin: number): string {
  const name = `${species}/${kin}`;
  let picture = animalPictures.get(name);
  if (picture === undefined) {
    const canvas = document.createElement('canvas');
    canvas.width = 144;
    canvas.height = 96;
    const ctx = canvas.getContext('2d')!;
    ctx.translate(64, 48);
    paintAnimal(ctx, species, kin, 1, 175);
    picture = `<img class="animal-picture" src="${canvas.toDataURL()}" alt="" width="54" height="36">`;
    animalPictures.set(name, picture);
  }
  return picture;
}
/** Hours as the pasture's section says them: "3,5 год". */
const hoursText = (h: number) => `${String(Math.round(h * 10) / 10).replace('.', ',')} год`;
/** Where each kind of animal lives. */
const LAND_OF = ['трава', 'пустеля', 'тундра', 'гори'];
/** What a kind that carries is like on the way. */
const GAIT: Record<number, string> = {
  [HORSE]: 'найшвидший, а надто дорогою',
  [CAMEL]: 'повільний, рідко відпочиває',
  [REINDEER]: 'сніг не сповільнює',
  [LLAMA]: 'гори й бездоріжжя не заважають',
};

/** The least time between two things a raid takes (seconds); each waits until the thieves picked the last one up. */
export const STEAL_EVERY = 15;
/** An offer of a trade warehouse as the player puts it together: `id` '' for a new one, `pick` which of its two things is being picked. */
interface OfferDraft extends Offer {
  pick: 'g' | 'w' | null;
}
/** Said where a trade warehouse can not be walked to. */
const NO_WAY = 'Ваші люди сюди не дійдуть: задалеко, або шлях перегороджує вода чи гори.';
/** A carrier alone, as the map shows them. */
const WALK_PICTURE = `<svg class="animal-picture" viewBox="0 0 54 36" aria-hidden="true"><circle cx="27" cy="18" r="10" fill="${JOB_COLORS[TRANSPORT]}" stroke="#ffffff" stroke-width="2.5"/></svg>`;
/** Least time (milliseconds) between looking for the way to a trade warehouse again after something was built. */
const WAY_AGAIN = 10_000;

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const NO_TILES: number[] = [];

/** The number by a job's slider, with what the leader added ("+12") or took ("−3") at its end in the leader's purple. */
const ledPart = (text: string): string => text.replace(/[+−]\d+$/, '<span class="job-led">$&</span>');

/**
 * The game around the map: choosing a place and founding a country, the
 * population counter, the build window, the windows of the town hall and the
 * buildings, and the admin's wipe. Map drawing and input stay in main.ts,
 * which asks this for the scene and passes taps on.
 */
/** Another country's hall and land, as a hall's people go round it. */
type OtherLand = { col: number; row: number; land?: Uint8Array | null };

export class GameUi {
  private readonly lookup: MapLookup;
  private readonly banner = byId('banner');
  private readonly surveyHint = byId('survey-hint');
  private bannerText = '';
  private bannerMode: Mode = 0;
  private readonly popButton = byId<HTMLButtonElement>('pop');
  private readonly popCount = byId('pop-count');
  private readonly housedButton = byId<HTMLButtonElement>('housed');
  private readonly housedCount = byId('housed-count');
  private readonly clockButton = byId<HTMLButtonElement>('clock');
  private readonly clockTime = byId('clock-time');
  private readonly happyButton = byId<HTMLButtonElement>('happy');
  private readonly happyCount = byId('happy-count');
  private readonly foodButton = byId<HTMLButtonElement>('food');
  private readonly foodCount = byId('food-count');
  private readonly dock = byId('dock');
  private readonly wipeButton = byId<HTMLButtonElement>('player-wipe');
  private readonly sheet = byId<HTMLFormElement>('found');
  private readonly wheel: ColorWheel;
  private readonly targets = [...document.querySelectorAll<HTMLButtonElement>('[data-color-target]')];
  private readonly sample = byId('found-sample');
  private readonly nameInput = byId<HTMLInputElement>('found-name');
  private readonly cityInput = byId<HTMLInputElement>('found-city');
  private readonly hallCity = byId<HTMLInputElement>('hall-city');
  private readonly hallCityError = byId('hall-city-error');
  private readonly foundError = byId('found-error');
  private readonly foundSubmit = byId<HTMLButtonElement>('found-submit');
  private readonly buildModal = byId('build');
  private readonly wipeModal = byId('wipe');
  private readonly wipeConfirm = byId<HTMLButtonElement>('wipe-confirm');
  private readonly toastBox = byId('toast');
  private readonly zoneButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-zone]')];
  private readonly hallModal = byId('hall');
  private readonly moodModal = byId('mood');
  private readonly townsModal = byId('towns');
  private readonly popGrows = byId('pop-grows');
  /** The figure of the town hall window that is opened to show what makes it up. */
  private figureOpen: Figure | null = null;
  /** How each city's people are to change in a day of the game, and when that was reckoned. */
  private readonly growths = new Map<string, { at: number; growth: Growth | null }>();
  private readonly hallJobs: { job: Job; row: HTMLElement; input: HTMLInputElement | null; meter: HTMLElement | null; value: HTMLElement }[] = [];
  private readonly doneButton = byId<HTMLButtonElement>('mode-done');
  private readonly cutBox = byId('cut');
  private readonly cutName = byId('cut-name');
  private readonly cutCaption = byId('cut-caption');
  private readonly cutSkip = byId<HTMLButtonElement>('cut-skip');
  private readonly logisticsButton = byId<HTMLButtonElement>('logistics');
  private readonly roofsButton = byId<HTMLButtonElement>('roofs');
  private readonly rotateButton = byId<HTMLButtonElement>('farm-rotate');
  private readonly placeButton = byId<HTMLButtonElement>('farm-place');
  private readonly placeModal = byId('place');
  private readonly placeTitle = byId('place-title');
  private readonly placeSub = byId('place-sub');
  private readonly placeBody = byId('place-body');
  private readonly awayModal = byId('away-report');
  private readonly awaySub = byId('away-report-sub');
  private readonly awayBody = byId('away-report-body');
  private readonly hallSteward = byId('hall-steward');
  private readonly hallStewardToggle = byId<HTMLButtonElement>('hall-steward-toggle');
  /** Roofs on (the usual), or off to see who is inside the buildings. */
  private roofs = readRoofs();
  /** Logistics overlay on: shows all dashed links, warehouse capacities, and full-yard warnings. */
  private logisticsOn = false;
  /** Active map-pick binding target (workplace anchor or warehouse id). */
  private bindPick: { key: string; anchor: number; storeId: number; returnAnchor: number } | null = null;
  /** The animal picked on the map, if one is: what can be done with it shows beside it. */
  animal: AnimalId | null = null;
  /** Everyone's people, walking about. */
  private readonly sim: Sim;
  /** What lies in each hall's player's ruins where its people reach it, and what it was worked out from (see lootOf). */
  private readonly loots = new Map<string, { hall: { col: number; row: number }; from: { key: string; items: Items | null | undefined }[]; loot: Loot | null }>();
  /** The founding cutscene playing: for which hall and country, and when it ends at the latest (server milliseconds). */
  private cutscene: { key: string; name: string; city: string; until: number } | null = null;
  /** The hall whose window is open. */
  private hallShown: Hall | null = null;
  /** Jobs the player has set and not yet seen come back from the server. */
  private pendingJobs: { hall: Hall; jobs: Jobs } | null = null;
  private jobsTimer = 0;

  /** Where the new country's hall will stand, while the found sheet is open. */
  private candidate: Cell | null = null;
  /** A refused place, shown in red while its toast is up (touch screens have no hover). */
  private refused: Cell | null = null;
  /** The new country's border colours, and which side the wheel is editing. */
  private colors: BorderColors = randomBorderColors();
  private editing: keyof BorderColors = 'outer';
  private halls: HallDraw[] = [];
  /** Towns of countries that died out, to draw falling apart, and how far each has (with whether its last people still lie there): the map is drawn again when that changes. */
  private ruinList: RuinDraw[] = [];
  private ruinLook = '';
  private markerList: Marker[] = [];
  private founding = false;
  private uid: string | null = null;
  private welcomed = false;
  private toastTimer = 0;
  private lastFocus: HTMLElement | null = null;
  /**
   * The tool in hand: which zone a drag on the map marks (3 lays road, 5
   * marks a farm's fields), 4 when a tap places a farm, or 0 when the map
   * moves as usual.
   */
  private zoneMode: Mode = 0;
  /** The material the player picked to build of (see looks.ts), kept between visits. */
  private materialPick = pickedMaterial();
  private readonly materialBar = byId('material-bar');
  /** The farm being placed: lying wide (3 × 2) or standing tall (2 × 3), and the cell picked for its middle. */
  private farmWide = false;
  /** The side of the shore a port being placed is fastened to (0 north, 1 east, 2 south, 3 west). */
  private portShore = 2;
  /** A mill or a bakery of any size being placed: its size in cells, as last drawn out (2 × 2 at first), and the side its door is on. */
  private workSize: [number, number] = [1, 1];
  private workDoor = 2;
  /** The bakery an oven is being placed in (OVEN_MODE): its hall and north-west cell; the cell of it picked (-1: none yet); and the oven's working side. */
  private ovenOf: { key: string; anchor: number } | null = null;
  private ovenAt = -1;
  private ovenSide = 2;
  /** The turn button's own picture, put back once it no longer moves a door. */
  private rotateIcon: string | null = null;
  /** The working building whose door is being moved (DOOR_MODE): its hall and north-west cell. */
  private doorOf: { key: string; anchor: number } | null = null;
  /** Where along its side the door of the mill, bakery or farm being placed goes, in half cells (see StoreData.doors); undefined, in the middle. */
  private workDoorPos: number | undefined = undefined;
  private surveyAt: Cell | null = null;
  private farmAt: Cell | null = null;
  /** What is sown where fields are marked to sow: potatoes, or wheat. */
  private sowPotato = false;
  /** The farm (its north-west cell, around the player's hall) whose fields are being marked, or marked to sow. */
  private fieldFarm = -1;
  /** The working building whose work zone is being marked (AREA_MODE): its hall and north-west cell. */
  private areaOf: { key: string; anchor: number } | null = null;
  /** The warehouse the warehouse tool makes bigger (its number), or 0 when it marks a new one. */
  private storeTarget = 0;
  /** Which warehouse each cell of a hall's warehouse ground belongs to, worked out once per change of its zones or warehouses. */
  private storeIdCache = new Map<string, { zones: ZoneGrid | null; stores: StoreData | null; ids: Uint8Array }>();
  /** The home or farm whose window is open: its hall and north-west cell. */
  /** The building whose window is open (by its north-west cell), whether its seed chooser shows (`herd`: that of the animals of its n-th pasture, `pen` the pasture that was tapped), and whether a warehouse's split of its room shows; or (`res`) a cell with trees or wild wheat. */
  private placeShown: { key: string; anchor: number; choose?: boolean; herd?: number; pen?: number; split?: boolean; res?: boolean; windows?: boolean; raze?: boolean; build?: boolean; more?: boolean; pick?: number; offer?: OfferDraft } | null = null;
  /** The storey of a home looked into with the roofs off (see Scene.floor), until the roofs go back on. */
  private floorPick: { hall: string; anchor: number; floor: number } | null = null;
  /** The place window is left as it is until then (performance.now()): a slider in it is being moved. */
  private slideUntil = 0;
  /** A raid's write is on its way: the next waits for it. */
  private raidBusy = false;
  /** What each hall's town was told of its player's raid, kept while it stays the same. */
  /** Whether the warehouse being marked is to be one for trade. */
  private storeTrade = false;
  /** One step of a deal at a time is stored (see runDeals); the ways to where countries trade, and what their towns were last told of their deals; deals the player was told about already. */
  private dealBusy = false;
  /** When the steward next looks for a country to give food to (server milliseconds). */
  private giftsAt = 0;
  private readonly tradeWays = new Map<string, { from: unknown[]; at: number; way: TownDeal['way'] }>();
  private readonly dealData = new Map<string, readonly TownDeal[]>();
  private readonly dealsTold = new Set<string>();
  /** The boards over trade warehouses, worked out a few times a second. */
  private signs: { at: number; list: readonly TradeSign[] } = { at: -Infinity, list: [] };
  /** Who robs each hall's country, as its people have it (see TownData.alarms). */
  private readonly alarmData = new Map<string, readonly Alarm[]>();
  private readonly raidData = new Map<string, { cell: number; waiting: number }>();
  /** Things stolen that thieves picked up here, not to be picked up twice while the database catches up. */
  private readonly lootTaken = new Set<string>();
  /** Raids on the player's country they were told of. */
  private readonly robbedSeen = new Set<string>();
  /** The cities opened or closed in the happiness window by the player, by their hall. */
  private readonly moodOpen = new Map<string, boolean>();
  /** Sections of the town hall window opened: the working buildings (under «Робітники») and the warehouses. */
  private readonly folds = { work: false, stores: false };
  /** The numbers planned for things switched off since the page opened, by hall, building and kind: a switch turned back on brings them back. */
  private readonly planBefore = new Map<string, number>();
  /** The parts of the panel at the top of a working building's window folded away, for all of them alike; remembered. */
  private readonly workFolds = readWorkFolds();
  /**
   * The rectangle being dragged out, and whether it clears the zone (it
   * started on a cell that has it); for road, every cell the drag went over.
   */
  private dragZone: { start: Cell; end: Cell; erase: boolean; cells: Cell[] } | null = null;
  /** Where on the screen a drag drawing out a building of any size started (a tap there may move its door instead). */
  private dragFrom = { x: NaN, y: NaN };
  /** Per hall, other countries' built road its people may walk (see roadsOf), and what it was worked out from. */
  /** What other countries took past each hall's border (see gone.ts), and what that was worked out from; and the hall's own counts together with it. */
  private goneCache = new Map<string, { from: unknown[]; gone: Gone | null }>();
  private takenCache = new Map<string, { from: unknown[]; taken: Taken }>();
  private roadsCache = new Map<string, { from: unknown[]; list: readonly (readonly [number, number])[] | null; cells: ReadonlySet<number> }>();
  private othersCache = new Map<string, { list: OtherLand[]; halls: number; ways: unknown }>();

  constructor(
    private readonly game: Game,
    private readonly land: LandMask,
    private readonly view: MapView,
  ) {
    paintThingIcons();
    this.war = new WarRoom({
      game,
      // One of another country out of view stands still: the database knows better.
      town: (key) => {
        const town = this.sim.peek(key);
        const hall = town && game.halls.get(key);
        return hall && (game.holds(hall) || town.steppedAt > game.now() - 10_000) ? town : null;
      },
      code: (col, row) => land.byte(col, row) % CODES,
      adults: (hall) => this.peopleOf(hall).adults,
      jobs: (hall) => this.jobsOf(hall),
      posts: (hall) => this.garrisonsOf(hall),
      commanders: (hall) => commanded(layoutOf(game.zonesOf(hall)), game.plansOf(hall)?.plans, null),
      toast: (text, error, ms) => this.toast(text, error, ms),
      open: (modal) => this.openModal(modal),
      close: (modal) => this.closeModal(modal),
      lot: (hall) => this.lotOf(hall),
      cityName,
      occupied: () => this.modalOpen,
      when: (t) => whenText(t, game.now()),
      look: (kind) => ITEM_LOOKS[kind],
      changed: () => {
        this.war.show();
        this.showLog();
      },
    });
    byId('food-icon').innerHTML = thingIcon(BREAD);
    this.lookup = {
      code: (col, row) => land.byte(col, row) % CODES,
      isDetailed: (col, row) => land.isDetailed(col, row),
    };
    // Finished building sites, felled trees, things moved about and time away caught up on are stored by their owner's browser.
    const hallOf = (key: string) => this.game.halls.get(key);
    this.sim = new Sim(this.lookup.code, {
      complete: (key, changes) => {
        const hall = hallOf(key);
        // What the building took up was handed over just before: stored first, so nothing is built for free.
        this.game.flushItems();
        if (hall) this.game.completeSite(hall, changes).catch((error) => console.error(error));
      },
      storey: (key, anchor, by) => {
        const hall = hallOf(key);
        // What the storey took up was handed over just before: stored first, so nothing is built for free.
        this.game.flushItems();
        if (hall) this.game.storeyBuilt(hall, anchor, by).catch((error) => console.error(error));
      },
      oven: (key, anchor, k, built, material) => {
        const hall = hallOf(key);
        // The stones it took up (or gave back) were handed over just before: stored first, so nothing is built for free.
        this.game.flushItems();
        if (hall) this.game.ovenBuilt(hall, anchor, k, built, material).catch((error) => console.error(error));
      },
      order: (key, orders) => {
        const hall = hallOf(key);
        if (!hall) return;
        this.game.placeOrders(hall, orders).then(
          () => this.orderedNote(hall, orders),
          (error) => console.error(error),
        );
      },
      mined: (key, anchor, state, drowned) => {
        const hall = hallOf(key);
        if (!hall) return;
        this.game.setMine(hall, anchor, state).catch((error) => console.error(error));
        if (!this.game.holds(hall)) return;
        if (state === FLOODED) this.toast(`Шахту затопило!${drowned ? ` ${wordFor(drowned, 'Потонула', 'Потонули', 'Потонуло')} ${drowned} ${wordFor(drowned, 'людина', 'людини', 'людей')}.` : ''}\nЇї робітники відкачають воду.`, true, 8000);
        else if (state === DRAINED) this.toast('Воду з шахти відкачано.\nЇї більше не затопить.', false, 5600);
      },
      surveyed: (key, cell) => {
        const hall = hallOf(key);
        if (!hall) return;
        this.game.setSurvey(hall, cell, true).catch((error) => console.error(error));
        if (this.game.holds(hall)) this.toast('Розвідку закінчено.\nНатисніть «Геологічна розвідка», щоб побачити, що під землею.', false, 6000);
      },
      // Trees and boulders as the map shows them: none until the land there has loaded in full.
      grown: (col, row) => (land.isDetailed(col, row) ? treeCount(wrapCol(col), row, land.byte(col, row)) : 0),
      fell: (key, index, grown) => {
        const hall = hallOf(key);
        if (hall) this.game.fellTree(hall, index, grown, this.goneOf(hall)?.felled[index]).catch((error) => console.error(error));
      },
      rocks: (col, row) => {
        if (!land.isDetailed(col, row)) return 0;
        const c = wrapCol(col);
        const byte = land.byte(col, row);
        return rockCount(c, row, byte, treeCount(c, row, byte));
      },
      mine: (key, index, rocks) => {
        const hall = hallOf(key);
        if (hall) this.game.mineStone(hall, index, rocks, this.goneOf(hall)?.mined[index]).catch((error) => console.error(error));
      },
      dig: (key, index, trees) => {
        const hall = hallOf(key);
        if (hall) this.game.digSapling(hall, index, trees, this.goneOf(hall)?.dug[index]).catch((error) => console.error(error));
      },
      grove: (key, text) => {
        const hall = hallOf(key);
        if (hall) this.game.saveGrove(hall, text);
      },
      folk: (key, text) => {
        const hall = hallOf(key);
        if (hall) this.game.saveFolk(hall, text);
      },
      meals: (key, text) => {
        const hall = hallOf(key);
        if (hall) this.game.saveMeals(hall, text);
      },
      herds: (key, text) => {
        const hall = hallOf(key);
        if (hall) this.game.saveHerds(hall, text);
      },
      deeds: (key, changes) => {
        const hall = hallOf(key);
        if (hall) this.game.saveDeeds(hall, changes);
      },
      made: (key, text) => {
        const hall = hallOf(key);
        if (hall) this.game.saveMade(hall, text);
      },
      // The last of the player's people died: their country falls into ruins, and they may found a new one.
      fallen: (key, at) => {
        const hall = hallOf(key);
        if (!hall || !this.game.ruinsReady) return;
        this.game.markFallen(hall, at);
        this.toast('Ваш народ вимер. Без людей місто занепадає й за кілька днів стане руїнами. Оберіть місце й заснуйте нову країну.', true, 9000);
      },
      items: (key, items) => {
        const hall = hallOf(key);
        if (hall) this.game.saveItems(hall, items);
      },
      clock: (key) => {
        const hall = hallOf(key);
        if (hall) this.game.saveClock(hall);
      },
      crops: (key, text) => {
        const hall = hallOf(key);
        if (hall) this.game.saveCrops(hall, text);
      },
      caughtUp: (key, after) => {
        const hall = hallOf(key);
        if (!hall) return;
        // What others took is theirs to count: only what the people here took meanwhile is stored.
        const { game } = this;
        const taken = this.takenOf(hall);
        this.game.saveCatchUp(hall, {
          ...after,
          felled: ownCount(after.felled, taken.felled, game.felledOf(hall)),
          mined: ownCount(after.mined, taken.mined, game.minedOf(hall)),
          dug: after.dug && ownCount(after.dug, taken.dug, game.dugOf(hall)),
        });
      },
      seats: (key, active, at) => {
        const hall = hallOf(key);
        if (!hall) return;
        const before = hall.land;
        this.game.saveSeats(hall, active, at * 1000);
        this.tellSeats(hall, before);
      },
      ways: (key, chunk, text) => {
        const hall = hallOf(key);
        if (hall) this.game.saveWayChunk(hall, chunk, text);
      },
      gather: (key, marks) => {
        const hall = hallOf(key);
        if (hall) this.game.saveGatherDone(hall, marks);
      },
      // Something picked up in the player's ruins: what lies there now.
      loot: (_key, ruinKey, items) => this.game.saveRuinItems(ruinKey, items),
      steal: (key) => this.stealOne(key),
      deal: (key, id, paid, taken) => {
        const hall = hallOf(key);
        const deal = hall && [...this.game.boughtBy(hall)].find((d) => d.id === id);
        if (!deal) return;
        // As soon as everyone has made their step: what is shown goes with it.
        queueMicrotask(() => {
          const town = this.sim.peek(key);
          this.game.saveDeal(hall, deal, paid, taken, town?.caughtUp ? town.liveText(this.game.now()) : null).catch((error) => console.error(error));
        });
      },
      // While time away is lived through, the town takes up what its people just stored, as it would between frames.
      data: (key) => {
        const hall = hallOf(key);
        const data = hall ? this.townData(hall) : null;
        return data ? { data, land: this.land.version } : null;
      },
      away: (key, seconds, report) => {
        if (key !== this.game.myHall?.key) return;
        if (report && this.shouldShowAwayReport(seconds, report)) {
          this.showAwayReport(seconds, report);
        } else if (seconds >= 60 && !this.borderNews()) {
          this.toast(`Поки вас не було (${awayText(seconds)}), люди працювали далі.`, false, 5200);
        }
      },
      catchUpAsync: (away, seconds, onProgress) => runOfflineAsync(away, seconds, onProgress),
      // Where everyone was when this page last closed, so they carry on from there.
      lastLive: (key) => {
        const hall = hallOf(key);
        return hall ? this.game.lastLive(hall) : null;
      },
      saved: (key) => {
        const uid = this.game.user?.uid;
        if (!uid) return null;
        try {
          const text = localStorage.getItem(townStateKey(uid, key));
          return text ? (JSON.parse(text) as TownState) : null;
        } catch {
          return null;
        }
      },
    });
    this.wheel = new ColorWheel(byId<HTMLCanvasElement>('found-wheel'), byId<HTMLInputElement>('found-light'), (hsv) => {
      this.colors = { ...this.colors, [this.editing]: hsvToHex(hsv) };
      this.showColors();
      this.view.refresh();
    });
    for (const target of this.targets) {
      target.addEventListener('click', () => this.editSide(target.dataset.colorTarget as keyof BorderColors));
    }
    this.editSide('outer');
    this.buildCategories();

    this.sheet.addEventListener('submit', (e) => {
      e.preventDefault();
      void this.found();
    });
    byId('found-cancel').addEventListener('click', () => this.closeSheet());
    this.nameInput.addEventListener('input', () => (this.foundError.hidden = true));
    this.cityInput.addEventListener('input', () => (this.foundError.hidden = true));
    this.hallCity.addEventListener('input', () => (this.hallCityError.hidden = true));
    byId('hall-city-form').addEventListener('submit', (event) => {
      event.preventDefault();
      void this.nameCity();
    });

    this.banner.addEventListener('click', () => this.openBanner(!this.banner.classList.contains('open')));
    // A message opened to be read stays until it is tapped again.
    this.toastBox.addEventListener('click', () => {
      if (this.toastBox.classList.contains('open')) this.hideToast();
      else {
        clearTimeout(this.toastTimer);
        openNote(this.toastBox, true);
      }
    });
    byId('build-open').addEventListener('click', () => {
      this.setZoneMode(0);
      this.openModal(this.buildModal);
      this.refreshBuildList?.();
    });
    for (const button of this.zoneButtons) {
      const kind = Number(button.dataset.zone) as Mode;
      button.addEventListener('click', () => {
        if (kind === SURVEY_MODE && !this.game.minesReady) {
          this.toast('Розвідка поки не працює: сервер гри ще не оновлено.', true);
          return;
        }
        this.setZoneMode(this.zoneMode === kind ? 0 : kind);
        // Marking cells to gather from: say at once if nobody would.
        const hall = this.game.myHall;
        if (kind === GATHER_MODE && this.zoneMode === GATHER_MODE && hall) this.needGatherers(hall);
      });
    }
    this.doneButton.addEventListener('click', () => {
      // Done marking fields or where a building works, or picking a logistics bind: back to its window.
      const mode = this.zoneMode;
      const area = this.areaOf;
      const pick = this.bindPick;
      const door = this.doorOf;
      const oven = this.ovenOf;
      const back =
        mode === DOOR_MODE && door
          ? door.anchor
          : (mode === OVEN_MODE || grazing(mode)) && oven
          ? oven.anchor
          : mode === FIELD_MODE || mode === SOW_MODE
          ? this.fieldFarm
          : mode === AREA_MODE && area
            ? area.anchor
            : pickingBind(mode) && pick
              ? pick.returnAnchor
              : -1;
      const key = mode === AREA_MODE ? area?.key : pickingBind(mode) ? pick?.key : mode === DOOR_MODE ? door?.key : mode === OVEN_MODE || grazing(mode) ? oven?.key : this.game.myHall?.key;
      this.setZoneMode(0);
      const hall = key ? this.game.halls.get(key) : undefined;
      if (back >= 0 && hall) this.openPlace(hall, back);
    });
    this.rotateButton.addEventListener('click', () => {
      if (this.zoneMode === OVEN_MODE) this.ovenSide = (this.ovenSide + 1) % 4;
      else if (this.zoneMode === PORT_MODE) this.portShore = (this.portShore + 1) % 4;
      else if (this.anySize()) {
        this.workDoor = (this.workDoor + 1) % DOORS;
        this.workDoorPos = undefined;
      }
      else this.farmWide = !this.farmWide;
      this.updateFarmTools();
      this.updateBanner();
      this.view.refresh();
    });
    this.placeButton.addEventListener('click', () => (this.zoneMode === OVEN_MODE ? this.placeOven() : this.zoneMode === SURVEY_MODE ? this.placeSurvey() : this.placeBuilding()));
    byId('place-close').addEventListener('click', () => this.closePlace());
    this.logisticsButton.addEventListener('click', () => this.toggleLogistics());
    this.showLogistics();
    this.roofsButton.addEventListener('click', () => this.toggleRoofs());
    this.showRoofs();
    this.cutSkip.addEventListener('click', () => this.skipCutscene());
    byId('build-close').addEventListener('click', () => this.closeModal(this.buildModal));
    this.wipeButton.addEventListener('click', () => this.openModal(this.wipeModal));
    byId('wipe-cancel').addEventListener('click', () => this.closeModal(this.wipeModal));
    this.wipeConfirm.addEventListener('click', () => void this.wipe());
    byId('hall-close').addEventListener('click', () => this.closeHall());
    // Jobs set, and things moved about, just before the page closes are still stored.
    window.addEventListener('pagehide', () => {
      this.saveNow();
      this.leave();
    });
    // Where everyone is, kept in the browser as the page is hidden or closed (and now and then besides), to carry on from when it opens again.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'hidden') {
        this.game.here();
        return;
      }
      this.keepTown();
      // A phone puts the page to sleep: whoever looks at the country goes on with it. On a computer it goes on in the background.
      if (matchMedia('(pointer: coarse)').matches) this.leave();
    });
    window.addEventListener('pageshow', () => this.game.here());
    // The player may have the game open elsewhere too: it is this page that runs their country once they touch it.
    for (const kind of ['pointerdown', 'keydown', 'wheel', 'focus']) window.addEventListener(kind, () => this.game.here(), { capture: true, passive: true });
    // Hints go under the counters, in as many rows as those take.
    const counters = this.popButton.parentElement!;
    new ResizeObserver(() => document.body.style.setProperty('--counters', `${counters.offsetHeight || 40}px`)).observe(counters);
    for (const button of [this.popButton, this.clockButton, this.housedButton, this.foodButton]) button.addEventListener('click', () => this.openTowns());
    byId('towns-close').addEventListener('click', () => this.closeModal(this.townsModal));
    byId('towns-list').addEventListener('click', (e) => {
      const hall = this.game.halls.get((e.target as HTMLElement).closest<HTMLElement>('[data-city]')?.dataset.city ?? '');
      if (!hall) return;
      this.closeModal(this.townsModal);
      this.view.flyTo(hall.col, hall.row, HALL_VIEW_ZOOM, 900);
      this.openHall(hall);
    });
    // What is built, looked at or bought is the business of the city in view: these buttons turn to it first.
    for (const button of [this.dock, this.chainsOpen, this.buyOpen]) button.addEventListener('click', () => this.turnToSeen(), { capture: true });
    this.happyButton.addEventListener('click', () => {
      this.setZoneMode(0);
      this.showMood();
      this.openModal(this.moodModal);
    });
    byId('mood-close').addEventListener('click', () => this.closeModal(this.moodModal));
    this.buildJobs();
    // The player's own people keep working while their cities are out of view.
    let ticks = 0;
    window.setInterval(() => {
      if (this.game.status === 'ready') for (const hall of this.game.myCities) this.townOf(hall);
      this.wakeSellers();
      if (++ticks % 12 === 0) this.keepTown();
      // People are born, grow up and die by themselves: counted again every second.
      const count = ticks % 4 === 0;
      if (count) {
        this.showPopulation();
        this.showChains();
        this.showGift();
        this.showRelation();
        this.showMarketplace();
        if (!this.moodModal.hidden) this.showMood();
        this.showTowns();
      }
      // Towns in ruins fall apart further as time goes by (and their last people's bodies go): drawn again then.
      if (count && this.game.ruins.size) {
        const look = this.ruinLookNow();
        if (look !== this.ruinLook) {
          this.ruinLook = look;
          this.ruinList = this.fallenTowns();
          this.view.refresh();
        }
      }
      // Countries whose player never came back are marked as fallen once nobody can be alive there.
      if (ticks % 120 === 0) this.game.markAbandoned();
      // Who is at home, and how the work goes, changes as people come and go.
      if (this.placeShown && !this.placeModal.hidden) this.showPlace();
      if (this.hallShown && !this.hallModal.hidden) {
        if (count) this.showHall(this.hallShown);
        else {
          this.showPosts(this.hallShown);
          this.showFigures(this.hallShown);
        }
      }
    }, 250);
    this.logOpen.addEventListener('click', () => {
      this.setZoneMode(0);
      this.openModal(this.logModal);
      this.showLog();
    });
    byId('log-close').addEventListener('click', () => this.closeModal(this.logModal));
    byId('log-tab-all').addEventListener('click', () => this.turnLog('all'));
    byId('log-tab-leaders').addEventListener('click', () => this.turnLog('leaders'));
    byId('log-back').addEventListener('click', () => this.turnLog('leaders'));
    this.chainsOpen.addEventListener('click', () => {
      this.setZoneMode(0);
      this.openModal(this.chainsModal);
      this.showChains();
    });
    this.buyOpen.addEventListener('click', () => this.openMarketplace());
    byId('buy-close').addEventListener('click', () => this.closeModal(this.buyModal));
    byId('buy-body').addEventListener('click', (event) => {
      const act = (event.target as Element).closest<HTMLElement>('[data-act]')?.dataset.act;
      if (!act) return;
      this.buyAction(act);
      byId('buy-body').querySelector<HTMLElement>(`[data-act="${act}"]`)?.focus({ preventScroll: true });
    });
    byId('buy-body').addEventListener('change', (event) => this.buyTyped(event.target as HTMLInputElement));
    byId('buy-body').addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && event.target instanceof HTMLInputElement) event.target.blur();
    });
    byId('gift-close').addEventListener('click', () => this.closeModal(this.giftModal));
    byId('gift-body').addEventListener('click', (event) => {
      const act = (event.target as Element).closest<HTMLElement>('[data-act]')?.dataset.act;
      if (act) this.giftAction(act);
    });
    byId('gift-body').addEventListener('input', (event) => this.giftSlide(event.target as HTMLInputElement));
    byId('gift-body').addEventListener('change', () => {
      this.slideUntil = 0;
      this.showGift();
    });
    byId('relation-close').addEventListener('click', () => this.closeModal(this.relationModal));
    byId('relation-body').addEventListener('click', (event) => {
      const act = (event.target as Element).closest<HTMLElement>('[data-act]')?.dataset.act;
      if (act) this.relationAction(act);
    });
    byId('chains-close').addEventListener('click', () => this.closeModal(this.chainsModal));
    byId('chains-body').addEventListener('click', (event) => {
      const kind = Number((event.target as Element).closest<HTMLElement>('[data-chain]')?.dataset.chain ?? 0);
      if (!kind) return;
      this.chainPicked = kind === this.chainPicked ? 0 : kind;
      this.showChains();
      byId('chains-body').querySelector<HTMLElement>(`[data-chain="${kind}"]`)?.focus({ preventScroll: true });
    });
    this.guideOpen.addEventListener('click', () => {
      this.setZoneMode(0);
      this.openModal(this.guideModal);
      this.guide.showTopics();
    });
    byId('guide-close').addEventListener('click', () => this.closeGuide());
    byId('away-report-close').addEventListener('click', () => this.closeModal(this.awayModal));
    byId('away-report-ok').addEventListener('click', () => this.closeModal(this.awayModal));
    this.hallStewardToggle.addEventListener('click', () => this.toggleSteward());
    for (const modal of [this.buildModal, this.wipeModal, this.hallModal, this.moodModal, this.placeModal, this.awayModal, this.logModal, this.chainsModal, this.giftModal, this.relationModal, this.war.window, this.buyModal, this.guideModal]) {
      modal.addEventListener('click', (e) => {
        if (e.target !== modal) return;
        if (modal === this.hallModal) this.closeHall();
        else if (modal === this.placeModal) this.closePlace();
        else if (modal === this.guideModal) this.closeGuide();
        else this.closeModal(modal);
      });
    }
  }

  /** Starts following the game state. */
  start(): void {
    this.game.subscribe(() => {
      this.sync();
      this.war.run();
    });
    this.sync();
    window.setInterval(() => {
      this.runRaids();
      this.war.run();
      this.war.show();
      this.runGifts();
      this.tellRelations();
      this.showLog();
    }, 3000);
    // Oftener: what a carrier hands over is to lie in the warehouse at once.
    window.setInterval(() => this.runDeals(), 1000);
  }

  /** Signed in, connected, and without a country yet (or theirs died out): the next tap picks a place. */
  get choosing(): boolean {
    return this.game.canFound;
  }

  /** An oven is being placed in a bakery, or a farm fitted out: its cells are drawn there. */
  get placingOven(): boolean {
    return this.zoneMode === OVEN_MODE || grazing(this.zoneMode);
  }

  /** A dialog that takes the keyboard is open. */
  get modalOpen(): boolean {
    return !this.buildModal.hidden || !this.wipeModal.hidden || !this.hallModal.hidden || !this.moodModal.hidden || !this.placeModal.hidden || !this.awayModal.hidden || !this.logModal.hidden || !this.chainsModal.hidden || !this.giftModal.hidden || !this.relationModal.hidden || !this.war.window.hidden || !this.buyModal.hidden || !this.guideModal.hidden;
  }

  /** Handles a tap on the map; true if the game used it. */
  tap(cell: Cell | null, x: number, y: number): boolean {
    if (this.cutscene) return true;
    if (pickingBind(this.zoneMode)) {
      if (cell) this.handleBindTap(cell);
      return true;
    }
    if (this.zoneMode === LURE_MODE) {
      if (cell) this.lureTap(cell);
      return true;
    }
    if (this.zoneMode === DOOR_MODE) {
      if (cell) this.doorTap(x, y);
      return true;
    }
    if (this.zoneMode === OVEN_MODE) {
      if (cell) this.ovenTap(cell);
      return true;
    }
    if (this.zoneMode === SURVEY_MODE) {
      if (cell) {
        this.surveyAt = cell;
        this.updateFarmTools();
        this.updateBanner();
        this.view.refresh();
      }
      return true;
    }
    if (placing(this.zoneMode)) {
      // Placing a farm or sawmill: a tap puts it there (to look at, before it is placed).
      if (cell) {
        this.farmAt = cell;
        // A port turns to whichever way fits there, one end at the shore, starting from the way it was.
        if (this.zoneMode === PORT_MODE) {
          for (let k = 0; k < 4 && !this.farmGrid(cell); k++) this.portShore = (this.portShore + 1) % 4;
        }
        this.updateFarmTools();
        this.updateBanner();
        this.view.refresh();
      }
      return true;
    }
    // Otherwise a tap only picks the cell: what can be done there shows beside it (see cellActions).
    if (cell && !this.choosing && !this.cutscene) {
      // In another city of theirs: it is run from now on (its hall is only picked, as things and soldiers are sent there from this one).
      const hall = this.game.myCities.length > 1 ? ownerOf(this.game.halls.values(), cell.col, cell.row) : null;
      if (hall && this.game.holds(hall) && !onHallFootprint(cell, hall)) this.turnTo(hall);
    }
    if (!this.choosing || this.founding) return false;
    // On a phone, people tap the map to put the keyboard away while naming the
    // country: that tap only closes the keyboard and leaves the place alone.
    // (A mouse click has already taken the focus off the field by now.) Only a
    // text field brings the keyboard up; after the colour wheel or the slider a
    // tap picks a new place as usual.
    const focused = document.activeElement;
    if (!this.sheet.hidden && focused instanceof HTMLInputElement && focused.type === 'text' && this.sheet.contains(focused)) {
      focused.blur();
      return true;
    }
    if (this.view.zoom() < CHOOSE_MIN_ZOOM) {
      this.view.zoomInAt(x, y, CHOOSE_ZOOM);
      return true;
    }
    if (!cell) return true;
    // A tap on the chosen town hall itself keeps the place as it is.
    if (this.candidate && onHallFootprint(cell, this.candidate)) return true;
    const problem = this.problemAt(cell);
    if (problem) {
      this.refused = this.candidate ? null : cell;
      this.toast(problem, true);
      this.view.refresh();
      return true;
    }
    this.openSheet(cell);
    return true;
  }

  /**
   * What can be done with a picked cell, shown as buttons right beside it: a
   * town hall or a building opens its window, trees, boulders or wild wheat
   * of the player's own reach are gathered (or no more) at once, or the whole
   * area marked, or their window opened for more.
   */
  cellActions(cell: Cell): CellAction[] {
    if (this.choosing || this.cutscene || this.game.status !== 'ready' || this.zoneMode) return [];
    const hall = hallAt(this.game.halls.values(), cell.col, cell.row);
    if (hall && this.game.countryOf(hall)) return [{ label: 'Ратуша', primary: true, run: () => this.openHall(hall) }, ...(this.canGive(hall) ? [{ label: this.game.holds(hall) ? 'Перевезти речі' : 'Подарувати', run: () => this.openGift(hall) }] : []), ...this.relationActions(hall)];
    const actions: CellAction[] = [];
    const place = this.placeAt(cell);
    if (place) {
      actions.push({ label: this.placeLabel(place.hall, place.anchor), primary: true, run: () => this.openPlace(place.hall, place.anchor, false, place.pen) });
      if (this.game.holds(place.hall) && this.game.bindReady) {
        const b = this.buildingOf(place.hall, place.anchor);
        if (b && bindable(b.kind) && !b.planned && !this.razed(place.hall, b)) {
          const downKind = b.kind === 'farm' ? 'mill' : b.kind === 'mill' ? 'bakery' : null;
          const hasTarget =
            [...storeCells(this.storeIdsOf(place.hall)).keys()].some((id) => !this.game.tradeOf(place.hall)?.has(id)) ||
            (downKind !== null && layoutOf(this.game.zonesOf(place.hall)).buildings.some((x) => !x.planned && x.kind === downKind));
          if (hasTarget) actions.push({ label: 'Прив\'язати', run: () => this.startBindOut(place.hall, b.anchor, -1) });
        }
      }
    }
    // Marked to pull down (a building, or road): to be kept after all. A field left with no farm: cleared, so something else can stand there.
    const own = this.game.myHall;
    const at = own ? zoneIndex(own, cell.col, cell.row) : -1;
    if (own && at >= 0 && this.game.gatherOf(own)?.[at] === UNBUILD) {
      const b = place && place.hall.key === own.key ? this.buildingOf(own, place.anchor) : null;
      actions.push({ label: b ? 'Не зносити' : 'Не розбирати', run: () => this.keep(own, b?.cells ?? [at]) });
    }
    if (own && at >= 0 && this.strayField(own, at)) actions.push({ label: 'Прибрати поле', run: () => this.clearStray(own, at) });
    const res = this.resourceAt(cell);
    if (res) {
      const mine = this.game.holds(res.hall);
      const set = this.game.gatherOf(res.hall)?.[res.index] ?? 0;
      const mark = set === UNBUILD ? 0 : set;
      const marked = mark !== 0;
      const town = this.sim.peek(res.hall.key);
      const can = this.gatherKind(town?.resourceAt(res.index)) !== 0;
      if (mine && marked) actions.push({ label: mark === SAPLINGS_MARK ? 'Не збирати' : 'Не добувати', run: () => this.resourceAction(res.hall, res.index, 'stop') });
      else if (mine && can) actions.push({ label: 'Добути', primary: !place, run: () => this.resourceAction(res.hall, res.index, 'mark') });
      // Saplings from the trees there: three a tree, a third of its crown each, till only the bare trunks stand.
      if (mine && !marked && this.game.saplingsReady && (town?.saplingsAt(res.index) ?? 0) > 0 && town?.resourceAt(res.index).reachable)
        actions.push({ label: 'Збирати саджанці', run: () => this.resourceAction(res.hall, res.index, 'saplings') });
      actions.push({ label: 'Докладно', run: () => this.openPlace(res.hall, res.index, true) });
    }
    actions.push(...this.raidActions(cell));
    const theirs = ownerOf(this.game.halls.values(), cell.col, cell.row);
    if (theirs) actions.push(...this.relationActions(theirs));
    return actions;
  }

  /** What can be done with an animal on the map, as buttons beside it: any is killed for its meat, a wild one is lured onto a pasture. None with another player's. */
  animalActions(animal: AnimalId): CellAction[] {
    const hall = this.game.myHall;
    if (!hall || !this.game.herdsReady || this.choosing || this.cutscene || this.game.status !== 'ready' || this.zoneMode) return [];
    if (!animal.wild) {
      if (animal.hall !== hall.key) return [];
      const order = this.butcherOrder(hall, animal);
      return [
        order ? { label: 'Не забивати', run: () => this.callOffAnimal(hall, order) } : { label: 'Забити', danger: true, run: () => this.butcher(hall, animal) },
        { label: 'Ферма', run: () => this.openPlace(hall, farmOfPen(animal.anchor), false, partOfPen(animal.anchor)) },
      ];
    }
    const { wild } = animal;
    const order = this.sim.peek(hall.key)?.animalOrders.find((o) => isAbout(o, wild));
    return [
      order?.kind === HUNT
        ? { label: 'Не забивати', run: () => this.callOffAnimal(hall, order) }
        : { label: 'Забити', danger: true, run: () => this.orderAnimal(hall, animal, { kind: HUNT, ...wild, at: this.game.now() }) },
      order?.kind === LURE ? { label: 'Не заманювати', run: () => this.callOffAnimal(hall, order) } : { label: 'Заманити', run: () => this.startLure(hall, animal) },
    ];
  }

  /** Whether a finger on this cell means what is there rather than the animal it only came near: a building (not the pasture the animal is on), or, once cells are big enough to aim at, a tree or a rock. */
  holds(cell: Cell | null, animal: AnimalId): boolean {
    if (!cell) return false;
    if (hallAt(this.game.halls.values(), cell.col, cell.row)) return true;
    const place = this.placeAt(cell);
    if (place) {
      const home = !animal.wild && animal.hall === place.hall.key && farmOfPen(animal.anchor) === place.anchor;
      return !home || !isPasture(this.game.zonesOf(place.hall)?.[zoneIndex(place.hall, cell.col, cell.row)] ?? 0);
    }
    return this.view.zoom() >= AIM_ZOOM && this.resourceAt(cell) !== null;
  }

  /** The animal picked is gone from the map: so is what was to be done with it. */
  dropAnimal(): void {
    this.animal = null;
    if (this.zoneMode === LURE_MODE) this.setZoneMode(0);
  }

  /** The order to slaughter one of a pasture's, found by where it stands waiting. */
  private butcherOrder(hall: Hall, animal: AnimalId & { wild: null }): AnimalOrder | null {
    const spot = this.view.animalSpot(animal.key);
    if (spot?.mark !== 'kill') return null;
    const off = (o: AnimalOrder) => (o.kind === BUTCHER ? Math.hypot(hall.col + o.x - spot.col, hall.row + o.y - spot.row) : Infinity);
    const its = (this.sim.peek(hall.key)?.animalOrders ?? []).filter((o) => o.kind === BUTCHER && o.pen === animal.anchor);
    return its.length ? its.reduce((a, b) => (off(b) < off(a) ? b : a)) : null;
  }

  private butcher(hall: Hall, animal: AnimalId & { wild: null }): void {
    const spot = this.view.animalSpot(animal.key);
    if (!spot) return;
    if (!animal.grown) {
      this.toast('Ця ще мала: забивають лише дорослих.', true);
      return;
    }
    // As exactly as it is stored.
    // (One struck before is known by where that was, and what it lost still counts.)
    const struck = spot.wild ? undefined : spot.struck;
    const at = struck ?? { x: storedSpot(spot.col - hall.col), y: storedSpot(spot.row - hall.row) };
    this.view.pickToKill(animal.key, at);
    this.orderAnimal(hall, animal, { kind: BUTCHER, pen: animal.anchor, ...at, at: this.game.now() });
  }

  /** The player's people are to do something with an animal: said at once if they cannot, or not yet. */
  private orderAnimal(hall: Hall, animal: AnimalId, order: AnimalOrder): boolean {
    const town = this.sim.peek(hall.key);
    if (!town?.caughtUp || !this.game.runs(hall)) {
      this.toast('Зачекайте, поки місто оживе.', true);
      return false;
    }
    if (animal.wild && !this.canReach(town, animal)) return false;
    town.orderAnimal(order);
    const { acc } = animalNames(animal.species, animal.kin);
    const lacksFeed = order.kind === LURE && !this.haveOf()(STRAW) && !this.haveOf()(WHEAT);
    if (!this.staffed(hall)) this.toast('Нікому: додайте людям роботу «Робітники» в ратуші, і хтось піде.', true, 5600);
    else if (lacksFeed) this.toast(`Нема чим заманити ${acc}: потрібна солома або сніп.\nЩойно з'явиться, робітник піде.`, true, 5600);
    else if (this.nightIn(hall)) this.toast('Зараз ніч, люди сплять. Робітник піде вранці.', false, 4500);
    else this.toast(order.kind === LURE ? `Робітник візьме корм і приведе ${acc} на пасовище.` : order.kind === HUNT ? `Робітник піде по ${acc} і принесе м'ясо.` : `Робітник заб'є ${acc}, м'ясо винесуть з ферми.`, false, 4500);
    this.view.refresh();
    return true;
  }

  private callOffAnimal(hall: Hall, order: AnimalOrder): void {
    this.sim.peek(hall.key)?.callOff(order);
    this.view.refresh();
  }

  /** Whether anybody works at all, or may once it is their turn. */
  private staffed(hall: Hall): boolean {
    return ((this.pendingFor(hall) ?? this.game.jobsOf(hall))?.work ?? 0) > 0;
  }

  /** Whether people can get to a wild one; the player is told why not. */
  private canReach(town: Town, animal: AnimalId): boolean {
    const trouble = animal.wild && town.herdTrouble(animal.wild.sx, animal.wild.sy);
    if (!trouble) return true;
    this.toast(
      trouble === 'far' ? `Задалеко для ваших людей.\nВони ходять лише до ${WALK_BEYOND} клітинок за кордон і лише там, де є шлях.` : trouble === 'foreign' ? 'Це стадо на землі іншої країни.' : 'Це стадо вже йде звідси.',
      true,
    );
    return false;
  }

  /** The player's pastures a wild one can be lured onto, each with why it cannot (null: it can). */
  private lurePlaces(hall: Hall, animal: AnimalId): { b: Building; key: number; cells: { col: number; row: number }[]; head: number; room: number; trouble: string | null }[] {
    const town = this.sim.peek(hall.key);
    const grid = this.game.zonesOf(hall);
    if (!town || !grid) return [];
    const layout = layoutOf(grid);
    const own = town.animalOrders.find((o) => animal.wild && isAbout(o, animal.wild));
    return layout.buildings.flatMap((b) => {
      const all = this.pastureCells(hall, b).filter((c) => !c.planned);
      return partsIn(all).flatMap((n) => {
        const key = penKey(b.anchor, n);
        const place = town.lurePlace(key);
        if (!place) return [];
        const cells = all.filter((c) => c.n === n).map((c) => ({ col: hall.col + c.dc, row: hall.row + c.dr }));
        const picked = this.game.herdsOf(hall)?.plans.get(key)?.species ?? 0;
        const head = place.head - (own?.kind === LURE && own.pen === key ? 1 : 0);
        const trouble =
          picked && picked !== animal.species ? `Тут пасуться ${animalNames(picked, llamaLook(hall.col, hall.row)).few}.\nНа одному пасовищі живе один вид.` : head >= place.room ? 'На цьому пасовищі немає місця.' : null;
        return [{ b, key, cells, head, room: place.room, trouble }];
      });
    });
  }

  /** «Заманити»: an arrow goes from the animal to the pasture the player picks next. */
  private startLure(hall: Hall, animal: AnimalId): void {
    const town = this.sim.peek(hall.key);
    if (!town || !this.canReach(town, animal)) return;
    const places = this.lurePlaces(hall, animal);
    if (!places.length) {
      this.toast('Нема куди: спершу збудуйте пасовище.\nНатисніть на ферму, тоді «Будувати».', true, 5600);
      return;
    }
    if (places.every((p) => p.trouble)) {
      this.toast(places.length === 1 ? places[0].trouble! : `Жодне пасовище не підходить.\nПотрібне вільне місце і той самий вид.`, true, 5600);
      return;
    }
    this.setZoneMode(LURE_MODE);
  }

  /** The pasture tapped while luring: the animal is to be brought there. */
  private lureTap(cell: Cell): void {
    const hall = this.game.myHall;
    const animal = this.animal;
    if (!hall || !animal?.wild) {
      this.setZoneMode(0);
      return;
    }
    const place = this.lurePlaceAt(hall, animal, cell);
    if (!place) {
      this.toast('Натисніть на підсвічене пасовище.');
      return;
    }
    if (place.trouble) {
      this.toast(place.trouble, true);
      return;
    }
    const { wild } = animal;
    const go = () => {
      this.setZoneMode(0);
      this.orderAnimal(hall, animal, { kind: LURE, ...wild, pen: place.key, at: this.game.now() });
    };
    if (this.game.herdsOf(hall)?.plans.get(place.key)) {
      go();
      return;
    }
    // Nothing was picked for this pasture yet: it keeps these from now on.
    this.game.setPen(hall, place.key, { species: animal.species, keep: PAIR }).then(go, (error) => {
      console.error(error);
      this.toast('Сервер не зберіг пасовище. Спробуйте ще раз.', true);
    });
  }

  private lurePlaceAt(hall: Hall, animal: AnimalId, cell: Cell) {
    const i = zoneIndex(hall, cell.col, cell.row);
    const places = this.lurePlaces(hall, animal);
    const on = places.find((p) => p.cells.some((c) => zoneIndex(hall, c.col, c.row) === i));
    if (on) return on;
    // On the farm itself: the first of its pastures that will do.
    const its = places.filter((p) => p.b.cells.includes(i));
    return its.find((p) => !p.trouble) ?? its[0] ?? null;
  }

  /** The arrow from the animal picked to the pasture under the pointer (or, with none there, the pointer, or the nearest that will do), and every pasture lit up; once it is to be lured, the arrow alone. */
  private lureOverlay(hover: Cell | null): LogisticsOverlay | null {
    const hall = this.game.myHall;
    const animal = this.animal;
    const from = animal && this.view.animalSpot(animal.key);
    if (!hall || !animal?.wild || !from) return null;
    const { wild } = animal;
    const middle = (cells: { col: number; row: number }[]) => ({ col: cells.reduce((n, c) => n + c.col + 0.5, 0) / cells.length, row: cells.reduce((n, c) => n + c.row + 0.5, 0) / cells.length });
    // From the ring round it, so that the animal stays to be seen.
    const arrow = (to: { col: number; row: number }, kind: LogisticsLink['kind']): LogisticsLink => {
      const [dx, dy] = [to.col - from.col, to.row - from.row];
      const off = Math.min(1, (from.r + 7) / this.view.zoom() / (Math.hypot(dx, dy) || 1));
      return { fromCol: from.col + dx * off, fromRow: from.row + dy * off, toCol: to.col, toRow: to.row, kind };
    };
    const places = this.lurePlaces(hall, animal);
    if (this.zoneMode !== LURE_MODE) {
      const order = this.sim.peek(hall.key)?.animalOrders.find((o) => isAbout(o, wild));
      const place = order?.kind === LURE ? places.find((p) => p.key === order.pen) : null;
      return place ? { links: [arrow(middle(place.cells), 'preview')], stores: [], buildings: [] } : null;
    }
    const under = hover && this.lurePlaceAt(hall, animal, hover);
    const fits = places.filter((p) => !p.trouble);
    const far = (p: { cells: { col: number; row: number }[] }) => Math.hypot(middle(p.cells).col - from.col, middle(p.cells).row - from.row);
    const nearest = fits.length ? fits.reduce((a, b) => (far(b) < far(a) ? b : a)) : null;
    const to = under && !under.trouble ? middle(under.cells) : hover ? { col: hover.col + 0.5, row: hover.row + 0.5 } : nearest && middle(nearest.cells);
    return {
      links: to ? [arrow(to, 'preview')] : [],
      stores: places.map((p) => ({ ...middle(p.cells), cells: p.cells, label: p.trouble && p.head < p.room ? 'Інший вид' : `${p.head}/${p.room}`, fill: p.trouble ? 1 : 0, target: true, hovered: p.key === under?.key && !p.trouble })),
      buildings: [],
    };
  }

  /**
   * Raids on the countries this browser runs: a raid's robbed country sets
   * out one thing at a time on the robbed cell for the thief's people (taken
   * off the cell and stored for them, see Game.giveLoot), the next once they
   * picked the last one up and STEAL_EVERY seconds have gone by; the raid
   * ends once the cell is bare. One write at a time.
   */
  private runRaids(): void {
    const game = this.game;
    if (this.raidBusy || !game.raidsReady || game.status !== 'ready' || document.hidden) return;
    const now = game.now();
    for (const [key, thieves] of game.raids) {
      const hall = game.halls.get(key);
      if (!hall || !game.runs(hall)) continue;
      const town = this.sim.peek(key);
      if (!town?.caughtUp) continue;
      for (const [thief, raid] of thieves) {
        // Allies do not steal from one another: a raid begun before the alliance is over.
        const from = game.halls.get(raid.from);
        if (game.allied(game.sideOf(hall), from ? game.sideOf(from) : thief)) {
          this.raidBusy = true;
          game
            .endRaid(hall, thief)
            .catch((error) => console.error(error))
            .finally(() => (this.raidBusy = false));
          return;
        }
        // While a soldier runs there or stands by, nothing is given away; once the thieves come they are driven off.
        const watch = town.watchOf(thief);
        if (watch !== 'none') {
          if (watch === 'there' && this.driveOff(hall, town, thief, raid, now)) return;
          continue;
        }
        if (now - raid.last < STEAL_EVERY * 1000) continue;
        // One thing out at a time: the next when the thieves picked it up.
        const out = game.loot.get(thief);
        if (out && [...out.values()].some((l) => l.from === key)) continue;
        const kind = town.stealFrom(raid.cell);
        if (kind && game.holds(hall) && !game.barracksReady && !this.robbedSeen.has(`${key}/${thief}`)) {
          this.robbedSeen.add(`${key}/${thief}`);
          const by = [...game.countries.values()].find((c) => c.capital === raid.from);
          this.toast(`У вас крадуть${by ? `: ${by.name} (${by.nick})` : '!'}`, true, 6000);
        }
        this.raidBusy = true;
        (kind ? game.giveLoot(hall, thief, kind, town.itemsNow()) : game.endRaid(hall, thief))
          .catch((error) => console.error(error))
          .finally(() => (this.raidBusy = false));
        return;
      }
    }
  }

  /** A soldier stands by a robbed cell: once the thieves are there (see drivesOff), the raid is over. True when it was ended. */
  private driveOff(hall: Hall, town: Town, thief: string, raid: Raid, now: number): boolean {
    const { game } = this;
    const age = (now - raid.at) / 1000;
    // What was set out for them already is theirs to take first (unless nobody comes for it).
    if (age < 300 && [...(game.loot.get(thief)?.values() ?? [])].some((l) => l.from === hall.key)) return false;
    const kind = town.thingsAt(raid.cell)[0]?.kind ?? 0;
    if (kind) {
      const from = game.halls.get(raid.from);
      const { col, row } = zoneCell(hall, raid.cell);
      const [dc, dr] = from ? [wrapDx(col - from.col) + 0.5, row - from.row + 0.5] : [0, 0];
      const near = from ? (this.sim.peek(from.key)?.nearestTo(dc, dr, now) ?? null) : null;
      if (!drivesOff(near, Math.hypot(dc, dr), age)) return false;
    }
    this.raidBusy = true;
    (kind ? game.driveOff(hall, thief, kind) : game.endRaid(hall, thief))
      .catch((error) => console.error(error))
      .finally(() => (this.raidBusy = false));
    return true;
  }

  /** Who robs a hall's country now, the longest at it first: the same array while nothing about it changes. */
  private alarmsOf(hall: Hall): readonly Alarm[] | null {
    const thieves = this.game.raids.get(hall.key);
    if (!thieves?.size) {
      this.alarmData.delete(hall.key);
      return null;
    }
    const list = [...thieves].sort(([, a], [, b]) => a.at - b.at).map(([id, raid]) => ({ id, cell: raid.cell }));
    const old = this.alarmData.get(hall.key);
    if (old && old.length === list.length && list.every((a, k) => a.id === old[k].id && a.cell === old[k].cell)) return old;
    this.alarmData.set(hall.key, list);
    return list;
  }

  // The country's log (see events.ts)

  private readonly logBox = byId('log');
  private readonly logModal = byId('log-window');
  private readonly logList = byId('log-list');
  private readonly logOpen = byId<HTMLButtonElement>('log-open');
  private logSeen = Number(stored('log-seen')) || 0;
  private readonly guideModal = byId('guide');
  private readonly guideOpen = byId<HTMLButtonElement>('guide-open');
  private readonly guide = new GuideWindow(this.guideModal);

  private closeGuide(): void {
    this.closeModal(this.guideModal);
    this.guide.clear();
  }

  /** Since when beds or ovens are missing, and for which country (its hall) that is. */
  private lackTimes: LackTimes = readLackTimes(stored('log-lacks'));
  private lackHall = stored('log-lacks-hall');

  /** What the player's country lacks to feed its people now, and since when; kept in this browser. */
  private lacksNow(now: number): { what: Lack; n: number; since: number }[] {
    const hall = this.game.myHall;
    const lacks = hall && this.sim.peek(hall.key)?.foodLacks;
    if (!hall || !lacks) return [];
    if (this.lackHall !== hall.key) {
      this.lackTimes = {};
      keep('log-lacks-hall', (this.lackHall = hall.key));
    }
    this.lackTimes = lackTimes(this.lackTimes, lacks, now);
    keep('log-lacks', JSON.stringify(this.lackTimes));
    return LACKS.flatMap((what) => (lacks[what] > 0 ? [{ what, n: lacks[what], since: this.lackTimes[what]!.since }] : []));
  }

  /** The kind of thing tapped among the chains (0: none). */
  private chainPicked = 0;
  private readonly chainsModal = byId('chains-window');
  private readonly chainsOpen = byId<HTMLButtonElement>('chains-open');

  /** The country's chains of production in a window of their own (see chains.ts), opened by the button under the log's: what holds each up is red, and a tap on a thing says why. */
  private showChains(): void {
    const hall = this.game.myHall;
    this.chainsOpen.hidden = !hall;
    if (this.chainsModal.hidden) return;
    byId('chains-city').textContent = this.whichCity(hall);
    const box = byId('chains-body');
    const chains = (hall && this.sim.peek(hall.key)?.chains) ?? [];
    const icon = (kind: number) => ITEM_LOOKS[kind === WOOD ? LOG : kind === ANY_STONE ? STONE : kind];
    const step = (s: Step, first: boolean) => {
      const fill = s.need ? Math.min(1, s.have / s.need) : 1;
      const says = `${ITEM_TITLES[s.kind]}: ${stepSays(s)}`;
      return (
        `${first ? '' : CHAIN_ARROW}<button type="button" class="chain-thing${s.narrow ? ' narrow' : ''}" data-chain="${s.kind}" aria-pressed="${s.kind === this.chainPicked}" aria-label="${says}" style="--job:${icon(s.kind).color};--fill:${fill.toFixed(2)}">` +
        `<span class="job-icon" aria-hidden="true">${icon(s.kind).icon}</span><span class="chain-bar" aria-hidden="true"></span><b>${s.have}</b></button>`
      );
    };
    const picked = chains.flat().find((s) => s.kind === this.chainPicked);
    fillHtml(
      box,
      `<div class="chains">${chains.map((chain) => `<div class="chain-line">${chain.map((s, k) => step(s, !k)).join('')}</div>`).join('')}</div>` +
        (picked ? `<p class="chain-why${picked.narrow ? ' narrow' : ''}" role="status"><b>${ITEM_TITLES[picked.kind]}:</b> ${stepSays(picked)}</p>` : `<p class="chain-why quiet">${chains.length ? 'Червоне тримає решту. Натисніть на значок, щоб побачити чому.' : 'Зачекайте, рахуємо запаси.'}</p>`),
    );
  }

  /** The button of the log, on the right while the player has a country, with how many things are new; its window has what the country lacks on top, then what happened by day, the newest first. */
  private showLog(): void {
    const now = this.game.now();
    const list = this.game.myHall ? storiesOf(this.game.log.filter((e) => now - e.t < LOG_SHOWN_MS)) : [];
    this.logBox.hidden = !this.game.myHall;
    const open = !this.logModal.hidden;
    const lacks = this.lacksNow(now);
    const gifts = this.giftsNow(now);
    const { news, offers } = this.relationsNow(now);
    const battles = this.war.news(now);
    const newest = Math.max(0, ...battles.map((it) => it.t), ...list.map((e) => e.t), ...gifts.map(({ d }) => d.at), ...news.map((it) => it.t), ...offers.map((it) => it.t), ...lacks.map((l) => l.since));
    if (open && newest > this.logSeen) {
      this.logSeen = newest;
      keep('log-seen', String(this.logSeen));
    }
    const fresh = list.filter((e) => e.t > this.logSeen).length + gifts.filter(({ d, mine }) => !mine && d.at > this.logSeen).length + [...news, ...offers, ...battles].filter((it) => !it.mine && it.t > this.logSeen).length + lacks.filter((l) => l.since > this.logSeen).length;
    const badge = this.logOpen.querySelector<HTMLElement>('b')!;
    badge.hidden = !fresh;
    badge.textContent = String(fresh);
    if (!open) return;
    byId('log-tab-all').setAttribute('aria-selected', String(this.logTab === 'all'));
    byId('log-tab-leaders').setAttribute('aria-selected', String(this.logTab === 'leaders'));
    byId('log-list').setAttribute('aria-labelledby', `log-tab-${this.logTab}`);
    byId('log-city').hidden = this.logTab === 'all' || !this.logCity;
    if (this.logTab === 'leaders') {
      this.showLeaders(now);
      return;
    }
    const nameOf = (country: Country) => ({ name: country.nick, hall: country.capital });
    // What waits for an answer comes first, with the buttons to give it.
    const offered = offers.map(({ country, relation, what, mine }) => ({
      day: 'Зараз',
      bad: false,
      icon: what === END_WAR ? PEACE_LOOK : ALLY_LOOK,
      text: offerText(what, mine),
      ...nameOf(country),
      time: '',
      acts: movesOf(relation, this.game.user?.uid ?? '').filter((move) => ANSWERS.includes(move)).map((move) => ({ move, uid: country.uid })),
    }));
    const dealt = news.map(({ country, what, mine, t, from }) => ({
      t,
      day: dayName(t, now),
      bad: what === WAR_BEGAN || (!mine && (what === DECLARED || what === LEFT_ALLIANCE)),
      icon: what === WAR_BEGAN || what === DECLARED ? WAR_LOOK : what === MADE_ALLIANCE || what === LEFT_ALLIANCE || what === REFUSED_ALLIANCE ? ALLY_LOOK : PEACE_LOOK,
      text: newsText(what, mine, from),
      ...nameOf(country),
      time: new Date(t).toLocaleTimeString('uk', { hour: '2-digit', minute: '2-digit' }),
    }));
    const lacking = lacks.map(({ what, n }) => ({
      day: 'Зараз',
      bad: true,
      icon: what === 'beds' ? ITEM_LOOKS[WHEAT] : what === 'fuel' ? ITEM_LOOKS[LOG] : { icon: OVEN_ICON, color: AREA_COLORS.bakery! },
      text: [lackText(what, n), ''] as [string, string],
      name: '',
      hall: '',
      time: '',
    }));
    const happened = list.map((s) => {
      const country = this.game.countries.get(s.who);
      return {
        t: s.t,
        day: dayName(s.t, now),
        bad: s.taken.length > 0,
        icon: ITEM_LOOKS[s.taken[0]?.kind ?? s.kind] ?? ITEM_LOOKS[LOG],
        text: storyText(s, (kind) => ITEM_ACC[kind] ?? 'щось'),
        name: country?.nick ?? 'Хтось',
        // Where a tap on the name leads: their town hall, while it stands.
        hall: country && this.game.halls.has(country.capital) ? country.capital : '',
        time: new Date(s.t).toLocaleTimeString('uk', { hour: '2-digit', minute: '2-digit' }),
      };
    });
    const given = gifts.map(({ d, mine }) => {
      const hall = this.game.halls.get(mine ? d.seller : d.hall);
      const country = hall && this.game.countryOf(hall);
      return {
        t: d.at,
        day: dayName(d.at, now),
        bad: false,
        icon: ITEM_LOOKS[d.wk] ?? ITEM_LOOKS[LOG],
        text: giftText(mine, ITEM_ACC[d.wk] ?? 'щось', d.a ?? 0, d.p),
        name: country?.nick ?? (mine ? 'когось' : 'Хтось'),
        hall: country && hall ? hall.key : '',
        time: new Date(d.at).toLocaleTimeString('uk', { hour: '2-digit', minute: '2-digit' }),
      };
    });
    const fought = battles.map((it) => ({
      t: it.t,
      day: it.now ? 'Зараз' : dayName(it.t, now),
      bad: it.bad,
      icon: WAR_LOOK,
      text: it.text,
      name: it.name,
      hall: this.game.halls.has(it.battle.hall) ? it.battle.hall : '',
      time: new Date(it.t).toLocaleTimeString('uk', { hour: '2-digit', minute: '2-digit' }),
      ...(it.back ? { recall: it.battle } : {}),
      ...(it.help ? { help: it.help } : {}),
      on: it.now,
    }));
    const lines: { day: string; bad: boolean; icon: { icon: string; color: string }; text: [string, string]; name: string; hall: string; time: string; acts?: { move: Move; uid: string }[]; recall?: Battle; help?: Hall }[] = [
      ...fought.filter((it) => it.on),
      ...offered,
      ...lacking,
      ...[...happened, ...given, ...dealt, ...fought.filter((it) => !it.on)].sort((a, b) => b.t - a.t),
    ];
    const key = JSON.stringify(lines.map((l) => [l.day, l.text, l.name, l.hall, l.time, l.acts, !!l.recall, !!l.help]));
    if (this.logList.dataset.key === key) return;
    this.logList.dataset.key = key;
    const note = (className: string, text: string): HTMLElement => {
      const line = document.createElement('li');
      line.className = className;
      line.textContent = text;
      return line;
    };
    if (!lines.length) {
      this.logList.replaceChildren(note('log-none', 'Поки нічого не сталося.'));
      return;
    }
    this.logList.replaceChildren(
      ...lines.flatMap(({ day, bad, icon, text, name, hall, time, acts, recall, help }, k) => {
        const line = document.createElement('li');
        line.className = `log-line${bad ? ' bad' : ''}`;
        line.style.setProperty('--job', icon.color);
        line.innerHTML = `<span class="job-icon" aria-hidden="true">${icon.icon}</span><span class="log-text"></span><time></time>`;
        let who: string | HTMLElement = name;
        if (hall) {
          who = document.createElement('button');
          (who as HTMLButtonElement).type = 'button';
          who.className = 'log-who';
          who.textContent = name;
          who.addEventListener('click', () => this.visit(hall));
        }
        line.querySelector('.log-text')!.append(text[0], who, text[1]);
        line.querySelector('time')!.textContent = time;
        if (acts?.length) {
          const row = document.createElement('span');
          row.className = 'log-acts';
          row.append(
            ...acts.map(({ move, uid }) => {
              const button = document.createElement('button');
              button.type = 'button';
              button.className = `button ${move === 'accept' ? 'primary' : 'secondary'} place-action`;
              button.textContent = MOVE_NAMES[move];
              button.addEventListener('click', () => this.relate(uid, move));
              return button;
            }),
          );
          line.append(row);
        }
        if (recall) {
          const row = document.createElement('span');
          row.className = 'log-acts';
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'button secondary place-action';
          button.textContent = 'Відкликати';
          button.addEventListener('click', () => this.war.recall(recall));
          row.append(button);
          line.append(row);
        }
        if (help) {
          const row = document.createElement('span');
          row.className = 'log-acts';
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'button primary place-action';
          button.textContent = 'Послати на захист';
          button.addEventListener('click', () => {
            this.closeModal(this.logModal);
            this.war.openAid(help);
          });
          row.append(button);
          line.append(row);
        }
        return day === lines[k - 1]?.day ? [line] : [note('log-day', day), line];
      }),
    );
  }

  /** Which tab of the log is open, and of which city (its hall) what the leaders did is read ('': the list of cities). */
  private logTab: 'all' | 'leaders' = 'all';
  private logCity = '';

  private turnLog(tab: 'all' | 'leaders', city = ''): void {
    this.logTab = tab;
    this.logCity = city;
    this.showLog();
    this.logModal.querySelector('.hall-card')!.scrollTop = 0;
  }

  /** The log's «Керівники»: the player's cities, and in each all its leaders did (see deeds.ts), the newest first. */
  private showLeaders(now: number): void {
    const cities = [...this.game.halls.values()].filter((hall) => this.game.holds(hall));
    const hall = cities.find((it) => it.key === this.logCity);
    byId('log-city').hidden = !hall;
    const clock = (t: number) => new Date(t).toLocaleTimeString('uk', { hour: '2-digit', minute: '2-digit' });
    const html: string[] = [];
    if (hall) {
      byId('log-city-name').textContent = cityName(hall);
      let day = '';
      for (const deed of deedsOf(this.game.plansOf(hall)?.deeds ?? new Map())) {
        const at = dayName(deed.t * 1000, now);
        if (at !== day) html.push(`<li class="log-day">${(day = at)}</li>`);
        const boss = deed.who !== STEWARD_DID;
        const who = boss ? `Начальник, ${this.shopName(hall, deed.who)}` : 'Керівник';
        html.push(
          `<li class="log-line log-deed" style="--job:${boss ? BOSS_COLOR : STEWARD_COLOR}"><span class="job-icon" aria-hidden="true">${boss ? BOSS_ICON : CROWN_ICON}</span>` +
            `<span class="log-text"><small>${who}</small>${this.deedLines(hall, deed).map((line) => `<span>${line}</span>`).join('')}</span><time>${clock(deed.t * 1000)}</time></li>`,
        );
      }
      if (!html.length) html.push('<li class="log-none">Керівники тут ще нічого не зробили.</li>');
    } else
      for (const it of cities) {
        const [last] = deedsOf(this.game.plansOf(it)?.deeds ?? new Map());
        html.push(
          `<li><button type="button" class="log-line log-town" data-city="${it.key}" style="--job:${STEWARD_COLOR}"><span class="job-icon" aria-hidden="true">${CROWN_ICON}</span>` +
            `<span class="log-text"><span class="log-town-name"></span><small>${this.stewardOn(it) ? 'Є керівник' : 'Керівника немає'}${last ? ` · останнє: ${dayName(last.t * 1000, now).toLowerCase()}, ${clock(last.t * 1000)}` : ''}</small></span>${FOLD_ICON}</button></li>`,
        );
      }
    const key = html.join('') + cities.map(cityName).join('|');
    if (this.logList.dataset.key === key) return;
    this.logList.dataset.key = key;
    this.logList.innerHTML = html.join('');
    // Names are the player's own words: never as HTML.
    this.logList.querySelectorAll<HTMLElement>('[data-city]').forEach((button) => {
      button.querySelector('.log-town-name')!.textContent = cityName(cities.find((it) => it.key === button.dataset.city)!);
      button.addEventListener('click', () => this.turnLog('leaders', button.dataset.city));
    });
  }

  /** What a deed says, a line for each thing. */
  private deedLines(hall: Hall, d: Deed): string[] {
    const place = (at: number) => (at === TO_CARRY ? 'Транспортування' : at === TO_BUILD ? 'Будівництво' : at === TO_GATHER ? 'Видобуток' : this.shopName(hall, at));
    const people = (sign: number) => (d.sent ?? []).filter(([, n]) => n * sign > 0).map(([at, n]) => `${place(at)}\u00a0${sign > 0 ? '+' : '−'}${Math.abs(n)}`).join(', ');
    const out: string[] = [];
    const [more, fewer] = [people(1), people(-1)];
    if (more) out.push(`Поставив людей: ${more}`);
    if (fewer) out.push(`Забрав людей: ${fewer}`);
    if (d.bosses?.length) out.push(`Призначив начальника: ${d.bosses.map(place).join(', ')}`);
    const work = d.built ?? d.ordered;
    if (work) {
      const { what, n, at } = work;
      const count = (one: string, few: string, many: string) => (n > 1 ? `${n} ${wordFor(n, one, few, many)}` : one);
      const inside = (text: string) => (at >= 0 ? `${place(at)}: ${text}` : `${text[0].toUpperCase()}${text.slice(1)}`);
      const works: Record<number, string> = { [BUILT_FARM]: 'ферму', [BUILT_MILL]: 'млин', [BUILT_BAKERY]: 'пекарню', [BUILT_PORT]: 'рибацький пірс', [BUILT_SAWMILL]: 'лісопилку', [BUILT_MINE]: 'шахту', [BUILT_SMITHY]: 'кузню', [BUILT_BARRACKS]: 'казарму', [BUILT_DISTRICT]: 'управу' };
      if (d.ordered) {
        if (works[what]) out.push(`Замовив ${works[what]}`);
        else if (what === SURVEY) out.push('Замовив геологічну розвідку');
        else if (what === MARKET) out.push(`Виставив на торгівлю: ${itemsTextAcc(at, n)}`);
        else if (what === GIVEN) out.push(`Подарував голодним: ${itemsTextAcc(at, n)}`);
        else if (what === COMMANDER_NAMED) out.push(inside('призначив командира'));
        else if (what === BOSS_NAMED) out.push(inside('призначив начальника'));
        else if (what === BUILT_SMELTER) out.push(inside(`замовив ${count('плавильню', 'плавильні', 'плавилень')}`));
        else if (what === BUNKS) out.push(inside(`замовив ${count('койку', 'койки', 'койок')}`));
        else if (what === BOUND) out.push(inside("прив'язав до складу"));
        else if (what === UNBOUND) out.push(inside("відв'язав від складу"));
        else if (what === BOUND_IN) out.push(inside("прив'язав до складу, звідки брати сировину"));
        else if (what === UNBOUND_IN) out.push(inside('дозволив брати сировину звідусіль'));
        else if (what > STOREY) out.push(`Замовив у домівці ${what - STOREY}-й поверх`);
        else if (what === BUILT_HOME) out.push(`Поставив житлову зону на ${count('домівку', 'домівки', 'домівок')}`);
        else if (what === MOVED) out.push(`Почав переносити на рівне місце: ${n} ${wordFor(n, 'будівлю', 'будівлі', 'будівель')}`);
        else if (what === ROADS) out.push(`Замовив дорогу: ${n} ${cellsWord(n)}`);
        else if (what === PASTURES) out.push(inside(`поставив зону пасовища, ${n} ${cellsWord(n)}`));
        else if (what === CUT || what === QUARRY || what === PICK) out.push(`Поставив зону видобутку: ${what === CUT ? 'дерева' : what === QUARRY ? 'каміння' : 'дикі рослини'}, ${n} ${cellsWord(n)}`);
        else if (what === BUILT_OVEN) out.push(inside(`замовив ${count('піч', 'печі', 'печей')}`));
        else if (what === STONES) out.push(inside(`замовив ${count('жорна', 'жорна', 'жорен')}`));
        else if (what === FEEDERS) out.push(inside(`замовив ${count('годівницю', 'годівниці', 'годівниць')}`));
        else if (what === BEDS) out.push(inside(`замовив ${count('грядку', 'грядки', 'грядок')}`));
      } else if (works[what]) out.push(`Побудував ${works[what]}`);
      else if (what === BUILT_SMELTER) out.push(inside(count('нова плавильня', 'нові плавильні', 'нових плавилень')));
      else if (what === BUNKS) out.push(inside(count('нова койка', 'нові койки', 'нових койок')));
      else if (what > STOREY) out.push(`Добудував у домівці ${what - STOREY}-й поверх`);
      else if (what === BUILT_HOME) out.push(`Побудував ${count('домівку', 'домівки', 'домівок')}`);
      else if (what === BUILT_STORE) out.push(`Поставив зону складу${n > 1 ? `: ${n} ${wordFor(n, 'склад', 'склади', 'складів')}` : ''}`);
      else if (what === ROADS) out.push(`Проклав дорогу: ${n} ${cellsWord(n)}`);
      else if (what === SAW_ZONE) out.push(inside('поставив робочу зону'));
      else if (what === PASTURES) out.push(inside(`пасовище, ${n} ${cellsWord(n)}`));
      else if (what === BUILT_OVEN) out.push(inside(count('нова піч', 'нові печі', 'нових печей')));
      else if (what === STONES) out.push(inside(count('нові жорна', 'нові жорна', 'нових жорен')));
      else if (what === FEEDERS) out.push(inside(count('нова годівниця', 'нові годівниці', 'нових годівниць')));
      else if (what === BEDS) out.push(inside(count('нова грядка', 'нові грядки', 'нових грядок')));
    }
    return out;
  }

  /** From the log to another player's country: the window closes, and the map flies to their town hall, near enough to see their land round it. */
  private visit(key: string): void {
    const hall = this.game.halls.get(key);
    if (!hall) return;
    this.closeModal(this.logModal);
    this.view.flyTo(hall.col, hall.row, HALL_VIEW_ZOOM, 900);
  }

  /** The player's raid, for a hall of theirs: the cell of its reach their people steal from, and how many things wait for them there. */
  private raidOf(hall: Hall): TownData['raid'] {
    if (!this.game.runs(hall)) return null;
    for (const [key, thieves] of this.game.raids) {
      const [uid, raid] = [...thieves].find(([, it]) => it.from === hall.key) ?? [];
      if (!uid || !raid) continue;
      const robbed = this.game.halls.get(key);
      if (!robbed) continue;
      const { col, row } = zoneCell(robbed, raid.cell);
      const cell = reachOf(hall, col, row);
      if (cell < 0) continue;
      let waiting = 0;
      for (const l of this.game.loot.get(uid)?.values() ?? []) if (l.from === key) waiting++;
      const last = this.raidData.get(hall.key);
      if (last && last.cell === cell && last.waiting === waiting) return last;
      const made = { cell, waiting };
      this.raidData.set(hall.key, made);
      return made;
    }
    this.raidData.delete(hall.key);
    return null;
  }

  /** A thief of a hall's country picked up a thing set out for them: one of the things stolen for its player goes (stored at once). Its kind, or 0. */
  private stealOne(key: string): number {
    const hall = this.game.halls.get(key);
    if (!hall || !this.game.runs(hall)) return 0;
    for (const [robbed, thieves] of this.game.raids) {
      const [thief, raid] = [...thieves].find(([, it]) => it.from === key) ?? [];
      if (!thief || !raid) continue;
      for (const [id, l] of this.game.loot.get(thief) ?? []) {
        if (l.from !== robbed || this.lootTaken.has(id)) continue;
        this.lootTaken.add(id);
        this.game.dropLoot(hall, thief, id).catch((error) => console.error(error));
        if (this.game.holds(hall)) this.toast('Вкрали й несуть додому.', false, 2500);
        return l.kind;
      }
    }
    return 0;
  }

  /** The player's raid on a cell of another country: start or stop it. */
  private raid(hall: Hall, cell: number): void {
    if (!this.game.raidsReady) {
      this.toast('Красти поки не можна: сервер гри ще не оновлено.', true);
      return;
    }
    this.game.setRaid(hall, cell).then(
      () => this.view.refresh(),
      (error) => {
        console.error(error);
        this.toast('Сервер не зберіг крадіжку. Спробуйте ще раз.', true);
      },
    );
  }

  /** «Вкрасти» or «Не красти» on a cell of another living country with things lying there. */
  private raidActions(cell: Cell): CellAction[] {
    const mine = this.game.myHall;
    const hall = ownerOf(this.game.halls.values(), cell.col, cell.row);
    if (!mine || !hall || hall.key === mine.key || this.game.holds(hall) || hall.fell !== undefined || !this.game.countryOf(hall)) return [];
    const i = zoneIndex(hall, cell.col, cell.row);
    if (i < 0) return [];
    const raid = this.game.raidOn(hall);
    if (raid && raid.cell === i) return [{ label: 'Не красти', run: () => this.raid(hall, -1) }];
    if (this.game.allied(this.game.sideOf(mine), this.game.sideOf(hall))) return [{ label: 'Вкрасти', run: () => this.toast('Союзники не крадуть одне в одного.', true) }];
    const town = this.sim.peek(hall.key);
    const things = town ? town.thingsAt(i).reduce((n, t) => n + t.n, 0) : 0;
    if (things <= 0) return [];
    // Thieves walk there from home: only as far as the player's people go past their border.
    const near = reachOf(mine, cell.col, cell.row) >= 0;
    return [{ label: 'Вкрасти', danger: true, run: () => (near ? this.raid(hall, i) : this.toast(`Задалеко для ваших людей.\nВони ходять лише до ${WALK_BEYOND} клітинок за кордон.`, true)) }];
  }

  /** What the trade warehouse a cell belongs to offers; undefined for an ordinary one. */
  private offersOf(hall: Hall, cell: number): readonly Offer[] | undefined {
    return this.game.tradeOf(hall)?.get(this.storeIdsOf(hall)[cell]);
  }

  /** The boards over all trade warehouses: what is exchanged for what there, and how many such deals can be made now. */
  private tradeSigns(): readonly TradeSign[] {
    const now = performance.now();
    if (now - this.signs.at < 400) return this.signs.list;
    const list: TradeSign[] = [];
    for (const hall of this.game.halls.values()) {
      const trade = this.game.tradeOf(hall);
      if (!trade?.size) continue;
      const cells = storeCells(this.storeIdsOf(hall));
      const town = this.sim.peek(hall.key);
      for (const [id, offers] of trade) {
        const own = cells.get(id);
        if (!own) continue;
        // Its northernmost row, and that from west to east.
        const north = Math.min(...own.map((i) => CELL_DR[i]));
        const row = own.filter((i) => CELL_DR[i] === north).sort((a, b) => CELL_DC[a] - CELL_DC[b]);
        list.push({
          ...zoneCell(hall, row[0]),
          right: (CELL_DC[row[row.length - 1]] - CELL_DC[row[0]] + 1) / 2,
          offers: offers.map(({ gk, gn, wk, wn, ...o }) => ({ gk, gn, wk, wn, deals: dealsLeft({ gk, gn, wk, wn, ...o }, town?.goodsIn(id, gk) ?? 0) })),
        });
      }
    }
    this.signs = { at: now, list };
    return list;
  }

  /**
   * Deals with the countries this browser runs: the seller's side of each
   * takes its next step (see sellerStep), its things and the deal stored in
   * one write; one step at a time. And the player hears how theirs went.
   */
  private runDeals(): void {
    const { game } = this;
    if (!game.tradeReady || game.status !== 'ready') return;
    const me = game.user?.uid;
    const now = game.now();
    // The player hears of theirs once they look. A page in the background still runs its city, so it takes what is brought there all the same.
    if (!document.hidden) for (const list of game.deals.values()) {
      for (const d of list.values()) {
        if (d.uid !== me) continue;
        const seller = game.halls.get(d.seller);
        if (isGift(d)) {
          this.giftTold(d, seller, now);
          continue;
        }
        const done = settled(d) || !seller;
        if (!done || this.dealsTold.has(d.id)) continue;
        this.dealsTold.add(d.id);
        const from = seller && game.countryOf(seller)?.name;
        if (d.a) this.toast(settled(d) ? `Обмін${from ? ` з «${from}»` : ''} завершено: ваші ${itemsText(d.gk, d.a * d.gn)}.` : 'Країна, з якою ви торгували, загинула.', !settled(d), 5200);
        else if (d.n) this.toast(`${from ? `«${from}»` : 'Продавець'} вже не має товару на цей обмін.`, true, 5200);
        // Nothing came of it: off the list.
        if (!d.a || !seller) game.callOff(d).catch((error) => console.error(error));
      }
    }
    if (this.dealBusy) return;
    for (const [key, list] of game.deals) {
      const hall = game.halls.get(key);
      const town = this.sim.peek(key);
      // Only the page that runs the country now: what another one has of its things may be old.
      if (!hall || !town?.caughtUp || !game.leads(hall)) continue;
      for (const d of list.values()) {
        const buyer = game.halls.get(d.hall);
        const offer = game.tradeOf(hall)?.get(d.store)?.find((o) => o.id === d.offer);
        const step = sellerStep(d, offer, town.goodsIn(d.store, d.gk), now, !buyer);
        if (!step || (step.take && !town.giveOut(d.store, d.gk, step.take))) continue;
        const back = town.takeIn(d.store, d.gk, step.back);
        const paid = town.takeIn(d.store, d.wk, step.pay);
        // No room anywhere for some of it: the deal keeps it till there is.
        if (paid < step.pay) {
          step.end = false;
          if (!paid && !step.take && !back && !step.left && step.a === d.a) continue;
        }
        if (step.take && game.holds(hall) && buyer) {
          this.toast(`«${game.countryOf(buyer)?.name ?? ''}» купує у вас: ${itemsTextAcc(d.gk, step.take)} за ${itemsTextAcc(d.wk, step.a * d.wn)}.`, false, 6000);
        }
        if (isGift(d) && d.a === null && step.a && game.holds(hall) && buyer) this.toast(`«${game.countryOf(buyer)?.name ?? ''}» дарує вам: ${itemsTextAcc(d.wk, step.a)}.`, false, 6000);
        this.dealBusy = true;
        game
          .settleDeal(hall, d, step, paid, step.take || back || paid ? town.itemsNow() : null, town.liveText(now))
          .catch((error) => {
            console.error(error);
            // Not stored: everything is as it was.
            town.takeIn(d.store, d.gk, step.take);
            if (back) town.giveOut(d.store, d.gk, back);
            if (paid) town.giveOut(d.store, d.wk, paid);
          })
          .finally(() => (this.dealBusy = false));
        return;
      }
    }
  }

  /** Now and then the steward of the player's city gives what food it has to spare to the nearest country where people starve (not one it is at war with), once a day to each (see stall.ts). */
  private runGifts(): void {
    const { game } = this;
    const me = game.myHall;
    const now = game.now();
    if (now < this.giftsAt || game.status !== 'ready' || document.hidden || !me || !game.runs(me) || !this.stewardOn(me)) return;
    this.giftsAt = now + GIFTS_EVERY;
    const town = this.sim.peek(me.key);
    if (!town?.giftFor(1)) return;
    const given = [...game.boughtBy(me)].filter(isGift);
    const away = (hall: Hall) => Math.hypot(wrapDx(hall.col - me.col), hall.row - me.row);
    // (What is known of a country is from when it was last lived in: people there eat till then, and are not hungry for nobody having looked since.)
    const poor = [...game.halls.values()]
      .filter((hall) => this.canGive(hall) && !game.holds(hall) && game.relationWith(game.sideOf(hall))?.state !== AT_WAR && away(hall) <= TRADE_WAY && !given.some((d) => d.seller === hall.key && (now - d.at < GIFT_AGAIN || !settled(d))))
      .map((hall) => ({ hall, hungry: starving(game.mealsOf(hall)?.fed ?? [], Math.min(now, game.clockOf(hall) ?? 0) / 1000) }))
      .filter(({ hungry }) => hungry > 0)
      .sort((a, b) => away(a.hall) - away(b.hall));
    for (const { hall, hungry } of poor) {
      const store = this.giftStore(me, hall, 0);
      const gift = town.giftFor(hungry);
      if (!gift || !this.wayToTrade(me, hall, store).stands.length) continue;
      game.give(hall, store, gift.kind, gift.n).then(
        () => {
          town.gave(gift.kind, gift.n);
          this.toast(`Керівник дарує «${game.countryOf(hall)?.name ?? ''}» ${itemsTextAcc(gift.kind, gift.n)}: там голодують.`, false, 6000);
        },
        (error) => console.error(error),
      );
      return;
    }
  }

  /** What a hall's carriers are to pay for and fetch from other countries (see TownData.deals): the same array while nothing about it changes. */
  private dealsFor(hall: Hall): readonly TownDeal[] | null {
    if (!this.game.tradeReady || !this.game.runs(hall)) return null;
    const out: TownDeal[] = [];
    for (const { id, seller, store, crew, gk, gn, wk, wn, a, p, t } of this.game.boughtBy(hall)) {
      const there = this.game.halls.get(seller) ?? this.game.ruins.get(seller);
      if (!a || !there || settled({ gn, wn, a, p, t })) continue;
      out.push({ id, crew, gk, gn, wk, wn, a, p, t, way: this.wayToTrade(hall, there, store) });
    }
    const old = this.dealData.get(hall.key);
    const same = (x: TownDeal, y: TownDeal | undefined) => !!y && x.id === y.id && x.a === y.a && x.p === y.p && x.t === y.t && x.way === y.way;
    if (old && old.length === out.length && out.every((d, k) => same(d, old[k]))) return old;
    this.dealData.set(hall.key, out);
    return out;
  }

  /**
   * The way a country's carriers go to a trade warehouse of another (see
   * tradeWay): over open land and road, round buildings, not across the land
   * of anyone else but by their road. Looked for again when something is
   * built, not too often. Without stands when there is no way.
   */
  private wayToTrade(hall: Hall, seller: Hall, store: number): TownDeal['way'] {
    const { game } = this;
    const key = `${hall.key}>${seller.key}/${store}`;
    const from: unknown[] = [hall.col, hall.row, game.hallsVersion, this.land.version, game.zonesOf(hall), game.zonesOf(seller), game.storesOf(seller), game.waysOf(hall), game.waysOf(seller)];
    const old = this.tradeWays.get(key);
    const now = performance.now();
    if (old && (now - old.at < WAY_AGAIN || old.from.every((v, k) => v === from[k]))) return old.way;
    const near = [...game.halls.values()].filter((o) => game.countryOf(o));
    const ground = (col: number, row: number): number => {
      let road = false;
      let cost = 1;
      for (const o of near) {
        const dc = wrapDx(col - o.col);
        const dr = row - o.row;
        if (Math.abs(dc) <= 2 && Math.abs(dr) <= 2 && onHallFootprint({ col, row }, o)) return 0;
        if (!road && isWayRoad(wayAtCell(game.waysOf(o), col, row))) road = true;
        if (Math.abs(dc) > WAY_R || Math.abs(dr) > WAY_R || !inLand(o, col, row)) continue;
        const grid = game.zonesOf(o);
        const i = zoneIndex(o, col, row);
        const zone = grid && i >= 0 ? grid[i] : 0;
        if (zone === ROAD) road = true;
        else if (o.key !== hall.key && o.key !== seller.key) return 0;
        else if (zone === WAREHOUSE || isField(zone)) cost = 2;
        else if (isPasture(zone) || (grid && layoutOf(grid).at[i] >= 0)) return 0;
      }
      if (road) return 0.5;
      const code = this.lookup.code(col, row);
      return code >= 1 && code <= 3 ? cost : 0;
    };
    const cells = storeCells(this.storeIdsOf(seller)).get(store);
    const spots: [number, number][] = [];
    if (cells) {
      const own = new Set(cells);
      for (const i of cells) {
        const { col, row } = zoneCell(seller, i);
        for (const [dc, dr] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) if (!own.has(zoneIndex(seller, col + dc, row + dr))) spots.push([wrapCol(col + dc), row + dr]);
      }
      // Hemmed in all round: onto its own ground.
      if (!spots.some(([c, r]) => ground(c, r) > 0)) for (const i of cells) spots.push([zoneCell(seller, i).col, zoneCell(seller, i).row]);
    } else for (let dc = -3; dc <= 3; dc++) spots.push([wrapCol(seller.col + dc), seller.row + 3]);
    const found = tradeWay(spots, hall, ground, wrapCol, (a, b) => wrapDx(b - a));
    const on = new Set(found?.cells.map(([c, r]) => `${c},${r}`));
    const way: TownDeal['way'] = found ? { cells: found.cells, stands: spots.filter(([c, r]) => on.has(`${c},${r}`)), length: found.length } : { cells: [], stands: [], length: 0 };
    const kept = old && JSON.stringify(old.way) === JSON.stringify(way) ? old.way : way;
    this.tradeWays.set(key, { from, at: now, way: kept });
    return kept;
  }

  /** The button that opens a building's window: what the building is. */
  private placeLabel(hall: Hall, anchor: number): string {
    const grid = this.game.zonesOf(hall);
    if (grid?.[anchor] === WAREHOUSE) return this.offersOf(hall, anchor) ? 'Склад торгівлі' : 'Склад';
    const b = this.buildingOf(hall, anchor);
    return b ? (BUILDING_LABELS[b.kind] ?? 'Відкрити') : 'Відкрити';
  }

  /** Escape closes the topmost dialog; true if there was one. */
  escape(): boolean {
    if (this.cutscene) this.skipCutscene();
    else if (!this.wipeModal.hidden) this.closeModal(this.wipeModal);
    else if (!this.awayModal.hidden) this.closeModal(this.awayModal);
    else if (!this.placeModal.hidden) this.closePlace();
    else if (!this.hallModal.hidden) this.closeHall();
    else if (!this.moodModal.hidden) this.closeModal(this.moodModal);
    else if (!this.logModal.hidden) this.closeModal(this.logModal);
    else if (!this.chainsModal.hidden) this.closeModal(this.chainsModal);
    else if (!this.giftModal.hidden) this.closeModal(this.giftModal);
    else if (!this.relationModal.hidden) this.closeModal(this.relationModal);
    else if (!this.war.window.hidden) this.closeModal(this.war.window);
    else if (!this.buyModal.hidden) this.closeModal(this.buyModal);
    else if (!this.guideModal.hidden) this.closeGuide();
    else if (!this.buildModal.hidden) this.closeModal(this.buildModal);
    else if (!this.sheet.hidden && !this.founding) this.closeSheet();
    else if (this.dragZone) {
      this.dragZone = null;
      this.view.refresh();
    } else if (this.zoneMode) this.setZoneMode(0);
    else return false;
    return true;
  }

  /** Town halls to draw, and the place being picked (under the mouse, or chosen). */
  scene(hover: Cell | null, selected: Cell | null = null): Scene {
    let place: Cell | null = null;
    if (this.choosing) {
      if (this.candidate) place = this.candidate;
      else if (this.view.zoom() >= CHOOSE_MIN_ZOOM) place = hover ?? this.refused;
    }
    // While a zone rectangle is dragged out, the player's hall shows the zones as they would be.
    const drag = this.dragZone;
    const hall = this.game.myHall;
    let halls = this.halls;
    if (drag && hall && this.zoneMode === GATHER_MODE) {
      const gather = this.gatherAfterDrag(hall, drag);
      halls = halls.map((h) => (h.key === hall.key ? { ...h, gather } : h));
    } else if (drag && hall && this.zoneMode === ROAD) {
      const { grid, edit } = this.roadsAfterDrag(hall, drag);
      halls = halls.map((h) => (h.key === hall.key ? { ...h, zones: grid, ways: edit.chunks, reach: wayReach(h, edit.chunks) } : h));
    } else if (drag && hall && this.zoneMode && !this.anySize()) {
      const grid = this.zonesAfterDrag(hall, drag);
      const stores = this.zoneMode === STORE_MODE ? this.storeIdsAfter(hall, grid).ids : undefined;
      halls = halls.map((h) => (h.key === hall.key ? { ...h, zones: grid, ...(stores ? { stores } : {}) } : h));
    }
    const mode = this.zoneMode;
    let selection: Scene['selection'] = null;
    if (drag && mode && mode !== ROAD && this.zoning && !this.anySize()) {
      const color =
        mode === FIELD_MODE
          ? FIELD_COLOR
          : mode === SOW_MODE
            ? SOW_COLOR
            : mode === STORE_MODE
              ? STORE_COLOR
              : mode === GATHER_MODE
                ? GATHER_COLOR
                : grazing(mode)
                  ? PASTURE_COLOR
                : mode === AREA_MODE
                  ? this.areaColor()
                  : ZONE_STYLE[mode as 1 | 2].edge;
      selection = { col0: drag.start.col, row0: drag.start.row, col1: drag.end.col, row1: drag.end.row, color, erase: drag.erase };
    }
    return {
      halls,
      preview: place && {
        ...place,
        color: hexToRgb(this.colors.outer),
        inner: hexToRgb(this.colors.inner),
        valid: this.problemAt(place) === null,
        // The newest country: only the land no older neighbour has is its.
        land: freeLand(place, this.game.halls.values()),
      },
      selection,
      ghost: placing(mode) ? this.farmGhost(hover) : null,
      seat: mode === 0 ? this.seatPicked(selected) : null,
      reach: (mode === FIELD_MODE || mode === SOW_MODE) && !this.game.fieldsReady ? this.fieldReach() : null,
      fertility: mode === FIELD_MODE || mode === SOW_MODE ? this.fertilityCells(mode === SOW_MODE) : null,
      area: mode === AREA_MODE ? this.areaCells(this.areaOf, drag) : mode === DOOR_MODE ? this.doorArea() : mode === OVEN_MODE || grazing(mode) ? this.ovenArea() : mode === 0 ? this.areaCells(this.workplaceShown(selected)) : (mode === FIELD_MODE || mode === SOW_MODE) && this.game.fieldsReady ? this.farmFieldsArea() : pickingBind(mode) ? this.boundBeds() : null,
      beds: this.allBeds(),
      under: mode === SURVEY_MODE || mode === MINE_MODE ? this.underShown(hover) : null,
      logistics: this.logisticsOverlay(hover, selected),
      roofs: this.roofs,
      signs: this.tradeSigns(),
      floor: this.floorShown(),
      bakery: this.bakeryShown(selected),
      keep: this.keepTiles(),
      town: (draw) => {
        const hall = this.game.halls.get(draw.key);
        const town = hall && this.townOf(hall);
        return town ? town.view(this.game.now()) : null;
      },
      absent: (hall) => this.war.out(hall),
      fighters: () => this.war.figures(),
      riot: this.war.rebels.length > 0 || this.war.protests().length > 0,
      ruins: this.ruinList,
      now: this.game.now(),
      // The last people of a country lie where they fell for a while after it died out (where this page saw them die).
      caught: (hall) => {
        const own = this.game.halls.get(hall.key);
        return this.sim.peek(hall.key)?.caughtLately ?? (own && this.game.herdsOf(own)?.state?.caught) ?? null;
      },
      wounds: (draw) => {
        const hall = this.game.halls.get(draw.key);
        return this.sim.peek(draw.key)?.animalWounds ?? (hall && this.game.herdsOf(hall)?.state?.wounds) ?? null;
      },
      orders: (draw) => {
        const hall = this.game.halls.get(draw.key);
        return this.sim.peek(draw.key)?.animalOrders ?? (hall && this.game.herdsOf(hall)?.state?.orders) ?? null;
      },
      ruinBodies: (ruin) => {
        const now = this.game.now();
        if (now > ruin.fell + LIE * 1000 + 60_000) return null;
        const dead = this.sim.peek(ruin.key)?.view(now).dead;
        return dead?.length ? dead : null;
      },
      person: (key, id) => this.personNote(key, id),
      animal: (animal, health) => ({ title: `${animalNames(animal.species, animal.kin).title}: здоров'я ${shownHealth(health)} зі ${HEALTH}`, lines: [] }),
      ruinItems: (draw) => {
        const ruin = this.game.ruins.get(draw.key);
        return ruin ? this.ruinItemsOf(ruin) : null;
      },
    };
  }

  /**
   * What the page still waits for before the game shows: who is signed in,
   * the countries, the player's own people living through the time away;
   * null once there is nothing left to wait for.
   */
  opening(): 'auth' | 'countries' | 'town' | null {
    const { game } = this;
    if (!game.authKnown) return 'auth';
    if (game.status === 'loading') return 'countries';
    if (game.status !== 'ready') return null;
    const hall = game.myHall;
    if (!hall || !game.countryOf(hall)) return null;
    const town = this.sim.peek(hall.key);
    return town && (town.caughtUp || !town.owner) ? null : 'town';
  }

  /** Live progress of the offline catch-up worker while the opening screen waits for the player's town. */
  openingProgress(): { share: number; text: string } | null {
    const hall = this.game.myHall;
    const town = hall ? this.sim.peek(hall.key) : null;
    if (!town || town.caughtUp || town.catchUpSeconds < 60) return null;
    const pct = Math.round(town.catchUpShare * 100);
    return { share: town.catchUpShare, text: `Ваше місто проживає ${awayText(town.catchUpSeconds)}… ${pct}%` };
  }

  /** A country's people, brought in line with its data and stepped forward to now; null for a hall without a country. */
  private townOf(hall: Hall): Town | null {
    if (!this.game.countryOf(hall)) return null;
    // The player's own country, or someone else's they look at while its owner is away: this browser runs it.
    this.game.host(hall);
    const data = this.townData(hall);
    if (!data) return null;
    const runs = this.game.leads(hall);
    const now = this.game.now();
    const town = this.sim.town(hall, runs, now);
    town.sync(data, this.land.version);
    town.advance(now);
    // What its people are doing, for everyone else to see it as it is.
    if (runs && town.caughtUp) this.game.saveLive(hall, () => town.liveText(now));
    return town;
  }

  /**
   * What lies in the ruins of the countries of a hall's player that died out,
   * where its people reach it (see salvage.ts): the same object while that
   * stays the same.
   */
  private lootOf(hall: Hall): Loot | null {
    const ruins: { key: string; col: number; row: number; items: Items | null | undefined }[] = [];
    for (const ruin of this.game.ruins.values()) {
      if (ruin.home !== hall.home || ruin.key === hall.key) continue;
      // Only those near enough for the hall's reach to touch their square.
      const dc = Math.abs(wrapDx(ruin.col - hall.col));
      const dr = Math.abs(ruin.row - hall.row);
      if (dc > 2 * WAY_R || dr > 2 * WAY_R) continue;
      ruins.push({ key: ruin.key, col: ruin.col, row: ruin.row, items: this.game.itemsOf(ruin) });
    }
    const kept = this.loots.get(hall.key);
    if (kept && kept.hall.col === hall.col && kept.hall.row === hall.row && kept.from.length === ruins.length && kept.from.every((r, k) => r.key === ruins[k].key && r.items === ruins[k].items)) return kept.loot;
    const loot = lootFor(hall, ruins);
    this.loots.set(hall.key, { hall: { col: hall.col, row: hall.row }, from: ruins, loot });
    return loot;
  }

  /** What lies in a town in ruins: as the people of its player's country have it while they fetch it (one picked up goes at once), otherwise as stored. */
  ruinItemsOf(ruin: Hall): Items | null {
    const me = this.game.myHall;
    if (me && me.home === ruin.home) {
      const local = this.sim.peek(me.key)?.lootIn(ruin.key);
      if (local) return local;
    }
    return this.game.itemsOf(ruin) ?? null;
  }

  /** When a city was founded: with its country, unless it came to another one since. */
  private foundedAt(hall: Hall, country: Country): number | null {
    const at = country.capital === hall.key ? country.created : (hall.at ?? country.created);
    return typeof at === 'number' && Number.isFinite(at) ? at : null;
  }

  /** What a country's people go by: its zones, jobs, felled trees and the rest as stored; null for a hall without a country. */
  private townData(hall: Hall): TownData | null {
    const country = this.game.countryOf(hall);
    if (!country) return null;
    const leads = this.game.leads(hall);
    // Listened for by whoever runs the country too: its people go on from what was shown last.
    const live = this.game.liveOf(hall);
    const taken = this.takenOf(hall);
    return {
      zones: this.game.zonesOf(hall),
      jobs: this.pendingFor(hall) ?? this.game.jobsOf(hall),
      founded: this.foundedAt(hall, country),
      felled: taken.felled,
      // Without the server keeping mined stone nobody mines.
      mined: this.game.stoneReady ? taken.mined : undefined,
      woods: this.game.woodsReady,
      mixed: this.game.mixedReady,
      looks: this.game.looksOf(hall) ?? null,
      grove: this.game.groveOf(hall),
      dug: taken.dug,
      saplings: this.game.saplingsReady,
      folk: this.game.folkOf(hall),
      meals: this.game.mealsOf(hall),
      herds: this.game.herdsOf(hall) ?? null,
      plans: this.game.plansOf(hall) ?? null,
      orders: this.game.ordersReady,
      city: this.game.cityWorks ? { port: this.game.portReady, storeys: this.game.storeysReady, herds: this.game.herdsReady, mines: this.game.minesReady, smithy: this.game.smithyReady && this.game.ovensReady, district: this.game.districtsReady, army: this.game.barracksReady && this.game.plansReady, trade: this.game.tradeReady, bosses: this.game.plansReady } : null,
      staff: this.game.staffOf(hall),
      items: this.game.itemsOf(hall),
      itemsEpoch: this.game.itemsEpochOf(hall),
      clock: this.game.clockOf(hall),
      crops: this.game.cropsOf(hall),
      stores: this.game.storesOf(hall),
      gather: this.game.gatherOf(hall),
      loot: this.lootOf(hall),
      raid: this.raidOf(hall),
      alarms: this.alarmsOf(hall),
      war: this.game.warSince(hall),
      out: this.war.out(hall),
      trade: this.game.tradeOf(hall) ?? null,
      deals: this.dealsFor(hall),
      ways: this.game.waysOf(hall),
      ruins: this.game.ruinsReady,
      capture: this.grievedOf(hall),
      nights: true,
      others: this.othersOf(hall),
      land: hall.land ?? null,
      ...(this.game.districtsReady ? { border: this.borderOf(hall), seats: this.game.seatsOf(hall) } : {}),
      roads: this.roadsOf(hall),
      live: leads ? null : live,
      awaited: !leads && this.game.hosting,
      // People wait until everything stored about the country, and its land, is in (the player's own to catch up on time away, others' to get going, see Town.warmUp).
      ready: this.game.settled && this.game.liveHeard(hall) && this.landAround(hall) && (!!this.sim.peek(hall.key)?.caughtUp || !this.war.waits(hall)),
    };
  }

  /** What a hall's people need to work out the land their offices of the border give (see districts.ts): the same object while it stays the same. */
  private borderOf(hall: Hall): Border {
    const asleep = this.asleepOf(hall);
    const old = this.borders.get(hall.key);
    if (old && old.halls === this.game.hallsVersion && old.hall === hall && old.border.asleep === asleep) return old.border;
    const near = [...this.game.halls.values()].filter((o) => o !== hall && Math.max(Math.abs(wrapDx(o.col - hall.col)), Math.abs(o.row - hall.row)) <= 4 * WAY_R);
    const border = { claims: [hall, ...near], asleep };
    this.borders.set(hall.key, { halls: this.game.hallsVersion, hall, border });
    return border;
  }
  private readonly borders = new Map<string, { halls: number; hall: Hall; border: Border }>();

  /** What sleeps of a hall's city on land its offices of the border lost; null for nothing, and the same grid while it stays the same. */
  private asleepOf(hall: Hall): ZoneGrid | null {
    const zones = this.game.zonesStored(hall);
    if (!zones || zones === this.game.zonesOf(hall)) return null;
    const old = this.sleepers.get(hall.key);
    if (old && old.zones === zones && old.land === hall.land) return old.asleep;
    const asleep = asleepZones(zones, hall.land);
    this.sleepers.set(hall.key, { zones, land: hall.land, asleep });
    return asleep;
  }
  private readonly sleepers = new Map<string, { zones: ZoneGrid; land: Hall['land']; asleep: ZoneGrid | null }>();

  /** The land an office of the border with its north-west cell at `anchor` gives a hall, or would. */
  private seatSquare(hall: Hall, anchor: number, on: boolean): LandSquare | null {
    if (anchor < 0) return null;
    const key = `${hall.key}:${anchor}:${on}:${this.game.hallsVersion}`;
    if (this.seatShown?.key === key) return this.seatShown.square;
    const cells: LandSquare['cells'] = [];
    const taken: LandSquare['taken'] = [];
    const near = [...this.game.halls.values()].filter((o) => o !== hall && Math.max(Math.abs(wrapDx(o.col - hall.col)), Math.abs(o.row - hall.row)) <= 4 * WAY_R);
    for (const i of seatCells(anchor)) {
      const [dc, dr] = cellAt(i);
      const [col, row] = [hall.col + dc, hall.row + dr];
      // At work: all it holds past the land the city was founded with. Not yet: what would be new.
      const own = inLand(hall, col, row);
      if (on ? own && !CORE_LAND[i] : !own) (near.some((o) => inLand(o, col, row)) ? taken : cells).push({ col, row });
      else if (on && !own) taken.push({ col, row });
    }
    const square = { cells, taken, on };
    this.seatShown = { key, square };
    return square;
  }
  private seatShown: { key: string; square: LandSquare } | null = null;

  /** The land of the office of the border picked on the map, or whose window is open. */
  private seatPicked(selected: Cell | null): LandSquare | null {
    const at = this.workplaceShown(selected);
    const hall = at && this.game.halls.get(at.key);
    const b = hall ? this.buildingOf(hall, at.anchor) : null;
    if (!hall || b?.kind !== 'district') return null;
    return this.seatSquare(hall, b.anchor, !b.planned && !!this.sim.peek(hall.key)?.officeAt(b.anchor).active);
  }

  /** How many offices of the border a city has or is to have: each next one is dearer. */
  private officesOf(hall: Hall | null): number {
    return hall ? layoutOf(this.game.zonesOf(hall)).buildings.filter((b) => b.kind === 'district').length : 0;
  }

  /** What a working building costs, as it would be placed now: an office of the border by how many there are. */
  private priceOf(kind: PlacedKind | 'home', w: number, h: number, material = ANY_MATERIAL): [number, number][] {
    const cost = costOf(kind, w, h, material);
    const times = kind === 'district' ? districtPrice(this.officesOf(this.game.myHall)) : 1;
    return times === 1 ? cost : cost.map(([k, n]) => [k, n * times]);
  }

  /** The border grew or shrank as somebody came to run an office, or left. */
  private borderMoved: { cells: number; at: number } | null = null;
  /** How the border moved just now, as the time away was caught up (cells given, or lost when below 0); 0 when it did not. */
  private borderNews(): number {
    return this.borderMoved && performance.now() - this.borderMoved.at < 3000 ? this.borderMoved.cells : 0;
  }

  private tellSeats(hall: Hall, before: Uint8Array | null | undefined): void {
    if (!this.game.holds(hall) || hall.land === before) return;
    const size = (land: Uint8Array | null | undefined) => (land ?? CORE_LAND).reduce((n, v) => n + v, 0);
    const grew = size(hall.land) - size(before);
    this.borderMoved = { cells: grew, at: performance.now() };
    if (grew > 0) this.toast(`Кордон міста виріс на ${grew} ${cellsGot(grew)}.\nТепер там можна будувати.`, false, 6000);
    else if (grew < 0) this.toast(`Управа без керівника: місто втратило ${-grew} ${cellsGot(-grew)} землі.\nБудівлі там заснули. Повернеться керівник, прокинуться й вони.`, true, 9000);
  }

  /**
   * The middle cells of the other town halls near enough to a hall for their
   * land to matter to its people (round it, and along its road past the
   * border): the same array while they stay the same.
   */
  private othersOf(hall: Hall): readonly OtherLand[] {
    const ways = this.game.waysOf(hall);
    const old = this.othersCache.get(hall.key);
    if (old && old.halls === this.game.hallsVersion && old.ways === ways) return old.list;
    const list: OtherLand[] = [];
    for (const other of this.game.halls.values()) {
      if (other.key === hall.key || Math.max(Math.abs(wrapDx(other.col - hall.col)), Math.abs(other.row - hall.row)) > WAY_R + landRadius(other.land) + 1) continue;
      list.push({ col: other.col, row: other.row, land: other.land });
    }
    // A chunk of road is a claim chunk too: a country with land on it has its hall there or next to it.
    if (ways) {
      const seen = new Set(list.map((o) => `${o.col},${o.row}`));
      for (const id of ways.keys()) {
        const [c0, r0] = chunkCorner(id);
        for (const other of this.hallsRound(c0, r0)) {
          const k = `${other.col},${other.row}`;
          if (other.key === hall.key || seen.has(k)) continue;
          seen.add(k);
          list.push({ col: other.col, row: other.row, land: other.land });
        }
      }
    }
    const halls = this.game.hallsVersion;
    if (old && old.list.length === list.length && old.list.every((o, k) => o.col === list[k].col && o.row === list[k].row && (o.land ?? null) === (list[k].land ?? null))) {
      this.othersCache.set(hall.key, { ...old, halls, ways });
      return old.list;
    }
    this.othersCache.set(hall.key, { list, halls, ways });
    return list;
  }

  /** What other countries' people, and those of towns now in ruins, took past a hall's border: gone for this one too (see gone.ts). The same while nothing changes. */
  private goneOf(hall: Hall): Gone | null {
    const { game } = this;
    const near: Taker[] = [];
    const from: unknown[] = [this.land.version];
    for (const halls of [game.halls, game.ruins]) {
      for (const other of halls.values()) {
        if (other.key === hall.key) continue;
        const taker: Taker = {
          col: other.col,
          row: other.row,
          fell: other.fell,
          land: other.land,
          zones: game.zonesOf(other),
          felled: game.felledOf(other),
          mined: game.minedOf(other),
          dug: game.dugOf(other) ?? null,
          ways: game.waysOf(other),
        };
        if (!takesNear(hall, taker)) continue;
        near.push(taker);
        // A living country's zones do not matter: nobody else gathers on its land.
        from.push(other.key, taker.fell, taker.fell === undefined ? null : taker.zones, taker.felled, taker.mined, taker.dug, taker.ways);
      }
    }
    const old = this.goneCache.get(hall.key);
    if (old && sameList(old.from, from)) return old.gone;
    const byteAt = (col: number, row: number) => (this.land.isDetailed(col, row) ? this.land.byte(col, row) : 0);
    const grown = (col: number, row: number) => (byteAt(col, row) % CODES ? treeCount(wrapCol(col), row, byteAt(col, row)) : 0);
    const rocks = (col: number, row: number) => (byteAt(col, row) % CODES ? rockCount(wrapCol(col), row, byteAt(col, row), grown(col, row)) : 0);
    const gone = near.length ? goneRound(hall, near, grown, rocks) : null;
    this.goneCache.set(hall.key, { from, gone });
    return gone;
  }

  /** Trees felled (and wild plants gathered), boulders mined and saplings dug in a hall's reach, by its own people or, past its border, by anyone. */
  private takenOf(hall: Hall): Taken {
    const { game } = this;
    const gone = this.goneOf(hall);
    const from = [gone, game.felledOf(hall), game.minedOf(hall), game.dugOf(hall)] as const;
    const old = this.takenCache.get(hall.key);
    if (old && sameList(old.from, from)) return old.taken;
    const taken: Taken = { felled: withGone(from[1], gone, 'felled'), mined: withGone(from[2], gone, 'mined'), dug: withGone(from[3], gone, 'dug') };
    this.takenCache.set(hall.key, { from: [...from], taken });
    return taken;
  }

  /**
   * Other countries' built road a hall's people may walk along (roads of
   * different countries join up, see ways.ts): the cells of it, [col, row],
   * of every country whose road may reach as far as the hall's own people
   * go (round the hall, or along its road past the border), off the hall's
   * own land; null for none. The same array while nothing it comes from
   * changes.
   */
  private roadsOf(hall: Hall): readonly (readonly [number, number])[] | null {
    const { game } = this;
    const ways = game.waysOf(hall);
    const extent = Math.max(WAY_R, wayReach(hall, ways));
    const mates: Hall[] = [];
    for (const other of game.halls.values()) {
      if (other.key === hall.key || !game.countryOf(other)) continue;
      const reach = extent + Math.max(WAY_R, wayReach(other, game.waysOf(other))) + 1;
      if (Math.abs(wrapDx(other.col - hall.col)) <= reach && Math.abs(other.row - hall.row) <= reach) mates.push(other);
    }
    const from: unknown[] = [ways, hall.land ?? null];
    for (const o of mates) from.push(o.key, game.zonesOf(o), game.waysOf(o), o.land ?? null);
    const old = this.roadsCache.get(hall.key);
    if (old && old.from.length === from.length && old.from.every((v, k) => v === from[k])) return old.list;
    const list: (readonly [number, number])[] = [];
    const seen = new Set<number>();
    for (const o of mates) {
      for (const [col, row] of builtRoads({ col: o.col, row: o.row, zones: game.zonesOf(o), land: o.land ?? null, ways: game.waysOf(o) })) {
        // The hall's own land is its own, whatever another country has there.
        if (inLand(hall, col, row)) continue;
        const k = row * GRID_COLS + col;
        if (seen.has(k)) continue;
        seen.add(k);
        list.push([col, row]);
      }
    }
    const out = list.length ? list : null;
    this.roadsCache.set(hall.key, { from, list: out, cells: seen });
    return out;
  }

  /** Whether another country has built road on a cell that the hall's people walk along (see roadsOf): road of the hall's own may start from it. */
  private sharedRoad(hall: Hall): (col: number, row: number) => boolean {
    this.roadsOf(hall);
    const cells = this.roadsCache.get(hall.key)?.cells;
    return (col, row) => !!cells?.has(row * GRID_COLS + (((col % GRID_COLS) + GRID_COLS) % GRID_COLS));
  }

  /** The town halls in the claim chunk of a cell and the eight round it: the only ones whose land may reach the cell. */
  private hallsRound(col: number, row: number): Hall[] {
    const cx = Math.floor((((col % GRID_COLS) + GRID_COLS) % GRID_COLS) / CLAIM_CHUNK);
    const cy = Math.floor(row / CLAIM_CHUNK);
    const out: Hall[] = [];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const other = this.game.halls.get(`${(cx + dx + CHUNK_COLS) % CHUNK_COLS}_${cy + dy}`);
        if (other) out.push(other);
      }
    }
    return out;
  }

  /** True on the land of a country other than the given hall's. */
  private foreignLand(hall: Hall, col: number, row: number): boolean {
    for (const other of this.hallsRound(col, row)) {
      if (other.key === hall.key) continue;
      if (inLand(other, col, row)) return true;
    }
    return false;
  }

  /** The page is closed or put away: where everyone is goes to the others at once, and the countries it runs are left to them. */
  private leave(): void {
    for (const hall of this.game.halls.values()) {
      const town = this.game.leads(hall) ? this.sim.peek(hall.key) : null;
      const now = this.game.now();
      if (town?.owner && town.caughtUp && town.steppedAt > now - 5000) this.game.saveLive(hall, () => town.liveText(now), true);
    }
    this.game.leave();
  }

  /** Keeps where the player's own people are and what lies where in the browser, for the page to carry on from when it opens again. */
  private keepTown(): void {
    const uid = this.game.user?.uid;
    if (uid) for (const hall of this.game.myCities) this.keepTownOf(hall, uid);
  }

  private keepTownOf(hall: Hall, uid: string): void {
    const state = this.sim.peek(hall.key)?.state();
    if (!state) return;
    try {
      localStorage.setItem(townStateKey(uid, hall.key), JSON.stringify(state));
    } catch {
      // Storage full or off: the page then starts everyone at their work instead.
    }
  }

  /** The land round a hall has loaded in full, as far as its people may walk past the border, so its trees and slopes are known. */
  private landAround(hall: Hall): boolean {
    const r = WAY_R;
    return [-r, r].every((dr) => [-r, r].every((dc) => this.land.isDetailed(hall.col + dc, hall.row + dr)));
  }

  /** Full-detail land tiles under the player's own cities: their people need their trees and land even while they are out of view. */
  private keepTiles(): number[] {
    const cities = this.game.myCities;
    if (!cities.length) return NO_TILES;
    const ids = new Set<number>();
    for (const hall of cities) this.tilesUnder(hall, ids);
    return [...ids];
  }

  private tilesUnder(hall: Hall, ids: Set<number>): void {
    const r = WAY_R;
    const most = ids.size + 24;
    for (const dr of [-r, r]) {
      for (const dc of [-r, r]) {
        const col = (((hall.col + dc) % GRID_COLS) + GRID_COLS) % GRID_COLS;
        const row = Math.max(0, Math.min(GRID_ROWS - 1, hall.row + dr));
        ids.add(Math.floor(row / TILE_SIZE) * TILE_COLS + Math.floor(col / TILE_SIZE));
      }
    }
    // And under road planned far out: its builders clear the trees and boulders there.
    for (const [id, chunk] of this.game.waysOf(hall) ?? []) {
      if (ids.size >= most) break;
      if (!chunk.some(isWayPlan)) continue;
      const [c0, r0] = chunkCorner(id);
      for (const row of [r0, Math.min(GRID_ROWS, r0 + WAY_CHUNK) - 1]) {
        for (const col of [c0, c0 + WAY_CHUNK - 1]) ids.add(Math.floor(row / TILE_SIZE) * TILE_COLS + Math.floor(col / TILE_SIZE));
      }
    }
  }

  // Zones

  /** True while a drag on the map marks a zone instead of moving the map. */
  get zoning(): boolean {
    // Placing a farm or sawmill takes taps (to put it down), and moving a door or picking a bind target takes taps: drags move the map.
    // A mill or a bakery of any size is drawn out on the map, as a zone is.
    if (this.anySize()) return true;
    return this.zoneMode !== 0 && !placing(this.zoneMode) && this.zoneMode !== DOOR_MODE && this.zoneMode !== OVEN_MODE && this.zoneMode !== LURE_MODE && this.zoneMode !== SURVEY_MODE && !pickingBind(this.zoneMode);
  }

  /** A drag (or a tap) on the map starts marking a zone from a cell. */
  zoneStart(cell: Cell | null, x = NaN, y = NaN): void {
    const hall = this.game.myHall;
    const mode = this.zoneMode;
    if (!cell || !hall || !this.zoning) return;
    if (this.anySize()) {
      this.dragFrom = { x, y };
      this.dragZone = { start: cell, end: cell, erase: false, cells: [cell] };
      this.updateBanner();
      this.view.refresh();
      return;
    }
    // Starting on what the tool makes clears it instead (a home counts as residential, any field of the farm as its field).
    const here = zoneAt(this.game.zonesOf(hall), hall, cell.col, cell.row);
    let erase: boolean;
    if (mode === ROAD) {
      // Road marked to take up is drawn again instead: it stays.
      const way = wayAtCell(this.game.waysOf(hall), cell.col, cell.row);
      const at = zoneIndex(hall, cell.col, cell.row);
      const marked = isRoad(here) ? this.game.gatherOf(hall)?.[at] === UNBUILD : way === WAY_DOOMED;
      erase = !marked && (isRoad(here) || way > 0);
    }
    else if (mode === FIELD_MODE) erase = isField(here) && !(this.game.fieldsReady && this.strayField(hall, zoneIndex(hall, cell.col, cell.row)));
    else if (mode === SOW_MODE) erase = (here === FIELD_TO_SOW || here === FIELD_SOWN) && (this.cropsAt(hall)?.next[zoneIndex(hall, cell.col, cell.row)] === 1) === this.sowPotato;
    else if (mode === STORE_MODE) erase = here === WAREHOUSE;
    else if (grazing(mode)) erase = this.pastureMarked(hall, zoneIndex(hall, cell.col, cell.row));
    else if (mode === GATHER_MODE) erase = GATHERED.includes(this.game.gatherOf(hall)?.[reachOf(hall, cell.col, cell.row)] ?? 0);
    else if (mode === AREA_MODE) {
      const b = this.areaOf ? this.buildingOf(hall, this.areaOf.anchor) : null;
      erase = !!b && markedZone(b, this.fieldTies(hall)).includes(zoneIndex(hall, cell.col, cell.row));
    } else erase = inZone(here, mode as 1 | 2);
    this.dragZone = { start: cell, end: cell, erase, cells: [cell] };
    this.updateBanner();
    this.view.refresh();
  }

  zoneMove(cell: Cell | null): void {
    const drag = this.dragZone;
    if (!drag || !cell) return;
    if (cell.col === drag.end.col && cell.row === drag.end.row) return;
    // A road goes over every cell the finger passed, side by side.
    const cells = this.zoneMode === ROAD ? [...drag.cells, ...cellsBetween(drag.end, cell)] : drag.cells;
    this.dragZone = { ...drag, end: cell, cells };
    if (this.anySize()) this.updateMaterials();
    this.updateBanner();
    this.view.refresh();
  }

  /** The drag ended: mark (or clear) the zone and store it. */
  zoneEnd(): void {
    const drag = this.dragZone;
    this.dragZone = null;
    const hall = this.game.myHall;
    if (!drag || !hall || !this.zoneMode) return;
    if (this.anySize()) {
      this.workEnd(drag);
      return;
    }
    if (this.zoneMode === ROAD) {
      this.roadEnd(hall, drag);
      return;
    }
    if (this.zoneMode === FIELD_MODE || this.zoneMode === SOW_MODE) {
      this.fieldEnd(hall, drag);
      return;
    }
    if (grazing(this.zoneMode)) {
      this.pastureEnd(drag);
      return;
    }
    if (this.zoneMode === GATHER_MODE) {
      this.gatherEnd(hall, drag);
      return;
    }
    if (this.zoneMode === AREA_MODE) {
      this.areaEnd(hall, drag);
      return;
    }
    const store = this.zoneMode === STORE_MODE;
    const before = this.game.zonesOf(hall);
    let after = this.zonesAfterDrag(hall, drag);
    if (drag.erase) this.spareCity(hall, changedCells(before, after));
    this.view.refresh();
    // Homes are not wiped away with their zone: builders pull them down. Marking the zone again over a home marked so keeps it.
    if (this.zoneMode === RESIDENTIAL) {
      const rect = { col0: drag.start.col, row0: drag.start.row, col1: drag.end.col, row1: drag.end.row };
      const unbuild = this.unbuildAfter(hall, before, after, drag.erase ? [] : rectCells(hall, rect).map((c) => c.i));
      if (unbuild) {
        after = unbuild.grid;
        this.game.saveGather(hall, unbuild.marks).then(
          () => {
            if (unbuild.doomed) this.toast(`Будівельники розберуть домівки.\n${UNBUILD_CELL} с на клітинку, колоди чи каміння з них віднесуть на склад. Позначте житлову зону знову, щоб скасувати.`, false, 5600);
            this.view.refresh();
          },
          (error) => {
            console.error(error);
            this.toast('Сервер не зберіг, що розібрати: правила бази ще не оновлено.', true);
          },
        );
        if (sameZones(before, after)) return;
      }
    }
    if (sameZones(before, after)) {
      if (!drag.erase && store && this.storeTarget) this.toast('Розширення має торкатися складу.\nПроведіть від його краю по вільній рівній землі.', true);
      else if (!drag.erase) {
        const what = store ? 'Склад' : 'Зону';
        this.toast(`${what} тут не позначити.\nПотрібна вільна рівна земля своєї країни, поза ратушею, дорогами й будинками.`, true);
      }
      return;
    }
    if (!this.game.zonesReady) {
      this.toast('Зони поки не зберігаються: сервер гри ще не оновлено.', true);
      return;
    }
    const homes = this.zoneMode === RESIDENTIAL && !drag.erase;
    const stores = store && !drag.erase;
    const extended = stores && this.storeTarget > 0;
    const numbered = store ? this.storeIdsAfter(hall, after) : null;
    // The new warehouse, when it is to be one for trade: its number, and a cell of it.
    const known = new Set(this.storeIdsOf(hall));
    const market = stores && !extended && this.storeTrade && numbered ? numbered.ids.findIndex((id) => id > 0 && !known.has(id)) : -1;
    // Plots newly marked for homes: the homes going up there are of the material picked.
    const plots: number[] = [];
    if (homes) for (let i = 0; i < after.length; i++) if (after[i] === RESIDENTIAL && before?.[i] !== RESIDENTIAL) plots.push(i);
    if (plots.length) this.game.saveLooks(hall, plots, this.material).catch((error) => console.error(error));
    this.game.saveZones(hall, after, numbered?.ids, numbered?.gone).then(
      () => {
        if (homes && this.nobodyDoes(hall, BUILDING)) this.needBuilders(hall);
        else if (homes && this.material && this.shortOf(hall, costOf('home', 1, 1, this.material)))
          this.toast(`Для домівок бракує ${MATERIAL_ITEMS[this.material] === STONE || MATERIAL_ITEMS[this.material] === SANDSTONE ? 'каміння' : 'колод'}.\nЇх зводитимуть ${MATERIAL_OF[this.material]}, по ${itemsText(MATERIAL_ITEMS[this.material], 1)} на клітинку, а такого матеріалу у країні немає.`, true, 5600);
        else if (homes && !this.material && this.shortOf(hall, [[WOOD, 1]])) this.toast('Для домівок бракує колод.\nТреба по колоді на клітинку, а у країні їх немає: позначте дерева кнопкою видобутку.', true, 5600);
        if (extended) this.toast(`Склад розширено: тепер у ньому ${this.storeSize(hall, this.storeTarget)} ${cellsWord(this.storeSize(hall, this.storeTarget))}.`, false, 4200);
        else if (market >= 0) this.openMarket(hall, numbered!.ids[market], market);
        else if (stores) this.needCarriers(hall);
      },
      (error) => {
        console.error(error);
        this.toast('Сервер не зберіг зону. Спробуйте ще раз.', true);
      },
    );
  }

  /** The marks to gather once the drag is let go: the cells of the rectangle with trees, boulders or wild wheat people can get to marked, or their marks cleared. */
  private gatherAfterDrag(hall: Hall, drag: { start: Cell; end: Cell; erase: boolean }): GatherGrid {
    const rect = { col0: drag.start.col, row0: drag.start.row, col1: drag.end.col, row1: drag.end.row };
    const town = this.sim.peek(hall.key);
    const kindAt = (i: number) => this.gatherKind(town?.resourceAt(i));
    return applyGather(this.game.gatherOf(hall), hall, rect, drag.erase, kindAt);
  }

  /** What a cell is marked to gather for, from what is there (boulders only once the server keeps mined stone); 0 where people cannot get to it. */
  private gatherKind(res: ReturnType<Town['resourceAt']> | undefined): number {
    if (!res || !res.reachable) return 0;
    return gatherKindOf(res.trees || (res.planted ? 1 : 0), this.game.stoneReady ? res.rocks : 0, res.wild, res.loot);
  }

  /** A drag of the gathering tool ended: the marks are stored, and the player told if nobody will gather. */
  private gatherEnd(hall: Hall, drag: { start: Cell; end: Cell; erase: boolean }): void {
    const before = this.game.gatherOf(hall);
    const after = this.gatherAfterDrag(hall, drag);
    this.view.refresh();
    if (after === before || (!before && !after.some((v) => v !== 0))) {
      if (!drag.erase) this.toast(`Тут нічого добувати або туди не дійти.\nЛюди добувають дерева, каміння, дику пшеницю, картоплю й речі у ваших руїнах: у своїй країні або до ${WALK_BEYOND} клітинок за кордоном, не в чужій країні й не на дорозі. У гори не заходять: каміння добувають з краю.`, true, 6400);
      return;
    }
    if (!this.game.gatherReady) {
      this.toast('Видобуток поки не зберігається: сервер гри ще не оновлено.', true);
      return;
    }
    if (drag.erase) this.spareCity(hall, changedCells(before, after));
    this.game.saveGather(hall, after).then(
      () => {
        if (!drag.erase) this.needGatherers(hall);
      },
      (error) => {
        console.error(error);
        this.toast('Сервер не зберіг видобуток. Спробуйте ще раз.', true);
      },
    );
  }

  /** Tells the player when nobody will gather what they marked: only workers in no working building's slot do. */
  private needGatherers(hall: Hall): void {
    if (this.stewardOn(hall) || this.spareWorkers(hall) > 0) return;
    this.toast('Нікому добувати: додайте робітників у ратуші.\nДобувають робітники без робочої будівлі, а таких зараз немає. Дайте людям роботу «Робітники».', true, 5600);
  }

  /** Whether the town hall has its steward, who shares everybody out. */
  private stewardOn(hall: Hall): boolean {
    return stewardCount(this.peopleOf(hall).adults, this.jobsOf(hall)) > 0;
  }

  /** Whether nobody has a job, and the player is to see to that: a steward sends people as there is work. */
  private nobodyDoes(hall: Hall, job: typeof BUILDING | typeof TRANSPORT): boolean {
    return !this.stewardOn(hall) && jobCounts(this.peopleOf(hall).adults, this.jobsOf(hall))[job] <= 0;
  }

  /** Tells the player when nobody will build what they have just planned. */
  private needBuilders(hall: Hall): void {
    if (!this.nobodyDoes(hall, BUILDING)) return;
    this.toast('Немає будівельників: додайте їх у ратуші.\nДайте людям роботу «Будівництво», і вони збудують.', true, 5600);
  }

  /** " Бракує: 2 камені." when the country has less of what a building takes than it takes (in its warehouses and lying about); "" otherwise. */
  private shortOf(hall: Hall, cost: [number, number][]): string {
    const town = this.sim.peek(hall.key);
    if (!town) return '';
    const { kept, loose } = town.stores();
    const short = cost.map(([kind, n]): [number, number] => [kind, n - amountOf(kept, kind) - amountOf(loose, kind)]).filter(([, n]) => n > 0);
    return short.length ? ` Бракує: ${costText(short)}.` : '';
  }

  /** Tells the player when nobody will carry things to the warehouse they have just marked. */
  private needCarriers(hall: Hall): void {
    if (!this.nobodyDoes(hall, TRANSPORT)) {
      this.toast('Склад позначено.', false, 2600);
      return;
    }
    this.toast('Немає транспортувальників: додайте їх у ратуші.\nДайте людям роботу «Транспортування», і вони зноситимуть речі на склад.', true, 5600);
  }

  zoneCancel(): void {
    if (!this.dragZone) return;
    this.dragZone = null;
    this.updateBanner();
    this.view.refresh();
  }

  /** A road drag ended: mark (or clear) the way for the road and store it; people tread it into road. */
  private roadEnd(hall: Hall, drag: { start: Cell; end: Cell; erase: boolean; cells: Cell[] }): void {
    const before = this.game.zonesOf(hall);
    const { grid: drawn, edit, added } = this.roadsAfterDrag(hall, drag);
    this.updateBanner();
    this.view.refresh();
    // Built road is not wiped away: builders take it up (planned road goes at once). Road drawn again over road marked so stays.
    const unbuild = this.unbuildAfter(hall, before, drawn, drag.erase ? [] : drag.cells.map((c) => zoneIndex(hall, c.col, c.row)));
    const grid = unbuild?.grid ?? drawn;
    if (unbuild) {
      this.game.saveGather(hall, unbuild.marks).then(
        () => {
          if (unbuild.doomed) this.toast(TAKING_UP, false, 5000);
          this.view.refresh();
        },
        (error) => {
          console.error(error);
          this.toast('Сервер не зберіг, що розібрати: правила бази ще не оновлено.', true);
        },
      );
    }
    const zonesChanged = !sameZones(before, grid);
    const waysChanged = edit.changed.length > 0;
    if (drag.erase) this.spareCity(hall, [...changedCells(before, grid), ...(unbuild ? changedCells(this.game.gatherOf(hall), unbuild.marks) : [])]);
    const beyond = edit.added;
    if (unbuild && !zonesChanged && !waysChanged) return;
    if (!zonesChanged && !waysChanged) {
      if (!drag.erase) this.toast(edit.refused > 0 ? ROAD_REFUSED : ROAD_WHERE, true);
      return;
    }
    if ((zonesChanged && !this.game.zonesReady) || (waysChanged && !this.game.waysReady)) {
      this.toast(waysChanged && !this.game.waysReady ? 'Дороги за кордоном поки не зберігаються: сервер гри ще не оновлено.' : 'Дороги поки не зберігаються: сервер гри ще не оновлено.', true);
      if ((zonesChanged && !this.game.zonesReady) || !zonesChanged) return;
    }
    const saves: Promise<void>[] = [];
    if (zonesChanged) saves.push(this.game.saveZones(hall, grid));
    if (waysChanged && this.game.waysReady) saves.push(this.game.saveWays(hall, edit));
    Promise.all(saves).then(
      () => {
        if (edit.doomed > 0) this.toast(TAKING_UP, false, 5000);
        if (added <= 0) return;
        const out =
          beyond > 0
            ? ` За кордоном ${beyond} ${cellsWord(beyond)}: туди виходять будівельники. Колоди з дерев на шляху несуть додому, хоч би як далеко.`
            : '';
        const part = edit.refused > 0 ? ` ${edit.refused} ${cellsWord(edit.refused)} не позначено: там вода, чужа країна або шлях відірвався від вашої землі й дороги.` : '';
        const none = this.nobodyDoes(hall, BUILDING);
        const lead = none ? 'Немає будівельників: додайте їх у ратуші.\nДайте людям роботу «Будівництво». Креслення дороги готове.' : 'Креслення дороги готове.\n';
        this.toast(`${lead} Будівельники прокладуть її: зрубають дерева, видобудуть каміння й приберуть речі на шляху, тоді ${ROAD_MINUTES} на клітинку.${out}${part}`, none, 8000);
      },
      (error) => {
        console.error(error);
        this.toast('Сервер не зберіг дорогу: правила бази ще не оновлено.', true);
      },
    );
  }

  /**
   * Built road and homes that a drag would wipe away (`before` → `after`)
   * stay, marked to pull down: builders take them apart (see 'unbuild' in
   * sites.ts). `keep`: cells drawn over again, whose marks go. The zones and
   * the marks after, and how many cells were newly marked; null when the
   * server does not keep such marks yet or nothing changes.
   */
  private unbuildAfter(hall: Hall, before: ZoneGrid | null, after: ZoneGrid, keep: number[]): { grid: ZoneGrid; marks: GatherGrid; doomed: number } | null {
    if (!this.game.unbuildReady || !before || !this.game.holds(hall)) return null;
    const old = this.game.gatherOf(hall);
    const marks = old ? old.slice() : new Uint8Array(REACH_CELLS);
    const grid = after.slice();
    let doomed = 0;
    let changed = false;
    const layout = layoutOf(before);
    for (let i = 0; i < ZONE_CELLS; i++) {
      if (before[i] === after[i]) continue;
      if (before[i] === ROAD) {
        grid[i] = ROAD;
        if (marks[i] !== UNBUILD) {
          marks[i] = UNBUILD;
          doomed++;
          changed = true;
        }
        continue;
      }
      const k = layout.at[i];
      const b = k >= 0 ? layout.buildings[k] : null;
      if (b?.kind !== 'home') continue;
      // The whole home stands till it is pulled down; its cells the drag took are marked.
      for (const j of b.cells) grid[j] = before[j];
      if (after[i] === 0 && marks[i] !== UNBUILD) {
        marks[i] = UNBUILD;
        doomed++;
        changed = true;
      }
    }
    for (const i of keep) {
      if (i >= 0 && marks[i] === UNBUILD) {
        marks[i] = 0;
        changed = true;
      }
    }
    return changed ? { grid, marks, doomed } : null;
  }

  /** Road after a drag: within the country (in its zones) and past the border (chunk by chunk), and how many cells were planned in all. */
  private roadsAfterDrag(hall: Hall, drag: { erase: boolean; cells: Cell[] }): { grid: ZoneGrid; edit: WayEdit; added: number } {
    const inner = applyRoads(this.game.zonesOf(hall), hall, drag.cells, drag.erase, this.lookup.code);
    // Trees and boulders on the land as loaded in full (less those gatherers took); until then a cell cannot take road (-1).
    const { felled, mined } = this.takenOf(hall);
    const things = (col: number, row: number) => {
      if (!this.land.isDetailed(col, row)) return -1;
      const g = reachOf(hall, col, row);
      const out = g >= 0 && pastBorder(hall.land, g);
      const byte = this.land.byte(col, row);
      const grown = treeCount(wrapCol(col), row, byte);
      const rocks = rockCount(wrapCol(col), row, byte, grown);
      return Math.max(0, grown - (out ? (felled?.[g] ?? 0) : 0)) + Math.max(0, rocks - (out ? (mined?.[g] ?? 0) : 0));
    };
    const outer = applyWays(this.game.waysOf(hall), hall, drag.cells, drag.erase, this.lookup.code, things, (col, row) => this.foreignLand(hall, col, row), this.sharedRoad(hall), this.game.unwaysReady);
    return { grid: inner.grid, edit: outer, added: inner.added + outer.added };
  }

  private zonesAfterDrag(hall: Hall, drag: { start: Cell; end: Cell; erase: boolean; cells: Cell[] }): ZoneGrid {
    if (this.zoneMode === ROAD) return this.roadsAfterDrag(hall, drag).grid;
    const rect = { col0: drag.start.col, row0: drag.start.row, col1: drag.end.col, row1: drag.end.row };
    const grid = this.game.zonesOf(hall);
    if (this.zoneMode === FIELD_MODE) return grid ? applyFields(grid, hall, rect, this.fieldFarm, drag.erase, this.lookup.code, this.fieldTies(hall)) : new Uint8Array(0);
    if (this.zoneMode === SOW_MODE) return grid ? applySow(grid, hall, rect, this.fieldFarm, drag.erase, this.fieldTies(hall)) : new Uint8Array(0);
    if (this.zoneMode === STORE_MODE) {
      const after = applyZones(grid, hall, rect, WAREHOUSE, drag.erase, this.lookup.code);
      return drag.erase || !this.storeTarget ? after : this.joinedToStore(hall, grid, after);
    }
    if (this.zoneMode !== RESIDENTIAL && this.zoneMode !== COMMERCIAL) return grid ?? new Uint8Array(0);
    return applyZones(grid, hall, rect, this.zoneMode, drag.erase, this.lookup.code);
  }

  /**
   * Which warehouse each cell of a hall's warehouse ground belongs to: as
   * stored, and for ground marked before warehouses had numbers, each patch
   * of it that touches together.
   */
  /** Whether the mill or bakery at `anchor` keeps its first input tie on the cells next to its anchor (an old 2 × 2 one; see ownsInputSlots). */
  private ownsSlotsAt(hall: Hall, anchor: number): boolean {
    const b = layoutOf(this.game.zonesOf(hall)).buildings.find((x) => x.anchor === anchor);
    return !b || ownsInputSlots(b);
  }

  private storeIdsOf(hall: Hall): Uint8Array {
    const zones = this.game.zonesOf(hall);
    const stores = this.game.storesOf(hall);
    const cached = this.storeIdCache.get(hall.key);
    if (cached && cached.zones === zones && cached.stores === stores) return cached.ids;
    const ids = storeIds(zones, stores?.cells ?? null);
    this.storeIdCache.set(hall.key, { zones, stores, ids });
    return ids;
  }

  /**
   * The warehouse numbers once `after` is stored: new warehouse ground is a
   * warehouse of its own (even right next to another), or part of the one
   * being made bigger; `gone`: warehouses with no ground left.
   */
  private storeIdsAfter(hall: Hall, after: ZoneGrid): { ids: Uint8Array; gone: number[] } {
    const before = this.storeIdsOf(hall);
    const ids = new Uint8Array(ZONE_CELLS);
    const fresh: number[] = [];
    for (let i = 0; i < ZONE_CELLS && i < after.length; i++) {
      if (after[i] !== WAREHOUSE) continue;
      if (before[i]) ids[i] = before[i];
      else fresh.push(i);
    }
    if (fresh.length) {
      const target = this.storeTarget && before.includes(this.storeTarget) ? this.storeTarget : 0;
      const id = target || newStoreId(ids);
      for (const i of fresh) ids[i] = id;
    }
    const kept = new Set(ids);
    const gone = [...new Set(before)].filter((id) => id > 0 && !kept.has(id));
    return { ids, gone };
  }

  /** `after` with only the new warehouse ground that joins up with the warehouse being made bigger (through other new ground). */
  private joinedToStore(hall: Hall, before: ZoneGrid | null, after: ZoneGrid): ZoneGrid {
    const ids = this.storeIdsOf(hall);
    const fresh = (i: number) => after[i] === WAREHOUSE && (!before || before[i] !== WAREHOUSE);
    const joined = new Uint8Array(ZONE_CELLS);
    const todo: number[] = [];
    for (let i = 0; i < ZONE_CELLS; i++) if (ids[i] === this.storeTarget && after[i] === WAREHOUSE) todo.push(i);
    while (todo.length) {
      const i = todo.pop()!;
      for (const [x, y] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const k = stepFrom(i, x, y);
        if (k < 0 || joined[k] || !fresh(k)) continue;
        joined[k] = 1;
        todo.push(k);
      }
    }
    const out = after.slice();
    for (let i = 0; i < ZONE_CELLS; i++) if (fresh(i) && !joined[i]) out[i] = before ? before[i] : 0;
    return out;
  }

  /** Cells of one of a hall's warehouses. */
  private storeSize(hall: Hall, id: number): number {
    let n = 0;
    for (const v of this.storeIdsOf(hall)) if (v === id) n++;
    return n;
  }

  /**
   * How much wheat the land round the farm whose fields are being marked (or
   * sown) would give per cell: its fields' cells, and with `sowing` false
   * the free flat land within its reach too.
   */
  private fertilityCells(sowing: boolean): Scene['fertility'] {
    const hall = this.game.myHall;
    const grid = hall ? this.game.zonesOf(hall) : null;
    const b = hall && grid ? this.buildingOf(hall, this.fieldFarm) : null;
    if (!hall || !grid || !b) return null;
    const out: NonNullable<Scene['fertility']> = [];
    const code = this.lookup.code;
    const ties = this.fieldTies(hall);
    // Fields tied to their farm may go anywhere in the country: the free land all over it, besides the farm's fields.
    const land = ties && !sowing ? [...fieldsOf(grid, b.anchor, ties), ...Array.from(grid.keys()).filter((i) => grid[i] === 0 && zoneable(hall, zoneCell(hall, i).col, zoneCell(hall, i).row, code))] : workArea(grid, b, ties);
    for (const i of land) {
      const z = grid[i];
      if (sowing ? !isField(z) || z === FIELD : !isField(z) && z !== 0) continue;
      const { col, row } = zoneCell(hall, i);
      const c = code(col, row);
      if (c < 1 || c > 3) continue;
      const value = fertility(col, row, code);
      // Potatoes give the same on any land.
      out.push(sowing && this.sowPotato ? { col, row, sheaves: PLANTS * POTATO_YIELD, value: MAX_FERTILITY } : { col, row, sheaves: wheatOf(PLANTS, value), value });
    }
    return out;
  }

  private setZoneMode(kind: Mode): void {
    if (kind !== STORE_MODE) {
      this.storeTarget = 0;
      this.storeTrade = false;
    }
    if (kind === this.zoneMode) return;
    this.zoneMode = kind;
    this.dragZone = null;
    if (!placing(kind)) this.farmAt = null;
    this.surveyAt = null;
    // A working building starts as one cell, stretched out from there.
    this.workSize = kind === DISTRICT_MODE ? [SEAT_SIDE, SEAT_SIDE] : [1, 1];
    this.workDoorPos = undefined;
    if (kind !== FIELD_MODE && kind !== SOW_MODE) this.fieldFarm = -1;
    if (kind !== AREA_MODE) this.areaOf = null;
    if (!pickingBind(kind)) this.bindPick = null;
    if (kind !== DOOR_MODE) this.doorOf = null;
    if (kind !== OVEN_MODE && !grazing(kind)) this.ovenOf = null;
    for (const button of this.zoneButtons) button.setAttribute('aria-pressed', String(Number(button.dataset.zone) === kind));
    // Road, farms and fields have no button of their own in the dock (they come from windows), so every tool gets a way out.
    this.doneButton.hidden = kind === 0;
    const cancel = placing(kind) || kind === OVEN_MODE || kind === LURE_MODE;
    this.doneButton.lastChild!.textContent = cancel ? ' Скасувати' : ' Готово';
    this.doneButton.classList.toggle('cancel', cancel);
    document.body.classList.toggle('laying-road', kind === ROAD);
    document.body.classList.toggle('placing-farm', placing(kind) || kind === OVEN_MODE || kind === SURVEY_MODE);
    document.body.classList.toggle('zoning', kind !== 0);
    this.updateFarmTools();
    this.updateMaterials();
    this.updateBanner();
    this.view.refresh();
  }

  /**
   * The material things are built of now: the one picked, where the server
   * keeps materials (any otherwise). Until one is picked it is the one the
   * country has most of, oak when it has none.
   */
  private get material(): number {
    if (!this.game.looksReady) return ANY_MATERIAL;
    if (this.materialPick) return this.materialPick;
    const hall = this.game.myHall;
    if (!hall || !this.sim.peek(hall.key)) return MATERIALS[0];
    const have = this.haveOf();
    this.materialPick = MATERIALS.reduce((best, m) => (have(MATERIAL_ITEMS[m]) > have(MATERIAL_ITEMS[best]) ? m : best));
    return this.materialPick;
  }

  /** What the building being placed (or homes on the plots being marked) is, as costOf takes it. */
  private placingKind(): ['home' | PlacedKind, number, number] | null {
    const mode = this.zoneMode;
    if (mode === RESIDENTIAL) return ['home', 1, 1];
    const free = this.freeKind();
    if (free) {
      const drawn = this.workDrawn();
      return drawn ? [free, drawn.w, drawn.h] : [free, this.workSize[0], this.workSize[1]];
    }
    if (mode === FARM_MODE) return ['farm', 2, 3];
    if (mode === SAWMILL_MODE) return ['sawmill', SAWMILL_SIZE, SAWMILL_SIZE];
    if (mode === PORT_MODE) return ['port', 2, 4];
    const shop = workshopOf(mode);
    return shop ? [shop, SHOP_SIZE, SHOP_SIZE] : null;
  }

  /** The material the bunk being placed will be of; ANY_MATERIAL for an oven or anything else that has no choice. */
  private get bunkMaterial(): number {
    return this.zoneMode === OVEN_MODE && this.ovenBakery()?.b.kind === 'barracks' ? this.material : ANY_MATERIAL;
  }

  /** What working building of any size is being placed, if one is (the server keeps those: see Game.worksReady). */
  private freeKind(): FreeWork | null {
    if (!this.game.worksReady) return null;
    const mode = this.zoneMode;
    if (mode === SAWMILL_MODE) return this.game.anySawmillReady ? 'sawmill' : null;
    if (mode === BARRACKS_MODE) return 'barracks';
    if (mode === MINE_MODE) return 'mine';
    if (mode === SMITHY_MODE) return 'smithy';
    if (mode === DISTRICT_MODE) return 'district';
    return mode === MILL_MODE ? 'mill' : mode === BAKERY_MODE ? 'bakery' : mode === FARM_MODE ? 'farm' : mode === PORT_MODE ? 'port' : null;
  }

  /** Whether a working building is being placed in any size: a mill, a bakery, a farm or a fishing pier. */
  private anySize(): boolean {
    return this.freeKind() !== null;
  }

  /**
   * The working building of any size as the drag going on stretches it: from
   * the cell it began on, or, begun on the building put down already, from
   * that (see stretch.ts), with the last cells the sides being pulled can go
   * to. Null while nothing is dragged.
   */
  private workDrawn(drag = this.dragZone): { col: number; row: number; w: number; h: number; limits: { side: number; at: number }[] } | null {
    const kind = this.freeKind();
    const hall = this.game.myHall;
    if (!drag || !kind || !hall) return null;
    // An office of the border has one size: it goes along with the finger.
    if (kind === 'district') return { col: drag.end.col, row: drag.end.row, w: SEAT_SIDE, h: SEAT_SIDE, limits: [] };
    const { col, row } = drag.start;
    let from = { x0: 0, y0: 0, x1: 0, y1: 0 };
    if (this.farmAt) {
      const x0 = wrapDx(this.farmAt.col - col);
      const y0 = this.farmAt.row - row;
      const [w, h] = this.workSize;
      if (x0 <= 0 && y0 <= 0 && x0 + w > 0 && y0 + h > 0) from = { x0, y0, x1: x0 + w - 1, y1: y0 + h - 1 };
    }
    const grid = this.game.zonesOf(hall);
    const { span, limits } = stretch(from, wrapDx(drag.end.col - col), drag.end.row - row, (x, y) => workCell(grid, hall, col + x, row + y, this.lookup.code, kind));
    return {
      col: col + span.x0,
      row: row + span.y0,
      w: span.x1 - span.x0 + 1,
      h: span.y1 - span.y0 + 1,
      limits: limits.map(({ side, at }) => ({ side, at: at + (side % 2 ? col : row) })),
    };
  }

  /**
   * A working building of any size stretched out on the map: where the drag
   * left it is where it stands. A tap puts it (of the size it has, one cell
   * at first) round the cell tapped.
   */
  private workEnd(drag: { start: Cell; end: Cell; erase: boolean; cells: Cell[] }): void {
    const dc = wrapDx(drag.end.col - drag.start.col);
    const dr = drag.end.row - drag.start.row;
    // A tap on it once it was put somewhere (by its wall, or where two cells meet) moves its door there instead.
    if (!dc && !dr && Number.isFinite(this.dragFrom.x) && this.doorTapWhilePlacing(this.dragFrom.x, this.dragFrom.y)) return;
    const drawn = dc || dr ? this.workDrawn(drag) : null;
    if (drawn) {
      this.workSize = [drawn.w, drawn.h];
      this.farmAt = { col: drawn.col, row: drawn.row };
    } else {
      const [w, h] = this.workSize;
      this.farmAt = { col: drag.start.col - Math.floor((w - 1) / 2), row: drag.start.row - Math.floor((h - 1) / 2) };
    }
    // A pier turns to whichever side fits there, made fast to the shore, starting from the one it had.
    if (this.freeKind() === 'port') for (let k = 0; k < DOORS && !this.farmGrid(this.farmAt); k++) this.workDoor = (this.workDoor + 1) % DOORS;
    this.updateFarmTools();
    this.updateMaterials();
    this.updateBanner();
    this.view.refresh();
  }

  /**
   * The material chips: in the build window, and over the dock while a
   * building is being placed or homes' plots marked. Each says how much of
   * it the country has.
   */
  private materialChips(into: HTMLElement): void {
    const have = this.haveOf();
    const what = this.placingKind();
    const bunk = this.bunkMaterial !== ANY_MATERIAL;
    const chips = MATERIALS.map((m) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'material-chip';
      chip.setAttribute('role', 'radio');
      chip.setAttribute('aria-checked', String(m === this.material));
      const item = MATERIAL_ITEMS[m];
      // What the building being placed takes of it, and how much of it there is: "9/6".
      const cost = bunk ? fittingCost({ kind: 'barracks' }, m) : what ? this.priceOf(what[0], what[1], what[2], m) : [];
      const need = cost.reduce((n, [, k]) => n + k, 0);
      const count = cost.length ? cost.reduce((n, [kind]) => n + have(kind), 0) : have(item);
      const short = cost.some(([kind, n]) => have(kind) < n);
      chip.classList.toggle('short', short);
      const { icon, color } = ITEM_LOOKS[item];
      chip.style.setProperty('--item', color);
      chip.title = `Будувати ${MATERIAL_OF[m]}`;
      chip.innerHTML = `<span class="material-icon" aria-hidden="true">${icon}</span><span class="material-name">${MATERIAL_NAMES[m]}</span><span class="material-have" aria-label="Є ${count}${need ? ` з потрібних ${need}` : ''}">${count}${need ? `/${need}` : ''}</span>`;
      chip.addEventListener('click', () => {
        this.setMaterial(m);
        this.updateMaterials();
        this.updateBanner();
        this.view.refresh();
      });
      return chip;
    });
    into.replaceChildren(...chips);
  }

  /** Picks the material to build of, and keeps it for next time. */
  private setMaterial(m: number): void {
    this.materialPick = m;
    try {
      localStorage.setItem(MATERIAL_KEY, String(m));
    } catch {
      // Private mode: the pick lasts until the page closes.
    }
  }

  /** How many things of a kind (or of WOOD, ANY_STONE) the player's country has, kept and lying about. */
  private haveOf(): (kind: number) => number {
    const hall = this.game.myHall;
    const stores = hall ? this.sim.peek(hall.key)?.stores() : null;
    return (kind: number) => (stores ? amountOf(stores.kept, kind) + amountOf(stores.loose, kind) : 0);
  }

  /** Shows the material chips over the dock while something is placed that is built of a material. */
  private updateMaterials(): void {
    const store = this.zoneMode === STORE_MODE && !this.storeTarget && this.game.tradeReady;
    const show = store || (this.game.looksReady && (this.placingKind() !== null || this.bunkMaterial !== ANY_MATERIAL));
    this.materialBar.hidden = !show;
    this.materialBar.setAttribute('aria-label', store ? 'Який склад' : 'З чого будувати');
    document.body.classList.toggle('picking-material', show);
    if (store) this.storeChips(this.materialBar);
    else if (show) this.materialChips(this.materialBar);
  }

  /** Marking a new warehouse: an ordinary one, or one for trade. */
  private storeChips(into: HTMLElement): void {
    into.replaceChildren(
      ...[false, true].map((trade) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'material-chip store-chip';
        chip.setAttribute('role', 'radio');
        chip.setAttribute('aria-checked', String(trade === this.storeTrade));
        chip.style.setProperty('--item', trade ? TRADE_COLOR : STORE_COLOR);
        chip.innerHTML = `<span class="material-icon" aria-hidden="true">${trade ? TRADE_ICON : STORE_ICON}</span><span class="material-name">${trade ? 'Склад торгівлі' : 'Склад'}</span>`;
        chip.addEventListener('click', () => {
          this.storeTrade = trade;
          this.updateMaterials();
          this.updateBanner();
        });
        return chip;
      }),
    );
  }

  /** What the building being placed costs in the material picked, for the banner. */
  private materialNote(): string {
    const what = this.placingKind();
    if (!what || !this.game.looksReady) return '';
    const cost = costOf(what[0], what[1], what[2], this.material);
    const hall = this.game.myHall;
    const short = hall ? this.shortOf(hall, cost) : '';
    if (what[0] === 'home') return ` Домівки будуть ${MATERIAL_OF[this.material]}: по ${itemsText(MATERIAL_ITEMS[this.material], 1)} на клітинку.`;
    return ` Матеріал: ${MATERIAL_NAMES[this.material].toLowerCase()}, ${costText(cost)}.${short}`;
  }

  // Farms and fields

  /** The farm or sawmill being placed, as the cells it would take around `centre`: north-west cell and size. */
  private farmCells(centre: Cell): { col: number; row: number; w: number; h: number } {
    // A mill or a bakery of any size is kept by its north-west cell.
    if (this.anySize()) return { col: centre.col, row: centre.row, w: this.workSize[0], h: this.workSize[1] };
    const [w, h] =
      this.zoneMode === SAWMILL_MODE
        ? [SAWMILL_SIZE, SAWMILL_SIZE]
        : workshopOf(this.zoneMode)
          ? [SHOP_SIZE, SHOP_SIZE]
          : this.zoneMode === PORT_MODE
            ? portSize(this.portShore)
            : farmSize(this.farmWide);
    return { col: centre.col - Math.floor((w - 1) / 2), row: centre.row - Math.floor((h - 1) / 2), w, h };
  }

  /** The grid with the farm or sawmill planned where it is being placed, or null where it does not fit. */
  private farmGrid(centre: Cell): ZoneGrid | null {
    const hall = this.game.myHall;
    if (!hall) return null;
    const { col, row } = this.farmCells(centre);
    const free = this.freeKind();
    if (free) {
      const [w, h] = this.workSize;
      return applyWork(this.game.zonesOf(hall), hall, col, row, w, h, this.workDoor, this.lookup.code, free);
    }
    if (this.zoneMode === SAWMILL_MODE) return applySawmill(this.game.zonesOf(hall), hall, col, row, this.lookup.code);
    const shop = workshopOf(this.zoneMode);
    if (shop) return applyWorkshop(this.game.zonesOf(hall), hall, col, row, this.lookup.code, shop);
    if (this.zoneMode === PORT_MODE) return applyPort(this.game.zonesOf(hall), hall, col, row, this.portShore, this.lookup.code);
    return applyFarm(this.game.zonesOf(hall), hall, col, row, this.farmWide, this.lookup.code);
  }

  /** Trees standing in the work zone of the sawmill with its north-west cell at `anchor` on `grid` (the hall's zones). */
  private treesAround(hall: Hall, grid: ZoneGrid, anchor: number): number {
    const layout = layoutOf(grid);
    const k = layout.at[anchor];
    const mill = k >= 0 ? layout.buildings[k] : null;
    const town = this.townOf(hall);
    if (!mill || mill.kind !== 'sawmill' || !town) return 0;
    let n = 0;
    for (const i of sawReach(grid, mill, this.fieldTies(hall))) n += town.treesAt(i);
    return n;
  }

  /** The farm or sawmill being placed, to draw: where it was tapped, or under the mouse until then. */
  private farmGhost(hover: Cell | null): Scene['ghost'] {
    if (this.anySize()) {
      const drawn = this.workDrawn();
      const [w, h] = drawn ? [drawn.w, drawn.h] : this.workSize;
      // While it is stretched out, as it is so far; then where it was put, or round the cell under the mouse.
      const at = drawn ?? this.farmAt ?? (hover && { col: hover.col - Math.floor((w - 1) / 2), row: hover.row - Math.floor((h - 1) / 2) });
      const hall = this.game.myHall;
      const kind = this.freeKind();
      if (!at || !hall || !kind) return null;
      const fits = (door: number) => applyWork(this.game.zonesOf(hall), hall, at.col, at.row, w, h, door, this.lookup.code, kind) !== null;
      // A pier is turned to the shore by itself once it is let go (see workEnd).
      let door = this.workDoor;
      if (kind === 'port' && drawn) for (let k = 0; k < DOORS && !fits(door); k++) door = (door + 1) % DOORS;
      const adds = kind === 'district' ? this.seatSquare(hall, zoneIndex(hall, at.col, at.row), false) : null;
      return { col: at.col, row: at.row, w, h, valid: fits(door) && (kind !== 'district' || !!adds?.cells.length), ...(adds ? { adds } : {}), door, doorPos: drawn ? undefined : this.workDoorPos, limits: drawn?.limits };
    }
    const at = this.farmAt ?? hover;
    if (!at) return null;
    return { ...this.farmCells(at), valid: this.farmGrid(at) !== null };
  }

  /** Shows the tools in the dock while a farm or sawmill is being placed (only a farm turns). */
  private updateFarmTools(): void {
    if (this.zoneMode === OVEN_MODE) {
      this.rotateIcon ??= this.rotateButton.innerHTML;
      if (this.rotateButton.innerHTML !== this.rotateIcon) this.rotateButton.innerHTML = this.rotateIcon;
      this.rotateButton.classList.remove('door-button');
      this.rotateButton.hidden = false;
      const placed = this.ovenBakery()?.b ?? { kind: 'bakery' as const };
      this.rotateButton.title = `Повернути ${fittingOf(placed).acc} (${placed.kind === 'barracks' ? 'підхід' : 'робоча сторона'}: ${DOOR_SIDES[this.ovenSide]})`;
      this.rotateButton.setAttribute('aria-label', this.rotateButton.title);
      this.placeButton.hidden = false;
      this.placeButton.disabled = this.ovenAt < 0 || this.ovenTrouble() !== null;
      return;
    }
    const survey = this.zoneMode === SURVEY_MODE;
    this.placeButton.lastChild!.textContent = survey ? (this.surveyState() === 'plan' ? ' Не бурити' : ' Розвідати') : ' Поставити';
    if (survey) {
      this.rotateButton.hidden = true;
      this.placeButton.hidden = false;
      this.placeButton.disabled = this.surveyState() !== 'plan' && this.surveyState() !== 'free';
      return;
    }
    const on = placing(this.zoneMode);
    const port = this.zoneMode === PORT_MODE;
    const work = this.anySize();
    this.rotateButton.hidden = this.zoneMode !== FARM_MODE && !port && !work;
    // For a mill or a bakery the button moves its door: it says so, with the side it is on now.
    this.rotateIcon ??= this.rotateButton.innerHTML;
    const pier = this.freeKind() === 'port';
    const face = work ? `<span class="door-label">${pier ? 'Берег' : 'Вхід'} ${DOOR_ARROWS[this.workDoor]}</span>` : this.rotateIcon;
    if (this.rotateButton.innerHTML !== face) this.rotateButton.innerHTML = face;
    this.rotateButton.classList.toggle('door-button', work);
    this.placeButton.hidden = !on;
    this.placeButton.disabled = !(on && this.farmAt && this.farmGrid(this.farmAt)) || (this.zoneMode === DISTRICT_MODE && !this.officeAdds());
    this.rotateButton.title = pier
      ? `Берег: ${DOOR_SIDES[this.workDoor]}. Натисніть, щоб кріпити пірс до берега іншим боком`
      : work
        ? `Вхід: ${DOOR_SIDES[this.workDoor]}. Натисніть, щоб перенести на іншу сторону`
        : port
          ? 'Повернути пірс'
          : 'Повернути ферму';
    this.rotateButton.setAttribute(
      'aria-label',
      pier
        ? `До берега боком: ${DOOR_SIDES[this.workDoor]}. Кріпити іншим боком`
        : work
        ? `Вхід з боку: ${DOOR_SIDES[this.workDoor]}. Перенести на наступну сторону`
        : port
        ? 'Повернути пірс: до берега іншим кінцем'
        : this.farmWide
          ? 'Поставити ферму вертикально (2×3)'
          : 'Покласти ферму горизонтально (3×2)',
    );
  }

  /**
   * A tap while a mill, a bakery or a farm of any size is being placed, on
   * it (or just by its wall) once it was put somewhere: its door goes on the
   * side nearest the tap, at the cell tapped or between two. True if so.
   */
  private doorTapWhilePlacing(x: number, y: number): boolean {
    if (!this.anySize() || this.freeKind() === 'port' || !this.farmAt || this.dragZone) return false;
    const [w, h] = this.workSize;
    const p = this.view.worldAt(x, y);
    const fx = wrapDx(p.x - this.farmAt.col);
    const fy = p.y - this.farmAt.row;
    if (fx < -0.3 || fy < -0.3 || fx > w + 0.3 || fy > h + 0.3) return false;
    const door = doorNear(w, h, fx, fy);
    this.workDoor = door.side;
    this.workDoorPos = this.game.doorsReady ? door.pos : undefined;
    this.updateFarmTools();
    this.updateBanner();
    this.view.refresh();
    return true;
  }

  /** Plans the farm or sawmill where it was put: builders will build it. */
  private placeBuilding(): void {
    const hall = this.game.myHall;
    const at = this.farmAt;
    const grid = at && this.farmGrid(at);
    const sawmill = this.zoneMode === SAWMILL_MODE;
    const shop: Workshop | null = this.zoneMode === PORT_MODE ? 'port' : this.zoneMode === MINE_MODE ? 'mine' : this.zoneMode === SMITHY_MODE ? 'smithy' : workshopOf(this.zoneMode);
    const barracks = this.zoneMode === BARRACKS_MODE;
    const office = this.zoneMode === DISTRICT_MODE;
    const kind: PlacedKind = shop ?? (barracks ? 'barracks' : office ? 'district' : sawmill ? 'sawmill' : 'farm');
    const name = office ? 'Управу' : shop === 'mine' ? 'Шахту' : shop === 'smithy' ? 'Кузню' : shop ? SHOP_NAMES[shop].title : barracks ? 'Казарму' : sawmill ? 'Лісопилку' : 'Ферму';
    if (!hall || !grid) {
      this.toast(
        shop === 'port'
          ? 'Рибацький пірс тут не стане.\nЙого ставлять на воді своєї країни, одним боком до берега.'
          : `${name} тут не поставити.\nПотрібна вільна рівна земля своєї країни, поза ратушею, дорогами й будинками.`,
        true,
      );
      return;
    }
    const [w, h] = this.anySize() ? this.workSize : shop === 'port' ? [2, 4] : sawmill || shop ? [2, 2] : [2, 3];
    if (!this.game.zonesReady || (office && !this.game.districtsReady) || (shop && !(shop === 'port' ? this.game.portReady : shop === 'mine' ? this.game.minesReady : shop === 'smithy' ? this.game.smithyReady : this.game.foodReady))) {
      this.toast(shop ? `${SHOP_NAMES[shop].title} поки не будується: сервер гри ще не оновлено.` : 'Будівлі поки не зберігаються: сервер гри ще не оновлено.', true);
      return;
    }
    const material = this.material;
    const cost = this.priceOf(kind, w, h, material);
    const before = layoutOf(this.game.zonesOf(hall)).buildings;
    const placed = layoutOf(grid).buildings.find((b) => b.planned && !before.some((o) => o.planned && o.anchor === b.anchor));
    // Its door off the middle of its side, if it was put there (and still fits that side).
    const len = this.workDoor % 2 ? h : w;
    const doorPos = this.anySize() && shop !== 'port' && this.workDoorPos !== undefined && this.workDoorPos <= 2 * len - 1 ? this.workDoorPos : undefined;
    this.setZoneMode(0);
    // What it is to be built of goes first, so its builders bring that from the start.
    const looks = placed ? this.game.saveLooks(hall, [placed.anchor], material).catch((error) => console.error(error)) : Promise.resolve();
    looks
      .then(() => this.game.saveZones(hall, grid))
      .then(() => (placed && doorPos !== undefined && this.game.doorsReady ? this.game.setDoor(hall, placed.anchor, null, doorPos) : undefined))
      .then(
      () => {
        this.toast(`${name} позначено.\nБудівельники принесуть ${costText(cost)} і зведуть ${shop ? SHOP_NAMES[shop].it : 'її'}: ${BUILD_CELL} с на клітинку.${this.shortOf(hall, cost)}`, false, 5600);
        this.needBuilders(hall);
      },
      (error) => {
        console.error(error);
        this.toast(`Сервер не зберіг ${RAZE_WHAT[kind]}: правила бази ще не оновлено.`, true);
      },
    );
  }

  /** What the ground known of holds, by cell of the map (`col,row`): what lies under it, 0 for water. Worked out again when a survey is done. */
  private known: { from: unknown; at: Map<string, { col: number; row: number; kind: number }> } = { from: null, at: new Map() };
  private knownGround(hall: Hall): ReadonlyMap<string, { col: number; row: number; kind: number }> {
    const surveys = this.game.storesOf(hall)?.surveys;
    const from = `${hall.key}:${[...(surveys ?? [])].filter(([, done]) => done).map(([cell]) => cell).join()}`;
    if (this.known.from === from) return this.known.at;
    const at = new Map<string, { col: number; row: number; kind: number }>();
    for (const [cell, done] of surveys ?? []) {
      if (!done) continue;
      const mid = zoneCell(hall, cell);
      for (let dr = -SURVEY_RADIUS; dr <= SURVEY_RADIUS; dr++) {
        for (let dc = -SURVEY_RADIUS; dc <= SURVEY_RADIUS; dc++) {
          const [col, row] = [wrapCol(mid.col + dc), mid.row + dr];
          const code = this.lookup.code(col, row);
          // Nothing is told of the sea.
          if (!surveyed(dc, dr) || code === 0) continue;
          const kind = underAt(col, row, code);
          at.set(`${col},${row}`, { col, row, kind: kind === WATER ? 0 : kind });
        }
      }
    }
    this.known = { from, at };
    return at;
  }

  /** What to show of the ground while a survey or a mine is being placed. */
  private underShown(hover: Cell | null): Scene['under'] {
    const hall = this.game.myHall;
    if (!hall) return null;
    const mine = this.zoneMode === MINE_MODE;
    const cells = [...this.knownGround(hall).values()].map((c) => ({ ...c, bad: mine && !c.kind }));
    const squares: NonNullable<Scene['under']>['squares'] = [];
    for (const [cell, done] of this.game.storesOf(hall)?.surveys ?? []) if (!mine || done) squares.push({ ...zoneCell(hall, cell), r: SURVEY_RADIUS, state: done ? 'done' : 'plan' });
    const at = mine ? null : (this.surveyAt ?? hover);
    if (at) {
      const state = this.surveyState(at);
      if (state !== 'plan') squares.push({ col: at.col, row: at.row, r: SURVEY_RADIUS, state: state === 'free' ? 'pick' : 'bad' });
    }
    return { cells, squares };
  }

  /** Whether the ground can be surveyed round a cell (the one picked): 'free' it can, 'plan' it is to be already, 'done' it was, 'no' nobody can drill there. */
  private surveyState(at: Cell | null = this.surveyAt): 'free' | 'plan' | 'done' | 'no' | null {
    const hall = this.game.myHall;
    if (!hall || !at) return null;
    const i = zoneIndex(hall, at.col, at.row);
    const known = i >= 0 ? this.game.storesOf(hall)?.surveys?.get(i) : undefined;
    if (known !== undefined) return known ? 'done' : 'plan';
    const code = this.lookup.code(at.col, at.row);
    return i >= 0 && inLand(hall, at.col, at.row) && code >= 1 && code <= 3 && this.sim.peek(hall.key)?.canSurvey(i) ? 'free' : 'no';
  }

  /** The place picked is to be surveyed, or not after all. */
  private placeSurvey(): void {
    const hall = this.game.myHall;
    const at = this.surveyAt;
    const state = this.surveyState();
    if (!hall || !at || (state !== 'free' && state !== 'plan')) return;
    const drop = state === 'plan';
    this.surveyAt = null;
    this.game.setSurvey(hall, zoneIndex(hall, at.col, at.row), drop ? null : false).then(
      () => {
        if (drop) return;
        const jobs = jobCounts(this.peopleOf(hall).adults, this.jobsOf(hall));
        if (jobs[UNEMPLOYED] > 0 || jobs[BUILDING] > 0 || this.spareWorkers(hall) > 0) this.toast(`Розвідку позначено.\nВільна людина прийде сюди й буритиме ${SURVEY_SECONDS / 60} хвилин.`, false, 5600);
        else this.toast('Нікому бурити: усі зайняті.\nЗвільніть когось від роботи в ратуші, і людина піде бурити.', true, 5600);
      },
      (error) => {
        console.error(error);
        this.toast('Сервер не зберіг розвідку: правила бази ще не оновлено.', true);
      },
    );
    this.updateFarmTools();
    this.updateBanner();
    this.view.refresh();
  }

  /** How many cells the office of the border being placed would add to the city. */
  private officeAdds(at = this.farmAt): number {
    const hall = this.game.myHall;
    return hall && at ? (this.seatSquare(hall, zoneIndex(hall, at.col, at.row), false)?.cells.length ?? 0) : 0;
  }

  /** What is known of the ground under the mine being placed: water, nothing at all, or what it will dig. */
  private mineGround(): 'water' | 'unknown' | number[] {
    const hall = this.game.myHall;
    const at = this.farmAt;
    if (!hall || !at) return 'unknown';
    const known = this.knownGround(hall);
    const { col, row } = this.farmCells(at);
    const [w, h] = this.workSize;
    const kinds: (number | undefined)[] = [];
    for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) kinds.push(known.get(`${wrapCol(col + c)},${row + r}`)?.kind);
    if (kinds.includes(0)) return 'water';
    return kinds.includes(undefined) ? 'unknown' : kindsUnder(kinds as number[]);
  }

  /** Which farm each field is tied to, once the server keeps that (see FieldTies); null before: fields go to the nearest farm within FIELD_REACH. */
  private fieldTies(hall: Hall): FieldTies | null {
    return this.game.fieldsReady ? (this.game.storesOf(hall)?.fields ?? new Map()) : null;
  }

  /** The fields of the farm whose fields are being marked or sown, tied to it by lines. */
  private farmFieldsArea(): Scene['area'] {
    const hall = this.game.myHall;
    const b = hall ? this.buildingOf(hall, this.fieldFarm) : null;
    if (!hall || !b) return null;
    const cells = fieldsOf(this.game.zonesOf(hall), b.anchor, this.fieldTies(hall)).map((i) => zoneCell(hall, i));
    return { cells, color: TIE_COLOR, building: { col: hall.col + b.dc, row: hall.row + b.dr, w: b.w, h: b.h }, tied: true };
  }

  /** Every farm's beds tied to it, while all ties of the player's town are shown. */
  private allBeds(): Scene['beds'] {
    const hall = this.logisticsOn && !this.zoneMode && !this.choosing && !this.cutscene ? this.game.myHall : null;
    const grid = hall && this.game.zonesOf(hall);
    if (!hall || !grid) return null;
    const layout = layoutOf(grid);
    return [...bedsByFarm(grid, this.fieldTies(hall))].map(([anchor, beds]) => {
      const b = layout.buildings[layout.at[anchor]];
      return { cells: beds.map((i) => zoneCell(hall, i)), color: TIE_COLOR, building: { col: hall.col + b.dc, row: hall.row + b.dr, w: b.w, h: b.h }, tied: true };
    });
  }

  /** The beds of the farm whose ties are being picked. */
  private boundBeds(): Scene['area'] {
    const pick = this.bindPick;
    const hall = pick && this.game.halls.get(pick.key);
    return hall && this.buildingOf(hall, pick.anchor)?.kind === 'farm' ? this.areaCells(pick) : null;
  }

  /** The cells round the farm whose fields are being marked, as far as fields may go. */
  private fieldReach(): Scene['reach'] {
    const hall = this.game.myHall;
    const b = hall ? this.buildingOf(hall, this.fieldFarm) : null;
    if (!hall || !b) return null;
    return {
      col0: hall.col + b.dc - FIELD_REACH,
      row0: hall.row + b.dr - FIELD_REACH,
      col1: hall.col + b.dc + b.w - 1 + FIELD_REACH,
      row1: hall.row + b.dr + b.h - 1 + FIELD_REACH,
    };
  }

  /** A field drag ended: mark (or clear) the farm's fields, or the fields to sow, and store them. */
  private fieldEnd(hall: Hall, drag: { start: Cell; end: Cell; erase: boolean; cells: Cell[] }): void {
    const sow = this.zoneMode === SOW_MODE;
    const before = this.game.zonesOf(hall);
    const after = this.zonesAfterDrag(hall, drag);
    if (sow && !drag.erase && before && this.pickCrop(hall, drag, after) && sameZones(before, after)) {
      this.updateBanner();
      this.view.refresh();
      return;
    }
    this.updateBanner();
    this.view.refresh();
    const farm = this.fieldFarm;
    // Beds left with no farm become this one's.
    const strays =
      sow || drag.erase || !before || !this.game.fieldsReady
        ? []
        : strayFields(before, hall, { col0: drag.start.col, row0: drag.start.row, col1: drag.end.col, row1: drag.end.row }, this.fieldTies(hall));
    if (!before || (sameZones(before, after) && !strays.length)) {
      if (drag.erase) return;
      this.toast(
        sow
          ? 'Засіяти можна лише оброблене поле цієї ферми.\nСпершу робітники його обробляють.'
          : this.game.fieldsReady
            ? 'Поле тут не позначити.\nПотрібна вільна рівна земля своєї країни, поза дорогами, будинками й полями інших ферм.'
            : `Поле тут не позначити.\nПотрібна вільна рівна земля поруч із фермою (до ${FIELD_REACH} клітинок від неї).`,
        true,
      );
      return;
    }
    // New fields are tied to this farm, wherever they are; fields taken off lose their tie.
    const ties = sow ? new Map<number, number | null>() : fieldTieChanges(before, after, farm, this.game.storesOf(hall)?.fields);
    for (const i of strays) ties.set(i, farm);
    this.game.saveFields(hall, after, ties).then(
      () => {
        const b = this.buildingOf(hall, farm);
        if (drag.erase && b) this.spare(hall, b);
        if (drag.erase || !b || this.wantedAt(hall, b) > 0) return;
        this.toast(`Додайте на ферму робітника, і він ${sow ? 'засіє' : 'обробить'} поле.`, false, 5000);
      },
      (error) => {
        console.error(error);
        this.toast('Сервер не зберіг поле: правила бази ще не оновлено.', true);
      },
    );
  }

  /** What grows on a hall's fields as its people have it, or as stored. */
  private cropsAt(hall: Hall): Crops | null {
    return this.sim.peek(hall.key)?.cropState ?? this.game.cropsOf(hall) ?? null;
  }

  /**
   * The farm's beds in the dragged rectangle marked to sow (with `after`
   * the grid once they are) get the crop picked: true when that changed what
   * is sown next on beds that had been marked before. Where something else
   * grows, it ripens and is cut first.
   */
  private pickCrop(hall: Hall, drag: { start: Cell; end: Cell }, after: ZoneGrid): boolean {
    const town = this.sim.peek(hall.key);
    if (!town) return false;
    const mine = new Set(fieldsOf(after, this.fieldFarm, this.game.storesOf(hall)?.fields));
    const beds = rectCells(hall, { col0: drag.start.col, row0: drag.start.row, col1: drag.end.col, row1: drag.end.row })
      .map((c) => c.i)
      .filter((i) => mine.has(i) && (after[i] === FIELD_TO_SOW || after[i] === FIELD_SOWN));
    const { next, potato } = town.cropState;
    const changed = beds.filter((i) => (next[i] === 1) !== this.sowPotato);
    const before = this.game.zonesOf(hall);
    const growing = changed.some((i) => before?.[i] === FIELD_SOWN && (potato[i] === 1) !== this.sowPotato);
    const again = changed.some((i) => before?.[i] === FIELD_TO_SOW || before?.[i] === FIELD_SOWN);
    town.sowNext(changed, this.sowPotato);
    if (growing) this.toast(`Там уже росте ${this.sowPotato ? 'пшениця' : 'картопля'}.\nЩойно вона достигне й її зберуть, грядку засадять ${this.sowPotato ? 'картоплею' : 'пшеницею'}.`, false, 5000);
    return again;
  }

  /** The working building to show the work zone of: the one tapped, or the one whose window is open. */
  private workplaceShown(selected: Cell | null): { key: string; anchor: number } | null {
    const shown = this.placeShown;
    const place = shown ? (shown.res ? null : shown) : null;
    if (place) return place;
    const at = selected && this.placeAt(selected);
    return at ? { key: at.hall.key, anchor: at.anchor } : null;
  }

  /** Where a working building works, to draw: its marked zone, or a farm's fields (nothing for a mill or a bakery); with `drag`, as they would be once it is let go. */
  private areaCells(at: { key: string; anchor: number } | null, drag: { start: Cell; end: Cell; erase: boolean } | null = null): Scene['area'] {
    const hall = at && this.game.halls.get(at.key);
    const b = hall ? this.buildingOf(hall, at.anchor) : null;
    if (!hall || !b || !hasWorkZone(b.kind)) return null;
    const ties = drag ? withTies(this.fieldTies(hall), this.areaAfterDrag(hall, b, drag)) : this.fieldTies(hall);
    const cells = workArea(this.game.zonesOf(hall), b, ties)
      .map((i) => zoneCell(hall, i))
      // Not over the town hall, where nobody works.
      .filter((c) => Math.max(Math.abs(c.col - hall.col), Math.abs(c.row - hall.row)) > 1);
    const building = { col: hall.col + b.dc, row: hall.row + b.dr, w: b.w, h: b.h };
    // Before ties are kept a farm's area is the land its fields may take, not its beds.
    if (b.kind === 'farm' && ties) return { cells, color: TIE_COLOR, building, tied: true };
    return { cells, color: AREA_COLORS[b.kind] ?? FIELD_COLOR, building, links: !!ties && markedZone(b, ties).length > 0 };
  }

  /** The colour of the work zone being marked. */
  private areaColor(): string {
    const hall = this.areaOf && this.game.halls.get(this.areaOf.key);
    const b = hall && this.areaOf ? this.buildingOf(hall, this.areaOf.anchor) : null;
    return (b && AREA_COLORS[b.kind]) ?? FIELD_COLOR;
  }

  /** What a drag of the work zone tool changes (see zoneTieChanges). */
  private areaAfterDrag(hall: Hall, b: Building, drag: { start: Cell; end: Cell; erase: boolean }): Map<number, number | null> {
    const grid = this.game.zonesOf(hall);
    if (!grid) return new Map();
    const rect = { col0: drag.start.col, row0: drag.start.row, col1: drag.end.col, row1: drag.end.row };
    return zoneTieChanges(grid, hall, rect, b, drag.erase, this.lookup.code, this.fieldTies(hall));
  }

  /** A drag of the work zone tool ended: the zone is stored. */
  private areaEnd(hall: Hall, drag: { start: Cell; end: Cell; erase: boolean }): void {
    const b = this.areaOf ? this.buildingOf(hall, this.areaOf.anchor) : null;
    this.updateBanner();
    this.view.refresh();
    if (!b) return;
    const changes = this.areaAfterDrag(hall, b, drag);
    if (!changes.size) {
      if (!drag.erase) this.toast('Робочу зону тут не позначити.\nПотрібна вільна рівна земля своєї країни, поза дорогами, будинками й полями.', true);
      return;
    }
    this.game.saveWorkZone(hall, changes).then(
      () => {
        this.updateBanner();
        this.view.refresh();
      },
      (error) => {
        console.error(error);
        this.toast('Сервер не зберіг робочу зону. Спробуйте ще раз.', true);
      },
    );
  }

  /** The work zone tool, from a working building's window: a farm's zone is its fields, the others' is marked on the map. */
  private markArea(hall: Hall, b: Building): void {
    if (!this.game.fieldsReady) {
      this.toast('Робоча зона поки не зберігається: сервер гри ще не оновлено.', true);
      return;
    }
    this.closePlace();
    this.setZoneMode(AREA_MODE);
    this.areaOf = { key: hall.key, anchor: b.anchor };
    this.updateBanner();
    this.view.flyTo(hall.col + b.dc + b.w / 2 - 0.5, hall.row + b.dr + b.h / 2 - 0.5, Math.max(this.view.zoom(), Math.min(HALL_VIEW_ZOOM, 9)), 500);
    this.view.refresh();
  }

  /** Whether a working building has a door that can be moved: one of any size, or an old one of a fixed size, made one of any size first (see modernized in zones.ts). */
  private doorMoves(b: Building): boolean {
    if (b.planned || b.kind === 'port' || !this.game.worksReady || (b.kind === 'sawmill' && !this.game.anySawmillReady)) return false;
    return b.door !== undefined || isOldWork(b);
  }

  /** "Вхід": the door of a working building is moved with a tap on the map, with a way back to its window. */
  private moveDoor(hall: Hall, b: Building): void {
    if (b.door === undefined) {
      this.game.modernize(hall, b).then(
        (done) => {
          const now = this.buildingOf(hall, b.anchor);
          if (done && now?.door !== undefined) this.moveDoor(hall, now);
        },
        (error) => {
          console.error(error);
          this.toast('Сервер не зберіг вхід: правила бази ще не оновлено.', true);
        },
      );
      return;
    }
    this.closePlace();
    this.setZoneMode(DOOR_MODE);
    this.doorOf = { key: hall.key, anchor: b.anchor };
    this.updateBanner();
    this.view.flyTo(hall.col + b.dc + b.w / 2 - 0.5, hall.row + b.dr + b.h / 2 - 0.5, Math.max(this.view.zoom(), Math.min(HALL_VIEW_ZOOM, 11)), 500);
    this.view.refresh();
  }

  // Ovens

  /** The ovens of a building (a mill's millstones, a farm's threshers), built and to be built. */
  private ovensOf(hall: Hall, b: Building): Oven[] {
    return ovensIn(b, this.game.storesOf(hall)?.ovens);
  }

  /** The pasture inside a farm (see pasture.ts). */
  private floorsOf(hall: Hall, b: Building): Floor[] {
    return floorsIn(b, this.game.storesOf(hall)?.ovens);
  }

  /** «Піч» in the bakery's «Будувати», «Жорна» in a mill's, «Молотарка» in a farm's, «Койка» in barracks': placed on the map, with a tap on a cell of it. */
  private startOven(hall: Hall, b: Building): void {
    this.closePlace();
    this.setZoneMode(OVEN_MODE);
    this.ovenOf = { key: hall.key, anchor: b.anchor };
    this.ovenAt = -1;
    this.updateMaterials();
    // Where there is a place for it, to look at first.
    const spot = placeForOven(b, this.ovensOf(hall, b), this.floorsOf(hall, b));
    this.ovenSide = spot?.side ?? b.door ?? 2;
    if (spot) this.ovenAt = spot.k;
    this.updateFarmTools();
    this.updateBanner();
    this.view.flyTo(hall.col + b.dc + b.w / 2 - 0.5, hall.row + b.dr + b.h / 2 - 0.5, Math.max(this.view.zoom(), 40), 500);
    this.view.refresh();
  }

  /** The bakery an oven is being placed in, or the farm being fitted out. */
  private ovenBakery(): { hall: Hall; b: Building } | null {
    const hall = this.ovenOf && this.game.halls.get(this.ovenOf.key);
    const b = hall && this.ovenOf ? this.buildingOf(hall, this.ovenOf.anchor) : null;
    return hall && b && !b.planned && fittingIn(b.kind) ? { hall, b } : null;
  }

  /** It framed on the map. */
  private ovenArea(): Scene['area'] {
    const it = this.ovenBakery();
    return it && { cells: [], color: AREA_COLORS[it.b.kind]!, building: { col: it.hall.col + it.b.dc, row: it.hall.row + it.b.dr, w: it.b.w, h: it.b.h } };
  }

  /** The bakery or farm to show with its roof off and arrows by its ovens: the one an oven or the like is being placed in, the one tapped, or the one whose window is open. */
  private bakeryShown(selected: Cell | null): Scene['bakery'] {
    if (grazing(this.zoneMode)) {
      const it = this.ovenBakery();
      return it && { hall: it.hall.key, anchor: it.b.anchor, ghost: null };
    }
    if (this.zoneMode === OVEN_MODE) {
      const it = this.ovenBakery();
      return it && { hall: it.hall.key, anchor: it.b.anchor, ghost: this.ovenAt < 0 ? null : { k: this.ovenAt, side: this.ovenSide, valid: this.ovenTrouble() === null, material: this.bunkMaterial } };
    }
    const at = this.zoneMode === 0 ? this.workplaceShown(selected) : null;
    const hall = at && this.game.halls.get(at.key);
    const b = hall ? this.buildingOf(hall, at.anchor) : null;
    return hall && b && (needsOven(b.kind) || ((b.kind === 'farm' || b.kind === 'barracks' || b.kind === 'smithy') && !!this.game.storesOf(hall)?.ovens?.get(b.anchor))) && !b.planned ? { hall: hall.key, anchor: b.anchor } : null;
  }

  /** Why the oven being placed cannot stand as it is; null when it can. */
  private ovenTrouble(): OvenProblem | null {
    const it = this.ovenBakery();
    return it && this.ovenAt >= 0 ? ovenProblem(it.b, this.ovensOf(it.hall, it.b), this.ovenAt, this.ovenSide, this.floorsOf(it.hall, it.b)) : null;
  }

  /** A tap while an oven is being placed: it goes on that cell of the bakery, turned so that it can stand there if it can. */
  private ovenTap(cell: Cell): void {
    const it = this.ovenBakery();
    if (!it) return;
    const { hall, b } = it;
    const k = b.cells.indexOf(zoneIndex(hall, cell.col, cell.row));
    if (k < 0) {
      this.toast(`Натисніть на клітинку ${fittingOf(b).at}, де ${fittingOf(b).stands} ${fittingOf(b).title.toLowerCase()}.`, true);
      return;
    }
    this.ovenAt = k;
    const side = sideFor(b, this.ovensOf(hall, b), k, this.ovenSide, this.floorsOf(hall, b));
    if (side >= 0) this.ovenSide = side;
    this.updateFarmTools();
    this.updateBanner();
    this.view.refresh();
  }

  /** «Поставити»: the builders are to build the oven there. */
  private placeOven(): void {
    const it = this.ovenBakery();
    if (!it || this.ovenAt < 0 || this.ovenTrouble()) return;
    const { hall, b } = it;
    const material = this.bunkMaterial;
    const oven: Oven = { k: this.ovenAt, side: this.ovenSide, state: 'plan', ...(material ? { material } : {}) };
    this.setZoneMode(0);
    const what = fittingOf(b);
    this.game.changeOvens(hall, b, (ovens, floors) => (ovenProblem(b, ovens, oven.k, oven.side, floors) ? null : { ovens: [...ovens, oven] })).then(
      () => {
        const idle = this.nobodyDoes(hall, BUILDING);
        this.toast(idle ? `Немає будівельників: додайте їх у ратуші.\n${what.title} ${what.waits} на них. Дайте людям роботу «Будівництво».` : `Будівельники принесуть ${costText(fittingCost(b, material))} і складуть ${what.acc}.`, idle, 5000);
        this.view.refresh();
      },
      (error) => this.ovenFailed(error),
    );
  }

  private ovenFailed(error: unknown): void {
    console.error(error);
    this.toast('Сервер не зберіг зміну. Спробуйте ще раз.', true);
  }

  /** An oven's button in the list: one not built yet is called off, a built one is to be taken apart, or kept after all. */
  private toggleOven(hall: Hall, b: Building, k: number): void {
    let off = false;
    this.game
      .changeOvens(hall, b, (ovens) => {
        const oven = ovens.find((o) => o.k === k);
        off = !!oven && oven.state !== 'down';
        if (!oven) return null;
        if (oven.state === 'plan') return { ovens: ovens.filter((o) => o !== oven) };
        return { ovens: ovens.map((o) => (o === oven ? { ...o, state: o.state === 'built' ? 'down' : 'built' } : o)) };
      })
      .then(
        () => {
          if (off) this.spare(hall, b);
          this.showPlace();
        },
        (error) => this.ovenFailed(error),
      );
  }

  /** The player took something off the map: the steward leaves these cells alone for a while (see spare.ts). */
  private spareCity(hall: Hall, cells: readonly number[]): void {
    this.game.spareCity(hall, cells).catch((error) => console.error(error));
  }

  /** Tells the player what the bosses or the steward just had marked for the builders (see orders.ts). */
  private orderedNote(hall: Hall, all: readonly Order[]): void {
    if (!this.game.holds(hall)) return;
    const city = cityDone(all.flatMap((o) => (o.kind === 'city' && o.what !== 'gather' && o.what !== 'bind' ? [[o.what, o.what === 'home' || o.what === 'road' ? o.edits.length : 1] as [CityOrder['what'], number]] : [])));
    // What is gathered shows on the map, and changes all the time, and so do ties: the log tells of those.
    if (city.length) this.toast(`Керівник міста: ${city.join(', ')}.`, false, 5000);
    const orders = all.filter((o) => o.kind !== 'city');
    const town = this.sim.peek(hall.key);
    const beds = orders.reduce((n, o) => n + (o.kind === 'beds' && !o.sow ? o.cells.length : 0), 0);
    const fitted = orders.flatMap((o) => (o.kind === 'oven' ? [fittingOf(this.buildingOf(hall, o.anchor) ?? { kind: 'bakery' }).acc] : []));
    const feeders = orders.filter((o) => o.kind === 'feeder').length;
    if (feeders) fitted.push(feeders > 1 ? `${feeders} ${wordFor(feeders, 'годівницю', 'годівниці', 'годівниць')}` : 'годівницю');
    if (!beds && !fitted.length) return;
    const first = orders.find((o) => o.kind !== 'beds' || !o.sow)!;
    const who = town?.bossAt(first.kind === 'oven' ? first.anchor : first.farm)?.steward === false ? 'Начальник' : 'Керівник';
    this.toast(`${who} замовив ${[...new Set(fitted), ...(beds ? [`${beds} ${wordFor(beds, 'грядку', 'грядки', 'грядок')}`] : [])].join(', ')}.\n${feeders && orders.every((o) => o.kind === 'feeder') ? 'Щоб тваринам було з чого їсти.' : 'Щоб їжі вистачило на всіх.'}`, false, 5000);
  }

  // Pasture

  /** The cells of a farm's pastures, built and to be built, inside and out. */
  private pastureCells(hall: Hall, b: Building): (PastureCell & { planned: boolean })[] {
    const grid = this.game.zonesOf(hall);
    return markedPasture(grid, layoutOf(grid), b, this.fieldTies(hall), this.game.storesOf(hall)?.ovens, this.game.herdsOf(hall)?.parts);
  }

  /** «Пасовище» or «Годівниця» in a farm's «Будувати»: marked on the map, inside the farm and round it. */
  private startPasture(hall: Hall, b: Building, mode: Mode): void {
    this.closePlace();
    this.setZoneMode(mode);
    this.ovenOf = { key: hall.key, anchor: b.anchor };
    this.updateBanner();
    this.view.flyTo(hall.col + b.dc + b.w / 2 - 0.5, hall.row + b.dr + b.h / 2 - 0.5, Math.max(this.view.zoom(), 34), 500);
    this.view.refresh();
  }

  /** The farm whose pasture is being marked, as the tools of pasture.ts take it. */
  private pastureGround(): { hall: Hall; b: Building; ground: PastureGround } | null {
    const it = this.ovenBakery();
    const zones = it && this.game.zonesOf(it.hall);
    if (!it || !zones || it.b.kind !== 'farm') return null;
    const marks = this.game.gatherOf(it.hall);
    return { ...it, ground: { zones, hall: it.hall, farm: it.b, ties: this.fieldTies(it.hall), kept: this.game.storesOf(it.hall)?.ovens, parts: this.game.herdsOf(it.hall)?.parts, doomed: (i) => marks?.[i] === UNBUILD } };
  }

  /** Whether a drag of the pasture's (or the feeders') tool from a cell takes away: it has there what the tool makes, and that is not to go already. */
  private pastureMarked(hall: Hall, i: number): boolean {
    const it = this.pastureGround();
    if (!it || i < 0) return false;
    const cell = this.pastureCells(hall, it.b).find((c) => c.i === i);
    if (!cell) return false;
    const floor = this.floorsOf(hall, it.b).find((f) => f.k === cell.k);
    if (floor ? floor.state === 'down' : it.ground.doomed(i)) return false;
    return this.zoneMode === PASTURE_MODE || cell.feeder || !!floor?.feeder || it.ground.zones[i] === FEEDER_PLAN;
  }

  /** A drag of the pasture's or the feeders' tool ended: what it changes is stored. */
  private pastureEnd(drag: { start: Cell; end: Cell; erase: boolean }): void {
    const it = this.pastureGround();
    this.updateBanner();
    this.view.refresh();
    if (!it) return;
    const { hall, b, ground } = it;
    const rect = { col0: drag.start.col, row0: drag.start.row, col1: drag.end.col, row1: drag.end.row };
    const feeders = this.zoneMode === FEEDER_MODE;
    const door = this.sim.peek(hall.key)?.door.cell ?? -1;
    const edit = feeders ? markFeeders(ground, rect, drag.erase) : drag.erase ? clearPasture(ground, rect) : markPasture(ground, rect, this.lookup.code, new Set(doorCells(layoutOf(ground.zones), door)));
    if (!edit.n) {
      if (edit.problem) this.toast(PASTURE_PROBLEMS[edit.problem], true, 5000);
      else if (!drag.erase) this.toast(feeders ? 'Годівницю ставлять на клітинці пасовища цієї ферми.' : `Пасовище тут не позначити.\nЙого позначають всередині ферми або на вільній рівній землі, поза дорогами й входами, до ${PASTURE_MOST} клітинок надворі на одне пасовище.`, true, 5600);
      return;
    }
    if (edit.doom.length && !this.game.unbuildReady) {
      this.toast('Розібрати поки не можна: сервер гри ще не оновлено.', true);
      return;
    }
    const jobs: Promise<void>[] = [];
    // Before the cells themselves, so that they are never of another pasture.
    if (edit.parts.size || edit.fresh !== null) jobs.push(this.game.saveParts(hall, edit.parts, edit.fresh === null ? null : penKey(b.anchor, edit.fresh)));
    if (!sameZones(ground.zones, edit.zones)) jobs.push(this.game.saveFields(hall, edit.zones, fieldTieChanges(ground.zones, edit.zones, b.anchor, this.game.storesOf(hall)?.fields)));
    const before = this.floorsOf(hall, b);
    const same = (x: Floor | undefined, y: Floor | undefined) => x?.feeder === y?.feeder && x?.state === y?.state;
    const at = (list: readonly Floor[], k: number) => list.find((f) => f.k === k);
    const changed = b.cells.map((_, k) => k).filter((k) => !same(at(before, k), at(edit.floors, k)));
    if (changed.length)
      jobs.push(
        // Only the cells this drag changed, and those only as they were: builders may have got on with the rest.
        this.game.changeOvens(hall, b, (ovens, floors) => ({
          floors: b.cells.flatMap((_, k) => {
            const now = at(floors, k);
            const next = changed.includes(k) && same(now, at(before, k)) && !ovens.some((o) => o.k === k) ? at(edit.floors, k) : now;
            return next ? [next] : [];
          }),
        })),
      );
    if (edit.doom.length || edit.keep.length) {
      const marks = this.game.gatherOf(hall)?.slice() ?? new Uint8Array(REACH_CELLS);
      for (const i of edit.doom) marks[i] = UNBUILD;
      for (const i of edit.keep) marks[i] = 0;
      jobs.push(this.game.saveGather(hall, marks));
    }
    Promise.all(jobs).then(
      () => {
        this.view.refresh();
        if (drag.erase) this.spare(hall, b);
        if (edit.problem) this.toast(PASTURE_PROBLEMS[edit.problem], true, 5000);
        else if (this.nobodyDoes(hall, BUILDING)) this.needBuilders(hall);
        else if (edit.fresh !== null && this.pastureCells(hall, b).some((c) => c.n !== edit.fresh)) this.toast('Це ще одне пасовище.\nТварин для нього оберіть у вікні ферми.', false, 5000);
      },
      (error) => this.ovenFailed(error),
    );
  }

  /** «Будувати» in a farm's window: pasture, feeders on it, and threshers. */
  private farmBuildRows(hall: Hall, b: Building): string[] {
    const ready = this.game.ovensReady && this.game.herdsReady && this.game.fieldsReady;
    const cells = this.pastureCells(hall, b);
    const built = cells.filter((c) => !c.planned);
    const count = partsIn(cells).length;
    const pick = (act: string, icon: string, title: string, note: string, on: boolean) =>
      `<button type="button" class="build-pick" data-act="${act}"${on ? '' : ' disabled'}><span class="job-icon" style="--job:${PASTURE_COLOR}" aria-hidden="true">${icon}</span>` +
      `<span class="place-text"><strong>${title}</strong><span>${ready ? note : 'Сервер гри ще не оновлено.'}</span></span></button>`;
    return [
      pick('graze-pasture', FENCE_ICON, 'Пасовище', `Усередині ферми, надворі або там і там. Колода на клітинку, на кожній живуть ${PER_CELL} тварини. Окремо від наявного буде ще одне, зі своїми тваринами.${cells.length ? ` Зараз: ${count > 1 ? `${count} ${wordFor(count, 'пасовище', 'пасовища', 'пасовищ')}, ` : ''}${cells.length} ${cellsWord(cells.length)}.` : ''}`, ready),
      pick('graze-feeder', FEEDER_ICON, 'Годівниця', built.length ? `Займає клітинку пасовища, коштує колоду. Сюди носять солому й снопи, звідси тварини їдять. Зараз: ${feedersOn(cells)}.` : 'Спершу потрібне готове пасовище: годівниця займає його клітинку.', ready && built.length > 0),
    ];
  }

  /** «Будувати» in a working building's window: what can be built in it, and what is there already: ovens in a bakery; millstones in a mill; pasture, feeders and threshers in a farm; bunks in barracks. */
  private buildRows(hall: Hall, b: Building, town: Town | null): string[] {
    const back = '<div class="place-actions store-actions"><button type="button" class="button secondary place-action" data-act="build-back">Назад</button></div>';
    if (!fittingIn(b.kind)) {
      return [`<div class="place-row"><span class="job-icon" style="--job:${AREA_COLORS[b.kind] ?? FIELD_COLOR}" aria-hidden="true">${HAMMER_ICON}</span><div class="place-text"><strong>Поки нічого будувати</strong><span>Для ${WORK_OF[b.kind] ?? 'цієї будівлі'} ще немає що ставити всередині.</span></div></div>`, back];
    }
    const ovens = this.ovensOf(hall, b);
    const room = roomForOven(b, ovens, this.floorsOf(hall, b));
    const what = fittingOf(b);
    const farm = b.kind === 'farm';
    const barracks = b.kind === 'barracks';
    const mill = b.kind === 'mill';
    const ready = this.game.ovensReady;
    const note = !ready
      ? 'Сервер гри ще не оновлено.'
      : room
        ? barracks && this.game.looksReady
          ? `Займає клітинку. Коштує ${OVEN_STONES} колоди або ${OVEN_STONES} камені, на вибір. ${what.does}`
          : `Займає клітинку. Коштує ${costText(fittingCost(b))}. ${what.does}`
        : farm
          ? 'Місця всередині немає: молотарці потрібна своя клітинка й вільна поруч для робітника.'
          : barracks
            ? 'Місця більше немає: до кожної койки має бути вільний підхід від входу.'
          : mill
            ? 'Місця більше немає: кожним жорнам потрібна вільна клітинка для мірошника.'
            : b.kind === 'smithy'
              ? 'Місця більше немає: кожній плавильні потрібна вільна клітинка для коваля.'
            : 'Місця більше немає: кожній печі потрібна вільна клітинка для пекаря.';
    const rows = [
      ...(farm ? this.farmBuildRows(hall, b) : []),
      `<button type="button" class="build-pick" data-act="oven-add"${room && ready ? '' : ' disabled'}><span class="job-icon" style="--job:${what.color}" aria-hidden="true">${what.icon}</span>` +
        `<span class="place-text"><strong>${what.title}</strong><span>${note}</span></span></button>`,
    ];
    const work = town?.ovenWork(b.anchor);
    ovens.forEach((o, n) => {
      const at = work?.get(o.k);
      const share = Math.floor((at?.progress ?? 0) * 100);
      const state =
        o.state === 'built'
          ? this.fuelText(town, b, o, what.ready)
          : o.state === 'down'
            ? share ? `Розбирають: ${share}%` : `${mill ? 'Чекають' : 'Чекає'}, поки будівельники розберуть`
            : share
              ? `${mill ? 'Будуються' : 'Будується'}: ${share}%`
              : (at?.brought ?? 0) >= OVEN_STONES
                ? `${mill ? 'Чекають' : 'Чекає'} на будівельників`
                : `${ITEM_TITLES[fittedOf(b.kind, o.material)]}: ${at?.brought ?? 0} з ${OVEN_STONES}`;
      const label = o.state === 'plan' ? 'Скасувати' : o.state === 'built' ? 'Розібрати' : 'Залишити';
      rows.push(
        `<div class="place-row oven-row"><div class="place-text"><strong>${what.title} ${n + 1} <span class="oven-side" title="${barracks ? 'Підхід' : 'Робоча сторона'}: ${DOOR_SIDES[o.side]}">${DOOR_ARROWS[o.side]}</span></strong><span>${state}</span></div>` +
          `<button type="button" class="button secondary" data-act="oven-${o.k}"${ready ? '' : ' disabled'}>${label}</button></div>`,
      );
    });
    rows.push(back);
    return rows;
  }

  /** How a built oven stands: with how long the fuel in it lasts; anything else built inside is just `ready`. */
  private fuelText(town: Town | null, b: Building, o: Oven, ready: string): string {
    const fuel = town?.ovenFuel(b.anchor, o.k) ?? null;
    return fuel === null ? ready : fuel < BAKE_BREAD ? 'Чекає на паливо' : `Палива на ${Math.floor(fuel / 60)} хв`;
  }

  /** The building whose door is being moved. */
  private doorBuilding(): { hall: Hall; b: Building } | null {
    const hall = this.doorOf && this.game.halls.get(this.doorOf.key);
    const b = hall && this.doorOf ? this.buildingOf(hall, this.doorOf.anchor) : null;
    return hall && b && !b.planned && b.door !== undefined ? { hall, b } : null;
  }

  /** It framed on the map. */
  private doorArea(): Scene['area'] {
    const it = this.doorBuilding();
    return it && { cells: [], color: DOOR_COLOR, building: { col: it.hall.col + it.b.dc, row: it.hall.row + it.b.dr, w: it.b.w, h: it.b.h } };
  }

  /** A tap while the door of a building of any size is being moved: it goes by the wall nearest the tap, at the cell tapped or between two. */
  private doorTap(x: number, y: number): void {
    const it = this.doorBuilding();
    if (!it) return;
    const { hall, b } = it;
    const p = this.view.worldAt(x, y);
    const fx = wrapDx(p.x - (hall.col + b.dc));
    const fy = p.y - (hall.row + b.dr);
    if (fx < -0.6 || fy < -0.6 || fx > b.w + 0.6 || fy > b.h + 0.6) {
      this.toast(`Натисніть на клітинку біля стіни, де буде вхід.\nМожна на клітинку ${WORK_OF[b.kind] ?? 'будівлі'} або між двома клітинками.`, true);
      return;
    }
    const door = doorNear(b.w, b.h, fx, fy);
    const pos = this.game.doorsReady ? door.pos : undefined;
    if (door.side === b.door && pos === b.doorPos) return;
    const moved = { ...b, door: door.side, doorPos: pos };
    if (!ovensStand(moved, this.ovensOf(hall, b), this.floorsOf(hall, b))) {
      this.toast(`Тут вхід ${fittingOf(b).shuts} ${fittingOf(b).title.toLowerCase()}. Оберіть інше місце або спершу розберіть ${fittingOf(b).acc}.`, true);
      return;
    }
    // Nobody goes in over somebody's pasture.
    const before = frontOf(moved);
    const step = zoneIndex(hall, hall.col + Math.floor(before[0]), hall.row + Math.floor(before[1]));
    if (step >= 0 && isPasture(this.game.zonesOf(hall)?.[step] ?? 0)) {
      this.toast('Перед цією стіною пасовище. Оберіть інше місце для входу.', true);
      return;
    }
    let grid: ZoneGrid | null = null;
    if (door.side !== b.door) {
      const zones = this.game.zonesOf(hall);
      if (!zones || (b.kind !== 'mill' && b.kind !== 'bakery' && b.kind !== 'farm' && b.kind !== 'sawmill' && b.kind !== 'barracks' && b.kind !== 'mine' && b.kind !== 'smithy' && b.kind !== 'district')) return;
      grid = zones.slice();
      grid[b.anchor] = workAnchor(b.kind, true, door.side);
    }
    this.game.setDoor(hall, b.anchor, grid, pos).then(
      () => {
        this.updateBanner();
        this.view.refresh();
      },
      (error) => {
        console.error(error);
        this.toast('Сервер не зберіг вхід: правила бази ще не оновлено.', true);
      },
    );
  }

  /** A window's buttons: the main ones in a row, and those seldom needed behind «Ще». */
  private buttonRows(main: string[], more: string[]): string[] {
    const open = !!this.placeShown?.more;
    const row = (buttons: string[]) => `<div class="place-actions store-actions">${buttons.join('')}</div>`;
    if (more.length < 2) return main.length + more.length ? [row([...main, ...more])] : [];
    const fold = `<button type="button" class="button secondary place-action more-button" data-act="more" aria-expanded="${open}">Ще${FOLD_ICON}</button>`;
    return [row([...main, fold]), ...(open ? [row(more)] : [])];
  }

  /** «Ще» pressed. */
  private toggleMore(): void {
    if (this.placeShown) this.placeShown.more = !this.placeShown.more;
    this.slideUntil = 0;
    this.showPlace();
  }

  /**
   * A built working building's window: first what is wrong, in the words of
   * the sign over it, and what to do about it; what it makes, how much of it
   * there is and is needed; its workers and boss; the main buttons. The rest
   * is folded away: «Докладніше», the plan and «Ще».
   */
  private workRows(hall: Hall, b: Building, town: Town | null, mine: boolean, grid: ZoneGrid): string[] {
    const stores = this.game.storesOf(hall);
    const chip = (color: string, icon: string, name: string, value: string | number, alert = false) =>
      `<span class="store-good${alert ? ' alert' : ''}" style="--job:${color}" title="${name}"><span class="job-icon" aria-hidden="true">${icon}</span>` +
      `<span class="store-good-name">${name}</span><b>${value}</b></span>`;
    const itemChip = (kind: number, value: number, alert = false) => chip(ITEM_LOOKS[kind].color, ITEM_LOOKS[kind].icon, ITEM_TITLES[kind], value, alert);
    // What shows at once, and what «Докладніше» opens.
    const chips: string[] = [];
    const rest: string[] = [];
    const alerts: Alert[] = [];
    const { kept, loose } = town?.stores() ?? { kept: [], loose: [] };
    const have = (kind: number) => (kept[kind] ?? 0) + (loose[kind] ?? 0);
    const yard = town?.yardCount(b.anchor) ?? 0;
    const full = town?.yardFull(b.anchor) ?? false;
    const post = town?.posts().find((it) => it.anchor === b.anchor);
    const trouble = post?.flooded ? null : (post?.trouble ?? null);
    // Tied to a warehouse, its workers carry what they make straight there: what is counted is what lies in it.
    const tied = town?.carriesHome(b.anchor) ?? false;
    const by = tied ? 'на складі' : 'біля';
    const shop = isWorkshop(b.kind) ? b.kind : null;
    let raw = '';
    let burnt = '';
    let tilled = 0;
    let herd: string[] = [];
    if (shop === 'mill' || shop === 'bakery') {
      // What it makes of: a mill wheat, a bakery's oven flour, raw fish and potatoes; of those there are none of, only the first.
      const inputs = WORKSHOP_RECIPES[shop].map(([k]) => k);
      const main = shop === 'mill' ? WHEAT : FLOUR;
      const all = inputs.filter((kind) => have(kind) > 0);
      raw = (all.length ? all : [main]).map((kind) => itemChip(kind, have(kind), !all.length)).join('');
      const mill = shop === 'mill';
      const fitted = this.ovensOf(hall, b);
      const built = bakingOvens(fitted).length;
      const icon = mill ? MILLSTONES_ICON : OVEN_ICON;
      rest.push(chip(AREA_COLORS[shop]!, icon, mill ? 'Жорен' : 'Печей', built, !built));
      if (built && (town?.ovenFuel(b.anchor, 0) ?? null) !== null) {
        // What its ovens burn: coal, and logs of every wood together.
        const logs = WOODS.reduce((n, wood) => n + have(wood), 0);
        if (have(COAL)) burnt += itemChip(COAL, have(COAL));
        if (logs || !have(COAL)) burnt += chip(ITEM_LOOKS[LOG].color, ITEM_LOOKS[LOG].icon, ITEM_TITLES[WOOD], logs, !logs);
      }
      if (!built)
        alerts.push({
          color: AREA_COLORS[shop]!,
          icon,
          title: mill ? 'Немає жорен' : 'Немає печі',
          text: fitted.some((o) => o.state === 'plan')
            ? mill
              ? 'Жорна ще будуються.'
              : 'Піч ще будується.'
            : `${mill ? 'Без них не мелють.' : 'Без неї не печуть.'}${mine ? ` Натисніть «Будувати» і поставте ${mill ? 'жорна' : 'піч'}.` : ''}`,
        });
      else if (!all.length && !trouble) alerts.push({ color: ITEM_LOOKS[main].color, icon: ITEM_LOOKS[main].icon, title: `Бракує ${ITEM_OF[main]}`, text: SOURCE_OF[main] });
      rest.push(chip(ITEM_LOOKS[WORKSHOP_OUTPUT[shop]].color, ITEM_LOOKS[WORKSHOP_OUTPUT[shop]].icon, mill ? `${ITEM_TITLES[FLOUR]} ${by}` : `Спечене ${by}`, yard, full));
    } else if (shop === 'port') {
      rest.push(chip(ITEM_LOOKS[FISH].color, ITEM_LOOKS[FISH].icon, `Риба ${by}`, yard, full));
    } else if (shop === 'smithy') {
      // What it takes, logs and stones of every kind together, with what lies ready in it.
      const parts = town?.smithyParts(b.anchor) ?? [0, 0];
      const all = (kind: number) => amountOf(kept, kind) + amountOf(loose, kind);
      const smelters = this.ovensOf(hall, b);
      const built = bakingOvens(smelters).length;
      raw = [[IRON_ORE, 0], [COAL, parts[0]], [WOOD, parts[1]], [ANY_STONE, 0]].map(([kind, laid]) => itemChip(kind, all(kind) + laid, !(all(kind) + laid) && (built > 0 || kind === WOOD || kind === ANY_STONE))).join('');
      rest.push(chip(AREA_COLORS.smithy!, SMELTER_ICON, 'Плавилень', built, !built));
      if (!built)
        alerts.push({
          color: AREA_COLORS.smithy!,
          icon: SMELTER_ICON,
          title: 'Немає плавильні',
          text: smelters.some((o) => o.state === 'plan') ? 'Вона ще будується.' : `Без неї роблять лише списи й луки.${mine ? ' Натисніть «Будувати» і поставте її.' : ''}`,
          yellow: true,
        });
      rest.push(chip(ITEM_LOOKS[SWORD].color, ITEM_LOOKS[SWORD].icon, `Готового ${by}`, yard, full));
    } else if (shop === 'mine') {
      if (post?.flooded)
        alerts.push({
          color: '#2f7fb8',
          icon: WATER_ICON,
          title: 'Затоплено',
          text: post.workers || post.want ? `Робітники відкачують воду: ${Math.floor((post.pumped ?? 0) * 100)}%.` : 'Додайте робітників, щоб відкачати воду.',
        });
      rest.push(chip(ITEM_LOOKS[ANY_STONE].color, ITEM_LOOKS[ANY_STONE].icon, `Добутого ${by}`, yard, full));
    } else if (b.kind === 'sawmill') {
      const zone = markedZone(b, stores?.fields).length;
      if (!zone && mine) alerts.push({ color: '#5b9e47', icon: TREE_ICON, title: 'Немає робочої зони', text: 'Натисніть «Робоча зона» і позначте, де рубати й садити дерева.' });
      const trees = this.treesAround(hall, grid, b.anchor);
      const { growing, grown } = town?.plantedAround(b.anchor) ?? { growing: 0, grown: 0 };
      chips.push(chip('#5b9e47', TREE_ICON, 'Дерев у зоні', trees, !trees && !growing));
      rest.push(chip('#8a5a34', ITEM_LOOKS[LOG].icon, `Колод ${by}`, yard, full));
      if (growing + grown) rest.push(chip('#5f9e46', ITEM_LOOKS[OAK_SAPLING].icon, 'Посаджено', growing + grown));
    } else {
      const fieldsHere = fieldsOf(grid, b.anchor, stores?.fields);
      const count = (kind: number) => fieldsHere.filter((i) => grid[i] === kind).length;
      tilled = count(FIELD_TILLED) + count(FIELD_TO_SOW) + count(FIELD_SOWN);
      const crops = town?.cropState;
      // What its beds are for: wheat, potatoes or both.
      const beds = fieldsHere.filter((i) => grid[i] === FIELD_TO_SOW || grid[i] === FIELD_SOWN);
      const potatoes = beds.some((i) => crops?.next[i] || (grid[i] === FIELD_SOWN && crops?.potato[i]));
      const wheat = !potatoes || beds.some((i) => !crops?.next[i] || (grid[i] === FIELD_SOWN && !crops?.potato[i]));
      let ripe = 0;
      for (const i of fieldsHere) if (grid[i] === FIELD_SOWN && crops && crops.units[i] > 0) ripe++;
      const seed = have(SEED);
      const cells = this.pastureCells(hall, b);
      // A farm that only keeps animals says nothing of beds.
      const sows = fieldsHere.length > 0 || !cells.length;
      const crop = ITEM_LOOKS[wheat ? WHEAT : POTATO];
      if (sows) chips.push(chip(FIELD_COLOR, FIELD_ICON, 'Грядок', fieldsHere.length, !fieldsHere.length), chip(crop.color, crop.icon, 'Достигло', ripe));
      if (sows && wheat) {
        const none = !seed && !have(GRAIN) && !(town?.wildCount ?? 0);
        (none ? chips : rest).push(chip(ITEM_LOOKS[SEED].color, ITEM_LOOKS[SEED].icon, 'Насіння', seed, none));
      }
      if (potatoes && !have(POTATO) && !(town?.wildOf(POTATO) ?? 0) && mine && beds.some((i) => grid[i] === FIELD_TO_SOW && crops?.next[i]))
        alerts.push({ color: ITEM_LOOKS[POTATO].color, icon: ITEM_LOOKS[POTATO].icon, title: 'Нічого садити', text: 'Картоплі немає ні на складах, ні дикої у вашій країні.' });
      const out = [...(wheat ? [WHEAT] : []), ...(potatoes ? [POTATO] : [])];
      if (sows) rest.push(chip(crop.color, crop.icon, `${!potatoes ? 'Снопів' : !wheat ? 'Картоплі' : 'Урожаю'} ${by}`, town?.yardCount(b.anchor, out) ?? 0, full));
      const threshers = this.ovensOf(hall, b);
      if (threshers.length || have(STRAW)) rest.push(chip(STRAW_COLOR, ITEM_LOOKS[STRAW].icon, 'Соломи є', have(STRAW)));
      if (threshers.length && !bakingOvens(threshers).length) alerts.push({ color: PASTURE_COLOR, icon: THRESHER_ICON, title: 'Молотарка ще будується', text: '' });
      if (!fieldsHere.length && !cells.length && mine)
        alerts.push({ color: FIELD_COLOR, icon: FIELD_ICON, title: 'Немає грядок', text: 'Натисніть «Вскопати» і позначте їх. Пасовище для тварин є в «Будувати».' });
      const pastures = partsIn(cells);
      // That tapped on the map first.
      const first = this.placeShown?.pen;
      const inOrder = first !== undefined && pastures.includes(first) ? [first, ...pastures.filter((n) => n !== first)] : pastures;
      herd = inOrder.flatMap((n) => this.herdRows(hall, b, n, pastures.length > 1, town, mine, chip, cells.filter((c) => c.n === n), have));
    }
    const rows: string[] = [];
    const done = this.planDone(hall, b, town, grid);
    // With all of its plan made it waits for the next day, not for room.
    if (done) rows.push(`<div class="place-row"><span class="job-icon" style="--job:#4f9e40" aria-hidden="true">${PLAN_ICON}</span><div class="place-text"><span>${done}</span></div></div>`);
    else if (full)
      rows.push(
        alertRow(
          tied
            ? { color: STORE_COLOR, icon: STORE_ICON, title: 'Немає місця', text: 'Прив\'язаний склад повний, тому робота стоїть. Розширте його або прив\'яжіть ще один.' }
            : { color: JOB_COLORS[TRANSPORT], icon: TRUCK_ICON, title: 'Немає місця', text: 'Біля будівлі все зайнято, тому робота стоїть. Потрібні транспортувальники.' },
        ),
      );
    if (mine) alerts.push(...this.troubleAlert(hall, b, town, trouble));
    rows.push(...alerts.map(alertRow));

    const market = mine ? (town?.marketNow ?? null) : null;
    const kinds = [...new Set(this.planKinds(hall, b, town, grid).map((kind) => (isWood(kind) ? WOOD : isStone(kind) ? ANY_STONE : kind)))];
    const goods = kinds.map((kind) => ({ kind, have: amountOf(kept, kind) + amountOf(loose, kind), ...market?.goods.get(kind) }) as { kind: number; have: number } & Partial<Good>);
    // Those neither there nor asked for say nothing; but never an empty card.
    const told = goods.filter((g) => g.have || g.need);
    const parts = [
      (told.length ? told : goods.slice(0, 1)).map((g) => this.goodRow(g)).join('') +
        (raw ? `<div class="good-from"><span>З чого</span>${raw}</div>` : '') +
        (burnt ? `<div class="good-from"><span>Паливо</span>${burnt}</div>` : '') +
        (market ? this.orderRows(hall, b, market.orders) : '') +
        (chips.length ? `<div class="store-goods">${chips.join('')}</div>` : ''),
      this.moreInfo(hall, rest, told),
      this.planRows(hall, b, town, mine, grid),
    ].filter(Boolean);
    if (parts.length) rows.push(`<div class="store-head">${parts.map((part) => `<div class="head-part">${part}</div>`).join('')}</div>`);

    rows.push(this.slotsRow(hall, b, town, mine));
    rows.push(...herd);
    rows.push(...this.bindChips(hall, b, mine));
    if (!mine) return rows;
    const main: string[] = [];
    if (b.kind === 'farm') main.push(actButton('fields', 'Вскопати', 'primary'), actButton('sow', 'Засіяти', 'secondary', !tilled));
    else if (hasWorkZone(b.kind)) main.push(actButton('area', 'Робоча зона', 'primary'));
    if (fittingIn(b.kind)) main.push(actButton('build', 'Будувати', main.length ? 'secondary' : 'primary'));
    const more: string[] = [];
    if (this.game.bindReady) {
      more.push(actButton('bind-out', 'Куди нести'));
      if (b.kind === 'mill' || b.kind === 'bakery') more.push(actButton('bind-in', 'Звідки брати'));
    }
    if (this.doorMoves(b)) more.push(actButton('door', 'Вхід'));
    if (this.game.windowsReady && b.kind !== 'port') more.push(actButton('windows', 'Вікна'));
    more.push(...this.razeButton(hall, b));
    rows.push(...this.buttonRows(main, more));
    return rows;
  }

  /** What the sign over a working building says, with what to do about it (no room and no oven are told apart, see workRows). */
  private troubleAlert(hall: Hall, b: Building, town: Town | null, trouble: Trouble | null): Alert[] {
    const sign = trouble && trouble.why !== 'oven' ? signOf({ kind: b.kind as WorkKind, stalled: false, trouble }) : null;
    if (!sign || !trouble || trouble.why === 'oven') return [];
    const boss = town?.bossAt(b.anchor);
    if (trouble.why === 'fuel') return [{ color: ITEM_LOOKS[LOG].color, icon: ITEM_LOOKS[LOG].icon, title: sign.text, text: 'Піч горить на колодах або вугіллі. Пекар сам зрубає найближче дерево.' }];
    if (trouble.why === 'hands') {
      const text = boss
        ? boss.steward ? 'Керівник найняв би їх, але безробітних немає.' : 'Начальник найняв би їх, але вільних людей немає.'
        : this.spareWorkers(hall) > 0
          ? 'З ними встигнуть за день. Натисніть «+» нижче.'
          : 'Вільних робітників немає: дайте людям роботу «Робітники» в ратуші.';
      return [{ color: '#df4549', icon: SLOT_PERSON, title: sign.text, text }];
    }
    const look = ITEM_LOOKS[trouble.kind];
    if (trouble.why === 'input') return [{ color: look.color, icon: look.icon, title: sign.text, text: SOURCE_OF[trouble.kind] ?? '' }];
    // Too much of a thing: the numbers stand right under it.
    return [{ color: look.color, icon: look.icon, title: sign.text, text: '', yellow: true, iconRight: true }];
  }

  /** A thing a building makes: how much of it the country has and, where that is reckoned (see market.ts), how much it needs to the end of the day. */
  private goodRow(g: { kind: number; have: number } & Partial<Good>): string {
    const look = ITEM_LOOKS[g.kind === WOOD ? LOG : g.kind];
    const count = (n: number, what: string, mark = '') => `<span class="plan-count${mark}"><b>${n}</b><small>${what}</small></span>`;
    const mark = g.left ? ' short' : isGlut(g as Good) ? ' much' : '';
    return (
      `<div class="good-row" style="--job:${look.color}"><span class="job-icon" aria-hidden="true">${look.icon}</span><span class="plan-name">${ITEM_TITLES[g.kind]}</span>` +
      `${count(g.have, 'є', mark)}${g.need === undefined ? '' : count(g.need, 'треба')}</div>`
    );
  }

  /** What the leader of a working building ordered of others to the end of the day, and what others ordered of it (see DayOrder in market.ts). */
  private orderRows(hall: Hall, b: Building, orders: readonly DayOrder[]): string {
    const row = (name: string, list: readonly DayOrder[], other: (o: DayOrder) => number) =>
      list.length
        ? `<div class="good-from orders"><span>${name}</span>${list
            .map((o) => {
              const look = ITEM_LOOKS[o.kind === WOOD ? LOG : o.kind];
              const who = other(o) === NOBODY ? 'немає в кого' : this.shopName(hall, other(o));
              return `<span class="market-ask order${other(o) === NOBODY ? ' short' : ''}" style="--job:${look.color}" title="${ITEM_TITLES[o.kind]}: ${o.n}, ${who}"><span class="job-icon" aria-hidden="true">${look.icon}</span><b>${o.n}</b> ${who}</span>`;
            })
            .join('')}</div>`
        : '';
    return row('Замовляє на день', orders.filter((o) => o.by === b.anchor), (o) => o.of) + row('Замовили в нас', orders.filter((o) => o.of === b.anchor), (o) => o.by);
  }

  /** «Докладніше» in a working building's window: the rest of its numbers, and who asks for what it makes. */
  private moreInfo(hall: Hall, chips: string[], goods: readonly Partial<Good>[]): string {
    const asks = goods.filter((g) => g.asks?.length);
    if (!chips.length && !asks.length) return '';
    const open = this.workFolds.more;
    const who = (a: Ask) => (typeof a.who === 'number' ? this.shopName(hall, a.who) : ASKERS[a.who]);
    const rows = asks.map((g) => `<div class="market-asks"><span>${ITEM_TITLES[g.kind!]}, кому треба:</span>${g.asks!.map((a) => `<span class="market-ask">${who(a)} <b>${a.n}</b></span>`).join('')}</div>`);
    return (
      `<button type="button" class="head-fold" data-act="fold-more" aria-expanded="${open}"><span class="head-name">Докладніше</span>${FOLD_ICON}</button>` +
      (open ? `${chips.length ? `<div class="store-goods">${chips.join('')}</div>` : ''}${rows.join('')}` : '')
    );
  }

  /** The things a working building can make as it is now: a sawmill logs of the trees round it, a farm what its beds, threshers and animals give; and whatever its plan names. */
  private planKinds(hall: Hall, b: Building, town: Town | null, grid: ZoneGrid): number[] {
    const kinds = new Set<number>(this.game.plansOf(hall)?.plans.get(b.anchor)?.max.keys());
    if (b.kind === 'sawmill') for (const wood of town?.woodsRound(b.anchor) ?? []) kinds.add(wood);
    else if (b.kind === 'farm') {
      const crops = town?.cropState;
      for (const i of fieldsOf(grid, b.anchor, this.fieldTies(hall))) {
        if (grid[i] === FIELD_SOWN) kinds.add(crops?.potato[i] ? POTATO : WHEAT);
        if (grid[i] === FIELD_TO_SOW || grid[i] === FIELD_SOWN) kinds.add(crops?.next[i] ? POTATO : WHEAT);
      }
      if (this.ovensOf(hall, b).length) kinds.add(GRAIN);
      for (const [key, pen] of this.game.herdsOf(hall)?.plans ?? []) if (farmOfPen(key) === b.anchor && isMeatAnimal(pen.species)) kinds.add(MEAT);
    } else for (const kind of b.kind === 'mine' && town ? town.kindsUnder(b) : productsOf(b.kind)) kinds.add(kind);
    return KNOWN_ITEMS.filter((kind) => kinds.has(kind));
  }

  /** What a working building made of a kind in its plan's day or week. */
  private madeHere(hall: Hall, b: Building, town: Town | null, kind: number, week: boolean): number {
    const tally = town?.tally ?? this.game.plansOf(hall)?.made;
    return tally ? madeBy(tally, dayAt(hall.col, this.game.now() / 1000), b.anchor, kind, week) : 0;
  }

  /**
   * Under a planned thing, the chain it comes from (see chainOf), from the
   * first step to the thing itself with an arrow between: how much of each the
   * plan takes, how much was made in its day or week (of the steps by the
   * whole country, of the thing by this building) and how much there is.
   */
  private chainRows(hall: Hall, town: Town | null, kind: number, max: number, madeOfIt: number, week: boolean): string {
    const tally = town?.tally ?? this.game.plansOf(hall)?.made;
    const { kept, loose } = town?.stores() ?? { kept: [], loose: [] };
    const have = (k: number) => (kept[k] ?? 0) + (loose[k] ?? 0);
    const today = dayAt(hall.col, this.game.now() / 1000);
    const made = (k: number) => (k === kind ? madeOfIt : tally ? madeByAll(tally, today, k, week) : 0);
    const threshed =
      have(GRAIN) > 0 || made(GRAIN) > 0 || layoutOf(this.game.zonesOf(hall)).buildings.some((x) => x.kind === 'farm' && !x.planned && bakingOvens(this.ovensOf(hall, x)).length > 0);
    const from = chainOf(kind, threshed);
    if (!from.length) return '';
    const steps = [...from.reverse(), kind];
    const line = (what: string, n: (k: number) => number) => `<small>${what}</small>${steps.map((k) => `<b>${n(k)}</b>`).join('')}`;
    return (
      `<div class="plan-chain" style="--steps:${steps.length}" role="group" aria-label="${steps.map((k) => ITEM_TITLES[k]).join(' → ')}"><span></span>` +
      steps
        .map(
          (k, n) =>
            `<span class="chain-step" style="--job:${ITEM_LOOKS[k].color}">${n ? CHAIN_ARROW : ''}<span class="job-icon" aria-hidden="true">${ITEM_LOOKS[k].icon}</span><span class="chain-name">${ITEM_TITLES[k]}</span></span>`,
        )
        .join('') +
      `${line('треба', () => max)}${line('зроблено', made)}${line('є', have)}</div>`
    );
  }

  /**
   * The production plan in the panel at the top of a working building's
   * window (see plans.ts): for each thing it can make the most it is to make
   * in a day or a week of the game, how many it made and how many are left.
   * A tap on «План на день» makes it one for a week, and back.
   */
  private planRows(hall: Hall, b: Building, town: Town | null, mine: boolean, grid: ZoneGrid): string {
    const plans = this.game.plansOf(hall);
    if (!plans) return '';
    const plan = plans.plans.get(b.anchor);
    const kinds = this.planKinds(hall, b, town, grid);
    if (!kinds.length || (!mine && !plan?.max.size)) return '';
    const boss = mine ? town?.bossAt(b.anchor) : null;
    // The limits are the leader's: no numbers of the player's own to set, and it is for the day.
    const alone = mine && this.ledLimits(hall, b, town);
    const week = !alone && (plan?.week ?? false);
    const who = mine ? this.limitsRow(hall, b, town) : '';
    const name = `План на ${week ? 'тиждень' : 'день'}`;
    if (!this.workFolds.plan) {
      // Folded away: only how what has a number goes.
      const brief = kinds.flatMap((kind) => {
        const set = plan?.max.get(kind);
        const max = alone && set ? undefined : set;
        const goal = boss?.goals.get(kind) ?? 0;
        if (max === undefined && !goal) return [];
        const made = this.madeHere(hall, b, town, kind, max !== undefined && !goal && week);
        const text = max === 0 ? 'вимкнено' : `${made} з ${goal || max}`;
        return [`<span class="plan-brief" style="--job:${ITEM_LOOKS[kind].color}" title="${ITEM_TITLES[kind]}"><span class="job-icon" aria-hidden="true">${ITEM_LOOKS[kind].icon}</span>${text}</span>`];
      });
      return `${who}<button type="button" class="head-fold" data-act="fold-plan" aria-expanded="false"><span class="head-name">${name}</span>${brief.join('')}${FOLD_ICON}</button>`;
    }
    const minutes = Math.ceil(leftOfPeriod(hall.col, this.game.now() / 1000, week) / 60);
    const left = `${minutes >= 60 ? `${Math.floor(minutes / 60)} год ` : ''}${minutes % 60} хв`;
    const title = `День гри триває ${DAY / 3600} години, тиждень ${(DAY * 7) / 3600} годин. ${week ? 'Натисніть, щоб планувати на день' : 'Натисніть, щоб планувати на тиждень'}`;
    const rows = kinds.map((kind) => {
      const max = plan?.max.get(kind);
      const made = this.madeHere(hall, b, town, kind, week);
      const thing = ITEM_TITLES[kind];
      const goal = boss?.goals.get(kind) ?? 0;
      const today = this.madeHere(hall, b, town, kind, false);
      const met = boss ? today >= goal : max !== undefined && made >= max;
      const amount = alone
        ? `<b class="plan-max led${boss?.steward ? ' steward' : ''}" title="Стільки ${boss?.steward ? 'керівник' : 'начальник'} поставив на сьогодні">${goal}</b>`
        : mine
        ? `<button type="button" class="button secondary plan-step" data-act="plan-minus-${kind}"${max === undefined ? ' disabled' : ''} aria-label="${thing}: менше">−</button>` +
          `<input class="plan-max" data-plan="${kind}" type="text" inputmode="numeric" maxlength="4" autocomplete="off" value="${max ?? ''}" placeholder="∞" title="Порожньо: без обмеження. 0: не виробляти" aria-label="${thing}: найбільше за ${week ? 'тиждень' : 'день'}" />` +
          `<button type="button" class="button secondary plan-step" data-act="plan-plus-${kind}" aria-label="${thing}: більше">+</button>`
        : `<b class="plan-max">${max ?? '∞'}</b>`;
      const icon = `<span class="job-icon" aria-hidden="true">${ITEM_LOOKS[kind].icon}</span>`;
      const off = max === 0;
      const name = `<span class="plan-name">${thing}${boss && goal && max !== 0 && !alone ? `<small title="Стільки ${boss.steward ? 'керівник' : 'начальник'} поставив на сьогодні">${boss.steward ? 'керівник' : 'начальник'}: ${goal}</small>` : ''}</span>`;
      const lead = mine
        ? `<button type="button" class="plan-switch" role="switch" data-act="plan-switch-${kind}" aria-checked="${!off}" aria-label="${thing}: виробляти" title="${off ? 'Натисніть, щоб виробляти' : 'Натисніть, щоб не виробляти'}">${icon}</button>`
        : icon;
      if (off) return `<div class="plan-row off" style="--job:${ITEM_LOOKS[kind].color}">${lead}${name}<span class="plan-off">не виробляти</span></div>`;
      return (
        `<div class="plan-row${met ? ' met' : ''}" style="--job:${ITEM_LOOKS[kind].color}">${lead}${name}<span class="plan-amount">${amount}</span>` +
        `<span class="plan-count"><b>${made}</b><small>зроблено</small></span>` +
        `<span class="plan-count"><b>${boss ? Math.max(0, goal - today) : max === undefined ? '∞' : Math.max(0, max - made)}</b><small>лишилось</small></span></div>` +
        (max && !alone ? this.chainRows(hall, town, kind, max, made, week) : '')
      );
    });
    // Until the player typed a number, a leader goes on as they see fit.
    const none = mine && !alone && boss && !hasNumbers(plan) ? `<span class="limits-none">Впишіть число. Де його немає, вирішує ${boss.steward ? 'керівник' : 'начальник'}.</span>` : '';
    return (
      who +
      `<div class="plan-head">${mine && !alone ? `<button type="button" class="plan-period" data-act="plan-period" title="${title}">${name}<span aria-hidden="true">⇄</span></button>` : `<span class="plan-period">${name}</span>`}` +
      `<button type="button" class="head-fold" data-act="fold-plan" aria-expanded="true" aria-label="План: скрити"><span class="plan-left">ще ${left}</span>${FOLD_ICON}</button></div>` +
      rows.join('') +
      none
    );
  }

  /** What a country calls one of its working buildings: its kind, with its number when there are more of them (as in the town hall window). */
  private shopName(hall: Hall, anchor: number): string {
    const all = layoutOf(this.game.zonesOf(hall)).buildings.filter((x) => isWorkplace(x.kind) && !x.planned);
    const b = all.find((x) => x.anchor === anchor);
    if (!b) return 'Будівля';
    const same = all.filter((x) => x.kind === b.kind);
    return `${BUILDING_LABELS[b.kind]}${same.length > 1 ? ` ${same.indexOf(b) + 1}` : ''}`;
  }

  /** What keeps a working building's boss from their work, for the card of its workers; nothing while all is well. */
  private bossNote(b: Building, town: Town | null): string {
    const boss = town?.bossAt(b.anchor);
    // That they would take on more is in the row at the top of the window (see troubleAlert).
    return boss && !boss.steward && !boss.seated && town?.marketNow ? 'Начальником поки нема кому стати: вільних людей немає.' : '';
  }

  private bossAction(hall: Hall, b: Building, act: string): void {
    const old = this.game.plansOf(hall)?.plans.get(b.anchor);
    const { boss, aside, ...plan } = old ?? { week: false, max: new Map<number, number>() };
    // Whoever leads the building after, numbers that waited go on waiting.
    const waits = boss === ALONE || !!aside;
    if (act === 'boss-off') this.storePlan(hall, b, { ...plan, ...(waits && hasNumbers(old) ? { aside: true } : {}) });
    else this.storePlan(hall, b, withBoss(old));
    this.slideUntil = 0;
    this.showPlace();
  }

  /** The building whose player asked to set its limits: they have not typed any yet. */
  private limitsAsked = '';

  /** Whether the limits of a building are its leader's (its boss, or the town hall's steward), or the player's own. */
  private ledLimits(hall: Hall, b: Building, town: Town | null): boolean {
    const plan = this.game.plansOf(hall)?.plans.get(b.anchor);
    return !!(plan?.boss || town?.bossAt(b.anchor)) && leaderSets(plan) && this.limitsAsked !== `${hall.key}:${b.anchor}`;
  }

  /** Who sets the limits of a working building, always in sight: its leader or the player, whoever it is filled in; a tap on the other hands them over. */
  private limitsRow(hall: Hall, b: Building, town: Town | null): string {
    const led = this.ledLimits(hall, b, town);
    const steward = !!town?.bossAt(b.anchor)?.steward;
    const pick = (act: string, look: string, icon: string, name: string, on: boolean, title: string) =>
      `<button type="button" class="limits-who${look}" data-act="${act}" aria-pressed="${on}" title="${title}">${icon}<span>${name}</span></button>`;
    return (
      '<div class="limits" role="group" aria-label="Хто ставить ліміти"><span class="limits-name">Хто ставить ліміти</span><div class="limits-pick">' +
      pick('limits-led', steward ? ' steward' : ' boss', steward ? CROWN_ICON : BOSS_ICON, steward ? 'Керівник' : 'Начальник', led, steward ? 'Керівник сам вирішує, скільки робити' : 'Начальник сам вирішує, скільки робити') +
      pick('limits-own', '', SLOT_PERSON, 'Ви', !led, 'Більше за ваші числа не зроблять') +
      '</div></div>'
    );
  }

  /** A tap on who is to set a building's limits. With nobody to lead it, one is put in charge. */
  private limitsAction(hall: Hall, b: Building, act: string): void {
    const old = this.game.plansOf(hall)?.plans.get(b.anchor);
    const { boss, aside, ...plan } = old ?? { week: false, max: new Map<number, number>() };
    if (act === 'limits-own') {
      this.limitsAsked = `${hall.key}:${b.anchor}`;
      // To type them in.
      this.workFolds.plan = true;
      keep(WORK_FOLDS_KEY, JSON.stringify(this.workFolds));
      if (boss === ALONE || aside) this.storePlan(hall, b, { ...plan, ...(boss ? { boss: LIMITED } : {}) });
    } else {
      this.limitsAsked = '';
      const steward = !!this.sim.peek(hall.key)?.bossAt(b.anchor)?.steward;
      if (!boss && !steward) this.toast(BOSS_PUT, false, 6000);
      if (!steward) this.storePlan(hall, b, { ...plan, boss: ALONE });
      else if (hasNumbers(old)) this.storePlan(hall, b, { ...plan, aside: true });
    }
    this.slideUntil = 0;
    this.showPlace();
  }

  /** The player took off beds, an oven or the like: whoever leads the building does not order them anew for a while. */
  private spare(hall: Hall, b: Building): void {
    const old = this.game.plansOf(hall)?.plans.get(b.anchor);
    if (!this.game.plansReady || !this.sim.peek(hall.key)?.bossAt(b.anchor)) return;
    this.storePlan(hall, b, { ...(old ?? { week: false, max: new Map() }), spared: sparedFrom(dayAt(hall.col, this.game.now() / 1000)) });
  }

  /** What to say of a working building that made all it is to for now; '' while there is more to make. */
  private planDone(hall: Hall, b: Building, town: Town | null, grid: ZoneGrid): string {
    const plan = this.game.plansOf(hall)?.plans.get(b.anchor);
    // With a boss the row about them says how it stands.
    if (!plan?.max.size || plan.boss || (plan.aside && town?.bossAt(b.anchor))) return '';
    for (const kind of this.planKinds(hall, b, town, grid)) {
      const max = plan.max.get(kind);
      if (max === undefined) return '';
      const left = max - this.madeHere(hall, b, town, kind, plan.week);
      if (left > 0) return '';
    }
    if ([...plan.max.values()].every((n) => n === 0)) return PLAN_ALL_OFF;
    return `План на ${plan.week ? 'тиждень' : 'день'} виконано. Далі виробляють з початку нового ${plan.week ? 'тижня' : 'дня'}.`;
  }

  /** Stores a changed production plan of one of the player's buildings. */
  private setPlan(hall: Hall, b: Building, change: (max: Map<number, number>, week: boolean) => boolean | void): void {
    const old = this.game.plansOf(hall)?.plans.get(b.anchor);
    const max = new Map(old?.max);
    const week = change(max, old?.week ?? false) ?? old?.week ?? false;
    const plan: Plan = { ...old, week, max };
    this.storePlan(hall, b, plan);
  }

  private storePlan(hall: Hall, b: Building, plan: Plan): void {
    this.game.setPlan(hall, b.anchor, plan).catch((error) => {
      console.error(error);
      this.toast('Сервер не зберіг план. Спробуйте ще раз.', true);
      this.showPlace();
    });
  }

  /** A tap on a production plan: «День» or «Тиждень», a thing's switch (off is 0), − or +. */
  private planAction(hall: Hall, b: Building, act: string): void {
    if (act === 'plan-period') this.setPlan(hall, b, (_, week) => !week);
    const turned = /^plan-switch-(\d+)$/.exec(act);
    if (turned) {
      const kind = Number(turned[1]);
      const key = `${hall.key}:${b.anchor}:${kind}`;
      this.setPlan(hall, b, (max) => {
        const now = max.get(kind);
        if (now === 0) {
          // Back on with the number it had, or with no limit.
          const before = this.planBefore.get(key);
          if (before) max.set(kind, before);
          else max.delete(kind);
          this.planBefore.delete(key);
          return;
        }
        if (now) this.planBefore.set(key, now);
        else this.planBefore.delete(key);
        max.set(kind, 0);
      });
    }
    const m = /^plan-(minus|plus)-(\d+)$/.exec(act);
    if (m) {
      const kind = Number(m[2]);
      this.setPlan(hall, b, (max) => {
        const now = max.get(kind);
        if (m[1] === 'plus') max.set(kind, Math.min(PLAN_MOST, (now ?? 0) + 1));
        else if (now) max.set(kind, now - 1);
        else max.delete(kind);
      });
    }
    this.slideUntil = 0;
    this.showPlace();
  }

  /** A number typed into a production plan: none for no limit. */
  private planTyped(hall: Hall, b: Building, input: HTMLInputElement): void {
    const kind = Number(input.dataset.plan);
    const text = input.value.replace(/\D/g, '');
    this.setPlan(hall, b, (max) => {
      if (text) max.set(kind, Math.min(PLAN_MOST, Number(text)));
      else max.delete(kind);
    });
    // Shown a moment later: the tap that ended the typing may be on a button that a redrawn window would take away.
    this.slideUntil = performance.now() + 300;
    window.setTimeout(() => this.showPlace(), 320);
  }

  /** The part of a farm's window about one of its pastures, the `n`-th (numbered where there are `several`): which animals it keeps, how they are, and what is wrong there. */
  private herdRows(
    hall: Hall,
    b: Building,
    n: number,
    several: boolean,
    town: Town | null,
    mine: boolean,
    chip: (color: string, icon: string, name: string, value: string | number, alert?: boolean) => string,
    cells: readonly (PastureCell & { planned: boolean })[],
    have: (kind: number) => number,
  ): string[] {
    const chips: string[] = [];
    const alerts: Alert[] = [];
    const built = cells.filter((c) => !c.planned);
    const feeders = feedersOn(built);
    const key = penKey(b.anchor, n);
    const plan = this.game.herdsOf(hall)?.plans.get(key);
    const pen = town?.penAt(key);
    const room = roomOn(built.length, feeders);
    if (!built.length) alerts.push({ color: PASTURE_COLOR, icon: FENCE_ICON, title: 'Пасовище ще огороджують', text: '' });
    const pens = this.penRows(hall, key, mine, room);
    if (plan && pen) {
      const names = animalNames(plan.species, llamaLook(hall.col, hall.row));
      const wild = town?.wildLeftOf(plan.species) ?? 0;
      const head = headOf(pen);
      chips.push(chip(PASTURE_COLOR, PAW_ICON, 'Тварин', `${head} з ${room}`, !head));
      if (pen.young.length) chips.push(chip('#b98a4e', PAW_ICON, 'З них малих', pen.young.length));
      if (head) chips.push(chip(STRAW_COLOR, FEEDER_ICON, 'Корму на', hoursText(pen.feed / eats(pen, pen.foreign)), !isFed(pen)));
      if (head && shownHealth(penHealth(pen)) < HEALTH) chips.push(chip('#d9527a', MOOD_ICONS.health, "Здоров'я", `${shownHealth(penHealth(pen))} зі ${HEALTH}`, !isFed(pen)));
      if (pen.out) chips.push(chip(JOB_COLORS[TRANSPORT], TRUCK_ICON, 'З носіями', pen.out));
      if (pen.meat) chips.push(chip(ITEM_LOOKS[MEAT].color, ITEM_LOOKS[MEAT].icon, "М'яса тут", pen.meat));
      // Until there is a pair, more are caught.
      if (head < PAIR) chips.push(chip('#5b9e47', PAW_ICON, 'Диких поблизу', wild, !wild));
      if (built.length && !feeders) alerts.push({ color: PASTURE_COLOR, icon: FEEDER_ICON, title: 'Немає годівниці', text: `Їсти нізвідки${mine ? ': поставте її в «Будувати»' : ''}.` });
      else if (head && !isFed(pen))
        alerts.push({ color: STRAW_COLOR, icon: ITEM_LOOKS[STRAW].icon, title: 'Тварини голодні', text: have(STRAW) || have(WHEAT) ? 'Робітники ще не принесли корм.' : 'Їм потрібна солома з молотарки або снопи пшениці.' });
      if (head > room && built.length) alerts.push({ color: PASTURE_COLOR, icon: FENCE_ICON, title: 'Тваринам тісно', text: 'Нових не ловлять і приплоду немає.' });
      if (head < PAIR && !wild) alerts.push({ color: PASTURE_COLOR, icon: PAW_ICON, title: 'Ловити нікого', text: `Диких ${names.many} поблизу зараз немає. Зачекайте або оберіть інших тварин.` });
      if (pen.foreign) alerts.push({ color: STRAW_COLOR, icon: ITEM_LOOKS[STRAW].icon, title: 'Чужий біом', text: 'Тут вони їдять удвічі більше.', yellow: true });
    }
    return [
      `<h3 class="part-title">Пасовище${several ? ` ${n + 1}` : ''}</h3>`,
      ...alerts.map(alertRow),
      ...pens,
      ...(chips.length ? [`<div class="store-head"><div class="store-goods">${chips.join('')}</div></div>`] : []),
    ];
  }

  /** Which animals a pasture keeps, with a button to pick others, and for those kept for meat how many are left alive. */
  private penRows(hall: Hall, key: number, mine: boolean, room: number): string[] {
    const plan = this.game.herdsOf(hall)?.plans.get(key);
    const n = partOfPen(key);
    if (!plan) return mine ? [`<button type="button" class="button primary build-button" data-act="pen-choose-${n}">Обрати тварин</button>`] : [];
    const look = llamaLook(hall.col, hall.row);
    const s = SPECIES[plan.species];
    const what = s.meat ? `${itemsText(MEAT, s.meat)} з однієї` : `Несе ${s.carry}, ${GAIT[plan.species]}`;
    const rows = [
      `<div class="place-row animal-row">${animalPicture(plan.species, look)}<div class="place-text"><strong>${animalNames(plan.species, look).title}</strong>` +
        `<span title="Росте ${hoursText(s.grow)}, приплід у пари раз на ${hoursText(s.breed)}">${what}</span></div>` +
        `${mine ? `<button type="button" class="button secondary" data-act="pen-choose-${n}">Змінити</button>` : ''}</div>`,
    ];
    if (s.meat)
      rows.push(
        `<div class="place-row window-row"><div class="place-text"><strong>Не забивати</strong><span>Решту дорослих забивають на м'ясо.</span></div>` +
          (mine
            ? `<button type="button" class="button secondary window-step" data-act="pen-minus-${n}"${plan.keep <= PAIR ? ' disabled' : ''} aria-label="Лишати менше">−</button>` +
              `<b class="window-count">${plan.keep}</b>` +
              `<button type="button" class="button secondary window-step" data-act="pen-plus-${n}"${plan.keep >= room ? ' disabled' : ''} aria-label="Лишати більше">+</button>`
            : `<b class="window-count">${plan.keep}</b>`) +
          '</div>',
      );
    return rows;
  }

  /** "Яких тварин тримати?": every kind, those of this land first, with what it gives and how many wild ones are near. */
  private animalChooser(hall: Hall, b: Building, n: number, town: Town | null): string[] {
    const { col, row } = zoneCell(hall, b.anchor);
    const land = landOf(this.lookup.code(col, row));
    const look = llamaLook(hall.col, hall.row);
    const now = this.game.herdsOf(hall)?.plans.get(penKey(b.anchor, n))?.species ?? 0;
    const rows = ['<div class="place-row"><div class="place-text"><strong>Яких тварин тримати?</strong><span>Число: скільки диких є поблизу. У чужому біомі тварина їсть удвічі більше.</span></div></div>'];
    const list = SPECIES.slice(1).map((s) => ({ s, wild: town?.wildLeftOf(s.id) ?? 0 }));
    // What can be had here comes first, then what lives on this land.
    list.sort((x, y) => Number(y.wild > 0) - Number(x.wild > 0) || Number(y.s.land === land) - Number(x.s.land === land) || x.s.id - y.s.id);
    for (const { s, wild } of list) {
      const what = s.meat ? itemsText(MEAT, s.meat) : `Несе ${s.carry}, ${GAIT[s.id]}`;
      rows.push(
        `<button type="button" class="post seed-choice animal-choice${s.id === now ? ' chosen' : ''}" data-act="pen-pick-${s.id}" style="--job:${PASTURE_COLOR}">${animalPicture(s.id, look)}` +
          `<span class="post-name">${animalNames(s.id, look).title}<small>${what}. Росте ${hoursText(s.grow)}. ${s.land === land ? 'Свій біом' : `Чужий біом (${LAND_OF[s.land]})`}</small></span><span></span>` +
          `<span class="post-count" aria-label="Диких поблизу ${wild}">${wild}</span></button>`,
      );
    }
    rows.push('<div class="place-actions"><button type="button" class="button secondary place-action" data-act="pen-back">Назад</button></div>');
    return rows;
  }

  /** Before a pasture with animals takes another kind: its own are let go. */
  private penAsk(hall: Hall, b: Building, n: number, town: Town | null, species: number): string[] {
    const pen = town?.penAt(penKey(b.anchor, n));
    const look = llamaLook(hall.col, hall.row);
    const had = pen ? animalsText(pen.species, headOf(pen), look) : '';
    return this.razeAsk(`Тримати тут іншу тварину: ${animalNames(species, look).one}?`, `Тих, що є (${had}), відпустять на волю, і їх не повернути. Корм і м'ясо лишаться.`, 'Відпустити й змінити').map((row) => row.replace('data-act="raze-yes"', `data-act="pen-yes-${species}"`).replace('data-act="raze-no"', 'data-act="pen-back"'));
  }

  /** How many animals fit on the n-th pasture of a farm. */
  private herdRoom(hall: Hall, b: Building, n: number): number {
    const built = this.pastureCells(hall, b).filter((c) => !c.planned && c.n === n);
    return roomOn(built.length, feedersOn(built));
  }

  /** A button of a pasture's section in a farm's window: which pasture it is of stands after it, or is the one whose animals are being picked. */
  private penAction(hall: Hall, b: Building, act: string): void {
    const shown = this.placeShown;
    const n = Number(/^pen-(?:choose|minus|plus)-(\d)$/.exec(act)?.[1] ?? shown?.herd ?? 0);
    const key = penKey(b.anchor, n);
    const plan = this.game.herdsOf(hall)?.plans.get(key);
    if (!shown || !this.game.holds(hall)) return;
    const save = (next: PenPlan) => {
      this.game.setPen(hall, key, next).then(
        () => this.showPlace(),
        (error) => {
          console.error(error);
          this.toast('Сервер не зберіг зміну: правила бази ще не оновлено.', true);
        },
      );
    };
    const plus = act.startsWith('pen-plus');
    if (plus || act.startsWith('pen-minus')) {
      if (plan) save({ ...plan, keep: Math.max(PAIR, Math.min(this.herdRoom(hall, b, n), plan.keep + (plus ? 1 : -1))) });
      return;
    }
    const pick = Number(/^pen-(?:pick|yes)-(\d)$/.exec(act)?.[1] ?? 0);
    const pen = this.sim.peek(hall.key)?.penAt(key);
    const ask = act.startsWith('pen-pick-') && pick !== plan?.species && !!pen && headOf(pen) > 0;
    // (Kept while they are asked whether to let the old ones go.)
    shown.herd = act.startsWith('pen-choose') || ask ? n : undefined;
    shown.pick = ask ? pick : undefined;
    if (pick && !ask && pick !== plan?.species) save({ species: pick, keep: plan?.keep ?? PAIR });
    this.showPlace();
    // From the top: the list is long.
    if (shown.herd !== undefined) this.placeModal.firstElementChild?.scrollTo(0, 0);
  }

  /**
   * The windows of a building, wall by wall (see windows.ts): how many on
   * each, on every storey, − and + to change them. A home with nothing set
   * shows those its people chose, and can go back to that.
   */
  private windowRows(hall: Hall, b: Building, mine: boolean): string[] {
    const set = this.game.storesOf(hall)?.windows?.get(b.anchor) ?? null;
    const { col, row } = zoneCell(hall, b.anchor);
    const home = b.kind === 'home';
    const plan = windowsOf(set, cellHash(col, row), b.w, b.h, home ? (b.entry ?? 2) : (b.door ?? 2), !home);
    const rows: string[] = [];
    const note = set ? 'Вікна, як ви їх поставили.' : home ? 'Вікна, як захотіли мешканці. Поставте свої, і вони будуть такими.' : 'Вікон немає. Поставте, скільки хочете, на кожній стіні.';
    rows.push(`<div class="place-row"><div class="place-text"><strong>Вікна</strong><span>${note} Число на стіні: вікон на кожному поверсі.</span></div></div>`);
    WALL_NAMES.forEach((name, side) => {
      const most = (side % 2 ? b.h : b.w) >= 2 ? MAX_WINDOWS : 1;
      const n = plan[side];
      rows.push(
        `<div class="place-row window-row"><div class="place-text"><strong>${name}</strong></div>` +
          (mine
            ? `<button type="button" class="button secondary window-step" data-act="win-${side}-minus"${n <= 0 ? ' disabled' : ''} aria-label="Менше вікон: ${name}">−</button>` +
              `<b class="window-count">${n}</b>` +
              `<button type="button" class="button secondary window-step" data-act="win-${side}-plus"${n >= most ? ' disabled' : ''} aria-label="Більше вікон: ${name}">+</button>`
            : `<b class="window-count">${n}</b>`) +
          '</div>',
      );
    });
    const buttons: string[] = [];
    if (mine && set) buttons.push(`<button type="button" class="button secondary place-action" data-act="win-reset">${home ? 'Як захочуть мешканці' : 'Без вікон'}</button>`);
    buttons.push('<button type="button" class="button primary place-action" data-act="win-back">Готово</button>');
    rows.push(`<div class="place-actions store-actions">${buttons.join('')}</div>`);
    return rows;
  }

  /** Where a working building carries what it makes, and a mill or a bakery fetches from: chips, each with × to untie it. */
  private bindChips(hall: Hall, b: Building, mine: boolean): string[] {
    const ids = this.storeIdsOf(hall);
    const numbers = [...storeCells(ids).keys()].sort((x, y) => x - y);
    const name = (id: number) => (numbers.length > 1 ? `Склад ${numbers.indexOf(id) + 1}` : 'Склад');
    const binds = this.game.storesOf(hall)?.binds;
    const layout = layoutOf(this.game.zonesOf(hall));
    const out: [string, string][] = outBindsOf(b.anchor, binds)
      .filter((id) => numbers.includes(id))
      .map((id) => [name(id), `unbind-out-s-${id}`]);
    const downKind = b.kind === 'farm' ? 'mill' : b.kind === 'mill' ? 'bakery' : null;
    if (downKind)
      for (const x of layout.buildings)
        if (!x.planned && x.kind === downKind && inputBindsOf(x.anchor, binds, this.ownsSlotsAt(hall, x.anchor)).some((inp) => inp.kind === 'building' && inp.anchor === b.anchor))
          out.push([x.kind === 'mill' ? 'Млин' : 'Пекарня', `unbind-out-b-${x.anchor}`]);
    const inp: [string, string][] = [];
    if (b.kind === 'mill' || b.kind === 'bakery') {
      for (const bind of inputBindsOf(b.anchor, binds, this.ownsSlotsAt(hall, b.anchor))) {
        if (bind.kind === 'store' && numbers.includes(bind.id)) inp.push([name(bind.id), `unbind-in-s-${bind.id}`]);
        else if (bind.kind === 'building') {
          const src = this.buildingOf(hall, bind.anchor);
          if (src && !src.planned && src.kind === (b.kind === 'mill' ? 'farm' : 'mill')) inp.push([src.kind === 'farm' ? 'Ферма' : 'Млин', `unbind-in-b-${bind.anchor}`]);
        }
      }
    }
    const chip = ([label, act]: [string, string]) =>
      mine && this.game.bindReady
        ? `<button type="button" class="bound-chip" data-act="${act}" title="Відв'язати ${label}">${label} <span aria-hidden="true">×</span></button>`
        : `<span class="bound-chip">${label}</span>`;
    const rows: string[] = [];
    if (out.length) rows.push(`<div class="store-tied"><span>Несуть у:</span>${out.map(chip).join('')}</div>`);
    if (inp.length) rows.push(`<div class="store-tied"><span>Беруть з:</span>${inp.map(chip).join('')}</div>`);
    return rows;
  }

  /** The building whose north-west cell is `anchor` around a hall, if it stands there. */
  private buildingOf(hall: Hall, anchor: number): Building | null {
    if (anchor < 0) return null;
    const layout = layoutOf(this.game.zonesOf(hall));
    const k = layout.at[anchor];
    const b = k >= 0 ? layout.buildings[k] : null;
    return b && b.anchor === anchor ? b : null;
  }

  /**
   * The home, farm or sawmill on a cell of anyone's country (a field counts
   * as its farm's), or a cell of its warehouse ground, with its hall and
   * north-west cell (the warehouse: the cell itself).
   */
  private placeAt(cell: Cell): { hall: Hall; anchor: number; pen?: number } | null {
    const hall = ownerOf(this.game.halls.values(), cell.col, cell.row);
    if (!hall || !this.game.countryOf(hall)) return null;
    const grid = this.game.zonesOf(hall);
    const i = zoneIndex(hall, cell.col, cell.row);
    if (!grid || i < 0) return null;
    if (grid[i] === WAREHOUSE) return { hall, anchor: i };
    const layout = layoutOf(grid);
    let k = layout.at[i];
    if (k < 0 && (isField(grid[i]) || isPasture(grid[i]))) k = farmOf(layout, i, this.game.storesOf(hall)?.fields);
    const b = k >= 0 ? layout.buildings[k] : null;
    return b && b.kind !== 'shop' ? { hall, anchor: b.anchor, ...(isPasture(grid[i]) ? { pen: this.game.herdsOf(hall)?.parts.get(i) ?? 0 } : {}) } : null;
  }

  // Home and farm windows

  /** Opens the window of what stands on a cell; false when it has none, or something else is going on. */
  openAt(cell: Cell): boolean {
    const place = this.choosing || this.cutscene || this.game.status !== 'ready' || this.zoneMode ? null : this.placeAt(cell);
    if (place) this.openPlace(place.hall, place.anchor, false, place.pen);
    return !!place;
  }

  private openPlace(hall: Hall, anchor: number, res = false, pen?: number): void {
    this.turnTo(hall);
    this.setZoneMode(0);
    if (this.placeShown?.anchor !== anchor) this.limitsAsked = '';
    this.placeShown = { key: hall.key, anchor, res, ...(pen === undefined ? {} : { pen }) };
    this.showPlace();
    this.openModal(this.placeModal);
    const { col, row } = zoneCell(hall, anchor);
    this.keepInView(this.placeModal, col, row);
  }

  private closePlace(): void {
    this.placeShown = null;
    this.closeModal(this.placeModal);
  }

  /**
   * Fills the window in for a home (who lives there, who is in), a farm or
   * sawmill (the work, its workers, what it makes), or the warehouses.
   */
  private showPlace(): void {
    const shown = this.placeShown;
    const hall = shown && this.game.halls.get(shown.key);
    const country = hall && this.game.countryOf(hall);
    const grid = hall ? this.game.zonesOf(hall) : null;
    if (shown?.res && hall && country) {
      this.showResource(hall, country, shown.anchor);
      return;
    }
    if (shown && hall && country && grid && grid[shown.anchor] === WAREHOUSE) {
      this.showStore(hall, country, shown.anchor);
      return;
    }
    const b = hall && country ? this.buildingOf(hall, shown.anchor) : null;
    if (!hall || !country || !b || !grid) {
      this.closePlace();
      return;
    }
    const mine = this.game.holds(hall);
    const town = this.townOf(hall);
    const { col, row } = zoneCell(hall, b.anchor);
    const land = this.lookup.code(col, row);
    const made = b.kind === 'home' ? 0 : materialAt(this.game.looksOf(hall), b.anchor);
    // Whose it is, for another player's; what it is built of.
    const sub = (of: string) => [of, mine ? '' : `${country.name} (${country.nick})`].filter(Boolean).join(' · ');
    this.placeSub.textContent = sub(made ? MATERIAL_OF[made] : '');
    if (b.kind === 'home') {
      const homeMaterial = b.wood ? b.wood : materialAt(this.game.looksOf(hall), b.anchor);
      this.placeTitle.textContent = homeName(b, land, homeMaterial);
      this.placeSub.textContent = sub(b.wood ? `з ${WOOD_NAMES[b.wood - 1]} колод` : homeMaterial >= 4 ? MATERIAL_OF[homeMaterial] : '');
      const storeys = storeysOf(this.game.storesOf(hall)?.storeys, b.anchor);
      const perStorey = homeRoom(b);
      const room = perStorey * storeys.built;
      const people = town?.residents(b.anchor) ?? { living: 0, in: 0 };
      const beds = bedCount(b, this.game.storesOf(hall)?.storeys, this.game.storesOf(hall)?.ovens);
      // Once every bed is made it goes without saying.
      const bedRow =
        beds < room
          ? `<div class="place-row"><span class="job-icon" style="--job:#3f9e48" aria-hidden="true">${BUNK_ICON}</span><div class="place-text"><strong>Ліжка: ${beds} з ${room}</strong><span>${mine ? `Будівельники роблять їх самі. На кожне треба ${costText([[MATERIAL_ITEMS[materialAt(this.game.looksOf(hall), b.anchor)] || WOOD, BED_THINGS]])}.` : 'Їх ще роблять.'}</span></div></div>`
          : '';
      const razed = this.razed(hall, b);
      const storeyRows = b.planned || razed || shown.raze ? [] : this.storeyRows(hall, b, storeys, mine, town?.storeyWork(b.anchor) ?? null);
      const buttons = razed || shown.raze || !mine || b.planned ? [] : this.buttonRows([], [...(this.game.windowsReady ? [actButton('windows', 'Вікна')] : []), ...this.razeButton(hall, b)]);
      const windows = razed || shown.raze ? [] : shown.windows ? this.windowRows(hall, b, mine) : buttons;
      this.setPlaceBody(
        'place-body',
        '<div class="hall-pop"><span class="hall-pop-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor">' +
        '<circle cx="12" cy="7.5" r="3.6"/><path d="M5 20.5c0-4.2 3.1-7.2 7-7.2s7 3 7 7.2z"/></svg></span>' +
        `<div class="hall-pop-text"><strong>${people.living}/${room}</strong><span>мешканців</span></div>` +
          `<p class="hall-pop-note">Зараз удома: ${people.in}.</p></div>` +
          bedRow +
          storeyRows.join('') +
          windows.join('') +
          (shown.windows ? '' : this.razeRows(hall, b, mine, town).join('')),
        (body) => {
          for (const button of body.querySelectorAll<HTMLButtonElement>('[data-act]')) {
            button.addEventListener('click', () => this.placeAction(hall, b, button.dataset.act ?? ''));
          }
        },
      );
      return;
    }
    const shop = isWorkshop(b.kind) ? b.kind : null;
    this.placeTitle.textContent = BUILDING_LABELS[b.kind];
    const rows: string[] = [];
    if (b.planned) {
      const progress = town?.view(this.game.now()).progress.get(b.anchor) ?? 0;
      const trees = town ? this.treesOn(town, b) : 0;
      const cost = costOf(b.kind === 'shop' ? 'farm' : b.kind, b.w, b.h, materialAt(this.game.looksOf(hall), b.anchor));
      const stuff = town?.materials(b.anchor) ?? cost.map(([kind, need]) => ({ kind, need, have: 0 }));
      const short = stuff.filter((m) => m.have < m.need);
      const state =
        trees > 0
          ? `Будівельники спершу зрубають дерева: ${trees}`
          : short.length
            ? `Чекає матеріалів: ${costText(short.map((m): [number, number] => [m.kind, m.need - m.have]))}`
            : progress > 0
              ? `Будується: ${Math.floor(progress * 100)}%`
              : 'Чекає на будівельників';
      const after = b.kind === 'district' ? 'Потім поставте в ній керівника, і кордон виросте.' : b.kind === 'barracks' ? 'Потім наберіть у ній військо й поставте койки.' : `Потім ${shop === 'bakery' ? 'поставте піч і робітників' : shop === 'mill' ? 'поставте жорна і робітників' : shop === 'mine' ? 'поставте робітників' : shop === 'smithy' ? 'поставте плавильню і робітників' : 'поставте робітників і позначте, де їм працювати'}.`;
      rows.push(
        `<div class="place-row"><div class="place-text"><strong>${state}</strong><span>${mine ? `Роботи на ${BUILD_CELL * b.w * b.h} с. ${after}` : ''}</span></div></div>`,
        ...this.materialRows(town, stuff),
      );
      if (mine) rows.push('<button type="button" class="button secondary place-action" data-act="cancel">Скасувати будівництво</button>');
    } else if (this.razed(hall, b) || (mine && shown.raze)) {
      rows.push(...this.razeRows(hall, b, mine, town));
    } else if (mine && shown.choose && b.kind === 'farm') {
      rows.push(...this.seedChooser(town));
    } else if (mine && shown.pick) {
      rows.push(...this.penAsk(hall, b, shown.herd ?? 0, town, shown.pick));
    } else if (mine && shown.herd !== undefined) {
      rows.push(...this.animalChooser(hall, b, shown.herd, town));
    } else if (shown.windows) {
      rows.push(...this.windowRows(hall, b, mine));
    } else if (mine && shown.build) {
      rows.push(...this.buildRows(hall, b, town));
    } else if (b.kind === 'barracks') {
      rows.push(...this.barracksRows(hall, b, mine, town));
    } else if (b.kind === 'district') {
      rows.push(...this.officeRows(hall, b, mine, town));
    } else {
      rows.push(...this.workRows(hall, b, town, mine, grid));
    }
    this.setPlaceBody('place-body farm', rows.join(''), (body) => {
      for (const button of body.querySelectorAll<HTMLButtonElement>('[data-act]')) {
        button.addEventListener('click', () => this.placeAction(hall, b, button.dataset.act ?? ''));
      }
      const army = body.querySelector<HTMLInputElement>('input[data-army]');
      army?.addEventListener('input', () => this.armySlide(body, this.wantedAt(hall, b), army));
      army?.addEventListener('change', () => this.armySet(hall, b, army));
      for (const input of body.querySelectorAll<HTMLInputElement>('input[data-plan]')) {
        input.addEventListener('focus', () => input.select());
        input.addEventListener('change', () => this.planTyped(hall, b, input));
        input.addEventListener('keydown', (event) => {
          if (event.key === 'Enter') input.blur();
        });
      }
    });
  }

  /**
   * Puts new content in the place window, unless it is the same as shown
   * (it is refreshed four times a second: rebuilding it would swallow taps
   * that land in between), and wires up its buttons.
   */
  private setPlaceBody(className: string, html: string, bind?: (body: HTMLElement) => void): void {
    if (performance.now() < this.slideUntil) return;
    const body = this.placeBody;
    // Nor while a slider is held, even still.
    if (body.querySelector('input[type="range"]:active')) return;
    // Nor while a number is typed into a plan.
    const typing = document.activeElement;
    if (this.placeShown && typing instanceof HTMLInputElement && (typing.dataset.plan || typing.dataset.num) && body.contains(typing)) return;
    const key = `${this.placeShown?.key}/${this.placeShown?.anchor}|${className}|${html}`;
    if (body.dataset.html === key) return;
    body.dataset.html = key;
    body.className = className;
    body.innerHTML = html;
    bind?.(body);
  }

  /** What a building site takes, a row per kind: how many its builders brought, and whether the country has the rest to bring. */
  private materialRows(town: Town | null, stuff: { kind: number; need: number; have: number }[]): string[] {
    const { kept, loose } = town?.stores() ?? { kept: [], loose: [] };
    return stuff.map(({ kind, need, have }) => {
      const missing = need - have;
      const there = amountOf(kept, kind) + amountOf(loose, kind);
      const how = kind === ANY_STONE ? 'Позначте каміння кнопкою видобутку, і робітники його добудуть.' : 'Позначте дерева кнопкою видобутку, і робітники їх зрубають.';
      const note =
        missing <= 0 ? 'Усе вже тут.' : there >= missing ? `Ще ${missing} принесуть: у країні є ${there}.` : there > 0 ? `У країні лише ${there}. ${how}` : `У країні немає. ${how}`;
      return (
        `<div class="place-row${missing > there ? ' alert' : ''}"><span class="job-icon" style="--job:${ITEM_LOOKS[kind].color}" aria-hidden="true">${ITEM_LOOKS[kind].icon}</span>` +
        `<div class="place-text"><strong>${ITEM_TITLES[kind]}: ${have} з ${need}</strong><span>${note}</span></div></div>`
      );
    });
  }

  /** Trees still standing on a planned building's cells. */
  private treesOn(town: Town, b: Building): number {
    let n = 0;
    for (const i of b.cells) n += town.treesAt(i);
    return n;
  }

  /**
   * A warehouse's window, kept plain (as in Achikaps): how full it is, a
   * picture and a number for each kind it holds, a warning only when nobody
   * carries, and its buttons. «Розподіл» opens the split of its room: a
   * slider per kind of thing sets the room kept for it, the rest takes anything.
   */
  private showStore(hall: Hall, country: Country, anchor: number): void {
    const mine = this.game.holds(hall);
    const town = this.townOf(hall);
    const ids = this.storeIdsOf(hall);
    const id = ids[anchor];
    const numbers = [...storeCells(ids).keys()].sort((a, b) => a - b);
    const cells = this.storeSize(hall, id);
    const use = town?.storeUse(id) ?? { cells, used: [], count: [] };
    const room = use.cells * STORE_STACK;
    const quotas = this.game.storesOf(hall)?.quotas.get(id);
    const split = !!this.placeShown?.split;
    // Once the server keeps cells of several kinds, room is kept a place at a time; before that, in whole cells.
    const mixed = this.game.mixedReady;
    let held = 0;
    let kept = 0;
    for (const kind of KNOWN_ITEMS) {
      held += use.count[kind] ?? 0;
      kept += mixed ? (quotas?.get(kind) ?? 0) : quotaCells(quotas?.get(kind) ?? 0) * STORE_STACK;
    }
    const offers = this.game.tradeOf(hall)?.get(id);
    const name = offers ? 'Склад торгівлі' : 'Склад';
    this.placeTitle.textContent = numbers.length > 1 ? `${name} ${numbers.indexOf(id) + 1}` : name;
    this.placeSub.textContent = mine ? `${held} / ${room}` : `${held} / ${room} · ${country.name} (${country.nick})`;
    const bar = KNOWN_ITEMS.map((kind) => {
      const n = use.count[kind] ?? 0;
      return n && room ? `<span style="width:${((100 * n) / room).toFixed(1)}%;background:${ITEM_LOOKS[kind].color}"></span>` : '';
    }).join('');
    // What it holds, as in Achikaps: a picture, its name and a number for each kind there is, nothing for what is not.
    const goods = KNOWN_ITEMS.filter((kind) => (use.count[kind] ?? 0) > 0)
      .map(
        (kind) =>
          `<span class="store-good" style="--job:${ITEM_LOOKS[kind].color}" title="${ITEM_TITLES[kind]}">` +
          `<span class="job-icon" aria-hidden="true">${ITEM_LOOKS[kind].icon}</span>` +
          `<span class="store-good-name">${ITEM_TITLES[kind]}</span><b>${use.count[kind]}</b></span>`,
      )
      .join('');
    const rows = [
      `<div class="store-head"><span class="store-bar" aria-hidden="true">${bar}</span>` +
        `<div class="store-goods">${goods || '<span class="store-empty">Порожньо</span>'}</div></div>`,
    ];
    if (mine && this.placeShown?.raze) {
      rows.push(...this.razeAsk('Прибрати склад?', `${held ? 'Речі лишаться лежати на землі. ' : ''}Склад це лише позначена земля, тож зникне одразу.`, 'Прибрати'));
      this.setPlaceBody('place-body farm', rows.join(''), (body) => {
        for (const button of body.querySelectorAll<HTMLButtonElement>('[data-act]')) button.addEventListener('click', () => this.storeAction(hall, id, button.dataset.act ?? ''));
      });
      return;
    }
    if (offers) rows.push(...(mine ? this.ownOffers(hall, id, offers, town) : this.foreignOffers(hall, id, offers, town)));
    const tied = offers ? [] : this.tiedBuildingsOf(hall, id);
    if (tied.length) {
      const chips = tied
        .map((t) =>
          mine && this.game.bindReady
            ? `<span class="bound-chip">${t.name}<button type="button" class="bound-chip-x" data-act="unbind-${t.anchor}" title="Відв'язати ${t.name}" aria-label="Відв'язати ${t.name}">×</button></span>`
            : `<span class="bound-chip">${t.name}</span>`,
        )
        .join('');
      rows.push(`<div class="store-tied"><span>Лише з:</span>${chips}</div>`);
    }
    const loose = town?.stores().loose ?? [];
    const lying = KNOWN_ITEMS.some((kind) => (loose[kind] ?? 0) > 0);
    // Only what needs the player: things lie about and nobody carries them.
    if (mine && lying && !(town?.carriers ?? 0)) {
      rows.push(
        `<div class="place-row alert"><span class="job-icon" style="--job:${JOB_COLORS[TRANSPORT]}" aria-hidden="true">${TRUCK_ICON}</span>` +
          '<div class="place-text"><strong>Нікому носити</strong><span>Дайте людям роботу «Транспортування» в ратуші.</span></div></div>',
      );
    }
    if (split && !offers) {
      for (const kind of KNOWN_ITEMS) {
        const q = quotas?.get(kind) ?? 0;
        const look = ITEM_LOOKS[kind];
        rows.push(
          `<div class="quota-line" style="--job:${look.color}" title="${ITEM_TITLES[kind]}"><span class="job-icon" aria-hidden="true">${look.icon}</span>` +
            `<div class="job-track"><div class="job-meter" data-meter="${kind}" style="--fill:${room ? (q / room).toFixed(4) : 0}"></div>` +
            `<input type="range" min="0" max="${room}" step="1" value="${q}" data-kind="${kind}" aria-label="Місце під ${ITEM_TITLES[kind].toLowerCase()}"${mine ? '' : ' disabled'}></div>` +
            `<output class="job-value" data-value="${kind}">${q}</output></div>`,
        );
      }
      const free = Math.max(0, room - kept);
      rows.push(`<div class="quota-free" data-free>Під будь-що: ${free} ${placesWord(free)}</div>`);
    }
    const splitButton = offers ? [] : [`<button type="button" class="button secondary place-action${split ? ' on' : ''}" data-act="split" aria-expanded="${split}">Розподіл</button>`];
    if (mine)
      rows.push(
        ...this.buttonRows(
          [actButton('extend', 'Розширити'), ...splitButton],
          [
            actButton('new', 'Новий склад'),
            // An ordinary warehouse can be given over to trade, and back.
            ...(this.game.tradeReady ? [actButton(offers ? 'trade-off' : 'trade-on', offers ? 'Звичайний склад' : 'Для торгівлі')] : []),
            ...(this.game.bindReady && !offers ? [actButton('bind-building', 'Прив\'язати')] : []),
            actButton('raze', 'Знести', 'secondary raze'),
          ],
        ),
      );
    else rows.push(...this.buttonRows([...(this.canGive(hall) ? [actButton('gift', 'Подарувати')] : []), ...splitButton], []));
    this.setPlaceBody('place-body farm', rows.join(''), (body) => {
      for (const button of body.querySelectorAll<HTMLButtonElement>('[data-act]')) {
        button.addEventListener('click', () => this.storeAction(hall, id, button.dataset.act ?? ''));
      }
      for (const input of body.querySelectorAll<HTMLInputElement>('input[data-kind]')) {
        input.addEventListener('input', () => this.quotaSlide(body, hall, id, input, use.cells));
        input.addEventListener('change', () => this.quotaSet(hall, id, input));
      }
      for (const input of body.querySelectorAll<HTMLInputElement>('input[data-num]')) {
        input.addEventListener('focus', () => input.select());
        input.addEventListener('change', () => this.tradeTyped(input));
        input.addEventListener('keydown', (event) => {
          if (event.key === 'Enter') input.blur();
        });
      }
    });
  }

  /** A new warehouse for trade was marked: its window opens, to say what is exchanged there. */
  private openMarket(hall: Hall, id: number, cell: number): void {
    this.game.setTrade(hall, id, []).then(
      () => {
        this.openPlace(hall, cell);
        if (this.placeShown) this.placeShown.offer = this.newOffer(hall);
        this.showPlace();
      },
      (error) => this.tradeFailed(error),
    );
  }
  private tradeFailed(error: unknown): void {
    console.error(error);
    this.toast('Сервер не зберіг обмін. Спробуйте ще раз.', true);
  }

  /** A new offer to start from: of what the country has most of, for something it has least of. */
  private newOffer(hall: Hall): OfferDraft {
    const { kept } = this.sim.peek(hall.key)?.stores() ?? { kept: [] };
    const goods = [LOG, STONE, WHEAT, FLOUR, BREAD];
    const gk = goods.reduce((best, k) => ((kept[k] ?? 0) > (kept[best] ?? 0) ? k : best));
    return { id: '', gk, gn: 1, wk: gk === STONE ? LOG : STONE, wn: 1, left: 10, pick: null };
  }

  /** So many of a kind, as a picture and a number. */
  private thingChip(kind: number, n: number): string {
    return `<span class="trade-thing" style="--job:${ITEM_LOOKS[kind].color}" title="${itemsText(kind, n)}"><b>${n}</b><span class="job-icon" aria-hidden="true">${ITEM_LOOKS[kind].icon}</span></span>`;
  }

  /** A number with − and +, that can be typed too: `what` names it for tradeAction and tradeTyped. */
  private stepper(what: string, n: number, most: number, label: string): string {
    return (
      `<span class="trade-step"><button type="button" class="button secondary plan-step" data-act="num-${what}-less" aria-label="${label}: менше"${n <= 1 ? ' disabled' : ''}>−</button>` +
      `<input class="plan-max" data-num="${what}" data-most="${most}" type="text" inputmode="numeric" maxlength="3" autocomplete="off" value="${n}" aria-label="${label}" />` +
      `<button type="button" class="button secondary plan-step" data-act="num-${what}-more" aria-label="${label}: більше"${n >= most ? ' disabled' : ''}>+</button></span>`
    );
  }

  /** The player's own trade warehouse: what it offers, and the offer being put together. */
  private ownOffers(hall: Hall, id: number, offers: readonly Offer[], town: Town | null): string[] {
    const draft = this.placeShown?.offer;
    const rows = offers.map((o) => {
      const now = dealsLeft(o, town?.goodsIn(id, o.gk) ?? 0);
      const note = !o.left ? 'Усе продано' : now < o.left ? `Товару зараз на ${now}` : '';
      return (
        `<div class="trade-row${o.left ? '' : ' off'}">${this.thingChip(o.wk, o.wn)}<span class="trade-arrow" aria-label="на">${ARROW_ICON}</span>${this.thingChip(o.gk, o.gn)}` +
        `<b class="trade-left" title="Скільки ще сділок">×${o.left}</b>` +
        `<span class="trade-buttons"><button type="button" class="button secondary" data-act="offer-edit-${o.id}">Змінити</button><button type="button" class="button secondary" data-act="offer-drop-${o.id}" aria-label="Прибрати обмін">✕</button></span>` +
        `${note ? `<small class="trade-note">${note}</small>` : ''}</div>`
      );
    });
    if (draft) {
      const thing = (side: 'g' | 'w', kind: number, n: number, title: string) =>
        `<div class="trade-side"><strong>${title}</strong><button type="button" class="trade-kind" data-act="pick-${side}" aria-expanded="${draft.pick === side}" style="--job:${ITEM_LOOKS[kind].color}"><span class="job-icon" aria-hidden="true">${ITEM_LOOKS[kind].icon}</span><span>${ITEM_TITLES[kind]}</span></button>${this.stepper(side, n, OFFER_MOST, title)}</div>`;
      const grid = draft.pick
        ? `<div class="trade-kinds">${KNOWN_ITEMS.map((k) => `<button type="button" class="trade-pick${k === (draft.pick === 'g' ? draft.gk : draft.wk) ? ' on' : ''}" data-act="kind-${k}" style="--job:${ITEM_LOOKS[k].color}" title="${ITEM_TITLES[k]}" aria-label="${ITEM_TITLES[k]}"><span class="job-icon" aria-hidden="true">${ITEM_LOOKS[k].icon}</span></button>`).join('')}</div>`
        : '';
      rows.push(
        `<div class="trade-form"><div class="trade-sides">${thing('w', draft.wk, draft.wn, 'Беру')}<span class="trade-arrow" aria-hidden="true">${ARROW_ICON}</span>${thing('g', draft.gk, draft.gn, 'Даю')}</div>${grid}` +
          `<div class="trade-times"><strong>Скільки разів</strong>${this.stepper('left', draft.left, DEALS_MOST, 'Скільки разів')}</div>` +
          `<div class="place-actions"><button type="button" class="button primary place-action" data-act="offer-save">${draft.id ? 'Зберегти' : 'Виставити'}</button><button type="button" class="button secondary place-action" data-act="offer-cancel">Скасувати</button></div></div>`,
      );
    } else if (offers.length < MAX_OFFERS) rows.push('<button type="button" class="button secondary place-action" data-act="offer-new">Додати обмін</button>');
    // What is on its way: agreed already, and waiting for the buyers' carriers.
    for (const d of this.game.deals.get(hall.key)?.values() ?? []) {
      if (d.store !== id || !d.a || isGift(d)) continue;
      const by = this.game.halls.get(d.hall);
      rows.push(this.dealRow(d, by ? (this.game.countryOf(by)?.name ?? '') : '', false));
    }
    return rows;
  }

  /** How a deal goes: what is brought and taken, of how much. */
  private dealRow(d: Deal, who: string, mine: boolean): string {
    const text = d.a === null ? 'Домовляємось…' : `Принесено ${d.p} з ${d.a * d.wn}, забрано ${d.t} з ${d.a * d.gn}`;
    const off = mine && d.a !== null && Math.ceil(d.p / d.wn) < Math.min(d.a, d.n);
    return (
      `<div class="trade-row deal">${this.thingChip(d.wk, (d.a ?? d.n) * d.wn)}<span class="trade-arrow" aria-hidden="true">${ARROW_ICON}</span>${this.thingChip(d.gk, (d.a ?? d.n) * d.gn)}` +
      `${off ? `<span class="trade-buttons"><button type="button" class="button secondary" data-act="deal-off-${d.id}">Скасувати</button></span>` : ''}` +
      `<small class="trade-note">${who ? `${who}: ` : ''}${text}${mine && d.crew ? `. Людей: ${d.crew.people}, ${d.crew.beast ? animalNames(d.crew.beast, llamaLook(this.game.myHall?.col ?? 0, this.game.myHall?.row ?? 0)).one : 'пішки'}` : ''}</small></div>`
    );
  }

  /** Another country's trade warehouse: its offers, each to be bought in the window of the market, and the player's deals there. */
  private foreignOffers(hall: Hall, id: number, offers: readonly Offer[], town: Town | null): string[] {
    const me = this.game.myHall;
    const rows: string[] = [];
    if (!offers.length) rows.push('<div class="trade-empty">Тут ще нічого не міняють.</div>');
    const way = me ? this.wayToTrade(me, hall, id) : null;
    for (const o of offers) {
      const most = dealsLeft(o, town?.goodsIn(id, o.gk) ?? 0);
      const can = me && way?.stands.length && most > 0;
      rows.push(
        `<div class="trade-row${most > 0 ? '' : ' off'}">${this.termsOf(o, most)}` +
          `${can ? `<span class="trade-buttons"><button type="button" class="button primary" data-act="buy-${o.id}">Купити</button></span>` : ''}` +
          `${most > 0 ? '' : '<small class="trade-note">Товару зараз немає</small>'}</div>`,
      );
    }
    if (me && offers.length && !way?.stands.length) rows.push(`<div class="trade-empty">${NO_WAY}</div>`);
    for (const d of this.game.deals.get(hall.key)?.values() ?? []) if (d.uid === this.game.user?.uid && d.store === id && !isGift(d) && d.a !== 0 && d.n && !settled(d)) rows.push(this.dealRow(d, '', true));
    return rows;
  }

  /** What is brought for what, and how many times over that can be done now. */
  private termsOf(o: Offer, most: number): string {
    return `${this.thingChip(o.wk, o.wn)}<span class="trade-arrow" aria-label="на">${ARROW_ICON}</span>${this.thingChip(o.gk, o.gn)}<b class="trade-left" title="Скільки сділок можна зробити">×${most}</b>`;
  }

  /**
   * The market: every offer of every other country in a window on the left,
   * opened by the button «Купити»: all of them, or those giving the kind
   * picked; the offer opened (`<hall>/<warehouse>/<its id>`), and how many
   * times it is taken up, by how many carriers, with which animal (0: on foot).
   */
  private readonly buyModal = byId('buy-window');
  private readonly buyOpen = byId<HTMLButtonElement>('buy-open');
  private buying = { kind: 0, open: '', n: 1, people: 1, beast: 0 };

  private openMarketplace(open = ''): void {
    this.setZoneMode(0);
    this.buying = { kind: 0, open, n: 1, people: 1, beast: 0 };
    this.openModal(this.buyModal);
    this.showMarketplace();
    byId('buy-body').querySelector('.buy-offer.open')?.scrollIntoView({ block: 'center' });
  }

  /** What is offered in the world now, the nearest first and what can not be had last: goods as the database has them, for most of those countries are not in view. */
  private offersNow(me: Hall): { key: string; hall: Hall; store: number; offer: Offer; most: number; far: number }[] {
    const { game } = this;
    const out: { key: string; hall: Hall; store: number; offer: Offer; most: number; far: number }[] = [];
    for (const hall of game.halls.values()) {
      const trade = !game.holds(hall) && hall.key !== me.key && game.countryOf(hall) ? game.tradeOf(hall) : undefined;
      if (!trade?.size) continue;
      const items = game.itemsOf(hall);
      const stores = storeCells(this.storeIdsOf(hall));
      for (const [store, offers] of trade) {
        const cells = stores.get(store);
        if (!cells) continue;
        const at = zoneCell(hall, cells[0]);
        const far = Math.round(Math.hypot(wrapDx(at.col - me.col), at.row - me.row));
        for (const offer of offers) {
          const goods = items ? cells.reduce((n, i) => n + amountOn(items, i, offer.gk), 0) : 0;
          out.push({ key: `${hall.key}/${store}/${offer.id}`, hall, store, offer, most: dealsLeft(offer, goods), far });
        }
      }
    }
    const can = ({ most, far }: { most: number; far: number }) => Number(most > 0 && far <= TRADE_WAY);
    return out.sort((a, b) => can(b) - can(a) || a.far - b.far || (a.key < b.key ? -1 : 1));
  }

  /** What the player can choose for an offer: the most of each, with what is chosen brought within that. */
  private buyChoice(me: Hall, o: Offer, most: number): { n: number; people: number; peopleMost: number; beast: number; helpers: (species: number) => number } {
    const { buying } = this;
    const town = this.sim.peek(me.key);
    const helpers = (species: number) => town?.helpers(species) ?? 0;
    if (buying.beast && !helpers(buying.beast)) buying.beast = 0;
    const { beast } = buying;
    const n = Math.max(1, Math.min(most, buying.n));
    const peopleMost = Math.max(1, Math.min(CREW_MOST, town?.carriers ?? 0, beast ? helpers(beast) : CREW_MOST, tripsFor(o, n, carryOf(beast))));
    return { n, people: Math.min(peopleMost, buying.people), peopleMost, beast, helpers };
  }

  private showMarketplace(): void {
    const me = this.game.myHall;
    this.buyOpen.hidden = !me || !this.game.tradeReady;
    if (this.buyModal.hidden) return;
    if (!me || !this.game.tradeReady) {
      this.closeModal(this.buyModal);
      return;
    }
    byId('buy-city').textContent = this.whichCity(me);
    const body = byId('buy-body');
    // Left alone while a number is typed.
    if (document.activeElement instanceof HTMLInputElement && body.contains(document.activeElement)) return;
    const { buying } = this;
    const all = this.offersNow(me);
    const kinds = new Map<number, number>();
    for (const { offer, most } of all) if (most > 0) kinds.set(offer.gk, (kinds.get(offer.gk) ?? 0) + 1);
    const rows = [
      `<div class="trade-kinds">${KNOWN_ITEMS.map((k) => {
        const n = kinds.get(k) ?? 0;
        return `<button type="button" class="trade-pick${k === buying.kind ? ' on' : ''}${n ? '' : ' none'}" data-act="kind-${k}" aria-pressed="${k === buying.kind}" style="--job:${ITEM_LOOKS[k].color}" title="${ITEM_TITLES[k]}" aria-label="${ITEM_TITLES[k]}: ${n}"><span class="job-icon" aria-hidden="true">${ITEM_LOOKS[k].icon}</span>${n ? `<b>${n}</b>` : ''}</button>`;
      }).join('')}</div>`,
    ];
    const list = buying.kind ? all.filter(({ offer }) => offer.gk === buying.kind) : all;
    rows.push(`<strong class="buy-head">${buying.kind ? ITEM_TITLES[buying.kind] : 'Усі пропозиції'}</strong>`);
    if (!list.length) rows.push(`<div class="trade-empty">${buying.kind ? 'Цього зараз ніхто не продає.' : 'Зараз ніхто нічого не продає.'}</div>`);
    for (const { key, hall, store, offer, most, far } of list) {
      const open = key === buying.open;
      const country = this.game.countryOf(hall)!;
      rows.push(
        `<div class="buy-offer${open ? ' open' : ''}${most > 0 ? '' : ' off'}"><button type="button" class="trade-row${most > 0 ? '' : ' off'}" data-act="open-${key}" aria-expanded="${open}">${this.termsOf(offer, most)}` +
          `<small class="trade-note"><u>${country.name} (${country.nick})</u>${most <= 0 ? ' · товару зараз немає' : far > TRADE_WAY ? ' · задалеко' : ''}</small>` +
          `<small class="trade-note">${far} ${cellsWord(far)} від вас · ${this.overWater(me, hall) ? 'треба перетинати воду' : 'воду перетинати не треба'}</small></button>${open ? this.buyForm(me, hall, store, offer, most, far) : ''}</div>`,
      );
    }
    const mine = [...this.game.boughtBy(me)].filter((d) => !isGift(d) && d.a !== 0 && d.n && !settled(d));
    if (mine.length) rows.push('<strong class="buy-head">Ваші покупки</strong>');
    for (const d of mine) {
      const seller = this.game.halls.get(d.seller);
      rows.push(this.dealRow(d, (seller && this.game.countryOf(seller)?.name) ?? '', true));
    }
    fillHtml(body, rows.join(''));
  }

  /** The offer opened in the market: how many times, how many people, with which animal, and what comes of it. */
  private buyForm(me: Hall, hall: Hall, store: number, o: Offer, most: number, far: number): string {
    const show = '<button type="button" class="button secondary place-action" data-act="show">На мапі</button>';
    // Too far even as the crow flies: no need to look for the way.
    const way = far <= TRADE_WAY && this.wayToTrade(me, hall, store).stands.length > 0;
    if (most <= 0 || !way) return `<div class="buy-form">${way ? '' : `<div class="trade-empty">${NO_WAY}</div>`}<div class="place-actions">${show}</div></div>`;
    const { n, people, peopleMost, beast, helpers } = this.buyChoice(me, o, most);
    const look = llamaLook(me.col, me.row);
    const spare = this.sparing(me)(o.wk);
    const short = spare < n * o.wn;
    const line = (title: string, what: string, value: number, top: number) => `<div class="trade-times"><strong>${title}</strong>${this.stepper(what, value, top, title)}</div>`;
    const beasts = [0, ...SPECIES.filter((s) => s.carry).map((s) => s.id)].map((id) => {
      const has = id ? helpers(id) : 0;
      const name = id ? animalNames(id, look).title : 'Пішки';
      return (
        `<button type="button" role="radio" class="buy-beast${id === beast ? ' on' : ''}" data-act="beast-${id}" aria-checked="${id === beast}"${id && !has ? ' disabled' : ''} aria-label="${name}${id ? `: є ${has}` : ''}, несе ${carryOf(id)}">` +
        `${id ? animalPicture(id, look) : WALK_PICTURE}<span>${name}</span><small>несе ${carryOf(id)}${id ? ` · є ${has}` : ''}</small></button>`
      );
    });
    return (
      `<div class="buy-form">${line('Скільки разів', 'n', n, most)}${line('Скільки людей', 'people', people, peopleMost)}` +
      `<div class="buy-beasts" role="radiogroup" aria-label="Тварина">${beasts.join('')}</div>` +
      `<small class="trade-note${short ? ' short' : ''}">Віддасте ${itemsTextAcc(o.wk, n * o.wn)}, отримаєте ${itemsTextAcc(o.gk, n * o.gn)}. У вас ${spare}. Ходок на людину: ${Math.ceil(tripsFor(o, n, carryOf(beast)) / people)}.</small>` +
      `${this.sim.peek(me.key)?.carriers ? '' : '<div class="trade-empty">Купують транспортувальники, а їх у вас немає: дайте людям роботу «Транспортування» в ратуші.</div>'}` +
      `<div class="place-actions"><button type="button" class="button primary place-action" data-act="buy">Купити</button>${show}</div></div>`
    );
  }

  private buyAction(act: string): void {
    const me = this.game.myHall;
    if (!me) return;
    const { buying } = this;
    const [verb] = act.split('-', 1);
    const arg = act.slice(verb.length + 1);
    const found = this.offersNow(me).find(({ key }) => key === buying.open);
    if (verb === 'kind') buying.kind = Number(arg) === buying.kind ? 0 : Number(arg);
    else if (verb === 'open') Object.assign(buying, { open: arg === buying.open ? '' : arg, n: 1, people: 1, beast: 0 });
    else if (verb === 'deal') {
      for (const d of this.game.boughtBy(me)) if (`off-${d.id}` === arg) this.game.callOff(d).then(() => this.showMarketplace(), (error) => this.tradeFailed(error));
    } else if (found) {
      const { hall, store, offer, most } = found;
      const choice = this.buyChoice(me, offer, most);
      if (verb === 'beast') buying.beast = Number(arg);
      else if (verb === 'num') {
        const [what, way] = arg.split('-');
        if (what === 'n' || what === 'people') buying[what] = choice[what] + (way === 'more' ? 1 : -1);
      } else if (verb === 'show') {
        this.closeModal(this.buyModal);
        this.flyToStore(hall, store);
      } else if (verb === 'buy' && most > 0) {
        const { n, people, beast } = choice;
        const short = this.sparing(me)(offer.wk) < offer.wn;
        buying.open = '';
        this.game.buy(hall, store, offer, n, { people, beast }).then(
          () => this.toast(short ? `Домовляємось. Бракує оплати.\nТранспортувальники підуть, щойно у вас буде ${itemsText(offer.wk, offer.wn)}.` : 'Домовляємось.\nТранспортувальники понесуть оплату й заберуть товар.', short, 5000),
          (error) => this.tradeFailed(error),
        );
      }
    }
    this.showMarketplace();
    if (verb !== 'open' || !buying.open) return;
    // All there is to choose in it comes into view, and the map goes to where it is.
    const card = this.buyModal.querySelector<HTMLElement>('.hall-card')!;
    const row = card.querySelector<HTMLElement>('.buy-offer.open');
    row?.scrollIntoView({ block: row.offsetHeight > card.clientHeight ? 'start' : 'nearest' });
    const at = this.offersNow(me).find(({ key }) => key === buying.open);
    if (at) this.flyToStore(at.hall, at.store, card.getBoundingClientRect());
  }

  /** The map goes to a warehouse of another country: to the middle of the screen, or of what a window by the left side or at the bottom leaves of it. */
  private flyToStore(hall: Hall, store: number, cover?: DOMRect): void {
    const cell = storeCells(this.storeIdsOf(hall)).get(store)?.[0];
    const { col, row } = cell === undefined ? hall : zoneCell(hall, cell);
    const zoom = Math.max(this.view.zoom(), HALL_VIEW_ZOOM);
    const beside = !!cover && cover.right < innerWidth * 0.7;
    const above = !!cover && !beside && cover.top > innerHeight * 0.2;
    this.view.flyTo(wrapCol(Math.round(col - (beside ? cover.right / 2 / zoom : 0))), Math.round(row + (above ? (innerHeight - cover.top) / 2 / zoom : 0)), zoom, 900);
  }

  /** The land the player's hall is on, by the coarse map of the whole world, and whether there is water on the way to each country, once looked into. */
  private shore: { key: string; on: (col: number, row: number) => boolean } | null = null;
  private readonly waters = new Map<string, boolean>();
  private watersAt = 0;

  /**
   * Whether one has to cross water to get to another country. The coarse map
   * tells it at once; near enough to walk, a narrow strait is looked for on
   * the map itself, for one country at a time, and again once it was seen
   * from near (its map has loaded then).
   */
  private overWater(me: Hall, hall: Hall): boolean {
    if (this.shore?.key !== me.key) {
      const { coarse } = this.land;
      const at = (n: number) => Math.floor(n / COARSE_STEP);
      const on = landmassOf(COARSE_COLS, COARSE_ROWS, (i) => coarse[i] % CODES === 0, at(me.col), at(me.row));
      this.shore = { key: me.key, on: (col, row) => on(at(col), at(row)) };
      this.waters.clear();
    }
    const rough = !this.shore.on(hall.col, hall.row);
    if (Math.hypot(wrapDx(hall.col - me.col), hall.row - me.row) > TRADE_WAY) return rough;
    const key = `${hall.key}/${this.land.isDetailed(hall.col, hall.row)}`;
    const known = this.waters.get(key);
    if (known !== undefined) return known;
    const now = performance.now();
    if (now - this.watersAt < 200) return rough;
    const land = (col: number, row: number) => (this.lookup.code(col, row) ? 1 : 0);
    const over = !tradeWay([[hall.col, hall.row]], me, land, wrapCol, (a, b) => wrapDx(b - a));
    this.waters.set(key, over);
    this.watersAt = performance.now();
    return over;
  }

  /** A number typed in the market. */
  private buyTyped(input: HTMLInputElement): void {
    const what = input.dataset.num;
    if (what === 'n' || what === 'people') this.buying[what] = Math.max(1, Math.min(Number(input.dataset.most) || 1, Number.parseInt(input.value, 10) || 1));
    input.blur();
    this.showMarketplace();
  }

  /**
   * Sellers answer for their goods themselves; with one away and nobody
   * looking at their country, the buyer's page takes it on until it has.
   */
  private wakeSellers(): void {
    const me = this.game.myHall;
    if (!me || !this.game.tradeReady || document.hidden) return;
    for (const d of this.game.boughtBy(me)) {
      const seller = d.a === null ? this.game.halls.get(d.seller) : undefined;
      if (seller) this.townOf(seller);
    }
  }

  /** The window for giving things to another country: whose hall, the warehouse picked (0: the nearest), what and how many. */
  private readonly giftModal = byId('gift-window');
  private gift: { key: string; store: number; kind: number; n: number } | null = null;

  /** Whether the player can give things to a hall's country. */
  private canGive(hall: Hall): boolean {
    return this.game.tradeReady && !!this.game.myHall && hall.key !== this.game.myHall.key && !!this.game.countryOf(hall);
  }
  private openGift(hall: Hall, store = 0): void {
    this.gift = { key: hall.key, store, kind: 0, n: 1 };
    this.openModal(this.giftModal);
    this.showGift();
  }

  /** The window of relations with another country (see relations.ts): whose, and the move that waits to be confirmed. */
  private readonly relationModal = byId('relation-window');
  private relation: { uid: string; sure: 'war' | 'leave' | null } | null = null;
  private relationBusy = false;
  /** News and offers the player was told of as they came. */
  private readonly relationsTold = new Set<string>();

  /** Armies, battles and the general (see war-ui.ts). */
  private readonly war: WarRoom;

  /** «Відносини» with the country a hall is of, unless it is the player's own (or they have none). */
  private relationActions(hall: Hall): CellAction[] {
    const country = this.game.countryOf(hall);
    if (!this.game.myHall || !country || hall.fell !== undefined) return [];
    if (this.game.holds(hall)) return this.war.actions(hall);
    // Of a satellite, with whoever decides for it.
    return [...this.war.actions(hall), { label: 'Відносини', run: () => this.openRelation(this.game.sideOf(hall)) }];
  }

  private openRelation(uid: string): void {
    this.relation = { uid, sure: null };
    this.openModal(this.relationModal);
    this.showRelation();
  }

  /** What the two countries are to one another, and the buttons to change it. */
  private showRelation(): void {
    if (this.relationModal.hidden) return;
    const { relation: shown, game } = this;
    const country = shown && game.countries.get(shown.uid);
    const hall = country && game.halls.get(country.capital);
    if (!shown || !country || !hall || !game.myHall) {
      this.closeModal(this.relationModal);
      return;
    }
    byId('relation-to').textContent = `${country.name} (${country.nick})`;
    const now = game.now();
    const r = game.relationWith(country.uid);
    const lord = game.lordOf(game.user?.uid ?? '');
    const moves = lord ? [] : movesOf(r, game.user?.uid ?? '');
    const from = warFrom(r);
    // The question was about how things stood before.
    if (shown.sure && !moves.includes(shown.sure)) shown.sure = null;
    const state = r?.state ?? PEACE;
    const look = state === AT_WAR ? WAR_LOOK : state === ALLIED ? ALLY_LOOK : PEACE_LOOK;
    const [name, note] =
      state === ALLIED
        ? ['Союз', 'Ви не крадете одне в одного й не воюєте.']
        : from === null
          ? ['Мир', '']
          : fighting(r, now)
            ? ['Війна', `Триває. Початок: ${whenText(from, now)}`]
            : ['Війна оголошена', `Почнеться ${whenText(from, now)}`];
    const rows = [
      `<div class="relation-state" style="--job:${look.color}"><span class="job-icon" aria-hidden="true">${look.icon}</span><span><strong>${name}</strong>${note ? `<small>${note}</small>` : ''}</span></div>`,
    ];
    if (lord) rows.push(`<p class="army-note">Ваше місто сателіт: про війну й союзи вирішує ${escapeHtml(lord.nick)}.</p>`);
    const buttons = (html: string[]) => rows.push(`<div class="relation-buttons">${html.join('')}</div>`);
    const button = (move: Move | 'gift' | 'no', label: string, style = 'secondary', icon = '') =>
      `<button type="button" class="button ${style} relation-button" data-act="${move}"${this.relationBusy ? ' disabled' : ''}>${icon}<span>${label}</span></button>`;
    if (shown.sure) {
      rows.push(
        `<p class="relation-ask">${
          shown.sure === 'war'
            ? `Точно оголосити війну? Вона почнеться через ${WAR_DELAY / 3600_000}\u00a0годину. Закінчити її можна миром, на який згодні обидва.`
            : 'Точно розірвати союз?'
        }</p>`,
      );
      buttons([button(shown.sure, MOVE_NAMES[shown.sure], 'danger'), button('no', 'Ні')]);
    } else {
      if (r?.offer) {
        const mine = r.offer.by === game.user?.uid;
        const thing = r.offer.what === END_WAR ? 'мир' : 'союз';
        rows.push(`<p class="relation-ask">${mine ? `Ви запропонували ${thing}. Чекаємо відповіді.` : `Вам пропонують ${thing}.`}</p>`);
        buttons(moves.filter((move) => ANSWERS.includes(move)).map((move) => button(move, MOVE_NAMES[move], move === 'accept' ? 'primary' : 'secondary')));
      }
      const icons: Partial<Record<Move, { icon: string }>> = { war: WAR_LOOK, 'offer-peace': PEACE_LOOK, 'offer-ally': ALLY_LOOK, leave: ALLY_LOOK };
      buttons([
        ...moves.filter((move) => !ANSWERS.includes(move)).map((move) => button(move, MOVE_NAMES[move], move === 'war' || move === 'leave' ? 'secondary raze' : 'secondary', icons[move]?.icon)),
        ...(this.canGive(hall) ? [button('gift', 'Подарувати ресурси', 'secondary', TRADE_ICON)] : []),
      ]);
    }
    fillHtml(byId('relation-body'), rows.join(''));
  }

  private relationAction(act: string): void {
    const { relation: shown } = this;
    if (!shown) return;
    const capital = this.game.countries.get(shown.uid)?.capital;
    const hall = capital !== undefined && this.game.halls.get(capital);
    if (act === 'gift') {
      this.closeModal(this.relationModal);
      if (hall) this.openGift(hall);
      return;
    }
    if (act === 'no') shown.sure = null;
    else if ((act === 'war' || act === 'leave') && shown.sure !== act) shown.sure = act;
    else {
      shown.sure = null;
      this.relate(shown.uid, act as Move);
    }
    this.showRelation();
  }

  /** The player's move towards another country, from its window or the log. */
  private relate(uid: string, move: Move): void {
    const { game } = this;
    if (this.relationBusy) return;
    if (!game.relationsReady) {
      this.toast('Поки не можна: сервер гри ще не оновлено.', true);
      return;
    }
    this.relationBusy = true;
    const said: Partial<Record<Move, string>> = {
      war: 'Війну оголошено.',
      'offer-peace': 'Мир запропоновано.\nВідповідь буде в журналі.',
      'offer-ally': 'Союз запропоновано.\nВідповідь буде в журналі.',
    };
    game
      .relate(uid, move)
      .then(
        () => {
          if (said[move]) this.toast(said[move], false, 4000);
        },
        (error) => {
          console.error(error);
          // The other side may have done something at the same moment.
          this.toast('Сервер цього не зберіг. Подивіться, що змінилося, і спробуйте ще раз.', true);
        },
      )
      .finally(() => {
        this.relationBusy = false;
        this.showRelation();
        this.showLog();
      });
  }

  /** What the log tells of the player's relations: the news of the last days, and the offers that wait for an answer. */
  private relationsNow(now: number): {
    news: { country: Country; what: ReturnType<typeof newsOf>[number]['what']; mine: boolean; t: number; from: string }[];
    offers: { country: Country; relation: Relation; what: NonNullable<Relation['offer']>['what']; mine: boolean; t: number }[];
  } {
    const me = this.game.user?.uid;
    const news = [];
    const offers = [];
    if (me && this.game.myHall) {
      for (const [country, r] of this.game.myRelations()) {
        // (Nothing of the countries either had before.)
        const since = Math.max(now - LOG_SHOWN_MS, country.created ?? 0, this.game.me?.created ?? 0);
        for (const { what, by, t } of newsOf(r, since, now)) news.push({ country, what, mine: by === me, t, from: whenText(t + WAR_DELAY, now) });
        if (r.offer) offers.push({ country, relation: r, what: r.offer.what, mine: r.offer.by === me, t: r.offer.t });
      }
    }
    return { news, offers };
  }

  /** Tells the player of what another country just did, once. */
  private tellRelations(): void {
    const now = this.game.now();
    const { news, offers } = this.relationsNow(now);
    const tell = (id: string, t: number, [before, after]: [string, string], name: string, bad: boolean) => {
      if (now - t > 60_000 || this.relationsTold.has(id)) return;
      this.relationsTold.add(id);
      this.toast(`${before}${name}${after}.`, bad, 7000);
    };
    for (const { country, what, mine, t, from } of news)
      if (what === WAR_BEGAN || !mine) tell(`${country.uid}/${what}/${t}`, t, newsText(what, mine, from), country.nick, what !== MADE_PEACE && what !== MADE_ALLIANCE);
    for (const { country, what, mine, t } of offers) if (!mine) tell(`${country.uid}/o${what}/${t}`, t, offerText(what, mine), country.nick, false);
  }

  /** The gifts the log tells of: to the player's country, and from it (`mine`). */
  private giftsNow(now: number): { d: Deal; mine: boolean }[] {
    const me = this.game.myHall;
    if (!me || !this.game.tradeReady) return [];
    const told = (d: Deal) => isGift(d) && !!d.a && now - d.last < GIFT_SHOWN;
    return [
      ...[...(this.game.deals.get(me.key)?.values() ?? [])].filter(told).map((d) => ({ d, mine: false })),
      ...[...this.game.boughtBy(me)].filter(told).map((d) => ({ d, mine: true })),
    ];
  }

  /** The player hears, once, that all of their gift was brought, or that there is nobody to give it to any more. */
  private giftTold(d: Deal, to: Hall | undefined, now: number): void {
    if (!d.a || (to && !settled(d)) || this.dealsTold.has(d.id)) return;
    this.dealsTold.add(d.id);
    if (!to) {
      if (!settled(d)) this.toast('Країна, якій ви дарували, загинула.', true, 5200);
      this.game.callOff(d).catch((error) => console.error(error));
    } else if (now - d.last < 60_000) this.toast(`Подарунок для «${this.game.countryOf(to)?.name ?? ''}» донесли: ${itemsText(d.wk, d.p)}.`, false, 5200);
  }

  /** The warehouse a gift goes to: the one picked, or the one nearest the player's hall, an ordinary one with room if there is any; 1 (by the hall) when there is none. */
  private giftStore(me: Hall, hall: Hall, store: number): number {
    const stores = storeCells(this.storeIdsOf(hall));
    if (stores.has(store)) return store;
    const trade = this.game.tradeOf(hall);
    const town = this.sim.peek(hall.key);
    let best = 1;
    let least = Infinity;
    for (const [id, cells] of stores) {
      const { col, row } = zoneCell(hall, cells[0]);
      const use = town?.storeUse(id);
      const full = !!use && use.count.reduce((sum, n) => sum + (n ?? 0), 0) >= use.cells * STORE_STACK;
      const far = Math.hypot(wrapDx(col - me.col), row - me.row) + (trade?.has(id) ? 2000 : 0) + (full ? 1000 : 0);
      if (far < least) [best, least] = [id, far];
    }
    return best;
  }

  /** What the player has to give of a kind: without what is promised to others already. */
  private sparing(me: Hall): (kind: number) => number {
    const have = this.haveOf();
    const promised = new Map<number, number>();
    for (const d of this.game.boughtBy(me)) promised.set(d.wk, (promised.get(d.wk) ?? 0) + (d.a === null ? d.n * d.wn : owing(d)));
    return (kind) => Math.min(DEALS_MOST, Math.max(0, have(kind) - (promised.get(kind) ?? 0)));
  }

  /** The gift window: what there is to give, a slider for how much, and what is on its way there already. */
  private showGift(): void {
    if (this.giftModal.hidden || performance.now() < this.slideUntil) return;
    const { gift } = this;
    const hall = gift && this.game.halls.get(gift.key);
    const me = this.game.myHall;
    const country = hall && this.game.countryOf(hall);
    if (!gift || !hall || !me || !country || !this.canGive(hall)) {
      this.closeModal(this.giftModal);
      return;
    }
    byId('gift-title').textContent = this.game.holds(hall) ? 'Перевезти речі' : 'Подарувати';
    byId('gift-to').textContent = this.game.holds(hall) ? cityName(hall) : `${country.name} (${country.nick})`;
    const spare = this.sparing(me);
    const kinds = KNOWN_ITEMS.filter((kind) => spare(kind) > 0);
    if (!kinds.includes(gift.kind)) gift.kind = 0;
    const rows: string[] = [];
    if (!this.wayToTrade(me, hall, this.giftStore(me, hall, gift.store)).stands.length) rows.push(`<div class="trade-empty">${NO_WAY}</div>`);
    else if (!kinds.length) rows.push('<div class="trade-empty">Вам поки нічого дарувати.</div>');
    else {
      if (!(this.sim.peek(me.key)?.carriers ?? 0)) rows.push('<div class="trade-empty">Подарунки носять транспортувальники, а їх у вас немає: дайте людям роботу «Транспортування» в ратуші.</div>');
      rows.push(
        `<div class="trade-kinds">${kinds.map((k) => `<button type="button" class="trade-pick${k === gift.kind ? ' on' : ''}" data-act="kind-${k}" aria-pressed="${k === gift.kind}" style="--job:${ITEM_LOOKS[k].color}" title="${ITEM_TITLES[k]}" aria-label="${ITEM_TITLES[k]}: ${spare(k)}"><span class="job-icon" aria-hidden="true">${ITEM_LOOKS[k].icon}</span><b>${spare(k)}</b></button>`).join('')}</div>`,
      );
      if (gift.kind) {
        const most = spare(gift.kind);
        const look = ITEM_LOOKS[gift.kind];
        gift.n = Math.max(1, Math.min(most, gift.n));
        rows.push(
          `<div class="quota-line" style="--job:${look.color}"><span class="job-icon" aria-hidden="true">${look.icon}</span>` +
            `<div class="job-track"><div class="job-meter" style="--fill:${giftFill(gift.n, most)}"></div>` +
            `<input type="range" min="1" max="${most}" step="1" value="${gift.n}" aria-label="Скільки подарувати"${most > 1 ? '' : ' disabled'}></div>` +
            `<output class="job-value">${gift.n}</output></div>`,
        );
      }
      rows.push(`<div class="place-actions"><button type="button" class="button primary place-action" data-act="give"${gift.kind ? '' : ' disabled'}>Подарувати</button></div>`);
    }
    for (const d of this.game.boughtBy(me)) {
      if (!isGift(d) || d.seller !== hall.key || d.a === 0 || !d.n || settled(d)) continue;
      rows.push(
        `<div class="trade-row deal">${this.thingChip(d.wk, d.a ?? d.n)}<span class="trade-buttons"><button type="button" class="button secondary" data-act="off-${d.id}">Скасувати</button></span>` +
          `<small class="trade-note">Принесено ${d.p} з ${d.a ?? d.n}</small></div>`,
      );
    }
    fillHtml(byId('gift-body'), rows.join(''));
  }

  /** The slider of a gift moves: the number follows it, and the window is left alone meanwhile. */
  private giftSlide(input: HTMLInputElement): void {
    if (!this.gift) return;
    this.slideUntil = performance.now() + 1500;
    this.gift.n = Number(input.value);
    byId('gift-body').querySelector('.job-value')!.textContent = input.value;
    byId('gift-body').querySelector<HTMLElement>('.job-meter')!.style.setProperty('--fill', giftFill(this.gift.n, Number(input.max)));
  }

  private giftAction(act: string): void {
    const { gift } = this;
    const hall = gift && this.game.halls.get(gift.key);
    const me = this.game.myHall;
    if (!gift || !hall || !me) return;
    this.slideUntil = 0;
    const failed = (error: unknown) => {
      console.error(error);
      this.toast('Сервер не зберіг подарунок. Спробуйте ще раз.', true);
    };
    if (act.startsWith('kind-')) {
      gift.kind = Number(act.slice(5));
      gift.n = Math.ceil(this.sparing(me)(gift.kind) / 2);
    } else if (act.startsWith('off-')) {
      const deal = this.game.deals.get(gift.key)?.get(act.slice(4));
      if (deal) this.game.callOff(deal).catch(failed);
    } else if (gift.kind) {
      const { kind } = gift;
      const n = Math.min(gift.n, this.sparing(me)(kind));
      gift.kind = 0;
      if (n > 0) this.game.give(hall, this.giftStore(me, hall, gift.store), kind, n).then(() => this.toast(`Даруємо: ${itemsTextAcc(kind, n)}.\nТранспортувальники віднесуть.`, false, 5000), failed);
    }
    this.showGift();
  }

  /** A button of a trade warehouse's window; false when the button is not about trade. */
  private tradeAction(hall: Hall, id: number, act: string): boolean {
    const shown = this.placeShown;
    if (!shown) return false;
    const mine = this.game.holds(hall);
    const offers = this.game.tradeOf(hall)?.get(id) ?? [];
    const save = (list: readonly Offer[] | null) => this.game.setTrade(hall, id, list).then(() => this.showPlace(), (error) => this.tradeFailed(error));
    const [verb, arg = '', way = ''] = act.split('-');
    if (verb === 'num') this.setTradeNumber(arg, this.tradeNumber(arg) + (way === 'more' ? 1 : -1));
    else if (verb === 'buy') {
      this.closePlace();
      this.openMarketplace(`${hall.key}/${id}/${arg}`);
      return true;
    } else if (verb === 'deal') {
      const deal = this.game.deals.get(hall.key)?.get(act.slice(9));
      if (deal) this.game.callOff(deal).then(() => this.showPlace(), (error) => this.tradeFailed(error));
    } else if (!mine) return false;
    else if (verb === 'trade') {
      shown.offer = undefined;
      save(arg === 'on' ? [] : null);
    } else if (act === 'offer-new') shown.offer = this.newOffer(hall);
    else if (act === 'offer-cancel') shown.offer = undefined;
    else if (act === 'offer-save') {
      const draft = shown.offer;
      if (!draft) return true;
      const { pick: _, ...o } = draft;
      const old = offers.find((x) => x.id === o.id);
      // Other terms make it another offer: who agreed to the old ones keeps them.
      const same = old && old.gk === o.gk && old.gn === o.gn && old.wk === o.wk && old.wn === o.wn;
      const next = same ? o : { ...o, id: Math.floor(Math.random() * 36 ** 6).toString(36) };
      shown.offer = undefined;
      save(old ? offers.map((x) => (x.id === o.id ? next : x)) : [...offers, next].slice(0, MAX_OFFERS));
    } else if (verb === 'offer' && arg === 'edit') {
      const o = offers.find((x) => x.id === way);
      if (o) shown.offer = { ...o, left: Math.max(1, o.left), pick: null };
    } else if (verb === 'offer' && arg === 'drop') save(offers.filter((x) => x.id !== way));
    else if (verb === 'pick' && shown.offer) shown.offer.pick = shown.offer.pick === arg ? null : (arg as 'g' | 'w');
    else if (verb === 'kind' && shown.offer?.pick) {
      const o = shown.offer;
      const [here, there] = o.pick === 'g' ? (['gk', 'wk'] as const) : (['wk', 'gk'] as const);
      // The same thing on both sides makes no exchange: they change places.
      if (o[there] === Number(arg)) o[there] = o[here];
      o[here] = Number(arg);
      o.pick = null;
    } else return false;
    this.showPlace();
    return true;
  }

  /** The numbers of the offer being put together in a trade warehouse's window ('g', 'w', 'left'). */
  private tradeNumber(what: string): number {
    const shown = this.placeShown;
    const o = shown?.offer;
    return !o ? 1 : what === 'g' ? o.gn : what === 'w' ? o.wn : o.left;
  }
  private setTradeNumber(what: string, n: number): void {
    const shown = this.placeShown;
    if (!shown) return;
    const o = shown.offer;
    if (!o) return;
    if (what === 'left') o.left = Math.max(1, Math.min(DEALS_MOST, n));
    else o[what === 'g' ? 'gn' : 'wn'] = Math.max(1, Math.min(OFFER_MOST, n));
  }
  private tradeTyped(input: HTMLInputElement): void {
    this.setTradeNumber(input.dataset.num ?? '', Number.parseInt(input.value, 10) || 1);
    input.blur();
    this.showPlace();
  }

  /**
   * A warehouse's slider moves: no further than the room the other kinds
   * leave, and the window shows the room it keeps as it goes (the window is
   * left alone meanwhile, so the slider is not rebuilt under the finger).
   */
  private quotaSlide(body: HTMLElement, hall: Hall, id: number, input: HTMLInputElement, cells: number): void {
    this.slideUntil = performance.now() + 1500;
    const kind = Number(input.dataset.kind);
    const quotas = this.game.storesOf(hall)?.quotas.get(id);
    const mixed = this.game.mixedReady;
    // The others' room, in places (in whole cells while each cell holds one kind: what they keep is theirs, a part cell too).
    let others = 0;
    for (const k of KNOWN_ITEMS) {
      if (k === kind) continue;
      const n = Number(body.querySelector<HTMLInputElement>(`input[data-kind="${k}"]`)?.value ?? quotas?.get(k) ?? 0);
      others += mixed ? n : quotaCells(n) * STORE_STACK;
    }
    const room = cells * STORE_STACK;
    const q = Math.max(0, Math.min(Math.round(Number(input.value)), room - others));
    input.value = String(q);
    const value = body.querySelector<HTMLElement>(`[data-value="${kind}"]`);
    if (value) value.textContent = String(q);
    const meter = body.querySelector<HTMLElement>(`[data-meter="${kind}"]`);
    if (meter) meter.style.setProperty('--fill', String(room ? q / room : 0));
    const note = body.querySelector<HTMLElement>(`[data-note="${kind}"]`);
    if (note) note.textContent = quotaNote(q, mixed);
    const free = body.querySelector<HTMLElement>('[data-free]');
    const left = Math.max(0, room - others - (mixed ? q : quotaCells(q) * STORE_STACK));
    if (free) free.textContent = `Під будь-що: ${left} ${placesWord(left)}`;
  }

  /** A warehouse's slider let go: the room kept for its kind is stored. */
  private quotaSet(hall: Hall, id: number, input: HTMLInputElement): void {
    this.slideUntil = 0;
    if (!this.game.holds(hall)) return;
    const kind = Number(input.dataset.kind);
    const q = Number(input.value);
    if (q === (this.game.storesOf(hall)?.quotas.get(id)?.get(kind) ?? 0)) return;
    if (!this.game.storesReady) {
      this.toast('Розподіл місця поки не зберігається: сервер гри ще не оновлено.', true);
      return;
    }
    this.game.setQuota(hall, id, kind, q, this.storeIdsOf(hall)).catch((error) => {
      console.error(error);
      this.toast('Сервер не зберіг розподіл місця. Спробуйте ще раз.', true);
    });
  }

  /** A button in a warehouse's window: its room opened or closed, room kept for a kind of thing, or the tool to make it bigger or mark a new one. */
  private storeAction(hall: Hall, id: number, act: string): void {
    if (act === 'more') {
      this.toggleMore();
      return;
    }
    if (act === 'split') {
      if (this.placeShown) this.placeShown.split = !this.placeShown.split;
      this.slideUntil = 0;
      this.showPlace();
      return;
    }
    if (act === 'gift') {
      this.closePlace();
      this.openGift(hall, id);
      return;
    }
    if (this.tradeAction(hall, id, act)) return;
    if (!this.game.holds(hall)) return;
    if (act === 'raze' || act === 'raze-no') {
      if (this.placeShown) this.placeShown.raze = act === 'raze';
      this.showPlace();
      return;
    }
    if (act === 'raze-yes') {
      this.razeStore(hall, id);
      return;
    }
    if (act === 'bind-building') {
      const returnAnchor = this.placeShown?.anchor ?? -1;
      this.startBindFromStore(hall, id, returnAnchor);
      return;
    }
    if (act.startsWith('unbind-')) {
      const anchor = Number(act.slice(7));
      if (!Number.isInteger(anchor) || anchor < 0) return;
      const next = outBindsOf(anchor, this.game.storesOf(hall)?.binds).filter((s) => s !== id);
      this.game
        .setOutBinds(hall, anchor, next, this.storeIdsOf(hall))
        .then(() => this.showPlace())
        .catch((error) => {
          console.error(error);
          this.toast('Сервер не зберіг зміну: правила бази ще не оновлено.', true);
        });
      return;
    }
    if (act === 'extend' || act === 'new') {
      const cells = storeCells(this.storeIdsOf(hall)).get(id) ?? [];
      this.closePlace();
      this.storeTarget = act === 'extend' ? id : 0;
      this.setZoneMode(STORE_MODE);
      this.updateBanner();
      if (act === 'extend' && cells.length) {
        const { col, row } = zoneCell(hall, cells[Math.floor(cells.length / 2)]);
        this.view.flyTo(col, row, Math.max(this.view.zoom(), HALL_VIEW_ZOOM), 500);
      }
      this.view.refresh();
      return;
    }
  }



  /** "Засіяти": which seed to sow, each with how much of it there is in all the warehouses. */
  private seedChooser(town: Town | null): string[] {
    const { kept, loose } = town?.stores() ?? { kept: [], loose: [] };
    const rows = ['<div class="place-row"><div class="place-text"><strong>Чим засіяти?</strong><span>Оберіть, що садити. Кількість рахується з усіх складів.</span></div></div>'];
    for (const seed of [
      { kind: SEED, crop: 'Пшениця', icon: ITEM_LOOKS[WHEAT].icon, color: ITEM_LOOKS[WHEAT].color },
      { kind: POTATO, crop: 'Картопля', icon: ITEM_LOOKS[POTATO].icon, color: ITEM_LOOKS[POTATO].color },
    ]) {
      const stored = kept[seed.kind] ?? 0;
      const lying = loose[seed.kind] ?? 0;
      rows.push(
        `<button type="button" class="post seed-choice" data-act="sow-${seed.kind}" style="--job:${seed.color}">` +
          `<span class="job-icon" aria-hidden="true">${seed.icon}</span>` +
          `<span class="post-name">${seed.crop}<small>${stored ? `${itemsText(seed.kind, stored)} у складах` : 'У складах немає'}${lying ? `, ще ${lying} поза ними` : ''}</small></span><span></span>` +
          `<span class="post-count" aria-label="У складах ${stored}">${stored}</span></button>`,
      );
    }
    rows.push('<div class="place-actions"><button type="button" class="button secondary place-action" data-act="sow-back">Назад</button></div>');
    return rows;
  }



  /** Workers wanted in a working building: as set, or one on a farm given its worker the old way. */
  private wantedAt(hall: Hall, b: Building): number {
    if (this.razed(hall, b)) return 0;
    return this.game.staffOf(hall).get(b.anchor) ?? (b.worked ? 1 : 0);
  }

  /**
   * A working building's workers, a round cell each: a worker in each filled
   * one, a waiting one where a worker is wanted but none is free, and "+" in
   * the empty ones. There is always an empty one more, so any number fit. The
   * owner taps "+" to want one more worker, and a taken cell to want one fewer.
   * To the right is a cell of its boss, taken on and dismissed the same way.
   */
  private slotsRow(hall: Hall, b: Building, town: Town | null, mine: boolean): string {
    const led = this.stewardOn(hall);
    const want = led ? 0 : this.wantedAt(hall, b);
    const boss = town?.bossAt(b.anchor) ?? null;
    const hired = boss?.hired ?? 0;
    const working = Math.min(want, Math.max(0, (town?.workersAt(b.anchor) ?? 0) - hired));
    const spare = this.spareWorkers(hall);
    // Lent to the bosses of other buildings for now: some of those with no building, and some of these here.
    const free = Math.max(0, spare - (town?.lentFrom(SPARE) ?? 0));
    const away = town?.lentFrom(b.anchor) ?? 0;
    // The boss is one of them, shown in their own cell: one of the player's workers if there is any, or else of those the boss took on.
    const own = boss?.seated && want > 0 && (working > 0 || !hired) ? 1 : 0;
    const others = boss?.seated && !own ? hired - 1 : hired;
    const cell = (state: string, look: string, act: string, says: string, icon: string) =>
      `<button type="button" class="slot ${state}${look}" style="--job:${JOB_COLORS[WORKERS]}" data-act="${act}" aria-label="${says}"${mine && act ? '' : ' disabled'}>${icon}</button>`;
    let slots = '';
    for (let k = 0; k < want - own; k++) {
      const here = k < working - own;
      slots += cell(here ? 'filled' : 'waiting', '', 'slot-less', `Ячейка ${k + 1}: ${here ? 'працює робітник' : k < working - own + away ? 'робітник поки допомагає іншій будівлі' : 'чекає на робітника'}${mine ? ', натисніть, щоб звільнити' : ''}`, SLOT_PERSON);
    }
    // Those the boss took on, after the player's own: theirs to let go.
    for (let k = 0; k < others; k++) slots += cell('filled', '', led ? 'slot-led' : '', led ? 'Робітник, якого поставив керівник' : 'Робітник, найнятий начальником', SLOT_PERSON);
    for (let k = want - own; k < Math.min(this.game.mostStaff - own, Math.max(SLOTS, want - own + 1)); k++)
      slots += cell('empty', '', led ? 'slot-led' : 'slot-more', `Ячейка ${k + 1}: порожня${mine && !led ? ', натисніть, щоб поставити робітника' : ''}`, SLOT_PLUS);
    const notes: string[] = [];
    if (led) notes.push('Людей сюди ставить керівник міста.');
    else if (want === 0 && !hired) notes.push(mine ? `Вільних робітників: ${free}.` : 'Робітників немає.');
    else if (away && town?.hunger.famine) notes.push(`Їжі обмаль, тож ${away} з ${want} поки ${away === 1 ? 'працює' : 'працюють'} на їжу. Потім ${away === 1 ? 'повернеться' : 'повернуться'}.`);
    else if (away && working + away >= want) notes.push(`Тут зараз немає роботи, тож ${away} з ${want} поки ${away === 1 ? 'допомагає' : 'допомагають'} іншій будівлі.`);
    else if (working < want)
      notes.push(spare >= 0 || !mine ? `Працює ${working} з ${want}. Робітник іде.` : `Працює ${working} з ${want}. Вільних робітників не вистачає: дайте людям роботу «Робітники» в ратуші.`);
    else if (mine) notes.push(`Вільних робітників: ${free}.`);
    if ((want > 0 || hired) && this.nightIn(hall)) notes.push(`Зараз ніч: люди сплять до ${RISE_HOUR}:00.`);
    let corner = '';
    let under = '';
    if (mine && this.game.plansReady) {
      const way = this.game.plansOf(hall)?.plans.get(b.anchor)?.boss;
      const put = !way && !!boss?.appointed;
      const state = put ? 'filled' : !way ? 'empty' : boss?.seated ? 'filled' : 'waiting';
      const says = put ? 'Начальник: найстарший робітник, його поставив керівник' : !way ? 'Начальника немає, натисніть, щоб поставити найстаршого робітника' : `${boss?.seated ? 'Начальник: найстарший робітник, працює і керує' : 'Чекає на начальника'}, натисніть, щоб зняти`;
      corner = `<div class="slots-boss"><strong>Начальник</strong><div class="slots">${cell(state, ' boss', put ? 'slot-led' : way ? 'boss-off' : 'boss-put', says, way || put ? BOSS_ICON : SLOT_PLUS)}</div></div>`;
      const note = this.bossNote(b, town);
      if (note) under = `<span>${note}</span>`;
    }
    return (
      '<div class="place-row slots-row"><div class="place-text"><div class="slots-top"><div><strong>Робітники</strong>' +
      `<div class="slots" role="group" aria-label="Ячейки робітників">${slots}</div></div>${corner}</div>${notes.length ? `<span>${notes.join(' ')}</span>` : ''}${under}</div></div>`
    );
  }

  /** An office of the border (see districts.ts): whether it gives its land, and its one post, the head of the office. */
  private officeRows(hall: Hall, b: Building, mine: boolean, town: Town | null): string[] {
    const state = town?.officeAt(b.anchor) ?? { active: this.game.seatsOf(hall).has(b.anchor), headed: this.game.seatsOf(hall).has(b.anchor), left: null };
    const land = this.seatSquare(hall, b.anchor, state.active)?.cells.length ?? 0;
    const cells = `${land} ${cellsGot(land)}`;
    const led = this.stewardOn(hall);
    const want = led ? 0 : this.wantedAt(hall, b);
    const color = AREA_COLORS.district!;
    const rows: string[] = [];
    if (state.active && state.headed) rows.push(`<div class="place-row"><span class="job-icon" style="--job:${color}" aria-hidden="true">${FLAG_ICON}</span><div class="place-text"><strong>Кордон діє</strong><span>Управа дає місту ${cells}.</span></div></div>`);
    else if (state.active) {
      const left = Math.max(1, Math.ceil((state.left ?? OFFICE_GRACE) / 60));
      rows.push(alertRow({ color, icon: FLAG_ICON, title: `Кордон тримається ще ${left} хв`, text: mine ? `Без керівника місто втратить ${cells}, а будівлі там заснуть.` : 'Керівника немає.', yellow: true }));
    } else if (state.headed) rows.push(alertRow({ color, icon: FLAG_ICON, title: 'Керівник іде в управу', text: `Щойно він зайде, місто отримає ${cells}.`, yellow: true }));
    else rows.push(alertRow({ color, icon: FLAG_ICON, title: 'Немає керівника', text: mine ? `Без нього управа землі не дає. З ним місто отримає ${cells}.` : 'Без нього управа землі не дає.' }));
    const look = state.headed ? 'filled' : want ? 'waiting' : 'empty';
    const act = led ? 'slot-led' : want ? 'slot-less' : 'slot-more';
    const says = `${state.headed ? 'Керівник управи на посаді' : want ? 'Управа чекає на керівника' : 'Керівника управи немає'}${!mine ? '' : led ? '' : want ? ', натисніть, щоб зняти' : ', натисніть, щоб поставити'}`;
    const note = !mine
      ? ''
      : led
        ? 'Людей сюди ставить керівник міста.'
        : want && !state.headed
          ? this.spareWorkers(hall) < 0
            ? 'Вільних робітників не вистачає: дайте людям роботу «Робітники» в ратуші.'
            : 'Робітник іде.'
          : want
            ? ''
            : `Натисніть «+». Вільних робітників: ${Math.max(0, this.spareWorkers(hall))}.`;
    rows.push(
      '<div class="place-row slots-row"><div class="place-text"><strong>Керівник управи</strong>' +
        `<div class="slots" role="group" aria-label="Керівник управи"><button type="button" class="slot ${look} boss" style="--job:${JOB_COLORS[WORKERS]}" data-act="${act}" aria-label="${says}"${mine ? '' : ' disabled'}>${state.headed || want ? BOSS_ICON : SLOT_PLUS}</button></div>` +
        `${note ? `<span>${note}</span>` : ''}</div></div>`,
    );
    if (mine) rows.push(...this.buttonRows([], [...(this.doorMoves(b) ? [actButton('door', 'Вхід')] : []), ...(this.game.windowsReady ? [actButton('windows', 'Вікна')] : []), ...this.razeButton(hall, b)]));
    return rows;
  }

  /** Barracks: a slider for the soldiers, as those of the town hall's jobs, from none to all who have no job; and the commander's cell. */
  private barracksRows(hall: Hall, b: Building, mine: boolean, town: Town | null): string[] {
    const want = this.wantedAt(hall, b);
    // The barracks fill up in their order while there are grown-ups for them.
    let left = allJobCounts(this.peopleOf(hall).adults, this.jobsOf(hall))[ARMY];
    for (const [anchor, n] of this.garrisonsOf(hall)) {
      if (anchor === b.anchor) break;
      left -= n;
    }
    const here = Math.min(want, Math.max(0, left));
    // The commander is one of them, shown in their own cell: one of the player's soldiers if there is any, or else of those they took on.
    const commander = this.sim.peek(hall.key)?.commanderAt(b.anchor) ?? null;
    const hired = commander?.hired ?? 0;
    const seated = !!commander && here + hired > 0;
    const idle = this.idlers(hall);
    const force: Force = { want, here, hired, most: mostSoldiers(want, here, hired, idle, this.game.mostStaff) };
    const cell = (state: string, look: string, act: string, says: string, icon: string) =>
      `<button type="button" class="slot ${state}${look}" style="--job:${JOB_COLORS[ARMY]}" data-act="${act}" aria-label="${says}"${mine && act ? '' : ' disabled'}>${icon}</button>`;
    let corner = '';
    if (mine && this.game.plansReady) {
      const put = this.game.plansOf(hall)?.plans.get(b.anchor)?.boss;
      const says = !put ? 'Командира немає, натисніть, щоб поставити найстаршого солдата' : `${seated ? 'Командир: найстарший солдат' : 'Чекає на командира'}, натисніть, щоб зняти`;
      corner = `<div class="slots-boss"><strong>Командир</strong><div class="slots">${cell(!put ? 'empty' : seated ? 'filled' : 'waiting', ' boss army', put ? 'boss-off' : 'boss-put', says, put ? BOSS_ICON : SLOT_PLUS)}</div></div>`;
    }
    const more = force.most <= want ? (this.stewardOn(hall) ? 'Більше дорослих немає.' : 'Зменшіть комусь роботу в ратуші, щоб набрати більше.') : commander ? 'Командир сам набирає їх: двох, щоб мінялися на варті, по солдату на кожного злодія, а під час війни кожного десятого дорослого.' : 'Один солдат відганяє одного злодія.';
    const note = mine ? `${this.stewardOn(hall) ? 'Керівник відпустить' : 'Безробітних'}: <span data-army="idle">${idle}</span>. ${more}` : '';
    const turns = mine ? this.watchNote(hall) : '';
    const rows = [
      `<div class="place-row slots-row" style="--job:${JOB_COLORS[ARMY]}"><div class="place-text"><div class="slots-top"><div class="army-head"><strong>Військо</strong>` +
        `<output class="job-value" data-army="value">${ledPart(soldiersText(force, want))}</output></div>${corner}</div>` +
        `<div class="job-track army-track"><div class="job-meter" data-army="meter" style="--fill:${force.most ? (want / force.most).toFixed(4) : 0}"></div>` +
        `<input type="range" min="0" max="${force.most}" step="1" value="${want}" data-army="slider" data-here="${here}" data-hired="${hired}" aria-label="Військо" aria-valuetext="${want} з ${force.most}"${mine ? '' : ' disabled'}></div>` +
        `${turns ? `<span>${turns}</span>` : ''}${note ? `<span>${note}</span>` : ''}</div></div>`,
    ];
    const beds = bakingOvens(this.ovensOf(hall, b)).length;
    if (beds || mine) {
      rows.push(
        `<div class="place-row"><span class="job-icon" style="--job:${AREA_COLORS.barracks}" aria-hidden="true">${BUNK_ICON}</span><div class="place-text"><strong>${beds ? `Койки: зайнято ${town?.residents(b.anchor).living ?? 0} з ${beds}` : 'Койок немає'}</strong>` +
          `<span>${beds ? 'Солдати живуть і сплять тут.' : 'Солдати живуть у домівках або в ратуші.'}</span></div></div>`,
      );
    }
    if (mine) rows.push(...this.buttonRows([actButton('build', 'Будувати', 'primary')], [actButton('door', 'Вхід'), ...(this.game.windowsReady ? [actButton('windows', 'Вікна')] : []), ...this.razeButton(hall, b)]));
    return rows;
  }

  /** The soldiers' slider is dragged: the numbers beside it follow; they are kept once it is let go (armySet). */
  private armySlide(body: HTMLElement, want: number, input: HTMLInputElement): void {
    this.slideUntil = performance.now() + 1500;
    const next = Number(input.value);
    const force: Force = { want, here: Number(input.dataset.here), hired: Number(input.dataset.hired), most: Number(input.max) };
    input.setAttribute('aria-valuetext', `${next} з ${force.most}`);
    const part = (name: string) => body.querySelector<HTMLElement>(`[data-army="${name}"]`);
    part('meter')?.style.setProperty('--fill', String(force.most ? next / force.most : 0));
    const value = part('value');
    if (value) fillHtml(value, ledPart(soldiersText(force, next)));
    const idle = part('idle');
    if (idle) idle.textContent = String(Math.max(0, force.most - next - hiredBeside(force, next)));
  }

  private armySet(hall: Hall, b: Building, input: HTMLInputElement): void {
    this.slideUntil = 0;
    const next = Number(input.value);
    if (next === this.wantedAt(hall, b)) return;
    this.game
      .setStaff(hall, b.anchor, next)
      .then(() => this.showPlace())
      .catch((error) => {
        console.error(error);
        this.toast('Сервер не зберіг військо. Спробуйте ще раз.', true);
        this.showPlace();
      });
  }

  /** How many of a country's soldiers are on watch, and how many sleep; one alone has nobody to relieve them. */
  private watchNote(hall: Hall): string {
    const watch = this.sim.peek(hall.key)?.watch;
    const all = watch ? watch.up + watch.asleep : 0;
    // Soldiers are on their way to it, or sent away: what is wanted is said by the slider already.
    const wanted = allJobCounts(this.peopleOf(hall).adults, this.jobsOf(hall))[ARMY] + (this.sim.peek(hall.key)?.bossed[ARMY] ?? 0);
    if (!watch || !all || !wanted || (all === 1 && wanted > 1)) return '';
    if (all === 1) return `Вночі єдиний солдат спить${watch.asleep ? ', варти немає' : ''}. Наберіть другого, щоб мінялися.`;
    return `На варті: ${watch.up}. Сплять: ${watch.asleep}.`;
  }

  /** Soldiers wanted in each barracks of a hall's country (see army.ts). */
  private garrisonsOf(hall: Hall): Map<number, number> {
    const marks = this.game.gatherOf(hall);
    return garrisons(layoutOf(this.game.zonesOf(hall)), this.game.staffOf(hall), marks && ((i) => marks[i] === UNBUILD));
  }

  /** Grown-ups with no job, those the bosses took on left out; with a steward, everyone they have to give out: soldiers come first. */
  private idlers(hall: Hall): number {
    if (this.stewardOn(hall)) return Math.max(0, jobCounts(this.peopleOf(hall).adults, this.jobsOf(hall))[UNEMPLOYED] - (this.sim.peek(hall.key)?.recruited ?? 0));
    return Math.max(0, jobCounts(this.peopleOf(hall).adults, this.jobsOf(hall))[UNEMPLOYED] + (this.sim.peek(hall.key)?.bossed[UNEMPLOYED] ?? 0));
  }

  /** The built working buildings tied to warehouse `id`, with anchor and display name. */
  private tiedBuildingsOf(hall: Hall, id: number): { anchor: number; name: string }[] {
    const binds = this.game.storesOf(hall)?.binds;
    if (!binds?.size) return [];
    const out: { anchor: number; name: string }[] = [];
    for (const b of layoutOf(this.game.zonesOf(hall)).buildings) {
      if (!isWorkplace(b.kind) || b.planned || !outBindsOf(b.anchor, binds).includes(id)) continue;
      const name = BUILDING_LABELS[b.kind];
      out.push({ anchor: b.anchor, name });
    }
    return out;
  }

  /** A country's workers not wanted in any working building (fewer than none when they want more than there are). */
  private spareWorkers(hall: Hall): number {
    let left = jobCounts(this.peopleOf(hall).adults, this.jobsOf(hall))[WORKERS];
    for (const b of layoutOf(this.game.zonesOf(hall)).buildings) {
      if (isWorkplace(b.kind) && !b.planned) left -= this.wantedAt(hall, b);
    }
    return left;
  }

  /**
   * A home's storeys in its window: how many, the one being put on (what was
   * brought for it and how far it is), and a button to have one more put on
   * (or to want it no longer).
   */
  private storeyRows(hall: Hall, b: Building, storeys: Storeys, mine: boolean, work: { brought: number; need: number; progress: number } | null): string[] {
    const stairs = '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M3 20h18v-4h-5v-4h-5V8H6v4H3z"/></svg>';
    const rows: string[] = [];
    let note = '';
    if (storeys.wanted > storeys.built) {
      const next = storeys.built + 1;
      note = work
        ? work.progress > 0
          ? `Будують ${next}-й поверх: ${Math.round(work.progress * 100)}%.`
          : `Будуватимуть ${next}-й поверх: принесли ${work.brought} з ${work.need}.`
        : `Будуватимуть ${next}-й поверх, коли будівельники візьмуться.`;
    }
    // One storey, and nothing to be built on it, goes without saying.
    if (storeys.built > 1 || note) rows.push(
      `<div class="storey-row"><span class="storey-icon">${stairs}</span><strong>${storeys.built}</strong><span>${storeys.built === 1 ? 'поверх' : 'поверхи'}</span>${note ? `<p class="hall-pop-note">${note}</p>` : ''}</div>`,
    );
    if (storeys.built > 1) {
      // Which storey to look into, with the roofs off.
      const pick = this.floorPick;
      const at = this.roofs || !pick || pick.hall !== hall.key || pick.anchor !== b.anchor ? 0 : pick.floor;
      const buttons = Array.from({ length: storeys.built }, (_, k) => storeys.built - k).map(
        (n) => `<button type="button" class="button ${n === at ? '' : 'secondary '}place-action floor-button" data-act="floor-${n}" aria-pressed="${n === at}">${n}</button>`,
      );
      rows.push(`<div class="place-actions store-actions floor-row"><span>Поверх:</span>${buttons.join('')}</div>`);
    }
    if (!mine || !this.game.storeysReady) return rows;
    if (storeys.wanted > storeys.built) {
      rows.push('<div class="place-actions store-actions"><button type="button" class="button secondary place-action" data-act="storey-cancel">Не добудовувати</button></div>');
    } else if (storeys.built < MAX_STOREYS) {
      const cost = costOf('storey', b.w, b.h, materialAt(this.game.looksOf(hall), b.anchor));
      rows.push(
        `<div class="place-actions store-actions"><button type="button" class="button primary place-action" data-act="storey-add">Добудувати поверх</button></div>` +
          `<p class="hall-pop-note">Треба: ${costText(cost)}. Ще ${homeRoom(b)} ${homeRoom(b) === 1 ? 'місце' : 'місця'} для людей.</p>`,
      );
    }
    return rows;
  }

  /** Whether a building is marked to pull down. */
  private razed(hall: Hall, b: Building): boolean {
    const marks = this.game.gatherOf(hall);
    return marks !== null && isDoomed(b, (i) => marks[i] === UNBUILD);
  }

  /** A question before something is pulled down, with its two buttons. */
  private razeAsk(title: string, text: string, yes: string): string[] {
    return [
      `<div class="place-row alert"><div class="place-text"><strong>${title}</strong><span>${text}</span></div></div>`,
      `<div class="place-actions"><button type="button" class="button danger place-action" data-act="raze-yes">${yes}</button>` +
        '<button type="button" class="button secondary place-action" data-act="raze-no">Ні</button></div>',
    ];
  }

  /** «Знести» in the window of one of the player's built buildings. */
  private razeButton(hall: Hall, b: Building): string[] {
    return b.planned || !this.game.unbuildReady || this.razed(hall, b) ? [] : [actButton('raze', 'Знести', 'secondary raze')];
  }

  /**
   * Pulling a built building down, in its window: the question once «Знести»
   * is pressed, or how far its builders are and the button to keep it after
   * all.
   */
  private razeRows(hall: Hall, b: Building, mine: boolean, town: Town | null): string[] {
    if (b.planned) return [];
    const floors = b.kind === 'home' ? storeysOf(this.game.storesOf(hall)?.storeys, b.anchor).built : 1;
    const looks = this.game.looksOf(hall) ?? null;
    const back = new Map<number, number>();
    const add = (kind: number, n = 1) => kind && n && back.set(kind, (back.get(kind) ?? 0) + n);
    for (let floor = floors; floor >= 1; floor--) {
      for (const kind of givesBack(b, looks, floor)) add(kind);
      if (b.kind === 'home') for (const kind of bedThings(b, floor, this.game.storesOf(hall)?.ovens)) add(kind);
    }
    for (const o of this.ovensOf(hall, b)) if (o.state !== 'plan') for (const kind of fittedLeaves(b.kind, o.material)) add(kind);
    // A log for each cell of a farm's pasture too, and for each feeder.
    const pasture = b.kind === 'farm' ? this.pastureCells(hall, b).reduce((n, c) => n + (c.planned ? 0 : PASTURE_LOGS) + (c.feeder ? PASTURE_LOGS : 0), 0) : 0;
    add(LOG, pasture);
    const things = back.size ? ` На землю поруч ляжуть усі матеріали: ${costText([...back])}. Транспортувальники віднесуть їх на склад.` : '';
    if (this.razed(hall, b)) {
      const done = town?.razing(b.anchor) ?? 0;
      const what = floors > 1 ? `Знімають ${floors}-й поверх` : 'Зносять';
      const idle = this.nobodyDoes(hall, BUILDING);
      const state = done > 0 ? `${what}: ${Math.floor(done * 100)}%` : 'Чекає, поки будівельники знесуть';
      const note = idle && mine ? 'Будівельників немає: дайте людям роботу «Будівництво» в ратуші.' : `Поки не знесли, можна передумати.${things}`;
      return [
        `<div class="place-row${idle ? ' alert' : ''}"><div class="place-text"><strong>${state}</strong><span>${mine ? note : 'Будівельники розбирають цю будівлю.'}</span></div></div>`,
        ...(mine ? ['<div class="place-actions"><button type="button" class="button place-action" data-act="raze-stop">Не зносити</button></div>'] : []),
      ];
    }
    if (!mine || !this.game.unbuildReady || !this.placeShown?.raze) return [];
    const who =
      b.kind === 'home'
        ? ' Мешканці перейдуть в інші домівки або в ратушу.'
        : b.kind === 'barracks'
          ? ' Солдати стануть безробітними.'
          : ` Робітники звільняться одразу.${b.kind === 'farm' ? ' Поля лишаться, але без ферми їх ніхто не обробляє.' : ''}`;
    const how = floors > 1 ? `Будівельники розберуть його поверх за поверхом згори: ${UNBUILD_CELL * b.w * b.h} с роботи на кожен.` : `Будівельники розбиратимуть: ${UNBUILD_CELL * b.w * b.h} с роботи.`;
    return this.razeAsk(`Знести ${RAZE_WHAT[b.kind] ?? 'будівлю'}?`, `${how}${things}${who}`, 'Знести');
  }

  /** Stores marks to pull down on `cells` (`on`), or takes them off. */
  private markRaze(hall: Hall, cells: readonly number[], on: boolean, then: () => void): void {
    const marks = (this.game.gatherOf(hall) ?? new Uint8Array(REACH_CELLS)).slice();
    for (const i of cells) {
      if (on) marks[i] = UNBUILD;
      else if (marks[i] === UNBUILD) marks[i] = 0;
    }
    this.game.saveGather(hall, marks).then(
      () => {
        then();
        this.view.refresh();
      },
      (error) => {
        console.error(error);
        this.toast('Сервер не зберіг зміну. Спробуйте ще раз.', true);
      },
    );
  }

  /** The player has one of their buildings pulled down: its builders do it. */
  private raze(hall: Hall, b: Building): void {
    this.spareCity(hall, b.cells);
    this.markRaze(hall, b.cells, true, () => {
      this.closePlace();
      if (!this.nobodyDoes(hall, BUILDING)) this.toast('Будівельники знесуть будівлю. Передумали? Відкрийте її й натисніть «Не зносити».', false, 5000);
      else this.toast('Немає будівельників: додайте їх у ратуші.\nБудівлю позначено. Дайте людям роботу «Будівництво», і вони її знесуть.', true, 5600);
    });
  }

  /** What was marked to pull down stays. */
  private keep(hall: Hall, cells: readonly number[]): void {
    this.markRaze(hall, cells, false, () => {
      if (!this.placeShown) return;
      this.placeShown.raze = false;
      this.showPlace();
    });
  }

  /** A warehouse is only marked ground: it goes at once, and what lay there stays lying. */
  private razeStore(hall: Hall, id: number): void {
    const grid = this.game.zonesOf(hall);
    if (!grid) return;
    const ids = this.storeIdsOf(hall);
    const after = grid.map((kind, i) => (kind === WAREHOUSE && ids[i] === id ? 0 : kind));
    const { ids: left, gone } = this.storeIdsAfter(hall, after);
    this.closePlace();
    this.spareCity(hall, changedCells(grid, after));
    this.game.saveZones(hall, after, left, gone).then(
      () => this.toast('Склад прибрано. Речі, що були на ньому, лежать на землі.', false, 4200),
      (error) => {
        console.error(error);
        this.toast('Сервер не зберіг зміну. Спробуйте ще раз.', true);
      },
    );
  }

  /** Whether a cell is a field with no farm to work it (its farm was pulled down, and none stands near). */
  private strayField(hall: Hall, i: number): boolean {
    const grid = this.game.zonesOf(hall);
    return !!grid && isField(grid[i]) && farmOf(layoutOf(grid), i, this.game.storesOf(hall)?.fields) < 0;
  }

  /** Clears a field with no farm: the cell and every such field joined to it. */
  private clearStray(hall: Hall, from: number): void {
    const after = this.game.zonesOf(hall)?.slice();
    if (!after) return;
    const todo = [from];
    while (todo.length) {
      const i = todo.pop()!;
      if (!isField(after[i]) || !this.strayField(hall, i)) continue;
      after[i] = 0;
      for (const [x, y] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) todo.push(stepFrom(i, x, y));
    }
    this.game.saveZones(hall, after, this.storeIdsOf(hall)).catch((error) => {
      console.error(error);
      this.toast('Сервер не зберіг зміну. Спробуйте ще раз.', true);
    });
  }

  /** A button in the farm or sawmill window. */
  private placeAction(hall: Hall, b: Building, act: string): void {
    if (act === 'boss-put' || act === 'boss-off') {
      if (act === 'boss-put' && b.kind === 'barracks') this.toast('Командиром стає найстарший солдат.\nВін сам набирає безробітних: двох, щоб мінялися на варті, по солдату на кожного злодія, а під час війни кожного десятого дорослого.', false, 6000);
      else if (act === 'boss-put') this.toast(BOSS_PUT, false, 6000);
      this.bossAction(hall, b, act);
      return;
    }
    if (act === 'limits-led' || act === 'limits-own') {
      this.limitsAction(hall, b, act);
      return;
    }
    if (act.startsWith('plan-')) {
      this.planAction(hall, b, act);
      return;
    }
    if (act === 'more') {
      this.toggleMore();
      return;
    }
    if (act === 'fold-more' || act === 'fold-plan') {
      const part = act === 'fold-more' ? 'more' : 'plan';
      this.workFolds[part] = !this.workFolds[part];
      try {
        localStorage.setItem(WORK_FOLDS_KEY, JSON.stringify(this.workFolds));
      } catch {
        // Not remembered, then.
      }
      this.slideUntil = 0;
      this.showPlace();
      return;
    }
    if (act.startsWith('floor-')) {
      // Into that storey: the roofs come off to show it.
      // Into that storey: the roofs come off and the window closes, to show it on the map.
      this.floorPick = { hall: hall.key, anchor: b.anchor, floor: Number(act.slice(6)) || 1 };
      this.closePlace();
      if (this.roofs) this.toggleRoofs();
      else this.view.refresh();
      return;
    }
    if (act === 'storey-add' || act === 'storey-cancel') {
      this.game.wantStorey(hall, b.anchor, act === 'storey-add').then(
        () => this.showPlace(),
        (error) => {
          console.error(error);
          this.toast('Не вдалося змінити поверхи.');
        },
      );
      return;
    }
    if (act === 'raze' || act === 'raze-no') {
      if (this.placeShown) this.placeShown.raze = act === 'raze';
      this.showPlace();
      return;
    }
    if (act === 'raze-yes') {
      this.raze(hall, b);
      return;
    }
    if (act === 'raze-stop') {
      this.keep(hall, b.cells);
      return;
    }
    if (act === 'build' || act === 'build-back') {
      if (this.placeShown) this.placeShown.build = act === 'build';
      this.showPlace();
      return;
    }
    if (act === 'graze-pasture' || act === 'graze-feeder') {
      this.startPasture(hall, b, act === 'graze-pasture' ? PASTURE_MODE : FEEDER_MODE);
      return;
    }
    if (act === 'oven-add') {
      this.startOven(hall, b);
      return;
    }
    if (act.startsWith('oven-')) {
      this.toggleOven(hall, b, Number(act.slice(5)));
      return;
    }
    if (act === 'windows' || act === 'win-back') {
      if (this.placeShown) this.placeShown.windows = act === 'windows';
      this.showPlace();
      return;
    }
    if (act.startsWith('win-')) {
      const set = this.game.storesOf(hall)?.windows?.get(b.anchor) ?? null;
      const { col, row } = zoneCell(hall, b.anchor);
      const home = b.kind === 'home';
      const plan = windowsOf(set, cellHash(col, row), b.w, b.h, home ? (b.entry ?? 2) : (b.door ?? 2), !home);
      let text: string | null = null;
      if (act !== 'win-reset') {
        const [, side, way] = act.split('-');
        const k = Number(side);
        plan[k] = Math.max(0, Math.min(MAX_WINDOWS, plan[k] + (way === 'plus' ? 1 : -1)));
        text = encodeWindows(plan);
      }
      this.game.setWindows(hall, b.anchor, text).then(
        () => this.showPlace(),
        (error) => {
          console.error(error);
          this.toast('Сервер не зберіг вікна: правила бази ще не оновлено.', true);
        },
      );
      return;
    }
    if (act.startsWith('pen-')) {
      this.penAction(hall, b, act);
      return;
    }
    if (act === 'area') {
      this.markArea(hall, b);
      return;
    }
    if (act === 'door') {
      this.moveDoor(hall, b);
      return;
    }
    const grid = this.game.zonesOf(hall);
    if (!grid || !this.game.holds(hall)) return;
    const failed = (error: unknown) => {
      console.error(error);
      this.toast('Сервер не зберіг зміну: правила бази ще не оновлено.', true);
    };
    if (act === 'sow' || act === 'sow-back') {
      // First which seed, then where.
      if (this.placeShown) this.placeShown.choose = act === 'sow';
      this.showPlace();
      if (act === 'sow') this.placeBody.querySelector('[data-act="sow-back"]')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      return;
    }
    if (act === 'fields' || act.startsWith('sow-')) {
      this.closePlace();
      this.sowPotato = act === `sow-${POTATO}`;
      this.setZoneMode(act === 'fields' ? FIELD_MODE : SOW_MODE);
      this.fieldFarm = b.anchor;
      this.updateBanner();
      this.view.flyTo(hall.col + b.dc + b.w / 2 - 0.5, hall.row + b.dr + b.h / 2 - 0.5, Math.max(this.view.zoom(), HALL_VIEW_ZOOM), 500);
    } else if (act === 'bind-out') {
      this.startBindOut(hall, b.anchor, b.anchor);
    } else if (act === 'unbind-out') {
      if (!this.game.bindReady) {
        this.toast('Прив\'язати до складу поки не можна: сервер гри ще не оновлено.', true);
        return;
      }
      const ids = this.storeIdsOf(hall);
      const binds = this.game.storesOf(hall)?.binds;
      const downKind = b.kind === 'farm' ? 'mill' : b.kind === 'mill' ? 'bakery' : null;
      const tasks: Promise<void>[] = [this.game.setOutBinds(hall, b.anchor, [], ids)];
      if (downKind) {
        for (const w of layoutOf(grid).buildings) {
          if (w.planned || w.kind !== downKind) continue;
          const cur = inputBindsOf(w.anchor, binds, this.ownsSlotsAt(hall, w.anchor));
          if (cur.some((x) => x.kind === 'building' && x.anchor === b.anchor)) {
            tasks.push(this.game.setInputBinds(hall, w.anchor, cur.filter((x) => !(x.kind === 'building' && x.anchor === b.anchor)), ids));
          }
        }
      }
      Promise.all(tasks)
        .then(() => this.showPlace())
        .catch(failed);
    } else if (act.startsWith('unbind-out-s-')) {
      const storeId = Number(act.slice(13));
      const next = outBindsOf(b.anchor, this.game.storesOf(hall)?.binds).filter((s) => s !== storeId);
      this.game
        .setOutBinds(hall, b.anchor, next, this.storeIdsOf(hall))
        .then(() => this.showPlace())
        .catch(failed);
    } else if (act.startsWith('unbind-out-b-')) {
      const downAnchor = Number(act.slice(13));
      const next = inputBindsOf(downAnchor, this.game.storesOf(hall)?.binds, this.ownsSlotsAt(hall, downAnchor)).filter((x) => !(x.kind === 'building' && x.anchor === b.anchor));
      this.game
        .setInputBinds(hall, downAnchor, next, this.storeIdsOf(hall))
        .then(() => this.showPlace())
        .catch(failed);
    } else if (act === 'bind-in') {
      this.startBindIn(hall, b.anchor, b.anchor);
    } else if (act === 'unbind-in') {
      if (!this.game.bindReady) {
        this.toast('Прив\'язати сировину поки не можна: сервер гри ще не оновлено.', true);
        return;
      }
      this.game
        .setInputBinds(hall, b.anchor, [], this.storeIdsOf(hall))
        .then(() => this.showPlace())
        .catch(failed);
    } else if (act.startsWith('unbind-in-s-') || act.startsWith('unbind-in-b-')) {
      const isStore = act.startsWith('unbind-in-s-');
      const val = Number(act.slice(12));
      const target: InputBind = isStore ? { kind: 'store', id: val } : { kind: 'building', anchor: val };
      const next = inputBindsOf(b.anchor, this.game.storesOf(hall)?.binds, this.ownsSlotsAt(hall, b.anchor)).filter((x) => !sameInputBind(x, target));
      this.game
        .setInputBinds(hall, b.anchor, next, this.storeIdsOf(hall))
        .then(() => this.showPlace())
        .catch(failed);
    } else if (act === 'cancel') {
      this.closePlace();
      this.game.saveZones(hall, withoutFarm(grid, b.anchor)).catch(failed);
      this.spareCity(hall, b.cells);
    } else if (act === 'slot-led') {
      this.toast('Людей розставляє керівник міста.\nЩоб ставити їх самому, зніміть керівника в ратуші.', false, 5000);
    } else if (act === 'slot-more' || act === 'slot-less') {
      if (!this.game.staffReady) {
        this.toast('Ячейки поки не зберігаються: сервер гри ще не оновлено.', true);
        return;
      }
      const want = this.wantedAt(hall, b);
      const next = Math.max(0, Math.min(this.game.mostStaff, seatsIn(b.kind), want + (act === 'slot-more' ? 1 : -1)));
      if (next === want) return;
      if (act === 'slot-more' && this.spareWorkers(hall) <= 0) {
        this.toast('Немає вільних робітників: додайте їх у ратуші.\nДайте людям роботу «Робітники». Ячейка чекатиме на робітника.', false, 5000);
      }
      this.game
        .setStaff(hall, b.anchor, next)
        .then(() => this.showPlace())
        .catch(failed);
    }
  }

  /**
   * A cell of the player's own country, or past its border where its people
   * walk, with trees, boulders or wild wheat on it (or marked to gather), to
   * open its window; null for any other.
   */
  private resourceAt(cell: Cell): { hall: Hall; index: number } | null {
    const hall = this.game.myHall;
    if (!hall) return null;
    const owner = ownerOf(this.game.halls.values(), cell.col, cell.row);
    if (owner && owner.key !== hall.key) return null;
    const index = reachOf(hall, cell.col, cell.row);
    const town = this.sim.peek(hall.key);
    if (index < 0 || !gatherable(index) || !town) return null;
    const res = town.resourceAt(index);
    return res.trees > 0 || res.planted || res.rocks > 0 || res.wild || res.loot > 0 || ![0, UNBUILD].includes(this.game.gatherOf(hall)?.[index] ?? 0) ? { hall, index } : null;
  }

  /**
   * The window of a cell with trees, boulders or wild wheat: what is there,
   * whether it is marked to gather, the buttons to mark it (or not) and to
   * mark a whole area, and who gathers: workers in no working building's
   * slot. A mark is done once: the trees felled, the boulders mined and the
   * wild wheat gathered, it goes.
   */
  private showResource(hall: Hall, country: Country, i: number): void {
    const mine = this.game.holds(hall);
    const town = this.townOf(hall);
    const res = town?.resourceAt(i) ?? { trees: 0, planted: false, rocks: 0, wild: false, potato: false, ready: false, tufts: 0, loot: 0, reachable: false };
    const tree = town?.plantedAt(i) ?? null;
    const marks = this.game.gatherOf(hall);
    const marked = (marks?.[i] ?? 0) !== 0;
    const out = pastBorder(hall.land, i);
    this.placeTitle.textContent = res.loot > 0 ? 'Речі в руїнах' : res.trees > 0 ? 'Дерева' : tree ? (tree.growth >= 1 ? 'Посаджене дерево' : 'Саджанець') : res.rocks > 0 ? 'Каміння' : res.wild ? (res.potato ? 'Дика картопля' : 'Дика пшениця') : 'Видобуток';
    this.placeSub.textContent = [out ? 'За кордоном' : mine ? '' : `${country.name} (${country.nick})`, marked ? 'Позначено для видобутку' : ''].filter(Boolean).join(' · ');
    const rows: string[] = [];
    if (res.loot > 0) {
      const lying = town?.lootAt(i) ?? [];
      rows.push(
        `<div class="place-row"><span class="job-icon" style="--job:${ITEM_LOOKS[lying[0]?.kind]?.color ?? '#9a6b45'}" aria-hidden="true">${SLOT_PERSON}</span>` +
          `<div class="place-text"><strong>Лежить: ${lying.map(({ kind, n }) => itemsText(kind, n)).join(', ')}</strong>` +
          '<span>Лишилося від вашої країни, що вимерла. Позначте клітинку, і робітник забере речі.</span></div></div>',
      );
    }
    if (res.trees > 0) {
      const [dc, dr] = reachAt(i);
      rows.push(
        `<div class="place-row"><span class="job-icon" style="--job:#5b9e47" aria-hidden="true">${treeIcon(this.treeKindAt(hall.col + dc, hall.row + dr, 0))}</span>` +
          `<div class="place-text"><strong>Тут ${this.treesText(hall.col + dc, hall.row + dr, res.trees)}</strong>` +
          `<span>Одне дерево дає одну колоду. Робітник рубає його ${CHOP_MINUTES}.${this.game.woodsReady ? '' : ' Поки сервер гри не оновлено, усі колоди дубові.'}</span></div></div>`,
      );
    }
    if (tree) {
      const [dc, dr] = reachAt(i);
      const name = treeWord(logOf(tree.wood), 1);
      rows.push(
        `<div class="place-row"><span class="job-icon" style="--job:#5b9e47" aria-hidden="true">${treeIcon(treeOfWood(tree.wood, this.lookup.code(wrapCol(hall.col + dc), hall.row + dr) === 3))}</span>` +
          `<div class="place-text"><strong>${name[0].toUpperCase()}${name.slice(1)}${tree.growth >= 1 ? '' : `, виросте за ${awayText((1 - tree.growth) * GROW_TREE)}`}</strong>` +
          `<span>${tree.growth >= 1 ? '' : 'Позначене дерево зрубають, коли виросте. '}Дає одну колоду, а на його місці росте нове.</span></div></div>`,
      );
    }
    if (res.rocks > 0) {
      const [dc, dr] = reachAt(i);
      const col = wrapCol(hall.col + dc);
      const code = this.lookup.code(col, hall.row + dr);
      const mountain = code >= 4;
      let sand = 0;
      for (let k = 0; k < res.rocks; k++) if (rockIsSand(col, hall.row + dr, code, k)) sand++;
      const what = sand === res.rocks ? ' (пісковик)' : sand > 0 ? ` (пісковикових ${sand}, звичайних ${res.rocks - sand})` : '';
      rows.push(
        `<div class="place-row"><span class="job-icon" style="--job:${ITEM_LOOKS[sand * 2 > res.rocks ? SANDSTONE : STONE].color}" aria-hidden="true">${rockIcon(sand * 2 > res.rocks ? SANDSTONE : STONE)}</span>` +
          `<div class="place-text"><strong>Валунів тут: ${res.rocks}${what}</strong>` +
          `<span>Один валун дає один камінь. Робітник видобуває його ${MINE_MINUTES}.${mountain ? ' У гори люди не заходять: добувають біля краю.' : ''}${this.game.stoneReady ? '' : ' Поки сервер гри не оновлено, каміння не добувають.'}</span></div></div>`,
      );
    }
    if (res.wild && res.potato) {
      rows.push(
        `<div class="place-row"><span class="job-icon" style="--job:${ITEM_LOOKS[POTATO].color}" aria-hidden="true">${WILD_POTATO_ICON}</span>` +
          `<div class="place-text"><strong>Дика картопля: ${res.tufts} ${bushWord(res.tufts)}</strong>` +
          `<span>${res.ready ? '' : 'Спершу зрубають дерево. '}Сиру не їдять: її печуть у пекарні або садять на фермі.</span></div></div>`,
      );
    } else if (res.wild) {
      rows.push(
        `<div class="place-row"><span class="job-icon" style="--job:${ITEM_LOOKS[WHEAT].color}" aria-hidden="true">${WILD_WHEAT_ICON}</span>` +
          `<div class="place-text"><strong>Дика пшениця: ${res.tufts} ${tuftsWord(res.tufts)}</strong>` +
          `<span>${res.ready ? '' : 'Спершу зрубають дерево. '}Кожен кущик дає одну насінину і зникає.</span></div></div>`,
      );
    }
    if (!res.reachable && (res.trees > 0 || res.planted || res.rocks > 0 || res.wild || res.loot > 0)) {
      rows.push(
        `<div class="place-row alert"><span class="job-icon" style="--job:#9a6b45" aria-hidden="true">${SLOT_PERSON}</span>` +
          '<div class="place-text"><strong>Люди сюди не дійдуть</strong><span>Немає шляху: заважають гори, вода чи чужа земля.</span></div></div>',
      );
    }
    const free = town?.freeWorkers() ?? 0;
    const count = gatherCount(marks);
    rows.push(
      `<div class="place-row${!free && count ? ' alert' : ''}"><span class="job-icon" style="--job:${JOB_COLORS[WORKERS]}" aria-hidden="true">${SLOT_PERSON}</span>` +
        `<div class="place-text"><strong>Добувають: ${free} ${free === 1 ? 'робітник' : free >= 2 && free <= 4 ? 'робітники' : 'робітників'}</strong>` +
        `<span>${free ? 'Це робітники, яких не поставили в робочі будівлі.' : 'Дайте людям роботу «Робітники» в ратуші.'}${count ? ` Позначено ${count} ${cellsWord(count)}.` : ''}</span></div></div>`,
    );
    if (mine) {
      const can = this.gatherKind(res) !== 0;
      rows.push(
        '<div class="place-actions">' +
          (marked || can ? `<button type="button" class="button secondary place-action" data-act="${marked ? 'stop' : 'mark'}">${marked ? 'Не добувати' : 'Добувати'}</button>` : '') +
          '<button type="button" class="button secondary place-action" data-act="area">Площа видобутку</button></div>',
      );
    }
    this.setPlaceBody('place-body farm', rows.join(''), (body) => {
      for (const b of body.querySelectorAll<HTMLButtonElement>('[data-act]')) b.addEventListener('click', () => this.resourceAction(hall, i, b.dataset.act ?? ''));
    });
  }

  /** A button in the window of trees or wild wheat: gather from this cell once or not, or mark an area to gather from. */
  private resourceAction(hall: Hall, i: number, act: string): void {
    if (!this.game.holds(hall)) return;
    if (act === 'area') {
      this.closePlace();
      this.setZoneMode(GATHER_MODE);
      this.updateBanner();
      this.view.refresh();
      return;
    }
    if (act !== 'mark' && act !== 'stop' && act !== 'saplings') return;
    if (!this.game.gatherReady) {
      this.toast('Видобуток поки не зберігається: сервер гри ще не оновлено.', true);
      return;
    }
    const town = this.sim.peek(hall.key);
    const res = town?.resourceAt(i);
    const kind = act === 'mark' ? this.gatherKind(res) : act === 'saplings' && this.game.saplingsReady && (town?.saplingsAt(i) ?? 0) > 0 ? SAPLINGS_MARK : 0;
    if (act === 'saplings' && !kind) return;
    if (act === 'mark' && !kind) {
      if (res && res.rocks > 0 && !this.game.stoneReady) this.toast('Видобуток каміння поки не зберігається: сервер гри ще не оновлено.', true);
      return;
    }
    const grid = (this.game.gatherOf(hall) ?? new Uint8Array(REACH_CELLS)).slice();
    grid[i] = kind;
    if (act === 'stop') this.spareCity(hall, [i]);
    this.game.saveGather(hall, grid).then(
      () => {
        this.showPlace();
        if (act === 'stop') return;
        // A planted tree still growing: felled later.
        const tree = kind === LOG ? town?.plantedAt(i) : null;
        if (tree && tree.growth < 1) this.toast(`Зрубають, коли виросте: ще ${awayText((1 - tree.growth) * GROW_TREE)}.`);
        this.needGatherers(hall);
      },
      (error) => {
        console.error(error);
        this.toast('Сервер не зберіг видобуток. Спробуйте ще раз.', true);
      },
    );
  }

  /** Countries to mark on the overlay. */
  /** Those risen and the circles over the town halls they hold, for the overlay. */
  riot(): Riot {
    const now = this.game.now();
    return {
      rebels: this.war.rebels.map(({ x, y, color, inner }) => ({ x, y, color: rgbCss(color), inner: rgbCss(inner) })),
      circles: this.war.protests().map(({ hall, share, due }) => {
        const left = Math.max(0, Math.ceil((due - now) / 1000));
        return { col: hall.col, row: hall.row, share, color: this.game.countryOf(hall)?.color ?? '#d62f32', time: `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` };
      }),
    };
  }

  markers(): Marker[] {
    return this.markerList;
  }

  /** The country a cell (land or water) belongs to, if any. */
  ownerAt(cell: Cell): Owner | null {
    const halls = this.game.halls;
    const onHall = hallAt(halls.values(), cell.col, cell.row);
    const hall = onHall ?? ownerOf(halls.values(), cell.col, cell.row);
    const country = hall && this.game.countryOf(hall);
    if (!country) return null;
    return { name: country.name, nick: country.nick, color: country.color, inner: country.inner ?? country.color, onHall: onHall !== null, mine: this.game.holds(hall) };
  }

  /**
   * What is on a cell and whose it is: the town hall, a building, a zone,
   * road, a field, a warehouse, trees, wild wheat and things lying there, and
   * the country it belongs to. Past every border it is nobody's, road too
   * (whoever laid it).
   */
  cellInfo(cell: Cell): CellInfo {
    const { col, row } = cell;
    const owner = this.ownerAt(cell);
    if (owner?.onHall) return { what: 'Ратуша', detail: null, owner };
    const notes: string[] = [];
    let what: string | null = null;
    let trees = 0;
    let rocks = 0;
    let wild = false;
    const mine = this.game.myHall;
    const hall = owner ? ownerOf(this.game.halls.values(), col, row) : null;
    if (hall) {
      // In a country: what it built or marked there, and what grows and lies there as its people have it.
      const grid = this.game.zonesOf(hall);
      const i = zoneIndex(hall, col, row);
      const z = grid && i >= 0 ? grid[i] : 0;
      const town = this.sim.peek(hall.key);
      if (z === WAREHOUSE) what = 'Склад';
      else if (isPasture(z)) what = z === PASTURE_PLAN ? 'Майбутнє пасовище' : z === PASTURE ? 'Пасовище' : z === FEEDER_PLAN ? 'Майбутня годівниця' : 'Годівниця';
      else if (isField(z)) what = z === FIELD_SOWN ? (this.cropsAt(hall)?.potato[i] ? 'Поле з картоплею' : 'Поле з пшеницею') : z === FIELD_TO_SOW ? (this.cropsAt(hall)?.next[i] ? 'Поле, засадити картоплею' : 'Поле, засіяти') : z === FIELD_TILLED ? 'Оброблене поле' : 'Поле';
      else if (isRoad(z)) what = z === ROAD ? 'Дорога' : 'Креслення дороги';
      else if (grid && i >= 0) {
        const layout = layoutOf(grid);
        const k = layout.at[i];
        const b = k >= 0 ? layout.buildings[k] : null;
        if (b?.kind === 'home') what = homeName(b, this.lookup.code(col, row));
        else if (b?.kind === 'shop') what = 'Крамниця';
        else if (b) what = `${BUILDING_LABELS[b.kind]}${b.planned ? ', будується' : ''}`;
        else if (z === RESIDENTIAL) what = town?.siteAt(i)?.kind === 'home' ? 'Дім, будується' : 'Житлова зона';
        else if (z === COMMERCIAL) what = 'Комерційна зона';
        // A building going up there: what it takes and how much of it the builders brought.
        const site = town?.siteAt(i);
        const stuff = site ? town!.materials(site.anchor) : null;
        if (stuff) notes.push(`на будову: ${stuff.map((m) => `${ITEM_TITLES[m.kind].toLowerCase()} ${m.have} з ${m.need}`).join(', ')}`);
      }
      if (town && i >= 0) {
        const res = town.resourceAt(i);
        trees = res.trees;
        rocks = res.rocks;
        wild = res.wild;
        const things = town.thingsAt(i);
        if (things.length) notes.push(`лежить ${things.map(({ kind, n }) => itemsText(kind, n)).join(', ')}`);
        // A tree the foresters planted: how far along it is.
        const tree = town.plantedAt(i);
        if (tree) {
          const name = treeWord(logOf(tree.wood), 1);
          if (!what) what = tree.growth >= 1 ? 'Посаджене дерево' : 'Саджанець';
          const left = awayText((1 - tree.growth) * GROW_TREE);
          notes.push(tree.growth >= 1 ? `${name}, виросло: можна зрубати` : `${name}, виросте за ${left}`);
        }
        const saplings = trees > 0 ? town.saplingsAt(i) : 0;
        if (saplings > 0) notes.push(`можна зібрати ${itemsText(OAK_SAPLING, saplings).replace(/ дуба$/, '')}`);
      }
    } else if (this.land.isDetailed(col, row)) {
      // Past every border: nobody's. Road laid there is too, whoever laid it.
      const byte = this.land.byte(col, row);
      const grown = byte % CODES ? treeCount(wrapCol(col), row, byte) : 0;
      trees = grown;
      const growsWild = wildWheat(wrapCol(col), row, byte, grown);
      const seeds = growsWild ? wildSeeds(wrapCol(col), row, grown) : 0;
      let tufts = seeds;
      const lying = rockCount(wrapCol(col), row, byte, grown);
      rocks = lying;
      // A town in ruins: what is left of what its people built, how long ago they died out, and the trees and boulders as they left them.
      const ruined = this.ruinAt(col, row);
      if (ruined) {
        const { ruin, index: i } = ruined;
        const since = Math.max(0, (this.game.now() - (ruin.fell ?? 0)) / 1000);
        const stage = decayOf(since);
        const grid = this.game.zonesOf(ruin);
        const z = grid ? grid[i] : 0;
        const b = grid ? layoutOf(grid).buildings[layoutOf(grid).at[i]] : undefined;
        const fallen = stage >= 3 ? 1 : 0;
        if (hallAt([ruin], col, row)) what = RUIN_NAMES.hall[fallen];
        else if (b && !b.planned) what = RUIN_NAMES[b.kind][fallen];
        else if (z === WAREHOUSE && stage <= 3) what = 'Покинутий склад';
        else if (isField(z) && stage <= 2) what = 'Покинуте поле';
        else if (z === ROAD) what = 'Стара дорога';
        if (what && ruin.city) notes.push(`місто «${ruin.city}»`);
        if (what) notes.push(`${ruin.name ? `«${ruin.name}» вимерла` : 'Країна вимерла'} ${agoText(since)}: ${DECAY_NAMES[stage]}`);
        const dc = wrapDx(col - ruin.col);
        const dr = row - ruin.row;
        if (i >= 0 && i < CORE_CELLS) {
          const felled = this.game.felledOf(ruin)?.[i] ?? 0;
          const zoned = z !== 0 || (Math.abs(dc) <= 1 && Math.abs(dr) <= 1);
          trees = standing(grown, dc, dr, keepsTrees(treeMask(grid), i), felled);
          tufts = zoned ? 0 : wildLeft(seeds, grown, felled);
          rocks = rocksLeft(lying, dc, dr, zoned && !openGround(z), this.game.minedOf(ruin)?.[i] ?? 0);
        }
      }
      for (const other of this.game.halls.values()) {
        const v = wayAtCell(this.game.waysOf(other), col, row);
        const felled = this.game.felledOf(other);
        const mined = this.game.minedOf(other);
        const g = felled || mined ? reachOf(other, col, row) : -1;
        if (g >= 0 && pastBorder(other.land, g)) {
          if (felled) {
            trees = Math.min(trees, Math.max(0, grown - felled[g]));
            tufts = Math.min(tufts, wildLeft(seeds, grown, felled[g]));
          }
          if (mined) rocks = Math.min(rocks, Math.max(0, lying - mined[g]));
        }
        if (!v) continue;
        const load = wayLoad(v, trees, rocks);
        trees = Math.min(trees, load.trees);
        rocks = load.rocks;
        const country = this.game.countryOf(other);
        what = isWayRoad(v) ? 'Дорога' : 'Креслення дороги';
        if (country) notes.push(`${isWayRoad(v) ? 'проклала' : 'креслення'} ${country.name}`);
        if (v === WAY_DOOMED) notes.push('позначено: знести');
      }
      wild = !what && tufts > 0;
    }
    // What a country that died out left lying there (see salvage.ts).
    for (const ruin of this.game.ruins.values()) {
      const i = zoneIndex(ruin, col, row);
      const items = i >= 0 ? this.ruinItemsOf(ruin) : null;
      if (!items || !items[i * STACK]) continue;
      const left = kindsOn(items, i);
      notes.push(`${ruin.home === this.game.user?.uid ? 'з ваших руїн' : `з руїн${ruin.name ? ` «${ruin.name}»` : ''}`} лежить ${left.map(({ kind, n }) => itemsText(kind, n)).join(', ')}`);
      if (!what) what = 'Покинуті речі';
    }
    if (rocks > 0) {
      // On a mountain the panel says so (its land); elsewhere the boulders are what is there.
      if (!what && trees <= 0 && this.lookup.code(col, row) < 4) what = 'Каміння';
      notes.unshift(`${rocks} ${rocksWord(rocks)}`);
    }
    if (trees > 0) {
      if (!what) what = 'Ліс';
      notes.unshift(this.treesText(col, row, trees));
    } else if (wild) {
      const potato = wildPotato(wrapCol(col), row);
      if (!what) what = potato ? 'Дика картопля' : 'Дика пшениця';
      else notes.push(potato ? 'дика картопля' : 'дика пшениця');
    }
    if (mine && (!hall || hall.key === mine.key)) {
      const g = reachOf(mine, col, row);
      const mark = g >= 0 ? (this.game.gatherOf(mine)?.[g] ?? 0) : 0;
      if (mark) notes.push(mark === UNBUILD ? 'позначено: знести' : mark === SAPLINGS_MARK ? 'позначено: збирати саджанці' : 'позначено для видобутку');
    }
    const detail = notes.join(', ');
    return { what, detail: detail ? detail[0].toUpperCase() + detail.slice(1) : null, owner };
  }

  /** "2 ялини, 1 дуб": the trees standing on a cell of the map (the first `n` it grows), by kind. */

  private treesText(col: number, row: number, n: number): string {
    const counts = new Map<number, number>();
    for (let k = 0; k < n; k++) {
      const wood = woodOfTree(this.treeKindAt(col, row, k));
      counts.set(wood, (counts.get(wood) ?? 0) + 1);
    }
    return [...counts].map(([wood, m]) => `${m} ${treeWord(wood, m)}`).join(', ');
  }

  /** Of what kind the `k`-th tree of a cell of the map is. */
  private treeKindAt(col: number, row: number, k: number): TreeKind {
    const c = wrapCol(col);
    return treeKindOf(c, row, this.land.isDetailed(c, row) ? this.land.byte(c, row) : this.lookup.code(c, row), k);
  }

  /** Keeps the banner in step with the zoom; call when the camera moves. */
  cameraMoved(): void {
    this.updateBanner();
  }

  private problemAt(cell: Cell): string | null {
    return placementProblem(cell.col, cell.row, this.game.halls.values(), this.lookup);
  }

  /** Brings everything in line with the game state after any change. */
  private sync(): void {
    this.showLog();
    const { game } = this;
    const uid = game.user?.uid ?? null;
    if (uid !== this.uid) {
      this.uid = uid;
      this.welcomed = false;
      this.closeModal(this.buildModal);
      this.closeModal(this.wipeModal);
      this.closeModal(this.moodModal);
      this.closeModal(this.townsModal);
      this.closeModal(this.logModal);
      this.closeModal(this.chainsModal);
      this.closeModal(this.giftModal);
      this.closeModal(this.buyModal);
      this.closeGuide();
      this.closeHall();
    }
    // Whoever has no country yet reads it too.
    this.guideOpen.hidden = uid === null;

    const mine = game.myHall;
    this.halls = [];
    this.markerList = [];
    // The towns of countries just fallen are kept a while: their last people lie where they fell.
    const now = game.now();
    const kept = new Set(game.halls.keys());
    for (const ruin of game.ruins.values()) if (now < (ruin.fell ?? 0) + LIE * 1000 + 60_000) kept.add(ruin.key);
    this.sim.keep(kept);
    this.ruinList = this.fallenTowns();
    this.ruinLook = this.ruinLookNow();
    for (const hall of game.halls.values()) {
      const country = game.countryOf(hall);
      const outer = country?.color ?? '';
      const inner = country?.inner ?? outer;
      const lord = hall.lord ? game.countries.get(hall.lord) : undefined;
      this.halls.push({
        key: hall.key,
        mine: game.holds(hall),
        col: hall.col,
        row: hall.row,
        color: hexToRgb(outer),
        inner: hexToRgb(inner),
        ...(lord ? { lord: { color: hexToRgb(lord.color), inner: hexToRgb(lord.inner ?? lord.color) } } : {}),
        zones: game.zonesOf(hall),
        looks: game.looksOf(hall) ?? null,
        land: hall.land ?? null,
        felled: game.felledOf(hall),
        mined: game.minedOf(hall),
        grove: game.groveOf(hall) ?? null,
        cut: game.dugOf(hall) ?? null,
        stores: this.storeIdsOf(hall),
        windows: game.storesOf(hall)?.windows ?? null,
        storeys: game.storesOf(hall)?.storeys ?? null,
        ovens: game.storesOf(hall)?.ovens ?? null,
        ties: game.storesOf(hall)?.fields ?? null,
        parts: game.herdsOf(hall)?.parts ?? null,
        doors: game.storesOf(hall)?.doors ?? null,
        gather: game.holds(hall) ? game.gatherOf(hall) : null,
        ways: game.waysOf(hall),
        reach: wayReach(hall, game.waysOf(hall)),
      });
      if (country) {
        this.markerList.push({ col: hall.col, row: hall.row, name: country.name, city: hall.city, color: outer, inner, mine: game.holds(hall) });
      }
    }

    // A country whose people all died is no country to run any more.
    document.body.classList.toggle('has-country', mine !== null);
    this.popButton.hidden = mine === null;
    this.housedButton.hidden = mine === null;
    this.happyButton.hidden = mine === null;
    this.clockButton.hidden = mine === null;
    this.foodButton.hidden = mine === null || !this.hungerOn(mine);
    this.showPopulation();
    this.showTowns();
    this.dock.hidden = mine === null;
    this.showChains();
    this.showMarketplace();
    if (mine === null) {
      this.closeModal(this.buildModal);
      this.closeModal(this.moodModal);
      this.closeModal(this.townsModal);
      this.closeModal(this.logModal);
      this.closeModal(this.chainsModal);
      this.closeModal(this.giftModal);
      this.closeModal(this.buyModal);
      this.setZoneMode(0);
    }
    if (this.hallShown) {
      const hall = game.halls.get(this.hallShown.key);
      if (hall && game.countryOf(hall)) this.showHall(hall);
      else this.closeHall();
    }
    this.wipeButton.hidden = !(uid && game.isAdmin);
    if (this.wipeButton.hidden) this.closeModal(this.wipeModal);

    // The sheet stays open while the founding write is out: the local copy of
    // the data already shows the new country before the server has said yes.
    if (!this.choosing && !this.founding) {
      this.closeSheet();
      this.refused = null;
    }

    if (!this.welcomed && game.status === 'ready') {
      this.welcomed = true;
      // Back to their country, or to what is left of it.
      const hall = game.myHall ?? game.myRuin;
      if (hall && this.view.zoom() < CHOOSE_MIN_ZOOM) this.view.flyTo(hall.col, hall.row, HALL_VIEW_ZOOM, 1400);
    }
    game.markAbandoned();

    this.updateBanner();
    this.view.refresh();
  }

  /** A town hall of a country that died out, to draw: its town as it was left, its hall in its country's colours fading to stone (the flag is gone). */
  /** The towns in ruins to draw, and what sleeps of living cities on land their offices of the border lost: as left, a little faded. */
  private fallenTowns(): RuinDraw[] {
    const out = [...this.game.ruins.values()].map((ruin) => this.ruinDraw(ruin));
    for (const hall of this.game.halls.values()) {
      const zones = this.asleepOf(hall);
      if (!zones) continue;
      const { game } = this;
      out.push({
        key: `asleep:${hall.key}`,
        asleep: true,
        col: hall.col,
        row: hall.row,
        fell: game.now() - (DECAY_AT[0] + 60) * 1000,
        color: RUIN_ROOF,
        inner: RUIN_DOME,
        zones,
        looks: game.looksOf(hall) ?? null,
        felled: null,
        mined: null,
        grove: null,
        cut: null,
        stores: null,
        doors: game.storesOf(hall)?.doors ?? null,
        gather: null,
        ways: null,
        reach: 0,
      });
    }
    return out;
  }

  private ruinDraw(ruin: Hall): RuinDraw {
    const { game } = this;
    const country = game.countryOf(ruin);
    const own = country && country.capital === ruin.key;
    const stage = decayOf((game.now() - (ruin.fell ?? 0)) / 1000);
    const fade = (hex: string | undefined, to: [number, number, number]): [number, number, number] => {
      const from = hex ? hexToRgb(hex) : to;
      const k = own ? 0.3 + (0.7 * stage) / RUINS : 1;
      return [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k, from[2] + (to[2] - from[2]) * k];
    };
    return {
      key: ruin.key,
      col: ruin.col,
      row: ruin.row,
      fell: ruin.fell ?? 0,
      color: fade(country?.color, RUIN_ROOF),
      inner: fade(country?.inner ?? country?.color, RUIN_DOME),
      zones: game.zonesOf(ruin),
      looks: game.looksOf(ruin) ?? null,
      felled: game.felledOf(ruin),
      mined: game.minedOf(ruin),
      grove: game.groveOf(ruin) ?? null,
      cut: game.dugOf(ruin) ?? null,
      stores: this.storeIdsOf(ruin),
      doors: game.storesOf(ruin)?.doors ?? null,
      gather: null,
      ways: game.waysOf(ruin),
      reach: wayReach(ruin, game.waysOf(ruin)),
    };
  }

  /** How far every town in ruins has fallen apart, and whether its last people still lie there: when it changes, the map is drawn again. */
  private ruinLookNow(): string {
    const now = this.game.now();
    let out = '';
    for (const ruin of this.game.ruins.values()) {
      const since = (now - (ruin.fell ?? 0)) / 1000;
      out += `${ruin.key}:${decayOf(since)}${since < LIE + 60 ? '+' : ''};`;
    }
    return out;
  }

  /** The town in ruins whose square holds a cell, outside every living country, and which cell of it that is. */
  private ruinAt(col: number, row: number): { ruin: Hall; index: number } | null {
    let found: { ruin: Hall; index: number } | null = null;
    for (const ruin of this.game.ruins.values()) {
      const i = zoneIndex(ruin, col, row);
      if (i < 0) continue;
      // Where two lie close, the one that built on the cell.
      if (this.game.zonesOf(ruin)?.[i] || hallAt([ruin], col, row)) return { ruin, index: i };
      found ??= { ruin, index: i };
    }
    return found;
  }

  /** While a survey is being placed: a few small words over the dock, no banner. Nothing once a good place is picked. */
  private updateSurveyHint(): void {
    let text = '';
    if (this.zoneMode === SURVEY_MODE && this.game.status !== 'offline') {
      const state = this.surveyState();
      if (!state) text = 'Позначте місце для геологічної розвідки';
      else if (state === 'no') text = 'Тут не пробурити, оберіть інше місце';
      else if (state === 'plan') text = 'Тут розвідку вже позначено';
      else if (state === 'done') text = 'Тут уже розвідано';
    }
    this.surveyHint.hidden = text === '';
    if (this.surveyHint.textContent !== text) this.surveyHint.textContent = text;
  }

  private updateBanner(): void {
    this.updateSurveyHint();
    let text = '';
    let warning = false;
    if (this.game.lost && this.game.user) {
      text = 'Немає зв\'язку. Не закривайте сторінку.\nЗміни збережуться, щойно зв\'язок повернеться.';
      warning = true;
    } else if (this.game.status === 'offline') {
      text = 'Сервер гри не дає доступу до країн. Якщо ви адмін, опублікуйте правила бази даних.';
      warning = true;
    } else if (this.zoneMode === ROAD) {
      const drag = this.dragZone;
      const hall = this.game.myHall;
      if (drag && hall && !drag.erase) {
        const { added, edit } = this.roadsAfterDrag(hall, drag);
        const off = edit.refused > 0 ? ` Ще ${edit.refused} ${cellsWord(edit.refused)} не стануть дорогою: вода, чужа країна або відрив від вашої землі й дороги.` : '';
        text = `Креслення дороги: ${added} ${cellsWord(added)}.${off}\nБудівельники прокладуть її, ${ROAD_MINUTES} на клітинку.`;
      } else if (drag) text = 'Прибираєте дорогу.';
      else text = `Дорога: проведіть по своїй землі, щоб накреслити шлях.\nВід неї чи від своєї дороги можна вести хоч через усю мапу. Будівельники прокладуть дорогу за кресленням, ${ROAD_MINUTES} на клітинку. Почніть на дорозі, щоб стерти.`;
    } else if (this.zoneMode === SURVEY_MODE) {
      // Its few words stand over the dock (see updateSurveyHint).
    } else if (this.zoneMode === LURE_MODE) {
      const a = this.animal;
      text = `Куди заманити ${a ? animalNames(a.species, a.kin).acc : 'тварину'}? Натисніть на підсвічене пасовище.`;
    } else if (this.zoneMode === BIND_OUT_MODE) {
      const hall = this.bindPick ? this.game.halls.get(this.bindPick.key) : null;
      const b = hall && this.bindPick ? this.buildingOf(hall, this.bindPick.anchor) : null;
      const extra = b?.kind === 'farm' ? ' або млини' : b?.kind === 'mill' ? ' або пекарні' : '';
      text = `Прив'язка виходу: натискайте на склади${extra} на мапі.\nМожна кілька, повторний клік відв'язує. Натисніть «Готово», коли закінчите.`;
    } else if (this.zoneMode === BIND_IN_MODE) {
      const hall = this.bindPick ? this.game.halls.get(this.bindPick.key) : null;
      const b = hall && this.bindPick ? this.buildingOf(hall, this.bindPick.anchor) : null;
      const src = b?.kind === 'bakery' ? 'млини або склади з борошном' : 'ферми або склади зі снопами';
      text = `Прив'язка сировини: натискайте на ${src} на мапі.\nМожна кілька, повторний клік відв'язує. Натисніть «Готово», коли закінчите.`;
    } else if (this.zoneMode === BIND_STORE_MODE) {
      text = 'Прив\'язка будівель до складу: натискайте на робочі будівлі на мапі.\nМожна кілька, повторний клік відв\'язує. Натисніть «Готово», коли закінчите.';
    } else if (this.zoneMode === STORE_MODE) {
      const hall = this.game.myHall;
      text =
        this.storeTarget && hall
          ? `Розширення складу (${this.storeSize(hall, this.storeTarget)} ${cellsWord(this.storeSize(hall, this.storeTarget))}): проведіть від його краю по вільній рівній землі.\nПочніть на складі, щоб стерти.`
          : this.storeTrade
            ? 'Новий склад торгівлі: проведіть по вільній рівній землі, тоді вкажіть, що на що міняєте.'
            : 'Новий склад: проведіть по вільній рівній землі.\nПочніть на складі, щоб стерти.';
    } else if (this.zoneMode === SOW_MODE) {
      text = this.sowPotato
        ? `Посадити картоплю: проведіть по обробленому полю ферми.\nРобітники посадять до ${PLANTS} картоплин на грядку, вона достигне за ${growText()}. Число на грядці: скільки картоплі вона дасть. Почніть на засадженому, щоб скасувати.`
        : `Засіяти пшеницею: проведіть по обробленому полю ферми.\nРобітники засіють кожну грядку, по насінині, до ${PLANTS} рослин. Число на грядці: скільки снопів вона дасть. Почніть на засіяному, щоб скасувати.`;
    } else if (this.zoneMode === AREA_MODE) {
      text = this.areaText();
    } else if (this.zoneMode === DOOR_MODE) {
      const b = this.doorBuilding()?.b;
      if (b) text = `Вхід: натисніть на клітинку ${WORK_OF[b.kind] ?? 'будівлі'} біля стіни (зараз: ${DOOR_SIDES[b.door ?? 2]} ${DOOR_ARROWS[b.door ?? 2]}).\nМожна й між двома клітинками.`;
    } else if (this.zoneMode === OVEN_MODE) {
      const trouble = this.ovenTrouble();
      warning = trouble !== null;
      const placed = this.ovenBakery()?.b ?? { kind: 'bakery' as const };
      const what = fittingOf(placed);
      if (this.ovenAt < 0) text = `${what.title}: натисніть на клітинку ${what.at}, де ${what.it} ${what.stands}.`;
      else if (trouble) text = what.problems[trouble];
      else if (placed.kind === 'barracks') text = `${what.title}: натисніть «Поставити» або оберіть іншу клітинку.\nЗелена стрілка показує, звідки до неї підходять (${DOOR_SIDES[this.ovenSide]}). Кнопка поруч повертає ${what.acc}.${this.bunkMaterial ? ` Буде ${MATERIAL_OF[this.bunkMaterial]}: ${costText(fittingCost(placed, this.bunkMaterial))}.` : ''}`;
      else text = `${what.title}: натисніть «Поставити» або оберіть іншу клітинку.\nЗелена стрілка показує робочу сторону (${DOOR_SIDES[this.ovenSide]}), там стоятиме ${what.who}. Кнопка поруч повертає ${what.acc}.`;
    } else if (this.zoneMode === PASTURE_MODE) {
      text = 'Пасовище: проведіть по клітинках ферми або по вільній землі.\nБіля наявного воно побільшає, окремо буде ще одне. Почніть на пасовищі, щоб прибрати.';
    } else if (this.zoneMode === FEEDER_MODE) {
      text = 'Годівниця: натисніть на готову клітинку пасовища.\nВсередині ферми чи надворі. Почніть на годівниці, щоб прибрати.';
    } else if (this.zoneMode === GATHER_MODE) {
      text = 'Видобуток: проведіть по своїй землі, щоб позначити клітинки.\nПозначаться ті, де є дерева, каміння, дика пшениця чи речі у ваших руїнах. Кожну робітники без робочої будівлі добудуть повністю: спершу заберуть речі з руїн, тоді усі дерева, тоді каміння чи дику пшеницю. Каміння з гір добувають з краю. Почніть на позначеному, щоб стерти.';
    } else if (this.zoneMode === RESIDENTIAL) {
      text = 'Житлова зона: проведіть по своїй землі.\nБудівельники самі оберуть домівки: 1×1, 1×2 чи 2×2, клітинка на людину, і зведуть їх з колод, по колоді на клітинку: з якої деревини колоди, такий і дім. Потім зроблять у ній ліжка: ще по колоді на кожне. Почніть на зоні, щоб стерти.';
    } else if (this.anySize()) {
      const free = this.freeKind()!;
      const drawn = this.workDrawn();
      const [w, h] = drawn ? [drawn.w, drawn.h] : this.workSize;
      const ok = this.farmAt && this.farmGrid(this.farmAt);
      const title = BUILDING_LABELS[free];
      const acc = title.toLowerCase();
      if (drawn?.limits.length) text = `${title} ${w}×${h}.\nЗелений пунктир: докуди можна дотягнути.`;
      else if (free === 'port') {
        const shore = `До берега: ${DOOR_SIDES[this.workDoor]} ${DOOR_ARROWS[this.workDoor]} (кнопка «Берег» кріпить його іншим боком).`;
        if (!this.farmAt) text = `${title}: натисніть на воду біля свого берега або потягніть.\nРозтягнути можна до ${WORK_MAX}×${WORK_MAX}. Зелений пунктир: докуди можна. Він стоїть на воді й одним боком кріпиться до берега, туди можна підвести дорогу.`;
        else if (ok) text = `${title} ${w}×${h}: натисніть «Поставити» або потягніть за край.\n${shore}`;
        else text = `Тут ${acc} ${w}×${h} не вміститься.\nУсі його клітинки мають бути на воді своєї країни, а один бік біля берега. ${shore}`;
      } else if (free === 'district') {
        const adds = this.officeAdds(drawn ?? this.farmAt);
        const fits = ok && !drawn;
        if (!this.farmAt && !drawn) text = `Управа: натисніть біля кордону на вільну рівну землю.\nСвітла земля це те, що вона додасть.`;
        else if (!adds) text = 'Тут управа не додасть землі.\nПоставте її ближче до кордону, де поруч нічия земля.';
        else if (drawn || fits) text = `Управа додасть ${adds} ${cellsGot(adds)}.${fits ? ' Натисніть «Поставити».' : ''}\nКордон виросте, коли в ній запрацює керівник.`;
        else text = 'Тут управа 2×2 не вміститься.\nПотрібна вільна рівна земля своєї країни, без доріг і будинків.';
      } else {
        const door = `Вхід: ${DOOR_SIDES[this.workDoor]} ${DOOR_ARROWS[this.workDoor]}. Щоб перенести, натисніть на клітинку будівлі біля стіни або між двома клітинками (чи кнопку «Вхід»).`;
        if (!this.farmAt) text = `${title}: натисніть на вільну рівну землю або потягніть.\nРозтягнути можна до ${WORK_MAX}×${WORK_MAX}. Зелений пунктир: докуди можна.`;
        else if (ok && free === 'mine' && !drawn && !Array.isArray(this.mineGround())) {
          warning = true;
          text = this.mineGround() === 'water' ? 'Тут вода! Шахту затопить, і люди потонуть.\nОберіть місце без синіх знаків.' : 'Що тут під землею, невідомо: може бути вода, і люди потонуть.\nСпершу проведіть геологічну розвідку або копайте наосліп.';
        }
        else if (ok) text = `${title} ${w}×${h}: натисніть «Поставити» або потягніть за край.\n${free === 'mine' && !drawn ? `Тут під землею: ${(this.mineGround() as number[]).map((kind) => ITEM_TITLES[kind].toLowerCase()).join(', ')}. ` : ''}${free === 'sawmill' ? 'Робочу зону позначите, коли її збудують. ' : ''}${door}`;
        else text = `Тут ${acc} ${w}×${h} не вміститься.\nПотрібна вільна рівна земля своєї країни, без доріг і будинків.`;
      }
    } else if (this.zoneMode === FARM_MODE) {
      const [w, h] = farmSize(this.farmWide);
      const ok = this.farmAt && this.farmGrid(this.farmAt);
      if (!this.farmAt) text = `Ферма ${w}×${h}: натисніть на вільну рівну землю своєї країни, де вона стоятиме.`;
      else if (ok) text = `Ферма ${w}×${h}: натисніть «Поставити», або оберіть інше місце.\n«Повернути» кладе її інакше.`;
      else text = 'Тут ферма не вміщається.\nПотрібна вільна рівна земля своєї країни, без доріг і будинків.';
    } else if (this.zoneMode === SAWMILL_MODE) {
      const grid = this.farmAt && this.farmGrid(this.farmAt);
      if (!this.farmAt) text = `Лісопилка 2×2: натисніть на вільну рівну землю поруч із лісом.\nДе рубати дерева, позначите робочою зоною, коли її збудують.`;
      else if (grid) {
        text = 'Лісопилка 2×2: натисніть «Поставити», або оберіть інше місце.\nРобочу зону позначите, коли її збудують.';
      } else text = 'Тут лісопилка не вміщається.\nПотрібна вільна рівна земля своєї країни, без доріг і будинків.';
    } else if (this.zoneMode === PORT_MODE) {
      const [w, h] = portSize(this.portShore);
      const ok = this.farmAt && this.farmGrid(this.farmAt);
      if (!this.farmAt) text = `Рибацький пірс ${w}×${h}: натисніть на воді біля берега своєї країни.\nВін стоїть на воді й одним кінцем кріпиться до берега, туди можна підвести дорогу.`;
      else if (ok) text = `Рибацький пірс ${w}×${h}: натисніть «Поставити», або оберіть інше місце.\n«Повернути» кріпить його до берега іншим кінцем.`;
      else text = 'Тут пірс не вміщається.\nУсі його клітинки мають бути на воді своєї країни, а один кінець біля берега. «Повернути» кріпить його до берега іншим кінцем.';
    } else if (workshopOf(this.zoneMode)) {
      const shop = workshopOf(this.zoneMode)!;
      const name = `${SHOP_NAMES[shop].title} ${SHOP_SIZE}×${SHOP_SIZE}`;
      const ok = this.farmAt && this.farmGrid(this.farmAt);
      if (!this.farmAt) text = `${name}: натисніть на вільну рівну землю своєї країни.\nКраще ближче до ${shop === 'mill' ? 'ферм і складу' : 'млина і складу'}.`;
      else if (ok) text = `${name}: натисніть «Поставити», або оберіть інше місце.`;
      else text = `Тут ${SHOP_NAMES[shop].acc} не вміститься.\nПотрібна вільна рівна земля своєї країни, без доріг і будинків.`;
    } else if (this.zoneMode === FIELD_MODE) {
      text = this.game.fieldsReady
        ? 'Вскопати грядки: проведіть по вільній рівній землі своєї країни.\nВони прив’яжуться до цієї ферми: зелена стрілка веде від них до неї. Почніть на грядці, щоб стерти.'
        : `Поле ферми: проведіть по вільній землі поруч із фермою.\nНе далі ${FIELD_REACH} клітинок від неї. Почніть на полі, щоб стерти.`;
    } else if (this.zoneMode) {
      text = `${ZONE_NAMES[this.zoneMode as 1 | 2]} зона: проведіть по своїй землі, щоб позначити клітинки.\nПочніть на позначеній, щоб стерти.`;
    } else if (this.choosing && this.sheet.hidden) {
      // Their country died out: they start again, anywhere free (on its ruins too).
      const lost = this.game.me && this.game.halls.get(this.game.me.capital);
      const fallen = this.game.myRuin ? 'Ваш народ вимер, місто стає руїнами. ' : lost ? `Ваше місто анексував ${this.game.countryOf(lost)?.nick ?? 'інший гравець'}. ` : '';
      text =
        this.view.zoom() < CHOOSE_MIN_ZOOM
          ? `${fallen}Оберіть, де буде ваша ${fallen ? 'нова ' : ''}країна: натисніть на мапу, щоб наблизитися.`
          : `${fallen}Натисніть на рівну землю, щоб поставити там ратушу${fallen ? ` нової країни${lost ? '' : ' (можна й на руїнах)'}` : ''}.`;
    }
    if (text && this.placingKind() && !this.dragZone) text += `${text.includes('\n') ? '' : '\n'}${this.materialNote()}`;
    this.showBanner(text);
    this.banner.classList.toggle('warning', warning);
    document.body.classList.toggle('has-banner', text !== '');
  }

  /** Shows a hint, or hides the banner when there is none. A new tool folds it again. */
  private showBanner(text: string): void {
    if (this.bannerMode !== this.zoneMode) this.openBanner(false);
    this.bannerMode = this.zoneMode;
    this.banner.hidden = text === '';
    if (text === this.bannerText) return;
    this.bannerText = text;
    fillNote(this.banner, text);
  }

  private openBanner(open: boolean): void {
    openNote(this.banner, open);
  }

  // Town hall window

  private buildJobs(): void {
    const box = byId('hall-jobs');
    JOBS.forEach(({ job, name, key, icon }) => {
      const row = document.createElement('div');
      row.className = 'job';
      row.style.setProperty('--job', JOB_COLORS[job]);
      const id = `job-${job}`;
      row.innerHTML =
        '<span class="job-icon"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" ' +
        `stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icon}</svg></span>` +
        `<label class="job-name" for="${id}"></label><output class="job-value" for="${id}">0</output><div class="job-track"><div class="job-meter"></div></div>`;
      row.querySelector('label')!.textContent = name;
      const meter = row.querySelector<HTMLElement>('.job-meter');
      const value = row.querySelector<HTMLElement>('.job-value')!;
      let input: HTMLInputElement | null = null;
      if (key) {
        input = document.createElement('input');
        input.type = 'range';
        input.id = id;
        input.min = '0';
        input.step = '1';
        input.addEventListener('input', () => this.jobInput(key, input!));
        row.querySelector('.job-track')!.append(input);
      } else {
        row.classList.add('job-rest');
        row.querySelector('label')!.removeAttribute('for');
      }
      if (key) {
        // What they do first: one of their tasks, or (tapped again) none in particular.
        const pick = document.createElement('div');
        pick.className = 'job-first';
        pick.setAttribute('role', 'group');
        pick.setAttribute('aria-label', `${name}: що робити спершу`);
        pick.innerHTML = `<span>Спершу</span>${FIRSTS[key].tasks.map(({ task, name }) => `<button type="button" data-first="${task}" aria-pressed="false">${name}</button>`).join('')}`;
        pick.addEventListener('click', (event) => {
          const button = (event.target as Element).closest<HTMLElement>('[data-first]');
          if (button) this.pickFirst(key, Number(button.dataset.first));
        });
        row.append(pick);
      }
      box.append(row);
      if (job === WORKERS && input) {
        // «Робітники» opens the list of working buildings under it.
        const fold = document.createElement('button');
        fold.type = 'button';
        fold.className = 'job-name job-fold';
        fold.id = 'hall-work-fold';
        fold.setAttribute('aria-expanded', 'false');
        fold.setAttribute('aria-controls', 'hall-work-list');
        fold.innerHTML = `<span></span><span class="fold-note" id="hall-work-note"></span>${FOLD_ICON}`;
        fold.querySelector('span')!.textContent = name;
        row.querySelector('label')!.replaceWith(fold);
        input.setAttribute('aria-label', name);
        fold.addEventListener('click', () => this.toggleFold('work'));
        const list = document.createElement('div');
        list.className = 'posts-list fold-list';
        list.id = 'hall-work-list';
        list.hidden = true;
        box.append(list);
      }
      this.hallJobs.push({ job, row, input, meter, value });
    });
    byId('hall-capture').addEventListener('click', (e) => {
      const button = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-war]');
      if (button && !button.disabled && this.hallShown) this.war.cityAct(this.hallShown, button.dataset.war!, button.dataset.id ?? '');
    });
    byId('hall-figures').addEventListener('click', (e) => {
      const button = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-figure]');
      if (!button || !this.hallShown) return;
      const which = button.dataset.figure as Figure;
      this.figureOpen = this.figureOpen === which ? null : which;
      this.showFigures(this.hallShown);
      byId('hall-figures').querySelector<HTMLElement>(`[data-figure="${which}"]`)?.focus({ preventScroll: true });
    });
    byId('hall-stores-fold').addEventListener('click', () => this.toggleFold('stores'));
  }

  /** Has the people of a job do one of their tasks first, or, picked already, none in particular. */
  private pickFirst(job: FirstJob, task: number): void {
    const hall = this.hallShown;
    if (!hall || !this.game.holds(hall)) return;
    const old = this.game.plansOf(hall)?.first ?? {};
    const on = old[job] !== task;
    const { who, tasks } = FIRSTS[job];
    this.game.setFirst(hall, { ...old, [job]: on ? task : undefined }).then(
      () => this.toast(on ? `${who} спершу ${tasks.find((t) => t.task === task)!.does}.\nУсе інше робитимуть потім.` : `${who} знову працюють без пріоритету.`, false, 3000),
      (error) => {
        console.error(error);
        this.toast('Сервер не зберіг пріоритет. Спробуйте ще раз.', true);
      },
    );
  }

  /** Opens or closes a section of the town hall window: the working buildings under «Робітники», or the warehouses. */
  private toggleFold(which: 'work' | 'stores'): void {
    this.folds[which] = !this.folds[which];
    if (this.hallShown) this.showPosts(this.hallShown);
  }

  private openHall(hall: Hall): void {
    this.turnTo(hall);
    this.setZoneMode(0);
    this.showHall(hall);
    this.openModal(this.hallModal);
    this.keepInView(this.hallModal, hall.col, hall.row);
  }

  /** On a computer a building's window stands at the left side: the map moves over when the building is under it. */
  private keepInView(modal: HTMLElement, col: number, row: number): void {
    const cover = modal.firstElementChild!.getBoundingClientRect();
    if (cover.left > 40 || cover.right > innerWidth * 0.65) return;
    const edge = this.view.worldAt(0, 0);
    const end = this.view.worldAt(innerWidth, innerHeight);
    // A place the map is only flying to comes to the middle by itself.
    const from = wrapDx(col + 0.5 - edge.x);
    if (from < 0 || from > end.x - edge.x || row < edge.y || row > end.y) return;
    this.view.reveal(col, row, cover, 3 * this.view.zoom() + 16);
  }

  private closeHall(): void {
    this.flushJobs();
    this.hallShown = null;
    this.closeModal(this.hallModal);
  }

  /** The jobs a hall's country asked for: null until its player first shares them out. */
  private jobsOf(hall: Hall): Partial<Jobs> | null {
    return withArmy(this.pendingFor(hall) ?? this.game.jobsOf(hall), this.garrisonsOf(hall));
  }

  /** The numbers the player just set for a city, while they are not stored yet. */
  private pendingFor(hall: Hall): Jobs | null {
    return this.pendingJobs?.hall.key === hall.key ? this.pendingJobs.jobs : null;
  }

  /** Fills the window in for a hall: its people and what they do. */
  private showHall(hall: Hall): void {
    this.hallShown = hall;
    const country = this.game.countryOf(hall);
    const mine = this.game.holds(hall);
    const people = this.peopleOf(hall);
    // Jobs go to the grown-ups only.
    const adults = people.adults;
    const born = this.folkOn(hall);
    // (Cities far apart have their own time of day.)
    const clock = mine && this.game.myCities.length > 1 ? clockText(hourAt(hall.col, this.game.now() / 1000)) : '';
    byId('hall-country').textContent = [hall.city ? `Місто ${hall.city}` : '', country ? `${country.name}${mine ? '' : ` (${country.nick})`}` : '', clock].filter(Boolean).join(' · ');
    byId('hall-city-form').hidden = !mine || !this.game.citiesReady || !!hall.city;
    this.showFigures(hall);
    const hungers = this.hungerOn(hall);
    const rules: [string, string][] = [
      ['Робота', mine ? 'Нову роботу люди беруть у ратуші: прийдуть і вийдуть уже з нею.' : 'Розподіляти людей може лише господар.'],
      ['Домівки', 'На людину потрібна одна клітинка, а солдатам вистачить койок у казармі. Спершу люди зводять великі домівки 2×2, а менші там, де велика не стає. Хто не має домівки, живе в ратуші.'],
      ...(hungers
        ? [
            ['Їжа', `Кожен їсть раз на ${FULL / 3600} год. Без їжі біла обводка людини стає пунктирною, а здоров'я спадає від ${HEALTH} до 0 за ${STARVE / 3600} год: на нулі людина помирає. Ситі одужують: ${HEAL} здоров'я за годину, у домівці ${HEAL_HOME}.`] as [string, string],
          ]
        : []),
      ['День і ніч', `Година гри триває ${HOUR / 60} хвилин, а доба ${DAY / 3600} години. З ${BED_HOUR}:00 до ${RISE_HOUR}:00 люди сплять, крім першого дня країни. Поки людина не спить, її сонливість росте, а в ліжку спадає. Солдати сплять по черзі, щоб хтось завжди був на варті.`],
      ...(born
        ? [
            [
              'Діти й старість',
              `Двоє дорослих у домівках мають дитину раз на ${BIRTH_EVERY / 3600} год, коли щастя ${EVEN_JOY}%, а в житловій зоні є місце. Що щасливіше місто, то частіше, на 100% удвічі. Дитина росте ${GROW_UP / 3600} год і лише тоді бере роботу. Живуть люди близько ${LIFE / 86400} діб і з віком біліють.`,
            ] as [string, string],
          ]
        : []),
    ];
    fillHtml(byId('hall-rules'), rules.map(([name, text]) => `<p><strong>${name}.</strong> ${text}</p>`).join(''));
    this.showPosts(hall);
    const jobs = this.jobsOf(hall);
    const steward = stewardCount(adults, jobs);
    const counts = allJobCounts(adults, jobs);
    const freeAdults = Math.max(0, adults - steward - counts[ARMY]);
    const bossed = this.sim.peek(hall.key)?.bossed ?? [];
    const first = mine ? this.game.plansOf(hall)?.first : undefined;
    this.hallJobs.forEach(({ job, row, input, meter, value }) => {
      const pick = row.querySelector<HTMLElement>('.job-first');
      if (pick) {
        const key = JOBS.find((it) => it.job === job)!.key!;
        pick.hidden = !first;
        for (const button of pick.querySelectorAll<HTMLElement>('[data-first]')) button.setAttribute('aria-pressed', String(first?.[key] === Number(button.dataset.first)));
      }
      // Those the bosses and the steward took on are at their new jobs, no more without one.
      // The steward shares out everyone but the soldiers, so theirs is the whole number.
      const theirs = steward > 0 && !!input;
      const own = job === UNEMPLOYED || theirs ? Math.max(0, counts[job] + (bossed[job] ?? 0)) : counts[job];
      const more = job === UNEMPLOYED || theirs ? 0 : (bossed[job] ?? 0);
      row.classList.toggle('led', theirs);
      fillHtml(value, ledPart(more ? `${own}${more > 0 ? '+' : '−'}${Math.abs(more)}` : String(own)));
      // Share of the adults the sliders hand out (the steward and the soldiers are not among them), same as the slider's max.
      // The soldiers' bar is as the slider in the barracks, where they are taken on: from none to everyone with no job.
      const most = job === ARMY ? counts[ARMY] + counts[UNEMPLOYED] : freeAdults;
      meter?.style.setProperty('--fill', String(most ? Math.min(1, own / most) : 0));
      if (!input) return;
      input.max = String(freeAdults);
      input.disabled = !mine || theirs;
      // Leave a slider alone while the player is dragging it.
      if (document.activeElement !== input || !mine || theirs) input.value = String(own);
      input.setAttribute('aria-valuetext', `${own} з ${freeAdults}`);
    });
    const appointed = steward > 0;
    byId('hall-steward-leads').hidden = !mine || !appointed;
    this.hallStewardToggle.classList.toggle('filled', appointed);
    this.hallStewardToggle.classList.toggle('empty', !appointed);
    this.hallStewardToggle.setAttribute('aria-pressed', String(appointed));
    put(this.hallStewardToggle, appointed ? CROWN_ICON : SLOT_PLUS);
    this.hallStewardToggle.setAttribute('aria-label', !mine ? 'Керівник' : appointed ? 'Керівник у ратуші, натисніть, щоб зняти' : 'Керівника немає, натисніть, щоб поставити');
    // Where they put up nothing, after the player took something off the map.
    const spared = mine && appointed ? this.game.plansOf(hall)?.spared : undefined;
    const today = dayAt(hall.col, this.game.now() / 1000);
    byId('hall-steward-note').hidden = ![...(spared?.keys() ?? [])].some((g) => cellSpared(spared, g, today));
    this.hallSteward.hidden = !mine && !appointed;
    this.war.showGeneral(hall);
    const taken = this.war.cityHtml(hall);
    byId('hall-capture').hidden = !taken;
    fillHtml(byId('hall-capture'), taken);
    this.hallStewardToggle.disabled = !mine || (!appointed && adults < 1);
  }

  /**
   * The town hall window's working buildings, each with its workers now and
   * those wanted, under «Робітники», and the warehouses with what they keep,
   * under «Склади»: each list opens with a tap on its name, and a tap on a
   * building opens its own window.
   */
  private showPosts(hall: Hall): void {
    const town = this.sim.peek(hall.key);
    const grid = this.game.zonesOf(hall);
    const posts: Post[] = town?.posts() ?? [];
    const work: string[] = [];
    const seen = { farm: 0, sawmill: 0, mill: 0, bakery: 0, port: 0, mine: 0, smithy: 0, district: 0 };
    for (const post of posts) {
      const n = ++seen[post.kind];
      const shop = isWorkshop(post.kind) ? post.kind : null;
      const name = `${BUILDING_LABELS[post.kind]} ${n}`;
      let dots = '';
      // A dot a worker, as far as they fit, the boss first.
      for (let k = 0; k < Math.min(6, Math.max(post.want, post.workers)); k++) dots += `<span class="post-dot ${k < post.workers ? 'filled' : 'waiting'}${k === 0 && post.boss && post.workers ? ' boss' : ''}"></span>`;
      const full = town?.yardFull(post.anchor);
      const b0 = this.buildingOf(hall, post.anchor);
      const b = needsOven(post.kind) ? b0 : null;
      const idle = post.kind === 'sawmill' ? !!hall && !markedZone(post, this.fieldTies(hall)).length : !!b && !bakingOvens(this.ovensOf(hall, b)).length;
      const planned = grid && b0 ? this.planDone(hall, b0, town ?? null, grid) : '';
      const office = post.kind === 'district';
      const icon = office ? FLAG_ICON : shop ? ITEM_LOOKS[WORKSHOP_OUTPUT[shop]].icon : post.kind === 'farm' ? FIELD_ICON : TREE_ICON;
      const what = shop === 'mill' ? 'борошна' : shop === 'bakery' ? 'спеченого' : shop === 'port' ? 'риби' : shop === 'mine' ? 'добутого' : shop === 'smithy' ? 'зброї' : post.kind === 'farm' ? 'снопів' : 'колод';
      work.push(
        `<button type="button" class="post" data-anchor="${post.anchor}" style="--job:${JOB_COLORS[WORKERS]}">` +
          `<span class="job-icon" aria-hidden="true">${icon}</span>` +
          `<span class="post-name">${name}${office ? (post.headless ? '<small>немає керівника, землі не дає</small>' : '') : idle ? `<small>${post.kind === 'bakery' ? 'поставте піч' : post.kind === 'mill' ? 'поставте жорна' : 'позначте робочу зону'}</small>` : planned ? `<small>${planned === PLAN_ALL_OFF ? 'усе вимкнено' : 'план виконано'}</small>` : full ? `<small>робота стоїть: немає місця для ${what}</small>` : ''}</span>` +
          `<span class="post-dots" aria-hidden="true">${dots}</span>` +
          `<span class="post-count" aria-label="Працює ${post.workers} з ${post.want}">${post.workers < post.want ? `${post.workers}/${post.want}` : post.workers}</span></button>`,
      );
    }
    const free = town ? town.freeWorkers() : 0;
    if (free > 0) {
      work.push(
        `<div class="post post-note" style="--job:${JOB_COLORS[WORKERS]}"><span class="job-icon" aria-hidden="true">${TREE_ICON}</span>` +
          `<span class="post-name">Без робочої будівлі<small>добувають позначене: дерева, каміння, дику пшеницю</small></span><span></span>` +
          `<span class="post-count">${free}</span></div>`,
      );
    }
    const stores: string[] = [];
    let held = 0;
    let room = 0;
    if (grid && town) {
      const list = [...storeCells(this.storeIdsOf(hall))].sort((a, b) => a[0] - b[0]);
      list.forEach(([id, cells], k) => {
        const use = town.storeUse(id);
        const kinds = KNOWN_ITEMS.filter((kind) => (use.count[kind] ?? 0) > 0).map((kind) => itemsText(kind, use.count[kind]));
        let n = 0;
        for (const kind of KNOWN_ITEMS) n += use.count[kind] ?? 0;
        held += n;
        room += use.cells * STORE_STACK;
        stores.push(
          `<button type="button" class="post" data-anchor="${cells[0]}" style="--job:${STORE_COLOR}">` +
            `<span class="job-icon" aria-hidden="true">${STORE_ICON}</span>` +
            `<span class="post-name">${this.game.tradeOf(hall)?.has(id) ? 'Склад торгівлі' : 'Склад'}${list.length > 1 ? ` ${k + 1}` : ''}<small>${kinds.length ? kinds.join(', ') : 'порожній'}</small></span><span></span>` +
            `<span class="post-count" aria-label="Зайнято ${n} з ${use.cells * STORE_STACK}">${n}/${use.cells * STORE_STACK}</span></button>`,
        );
      });
    }
    const workNote = posts.length ? `${posts.length} ${buildingsWord(posts.length)}` : '';
    this.fillFold('work', work, workNote, hall);
    byId('hall-stores').hidden = stores.length === 0;
    byId('hall-stores-count').textContent = String(stores.length);
    this.fillFold('stores', stores, stores.length ? `${held}/${room}` : '', hall);
  }

  /** Fills an opening section of the town hall window: its list (shown while open) and the note by its name. */
  private fillFold(which: 'work' | 'stores', rows: string[], note: string, hall: Hall): void {
    const open = this.folds[which];
    const fold = byId(`hall-${which}-fold`);
    const list = byId(`hall-${which}-list`);
    const label = byId(`hall-${which}-note`);
    if (label.textContent !== note) label.textContent = note;
    fold.setAttribute('aria-expanded', String(open && rows.length > 0));
    fold.classList.toggle('empty', rows.length === 0);
    list.hidden = !open || rows.length === 0;
    const html = rows.join('');
    if (list.dataset.html === html) return;
    list.dataset.html = html;
    list.innerHTML = html;
    for (const button of list.querySelectorAll<HTMLButtonElement>('button.post')) {
      button.addEventListener('click', () => {
        this.closeHall();
        this.openPlace(hall, Number(button.dataset.anchor));
      });
    }
  }

  /** The time of day in the player's country, and whether its people sleep now (see daytime.ts). */
  private showClock(hall: Hall): void {
    const now = this.game.now() / 1000;
    const text = clockText(hourAt(hall.col, now));
    const night = this.nightIn(hall);
    if (this.clockTime.textContent === text && this.clockButton.classList.contains('night') === night && this.clockButton.title) return;
    this.clockTime.textContent = text;
    this.clockButton.classList.toggle('night', night);
    const label = `У вашій країні ${text}. Година гри триває ${HOUR / 60} хвилин. ${night ? `Люди сплять до ${RISE_HOUR}:00` : `О ${BED_HOUR}:00 люди йдуть спати`}`;
    this.clockButton.title = label;
    this.clockButton.setAttribute('aria-label', `${label}. Відкрити ратушу`);
  }

  /** Whether it is time to sleep in a country now: never on its first day. */
  private nightIn(hall: Hall): boolean {
    const now = this.game.now() / 1000;
    const created = this.game.countryOf(hall)?.created;
    const hour = hourAt(hall.col, now);
    return now >= upUntil(typeof created === 'number' ? created : null) && (hour >= BED_HOUR || hour < RISE_HOUR);
  }

  /** The counters at the top: the people of all the player's cities together, how many live in homes, what there is to eat and how happy they are. */
  private showPopulation(): void {
    const cities = this.game.me ? this.myCities() : [];
    if (cities.length) this.showClock(cities[0]);
    let n = 0;
    let children = 0;
    let hungry = 0;
    let housed = 0;
    let grows: number | null = null;
    let eating = false;
    const foods: Foods = { bread: 0, fish: 0, potatoes: 0, meat: 0 };
    let raw = 0;
    for (const hall of cities) {
      const people = this.peopleOf(hall);
      n += people.living;
      children += people.children;
      housed += this.housedIn(hall, people.living);
      const growth = this.growthOf(hall);
      if (growth) grows = (grows ?? 0) + netOf(growth);
      const town = this.sim.peek(hall.key);
      if (!town || !this.hungerOn(hall)) continue;
      eating = true;
      hungry += people.hungry;
      raw += town.raw;
      for (const kind of Object.keys(foods) as (keyof Foods)[]) foods[kind] += town.foods[kind];
    }
    const text = String(n);
    if (this.popCount.textContent !== text) this.popCount.textContent = text;
    const more = grows ? signed(grows) : '';
    if (this.popGrows.textContent !== more) this.popGrows.textContent = more;
    this.popGrows.hidden = !more;
    this.popGrows.classList.toggle('fewer', (grows ?? 0) < 0);
    const opens = cities.length > 1 ? 'Показати міста' : 'Відкрити ратушу';
    const label = `Населення${cities.length > 1 ? ' усієї країни' : ''}: ${n} ${peopleWord(n)}${children ? `, з них дітей: ${children}` : ''}${more ? `. За добу гри: ${more}` : ''}`;
    if (this.popButton.title !== label) {
      this.popButton.setAttribute('aria-label', `${label}. ${opens}`);
      this.popButton.title = label;
    }
    const shown = `${housed}/${n}`;
    if (this.housedCount.textContent !== shown) {
      this.housedCount.textContent = shown;
      this.housedButton.setAttribute('aria-label', `Живуть у домівках: ${housed} з ${n}. ${opens}`);
      this.housedButton.title = `Живуть у домівках: ${housed} з ${n}`;
    }
    const happyText = `${countryMood(cities.map((city) => this.moodIn(city))).total}%`;
    if (this.happyCount.textContent !== happyText) {
      this.happyCount.textContent = happyText;
      const why = `Щастя: ${happyText}, у середньому на людину`;
      this.happyButton.setAttribute('aria-label', `${why}. Показати, що приносить радість`);
      this.happyButton.title = why;
    }
    // The food there is to eat, and how many go hungry (red, with their number, while any do).
    if (this.foodButton.hidden !== !eating) this.foodButton.hidden = !eating;
    if (!eating) return;
    const food = totalFood(foods);
    const foodText = hungry ? `${food} · ${hungry} ${hungryWord(hungry)}` : String(food);
    if (this.foodCount.textContent !== foodText) {
      this.foodCount.textContent = foodText;
      this.foodButton.classList.toggle('hungry', hungry > 0);
      const why =
        `Їжа: ${foods.bread} ${breadWord(foods.bread)}${foods.fish ? `, ${itemsText(BAKED_FISH, foods.fish)}` : ''}${foods.potatoes ? `, ${itemsText(BAKED_POTATO, foods.potatoes)}` : ''}${foods.meat ? `, ${itemsText(BAKED_MEAT, foods.meat)}` : ''}${raw ? ` (ще ${raw} сирого чекає печі)` : ''}. Хлібина, печена рибина, картоплина чи шматок м'яса ситить людину ${FULL / 3600} год, а без їжі після ${STARVE / 3600} год голоду людина помирає` +
        (hungry ? `. Голодують: ${hungry}` : '');
      this.foodButton.setAttribute('aria-label', `${why}. ${opens}`);
      this.foodButton.title = why;
    }
  }

  /** How the people of a city are to change in a day of the game, as things stand now; reckoned anew every few seconds. */
  private growthOf(hall: Hall): Growth | null {
    const now = this.game.now() / 1000;
    const known = this.growths.get(hall.key);
    if (known && Math.abs(now - known.at) < 5) return known.growth;
    const town = this.sim.peek(hall.key);
    const growth = town?.growth(now, DAY) ?? null;
    if (town) this.growths.set(hall.key, { at: now, growth });
    return growth;
  }

  /** The food ready to eat in a city, by kind: as its town has it here, or as it was stored last. */
  private foodsIn(hall: Hall): Foods {
    const town = this.sim.peek(hall.key);
    if (town) return town.foods;
    const items = this.game.itemsOf(hall);
    const count = (kind: number) => (items ? totalOf(items, kind) : 0);
    return { bread: count(BREAD), fish: count(BAKED_FISH), potatoes: count(BAKED_POTATO), meat: count(BAKED_MEAT) };
  }

  /** How a city was taken in war, if its people are under someone not their own (see captureGrief). */
  private grievedOf(hall: Hall): Capture | null {
    return hall.uid === hall.home && !hall.lord ? null : this.game.captureOf(hall);
  }

  /** What everyone in a city shares that makes them more or less happy (see mood.ts). */
  private lotOf(hall: Hall): Lot {
    const town = this.sim.peek(hall.key);
    const folk = town ? town.folkState : this.game.folkOf(hall);
    return {
      kinds: Object.values(this.foodsIn(hall)).filter((n) => n > 0).length,
      starved: !!folk && starvedLately(folk, hall.key, this.game.now() / 1000),
      foreign: captureGrief(this.grievedOf(hall), this.game.now()),
    };
  }

  /** How happy the people of a city are now, and what makes them so (see mood.ts). */
  private moodIn(hall: Hall): CityMood {
    const now = this.game.now() / 1000;
    const town = this.sim.peek(hall.key);
    const total = this.peopleOf(hall).living;
    const homes = this.housedIn(hall, total);
    const folk = this.folkOn(hall) ? (town?.folkState ?? this.game.folkOf(hall)) : null;
    if (!folk) return cityMood(Array.from({ length: total }, (_, k) => ({ home: k < homes })), this.lotOf(hall), now);
    // Who lives where only the town knows; until it is there, the first of them have the homes.
    const ids = town?.housedIds;
    const first = ids ? null : housedAt(folk, hall.key, now, homes);
    const called = town?.calledIds;
    return cityMood(soulsOf(folk, hall.key, now, (id, k) => (ids ? ids.has(id) : first!(k)), (id) => !!called?.has(id)), this.lotOf(hall), now);
  }

  /** What is written over a person tapped on: how happy they are and why, and their health. */
  private personNote(key: string, id: number): PersonNote | null {
    const hall = this.game.halls.get(key);
    const town = this.sim.peek(key);
    if (!hall || !town) return null;
    const now = this.game.now() / 1000;
    const folk = town.folkState;
    const fed = folk?.fed?.[id - folk.first];
    const wound = folk?.wounds?.get(id);
    const home = town.housedIds.has(id);
    const lot = this.lotOf(hall);
    const called = town.calledIds.has(id);
    const { total, points } = moodOf({ home, fed, wound, called }, lot, now);
    const lines: PersonNote['lines'] = [
      { points: points.home, text: town.bunks(id) ? 'живе в казармі' : home ? 'має домівку' : 'без домівки' },
      { points: points.full, text: points.full ? 'не голодує' : 'хоче їсти' },
      { points: points.health, text: `здоров'я ${shownHealth(healthAt(fed, wound, now))} зі ${HEALTH}` },
      { points: points.food, text: `різна їжа: ${lot.kinds} з ${FOOD_KINDS}` },
      { points: points.calling, text: `${called ? 'працює за схильністю' : 'схильність'}: ${CALLED[callingOf(key, id)][0]}` },
    ];
    const sleep = town.sleepOf(id);
    if (sleep) lines.push({ points: null, text: sleep.asleep ? 'спить' : `сонливість ${Math.min(100, Math.round(sleep.sleepy * 100))}%` });
    if (points.hunger) lines.push({ points: points.hunger, text: 'голод' });
    if (points.foreign) lines.push({ points: points.foreign, text: 'чужа влада' });
    if (points.starved) lines.push({ points: points.starved, text: 'хтось помер з голоду' });
    return { title: `Щастя ${total}%`, lines };
  }

  /** The cities of the player's country (a hall each), the capital first. */
  private myCities(): Hall[] {
    return this.game.myCities;
  }

  /** Turns to one of the player's cities: what is counted, built and ordered is that one's from now on. */
  private turnTo(hall: Hall): void {
    if (!this.game.holds(hall) || this.game.myHall?.key === hall.key) return;
    this.flushJobs();
    this.game.choose(hall.key);
  }

  /** The name of the city a window is about, where the player has several. */
  private whichCity(hall: Hall | null): string {
    return hall && this.game.myCities.length > 1 ? `Місто ${cityName(hall)}` : '';
  }

  /** Turns to the player's city in the middle of the screen, if one is there and nothing is being marked. */
  private turnToSeen(): void {
    if (this.zoneMode || this.game.myCities.length < 2) return;
    const { x, y } = this.view.worldAt(innerWidth / 2, innerHeight / 2);
    const hall = ownerOf(this.game.halls.values(), ((Math.floor(x) % GRID_COLS) + GRID_COLS) % GRID_COLS, Math.floor(y));
    if (hall && this.game.holds(hall)) this.turnTo(hall);
  }

  /** From a counter at the top: the town hall of the player's only city, or their cities to pick from. */
  private openTowns(): void {
    const cities = this.myCities();
    if (cities.length < 2) {
      if (cities.length) this.openHall(cities[0]);
      return;
    }
    this.setZoneMode(0);
    this.openModal(this.townsModal);
    this.showTowns();
  }

  /** The player's cities with their main figures: a tap flies to one and opens its town hall. */
  private showTowns(): void {
    if (this.townsModal.hidden) return;
    const cities = this.myCities();
    byId('towns-country').textContent = this.game.me?.name ?? '';
    const chip = (icon: string, color: string, name: string, value: string, bad = false, after = '') =>
      `<span class="store-good town-figure${bad ? ' alert' : ''}" style="--job:${color}" title="${name}"><span class="job-icon" aria-hidden="true">${icon}</span><b aria-label="${name}: ${value}">${value}</b>${after}</span>`;
    fillHtml(
      byId('towns-list'),
      cities
        .map((hall) => {
          const country = this.game.countryOf(hall);
          const people = this.peopleOf(hall);
          const housed = this.housedIn(hall, people.living);
          const growth = this.growthOf(hall);
          const net = growth ? netOf(growth) : 0;
          const mood = this.moodIn(hall).total;
          const what = hall.lord && hall.lord === this.game.user?.uid ? 'сателіт' : hall.key === this.game.me?.capital ? 'столиця' : '';
          return (
            `<button type="button" class="post town-row" data-city="${hall.key}">` +
            `<span class="town-name"><span class="city-dot" style="--outer:${country?.color ?? '#888'};--inner:${country?.inner ?? country?.color ?? '#888'}" aria-hidden="true"></span>${escapeHtml(cityName(hall))}${what ? `<small>${what}</small>` : ''}</span>` +
            `<span class="store-goods">` +
            chip(SLOT_PERSON, '#3a4652', 'Люди', String(people.living), false, net ? `<small class="grows${net < 0 ? ' fewer' : ''}">${signed(net)}</small>` : '') +
            chip(MOOD_ICONS.home, '#3f9e48', 'Живуть у домівках', `${housed}/${people.living}`) +
            (this.hungerOn(hall) ? chip(thingIcon(BREAD), '#c98a3a', people.hungry ? `Голодують ${people.hungry}, їжі` : 'Їжа', String(totalFood(this.foodsIn(hall))), people.hungry > 0) : '') +
            chip(JOY_ICON, '#e8a33a', 'Щастя', `${mood}%`) +
            `</span></button>`
          );
        })
        .join(''),
    );
  }

  /** Fills the happiness window in: how happy the player's people are altogether, and each of their cities, which opens to show what makes it so. */
  private showMood(): void {
    const cities = this.myCities();
    const moods = cities.map((hall) => this.moodIn(hall));
    const all = countryMood(moods);
    put(byId('mood-total'), String(all.total));
    put(
      byId('mood-bands'),
      `<span style="--job:#3f9e48">Щасливі (від ${HAPPY_FROM}): ${all.happy}</span><span style="--job:#e8a33a">Так собі: ${all.soso}</span><span style="--job:#d62f32">Нещасні (до ${SAD_BELOW}): ${all.sad}</span>`,
    );
    // The rows stay the same elements while the cities do, so that the keyboard keeps its place.
    const list = byId('mood-cities');
    const keys = cities.map((hall) => hall.key).join();
    if (list.dataset.keys !== keys) {
      list.dataset.keys = keys;
      list.replaceChildren(...cities.map((hall) => this.moodCity(hall.key)));
    }
    cities.forEach((hall, k) => {
      const mood = moods[k];
      const row = list.children[k];
      const part = (name: string) => row.querySelector<HTMLElement>(`.${name}`)!;
      // An only city is open to begin with.
      const open = this.moodOpen.get(hall.key) ?? cities.length === 1;
      const head = part('mood-city-head');
      head.setAttribute('aria-expanded', String(open));
      head.style.setProperty('--job', mood.total >= HAPPY_FROM ? '#3f9e48' : mood.total < SAD_BELOW ? '#d62f32' : '#e8a33a');
      const name = cityName(hall);
      if (part('mood-city-name').textContent !== name) part('mood-city-name').textContent = name;
      put(part('mood-city-note'), `${mood.people} ${peopleWord(mood.people)}`);
      put(part('post-count'), `${mood.total}%`);
      const causes = part('mood-causes');
      causes.hidden = !open;
      if (open) put(causes, this.causesHtml(hall, mood));
    });
  }

  /** A city's place in the happiness window, still to be filled in (see showMood). */
  private moodCity(key: string): HTMLElement {
    const row = document.createElement('div');
    row.className = 'mood-city';
    row.innerHTML =
      '<button type="button" class="post mood-city-head">' +
      `<span class="job-icon" aria-hidden="true">${MOOD_ICONS.city}</span>` +
      '<span class="post-name"><span class="mood-city-name"></span><small class="mood-city-note"></small></span>' +
      '<span class="post-count"></span>' +
      '<svg class="fold-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9.5l6 6 6-6" /></svg>' +
      '</button><div class="mood-causes" hidden></div>';
    const head = row.querySelector('button')!;
    head.addEventListener('click', () => {
      this.moodOpen.set(key, head.getAttribute('aria-expanded') !== 'true');
      this.showMood();
    });
    return row;
  }

  /** How many grown-ups have the work they were born for, and what most of the others were. */
  private calledText(hall: Hall, called: number): string {
    const town = this.sim.peek(hall.key);
    const text = `працюють за нею ${called} з ${this.peopleOf(hall).adults} дорослих`;
    const others = town?.uncalled;
    if (!others?.size) return text;
    const most = CALLINGS.filter((c) => others.get(c)).sort((a, b) => others.get(b)! - others.get(a)!);
    return `${text}; ще хочуть: ${most.slice(0, CALLED_NAMED).map((c) => `${CALLED[c][1]} ${others.get(c)}`).join(', ')}`;
  }

  /** What makes a city's people happy and unhappy, and how much. */
  private causesHtml(hall: Hall, mood: CityMood): string {
    const { people, points } = mood;
    const row = (icon: string, color: string, name: string, note: string, n: number, most: number) =>
      `<div class="post post-note mood-row ${n ? '' : 'none'}" style="--job:${color};--fill:${Math.min(1, Math.abs(n) / most)}">` +
      `<span class="job-icon" aria-hidden="true">${icon}</span>` +
      `<span class="post-name">${name}<small>${note}</small><span class="mood-bar"></span></span>` +
      `<span class="post-count">${pointsText(n)} <small>з ${most}</small></span></div>`;
    return (
      (this.folkOn(hall) ? `<p class="mood-hint">${birthsText(mood.total)}</p>` : '') +
      '<h4>Приносить радість</h4>' +
      row(MOOD_ICONS.home, '#3f9e48', 'Домівка', `мають ${mood.housed} з ${people}`, points.home, HOME_JOY) +
      row(MOOD_ICONS.full, '#c98a3a', 'Ситість', `ситі ${mood.full} з ${people}`, points.full, FULL_JOY) +
      row(MOOD_ICONS.health, '#d9527a', "Здоров'я", `здорові ${mood.whole} з ${people}`, points.health, HEALTH_JOY) +
      row(MOOD_ICONS.food, '#4a8fc2', 'Різна їжа', `${foodKindsText(this.foodsIn(hall))}; кожен вид дає ${FOOD_JOY}`, points.food, FOOD_JOY * FOOD_KINDS) +
      row(MOOD_ICONS.calling, '#8a63d2', 'Схильність', this.calledText(hall, mood.called), points.calling, CALLING_JOY) +
      '<h4>Забирає радість</h4>' +
      row(MOOD_ICONS.hunger, '#d62f32', 'Голод', mood.hungry ? `голодують ${mood.hungry} з ${people}, що довше, то гірше` : 'ніхто не голодує', points.hunger, HUNGER_GRIEF) +
      row(MOOD_ICONS.starved, '#5b6670', 'Смерть з голоду', this.lotOf(hall).starved ? `сумують усі, ${LIE / 60} хвилин` : 'останнім часом такого не було', points.starved, STARVED_GRIEF) +
      row(MOOD_ICONS.foreign, '#7b4fc9', 'Чужа влада', this.lotOf(hall).foreign ? 'звикають три дні, щодня легше' : 'місто живе під своєю', points.foreign, FOREIGN_GRIEF)
    );
  }

  /** Whether the people of a country need food (the server keeps their births and meals). */
  private hungerOn(hall: Hall): boolean {
    return this.sim.peek(hall.key)?.hungerOn ?? (this.folkOn(hall) && this.game.mealsOf(hall) !== undefined);
  }

  /**
   * How many people a country has now, and how many of them are grown up
   * (they take jobs) or children: as who was born when has it (see folk.ts,
   * with children just born that are not stored yet), or its founders while
   * nothing of that is kept.
   */
  private peopleOf(hall: Hall): Census {
    const folk = this.folkOn(hall) ? (this.sim.peek(hall.key)?.folkState ?? this.game.folkOf(hall)) : null;
    if (folk) return censusOf(folk, hall.key, this.game.now() / 1000);
    const n = population();
    return { living: n, adults: n, children: 0, old: 0, hungry: 0, hungryYoung: 0 };
  }

  /** The figures of a city at the top of its town hall's window, and what makes up the one that is open. Of another player's city only its people and homes. */
  private showFigures(hall: Hall): void {
    const mine = this.game.holds(hall);
    const people = this.peopleOf(hall);
    const total = people.living;
    const housed = this.housedIn(hall, total);
    const wounded = this.woundedIn(hall);
    const growth = mine ? this.growthOf(hall) : null;
    const net = growth ? netOf(growth) : 0;
    const tiles: string[] = [];
    const tile = (figure: Figure, icon: string, color: string, name: string, value: string | number, note: string, look: '' | 'good' | 'bad' = '') => {
      const open = this.figureOpen === figure;
      tiles.push(
        `<button type="button" class="figure" data-figure="${figure}" aria-expanded="${open}" aria-controls="hall-figure" style="--job:${color}">` +
          `<span class="figure-name"><span class="job-icon" aria-hidden="true">${icon}</span>${name}</span><strong>${value}</strong><small class="${look}">${note}</small></button>`,
      );
    };
    const chip = (name: string, n: string | number, bad = false) => `<span class="store-good hall-fact${bad ? ' alert' : ''}"><span class="store-good-name">${name}</span><b>${n}</b></span>`;
    const thing = (kind: number, n: number) => `<span class="store-good" style="--job:${ITEM_LOOKS[kind].color}"><span class="job-icon" aria-hidden="true">${ITEM_LOOKS[kind].icon}</span><span class="store-good-name">${ITEM_TITLES[kind]}</span><b>${n}</b></span>`;
    const chips = (all: string[]) => (all.length ? `<div class="store-goods">${all.join('')}</div>` : '');
    const more: Partial<Record<Figure, () => string>> = {};

    if (growth) tile('people', SLOT_PERSON, '#3a4652', 'Люди', total, net ? `${signed(net)} за добу` : 'не змінюється', net > 0 ? 'good' : net < 0 ? 'bad' : '');
    else tile('people', SLOT_PERSON, '#3a4652', 'Люди', total, people.hungry ? `голодують ${people.hungry}` : `дорослих ${people.adults}`, people.hungry ? 'bad' : '');
    more.people = () => {
      // Whom the steward took from other work, as there is hardly anything to eat.
      const moved = mine ? (this.sim.peek(hall.key)?.hunger.moved ?? 0) : 0;
      return (
        chips([
          chip('Дорослих', people.adults),
          ...(people.children ? [chip('Дітей', people.children)] : []),
          ...(people.old ? [chip('Старих', people.old)] : []),
          ...(wounded ? [chip('Поранених', wounded, true)] : []),
          ...(people.hungry ? [chip('Голодують', people.hungry, true)] : []),
          ...(moved ? [chip('Переведено на їжу', moved)] : []),
        ]) +
        (growth
          ? `<h4>За добу гри, це ${DAY / 3600} год</h4>` +
            chips([chip('Народиться', signed(growth.born)), chip('Помре від старості', signed(-growth.aged)), ...(growth.starved ? [chip('Помре, якщо не додати їжі', signed(-growth.starved), true)] : [])]) +
            (growth.born ? '' : '<p>Для дітей треба двоє ситих дорослих у домівках і вільне місце в житловій зоні.</p>')
          : '')
      );
    };

    tile('homes', MOOD_ICONS.home, '#3f9e48', 'Домівки', `${housed}/${total}`, housed < total ? `без дому ${total - housed}` : 'усі мають дім', housed < total ? 'bad' : 'good');
    more.homes = () => {
      const bunked = this.bunkedIn(hall);
      return (
        chips([chip('Живуть у домівках', Math.max(0, housed - bunked)), ...(bunked ? [chip('Живуть у казармах', bunked)] : []), ...(housed < total ? [chip('Живуть у ратуші', total - housed, true)] : [])]) +
        (housed < total ? '<p>Позначте більше житлової зони: домівки й ліжка люди зроблять самі.</p>' : '')
      );
    };

    if (mine) {
      const mood = this.moodIn(hall);
      tile('joy', JOY_ICON, '#e8a33a', 'Щастя', `${mood.total}%`, mood.sad ? `нещасних ${mood.sad}` : `щасливих ${mood.happy}`, mood.sad ? 'bad' : mood.happy ? 'good' : '');
      more.joy = () => `<div class="mood-causes">${this.causesHtml(hall, mood)}</div>`;

      if (this.hungerOn(hall)) {
        const foods = this.foodsIn(hall);
        const food = totalFood(foods);
        const lasts = foodLasts(food, total);
        const raw = this.sim.peek(hall.key)?.raw ?? 0;
        tile('food', thingIcon(BREAD), '#c98a3a', 'Їжа', food, people.hungry ? `голодують ${people.hungry}` : `на ${lasts < 1 ? '&lt;1' : Math.floor(lasts)} год`, people.hungry || lasts < 1 ? 'bad' : '');
        more.food = () =>
          chips([
            thing(BREAD, foods.bread),
            ...(foods.fish ? [thing(BAKED_FISH, foods.fish)] : []),
            ...(foods.potatoes ? [thing(BAKED_POTATO, foods.potatoes)] : []),
            ...(foods.meat ? [thing(BAKED_MEAT, foods.meat)] : []),
            ...(raw ? [chip('Сирого чекає печі', raw)] : []),
          ]) + `<p>Кожен їсть раз на ${FULL / 3600} год: місту треба ${Math.ceil((total * DAY) / FULL)} за добу гри.</p>`;
      }

      const town = this.sim.peek(hall.key);
      const tally = town?.tally ?? this.game.plansOf(hall)?.made;
      if (tally && this.game.plansReady) {
        const made = madeOn(tally, dayAt(hall.col, this.game.now() / 1000));
        const kinds = KNOWN_ITEMS.filter((kind) => made.get(kind));
        tile('made', GEAR_ICON, JOB_COLORS[WORKERS], 'Зроблено', kinds.reduce((n, kind) => n + made.get(kind)!, 0), 'за сьогодні');
        more.made = () => (kinds.length ? chips(kinds.map((kind) => thing(kind, made.get(kind)!))) : '<p>Сьогодні ще нічого не зробили. Новий день починається опівночі за часом міста.</p>');
      }

      if (town) {
        const { kept, loose } = town.stores();
        const all = (kind: number) => (kept[kind] ?? 0) + (loose[kind] ?? 0);
        const kinds = KNOWN_ITEMS.filter((kind) => all(kind) > 0);
        const lying = KNOWN_ITEMS.reduce((n, kind) => n + (loose[kind] ?? 0), 0);
        tile('goods', STORE_ICON, STORE_COLOR, 'Запаси', kinds.reduce((n, kind) => n + all(kind), 0), lying ? `надворі ${lying}` : 'на складах');
        more.goods = () => (kinds.length ? chips(kinds.map((kind) => thing(kind, all(kind)))) : '<p>У місті поки немає ресурсів.</p>');
      }
    }
    // (The buttons are left alone while nothing changes, and the keyboard keeps its place when it does.)
    const box = byId('hall-figures');
    const at = box.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.figure : undefined;
    fillHtml(box, tiles.join(''));
    if (at && !box.contains(document.activeElement)) box.querySelector<HTMLElement>(`[data-figure="${at}"]`)?.focus({ preventScroll: true });
    const parts = this.figureOpen ? more[this.figureOpen]?.() : undefined;
    const shown = byId('hall-figure');
    shown.hidden = !parts;
    fillHtml(shown, parts ?? '');
  }

  /** How many people of a country are not whole now (see folk.ts). */
  private woundedIn(hall: Hall): number {
    const folk = this.sim.peek(hall.key)?.folkState;
    return folk ? woundedAt(folk, hall.key, this.game.now() / 1000) : 0;
  }

  /** Whether a country's people are born, grow old and die (the server keeps who was born when, and the game is not tried out with a fixed crowd). */
  private folkOn(hall: Hall): boolean {
    return this.sim.peek(hall.key)?.folkOn ?? (this.game.folkOf(hall) !== undefined && crowdSize() === null);
  }

  /** How many of a country's `total` people have a home: a bed in a home each, or a bed in barracks for a soldier; the rest live in the town hall. */
  private housedIn(hall: Hall, total: number): number {
    const room = layoutOf(this.game.zonesOf(hall)).buildings.reduce((n, b) => n + (b.kind === 'home' ? bedCount(b, this.game.storesOf(hall)?.storeys, this.game.storesOf(hall)?.ovens) : 0), 0);
    return Math.min(total, room + this.bunkedIn(hall));
  }

  /** How many of a country's soldiers live in barracks (see army.ts). */
  private bunkedIn(hall: Hall): number {
    const layout = layoutOf(this.game.zonesOf(hall));
    const marks = this.game.gatherOf(hall);
    const doomed = marks && ((i: number) => marks[i] === UNBUILD);
    const beds = bedsIn(layout, this.game.storesOf(hall)?.ovens, doomed);
    return beds.size ? bunked(beds, allJobCounts(this.peopleOf(hall).adults, this.jobsOf(hall)), this.garrisonsOf(hall), commanded(layout, this.game.plansOf(hall)?.plans, doomed)) : 0;
  }

  /** The banner while a working building's work zone is being marked: how to, and what lies in it. */
  private areaText(): string {
    const area = this.areaOf;
    const hall = area && this.game.halls.get(area.key);
    const b = hall ? this.buildingOf(hall, area.anchor) : null;
    const grid = hall ? this.game.zonesOf(hall) : null;
    if (!hall || !b || !grid) return '';
    const n = markedZone(b, this.fieldTies(hall)).length;
    const does =
      b.kind === 'sawmill'
        ? `Тут рубають дерева (зараз ${this.treesAround(hall, grid, b.anchor)}) й садять нові`
        : 'Сюди складають рибу';
    const without = b.kind === 'sawmill' ? 'Поки не позначено, робота стоїть.' : 'Поки не позначено, рибу складають біля берега.';
    const now = n ? `Зараз ${n} ${cellsWord(n)}. Почніть на позначеному, щоб стерти.` : without;
    return `Робоча зона ${WORK_OF[b.kind] ?? 'будівлі'}: проведіть по вільній землі, щоб позначити.\n${does}. ${now}`;
  }

  /** Stores what waits to be stored, before the page closes or loads again. */
  saveNow(): void {
    this.flushJobs();
    this.game.flushItems();
    this.keepTown();
  }

  /** A job slider moved: at most as many people as are not busy with the other jobs, the steward and the soldiers left out. */
  private jobInput(key: 'transport' | 'build' | 'work', input: HTMLInputElement): void {
    const hall = this.hallShown;
    if (!hall || !this.game.holds(hall)) return;
    const total = this.peopleOf(hall).adults;
    const current = this.jobsOf(hall);
    // With a steward the numbers are theirs.
    if (stewardCount(total, current)) return;
    const counts = allJobCounts(total, current);
    const pool = Math.max(0, total - counts[ARMY]);
    const jobs: Jobs = { transport: counts[1], build: counts[2], work: counts[3] };
    const others = jobs.transport + jobs.build + jobs.work - jobs[key];
    const next = Math.max(0, Math.min(Number(input.value), pool - others));
    input.value = String(next);
    if (next === jobs[key]) return;
    jobs[key] = next;
    this.pendingJobs = { hall, jobs };
    this.showHall(hall);
    this.sync();
    clearTimeout(this.jobsTimer);
    this.jobsTimer = window.setTimeout(() => this.flushJobs(), 400);
  }

  /** Appoints or dismisses the town hall steward (1 adult, who leads the whole city; see market.ts). */
  private toggleSteward(): void {
    const hall = this.hallShown;
    if (!hall || !this.game.holds(hall)) return;
    const total = this.peopleOf(hall).adults;
    const current = this.jobsOf(hall);
    const was = stewardCount(total, current) > 0;
    if (!was) {
      if (total < 1) {
        this.toast('Для керівника потрібен щонайменше 1 дорослий.', true);
        return;
      }
    }
    // The player's own numbers are kept as they are: they wait while there is a steward, and hold again after.
    const jobs: Jobs = { transport: current?.transport ?? 0, build: current?.build ?? 0, work: current?.work ?? 0 };
    if (!was) {
      jobs.steward = 1;
      // Whatever was taken off the map before, they may start at once.
      this.game.spareCity(hall, null).catch((error) => console.error(error));
      this.toast('Керівник тепер керує всім містом.\nСпершу дбає, щоб люди жили, мали їжу й дах, потім про їхнє щастя. Сам ставить будівлі, житло, склади й дороги, позначає видобуток і розставляє людей. Що він робить, видно в журналі, на вкладці «Керівники».', false, 7000);
    }
    this.pendingJobs = { hall, jobs };
    this.showHall(hall);
    this.sync();
    this.flushJobs();
  }

  /** Whether an offline catch-up report has enough happened to open the Return Chronicle window. */
  private shouldShowAwayReport(seconds: number, report: OfflineReport): boolean {
    if (seconds < 120) return false;
    const events =
      report.born +
      report.grownUp +
      report.diedOld +
      report.diedHunger +
      report.drowned +
      report.surveyed +
      report.ate +
      report.homesBuilt +
      report.workplacesBuilt +
      report.roadsBuilt +
      report.logs +
      report.stone +
      report.wheat +
      report.potato +
      report.flour +
      report.grain +
      report.bread +
      report.bakedFish +
      report.bakedPotato +
      report.fish +
      report.coal +
      report.ironOre +
      Object.values(report.forged).reduce((n, made) => n + made, 0) +
      report.saplingsPlanted +
      report.salvaged;
    return report.fell || events > 0 || seconds >= 600;
  }

  /** Shows the «Поки вас не було» Return Chronicle modal summarizing offline life and Steward work. */
  private showAwayReport(seconds: number, report: OfflineReport): void {
    const duration = awayText(seconds);
    this.awaySub.textContent = report.stewardActive ? `${duration} · Керівник працював у ратуші` : duration;
    const rows: string[] = [];

    if (report.fell) {
      rows.push(
        '<div class="place-row alert"><div class="place-text"><strong>Країна вимерла</strong><span>Поки вас не було, не залишилося жодної живої людини. Можна заснувати нову країну.</span></div></div>',
      );
    }

    const moved = report.fell ? 0 : this.borderNews();
    if (moved < 0) rows.push(alertRow({ color: AREA_COLORS.district!, icon: FLAG_ICON, title: 'Кордон звузився', text: `Управа лишилася без керівника: місто втратило ${-moved} ${cellsGot(-moved)}, будівлі там заснули.` }));
    else if (moved > 0) rows.push(`<div class="place-row"><span class="job-icon" style="--job:${AREA_COLORS.district}" aria-hidden="true">${FLAG_ICON}</span><div class="place-text"><strong>Кордон виріс</strong><span>Управа додала місту ${moved} ${cellsGot(moved)}.</span></div></div>`);

    if (report.blockedStores?.length) {
      const hall = this.game.myHall;
      const numbers = hall ? [...storeCells(this.storeIdsOf(hall)).keys()].sort((a, b) => a - b) : [];
      const names = report.blockedStores.map((id) => {
        const idx = numbers.indexOf(id);
        return numbers.length > 1 && idx >= 0 ? `Склад ${idx + 1}` : 'Склад';
      });
      rows.push(
        `<div class="place-row alert"><span class="job-icon" style="--job:#d93b3b" aria-hidden="true">${STORE_ICON}</span>` +
          `<div class="place-text"><strong>Затор на прив'язаному складі (${names.join(', ')})</strong>` +
          '<span>Склад переповнився, тому прив\'язані до нього робочі будівлі зупинилися. Розширте склад або відв\'яжіть частину будівель (шар «Логістика» покаже затор червоним).</span></div></div>',
      );
    }

    if (report.stewardActive) {
      rows.push(
        '<div class="place-row">' +
          '<span class="job-icon" style="--job:#7b4fc9" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M4 17l1.5-9 4.5 4 2-6 2 6 4.5-4L20 17z"/><path d="M5 20h14"/></svg></span>' +
          `<div class="place-text"><strong>Керівник у ратуші</strong><span>${report.stewardHired ? `Розставляв людей: працювали до ${report.stewardHired} водночас.` : report.movedToFood ? '' : 'Роботи ні для кого не було.'}${report.movedToFood ? ` Через нестачу їжі переводив на неї людей з іншої роботи: до ${report.movedToFood}.` : ''}</span></div></div>`,
      );
    }

    const city = cityDone(Object.entries(report.cityOrdered) as [CityOrder['what'], number][]);
    if (city.length) rows.push(`<div class="place-row"><div class="place-text"><strong>Керівник позначив у місті</strong><div class="away-grid">${city.map((text) => `<span class="away-pill good">${text[0].toUpperCase()}${text.slice(1)}</span>`).join('')}</div></div></div>`);

    const demo: string[] = [];
    if (report.born) demo.push(`<span class="away-pill good">+${report.born} ${wordFor(report.born, 'дитина', 'дітей', 'дітей')}</span>`);
    if (report.grownUp) demo.push(`<span class="away-pill">+${report.grownUp} ${wordFor(report.grownUp, 'виросла', 'виросли', 'виросли')}</span>`);
    if (report.ate) demo.push(`<span class="away-pill">З’їдено їжі: ${report.ate}</span>`);
    if (report.diedOld) demo.push(`<span class="away-pill">Померли від старості: ${report.diedOld}</span>`);
    if (report.diedHunger) demo.push(`<span class="away-pill warn">Померли з голоду: ${report.diedHunger}</span>`);
    if (report.drowned) demo.push(`<span class="away-pill warn">Потонули в шахті: ${report.drowned}</span>`);
    if (report.surveyed) demo.push(`<span class="away-pill good">Розвідок закінчено: ${report.surveyed}</span>`);
    if (demo.length) {
      rows.push(`<div class="place-row"><div class="place-text"><strong>Люди</strong><div class="away-grid">${demo.join('')}</div></div></div>`);
    }

    const build: string[] = [];
    if (report.bedsOrdered) build.push(`<span class="away-pill good">Начальники замовили грядок: ${report.bedsOrdered}</span>`);
    if (report.feedersOrdered) build.push(`<span class="away-pill good">Начальники замовили годівниць: ${report.feedersOrdered}</span>`);
    if (report.ovensOrdered) build.push(`<span class="away-pill good">Начальники замовили печей, жорен і плавилень: ${report.ovensOrdered}</span>`);
    if (report.homesBuilt) build.push(`<span class="away-pill good">Домівок: ${report.homesBuilt}</span>`);
    if (report.workplacesBuilt) build.push(`<span class="away-pill good">Робочих будівель: ${report.workplacesBuilt}</span>`);
    if (report.roadsBuilt) build.push(`<span class="away-pill">Клітинок дороги: ${report.roadsBuilt}</span>`);
    if (report.saplingsPlanted) build.push(`<span class="away-pill good">Посаджено дерев: ${report.saplingsPlanted}</span>`);
    if (build.length) {
      rows.push(`<div class="place-row"><div class="place-text"><strong>Будівництво та лісництво</strong><div class="away-grid">${build.join('')}</div></div></div>`);
    }

    const prod: string[] = [];
    if (report.bread) prod.push(`<span class="away-pill good">${itemsText(BREAD, report.bread)}</span>`);
    if (report.bakedFish) prod.push(`<span class="away-pill good">${itemsText(BAKED_FISH, report.bakedFish)}</span>`);
    if (report.bakedPotato) prod.push(`<span class="away-pill good">${itemsText(BAKED_POTATO, report.bakedPotato)}</span>`);
    if (report.bakedMeat) prod.push(`<span class="away-pill good">${itemsText(BAKED_MEAT, report.bakedMeat)}</span>`);
    if (report.animalsCaught) prod.push(`<span class="away-pill good">Піймано тварин: ${report.animalsCaught}</span>`);
    if (report.animalsBorn) prod.push(`<span class="away-pill good">Народилося тварин: ${report.animalsBorn}</span>`);
    if (report.meat) prod.push(`<span class="away-pill">${itemsText(MEAT, report.meat)}</span>`);
    if (report.fish) prod.push(`<span class="away-pill">${itemsText(FISH, report.fish)}</span>`);
    if (report.grain) prod.push(`<span class="away-pill">${itemsText(GRAIN, report.grain)}</span>`);
    if (report.flour) prod.push(`<span class="away-pill">${itemsText(FLOUR, report.flour)}</span>`);
    if (report.potato) prod.push(`<span class="away-pill">${itemsText(POTATO, report.potato)}</span>`);
    if (report.wheat) prod.push(`<span class="away-pill">${itemsText(WHEAT, report.wheat)}</span>`);
    if (report.logs) prod.push(`<span class="away-pill">${itemsText(WOOD, report.logs)}</span>`);
    if (report.stone) prod.push(`<span class="away-pill">${itemsText(ANY_STONE, report.stone)}</span>`);
    if (report.coal) prod.push(`<span class="away-pill">${itemsText(COAL, report.coal)}</span>`);
    if (report.ironOre) prod.push(`<span class="away-pill">${itemsText(IRON_ORE, report.ironOre)}</span>`);
    for (const kind of FORGED) if (report.forged[kind]) prod.push(`<span class="away-pill good">${itemsText(kind, report.forged[kind])}</span>`);
    if (report.salvaged) prod.push(`<span class="away-pill">Забрано з руїн: ${report.salvaged}</span>`);
    if (prod.length) {
      rows.push(`<div class="place-row"><div class="place-text"><strong>Зроблено й добуто</strong><div class="away-grid">${prod.join('')}</div></div></div>`);
    }

    const [me, from] = [this.game.user?.uid, this.game.now() - report.seconds * 1000];
    if ([...this.game.countries.keys()].some((uid) => fighting(this.game.relationWith(uid), this.game.now())) || [...this.game.battles.values()].some((b) => b.foe === me && b.at > from)) {
      rows.push('<div class="place-row"><div class="place-text"><strong>Війна</strong><span>Чи були напади, видно в журналі.</span></div></div>');
    }
    if (!rows.length) {
      rows.push('<div class="place-row"><div class="place-text"><strong>Усе спокійно</strong><span>У місті не було незавершених завдань, тож люди просто жили своїм життям.</span></div></div>');
    }

    this.awayBody.innerHTML = rows.join('');
    this.openModal(this.awayModal);
  }

  /** Stores the jobs the player set, if any are waiting. */
  private flushJobs(): void {
    clearTimeout(this.jobsTimer);
    const pending = this.pendingJobs;
    if (!pending) return;
    this.game
      .saveJobs(pending.hall, pending.jobs)
      .catch((error) => {
        console.error(error);
        this.toast('Сервер не зберіг розподіл людей.\nПеревірте правило countries/$uid/jobs/steward у Firebase.', true);
      })
      .finally(() => {
        if (this.pendingJobs === pending) {
          this.pendingJobs = null;
          this.sync();
          if (this.hallShown) this.showHall(this.hallShown);
        }
      });
  }

  // Founding a country

  /** Points the colour wheel at one side of the border. */
  private editSide(side: keyof BorderColors): void {
    this.editing = side;
    for (const target of this.targets) {
      target.setAttribute('aria-checked', String(target.dataset.colorTarget === side));
    }
    this.wheel.set(hexToHsv(this.colors[side]));
    this.showColors();
  }

  private showColors(): void {
    for (const target of this.targets) {
      const side = target.dataset.colorTarget as keyof BorderColors;
      target.style.setProperty('--swatch', this.colors[side]);
    }
    this.sample.style.setProperty('--outer', this.colors.outer);
    this.sample.style.setProperty('--inner', this.colors.inner);
  }

  private openSheet(cell: Cell): void {
    this.candidate = cell;
    this.refused = null;
    if (this.sheet.hidden) {
      // Founding again after their country died out: its name and colours to start from.
      const old = this.game.me;
      if (old && !this.nameInput.value) {
        this.nameInput.value = old.name;
        if (!this.cityInput.value) this.cityInput.value = this.game.ruins.get(old.capital)?.city ?? '';
        if (/^#[0-9a-f]{6}$/i.test(old.color)) {
          this.colors = { outer: old.color, inner: old.inner && /^#[0-9a-f]{6}$/i.test(old.inner) ? old.inner : old.color };
          this.editSide(this.editing);
        }
      }
      this.sheet.hidden = false;
      // Until the server's rules keep city names there is nowhere to put one.
      byId('found-city-field').hidden = !this.game.citiesReady;
      this.foundError.hidden = true;
      // On touch screens the keyboard would cover the map, so it waits for a tap on the field.
      if (matchMedia('(pointer: fine)').matches) this.nameInput.focus({ preventScroll: true });
    }
    this.updateBanner();
    this.view.reveal(cell.col, cell.row, this.sheet.getBoundingClientRect());
    this.view.refresh();
  }

  /** Names the player's city from the town hall's window: one founded before cities had names. */
  private async nameCity(): Promise<void> {
    const hall = this.hallShown;
    if (!hall) return;
    const refuse = (text: string) => {
      this.hallCityError.textContent = text;
      this.hallCityError.hidden = false;
      this.hallCity.focus();
    };
    const city = tidyName(this.hallCity.value);
    if (city.length < NAME_MIN || city.length > NAME_MAX) {
      refuse(`Назва міста має бути від ${NAME_MIN} до ${NAME_MAX} символів.`);
      return;
    }
    const save = byId<HTMLButtonElement>('hall-city-save');
    save.disabled = true;
    try {
      await this.game.nameCity(hall, city);
      this.hallCity.value = '';
      this.toast(`Тепер ваше місто зветься «${city}».`);
    } catch (error) {
      console.error(error);
      refuse('Не вдалося зберегти назву. Спробуйте ще раз.');
    } finally {
      save.disabled = false;
    }
  }

  private closeSheet(): void {
    if (this.sheet.hidden) return;
    this.sheet.hidden = true;
    this.candidate = null;
    this.updateBanner();
    this.view.refresh();
  }

  private showFoundError(text: string): void {
    this.foundError.textContent = text;
    this.foundError.hidden = false;
  }

  private async found(): Promise<void> {
    const place = this.candidate;
    if (this.founding || !place) return;
    const name = tidyName(this.nameInput.value);
    if (name.length < NAME_MIN || name.length > NAME_MAX) {
      this.showFoundError(`Назва країни має бути від ${NAME_MIN} до ${NAME_MAX} символів.`);
      this.nameInput.focus();
      return;
    }
    const cities = this.game.citiesReady;
    const city = tidyName(this.cityInput.value);
    if (cities && (city.length < NAME_MIN || city.length > NAME_MAX)) {
      this.showFoundError(`Назва першого міста має бути від ${NAME_MIN} до ${NAME_MAX} символів.`);
      this.cityInput.focus();
      return;
    }
    const problem = this.problemAt(place);
    if (problem) {
      this.showFoundError(problem);
      return;
    }
    this.founding = true;
    this.foundSubmit.disabled = true;
    this.foundError.hidden = true;
    let founded = false;
    try {
      await this.game.found(place.col, place.row, name, city, this.colors.outer, this.colors.inner, (col, row) => {
        const c = this.lookup.code(wrapCol(col), row);
        return c >= 1 && c <= 3;
      });
      founded = true;
    } catch (error) {
      console.error(error);
      this.showFoundError(foundErrorText(error));
    } finally {
      this.founding = false;
      this.foundSubmit.disabled = false;
    }
    if (founded) {
      this.nameInput.value = '';
      this.cityInput.value = '';
      this.closeSheet();
      const hall = this.game.myHall;
      if (hall) this.startCutscene(hall, name, cities ? city : '');
      else {
        this.toast(`Країну «${name}»${cities ? ` і місто «${city}»` : ''} засновано. Ратуша вже стоїть!`);
        this.view.flyTo(place.col, place.row, Math.max(this.view.zoom(), HALL_VIEW_ZOOM), 900);
      }
    }
    this.sync();
  }

  // Logistics overlay & map-pick bindings

  /** Toggles the Logistics overlay showing all dashed links, warehouse capacities, and full yards. */
  toggleLogistics(): void {
    this.logisticsOn = !this.logisticsOn;
    this.showLogistics();
    this.view.refresh();
  }

  private showLogistics(): void {
    this.logisticsButton.setAttribute('aria-pressed', String(this.logisticsOn));
    const title = this.logisticsOn ? 'Логістика: сховати зв\'язки (L)' : 'Логістика: показати всі зв\'язки та склади (L)';
    this.logisticsButton.title = title;
    this.logisticsButton.setAttribute('aria-label', title);
  }

  /** Enters map-pick mode to choose which warehouse a workplace sends its output to. */
  private startBindOut(hall: Hall, anchor: number, returnAnchor: number): void {
    if (!this.game.bindReady) {
      this.toast('Прив\'язати до складу поки не можна: сервер гри ще не оновлено.', true);
      return;
    }
    this.closePlace();
    this.setZoneMode(BIND_OUT_MODE);
    this.bindPick = { key: hall.key, anchor, storeId: 0, returnAnchor };
    this.updateBanner();
    this.view.refresh();
  }

  /** Enters map-pick mode to choose which warehouse or upstream building a mill/bakery takes raw materials from. */
  private startBindIn(hall: Hall, anchor: number, returnAnchor: number): void {
    if (!this.game.bindReady) {
      this.toast('Прив\'язати сировину поки не можна: сервер гри ще не оновлено.', true);
      return;
    }
    this.closePlace();
    this.setZoneMode(BIND_IN_MODE);
    this.bindPick = { key: hall.key, anchor, storeId: 0, returnAnchor };
    this.updateBanner();
    this.view.refresh();
  }

  /** Enters map-pick mode from a warehouse window to bind one or more workplaces to it. */
  private startBindFromStore(hall: Hall, storeId: number, returnAnchor: number): void {
    if (!this.game.bindReady) {
      this.toast('Прив\'язати до складу поки не можна: сервер гри ще не оновлено.', true);
      return;
    }
    this.closePlace();
    this.setZoneMode(BIND_STORE_MODE);
    this.bindPick = { key: hall.key, anchor: -1, storeId, returnAnchor };
    this.updateBanner();
    this.view.refresh();
  }

  /** Handles a map tap while picking logistics bind targets (toggles target and stays in pick mode for multi-select). */
  private handleBindTap(cell: Cell): void {
    const pick = this.bindPick;
    const hall = pick && this.game.halls.get(pick.key);
    const grid = hall && this.game.zonesOf(hall);
    if (!pick || !hall || !grid || !this.game.holds(hall)) {
      this.setZoneMode(0);
      return;
    }
    const i = zoneIndex(hall, cell.col, cell.row);
    const ids = this.storeIdsOf(hall);
    const numbers = [...storeCells(ids).keys()].sort((a, b) => a - b);
    const storeName = (id: number) => (numbers.length > 1 ? `Склад ${numbers.indexOf(id) + 1}` : 'Склад');
    const binds = this.game.storesOf(hall)?.binds;
    const failed = (error: unknown) => {
      console.error(error);
      this.toast('Не вдалося зберегти прив\'язку.', true);
    };

    if (this.zoneMode === BIND_OUT_MODE) {
      const src = this.buildingOf(hall, pick.anchor);
      if (!src || src.planned) {
        this.setZoneMode(0);
        return;
      }
      const downKind = src.kind === 'farm' ? 'mill' : src.kind === 'mill' ? 'bakery' : null;
      const storeId = i >= 0 ? ids[i] : 0;
      if (storeId > 0 && this.game.tradeOf(hall)?.has(storeId)) {
        this.toast('До складу торгівлі не прив\'язують.\nНа ньому лише те, що ви продаєте.', true);
        return;
      }
      if (storeId > 0) {
        const cur = outBindsOf(pick.anchor, binds);
        const had = cur.includes(storeId);
        const next = had ? cur.filter((s) => s !== storeId) : [...cur, storeId];
        this.game
          .setOutBinds(hall, pick.anchor, next, ids)
          .then(() => {
            this.toast(had ? `Відв'язано: ${storeName(storeId)}.` : `Додано: ${storeName(storeId)}.`);
            this.view.refresh();
          })
          .catch(failed);
        return;
      }
      if (downKind && i >= 0) {
        const layout = layoutOf(grid);
        const k = layout.at[i];
        const down = k >= 0 ? layout.buildings[k] : null;
        if (down && !down.planned && down.kind === downKind) {
          const entry: InputBind = { kind: 'building', anchor: src.anchor };
          const cur = inputBindsOf(down.anchor, binds, this.ownsSlotsAt(hall, down.anchor));
          const had = cur.some((x) => sameInputBind(x, entry));
          const next = had ? cur.filter((x) => !sameInputBind(x, entry)) : [...cur, entry];
          const label = down.kind === 'mill' ? 'Млин' : 'Пекарня';
          this.game
            .setInputBinds(hall, down.anchor, next, ids)
            .then(() => {
              this.toast(had ? `Відв'язано: ${label}.` : `Додано зв'язок → ${label}.`);
              this.view.refresh();
            })
            .catch(failed);
          return;
        }
      }
      const hint = downKind === 'mill' ? 'склад або млин' : downKind === 'bakery' ? 'склад або пекарню' : 'склад';
      this.toast(`Натисніть на підсвічений ${hint} на мапі (або «Готово»).`);
      return;
    }

    if (this.zoneMode === BIND_IN_MODE) {
      const b = this.buildingOf(hall, pick.anchor);
      if (!b || (b.kind !== 'mill' && b.kind !== 'bakery')) {
        this.setZoneMode(0);
        return;
      }
      const upstreamKind = b.kind === 'mill' ? 'farm' : 'mill';
      const storeId = i >= 0 ? ids[i] : 0;
      let target: InputBind | null = null;
      let label = '';
      if (storeId > 0) {
        target = { kind: 'store', id: storeId };
        label = storeName(storeId);
      } else if (i >= 0) {
        const layout = layoutOf(grid);
        let k = layout.at[i];
        if (k < 0 && (isField(grid[i]) || isPasture(grid[i]))) k = farmOf(layout, i, this.game.storesOf(hall)?.fields);
        const src = k >= 0 ? layout.buildings[k] : null;
        if (src && !src.planned && src.kind === upstreamKind) {
          target = { kind: 'building', anchor: src.anchor };
          label = src.kind === 'farm' ? 'Ферма' : 'Млин';
        }
      }
      if (!target) {
        this.toast(`Натисніть на підсвічений склад або ${upstreamKind === 'farm' ? 'ферму' : 'млин'} на мапі (або «Готово»).`);
        return;
      }
      const cur = inputBindsOf(b.anchor, binds, this.ownsSlotsAt(hall, b.anchor));
      const had = cur.some((x) => sameInputBind(x, target));
      const next = had ? cur.filter((x) => !sameInputBind(x, target)) : [...cur, target];
      this.game
        .setInputBinds(hall, b.anchor, next, ids)
        .then(() => {
          this.toast(had ? `Відв'язано джерело: ${label}.` : `Додано джерело: ${label}.`);
          this.view.refresh();
        })
        .catch(failed);
      return;
    }

    if (this.zoneMode === BIND_STORE_MODE) {
      const layout = layoutOf(grid);
      let k = i >= 0 ? layout.at[i] : -1;
      if (k < 0 && i >= 0 && (isField(grid[i]) || isPasture(grid[i]))) k = farmOf(layout, i, this.game.storesOf(hall)?.fields);
      const b = k >= 0 ? layout.buildings[k] : null;
      if (!b || !bindable(b.kind) || b.planned) {
        this.toast('Натисніть на робочу будівлю на мапі.\nЦе ферма, лісопилка, млин, пекарня чи рибацький пірс.');
        return;
      }
      const name = BUILDING_LABELS[b.kind];
      const cur = outBindsOf(b.anchor, binds);
      const had = cur.includes(pick.storeId);
      const next = had ? cur.filter((s) => s !== pick.storeId) : [...cur, pick.storeId];
      this.game
        .setOutBinds(hall, b.anchor, next, ids)
        .then(() => {
          this.toast(had ? `Відв'язано: ${name}.` : `${name} → ${storeName(pick.storeId)}.`);
          this.view.refresh();
        })
        .catch(failed);
    }
  }

  /** Builds the dashed logistics lines, warehouse fill pills, and building highlights for the current map state. */
  private logisticsOverlay(hover: Cell | null, selected: Cell | null): LogisticsOverlay | null {
    if (this.choosing || this.cutscene) return null;
    const lure = this.animal && (!this.zoneMode || this.zoneMode === LURE_MODE) ? this.lureOverlay(hover) : null;
    if (lure) return lure;
    const links: LogisticsLink[] = [];
    const stores: LogisticsStoreBadge[] = [];
    const buildings: LogisticsBuildingMark[] = [];
    const shownStores = new Set<number>();

    const buildingCenter = (hall: Hall, b: Building) => ({
      col: hall.col + b.dc + b.w / 2,
      row: hall.row + b.dr + b.h / 2,
    });

    const storeInfo = (hall: Hall, byStore: Map<number, number[]>, id: number) => {
      const cells = byStore.get(id) ?? [];
      if (!cells.length) return null;
      let sc = 0;
      let sr = 0;
      const worldCells: { col: number; row: number }[] = [];
      for (const ci of cells) {
        const c = zoneCell(hall, ci);
        worldCells.push(c);
        sc += c.col + 0.5;
        sr += c.row + 0.5;
      }
      const town = this.townOf(hall);
      const use = town?.storeUse(id);
      const room = (use?.cells ?? cells.length) * STORE_STACK;
      let held = 0;
      if (use) for (const k of KNOWN_ITEMS) held += use.count[k] ?? 0;
      const fill = room > 0 ? held / room : 0;
      const binds = this.game.storesOf(hall)?.binds;
      const tied = !!binds && layoutOf(this.game.zonesOf(hall)).buildings.some((b) => isWorkplace(b.kind) && !b.planned && outBindsOf(b.anchor, binds).includes(id));
      return {
        col: sc / cells.length,
        row: sr / cells.length,
        cells: worldCells,
        held,
        room,
        fill,
        tied,
        label: `${held}/${room}${tied ? ' · прив.' : ''}`,
      };
    };

    const addStoreBadge = (
      hall: Hall,
      _ids: Uint8Array,
      byStore: Map<number, number[]>,
      id: number,
      opts: { target?: boolean; hovered?: boolean; withCells?: boolean } = {},
    ) => {
      if (shownStores.has(id)) return storeInfo(hall, byStore, id);
      const info = storeInfo(hall, byStore, id);
      if (!info) return null;
      shownStores.add(id);
      stores.push({
        col: info.col,
        row: info.row,
        cells: opts.withCells ? info.cells : undefined,
        label: info.label,
        fill: info.fill,
        tied: info.tied,
        target: opts.target,
        hovered: opts.hovered,
      });
      return info;
    };

    // 1. Active map-pick binding mode: highlight all valid targets, show existing multi-links, and draw a live rubber-band link to hover.
    if (pickingBind(this.zoneMode) && this.bindPick) {
      const hall = this.game.halls.get(this.bindPick.key);
      const grid = hall && this.game.zonesOf(hall);
      if (!hall || !grid) return null;
      const ids = this.storeIdsOf(hall);
      const byStore = storeCells(ids);
      const layout = layoutOf(grid);
      const binds = this.game.storesOf(hall)?.binds;
      const hoverIdx = hover ? zoneIndex(hall, hover.col, hover.row) : -1;
      const hoverStore = hoverIdx >= 0 ? ids[hoverIdx] : 0;

      if (this.zoneMode === BIND_OUT_MODE) {
        const b = this.buildingOf(hall, this.bindPick.anchor);
        if (!b) return null;
        const from = buildingCenter(hall, b);
        const boundStores = outBindsOf(b.anchor, binds);
        const downKind = b.kind === 'farm' ? 'mill' : b.kind === 'mill' ? 'bakery' : null;
        buildings.push({ col: hall.col + b.dc, row: hall.row + b.dr, w: b.w, h: b.h, color: '#2f8be6' });
        let snap: { col: number; row: number } | null = null;
        for (const id of byStore.keys()) {
          const isBound = boundStores.includes(id);
          const info = addStoreBadge(hall, ids, byStore, id, { target: true, hovered: id === hoverStore || isBound, withCells: true });
          if (info && isBound) {
            links.push({ fromCol: from.col, fromRow: from.row, toCol: info.col, toRow: info.row, kind: 'out', blocked: info.fill >= 1 });
          }
          if (info && id === hoverStore && !isBound) snap = { col: info.col, row: info.row };
        }
        if (downKind) {
          const hoverK = hoverIdx >= 0 ? layout.at[hoverIdx] : -1;
          const hoverDown = hoverK >= 0 ? layout.buildings[hoverK] : null;
          for (const down of layout.buildings) {
            if (down.planned || down.kind !== downKind) continue;
            const isBound = inputBindsOf(down.anchor, binds, this.ownsSlotsAt(hall, down.anchor)).some((x) => x.kind === 'building' && x.anchor === b.anchor);
            const isHov = hoverDown?.anchor === down.anchor;
            const dc = buildingCenter(hall, down);
            buildings.push({
              col: hall.col + down.dc,
              row: hall.row + down.dr,
              w: down.w,
              h: down.h,
              color: isHov ? '#2f8be6' : isBound ? '#45a85a' : '#1e88a8',
              label: down.kind === 'mill' ? 'Млин' : 'Пекарня',
            });
            if (isBound) links.push({ fromCol: from.col, fromRow: from.row, toCol: dc.col, toRow: dc.row, kind: 'in' });
            if (isHov && !isBound) snap = dc;
          }
        }
        if (snap) links.push({ fromCol: from.col, fromRow: from.row, toCol: snap.col, toRow: snap.row, kind: 'preview' });
        else if (hover) links.push({ fromCol: from.col, fromRow: from.row, toCol: hover.col + 0.5, toRow: hover.row + 0.5, kind: 'preview' });
        return { links, stores, buildings };
      }

      if (this.zoneMode === BIND_IN_MODE) {
        const b = this.buildingOf(hall, this.bindPick.anchor);
        if (!b || (b.kind !== 'mill' && b.kind !== 'bakery')) return null;
        const to = buildingCenter(hall, b);
        const upstreamKind = b.kind === 'mill' ? 'farm' : 'mill';
        const curInputs = inputBindsOf(b.anchor, binds, this.ownsSlotsAt(hall, b.anchor));
        buildings.push({ col: hall.col + b.dc, row: hall.row + b.dr, w: b.w, h: b.h, color: '#1e88a8' });
        let snap: { col: number; row: number } | null = null;
        for (const id of byStore.keys()) {
          const isBound = curInputs.some((x) => x.kind === 'store' && x.id === id);
          const info = addStoreBadge(hall, ids, byStore, id, { target: true, hovered: id === hoverStore || isBound, withCells: true });
          if (info && isBound) links.push({ fromCol: info.col, fromRow: info.row, toCol: to.col, toRow: to.row, kind: 'in' });
          if (info && id === hoverStore && !isBound) snap = { col: info.col, row: info.row };
        }
        let hoverBuilding: Building | null = null;
        if (hoverIdx >= 0) {
          let k = layout.at[hoverIdx];
          if (k < 0 && (isField(grid[hoverIdx]) || isPasture(grid[hoverIdx]))) k = farmOf(layout, hoverIdx, this.game.storesOf(hall)?.fields);
          const cand = k >= 0 ? layout.buildings[k] : null;
          if (cand && !cand.planned && cand.kind === upstreamKind) hoverBuilding = cand;
        }
        for (const src of layout.buildings) {
          if (src.planned || src.kind !== upstreamKind) continue;
          const isBound = curInputs.some((x) => x.kind === 'building' && x.anchor === src.anchor);
          const isHov = hoverBuilding?.anchor === src.anchor;
          const sc = buildingCenter(hall, src);
          buildings.push({
            col: hall.col + src.dc,
            row: hall.row + src.dr,
            w: src.w,
            h: src.h,
            color: isHov ? '#2f8be6' : isBound ? '#45a85a' : '#1e88a8',
            label: src.kind === 'farm' ? 'Ферма' : 'Млин',
          });
          if (isBound) links.push({ fromCol: sc.col, fromRow: sc.row, toCol: to.col, toRow: to.row, kind: 'in' });
          if (isHov && !isBound) snap = sc;
        }
        if (snap) links.push({ fromCol: snap.col, fromRow: snap.row, toCol: to.col, toRow: to.row, kind: 'preview' });
        else if (hover) links.push({ fromCol: hover.col + 0.5, fromRow: hover.row + 0.5, toCol: to.col, toRow: to.row, kind: 'preview' });
        return { links, stores, buildings };
      }

      if (this.zoneMode === BIND_STORE_MODE) {
        const sInfo = addStoreBadge(hall, ids, byStore, this.bindPick.storeId, { target: true, hovered: true, withCells: true });
        if (!sInfo) return null;
        let hoverWork: Building | null = null;
        if (hoverIdx >= 0) {
          let k = layout.at[hoverIdx];
          if (k < 0 && (isField(grid[hoverIdx]) || isPasture(grid[hoverIdx]))) k = farmOf(layout, hoverIdx, this.game.storesOf(hall)?.fields);
          const cand = k >= 0 ? layout.buildings[k] : null;
          if (cand && !cand.planned && bindable(cand.kind)) hoverWork = cand;
        }
        for (const b of layout.buildings) {
          if (b.planned || !bindable(b.kind)) continue;
          const isBoundHere = outBindsOf(b.anchor, binds).includes(this.bindPick.storeId);
          const isHov = hoverWork?.anchor === b.anchor;
          buildings.push({
            col: hall.col + b.dc,
            row: hall.row + b.dr,
            w: b.w,
            h: b.h,
            color: isHov ? '#2f8be6' : isBoundHere ? '#45a85a' : '#d98a14',
          });
          if (isBoundHere) {
            const from = buildingCenter(hall, b);
            links.push({ fromCol: from.col, fromRow: from.row, toCol: sInfo.col, toRow: sInfo.row, kind: 'out', blocked: sInfo.fill >= 1 });
          }
        }
        if (hoverWork && !outBindsOf(hoverWork.anchor, binds).includes(this.bindPick.storeId)) {
          const from = buildingCenter(hall, hoverWork);
          links.push({ fromCol: from.col, fromRow: from.row, toCol: sInfo.col, toRow: sInfo.row, kind: 'preview' });
        }
        return { links, stores, buildings };
      }
    }

    // 2. Full Logistics HUD layer: show all links, all warehouse capacities, and all full-yard bottlenecks in the player's town.
    if (this.logisticsOn) {
      const hall = this.game.myHall;
      const grid = hall && this.game.zonesOf(hall);
      if (hall && grid) {
        const ids = this.storeIdsOf(hall);
        const byStore = storeCells(ids);
        const layout = layoutOf(grid);
        const binds = this.game.storesOf(hall)?.binds;
        const town = this.townOf(hall);
        const infoById = new Map<number, ReturnType<typeof storeInfo>>();
        for (const id of byStore.keys()) {
          infoById.set(id, addStoreBadge(hall, ids, byStore, id, { withCells: true }));
        }
        for (const b of layout.buildings) {
          if (b.planned || !bindable(b.kind)) continue;
          const center = buildingCenter(hall, b);
          for (const outId of outBindsOf(b.anchor, binds)) {
            const sInfo = infoById.get(outId);
            if (sInfo) {
              links.push({ fromCol: center.col, fromRow: center.row, toCol: sInfo.col, toRow: sInfo.row, kind: 'out', blocked: sInfo.fill >= 1 });
            }
          }
          if (b.kind === 'mill' || b.kind === 'bakery') {
            for (const inp of inputBindsOf(b.anchor, binds, this.ownsSlotsAt(hall, b.anchor))) {
              if (inp.kind === 'store') {
                const inInfo = infoById.get(inp.id);
                if (inInfo) links.push({ fromCol: inInfo.col, fromRow: inInfo.row, toCol: center.col, toRow: center.row, kind: 'in' });
              } else {
                const src = this.buildingOf(hall, inp.anchor);
                if (src && !src.planned) {
                  const sc = buildingCenter(hall, src);
                  links.push({ fromCol: sc.col, fromRow: sc.row, toCol: center.col, toRow: center.row, kind: 'in' });
                }
              }
            }
          }
          if (town?.yardFull(b.anchor)) {
            buildings.push({ col: hall.col + b.dc, row: hall.row + b.dr, w: b.w, h: b.h, color: '#d93b3b', label: town.carriesHome(b.anchor) ? 'Склад повний' : 'Двір повний' });
          }
        }
        if (links.length || stores.length || buildings.length) return { links, stores, buildings };
      }
    }

    // 3. Selected cell (or open place modal): show dashed links for the tapped workplace or warehouse.
    if (this.zoneMode) return null;
    const target = selected
      ? this.placeAt(selected)
      : this.placeShown && !this.placeShown.res
        ? (() => {
            const h = this.game.halls.get(this.placeShown.key);
            return h ? { hall: h, anchor: this.placeShown.anchor } : null;
          })()
        : null;
    if (!target) return null;
    const { hall, anchor } = target;
    const grid = this.game.zonesOf(hall);
    if (!grid) return null;
    const ids = this.storeIdsOf(hall);
    const byStore = storeCells(ids);
    const binds = this.game.storesOf(hall)?.binds;
    const layout = layoutOf(grid);

    if (grid[anchor] === WAREHOUSE) {
      const id = ids[anchor];
      if (!id) return null;
      const sInfo = addStoreBadge(hall, ids, byStore, id, { withCells: true });
      if (!sInfo) return null;
      for (const b of layout.buildings) {
        if (b.planned || !bindable(b.kind)) continue;
        const bc = buildingCenter(hall, b);
        if (outBindsOf(b.anchor, binds).includes(id)) {
          links.push({ fromCol: bc.col, fromRow: bc.row, toCol: sInfo.col, toRow: sInfo.row, kind: 'out', blocked: sInfo.fill >= 1 });
          buildings.push({ col: hall.col + b.dc, row: hall.row + b.dr, w: b.w, h: b.h, color: sInfo.fill >= 1 ? '#d93b3b' : '#d98a14' });
        }
        if (b.kind === 'mill' || b.kind === 'bakery') {
          if (inputBindsOf(b.anchor, binds, this.ownsSlotsAt(hall, b.anchor)).some((inp) => inp.kind === 'store' && inp.id === id)) {
            links.push({ fromCol: sInfo.col, fromRow: sInfo.row, toCol: bc.col, toRow: bc.row, kind: 'in' });
            buildings.push({ col: hall.col + b.dc, row: hall.row + b.dr, w: b.w, h: b.h, color: '#1e88a8' });
          }
        }
      }
      return links.length ? { links, stores, buildings } : null;
    }

    const b = this.buildingOf(hall, anchor);
    if (!b || !bindable(b.kind) || b.planned) return null;
    const bc = buildingCenter(hall, b);
    for (const outId of outBindsOf(b.anchor, binds)) {
      if (!byStore.has(outId)) continue;
      const sInfo = addStoreBadge(hall, ids, byStore, outId, { withCells: true });
      if (sInfo) links.push({ fromCol: bc.col, fromRow: bc.row, toCol: sInfo.col, toRow: sInfo.row, kind: 'out', blocked: sInfo.fill >= 1 });
    }
    if (b.kind === 'mill' || b.kind === 'bakery') {
      for (const inp of inputBindsOf(b.anchor, binds, this.ownsSlotsAt(hall, b.anchor))) {
        if (inp.kind === 'store' && byStore.has(inp.id)) {
          const sInfo = addStoreBadge(hall, ids, byStore, inp.id, { withCells: true });
          if (sInfo) links.push({ fromCol: sInfo.col, fromRow: sInfo.row, toCol: bc.col, toRow: bc.row, kind: 'in' });
        } else if (inp.kind === 'building') {
          const src = this.buildingOf(hall, inp.anchor);
          if (src && !src.planned) {
            const sc = buildingCenter(hall, src);
            links.push({ fromCol: sc.col, fromRow: sc.row, toCol: bc.col, toRow: bc.row, kind: 'in' });
            buildings.push({ col: hall.col + src.dc, row: hall.row + src.dr, w: src.w, h: src.h, color: '#1e88a8' });
          }
        }
      }
    }
    // Also show downstream workshops that fetch input directly from this farm or mill.
    if (b.kind === 'farm' || b.kind === 'mill') {
      for (const down of layout.buildings) {
        if (down.planned || (down.kind !== 'mill' && down.kind !== 'bakery')) continue;
        if (inputBindsOf(down.anchor, binds, this.ownsSlotsAt(hall, down.anchor)).some((inp) => inp.kind === 'building' && inp.anchor === b.anchor)) {
          const dc = buildingCenter(hall, down);
          links.push({ fromCol: bc.col, fromRow: bc.row, toCol: dc.col, toRow: dc.row, kind: 'in' });
          buildings.push({ col: hall.col + down.dc, row: hall.row + down.dr, w: down.w, h: down.h, color: '#1e88a8' });
        }
      }
    }
    return links.length ? { links, stores, buildings } : null;
  }

  // Roofs

  /** The storey of a home its open window shows, with the roofs off (see Scene.floor). */
  private floorShown(): { hall: string; anchor: number; floor: number } | null {
    return this.roofs ? null : this.floorPick;
  }

  /** Takes the roofs off the buildings, to see who is inside, or puts them back. */
  toggleRoofs(): void {
    this.roofs = !this.roofs;
    try {
      localStorage.setItem('roofs', this.roofs ? 'on' : 'off');
    } catch {
      // Without storage (private browsing) it lasts until the page closes.
    }
    this.showRoofs();
    this.view.refresh();
  }

  private showRoofs(): void {
    const off = !this.roofs;
    const label = off ? 'Повернути дахи' : 'Зняти дахи: видно, хто всередині';
    this.roofsButton.setAttribute('aria-pressed', String(off));
    this.roofsButton.setAttribute('aria-label', label);
    this.roofsButton.title = `${label} (R)`;
  }

  // The founding cutscene: the camera follows the jeep with the founders to the new town hall.

  /** True while the founding cutscene plays: the camera follows the jeep and the map takes no input. */
  get directing(): boolean {
    return this.cutscene !== null;
  }

  private startCutscene(hall: Hall, name: string, city: string): void {
    this.setZoneMode(0);
    this.cutscene = { key: hall.key, name, city, until: this.game.now() + CUTSCENE_MAX_MS };
    this.cutName.textContent = name;
    this.cutCaption.textContent = arriving(city);
    this.cutBox.classList.remove('leaving');
    this.cutBox.hidden = false;
    document.body.classList.add('cutscene');
    this.toastBox.hidden = true;
    this.cutSkip.focus({ preventScroll: true });
    this.view.refresh();
  }

  private skipCutscene(): void {
    const cut = this.cutscene;
    if (!cut) return;
    const hall = this.game.halls.get(cut.key);
    if (hall) this.townOf(hall)?.skip(this.game.now());
    this.endCutscene();
  }

  private endCutscene(): void {
    const cut = this.cutscene;
    if (!cut) return;
    this.cutscene = null;
    document.body.classList.remove('cutscene');
    this.cutBox.classList.add('leaving');
    window.setTimeout(() => {
      if (!this.cutscene) this.cutBox.hidden = true;
    }, 450);
    if (document.activeElement === this.cutSkip) this.cutSkip.blur();
    this.toast(`Країну «${cut.name}»${cut.city ? ` і місто «${cut.city}»` : ''} засновано!\nНатисніть на ратушу й дайте людям роботу.`, false, 6500);
    this.updateBanner();
    this.view.refresh();
  }

  /**
   * Where the camera looks while the cutscene plays, on a screen this big
   * (CSS pixels): a point in cells and a zoom. Null when none plays (and it
   * ends the cutscene once the jeep has driven off).
   */
  shot(width: number, height: number): { x: number; y: number; zoom: number } | null {
    const cut = this.cutscene;
    if (!cut) return null;
    const now = this.game.now();
    const hall = this.game.halls.get(cut.key);
    const town = hall ? this.townOf(hall) : null;
    const times = town?.jeepTimes ?? null;
    if (!hall || !town || !times || now >= Math.min(cut.until, times.leave + AFTER_LEAVE_MS)) {
      this.endCutscene();
      return null;
    }
    const caption = now < times.stop ? arriving(cut.city) : now < times.leave ? 'Засновники виходять до ратуші' : 'Водій їде далі';
    if (this.cutCaption.textContent !== caption) this.cutCaption.textContent = caption;
    // Between the door and the jeep, nearer the door, and far enough out to see both.
    const doorX = hall.col + town.door.out[0];
    const doorY = hall.row + town.door.out[1];
    let x = doorX;
    let y = doorY;
    let reach = 0;
    const jeep = town.jeepView(now);
    if (jeep) {
      const share = now < times.leave ? 0.55 : 0.35;
      const jx = hall.col + jeep.x - doorX;
      const jy = hall.row + jeep.y - doorY;
      x += jx * share;
      y += jy * share;
      reach = Math.hypot(jx, jy) * (1 - share);
    }
    // The bars at the top and bottom take a quarter of the height.
    const side = Math.min(width, height * 0.74);
    const close = Math.min(44, Math.max(18, side / 14));
    const fit = (side / 2 - 36) / (reach + 2.2);
    return { x, y, zoom: Math.max(8, Math.min(close, fit)) };
  }

  // Build window and wipe

  /** Builds the build window's list again (with the material picked), on the tab it is on. */
  private refreshBuildList: (() => void) | null = null;

  private buildCategories(): void {
    const tabs = byId('build-tabs');
    const list = byId('build-list');
    // All of them, those with nothing to build in them yet too: the player wants to see what is to come.
    const buttons = CATEGORIES.map(({ name, color, ink, ring, icon }, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('role', 'tab');
      button.style.setProperty('--cat', color);
      button.style.setProperty('--cat-ink', ink);
      button.style.setProperty('--cat-ring', ring);
      button.innerHTML =
        '<span class="cat-icon"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" ' +
        `stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icon}</svg></span>`;
      button.append(name);
      button.addEventListener('click', () => select(i));
      return button;
    });
    // Road, the first thing to build, under Логістика.
    const road = document.createElement('button');
    road.type = 'button';
    road.className = 'build-item';
    road.style.setProperty('--cat', CATEGORIES[LOGISTICS].color);
    road.innerHTML =
      `<span class="build-art">${ROAD_ART}</span><span class="build-name">Дорога</span>` +
      '<span class="build-price free">Безкоштовно</span>' +
      '<span class="build-note">Ви креслите шлях, а будівельники його прокладають.</span>';
    road.addEventListener('click', () => {
      this.closeModal(this.buildModal);
      this.setZoneMode(ROAD);
    });
    // The warehouse, under Економіка: ground marked out for the carriers to bring things to.
    const store = document.createElement('button');
    store.type = 'button';
    store.className = 'build-item';
    store.style.setProperty('--cat', CATEGORIES[ECONOMY].color);
    store.innerHTML =
      `<span class="build-art">${warehouseArt()}</span><span class="build-name">Склад</span>` +
      '<span class="build-price free">Безкоштовно</span>' +
      '<span class="build-note">Сюди транспортувальники зносять усе, що лежить.</span>';
    store.addEventListener('click', () => {
      this.closeModal(this.buildModal);
      this.storeTarget = 0;
      this.setZoneMode(STORE_MODE);
      this.updateBanner();
    });
    /**
     * A building tapped in the list: where the server keeps materials, the
     * list gives way to a choice of what to build it of, each material with
     * what it takes and how much of it the country has; the pick (or the
     * building straight away, with no materials kept) goes on to placing it.
     */
    const choose = (kind: PlacedKind, w: number, h: number, title: string, go: () => void) => {
      const start = (material: number) => {
        if (material >= 0) this.setMaterial(material);
        this.closeModal(this.buildModal);
        go();
      };
      if (!this.game.looksReady) {
        start(-1);
        return;
      }
      const head = document.createElement('div');
      head.className = 'material-head';
      const back = document.createElement('button');
      back.type = 'button';
      back.className = 'icon-button material-back';
      back.setAttribute('aria-label', 'Назад до будівель');
      back.innerHTML =
        '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M14.5 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      back.addEventListener('click', () => select(current));
      const name = document.createElement('h3');
      name.className = 'material-title';
      name.textContent = `${title}: з чого будувати?`;
      const hint = document.createElement('p');
      hint.className = 'material-hint';
      hint.textContent = w * h > 1 ? 'Цифри: скільки є в країні / скільки треба на будівлю.' : 'Цифри: скільки є в країні / скільки треба на клітинку будівлі.';
      head.append(back, name);
      const options = document.createElement('div');
      options.className = 'material-options';
      options.setAttribute('role', 'radiogroup');
      options.setAttribute('aria-label', `З чого будувати: ${title}`);
      const have = this.haveOf();
      for (const m of MATERIALS) {
        const cost = costOf(kind, w, h, m);
        const short = cost.some(([item, n]) => have(item) < n);
        const option = document.createElement('button');
        option.type = 'button';
        option.className = 'material-option';
        option.classList.toggle('short', short);
        option.setAttribute('role', 'radio');
        option.setAttribute('aria-checked', String(m === this.material));
        const item = MATERIAL_ITEMS[m];
        option.style.setProperty('--item', ITEM_LOOKS[item].color);
        const counts = cost
          .map(([kind2, n]) => {
            const got = have(kind2);
            return `<span class="material-count${got < n ? ' short' : ''}" aria-label="${itemsText(kind2, n)}, є ${got}">${ITEM_LOOKS[kind2].icon}<span><b>${got}</b> / ${n}</span></span>`;
          })
          .join('');
        option.innerHTML =
          `<span class="material-icon" aria-hidden="true">${ITEM_LOOKS[item].icon}</span>` +
          `<span class="material-text"><span class="material-name">${MATERIAL_NAMES[m]}</span><span class="material-note">${MATERIAL_OF[m]}</span></span>` +
          `<span class="material-counts">${counts}</span>`;
        option.title = short ? 'Поки бракує: будівельники чекатимуть, доки назбирається' : 'Вистачає на будівництво';
        option.addEventListener('click', () => start(m));
        options.append(option);
      }
      const pane = document.createElement('div');
      pane.className = 'material-pick';
      pane.append(head, hint, options);
      list.replaceChildren(pane);
      (options.querySelector('[aria-checked="true"]') as HTMLElement | null)?.focus();
    };
    // The farm, under Ріст (made afresh each time, so its price is in the material picked).
    const farmItem = () => {
      const farm = document.createElement('button');
      farm.type = 'button';
      farm.className = 'build-item';
      farm.style.setProperty('--cat', CATEGORIES[GROWTH].color);
      const any = this.game.worksReady;
      const [w, h] = any ? [1, 1] : [2, 3];
      const cost = costOf('farm', w, h);
      farm.innerHTML =
        `<span class="build-art">${FARM_ART}</span><span class="build-name">${any ? 'Ферма' : 'Ферма 2×3'}</span>` +
        priceHtml(cost, any) +
        '<span class="build-note">Вирощує пшеницю й картоплю, тримає тварин.</span>';
      farm.addEventListener('click', () =>
        choose('farm', w, h, 'Ферма', () => {
          this.farmWide = false;
          this.setZoneMode(FARM_MODE);
        }),
      );
      return farm;
    };
    // The port, under Ріст too: it feeds people as the farms do (made afresh each time, so its note says whether the server keeps ports yet).
    const portItem = () => {
      const port = document.createElement('button');
      port.type = 'button';
      port.className = 'build-item';
      port.style.setProperty('--cat', CATEGORIES[GROWTH].color);
      const [w, h] = this.game.worksReady ? [1, 1] : [2, 4];
      const cost = costOf('port', w, h);
      port.innerHTML =
        `<span class="build-art">${PORT_ART}</span><span class="build-name">${this.game.worksReady ? 'Рибацький пірс' : 'Рибацький пірс 2×4'}</span>` +
        priceHtml(cost, this.game.worksReady) +
        `<span class="build-note">Стоїть на воді біля берега. Тут ловлять рибу.${this.game.portReady ? '' : ' Поки сервер гри не оновлено, не будується.'}</span>`;
      port.addEventListener('click', () => {
        if (!this.game.portReady) {
          this.closeModal(this.buildModal);
          this.toast('Рибацький пірс поки не будується: сервер гри ще не оновлено.', true);
          return;
        }
        choose('port', w, h, 'Рибацький пірс', () => this.setZoneMode(PORT_MODE));
      });
      return port;
    };
    // The sawmill, under Промисловість.
    const sawmillItem = () => {
    const sawmill = document.createElement('button');
    sawmill.type = 'button';
    sawmill.className = 'build-item';
    sawmill.style.setProperty('--cat', CATEGORIES[INDUSTRY].color);
    const any = this.game.worksReady && this.game.anySawmillReady;
    const [w, h] = any ? [1, 1] : [2, 2];
    const cost = costOf('sawmill', w, h);
    const title = any ? 'Лісопилка' : 'Лісопилка 2×2';
    sawmill.innerHTML =
      `<span class="build-art">${SAWMILL_ART}</span><span class="build-name">${title}</span>` +
      priceHtml(cost, any) +
      '<span class="build-note">Рубає дерева й садить нові. Ставте біля лісу.</span>';
    sawmill.addEventListener('click', () => choose('sawmill', w, h, title, () => this.setZoneMode(SAWMILL_MODE)));
    return sawmill;
    };
    // The mill and the bakery, under Промисловість too.
    const workshopItem = (shop: Workshop, art: string, note: string) => {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'build-item';
      item.style.setProperty('--cat', CATEGORIES[INDUSTRY].color);
      const any = this.game.worksReady;
      const size = any ? 1 : SHOP_SIZE;
      const cost = costOf(shop, size, size);
      item.innerHTML =
        `<span class="build-art">${art}</span><span class="build-name">${any ? SHOP_NAMES[shop].title : `${SHOP_NAMES[shop].title} ${SHOP_SIZE}×${SHOP_SIZE}`}</span>` +
        priceHtml(cost, any) +
        `<span class="build-note">${note}${this.game.foodReady ? '' : ' Поки сервер гри не оновлено, не будується.'}</span>`;
      item.addEventListener('click', () => {
        if (!this.game.foodReady) {
          this.closeModal(this.buildModal);
          this.toast(`${SHOP_NAMES[shop].title} поки не будується: сервер гри ще не оновлено.`, true);
          return;
        }
        choose(shop, size, size, any ? SHOP_NAMES[shop].title : `${SHOP_NAMES[shop].title} ${SHOP_SIZE}×${SHOP_SIZE}`, () => this.setZoneMode(shop === 'mill' ? MILL_MODE : BAKERY_MODE));
      });
      return item;
    };
    // Barracks, under Війна.
    const barracksItem = () => {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'build-item';
      item.style.setProperty('--cat', CATEGORIES[WAR].color);
      const ready = this.game.worksReady && this.game.barracksReady;
      item.innerHTML =
        `<span class="build-art">${BARRACKS_ART}</span><span class="build-name">Казарма</span>` +
        priceHtml(costOf('barracks', 1, 1), true) +
        `<span class="build-note">Тут набирають військо. Воно відганяє злодіїв.${ready ? '' : ' Поки сервер гри не оновлено, не будується.'}</span>`;
      item.addEventListener('click', () => {
        if (!ready) {
          this.closeModal(this.buildModal);
          this.toast('Казарма поки не будується: сервер гри ще не оновлено.', true);
          return;
        }
        choose('barracks', 1, 1, 'Казарма', () => this.setZoneMode(BARRACKS_MODE));
      });
      return item;
    };
    // The mine, under Промисловість too.
    const mineItem = () => {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'build-item';
      item.style.setProperty('--cat', CATEGORIES[INDUSTRY].color);
      const ready = this.game.worksReady && this.game.minesReady;
      item.innerHTML =
        `<span class="build-art">${MINE_ART}</span><span class="build-name">Шахта</span>` +
        priceHtml(costOf('mine', 1, 1), true) +
        `<span class="build-note">Добуває з-під землі камінь, а де є поклади, то вугілля й залізну руду.${ready ? '' : ' Поки сервер гри не оновлено, не будується.'}</span>`;
      item.addEventListener('click', () => {
        if (!ready) {
          this.closeModal(this.buildModal);
          this.toast('Шахта поки не будується: сервер гри ще не оновлено.', true);
          return;
        }
        choose('mine', 1, 1, 'Шахта', () => this.setZoneMode(MINE_MODE));
      });
      return item;
    };
    // The smithy, there as well.
    const smithyItem = () => {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'build-item';
      item.style.setProperty('--cat', CATEGORIES[INDUSTRY].color);
      const ready = this.game.worksReady && this.game.smithyReady;
      item.innerHTML =
        `<span class="build-art">${SMITHY_ART}</span><span class="build-name">Кузня</span>` +
        priceHtml(costOf('smithy', 1, 1), true) +
        `<span class="build-note">Робить списи й луки, а з плавильнею ще залізо й мечі.${ready ? '' : ' Поки сервер гри не оновлено, не будується.'}</span>`;
      item.addEventListener('click', () => {
        if (!ready) {
          this.closeModal(this.buildModal);
          this.toast('Кузня поки не будується: сервер гри ще не оновлено.', true);
          return;
        }
        choose('smithy', 1, 1, 'Кузня', () => this.setZoneMode(SMITHY_MODE));
      });
      return item;
    };
    // The office of the border, under Політика.
    const officeItem = () => {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'build-item';
      item.style.setProperty('--cat', CATEGORIES[POLITICS].color);
      const ready = this.game.worksReady && this.game.districtsReady;
      item.innerHTML =
        `<span class="build-art">${DISTRICT_ART}</span><span class="build-name">Управа</span>` +
        priceHtml(this.priceOf('district', SEAT_SIDE, SEAT_SIDE), false) +
        `<span class="build-note">Дає місту землю в радіусі ${SEAT_REACH} клітинок, поки в ній працює керівник. Кожна наступна дорожча.${ready ? '' : ' Поки сервер гри не оновлено, не будується.'}</span>`;
      item.addEventListener('click', () => {
        if (!ready) {
          this.closeModal(this.buildModal);
          this.toast('Управа поки не будується: сервер гри ще не оновлено.', true);
          return;
        }
        choose('district', SEAT_SIDE, SEAT_SIDE, 'Управа', () => this.setZoneMode(DISTRICT_MODE));
      });
      return item;
    };
    const industry = () => [
      sawmillItem(),
      workshopItem('mill', MILL_ART, 'Меле пшеницю на борошно. Усередині потрібні жорна.'),
      workshopItem('bakery', BAKERY_ART, 'Пече хліб, рибу, картоплю й м\'ясо. Усередині потрібна піч, а для неї колоди або вугілля.'),
      mineItem(),
      smithyItem(),
    ];
    let current = GROWTH;
    const select = (index: number) => {
      current = index;
      buttons.forEach((b, i) => {
        b.setAttribute('aria-selected', String(i === index));
        b.tabIndex = i === index ? 0 : -1;
      });
      if (index === LOGISTICS) list.replaceChildren(road);
      else if (index === ECONOMY) list.replaceChildren(store);
      else if (index === GROWTH) list.replaceChildren(farmItem(), portItem());
      else if (index === WAR) list.replaceChildren(barracksItem());
      else if (index === POLITICS) list.replaceChildren(officeItem());
      else if (index === INDUSTRY) list.replaceChildren(...industry());
      else {
        const empty = document.createElement('p');
        empty.className = 'build-empty';
        empty.textContent = `Будівлі категорії «${CATEGORIES[index].name}» з’являться згодом.`;
        list.replaceChildren(empty);
      }
      list.setAttribute('aria-label', CATEGORIES[index].name);
      list.style.setProperty('--cat-ring', CATEGORIES[index].ring);
    };
    tabs.append(...buttons);
    tabs.addEventListener('keydown', (e) => {
      const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!step) return;
      e.preventDefault();
      const at = buttons.findIndex((b) => b.getAttribute('aria-selected') === 'true');
      const next = (at + step + buttons.length) % buttons.length;
      select(next);
      buttons[next].focus();
    });
    this.refreshBuildList = () => select(current);
    // Opens on Ріст, with the farm.
    select(GROWTH);
  }

  private openModal(modal: HTMLElement): void {
    if (!modal.hidden) return;
    this.lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    // A hint about the map would only cover the window.
    this.toastBox.hidden = true;
    modal.hidden = false;
    modal.querySelector<HTMLElement>('[aria-selected="true"], .button.secondary, button')?.focus();
  }

  private closeModal(modal: HTMLElement): void {
    if (modal.hidden) return;
    modal.hidden = true;
    this.lastFocus?.focus({ preventScroll: true });
    this.lastFocus = null;
  }

  private async wipe(): Promise<void> {
    this.wipeConfirm.disabled = true;
    try {
      await this.game.wipe();
      this.closeModal(this.wipeModal);
      this.toast('Мапу скинуто: усі країни, ратуші й зони видалено.');
    } catch (error) {
      console.error(error);
      this.closeModal(this.wipeModal);
      this.toast('Сервер не дозволив скинути мапу.', true);
    } finally {
      this.wipeConfirm.disabled = false;
    }
  }

  private toast(text: string, error = false, ms = TOAST_MS): void {
    const box = this.toastBox;
    fillNote(box, text);
    openNote(box, false);
    box.classList.toggle('error', error);
    box.hidden = false;
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.hideToast(), ms);
  }

  private hideToast(): void {
    clearTimeout(this.toastTimer);
    this.toastBox.hidden = true;
    if (!this.refused) return;
    this.refused = null;
    this.view.refresh();
  }
}

/** How far the slider of a gift is filled: it goes from one thing to all there are. */
const giftFill = (n: number, most: number): string => (most > 1 ? (n - 1) / (most - 1) : 1).toFixed(4);

/** Puts new content in, only when it differs from what is there. */
const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const rgbCss = (c: readonly number[]) => `rgb(${c.map((v) => Math.round(v * 255)).join(' ')})`;

function fillHtml(box: HTMLElement, html: string): void {
  if (box.dataset.html === html) return;
  box.dataset.html = html;
  box.innerHTML = html;
}

/** Puts a hint or a message in its box: its short part, and the rest, shown at a tap (see foldText). */
function fillNote(box: HTMLElement, text: string): void {
  const [brief, rest] = foldText(text);
  box.querySelector('.note-brief')!.textContent = brief;
  box.querySelector('.note-rest')!.textContent = rest && ` ${rest}`;
  box.classList.toggle('foldable', rest !== '');
}

function openNote(box: HTMLElement, open: boolean): void {
  box.classList.toggle('open', open);
  const more = box.querySelector('.note-more')!;
  more.setAttribute('aria-expanded', String(open));
  more.setAttribute('aria-label', open ? 'Згорнути' : 'Показати все');
}

/** Ukrainian word for tufts of wild wheat after a number. */
function tuftsWord(n: number): string {
  const d = n % 10;
  const dd = n % 100;
  if (d === 1 && dd !== 11) return 'кущик';
  if (d >= 2 && d <= 4 && (dd < 12 || dd > 14)) return 'кущики';
  return 'кущиків';
}

/** Ukrainian word for bushes of wild potato after a number. */
function bushWord(n: number): string {
  const d = n % 10;
  const dd = n % 100;
  if (d === 1 && dd !== 11) return 'кущ';
  if (d >= 2 && d <= 4 && (dd < 12 || dd > 14)) return 'кущі';
  return 'кущів';
}

/** Ukrainian word for boulders after a number. */
function rocksWord(n: number): string {
  const d = n % 10;
  const dd = n % 100;
  if (d === 1 && dd !== 11) return 'валун';
  if (d >= 2 && d <= 4 && (dd < 12 || dd > 14)) return 'валуни';
  return 'валунів';
}

/** A tree of the kind that gives `wood`, for `n` of them: "1 дуб", "3 ялини", "5 пальм". */
function treeWord(wood: number, n: number): string {
  const [one, few, many] = wood === FIR_LOG ? ['ялина', 'ялини', 'ялин'] : wood === PALM_LOG ? ['пальма', 'пальми', 'пальм'] : ['дуб', 'дуби', 'дубів'];
  const d = n % 10;
  const dd = n % 100;
  return d === 1 && dd !== 11 ? one : d >= 2 && d <= 4 && (dd < 12 || dd > 14) ? few : many;
}


/** Building materials (see looks.ts): their names on the chips, and "built of …". */
const MATERIAL_NAMES = ['Будь-що', 'Дуб', 'Ялина', 'Пальма', 'Камінь', 'Піщаник'];
const MATERIAL_OF = ['з будь-яких колод і каміння', 'з дуба', 'з ялини', 'з пальми', 'з каменю', 'з піщанику'];
/** Where the browser keeps the material picked. */
const MATERIAL_KEY = 'build-material';
function pickedMaterial(): number {
  try {
    const m = Number(localStorage.getItem(MATERIAL_KEY));
    return Number.isInteger(m) && m >= 0 && m <= MATERIALS.length ? m : ANY_MATERIAL;
  } catch {
    return ANY_MATERIAL;
  }
}

/** What a home is called, by the land it stands on and its size: huts on grass, sandstone in the desert, ice in the tundra. */
/** What logs a home was built of (by its wood, see homeWood): "з дубових колод". */
const WOOD_NAMES = ['дубових', 'ялинових', 'пальмових'];

function homeName(b: Building, land: number, material = 0): string {
  const one = b.w === 1 && b.h === 1;
  if (!b.wood && material === 4) return one ? 'Кам’яна хатка' : 'Кам’яний будинок';
  if (!b.wood && material === 5) return 'Дім з піщанику';
  // Built of logs: by its wood.
  if (b.wood === 1) return one ? 'Дубова хатина' : 'Дубова хата';
  if (b.wood === 2) return one ? 'Ялинова хижка' : 'Ялиновий зруб';
  if (b.wood === 3) return 'Пальмова хижа';
  if (land === 2) return 'Дім з піщанику';
  if (land === 3) return one ? 'Іглу' : 'Крижане бунгало';
  return one ? 'Кругла хатина' : 'Хатина';
}

/** How long the player was away: "35 хв", "2 год 15 хв", "3 дн 4 год". */
/** Where the browser keeps a player's people and work for one of their halls. */
const townStateKey = (uid: string, hallKey: string) => `town:${uid}:${hallKey}`;

function awayText(seconds: number): string {
  const m = Math.max(1, Math.round(seconds / 60));
  if (m < 60) return `${m} хв`;
  const h = Math.floor(m / 60);
  if (h < 24) return m % 60 ? `${h} год ${m % 60} хв` : `${h} год`;
  const d = Math.floor(h / 24);
  return h % 24 ? `${d} дн ${h % 24} год` : `${d} дн`;
}

/** Ukrainian word for places (in a warehouse) after a number. */
function placesWord(n: number): string {
  const d = n % 10;
  const dd = n % 100;
  if (d === 1 && dd !== 11) return 'місце';
  if (d >= 2 && d <= 4 && (dd < 12 || dd > 14)) return 'місця';
  return 'місць';
}

/** What a warehouse window says of the room kept for a kind of thing (`q` places; in whole cells unless `mixed`, cells of several kinds of things). */
function quotaNote(q: number, mixed: boolean): string {
  if (!q) return 'Окремого місця немає: лежать на вільному.';
  if (mixed) return `Відведено ${q} ${placesWord(q)}.`;
  const n = quotaCells(q);
  return `Відведено ${q} ${placesWord(q)} (${n} ${cellsWord(n)}).`;
}

/** Ukrainian word for sacks after a number. */
/** Ukrainian word for buildings after a number. */
function buildingsWord(n: number): string {
  const d = n % 10;
  const dd = n % 100;
  if (d === 1 && dd !== 11) return 'будівля';
  if (d >= 2 && d <= 4 && (dd < 12 || dd > 14)) return 'будівлі';
  return 'будівель';
}




/** Laid road was marked for builders to take up. */
const TAKING_UP = `Будівельники розберуть дорогу.\n${UNBUILD_ROAD} с на клітинку. Проведіть дорогу по ній ще раз, щоб скасувати.`;
/** Where road may go, for a drag that marked none. */
const ROAD_WHERE =
  'Тут дорогу не прокласти.\nЇї ведуть по суші: у своїй країні поза ратушею й будинками, а за кордоном будь-куди від своєї землі чи дороги, оминаючи воду й інші країни.';
/** For a drag whose cells past the border all could not take road. */
const ROAD_REFUSED = 'Тут дорогу не прокласти.\nЗаважає вода, чужа країна, мапа ще довантажується або шлях не з’єднаний з вашою землею чи дорогою.';

function cellsWord(n: number): string {
  const d = n % 10;
  const dd = n % 100;
  if (d === 1 && dd !== 11) return 'клітинка';
  if (d >= 2 && d <= 4 && (dd < 12 || dd > 14)) return 'клітинки';
  return 'клітинок';
}

/** The same for what is given or lost: «додасть 21 клітинку». */
const cellsGot = (n: number): string => cellsWord(n).replace(/а$/, 'у');

/** Whether a cell lies under a town hall centred on `hall`. */
function onHallFootprint(cell: Cell, hall: Cell): boolean {
  const half = (HALL_SIZE - 1) / 2;
  return Math.abs(wrapDx(cell.col - hall.col)) <= half && Math.abs(cell.row - hall.row) <= half;
}

function foundErrorText(error: unknown): string {
  const code = String((error as { code?: string })?.code ?? (error as Error)?.message ?? '').toLowerCase();
  if (code.includes('permission')) {
    return 'Сервер не прийняв країну: це місце щойно зайняли, або правила бази ще не оновлені.';
  }
  if (code.includes('network') || code.includes('disconnect')) return 'Немає зв’язку із сервером. Перевірте інтернет.';
  return 'Не вдалося заснувати країну. Спробуйте ще раз.';
}

/** What was taken from a hall's reach (see takenOf); undefined where the server keeps no such count. */
interface Taken {
  felled: Uint8Array | null;
  mined: Uint8Array | null;
  dug: Uint8Array | null | undefined;
}
/** Whether two lists hold the very same things. */
const sameList = (a: readonly unknown[], b: readonly unknown[]) => a.length === b.length && a.every((v, k) => v === b[k]);
