import { GRID_COLS } from './config';
import type { ForestHall, TreeLayer } from './forest';

// What stands on the map, as the flat map lists it for the 3D view (see
// world3d.ts). Kept apart from that view, so that the page loads it, and
// three.js with it, only where the map is drawn in 3D.

/** A cell's number in Solids.clear. */
export const worldCell = (col: number, row: number) => row * GRID_COLS + (((col % GRID_COLS) + GRID_COLS) % GRID_COLS);

export type Rgb = [number, number, number];

/** A town hall: its square of 3 × 3 cells from (col, row), its country's colours, and its door's side (0 north … 3 west). */
export interface SolidHall {
  key: string;
  col: number;
  row: number;
  color: Rgb;
  inner: Rgb;
  door: number;
  alpha: number;
  /** Of a town in ruins: how far it has fallen apart (see ruins.ts), 0 as left. */
  stage?: number;
}

/** How a home is built (art.ts homeLook): 1 grass, 2 desert, 3 tundra, 4 oak, 5 fir, 6 palm, 7 stone. */
export interface SolidHome {
  key: string;
  col: number;
  row: number;
  w: number;
  h: number;
  look: number;
  /** In the tundra: snow on the roof. */
  snowy: boolean;
  door: number;
  seed: number;
  /** The windows its player set (see windows.ts); null: its people choose. */
  windows: string | null;
  /** Of a town in ruins: how far it has fallen apart (see ruins.ts). */
  stage?: number;
}

/** A shop on a cell of commercial zone. */
export interface SolidShop {
  col: number;
  row: number;
  seed: number;
}

/** A working building: farm, sawmill, mill, bakery or pier. */
export interface SolidWork {
  key: string;
  kind: string;
  col: number;
  row: number;
  w: number;
  h: number;
  /** Being built: how far along (0–1); -1 built. */
  progress: number;
  material: number;
  door: number;
  /** A pier: the side made fast to the shore. */
  shore?: number;
  /** Old farms and sawmills of a fixed shape. */
  old: boolean;
  windows: string | null;
  /** Of a town in ruins: how far it has fallen apart (see ruins.ts). */
  stage?: number;
}

/** A thing lying about: where (cells), its kind (items.ts), how turned, and its place in its pile of three (-1 lying loose). */
export interface SolidThing {
  x: number;
  y: number;
  kind: number;
  angle: number;
  pile: number;
}

/** A home being built on a residential plot: its cells and how far along (0–1). */
export interface SolidSite {
  key: string;
  col: number;
  row: number;
  w: number;
  h: number;
  progress: number;
}

/** Someone out and about: where (cells), job, what they carry, how big, pale and hungry, how faint, and their country's colour. */
export interface SolidPerson {
  x: number;
  y: number;
  job: number;
  load: number;
  work: boolean;
  bob: number;
  size: number;
  pale: number;
  alpha: number;
  hunger: number;
  nation: Rgb;
}

/** An animal: where its middle is (cells), which way it looks, its kind (see animals.ts) and look, how big, and what is on its back. */
export interface SolidBeast {
  x: number;
  y: number;
  turn: number;
  species: number;
  kin: number;
  size: number;
  load: number;
}

/** What stands on the map: kept between frames (the flat map lists it when it draws), but for the people. */
export interface Solids {
  halls: SolidHall[];
  homes: SolidHome[];
  shops: SolidShop[];
  works: SolidWork[];
  people: SolidPerson[];
  beasts: SolidBeast[];
  things: SolidThing[];
  sites: SolidSite[];
  /** The working buildings someone works at now, by key. */
  busy: Set<string>;
  /** Cells where no tree stands in 3D (see worldCell). */
  clear: Set<number>;
  /** Roofs off: the insides show. */
  open: boolean;
  /** The trees of the land, when they stand in 3D (close up), and the countries whose felling they show. */
  trees: TreeLayer | null;
  forest: ForestHall[];
  /** Bumped whenever the lists of buildings change. */
  version: number;
}

export const emptySolids = (): Solids => ({ halls: [], homes: [], shops: [], works: [], people: [], beasts: [], things: [], sites: [], busy: new Set(), clear: new Set(), open: false, trees: null, forest: [], version: 0 });

/** Wheat standing on sown fields comes as things of these kinds (CROP_KIND + how far grown: shoots, young, tall, ripe), potato bushes as the four after them. */
export const CROP_KIND = 100;
