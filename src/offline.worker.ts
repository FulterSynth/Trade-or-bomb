import { catchUp, type Away, type AwayWays, type CaughtUp } from './offline';
import { reachOf } from './gather';
import { LOG } from './items';
import { stoneOf } from './rocks';
import { underMine } from './underground';
import { wrapDx } from './territory';
import { treeKindOf, woodOfTree, wrapCol } from './trees';
import type { Crops } from './crops';
import type { Folk } from './folk';
import type { GatherGrid } from './gather';
import type { Grove } from './grove';
import type { Items } from './items';
import type { Loot } from './salvage';
import type { Quotas } from './stores';
import type { Jobs } from './work';
import type { ZoneGrid } from './zones';

/** Serializable input sent to the Web Worker (plain data & typed arrays, no closures). */
export interface WorkerAway {
  zones: ZoneGrid | null;
  felled: Uint8Array | null;
  items: Items | null;
  staff: [number, number][] | null;
  jobs: Partial<Jobs> | null;
  people: number;
  seed: number;
  grown: Uint8Array;
  flatMask: Uint8Array;
  reachCode: Uint8Array;
  land?: Uint8Array | null;
  border?: Away['border'];
  seats?: Away['seats'];
  hallCol: number;
  hallRow: number;
  woods: boolean;
  door: number;
  crops?: Crops | null;
  fert?: Float32Array;
  wild?: Uint8Array;
  potato?: Uint8Array;
  stores?: { ids: Uint8Array; quotas: [number, [number, number][]][]; binds?: [number, number][]; doors?: [number, number][]; fields?: [number, number][]; storeys?: [number, string][]; ovens?: [number, string][]; surveys?: [number, boolean][] };
  gather?: GatherGrid | null;
  loot?: Loot | null;
  ways?: AwayWays | null;
  waysCodes?: Uint8Array;
  rocks?: Uint8Array;
  mined?: Uint8Array | null;
  reach?: Uint8Array | null;
  mixed?: boolean;
  looks?: Uint8Array | null;
  grove?: Grove | null;
  dug?: Uint8Array | null;
  saplings?: boolean;
  folk?: Folk | null;
  key?: string;
  start?: number;
  ruins?: boolean;
  capture?: Away['capture'];
  war?: Away['war'];
  night?: Away['night'];
  herds?: Away['herds'];
  plans?: Away['plans'];
  orders?: boolean;
  city?: Away['city'];
  trade?: Away['trade'];
  offers?: Away['offers'];
  deals?: Away['deals'];
}

export type WorkerRequest = { id: number; away: WorkerAway; seconds: number };
export type WorkerResponse =
  | { type: 'progress'; id: number; share: number }
  | { type: 'done'; id: number; after: CaughtUp }
  | { type: 'error'; id: number; message: string };

/** Rebuilds an `Away` object with terrain lookup functions from serialized typed arrays. */
export function hydrateAway(w: WorkerAway, onProgress?: (share: number) => void): Away {
  const hall = { col: w.hallCol, row: w.hallRow };
  const waysMap = new Map<string, number>();
  if (w.ways && w.waysCodes) {
    for (let k = 0; k < w.ways.cells.length; k++) {
      waysMap.set(`${w.ways.cells[k][0]},${w.ways.cells[k][1]}`, w.waysCodes[k]);
    }
  }
  const codeOf = (dc: number, dr: number): number => {
    const col = wrapCol(w.hallCol + dc);
    const row = w.hallRow + dr;
    const g = reachOf(hall, col, row);
    if (g >= 0 && g < w.reachCode.length) return w.reachCode[g];
    return waysMap.get(`${dc},${dr}`) ?? 1;
  };
  let stores: Away['stores'];
  if (w.stores) {
    const quotas: Quotas = new Map();
    for (const [sid, entries] of w.stores.quotas) quotas.set(sid, new Map(entries));
    stores = {
      ids: w.stores.ids,
      quotas,
      binds: w.stores.binds ? new Map(w.stores.binds) : undefined,
      doors: w.stores.doors ? new Map(w.stores.doors) : undefined,
      fields: w.stores.fields ? new Map(w.stores.fields) : undefined,
      storeys: w.stores.storeys ? new Map(w.stores.storeys) : undefined,
      ovens: w.stores.ovens ? new Map(w.stores.ovens) : undefined,
      surveys: w.stores.surveys ? new Map(w.stores.surveys) : undefined,
    };
  }
  return {
    zones: w.zones,
    land: w.land,
    border: w.border,
    seats: w.seats,
    felled: w.felled,
    items: w.items,
    staff: w.staff ? new Map(w.staff) : null,
    jobs: w.jobs,
    people: w.people,
    seed: w.seed,
    grown: w.grown,
    flat: (i: number) => w.flatMask[i] === 1,
    door: w.door,
    crops: w.crops,
    fert: w.fert,
    wild: w.wild,
    potato: w.potato,
    stores,
    gather: w.gather,
    loot: w.loot,
    ways: w.ways,
    rocks: w.rocks,
    mined: w.mined,
    reach: w.reach,
    woodAt: w.woods
      ? (dc, dr, k) => {
          const col = wrapCol(w.hallCol + dc);
          const row = w.hallRow + dr;
          return woodOfTree(treeKindOf(col, row, codeOf(dc, dr), Math.max(0, k)));
        }
      : () => LOG,
    stoneAt: (dc, dr, k) => {
      const col = wrapCol(w.hallCol + dc);
      const row = w.hallRow + dr;
      return stoneOf(col, row, codeOf(dc, dr), Math.max(0, k));
    },
    underAt: (b, dry) => underMine(hall, b, (col, row) => codeOf(wrapDx(col - w.hallCol), row - w.hallRow), dry),
    mixed: w.mixed,
    looks: w.looks ?? null,
    grove: w.grove,
    dug: w.dug,
    saplings: w.saplings,
    folk: w.folk,
    key: w.key,
    start: w.start,
    ruins: w.ruins,
    capture: w.capture,
    war: w.war,
    night: w.night,
    herds: w.herds,
    plans: w.plans,
    orders: w.orders,
    city: w.city,
    trade: w.trade,
    offers: w.offers,
    deals: w.deals,
    onProgress,
  };
}

// Execute only when running inside a Web Worker context (not when imported directly in tests).
const scope = globalThis as unknown as {
  onmessage?: ((ev: MessageEvent<WorkerRequest>) => void) | null;
  postMessage?: (msg: WorkerResponse) => void;
  document?: unknown;
};

if (typeof scope.document === 'undefined' && typeof scope.postMessage === 'function') {
  scope.onmessage = (ev: MessageEvent<WorkerRequest>) => {
    const { id, away, seconds } = ev.data;
    try {
      const after = catchUp(
        hydrateAway(away, (share) => scope.postMessage!({ type: 'progress', id, share })),
        seconds,
      );
      scope.postMessage!({ type: 'done', id, after });
    } catch (err) {
      scope.postMessage!({ type: 'error', id, message: err instanceof Error ? err.message : String(err) });
    }
  };
}
