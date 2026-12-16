import { describe, expect, it } from 'vitest';
import { decodeGather, encodeGather, type GatherGrid, REACH_CELLS, reachOf, SALVAGE } from '../src/gather';
import { FIR_LOG, type Items, LOG, noItems, SEED, setThings, STACK, STONE, thingsOn, totalOf } from '../src/items';
import { catchUp } from '../src/offline';
import { Town, type TownData } from '../src/people';
import { cellAt, cellIndex } from '../src/routes';
import { DOOMED_NAME, isDoomed } from '../src/ruins';
import { copyLoot, lootFor, lootKinds, lootOn, PICK_UP, refoundItems, takeLoot } from '../src/salvage';
import { ZONE_CELLS, zoneIndex } from '../src/zones';

// What a country that died out left lying about stays where it lay; its
// player's people fetch it on command once they have a country again.

const T0 = 1_800_000_000_000;
const OLD = T0 - 3_600_000;
/** The player's new country, and the ruins of their old one ten cells east of it. */
const hall = { key: '27_13', col: 1000, row: 500 };
const ruin = { key: '28_13', col: 1010, row: 500 };
const code = () => 1;
/** Things the old country left: three oak logs and two fir logs on one cell, a stone on another, seed far east (out of the new country's reach). */
function leftBehind(): Items {
  const items = noItems();
  const a = zoneIndex(ruin, 1006, 502);
  items.set([LOG, LOG, LOG, FIR_LOG, FIR_LOG], a * STACK);
  setThings(items, zoneIndex(ruin, 1009, 497), STONE, 1);
  setThings(items, zoneIndex(ruin, 1025, 500), SEED, 4);
  return items;
}

function run(town: Town, from: number, seconds: number): number {
  let now = from;
  for (let k = 0; k < seconds * 10; k++) {
    now += 100;
    town.advance(now);
  }
  return now;
}

describe('what lies in ruins', () => {
  it('a hall of the same player reaches it cell by cell, and a thing picked up is gone from the ruins', () => {
    const items = leftBehind();
    const loot = lootFor(hall, [{ ...ruin, items }])!;
    expect(loot).not.toBeNull();
    const g = reachOf(hall, 1006, 502);
    expect(lootOn(loot, g)).toBe(5);
    expect(lootKinds(loot, g)).toEqual([LOG, LOG, LOG, FIR_LOG, FIR_LOG]);
    expect(lootOn(loot, reachOf(hall, 1009, 497))).toBe(1);
    expect(lootOn(loot, reachOf(hall, 1025, 500))).toBe(4);
    const copy = copyLoot(loot);
    expect(takeLoot(copy, g)).toEqual({ kind: FIR_LOG, ruin: 0 });
    expect(lootOn(copy, g)).toBe(4);
    // The one it was copied from (the database's) stays as it was.
    expect(lootOn(loot, g)).toBe(5);
    expect(thingsOn(copy.ruins[0].items, zoneIndex(ruin, 1006, 502))).toBe(4);
    // Nothing anywhere: nothing to reach. The hall's own key is never its ruins.
    expect(lootFor(hall, [{ ...ruin, items: noItems() }])).toBeNull();
    expect(lootFor(hall, [{ ...ruin, key: hall.key, items }])).toBeNull();
  });

  it('marks of it are stored as "5" and come first on a cell', () => {
    const grid = new Uint8Array(REACH_CELLS);
    grid[cellIndex(3, 1)] = SALVAGE;
    const text = encodeGather(grid);
    expect(text[cellIndex(3, 1)]).toBe('5');
    expect(decodeGather(text)![cellIndex(3, 1)]).toBe(SALVAGE);
  });

  it('founding again in the same place, the things lie where they lay on the new ground, or nearby where that is under the hall or out of the land', () => {
    const old = { col: 1000, row: 500 };
    const now = { col: 1003, row: 500 };
    const items = noItems();
    // Where the new hall stands: moved aside.
    setThings(items, zoneIndex(old, 1003, 500), STONE, 2);
    // Open ground of the new country: stays.
    setThings(items, zoneIndex(old, 995, 503), LOG, 3);
    // Out of the new square (16 cells west of the old hall is 19 of the new): moved to the nearest place where things lay.
    setThings(items, zoneIndex(old, 984, 500), SEED, 3);
    const after = refoundItems(old, items, now, () => true)!;
    expect(totalOf(after)).toBe(8);
    expect(thingsOn(after, zoneIndex(now, 995, 503))).toBe(3);
    expect(totalOf(after, LOG)).toBe(3);
    expect(totalOf(after, STONE)).toBe(2);
    expect(totalOf(after, SEED)).toBe(3);
    // Each moved one went to the nearest open cell: next to the hall, and on the west edge of the new country.
    for (let i = 0; i < ZONE_CELLS; i++) {
      if (!thingsOn(after, i) || after[i * STACK] === LOG) continue;
      const [dc, dr] = cellAt(i);
      if (after[i * STACK] === STONE) expect(Math.max(Math.abs(dc), Math.abs(dr))).toBe(2);
      else expect(dc).toBe(-16);
    }
    // Without the land to go by, only where things lay.
    const lay = refoundItems(old, items, now)!;
    expect(totalOf(lay, LOG)).toBe(3);
    expect(thingsOn(after, zoneIndex(now, 1003, 500))).toBe(0);
    for (let i = 0; i < ZONE_CELLS; i++) {
      const n = thingsOn(after, i);
      if (!n) continue;
      // A cell off the warehouses holds one kind.
      expect(new Set(after.subarray(i * STACK, i * STACK + n)).size).toBe(1);
    }
    expect(refoundItems(old, noItems(), now)).toBeNull();
  });

  it('the player whose countries always die out at once, by nick or by the country’s name', () => {
    expect(isDoomed({ nick: 'ЗайкаРазвратница', name: 'Країна' })).toBe(true);
    expect(isDoomed({ nick: 'зайка_развратница' })).toBe(true);
    expect(isDoomed({ nick: 'player', name: DOOMED_NAME })).toBe(true);
    expect(isDoomed({ nick: 'Зайка', name: 'Развратница' })).toBe(false);
    expect(isDoomed(null)).toBe(false);
  });
});

describe('fetching it', () => {
  /** A town whose marks and fetched things go straight into its data, as the database would have them. */
  function liveTown(gather: GatherGrid) {
    const state = { gather: gather as GatherGrid | null, ruinItems: leftBehind(), stored: [] as string[], items: null as Items | null };
    let loot = lootFor(hall, [{ ...ruin, items: state.ruinItems }]);
    const data = (): TownData => ({ zones: new Uint8Array(ZONE_CELLS), jobs: { work: 2 }, founded: OLD, items: null, staff: null, gather: state.gather, loot });
    const town: Town = new Town(hall, true, code, () => {}, undefined, {
      onItems: (items) => (state.items = items),
      onGather: (marks) => {
        state.gather = marks;
        town.sync(data(), 0);
      },
      onLoot: (key, items) => {
        state.stored.push(key);
        state.ruinItems = items;
        loot = lootFor(hall, [{ ...ruin, items }]);
        town.sync(data(), 0);
      },
    });
    town.sync(data(), 0);
    return { town, state };
  }

  it('workers in no slot pick up what lies on the marked cells, one thing at a time, and put it down in their country', () => {
    const gather = new Uint8Array(REACH_CELLS);
    const g = reachOf(hall, 1006, 502);
    gather[g] = SALVAGE;
    const { town, state } = liveTown(gather);
    expect(town.resourceAt(g).loot).toBe(5);
    expect(town.lootAt(g)).toEqual([
      { kind: LOG, n: 3 },
      { kind: FIR_LOG, n: 2 },
    ]);
    const now = run(town, T0, 600);
    expect(state.stored.length).toBe(5);
    expect(state.stored.every((k) => k === ruin.key)).toBe(true);
    expect(thingsOn(state.ruinItems, zoneIndex(ruin, 1006, 502))).toBe(0);
    // The unmarked stone still lies in the ruins.
    expect(thingsOn(state.ruinItems, zoneIndex(ruin, 1009, 497))).toBe(1);
    expect(state.gather?.some((v) => v !== 0)).toBe(false);
    const view = town.view(now);
    const carried = view.walkers.filter((w) => w.load === LOG || w.load === FIR_LOG).length;
    expect(totalOf(view.items, LOG) + totalOf(view.items, FIR_LOG) + carried).toBe(5);
    // Each was put down near where it lay.
    for (let i = 0; i < ZONE_CELLS; i++) {
      if (!thingsOn(view.items, i)) continue;
      const [dc, dr] = cellAt(i);
      expect(Math.hypot(hall.col + dc - 1006.5, hall.row + dr - 502.5)).toBeLessThan(5);
    }
    expect(PICK_UP).toBeLessThan(10);
  });

  it('while the player is away too', () => {
    const gather = new Uint8Array(REACH_CELLS);
    const a = reachOf(hall, 1006, 502);
    const b = reachOf(hall, 1009, 497);
    gather[a] = SALVAGE;
    gather[b] = SALVAGE;
    const loot = lootFor(hall, [{ ...ruin, items: leftBehind() }]);
    const after = catchUp(
      {
        zones: new Uint8Array(ZONE_CELLS),
        felled: null,
        items: null,
        staff: null,
        jobs: { work: 2 },
        people: 4,
        seed: 7,
        grown: new Uint8Array(REACH_CELLS),
        flat: () => true,
        door: cellIndex(0, 2),
        gather,
        loot,
      },
      3600,
    );
    expect(after.changed.loot).toBe(true);
    expect(lootOn(after.loot, a)).toBe(0);
    expect(lootOn(after.loot, b)).toBe(0);
    // The seed was not marked.
    expect(totalOf(after.loot!.ruins[0].items, SEED)).toBe(4);
    expect(totalOf(after.items, LOG)).toBe(3);
    expect(totalOf(after.items, FIR_LOG)).toBe(2);
    expect(totalOf(after.items, STONE)).toBe(1);
    expect(after.gather!.some((v) => v !== 0)).toBe(false);
    // What it was given stays as it was.
    expect(lootOn(loot, a)).toBe(5);
  });
});
