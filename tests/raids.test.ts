import { describe, expect, it } from 'vitest';
import { reachOf } from '../src/gather';
import { LOG, totalOf } from '../src/items';
import { Town, type TownData } from '../src/people';
import { ZONE_CELLS } from '../src/zones';

// A raid: the player's free workers walk across another country's land to
// the cell they rob, pick up what its country set out there for them, one
// at a time, and carry it home.

const T0 = 1_800_000_000_000;
const OLD = T0 - 3_600_000;
const hall = { key: '27_13', col: 1000, row: 500 };
/** The robbed country's hall, 22 cells east: its land starts 6 cells east of the thieves' border. */
const robbed = { col: 1022, row: 500 };
const code = () => 1;

function run(town: Town, from: number, seconds: number): number {
  let now = from;
  for (let k = 0; k < seconds * 10; k++) {
    now += 100;
    town.advance(now);
  }
  return now;
}

describe('raids', () => {
  it('carriers walk into the robbed country, pick up what waits for them and carry it home', () => {
    const g = reachOf(hall, 1019, 500);
    expect(g).toBeGreaterThanOrEqual(0);
    const state = { waiting: 2, stolen: 0 };
    const data = (): TownData => ({
      zones: new Uint8Array(ZONE_CELLS),
      jobs: { transport: 3 },
      founded: OLD,
      items: null,
      staff: null,
      others: [robbed],
      raid: state.waiting || state.stolen < 2 ? { cell: g, waiting: state.waiting } : null,
    });
    const town: Town = new Town(hall, true, code, () => {}, undefined, {
      onSteal: () => {
        if (!state.waiting) return 0;
        state.waiting--;
        state.stolen++;
        queueMicrotask(() => town.sync(data(), 0));
        return LOG;
      },
    });
    town.sync(data(), 0);
    const now = run(town, T0, 400);
    expect(state.stolen).toBe(2);
    const view = town.view(now);
    const carried = view.walkers.filter((w) => w.load === LOG).length;
    expect(totalOf(view.items, LOG) + carried).toBe(2);
  });

  it('without a raid nobody goes there', () => {
    const g = reachOf(hall, 1019, 500);
    let asked = 0;
    const data: TownData = { zones: new Uint8Array(ZONE_CELLS), jobs: { transport: 3 }, founded: OLD, items: null, staff: null, others: [robbed], raid: null };
    const town = new Town(hall, true, code, () => {}, undefined, { onSteal: () => (asked++, LOG) });
    town.sync(data, 0);
    run(town, T0, 120);
    expect(asked).toBe(0);
    expect(town.resourceAt(g).reachable).toBe(false);
  });
});
