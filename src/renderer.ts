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
  drawBadges,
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
  drawHealthTag,
  drawPeople,
  HEALTH_BAR_FROM,
  drawRoads,
  drawSawmills,
  drawWorkshops,
  drawRound,
  drawHomesteads,
  drawHints,
  type HomesteadSpot,
  roundCentres,
  type RoundSpot,
  drawWorkshopEffects,
  drawSpotEffects,
  type SpotEffect,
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
  type WorkshopEffectSpot,
  type WorkshopSpot,
  SOWN,
  TILLED,
  TO_SOW,
  homeLook,
  TUNDRA,
} from './art';
import { builtStoreys } from './storeys';
import { GROUND_STACK, type Items, itemSpot, PILE, STACK, STORE_STACK } from './items';
import { SITE_GROUND, WORK_GROUND } from './stock';
import { baseMasks, hasInside, modsBuilt, outsideCells, outsideOf, pensOf, ringOf, spotPoints } from './stores';
import { drawMods, type ModSpot } from './mod-art';
import { MOD_RING } from './mods';
import { homesteadAt } from './homestead';
import { Camera, type FlatView } from './camera';
import { CROP_KIND, emptySolids, worldCell, type Solids, type SolidProp } from './world3d';
import { boxOf, doorAlong, frontOf, HALL_BOX, placeDoors, type Point } from './buildings';
import { decayOf, RUINS } from './ruins';
import { oldSquare, overgrow, remains, type RuinBox, weather } from './ruin-art';
import {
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
import { Atlas } from './atlas';
import { TreeLayer, WOOD_SHADE, WOOD_TINTS } from './forest';
import type { Cell } from './grid';
import { LandMask } from './land';
import { JEEP_SIZE, SEATS } from './jeep';
import { PERSON_RADIUS, type TownView } from './people';
import { cellAt, cellIndex, doorSide, type Side } from './routes';
import { wrapDx } from './territory';
import { MAX_TREES, type Tree, treeCount, treesOn, woodCover } from './trees';
import { type Rock, rockCount, rocksOn } from './rocks';
import { tilesInView } from './view-tiles';
import { reachAt, reachIndex, UNBUILD } from './gather';
import { CHUNK_CELLS, chunkCorner, NO_ROAD, ROAD_BUILT, roadExtent, roadOn, WAY_CHUNK, WAY_R, WAY_ROAD, wayAtCell, type WayChunks } from './ways';
import {
  type CellRect,
  type Building,
  COMMERCIAL,
  FIELD,
  FIELD_SOWN,
  FIELD_TILLED,
  FIELD_TO_SOW,
  isField,
  isHome,
  isOldWork,
  isRoad,
  layoutOf,
  onQuay,
  RESIDENTIAL,
  ROAD,
  WAREHOUSE,
  ZONE_CELLS,
  ZONE_SIDE,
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
  col: number;
  row: number;
  /** Outer colour: the border's outer side, the hall's roof, the flag's upper half. */
  color: Rgb;
  /** Inner colour: the border's inner side, the faint fill, the dome, the flag's lower half. */
  inner: Rgb;
  zones: ZoneGrid | null;
  /** What its buildings and homes are built of (see looks.ts), if anything was picked. */
  looks?: Uint8Array | null;
  /** Its land where an older neighbour has part of its territory (see territory.ts landMask); null or left out for the whole disc. */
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
  /** The ovens of its bakeries of any size, by north-west cell (see StoreData.ovens). */
  ovens?: Map<number, number> | null;
  /** The work places of its farms, piers and sawmills (see workSpotsOf in stores.ts). */
  yards?: Map<number, number> | null;
  /** What its working buildings built right round them (see StoreData.outside). */
  outside?: Map<number, number> | null;
  /** What modification stands at each work place of its working buildings (see StoreData.mods). */
  mods?: Map<number, string> | null;
  /** The windows its player set in its buildings, by north-west cell (see windows.ts). */
  windows?: Map<number, string> | null;
  /** The storeys of its homes, by north-west cell (see storeys.ts). */
  storeys?: Map<number, string> | null;
  /** Where along their walls the doors of its working buildings of any size are, by north-west cell (see StoreData.doors). */
  doors?: Map<number, number> | null;
  /** What its player marked to gather on each cell (0: nothing), shown only to them. */
  gather?: Uint8Array | null;
  /** Road past its border (see ways.ts), chunk by chunk, if any. */
  ways?: WayChunks | null;
  /** How far its road goes from the hall, in cells along either axis (see ways.ts wayReach), when further than people walk anyway. */
  reach?: number;
}

/** The town hall of a country that died out, and its town, fallen into ruins (see ruins.ts). */
export interface RuinDraw extends HallDraw {
  /** When it fell (server milliseconds). */
  fell: number;
}

/** A dashed logistics link drawn on the map (building ⇢ warehouse, source ⇢ workshop, or live pick preview). */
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

/** Dashed logistics lines, warehouse fill badges, and building highlights drawn on the top overlay. */
export interface LogisticsOverlay {
  links: LogisticsLink[];
  stores: LogisticsStoreBadge[];
  buildings: LogisticsBuildingMark[];
}

/** What the game puts on the map besides the land itself. */
export interface Scene {
  halls: HallDraw[];
  /** Towns of countries that died out, falling apart. */
  ruins: RuinDraw[];
  /** The server's time now (milliseconds): how far each town in ruins has fallen apart goes by it. */
  now: number;
  /** The last people of a country that died out, lying where they fell for a while (cells from the hall, as TownView.dead); null for none. */
  ruinBodies?(ruin: RuinDraw, now: number): Point[] | null;
  /** What lies in a town in ruins, left where it lay (see salvage.ts), as it is now; null for nothing. */
  ruinItems?(ruin: RuinDraw): Items | null;
  /** Where the player is about to found a country, and whether the place is free. */
  preview: { col: number; row: number; color: Rgb; inner: Rgb; valid: boolean; land?: Uint8Array | null } | null;
  /** A rectangle of cells being marked as a zone or a field (or cleared of it), in the colour of what it marks. */
  selection: (CellRect & { color: string; erase: boolean }) | null;
  /** A building being placed: its north-west cell, size in cells, and whether it fits there. */
  ghost: { col: number; row: number; w: number; h: number; valid: boolean; door?: number; doorPos?: number } | null;
  /** Where fields may go while they are being marked: a rectangle of cells shown dashed. */
  reach: CellRect | null;
  /** How much wheat the land there would give, per cell, while fields are marked or sown: sheaves a cell, and fertility (1: ordinary). */
  fertility?: { col: number; row: number; sheaves: number; value: number }[] | null;
  /** Where a working building works (shown on request): its cells, its colour, and the building itself. */
  /** Where a building works, with `links`: a line from it to each patch of its cells (a farm to its fields). */
  area: {
    cells: { col: number; row: number }[];
    color: string;
    building: { col: number; row: number; w: number; h: number };
    links?: boolean;
    /** While building in a working building: the cells where a tap builds something now. */
    hints?: { col: number; row: number }[];
    /** And what would stand round it after a tap on the cell under the pointer, drawn see-through (see RoundSpot). */
    preview?: { kind: string; spots: number; pens: number; water: number; material: number; shore?: number };
  } | null;
  /** Logistics links, warehouse badges, and building marks shown on selection, while binding, or in logistics mode. */
  logistics?: LogisticsOverlay | null;
  /** Roofs on the buildings; off, the insides show and who is in them. */
  roofs: boolean;
  /** The storey of a home its window shows (see storeys.ts): its hall, its north-west cell, and the storey (1 the ground floor). */
  floor?: { hall: string; anchor: number; floor: number } | null;
  /** Full-detail land tiles to load even out of view (under the player's own country, whose people work on). */
  keep: number[];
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
/** From this zoom (CSS pixels per cell) on, people walk the streets. */
export const PEOPLE_MIN_ZOOM = 2.5;
/** From this zoom (CSS pixels per cell) on, working buildings carry a tag with their workers. */
const BADGES_MIN_ZOOM = 7;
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
/** Whether the cell (dc, dr) from a hall is its land, by its mask (see territory.ts landMask). */
function ownCell(land: Uint8Array, dc: number, dr: number): boolean {
  if (Math.abs(dc) > TERRITORY_RADIUS || Math.abs(dr) > TERRITORY_RADIUS) return false;
  return land[(dr + TERRITORY_RADIUS) * ZONE_SIDE + dc + TERRITORY_RADIUS] === 1;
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
  /** One cell per sample: the slot of the shade of the woods over it, drawn while zoomed out (-1 where no tree grows). */
  wood: number;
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
      if (!crops.plants[i] && !crops.units[i]) continue;
      mix(i);
      mix(crops.plants[i] * 256 + crops.units[i]);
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
  /** The storey of a home its window shows (see Scene.floor). */
  private floor: { hall: string; anchor: number; floor: number } | null = null;
  /** The people as last drawn, big enough to tap on: where (CSS pixels), and the one tapped on (see tapPerson). */
  private tappable: { hall: string; id: number; x: number; y: number; r: number }[] = [];
  private tapped: { hall: string; id: number } | null = null;
  /** The one tapped on, where they were just drawn: their health is written over everything else. */
  private tag: { spot: PersonSpot; r: number } | null = null;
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
  private readonly atlas = new Atlas(PIECE, ATLAS_ACROSS);
  private readonly image = new ImageData(PIECE, PIECE);
  private readonly pixels = new Uint32Array(this.image.data.buffer);
  private readonly woodImage = new ImageData(PIECE, PIECE);
  private readonly woodPixels = new Uint32Array(this.woodImage.data.buffer);
  private readonly trees: TreeLayer;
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
    const ctx = canvas.getContext('2d', { alpha: false });
    const over = top.getContext('2d');
    if (!ctx || !over) throw new Error('Canvas 2D is not available');
    this.ctx = this.ground = ctx;
    this.over = over;
    this.trees = new TreeLayer(land);
  }

  resize(cssWidth: number, cssHeight: number, pixelRatio: number): void {
    const width = Math.max(1, Math.round(cssWidth * pixelRatio));
    const height = Math.max(1, Math.round(cssHeight * pixelRatio));
    for (const c of [this.canvas, this.top]) {
      if (c.width === width && c.height === height) continue;
      c.width = width;
      c.height = height;
      this.dirty = true;
    }
  }

  /** Some of the land or trees on screen are still to be painted (stand-ins show meanwhile). */
  get painting(): boolean {
    return this.dirty;
  }

  /** Draw the ground again next frame, whatever changed (its canvas may have been lost). */
  invalidate(): void {
    this.dirty = true;
    // The pages of the land's pictures may have lost theirs too.
    for (const piece of this.pieces.values()) piece.stale = true;
  }

  render(eye: Camera, hover: Cell | null, selected: Cell | null, palette: Palette, scene: Scene, now = Date.now()): void {
    const started = performance.now();
    const scale = this.canvas.width / eye.width; // device pixels per CSS pixel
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
    this.animating = false;
    this.floor = scene.floor ?? null;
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
    if (
      this.dirty ||
      sums.now !== this.groundNow ||
      (sums.soon !== this.groundSoon && started - this.groundAt >= SLOW_MS) ||
      key.length !== this.groundKey.length ||
      key.some((v, i) => v !== this.groundKey[i])
    ) {
      this.dirty = false;
      this.groundKey = key;
      this.groundNow = sums.now;
      this.groundSoon = sums.soon;
      this.groundAt = started;
      this.ctx = this.ground;
      this.drawGround(camera, palette, scene, halls, views, started, scale, zoom, X, Y, near, ruins, stages);
    }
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
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.top.width, this.top.height);
    ctx.setTransform(...this.base);
    this.tappable.length = 0;
    this.tag = null;
    if (views.size || bodies.length) this.drawPeople(halls, views, zoom, scale, near, Y, now, scene.roofs, bodies);
    if (halls.length && zoom >= 10 * scale) this.drawWorkshopEffects(halls, views, zoom, scale, near, Y, now, !scene.roofs);
    if (views.size && camera.zoom >= BADGES_MIN_ZOOM) this.drawBadges(halls, views, zoom, scale, near, Y);
    if (views.size && camera.zoom >= TREES_MIN_ZOOM) this.drawFelling(views, zoom, scale, near, Y);
    if (scene.area) this.drawArea(scene.area, zoom, scale, near, Y);
    if (scene.logistics) {
      this.drawLogistics(scene.logistics, zoom, scale, near, Y, now);
      if (scene.logistics.links.length) this.animating = true;
    }
    if (scene.reach) this.drawReach(scene.reach, zoom, scale, near, Y);
    if (scene.fertility?.length) this.drawFertility(scene.fertility, zoom, scale, near, Y);
    if (scene.selection) this.drawSelection(scene.selection, zoom, scale, near, Y);
    if (scene.ghost) this.drawGhost(scene.ghost, zoom, scale, near, Y);
    // The cell tapped (its card shows below) keeps a light frame, as the cell under the pointer has.
    if (selected) this.outline(near(selected.col), Y(selected.row), zoom, scale, 2.5, css(palette.hover, 0.95));
    if (hover) this.outline(near(hover.col), Y(hover.row), zoom, scale, 2, css(palette.hover, 0.85));
    // Set as the people are drawn (which the compiler cannot see).
    const tag = this.tag as { spot: PersonSpot; r: number } | null;
    if (tag) drawHealthTag(ctx, tag.spot, tag.r, scale);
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
      sol.yards = [];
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
      for (const hall of halls) this.fillTerritory(near(hall.col), Y(hall.row), zoom, hall.inner, TERRITORY_FILL, hall.land);
      // Towns in ruins have no border; living countries' land and buildings go over them.
      ruins.forEach((ruin, k) => this.drawRuin(ruin, stages[k], scene.halls, zoom, scale, near, Y, !scene.roofs, camera.zoom >= HALLS_MIN_ZOOM));
      for (const hall of halls) this.drawZones(hall, views.get(hall.key) ?? null, zoom, scale, near, Y, !scene.roofs);
      for (const hall of halls) this.drawBorder(near(hall.col), Y(hall.row), zoom, border, hall.color, hall.inner, hall.land);
      // What towns in ruins left lying about lies where it lay, on living countries' land too.
      if (scene.ruinItems) for (const ruin of ruins) this.drawRuinItems(scene.ruinItems(ruin), near(ruin.col), Y(ruin.row), zoom, scale, ruin);
    }
    const preview = scene.preview;
    if (preview) {
      const taken = !preview.valid;
      const outer: Rgb = taken ? [0.88, 0.22, 0.24] : preview.color;
      const inner: Rgb = taken ? [1, 0.62, 0.62] : preview.inner;
      const x = near(preview.col);
      const y = Y(preview.row);
      this.fillTerritory(x, y, zoom, inner, 2 * TERRITORY_FILL, preview.land);
      this.drawBorder(x, y, zoom, border, outer, inner, preview.land);
      if (taken || camera.zoom < HALLS_MIN_ZOOM) {
        ctx.fillStyle = css(outer, 0.5);
        ctx.fillRect(x - HALF * zoom, y - HALF * zoom, HALL_SIZE * zoom, HALL_SIZE * zoom);
      }
    }
    if (camera.zoom >= HALLS_MIN_ZOOM) {
      for (const hall of halls) {
        const door = views.get(hall.key)?.door ?? this.doorOf(hall);
        if (this.solid) this.solids.halls.push({ key: hall.key, col: hall.col - HALF, row: hall.row - HALF, color: hall.color, inner: hall.inner, door, alpha: 1 });
        // Roofs off, the flat map shows the inside between the 3D walls.
        if (!this.solid || !scene.roofs) drawHall(ctx, near(hall.col) - HALF * zoom, Y(hall.row) - HALF * zoom, zoom, hall.color, hall.inner, 1, door, !scene.roofs);
      }
      if (preview?.valid) {
        const door = doorSide(preview, (col, row) => this.land.byte(col, row) % CODES);
        if (this.solid) this.solids.halls.push({ key: 'preview', col: preview.col - HALF, row: preview.row - HALF, color: preview.color, inner: preview.inner, door, alpha: 0.6 });
        else drawHall(ctx, near(preview.col) - HALF * zoom, Y(preview.row) - HALF * zoom, zoom, preview.color, preview.inner, 0.6, door);
      }
    }
  }

  /** The things a town in ruins left lying about, each where it lies close up, a block per cell from far away (as in a living town). */
  private drawRuinItems(lying: Items | null | undefined, x0: number, y0: number, zoom: number, scale: number, ruin: { col: number; row: number }): void {
    if (!lying || !lying.some((v) => v !== 0)) return;
    const canvas = { width: this.vw, height: this.vh };
    const items: ItemSpot[] = [];
    const things: ThingSpot[] = [];
    const close = zoom >= 8 * scale;
    for (let i = 0; i < ZONE_CELLS; i++) {
      if (!lying[i * STACK]) continue;
      const dc = (i % ZONE_SIDE) - TERRITORY_RADIUS;
      const dr = Math.floor(i / ZONE_SIDE) - TERRITORY_RADIUS;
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
      // In piles: one in the middle of the cell, or as on a warehouse's when there were more.
      const seed = cellHash(ruin.col + dc, ruin.row + dr);
      const turn = ((seed & 7) - 3.5) * 0.08;
      for (let k = 0; k < n; k++) {
        const [px, py] = n > PILE ? itemSpot(i, k) : [dc + 0.5, dr + 0.5];
        things.push({ x: x0 + px * zoom, y: y0 + py * zoom, kind: lying[i * STACK + k], angle: n > PILE ? 0 : turn, pile: k % PILE });
      }
    }
    drawItems(this.ctx, items, things, zoom, scale);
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
              // picture, which covers four of these for the price of one.
              const s = step * 2;
              const ptx = tx >> 1;
              const pty = ty >> 1;
              if (s > MAX_STEP) piece = this.paint(step, tx, ty, ...size(step, tx, ty));
              else if (!this.pieces.has(`${s}/${ptx}/${pty}`)) this.paint(s, ptx, pty, ...size(s, ptx, pty));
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
        this.ctx.globalAlpha = woods;
        this.blit(atlas.page(piece.wood), atlas.x(piece.wood), atlas.y(piece.wood), piece.w, piece.h, col, row, step, X, Y);
        this.ctx.globalAlpha = 1;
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
  private blit(canvas: HTMLCanvasElement, sx: number, sy: number, w: number, h: number, col: number, row: number, step: number, X: (c: number) => number, Y: (r: number) => number): void {
    // Whole device pixels at both edges, so neighbouring pictures meet without seams.
    const x0 = Math.round(X(col));
    const y0 = Math.round(Y(row));
    const x1 = Math.round(X(col + w * step));
    const y1 = Math.round(Y(row + h * step));
    if (x1 <= 0 || y1 <= 0 || x0 >= this.vw || y0 >= this.vh) return;
    this.ctx.drawImage(canvas, sx, sy, w, h, x0, y0, x1 - x0, y1 - y0);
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
    // Bytes with RIM_WIDTH extra cells all round, then the colour each cell shows.
    const P = RIM_WIDTH;
    const lines = Array.from({ length: rows + 2 * P }, (_, i) => {
      const line = new Uint8Array(count + 2 * P);
      this.land.readRow(Math.min(GRID_ROWS - 1, Math.max(0, r0 - P + i)), c0 - P, count + 2 * P, line);
      return line;
    });
    const shown = new Uint32Array(rows * count);
    for (let r = 0; r < rows; r++) for (let k = 0; k < count; k++) shown[r * count + k] = this.colorAt(lines, r + P, k + P);
    const paths = new Map<number, Path2D>();
    const round = zoom * 0.35;
    for (let r = 1; r < rows - 1; r++) {
      const y = Y(r0 + r);
      for (let k = 1; k < count - 1; k++) {
        const i = r * count + k;
        const own = shown[i];
        const west = shown[i - 1];
        const east = shown[i + 1];
        const north = shown[i - count];
        const south = shown[i + count];
        if (west === own && east === own && north === own && south === own) continue;
        const x = X(c0 + k);
        for (const [side, vert, cx, cy, sx, sy] of [
          [west, north, x, y, 1, 1],
          [east, north, x + zoom, y, -1, 1],
          [west, south, x, y + zoom, 1, -1],
          [east, south, x + zoom, y + zoom, -1, -1],
        ] as const) {
          if (side === own || side !== vert) continue;
          let path = paths.get(side);
          if (!path) paths.set(side, (path = new Path2D()));
          // A small rounded corner: the corner square outside a quarter circle.
          path.moveTo(cx, cy);
          path.lineTo(cx + sx * round, cy);
          path.arcTo(cx, cy, cx, cy + sy * round, round);
          path.closePath();
        }
      }
    }
    const { ctx } = this;
    ctx.globalAlpha = alpha;
    for (const [color, path] of paths) {
      ctx.fillStyle = `rgb(${color & 255}, ${(color >>> 8) & 255}, ${(color >>> 16) & 255})`;
      ctx.fill(path);
    }
    ctx.globalAlpha = 1;
  }

  /**
   * Close up: thin darker lines along the edges of every cell, land and sea
   * alike, one line per row and per column across the screen.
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
    this.ctx.strokeStyle = `rgba(0, 0, 0, ${0.11 * alpha})`;
    this.ctx.stroke(path);
  }

  /** The cells of a territory around the hall whose centre cell's corner is at (x, y), as one path. */
  private territoryPath(x: number, y: number, zoom: number, land?: Uint8Array | null): Path2D {
    const area = new Path2D();
    if (land) {
      // Part of it an older neighbour's: the country's own cells, row by row in runs.
      for (let dr = -RADIUS; dr <= RADIUS; dr++) {
        const top = Math.round(y + dr * zoom);
        const bottom = Math.round(y + (dr + 1) * zoom);
        for (let dc = -RADIUS; dc <= RADIUS; dc++) {
          if (!ownCell(land, dc, dr)) continue;
          let end = dc;
          while (end < RADIUS && ownCell(land, end + 1, dr)) end++;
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
        // Part of it an older neighbour's: along every side of a cell of its own that the next cell is not.
        for (let dr = -RADIUS; dr <= RADIUS; dr++) {
          const top = y + dr * zoom;
          for (let dc = -RADIUS; dc <= RADIUS; dc++) {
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

  /**
   * What a working building built inside and round it (see mods.ts), as it
   * stands in 3D: each place's character and cell, and (in Solids.busy)
   * which of them someone works at now.
   */
  private propsOf(hall: HallDraw, view: TownView | null, b: Building, key: string, stores: Parameters<typeof modsBuilt>[1]): SolidProp[] {
    if (b.planned || !hasInside(b)) return [];
    const out: SolidProp[] = [];
    const ring = ringOf(b.w, b.h);
    const text = hall.mods?.get(b.anchor) ?? '';
    const busy = view?.posts.find((q) => q.anchor === b.anchor)?.busy ?? 0;
    let next = 0;
    for (const m of modsBuilt(b, stores)) {
      const id = text[m.outside ? MOD_RING + m.k : m.k];
      const [c, r] = m.outside ? ring[m.k] : [m.k % b.w, Math.floor(m.k / b.w)];
      const water = m.outside && this.land.byte(hall.col + b.dc + c, hall.row + b.dr + r) % CODES === 0;
      let on = false;
      for (let n = 0; n < m.mod.workers; n++) on = ((busy >> next++) & 1) === 1 || on;
      if (on) this.solids.busy.add(`${key}#${out.length}`);
      // Nor through what was built out of doors.
      if (m.outside) this.solids.clear.add(worldCell(hall.col + b.dc + c, hall.row + b.dr + r));
      out.push({ id: !id || id === '0' ? (m.outside ? 'out' : 'in') : id, c, r, outside: m.outside, water });
    }
    // A farm's animal pens round it.
    if (b.kind === 'farm') {
      const { pens } = outsideOf(b, { outside: hall.outside ?? undefined });
      ring.forEach(([c, r], k) => {
        if (!(pens & (1 << k))) return;
        out.push({ id: 'pen', c, r, outside: true, water: false });
        this.solids.clear.add(worldCell(hall.col + b.dc + c, hall.row + b.dr + r));
      });
    }
    return out;
  }

  /** What shows of a town in ruins: its zones and buildings but those on a living country's land, and whether its town hall does. */
  private ruinPartsOf(ruin: RuinDraw, living: HallDraw[]): RuinParts {
    const R = TERRITORY_RADIUS;
    const reach = 2 * R + 2;
    const over = living.filter((h) => Math.abs(wrapDx(h.col - ruin.col)) <= reach && Math.abs(h.row - ruin.row) <= reach);
    const near = over.map((h) => `${h.col},${h.row}`).join(';');
    const known = this.ruinParts.get(ruin.key);
    if (known && known.zones === ruin.zones && known.near === near) return known.parts;
    const taken = (dc: number, dr: number) =>
      over.some((h) => {
        const x = wrapDx(ruin.col + dc - h.col);
        const y = ruin.row + dr - h.row;
        return x * x + y * y <= TERRITORY_R2;
      });
    let zones = ruin.zones;
    if (zones && over.length) {
      const grid = zones.slice();
      const cellOf = (i: number): [number, number] => [(i % ZONE_SIDE) - R, Math.floor(i / ZONE_SIDE) - R];
      // A building partly on their land goes whole.
      for (const b of layoutOf(zones).buildings) if (b.cells.some((i) => taken(...cellOf(i)))) for (const i of b.cells) grid[i] = 0;
      for (let i = 0; i < ZONE_CELLS; i++) if (grid[i] && taken(...cellOf(i))) grid[i] = 0;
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
   * road past the border, or only what is on its square.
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
  ): void {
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
    const ids = hall.stores ?? null;
    // Which patch of zone a cell is in: residential, commercial, or one warehouse or another (0: none).
    const regionAt = (dc: number, dr: number) => {
      if (!grid || Math.abs(dc) > TERRITORY_RADIUS || Math.abs(dr) > TERRITORY_RADIUS) return 0;
      const k = (dr + TERRITORY_RADIUS) * ZONE_SIDE + dc + TERRITORY_RADIUS;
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
    // Road (built or planned, past the border too), or the town hall's square, which roads lead into.
    const leads = (dc: number, dr: number) => {
      if (Math.abs(dc) <= HALF && Math.abs(dr) <= HALF) return true;
      if (grid && Math.abs(dc) <= TERRITORY_RADIUS && Math.abs(dr) <= TERRITORY_RADIUS && isRoad(grid[(dr + TERRITORY_RADIUS) * ZONE_SIDE + dc + TERRITORY_RADIUS])) return true;
      // A port's shore end: road leads onto it.
      if (grid && Math.abs(dc) <= TERRITORY_RADIUS && Math.abs(dr) <= TERRITORY_RADIUS && quays.has((dr + TERRITORY_RADIUS) * ZONE_SIDE + dc + TERRITORY_RADIUS)) return true;
      if (wayAtCell(ways, hall.col + dc, hall.row + dr) > 0) return true;
      // Another country's road there (a town in ruins' only as built): the two join up.
      const col = hall.col + dc;
      const row = hall.row + dr;
      for (const o of mates) if (roadOn(o, col, row) !== NO_ROAD) return true;
      for (const o of ruinMates) if (roadOn(o, col, row) === ROAD_BUILT) return true;
      return false;
    };
    // Road past the border, chunk by chunk, on screen.
    for (const [id, chunk] of ways ?? []) {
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
        if (!onScreen(x, y, 1, 1) || dc * dc + dr * dr <= TERRITORY_R2) continue;
        // Road only planned is forgotten with the country that planned it.
        if (ruin && v !== WAY_ROAD) continue;
        const sides = (leads(dc, dr - 1) ? 1 : 0) | (leads(dc + 1, dr) ? 2 : 0) | (leads(dc, dr + 1) ? 4 : 0) | (leads(dc - 1, dr) ? 8 : 0);
        if (v === WAY_ROAD) roads.push({ x, y, sides });
        else planned.push({ x, y, sides, progress: view?.wayProgress.get((r0 + kr) * GRID_COLS + c0 + kc) ?? 0 });
      }
    }
    for (let i = 0; grid && i < ZONE_CELLS; i++) {
      const kind = grid[i];
      if (!kind) continue;
      const dc = (i % ZONE_SIDE) - TERRITORY_RADIUS;
      const dr = Math.floor(i / ZONE_SIDE) - TERRITORY_RADIUS;
      const x = x0 + dc * zoom;
      const y = y0 + dr * zoom;
      if (!onScreen(x, y, 1, 1)) continue;
      if (isRoad(kind)) {
        if (ruin && kind !== ROAD) continue;
        const sides = (leads(dc, dr - 1) ? 1 : 0) | (leads(dc + 1, dr) ? 2 : 0) | (leads(dc, dr + 1) ? 4 : 0) | (leads(dc - 1, dr) ? 8 : 0);
        if (kind === ROAD) roads.push({ x, y, sides });
        else planned.push({ x, y, sides, progress: view?.progress.get(i) ?? 0 });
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
        const field = { x, y, stage, progress: view?.progress.get(i) ?? 0, growth: sown ? crops.growth[i] : 0, units: sown ? crops.units[i] : 0, plants: sown ? crops.plants[i] : 0 };
        fields.push(field);
        // In 3D the wheat stands up on its field.
        if (solid) for (const [px, py, k] of plantSpots(field)) this.solids.things.push({ x: hall.col + dc + px, y: hall.row + dr + py, kind: CROP_KIND + k, angle: ((cellHash(hall.col + dc, hall.row + dr) + px * 97) % 7) * 0.9, pile: -1 });
      } else if (kind === WAREHOUSE) {
        stores.push({ x, y, col: hall.col + dc, row: hall.row + dr, edges: edgesOf(dc, dr) });
      }
    }
    // Areas the player marked to gather from.
    const gather: GatherSpot[] = [];
    // Road and homes marked to pull down, with how far along their builders are.
    const doomed: { x: number; y: number; progress: number }[] = [];
    const marks = hall.gather;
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
    const lying = view?.items;
    const spots = view?.things;
    if (lying && spots) {
      const near = zoom >= 8 * scale;
      for (let i = 0; i < ZONE_CELLS; i++) {
        if (!lying[i * STACK]) continue;
        const x = x0 + ((i % ZONE_SIDE) - TERRITORY_RADIUS) * zoom;
        const y = y0 + (Math.floor(i / ZONE_SIDE) - TERRITORY_RADIUS) * zoom;
        if (!onScreen(x, y, 1, 1)) continue;
        let n = 0;
        while (n < STACK && lying[i * STACK + n]) n++;
        const onStore = grid?.[i] === WAREHOUSE || spots.ground[i] === WORK_GROUND;
        if (!near) {
          // A block per cell, a band of it per kind (things of a kind lie together).
          for (let k = 0; k < n; ) {
            const kind = lying[i * STACK + k];
            let run = 1;
            while (k + run < n && lying[i * STACK + k + run] === kind) run++;
            items.push({ x, y, kind, count: run, below: k, total: n, cap: onStore ? STORE_STACK : GROUND_STACK });
            k += run;
          }
          continue;
        }
        // In piles of three on a warehouse's ground and on open ground; on a building site's cell, as it lies.
        const piled = spots.ground[i] !== SITE_GROUND;
        for (let k = 0; k < n; k++) {
          const at = i * STACK + k;
          if (solid) {
            this.solids.things.push({ x: hall.col + spots.px[at], y: hall.row + spots.py[at], kind: lying[at], angle: spots.pa[at], pile: piled ? k % PILE : -1 });
            continue;
          }
          things.push({
            x: x0 + spots.px[at] * zoom,
            y: y0 + spots.py[at] * zoom,
            kind: lying[at],
            angle: spots.pa[at],
            pile: piled ? k % PILE : undefined,
          });
        }
      }
    }
    const homes: HomeSpot[] = [];
    const farms: FarmSpot[] = [];
    const mills: SawmillSpot[] = [];
    const workshops: WorkshopSpot[] = [];
    const round: RoundSpot[] = [];
    const homesteads: HomesteadSpot[] = [];
    const built = layoutOf(grid).buildings;
    placeDoors(built, hall.doors);
    // Homesteads round working buildings (see homestead.ts): their ground, fence and path to the road.
    if (!ruin && grid) {
      const taken = new Set(outsideCells(built, { outside: hall.outside ?? undefined }));
      // Open flat ground with no trees on it (wild ones left standing, or planted).
      const flat = (i: number) => {
        const [dc, dr] = cellAt(i);
        const byte = this.land.byte(hall.col + dc, hall.row + dr);
        const code = byte % CODES;
        if (code < 1 || code > 3 || hall.grove?.wood[i]) return false;
        return treeCount(hall.col + dc, hall.row + dr, byte) <= (hall.felled?.[i] ?? 0);
      };
      const px = (i: number): [number, number] => {
        const [dc, dr] = cellAt(i);
        return [x0 + dc * zoom, y0 + dr * zoom];
      };
      for (const b of built) {
        if (b.planned || !hasInside(b) || b.kind === 'port' || !onScreen(x0 + (b.dc - 4) * zoom, y0 + (b.dr - 4) * zoom, b.w + 8, b.h + 8)) continue;
        const h = homesteadAt(b, grid, { outside: hall.outside ?? undefined }, flat, taken);
        if (!h.path.length && !h.level) continue;
        const ground = h.cells.filter((i) => !h.own.has(i));
        // In 3D no tree stands up through a homestead.
        if (solid) for (const i of h.cells) this.solids.clear.add(worldCell(hall.col + cellAt(i)[0], hall.row + cellAt(i)[1]));
        const [fx, fy] = frontOf(b);
        const path: [number, number][] = [];
        if (h.path.length) {
          path.push([x0 + fx * zoom, y0 + fy * zoom]);
          for (const i of h.path) path.push(px(i).map((v) => v + zoom / 2) as [number, number]);
          const [lx, ly] = px(h.path[h.path.length - 1]);
          const [rx, ry] = px(h.road);
          path.push([(lx + rx) / 2 + zoom / 2, (ly + ry) / 2 + zoom / 2]);
        }
        // Flowers by the gate on a fine homestead, along the fence on the finest.
        const gateCell = h.gate ? h.gate[0] : (h.path[0] ?? b.anchor);
        const [gc, gr] = cellAt(gateCell);
        const byGate = h.free.slice().sort((a, c) => {
          const [ac, ar] = cellAt(a);
          const [cc, cr] = cellAt(c);
          return Math.hypot(ac - gc, ar - gr) - Math.hypot(cc - gc, cr - gr);
        });
        const flowers = h.level >= 3 ? byGate.slice(0, 5) : h.level >= 2 ? byGate.slice(0, 2) : [];
        // Where nothing is free round it, flowers line the path's start instead.
        const beds: [number, number][] = [];
        const want = h.level >= 3 ? 5 : h.level >= 2 ? 2 : 0;
        for (let k = 0; k + 1 < path.length && flowers.length + beds.length < want; k++) {
          const [ax, ay] = path[k];
          const [bx, by] = path[k + 1];
          const len = Math.hypot(bx - ax, by - ay) || 1;
          const [nx, ny] = [-(by - ay) / len, (bx - ax) / len];
          for (const t of [0.35, 0.75]) {
            for (const sgn of [1, -1]) {
              if (flowers.length + beds.length >= want) break;
              beds.push([ax + (bx - ax) * t + sgn * nx * 0.3 * zoom, ay + (by - ay) * t + sgn * ny * 0.3 * zoom]);
            }
          }
        }
        let bench: [number, number, number] | null = null;
        if (h.level >= 3) {
          const side = b.door ?? 2;
          // Beside the path, clear of it.
          const [pc, pr] = h.path.length ? cellAt(h.path[0]) : [fx - 0.5, fy - 0.5];
          const out: [number, number] = [[0, -0.22], [0.22, 0], [0, 0.22], [-0.22, 0]][side] as [number, number];
          const bx = (side % 2 ? fx : pc + 0.5 + 0.6) + out[0];
          const by = (side % 2 ? pr + 0.5 + 0.6 : fy) + out[1];
          const at = cellIndex(Math.floor(bx), Math.floor(by));
          if (at >= 0 && !h.own.has(at) && (h.cells.includes(at) || (grid[at] === 0 && flat(at) && !taken.has(at)))) bench = [x0 + bx * zoom, y0 + by * zoom, side];
        }
        if (solid) {
          // Its fence, gate, flowers and bench stand up in 3D (cells from the hall's middle).
          const at = (i: number) => cellAt(i);
          const back = ([x, y]: [number, number]): [number, number] => [(x - x0) / zoom, (y - y0) / zoom];
          this.solids.yards.push({
            key: `${hall.key}/${b.anchor}`,
            col: hall.col,
            row: hall.row,
            fence: h.fence.map(([i, side]) => [...at(i), side] as [number, number, number]),
            gate: h.gate ? ([...at(h.gate[0]), h.gate[1]] as [number, number, number]) : null,
            level: h.level,
            flowers: flowers.map(at),
            beds: beds.map(back),
            bench: bench ? ([...back([bench[0], bench[1]]), bench[2]] as [number, number, number]) : null,
            seed: cellHash(hall.col + b.dc, hall.row + b.dr) % 1000,
          });
        }
        homesteads.push({
          ground: ground.map(px),
          fence: h.fence.map(([i, side]) => [...px(i), side] as [number, number, number]),
          gate: h.gate ? ([...px(h.gate[0]), h.gate[1]] as [number, number, number]) : null,
          path,
          level: h.level,
          flowers: flowers.map(px),
          beds,
          bench,
          seed: cellHash(hall.col + b.dc, hall.row + b.dr) % 1000,
        });
      }
    }
    const modSpots: ModSpot[] = [];
    const modStores = { yards: hall.yards ?? undefined, ovens: hall.ovens ?? undefined, outside: hall.outside ?? undefined, mods: hall.mods ?? undefined };
    for (const b of built) {
      const x = x0 + b.dc * zoom;
      const y = y0 + b.dr * zoom;
      // Its work places of the first kind are drawn with it; the rest of its modifications (see mods.ts) apart.
      const base = hasInside(b) && !b.planned && !(ruin && decay >= RUINS) ? baseMasks(b, modStores) : null;
      if (base?.more.length && onScreen(x - zoom, y - zoom, b.w + 2, b.h + 2)) {
        const ring = ringOf(b.w, b.h);
        for (const m of base.more) {
          // Out of doors they stand in 3D.
          if (solid && m.outside) continue;
          const [c, r] = m.outside ? ring[m.k] : [m.k % b.w, Math.floor(m.k / b.w)];
          const water = m.outside && this.land.byte(hall.col + b.dc + c, hall.row + b.dr + r) % CODES === 0;
          modSpots.push({ x: x + (c + 0.5) * zoom, y: y + (r + 0.5) * zoom, kind: b.kind, id: (hall.mods?.get(b.anchor) ?? '')[m.outside ? MOD_RING + m.k : m.k], outside: m.outside, water });
        }
      }
      // What it built round it, outside its walls (see outsideOf in stores.ts).
      if (!solid && hall.outside?.size && !(ruin && decay >= RUINS) && onScreen(x - zoom, y - zoom, b.w + 2, b.h + 2)) {
        const { pens } = outsideOf(b, { outside: hall.outside });
        const spots = base ? base.outside : 0;
        if (spots | pens) {
          let water = 0;
          if (b.kind === 'port') ringOf(b.w, b.h).forEach(([c, r], k) => (water |= this.land.byte(hall.col + b.dc + c, hall.row + b.dr + r) % CODES === 0 ? 1 << k : 0));
          const material = hall.looks && b.anchor < hall.looks.length ? hall.looks[b.anchor] : 0;
          round.push({ x, y, w: b.w, h: b.h, kind: b.kind, spots, pens, water, material, shore: b.shore });
        }
      }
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
          const props = !ruin || decay < RUINS ? this.propsOf(hall, view, b, key, modStores) : [];
          // An old mill's sails turn, an old bakery's chimney smokes, while someone works there.
          if (!ruin && b.door === undefined && view?.posts.some((q) => q.anchor === b.anchor && q.working)) this.solids.busy.add(`${key}#old`);
          this.solids.works.push({ key, kind: b.kind, col, row, w: b.w, h: b.h, progress, material, door: doorOf(b) ?? b.door ?? 2, shore: b.shore, old: b.door === undefined, windows, stage, props });
        }
        // Roofs off, the flat map shows the insides (beds, work places) between the 3D walls.
        if (!open || (ruin && decay >= RUINS)) continue;
      }
      if (ruin && decay >= RUINS) continue;
      if (!onScreen(x, y, b.w, b.h)) continue;
      if (b.kind === 'home') homes.push({ x, y, w: b.w, h: b.h, biome: this.land.byte(col, row) % CODES, wood: b.wood ?? 0, material, door: b.entry, seed: cellHash(col, row), storeys: builtStoreys(hall.storeys, b.anchor), floor: this.floor?.hall === hall.key && this.floor.anchor === b.anchor ? this.floor.floor : undefined });
      else if (b.kind === 'farm') {
        // A farm of any size: its threshing floors and its animal pens.
        const spots = base ? base.inside : 0;
        const pens = !b.planned ? pensOf(b, hall.ovens) : 0;
        farms.push({ x, y, w: b.w, h: b.h, progress, material, door: doorOf(b), doorPos: b.doorPos, spots, pens });
      } else if (b.kind === 'sawmill') mills.push({ x, y, w: b.w, h: b.h, door: b.door, doorPos: b.doorPos, progress, material, spots: base ? base.inside : 0 });
      else {
        // A mill's millstones and a bakery's ovens, or a pier's fishing places.
        const ovens = (b.kind === 'bakery' || b.kind === 'mill') && doorOf(b) !== undefined && base ? base.inside : 0;
        const pier = b.kind === 'port' && base ? base.inside : 0;
        workshops.push({ x, y, kind: b.kind, w: b.w, h: b.h, shore: b.shore, progress, material, door: doorOf(b), doorPos: b.doorPos, yard: 0, ovens, spots: pier });
      }
    }
    const sites: HomeSiteSpot[] = [];
    for (const site of view?.homeSites ?? []) {
      const dc = (site.anchor % ZONE_SIDE) - TERRITORY_RADIUS;
      const dr = Math.floor(site.anchor / ZONE_SIDE) - TERRITORY_RADIUS;
      const x = x0 + dc * zoom;
      const y = y0 + dr * zoom;
      if (solid) this.solids.sites.push({ key: `${hall.key}:${site.anchor}`, col: hall.col + dc, row: hall.row + dr, w: site.w, h: site.h, progress: site.progress });
      else if (onScreen(x, y, site.w, site.h)) sites.push({ x, y, w: site.w, h: site.h, progress: site.progress });
    }
    // The roads of a town in ruins wear away.
    drawRoads(this.ctx, roads, planned, zoom, scale, !ruin ? 1 : decay >= RUINS ? 0.4 : decay >= 4 ? 0.7 : 1);
    drawHomesteads(this.ctx, homesteads, zoom, scale, !solid);
    drawZone(this.ctx, 1, plots[1], [], zoom, scale, open);
    const solidShops = solid && !ruin;
    if (solidShops) for (const c of shops) this.solids.shops.push({ col: c.col, row: c.row, seed: cellHash(c.col, c.row) });
    drawZone(this.ctx, 2, plots[2], solidShops ? [] : shops, zoom, scale, open);
    drawStores(this.ctx, stores, zoom, scale);
    drawFields(this.ctx, fields, zoom, scale, !solid);
    drawItems(this.ctx, items, things, zoom, scale);
    drawGather(this.ctx, gather, zoom, scale);
    drawHomeSites(this.ctx, sites, zoom, scale);
    drawStoreyShadows(this.ctx, homes, zoom, scale, open);
    drawHomes(this.ctx, homes, zoom, scale, open);
    drawStoreyMarks(this.ctx, homes, zoom, scale, open);
    drawFarms(this.ctx, farms, zoom, scale, open);
    drawSawmills(this.ctx, mills, zoom, scale, open);
    // Living towns draw mill sails and bakery chimney smoke on the animated top layer (ruins keep static weathered sails).
    drawWorkshops(this.ctx, workshops, zoom, scale, open, 0, ruin, !ruin);
    drawRound(this.ctx, round, zoom, scale, open, ruin);
    drawMods(this.ctx, modSpots, zoom, scale, open);
    drawUnbuild(this.ctx, doomed, zoom, scale);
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
      for (const [x, y] of view.dead) bodies.push([x0 + x * zoom, y0 + y * zoom]);
      for (const w of view.walkers) {
        const alpha = roofs ? w.alpha * (1 - w.inside) : w.alpha;
        if (alpha <= 0.02) continue;
        if (this.solid) {
          this.solids.people.push({ x: hall.col + w.x, y: hall.row + w.y, job: w.job, load: w.load, work: w.work, alpha, bob: w.bob, size: w.size, pale: w.pale, hunger: w.hunger, nation: hall.color });
          continue;
        }
        const spot: PersonSpot = { x: x0 + w.x * zoom, y: y0 + w.y * zoom, job: w.job, load: w.load, work: w.work, alpha, bob: w.bob, size: w.size, pale: w.pale, hunger: w.hunger, flag: [hall.color, hall.inner], health: w.health };
        people.push(spot);
        if (r < HEALTH_BAR_FROM * scale || alpha < 0.5) continue;
        this.tappable.push({ hall: hall.key, id: w.id, x: spot.x / scale, y: spot.y / scale, r: (r * w.size) / scale });
        if (this.tapped?.id === w.id && this.tapped.hall === hall.key) this.tag = { spot, r };
      }
    }
    // The dead lie under the feet of the living.
    drawBodies(this.ctx, bodies, r, fade);
    drawPeople(this.ctx, people, r, now / 1000, fade);
    drawHealth(this.ctx, people, r, scale, fade);
    for (const hall of halls) {
      const jeep = views.get(hall.key)?.jeep;
      if (!jeep) continue;
      const seats = SEATS.map(([u, v], k) => ({ u, v, taken: jeep.seated[k] }));
      drawJeep(this.ctx, near(hall.col) + jeep.x * zoom, Y(hall.row) + jeep.y * zoom, jeep.dx, jeep.dy, zoom, JEEP_SIZE, seats, r, jeep.alpha * fade);
    }
  }

  /** A tap at (x, y) in CSS pixels: whoever stands there has their exact health shown over them, till the next tap. */
  tapPerson(x: number, y: number): void {
    let best = Infinity;
    this.tapped = null;
    for (const p of this.tappable) {
      const d = Math.hypot(p.x - x, p.y - y);
      // A little round them too: people are small for a finger.
      if (d > Math.max(p.r + 3, 11) || d >= best) continue;
      best = d;
      this.tapped = { hall: p.hall, id: p.id };
    }
  }

  /** A tag over each working building in view: its workers now and those wanted. */
  private drawBadges(halls: HallDraw[], views: Map<string, TownView>, zoom: number, scale: number, near: (c: number) => number, Y: (r: number) => number): void {
    const badges: BadgeSpot[] = [];
    const { vw: width, vh: height } = this;
    for (const hall of halls) {
      const view = views.get(hall.key);
      if (!view) continue;
      for (const post of view.posts) {
        const dc = (post.anchor % ZONE_SIDE) - TERRITORY_RADIUS;
        const dr = Math.floor(post.anchor / ZONE_SIDE) - TERRITORY_RADIUS;
        const x = near(hall.col) + (dc + post.w / 2) * zoom;
        const y = Y(hall.row) + dr * zoom + 0.06 * zoom;
        if (x < -40 * scale || y < -20 * scale || x > width + 40 * scale || y > height + 20 * scale) continue;
        badges.push({ x, y, workers: Math.min(post.workers, post.want), want: post.want, stalled: post.stalled });
      }
    }
    drawBadges(this.ctx, badges, scale);
  }

  /** Over each tree being felled, how far along it is: a little bar over its crown; and over each boulder being mined. */
  private drawFelling(views: Map<string, TownView>, zoom: number, scale: number, near: (c: number) => number, Y: (r: number) => number): void {
    const { vw: width, vh: height } = this;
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
        drawFelling(this.ctx, x0 + (t ? t.x : 0.5) * zoom, y0 + (t ? t.y - t.r : 0.13) * zoom, zoom, scale, share);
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
        drawFelling(this.ctx, x0 + (b ? b.x : 0.5) * zoom, y0 + (b ? b.y - b.r : 0.2) * zoom, zoom, scale, share, true);
      }
    }
  }

  /** Where a working building works: its cells and the building, outlined. */
  private drawArea(area: NonNullable<Scene['area']>, zoom: number, scale: number, near: (c: number) => number, Y: (r: number) => number): void {
    const cells = area.cells.map((c) => ({ x: near(c.col), y: Y(c.row), col: c.col, row: c.row }));
    const b = area.building;
    if (area.hints?.length) drawHints(this.ctx, area.hints.map((c) => ({ x: near(c.col), y: Y(c.row) })), zoom, scale, area.color);
    if (area.preview) {
      this.ctx.globalAlpha = 0.6;
      drawRound(this.ctx, [{ x: near(b.col), y: Y(b.row), w: b.w, h: b.h, ...area.preview }], zoom, scale, true, true);
      this.ctx.globalAlpha = 1;
    }
    drawArea(this.ctx, cells, { x: near(b.col), y: Y(b.row), w: b.w, h: b.h }, zoom, scale, area.color, area.links);
  }

  /** Animated sails of mills and chimney smoke of bakeries (turning/smoking only while actively grinding or baking). */
  private drawWorkshopEffects(
    halls: HallDraw[],
    views: Map<string, TownView>,
    zoom: number,
    scale: number,
    near: (c: number) => number,
    Y: (r: number) => number,
    now: number,
    open: boolean,
  ): void {
    const { vw: width, vh: height } = this;
    const spots: WorkshopEffectSpot[] = [];
    const effects: SpotEffect[] = [];
    for (const hall of halls) {
      if (!hall.zones) continue;
      const view = views.get(hall.key);
      const active = new Set<number>();
      if (view) {
        for (const post of view.posts) if (post.working) active.add(post.anchor);
      }
      const x0 = near(hall.col);
      const y0 = Y(hall.row);
      for (const b of layoutOf(hall.zones).buildings) {
        if (b.planned) continue;
        const x = x0 + b.dc * zoom;
        const y = y0 + b.dr * zoom;
        if (x + (b.w + 2) * zoom < 0 || y + (b.h + 2) * zoom < 0 || x - zoom > width || y - zoom > height) continue;
        const post = view?.posts.find((q) => q.anchor === b.anchor);
        const busy = post?.busy ?? 0;
        if (b.kind === 'farm' || b.kind === 'sawmill' || (b.kind === 'port' && b.door === undefined && hasInside(b))) {
          // Flails, saws and floats at work places: still unless someone works there.
          const stores = { yards: hall.yards ?? undefined, ovens: hall.ovens ?? undefined, outside: hall.outside ?? undefined, mods: hall.mods ?? undefined };
          if (!hasInside(b)) continue;
          spotPoints(b, stores).forEach((p, k) => {
            // Under the roof nobody's work shows (a pier's deck is open to the sky).
            if (!p.outside && !open && b.kind !== 'port') return;
            const on = (busy >> k) & 1;
            if (on) this.animating = true;
            const water = b.kind === 'port' && p.outside && this.land.byte(hall.col + b.dc + Math.floor(p.x), hall.row + b.dr + Math.floor(p.y)) % CODES === 0;
            effects.push({ x: x + p.x * zoom, y: y + p.y * zoom, kind: b.kind, water, shore: b.shore ?? 0, busy: !!on, phase: ((cellHash(hall.col + b.dc + k, hall.row + b.dr) % 1000) / 1000) * 7 });
          });
          continue;
        }
        if (b.kind !== 'mill' && b.kind !== 'bakery') continue;
        const working = active.has(b.anchor);
        if (working) this.animating = true;
        let yard = 0;
        const ground = view?.things.ground;
        const door = doorOf(b);
        if (door !== undefined && ground) b.cells.forEach((i, k) => (yard |= ground[i] === WORK_GROUND ? 1 << k : 0));
        // Its millstones and ovens of the first kind (see baseMasks), and whether someone works at each: inside first, then round it.
        const stores = { yards: hall.yards ?? undefined, ovens: hall.ovens ?? undefined, outside: hall.outside ?? undefined, mods: hall.mods ?? undefined };
        const base = baseMasks(b, stores);
        let next = 0;
        let baseBusy = 0;
        let bit = 0;
        for (const m of modsBuilt(b, stores)) {
          let on = false;
          for (let n = 0; n < m.mod.workers; n++) on = on || ((busy >> next++) & 1) === 1;
          const mine = m.outside ? base.outside & (1 << m.k) : base.inside & (1 << m.k);
          if (!mine) continue;
          if (on) baseBusy |= 1 << bit;
          bit++;
        }
        spots.push({
          x,
          y,
          kind: b.kind,
          working,
          phase: ((cellHash(hall.col + b.dc, hall.row + b.dr) % 1000) / 1000) * Math.PI * 2,
          ...(door !== undefined ? { w: b.w, h: b.h, door, yard, ovens: base.inside, round: roundCentres(x, y, b.w, b.h, base.outside, zoom), busy: baseBusy } : {}),
        });
      }
    }
    // In 3D sails turn and smoke rises on the buildings themselves (see world3d.ts).
    if (spots.length && !this.solid) drawWorkshopEffects(this.ctx, spots, zoom, scale, open, now / 1000);
    drawSpotEffects(this.ctx, effects, zoom, scale, now / 1000);
  }

  /** Dashed logistics links, warehouse capacity badges, and building frames. */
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

    // 3. Animated dashed links with direction arrows.
    const dashOffset = -(now / 1000) * 28 * scale;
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
      ctx.lineCap = 'round';
      // White halo for contrast over any terrain.
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(mx, my, x2, y2);
      ctx.lineWidth = 5 * scale;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.86)';
      ctx.stroke();
      // Animated marching dashes.
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(mx, my, x2, y2);
      ctx.setLineDash([8 * scale, 6 * scale]);
      ctx.lineDashOffset = dashOffset;
      ctx.lineWidth = 2.6 * scale;
      ctx.strokeStyle = color;
      ctx.stroke();
      ctx.setLineDash([]);

      // Endpoint circles.
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = color;
      ctx.lineWidth = 2 * scale;
      ctx.beginPath();
      ctx.arc(x1, y1, 4.2 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Directional arrowhead near destination along tangent of quadratic curve.
      const tx = x2 - mx;
      const ty = y2 - my;
      const tLen = Math.hypot(tx, ty) || 1;
      const ux = tx / tLen;
      const uy = ty / tLen;
      const tipX = x2 - ux * Math.min(8 * scale, dist * 0.2);
      const tipY = y2 - uy * Math.min(8 * scale, dist * 0.2);
      const head = 7.5 * scale;
      ctx.fillStyle = color;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6 * scale;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(tipX - ux * head - uy * head * 0.58, tipY - uy * head + ux * head * 0.58);
      ctx.lineTo(tipX - ux * head + uy * head * 0.58, tipY - uy * head - ux * head * 0.58);
      ctx.closePath();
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
