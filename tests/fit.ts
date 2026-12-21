import { NO_STORES, type Quotas, spotsInOvens, type StoreData } from '../src/stores';
import { isWorkplace, layoutOf, modernized, ZONE_CELLS, type ZoneGrid } from '../src/zones';

// Working buildings stand empty until their player builds work places in
// them, a worker at each (see slotsOf in stores.ts). Tests of the work done
// in them build those first, as the player's «Будувати» does.

/** The grid with each old working building of a fixed size made one of any size on the same cells (see modernized). */
export function fitGrid(zones: ZoneGrid): ZoneGrid {
  let out = zones;
  for (const b of layoutOf(zones).buildings) out = modernized(out, b) ?? out;
  return out;
}

/**
 * Stores with `n` work places built inside each working building of the
 * grid (its first cells; a farm keeps a cell at least for its barn), added
 * to `base`; or as `spots` says for some of them (by north-west cell).
 */
export function fitStores(zones: ZoneGrid, n = 3, base: StoreData = NO_STORES, spots: ReadonlyMap<number, number> = new Map()): StoreData {
  const yards = new Map(base.yards ?? []);
  const ovens = new Map(base.ovens ?? []);
  for (const b of layoutOf(zones).buildings) {
    if (!isWorkplace(b.kind)) continue;
    const cells = b.w * b.h;
    const k = Math.min(n, b.kind === 'farm' && cells > 1 ? cells - 1 : cells);
    const mask = spots.get(b.anchor) ?? (1 << k) - 1;
    if (spotsInOvens(b)) ovens.set(b.anchor, mask);
    else yards.set(b.anchor, mask);
  }
  return { ...base, yards, ovens };
}

/** Both: the grid fitted out, and stores with work places in it. */
export function fitOut(zones: ZoneGrid, n = 3, base: StoreData = NO_STORES): { zones: ZoneGrid; stores: StoreData } {
  const grid = fitGrid(zones);
  return { zones: grid, stores: fitStores(grid, n, base) };
}

/** The stores a country away keeps (see catchUp in offline.ts), with `n` work places in each working building of the grid, added to `base`. */
export function fitAway<T extends { ids: Uint8Array; quotas: Quotas; yards?: Map<number, number>; ovens?: Map<number, number> }>(
  zones: ZoneGrid,
  n = 3,
  base?: T,
): T & { yards: Map<number, number>; ovens: Map<number, number> } {
  const fit = fitStores(zones, n, { ...NO_STORES, yards: base?.yards, ovens: base?.ovens });
  return { ...((base ?? { ids: new Uint8Array(ZONE_CELLS), quotas: new Map() }) as T), yards: fit.yards ?? new Map(), ovens: fit.ovens ?? new Map() };
}
