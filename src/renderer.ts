import { CELL_DC, CELL_DR, cellIndex, landRadius, onLand, pastBorder, stepFrom } from './cells';
import {
  type BadgeSpot,
  type CellSpot,
  cellHash,
  CORNER_NE,
  CORNER_NW,
  CORNER_SE,
  CORNER_SW,
  css,
  drawArea,
  drawGroundSigns,
  drawLinkArrows,
  linkArrows,
  drawBadges,
  drawSigns,
  type SignSpot,
  drawFarms,
  drawFelling,
  drawFields,
  plantSpots,
  drawHall,
  drawHomes,
  drawStoreyMarks,
  drawStoreyShadows,
  drawHomeSites,
  drawItems,
  drawJeep,
  drawBodies,
  drawHealth,
  healthMarks,
  marksOn,
  drawPersonTag,
  type PersonNote,
  drawPeople,
  HEALTH_BAR_FROM,
  drawRoads,
  ROAD_UNDER,
  roadJoins,
  drawSawmills,
  drawWorkshops,
  drawGather,
  drawUnbuild,
  drawStores,
  drawZone,
  drawFertility,
  EDGE_E,
  EDGE_N,
  EDGE_S,
  EDGE_W,
  type FarmSpot,
  type FertilitySpot,
  type FieldSpot,
  type HomeSiteSpot,
  type HomeSpot,
  type ItemSpot,
  type ThingSpot,
  MARKED,
  type PersonSpot,
  type RegionSpot,
  type GatherSpot,
  type RoadSpot,
  roundRect,
  type SawmillSpot,
  type WorkshopSpot,
  SOWN,
  TILLED,
  TO_SOW,
  homeLook,
  TUNDRA,
  PILE_SIZE,
} from './art';
import { ANIMAL_REACH, animalSize, BAR_OVER, animalTrunk, drawAnimalMark, drawPastures, feederInside, feederShift, type FloorSpot, paintAnimal, paintPack, PACK_SHOWN, type PastureCorner, type PastureSide, type PastureSpot } from './animal-art';
import { type AnimalOrder, BUTCHER, type Caught, drivenOff, HANDS, HERD_REACH, herdRange, herdsIn, landOf, leftOf, isAbout, isPenned, isSame, llamaLook, LURE, penHealth, type PastureParts, penKey, restAt, shownFeed, type Wound, woundNow } from './animals';
import { blowStep, drawMilling, drawSmelting, drawOvenArrow, drawOvenFire, drawOvens, drawThreshing, drumStep, fireBeat, stoneStep } from './oven-art';
import { fittingIn, floorsIn, ovensIn } from './ovens';
import type { Block } from './herd-bounds';
import { type Body, HerdRoom, type Trunk } from './herd-room';
import { type Roof, roofsOver, showsUnder, underRoof } from './roofs';
import { HEALTH } from './folk';
import { roam, standingIn, wayRound, YARD, yardOf } from './herd-way';
import { HerdWalk, type Paddock } from './herd-walk';
import { markedPasture, partsIn, type Pasture, type PastureCell, pasturesOf } from './pasture';
import { bedsIn } from './beds';
import { builtStoreys } from './storeys';
import { GROUND_STACK, type Items, itemSpot, looseSpot, PILE, STACK, STORE_STACK, STRAW, WHEAT } from './items';
import { signOf } from './market';
import { FLOODED } from './underground';
import { SITE_GROUND, STORE_GROUND } from './stock';
import { Camera, type FlatView } from './camera';
import { CROP_KIND, emptySolids, type Solids } from './solids';
import { aboveShaft, boxOf, doorAlong, HALL_BOX, placeDoors, type Point, doorwayOf } from './buildings';
import { decayOf, RUINS } from './ruins';
import { oldSquare, overgrow, remains, type RuinBox, weather } from './ruin-art';
import {
  CELL_PARTS,
  COARSE_STEP,
  CODES,
  GRID_COLS,
  GRID_ROWS,
  HALL_SIZE,
  HEIGHT_LEVELS,
  MID_STEP,
  TERRITORY_FILL,
  TERRITORY_R2,
  TERRITORY_RADIUS,
} from './config';
import { Atlas, GpuAtlas } from './atlas';
import { darkness, DROWSY, hourAt } from './daytime';
import { EASEL } from './easel';
import { type Gpu, packed, type Surface, type Tex, wipe } from './gpu';
import { gpuBodies, gpuPeople, gpuPlants, gpuThings, marksBy } from './gpu-art';
import { drawNight, gpuNight, type Lamp, nightColor } from './night';
import { around, Sprites } from './sprites';
import { nearCol, type TownLayer, type TownPainter, TownTiles } from './town-tiles';
import { TreeLayer, WOOD_SHADE, WOOD_TINTS } from './forest';
import type { Cell } from './grid';
import { LandMask } from './land';
import { JEEP_SIZE, SEATS } from './jeep';
import { PERSON_RADIUS, type Post, type TownView, type Walker } from './people';
import { cellAt, doorSide, type Side } from './routes';
import { wrapDx } from './territory';
import { MAX_TREES, type Tree, treeCount, treesOn, woodCover, wrapCol } from './trees';
import { type Rock, rockCount, rocksOn } from './rocks';
import { tilesInView } from './view-tiles';
import { reachAt, reachIndex, UNBUILD } from './gather';
import { CHUNK_CELLS, chunkCorner, isWayRoad, NO_ROAD, ROAD_BUILT, roadExtent, roadOn, WAY_CHUNK, WAY_DOOMED, WAY_R, wayAtCell, type WayChunks } from './ways';
import {
  type CellRect,
  type FieldTies,
  type Building,
  FEEDER_PLAN,
  COMMERCIAL,
  FIELD,
  FIELD_SOWN,
  FIELD_TILLED,
  FIELD_TO_SOW,
  isField,
  isHome,
  isOldWork,
  isPasture,
  isRoad,
  layoutOf,
  onQuay,
  RESIDENTIAL,
  ROAD,
  WAREHOUSE,
  ZONE_CELLS,
  type ZoneGrid,
} from './zones';

// The map, drawn flat from straight above on the plain 2D canvas. The land is
// cut into small pictures of 64 × 64 samples, each sample one cell or, zoomed
// out, one cell out of a block of cells; pictures are kept and reused while
// the map moves. Countries, zones and town halls go on top of it. All that
// ground is drawn again only when the view or something on it changes; the
// people walking about, and the marks that follow the pointer, are drawn
// every frame on a second, clear canvas laid over it (phones that paint
// canvases on the processor, such as iPhones, ran hot redrawing it all).

export type Rgb = [number, number, number];

/** A town hall to draw, with its country's colours and zones. */
export interface HallDraw {
  key: string;
  /** The player's own. */
  mine?: boolean;
  col: number;
  row: number;
  /** Outer colour: the border's outer side, the hall's roof, the flag's upper half. */
  color: Rgb;
  /** Of a satellite: the colours of the country that took it, which its border and land are in. */
  lord?: { color: Rgb; inner: Rgb };
  /** Inner colour: the border's inner side, the faint fill, the dome, the flag's lower half. */
  inner: Rgb;
  zones: ZoneGrid | null;
  /** What its buildings and homes are built of (see looks.ts), if anything was picked. */
  looks?: Uint8Array | null;
  /** Its land, where an older neighbour has part of its disc or its district offices widened it (see territory.ts layLands); null or left out for the whole disc. */
  land?: Uint8Array | null;
  /** How many trees were felled on each cell of the hall's square (ZONE_CELLS), if any were. */
  felled: Uint8Array | null;
  /** How many boulders were mined on each cell of the hall's reach (see gather.ts), if any were. */
  mined?: Uint8Array | null;
  /** The trees its foresters planted (see grove.ts), if the server keeps them. */
  grove?: import('./grove').Grove | null;
  /** Saplings taken from the wild trees of each cell of its reach (see grove.ts), if the server keeps them: thirds of their crowns cut off. */
  cut?: Uint8Array | null;
  /** Which warehouse each cell of its warehouse ground belongs to (0: none), so warehouses side by side show apart. */
  stores?: Uint8Array | null;
  /** The windows its player set in its buildings, by north-west cell (see windows.ts). */
  windows?: Map<number, string> | null;
  /** The storeys of its homes, by north-west cell (see storeys.ts). */
  storeys?: Map<number, string> | null;
  /** The ovens of its bakeries, the millstones of its mills and what its farms are fitted out with, by north-west cell (see ovens.ts). */
  ovens?: Map<number, string> | null;
  /** Which farm each of its fields and pasture cells is tied to (see FieldTies). */
  ties?: FieldTies | null;
  /** Which pasture of its farm a cell is of (see PastureParts). */
  parts?: PastureParts | null;
  /** Where along their walls the doors of its working buildings of any size are, by north-west cell (see StoreData.doors). */
  doors?: Map<number, number> | null;
  /** What its player marked to gather on each cell (0: nothing), shown only to them. */
  gather?: Uint8Array | null;
  /** Road past its border (see ways.ts), chunk by chunk, if any. */
  ways?: WayChunks | null;
  /** How far its road goes from the hall, in cells along either axis (see ways.ts wayReach), when further than people walk anyway. */
  reach?: number;
}

/** A trade warehouse's board: over the cell (col, row) of its north edge, `right` cells further east; what it offers (see trade.ts) and how many deals each is good for now. */
export interface TradeSign {
  col: number;
  row: number;
  right: number;
  offers: SignSpot['offers'];
}

/** The town hall of a country that died out, and its town, fallen into ruins (see ruins.ts). */
export interface RuinDraw extends HallDraw {
  /** When it fell (server milliseconds). */
  fell: number;
}

/** A logistics link, a row of little arrows, drawn on the map (building ⇢ warehouse, source ⇢ workshop, or live pick preview). */
export interface LogisticsLink {
  fromCol: number;
  fromRow: number;
  toCol: number;
  toRow: number;
  kind: 'out' | 'in' | 'preview';
  blocked?: boolean;
}

/** A warehouse highlight and fill pill shown while picking a bind or in the logistics layer. */
export interface LogisticsStoreBadge {
  col: number;
  row: number;
  cells?: { col: number; row: number }[];
  label: string;
  fill: number;
  tied?: boolean;
  target?: boolean;
  hovered?: boolean;
}

/** A highlighted building frame and optional status pill (e.g. pick target or full yard). */
export interface LogisticsBuildingMark {
  col: number;
  row: number;
  w: number;
  h: number;
  color: string;
  label?: string;
}

/** How far the arrows of links have moved by now. */
const linkMarch = (now: number, scale: number) => (now / 1000) * 28 * scale;

/** Where a building works: its cells, its colour, and the building itself; with `links`: a line from it to each patch of its cells; `tied`: arrows from each patch to it (a farm's beds). */
export interface AreaDraw {
  cells: { col: number; row: number }[];
  color: string;
  building: { col: number; row: number; w: number; h: number };
  links?: boolean;
  tied?: boolean;
}

/** The land a border office gives, or would give: its square, the cells of it new to the city, those the city would not get ("taken": others' land), and whether it gives them now. */
export interface LandSquare {
  rect: CellRect;
  cells: { col: number; row: number }[];
  taken: { col: number; row: number }[];
  on: boolean;
}

/** Logistics links, warehouse fill badges, and building highlights drawn on the top overlay. */
export interface LogisticsOverlay {
  links: LogisticsLink[];
  stores: LogisticsStoreBadge[];
  buildings: LogisticsBuildingMark[];
}

/** What the game puts on the map besides the land itself. */
export interface Scene {
  /** The boards of trade warehouses, whoever's. */
  signs?: readonly TradeSign[];
  halls: HallDraw[];
  /** Towns of countries that died out, falling apart. */
  ruins: RuinDraw[];
  /** The server's time now (milliseconds): how far each town in ruins has fallen apart goes by it. */
  now: number;
  /** The last people of a country that died out, lying where they fell for a while (cells from the hall, as TownView.dead); null for none. */
  ruinBodies?(ruin: RuinDraw, now: number): Point[] | null;
  /** What to write over a person tapped on (their country's hall, their number); null for nothing. */
  person?(hall: string, id: number): PersonNote | null;
  /** What to write over the animal picked, with so many hit points. */
  animal?(animal: AnimalId, health: number): PersonNote;
  /** What lies in a town in ruins, left where it lay (see salvage.ts), as it is now; null for nothing. */
  ruinItems?(ruin: RuinDraw): Items | null;
  /** Where the player is about to found a country, and whether the place is free. */
  preview: { col: number; row: number; color: Rgb; inner: Rgb; valid: boolean; land?: Uint8Array | null } | null;
  /** A rectangle of cells being marked as a zone or a field (or cleared of it), in the colour of what it marks. */
  selection: (CellRect & { color: string; erase: boolean }) | null;
  /** A building being placed: its north-west cell, size in cells, and whether it fits there. */
  ghost: { col: number; row: number; w: number; h: number; valid: boolean; door?: number; doorPos?: number; limits?: { side: number; at: number }[]; adds?: LandSquare | null } | null;
  /** The land a border office picked gives its city. */
  seat?: LandSquare | null;
  /** Where fields may go while they are being marked: a rectangle of cells shown dashed. */
  reach: CellRect | null;
  /** What is known of what lies under the ground (see underground.ts), while a survey or a mine is being placed: each cell's kind (0 water; `bad`: no place for a mine), and the squares surveyed, to be, or being picked, by their middle cell and how many cells round it they reach. */
  under?: { cells: { col: number; row: number; kind: number; bad: boolean }[]; squares: { col: number; row: number; r: number; state: 'done' | 'plan' | 'pick' | 'bad' }[] } | null;
  /** How much wheat the land there would give, per cell, while fields are marked or sown: sheaves a cell, and fertility (1: ordinary). */
  fertility?: { col: number; row: number; sheaves: number; value: number }[] | null;
  /** Where a building works. */
  area: AreaDraw | null;
  /** The beds of every farm, each farm's tied to it, while all ties are shown. */
  beds?: AreaDraw[] | null;
  /** Logistics links, warehouse badges, and building marks shown on selection, while binding, or in logistics mode. */
  logistics?: LogisticsOverlay | null;
  /** Roofs on the buildings; off, the insides show and who is in them. */
  roofs: boolean;
  /** The storey of a home its window shows (see storeys.ts): its hall, its north-west cell, and the storey (1 the ground floor). */
  floor?: { hall: string; anchor: number; floor: number } | null;
  /** The bakery, mill or farm picked, or whose insides are being built: its roof is off and an arrow shows the working side of each oven, millstones or thresher; `ghost`: what is being placed on a cell of it (`what`: one of those if not given). */
  bakery?: { hall: string; anchor: number; ghost?: { k: number; side: number; valid: boolean; what?: 'oven' | 'floor'; material?: number } | null } | null;
  /** The wild animals a country caught lately (see animals.ts): their herds are that many fewer. */
  caught?(hall: HallDraw): readonly Caught[] | null;
  /** The single animals a country's people struck. */
  wounds?(hall: HallDraw): readonly Wound[] | null;
  /** What a country's player wants done with single animals (see animals.ts). */
  orders?(hall: HallDraw): readonly AnimalOrder[] | null;
  /** Full-detail land tiles to load even out of view (under the player's own country, whose people work on). */
  keep: number[];
  /** Those of a country who are off with an army or fight for its hall (see war.ts), by number: drawn with the battle, not in its town; null for nobody. */
  absent?(hall: HallDraw): ReadonlyMap<number, unknown> | null;
  /** The armies on their way and at battle now. */
  fighters?(): FighterDraw[];
  /** People have risen somewhere: what the overlay draws of it moves on every frame. */
  riot?: boolean;
  /** The people, building sites and founding jeep of a country at `now` (milliseconds), stepped forward to then. */
  town(hall: HallDraw, now: number): TownView | null;
}

export interface Palette {
  space: Rgb;
  sea: Rgb;
  grass: Rgb;
  desert: Rgb;
  tundra: Rgb;
  hover: Rgb;
}

/** Below this zoom (CSS pixels per cell) town halls are too small to draw; the overlay marks countries instead. */
export const HALLS_MIN_ZOOM = 1.5;
/** One of an army or of those who fight it: where on the map (cells), as people are drawn otherwise. */
export interface FighterDraw {
  x: number;
  y: number;
  job: number;
  load: number;
  work: boolean;
  walks: boolean;
  /** Sets their steps apart from the others'. */
  step?: number;
  alpha: number;
  health: number;
  dead: boolean;
  color: Rgb;
  inner: Rgb;
  /** One of those risen: a fist goes over them with their flag (see overlay.ts). */
  rebel?: boolean;
}

/** From this zoom (CSS pixels per cell) on, people walk the streets. */
export const PEOPLE_MIN_ZOOM = 2.5;
/** From this zoom (CSS pixels per cell) on, animals show, wild ones and those of the pens. */
const ANIMALS_MIN_ZOOM = 9;
/** Hours either side of midnight when the lamps in homes are out: everyone sleeps (see daytime.ts). */
const LAMPS_OUT = [23, 5];
/** From this zoom (CSS pixels per cell) on, working buildings carry a sign where something is wrong; closer in, it says so in words. */
const BADGES_MIN_ZOOM = 7;
const BADGE_WORDS_ZOOM = 10;
/** How dark the lines between cells are, and the fainter ones that divide each cell in parts. */
const GRID_DARK = 0.11;
const FINE_DARK = 0.027;
/** Zoom at which the lines inside the cells begin to show, and show in full. */
const FINE_FROM = 16;
const FINE_TO = 32;
const fineDark = (zoom: number, scale: number) => FINE_DARK * smoothstep(FINE_FROM * scale, FINE_TO * scale, zoom);
/** Trees show one by one from this zoom (CSS pixels per cell), fully from TREES_FULL_ZOOM. */
export const TREES_MIN_ZOOM = 4;
const TREES_FULL_ZOOM = 7;
/** From this zoom (CSS pixels per cell) trees, tufts and boulders stand in 3D, when the map draws in 3D. */
export const SOLID_TREES_ZOOM = 9;
/** Zoomed out, woods shade the land instead; the shade fades away between these zooms (CSS pixels per cell). */
const WOOD_SHADE_FROM = 5;
const WOOD_SHADE_TO = 10;

/** Work going on in a town (sites, fields, road) shows on the ground at most this often, in milliseconds: each time the whole ground is drawn again. */
const SLOW_MS = 250;
/** Samples along each side of one picture of the land. */
const PIECE = 64;
/** Pictures kept at once (about 16 KB each). */
const MAX_PIECES = 600;
/** Pictures along each side of one page of the atlas they are kept in (1024 pixels square, 4 MB). */
const ATLAS_ACROSS = 16;
/** Time per frame for painting pictures; the rest wait for the next frame and show a coarser one meanwhile. */
const BUDGET_MS = 6;
/** And for working out the rounded edges on them (see gpuCorners). */
const CORNERS_MS = 3;
/** The coarsest sampling: one sample per this many cells along each side. */
const MAX_STEP = 512;
/** Mountains above this share of the height levels are white with snow. */
const SNOW_SHARE = 0.6;
const SNOW: Rgb = [0.97, 0.98, 1.0];
const ROCK: Rgb = [0.6, 0.57, 0.54];
const SAND_ROCK: Rgb = [0.74, 0.6, 0.44];
/** Height levels per step of a mountain's terraces: each step a shade lighter than the one below. */
const TERRACE = 3;
/** The rock along the edge of a mountain range: a thick dark rim around it. */
const RIM: Rgb = [0.34, 0.31, 0.29];
const SAND_RIM: Rgb = [0.5, 0.38, 0.26];
/** Width of that rim, in samples (cells close up). */
const RIM_WIDTH = 3;
const HALF = (HALL_SIZE - 1) / 2;
const RADIUS = Math.floor(Math.sqrt(TERRITORY_R2));
/** Cells either side of a territory's middle column, for each row from the hall's row - RADIUS down. */
const SPANS = Array.from({ length: 2 * RADIUS + 1 }, (_, i) => Math.floor(Math.sqrt(TERRITORY_R2 - (i - RADIUS) ** 2)));
const landIds = new WeakMap<Uint8Array, number>();
let lastLandId = 0;
/** A number for a land mask, the same while it is the same array (0: the whole disc). */
function landId(land: Uint8Array | null | undefined): number {
  if (!land) return 0;
  if (!landIds.has(land)) landIds.set(land, ++lastLandId);
  return landIds.get(land)!;
}
/** Whether the cell (dc, dr) from a hall is its land, by its mask (see territory.ts landMask). */
function ownCell(land: Uint8Array, dc: number, dr: number): boolean {
  return onLand(land, cellIndex(dc, dr));
}

interface Piece {
  /** Its slot in the atlas of pictures. */
  slot: number;
  step: number;
  /** Position in the grid of pictures at this step (columns wrap around the world). */
  tx: number;
  ty: number;
  /** Samples it holds across and down (the last pictures of a row or column are smaller). */
  w: number;
  h: number;
  /** Land changed under it since it was painted: repaint it soon, show it meanwhile. */
  stale: boolean;
  used: number;
  /** One cell per sample, drawn by the graphics chip: the corners rounded off in it (see edgeCorners), and what version of the land they were worked out from. */
  corners?: { from: string; list: Corner[] };
  /** One cell per sample: the slot of the shade of the woods over it, drawn while zoomed out (-1 where no tree grows). */
  wood: number;
}

/** A cell's corner to round off in the colour of the cells beside it: where it is, which way the cell lies from it, and the colour (RGBA pixel). */
interface Corner {
  col: number;
  row: number;
  sx: number;
  sy: number;
  color: number;
}

/** What the graphics chip draws the map from. */
interface Chip {
  gpu: Gpu;
  /** Small things drawn many times over. */
  sprites: Sprites;
  towns: TownTiles;
  /** The ground as it was last drawn, for as long as nothing on it changes. */
  kept: Surface | null;
  /** The ground there is the one to show. */
  fresh: boolean;
  /** Where the night is put together. */
  night: Surface | null;
  /** Pictures of a part of the screen, painted whole when they change. */
  patches: Map<string, { picture: Tex; key: string; used: number }>;
  easel: CanvasRenderingContext2D;
}

/** Which part of a town drawZones draws: all of it on the plain canvas; for the graphics chip a layer of its pictures, or the plants and things between them. */
type ZonePart = TownLayer | 'all' | 'things';

/** What work under way and crops look like now on each cell of a town, by layer, and on road past its border (see townSums): 0 where nothing does. */
interface TownSums {
  floor: Int32Array;
  roofs: Int32Array;
  ways: Map<number, number>;
}

/** What shows of a town in ruins (see MapRenderer.ruinPartsOf). */
interface RuinParts {
  zones: ZoneGrid | null;
  hall: boolean;
  buildings: import('./zones').Building[];
}

const smoothstep = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * Halls whose territory, building or road may show on screen, nearest to the
 * camera first. `margin` widens the area the screen covers, in cells, and a
 * hall's own `reach` (how far its road goes) more for it.
 */
export function hallsInView<T extends { col: number; row: number; reach?: number }>(camera: Camera, halls: T[], margin: number): T[] {
  const halfW = camera.width / 2 / camera.zoom;
  const halfH = camera.height / 2 / camera.zoom;
  const found: [number, T][] = [];
  for (const hall of halls) {
    const m = Math.max(margin, (hall.reach ?? 0) + 1);
    const dx = wrapDx(hall.col + 0.5 - camera.x);
    const dy = hall.row + 0.5 - camera.y;
    if (Math.abs(dx) <= halfW + m && Math.abs(dy) <= halfH + m) found.push([dx * dx + dy * dy, hall]);
  }
  return found.sort((a, b) => a[0] - b[0]).map(([, hall]) => hall);
}

/**
 * Checksums of what the towns in view show on the ground: `now` of the
 * things lying about (what lies on each cell), the wheat by its stage and
 * the hall's door, which show at once when they change; `soon` of work under
 * way, in steps a sixty-fourth apart, and of just where each thing lies
 * (people walking by push them about all the time), which may wait a moment
 * (see SLOW_MS): the whole ground is drawn again each time.
 */
export function groundSums(views: Map<string, TownView>): { now: number; soon: number } {
  let h = 0x811c9dc5;
  const mix = (v: number) => {
    h = Math.imul(h ^ (v | 0), 0x01000193);
  };
  const step = (share: number) => Math.floor(share * 64);
  let soon = 0;
  for (const view of views.values()) {
    for (const [i, share] of view.progress) {
      mix(i);
      mix(step(share));
    }
    for (const site of view.homeSites) {
      mix(site.anchor);
      mix(site.w * 8 + site.h);
      mix(step(site.progress));
    }
    for (const [i, share] of view.wayProgress) {
      mix(i);
      mix(step(share));
    }
    const { items, things } = view;
    for (let at = 0; at < items.length; at++) {
      if (!items[at]) continue;
      mix(Math.round(things.px[at] * 64));
      mix(Math.round(things.py[at] * 64));
      mix(Math.round(things.pa[at] * 16));
    }
    mix(-1);
  }
  soon = h;
  h = 0x811c9dc5;
  for (const view of views.values()) {
    mix(view.door);
    const { items, crops } = view;
    for (let at = 0; at < items.length; at++) {
      const v = items[at];
      if (!v) continue;
      mix(at);
      mix(v);
    }
    for (let i = 0; i < crops.plants.length; i++) {
      if (!crops.plants[i] && !crops.units[i] && !crops.next[i]) continue;
      mix(i);
      mix(crops.plants[i] * 256 + crops.units[i] + 65536 * (crops.potato[i] + 2 * crops.next[i]));
      mix(Math.floor(crops.growth[i] * 3));
    }
    mix(-1);
  }
  return { now: h, soon };
}

/**
 * The side a working building's door is drawn on: its own, or for a built
 * mill, bakery or farm of the old fixed sizes the south, so that it is drawn
 * as one of any size, empty until work places are built in it (see
 * modernized in zones.ts).
 */
const doorOf = (b: Building): number | undefined => b.door ?? (!b.planned && isOldWork(b) && b.kind !== 'port' ? 2 : undefined);

/**
 * What of a town changes by itself, as its pictures show it (see
 * town-tiles.ts): a number a cell for its roads and beds (`floor`), and for
 * buildings and work on them (`roofs`), in the same steps as groundSums.
 */
function townSums(hall: HallDraw, view: TownView): TownSums {
  const floor = new Int32Array(ZONE_CELLS);
  const roofs = new Int32Array(ZONE_CELLS);
  const ways = new Map<number, number>();
  const { zones: grid, gather } = hall;
  const { crops, items } = view;
  const add = (to: Int32Array, i: number, v: number) => (to[i] = Math.imul(to[i] ^ (v + 0x9e37), 0x01000193) || 1);
  for (const [i, share] of view.progress) {
    const kind = grid?.[i] ?? 0;
    add((isRoad(kind) || isField(kind) || isPasture(kind)) && gather?.[i] !== UNBUILD ? floor : roofs, i, Math.floor(share * 64));
  }
  for (const site of view.homeSites) add(roofs, site.anchor, (site.w * 8 + site.h) * 128 + Math.floor(site.progress * 64));
  for (const [i, share] of view.wayProgress) ways.set(i, Math.floor(share * 64) + 1);
  if (grid) {
    for (let i = 0; i < ZONE_CELLS; i++) {
      if (!isField(grid[i]) || (!crops.plants[i] && !crops.units[i] && !crops.next[i])) continue;
      add(floor, i, crops.plants[i] * 256 + crops.units[i] + 65536 * (crops.potato[i] + 2 * crops.next[i] + 4 * Math.floor(crops.growth[i] * 3)));
    }
    // The stones and logs brought for what is to be built inside, and what lies in a farm's feeders there.
    if (hall.ovens?.size) {
      for (const b of layoutOf(grid).buildings) {
        if (b.kind === 'home') {
          if (hall.ovens.has(b.anchor)) for (const i of b.cells) for (let n = 0; n < STACK && items[i * STACK + n]; n++) add(roofs, b.anchor, items[i * STACK + n] * 16 + n);
          continue;
        }
        const floors = floorsIn(b, hall.ovens);
        for (const { k, state } of [...ovensIn(b, hall.ovens), ...floors]) {
          if (state !== 'plan') continue;
          const i = b.cells[k];
          for (let n = 0; n < STACK && items[i * STACK + n]; n++) add(roofs, b.anchor, items[i * STACK + n] * 16 + n);
        }
        for (const pen of (floors.some((f) => f.feeder) && view.posts.find((q) => q.anchor === b.anchor)?.pens) || []) {
          const { straw, sheaves } = shownFeed(pen);
          add(roofs, pen.key, straw * 1024 + sheaves);
        }
      }
    }
  }
  return { floor, roofs, ways };
}

const byKey = (a: HallDraw, b: HallDraw) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);

/** How far a building reaches past its north-west cell, and what is drawn past its cell, at most (cells): pictures show what is that near them. */
const BUILDING_REACH = 5;
const DRAWN_PAST = 1;

/** Whether a point (in cells from the hall's own) is within a building. */
const insideOf = (b: Building, x: number, y: number) => x > b.dc && y > b.dr && x < b.dc + b.w && y < b.dr + b.h;

/** How far the trim along a roof's edge comes out past its walls, and how far to each side of the middle of a door an animal may be going through it (cells). */
const EAVES = 0.025;
const DOOR_REACH = 0.3;

/** The cells round one: north, east, south, west. */
const AROUND = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

/** One of a farm's pastures as the map shows it: its cells, those still to be fenced too, where the farm's wall is open between them, and where its animals go. */
interface FarmPasture {
  farm: Building;
  /** What its animals are kept under (see penKey). */
  key: number;
  cells: (PastureCell & { planned: boolean })[];
  gaps: { k: number; side: number }[];
  pasture: Pasture | null;
}

/** An animal on the map, in cells from the camera's own columns: its kind (and its kin's look, see llamaLook), size, turn, and the things on its back. */
interface Beast {
  x: number;
  y: number;
  turn: number;
  species: number;
  kin: number;
  size: number;
  alpha: number;
  load: number;
  more: number;
  /** The same from frame to frame, and the pasture that keeps it (see herd-room.ts). */
  name: string;
  field?: Body['field'];
  passing?: boolean;
  stays?: boolean;
  blocks?: readonly Block[];
  /** The ground its body takes up (see herd-room.ts). */
  trunk?: Trunk;
  /** What a tap on it picks (none for those with somebody), and what the player wants done with it. */
  who?: AnimalId;
  mark?: AnimalMark;
  /** Its hit points, 0 to HEALTH. Left out: whole. */
  health?: number;
}

/** One animal the player can pick on the map: a wild one by its herd's square and number in it, or one on a farm's pasture (by the hall and the pasture's key, see penKey), and whether that is grown up. */
export type AnimalId = { key: string; species: number; kin: number } & ({ wild: { sx: number; sy: number; k: number } } | { wild: null; hall: string; anchor: number; grown: boolean; /** Where it was struck, if it was. */ struck?: { x: number; y: number } });
/** To be killed, or to be lured. */
type AnimalMark = 'kill' | 'lure';
/** What is left of hit points less what blows took. */
const lessBy = (health: number | undefined, hurt = 0) => (hurt ? Math.max(0, (health ?? HEALTH) - hurt) : health);
/** The ones of a pasture that wait to be slaughtered, and what was struck off each: as told by those at it now, else as counted last. */
function struckOn(pen: NonNullable<Post['pens']>[number], orders: readonly AnimalOrder[], walkers: readonly Walker[]): Pick<Paddock, 'marks' | 'wounds'> {
  const marks: NonNullable<Paddock['marks']>[number][] = orders.flatMap((o) => (o.kind === BUTCHER && o.pen === pen.key ? [o] : []));
  const wounds = new Map(pen.wounds.map((w) => [`${w.x}/${w.y}`, w]));
  for (const { victim: v } of walkers) {
    if (v?.pen !== pen.key) continue;
    if (!marks.some((m) => m.x === v.x && m.y === v.y)) marks.push({ x: v.x, y: v.y, own: true });
    if (v.health !== undefined) wounds.set(`${v.x}/${v.y}`, { x: v.x, y: v.y, hurt: penHealth(pen) - v.health });
  }
  return { marks, wounds: [...wounds.values()].filter((w) => w.hurt > 0) };
}
/** How far somebody who strikes throws themselves at the animal (cells), for how much of the time between blows, and how near to it they are then. */
const LUNGE = 0.13;
const LUNGES = 0.22;
const STRIKES_AT = 0.7;
/** Where that has them at a moment (seconds), from where they stand: furthest just as the blow lands. */
function lunge(w: Walker, now: number): [number, number] {
  const at = w.victim ?? w.prey;
  if (at?.health === undefined) return [0, 0];
  const [dx, dy] = [at.x - w.x, at.y - w.y];
  const far = Math.hypot(dx, dy);
  const beat = (now / HANDS.every) % 1;
  const out = 1 - Math.min(beat, 1 - beat) / LUNGES;
  if (far > STRIKES_AT || far < 1e-3 || out <= 0) return [0, 0];
  return [(dx / far) * LUNGE * out, (dy / far) * LUNGE * out];
}
const wildKey = (sx: number, sy: number, k: number) => `wild/${sx}/${sy}/${k}`;
/** How near its body a tap picks an animal (CSS pixels): with a mouse or whatever else is there, and with a finger, which hides what it aims at. */
export const TAP_NEAR = 7;
export const FINGER_NEAR = 22;

/** Cells drawn past the edges of the screen when the camera leans: what stands there may rise into view. */
const SOLID_MARGIN = 3;
const IDENTITY: readonly number[] = [1, 0, 0, 1, 0, 0];

/** A camera looking straight down at the flat view of the map (see Camera.flatView). */
function flatCamera(eye: Camera, view: FlatView): Camera {
  const camera = new Camera(eye.cols, eye.rows);
  camera.x = view.x;
  camera.y = view.y;
  camera.zoom = eye.zoom;
  camera.width = view.width;
  camera.height = view.height;
  return camera;
}

export class MapRenderer {
  /** Size of the flat map being drawn (device pixels), and how it lies on the screen (see Camera.flatView). */
  private vw = 1;
  private vh = 1;
  private base: [number, number, number, number, number, number] = [1, 0, 0, 1, 0, 0];
  /** Buildings, trees and people stand on the map in 3D (see world3d.ts): the flat map leaves them out and lists them instead. */
  solid = false;
  /** The bakery shown with its roof off (see Scene.bakery). */
  private bakery: Scene['bakery'] = null;
  /** The storey of a home its window shows (see Scene.floor). */
  private floor: { hall: string; anchor: number; floor: number } | null = null;
  /** The people as last drawn, big enough to tap on: where (CSS pixels), and the one tapped on (see tapPerson). */
  private tappable: { hall: string; id: number; x: number; y: number; r: number }[] = [];
  private tapped: { hall: string; id: number } | null = null;
  /** The one tapped on, where they were just drawn: how they are is written over everything else. */
  private tag: { spot: PersonSpot; r: number } | null = null;
  /** Where the animals that go with people are, by country and person: each follows a little behind. */
  /** The pastures of the countries drawn, with what they were worked out from (see pasturesOf). */
  private readonly pastures = new Map<string, { by: unknown[]; list: FarmPasture[] }>();
  /** The animals as last drawn that can be picked: where (CSS pixels, and cells), and how much ground they take up. */
  /** Where the signs over working buildings and the boards of trade warehouses were last drawn (CSS pixels), and the building's cell under each. */
  private boards: { x: number; y: number; w: number; h: number; col: number; row: number }[] = [];
  private beastSpots: (AnimalId & { x: number; y: number; r: number; col: number; row: number; turn: number; trunk: Trunk; mark?: AnimalMark; health?: number })[] = [];
  /** The animal picked (its key): a ring shows round it. It may have another key once it was drawn (another of its herd is gone), or none (it is gone itself). */
  pickedAnimal: string | null = null;
  /** How the animals in view keep out of each other. */
  private readonly herdRoom = new HerdRoom();
  private readonly herdWalk = new HerdWalk();
  /** What stands on the map, as last listed (see solid). */
  readonly solids: Solids = emptySolids();
  /** Set by the owner: asks for one more frame, for work spread over several frames. */
  onRedraw: () => void = () => {};
  /** The last frame showed people, who keep walking: draw again soon. */
  animating = false;
  /** The canvas being drawn on: the ground, or the one over it. */
  private ctx: CanvasRenderingContext2D;
  /** The map itself: land, trees, countries, buildings and things lying about. */
  private readonly ground: CanvasRenderingContext2D;
  /** Over it, clear but for the people, the jeep, tags, and the marks that follow the pointer. */
  private readonly over: CanvasRenderingContext2D;
  /** What the ground was last drawn from, the state of the towns on it then (see groundSums), and when. */
  private groundKey: unknown[] = [];
  /** The countries, and towns in ruins, on screen: one country's road joins up with theirs. */
  private roadHalls: readonly HallDraw[] = [];
  private roadRuins: readonly HallDraw[] = [];
  private groundNow = 0;
  private groundSoon = 0;
  private groundAt = 0;
  /** Land or trees were left half painted, or the canvas was cleared: draw the ground again next frame. */
  private dirty = true;
  private readonly pieces = new Map<string, Piece>();
  private atlas: Atlas | GpuAtlas = new Atlas(PIECE, ATLAS_ACROSS);
  private readonly image = new ImageData(PIECE, PIECE);
  private readonly pixels = new Uint32Array(this.image.data.buffer);
  private readonly woodImage = new ImageData(PIECE, PIECE);
  private readonly woodPixels = new Uint32Array(this.woodImage.data.buffer);
  private trees: TreeLayer;
  /** The graphics chip, when it draws the map (see useGpu). */
  private chip: Chip | null = null;
  /** Device pixels per cell the ground was last drawn at. */
  private lastZoom = 0;
  /** The people and work of the countries on screen this frame, and what changes in them (see townSums). */
  private views: Map<string, TownView> = new Map();
  private readonly sums = new Map<string, TownSums>();
  private sumsFrom: HallDraw[] | null = null;
  /** Device pixels per CSS pixel this frame. */
  private scaleNow = 1;
  /** The countries of this frame's scene, for the pictures of their towns. */
  private scene: Scene | null = null;
  private stages: number[] = [];
  /** What the marks over the map were last drawn from, when only that decides them; null when they have to be drawn every frame. */
  private topKey: unknown[] | null = null;
  /** Set by the owner: the labels it draws over the map after `render` (see drewTop). */
  labels: unknown = null;
  /** Whether the last frame drew the marks over the map again, so that the labels have to be too. */
  drewTop = true;
  private readonly rows = Array.from({ length: 7 }, () => new Uint8Array(PIECE + 6));
  private readonly colors = new Uint32Array(256);
  /** Colours of mountain cells on the edge of their range. */
  private readonly rimColors = new Uint32Array(256);
  /** Colours of mountain cells in the shadow of a higher terrace to the north or west. */
  private readonly shadeColors = new Uint32Array(256);
  private colorsKey = '';
  private frame = 0;
  /** Which side each town hall's door is on, worked out from the land around it. */
  private readonly doors = new Map<string, { col: number; row: number; version: number; side: Side; land: Uint8Array | null }>();
  /** Trees on a cell, worked out again for each tree being felled, and boulders for each being mined. */
  private readonly fellTrees: Tree[] = [];
  private readonly mineRocks: Rock[] = [];
  /** A town in ruins is drawn here first, to weather it (see ruin-art.ts), then laid on the map. */
  private ruinCanvas: HTMLCanvasElement | null = null;
  /** What shows of each town in ruins (none of it under a living country), kept while that stays the same. */
  private readonly ruinParts = new Map<string, { zones: ZoneGrid | null; near: string; parts: RuinParts }>();

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly top: HTMLCanvasElement,
    private readonly land: LandMask,
  ) {
    this.herdWalk.onRenumbered = (herd, gone, last) => {
      if (this.pickedAnimal === `wild/${herd}/${gone}`) this.pickedAnimal = null;
      else if (this.pickedAnimal === `wild/${herd}/${last}`) this.pickedAnimal = `wild/${herd}/${gone}`;
    };
    const ctx = canvas.getContext('2d', { alpha: false });
    const over = top.getContext('2d');
    if (!ctx || !over) throw new Error('Canvas 2D is not available');
    this.ctx = this.ground = ctx;
    this.over = over;
    this.trees = new TreeLayer(land);
  }

  /** Has the graphics chip draw the map, on its own canvas over the plain one, or (null) the plain canvas again. */
  useGpu(gpu: Gpu | null): void {
    const { width, height } = this.top;
    this.pieces.clear();
    this.atlas = gpu ? new GpuAtlas(gpu, PIECE, ATLAS_ACROSS) : new Atlas(PIECE, ATLAS_ACROSS);
    this.trees = new TreeLayer(this.land, gpu);
    const easel = gpu && document.createElement('canvas').getContext('2d', EASEL);
    this.chip = gpu && easel ? { gpu, sprites: new Sprites(gpu), towns: new TownTiles(gpu, this.townPainter), kept: null, fresh: false, night: null, patches: new Map(), easel } : null;
    // The canvas not in use holds no memory.
    this.canvas.width = this.canvas.height = 1;
    this.sizeTo(width, height);
    this.dirty = true;
    this.topKey = null;
  }

  resize(cssWidth: number, cssHeight: number, pixelRatio: number): void {
    this.sizeTo(Math.max(1, Math.round(cssWidth * pixelRatio)), Math.max(1, Math.round(cssHeight * pixelRatio)));
  }

  private sizeTo(width: number, height: number): void {
    for (const c of [this.chip?.gpu.canvas ?? this.canvas, this.top]) {
      if (c.width === width && c.height === height) continue;
      c.width = width;
      c.height = height;
      this.dirty = true;
      this.topKey = null;
    }
  }

  /** Some of the land or trees on screen are still to be painted (stand-ins show meanwhile). */
  get painting(): boolean {
    return this.dirty;
  }

  /** Draw the ground again next frame, whatever changed (its canvas may have been lost). */
  invalidate(): void {
    this.dirty = true;
    this.topKey = null;
    // What the graphics chip holds it either keeps or loses whole, and says so.
    if (this.chip) return;
    // The pages of the land's pictures may have lost theirs too.
    for (const piece of this.pieces.values()) piece.stale = true;
  }

  /** The letters the map is written in have loaded: paints again what holds some. */
  lettersLoaded(): void {
    this.dirty = true;
    this.topKey = null;
    this.chip?.towns.repaint();
  }

  render(eye: Camera, hover: Cell | null, selected: Cell | null, palette: Palette, scene: Scene, now = Date.now()): void {
    const started = performance.now();
    const scale = this.top.width / eye.width; // device pixels per CSS pixel
    // The map is drawn as seen straight from above, over all the ground the
    // screen shows (and a little more, for what stands tall at its edges),
    // then laid on the screen as the camera leans and turns.
    const { view, transform } = eye.flatView(eye.flat ? 0 : SOLID_MARGIN);
    const camera = flatCamera(eye, view);
    this.vw = Math.max(1, Math.round(view.width * scale));
    this.vh = Math.max(1, Math.round(view.height * scale));
    const [a, b, c, d, e, f] = transform;
    this.base = [a, b, c, d, e * scale, f * scale];
    const canvas = { width: this.vw, height: this.vh };
    const zoom = camera.zoom * scale; // device pixels per cell
    this.scaleNow = scale;
    const { chip } = this;
    // Whole device pixels at a time, so that pictures painted once fit the screen exactly wherever it is.
    if (chip) {
      camera.x = (Math.round(camera.x * zoom - this.vw / 2) + this.vw / 2) / zoom;
      camera.y = (Math.round(camera.y * zoom - this.vh / 2) + this.vh / 2) / zoom;
    }
    this.animating = false;
    this.floor = scene.floor ?? null;
    this.bakery = scene.bakery ?? null;
    const inView = tilesInView(camera, scale);
    this.land.want(scene.keep.length ? [...inView, ...scene.keep] : inView);

    // Position (device pixels on the flat map) of a world point; columns are taken
    // relative to the camera, so the copy across the date line nearest to it.
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    const X = (col: number) => cx + (col - camera.x) * zoom;
    const Y = (row: number) => cy + (row - camera.y) * zoom;
    const near = (col: number) => X(camera.x + wrapDx(col - camera.x));

    // As far as people may walk past the border, or further along a hall's road, and its people with it.
    const halls = hallsInView(camera, scene.halls, WAY_R + 1);
    // Towns in ruins, and how far each has fallen apart.
    const ruins = scene.ruins.length ? hallsInView(camera, scene.ruins, WAY_R + 1) : [];
    const stages = ruins.map((ruin) => decayOf((scene.now - ruin.fell) / 1000));
    // Whose road another country's road may join up with.
    this.roadHalls = halls;
    this.roadRuins = ruins;
    // People and building work in the countries on screen, close enough to see them, stepped forward to now.
    const views = new Map<string, TownView>();
    if (camera.zoom >= PEOPLE_MIN_ZOOM) {
      for (const hall of halls) {
        const reach = (Math.max(WAY_R, hall.reach ?? 0) + 2) * zoom;
        const x = near(hall.col);
        const y = Y(hall.row);
        if (x + reach < 0 || y + reach < 0 || x - reach > canvas.width || y - reach > canvas.height) continue;
        const view = scene.town(hall, now);
        if (!view) continue;
        views.set(hall.key, view);
        this.animating = true;
      }
    }

    // The ground again only when the view moved, the data behind it changed, or the work in a town changed what lies on it.
    const preview = scene.preview;
    const key = [
      camera.x,
      camera.y,
      camera.zoom,
      canvas.width,
      canvas.height,
      ...this.base,
      this.solid,
      palette,
      scene.halls,
      scene.roofs,
      this.floor?.hall,
      this.floor?.anchor,
      this.floor?.floor,
      this.bakery?.hall,
      this.bakery?.anchor,
      this.land.version,
      preview?.col ?? -1,
      preview?.row ?? -1,
      preview?.valid,
      ...(preview ? [...preview.color, ...preview.inner] : []),
      scene.ruins,
      ...stages,
      // Things picked up in ruins go at once.
      ...ruins.map((ruin) => thingCount(scene.ruinItems?.(ruin))),
    ];
    const sums = groundSums(views);
    const moved = sums.now !== this.groundNow || (sums.soon !== this.groundSoon && started - this.groundAt >= SLOW_MS);
    this.views = views;
    this.scene = scene;
    this.stages = stages;
    let drawn = false;
    if (
      this.dirty ||
      moved ||
      key.length !== this.groundKey.length ||
      key.some((v, i) => v !== this.groundKey[i])
    ) {
      this.dirty = false;
      this.groundKey = key;
      this.groundNow = sums.now;
      this.groundSoon = sums.soon;
      this.groundAt = started;
      this.ctx = this.ground;
      if (chip) {
        if (moved || this.sumsFrom !== scene.halls || halls.some((h) => views.has(h.key) && !this.sums.has(h.key))) {
          this.sums.clear();
          this.sumsFrom = scene.halls;
          for (const hall of halls) {
            const view = views.get(hall.key);
            if (view) this.sums.set(hall.key, townSums(hall, view));
          }
        }
        this.showGround(chip, () => this.gpuGround(chip, camera, palette, scene, halls, views, started, scale, zoom, X, Y, near, ruins), false);
        drawn = true;
      } else this.drawGround(camera, palette, scene, halls, views, started, scale, zoom, X, Y, near, ruins, stages);
    }
    if (chip && !drawn) this.showGround(chip, () => this.gpuGround(chip, camera, palette, scene, halls, views, started, scale, zoom, X, Y, near, ruins), true);
    // The last people of a town just fallen, where they lie.
    const bodies: Point[] = [];
    if (camera.zoom >= PEOPLE_MIN_ZOOM && scene.ruinBodies) {
      for (const ruin of ruins) {
        const dead = scene.ruinBodies(ruin, now);
        if (!dead) continue;
        for (const [x, y] of dead) bodies.push([near(ruin.col) + x * zoom, Y(ruin.row) + y * zoom]);
      }
    }

    // Over it, everyone where they are now, and what follows the pointer.
    this.ctx = this.over;
    const { ctx } = this;
    const clear = () => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, this.top.width, this.top.height);
      ctx.setTransform(...this.base);
    };
    if (!chip) clear();
    this.tappable.length = 0;
    this.tag = null;
    if (views.size) this.drawFires(halls, views, zoom, scale, near, Y, now, scene.roofs);
    // Under the people, so that the arrow does not hide the baker at his oven.
    if (scene.bakery) this.showBakery(halls, zoom, scale, near, Y);
    let hurt: Beast[] = [];
    if (camera.zoom >= ANIMALS_MIN_ZOOM) {
      const roofs = scene.roofs ? this.roofsOf(halls, views) : [];
      const beasts = this.beasts(camera, halls, ruins, views, scene).filter((b) => showsUnder(roofs, b));
      this.drawAnimals(beasts, zoom, scale, near, Y);
      this.beastSpots = beasts.flatMap((b) => (b.who && b.trunk ? [{ ...b.who, x: near(b.x) / scale, y: Y(b.y) / scale, r: (Math.max(b.trunk.front, -b.trunk.back) + b.trunk.r) * (zoom / scale), col: b.x, row: b.y, turn: b.turn, trunk: b.trunk, mark: b.mark, health: b.health }] : []));
      if (!this.solid) this.coverAnimals(roofsOver(roofs, beasts), camera, zoom, near, Y);
      hurt = beasts.filter((b) => b.health !== undefined && b.health < HEALTH && !this.solid && !underRoof(roofs, b));
    }
    else {
      this.beastSpots = [];
      if (this.solid) this.solids.beasts = [];
    }
    const marked = this.beastSpots.filter((b) => b.mark || b.key === this.pickedAnimal);
    const fighters = camera.zoom >= PEOPLE_MIN_ZOOM ? (scene.fighters?.() ?? []) : [];
    if (fighters.some((f) => !f.dead)) this.animating = true;
    if (views.size || bodies.length || fighters.length) this.drawPeople(halls, views, zoom, scale, near, Y, now, scene.roofs, bodies, fighters, (hall) => scene.absent?.(hall) ?? null);
    if (hurt.length) this.drawHurt(hurt, zoom, scale, near, Y);
    this.drawNight(camera, scene.now / 1000, halls, views, zoom, scale, near, Y);
    const badges = views.size && camera.zoom >= BADGES_MIN_ZOOM ? this.badgeSpots(halls, views, [hover, selected], zoom, scale, near, Y) : [];
    const signs = scene.signs?.length && camera.zoom >= BADGES_MIN_ZOOM ? this.signSpots(scene.signs, zoom, scale, near, Y) : [];
    const signSize = Math.max(11, Math.min(26, camera.zoom * 0.5)) * scale;
    const felling = views.size && camera.zoom >= TREES_MIN_ZOOM ? this.fellingSpots(views, zoom, near, Y) : [];
    if (chip) {
      chip.gpu.setAlpha(1);
      this.dropPatches(chip);
      // Tags and marks, on the plain canvas over it, only when they change.
      const still = !scene.riot && !scene.area && !scene.beds?.length && !scene.logistics && !scene.reach && !scene.under && !scene.fertility?.length && !scene.selection && !scene.ghost && !scene.seat && !this.tag && !marked.length;
      const top: unknown[] | null = still
        ? [camera.x, camera.y, camera.zoom, this.vw, this.vh, palette, this.labels, hover?.col, hover?.row, selected?.col, selected?.row, ...badges.flatMap((b) => [b.x, b.y, b.crew?.workers, b.crew?.want, b.sign?.text]), ...signs.flatMap((s) => [s.x, s.y, ...s.offers.flatMap((o) => [o.gk, o.gn, o.wk, o.wn, o.deals])]), ...felling.flatMap((f) => [f.x, f.y, Math.round(f.share * 200), f.stone])]
        : null;
      const known = this.topKey;
      this.drewTop = !top || !known || top.length !== known.length || top.some((v, i) => v !== known[i]);
      this.topKey = top;
      if (!this.drewTop) return;
      clear();
    }
    const tags = drawBadges(ctx, badges, scale, camera.zoom >= BADGE_WORDS_ZOOM);
    const boards = drawSigns(ctx, signs, signSize);
    this.boards = [...tags.map((box, k) => ({ box, at: badges[k] })), ...boards.map((box, k) => ({ box, at: signs[k] }))].flatMap(({ box: b, at }) =>
      b ? [{ x: b.x / scale, y: b.y / scale, w: b.w / scale, h: b.h / scale, col: at.col, row: at.row }] : [],
    );
    for (const f of felling) drawFelling(ctx, f.x, f.y, zoom, scale, f.share, f.stone);
    for (const b of marked) drawAnimalMark(ctx, b.x * scale, b.y * scale, b.r * scale, scale, b.key === this.pickedAnimal, b.mark);
    for (const beds of scene.beds ?? []) {
      // The farm picked has its own drawn below.
      const at = scene.area?.tied ? scene.area.building : null;
      if (at?.col !== beds.building.col || at.row !== beds.building.row) this.drawArea(beds, zoom, scale, near, Y, now);
    }
    if (scene.area) this.drawArea(scene.area, zoom, scale, near, Y, now);
    if (scene.beds?.length || (scene.area?.tied && scene.area.cells.length)) this.animating = true;
    if (scene.logistics) {
      this.drawLogistics(scene.logistics, zoom, scale, near, Y, now);
      if (scene.logistics.links.length) this.animating = true;
    }
    if (scene.under) this.drawUnder(scene.under, zoom, scale, near, Y);
    if (scene.reach) this.drawReach(scene.reach, zoom, scale, near, Y);
    if (scene.fertility?.length) this.drawFertility(scene.fertility, zoom, scale, near, Y);
    if (scene.selection) this.drawSelection(scene.selection, zoom, scale, near, Y);
    if (scene.seat) this.drawLandSquare(scene.seat, zoom, scale, near, Y);
    if (scene.ghost?.adds) this.drawLandSquare(scene.ghost.adds, zoom, scale, near, Y);
    if (scene.ghost) this.drawGhost(scene.ghost, zoom, scale, near, Y);
    // The cell tapped (its card shows below) keeps a light frame, as the cell under the pointer has.
    if (selected) this.outline(near(selected.col), Y(selected.row), zoom, scale, 2.5, css(palette.hover, 0.95));
    if (hover) this.outline(near(hover.col), Y(hover.row), zoom, scale, 2, css(palette.hover, 0.85));
    // Set as the people are drawn (which the compiler cannot see).
    const tag = this.tag as { spot: PersonSpot; r: number } | null;
    const picked = this.pickedAnimal === null ? undefined : this.beastSpots.find((b) => b.key === this.pickedAnimal);
    if (picked && scene.animal) {
      const r = PERSON_RADIUS * zoom;
      drawPersonTag(ctx, { x: picked.x * scale, y: picked.y * scale, size: (picked.r * scale) / r }, r, scale, scene.animal(picked, picked.health ?? HEALTH), this.vw);
    }
    if (tag && this.tapped) {
      const note = scene.person?.(this.tapped.hall, this.tapped.id);
      if (note) drawPersonTag(ctx, tag.spot, tag.r, scale, note, this.vw);
    }
  }

  /** Shows the ground: drawn straight on the screen while it changes, and once it stays the same (`still`) from a picture of it. */
  private showGround(chip: Chip, draw: () => void, still: boolean): void {
    const { gpu } = chip;
    const { width, height } = gpu.canvas;
    if (!still) {
      chip.fresh = false;
      gpu.drawOn(null);
      draw();
      return;
    }
    if (chip.kept && (chip.kept.width !== width || chip.kept.height !== height)) {
      gpu.freeSurface(chip.kept);
      chip.kept = null;
      chip.fresh = false;
    }
    if (!chip.fresh) {
      chip.kept ??= gpu.surface(width, height);
      gpu.drawOn(chip.kept);
      draw();
      chip.fresh = !this.dirty;
    }
    gpu.drawOn(null);
    gpu.clear(0, 0, 0, 0);
    gpu.image(chip.kept!, 0, 0, width, height, width / 2, height / 2, width, height);
  }

  /** The map under the people, by the graphics chip: as drawGround draws it. */
  private gpuGround(
    chip: Chip,
    camera: Camera,
    palette: Palette,
    scene: Scene,
    halls: HallDraw[],
    views: Map<string, TownView>,
    started: number,
    scale: number,
    zoom: number,
    X: (c: number) => number,
    Y: (r: number) => number,
    near: (c: number) => number,
    ruins: RuinDraw[],
  ): void {
    const { gpu, sprites, towns } = chip;
    const { vw: width, vh: height } = this;
    this.frame++;
    this.updateColors(palette);
    this.markStale();
    // While the map zooms pictures are stretched; at rest they are painted at just its size.
    const rests = zoom === this.lastZoom;
    this.lastZoom = zoom;
    let waits = !rests;
    // See-through nowhere: the alpha is where shades are noted down (see Gpu.shadeDone).
    gpu.clear(...palette.space, 0);
    this.drawLand(camera, zoom, X, Y, 1 - smoothstep(WOOD_SHADE_FROM * scale, WOOD_SHADE_TO * scale, zoom));
    this.gpuCorners(gpu, camera, zoom, scale, X, Y);
    const lines = smoothstep(4 * scale, 10 * scale, zoom);
    if (lines > 0) {
      // Only over the map, not past the poles.
      const top = Math.max(0, Y(0));
      const col = Math.floor(camera.x);
      const row = Math.floor(camera.y);
      gpu.grid(0, top, width, Math.min(height, Y(GRID_ROWS)) - top, X(col), Y(row), zoom, scale, GRID_DARK * lines, fineDark(zoom, scale));
    }
    const treeAlpha = smoothstep(TREES_MIN_ZOOM * scale, TREES_FULL_ZOOM * scale, zoom);
    if (treeAlpha > 0) {
      const until = Math.max(performance.now() + 3, started + 9);
      const forest = ruins.length ? [...halls, ...ruins] : halls;
      if (this.trees.draw(this.over, camera, width, height, zoom, treeAlpha, forest, X, Y, this.frame, until)) waits = true;
    }
    if (TERRITORY_RADIUS * camera.zoom >= 4) {
      if (towns.update(camera, width, height, zoom, rests, Math.max(performance.now() + 3, started + 12))) waits = true;
      sprites.at(zoom, rests);
      towns.draw('floor', X, Y);
      for (const hall of halls) this.drawZones(hall, views.get(hall.key) ?? null, zoom, scale, near, Y, !scene.roofs, -1, 'square', 'things');
      towns.draw('roofs', X, Y);
      if (scene.ruinItems) for (const ruin of ruins) this.drawRuinItems(scene.ruinItems(ruin), near(ruin.col), Y(ruin.row), zoom, scale);
      towns.draw('halls', X, Y);
    }
    const { preview } = scene;
    if (preview) {
      const border = Math.min(3.5 * scale, Math.max(2, 0.14 * zoom));
      const key = JSON.stringify([preview.col, preview.row, preview.valid, preview.color, preview.inner, camera.x, camera.y, zoom, width, height, this.land.version]);
      this.onPatch('preview', key, near(preview.col + 0.5), Y(preview.row + 0.5), (RADIUS + 2) * zoom, () => {
        this.drawPreview(preview, camera.zoom, zoom, border, near, Y);
        this.drawPreviewHall(preview, camera.zoom, zoom, near, Y);
      });
    }
    gpu.flush();
    if (waits) this.later();
  }

  /** The rounded edges of areas of one colour (see smoothEdges), by the graphics chip. */
  private gpuCorners(gpu: Gpu, camera: Camera, zoom: number, scale: number, X: (c: number) => number, Y: (r: number) => number): void {
    const alpha = smoothstep(2.5 * scale, 3.5 * scale, zoom);
    if (alpha <= 0) return;
    const halfW = this.vw / 2 / zoom;
    const halfH = this.vh / 2 / zoom;
    const across = GRID_COLS / PIECE;
    const from = `${this.land.version}/${this.colorsKey}`;
    const round = zoom * 0.35;
    const until = performance.now() + CORNERS_MS;
    let waiting = false;
    for (let ty = Math.max(0, Math.floor((camera.y - halfH) / PIECE)); ty * PIECE < Math.min(GRID_ROWS, camera.y + halfH); ty++) {
      for (let tx = Math.floor((camera.x - halfW) / PIECE); tx * PIECE < camera.x + halfW; tx++) {
        const wrapped = ((tx % across) + across) % across;
        const piece = this.pieces.get(`1/${wrapped}/${ty}`);
        if (!piece) continue;
        if (piece.corners?.from !== from) {
          // Working them out is slow too: once out of time, the old ones (or none) will do until the next frame.
          if (performance.now() > until) waiting = true;
          else piece.corners = { from, list: this.edgeCorners(wrapped * PIECE, ty * PIECE, piece.w, piece.h) };
        }
        if (!piece.corners) continue;
        const shift = (tx - wrapped) * PIECE;
        for (const c of piece.corners.list) {
          const x = X(c.col + shift);
          const y = Y(c.row);
          if (x < -zoom || y < -zoom || x > this.vw + zoom || y > this.vh + zoom) continue;
          gpu.corner(x, y, c.sx, c.sy, round, packed(c.color & 255, (c.color >>> 8) & 255, (c.color >>> 16) & 255, alpha));
        }
      }
    }
    if (waiting) this.later();
  }

  /**
   * Has `draw` paint something with the plain canvas on the square `reach`
   * round (x, y) of the screen, and the graphics chip lay it there: a picture
   * called `name`, painted again only when `key` changes (null: every time).
   * Without the chip it is painted straight on the map.
   */
  private onPatch(name: string, key: string | null, x: number, y: number, reach: number, draw: () => void): void {
    const { chip } = this;
    if (!chip) {
      draw();
      return;
    }
    const x0 = Math.max(0, Math.floor(x - reach));
    const y0 = Math.max(0, Math.floor(y - reach));
    const w = Math.min(this.vw, Math.ceil(x + reach)) - x0;
    const h = Math.min(this.vh, Math.ceil(y + reach)) - y0;
    if (w <= 0 || h <= 0) return;
    let patch = chip.patches.get(name);
    if (patch && (patch.picture.width !== w || patch.picture.height !== h)) {
      chip.gpu.free(patch.picture);
      patch = undefined;
    }
    if (!patch || key === null || patch.key !== key) {
      const ctx = chip.easel;
      if (ctx.canvas.width < w || ctx.canvas.height < h) {
        ctx.canvas.width = Math.max(ctx.canvas.width, w);
        ctx.canvas.height = Math.max(ctx.canvas.height, h);
      }
      const was = this.ctx;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      wipe(ctx, w, h);
      ctx.translate(-x0, -y0);
      this.ctx = ctx;
      draw();
      this.ctx = was;
      ctx.restore();
      const picture = patch?.picture ?? chip.gpu.texture(w, h);
      chip.gpu.put(picture, ctx.canvas, 0, 0, w, h);
      patch = { picture, key: key ?? '', used: 0 };
      chip.patches.set(name, patch);
    }
    patch.used = this.frame;
    chip.gpu.image(patch.picture, 0, 0, w, h, x0 + w / 2, y0 + h / 2, w, h);
  }

  /** Lets go of the pictures of parts of the screen no longer shown. */
  private dropPatches(chip: Chip): void {
    for (const [name, patch] of chip.patches) {
      if (patch.used >= this.frame - 2) continue;
      chip.gpu.free(patch.picture);
      chip.patches.delete(name);
    }
  }

  /** Paints the pictures of the towns the graphics chip draws (see town-tiles.ts), as drawGround does on the plain canvas. */
  private readonly townPainter: TownPainter = {
    deps: (layer, zoom, col0, row0, col1, row1) => {
      const { scene } = this;
      if (!scene) return null;
      const mid = (col0 + col1) / 2;
      const deps: unknown[] = [scene.roofs];
      const reaches = (hall: HallDraw, far: number) => {
        const col = nearCol(hall.col, mid);
        return col + far >= col0 && col - far <= col1 && hall.row + far >= row0 && hall.row - far <= row1;
      };
      let any = false;
      if (layer === 'halls') {
        if (zoom < HALLS_MIN_ZOOM * this.scaleNow) return null;
        for (const hall of [...this.roadHalls].sort(byKey)) {
          if (!reaches(hall, HALF + 1)) continue;
          any = true;
          deps.push(hall.key, hall.col, hall.row, ...hall.color, ...hall.inner, ...(hall.lord ? [...hall.lord.color, ...hall.lord.inner] : [null]), this.views.get(hall.key)?.door ?? this.doorOf(hall));
        }
        return any ? deps : null;
      }
      const looks = (hall: HallDraw) => deps.push(hall.key, hall.col, hall.row, ...hall.color, ...hall.inner, ...(hall.lord ? [...hall.lord.color, ...hall.lord.inner] : [null]), hall.zones, hall.land, hall.ways, hall.looks, hall.storeys, hall.ovens, hall.ties, hall.parts, hall.doors);
      // Always in the same order, whichever is nearest to the camera.
      for (const hall of [...this.roadHalls].sort(byKey)) {
        const own = reaches(hall, landRadius(hall.land) + 1 + DRAWN_PAST);
        if (!own && !(hall.ways?.size && reaches(hall, (hall.reach ?? 0) + 1 + DRAWN_PAST)) && !(layer === 'roofs' && hall.gather && reaches(hall, WAY_R + 1))) continue;
        any = true;
        looks(hall);
        if (layer === 'floor') deps.push(hall.stores);
        else {
          deps.push(this.marksOver(hall, nearCol(hall.col, mid), col0, row0, col1, row1), this.floor?.hall === hall.key ? `${this.floor.anchor}/${this.floor.floor}` : '', this.bakery?.hall === hall.key ? this.bakery.anchor : -1);
          // Homes go by the land under them, known in full once it has loaded.
          for (const dc of [-RADIUS, RADIUS]) for (const dr of [-RADIUS, RADIUS]) deps.push(this.land.isDetailed(hall.col + dc, Math.min(GRID_ROWS - 1, Math.max(0, hall.row + dr))));
        }
        deps.push(this.sums.has(hall.key));
      }
      if (layer === 'floor') {
        this.roadRuins.forEach((ruin, k) => {
          if (!reaches(ruin, Math.max(RADIUS, ruin.reach ?? 0) + 1 + DRAWN_PAST)) return;
          any = true;
          looks(ruin);
          deps.push(this.stages[k], this.ruinPartsOf(ruin as RuinDraw, scene.halls));
        });
      }
      return any ? deps : null;
    },
    work: (layer, col0, row0, col1, row1) => {
      let work = 0;
      if (layer === 'halls') return work;
      for (const hall of this.roadHalls) {
        const sums = this.sums.get(hall.key);
        if (sums) work = (work + Math.imul(hall.col | 1, this.sumOver(sums, layer, hall, nearCol(hall.col, (col0 + col1) / 2), col0, row0, col1, row1))) | 0;
      }
      return work;
    },
    paint: (ctx, layer, zoom, left, top, side) => {
      const { scene } = this;
      if (!scene) return;
      const scale = this.scaleNow;
      // As if the screen were the picture and some cells round it, for what stands there and reaches into it.
      const margin = Math.ceil(2.5 * zoom + 12 * scale);
      const before = [this.ctx, this.vw, this.vh] as const;
      this.ctx = ctx;
      this.vw = this.vh = side + 2 * margin;
      ctx.translate(-margin, -margin);
      const mid = (left + side / 2) / zoom;
      const near = (col: number) => nearCol(col, mid) * zoom - left + margin;
      const Y = (row: number) => row * zoom - top + margin;
      const halls = this.roadHalls;
      const shows = (hall: HallDraw) => {
        const far = Math.ceil((landRadius(hall.land) + 2) * zoom);
        return near(hall.col) + far >= 0 && near(hall.col) - far <= this.vw && Y(hall.row) + far >= 0 && Y(hall.row) - far <= this.vh;
      };
      const withHalls = zoom >= HALLS_MIN_ZOOM * scale;
      if (layer === 'floor') {
        for (const hall of halls) if (shows(hall)) this.fillTerritory(near(hall.col), Y(hall.row), zoom, (hall.lord ?? hall).inner, TERRITORY_FILL, hall.land);
        this.roadRuins.forEach((ruin, k) => this.drawRuin(ruin as RuinDraw, this.stages[k], scene.halls, zoom, scale, near, Y, !scene.roofs, withHalls));
      }
      if (layer !== 'halls') for (const hall of halls) if (shows(hall) || hall.ways || hall.gather) this.drawZones(hall, this.views.get(hall.key) ?? null, zoom, scale, near, Y, !scene.roofs, -1, 'all', layer);
      if (layer === 'roofs') {
        const border = Math.min(3.5 * scale, Math.max(2, 0.14 * zoom));
        for (const hall of halls) if (shows(hall)) this.drawBorder(near(hall.col), Y(hall.row), zoom, border, (hall.lord ?? hall).color, (hall.lord ?? hall).inner, hall.land);
      }
      if (layer === 'halls') {
        for (const hall of halls) if (shows(hall)) drawHall(ctx, near(hall.col) - HALF * zoom, Y(hall.row) - HALF * zoom, zoom, hall.color, hall.inner, 1, this.views.get(hall.key)?.door ?? this.doorOf(hall), !scene.roofs);
      }
      [this.ctx, this.vw, this.vh] = before;
    },
  };

  /**
   * What the player marked to gather or pull down on the cells a picture
   * shows (and as far round them as buildings reach), as one number; -1 with
   * no marks at all. A marked tree felled takes its mark off, which makes a
   * new list of the marks: only the pictures it shows in are painted again.
   */
  private marksOver({ gather, row }: HallDraw, at: number, col0: number, row0: number, col1: number, row1: number): number {
    if (!gather) return -1;
    let sum = 0;
    const c0 = Math.max(-WAY_R, Math.floor(col0 - at) - BUILDING_REACH);
    const c1 = Math.min(WAY_R, Math.ceil(col1 - at) + DRAWN_PAST);
    const r0 = Math.max(-WAY_R, Math.floor(row0 - row) - BUILDING_REACH);
    const r1 = Math.min(WAY_R, Math.ceil(row1 - row) + DRAWN_PAST);
    for (let dr = r0; dr <= r1; dr++) {
      for (let dc = c0; dc <= c1; dc++) {
        const g = reachIndex(dc, dr);
        if (g >= 0 && gather[g]) sum = Math.imul(sum ^ gather[g] ^ (g << 4), 0x01000193);
      }
    }
    return sum;
  }

  /** What changes by itself in a town (see townSums) on the cells a picture shows, as one number; `at`: the hall's column as the picture counts them. */
  private sumOver(sums: TownSums, layer: 'floor' | 'roofs', hall: HallDraw, at: number, col0: number, row0: number, col1: number, row1: number): number {
    const back = layer === 'roofs' ? BUILDING_REACH : DRAWN_PAST;
    const list = sums[layer];
    let sum = 0;
    const R = landRadius(hall.land);
    const c0 = Math.max(-R, Math.floor(col0 - at) - back);
    const c1 = Math.min(R, Math.ceil(col1 - at) + DRAWN_PAST);
    const r0 = Math.max(-R, Math.floor(row0 - hall.row) - back);
    const r1 = Math.min(R, Math.ceil(row1 - hall.row) + DRAWN_PAST);
    for (let dr = r0; dr <= r1; dr++) {
      for (let dc = c0; dc <= c1; dc++) {
        const i = cellIndex(dc, dr);
        if (i < 0) continue;
        if (list[i]) sum = Math.imul(sum ^ list[i] ^ i, 0x01000193);
      }
    }
    // Road past the border: being laid it shows on the ground, being taken up over it.
    for (const [cell, v] of sums.ways) {
      const dc = wrapDx((cell % GRID_COLS) - hall.col) + at;
      const row = Math.floor(cell / GRID_COLS);
      if (dc >= col0 - 2 && dc <= col1 + 1 && row >= row0 - 2 && row <= row1 + 1) sum = Math.imul(sum ^ v ^ cell, 0x01000193);
    }
    return sum;
  }

  /** The map under the people: land, grid, trees, countries, their zones and buildings, borders and town halls. */
  private drawGround(
    camera: Camera,
    palette: Palette,
    scene: Scene,
    halls: HallDraw[],
    views: Map<string, TownView>,
    started: number,
    scale: number,
    zoom: number,
    X: (c: number) => number,
    Y: (r: number) => number,
    near: (c: number) => number,
    ruins: RuinDraw[] = [],
    stages: number[] = [],
  ): void {
    const { ctx } = this;
    const canvas = { width: this.vw, height: this.vh };
    this.frame++;
    this.updateColors(palette);
    this.markStale();

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (!this.base.every((v, k) => v === IDENTITY[k])) {
      // Round the leaning map the screen shows space.
      ctx.fillStyle = css(palette.space);
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }
    ctx.setTransform(...this.base);
    ctx.imageSmoothingEnabled = false;
    if (this.solid) {
      const sol = this.solids;
      sol.halls = [];
      sol.homes = [];
      sol.shops = [];
      sol.works = [];
      sol.things = [];
      sol.sites = [];
      sol.busy = new Set();
      sol.clear = new Set();
      sol.open = !scene.roofs;
      sol.version++;
    }
    ctx.fillStyle = css(palette.space);
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // The land, clipped to the map between the poles.
    ctx.save();
    const top = Math.max(0, Y(0));
    ctx.beginPath();
    ctx.rect(0, top, canvas.width, Math.min(canvas.height, Y(GRID_ROWS)) - top);
    ctx.clip();
    this.drawLand(camera, zoom, X, Y, 1 - smoothstep(WOOD_SHADE_FROM * scale, WOOD_SHADE_TO * scale, zoom));
    ctx.restore();

    this.smoothEdges(camera, zoom, scale, X, Y);
    this.drawGrid(camera, zoom, scale, X, Y);
    const treeAlpha = smoothstep(TREES_MIN_ZOOM * scale, TREES_FULL_ZOOM * scale, zoom);
    // Close up, the trees stand in 3D (see world3d.ts).
    const solidTrees = this.solid && camera.zoom >= SOLID_TREES_ZOOM;
    if (this.solid) {
      this.solids.trees = solidTrees ? this.trees : null;
      this.solids.forest = ruins.length ? [...halls, ...ruins] : halls;
    }
    if (treeAlpha > 0 && !solidTrees) {
      const until = Math.max(performance.now() + 3, started + 9);
      // Living countries first: where a country stands on land a town in ruins had, it is theirs.
      const forest = ruins.length ? [...halls, ...ruins] : halls;
      if (this.trees.draw(ctx, camera, canvas.width, canvas.height, zoom, treeAlpha, forest, X, Y, this.frame, until)) this.later();
    }
    // Thin two-coloured borders: about 3 CSS pixels close up, never under 2 device pixels.
    const border = Math.min(3.5 * scale, Math.max(2, 0.14 * zoom));
    // Zoomed far out the overlay marks countries with dots instead.
    if (TERRITORY_RADIUS * camera.zoom >= 4) {
      for (const hall of halls) this.fillTerritory(near(hall.col), Y(hall.row), zoom, (hall.lord ?? hall).inner, TERRITORY_FILL, hall.land);
      // Towns in ruins have no border; living countries' land and buildings go over them.
      ruins.forEach((ruin, k) => this.drawRuin(ruin, stages[k], scene.halls, zoom, scale, near, Y, !scene.roofs, camera.zoom >= HALLS_MIN_ZOOM));
      for (const hall of halls) this.drawZones(hall, views.get(hall.key) ?? null, zoom, scale, near, Y, !scene.roofs);
      for (const hall of halls) this.drawBorder(near(hall.col), Y(hall.row), zoom, border, (hall.lord ?? hall).color, (hall.lord ?? hall).inner, hall.land);
      // What towns in ruins left lying about lies where it lay, on living countries' land too.
      if (scene.ruinItems) for (const ruin of ruins) this.drawRuinItems(scene.ruinItems(ruin), near(ruin.col), Y(ruin.row), zoom, scale);
    }
    this.drawPreview(scene.preview, camera.zoom, zoom, border, near, Y);
    if (camera.zoom >= HALLS_MIN_ZOOM) {
      for (const hall of halls) {
        const door = views.get(hall.key)?.door ?? this.doorOf(hall);
        if (this.solid) this.solids.halls.push({ key: hall.key, col: hall.col - HALF, row: hall.row - HALF, color: hall.color, inner: hall.inner, door, alpha: 1 });
        // Roofs off, the flat map shows the inside between the 3D walls.
        if (!this.solid || !scene.roofs) drawHall(ctx, near(hall.col) - HALF * zoom, Y(hall.row) - HALF * zoom, zoom, hall.color, hall.inner, 1, door, !scene.roofs);
      }
    }
    this.drawPreviewHall(scene.preview, camera.zoom, zoom, near, Y);
  }

  /** Where the player is about to found a country: its land and border. */
  private drawPreview(preview: Scene['preview'], cssZoom: number, zoom: number, border: number, near: (c: number) => number, Y: (r: number) => number): void {
    if (!preview) return;
    const { ctx } = this;
    const taken = !preview.valid;
    const outer: Rgb = taken ? [0.88, 0.22, 0.24] : preview.color;
    const inner: Rgb = taken ? [1, 0.62, 0.62] : preview.inner;
    const x = near(preview.col);
    const y = Y(preview.row);
    this.fillTerritory(x, y, zoom, inner, 2 * TERRITORY_FILL, preview.land);
    this.drawBorder(x, y, zoom, border, outer, inner, preview.land);
    if (taken || cssZoom < HALLS_MIN_ZOOM) {
      ctx.fillStyle = css(outer, 0.5);
      ctx.fillRect(x - HALF * zoom, y - HALF * zoom, HALL_SIZE * zoom, HALL_SIZE * zoom);
    }
  }

  /** And its town hall, faint. */
  private drawPreviewHall(preview: Scene['preview'], cssZoom: number, zoom: number, near: (c: number) => number, Y: (r: number) => number): void {
    if (!preview?.valid || cssZoom < HALLS_MIN_ZOOM) return;
    const door = doorSide(preview, (col, row) => this.land.byte(col, row) % CODES);
    if (this.solid) this.solids.halls.push({ key: 'preview', col: preview.col - HALF, row: preview.row - HALF, color: preview.color, inner: preview.inner, door, alpha: 0.6 });
    else drawHall(this.ctx, near(preview.col) - HALF * zoom, Y(preview.row) - HALF * zoom, zoom, preview.color, preview.inner, 0.6, door);
  }

  /** The things a town in ruins left lying about, each where it lying close up, a block per cell from far away (as in a living town). */
  private drawRuinItems(lying: Items | null | undefined, x0: number, y0: number, zoom: number, scale: number): void {
    if (!lying || !lying.some((v) => v !== 0)) return;
    const canvas = { width: this.vw, height: this.vh };
    const items: ItemSpot[] = [];
    const things: ThingSpot[] = [];
    const close = zoom >= 8 * scale;
    for (let i = 0; i < ZONE_CELLS; i++) {
      if (!lying[i * STACK]) continue;
      const [dc, dr] = cellAt(i);
      const x = x0 + dc * zoom;
      const y = y0 + dr * zoom;
      if (x + zoom < 0 || y + zoom < 0 || x > canvas.width || y > canvas.height) continue;
      let n = 0;
      while (n < STACK && lying[i * STACK + n]) n++;
      if (!close) {
        for (let k = 0; k < n; ) {
          const kind = lying[i * STACK + k];
          let run = 1;
          while (k + run < n && lying[i * STACK + k + run] === kind) run++;
          items.push({ x, y, kind, count: run, below: k, total: n, cap: GROUND_STACK });
          k += run;
        }
        continue;
      }
      // Each by itself, or in piles as on a warehouse's when there were more.
      for (let k = 0; k < n; k++) {
        const piled = n > GROUND_STACK;
        const [px, py, turn] = piled ? [...itemSpot(i, k), 0] : looseSpot(i, k);
        things.push({ x: x0 + px * zoom, y: y0 + py * zoom, kind: lying[i * STACK + k], angle: turn, size: PILE_SIZE, pile: piled ? k % PILE : undefined });
      }
    }
    if (this.chip) gpuThings(this.chip.gpu, this.chip.sprites, items, things, zoom, scale);
    else drawItems(this.ctx, items, things, zoom, scale);
  }

  /** Some of the ground waits for the next frame (pictures still to paint): draw it again then. */
  private later(): void {
    this.dirty = true;
    this.onRedraw();
  }

  /** The side of a town hall its door is on, kept until the land under it changes. */
  private doorOf(hall: HallDraw): Side {
    const version = this.land.version;
    const known = this.doors.get(hall.key);
    if (known && known.version === version && known.col === hall.col && known.row === hall.row && known.land === (hall.land ?? null)) return known.side;
    const side = doorSide(hall, (col, row) => this.land.byte(col, row) % CODES);
    if (this.doors.size > 500) this.doors.clear();
    this.doors.set(hall.key, { col: hall.col, row: hall.row, version, side, land: hall.land ?? null });
    return side;
  }

  /** Byte to colour (as one 32-bit RGBA pixel). */
  private updateColors(palette: Palette): void {
    const key = [palette.sea, palette.grass, palette.desert, palette.tundra].join();
    if (key === this.colorsKey) return;
    this.colorsKey = key;
    for (const piece of this.pieces.values()) piece.stale = true;
    const snowLevel = SNOW_SHARE * HEIGHT_LEVELS;
    for (let b = 0; b < 256; b++) {
      const code = b % CODES;
      const biome = code > 3 ? code - 3 : code;
      let c = biome === 1 ? palette.grass : biome === 2 ? palette.desert : biome === 3 ? palette.tundra : palette.sea;
      if (code > 3) {
        // Mountains: bare rock in terraces, each higher step a shade lighter; snow on top.
        const level = Math.floor(b / CODES);
        const rock = biome === 2 ? SAND_ROCK : ROCK;
        const lift = 0.78 + 0.075 * Math.floor(level / TERRACE);
        c = c.map((v, i) => (v * 0.15 + rock[i] * 0.85) * lift) as Rgb;
        if (biome !== 2 && level > snowLevel) c = SNOW; // snowy summits
      }
      const pack = (c: Rgb) => {
        const [r, g, bl] = c.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255));
        return ((255 << 24) | (bl << 16) | (g << 8) | r) >>> 0;
      };
      this.colors[b] = pack(c);
      this.rimColors[b] = code > 3 ? pack(biome === 2 ? SAND_RIM : RIM) : this.colors[b];
      this.shadeColors[b] = code > 3 ? pack(c.map((v) => v * 0.87) as Rgb) : this.colors[b];
    }
  }

  /** Marks pictures that show land whose tiles arrived or were dropped. */
  private markStale(): void {
    for (const id of this.land.takeChanged()) {
      const area = LandMask.tileArea(id);
      for (const piece of this.pieces.values()) {
        // Pictures sampled coarser than a level's cells never read it.
        if (piece.step >= (area.mid ? COARSE_STEP : MID_STEP)) continue;
        const span = PIECE * piece.step;
        const col = piece.tx * span;
        const row = piece.ty * span;
        if (col < area.col + area.size && col + span > area.col && row < area.row + area.size && row + span > area.row) {
          piece.stale = true;
        }
      }
    }
  }

  /**
   * Draws the pictures of the land that cover the screen, painting missing
   * ones within the frame budget, with the shade of the woods over them
   * (`woods` how strongly, 0–1).
   */
  private drawLand(camera: Camera, zoom: number, X: (c: number) => number, Y: (r: number) => number, woods: number): void {
    // One sample per (at least) one device pixel, in powers of two so pictures can be reused while zooming.
    let step = 1;
    while (step < MAX_STEP && step * zoom < 1) step *= 2;
    const across = GRID_COLS / step; // samples around the world
    const down = Math.ceil(GRID_ROWS / step);
    const piecesDown = Math.ceil(down / PIECE);
    const halfW = this.vw / 2 / zoom;
    const halfH = this.vh / 2 / zoom;
    const s0 = Math.floor((camera.x - halfW) / step);
    const s1 = Math.floor((camera.x + halfW) / step);
    const ty0 = Math.max(0, Math.floor((camera.y - halfH) / step / PIECE));
    const ty1 = Math.min(piecesDown - 1, Math.floor((camera.y + halfH) / step / PIECE));

    // Pictures to draw, nearest the middle of the screen first.
    const todo: { tx: number; ty: number; start: number; d: number }[] = [];
    for (let k = Math.floor(s0 / across); k <= Math.floor(s1 / across); k++) {
      const lo = Math.max(0, s0 - k * across);
      const hi = Math.min(across - 1, s1 - k * across);
      for (let tx = Math.floor(lo / PIECE); tx <= Math.floor(hi / PIECE); tx++) {
        const start = k * across + tx * PIECE; // first sample, counted from the world copy at 0
        for (let ty = ty0; ty <= ty1; ty++) {
          const dx = (start + PIECE / 2) * step - camera.x;
          const dy = (ty + 0.5) * PIECE * step - camera.y;
          todo.push({ tx, ty, start, d: dx * dx + dy * dy });
        }
      }
    }
    todo.sort((a, b) => a.d - b.d);

    // Time for painting pictures, the time drawing those already painted takes aside (see TreeLayer.draw).
    // All painting comes before any drawing: a picture painted into a page
    // already drawn from this frame would make Safari copy the whole page.
    let budget = BUDGET_MS;
    let waiting = false;
    /** What goes where: the picture itself, or (null) whatever stands in for it. */
    const show: { piece: Piece | null; tx: number; ty: number; start: number }[] = [];
    const size = (s: number, tx: number, ty: number) => {
      const around = GRID_COLS / s;
      const deep = Math.ceil(GRID_ROWS / s);
      return [Math.min(PIECE, around - tx * PIECE), Math.min(PIECE, deep - ty * PIECE)] as const;
    };
    for (const { tx, ty, start } of todo) {
      let piece = this.pieces.get(`${step}/${tx}/${ty}`);
      if (!piece || piece.stale) {
        if (budget > 0) {
          const painted = performance.now();
          piece = this.paint(step, tx, ty, ...size(step, tx, ty), piece);
          budget -= performance.now() - painted;
        } else {
          // Out of time this frame: an out-of-date picture, or a coarser or finer one, stands in until the next.
          waiting = true;
          if (!piece) {
            if (!this.standIn(step, tx, ty, start, X, Y, false)) {
              // Nothing to stand in (zooming out over land not seen yet): a coarser
              // picture, which covers four of these for the price of one, or
              // sixteen where even those take too long.
              const k = budget > -BUDGET_MS || step * 4 > MAX_STEP ? 1 : 2;
              const s = step << k;
              const ptx = tx >> k;
              const pty = ty >> k;
              const painted = performance.now();
              if (s > MAX_STEP) piece = this.paint(step, tx, ty, ...size(step, tx, ty));
              else if (!this.pieces.has(`${s}/${ptx}/${pty}`)) this.paint(s, ptx, pty, ...size(s, ptx, pty));
              budget -= performance.now() - painted;
            }
          }
        }
      }
      if (piece) piece.used = this.frame;
      show.push({ piece: piece ?? null, tx, ty, start });
    }
    const { atlas } = this;
    for (const { piece, tx, ty, start } of show) {
      if (!piece) {
        this.standIn(step, tx, ty, start, X, Y, true);
        continue;
      }
      const col = start * step;
      const row = ty * PIECE * step;
      this.blit(atlas.page(piece.slot), atlas.x(piece.slot), atlas.y(piece.slot), piece.w, piece.h, col, row, step, X, Y);
      if (piece.wood >= 0 && woods > 0) {
        this.blit(atlas.page(piece.wood), atlas.x(piece.wood), atlas.y(piece.wood), piece.w, piece.h, col, row, step, X, Y, woods);
      }
    }
    this.evict();
    if (waiting) this.later();
  }

  /**
   * Draws (when `draw`) what stands in for a missing picture: part of a
   * coarser one, or else the four finer ones it would cover (there while
   * zooming out); false if there is none yet.
   */
  private standIn(step: number, tx: number, ty: number, start: number, X: (c: number) => number, Y: (r: number) => number, draw: boolean): boolean {
    const { atlas } = this;
    for (let k = 1, s = step * 2; k <= 3 && s <= MAX_STEP; k++, s *= 2) {
      const f = 1 << k; // samples of this level per sample of the coarser one, along each side
      const piece = this.pieces.get(`${s}/${Math.floor(tx / f)}/${Math.floor(ty / f)}`);
      if (!piece) continue;
      const sub = PIECE / f;
      const ox = (tx % f) * sub;
      const oy = (ty % f) * sub;
      const w = Math.min(sub, piece.w - ox);
      const h = Math.min(sub, piece.h - oy);
      if (w <= 0 || h <= 0) return false;
      piece.used = this.frame;
      if (draw) this.blit(atlas.page(piece.slot), atlas.x(piece.slot) + ox, atlas.y(piece.slot) + oy, w, h, start * step, ty * PIECE * step, s, X, Y);
      return true;
    }
    if (step < 2) return false;
    const half = step / 2;
    const across = GRID_COLS / half;
    const down = Math.ceil(GRID_ROWS / half);
    const finer: [Piece, number, number][] = [];
    for (let j = 0; j < 2; j++) {
      for (let i = 0; i < 2; i++) {
        const fx = 2 * tx + i;
        const fy = 2 * ty + j;
        if (fx * PIECE >= across || fy * PIECE >= down) continue;
        const piece = this.pieces.get(`${half}/${fx}/${fy}`);
        if (!piece) return false;
        finer.push([piece, i, j]);
      }
    }
    for (const [piece, i, j] of finer) {
      piece.used = this.frame;
      if (draw) this.blit(atlas.page(piece.slot), atlas.x(piece.slot), atlas.y(piece.slot), piece.w, piece.h, (start * 2 + i * PIECE) * half, (2 * ty + j) * PIECE * half, half, X, Y);
    }
    return true;
  }

  /** Draws w × h samples of a picture from (sx, sy) of its canvas, the first landing on the cell (col, row); a sample is `step` cells. */
  private blit(canvas: HTMLCanvasElement | Tex, sx: number, sy: number, w: number, h: number, col: number, row: number, step: number, X: (c: number) => number, Y: (r: number) => number, alpha = 1): void {
    // Whole device pixels at both edges, so neighbouring pictures meet without seams.
    const x0 = Math.round(X(col));
    const y0 = Math.round(Y(row));
    const x1 = Math.round(X(col + w * step));
    const y1 = Math.round(Y(row + h * step));
    if (x1 <= 0 || y1 <= 0 || x0 >= this.vw || y0 >= this.vh) return;
    if ('tex' in canvas) {
      this.chip?.gpu.image(canvas, sx, sy, w, h, (x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0, alpha);
      return;
    }
    this.ctx.globalAlpha = alpha;
    this.ctx.drawImage(canvas, sx, sy, w, h, x0, y0, x1 - x0, y1 - y0);
    this.ctx.globalAlpha = 1;
  }

  /** Paints one picture of the land: w × h samples, each the cell `step` apart (or the cell itself at step 1). */
  private paint(step: number, tx: number, ty: number, w: number, h: number, piece?: Piece): Piece {
    const { pixels, land } = this;
    const col0 = tx * PIECE * step;
    const row0 = ty * PIECE * step;
    // Rows are read with `pad` extra samples either side, and `pad` rows above
    // and below are kept, so mountain cells near the edge of their range can
    // take the rim colour: a thick rim three samples wide.
    const half = step >> 1;
    const pad = RIM_WIDTH;
    const read = (r: number, out: Uint8Array) => {
      if (step === 1) {
        land.readRow(Math.min(GRID_ROWS - 1, Math.max(0, row0 + r)), col0 - pad, w + 2 * pad, out);
        return;
      }
      const row = Math.min(GRID_ROWS - 1, Math.max(0, row0 + r * step + half));
      for (let k = -pad; k < w + pad; k++) {
        let col = col0 + k * step + half;
        if (col < 0) col += GRID_COLS;
        else if (col >= GRID_COLS) col -= GRID_COLS;
        out[k + pad] = land.sampleByte(col, row, step);
      }
    };
    const ring = this.rows;
    const { woodPixels } = this;
    // Close up the woods' shade goes on a picture of its own, which fades as the trees show one by one.
    let wooded = false;
    if (step === 1) woodPixels.fill(0);
    for (let i = -pad; i < pad; i++) read(i, ring[i + pad]);
    for (let r = 0; r < h; r++) {
      read(r + pad, ring[2 * pad]);
      const at = r * PIECE;
      const line = ring[pad];
      const row = Math.min(GRID_ROWS - 1, row0 + r * step + half);
      for (let k = 0; k < w; k++) {
        let color = this.colorAt(ring, pad, k + pad);
        const b = line[k + pad];
        const code = b % CODES;
        if (code !== 0) {
          const col = col0 + k * step + half;
          // Zoomed far out a sample stands for many cells: the share of them under trees.
          const cover = step >= 32 ? woodCover(col, row, b) : treeCount(col, row, b) / MAX_TREES;
          if (cover > 0) {
            const tint = WOOD_TINTS[code];
            if (step === 1) {
              woodPixels[at + k] = ((Math.round(cover * WOOD_SHADE * 255) << 24) | (tint[2] << 16) | (tint[1] << 8) | tint[0]) >>> 0;
              wooded = true;
            } else {
              const a = cover * WOOD_SHADE;
              const red = (color & 255) * (1 - a) + tint[0] * a;
              const green = ((color >>> 8) & 255) * (1 - a) + tint[1] * a;
              const blue = ((color >>> 16) & 255) * (1 - a) + tint[2] * a;
              color = ((255 << 24) | (Math.round(blue) << 16) | (Math.round(green) << 8) | Math.round(red)) >>> 0;
            }
          }
        }
        pixels[at + k] = color;
      }
      ring.push(ring.shift()!);
    }
    const { atlas } = this;
    if (!piece) {
      piece = { slot: atlas.take(), step, tx, ty, w, h, stale: false, used: this.frame, wood: -1 };
      this.pieces.set(`${step}/${tx}/${ty}`, piece);
    }
    atlas.put(piece.slot, this.image);
    if (wooded) {
      if (piece.wood < 0) piece.wood = atlas.take();
      atlas.put(piece.wood, this.woodImage);
    } else if (piece.wood >= 0) {
      atlas.give(piece.wood);
      piece.wood = -1;
    }
    piece.stale = false;
    return piece;
  }

  /**
   * The colour a cell is shown in, from its byte and its neighbours
   * (`rows[r + dr][x + dk]` for steps up to RIM_WIDTH): mountains near their
   * edge show the dark rim, and mountain cells just below a higher terrace to
   * the north or west lie in its shadow (light comes from the north-west).
   */
  private colorAt(rows: Uint8Array[], r: number, x: number): number {
    const b = rows[r][x];
    if (b % CODES < 4) return this.colors[b];
    const flat = (v: number) => v % CODES < 4;
    for (let d = 1; d <= RIM_WIDTH; d++) {
      if (flat(rows[r - d][x]) || flat(rows[r + d][x]) || flat(rows[r][x - d]) || flat(rows[r][x + d])) return this.rimColors[b];
    }
    const terrace = Math.floor(b / CODES / TERRACE);
    const north = rows[r - 1][x];
    const west = rows[r][x - 1];
    if (Math.floor(north / CODES / TERRACE) > terrace || Math.floor(west / CODES / TERRACE) > terrace) return this.shadeColors[b];
    return this.colors[b];
  }

  /** Drops the pictures not drawn for the longest, beyond MAX_PIECES. */
  private evict(): void {
    if (this.pieces.size <= MAX_PIECES) return;
    const old = [...this.pieces].filter(([, p]) => p.used < this.frame).sort((a, b) => a[1].used - b[1].used);
    for (const [key, piece] of old.slice(0, this.pieces.size - MAX_PIECES)) {
      this.pieces.delete(key);
      this.atlas.give(piece.slot);
      if (piece.wood >= 0) this.atlas.give(piece.wood);
    }
  }

  /**
   * Close up: rounds off the steps between areas of different colour, where
   * water meets land, around mountains and between their terraces. A cell
   * whose neighbours on two sides at a corner share another colour gets that
   * corner slightly rounded in their colour: the cell stays almost whole, the
   * edge just loses its sharp steps.
   */
  private smoothEdges(camera: Camera, zoom: number, scale: number, X: (c: number) => number, Y: (r: number) => number): void {
    const alpha = smoothstep(2.5 * scale, 3.5 * scale, zoom);
    if (alpha <= 0) return;
    const halfW = this.vw / 2 / zoom;
    const halfH = this.vh / 2 / zoom;
    const c0 = Math.floor(camera.x - halfW) - 1;
    const r0 = Math.max(0, Math.floor(camera.y - halfH) - 1);
    const r1 = Math.min(GRID_ROWS - 1, Math.floor(camera.y + halfH) + 1);
    const count = Math.floor(camera.x + halfW) + 1 - c0 + 1;
    const rows = r1 - r0 + 1;
    if (rows < 3 || count < 3) return;
    const paths = new Map<number, Path2D>();
    const round = zoom * 0.35;
    for (const { col, row, sx, sy, color } of this.edgeCorners(c0 + 1, r0 + 1, count - 2, rows - 2)) {
      let path = paths.get(color);
      if (!path) paths.set(color, (path = new Path2D()));
      // A small rounded corner: the corner square outside a quarter circle.
      const cx = X(col);
      const cy = Y(row);
      path.moveTo(cx, cy);
      path.lineTo(cx + sx * round, cy);
      path.arcTo(cx, cy, cx, cy + sy * round, round);
      path.closePath();
    }
    const { ctx } = this;
    ctx.globalAlpha = alpha;
    for (const [color, path] of paths) {
      ctx.fillStyle = `rgb(${color & 255}, ${(color >>> 8) & 255}, ${(color >>> 16) & 255})`;
      ctx.fill(path);
    }
    ctx.globalAlpha = 1;
  }

  /** The corners to round off (see smoothEdges) of the cells of a rectangle, `count` across and `rows` down from (c0, r0). */
  private edgeCorners(c0: number, r0: number, count: number, rows: number): Corner[] {
    // Bytes with RIM_WIDTH extra cells and one more all round, then the colour each cell shows.
    const P = RIM_WIDTH;
    const wide = count + 2;
    const lines = Array.from({ length: rows + 2 + 2 * P }, (_, i) => {
      const line = new Uint8Array(wide + 2 * P);
      this.land.readRow(Math.min(GRID_ROWS - 1, Math.max(0, r0 - 1 - P + i)), c0 - 1 - P, wide + 2 * P, line);
      return line;
    });
    const shown = new Uint32Array((rows + 2) * wide);
    for (let r = 0; r < rows + 2; r++) for (let k = 0; k < wide; k++) shown[r * wide + k] = this.colorAt(lines, r + P, k + P);
    const out: Corner[] = [];
    for (let r = 0; r < rows; r++) {
      for (let k = 0; k < count; k++) {
        const i = (r + 1) * wide + k + 1;
        const own = shown[i];
        const west = shown[i - 1];
        const east = shown[i + 1];
        const north = shown[i - wide];
        const south = shown[i + wide];
        if (west === own && east === own && north === own && south === own) continue;
        const col = c0 + k;
        const row = r0 + r;
        if (west !== own && west === north) out.push({ col, row, sx: 1, sy: 1, color: west });
        if (east !== own && east === north) out.push({ col: col + 1, row, sx: -1, sy: 1, color: east });
        if (west !== own && west === south) out.push({ col, row: row + 1, sx: 1, sy: -1, color: west });
        if (east !== own && east === south) out.push({ col: col + 1, row: row + 1, sx: -1, sy: -1, color: east });
      }
    }
    return out;
  }

  /**
   * Close up: thin darker lines along the edges of every cell, land and sea
   * alike, one line per row and per column across the screen. Closer still,
   * much fainter ones divide every cell into CELL_PARTS × CELL_PARTS.
   */
  private drawGrid(camera: Camera, zoom: number, scale: number, X: (c: number) => number, Y: (r: number) => number): void {
    const alpha = smoothstep(4 * scale, 10 * scale, zoom);
    if (alpha <= 0) return;
    const { vw: width, vh: height } = this;
    const halfW = width / 2 / zoom;
    const halfH = height / 2 / zoom;
    const c0 = Math.floor(camera.x - halfW);
    const c1 = Math.floor(camera.x + halfW) + 1;
    const r0 = Math.max(0, Math.floor(camera.y - halfH));
    const r1 = Math.min(GRID_ROWS, Math.floor(camera.y + halfH) + 1);
    if (r1 < r0) return;
    // Only over the map, not past the poles.
    const top = Math.max(0, Y(0));
    const bottom = Math.min(height, Y(GRID_ROWS));
    const path = new Path2D();
    for (let r = r0; r <= r1; r++) {
      const y = Y(r);
      path.moveTo(0, y);
      path.lineTo(width, y);
    }
    for (let c = c0; c <= c1; c++) {
      const x = X(c);
      path.moveTo(x, top);
      path.lineTo(x, bottom);
    }
    this.ctx.lineWidth = scale;
    this.ctx.strokeStyle = `rgba(0, 0, 0, ${GRID_DARK * alpha})`;
    this.ctx.stroke(path);

    const fine = fineDark(zoom, scale);
    if (fine <= 0) return;
    const parts = new Path2D();
    for (let k = 1; k < CELL_PARTS; k++) {
      for (let r = r0; r < r1; r++) {
        const y = Y(r + k / CELL_PARTS);
        parts.moveTo(0, y);
        parts.lineTo(width, y);
      }
      for (let c = c0; c < c1; c++) {
        const x = X(c + k / CELL_PARTS);
        parts.moveTo(x, top);
        parts.lineTo(x, bottom);
      }
    }
    this.ctx.strokeStyle = `rgba(0, 0, 0, ${fine})`;
    this.ctx.stroke(parts);
  }

  /** The cells of a territory around the hall whose centre cell's corner is at (x, y), as one path. */
  private territoryPath(x: number, y: number, zoom: number, land?: Uint8Array | null): Path2D {
    const area = new Path2D();
    if (land) {
      const R = landRadius(land);
      // Not the disc it was founded with: the country's own cells, row by row in runs.
      for (let dr = -R; dr <= R; dr++) {
        const top = Math.round(y + dr * zoom);
        const bottom = Math.round(y + (dr + 1) * zoom);
        for (let dc = -R; dc <= R; dc++) {
          if (!ownCell(land, dc, dr)) continue;
          let end = dc;
          while (end < R && ownCell(land, end + 1, dr)) end++;
          const left = Math.round(x + dc * zoom);
          area.rect(left, top, Math.round(x + (end + 1) * zoom) - left, bottom - top);
          dc = end;
        }
      }
      return area;
    }
    for (let i = 0; i < SPANS.length; i++) {
      const span = SPANS[i];
      const top = Math.round(y + (i - RADIUS) * zoom);
      const bottom = Math.round(y + (i - RADIUS + 1) * zoom);
      const left = Math.round(x - span * zoom);
      area.rect(left, top, Math.round(x + (span + 1) * zoom) - left, bottom - top);
    }
    return area;
  }

  /** A faint wash of the inner colour over a territory. */
  private fillTerritory(x: number, y: number, zoom: number, inner: Rgb, fill: number, land?: Uint8Array | null): void {
    this.ctx.fillStyle = css(inner, fill);
    this.ctx.fill(this.territoryPath(x, y, zoom, land));
  }

  /** A territory's border in two stripes inside its edge: the outer colour along the edge, the inner one within it. */
  private drawBorder(x: number, y: number, zoom: number, width: number, outer: Rgb, inner: Rgb, land?: Uint8Array | null): void {
    const { ctx } = this;
    // Inner stripe first, then the outer one over it: a point near any edge takes the outer colour.
    const stripes = (from: number, to: number) => {
      const a = Math.min(from, zoom);
      const b = Math.min(to, zoom);
      if (b <= a) return null;
      const path = new Path2D();
      if (land) {
        const R = landRadius(land);
        // Not the disc it was founded with: along every side of a cell of its own that the next cell is not.
        for (let dr = -R; dr <= R; dr++) {
          const top = y + dr * zoom;
          for (let dc = -R; dc <= R; dc++) {
            if (!ownCell(land, dc, dr)) continue;
            const left = x + dc * zoom;
            if (!ownCell(land, dc, dr - 1)) path.rect(left, top + a, zoom, b - a);
            if (!ownCell(land, dc, dr + 1)) path.rect(left, top + zoom - b, zoom, b - a);
            if (!ownCell(land, dc - 1, dr)) path.rect(left + a, top, b - a, zoom);
            if (!ownCell(land, dc + 1, dr)) path.rect(left + zoom - b, top, b - a, zoom);
          }
        }
        return path;
      }
      for (let i = 0; i < SPANS.length; i++) {
        const span = SPANS[i];
        const above = i > 0 ? SPANS[i - 1] : -1;
        const below = i + 1 < SPANS.length ? SPANS[i + 1] : -1;
        const top = y + (i - RADIUS) * zoom;
        const left = x - span * zoom;
        const right = x + (span + 1) * zoom;
        // West and east edges of the row.
        path.rect(left + a, top, b - a, zoom);
        path.rect(right - b, top, b - a, zoom);
        // North edges where the row above is narrower, south edges where the row below is.
        for (const [next, edge, dir] of [
          [above, top, 1],
          [below, top + zoom, -1],
        ] as const) {
          if (next >= span) continue;
          const y0 = dir > 0 ? edge + a : edge - b;
          if (next < 0) {
            path.rect(left, y0, right - left, b - a);
          } else {
            path.rect(left, y0, (span - next) * zoom, b - a);
            path.rect(x + (next + 1) * zoom, y0, (span - next) * zoom, b - a);
          }
        }
      }
      return path;
    };
    const innerPath = stripes(width / 2, width);
    if (innerPath) {
      ctx.fillStyle = css(inner);
      ctx.fill(innerPath);
    }
    const outerPath = stripes(0, width / 2);
    if (outerPath) {
      ctx.fillStyle = css(outer);
      ctx.fill(outerPath);
    }
  }

  /**
   * A hall's zones, roads and buildings: roads first, then plots and shops,
   * fields, the homes the builders are to put up, homes and farms (with
   * `open`, their roofs off).
   */
  /**
   * A town in ruins (see ruins.ts), as far as it has fallen apart (`stage`):
   * its road past the border and its square drawn on a canvas of its own
   * and weathered there (dust, cracks, holes), laid on the map, and rubble,
   * weeds or, at the last, the remains of its walls over it. Nothing shows
   * under a living country (`living`): the land is theirs now.
   */
  private drawRuin(
    ruin: RuinDraw,
    stage: number,
    living: HallDraw[],
    zoom: number,
    scale: number,
    near: (c: number) => number,
    Y: (r: number) => number,
    roofsOff: boolean,
    withHall: boolean,
  ): void {
    const R = TERRITORY_RADIUS;
    const x0 = near(ruin.col);
    const y0 = Y(ruin.row);
    const { vw: width, vh: height } = this;
    // Road past the border weathers with the rest of the town: it may go anywhere, so the whole map on screen is the town's canvas then.
    const ways = !!ruin.ways?.size;
    const left = ways ? 0 : Math.max(0, Math.floor(x0 - R * zoom - 2));
    const top = ways ? 0 : Math.max(0, Math.floor(y0 - R * zoom - 2));
    const right = ways ? width : Math.min(width, Math.ceil(x0 + (R + 1) * zoom + 2));
    const bottom = ways ? height : Math.min(height, Math.ceil(y0 + (R + 1) * zoom + 2));
    if (right <= left || bottom <= top) return;
    const parts = this.ruinPartsOf(ruin, living);
    const hall = withHall && parts.hall;
    if (!parts.zones && !hall && !ways) return;
    const w = right - left;
    const h = bottom - top;
    const off = this.ruinCanvas ?? document.createElement('canvas');
    this.ruinCanvas = off;
    if (off.width < w || off.height < h) {
      off.width = Math.max(off.width, w);
      off.height = Math.max(off.height, h);
    }
    const octx = off.getContext('2d');
    if (!octx) return;
    octx.setTransform(1, 0, 0, 1, 0, 0);
    octx.clearRect(0, 0, w, h);
    const ground = this.ctx;
    this.ctx = octx;
    // Roofless from the day the roofs fall in.
    const open = roofsOff || stage >= 3;
    if (ways) this.drawZones(ruin, null, zoom, scale, (c) => near(c) - left, (r) => Y(r) - top, false, stage, 'ways');
    if (parts.zones) this.drawZones({ ...ruin, zones: parts.zones, gather: null }, null, zoom, scale, (c) => near(c) - left, (r) => Y(r) - top, open, stage, 'square');
    const hx = x0 - left - HALF * zoom;
    const hy = y0 - top - HALF * zoom;
    if (hall) {
      if (this.solid) this.solids.halls.push({ key: `ruin:${ruin.key}`, col: ruin.col - HALF, row: ruin.row - HALF, color: ruin.color, inner: ruin.inner, door: this.doorOf(ruin), alpha: 1, stage });
      if (stage >= RUINS) oldSquare(octx, hx, hy, zoom);
      else if (!this.solid || open) drawHall(octx, hx, hy, zoom, ruin.color, ruin.inner, 1, this.doorOf(ruin), open, false);
    }
    // The walls of every building (the town hall's too), on the town's own canvas.
    const boxes: RuinBox[] = [];
    for (const b of parts.buildings) {
      const box = boxOf(b);
      boxes.push({ x: x0 - left + (b.dc + box.x) * zoom, y: y0 - top + (b.dr + box.y) * zoom, w: box.w * zoom, h: box.h * zoom, seed: cellHash(ruin.col + b.dc, ruin.row + b.dr) });
    }
    if (hall) boxes.push({ x: x0 - left + HALL_BOX.x * zoom, y: y0 - top + HALL_BOX.y * zoom, w: HALL_BOX.w * zoom, h: HALL_BOX.h * zoom, seed: (cellHash(ruin.col, ruin.row) ^ 0x5bd1e995) >>> 0 });
    weather(octx, w, h, boxes, stage, zoom, scale);
    this.ctx = ground;
    ground.drawImage(off, 0, 0, w, h, left, top, w, h);
    for (const b of boxes) {
      b.x += left;
      b.y += top;
    }
    // In 3D the broken walls stand up (see world3d.ts).
    if (stage >= RUINS) {
      if (!this.solid) remains(ground, boxes, zoom, scale);
    }
    else overgrow(ground, boxes, stage, zoom, scale);
  }

  /** What shows of a town in ruins: its zones and buildings but those on a living country's land, and whether its town hall does. */
  private ruinPartsOf(ruin: RuinDraw, living: HallDraw[]): RuinParts {
    const R = TERRITORY_RADIUS;
    const over = living.filter((h) => Math.abs(wrapDx(h.col - ruin.col)) <= R + landRadius(h.land) + 2 && Math.abs(h.row - ruin.row) <= R + landRadius(h.land) + 2);
    const near = over.map((h) => `${h.col},${h.row},${landId(h.land)}`).join(';');
    const known = this.ruinParts.get(ruin.key);
    if (known && known.zones === ruin.zones && known.near === near) return known.parts;
    const taken = (dc: number, dr: number) =>
      over.some((h) => {
        return onLand(h.land, cellIndex(wrapDx(ruin.col + dc - h.col), ruin.row + dr - h.row));
      });
    let zones = ruin.zones;
    if (zones && over.length) {
      const grid = zones.slice();
      // A building partly on their land goes whole.
      for (const b of layoutOf(zones).buildings) if (b.cells.some((i) => taken(CELL_DC[i], CELL_DR[i]))) for (const i of b.cells) grid[i] = 0;
      for (let i = 0; i < ZONE_CELLS; i++) if (grid[i] && taken(CELL_DC[i], CELL_DR[i])) grid[i] = 0;
      zones = grid.some((v) => v !== 0) ? grid : null;
    }
    let hall = true;
    for (let dr = -HALF; dr <= HALF && hall; dr++) for (let dc = -HALF; dc <= HALF; dc++) if (taken(dc, dr)) hall = false;
    // Only what was built falls apart (shops too).
    const buildings = layoutOf(zones).buildings.filter((b) => !b.planned);
    const parts = { zones, hall, buildings };
    if (this.ruinParts.size > 200) this.ruinParts.clear();
    this.ruinParts.set(ruin.key, { zones: ruin.zones, near, parts });
    return parts;
  }

  /**
   * A country's zones, roads, fields, things lying about and buildings. For
   * a town in ruins `decay` is how far it has fallen apart (see ruins.ts; -1
   * for a living country): its zones, plans and work under way are gone,
   * its fields go back to grass, its roads fade and at last its buildings
   * give way to their remains (drawn apart, see drawRuin). `part`: only its
   * road past the border, or only what is on its square. `layer`: see ZonePart.
   */
  private drawZones(
    hall: HallDraw,
    view: TownView | null,
    zoom: number,
    scale: number,
    near: (c: number) => number,
    Y: (r: number) => number,
    open: boolean,
    decay = -1,
    part: 'all' | 'ways' | 'square' = 'all',
    layer: ZonePart = 'all',
  ): void {
    const floor = layer === 'all' || layer === 'floor';
    const between = layer === 'all' || layer === 'things';
    const over = layer === 'all' || layer === 'roofs';
    const ruin = decay >= 0;
    /** Its buildings stand in 3D (see world3d.ts), those of a town in ruins too, falling apart. */
    const solid = this.solid;
    const grid = part === 'ways' ? null : hall.zones;
    const ways = part === 'square' ? null : (hall.ways ?? null);
    // Marks to gather alone (a country with no zones yet) show too.
    if (!grid && !ways && !hall.gather) return;
    const { vw: width, vh: height } = this;
    const plots: Record<1 | 2, RegionSpot[]> = { 1: [], 2: [] };
    const shops: CellSpot[] = [];
    const roads: RoadSpot[] = [];
    const planned: (RoadSpot & { progress: number })[] = [];
    const fields: FieldSpot[] = [];
    const stores: RegionSpot[] = [];
    const grass = ruin || !grid ? [] : this.pasturesOf(hall);
    const ids = hall.stores ?? null;
    // Which patch of zone a cell is in: residential, commercial, or one warehouse or another (0: none).
    const regionAt = (dc: number, dr: number) => {
      const k = cellIndex(dc, dr);
      if (!grid || k < 0) return 0;
      const z = grid[k];
      if (z === RESIDENTIAL || isHome(z)) return 1;
      if (z === COMMERCIAL) return 2;
      return z === WAREHOUSE ? 100 + (ids ? ids[k] : 0) : 0;
    };
    // Where a patch ends round a cell: its outer sides, and inner corners it goes round.
    const edgesOf = (dc: number, dr: number) => {
      const me = regionAt(dc, dr);
      const other = (x: number, y: number) => regionAt(x, y) !== me;
      const n = other(dc, dr - 1);
      const e = other(dc + 1, dr);
      const s = other(dc, dr + 1);
      const w = other(dc - 1, dr);
      let bits = (n ? EDGE_N : 0) | (e ? EDGE_E : 0) | (s ? EDGE_S : 0) | (w ? EDGE_W : 0);
      if (!n && !e && other(dc + 1, dr - 1)) bits |= CORNER_NE;
      if (!s && !e && other(dc + 1, dr + 1)) bits |= CORNER_SE;
      if (!s && !w && other(dc - 1, dr + 1)) bits |= CORNER_SW;
      if (!n && !w && other(dc - 1, dr - 1)) bits |= CORNER_NW;
      return bits;
    };
    const crops = view?.crops;
    const x0 = near(hall.col);
    const y0 = Y(hall.row);
    const onScreen = (x: number, y: number, w: number, h: number) => x + w * zoom >= 0 && y + h * zoom >= 0 && x <= width && y <= height;
    // The shore ends of built ports, which road leads onto too.
    const quays = new Set<number>();
    for (const b of layoutOf(grid).buildings) {
      if (b.kind !== 'port' || b.planned) continue;
      b.cells.forEach((i, k) => {
        if (onQuay(b.shore ?? 2, k % b.w, Math.floor(k / b.w), b.w, b.h)) quays.add(i);
      });
    }
    // Other countries and towns in ruins whose road may meet this one's.
    const extent = roadExtent(hall);
    const meets = (o: HallDraw) => o.key !== hall.key && Math.abs(wrapDx(o.col - hall.col)) <= extent + roadExtent(o) + 1 && Math.abs(o.row - hall.row) <= extent + roadExtent(o) + 1;
    const mates = this.roadHalls.filter(meets);
    const ruinMates = this.roadRuins.filter(meets);
    const onSquare = (dc: number, dr: number) => Math.abs(dc) <= HALF && Math.abs(dr) <= HALF;
    // Road (built or planned, past the border too), or the town hall's square, which roads lead into.
    const leads = (dc: number, dr: number) => {
      if (onSquare(dc, dr)) return true;
      const at = cellIndex(dc, dr);
      if (grid && at >= 0 && isRoad(grid[at])) return true;
      // A port's shore end: road leads onto it.
      if (grid && at >= 0 && quays.has(at)) return true;
      if (wayAtCell(ways, hall.col + dc, hall.row + dr) > 0) return true;
      // Another country's road there (a town in ruins' only as built): the two join up.
      const col = hall.col + dc;
      const row = hall.row + dr;
      for (const o of mates) if (roadOn(o, col, row) !== NO_ROAD) return true;
      for (const o of ruinMates) if (roadOn(o, col, row) === ROAD_BUILT) return true;
      return false;
    };
    const joinsOf = (dc: number, dr: number) => roadJoins((x, y) => leads(dc + x, dr + y), (x, y) => onSquare(dc + x, dr + y));
    // A road cell may show a little past its own sides (see ROAD_UNDER).
    const roadShows = (x: number, y: number) => onScreen(x - ROAD_UNDER * zoom, y - ROAD_UNDER * zoom, 1 + 2 * ROAD_UNDER, 1 + 2 * ROAD_UNDER);
    // Road and buildings marked to pull down, with how far along their builders are.
    const doomed: { x: number; y: number; progress: number }[] = [];
    // Road past the border, chunk by chunk, on screen.
    for (const [id, chunk] of ((floor || over) && ways) || []) {
      const [c0, r0] = chunkCorner(id);
      const dc0 = wrapDx(c0 - hall.col);
      const dr0 = r0 - hall.row;
      if (!onScreen(x0 + dc0 * zoom, y0 + dr0 * zoom, WAY_CHUNK, WAY_CHUNK)) continue;
      for (let k = 0; k < CHUNK_CELLS; k++) {
        const v = chunk[k];
        if (!v) continue;
        const kc = k % WAY_CHUNK;
        const kr = (k - kc) / WAY_CHUNK;
        const dc = dc0 + kc;
        const dr = dr0 + kr;
        const x = x0 + dc * zoom;
        const y = y0 + dr * zoom;
        // Within the territory road is a zone, whatever a chunk says.
        const own = cellIndex(dc, dr);
        if (!roadShows(x, y) || (own >= 0 && !pastBorder(hall.land, own))) continue;
        // Road only planned is forgotten with the country that planned it.
        if (ruin && !isWayRoad(v)) continue;
        const progress = view?.wayProgress.get((r0 + kr) * GRID_COLS + c0 + kc) ?? 0;
        if (v === WAY_DOOMED && !ruin) doomed.push({ x, y, progress });
        if (!floor) continue;
        const joins = joinsOf(dc, dr);
        if (isWayRoad(v)) roads.push({ x, y, ...joins });
        else planned.push({ x, y, ...joins, progress });
      }
    }
    for (let i = 0; grid && (floor || between) && i < ZONE_CELLS; i++) {
      const kind = grid[i];
      if (!kind || (!floor && !isField(kind))) continue;
      const [dc, dr] = cellAt(i);
      const x = x0 + dc * zoom;
      const y = y0 + dr * zoom;
      if (isRoad(kind) ? !roadShows(x, y) : !onScreen(x, y, 1, 1)) continue;
      if (isRoad(kind)) {
        if (ruin && kind !== ROAD) continue;
        const joins = joinsOf(dc, dr);
        if (kind === ROAD) roads.push({ x, y, ...joins });
        else planned.push({ x, y, ...joins, progress: view?.progress.get(i) ?? 0 });
      } else if (ruin) {
        // A town in ruins: its zones, warehouses' ground and fields too, went with its country (shops stand on, until they too are ruins).
        if (kind === COMMERCIAL && decay < RUINS) shops.push({ x, y, col: hall.col + dc, row: hall.row + dr });
      } else if (kind === RESIDENTIAL || isHome(kind)) {
        // The zone shows under its homes too.
        plots[1].push({ x, y, col: hall.col + dc, row: hall.row + dr, edges: edgesOf(dc, dr) });
      } else if (kind === COMMERCIAL) {
        const spot = { x, y, col: hall.col + dc, row: hall.row + dr, edges: edgesOf(dc, dr) };
        plots[2].push(spot);
        shops.push(spot);
      } else if (isField(kind)) {
        const stage = kind === FIELD ? MARKED : kind === FIELD_TILLED ? TILLED : kind === FIELD_TO_SOW ? TO_SOW : kind === FIELD_SOWN ? SOWN : MARKED;
        const sown = kind === FIELD_SOWN && crops;
        const field = { x, y, stage, progress: view?.progress.get(i) ?? 0, growth: sown ? crops.growth[i] : 0, units: sown ? crops.units[i] : 0, plants: sown ? crops.plants[i] : 0, potato: !!crops && (sown ? crops.potato : crops.next)[i] === 1 };
        fields.push(field);
        // In 3D what grows stands up on its field.
        if (solid) for (const [px, py, k] of plantSpots(field)) this.solids.things.push({ x: hall.col + dc + px, y: hall.row + dr + py, kind: CROP_KIND + k + (field.potato ? 4 : 0), angle: ((cellHash(hall.col + dc, hall.row + dr) + px * 97) % 7) * 0.9, pile: -1 });
      } else if (kind === WAREHOUSE) {
        stores.push({ x, y, col: hall.col + dc, row: hall.row + dr, edges: edgesOf(dc, dr) });
      }
    }
    // Areas the player marked to gather from.
    const gather: GatherSpot[] = [];
    const marks = over ? hall.gather : null;
    if (marks) {
      const markAt = (dc: number, dr: number) => {
        const g = reachIndex(dc, dr);
        return g < 0 || marks[g] === UNBUILD ? 0 : marks[g];
      };
      const built = layoutOf(grid);
      // One area round marked cells, whatever is to be gathered on each: within the territory and past the border.
      for (let i = 0; i < marks.length; i++) {
        if (!marks[i]) continue;
        if (marks[i] === UNBUILD) {
          const [dc, dr] = reachAt(i);
          const x = x0 + dc * zoom;
          const y = y0 + dr * zoom;
          const k = i < ZONE_CELLS ? built.at[i] : -1;
          const anchor = k >= 0 ? built.buildings[k].anchor : i;
          if (onScreen(x, y, 1, 1)) doomed.push({ x, y, progress: anchor === i ? (view?.progress.get(i) ?? 0) : -1 });
          continue;
        }
        const [dc, dr] = reachAt(i);
        const x = x0 + dc * zoom;
        const y = y0 + dr * zoom;
        if (!onScreen(x, y, 1, 1)) continue;
        const edges = (!markAt(dc, dr - 1) ? EDGE_N : 0) | (!markAt(dc + 1, dr) ? EDGE_E : 0) | (!markAt(dc, dr + 1) ? EDGE_S : 0) | (!markAt(dc - 1, dr) ? EDGE_W : 0);
        gather.push({ x, y, col: hall.col + dc, row: hall.row + dr, edges });
      }
    }
    // Things on the ground, as the people there have them: each where it lies close up, a block per cell from far away.
    const items: ItemSpot[] = [];
    const things: ThingSpot[] = [];
    const lies = between ? view?.items : null;
    const spots = view?.things;
    if (lies && spots) {
      const near = zoom >= 8 * scale;
      for (let i = 0; i < ZONE_CELLS; i++) {
        if (!lies[i * STACK]) continue;
        const [dc, dr] = cellAt(i);
        const x = x0 + dc * zoom;
        const y = y0 + dr * zoom;
        if (!onScreen(x, y, 1, 1)) continue;
        let n = 0;
        while (n < STACK && lies[i * STACK + n]) n++;
        const onStore = grid?.[i] === WAREHOUSE;
        if (!near) {
          // A block per cell, a band of it per kind (things of a kind lie together).
          for (let k = 0; k < n; ) {
            const kind = lies[i * STACK + k];
            let run = 1;
            while (k + run < n && lies[i * STACK + k + run] === kind) run++;
            items.push({ x, y, kind, count: run, below: k, total: n, cap: onStore ? STORE_STACK : GROUND_STACK });
            k += run;
          }
          continue;
        }
        // In piles of three where they are kept (a warehouse); each by itself on open ground and on a building site's cell.
        const piled = spots.ground[i] === STORE_GROUND;
        const loose = !piled && spots.ground[i] !== SITE_GROUND;
        for (let k = 0; k < n; k++) {
          const at = i * STACK + k;
          if (solid) {
            this.solids.things.push({ x: hall.col + spots.px[at], y: hall.row + spots.py[at], kind: lies[at], angle: spots.pa[at], pile: piled ? k % PILE : -1 });
            continue;
          }
          things.push({
            x: x0 + spots.px[at] * zoom,
            y: y0 + spots.py[at] * zoom,
            kind: lies[at],
            angle: spots.pa[at],
            pile: piled ? k % PILE : undefined,
            size: loose ? PILE_SIZE : undefined,
          });
        }
      }
    }
    // What lies in the feeders of pastures: as on a warehouse, in piles of three. Those inside a farm are drawn with it.
    const feeds = new Map<number, ThingSpot[]>();
    for (const { farm, key, pasture } of view && zoom >= 8 * scale ? grass : []) {
      const pen = view!.posts.find((q) => q.anchor === farm.anchor)?.pens?.find((q) => q.key === key);
      const feeders = pasture?.cells.filter((c) => c.feeder) ?? [];
      if (!pen || !feeders.length) continue;
      const { straw, sheaves } = shownFeed(pen);
      const shifts = feeders.map((c): readonly [number, number] => {
        if (c.k >= 0) return [0, 0];
        const n = pasture!.cells.indexOf(c);
        return feederShift(AROUND.map(([ax, ay], side) => pasture!.beside[n][side] < 0 && !insideOf(farm, c.dc + ax + 0.5, c.dr + ay + 0.5)));
      });
      for (let n = 0; n < straw + sheaves; n++) {
        const cell = feeders[n % feeders.length];
        const place = Math.floor(n / feeders.length);
        if (place >= STORE_STACK) break;
        const [px, py] = itemSpot(cell.i, place);
        if (cell.k >= 0) {
          const { dx, dy, size } = feederInside(farm.w, farm.h, cell.k);
          const [fx, fy] = [cell.dc + dx + (px - cell.dc) * size, cell.dr + dy + (py - cell.dr) * size];
          feeds.set(cell.i, [...(feeds.get(cell.i) ?? []), { x: x0 + fx * zoom, y: y0 + fy * zoom, kind: n < straw ? STRAW : WHEAT, angle: 0, size: PILE_SIZE * size, pile: place % PILE }]);
          continue;
        }
        const [sx, sy] = shifts[n % feeders.length];
        const thing = { x: x0 + (px + sx) * zoom, y: y0 + (py + sy) * zoom, kind: n < straw ? STRAW : WHEAT, angle: 0, pile: place % PILE };
        if (between && !solid && onScreen(x0 + cell.dc * zoom, y0 + cell.dr * zoom, 1, 1)) things.push(thing);
      }
    }
    const homes: HomeSpot[] = [];
    const farms: FarmSpot[] = [];
    const mills: SawmillSpot[] = [];
    const workshops: WorkshopSpot[] = [];
    const built = layoutOf(grid).buildings;
    placeDoors(built, hall.doors);
    const lying = (i: number) => {
      const kinds: number[] = [];
      for (let n = 0; n < STACK && view?.items[i * STACK + n]; n++) kinds.push(view.items[i * STACK + n]);
      return kinds;
    };
    for (const b of over ? built : []) {
      const x = x0 + b.dc * zoom;
      const y = y0 + b.dr * zoom;
      if (b.kind === 'shop' || !onScreen(x - zoom, y - zoom, b.w + 2, b.h + 2)) continue;
      // Of a town in ruins only what was built stands, and at last only its remains.
      if (ruin && b.planned) continue;
      const col = hall.col + b.dc;
      const row = hall.row + b.dr;
      const progress = b.planned ? (view?.progress.get(b.anchor) ?? 0) : -1;
      const material = hall.looks && b.anchor < hall.looks.length ? hall.looks[b.anchor] : 0;
      if (solid) {
        const windows = hall.windows?.get(b.anchor) ?? null;
        const stage = ruin ? decay : 0;
        const key = `${ruin ? 'ruin:' : ''}${hall.key}:${b.anchor}`;
        if (b.kind === 'home') {
          const biome = this.land.byte(col, row) % CODES;
          this.solids.homes.push({ key, col, row, w: b.w, h: b.h, look: homeLook({ wood: b.wood ?? 0, material, biome }), snowy: biome === TUNDRA, door: b.entry ?? 2, seed: cellHash(col, row), windows, stage });
        } else {
          // A mill's sails turn, a bakery's chimney smokes, while someone works there.
          if (!ruin && view?.posts.some((q) => q.anchor === b.anchor && q.working)) this.solids.busy.add(key);
          this.solids.works.push({ key, kind: b.kind, col, row, w: b.w, h: b.h, progress, material, door: doorOf(b) ?? b.door ?? 2, shore: b.shore, old: b.door === undefined, windows, stage });
        }
        // Roofs off, the flat map shows the insides (beds, work places) between the 3D walls.
        if (!open || (ruin && decay >= RUINS)) continue;
      }
      if (ruin && decay >= RUINS) continue;
      if (!onScreen(x, y, b.w, b.h)) continue;
      if (b.kind === 'home') {
        const floor = this.floor?.hall === hall.key && this.floor.anchor === b.anchor ? this.floor.floor : undefined;
        const cells = b.w * b.h;
        const beds = open ? bedsIn(b, hall.storeys, hall.ovens) : [];
        // What lies in a home, or is made there, is for the lowest bed missing on that cell.
        const mine = beds.slice(((floor ?? 1) - 1) * cells, (floor ?? 1) * cells).map((material, k) => {
          const next = !material && beds.findIndex((m, n) => !m && n % cells === k) === ((floor ?? 1) - 1) * cells + k;
          return { material, progress: next ? (view?.progress.get(b.cells[k]) ?? 0) : 0, things: next ? lying(b.cells[k]) : [] };
        });
        homes.push({ x, y, w: b.w, h: b.h, biome: this.land.byte(col, row) % CODES, wood: b.wood ?? 0, material, door: b.entry, seed: cellHash(col, row), storeys: builtStoreys(hall.storeys, b.anchor), floor, beds: mine });
      } else if (b.kind === 'farm') {
        const mine = grass.filter((g) => g.farm.anchor === b.anchor);
        const fitting = (k: number) => ({ x, y, bakery: b, progress: view?.progress.get(b.cells[k]) ?? 0, stones: lying(b.cells[k]) });
        const floors: FloorSpot[] = (mine.length ? floorsIn(b, hall.ovens) : []).map((floor) => {
          const i = b.cells[floor.k];
          const its = mine.find((g) => g.cells.some((q) => q.k === floor.k));
          const [fx, fy] = [x + (floor.k % b.w) * zoom, y + Math.floor(floor.k / b.w) * zoom];
          const brought = floor.state === 'plan' ? lying(i).map((kind, n) => ({ x: fx + zoom / 2, y: fy + zoom / 2, kind, angle: 0, size: PILE_SIZE, pile: n })) : [];
          // A rail towards the rest of the farm; its walls are there anyway.
          const fence = AROUND.map(([ax, ay]) => {
            const [c, r] = [(floor.k % b.w) + ax, Math.floor(floor.k / b.w) + ay];
            return c >= 0 && r >= 0 && c < b.w && r < b.h && !its?.cells.some((q) => !q.planned && q.k === r * b.w + c);
          });
          return { x: fx, y: fy, floor, progress: view?.progress.get(i) ?? 0, things: [...brought, ...(feeds.get(i) ?? [])], fence, stand: feederInside(b.w, b.h, floor.k) };
        });
        farms.push({ x, y, w: b.w, h: b.h, progress, material, door: doorOf(b), doorPos: b.doorPos, open: this.shownBakery(hall.key, b.anchor), floors, gaps: mine.flatMap((g) => g.gaps), ovens: ruin ? [] : ovensIn(b, hall.ovens).map((oven) => ({ ...fitting(oven.k), oven, what: 'thresher' })) });
      } else if (b.kind === 'sawmill') mills.push({ x, y, w: b.w, h: b.h, door: b.door, doorPos: b.doorPos, progress, material });
      else {
        const ovens = ruin ? [] : ovensIn(b, hall.ovens).map((oven) => ({ x, y, bakery: b, oven, what: fittingIn(b.kind), progress: view?.progress.get(b.cells[oven.k]) ?? 0, stones: lying(b.cells[oven.k]) }));
        workshops.push({ x, y, kind: b.kind, w: b.w, h: b.h, shore: b.shore, progress, material, door: doorOf(b), doorPos: b.doorPos, ovens, open: this.shownBakery(hall.key, b.anchor), flooded: b.kind === 'mine' && hall.ovens?.get(b.anchor) === FLOODED });
      }
    }
    const sites: HomeSiteSpot[] = [];
    for (const site of (over && view?.homeSites) || []) {
      const [dc, dr] = cellAt(site.anchor);
      const x = x0 + dc * zoom;
      const y = y0 + dr * zoom;
      if (solid) this.solids.sites.push({ key: `${hall.key}:${site.anchor}`, col: hall.col + dc, row: hall.row + dr, w: site.w, h: site.h, progress: site.progress });
      else if (onScreen(x, y, site.w, site.h)) sites.push({ x, y, w: site.w, h: site.h, progress: site.progress });
    }
    if (floor) {
      // The roads of a town in ruins wear away.
      drawRoads(this.ctx, roads, planned, zoom, scale, !ruin ? 1 : decay >= RUINS ? 0.4 : decay >= 4 ? 0.7 : 1);
      drawZone(this.ctx, 1, plots[1], [], zoom, scale, open);
      const solidShops = solid && !ruin;
      if (solidShops) for (const c of shops) this.solids.shops.push({ col: c.col, row: c.row, seed: cellHash(c.col, c.row) });
      drawZone(this.ctx, 2, plots[2], solidShops ? [] : shops, zoom, scale, open);
      drawStores(this.ctx, stores, zoom, scale, fineDark(zoom, scale));
      drawFields(this.ctx, fields, zoom, scale, solid ? 'solid' : layer === 'floor' ? 'apart' : 'here');
      // After the beds: a fence runs along the edges of its cells.
      drawPastures(this.ctx, grass.flatMap((g) => this.pastureSpots(hall, g, view, x0, y0, zoom).filter((c) => onScreen(c.x, c.y, 1, 1))), zoom, scale);
    }
    if (layer === 'things' && this.chip) {
      const { gpu, sprites } = this.chip;
      gpuPlants(sprites, fields, zoom, scale);
      gpuThings(gpu, sprites, items, things, zoom, scale);
    } else if (between) drawItems(this.ctx, items, things, zoom, scale);
    if (!over) return;
    drawGather(this.ctx, gather, zoom, scale);
    drawHomeSites(this.ctx, sites, zoom, scale);
    drawStoreyShadows(this.ctx, homes, zoom, scale, open);
    drawHomes(this.ctx, homes, zoom, scale, open);
    drawStoreyMarks(this.ctx, homes, zoom, scale, open);
    drawFarms(this.ctx, farms, zoom, scale, open);
    drawSawmills(this.ctx, mills, zoom, scale, open);
    drawWorkshops(this.ctx, workshops, zoom, scale, open);
    drawUnbuild(this.ctx, doomed, zoom, scale);
  }

  /** A country's pastures, by its farms: worked out again when something they go by changes. */
  private pasturesOf(hall: HallDraw): FarmPasture[] {
    const known = this.pastures.get(hall.key);
    const by = [hall.zones, hall.ovens, hall.ties, hall.parts, hall.doors, this.land.isDetailed(hall.col, hall.row)];
    if (known && by.every((v, k) => v === known.by[k])) return known.list;
    const layout = layoutOf(hall.zones);
    placeDoors(layout.buildings, hall.doors);
    const open = (dc: number, dr: number) => {
      const land = this.land.byte(wrapCol(hall.col + dc), hall.row + dr) % CODES;
      return land >= 1 && land <= 3;
    };
    const list: FarmPasture[] = [];
    for (const farm of layout.buildings) {
      if (farm.kind !== 'farm' || farm.planned) continue;
      const all = markedPasture(hall.zones, layout, farm, hall.ties, hall.ovens, hall.parts);
      if (!all.length) continue;
      const pastures = pasturesOf(hall.zones, layout, farm, hall.ties, hall.ovens, hall.parts, open);
      for (const n of partsIn(all)) {
        const cells = all.filter((c) => c.n === n);
        const stands = new Set(cells.filter((c) => !c.planned && c.k < 0).map((c) => c.i));
        const gaps = cells.flatMap((c) => (c.k < 0 || c.planned ? [] : AROUND.flatMap(([ax, ay], side) => (stands.has(stepFrom(c.i, ax, ay)) ? [{ k: c.k, side }] : []))));
        list.push({ farm, key: penKey(farm.anchor, n), cells, gaps, pasture: pastures.find((p) => p.n === n) ?? null });
      }
    }
    if (this.pastures.size > 300) this.pastures.clear();
    this.pastures.set(hall.key, { by, list });
    return list;
  }

  /** The cells of a pasture outside its farm, as they are drawn. */
  private pastureSpots(hall: HallDraw, { farm, cells, pasture }: FarmPasture, view: TownView | null, x0: number, y0: number, zoom: number): PastureSpot[] {
    const material = hall.looks?.[farm.anchor] ?? 0;
    const layout = layoutOf(hall.zones);
    const me = layout.at[farm.anchor];
    const stands = new Set(cells.filter((c) => !c.planned).map((c) => c.i));
    const gate = pasture?.gate ? { i: pasture.cells[pasture.gate.at].i, side: pasture.gate.side } : null;
    return cells.flatMap((c) => {
      if (c.k >= 0) return [];
      const feeding = hall.zones?.[c.i] === FEEDER_PLAN;
      const sides = AROUND.map(([ax, ay], side): PastureSide => {
        const i = cellIndex(c.dc + ax, c.dr + ay);
        if (i >= 0 && layout.at[i] === me) return 'wall';
        if (i >= 0 && stands.has(i)) return '';
        return gate && gate.i === c.i && gate.side === side ? 'gate' : 'fence';
      });
      const corners = [[1, -1], [1, 1], [-1, 1], [-1, -1]].map(([ax, ay]): PastureCorner => {
        const i = cellIndex(c.dc + ax, c.dr + ay);
        return i < 0 ? '' : layout.at[i] === me ? 'farm' : stands.has(i) ? 'pasture' : '';
      });
      return [{ x: x0 + c.dc * zoom, y: y0 + c.dr * zoom, feeder: c.feeder, planned: c.planned, progress: c.planned || feeding ? (view?.progress.get(c.i) ?? 0) : -1, sides, corners, material }];
    });
  }

  /** Whether a building is the bakery or the farm shown with its roof off. */
  private shownBakery(hall: string, anchor: number): boolean {
    return this.bakery?.hall === hall && this.bakery.anchor === anchor;
  }

  /** The fires in the ovens people bake at, the millstones at work and the drums of the threshers, where their roofs are off: under those people. */
  private drawFires(halls: HallDraw[], views: Map<string, TownView>, zoom: number, scale: number, near: (c: number) => number, Y: (r: number) => number, now: number, roofs: boolean): void {
    if (zoom < 10 * scale) return;
    for (const hall of halls) {
      for (const post of views.get(hall.key)?.posts ?? []) {
        if (!post.baking?.length || (roofs && !this.shownBakery(hall.key, post.anchor))) continue;
        const b = layoutOf(hall.zones).buildings.find((x) => x.anchor === post.anchor);
        if (!b) continue;
        const at = { x: near(hall.col) + b.dc * zoom, y: Y(hall.row) + b.dr * zoom, bakery: b };
        for (const oven of ovensIn(b, hall.ovens)) {
          if (!post.baking.includes(oven.k)) continue;
          if (b.kind !== 'bakery') {
            const [name, stepOf, draw] = b.kind === 'mill' ? (['grind', stoneStep, drawMilling] as const) : b.kind === 'smithy' ? (['smelt', blowStep, drawSmelting] as const) : (['thresh', drumStep, drawThreshing] as const);
            const step = stepOf(oven.k, now / 1000);
            const [mx, my] = [((oven.k % b.w) + 0.5) * zoom, (Math.floor(oven.k / b.w) + 0.5) * zoom];
            if (!this.chip) draw(this.ctx, at, oven, zoom, step);
            else this.chip.sprites.draw(`${name}/${b.w}x${b.h}/${b.door}/${b.doorPos}/${oven.k}/${oven.side}/${step}`, at.x + mx, at.y + my, zoom, () => around(0.75 * zoom), (ctx) => draw(ctx, { x: -mx, y: -my, bakery: b }, oven, zoom, step));
            continue;
          }
          const beat = fireBeat(oven.k, now / 1000);
          if (!this.chip) {
            drawOvenFire(this.ctx, at, oven, zoom, beat);
            continue;
          }
          // The flame in a few heights, each a picture placed by the middle of the oven's cell.
          const high = Math.round(beat * 32) / 32;
          const [mx, my] = [((oven.k % b.w) + 0.5) * zoom, (Math.floor(oven.k / b.w) + 0.5) * zoom];
          this.chip.sprites.draw(`fire/${b.w}x${b.h}/${b.door}/${b.doorPos}/${oven.k}/${oven.side}/${high}`, at.x + mx, at.y + my, zoom, () => around(0.75 * zoom), (ctx) => drawOvenFire(ctx, { x: -mx, y: -my, bakery: b }, oven, zoom, high));
        }
      }
    }
  }

  /** The marks on the bakery shown (see drawBakery), by the graphics chip as a picture of the ground round it. */
  private showBakery(halls: HallDraw[], zoom: number, scale: number, near: (c: number) => number, Y: (r: number) => number): void {
    const shown = this.bakery;
    const hall = shown && halls.find((h) => h.key === shown.hall);
    const b = hall ? layoutOf(hall.zones).buildings.find((x) => x.anchor === shown?.anchor) : null;
    if (!shown || !hall || !b) return;
    const [x, y] = [near(hall.col) + (b.dc + b.w / 2) * zoom, Y(hall.row) + (b.dr + b.h / 2) * zoom];
    const key = JSON.stringify([shown, x, y, zoom, hall.ovens?.get(b.anchor), b.planned]);
    this.onPatch('bakery', key, x, y, (Math.max(b.w, b.h) / 2 + 1.2) * zoom + 8 * scale, () => this.drawBakery(halls, zoom, scale, near, Y));
  }

  /** The bakery shown: an arrow out of the working side of each of its ovens, and the oven being placed in it, on a grid of its cells. */
  private drawBakery(halls: HallDraw[], zoom: number, scale: number, near: (c: number) => number, Y: (r: number) => number): void {
    const shown = this.bakery;
    const hall = shown && halls.find((h) => h.key === shown.hall);
    const b = hall ? layoutOf(hall.zones).buildings.find((x) => x.anchor === shown?.anchor) : null;
    if (!shown || !hall || !b || b.planned) return;
    const { ctx } = this;
    const at = { x: near(hall.col) + b.dc * zoom, y: Y(hall.row) + b.dr * zoom, bakery: b };
    if (shown.ghost !== undefined) {
      const grid = new Path2D();
      for (let c = 1; c < b.w; c++) grid.moveTo(at.x + c * zoom, at.y + 0.16 * zoom), grid.lineTo(at.x + c * zoom, at.y + (b.h - 0.16) * zoom);
      for (let r = 1; r < b.h; r++) grid.moveTo(at.x + 0.16 * zoom, at.y + r * zoom), grid.lineTo(at.x + (b.w - 0.16) * zoom, at.y + r * zoom);
      ctx.lineWidth = Math.max(1, scale);
      ctx.strokeStyle = 'rgba(90, 70, 50, 0.45)';
      ctx.setLineDash([4 * scale, 4 * scale]);
      ctx.stroke(grid);
      ctx.setLineDash([]);
    }
    // Nobody works at bunks: only the one being placed shows where they get in.
    if (b.kind !== 'barracks') for (const oven of ovensIn(b, hall.ovens)) if (oven.state !== 'down') drawOvenArrow(ctx, at, oven.k, oven.side, zoom, scale);
    const ghost = shown.ghost;
    if (!ghost) return;
    ctx.globalAlpha = 0.85;
    const what = ghost.what ?? 'oven';
    if (what === 'oven') drawOvens(ctx, [{ ...at, oven: { k: ghost.k, side: ghost.side, state: 'built', material: ghost.material }, progress: 0, stones: [], what: fittingIn(b.kind) }], zoom, scale);
    ctx.globalAlpha = 1;
    this.drawGhost({ col: hall.col + b.dc + (ghost.k % b.w), row: hall.row + b.dr + Math.floor(ghost.k / b.w), w: 1, h: 1, valid: ghost.valid }, zoom, scale, near, Y);
    if (what === 'oven') drawOvenArrow(ctx, at, ghost.k, ghost.side, zoom, scale, ghost.valid);
  }

  /**
   * The animals in view: the wild herds of the land (the same in every
   * browser), those in the pens, and those that go with carriers or are led
   * home, each a little behind whoever leads it.
   */
  private beasts(camera: Camera, halls: HallDraw[], ruins: RuinDraw[], views: Map<string, TownView>, scene: Scene): Beast[] {
    const out: Beast[] = [];
    const byte = (col: number, row: number) => this.land.byte(col, row);
    const t = scene.now / 1000;
    const [halfW, halfH] = [camera.width / camera.zoom / 2 + 2, camera.height / camera.zoom / 2 + 2];
    const ordersOf = new Map(halls.map((hall) => [hall, scene.orders?.(hall) ?? []]));
    const wanted = [...ordersOf.values()].flat();
    /** A wild one as a tap picks it, and what is to be done with it. */
    const wildOne = (species: number, kin: number, wild: { sx: number; sy: number; k: number }): Pick<Beast, 'who' | 'mark'> => {
      const order = wanted.find((o) => isAbout(o, wild));
      return { who: { key: wildKey(wild.sx, wild.sy, wild.k), species, kin, wild }, mark: order && (order.kind === LURE ? 'lure' : 'kill') };
    };
    // Ruins stop nobody once they have fallen in.
    const standing = [...halls, ...ruins.filter((ruin) => decayOf((scene.now - ruin.fell) / 1000) < RUINS)];
    const standsIn = new Map(standing.map((hall) => [hall, standingIn(hall.zones)]));
    /** The walls and fences a wild one's body keeps out of, on the cells about (col, row). */
    const inTheWay = (col: number, row: number, near: number): Block[] =>
      standing.flatMap((hall): Block[] => {
        const [dc, dr] = [wrapDx(col - hall.col), row - hall.row];
        if (Math.max(Math.abs(dc), Math.abs(dr)) > near + landRadius(hall.land) + 1) return [];
        const [x0, y0] = [col - dc, hall.row];
        const about = (c: number, r: number, w: number, h: number) => c < dc + near + 1 && c + w > dc - near && r < dr + near + 1 && r + h > dr - near;
        const blocks = layoutOf(hall.zones).buildings.flatMap((b): Block[] => {
          if (b.planned || !about(b.dc, b.dr, b.w, b.h)) return [];
          const box = boxOf(b);
          return [{ x0: x0 + b.dc + box.x, y0: y0 + b.dr + box.y, x1: x0 + b.dc + box.x + box.w, y1: y0 + b.dr + box.y + box.h }];
        });
        if (about(-HALF, -HALF, 2 * HALF + 1, 2 * HALF + 1)) blocks.push({ x0: x0 - HALF, y0: y0 - HALF, x1: x0 + HALF + 1, y1: y0 + HALF + 1 });
        for (const { pasture } of this.pasturesOf(hall)) for (const c of pasture?.cells ?? []) if (c.k < 0 && about(c.dc, c.dr, 1, 1)) blocks.push({ x0: x0 + c.dc, y0: y0 + c.dr, x1: x0 + c.dc + 1, y1: y0 + c.dr + 1 });
        return blocks;
      });
    // Those of the countries: on their pastures and with their people, each in its own body (see herd-walk.ts).
    for (const hall of halls) {
      const view = views.get(hall.key);
      if (!view) continue;
      const kin = llamaLook(hall.col, hall.row);
      const orders = ordersOf.get(hall) ?? [];
      const farms = this.pasturesOf(hall);
      const rest = restAt(hourAt(hall.col, t));
      const pads = view.posts.flatMap(({ pens }) => pens ?? []).flatMap((pen): Paddock[] => {
        const mine = pen.species ? farms.find((g) => g.key === pen.key) : undefined;
        if (!mine?.pasture) return [];
        return [{ anchor: pen.key, species: pen.species, grown: Math.max(0, pen.adults - pen.out), young: pen.young, pasture: mine.pasture, farm: mine.farm, door: doorwayOf(mine.farm), rest, ...struckOn(pen, orders, view.walkers) }];
      });
      const healthOf = new Map(view.posts.flatMap(({ pens }) => pens ?? []).map((pen) => [pen.key, penHealth(pen)]));
      const people = new Map(view.walkers.map((w) => [w.id, w]));
      // What those with somebody keep out of: not a farm whose pasture is reached by its door.
      const blocks = view.walkers.some((w) => w.beast || w.lead)
        ? layoutOf(hall.zones).buildings.flatMap((b): Block[] => {
            if (b.planned || b.kind === 'port' || farms.some((g) => g.farm.anchor === b.anchor && g.pasture && !g.pasture.gate)) return [];
            const box = boxOf(b);
            const [x, y] = [hall.col + b.dc + box.x, hall.row + b.dr + box.y];
            return [{ x0: x, y0: y, x1: x + box.w, y1: y + box.h }];
          })
        : [];
      for (const one of this.herdWalk.town(hall.key, hall.col, hall.row, pads, view.walkers, t)) {
        const w = one.by === null ? null : people.get(one.by)!;
        const alpha = one.alpha * (w ? w.alpha : 1);
        if (alpha <= 0.02) continue;
        const field = one.pasture && { pasture: one.pasture, col: hall.col, row: hall.row, farm: farms.find((g) => g.pasture === one.pasture)?.farm };
        out.push({ x: hall.col + one.x, y: hall.row + one.y, turn: one.turn, species: one.species, kin, size: animalSize(one.grown), alpha, load: w?.beast ? w.load : 0, more: w?.beast ? w.more : 0, name: one.name, health: one.health ?? lessBy(healthOf.get(one.pen ?? (w?.beast ? (w.pen ?? -1) : -1)), one.wound?.hurt), field, passing: one.passing, stays: one.stays, blocks: one.by === null ? undefined : blocks, ...(one.pen === null ? {} : { who: { key: one.name, species: one.species, kin, wild: null, hall: hall.key, anchor: one.pen, grown: one.grown >= 1, ...(one.wound ? { struck: { x: one.wound.x, y: one.wound.y } } : {}) }, mark: one.marked ? 'kill' : undefined }) });
      }
      for (const { id, prey } of view.walkers) {
        if (prey) out.push({ x: hall.col + prey.x, y: hall.row + prey.y, turn: prey.turn, species: prey.species, kin, size: 1, alpha: 1, load: 0, more: 0, health: prey.health, blocks: inTheWay(Math.floor(hall.col + prey.x), Math.floor(hall.row + prey.y), 1), name: `${hall.key}/prey/${id}`, ...(prey.k === undefined ? {} : wildOne(prey.species, kin, { sx: prey.sx, sy: prey.sy, k: prey.k })) });
      }
    }
    // The wild ones, but where a country drove them off or caught them.
    const caught = halls.map((hall) => scene.caught?.(hall) ?? null);
    const wounds = halls.flatMap((hall) => (scene.wounds?.(hall) ?? []).filter((w) => !isPenned(w)));
    const hunted = new Map<string, (number | undefined)[]>();
    for (const view of views.values()) for (const { prey } of view.walkers) if (prey) hunted.set(`${prey.sx}/${prey.sy}`, [...(hunted.get(`${prey.sx}/${prey.sy}`) ?? []), prey.k]);
    // Those whose cell is out of view too, when some of a large herd may be in it.
    const [wideW, wideH] = [halfW + HERD_REACH, halfH + HERD_REACH];
    for (const herd of herdsIn(Math.floor(camera.x - wideW), Math.floor(camera.y - wideH), Math.ceil(camera.x + wideW), Math.ceil(camera.y + wideH), byte)) {
      const gone = (hall: HallDraw) => drivenOff(herd, hall, hall.zones, wrapDx(herd.col - hall.col));
      if (halls.some(gone) || ruins.some((ruin) => decayOf((scene.now - ruin.fell) / 1000) < RUINS && gone(ruin))) continue;
      const left = Math.min(...caught.map((list) => leftOf(herd, list, scene.now)), herd.size);
      if (left <= 0) continue;
      const reach = herdRange(herd, byte);
      const kin = llamaLook(herd.col, herd.row);
      // Round what countries built there.
      const by = standing.filter((hall) => Math.max(Math.abs(wrapDx(herd.col - hall.col)), Math.abs(herd.row - hall.row)) <= landRadius(hall.land) + YARD).map((hall) => ({ stands: standsIn.get(hall)!, dc: wrapDx(herd.col - hall.col), dr: herd.row - hall.row }));
      const home = landOf(byte(herd.col, herd.row));
      const yard = by.length ? yardOf(herd, (dc, dr) => by.some((it) => it.stands(it.dc + dc, it.dr + dr)), (dc, dr) => landOf(byte(herd.col + dc, herd.row + dr)) === home) : null;
      const blocks = yard ? inTheWay(herd.col, herd.row, YARD) : undefined;
      const [mx, my] = [herd.col + 0.5, herd.row + 0.5];
      const step = yard ? (from: { x: number; y: number }, to: { x: number; y: number }): [number, number] => {
        const [x, y] = wayRound(yard, [from.x - mx, from.y - my], [to.x - mx, to.y - my])[1];
        return [mx + x, my + y];
      } : undefined;
      // Those somebody runs after are drawn with them.
      const after = new Set((hunted.get(`${herd.sx}/${herd.sy}`) ?? []).map((k, n) => k ?? left - 1 - n));
      const place = (k: number) => {
        const at = roam(herd, k, t, reach, (s) => restAt(hourAt(herd.col, s)), yard);
        return { x: mx + at.x, y: my + at.y, turn: at.turn };
      };
      for (const { k, x, y, turn } of this.herdWalk.herd(`${herd.sx}/${herd.sy}`, left, after, place, t, step)) {
        const hurt = wounds.reduce((most, w) => (isSame(w, { sx: herd.sx, sy: herd.sy, k }) ? Math.max(most, woundNow(w, scene.now)) : most), 0);
        out.push({ x, y, turn, species: herd.species, kin, size: 1, alpha: 1, load: 0, more: 0, health: hurt ? HEALTH - hurt : undefined, blocks, name: `${herd.sx}/${herd.sy}/${k}`, ...wildOne(herd.species, kin, { sx: herd.sx, sy: herd.sy, k }) });
      }
    }
    // Out of each other's way, those under a roof too; not the ones fading in or out at a door.
    const bodies = out.flatMap((b) => (b.alpha < 0.05 ? [] : [Object.assign(b, { trunk: animalTrunk(b.species, b.kin, b.size), field: b.field ?? null })]));
    this.herdRoom.makeRoom(bodies, t);
    return out;
  }

  /** The roofs on in the towns with people, with the ways animals go in and out under them. */
  private roofsOf(halls: HallDraw[], views: Map<string, TownView>): Roof[] {
    const roofs: Roof[] = [];
    for (const hall of halls) {
      if (!views.has(hall.key)) continue;
      const farms = this.pasturesOf(hall);
      for (const b of layoutOf(hall.zones).buildings) {
        if (b.planned || b.kind === 'shop' || b.kind === 'port' || this.shownBakery(hall.key, b.anchor)) continue;
        if (this.floor?.hall === hall.key && this.floor.anchor === b.anchor) continue;
        const box = boxOf(b);
        const [x, y] = [hall.col + b.dc, hall.row + b.dr];
        const [dx, dy] = doorwayOf(b);
        const gaps = farms.flatMap((g) => (g.farm.anchor === b.anchor ? g.gaps : []));
        roofs.push({
          x: x + box.x,
          y: y + box.y,
          w: box.w,
          h: box.h,
          ways: [
            { x: hall.col + dx, y: hall.row + dy, reach: DOOR_REACH },
            ...gaps.map(({ k, side }) => ({ x: x + (k % b.w) + 0.5 + AROUND[side][0] / 2, y: y + Math.floor(k / b.w) + 0.5 + AROUND[side][1] / 2, reach: 0.5 })),
          ],
        });
      }
    }
    return roofs;
  }

  /** Lays roofs over the animals just drawn that reach under them: the same picture of them again, or without the chip by taking off what was drawn over the map. */
  private coverAnimals(roofs: readonly Roof[], camera: Camera, zoom: number, near: (c: number) => number, Y: (r: number) => number): void {
    for (const r of roofs) {
      if (!this.chip) {
        this.ctx.clearRect(near(r.x) - EAVES * zoom, Y(r.y) - EAVES * zoom, (r.w + 2 * EAVES) * zoom, (r.h + 2 * EAVES) * zoom);
        continue;
      }
      const col = nearCol(r.x, camera.x);
      this.chip.towns.draw('roofs', (c) => near(col) + (c - col) * zoom, Y, [col - EAVES, r.y - EAVES, col + r.w + EAVES, r.y + r.h + EAVES]);
    }
  }

  /** Draws the animals, each from its picture by the graphics chip, or straight on the plain canvas; in 3D they are listed. */
  private drawAnimals(beasts: Beast[], zoom: number, scale: number, near: (c: number) => number, Y: (r: number) => number): void {
    if (this.solid) {
      this.solids.beasts = beasts.map((b) => ({ x: b.x, y: b.y, turn: b.turn, species: b.species, kin: b.kin, size: b.size, load: b.more ? b.load : 0 }));
      if (beasts.length) this.animating = true;
      return;
    }
    if (!beasts.length) return;
    this.animating = true;
    const { chip, ctx } = this;
    const fade = smoothstep(ANIMALS_MIN_ZOOM * scale, (ANIMALS_MIN_ZOOM + 3) * scale, zoom);
    const reach = () => around(ANIMAL_REACH * zoom + 2);
    for (const b of beasts) {
      const [x, y] = [near(b.x), Y(b.y)];
      const alpha = fade * b.alpha;
      const one = (c: CanvasRenderingContext2D) => paintAnimal(c, b.species, b.kin, b.size, zoom);
      const pack = (c: CanvasRenderingContext2D) => paintPack(c, b.load, b.more, zoom);
      if (chip) {
        chip.sprites.draw(`animal/${b.species}/${b.kin}/${b.size}`, x, y, zoom, reach, one, alpha, b.turn);
        if (b.load && b.more) chip.sprites.draw(`pack/${b.load}/${Math.min(PACK_SHOWN, b.more)}`, x, y, zoom, reach, pack, alpha, b.turn);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y);
      ctx.rotate(b.turn);
      one(ctx);
      if (b.load && b.more) pack(ctx);
      ctx.restore();
    }
  }

  /** The bars of health over animals not whole, as over people. */
  private drawHurt(beasts: readonly Beast[], zoom: number, scale: number, near: (c: number) => number, Y: (r: number) => number): void {
    const marks = this.chip ? marksBy(this.chip.gpu) : marksOn(this.ctx);
    const r = Math.max(1.6 * scale, PERSON_RADIUS * zoom);
    const fade = smoothstep(ANIMALS_MIN_ZOOM * scale, (ANIMALS_MIN_ZOOM + 3) * scale, zoom);
    for (const b of beasts) healthMarks(marks, { x: near(b.x), y: Y(b.y), size: (BAR_OVER * b.size * zoom) / r, alpha: b.alpha, health: b.health }, r, scale, fade);
    this.ctx.globalAlpha = 1;
  }

  /**
   * People in every country in view, the dead lying where they fell, and the
   * jeep of a country being founded. Every grown-up is the same size, out of
   * doors, indoors and in the jeep; children are smaller. Under the roofs
   * nobody inside shows (they fade as they go in).
   */
  private drawPeople(
    halls: HallDraw[],
    views: Map<string, TownView>,
    zoom: number,
    scale: number,
    near: (c: number) => number,
    Y: (r: number) => number,
    now: number,
    roofs: boolean,
    fallen: Point[] = [],
    fighters: readonly FighterDraw[] = [],
    absent: (hall: HallDraw) => ReadonlyMap<number, unknown> | null = () => null,
  ): void {
    const people: PersonSpot[] = [];
    const bodies: Point[] = fallen.slice();
    if (this.solid) this.solids.people = [];
    // Their size in cells, but never too small to make out.
    const r = Math.max(1.6 * scale, PERSON_RADIUS * zoom);
    // Fade in as they come into view, so they do not pop up.
    const fade = smoothstep(2.5 * scale, 4 * scale, zoom);
    for (const hall of halls) {
      const view = views.get(hall.key);
      if (!view) continue;
      const x0 = near(hall.col);
      const y0 = Y(hall.row);
      // The bakery or farm with its roof off shows who is in it.
      const bare = layoutOf(hall.zones).buildings.filter((b) => this.shownBakery(hall.key, b.anchor));
      // Down in a mine nobody is seen, its roof on or off.
      const mines = layoutOf(hall.zones).buildings.filter((b) => b.kind === 'mine' && !b.planned);
      for (const [x, y] of view.dead) bodies.push([x0 + x * zoom, y0 + y * zoom]);
      const off = absent(hall);
      for (const w of view.walkers) {
        if (off?.has(w.id)) continue;
        const mine = w.inside > 0 ? mines.find((b) => w.x >= b.dc && w.y >= b.dr && w.x <= b.dc + b.w && w.y <= b.dr + b.h) : undefined;
        const alpha = mine ? w.alpha * Math.min(aboveShaft(mine, w.x, w.y), roofs ? 1 - w.inside : 1) : roofs && w.inside > 0 && !bare.some((b) => w.x >= b.dc && w.y >= b.dr && w.x <= b.dc + b.w && w.y <= b.dr + b.h) ? w.alpha * (1 - w.inside) : w.alpha;
        if (alpha <= 0.02) continue;
        if (this.solid) {
          this.solids.people.push({ x: hall.col + w.x, y: hall.row + w.y, job: w.job, load: w.load, work: w.work, alpha, bob: w.bob, size: w.size, pale: w.pale, hunger: w.hunger, nation: hall.color });
          continue;
        }
        const [lx, ly] = lunge(w, now / 1000);
        const spot: PersonSpot = { x: x0 + (w.x + lx) * zoom, y: y0 + (w.y + ly) * zoom, job: w.job, load: w.load, work: w.work, alpha, bob: w.bob, size: w.size, pale: w.pale, hunger: w.hunger, flag: [hall.color, hall.inner], health: w.health, zs: w.asleep ? 2 : w.sleepy >= DROWSY ? 1 : 0 };
        people.push(spot);
        if (r < HEALTH_BAR_FROM * scale || alpha < 0.5) continue;
        this.tappable.push({ hall: hall.key, id: w.id, x: spot.x / scale, y: spot.y / scale, r: (r * w.size) / scale });
        if (this.tapped?.id === w.id && this.tapped.hall === hall.key) this.tag = { spot, r };
      }
    }
    for (const f of fighters) {
      const x = near(f.x);
      const y = Y(f.y);
      if (x < -zoom || y < -zoom || x > this.vw + zoom || y > this.vh + zoom) continue;
      if (f.dead) {
        bodies.push([x, y]);
        continue;
      }
      const bob = f.walks ? Math.abs(Math.sin((now / 1000) * Math.PI * 2.4 + (f.step ?? 0) * 2.3)) : 0;
      if (this.solid) this.solids.people.push({ x: f.x, y: f.y, job: f.job, load: f.load, work: f.work, alpha: f.alpha, bob, size: 1, pale: 0, hunger: 0, nation: f.color });
      else people.push({ x, y, job: f.job, load: f.load, work: f.work, alpha: f.alpha, bob, size: 1, pale: 0, ...(f.rebel ? {} : { flag: [f.color, f.inner] as [Rgb, Rgb] }), health: f.health });
    }
    // The dead lie under the feet of the living.
    const { chip } = this;
    if (chip) {
      gpuBodies(chip.sprites, bodies, r, fade);
      gpuPeople(chip.gpu, chip.sprites, people, r, now / 1000, scale, fade);
    } else {
      drawBodies(this.ctx, bodies, r, fade);
      drawPeople(this.ctx, people, r, now / 1000, fade);
      drawHealth(this.ctx, people, r, scale, fade);
    }
    for (const hall of halls) {
      const jeep = views.get(hall.key)?.jeep;
      if (!jeep) continue;
      const seats = SEATS.map(([u, v], k) => ({ u, v, taken: jeep.seated[k] }));
      const [x, y] = [near(hall.col) + jeep.x * zoom, Y(hall.row) + jeep.y * zoom];
      this.onPatch(`jeep/${hall.key}`, null, x, y, 1.2 * JEEP_SIZE * zoom + 2 * r + 8, () => drawJeep(this.ctx, x, y, jeep.dx, jeep.dy, zoom, JEEP_SIZE, seats, r, jeep.alpha * fade));
    }
  }

  /**
   * The night over the map and the people, by the time of day of each column
   * of it (see daytime.ts), with light round the town halls all night and
   * round the homes people live in till they are asleep.
   */
  private drawNight(camera: Camera, t: number, halls: HallDraw[], views: Map<string, TownView>, zoom: number, scale: number, near: (c: number) => number, Y: (r: number) => number): void {
    const { vw: width, vh: height } = this;
    const colAt = (x: number) => camera.x + (x - width / 2) / zoom;
    // How dark along the screen: evenly near, and often enough far out for the dusk to go over smoothly.
    const pieces = Math.max(1, Math.min(240, Math.ceil((width / zoom / GRID_COLS) * 96)));
    const shades = Array.from({ length: pieces + 1 }, (_, k) => darkness(hourAt(colAt((k / pieces) * width), t)));
    if (shades.every((v) => v <= 0)) return;
    const lamps: Lamp[] = [];
    if (camera.zoom >= HALLS_MIN_ZOOM) {
      const fade = smoothstep(HALLS_MIN_ZOOM * scale, 2 * HALLS_MIN_ZOOM * scale, zoom);
      for (const hall of halls) {
        const hour = hourAt(hall.col, t);
        const dark = darkness(hour) * fade;
        if (dark <= 0) continue;
        const add = (x: number, y: number, r: number) => {
          if (x + r >= 0 && y + r >= 0 && x - r <= width && y - r <= height) lamps.push({ x, y, r, light: dark });
        };
        add(near(hall.col + 0.5), Y(hall.row + 0.5), 4.2 * zoom);
        const lived = views.get(hall.key)?.lived;
        for (const b of layoutOf(hall.zones).buildings) {
          if (b.kind !== 'home' || (lived && !lived.has(b.anchor))) continue;
          // Each household puts its light out in its own time.
          const own = (cellHash(hall.col + b.dc, hall.row + b.dr) % 100) / 100;
          if (hour > LAMPS_OUT[0] - own || hour < LAMPS_OUT[1] + own) continue;
          add(near(hall.col + b.dc + b.w / 2), Y(hall.row + b.dr + b.h / 2), (1.1 + 0.4 * Math.max(b.w, b.h)) * zoom);
        }
      }
    }
    const top = Math.max(0, Y(0));
    const area = { top, width, height: Math.min(height, Y(GRID_ROWS)) - top };
    const { chip } = this;
    if (chip) chip.night = gpuNight(chip.gpu, chip.night, area, [hourAt(colAt(0), t), (width / zoom / GRID_COLS) * 24], lamps);
    else drawNight(this.ctx, area, shades.map(nightColor), lamps);
  }

  /**
   * A tap at (x, y) in CSS pixels: whoever stands there has their happiness and
   * exact health shown over them, till the next tap. With an animal `rival`
   * pixels from the tap too, only one who is no farther from it.
   */
  tapPerson(x: number, y: number, rival = Infinity): boolean {
    let best = Infinity;
    this.tapped = null;
    for (const p of this.tappable) {
      const d = Math.hypot(p.x - x, p.y - y);
      // A little round them too: people are small for a finger.
      if (d > Math.max(p.r + 3, 11) || d - p.r > rival || d >= best) continue;
      best = d;
      this.tapped = { hall: p.hall, id: p.id };
    }
    return best < Infinity;
  }

  /** The cell of the building whose sign, or of the trade warehouse whose board, is at (x, y) in CSS pixels; null when there is none. */
  boardAt(x: number, y: number): { col: number; row: number } | null {
    // The one drawn last lies on top.
    const b = this.boards.filter((o) => x >= o.x && x <= o.x + o.w && y >= o.y && y <= o.y + o.h).pop();
    return b ? { col: b.col, row: b.row } : null;
  }

  /** The animal at (x, y) in CSS pixels, or the nearest whose body is within `reach` of it, and how far that is (under 0 on the body itself). */
  animalAt(x: number, y: number, reach: number): { animal: AnimalId; off: number } | null {
    let best: AnimalId | null = null;
    let bestD = reach;
    for (const b of this.beastSpots) {
      // To the line along its middle.
      const [cos, sin] = [Math.cos(b.turn), Math.sin(b.turn)];
      const zoom = b.r / (Math.max(b.trunk.front, -b.trunk.back) + b.trunk.r);
      const [dx, dy] = [(x - b.x) / zoom, (y - b.y) / zoom];
      const along = Math.max(b.trunk.back, Math.min(b.trunk.front, dx * cos + dy * sin));
      const d = (Math.hypot(dx - along * cos, dy - along * sin) - b.trunk.r) * zoom;
      if (d >= bestD) continue;
      bestD = d;
      best = b;
    }
    return best && { animal: best, off: bestD };
  }

  /** Where an animal was just drawn (CSS pixels, with how far it reaches, and cells), by its key; null while it is not in view. */
  animalSpot(key: string): (AnimalId & { x: number; y: number; r: number; col: number; row: number; mark?: AnimalMark }) | null {
    return this.beastSpots.find((b) => b.key === key) ?? null;
  }

  /** One of a pasture's (by its key) was picked to be slaughtered at a place (cells, from the hall's centre cell's corner). */
  pickToKill(key: string, at: { x: number; y: number }): void {
    this.herdWalk.picked(key, at);
  }

  /** Where the boards of trade warehouses in view go: over the middle of their north edge. */
  private signSpots(signs: readonly TradeSign[], zoom: number, scale: number, near: (c: number) => number, Y: (r: number) => number): SignSpot[] {
    const out: SignSpot[] = [];
    for (const s of signs) {
      const x = near(s.col) + s.right * zoom;
      const y = Y(s.row) + 0.25 * zoom;
      if (x > -160 * scale && y > -20 * scale && x < this.vw + 160 * scale && y < this.vh + 160 * scale) out.push({ x, y, col: s.col, row: s.row, offers: s.offers });
    }
    return out;
  }

  /** What stands over each working building in view: a sign where something is wrong (in the player's own country), and its workers where some are missing or it is pointed at (`cells`). */
  private badgeSpots(halls: HallDraw[], views: Map<string, TownView>, cells: readonly (Cell | null)[], zoom: number, scale: number, near: (c: number) => number, Y: (r: number) => number): BadgeSpot[] {
    const badges: BadgeSpot[] = [];
    const { vw: width, vh: height } = this;
    for (const hall of halls) {
      const view = views.get(hall.key);
      if (!view) continue;
      for (const post of view.posts) {
        const [dc, dr] = cellAt(post.anchor);
        const x = near(hall.col) + (dc + post.w / 2) * zoom;
        const y = Y(hall.row) + dr * zoom + 0.06 * zoom;
        if (x < -40 * scale || y < -20 * scale || x > width + 40 * scale || y > height + 20 * scale) continue;
        const [col, row] = [hall.col + dc, hall.row + dr];
        // What is wrong in another country is not the player's to put right.
        const sign = hall.mine ? signOf(post) : null;
        const workers = Math.min(post.workers, post.want);
        const pointed = cells.some((c) => c && wrapDx(c.col - col) >= 0 && wrapDx(c.col - col) < post.w && c.row >= row && c.row < row + post.h);
        const crew = pointed || (workers < post.want && !post.headless) ? { workers, want: post.want } : null;
        if (sign || crew) badges.push({ x, y, col, row, crew, sign });
      }
    }
    return badges;
  }

  /** Over each tree being felled, how far along it is: a little bar over its crown; and over each boulder being mined. */
  private fellingSpots(views: Map<string, TownView>, zoom: number, near: (c: number) => number, Y: (r: number) => number): { x: number; y: number; share: number; stone: boolean }[] {
    const { vw: width, vh: height } = this;
    const spots: { x: number; y: number; share: number; stone: boolean }[] = [];
    const trees = this.fellTrees;
    for (const view of views.values()) {
      for (const [cell, { share, trees: standing }] of view.felling) {
        const col = cell % GRID_COLS;
        const row = Math.floor(cell / GRID_COLS);
        const x0 = near(col);
        const y0 = Y(row);
        if (x0 < -zoom || y0 < -zoom || x0 > width + zoom || y0 > height + zoom) continue;
        const byte = this.land.byte(col, row);
        const n = treesOn(col, row, byte, treeCount(col, row, byte), standing, trees);
        // The last of the trees standing there goes first (see treesOn); with none standing, it is a planted tree, grown, in the middle of the cell.
        const t = n > 0 ? trees[n - 1] : null;
        spots.push({ x: x0 + (t ? t.x : 0.5) * zoom, y: y0 + (t ? t.y - t.r : 0.13) * zoom, share, stone: false });
      }
      for (const [cell, { share, rocks: lying }] of view.mining) {
        const col = cell % GRID_COLS;
        const row = Math.floor(cell / GRID_COLS);
        const x0 = near(col);
        const y0 = Y(row);
        if (x0 < -zoom || y0 < -zoom || x0 > width + zoom || y0 > height + zoom) continue;
        const byte = this.land.byte(col, row);
        const grown = treeCount(col, row, byte);
        const n = rocksOn(col, row, byte, rockCount(col, row, byte, grown), grown, lying, this.mineRocks);
        // The last of the boulders lying there goes first (see rocksOn).
        const b = n > 0 ? this.mineRocks[n - 1] : null;
        spots.push({ x: x0 + (b ? b.x : 0.5) * zoom, y: y0 + (b ? b.y - b.r : 0.2) * zoom, share, stone: true });
      }
    }
    return spots;
  }

  /** Where a working building works: its cells and the building, outlined. */
  private drawArea(area: AreaDraw, zoom: number, scale: number, near: (c: number) => number, Y: (r: number) => number, now: number): void {
    const cells = area.cells.map((c) => ({ x: near(c.col), y: Y(c.row), col: c.col, row: c.row }));
    const b = area.building;
    drawArea(this.ctx, cells, { x: near(b.col), y: Y(b.row), w: b.w, h: b.h }, zoom, scale, area.color, area.links, area.tied ? linkMarch(now, scale) : null);
  }

  /** Logistics links, warehouse capacity badges, and building frames. */
  private drawLogistics(
    log: LogisticsOverlay,
    zoom: number,
    scale: number,
    near: (c: number) => number,
    Y: (r: number) => number,
    now: number,
  ): void {
    const { ctx } = this;
    // 1. Highlight warehouse footprints.
    for (const s of log.stores) {
      if (!s.cells?.length) continue;
      const color = s.fill >= 1 ? '#d93b3b' : s.hovered ? '#2f8be6' : s.target ? '#d98a14' : '#d9a514';
      ctx.fillStyle = s.hovered ? 'rgba(47, 139, 230, 0.28)' : s.fill >= 1 ? 'rgba(217, 59, 59, 0.22)' : 'rgba(217, 165, 20, 0.18)';
      for (const c of s.cells) {
        ctx.fillRect(near(c.col), Y(c.row), zoom, zoom);
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = (s.hovered ? 2.6 : 1.8) * scale;
      ctx.setLineDash([5 * scale, 4 * scale]);
      for (const c of s.cells) {
        ctx.strokeRect(near(c.col) + scale, Y(c.row) + scale, Math.max(1, zoom - 2 * scale), Math.max(1, zoom - 2 * scale));
      }
      ctx.setLineDash([]);
    }

    // 2. Highlight building frames.
    for (const b of log.buildings) {
      const x = near(b.col);
      const y = Y(b.row);
      const w = b.w * zoom;
      const h = b.h * zoom;
      ctx.beginPath();
      roundRect(ctx, x - 2 * scale, y - 2 * scale, w + 4 * scale, h + 4 * scale, Math.min(0.2 * zoom, 8 * scale));
      ctx.lineWidth = 4 * scale;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
      ctx.stroke();
      ctx.setLineDash([6 * scale, 4 * scale]);
      ctx.lineWidth = 2.2 * scale;
      ctx.strokeStyle = b.color;
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 3. Links: rows of little arrows marching from one end to the other.
    const march = linkMarch(now, scale);
    for (const link of log.links) {
      const x1 = near(link.fromCol);
      const y1 = Y(link.fromRow);
      const x2 = x1 + wrapDx(link.toCol - link.fromCol) * zoom;
      const y2 = Y(link.toRow);
      const dx = x2 - x1;
      const dy = y2 - y1;
      const dist = Math.hypot(dx, dy);
      if (dist < 2 * scale) continue;
      const color = link.blocked ? '#d93b3b' : link.kind === 'in' ? '#1e88a8' : link.kind === 'preview' ? '#2f8be6' : '#d98a14';
      // Slight curve so bidirectional links (e.g. store -> mill & mill -> store) stay visually distinct.
      const bend = Math.min(18 * scale, dist * 0.08) * (link.kind === 'in' ? -1 : 1);
      const mx = (x1 + x2) / 2 - (dy / dist) * bend;
      const my = (y1 + y2) / 2 + (dx / dist) * bend;

      ctx.save();
      drawLinkArrows(ctx, linkArrows(x1, y1, mx, my, x2, y2, scale, march), scale, color);

      // Endpoint circles.
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = color;
      ctx.lineWidth = 2 * scale;
      ctx.beginPath();
      ctx.arc(x1, y1, 4.2 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 4. Pill badges for warehouses and marked buildings.
    const drawPill = (px: number, py: number, text: string, bg: string, border: string) => {
      ctx.save();
      ctx.font = `800 ${Math.round(11 * scale)}px 'Nunito', system-ui, sans-serif`;
      const tw = ctx.measureText(text).width;
      const padX = 7 * scale;
      const h = 20 * scale;
      const w = tw + padX * 2;
      ctx.beginPath();
      roundRect(ctx, px - w / 2, py - h / 2, w, h, h / 2);
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.lineWidth = 1.6 * scale;
      ctx.strokeStyle = border;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, px, py + 0.5 * scale);
      ctx.restore();
    };

    for (const s of log.stores) {
      if (!s.label) continue;
      const bg = s.fill >= 1 ? 'rgba(205, 45, 45, 0.94)' : s.hovered ? 'rgba(35, 118, 210, 0.95)' : s.tied ? 'rgba(156, 98, 12, 0.92)' : 'rgba(34, 48, 62, 0.88)';
      drawPill(near(s.col), Y(s.row), s.label, bg, 'rgba(255, 255, 255, 0.92)');
    }
    for (const b of log.buildings) {
      if (!b.label) continue;
      drawPill(near(b.col + b.w / 2), Y(b.row) - 10 * scale, b.label, b.color, 'rgba(255, 255, 255, 0.92)');
    }
  }

  /** The rectangle being marked as a zone: a dashed frame in the zone's colour. */
  private drawSelection(sel: NonNullable<Scene['selection']>, zoom: number, scale: number, near: (c: number) => number, Y: (r: number) => number): void {
    const { ctx } = this;
    const a = near(sel.col0);
    const b = a + wrapDx(sel.col1 - sel.col0) * zoom;
    const x = Math.min(a, b);
    const w = Math.abs(b - a) + zoom;
    const y = Y(Math.min(sel.row0, sel.row1));
    const h = (Math.abs(sel.row1 - sel.row0) + 1) * zoom;
    const color = sel.color;
    // Just outside the cells, so the frame does not hide the plots' own edges.
    const pad = 2 * scale;
    ctx.beginPath();
    roundRect(ctx, x - pad, y - pad, w + 2 * pad, h + 2 * pad, Math.min(0.2 * zoom, 6 * scale) + pad);
    ctx.fillStyle = sel.erase ? 'rgba(255, 255, 255, 0.3)' : `${color}2e`;
    ctx.fill();
    ctx.lineWidth = 4 * scale;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.stroke();
    ctx.setLineDash([6 * scale, 4 * scale]);
    ctx.lineWidth = 2 * scale;
    ctx.strokeStyle = sel.erase ? '#c0392b' : color;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  /** What lies under the ground where it is known, and the squares surveyed (thin), to be surveyed (dashed) and being picked. */
  private drawUnder(under: NonNullable<Scene['under']>, zoom: number, scale: number, near: (c: number) => number, Y: (r: number) => number): void {
    const { ctx } = this;
    const signs = under.cells.map((c) => ({ x: near(c.col) + zoom / 2, y: Y(c.row) + zoom / 2, kind: c.kind, bad: c.bad })).filter((s) => s.x > -zoom && s.y > -zoom && s.x < this.vw + zoom && s.y < this.vh + zoom);
    drawGroundSigns(ctx, signs, zoom, scale);
    for (const c of under.squares) {
      const x = near(c.col) - c.r * zoom;
      const y = Y(c.row) - c.r * zoom;
      const side = (2 * c.r + 1) * zoom;
      const color = c.state === 'bad' ? '#df4549' : '#3d4753';
      ctx.beginPath();
      roundRect(ctx, x, y, side, side, Math.min(0.2 * zoom, 8 * scale));
      if (c.state === 'pick' || c.state === 'bad') {
        ctx.fillStyle = c.state === 'bad' ? 'rgba(223, 69, 73, 0.16)' : 'rgba(61, 71, 83, 0.16)';
        ctx.fill();
      }
      if (c.state !== 'done') {
        ctx.lineWidth = 4 * scale;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.stroke();
      }
      ctx.setLineDash(c.state === 'plan' ? [6 * scale, 5 * scale] : []);
      ctx.lineWidth = (c.state === 'done' ? 1.5 : 2.5) * scale;
      ctx.strokeStyle = color;
      ctx.stroke();
      ctx.setLineDash([]);
      if (c.state === 'done') continue;
      // The cell where they drill.
      const spot = Math.max(8 * scale, 0.4 * zoom);
      ctx.beginPath();
      roundRect(ctx, x + (side - spot) / 2, y + (side - spot) / 2, spot, spot, 0.2 * spot);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 2 * scale;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    }
  }

  /** Where a farm's fields may go: a dashed frame around the cells, with a faint wash. */
  private drawReach(rect: CellRect, zoom: number, scale: number, near: (c: number) => number, Y: (r: number) => number): void {
    const { ctx } = this;
    const x = near(rect.col0);
    const y = Y(rect.row0);
    const w = (wrapDx(rect.col1 - rect.col0) + 1) * zoom;
    const h = (rect.row1 - rect.row0 + 1) * zoom;
    ctx.fillStyle = 'rgba(181, 129, 79, 0.1)';
    ctx.fillRect(x, y, w, h);
    ctx.setLineDash([5 * scale, 4 * scale]);
    ctx.lineWidth = 2 * scale;
    ctx.strokeStyle = 'rgba(122, 82, 46, 0.75)';
    ctx.strokeRect(x, y, w, h);
    ctx.setLineDash([]);
  }

  /** How much wheat each cell would give: a small tag with its sheaves, from orange (poor land) to green (rich). */
  private drawFertility(cells: NonNullable<Scene['fertility']>, zoom: number, scale: number, near: (c: number) => number, Y: (r: number) => number): void {
    const { vw: width, vh: height } = this;
    const spots: FertilitySpot[] = [];
    for (const c of cells) {
      const x = near(c.col);
      const y = Y(c.row);
      if (x + zoom < 0 || y + zoom < 0 || x > width || y > height) continue;
      spots.push({ x, y, sheaves: c.sheaves, value: c.value });
    }
    drawFertility(this.ctx, spots, zoom, scale);
  }

  /**
   * The land an office of the border gives: its cells washed in gold with a
   * line round them, solid while it gives them and dashed while it would;
   * what it cannot have (another country's) hatched in red.
   */
  private drawLandSquare(square: LandSquare, zoom: number, scale: number, near: (c: number) => number, Y: (r: number) => number): void {
    const { ctx } = this;
    const edge = (cells: { col: number; row: number }[]) => {
      const inside = new Set(cells.map((c) => `${wrapCol(c.col)},${c.row}`));
      const has = (col: number, row: number) => inside.has(`${wrapCol(col)},${row}`);
      const wash = new Path2D();
      const line = new Path2D();
      for (const c of cells) {
        const [x, y] = [near(c.col), Y(c.row)];
        wash.rect(x, y, zoom, zoom);
        if (!has(c.col, c.row - 1)) line.moveTo(x, y), line.lineTo(x + zoom, y);
        if (!has(c.col, c.row + 1)) line.moveTo(x, y + zoom), line.lineTo(x + zoom, y + zoom);
        if (!has(c.col - 1, c.row)) line.moveTo(x, y), line.lineTo(x, y + zoom);
        if (!has(c.col + 1, c.row)) line.moveTo(x + zoom, y), line.lineTo(x + zoom, y + zoom);
      }
      return { wash, line };
    };
    const gives = edge(square.cells);
    ctx.fillStyle = square.on ? 'rgba(242, 194, 48, 0.16)' : 'rgba(242, 194, 48, 0.3)';
    ctx.fill(gives.wash);
    ctx.lineCap = 'round';
    ctx.lineWidth = 5 * scale;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.stroke(gives.line);
    if (!square.on) ctx.setLineDash([8 * scale, 7 * scale]);
    ctx.lineWidth = 2.5 * scale;
    ctx.strokeStyle = '#6a4bb0';
    ctx.stroke(gives.line);
    ctx.setLineDash([]);
    if (square.taken.length) {
      const hatch = new Path2D();
      for (const c of square.taken) {
        const [x, y] = [near(c.col), Y(c.row)];
        hatch.moveTo(x, y + zoom);
        hatch.lineTo(x + zoom, y);
      }
      ctx.lineWidth = 1.6 * scale;
      ctx.strokeStyle = 'rgba(223, 69, 73, 0.7)';
      ctx.stroke(hatch);
    }
    ctx.lineCap = 'butt';
  }

  /** A building being placed: its cells washed in green where it fits, red where it does not, with a frame. */
  private drawGhost(g: NonNullable<Scene['ghost']>, zoom: number, scale: number, near: (c: number) => number, Y: (r: number) => number): void {
    const { ctx } = this;
    const x = near(g.col);
    const y = Y(g.row);
    const color = g.valid ? '#45a85a' : '#df4549';
    ctx.beginPath();
    roundRect(ctx, x, y, g.w * zoom, g.h * zoom, Math.min(0.2 * zoom, 8 * scale));
    ctx.fillStyle = g.valid ? 'rgba(69, 168, 90, 0.3)' : 'rgba(223, 69, 73, 0.3)';
    ctx.fill();
    ctx.lineWidth = 4 * scale;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.stroke();
    ctx.setLineDash([6 * scale, 4 * scale]);
    ctx.lineWidth = 2 * scale;
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.setLineDash([]);
    // While it is stretched out: the line each side being pulled can go to, green and dashed.
    if (g.limits?.length) {
      const edge = new Path2D();
      for (const { side, at } of g.limits) {
        if (side % 2) {
          const lx = near(at) + (side === 1 ? zoom : 0);
          edge.moveTo(lx, y);
          edge.lineTo(lx, y + g.h * zoom);
        } else {
          const ly = Y(at) + (side === 2 ? zoom : 0);
          edge.moveTo(x, ly);
          edge.lineTo(x + g.w * zoom, ly);
        }
      }
      ctx.lineCap = 'round';
      ctx.lineWidth = 7 * scale;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.stroke(edge);
      ctx.setLineDash([9 * scale, 8 * scale]);
      ctx.lineWidth = 4 * scale;
      ctx.strokeStyle = '#1f9d43';
      ctx.stroke(edge);
      ctx.setLineDash([]);
      ctx.lineCap = 'butt';
    }
    if (g.door !== undefined) {
      // The door: a gap marked on its side, an arrow going in through it.
      const w = g.w * zoom;
      const h = g.h * zoom;
      const d = g.door;
      const side = d % 2 ? h : w;
      const len = Math.min(side * 0.5, Math.max(0.36 * zoom, 10 * scale));
      const along = doorAlong(g.w, g.h, d, g.doorPos) * zoom;
      const cx = d === 1 ? x + w : d === 3 ? x : x + along;
      const cy = d === 0 ? y : d === 2 ? y + h : y + along;
      const [ux, uy] = [[0, 1], [-1, 0], [0, -1], [1, 0]][d];
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(4 * scale, 0.09 * zoom);
      ctx.strokeStyle = '#fff6d8';
      ctx.beginPath();
      ctx.moveTo(cx - uy * len * 0.5, cy + ux * len * 0.5);
      ctx.lineTo(cx + uy * len * 0.5, cy - ux * len * 0.5);
      ctx.stroke();
      const a = Math.max(0.5 * zoom, 12 * scale);
      const tip = [cx + ux * a * 0.9, cy + uy * a * 0.9];
      ctx.lineWidth = Math.max(2.5 * scale, 0.05 * zoom);
      ctx.strokeStyle = g.valid ? '#1f6b33' : '#9b2226';
      ctx.beginPath();
      ctx.moveTo(cx - ux * a * 0.5, cy - uy * a * 0.5);
      ctx.lineTo(tip[0], tip[1]);
      ctx.moveTo(tip[0] - ux * a * 0.35 - uy * a * 0.3, tip[1] - uy * a * 0.35 + ux * a * 0.3);
      ctx.lineTo(tip[0], tip[1]);
      ctx.lineTo(tip[0] - ux * a * 0.35 + uy * a * 0.3, tip[1] - uy * a * 0.35 - ux * a * 0.3);
      ctx.stroke();
      ctx.lineCap = 'butt';
    }
  }

  /** A rounded square around a cell, big enough to see when zoomed out. */
  private outline(x: number, y: number, zoom: number, scale: number, thickness: number, color: string): void {
    const half = Math.max(zoom / 2, 6 * scale) + (thickness * scale) / 2;
    const { ctx } = this;
    ctx.beginPath();
    roundRect(ctx, x + zoom / 2 - half, y + zoom / 2 - half, 2 * half, 2 * half, half * 0.4);
    ctx.lineWidth = thickness * scale;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
}

/** How many things lie anywhere in `items` (0 for none). */
function thingCount(items: Items | null | undefined): number {
  if (!items) return 0;
  let n = 0;
  for (let k = 0; k < items.length; k++) if (items[k]) n++;
  return n;
}
