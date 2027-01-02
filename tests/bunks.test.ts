import { CORE_SIDE } from '../src/cells';
import { afterEach, describe, expect, it } from 'vitest';
import { bedsIn, bunked } from '../src/army';
import { DAY, HOUR } from '../src/daytime';
import { REACH_CELLS } from '../src/gather';
import { LOG, noItems, setThings, STONE, totalOf, WOOD } from '../src/items';
import { catchUp } from '../src/offline';
import { bedSpot, decodeOvens, encodeOvens, fitted, type Oven, ovenProblem, readOvens, sideFor } from '../src/ovens';
import { HALL, setCrowd, Town, type TownData } from '../src/people';
import { cellIndex } from '../src/routes';
import { planSites } from '../src/sites';
import { NO_STORES, storeIds } from '../src/stores';
import { ARMY, type JobCounts } from '../src/work';
import { applyWork, layoutOf, RESIDENTIAL, type ZoneGrid } from '../src/zones';

// Bunks in barracks: the home of the soldiers.

const T0 = 1_800_000_000_000;
const OLD = T0 - 10 * DAY * 1000;
const hall = { key: '27_13', col: 1000, row: 500 };
const code = () => 1;
const barracks = (w = 2, h = 2, door = 2) => {
  const grid = applyWork(null, hall, 1004, 502, w, h, door, code, 'barracks')!;
  const b = layoutOf(grid).buildings[0];
  grid[b.anchor] += 4;
  return { grid, b: layoutOf(grid).buildings[0] };
};
const bunk = (k: number, side: number, state: Oven['state'] = 'built'): Oven => ({ k, side, state });
const kept = (anchor: number, cells: number, ...bunks: Oven[]) => new Map([[anchor, encodeOvens(bunks, cells)!]]);

function run(town: Town, from: number, seconds: number): number {
  let now = from;
  for (let k = 0; k < seconds * 10; k++) town.advance((now += 100));
  return now;
}
const data = (over: Partial<TownData> = {}): TownData => ({ zones: null, jobs: null, founded: OLD, items: null, staff: null, ...over });
const stores = (ovens: Map<number, string>) => ({ ...NO_STORES, ovens });

afterEach(() => setCrowd(null));

describe('bunks', () => {
  it('stand in barracks a bed to a cell, with a way to each', () => {
    const { b } = barracks(3, 3);
    // Both sides of the way in: they share the cells in front of them, which ovens cannot.
    const six = [0, 3, 6].flatMap((k) => [bunk(k, 1), bunk(k + 2, 3)]);
    six.forEach((o, n) => expect(ovenProblem(b, six.filter((_, m) => m !== n), o.k, o.side)).toBeNull());
    expect(ovenProblem({ ...b, kind: 'bakery' }, [bunk(0, 1)], 2, 3)).toBe('baker');
    // Nothing where people get in to others, or across the only way.
    expect(ovenProblem(b, [bunk(0, 1)], 1, 2)).toBe('baker');
    expect(ovenProblem(b, [bunk(1, 2)], 7, 1)).toBe('door');
    expect(bedsIn({ buildings: [b] } as never, kept(b.anchor, 9, ...six, bunk(1, 2, 'plan')), null)).toEqual(new Map([[b.anchor, 6]]));
    const spots = Array.from({ length: 6 }, (_, n) => bedSpot(b, six, n)!);
    expect(bedSpot(b, six, 6)).toBeNull();
    for (const [n, p] of spots.entries()) for (const q of spots.slice(n + 1)) expect(Math.hypot(p[0] - q[0], p[1] - q[1])).toBeGreaterThan(0.23);
    // One cell has room for one too.
    const { b: small } = barracks(1, 1);
    expect(sideFor(small, [], 0, 0)).toBe(2);
  });

  it('are built of logs, and give them back', () => {
    const { grid, b } = barracks();
    const plan = (o: Oven, doomed: ((i: number) => boolean) | null = null) => planSites(grid, layoutOf(grid), 0, () => false, () => 0, 1, [], null, null, doomed, null, kept(b.anchor, 4, o));
    expect(plan(bunk(0, 2, 'plan'))).toMatchObject([{ kind: 'oven', need: [WOOD], each: 2, shop: b.anchor }]);
    expect(plan(bunk(0, 2, 'down'))).toMatchObject([{ kind: 'unoven', extra: [LOG, LOG] }]);
    expect(plan(bunk(0, 2), (i) => i === b.anchor)).toMatchObject([{ kind: 'unbuild', extra: [LOG, LOG] }]);
  });

  it('are of the material picked for them, and give that back', () => {
    const { grid, b } = barracks();
    const plan = (o: Oven, doomed: ((i: number) => boolean) | null = null) => planSites(grid, layoutOf(grid), 0, () => false, () => 0, 1, [], null, null, doomed, null, kept(b.anchor, 4, o));
    const stone = (state: Oven['state']): Oven => ({ ...bunk(1, 2, state), material: 4 });
    expect(plan(stone('plan'))).toMatchObject([{ kind: 'oven', need: [STONE], each: 2 }]);
    expect(plan(stone('down'))).toMatchObject([{ kind: 'unoven', extra: [STONE, STONE] }]);
    expect(plan(stone('built'), (i) => i === b.anchor)).toMatchObject([{ kind: 'unbuild', extra: [STONE, STONE] }]);
    // Kept after the cells; bunks from before are read as they were.
    const text = encodeOvens([bunk(0, 2), stone('plan')], 4)!;
    expect(readOvens(text)).toBe('p73000400');
    expect(decodeOvens(text, 4)).toEqual([bunk(0, 2), stone('plan')]);
    expect(decodeOvens('p7300', 4)).toEqual([bunk(0, 2), bunk(1, 2, 'plan')]);
    // One of any log is of the one it was made of.
    expect(fitted('p3000', 4, 0, 2)).toBe('p70002000');
  });

  it('go up while the player watches: a builder brings two logs and builds them', () => {
    setCrowd(4);
    const { grid, b } = barracks();
    const items = noItems();
    setThings(items, cellIndex(0, 4), LOG, 2);
    const state = { items, ovens: kept(b.anchor, 4, bunk(0, 2, 'plan')) };
    const up: [number, number, boolean][] = [];
    const now = () => data({ zones: grid, jobs: { build: 1 }, staff: new Map([[b.anchor, 1]]), items: state.items, mixed: true, stores: stores(state.ovens) });
    const town: Town = new Town(hall, true, code, undefined, undefined, {
      onItems: (next) => void (state.items = next.slice()),
      onOven: (anchor, k, built) => {
        up.push([anchor, k, built]);
        state.ovens = kept(b.anchor, 4, bunk(0, 2));
        town.sync(now(), up.length);
      },
    });
    town.sync(now(), 0);
    run(town, T0, 300);
    expect(up).toEqual([[b.anchor, 0, true]]);
    expect(totalOf(state.items, LOG)).toBe(0);
    expect(town.residents(b.anchor).living).toBe(1);
  });

  it('house a soldier a bed, not those there for thieves', () => {
    const jobs: JobCounts = [5, 0, 0, 0, 0, 3];
    expect(bunked(new Map([[7, 2]]), jobs, new Map([[7, 3]]), [])).toBe(2);
    expect(bunked(new Map([[7, 6]]), jobs, new Map([[7, 3]]), [])).toBe(3);
    expect(bunked(new Map(), jobs, new Map([[7, 3]]), [])).toBe(0);
    // Two kept by a commander.
    expect(bunked(new Map([[7, 4]]), [5, 0, 0, 0, 0, 0], new Map(), [7])).toBe(2);
  });

  it('are where soldiers live, for as long as they are soldiers and the bunks stand', () => {
    setCrowd(4);
    const { grid, b } = barracks();
    const over = { zones: grid, staff: new Map([[b.anchor, 3]]), stores: stores(kept(b.anchor, 4, bunk(0, 2), bunk(1, 2))) };
    const town = new Town(hall, true, code);
    town.sync(data(over), 0);
    let now = run(town, T0, 30);
    const homes = () => town.snapshot().filter((p) => p.home !== HALL);
    expect(homes().map((p) => [p.home, p.job])).toEqual([[b.anchor, ARMY], [b.anchor, ARMY]]);
    expect(town.residents(b.anchor).living).toBe(2);
    expect([...town.housedIds].every((id) => town.bunks(id))).toBe(true);
    // Let go: no soldier, no bed.
    town.sync(data({ ...over, staff: new Map([[b.anchor, 1]]) }), 1);
    now = run(town, now, 60);
    expect(homes().length).toBe(1);
    town.sync(data({ ...over, stores: stores(kept(b.anchor, 4, bunk(0, 2, 'down'), bunk(1, 2, 'down'))) }), 2);
    run(town, now, 5);
    expect(homes().length).toBe(0);
  });

  it('are where soldiers sleep, each in a bed of their own', () => {
    setCrowd(4);
    const { grid, b } = barracks();
    const bunks = [bunk(0, 2), bunk(1, 2)];
    const town = new Town(hall, true, code);
    town.sync(data({ zones: grid, nights: true, staff: new Map([[b.anchor, 4]]), stores: stores(kept(b.anchor, 4, ...bunks)) }), 0);
    const beds = [0, 1].map((n) => bedSpot(b, bunks, n)!);
    let now = T0;
    let most = 0;
    for (let k = 0; k < 40; k++) {
      now = run(town, now, HOUR / 4);
      const taken = town.view(now).walkers.map((w) => beds.findIndex(([x, y]) => Math.hypot(w.x - x, w.y - y) < 0.06)).filter((n) => n >= 0);
      expect(new Set(taken).size).toBe(taken.length);
      if (town.watch.asleep) most = Math.max(most, taken.length);
    }
    expect(most).toBeGreaterThanOrEqual(1);
    expect(most).toBeLessThan(4);
  });

  it('leave the homes to others: fewer are planned, watched or not', () => {
    setCrowd(4);
    const { grid, b } = barracks();
    const zones: ZoneGrid = grid.slice();
    for (let k = 0; k < 6; k++) zones[20 * CORE_SIDE + 8 + k] = RESIDENTIAL;
    const town = (ovens: Map<number, string>) => {
      const t = new Town(hall, true, code);
      t.sync(data({ zones, staff: new Map([[b.anchor, 2]]), stores: stores(ovens) }), 0);
      const now = run(t, T0, 5);
      return t.view(now).homeSites.reduce((n, h) => n + h.w * h.h, 0);
    };
    expect(town(new Map())).toBe(4);
    expect(town(kept(b.anchor, 4, bunk(0, 2), bunk(1, 2)))).toBe(2);
    const away = (ovens: Map<number, string>) => {
      const items = noItems();
      setThings(items, cellIndex(0, 4), LOG, 9);
      return catchUp({ zones, items, felled: null, staff: new Map([[b.anchor, 2]]), jobs: { build: 1 }, people: 4, seed: 7, grown: new Uint8Array(REACH_CELLS), flat: () => true, door: cellIndex(0, 2), stores: { ids: storeIds(zones, null), quotas: new Map(), ovens } }, 4 * 3600);
    };
    const built = (r: ReturnType<typeof away>) => layoutOf(r.zones).buildings.reduce((n, h) => n + (h.kind === 'home' ? h.w * h.h : 0), 0);
    expect(built(away(new Map()))).toBe(4);
    expect(built(away(kept(b.anchor, 4, bunk(0, 2), bunk(1, 2))))).toBe(2);
    expect(away(kept(b.anchor, 4, bunk(0, 2, 'plan'))).ovens).toEqual([{ anchor: b.anchor, k: 0, built: true, material: 1 }]);
  });
});
