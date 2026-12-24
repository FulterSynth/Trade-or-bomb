import { afterEach, describe, expect, it } from 'vitest';
import { REACH_CELLS, UNBUILD } from '../src/gather';
import { ANY_STONE, BREAD, FLOUR, GRAIN, type Items, noItems, SANDSTONE, setThings, STONE, totalOf, WHEAT } from '../src/items';
import { catchUp } from '../src/offline';
import { bakerSpot, decodeOvens, encodeOvens, entryCells, frontCell, type Oven, ovenProblem, ovensIn, ovensStand, readOvens, roomForOven, sideFor, wayInside } from '../src/ovens';
import { setCrowd, Town, type TownData } from '../src/people';
import { GRID_COLS } from '../src/config';
import { DAY, HOUR } from '../src/daytime';
import { cellIndex } from '../src/routes';
import { planSites } from '../src/sites';
import { decodeStores, NO_STORES, type StoreData } from '../src/stores';
import { BAKE_BREAD, GRIND_GRAIN, GRIND_WHEAT } from '../src/work';
import { applyWork, layoutOf, workAnchor, type ZoneGrid, zoneIndex } from '../src/zones';

// Ovens built in bakeries, and millstones in mills: a cell each, turned any way, a baker or a miller at the working side.

const hall = { key: '27_13', col: 1000, row: 500 };
const T0 = 1_800_000_000_000;
const OLD = T0 - 3_600_000;
const FLAT = () => 1;
const ANCHOR = zoneIndex(hall, 1003, 503);

function bakery(w: number, h: number, door = 2): ZoneGrid {
  const zones = applyWork(null, hall, 1003, 503, w, h, door, FLAT, 'bakery')!;
  zones[ANCHOR] += 4;
  return zones;
}

function lying(...what: [number, number, number, number][]): Items {
  const items = noItems();
  for (const [kind, n, dc, dr] of what) setThings(items, cellIndex(dc, dr), kind, n);
  return items;
}

const built = (k: number, side: number): Oven => ({ k, side, state: 'built' });
const kept = (w: number, h: number, ...ovens: Oven[]) => new Map([[ANCHOR, encodeOvens(ovens, w * h)!]]);

/** A town whose browser runs it: what it stores comes back to it, as from the database. */
function run(zones: ZoneGrid, ovens: Map<number, string>, items: Items, jobs: TownData['jobs'], staff = 0, gather: Uint8Array | null = null) {
  const state = { zones, items, gather, stores: { ...NO_STORES, ovens } as StoreData, now: T0 };
  let version = 0;
  const data = (): TownData => ({ zones: state.zones, jobs, founded: OLD, staff: new Map([[ANCHOR, staff]]), items: state.items, mixed: true, stores: state.stores, gather: state.gather });
  const [b] = layoutOf(zones).buildings;
  const town: Town = new Town(
    hall,
    true,
    FLAT,
    (changes) => {
      state.zones = state.zones.slice();
      for (const { index, to } of changes) state.zones[index] = to;
      town.sync(data(), ++version);
    },
    undefined,
    {
      onItems: (next) => void (state.items = next.slice()),
      onOven: (anchor, k, up) => {
        const now = ovensIn(b, state.stores.ovens).flatMap((o) => (o.k !== k ? [o] : up ? [{ ...o, state: 'built' as const }] : []));
        const text = encodeOvens(now, b.cells.length);
        state.stores = { ...state.stores, ovens: text ? new Map([[anchor, text]]) : new Map() };
        town.sync(data(), ++version);
      },
    },
  );
  town.sync(data(), version);
  const go = (seconds: number, each: () => void = () => {}) => {
    for (let k = 0; k < seconds * 10; k++) {
      town.advance((state.now += 100));
      each();
    }
  };
  const set = (next: Map<number, string>) => {
    state.stores = { ...state.stores, ovens: next };
    town.sync(data(), ++version);
  };
  return { town, state, go, set, b };
}

describe('where an oven stands', () => {
  const b = (w: number, h: number, door = 2, doorPos?: number) => ({ dc: 0, dr: 0, w, h, door, doorPos });

  it('is kept a character a cell, and what was kept there before is told apart', () => {
    const ovens: Oven[] = [built(0, 2), { k: 1, side: 3, state: 'plan' }, { k: 3, side: 0, state: 'down' }];
    const text = encodeOvens(ovens, 4)!;
    expect(text).toBe('p7409');
    expect(decodeOvens(readOvens(text), 4)).toEqual(ovens);
    expect(encodeOvens([], 4)).toBeNull();
    for (const old of ['0', '00a', 'b', 'p', 'pz', 7]) expect(readOvens(old)).toBeNull();
    const stores = decodeStores({ v: { a40: '0a', a41: 'p7000' } });
    expect([...stores.ovens!]).toEqual([[41, 'p7000']]);
    expect(stores).toMatchObject({ old: true, oldMods: ['a40'] });
    expect(decodeStores({ v: { a41: 'p7000' } }).old).toBeFalsy();
  });

  it('needs a free cell before its working side, that is no other baker’s', () => {
    expect(ovenProblem(b(2, 2), [], 0, 0)).toBe('front');
    expect(ovenProblem(b(2, 2), [], 0, 2)).toBeNull();
    expect(ovenProblem(b(2, 2), [], 0, 1)).toBeNull();
    expect(ovenProblem(b(2, 2), [built(0, 2)], 0, 2)).toBe('taken');
    expect(ovenProblem(b(2, 2), [built(0, 2)], 2, 1)).toBe('baker');
    expect(ovenProblem(b(2, 2), [built(0, 2)], 1, 3)).toBe('front');
    expect(ovenProblem(b(2, 2), [built(0, 2)], 1, 2)).toBeNull();
    expect(roomForOven(b(2, 2), [built(0, 2), built(1, 2)])).toBe(false);
    expect(sideFor(b(2, 2), [], 0, 3)).toBe(1);
  });

  it('never shuts the way in from the door', () => {
    // A row of three, the door at its west end: an oven in the middle would cut its far cell off.
    expect(entryCells(b(3, 1, 3))).toEqual([0]);
    expect(ovenProblem(b(3, 1, 3), [], 1, 1)).toBe('door');
    expect(ovenProblem(b(3, 1, 3), [], 1, 3)).toBeNull();
    expect(ovenProblem(b(3, 1, 3), [], 0, 1)).toBe('door');
    expect(entryCells(b(2, 2, 2))).toEqual([2, 3]);
    // The door moved to where the oven is.
    expect(ovensStand(b(3, 1, 3), [built(2, 3)])).toBe(true);
    expect(ovensStand(b(3, 1, 1), [built(2, 3)])).toBe(false);
  });

  it('in a bakery of one cell faces the door', () => {
    expect([0, 1, 2, 3].map((side) => ovenProblem(b(1, 1, 1), [], 0, side))).toEqual(['front', null, 'front', 'front']);
  });

  it('every size has room for one, and the baker walks to it round the others', () => {
    for (const w of [1, 2, 3]) for (const h of [1, 2, 3]) for (const door of [0, 1, 2, 3]) expect(roomForOven(b(w, h, door), [])).toBe(true);
    const shop = { kind: 'bakery' as const, ...b(3, 3) };
    const ovens = [built(4, 0)];
    expect(ovenProblem(shop, [], 4, 0)).toBeNull();
    const way = wayInside(shop, ovens, [1.5, 2.8], bakerSpot(shop, ovens[0]));
    expect(way.length).toBeGreaterThan(0);
    for (const [x, y] of way) expect(Math.floor(y) * 3 + Math.floor(x)).not.toBe(4);
    expect(frontCell(shop, 4, 0)).toBe(1);
  });
});

describe('building an oven', () => {
  it('takes two stones on its cell', () => {
    const zones = bakery(2, 2);
    const plan = (text: string, doomed: ((i: number) => boolean) | null = null) => planSites(zones, layoutOf(zones), 0, () => false, () => 0, 1, [], null, null, doomed, null, new Map([[ANCHOR, text]]));
    expect(plan('p3000')).toMatchObject([{ kind: 'oven', anchor: ANCHOR, cells: [ANCHOR], need: [ANY_STONE], each: 2, shop: ANCHOR }]);
    expect(plan('p7000')).toEqual([]);
    expect(plan('p0b00')).toMatchObject([{ kind: 'unoven', anchor: ANCHOR + 1, need: [], extra: [STONE, STONE] }]);
    // Pulled down with its bakery: the stones of what was built come back.
    expect(plan('p7300', () => true)).toMatchObject([{ kind: 'unbuild', extra: [STONE, STONE] }]);
  });

  it.each([
    [2, 2, 0, 2],
    [3, 3, 4, 0],
    [1, 1, 0, 2],
  ])('in a bakery of %i × %i: builders bring stone of any kind and build it from inside', (w, h, k, side) => {
    const t = run(bakery(w, h), kept(w, h, { k, side, state: 'plan' }), lying([STONE, 1, -5, 4], [SANDSTONE, 2, -6, 4]), { build: 1 });
    let seen = 0;
    t.go(200, () => (seen = Math.max(seen, t.town.ovenWork(ANCHOR).get(k)?.brought ?? 0)));
    expect(seen).toBe(2);
    expect(ovensIn(t.b, t.state.stores.ovens)).toEqual([built(k, side)]);
    expect(totalOf(t.state.items, STONE) + totalOf(t.state.items, SANDSTONE)).toBe(1);
    // The builder is out of doors again, not shut in.
    expect(t.town.snapshot().filter((p) => p.job === 2 && p.x > t.b.dc + 0.2 && p.x < t.b.dc + w - 0.2 && p.y > t.b.dr + 0.2 && p.y < t.b.dr + h - 0.2)).toEqual([]);
  });

  it('called off with stones brought: they go back out; taken apart, it gives its stones back', () => {
    const t = run(bakery(3, 3), kept(3, 3, { k: 4, side: 0, state: 'plan' }), lying([STONE, 1, -5, 4]), { build: 1 });
    t.go(90);
    expect(t.town.ovenWork(ANCHOR).get(4)?.brought).toBe(1);
    t.set(new Map());
    t.go(2);
    expect(t.b.cells.reduce((n, i) => n + (t.state.items[i * (t.state.items.length / 1089)] ? 1 : 0), 0)).toBe(0);
    expect(t.town.stores().loose[STONE]).toBe(1);
    t.set(kept(3, 3, { k: 4, side: 0, state: 'down' }));
    t.go(120);
    expect(t.state.stores.ovens!.size).toBe(0);
    expect(t.town.stores().loose[STONE]).toBe(3);
  });

  it('goes on while nobody watches, and the bakery bakes once it is built', () => {
    const away = (stones: number) =>
      catchUp(
        {
          zones: bakery(2, 2),
          felled: null,
          items: lying([FLOUR, 4, -6, 4], ...(stones ? ([[STONE, stones, -6, 5]] as [number, number, number, number][]) : [])),
          staff: new Map([[ANCHOR, 1]]),
          jobs: { work: 1, build: 1 },
          people: 4,
          seed: 7,
          grown: new Uint8Array(REACH_CELLS),
          flat: () => true,
          door: cellIndex(0, 2),
          mixed: true,
          stores: { ids: new Uint8Array(1089), quotas: new Map(), ovens: kept(2, 2, { k: 0, side: 2, state: 'plan' }) },
        },
        2 * 3600,
      );
    const none = away(1);
    expect(none.ovens).toBeUndefined();
    expect(totalOf(none.items, BREAD)).toBe(0);
    const done = away(2);
    expect(done.ovens).toEqual([{ anchor: ANCHOR, k: 0, built: true }]);
    expect(totalOf(done.items, STONE)).toBe(0);
    expect(totalOf(done.items, BREAD)).toBe(4);
  });

  it('pulled down with its bakery while nobody watches, its stones lie there', () => {
    const zones = bakery(2, 2);
    const gather = new Uint8Array(REACH_CELLS);
    for (const i of layoutOf(zones).buildings[0].cells) gather[i] = UNBUILD;
    const after = catchUp(
      { zones, gather, felled: null, items: noItems(), staff: null, jobs: { build: 1 }, people: 4, seed: 7, grown: new Uint8Array(REACH_CELLS), flat: () => true, door: cellIndex(0, 2), mixed: true, stores: { ids: new Uint8Array(1089), quotas: new Map(), ovens: kept(2, 2, built(0, 2)) } },
      3600,
    );
    // Two of the bakery's own, two of the oven.
    expect(totalOf(after.items, STONE)).toBe(4);
  });
});

describe('baking', () => {
  afterEach(() => setCrowd(null));
  const SECONDS = 600;

  /** Bread baked in SECONDS by eight bakers, and the most that baked at once. */
  function bake(ovens: Oven[], w = 3, h = 3) {
    setCrowd(8);
    const t = run(bakery(w, h), ovens.length ? kept(w, h, ...ovens) : new Map(), lying([FLOUR, 27, 1, 7], [FLOUR, 27, 2, 7]), { work: 8 }, 8);
    let most = 0;
    t.go(SECONDS, () => (most = Math.max(most, t.town.view(t.state.now).posts[0].baking?.length ?? 0)));
    return { bread: totalOf(t.state.items, BREAD), most };
  }

  it('takes an oven, and one baker at a time bakes at each', () => {
    expect(bake([])).toEqual({ bread: 0, most: 0 });
    const one = bake([built(0, 2)]);
    expect(one.most).toBe(1);
    expect(one.bread).toBeGreaterThanOrEqual(4);
    expect(one.bread).toBeLessThanOrEqual(SECONDS / BAKE_BREAD);
    const three = bake([built(0, 2), built(1, 2), built(2, 2)]);
    expect(three.most).toBe(3);
    expect(three.bread).toBeGreaterThan(2 * one.bread);
    expect(three.bread).toBeLessThanOrEqual((3 * SECONDS) / BAKE_BREAD);
    // One only planned, or being taken apart, bakes nothing.
    expect(bake([{ k: 0, side: 2, state: 'down' }]).bread).toBe(0);
    expect(bake([built(0, 2)], 1, 1).bread).toBeGreaterThanOrEqual(4);
  });

  it('so while nobody watches', () => {
    const away = (ovens: Oven[]) =>
      totalOf(
        catchUp(
          {
            zones: bakery(3, 3),
            felled: null,
            items: lying([FLOUR, 27, 1, 7], [FLOUR, 27, 2, 7]),
            staff: new Map([[ANCHOR, 8]]),
            jobs: { work: 8 },
            people: 8,
            seed: 7,
            grown: new Uint8Array(REACH_CELLS),
            flat: () => true,
            door: cellIndex(0, 2),
            mixed: true,
            stores: { ids: new Uint8Array(1089), quotas: new Map(), ovens: ovens.length ? kept(3, 3, ...ovens) : new Map() },
          },
          SECONDS,
        ).items,
        BREAD,
      );
    expect(away([])).toBe(0);
    const one = away([built(0, 2)]);
    expect(one).toBeGreaterThanOrEqual(4);
    expect(one).toBeLessThanOrEqual(SECONDS / BAKE_BREAD);
    const two = away([built(0, 2), built(1, 2)]);
    expect(two).toBeGreaterThan(one + 2);
    expect(two).toBeLessThanOrEqual((2 * SECONDS) / BAKE_BREAD);
  });
});

describe('millstones', () => {
  afterEach(() => setCrowd(null));
  const SECONDS = 600;
  const mill = (w: number, h: number): ZoneGrid => {
    const zones = applyWork(null, hall, 1003, 503, w, h, 2, FLAT, 'mill')!;
    zones[ANCHOR] = workAnchor('mill', true, 2);
    return zones;
  };
  const wheat = () => lying([WHEAT, 27, 1, 7], [WHEAT, 27, 2, 7]);

  it('are built in a mill of two stones, and grind once they stand', () => {
    const zones = mill(2, 2);
    const sites = planSites(zones, layoutOf(zones), 0, () => false, () => 0, 1, [], null, null, null, null, new Map([[ANCHOR, 'p3000']]));
    expect(sites).toMatchObject([{ kind: 'oven', anchor: ANCHOR, need: [ANY_STONE], each: 2, shop: ANCHOR }]);
    const t = run(zones, kept(2, 2, { k: 0, side: 2, state: 'plan' }), lying([STONE, 2, -5, 4], [WHEAT, 3, 1, 7]), { build: 1, work: 1 }, 1);
    t.go(500);
    expect(ovensIn(t.b, t.state.stores.ovens)).toEqual([built(0, 2)]);
    expect(totalOf(t.state.items, STONE)).toBe(0);
    expect(totalOf(t.state.items, FLOUR)).toBeGreaterThanOrEqual(1);
  });

  it('are what a mill grinds with, one miller at a time at each, watched or not', () => {
    const live = (stones: Oven[], items = wheat()) => {
      setCrowd(8);
      const t = run(mill(3, 3), stones.length ? kept(3, 3, ...stones) : new Map(), items, { work: 8 }, 8);
      let most = 0;
      t.go(SECONDS, () => (most = Math.max(most, t.town.view(t.state.now).posts[0].baking?.length ?? 0)));
      return { flour: totalOf(t.state.items, FLOUR), most };
    };
    const away = (stones: Oven[]) =>
      totalOf(
        catchUp(
          {
            zones: mill(3, 3),
            felled: null,
            items: wheat(),
            staff: new Map([[ANCHOR, 8]]),
            jobs: { work: 8 },
            people: 8,
            seed: 7,
            grown: new Uint8Array(REACH_CELLS),
            flat: () => true,
            door: cellIndex(0, 2),
            mixed: true,
            stores: { ids: new Uint8Array(1089), quotas: new Map(), ovens: stones.length ? kept(3, 3, ...stones) : new Map() },
          },
          SECONDS,
        ).items,
        FLOUR,
      );
    expect(live([])).toEqual({ flour: 0, most: 0 });
    expect(live([{ k: 0, side: 2, state: 'down' }]).flour).toBe(0);
    expect(away([])).toBe(0);
    const one = live([built(0, 2)]);
    expect(one.most).toBe(1);
    const two = live([built(0, 2), built(1, 2)]);
    expect(two.most).toBe(2);
    for (const [a, b] of [[one.flour, two.flour], [away([built(0, 2)]), away([built(0, 2), built(1, 2)])]]) {
      expect(a).toBeGreaterThanOrEqual(6);
      expect(a).toBeLessThanOrEqual(SECONDS / GRIND_WHEAT);
      expect(b).toBeGreaterThan(a + 3);
      expect(b).toBeLessThanOrEqual((2 * SECONDS) / GRIND_WHEAT);
    }
    // Threshed grain is still ground quicker than sheaves.
    const grain = live([built(0, 2)], lying([GRAIN, 27, 1, 7], [GRAIN, 27, 2, 7])).flour;
    expect(grain).toBeGreaterThan(one.flour + 3);
    expect(grain).toBeLessThanOrEqual(SECONDS / GRIND_GRAIN);
  });
});

describe('at night', () => {
  it('nobody is left at an oven, and in the morning they bake again', () => {
    // Midnight comes 6 hours of the game after the start; eight hours of sleep, then work.
    const noon = Math.ceil(T0 / 1000 / DAY) * DAY - ((hall.col * DAY) / GRID_COLS) + 18 * HOUR;
    const zones = bakery(2, 2);
    const jobs = { work: 3, build: 1 };
    const data: TownData = {
      zones,
      jobs,
      founded: T0 - 3 * DAY * 1000,
      staff: new Map([[ANCHOR, 3]]),
      items: lying([FLOUR, 27, 1, 7], [FLOUR, 27, 2, 7], [FLOUR, 27, 3, 7], [STONE, 2, 4, 7]),
      mixed: true,
      nights: true,
      stores: { ...NO_STORES, ovens: kept(2, 2, built(0, 2), { k: 1, side: 2, state: 'plan' }) },
      gather: null,
      // Told how much to bake, they do not stop at what is enough.
      plans: { plans: new Map([[ANCHOR, { week: true, max: new Map([[BREAD, 999]]) }]]), made: null },
    };
    let items = data.items!;
    const town = new Town(hall, true, FLAT, () => {}, undefined, { onItems: (next) => void (items = next.slice()) });
    town.sync(data, 0);
    let now = noon * 1000;
    const until = (hour: number, each = () => {}) => {
      const end = (noon + (hour - 18) * HOUR) * 1000;
      for (; now < end; now += 100) {
        town.advance(now);
        each();
      }
    };
    until(23.5);
    const evening = totalOf(items, BREAD);
    expect(evening).toBeGreaterThan(5);
    let baking = 0;
    until(29, () => (baking += town.view(now).posts[0]?.baking?.length ?? 0));
    expect(baking).toBe(0);
    expect(totalOf(items, BREAD)).toBe(evening);
    until(33);
    expect(totalOf(items, BREAD)).toBeGreaterThan(evening + 3);
  });
});
