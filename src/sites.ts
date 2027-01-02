import { planHomes } from './homes';
import { BED_THINGS, bedsIn, bedThings } from './beds';
import { fittedLeaves, fittedOf, floorsIn, OVEN_STONES, ovensIn } from './ovens';
import { markedPasture, PASTURE_LOGS, pastureNext } from './pasture';
import { storeysOf } from './storeys';
import { ANY_STONE, LOG, STONE, WOOD, WOODS } from './items';
import { MATERIAL_ITEMS, materialAt, type Looks } from './looks';
import { cellAt } from './routes';
import { BUILD_CELL, BUILD_ROAD, MAX_CREW, SOW_FIELD, TILL_FIELD, UNBUILD_CELL, UNBUILD_ROAD } from './work';
import {
  farmOf,
  type FieldTies,
  FIELD,
  FIELD_SOWN,
  FIELD_TILLED,
  FEEDER_PLAN,
  FIELD_TO_SOW,
  footprint,
  isPasture,
  PASTURE_PLAN,
  HOME_PART,
  homeKind,
  homeRoom,
  type Building,
  type Layout,
  RESIDENTIAL,
  ROAD,
  ROAD_PLAN,
  SAWMILL,
  SAWMILL_PLAN,
  WAREHOUSE,
  ZONE_CELLS,
  type ZoneGrid,
  BAKERY,
  BAKERY_PLAN,
  isPlaced,
  MILL,
  MILL_PLAN,
  isWorkAnchor,
  PORT,
  PORT_PLAN,
  type PlacedKind,
} from './zones';

// The work a country's ground calls for: buildings to put up (homes, farms, sawmills, mills, bakeries), road to lay,
// fields to till and sow, and ground to clear of trees and of things lying
// on it before anything is built, laid or tilled there. A building is put
// up from logs (of any wood) and stone: its builders bring them onto its
// ground first, a thing on each of its cells (see COSTS), and build once all
// are there; the building takes them up when it is done, and a home is of
// the wood most of its logs were. Shared by the people at work
// (people.ts) and the reckoning of what they did while nobody watched
// (offline.ts).

/**
 * 'storey': one more storey put on a home (see storeys.ts); 'oven' and
 * 'unoven': an oven built in a bakery, and one taken apart (see ovens.ts), and
 * likewise a mill's millstones, a farm's thresher or a cell of its pasture inside it, or a bed in a home (see beds.ts); 'pasture':
 * a cell of pasture outside it, or a feeder there (see pasture.ts).
 */
export type SiteKind = 'home' | 'storey' | 'oven' | 'unoven' | 'pasture' | PlacedKind | 'field' | 'sow' | 'road' | 'clear' | 'unbuild';

/** What a farm, a sawmill, a mill, a bakery and a port take to build: kinds of things (WOOD: logs of any wood) and how many. A home takes a log a cell (see costOf). */
export const COSTS: Record<PlacedKind, [number, number][]> = {
  farm: [
    [WOOD, 4],
    [ANY_STONE, 2],
  ],
  sawmill: [
    [WOOD, 2],
    [ANY_STONE, 2],
  ],
  // A mill is a tower of stone; a bakery a house round its oven.
  mill: [
    [WOOD, 1],
    [ANY_STONE, 3],
  ],
  bakery: [
    [WOOD, 2],
    [ANY_STONE, 2],
  ],
  // A port is a deck of logs on piles, its hut on a footing of stone.
  port: [
    [WOOD, 6],
    [ANY_STONE, 2],
  ],
  barracks: [
    [WOOD, 2],
    [ANY_STONE, 2],
  ],
  // A mine is mostly props for its shaft.
  mine: [
    [WOOD, 3],
    [ANY_STONE, 1],
  ],
  smithy: [
    [WOOD, 1],
    [ANY_STONE, 3],
  ],
  // For the first one; each next one takes as much again (see districtPrice).
  district: [
    [WOOD, 2],
    [ANY_STONE, 2],
  ],
};

/** How many times the price of the first one an office of the border costs, with `others` of them there: each next one is dearer, as far as its cells hold the things. */
export const DISTRICT_DEAREST = 9;
export const districtPrice = (others: number): number => Math.min(DISTRICT_DEAREST, 1 + others);

/**
 * What a building of a kind and size takes to build: kinds of things and
 * how many (nothing for road, fields and ground to clear). Built of one
 * material (see looks.ts) it takes as many things, all of that material.
 */
export function costOf(kind: SiteKind, w: number, h: number, material = 0): [number, number][] {
  const cost: [number, number][] = kind === 'home' || kind === 'storey' ? [[WOOD, w * h]] : isPlaced(kind) ? workCost(kind, w * h) : [];
  const item = MATERIAL_ITEMS[material] ?? 0;
  if (!item || !cost.length) return cost;
  return [[item, cost.reduce((n, [, k]) => n + k, 0)]];
}

/**
 * What a mill, a bakery, a farm or a port of `cells` cells takes: a thing a
 * cell, logs and stones in the same share as the old fixed size took them
 * (a mill a log in four, a bakery a log in two, a farm two in three, a port
 * three in four), and at least a log. A 2 × 2 mill or bakery, a 2 × 3 farm
 * and a 2 × 4 port take what they always did.
 */
const LOG_SHARE = { mill: 1 / 4, bakery: 1 / 2, farm: 2 / 3, port: 3 / 4, sawmill: 1 / 2, barracks: 1 / 2, mine: 3 / 4, smithy: 1 / 4, district: 1 / 2 };
function workCost(kind: PlacedKind, cells: number): [number, number][] {
  const logs = Math.max(1, Math.ceil(cells * LOG_SHARE[kind] - 1e-9));
  const stones = cells - logs;
  return stones > 0 ? [[WOOD, logs], [ANY_STONE, stones]] : [[WOOD, logs]];
}

/** Per cell of a building (its cells row by row from its north-west one), the thing its builders bring there, one a cell (0: none). */
export function materialsOf(kind: SiteKind, w: number, h: number, material = 0): number[] {
  const out: number[] = new Array(w * h).fill(0);
  let k = 0;
  for (const [item, n] of costOf(kind, w, h, material)) for (let j = 0; j < n && k < out.length; j++) out[k++] = item;
  return out;
}

/** A piece of work on the ground. */
export interface SitePlan {
  kind: SiteKind;
  /** The cell (a field, a cell to clear) or the north-west cell (a building), where it is, and its size in cells. */
  anchor: number;
  dc: number;
  dr: number;
  w: number;
  h: number;
  /** Seconds of one person's work once the ground is clear (none for clearing alone). */
  seconds: number;
  /** How many can work on it at once. */
  room: number;
  /** A field: the farm (its north-west cell) whose workers till or sow it; -1 for anything else. */
  farm: number;
  /** The cells to clear of trees and things first. */
  cells: number[];
  /** Per cell of `cells`, what its builders bring there before they build (0: nothing; empty for work that takes nothing). */
  need: number[];
  /** How many of that each cell takes (1, unless given). */
  each?: number;
  /** An oven (or what else is built inside): the bakery or the farm it is in (its north-west cell), whose builders work on it from inside. */
  shop?: number;
  /** Things its builders take back besides `gives`, put down by it: the stones of ovens. */
  extra?: number[];
  /** A home or a working building: the material it is built of (see looks.ts; 0 any). */
  material?: number;
  /** Things lying on its cells stay there: a warehouse's ground is cleared of its trees only, since things lie there to be kept. */
  keepThings?: boolean;
  /** Road or a building to pull down ('unbuild'): per cell of `cells`, what the cell is after (0, or a home's plot kept where it was not marked). */
  after?: number[];
  /** Road or a building to pull down: per cell of `cells`, the thing its builders take back from there (a log or a stone; 0 none). */
  gives?: number[];
  /** A home of several storeys to pull down: the storey its builders take off now, the top one (2 or more; none for the ground floor or anything else). */
  floor?: number;
  /** A bed to make in a home: the storey it is for (1 the ground floor). */
  storey?: number;
}

/** A change to a hall's grid: cell `index` turns from `from` to `to`. */
export interface CellChange {
  index: number;
  from: number;
  to: number;
}

/** What a site is known by: each storey of a home taken off is a site of its own, and so is each bed on a cell. */
export const siteKey = (kind: SiteKind, anchor: number, w = 1, h = 1, floor = 1) => `${kind}:${anchor}:${w}x${h}${floor > 1 ? `:${floor}` : ''}`;
export const keyOfSite = (s: Pick<SitePlan, 'kind' | 'anchor' | 'w' | 'h' | 'floor' | 'storey'>) => siteKey(s.kind, s.anchor, s.w, s.h, s.floor ?? s.storey);

/**
 * What a building gives back when it is pulled down, a thing a cell (0:
 * none): as many logs and stones as it (or one storey of a home) took. What
 * wood or stone it was where nothing says so: oak, plain stone. A home from
 * before homes took logs gives nothing for its ground floor.
 */
export function givesBack(b: Building, looks: Looks | null, floor = 1): number[] {
  const material = materialAt(looks, b.anchor);
  if (b.kind === 'home') {
    const item = MATERIAL_ITEMS[material] || (b.wood ? WOODS[b.wood - 1] : floor > 1 ? LOG : 0);
    return b.cells.map(() => item);
  }
  if (!isPlaced(b.kind)) return b.cells.map(() => 0);
  return materialsOf(b.kind, b.w, b.h, material).map((kind) => (kind === WOOD ? LOG : kind === ANY_STONE ? STONE : kind));
}

/** Whether a building is marked to pull down (any of its cells is). */
export const isDoomed = (b: Building, doomed: ((i: number) => boolean) | null) => doomed !== null && !b.planned && b.cells.some(doomed);

/**
 * The work on a hall's ground: planned farms and sawmills to build; homes
 * for whoever has none among `people` (soldiers living in barracks left out), on open residential plots (`plot`),
 * those already under way (`going`) kept while they are still needed;
 * fields of built farms to till or to sow; planned road to lay, a builder a
 * cell (whatever grows or lies on it cleared off first); and warehouse
 * ground with trees (`trees`) on it to clear (the things there stay).
 * `seed` makes towns lay their homes out differently (see planHomes).
 */
export function planSites(
  zones: ZoneGrid | null,
  layout: Layout,
  people: number,
  plot: (i: number) => boolean,
  trees: (i: number) => number,
  seed: number,
  going: { anchor: number; w: number; h: number; progress: number }[] = [],
  looks: Looks | null = null,
  ties: FieldTies | null = null,
  doomed: ((i: number) => boolean) | null = null,
  storeys: ReadonlyMap<number, string> | null = null,
  ovens: ReadonlyMap<number, string> | null = null,
): SitePlan[] {
  const out: SitePlan[] = [];
  const add = (kind: SiteKind, anchor: number, w: number, h: number, seconds: number, room: number, farm = -1) => {
    const [dc, dr] = cellAt(anchor);
    const cells = footprint(anchor, w, h) ?? [anchor];
    const built = kind === 'home' || kind === 'storey' || isPlaced(kind);
    const material = built ? materialAt(looks, anchor) : 0;
    const things = built ? materialsOf(kind, w, h, material) : [];
    out.push({ kind, anchor, dc, dr, w, h, seconds, room, farm, cells, need: things.length === cells.length ? things : [], ...(material ? { material } : {}) });
  };
  /** Cells of pasture that go with their farm being pulled down. */
  const gone = new Set<number>();
  for (const b of layout.buildings) {
    if (isPlaced(b.kind) && b.planned) {
      add(b.kind, b.anchor, b.w, b.h, BUILD_CELL * b.w * b.h, Math.min(MAX_CREW, b.w * b.h));
      // Each next office of the border is dearer: those that stand count, and those planned on cells before it.
      if (b.kind === 'district') out[out.length - 1].each = districtPrice(layout.buildings.filter((o) => o.kind === 'district' && (!o.planned || o.anchor < b.anchor)).length);
    }
    // A building marked to pull down: its builders take it apart, a home storey by storey from the top, and take back what it was built of.
    if (doomed && (b.kind === 'home' || isPlaced(b.kind)) && isDoomed(b, doomed)) {
      add('unbuild', b.anchor, b.w, b.h, UNBUILD_CELL * b.w * b.h, Math.min(MAX_CREW, b.w * b.h));
      const site = out[out.length - 1];
      const floor = b.kind === 'home' ? storeysOf(storeys, b.anchor).built : 1;
      site.gives = givesBack(b, looks, floor);
      if (floor > 1) {
        site.floor = floor;
        site.keepThings = true;
      } else site.after = site.cells.map((i) => (b.kind !== 'home' || doomed(i) ? 0 : RESIDENTIAL));
      const fitted = ovensIn(b, ovens).flatMap((o) => (o.state === 'plan' ? [] : fittedLeaves(b.kind, o.material)));
      // A storey goes with its beds.
      if (b.kind === 'home') fitted.push(...bedThings(b, floor, ovens));
      // A farm goes with its pasture, the part outside too: a log for each cell of it, and for each feeder.
      const pasture = markedPasture(zones, layout, b, ties, ovens);
      const logs = pasture.reduce((n, c) => n + (c.planned ? 0 : PASTURE_LOGS) + (c.feeder ? PASTURE_LOGS : 0), 0);
      for (const c of pasture) {
        if (c.k >= 0) continue;
        gone.add(c.i);
        site.cells.push(c.i);
        site.gives.push(0);
        site.after?.push(0);
      }
      if (fitted.length || logs) site.extra = [...fitted, ...new Array(logs).fill(LOG)];
      continue;
    }
    // Ovens to build in a bakery (millstones in a mill, threshers in a farm, bunks in barracks), or to take apart: a builder at each, in front of it.
    for (const o of ovensIn(b, ovens)) {
      if (o.state === 'built') continue;
      add(o.state === 'plan' ? 'oven' : 'unoven', b.cells[o.k], 1, 1, o.state === 'plan' ? BUILD_CELL : UNBUILD_CELL, 1);
      const site = out[out.length - 1];
      site.shop = b.anchor;
      site.keepThings = true;
      // An oven and millstones are of stone, a farm's thresher of logs, bunks of what was picked for them.
      if (o.material) site.material = o.material;
      if (o.state === 'plan') {
        site.need = [fittedOf(b.kind, o.material)];
        site.each = OVEN_STONES;
      } else site.extra = fittedLeaves(b.kind, o.material);
    }
    // A farm's pasture inside it, cell by cell, and the feeders there.
    for (const f of floorsIn(b, ovens)) {
      if (f.state === 'built') continue;
      add(f.state === 'plan' ? 'oven' : 'unoven', b.cells[f.k], 1, 1, f.state === 'plan' ? BUILD_CELL : UNBUILD_CELL, 1);
      const site = out[out.length - 1];
      site.shop = b.anchor;
      site.keepThings = true;
      if (f.state === 'plan') site.need = [WOOD];
      else site.extra = new Array(PASTURE_LOGS).fill(LOG);
    }
    // A storey more wanted on a home: its builders bring what it is built of onto the home's cells and put it up.
    if (b.kind === 'home' && !b.planned) {
      const { built, wanted } = storeysOf(storeys, b.anchor);
      // Beds first, one at a time on each cell: of the home's material, or of any log.
      const cells = b.w * b.h;
      const beds = bedsIn(b, storeys, ovens);
      const material = materialAt(looks, b.anchor);
      for (let k = 0; k < cells; k++) {
        const floor = beds.findIndex((m, n) => !m && n % cells === k);
        if (floor < 0) continue;
        add('oven', b.cells[k], 1, 1, BUILD_CELL, 1);
        const site = out[out.length - 1];
        site.shop = b.anchor;
        site.storey = Math.floor(floor / cells) + 1;
        site.keepThings = true;
        site.need = [MATERIAL_ITEMS[material] || WOOD];
        site.each = BED_THINGS;
        if (material) site.material = material;
      }
      if (wanted <= built || beds.includes(0)) continue;
      add('storey', b.anchor, b.w, b.h, BUILD_CELL * b.w * b.h, Math.min(MAX_CREW, b.w * b.h));
      out[out.length - 1].keepThings = true;
    }
  }
  const free = new Uint8Array(ZONE_CELLS);
  for (let i = 0; i < ZONE_CELLS; i++) {
    const kind = zones ? zones[i] : 0;
    if (kind === ROAD_PLAN) add('road', i, 1, 1, BUILD_ROAD, 1);
    else if (kind === ROAD && doomed?.(i)) {
      add('unbuild', i, 1, 1, UNBUILD_ROAD, 1);
      out[out.length - 1].after = [0];
    }
    else if (isPasture(kind)) {
      const k = farmOf(layout, i, ties);
      if (gone.has(i) || k < 0 || layout.buildings[k].planned) continue;
      if (kind === PASTURE_PLAN || kind === FEEDER_PLAN) {
        add('pasture', i, 1, 1, BUILD_CELL, 1);
        out[out.length - 1].need = [WOOD];
      } else if (doomed?.(i)) {
        add('unbuild', i, 1, 1, UNBUILD_CELL, 1);
        const site = out[out.length - 1];
        site.after = [pastureNext(kind, true)];
        site.gives = [0];
        site.extra = [LOG];
      }
    } else if (kind === WAREHOUSE) {
      if (!trees(i)) continue;
      add('clear', i, 1, 1, 0, 2);
      out[out.length - 1].keepThings = true;
    } else if (kind === RESIDENTIAL && plot(i)) free[i] = 1;
    else if (kind === FIELD || kind === FIELD_TO_SOW) {
      const k = farmOf(layout, i, ties);
      const farm = k >= 0 ? layout.buildings[k] : null;
      // The fields of a farm still to be built wait for it.
      if (!farm || farm.planned) continue;
      if (kind === FIELD) add('field', i, 1, 1, TILL_FIELD, 1, farm.anchor);
      else add('sow', i, 1, 1, SOW_FIELD, 1, farm.anchor);
    }
  }
  // Homes go up for whoever has none: those under way carry on while they
  // are still needed and their plots are still open, and the rest are
  // planned on the plots nearest the town hall.
  let need = Math.max(0, people - layout.buildings.reduce((n, b) => n + (b.kind === 'home' ? homeRoom(b) * storeysOf(storeys, b.anchor).built : 0), 0));
  for (const s of [...going].sort((a, b) => b.progress - a.progress)) {
    const cells = footprint(s.anchor, s.w, s.h);
    if (!cells || need <= 0 || cells.some((i) => !free[i])) continue;
    for (const i of cells) free[i] = 0;
    need -= s.w * s.h;
    add('home', s.anchor, s.w, s.h, BUILD_CELL * s.w * s.h, Math.min(MAX_CREW, s.w * s.h));
  }
  for (const plan of planHomes(free, need, seed)) {
    add('home', plan.anchor, plan.w, plan.h, BUILD_CELL * plan.w * plan.h, Math.min(MAX_CREW, plan.w * plan.h));
  }
  return out;
}

/**
 * The wood a home is of, from the things brought to build it (their kinds,
 * cell by cell): the wood most of its logs are, on a tie the first of those
 * (1 oak, 2 fir, 3 palm, as homeKind takes it); 0 with no logs.
 */
export function woodOfLogs(kinds: number[]): number {
  const counts = [0, 0, 0, 0];
  for (const kind of kinds) counts[WOODS.indexOf(kind) + 1]++;
  let best = 0;
  for (const kind of kinds) {
    const wood = WOODS.indexOf(kind) + 1;
    if (wood > 0 && (!best || counts[wood] > counts[best])) best = wood;
  }
  return best;
}

/**
 * Puts the homes among `sites` (in the order builders would take them) in
 * order of size, the biggest first: big homes go up before smaller ones. The
 * other sites keep their turns, and homes of one size theirs.
 */
export function bigHomesFirst<T extends Pick<SitePlan, 'kind' | 'w' | 'h'>>(sites: T[]): T[] {
  const homes = sites.filter((s) => s.kind === 'home').sort((a, b) => b.w * b.h - a.w * a.h);
  let k = 0;
  return sites.map((s) => (s.kind === 'home' ? homes[k++] : s));
}

/** What a finished piece of work changes on the grid (nothing for clearing alone); a home is of `wood` (see woodOfLogs). */
export function siteChanges(zones: ZoneGrid, site: SitePlan, wood = 0): CellChange[] {
  switch (site.kind) {
    case 'field':
      return [{ index: site.anchor, from: FIELD, to: FIELD_TILLED }];
    case 'sow':
      return [{ index: site.anchor, from: FIELD_TO_SOW, to: FIELD_SOWN }];
    case 'farm':
      // One of any size turns from planned to built by its anchor (see workAnchor), one of the old fixed size by its own kinds.
      if (isWorkAnchor(zones[site.anchor])) return [{ index: site.anchor, from: zones[site.anchor], to: zones[site.anchor] + 4 }];
      return [{ index: site.anchor, from: zones[site.anchor], to: zones[site.anchor] + 2 }];
    case 'sawmill':
      if (isWorkAnchor(zones[site.anchor])) return [{ index: site.anchor, from: zones[site.anchor], to: zones[site.anchor] + 4 }];
      return [{ index: site.anchor, from: SAWMILL_PLAN, to: SAWMILL }];
    case 'pasture':
      return [{ index: site.anchor, from: zones[site.anchor], to: pastureNext(zones[site.anchor], false) }];
    case 'mill':
    case 'bakery':
      // One of any size turns from planned to built by its anchor (see workAnchor), one of the old 2 × 2 by its own kinds.
      if (isWorkAnchor(zones[site.anchor])) return [{ index: site.anchor, from: zones[site.anchor], to: zones[site.anchor] + 4 }];
      return site.kind === 'mill' ? [{ index: site.anchor, from: MILL_PLAN, to: MILL }] : [{ index: site.anchor, from: BAKERY_PLAN, to: BAKERY }];
    case 'barracks':
    case 'mine':
    case 'smithy':
    case 'district':
      return [{ index: site.anchor, from: zones[site.anchor], to: zones[site.anchor] + 4 }];
    case 'port':
      if (isWorkAnchor(zones[site.anchor])) return [{ index: site.anchor, from: zones[site.anchor], to: zones[site.anchor] + 4 }];
      return [{ index: site.anchor, from: zones[site.anchor], to: zones[site.anchor] + PORT - PORT_PLAN }];
    case 'road':
      return [{ index: site.anchor, from: ROAD_PLAN, to: ROAD }];
    case 'unbuild':
      // A storey off a home: the home stands on (see storeys.ts).
      if ((site.floor ?? 1) > 1) return [];
      return site.cells.map((i, k) => ({ index: i, from: zones[i], to: site.after?.[k] ?? 0 }));
    case 'home':
      return (footprint(site.anchor, site.w, site.h) ?? []).map((i) => ({
        index: i,
        from: RESIDENTIAL,
        to: i === site.anchor ? homeKind(site.w, site.h, wood) : HOME_PART,
      }));
    default:
      return [];
  }
}
