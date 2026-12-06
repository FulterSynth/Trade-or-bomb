import { planHomes } from './homes';
import { cellAt } from './routes';
import { BUILD_CELL, BUILD_ROAD, MAX_CREW, SOW_FIELD, TILL_FIELD } from './work';
import {
  farmOf,
  FIELD,
  FIELD_SOWN,
  FIELD_TILLED,
  FIELD_TO_SOW,
  footprint,
  HOME_PART,
  homeKind,
  homeRoom,
  type Layout,
  RESIDENTIAL,
  ROAD,
  ROAD_PLAN,
  SAWMILL,
  SAWMILL_PLAN,
  WAREHOUSE,
  ZONE_CELLS,
  type ZoneGrid,
} from './zones';

// The work a country's ground calls for: buildings to put up, road to lay,
// fields to till and sow, and ground to clear of trees and of things lying
// on it before anything is built, laid or tilled there. Shared by the people
// at work (people.ts) and the reckoning of what they did while nobody
// watched (offline.ts).

export type SiteKind = 'home' | 'farm' | 'sawmill' | 'field' | 'sow' | 'road' | 'clear';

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
  /** Things lying on its cells stay there: a warehouse's ground is cleared of its trees only, since things lie there to be kept. */
  keepThings?: boolean;
}

/** A change to a hall's grid: cell `index` turns from `from` to `to`. */
export interface CellChange {
  index: number;
  from: number;
  to: number;
}

export const siteKey = (kind: SiteKind, anchor: number, w = 1, h = 1) => `${kind}:${anchor}:${w}x${h}`;

/**
 * The work on a hall's ground: planned farms and sawmills to build; homes
 * for whoever has none among `people`, on open residential plots (`plot`),
 * those already under way (`going`) kept while they are still needed;
 * fields of built farms to till or to sow; planned road to lay, a builder a
 * cell (whatever grows or lies on it cleared off first); and warehouse
 * ground with trees (`trees`) on it to clear (the things there stay).
 * `seed` decides how people pair up into households.
 */
export function planSites(
  zones: ZoneGrid | null,
  layout: Layout,
  people: number,
  plot: (i: number) => boolean,
  trees: (i: number) => number,
  seed: number,
  going: { anchor: number; w: number; h: number; progress: number }[] = [],
): SitePlan[] {
  const out: SitePlan[] = [];
  const add = (kind: SiteKind, anchor: number, w: number, h: number, seconds: number, room: number, farm = -1) => {
    const [dc, dr] = cellAt(anchor);
    out.push({ kind, anchor, dc, dr, w, h, seconds, room, farm, cells: footprint(anchor, w, h) ?? [anchor] });
  };
  for (const b of layout.buildings) {
    if ((b.kind === 'farm' || b.kind === 'sawmill') && b.planned) add(b.kind, b.anchor, b.w, b.h, BUILD_CELL * b.w * b.h, Math.min(MAX_CREW, b.w * b.h));
  }
  const free = new Uint8Array(ZONE_CELLS);
  for (let i = 0; i < ZONE_CELLS; i++) {
    const kind = zones ? zones[i] : 0;
    if (kind === ROAD_PLAN) add('road', i, 1, 1, BUILD_ROAD, 1);
    else if (kind === WAREHOUSE) {
      if (!trees(i)) continue;
      add('clear', i, 1, 1, 0, 2);
      out[out.length - 1].keepThings = true;
    } else if (kind === RESIDENTIAL && plot(i)) free[i] = 1;
    else if (kind === FIELD || kind === FIELD_TO_SOW) {
      const k = farmOf(layout, i);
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
  let need = Math.max(0, people - layout.buildings.reduce((n, b) => n + (b.kind === 'home' ? homeRoom(b) : 0), 0));
  for (const s of [...going].sort((a, b) => b.progress - a.progress)) {
    const cells = footprint(s.anchor, s.w, s.h);
    if (!cells || s.w * s.h > need || cells.some((i) => !free[i])) continue;
    for (const i of cells) free[i] = 0;
    need -= s.w * s.h;
    add('home', s.anchor, s.w, s.h, BUILD_CELL * s.w * s.h, Math.min(MAX_CREW, s.w * s.h));
  }
  for (const plan of planHomes(free, need, seed)) {
    add('home', plan.anchor, plan.w, plan.h, BUILD_CELL * plan.w * plan.h, Math.min(MAX_CREW, plan.w * plan.h));
  }
  return out;
}

/** What a finished piece of work changes on the grid (nothing for clearing alone). */
export function siteChanges(zones: ZoneGrid, site: SitePlan): CellChange[] {
  switch (site.kind) {
    case 'field':
      return [{ index: site.anchor, from: FIELD, to: FIELD_TILLED }];
    case 'sow':
      return [{ index: site.anchor, from: FIELD_TO_SOW, to: FIELD_SOWN }];
    case 'farm':
      return [{ index: site.anchor, from: zones[site.anchor], to: zones[site.anchor] + 2 }];
    case 'sawmill':
      return [{ index: site.anchor, from: SAWMILL_PLAN, to: SAWMILL }];
    case 'road':
      return [{ index: site.anchor, from: ROAD_PLAN, to: ROAD }];
    case 'home':
      return (footprint(site.anchor, site.w, site.h) ?? []).map((i) => ({
        index: i,
        from: RESIDENTIAL,
        to: i === site.anchor ? homeKind(site.w, site.h) : HOME_PART,
      }));
    default:
      return [];
  }
}
