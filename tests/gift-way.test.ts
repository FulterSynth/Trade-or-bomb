import { describe, expect, it } from 'vitest';
import { LOG, noItems, setThings, totalOf } from '../src/items';
import { Town, type TownData } from '../src/people';
import { cellIndex } from '../src/routes';
import { NO_STORES, type StoreData } from '../src/stores';
import { settled, type TownDeal, tradeWay } from '../src/trade';
import { WAREHOUSE, ZONE_CELLS } from '../src/zones';

// A gift for a close neighbour: its warehouse stands on its own land, but
// nearer to the giver's hall than the giver's territory could reach.

const T0 = 1_800_000_000_000;
const LOGS = 27;
const hall = { key: 'B', col: 1000, row: 500 };
/** The neighbour's land begins this far east of the giver's hall, its warehouse stands there. */
const BORDER = 8;
const STORE = 14;

/** Gives `n` logs for ten minutes; `closedAt`: seconds after which there is no way there any more. */
function give(n: number, closedAt = Infinity) {
  const zones = new Uint8Array(ZONE_CELLS);
  const land = new Uint8Array(ZONE_CELLS).fill(1);
  for (let dr = -16; dr <= 16; dr++) for (let dc = BORDER; dc <= 16; dc++) land[cellIndex(dc, dr)] = 0;
  const items = noItems();
  for (const [dc, dr] of [[-6, 5], [-5, 5], [-6, 6], [-5, 6]]) zones[cellIndex(dc, dr)] = WAREHOUSE;
  setThings(items, cellIndex(-6, 5), LOG, LOGS);
  const stands: [number, number][] = [[hall.col + STORE, hall.row], [hall.col + STORE, hall.row + 1]];
  const { cells, length } = tradeWay(stands, hall, (c, r) => (Math.abs(c - hall.col) <= 1 && Math.abs(r - hall.row) <= 1 ? 0 : 1), (c) => c)!;
  let deal: TownDeal = { id: 'd', gk: LOG, gn: 0, wk: LOG, wn: 1, a: n, p: 0, t: 0, way: { cells, stands, length } };
  const town = new Town(hall, true, () => 1, () => {}, undefined, { onDeal: (_, p, t) => void (deal = { ...deal, p, t }) });
  const data = (deals: TownDeal[]): TownData => ({
    zones,
    items,
    jobs: { transport: 4 },
    founded: T0 - 3_600_000,
    staff: null,
    mixed: true,
    stores: { ...NO_STORES } as StoreData,
    land,
    others: [{ col: hall.col + STORE + 6, row: hall.row }],
    deals,
  });
  const once = data([deal]);
  town.sync(once, 0);
  let leap = 0;
  const was = new Map<number, [number, number]>();
  for (let k = 1; k <= 6000; k++) {
    town.advance(T0 + k * 100);
    for (const p of town.snapshot()) {
      const at = was.get(p.id);
      if (at) leap = Math.max(leap, Math.hypot(p.x - at[0], p.y - at[1]));
      was.set(p.id, [p.x, p.y]);
    }
    if (k % 10) continue;
    if (k / 10 >= closedAt) deal = { ...deal, way: { cells: [], stands: [], length: 0 } };
    town.sync({ ...once, deals: settled(deal) ? [] : [deal] }, 0);
  }
  const abroad = town.snapshot().filter((p) => p.x >= BORDER).length;
  const { items: left, walkers } = town.view(T0 + 600_000);
  const logs = totalOf(left, LOG) + walkers.reduce((sum, w) => sum + (w.load === LOG ? 1 + w.more : 0), 0);
  return { given: deal.p, abroad, leap, logs };
}

describe('the carriers of a gift to a close neighbour', () => {
  it('all walk home once the last of it is handed over', () => {
    const { given, abroad, leap, logs } = give(8);
    expect({ given, abroad, logs }).toEqual({ given: 8, abroad: 0, logs: LOGS - 8 });
    expect(leap).toBeLessThan(1);
  }, 60_000);

  it('do not stay there when the way is closed behind them, and lose nothing', () => {
    // Some of them are there then.
    const { given, abroad, logs } = give(20, 45);
    expect(given).toBeGreaterThan(0);
    expect(given).toBeLessThan(20);
    expect({ abroad, logs }).toEqual({ abroad: 0, logs: LOGS - given });
  }, 60_000);
});
