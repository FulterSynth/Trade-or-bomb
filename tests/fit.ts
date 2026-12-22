import { TERRITORY_R2 } from '../src/config';
import { cellAt } from '../src/routes';
import type { Quotas } from '../src/stores';
import { gapTo, layoutOf, modernized, ZONE_CELLS, type ZoneGrid } from '../src/zones';

/** The grid with each old working building of a fixed size made one of any size on the same cells (see modernized). */
export function fitGrid(zones: ZoneGrid): ZoneGrid {
  let out = zones;
  for (const b of layoutOf(zones).buildings) out = modernized(out, b) ?? out;
  return out;
}

/** The stores a country away keeps (see catchUp in offline.ts): none marked, but for the work zones of the sawmills of `zones`. */
export const awayStores = (zones: ZoneGrid | null = null): { ids: Uint8Array; quotas: Quotas; fields?: Map<number, number> } => ({ ids: new Uint8Array(ZONE_CELLS), quotas: new Map(), fields: sawTies(zones) });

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
