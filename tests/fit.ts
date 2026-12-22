import type { Quotas } from '../src/stores';
import { layoutOf, modernized, ZONE_CELLS, type ZoneGrid } from '../src/zones';

/** The grid with each old working building of a fixed size made one of any size on the same cells (see modernized). */
export function fitGrid(zones: ZoneGrid): ZoneGrid {
  let out = zones;
  for (const b of layoutOf(zones).buildings) out = modernized(out, b) ?? out;
  return out;
}

/** The stores a country away keeps (see catchUp in offline.ts): none marked. */
export const awayStores = (): { ids: Uint8Array; quotas: Quotas } => ({ ids: new Uint8Array(ZONE_CELLS), quotas: new Map() });
