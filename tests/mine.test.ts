import { describe, expect, it } from 'vitest';
import { aboveShaft, shaftOf } from '../src/buildings';
import { DAY } from '../src/daytime';
import { copyFolk, deathOf, encodeMeals, decodeMeals, type Folk, feedFrom, founders, kill, killed, lifeOf } from '../src/folk';
import { starvedLately } from '../src/mood';
import { REACH_CELLS } from '../src/gather';
import { ANY_STONE, COAL, decodeItems, DIGS, encodeItems, IRON_ORE, type Items, noItems, SANDSTONE, setThings, STONE, totalOf } from '../src/items';
import { marketOf, ORE_KEPT, type Shop, STONES_KEPT } from '../src/market';
import { catchUp } from '../src/offline';
import { Town, type TownData } from '../src/people';
import { dayAt, noTally, type Plan } from '../src/plans';
import { cellIndex } from '../src/routes';
import { costOf, planSites, siteChanges } from '../src/sites';
import { decodeStores, NO_STORES } from '../src/stores';
import { digNext, DRAINED, FLOODED, kindsUnder, PUMP_SECONDS, SURVEY_DONE, SURVEY_PLANNED, SURVEY_SECONDS, underAt, underMine, WATER, wetShare } from '../src/underground';
import { DIG_MINE } from '../src/work';
import { applyWork, decodeZones, encodeZones, layoutOf, WAREHOUSE, ZONE_KINDS } from '../src/zones';
import { awayStores } from './fit';

// Mines: what lies under the ground, and the miners who go down for it.

const T0 = 1_800_000_000_000;
const OLD = T0 - 3_600_000;
const code = () => 1;
const planned = (hall: { col: number; row: number }, w = 2, h = 2, door = 2) => applyWork(null, hall, hall.col + 4, hall.row + 2, w, h, door, code, 'mine')!;
function built(hall: { col: number; row: number }, w = 2, h = 2) {
  const grid = planned(hall, w, h);
  const b = layoutOf(grid).buildings[0];
  grid[b.anchor] += 4;
  return { grid, b: layoutOf(grid).buildings[0] };
}
/** A country whose 2 × 2 mine has all of `kinds` under it, and nothing else. */
function over(...kinds: number[]) {
  for (let col = 1000; col < 6000; col++) {
    const hall = { key: 'h', col, row: 12000 };
    const cells = underMine(hall, { dc: 4, dr: 2, w: 2, h: 2 }, code);
    const under = kindsUnder(cells);
    if (!cells.includes(WATER) && under.length === kinds.length && kinds.every((k) => under.includes(k))) return hall;
  }
  throw new Error('no such ground');
}

function run(town: Town, from: number, seconds: number, each?: (now: number) => void): number {
  let now = from;
  for (let k = 0; k < seconds * 10; k++) {
    now += 100;
    town.advance(now);
    each?.(now);
  }
  return now;
}

describe('the ground', () => {
  it('has stone nearly everywhere, seams of coal and iron ore here and there, more under mountains', () => {
    const share = (land: number, kind: number) => {
      let n = 0;
      for (let r = 0; r < 100; r++) for (let c = 0; c < 100; c++) if (underAt(40000 + c, 12000 + r, land) === kind) n++;
      return n / 10000;
    };
    expect(share(1, STONE)).toBeGreaterThan(0.6);
    expect(share(2, SANDSTONE)).toBeGreaterThan(0.6);
    for (const ore of [COAL, IRON_ORE]) {
      expect(share(1, ore)).toBeGreaterThan(0.01);
      expect(share(4, ore)).toBeGreaterThan(share(1, ore));
    }
    expect(underAt(40000, 12000, 1)).toBe(underAt(40000, 12000, 1));
  });

  it('gives each thing under a mine as often as it has cells there, of those that may be dug', () => {
    const under = [STONE, STONE, STONE, COAL];
    const dug = [0, 0.3, 0.6, 0.99].map((turn) => digNext(under, () => true, turn));
    expect(dug).toEqual(under);
    expect(digNext(under, (k) => k === COAL, 0)).toBe(COAL);
    expect(digNext(under, () => false, 0.5)).toBe(0);
  });
});

describe('a mine', () => {
  const hall = over(STONE);

  it('is planned in any size, stored, read back and built', () => {
    for (let door = 0; door < 4; door++) {
      const back = decodeZones(encodeZones(planned(hall, 3, 2, door)))!;
      expect(layoutOf(back).buildings).toMatchObject([{ kind: 'mine', w: 3, h: 2, door, planned: true }]);
      expect(Math.max(...back)).toBeLessThan(ZONE_KINDS);
    }
    const grid = planned(hall);
    const [site] = planSites(grid, layoutOf(grid), 0, () => true, () => 0, 1);
    expect(site).toMatchObject({ kind: 'mine', w: 2, h: 2 });
    expect(site.need.length).toBe(costOf('mine', 2, 2).reduce((n, [, k]) => n + k, 0));
    for (const c of siteChanges(grid, site)) grid[c.index] = c.to;
    expect(layoutOf(grid).buildings).toMatchObject([{ kind: 'mine', planned: false }]);
  });

  it('keeps coal and iron ore as other things are kept', () => {
    const items = noItems();
    setThings(items, 5, COAL, 9);
    setThings(items, 6, IRON_ORE, 2);
    expect([...decodeItems(encodeItems(items))!]).toEqual([...items]);
    expect(encodeItems(items)).toMatch(/9t2u/);
  });

  const townOf = (at: { key: string; col: number; row: number }, more: Partial<TownData> = {}) => {
    const { grid, b } = built(at);
    let kept: Items | null = null;
    const town: Town = new Town(at, true, code, () => {}, undefined, { onItems: (next) => (kept = next.slice()) });
    town.sync({ zones: grid, jobs: { work: 2 }, founded: OLD, staff: new Map([[b.anchor, 2]]), items: kept, mixed: true, stores: NO_STORES, ...more }, 0);
    const count = (kind: number) => (town.stores().kept[kind] ?? 0) + (town.stores().loose[kind] ?? 0);
    return { town, b, count };
  };

  it('has miners who go down out of sight and come up with stone', () => {
    const { town, b, count } = townOf(hall);
    let down = false;
    const loads = new Set<number>();
    run(town, T0, 2 * (DIG_MINE + 60), (now) => {
      for (const w of town.view(now).walkers) {
        if (w.load) loads.add(w.load);
        if (w.inside > 0.3 && w.x > b.dc && w.x < b.dc + b.w && w.y > b.dr && w.y < b.dr + b.h && aboveShaft(b, w.x, w.y) === 0) down = true;
      }
    });
    expect(down).toBe(true);
    expect([...loads]).toEqual([STONE]);
    expect(count(STONE)).toBeGreaterThanOrEqual(2);
    expect(town.yardCount(b.anchor)).toBe(count(STONE));
    const [x, y] = shaftOf(b);
    expect(aboveShaft(b, x + 0.5, y)).toBe(1);
  });

  it('digs only what its plan leaves on', () => {
    const at = over(STONE, COAL);
    const { b } = built(at);
    const plan: Plan = { week: false, max: new Map([[STONE, 0]]) };
    const { town, count } = townOf(at, { plans: { plans: new Map([[b.anchor, plan]]), made: { ...noTally(), day: dayAt(at.col, T0 / 1000) } } });
    run(town, T0, 2 * (DIG_MINE + 60));
    expect(count(COAL)).toBeGreaterThanOrEqual(2);
    expect(count(STONE)).toBe(0);
  });

  it('is worked while nobody watches, giving everything under it', () => {
    const at = over(STONE, IRON_ORE);
    const { grid, b } = built(at);
    const after = catchUp(
      {
        zones: grid,
        felled: null,
        items: null,
        staff: new Map([[b.anchor, 2]]),
        stores: awayStores(),
        jobs: { work: 2 },
        people: 4,
        seed: 7,
        grown: new Uint8Array(REACH_CELLS),
        flat: () => true,
        door: cellIndex(0, 2),
        mixed: true,
        underAt: (m) => underMine(at, m, code),
      },
      3600,
    );
    const [stone, ore] = [totalOf(after.items, STONE), totalOf(after.items, IRON_ORE)];
    expect(stone).toBeGreaterThan(0);
    expect(ore).toBeGreaterThan(0);
    expect(stone + ore).toBeGreaterThanOrEqual(22);
    expect(stone + ore).toBeLessThanOrEqual(30);
    expect(after.report).toMatchObject({ stone, ironOre: ore, coal: 0 });
  });
});

describe('water under a mine', () => {
  const S0 = T0 / 1000;
  const at = (() => {
    for (let col = 1000; col < 9000; col++) {
      const hall = { key: 'h', col, row: 12000 };
      if (wetShare(underMine(hall, { dc: 4, dr: 2, w: 1, h: 1 }, code)) === 1) return hall;
    }
    throw new Error('no water');
  })();
  const { grid, b } = built(at, 1, 1);
  const people = (): Folk => feedFrom(founders(S0 - 3600), null, S0 + 7 * 86400);
  const surveyCell = cellIndex(-4, 3);

  it('kills those told of at that moment, kept through the database, and not as hunger does', () => {
    const f = people();
    const [first, second] = [0, 1].map((k) => f.first + k);
    kill(f, first, S0);
    expect(deathOf(f.born[0], lifeOf('h', first), f.fed![0], f.wounds?.get(first))).toBe(S0);
    expect(starvedLately(f, 'h', S0 + 5)).toBe(false);
    const meals = decodeMeals(encodeMeals(f))!;
    const back = feedFrom({ first: f.first, born: f.born.slice() }, meals, 0);
    expect(killed(back.fed![0], back.wounds?.get(first))).toBe(true);
    expect(killed(back.fed![1], back.wounds?.get(second))).toBe(false);
    // The database, a moment behind, does not bring them back; nor does what this browser had bring back someone it knows is dead.
    const alive = people();
    const late = feedFrom(copyFolk(f), { first: alive.first, fed: alive.fed! }, 0, f);
    expect(killed(late.fed![0], late.wounds?.get(first))).toBe(true);
    const told = feedFrom(copyFolk(alive), meals, 0, alive);
    expect(killed(told.fed![0], told.wounds?.get(first))).toBe(true);
  });

  it('is kept in the country\'s stores, with its surveys', () => {
    const s = decodeStores({ v: { a40: FLOODED, a41: DRAINED }, x: { a50: SURVEY_PLANNED, a51: SURVEY_DONE, a52: 77 } });
    expect([...s.ovens!]).toEqual([[40, FLOODED], [41, DRAINED]]);
    expect([...s.surveys!]).toEqual([[50, false], [51, true]]);
    expect(s.old).toBeFalsy();
  });

  it('floods it and drowns everyone down there; it is pumped dry then, and dug on', () => {
    const states: [string, number][] = [];
    const folk = people();
    const town: Town = new Town(at, true, code, () => {}, undefined, { onMine: (_, state, drowned) => states.push([state, drowned]) });
    town.sync({ zones: grid, jobs: { work: 1 }, founded: OLD, staff: new Map([[b.anchor, 1]]), items: null, mixed: true, stores: NO_STORES, folk, meals: { first: folk.first, fed: folk.fed!.slice() } }, 0);
    const before = 4;
    let now = run(town, T0, DIG_MINE + 60);
    expect(states).toEqual([[FLOODED, 1]]);
    expect(town.snapshot().length).toBe(before - 1);
    expect(town.posts().find((p) => p.anchor === b.anchor)).toMatchObject({ flooded: true, stalled: false });
    now = run(town, now, PUMP_SECONDS + 60);
    expect(states[1]).toEqual([DRAINED, 0]);
    expect(states).toHaveLength(2);
    run(town, now, 2 * DIG_MINE + 60);
    expect(states).toHaveLength(2);
    expect(town.snapshot().length).toBe(before - 1);
    expect(town.stores().loose.reduce((n, k) => n + (k ?? 0), 0)).toBeGreaterThan(1);
  });

  it('is found by someone who drills for it', () => {
    const done: number[] = [];
    const town: Town = new Town(at, true, code, () => {}, undefined, { onSurvey: (cell) => done.push(cell) });
    town.sync({ zones: null, jobs: {}, founded: OLD, items: null, mixed: true, stores: { ...NO_STORES, surveys: new Map([[surveyCell, false]]) } }, 0);
    const now = run(town, T0, SURVEY_SECONDS / 2);
    expect(done).toEqual([]);
    expect(town.surveyShare(surveyCell)).toBeGreaterThan(0.3);
    expect(town.snapshot().filter((p) => p.work)).toHaveLength(1);
    run(town, now, SURVEY_SECONDS / 2 + 60);
    expect(done).toEqual([surveyCell]);
  });

  it('does all that while nobody watches too', () => {
    const folk = people();
    const after = catchUp(
      {
        zones: grid,
        felled: null,
        items: null,
        staff: new Map([[b.anchor, 1]]),
        stores: { ...awayStores(), surveys: new Map([[surveyCell, false]]) },
        jobs: { work: 1 },
        people: 4,
        seed: 7,
        grown: new Uint8Array(REACH_CELLS),
        flat: () => true,
        door: cellIndex(0, 2),
        mixed: true,
        folk,
        key: 'h',
        start: S0,
        underAt: (m, dry) => underMine(at, m, code, dry),
      },
      3600,
    );
    expect(after.mines).toEqual([[b.anchor, DRAINED]]);
    expect(after.surveyed).toEqual([surveyCell]);
    expect(after.report).toMatchObject({ drowned: 1, surveyed: 1, diedHunger: 0, diedOld: 0 });
    expect(after.agents.length).toBe(3);
    expect(after.report.stone + after.report.coal + after.report.ironOre).toBeGreaterThan(3);
  });
});

describe('a mine in the woods', () => {
  it('has what it digs taken to the warehouse when no cell by it is free', () => {
    const hall = over(STONE);
    const grid = applyWork(null, hall, hall.col + 9, hall.row + 2, 1, 1, 2, code, 'mine')!;
    const anchor = layoutOf(grid).buildings[0].anchor;
    grid[anchor] += 4;
    const store = cellIndex(-4, 2);
    grid[store] = WAREHOUSE;
    const wooded = { grown: (col: number) => (col > hall.col ? 4 : 0), felled: () => {} };
    const town: Town = new Town(hall, true, code, () => {}, wooded);
    town.sync({ zones: grid, jobs: { work: 1 }, founded: OLD, staff: new Map([[anchor, 1]]), items: null, mixed: true, stores: NO_STORES }, 0);
    expect(town.yardFull(anchor)).toBe(false);
    run(town, T0, DIG_MINE + 200);
    expect(town.stores().kept[STONE] ?? 0).toBeGreaterThan(0);
  });
});

describe('the demand for what mines dig', () => {
  const mine = (makes: number[]): Shop => ({ anchor: 1, kind: 'mine', led: true, makes, allows: () => Infinity, slots: 9, chores: false });
  const ask = (shops: Shop[], have: number[] = [], sites: [number, number][] = []) =>
    marketOf({ people: 0, hungry: 0, meals: 1, rest: 0.5, work: DAY, have, sites, trade: [[COAL, 5]], feed: 0, sow: 0, shops });

  it('is what builders and trade ask for, and some to keep', () => {
    const m = ask([mine([...DIGS])], [], [[ANY_STONE, 8]]);
    const { left } = m.tasks.get(1)!;
    expect((left.get(STONE) ?? 0) + (left.get(SANDSTONE) ?? 0)).toBe(8 + STONES_KEPT);
    expect(left.get(COAL)).toBe(5 + ORE_KEPT);
    // Nothing is made of iron ore yet: none is asked for, but by trade.
    expect(left.get(IRON_ORE) ?? 0).toBe(0);
    const sold = marketOf({ people: 0, hungry: 0, meals: 1, rest: 0.5, work: DAY, have: [], sites: [], trade: [[IRON_ORE, 7]], feed: 0, sow: 0, shops: [mine([...DIGS])] });
    expect(sold.tasks.get(1)!.left.get(IRON_ORE)).toBe(7);
    const have: number[] = [];
    have[STONE] = 8 + STONES_KEPT;
    expect(ask([mine([STONE])], have, [[ANY_STONE, 8]]).tasks.get(1)!.total).toBe(0);
  });

  it('is not spoken of where there is no mine', () => {
    expect(ask([]).goods.has(ANY_STONE)).toBe(false);
  });
});
