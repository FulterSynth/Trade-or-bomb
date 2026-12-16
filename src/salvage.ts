import { TERRITORY_R2 } from './config';
import { REACH_CELLS, reachAt } from './gather';
import { GROUND_STACK, type Items, noItems, STACK, thingsOn } from './items';
import { cellAt, underHall } from './routes';
import { wrapDx } from './territory';
import { ZONE_CELLS, zoneIndex } from './zones';

// What a country that died out left lying about stays where it lay (its
// things, items/<uid>/<hall key> of its fallen hall, are not cleared), so
// that its player's people may fetch it once they have a country again:
// the player marks those cells with the gathering tool, workers go there,
// pick the things up one at a time and put them down on open ground of
// their country, and carriers take them on to the warehouses, as with
// anything gathered. Only the player whose country it was may take them.
//
// A player who founds their new country in the same place as the old one
// (the same claim chunk, so the same hall key) takes over what lay there at
// once: it lies where it lay, on the new country's ground, and the carriers
// take it to the warehouses (see refoundItems).

/** Seconds to pick up a thing lying in the ruins. */
export const PICK_UP = 4;

/**
 * Things lying in the ruins of a player's countries that died out, as a
 * hall of theirs reaches them: the ruins and what lies in each, and per cell
 * of the hall's reach (see gather.ts) which of them lies there (-1: none)
 * and which cell of its square that is.
 */
export interface Loot {
  ruins: { key: string; items: Items }[];
  src: Int8Array;
  cell: Int16Array;
}

/** What of a player's ruins (`ruins`, with what lies in each) a hall of theirs reaches; null where nothing lies in its reach. */
export function lootFor(hall: { key: string; col: number; row: number }, ruins: { key: string; col: number; row: number; items: Items | null | undefined }[]): Loot | null {
  const kept = ruins.filter((r) => r.key !== hall.key && r.items && r.items.some((v) => v !== 0));
  if (!kept.length) return null;
  const src = new Int8Array(REACH_CELLS).fill(-1);
  const cell = new Int16Array(REACH_CELLS).fill(-1);
  let any = false;
  for (let g = 0; g < REACH_CELLS; g++) {
    const [dc, dr] = reachAt(g);
    const col = hall.col + dc;
    const row = hall.row + dr;
    for (let k = 0; k < kept.length; k++) {
      const i = zoneIndex(kept[k], col, row);
      if (i < 0 || !kept[k].items![i * STACK]) continue;
      src[g] = k;
      cell[g] = i;
      any = true;
      break;
    }
  }
  return any ? { ruins: kept.map((r) => ({ key: r.key, items: r.items! })), src, cell } : null;
}

/** A copy that can be taken from, apart from the one it was made of. */
export const copyLoot = (loot: Loot): Loot => ({ ruins: loot.ruins.map((r) => ({ key: r.key, items: r.items.slice() })), src: loot.src, cell: loot.cell });

/** How many things lie in the ruins on a cell of the hall's reach. */
export function lootOn(loot: Loot | null | undefined, g: number): number {
  if (!loot || g < 0 || g >= REACH_CELLS) return 0;
  const k = loot.src[g];
  return k < 0 ? 0 : thingsOn(loot.ruins[k].items, loot.cell[g]);
}

/** What lies in the ruins on a cell of the hall's reach: the things there, in the order they lie (empty for none). */
export function lootKinds(loot: Loot | null | undefined, g: number): number[] {
  const n = lootOn(loot, g);
  if (!n) return [];
  const { items } = loot!.ruins[loot!.src[g]];
  const at = loot!.cell[g] * STACK;
  return Array.from(items.subarray(at, at + n));
}

/** Picks up the topmost thing lying in the ruins on a cell of the hall's reach: its kind (0: nothing there), and the ruin it was taken from. */
export function takeLoot(loot: Loot | null | undefined, g: number): { kind: number; ruin: number } {
  const n = lootOn(loot, g);
  if (!n) return { kind: 0, ruin: -1 };
  const k = loot!.src[g];
  const at = loot!.cell[g] * STACK + n - 1;
  const { items } = loot!.ruins[k];
  const kind = items[at];
  items[at] = 0;
  return { kind, ruin: k };
}

/**
 * What a player's new country, founded where their own country died out
 * (the same hall key: `hall` in place of `ruin`), finds lying on its ground
 * of what the old one left (`items`): each thing where it lay, as far as
 * that is open ground of the new territory with room for it (a cell off the
 * warehouses holds one kind); the rest on the nearest such cell where things
 * of the old country lay, or of flat land (`flat`, by cell of the map), with
 * room. Null when nothing lies there.
 */
export function refoundItems(
  ruin: { col: number; row: number },
  items: Items | null | undefined,
  hall: { col: number; row: number },
  flat?: (col: number, row: number) => boolean,
): Items | null {
  if (!items || !items.some((v) => v !== 0)) return null;
  const out = noItems();
  const open = (j: number) => {
    const [dc, dr] = cellAt(j);
    return dc * dc + dr * dr <= TERRITORY_R2 && !underHall(dc, dr);
  };
  const at = (i: number) => {
    const [dc, dr] = cellAt(i);
    return zoneIndex(hall, ruin.col + dc, ruin.row + dr);
  };
  // Open cells of the new country where things lay: where things that do not fit where they lay go.
  const spare: number[] = [];
  for (let j = 0; j < ZONE_CELLS; j++) {
    if (!open(j)) continue;
    const [dc, dr] = cellAt(j);
    const i = zoneIndex(ruin, hall.col + dc, hall.row + dr);
    if ((i >= 0 && items[i * STACK]) || flat?.(hall.col + dc, hall.row + dr)) spare.push(j);
  }
  const fits = (j: number, kind: number) => {
    const n = thingsOn(out, j);
    return n < GROUND_STACK && (n === 0 || out[j * STACK] === kind);
  };
  const put = (j: number, kind: number) => {
    out[j * STACK + thingsOn(out, j)] = kind;
  };
  let any = false;
  // First everything that stays where it lay, then the rest.
  const moved: number[] = [];
  for (let i = 0; i < ZONE_CELLS; i++) {
    for (let k = 0; k < STACK; k++) {
      const kind = items[i * STACK + k];
      if (!kind) break;
      const j = at(i);
      if (j >= 0 && open(j) && fits(j, kind)) {
        put(j, kind);
        any = true;
      } else moved.push(i * STACK + k);
    }
  }
  for (const m of moved) {
    const i = Math.floor(m / STACK);
    const kind = items[m];
    // Off to the nearest open cell where things lay (or of flat land), with room.
    const [x, y] = cellAt(i);
    const dx = x + wrapDx(ruin.col - hall.col);
    const dy = y + ruin.row - hall.row;
    let best = -1;
    let bestD = Infinity;
    for (const s of spare) {
      if (!fits(s, kind)) continue;
      const [sx, sy] = cellAt(s);
      const d = (sx - dx) ** 2 + (sy - dy) ** 2;
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    if (best >= 0) {
      put(best, kind);
      any = true;
    }
  }
  return any ? out : null;
}
