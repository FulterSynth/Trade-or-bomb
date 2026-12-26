import { TERRITORY_R2 } from '../src/config';
import { needsOven } from '../src/ovens';
import { cellAt } from '../src/routes';
import type { Tally } from '../src/plans';
import type { Quotas } from '../src/stores';
import { gapTo, layoutOf, modernized, ZONE_CELLS, type ZoneGrid } from '../src/zones';

/** The grid with each old working building of a fixed size made one of any size on the same cells (see modernized). */
export function fitGrid(zones: ZoneGrid): ZoneGrid {
  let out = zones;
  for (const b of layoutOf(zones).buildings) out = modernized(out, b) ?? out;
  return out;
}

/** The stores a country away keeps (see catchUp in offline.ts): none marked, but for the work zones of the sawmills of `zones`. */
export const awayStores = (zones: ZoneGrid | null = null): { ids: Uint8Array; quotas: Quotas; fields?: Map<number, number>; ovens?: Map<number, string> } => ({ ids: new Uint8Array(ZONE_CELLS), quotas: new Map(), fields: sawTies(zones), ovens: ovensFor(zones) });

/** An oven built in every bakery of 2 × 2 cells of the grid, and millstones in every such mill, in its north-west cell, facing south (see ovens.ts); undefined where there is none. */
export function ovensFor(zones: ZoneGrid | null): Map<number, string> | undefined {
  const shops = zones ? layoutOf(zones).buildings.filter((b) => needsOven(b.kind)) : [];
  return shops.length ? new Map(shops.map((b) => [b.anchor, 'p7000'])) : undefined;
}

/** A work zone marked round every sawmill of the grid, `reach` cells deep (see markedZone); undefined where there is none. */
export function sawTies(zones: ZoneGrid | null, reach = 4): Map<number, number> | undefined {
  if (!zones) return undefined;
  const out = new Map<number, number>();
  for (const b of layoutOf(zones).buildings) {
    if (b.kind !== 'sawmill') continue;
    for (let i = 0; i < ZONE_CELLS; i++) {
      const gap = gapTo(b, i);
      const [dc, dr] = cellAt(i);
      if (gap >= 1 && gap <= reach && dc * dc + dr * dr <= TERRITORY_R2) out.set(i, b.anchor);
    }
  }
  return out.size ? out : undefined;
}

/** What was made: nothing yet, with fuel for a long time in the ovens on `cells`, for tests of all but the fuel. */
export const fuelledTally = (...cells: number[]): Tally => ({ day: 0, made: new Map(), fuel: new Map(cells.map((cell) => [cell, 9_999_990])) });
