import { CORE_CELLS, pastBorder } from './cells';
import { REACH_CELLS, reachAt, reachIndex } from './gather';
import { rocksLeft } from './rocks';
import { wrapDx } from './territory';
import { standing } from './trees';
import { chunkId, WAY_R, wayAtCell, type WayChunks, wayLoad } from './ways';
import { keepsTrees, openGround, treeMask } from './zones';

// Past the borders the woods, boulders and wild wheat are everyone's: what
// one country's people took is gone for all. Each country's database entry
// counts only what its own people took, so a country has to look at the
// entries of the others near as well, or its people would go for wheat that
// was gathered long ago and that the map (see TreeLayer.visit, which this
// follows) no longer shows.

/** Another country near, or a town in ruins (`fell`): what it took, and what it has there. */
export interface Taker {
  col: number;
  row: number;
  fell?: number;
  /** Its land (see territory.ts landMask); null or left out for the whole disc. */
  land?: Uint8Array | null;
  zones: Uint8Array | null;
  felled: Uint8Array | null;
  mined: Uint8Array | null;
  dug: Uint8Array | null;
  ways: WayChunks | null;
}

/** What others took past a hall's border, per cell of its reach (nothing within its own square). */
export interface Gone {
  felled: Uint8Array;
  mined: Uint8Array;
  dug: Uint8Array;
  /** 1 + the trees that grow on a cell whose wild plants are hidden under others' road or ruins (0: they are not): gone with the last tree. */
  bare: Uint8Array;
}

/** Whether anything another hall took or has may lie in the reach of `hall`. */
export function takesNear(hall: { col: number; row: number }, other: Taker): boolean {
  if (Math.abs(wrapDx(other.col - hall.col)) <= 2 * WAY_R && Math.abs(other.row - hall.row) <= 2 * WAY_R) return true;
  if (!other.ways) return false;
  // Its road may come from further away.
  for (const dr of [-WAY_R, 0, WAY_R]) for (const dc of [-WAY_R, 0, WAY_R]) if (other.ways.has(chunkId(hall.col + dc, hall.row + dr))) return true;
  return false;
}

/** What `others` took or cleared past the border of `hall`; null for nothing. `grown` and `rocks`: what the land has on a cell. */
export function goneRound(hall: { col: number; row: number; land?: Uint8Array | null }, others: readonly Taker[], grown: (col: number, row: number) => number, rocks: (col: number, row: number) => number): Gone | null {
  const out: Gone = { felled: new Uint8Array(REACH_CELLS), mined: new Uint8Array(REACH_CELLS), dug: new Uint8Array(REACH_CELLS), bare: new Uint8Array(REACH_CELLS) };
  const masks = others.map((o) => (o.fell === undefined ? null : treeMask(o.zones)));
  let any = false;
  for (let g = CORE_CELLS; g < REACH_CELLS; g++) {
    if (!pastBorder(hall.land, g)) continue;
    const [hc, hr] = reachAt(g);
    const col = hall.col + hc;
    const row = hall.row + hr;
    let felled = 0;
    let mined = 0;
    let dug = 0;
    let bare = false;
    let way = 0;
    let inRuin = false;
    for (let k = 0; k < others.length; k++) {
      const o = others[k];
      way = Math.max(way, wayAtCell(o.ways, col, row));
      const dc = wrapDx(col - o.col);
      const dr = row - o.row;
      const i = reachIndex(dc, dr);
      if (i >= 0 && !pastBorder(o.land, i)) {
        // Living countries' land is off limits anyway; of ruins one on another the first counts, as on the map.
        if (o.fell === undefined || inRuin) continue;
        inRuin = true;
        const kind = o.zones?.[i] ?? 0;
        const grows = grown(col, row);
        const lies = rocks(col, row);
        felled = Math.max(felled, o.felled?.[i] ?? 0, grows - standing(grows, dc, dr, keepsTrees(masks[k]!, i), 0));
        mined = Math.max(mined, o.mined?.[i] ?? 0, lies - rocksLeft(lies, dc, dr, o.zones !== null && !openGround(kind), 0));
        dug = Math.max(dug, o.dug?.[i] ?? 0);
        if (kind || (Math.abs(dc) <= 1 && Math.abs(dr) <= 1)) bare = true;
        continue;
      }
      if (i < 0) continue;
      felled = Math.max(felled, o.felled?.[i] ?? 0);
      mined = Math.max(mined, o.mined?.[i] ?? 0);
      dug = Math.max(dug, o.dug?.[i] ?? 0);
    }
    if (way) {
      const grows = grown(col, row);
      const lies = rocks(col, row);
      const load = wayLoad(way, Math.max(0, grows - felled), Math.max(0, lies - mined));
      felled = Math.max(felled, grows - load.trees);
      mined = Math.max(mined, lies - load.rocks);
      bare = true;
    }
    if (!felled && !mined && !dug && !bare) continue;
    any = true;
    out.felled[g] = felled;
    out.mined[g] = mined;
    out.dug[g] = dug;
    if (bare) out.bare[g] = 1 + grown(col, row);
  }
  return any ? out : null;
}

/** The most a cell's count of felled trees and gathered tufts goes to (see encodeFelled): nothing left there. */
const ALL_GONE = 4;

/** A country's own count with what others took: the larger on every cell, as on the map. `own` itself where they took nothing. */
export function withGone<T extends Uint8Array | null | undefined>(own: T, gone: Gone | null, what: 'felled' | 'mined' | 'dug'): T | Uint8Array {
  // Undefined: the server keeps no count, so nothing may be taken.
  if (!gone || own === undefined) return own;
  const theirs = gone[what];
  let out: Uint8Array | null = null;
  for (let g = CORE_CELLS; g < REACH_CELLS; g++) {
    const mine = own?.[g] ?? 0;
    let n = Math.max(mine, theirs[g]);
    if (what === 'felled' && gone.bare[g] && n >= gone.bare[g] - 1) n = ALL_GONE;
    if (n === mine) continue;
    if (!out) {
      out = new Uint8Array(REACH_CELLS);
      if (own) out.set(own.subarray(0, REACH_CELLS));
    }
    out[g] = n;
  }
  return out ?? own;
}

/** What to store of a count worked on from `from` (its own with what others took, see withGone): only the cells its people changed; the rest stay as its `own`. */
export function ownCount(after: Uint8Array, from: Uint8Array | null | undefined, own: Uint8Array | null | undefined): Uint8Array {
  if (!from || from === own) return after;
  return after.map((n, g) => (n > (from[g] ?? 0) ? n : (own?.[g] ?? 0)));
}
