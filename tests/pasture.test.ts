import { describe, expect, it } from 'vitest';
import { BUTCHER, BUTT, COW, decodeHerds, decodeParts, decodePlans, encodeHerds, encodePart, GOAT, HERD_REACH, herdsIn, LURE, MUSKOX, newPen, partSlot, type Pen, penKey, type PenPlan, SHEEP, restAt, roomOn, shownFeed, wander } from '../src/animals';
import { feedFrom, founders, HEALTH, healthAt, strike } from '../src/folk';
import { FLOUR, GRAIN, type Items, LOG, MEAT, noItems, SEED, setThings, STRAW, totalOf, WHEAT, WORKSHOP_RECIPES } from '../src/items';
import { catchUp } from '../src/offline';
import { decodeFloors, decodeOvens, encodeOvens, fitted, floorFits, ovenProblem, readOvens } from '../src/ovens';
import { clearPasture, feedersOf, graze, markFeeders, markPasture, type PastureGround, pasturesOf } from '../src/pasture';
import { Town, type TownData } from '../src/people';
import { cellIndex } from '../src/routes';
import { planSites } from '../src/sites';
import { NO_STORES, type StoreData } from '../src/stores';
import { applyWork, decodeZones, encodeZones, FEEDER, FEEDER_PLAN, FIELD_TO_SOW, layoutOf, PASTURE, PASTURE_PLAN, workAnchor, type ZoneGrid, zoneIndex } from '../src/zones';

// A farm's pasture inside its walls, outside them and both, feeders, and
// threshers with their grain and straw.

const T0 = 1_800_000_000_000;
const FLAT = () => 1;
const HALL = { key: '27_13', col: 900, row: 520 };
const ANCHOR = zoneIndex(HALL, HALL.col + 3, HALL.row + 3);
const at = (dc: number, dr: number) => cellIndex(dc, dr);
const rect = (c0: number, r0: number, c1 = c0, r1 = r0) => ({ col0: HALL.col + c0, row0: HALL.row + r0, col1: HALL.col + c1, row1: HALL.row + r1 });

/** A farm w × h at (3, 3), its door to the south, with `cells` of other kinds. */
function farm(cells: [number, number, number][] = [], w = 3, h = 2): ZoneGrid {
  const zones = applyWork(null, HALL, HALL.col + 3, HALL.row + 3, w, h, 2, FLAT, 'farm')!;
  zones[ANCHOR] = workAnchor('farm', true, 2);
  for (const [dc, dr, kind] of cells) zones[at(dc, dr)] = kind;
  return zones;
}
const farmIn = (zones: ZoneGrid) => layoutOf(zones).buildings.find((b) => b.anchor === ANCHOR)!;
const pasture = (zones: ZoneGrid, text?: string) => pasturesOf(zones, layoutOf(zones), farmIn(zones), null, new Map(text ? [[ANCHOR, text]] : []))[0];
const ground = (zones: ZoneGrid, text?: string, doomed: number[] = []): PastureGround => ({ zones, hall: HALL, farm: farmIn(zones), ties: null, kept: new Map(text ? [[ANCHOR, text]] : []), doomed: (i) => doomed.includes(i) });

function lying(...what: [number, number, number, number][]): Items {
  const items = noItems();
  for (const [kind, n, dc, dr] of what) setThings(items, at(dc, dr), kind, n);
  return items;
}

function run(o: { zones: ZoneGrid; text?: string; plan?: PenPlan; pen?: Pen; items?: Items; jobs?: TownData['jobs']; staff?: number; parts?: Map<number, number>; more?: [number, PenPlan, Pen][] }) {
  const state = { items: o.items ?? noItems(), zones: o.zones, ovens: new Map(o.text ? [[ANCHOR, o.text]] : []), now: T0 };
  const data = (): TownData => ({
    zones: state.zones,
    jobs: o.jobs ?? { work: o.staff ?? 1 },
    founded: T0 - 3_600_000,
    staff: new Map([[ANCHOR, o.staff ?? 1]]),
    items: state.items,
    mixed: true,
    stores: { ...NO_STORES, ovens: state.ovens } as StoreData,
    herds: { parts: o.parts, plans: new Map([...(o.plan ? [[ANCHOR, o.plan] as const] : []), ...(o.more ?? []).map(([key, plan]) => [key, plan] as const)]), state: { pens: new Map([...(o.pen ? [[ANCHOR, o.pen] as const] : []), ...(o.more ?? []).map(([key, , pen]) => [key, pen] as const)]), caught: [], orders: [], wounds: [] } },
  });
  const built = (changes: { index: number; to: number }[]) => {
    state.zones = state.zones.slice();
    for (const c of changes) state.zones[c.index] = c.to;
    town.sync(data(), state.now);
  };
  const town: Town = new Town(HALL, true, FLAT, built, undefined, {
    onItems: (next) => void (state.items = next.slice()),
    onOven: (anchor: number, k: number) => {
      const next = fitted(state.ovens.get(anchor), farmIn(state.zones).cells.length, k);
      state.ovens = new Map(next ? [[anchor, next]] : []);
      town.sync(data(), state.now);
    },
  });
  town.sync(data(), 0);
  const go = (seconds: number, until: () => boolean = () => false, step = 100) => {
    for (let k = 0; k < (seconds * 1000) / step; k++) {
      town.advance((state.now += step));
      if (until()) return true;
    }
    return false;
  };
  return { town, state, go };
}

describe('where a pasture is', () => {
  it('outside only: has a gate in its fence, and nothing leads into the farm', () => {
    const p = pasture(farm([[6, 3, PASTURE], [7, 3, PASTURE], [7, 4, FEEDER]]));
    expect(p.cells).toHaveLength(3);
    expect(p.gate).not.toBeNull();
    expect(p.cells.every((c) => c.k < 0)).toBe(true);
    expect(feedersOf(p)).toBe(1);
  });

  it('inside only: is gone to by the farm’s own door', () => {
    const p = pasture(farm(), 'pee0000');
    expect(p.cells.map((c) => c.k)).toEqual([0, 1]);
    expect(p.gate).toBeNull();
  });

  it('both: is one where they meet, and in two parts where they do not', () => {
    // The farm's east cell of the first row, and the ground beyond its east wall.
    const one = pasture(farm([[6, 3, PASTURE], [7, 3, PASTURE]]), 'p00e000')!;
    expect(one.cells).toHaveLength(3);
    expect(one.apart).toHaveLength(0);
    expect(one.gate).not.toBeNull();
    const two = pasture(farm([[6, 3, PASTURE], [7, 3, PASTURE]]), 'pe00000')!;
    expect(two.cells).toHaveLength(2);
    expect(two.apart.map((c) => c.k)).toEqual([0]);
  });

  it('is kept among the zones and in the farm’s own text', () => {
    const zones = farm([[6, 3, PASTURE_PLAN], [7, 3, PASTURE], [6, 4, FEEDER_PLAN], [7, 4, FEEDER]]);
    expect(decodeZones(encodeZones(zones))).toEqual(zones);
    const text = 'p1defgh';
    expect(readOvens(text)).toBe(text);
    expect(encodeOvens(decodeOvens(text, 6), 6, decodeFloors(text, 6))).toBe(text);
    // Builders done with each: fenced, taken down, a feeder up, and one down to plain pasture.
    expect(fitted('pd', 1, 0)).toBe('pe');
    expect(fitted('pf', 1, 0)).toBeNull();
    expect(fitted('pg', 1, 0)).toBe('ph');
    expect(fitted('pi', 1, 0)).toBe('pe');
  });
});

describe('marking a pasture', () => {
  it('in one drag goes over the farm’s cells and the land beyond its wall', () => {
    const edit = markPasture(ground(farm()), rect(5, 3, 8, 3), FLAT, new Set());
    expect(edit.floors).toEqual([{ k: 2, feeder: false, state: 'plan' }]);
    expect([6, 7, 8].map((dc) => edit.zones[at(dc, 3)])).toEqual([PASTURE_PLAN, PASTURE_PLAN, PASTURE_PLAN]);
    expect(edit.n).toBe(4);
  });

  it('keeps off doorways', () => {
    expect(markPasture(ground(farm()), rect(4, 5), FLAT, new Set([at(4, 5)])).n).toBe(0);
  });

  it('leaves room for a thresher and whoever works at it', () => {
    const zones = farm();
    // One on the first cell, worked from the second.
    const text = 'p600000';
    expect(floorFits(farmIn(zones), decodeOvens(text, 6), 1)).toBe(false);
    expect(markPasture(ground(zones, text), rect(3, 3, 5, 3), FLAT, new Set()).floors).toEqual([{ k: 2, feeder: false, state: 'plan' }]);
    expect(ovenProblem(farmIn(zones), [], 1, 1, decodeFloors('p00e000', 6))).toBe('front');
  });

  it('is cleared from its edge, planned cells at once and built ones by builders', () => {
    const zones = farm([[6, 3, PASTURE], [7, 3, PASTURE], [8, 3, PASTURE_PLAN]]);
    expect(clearPasture(ground(zones), rect(7, 3)).problem).toBe('split');
    const plan = clearPasture(ground(zones), rect(8, 3));
    expect(plan.zones[at(8, 3)]).toBe(0);
    expect(plan.doom).toEqual([]);
    expect(clearPasture(ground(zones), rect(7, 3, 8, 3)).doom).toEqual([at(7, 3)]);
    // Drawn over again it stays.
    expect(markPasture(ground(zones, undefined, [at(7, 3)]), rect(7, 3), FLAT, new Set()).keep).toEqual([at(7, 3)]);
  });

  it('takes feeders on ground that is fenced, and leaves a cell for the animals', () => {
    const zones = farm([[6, 3, PASTURE], [7, 3, PASTURE], [8, 3, PASTURE_PLAN]]);
    const edit = markFeeders(ground(zones), rect(6, 3, 8, 3), false);
    expect([6, 7, 8].map((dc) => edit.zones[at(dc, 3)])).toEqual([FEEDER_PLAN, PASTURE, PASTURE_PLAN]);
    expect(edit.problem).toBe('room');
    expect(clearPasture(ground(edit.zones), rect(6, 3)).problem).toBe('feeder');
    expect(markFeeders(ground(edit.zones), rect(6, 3), true).zones[at(6, 3)]).toBe(PASTURE);
    const inside = markFeeders(ground(farm(), 'peee000'), rect(3, 3), false);
    expect(inside.floors[0]).toEqual({ k: 0, feeder: true, state: 'plan' });
  });
});

describe('what grazes there', () => {
  it('stays on its cells, moves smoothly, and comes to the feeder', () => {
    const p = pasture(farm([[6, 3, PASTURE], [7, 3, PASTURE], [7, 4, FEEDER]]), 'p00e000')!;
    const on = new Set(p.cells.map((c) => c.i));
    for (let k = 0; k < 6; k++) {
      let last: { x: number; y: number } | null = null;
      let ate = 0;
      for (let t = 0; t < 400; t += 0.25) {
        const a = graze(p, k, t, 0);
        expect(on.has(at(Math.floor(a.x), Math.floor(a.y)))).toBe(true);
        if (last) expect(Math.hypot(a.x - last.x, a.y - last.y)).toBeLessThan(0.3);
        if (Math.hypot(a.x - 7.5, a.y - 4.5) < 0.75) ate++;
        last = a;
      }
      expect(ate).toBeGreaterThan(20);
    }
  });

  it('lies still at night', () => {
    const p = pasture(farm([[6, 3, PASTURE], [7, 3, PASTURE]]))!;
    expect(graze(p, 1, 100, 1)).toEqual(graze(p, 1, 160, 1));
  });
});

describe('wild herds', () => {
  const herd = herdsIn(600, 300, 1000, 500, FLAT).find((h) => h.size >= 3)!;
  const spread = (t: number, rest: number) => {
    const all = Array.from({ length: herd.size }, (_, k) => wander(herd.sx, herd.sy, k, t, HERD_REACH, rest, herd.size));
    return Math.max(...all.flatMap((a) => all.map((b) => Math.hypot(a.x - b.x, a.y - b.y))));
  };

  it('go about together, and lie close at night', () => {
    let far = 0;
    for (let t = 0; t < 2000; t += 10) {
      expect(spread(t, 0)).toBeLessThan(4);
      const a = wander(herd.sx, herd.sy, 0, t, HERD_REACH, 0);
      far = Math.max(far, Math.hypot(a.x, a.y));
    }
    expect(far).toBeGreaterThan(1);
    expect([restAt(12), restAt(2)]).toEqual([0, 1]);
    const [a, b] = [100, 300].map((t) => wander(herd.sx, herd.sy, 0, t, HERD_REACH, 1));
    expect(a.x).toBeCloseTo(b.x, 6);
    expect(a.y).toBeCloseTo(b.y, 6);
    expect(spread(100, 1)).toBeLessThanOrEqual(spread(100, 0) + 1.2);
  });

  it('do not lie in a ring at night', () => {
    // In a ring all are as far from its middle, and each looks along it.
    const herds = herdsIn(600, 300, 1000, 500, FLAT).filter((h) => h.size >= 4);
    const rings = herds.filter((h) => {
      const all = Array.from({ length: h.size }, (_, k) => wander(h.sx, h.sy, k, 100, HERD_REACH, 1, h.size));
      const [mx, my] = [all.reduce((s, a) => s + a.x, 0) / h.size, all.reduce((s, a) => s + a.y, 0) / h.size];
      const off = all.map((a) => Math.hypot(a.x - mx, a.y - my));
      const along = all.every((a) => Math.abs(Math.cos(a.turn - Math.atan2(a.y - my, a.x - mx))) < 0.3);
      return along || Math.max(...off) - Math.min(...off) < 0.02;
    });
    expect(herds.length).toBeGreaterThan(50);
    expect(rings.length / herds.length).toBeLessThan(0.05);
  });

  it('a muskox wounds but never kills', () => {
    const now = T0 / 1000;
    const folk = feedFrom(founders(now), { first: 0, fed: [0, 1, 2, 3].map(() => now + 20 * 3600) }, 0);
    const health = () => healthAt(folk.fed![0], folk.wounds?.get(folk.first), now);
    expect(health()).toBe(HEALTH);
    strike(folk, folk.first, now, BUTT, false);
    expect(Math.round(health())).toBe(HEALTH - BUTT);
    for (let k = 0; k < 9; k++) strike(folk, folk.first, now, BUTT, false);
    expect(health()).toBeGreaterThanOrEqual(19.9);
  });

  const chase = (species: number) => {
    let hall = HALL;
    for (let k = 0; k < 60; k++) {
      const h = herdsIn(900 + 40 * k, 500, 939 + 40 * k, 560, () => (species === GOAT ? 2 : species === MUSKOX ? 3 : 1)).find((q) => q.species === species);
      if (h) {
        hall = { key: '27_13', col: h.col - 9, row: h.row };
        break;
      }
    }
    return hall;
  };
  it('run from whoever comes for them, and are caught all the same', () => {
    for (const species of [COW, GOAT, MUSKOX]) {
      const hall = chase(species);
      const land = species === GOAT ? 2 : species === MUSKOX ? 3 : 1;
      const zones = farm([[6, 3, PASTURE], [7, 3, PASTURE], [7, 4, FEEDER]]);
      let now = T0;
      const town = new Town(hall, true, () => land, () => {}, undefined, { onItems: () => {}, onHerds: () => {} });
      town.sync({ zones, jobs: { work: 2 }, founded: T0 - 3_600_000, staff: new Map([[ANCHOR, 2]]), items: noItems(), mixed: true, stores: { ...NO_STORES } as StoreData, herds: { plans: new Map([[ANCHOR, { species, keep: 2 }]]), state: { pens: new Map(), caught: [], orders: [], wounds: [] } } } as TownData, 0);
      let ran = 0;
      let last: { x: number; y: number } | null = null;
      let got = false;
      for (let k = 0; k < 18_000 && !got; k++) {
        town.advance((now += 100));
        const prey = town.view(now).walkers.find((w) => w.prey)?.prey;
        if (prey && last) ran += Math.hypot(prey.x - last.x, prey.y - last.y);
        last = prey ? { x: prey.x, y: prey.y } : null;
        got = town.penAt(ANCHOR)?.adults === 2;
      }
      expect(got, `species ${species}`).toBe(true);
      expect(ran, `species ${species}`).toBeGreaterThan(0.5);
    }
  });
});

describe('building it', () => {
  it('takes a log a cell and one a feeder, inside as outside', () => {
    const zones = farm([[6, 3, PASTURE_PLAN], [7, 3, FEEDER_PLAN]]);
    const sites = planSites(zones, layoutOf(zones), 0, () => false, () => 0, 1, [], null, null, null, null, new Map([[ANCHOR, 'p00d00g']]));
    expect(sites.filter((s) => s.kind === 'pasture')).toHaveLength(2);
    expect(sites.filter((s) => s.kind === 'oven')).toHaveLength(2);
  });

  it('is done by builders out of logs', () => {
    const t = run({ zones: farm([[6, 3, PASTURE_PLAN], [7, 3, PASTURE_PLAN]]), text: 'p00d000', items: lying([LOG, 3, 2, 6]), jobs: { build: 2 }, staff: 0 });
    expect(t.go(900, () => t.state.zones[at(6, 3)] === PASTURE && t.state.zones[at(7, 3)] === PASTURE && t.state.ovens.get(ANCHOR) === 'p00e000')).toBe(true);
    expect(totalOf(t.state.items, LOG)).toBe(0);
  });
});

describe('feeders', () => {
  const zones = () => farm([[6, 3, PASTURE], [7, 3, PASTURE], [7, 4, FEEDER]]);
  const cows = (): Pen => ({ ...newPen(COW), adults: 2 });

  it('are filled by the farm’s workers, straw as well as sheaves', () => {
    const t = run({ zones: zones(), plan: { species: COW, keep: 2 }, pen: cows(), items: lying([STRAW, 4, 1, 5], [WHEAT, 1, 1, 6]) });
    expect(t.go(900, () => t.town.penAt(ANCHOR)!.feed > 1)).toBe(true);
    expect(shownFeed(t.town.penAt(ANCHOR)!).straw).toBeGreaterThan(0);
    expect(roomOn(3, 1)).toBe(6);
  });

  it('without one there is nothing to eat from', () => {
    const t = run({ zones: farm([[6, 3, PASTURE], [7, 3, PASTURE]]), plan: { species: COW, keep: 2 }, pen: cows(), items: lying([STRAW, 4, 1, 5]) });
    t.go(300);
    expect(t.town.penAt(ANCHOR)!.feed).toBe(0);
    expect(totalOf(t.state.items, STRAW)).toBe(4);
  });

  it('are gone to inside the farm too', () => {
    const t = run({ zones: farm(), text: 'pheh000', plan: { species: COW, keep: 2 }, pen: cows(), items: lying([STRAW, 4, 1, 5]) });
    expect(t.go(900, () => t.town.penAt(ANCHOR)!.feed > 1)).toBe(true);
  });
});

describe('a thresher', () => {
  it('turns a sheaf into a sack of grain and a bundle of straw', () => {
    const t = run({ zones: farm(), text: 'p700000', items: lying([WHEAT, 3, 1, 5]) });
    expect(t.go(1500, () => totalOf(t.state.items, GRAIN) === 3 && totalOf(t.state.items, STRAW) === 3)).toBe(true);
    expect(totalOf(t.state.items, WHEAT)).toBe(0);
  });

  it('is not there: nobody threshes', () => {
    const t = run({ zones: farm(), items: lying([WHEAT, 3, 1, 5]) });
    t.go(300);
    expect(totalOf(t.state.items, WHEAT)).toBe(3);
  });

  it('its grain is ground and sown as well', () => {
    expect(WORKSHOP_RECIPES.mill).toEqual([[GRAIN, FLOUR], [WHEAT, FLOUR]]);
    const t = run({ zones: farm([[2, 7, FIELD_TO_SOW]]), items: lying([GRAIN, 9, 1, 5]) });
    expect(t.go(1500, () => totalOf(t.state.items, GRAIN) < 9)).toBe(true);
    expect(totalOf(t.state.items, SEED)).toBe(0);
  });
});

describe('while nobody watches', () => {
  const away = (zones: ZoneGrid, text: string | undefined, plan: PenPlan | null, pen: Pen | null, items: Items, hours: number, staff = 1, more: { parts?: Map<number, number>; pens?: [number, PenPlan, Pen, boolean][] } = {}) =>
    catchUp(
      {
        zones,
        felled: null,
        items,
        staff: new Map([[ANCHOR, staff]]),
        jobs: { work: staff },
        people: 4,
        seed: 1,
        grown: new Uint8Array(zones.length),
        flat: () => true,
        door: at(0, 2),
        mixed: true,
        start: T0 / 1000,
        stores: { ids: new Uint8Array(zones.length), quotas: new Map(), ovens: new Map(text ? [[ANCHOR, text]] : []) },
        herds: { parts: more.parts, pens: [...(plan ? [[ANCHOR, plan, pen ?? newPen(plan.species), false] as [number, PenPlan, Pen, boolean]] : []), ...(more.pens ?? [])], caught: [], wild: [], land: 0 },
      },
      hours * 3600,
    );

  it('sheaves are threshed', () => {
    const after = away(farm(), 'p700000', null, null, lying([WHEAT, 5, 1, 5]), 3);
    expect(totalOf(after.items, WHEAT)).toBe(0);
    expect(totalOf(after.items, GRAIN)).toBe(5);
    expect(totalOf(after.items, STRAW)).toBe(5);
  });

  it('straw is fed, and nothing without a feeder', () => {
    const plan = { species: COW, keep: 2 };
    const cows = () => ({ ...newPen(COW), adults: 2 });
    const fed = away(farm([[6, 3, PASTURE], [7, 3, FEEDER]]), undefined, plan, cows(), lying([STRAW, 9, 1, 5]), 2);
    expect(totalOf(fed.items, STRAW)).toBeLessThan(9);
    const bare = away(farm([[6, 3, PASTURE], [7, 3, PASTURE]]), undefined, plan, cows(), lying([STRAW, 9, 1, 5]), 2);
    expect(totalOf(bare.items, STRAW)).toBe(9);
  });

  it('the animals of each of a farm’s pastures are fed', () => {
    const [plan, sheep] = [{ species: COW, keep: 2 }, { species: SHEEP, keep: 2 }];
    const after = away(TWO(), undefined, plan, { ...newPen(COW), adults: 2 }, lying([STRAW, 27, 1, 5]), 2, 1, { parts: PARTS, pens: [[SECOND, sheep, { ...newPen(SHEEP), adults: 2 }, false]] });
    expect(after.herds!.pens.get(ANCHOR)!.feed).toBeGreaterThan(0);
    expect(after.herds!.pens.get(SECOND)!.feed).toBeGreaterThan(0);
    expect(after.herds!.pens.get(SECOND)!.species).toBe(SHEEP);
  });
});

/** A farm with a pasture east of it and another north of it, which is its second. */
const SECOND = penKey(ANCHOR, 1);
const TWO = () => farm([[7, 3, PASTURE], [8, 3, PASTURE], [8, 4, FEEDER], [3, 1, PASTURE], [4, 1, PASTURE], [5, 1, FEEDER]]);
const PARTS = new Map([[at(3, 1), 1], [at(4, 1), 1], [at(5, 1), 1]]);

describe('several pastures of a farm', () => {
  const marks = (zones: ZoneGrid, parts: Map<number, number> = new Map(), text?: string): PastureGround => ({ ...ground(zones, text), parts });
  const cows = (): Pen => ({ ...newPen(COW), adults: 2 });
  const sheep = (): Pen => ({ ...newPen(SHEEP), adults: 2 });
  const both = { zones: TWO(), parts: PARTS, plan: { species: COW, keep: 2 }, pen: cows() };

  it('ground marked apart from what there is is another one, and beside it more of the same', () => {
    const one = farm([[7, 3, PASTURE], [8, 3, PASTURE]]);
    const other = markPasture(marks(one), rect(3, 1, 5, 1), FLAT, new Set());
    expect(other.fresh).toBe(1);
    expect([...other.parts]).toEqual([3, 4, 5].map((dc) => [at(dc, 1), 1]));
    const more = markPasture(marks(TWO(), PARTS), rect(4, 0), FLAT, new Set());
    expect(more.fresh).toBeNull();
    expect([...more.parts]).toEqual([[at(4, 0), 1]]);
    // Of the first: nothing to say of it, but where it was of another once.
    expect(markPasture(marks(TWO(), PARTS), rect(9, 3), FLAT, new Set()).parts.size).toBe(0);
    expect([...markPasture(marks(one, new Map([[at(9, 3), 1]])), rect(9, 3), FLAT, new Set()).parts]).toEqual([[at(9, 3), null]]);
    // Touching both, it is of the one the drag began by.
    expect(new Set(markPasture(marks(TWO(), PARTS), rect(6, 1, 9, 2), FLAT, new Set()).parts.values())).toEqual(new Set([1]));
  });

  it('is inside the farm too, each of its own', () => {
    const edit = markPasture(marks(farm([[7, 3, PASTURE]])), rect(3, 3), FLAT, new Set());
    expect(edit.fresh).toBe(1);
    expect(edit.floors).toEqual([{ k: 0, feeder: false, state: 'plan' }]);
    expect([...edit.parts]).toEqual([[at(3, 3), 1]]);
  });

  it('there are up to eight, each cleared and given feeders by itself', () => {
    const spots = Array.from({ length: 8 }, (_, n): [number, number, number] => [-8 + 2 * n, -6, PASTURE]);
    const parts = new Map(spots.map(([dc, dr], n) => [at(dc, dr), n]));
    const ties = new Map(spots.map(([dc, dr]) => [at(dc, dr), ANCHOR]));
    expect(markPasture({ ...marks(farm(spots), parts), ties }, rect(-8, -9), FLAT, new Set()).problem).toBe('many');
    expect(clearPasture(marks(TWO(), PARTS), rect(3, 1)).doom).toEqual([at(3, 1)]);
    expect(clearPasture(marks(TWO(), PARTS), rect(4, 1)).problem).toBe('split');
    expect(markFeeders(marks(TWO(), PARTS), rect(3, 1, 4, 1), false).problem).toBe('room');
  });

  it('each has its gate, its key and its cells', () => {
    const zones = TWO();
    const list = pasturesOf(zones, layoutOf(zones), farmIn(zones), null, null, PARTS);
    expect(list.map((p) => [p.key, p.cells.length, !!p.gate])).toEqual([[ANCHOR, 3, true], [SECOND, 3, true]]);
  });

  it('is kept in the database as its rules have it', () => {
    const raw: Record<string, string> = { [`a${ANCHOR}`]: '1-2', [`a${SECOND}`]: '7-4' };
    for (const [cell, n] of PARTS) raw[`a${partSlot(cell)}`] = encodePart(n)!;
    raw[`a${partSlot(1087)}`] = encodePart(7)!;
    // As in database.rules.json, herds/.../s.
    for (const [key, text] of Object.entries(raw)) expect([key, text].join()).toMatch(/^a[0-9]{1,4},[1-8]-[0-9]{1,2}$/);
    expect([...decodePlans(raw)]).toEqual([[ANCHOR, { species: COW, keep: 2 }], [SECOND, { species: SHEEP, keep: 4 }]]);
    expect(decodeParts(raw)).toEqual(new Map([...PARTS, [1087, 7]]));
    const herds = { pens: new Map([[ANCHOR, cows()], [SECOND, sheep()]]), caught: [], orders: [{ kind: LURE, sx: 9599, sy: 4799, k: 13, pen: penKey(1088, 7), at: T0 }, { kind: BUTCHER, pen: SECOND, x: 4.5, y: 1.5, at: T0 }], wounds: [{ pen: SECOND, x: 4.5, y: 1.5, hurt: 35.5, at: T0 }] };
    expect(decodeHerds(encodeHerds(herds as never, T0))).toEqual(herds);
  });

  it('every one is fed by the farm’s workers', () => {
    const t = run({ ...both, more: [[SECOND, { species: SHEEP, keep: 2 }, sheep()]], items: lying([STRAW, 9, 1, 5]) });
    expect(t.go(1500, () => t.town.penAt(ANCHOR)!.feed > 0.5 && t.town.penAt(SECOND)!.feed > 0.5)).toBe(true);
    expect([t.town.penAt(ANCHOR)!.species, t.town.penAt(SECOND)!.species]).toEqual([COW, SHEEP]);
  });

  it('more than are kept are slaughtered on each, and the meat is carried out', () => {
    const t = run({ ...both, more: [[SECOND, { species: SHEEP, keep: 2 }, { ...sheep(), adults: 3, feed: 20 }]], pen: { ...cows(), feed: 20 } });
    expect(t.go(2500, () => totalOf(t.state.items, MEAT) === 4)).toBe(true);
    expect([t.town.penAt(ANCHOR)!.adults, t.town.penAt(SECOND)!.adults]).toEqual([2, 2]);
  });
});
