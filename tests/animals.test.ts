import { describe, expect, it } from 'vitest';
import {
  type AnimalOrder,
  beastPace,
  CAMEL,
  BUTCHER,
  type Caught,
  COW,
  decodeHerds,
  decodePlan,
  DESERT,
  DONKEY_LOOK,
  drivenOff,
  encodeHerds,
  encodePlan,
  evolve,
  fitPen,
  GOAT,
  GRASSLAND,
  headOf,
  type Herds,
  HORSE,
  HUNT,
  herdsIn,
  landOf,
  leftOf,
  LLAMA,
  LLAMA_LOOK,
  llamaLook,
  LURE,
  MOUNTAINS,
  MUSKOX,
  copyPen,
  joinPen,
  newPen,
  penHealth,
  WEAKEST,
  HANDS,
  hurtOf,
  mendWounds,
  strikeAt,
  strikeTime,
  woundNow,
  noHerds,
  type Pen,
  type PenPlan,
  REINDEER,
  RETURNS_AFTER,
  SHEEP,
  SPECIES,
  speciesOf,
  takeWild,
  toCatch,
  toKill,
  TUNDRA,
  wander,
  YAK_LOOK,
} from '../src/animals';
import { CELL_DEG } from '../src/config';
import { type Folk, HEALTH } from '../src/folk';
import { BAKED_MEAT, BREAD, FLOUR, type Items, LOG, MEAT, noItems, setThings, totalOf, WHEAT, WORKSHOP_RECIPES } from '../src/items';
import { decodeLive, encodeLive } from '../src/live';
import { type Away, catchUp } from '../src/offline';
import { Town, type TownData } from '../src/people';
import { cellIndex } from '../src/routes';
import { NO_STORES, type StoreData } from '../src/stores';
import { applyWork, FEEDER, layoutOf, PASTURE, WAREHOUSE, workAnchor, type ZoneGrid, zoneIndex, ROAD, ROAD_PLAN } from '../src/zones';

// Animals: wild herds, pens, herders, meat, and carriers with an animal.

const T0 = 1_800_000_000_000;
const FLAT = () => 1;

/** A place where a herd of `species` lives a few cells from the hall. */
function hallNear(species: number): { key: string; col: number; row: number } {
  for (let k = 0; k < 60; k++) {
    const herd = herdsIn(900 + 40 * k, 500, 939 + 40 * k, 560, FLAT).find((h) => h.species === species);
    if (herd) return { key: '27_13', col: herd.col - 9, row: herd.row };
  }
  throw new Error('no herd');
}
const COWS = hallNear(COW);
const HORSES = hallNear(HORSE);

/**
 * A farm 2 × 2 with pasture by its east wall: cells from the hall, those in
 * `feeders` with a feeder; `inside` is what its own cells hold (see
 * ovens.ts).
 */
function penAt(hall: { col: number; row: number }, outside: [number, number][] = [[5, 3], [6, 3], [5, 4], [6, 4]], feeders: [number, number][] = [[6, 4]], inside?: string): { zones: ZoneGrid; anchor: number; ovens: Map<number, string> } {
  const anchor = zoneIndex(hall, hall.col + 3, hall.row + 3);
  const zones = applyWork(null, hall, hall.col + 3, hall.row + 3, 2, 2, 2, FLAT, 'farm')!;
  zones[anchor] = workAnchor('farm', true, 2);
  for (const [dc, dr] of outside) zones[cellIndex(dc, dr)] = PASTURE;
  for (const [dc, dr] of feeders) zones[cellIndex(dc, dr)] = FEEDER;
  return { zones, anchor, ovens: new Map(inside ? [[anchor, inside]] : []) };
}

function lying(...what: [number, number, number, number][]): Items {
  const items = noItems();
  for (const [kind, n, dc, dr] of what) setThings(items, cellIndex(dc, dr), kind, n);
  return items;
}

/** A town whose browser runs it, with a farm and its pasture. */
function run(hall: { key: string; col: number; row: number }, o: { plan?: PenPlan; pen?: Pen; items?: Items; staff?: number; jobs?: TownData['jobs']; zones?: ZoneGrid; caught?: Caught[]; made?: ReturnType<typeof penAt>; fast?: boolean }) {
  const made = o.made ?? penAt(hall);
  const zones = o.zones ?? made.zones;
  const { anchor } = made;
  const first: Herds = { pens: new Map(o.pen ? [[anchor, o.pen]] : []), caught: o.caught ?? [], orders: [], wounds: [] };
  const state = { items: o.items ?? noItems(), herds: '', now: T0 };
  const data = (): TownData => ({
    zones,
    jobs: o.jobs ?? { work: o.staff ?? 1 },
    founded: T0 - 3_600_000,
    staff: new Map([[anchor, o.staff ?? 1]]),
    items: state.items,
    mixed: true,
    stores: { ...NO_STORES, ovens: made.ovens } as StoreData,
    herds: { plans: new Map(o.plan ? [[anchor, o.plan]] : []), state: first },
  });
  const town = new Town(hall, true, FLAT, () => {}, undefined, { onItems: (next) => void (state.items = next.slice()), onHerds: (text) => void (state.herds = text) });
  town.sync(data(), 0);
  const go = (seconds: number, until: () => boolean = () => false, step = 100) => {
    for (let k = 0; k < (seconds * 1000) / step; k++) {
      town.advance((state.now += step));
      if (until()) return true;
    }
    return false;
  };
  return { town, state, go, anchor };
}

describe('the eight animals', () => {
  it('are two to a land: one for meat, one for carrying', () => {
    for (const land of [GRASSLAND, DESERT, TUNDRA, MOUNTAINS]) {
      const [meat, carry] = speciesOf(land).map((id) => SPECIES[id]);
      expect([meat.land, carry.land]).toEqual([land, land]);
      expect(meat.meat).toBeGreaterThan(0);
      expect(meat.carry).toBe(0);
      expect(carry.carry).toBeGreaterThan(1);
      expect(carry.meat).toBe(0);
    }
    expect([HORSE, CAMEL, REINDEER, LLAMA].map((id) => SPECIES[id].carry)).toEqual([4, 8, 4, 3]);
    expect([1, 2, 3, 4, 0].map(landOf)).toEqual([GRASSLAND, DESERT, TUNDRA, MOUNTAINS, -1]);
  });

  it('are as they were agreed on', () => {
    const by = (key: 'meat' | 'grow') => [COW, GOAT, MUSKOX, SHEEP].sort((a, b) => SPECIES[b][key] - SPECIES[a][key]);
    expect(by('meat')).toEqual([MUSKOX, COW, SHEEP, GOAT]);
    expect(by('grow')).toEqual([MUSKOX, COW, SHEEP, GOAT]);
    // The horse is the fastest by road; snow does not hold the reindeer back; neither rough ground nor woods the llama.
    for (const id of [CAMEL, REINDEER, LLAMA]) expect(beastPace(HORSE, GRASSLAND, true, false)).toBeGreaterThan(beastPace(id, GRASSLAND, true, false));
    expect(beastPace(REINDEER, TUNDRA, false, false)).toBeGreaterThan(beastPace(HORSE, TUNDRA, false, false));
    expect(beastPace(LLAMA, MOUNTAINS, false, true)).toBe(beastPace(LLAMA, MOUNTAINS, false, false));
    expect(beastPace(CAMEL, GRASSLAND, false, false)).toBeLessThan(1);
  });

  it('the llama has its kin elsewhere', () => {
    const at = (lat: number, lon: number) => llamaLook((lon + 180) / CELL_DEG, (90 - lat) / CELL_DEG);
    expect(at(-15, -72)).toBe(LLAMA_LOOK);
    expect(at(30, 88)).toBe(YAK_LOOK);
    expect(at(46, 9)).toBe(DONKEY_LOOK);
    expect(at(9, 38)).toBe(DONKEY_LOOK);
  });
});

describe('wild herds', () => {
  it('are the same every time, and of the land they stand on', () => {
    const byte = (col: number) => 1 + (Math.floor(col / 40) % 4);
    const herds = herdsIn(600, 300, 1000, 500, byte);
    expect(herds).toEqual(herdsIn(600, 300, 1000, 500, byte));
    expect(herds.length).toBeGreaterThan(100);
    for (const h of herds) {
      expect(SPECIES[h.species].land).toBe(landOf(byte(h.col)));
    }
    // Each kind in herds of its own size, from the smallest to the largest there may be.
    const wide = herdsIn(600, 300, 6000, 3000, byte);
    for (const { id, herd: [from, to] } of SPECIES.slice(1)) {
      const sizes = wide.filter((h) => h.species === id).map((h) => h.size);
      expect([id, Math.min(...sizes), Math.max(...sizes)]).toEqual([id, from, to]);
    }
    expect(herdsIn(600, 300, 1000, 500, () => 0)).toEqual([]);
  });

  it('lose those caught for a day, and keep off built land', () => {
    const [herd] = herdsIn(600, 300, 700, 400, FLAT);
    const caught = [{ sx: herd.sx, sy: herd.sy, at: T0 }];
    expect(leftOf(herd, caught, T0 + 1000)).toBe(herd.size - 1);
    expect(leftOf(herd, caught, T0 + RETURNS_AFTER)).toBe(herd.size);
    const hall = { col: herd.col - 9, row: herd.row };
    expect(drivenOff(herd, hall, null)).toBe(false);
    const zones = new Uint8Array(layoutOf(null).at.length);
    zones[cellIndex(9, 0)] = WAREHOUSE;
    expect(drivenOff(herd, hall, zones)).toBe(true);
    for (let t = 0; t < 100; t++) {
      const at = wander(herd.sx, herd.sy, 0, t, 1.4);
      expect(Math.hypot(at.x, at.y)).toBeLessThanOrEqual(2);
    }
  });
});

describe('the animals kept', () => {
  it('grows its young, and a fed pair has more', () => {
    const pen: Pen = { ...newPen(COW), adults: 2, feed: 100 };
    expect(evolve(pen, 3.9, 12, false).born).toBe(0);
    expect(evolve(pen, 0.2, 12, false).born).toBe(1);
    // It is grown up 8 hours later.
    evolve(pen, 8, 12, false);
    expect(pen.adults).toBe(3);
    // The same at once as bit by bit.
    const a: Pen = { ...newPen(GOAT), adults: 2, feed: 30 };
    const b: Pen = { ...newPen(GOAT), adults: 2, feed: 30 };
    evolve(a, 20, 12, false);
    for (let k = 0; k < 200; k++) evolve(b, 0.1, 12, false);
    expect(headOf(a)).toBe(headOf(b));
    expect(a.feed).toBeCloseTo(b.feed, 3);
    expect(headOf(a)).toBeLessThanOrEqual(12);
  });

  it('stands still with nothing to eat, and eats twice as much out of its own land', () => {
    const hungry: Pen = { ...newPen(COW), adults: 2 };
    evolve(hungry, 100, 12, false);
    expect(hungry).toEqual({ ...newPen(COW), adults: 2, hurt: HEALTH - WEAKEST });
    const home: Pen = { ...newPen(COW), adults: 1, feed: 10 };
    const away: Pen = { ...newPen(COW), adults: 1, feed: 10 };
    evolve(home, 2, 12, false);
    evolve(away, 2, 12, true);
    expect(10 - away.feed).toBeCloseTo(2 * (10 - home.feed));
  });

  it('weakens while hungry, as people do, and heals once fed', () => {
    const pen: Pen = { ...newPen(COW), adults: 2 };
    evolve(pen, 1.5, 12, false);
    expect(penHealth(pen)).toBeCloseTo(HEALTH / 2);
    // A whole one comes: what the others lack is shared.
    joinPen(pen);
    expect(penHealth(pen)).toBeCloseTo((2 * 50 + 100) / 3);
    pen.feed = 50;
    evolve(pen, 1, 12, false);
    expect(penHealth(pen)).toBeCloseTo(200 / 3 + 20);
    evolve(pen, 3, 12, false);
    expect(penHealth(pen)).toBe(HEALTH);
    // Food for an hour of two, then hungry for the other: the same bit by bit.
    const a: Pen = { ...newPen(COW), adults: 2, feed: 0.6 };
    const b: Pen = copyPen(a);
    evolve(a, 2, 12, false);
    for (let k = 0; k < 200; k++) evolve(b, 0.01, 12, false);
    expect(penHealth(a)).toBeCloseTo(HEALTH - 100 / 3);
    expect(penHealth(b)).toBeCloseTo(penHealth(a), 3);
    // Nobody is left to be hurt.
    const empty: Pen = { ...newPen(COW), hurt: 40 };
    evolve(empty, 1, 12, false);
    expect(empty.hurt).toBe(0);
  });

  it('keeps a pair, slaughters only those for meat, and catches until there are two', () => {
    const plan = { species: COW, keep: 2 };
    expect(toKill({ ...newPen(COW), adults: 2 }, plan)).toBe(false);
    expect(toKill({ ...newPen(COW), adults: 3 }, plan)).toBe(true);
    expect(toKill({ ...newPen(COW), adults: 3 }, { species: COW, keep: 3 })).toBe(false);
    expect(toKill({ ...newPen(HORSE), adults: 9 }, { species: HORSE, keep: 2 })).toBe(false);
    expect(toCatch({ ...newPen(COW), adults: 1 }, plan, 12)).toBe(true);
    expect(toCatch({ ...newPen(COW), adults: 1 }, plan, 12, 1)).toBe(false);
    // Another kind picked: the old ones are let go, the food stays.
    expect(fitPen({ ...newPen(COW), adults: 5, feed: 3 }, { species: HORSE, keep: 2 })).toEqual({ ...newPen(HORSE), feed: 3 });
  });

  it('is read back as it was stored, and nothing else is taken', () => {
    const herds: Herds = { pens: new Map([[40, { species: COW, adults: 3, young: [0.25, 0.5], feed: 1.5, sheaves: 1, meat: 4, breed: 0.125, hurt: 37.25 }]]), caught: [{ sx: 7, sy: 9, at: T0 }], orders: [], wounds: [] };
    const text = encodeHerds(herds, T0);
    expect(text).toMatch(/^[0-9a-z.,]*\|[0-9a-z.,]*$/);
    expect(decodeHerds(text)).toEqual(herds);
    expect(decodeHerds(encodeHerds(noHerds(), T0))).toEqual(noHerds());
    for (const bad of ['', 'x', '1.9.1.0.0.0|', '1.1|', 5, null]) expect(decodeHerds(bad)).toBeNull();
    expect(decodePlan(encodePlan({ species: LLAMA, keep: 5 }))).toEqual({ species: LLAMA, keep: 5 });
    for (const bad of ['0-2', '9-2', '1', '1-222', 3]) expect(decodePlan(bad)).toBeNull();
  });
});

describe('herders', () => {
  it('stand idle until a kind is picked', () => {
    const { town, go, state } = run(COWS, { staff: 1 });
    go(60);
    expect(town.caughtLately).toHaveLength(0);
    expect(state.herds).toBe('');
  });

  it('catch a wild pair and lead it home, then feed it', () => {
    const { town, go, anchor, state } = run(COWS, { plan: { species: COW, keep: 2 }, items: lying([WHEAT, 6, 1, 5]) });
    let led = false;
    expect(
      go(1200, () => {
        led ||= town.view(state.now).walkers.some((w) => w.lead === COW);
        return town.penAt(anchor)!.adults === 2;
      }),
    ).toBe(true);
    expect(led).toBe(true);
    expect(town.caughtLately).toHaveLength(2);
    expect(go(400, () => town.penAt(anchor)!.feed > 1)).toBe(true);
    go(5);
    expect(decodeHerds(state.herds)!.pens.get(anchor)!.adults).toBe(2);
  });

  it('slaughter the one too many and carry its meat out', () => {
    const { go, anchor, state, town } = run(COWS, { plan: { species: COW, keep: 2 }, pen: { ...newPen(COW), adults: 3, feed: 50 } });
    expect(go(1200, () => totalOf(state.items, MEAT) === SPECIES[COW].meat)).toBe(true);
    expect(town.penAt(anchor)).toMatchObject({ adults: 2, meat: 0 });
  });
});

describe('what the player wants done with one animal', () => {
  const near = (hall: typeof COWS, species: number) => herdsIn(hall.col - 12, hall.row - 12, hall.col + 12, hall.row + 12, FLAT).find((h) => h.species === species && h.col === hall.col + 9 && h.row === hall.row)!;

  it('is stored among the caught, and pages from before pass over it', () => {
    const orders: AnimalOrder[] = [
      { kind: HUNT, sx: 299, sy: 149, k: 3, at: T0 },
      { kind: LURE, sx: 7, sy: 9, k: 0, pen: 1088, at: T0 },
      { kind: LURE, sx: 9599, sy: 4799, k: 13, pen: 1088, at: T0 },
      { kind: HUNT, sx: 7, sy: 9, k: 8, at: T0 },
      { kind: BUTCHER, pen: 700, x: -7.25, y: 12.03125, at: T0 },
    ];
    const text = encodeHerds({ ...noHerds(), caught: [{ sx: 7, sy: 9, at: T0 }], orders }, T0);
    expect(text).toMatch(/^[0-9a-z.,]*\|[0-9a-z.,]*$/);
    expect(text.split('|')[1].split(',').every((row) => row.split('.').length === 3)).toBe(true);
    expect(decodeHerds(text)).toEqual({ ...noHerds(), caught: [{ sx: 7, sy: 9, at: T0 }], orders });
    expect(decodeHerds(encodeHerds(decodeHerds(text)!, T0 + 25 * 3_600_000))).toEqual(noHerds());
  });

  it('goes on being about the same animals when one of the herd is gone', () => {
    const herd = { sx: 1, sy: 2, col: 0, row: 0, species: COW, size: 4 };
    const herds: Herds = { ...noHerds(), orders: [{ kind: HUNT, sx: 1, sy: 2, k: 1, at: T0 }, { kind: HUNT, sx: 1, sy: 2, k: 3, at: T0 }, { kind: HUNT, sx: 1, sy: 2, k: 0, at: T0 }] };
    takeWild(herds, herd, 1, T0);
    // The last has the number of the one that is gone.
    expect(herds.orders.map((o) => 'k' in o && o.k)).toEqual([1, 0]);
    expect(leftOf(herd, herds.caught, T0)).toBe(3);
  });

  it('a wild one is killed and its meat brought home, a horse too, without a farm', () => {
    const herd = near(HORSES, HORSE);
    const { town, go, state } = run(HORSES, { zones: new Uint8Array(layoutOf(null).at.length), staff: 0, jobs: { work: 1 } });
    town.orderAnimal({ kind: HUNT, sx: herd.sx, sy: herd.sy, k: 0, at: T0 });
    let hunted = -1;
    const health: number[] = [];
    expect(go(900, () => {
      const prey = town.view(state.now).walkers.find((w) => w.prey)?.prey;
      hunted = prey?.k ?? hunted;
      if (prey?.health !== undefined) {
        health.push(prey.health);
        // Others see it as well.
        expect(decodeLive(town.liveText(state.now))!.people.find((p) => p.prey)!.prey!.health).toBe(Math.round(prey.health));
      }
      return totalOf(state.items, MEAT) === SPECIES[HORSE].kill;
    })).toBe(true);
    expect(hunted).toBe(0);
    // Each blow takes some of its health.
    expect([...new Set(health.map(Math.round))]).toEqual(Array.from({ length: HEALTH / HANDS.harm - 1 }, (_, n) => HEALTH - (n + 1) * HANDS.harm));
    expect(town.animalOrders).toHaveLength(0);
    expect(town.caughtLately).toHaveLength(1);
    go(120);
    expect(totalOf(state.items, MEAT)).toBe(SPECIES[HORSE].kill);
  });

  it('a wild one is lured with straw or a sheaf, does not run, and is one more than the plan keeps', () => {
    const herd = near(HORSES, HORSE);
    const { town, go, state, anchor } = run(HORSES, { plan: { species: HORSE, keep: 2 }, pen: { ...newPen(HORSE), adults: 2, feed: 20 }, items: lying([WHEAT, 1, 1, 5]) });
    town.orderAnimal({ kind: LURE, sx: herd.sx, sy: herd.sy, k: 1, pen: anchor, at: T0 });
    let ran = 0;
    let last: { x: number; y: number } | null = null;
    expect(go(900, () => {
      const prey = town.view(state.now).walkers.find((w) => w.prey)?.prey;
      if (prey && last) ran = Math.max(ran, Math.hypot(prey.x - last.x, prey.y - last.y) / 0.1);
      last = prey ? { x: prey.x, y: prey.y } : null;
      return town.penAt(anchor)!.adults === 3;
    })).toBe(true);
    expect(ran).toBeGreaterThan(0);
    expect(ran).toBeLessThan(1);
    expect(totalOf(state.items, WHEAT)).toBe(0);
    expect(town.animalOrders).toHaveLength(0);
  });

  it('waits while there is nothing to lure it with, and is called off', () => {
    const herd = near(HORSES, HORSE);
    const { town, go, anchor, state } = run(HORSES, { plan: { species: HORSE, keep: 2 }, pen: { ...newPen(HORSE), adults: 2, feed: 20 } });
    town.orderAnimal({ kind: LURE, sx: herd.sx, sy: herd.sy, k: 0, pen: anchor, at: T0 });
    go(120);
    expect(town.animalOrders).toHaveLength(1);
    town.callOff(town.animalOrders[0]);
    town.orderAnimal({ kind: HUNT, sx: herd.sx, sy: herd.sy, k: 0, at: T0 });
    expect(go(600, () => town.view(state.now).walkers.some((w) => w.prey))).toBe(true);
    town.callOff(town.animalOrders[0]);
    go(60);
    expect(town.view(state.now).walkers.some((w) => w.prey)).toBe(false);
    expect(town.caughtLately).toHaveLength(0);
  });

  it('one of a pasture is slaughtered whatever the plan is', () => {
    const { town, go, anchor, state } = run(HORSES, { plan: { species: HORSE, keep: 2 }, pen: { ...newPen(HORSE), adults: 3, feed: 50 } });
    town.orderAnimal({ kind: BUTCHER, pen: anchor, x: 5.5, y: 3.5, at: T0 });
    expect(go(1200, () => totalOf(state.items, MEAT) === SPECIES[HORSE].kill)).toBe(true);
    expect(town.penAt(anchor)).toMatchObject({ adults: 2, meat: 0 });
    expect(decodeHerds(state.herds)!.orders).toEqual([]);
  });

  it('one of a pasture falls blow by blow, and the others are whole', () => {
    const { town, go, anchor, state } = run(HORSES, { plan: { species: HORSE, keep: 2 }, pen: { ...newPen(HORSE), adults: 3, feed: 50 } });
    town.orderAnimal({ kind: BUTCHER, pen: anchor, x: 5.5, y: 3.5, at: T0 });
    const seen: number[] = [];
    expect(go(600, () => {
      const by = town.view(state.now).walkers.find((w) => w.victim?.health !== undefined);
      if (by) {
        seen.push(by.victim!.health!);
        expect(town.penAt(anchor)).toMatchObject({ adults: 3, meat: 0, hurt: 0 });
        expect(decodeLive(town.liveText(state.now))!.people.find((p) => p.victim)!.victim).toEqual({ pen: anchor, x: 5.5, y: 3.5, health: Math.round(by.victim!.health!) });
      }
      return town.penAt(anchor)!.meat > 0;
    })).toBe(true);
    expect([...new Set(seen.map(Math.round))]).toHaveLength(HEALTH / HANDS.harm - 1);
    expect(town.penAt(anchor)!.adults).toBe(2);
    expect(town.animalWounds).toEqual([]);
  });

  it('one let go halfway stays wounded, heals, and is finished sooner', () => {
    const { town, go, anchor, state } = run(HORSES, { plan: { species: HORSE, keep: 2 }, pen: { ...newPen(HORSE), adults: 3, feed: 50 } });
    const order: AnimalOrder = { kind: BUTCHER, pen: anchor, x: 5.5, y: 3.5, at: T0 };
    town.orderAnimal(order);
    expect(go(600, () => (town.animalWounds[0]?.hurt ?? 0) >= 40)).toBe(true);
    town.callOff(order);
    go(10);
    expect(town.view(state.now).walkers.some((w) => w.victim)).toBe(false);
    expect(town.penAt(anchor)).toMatchObject({ adults: 3, meat: 0 });
    const [wound] = decodeHerds(state.herds)!.wounds;
    expect(wound).toMatchObject({ pen: anchor, x: 5.5, y: 3.5 });
    expect(wound.hurt).toBeGreaterThanOrEqual(40);
    expect(wound.hurt).toBeLessThan(50);
    expect(woundNow(wound, wound.at + 3_600_000)).toBeCloseTo(wound.hurt - 20);
    town.orderAnimal(order);
    let first = 0;
    expect(go(600, () => {
      first ||= town.view(state.now).walkers.find((w) => w.victim?.health !== undefined)?.victim?.health ?? 0;
      return town.penAt(anchor)!.meat > 0;
    })).toBe(true);
    expect(first).toBeLessThan(60);
  });

  it('a wild one let go stays wounded', () => {
    const herd = near(HORSES, HORSE);
    const { town, go, state } = run(HORSES, { zones: new Uint8Array(layoutOf(null).at.length), staff: 0, jobs: { work: 1 } });
    const order: AnimalOrder = { kind: HUNT, sx: herd.sx, sy: herd.sy, k: 0, at: T0 };
    town.orderAnimal(order);
    expect(go(900, () => (town.animalWounds[0]?.hurt ?? 0) >= 30)).toBe(true);
    town.callOff(order);
    go(10);
    expect(town.caughtLately).toHaveLength(0);
    expect(decodeHerds(state.herds)!.wounds[0]).toMatchObject({ sx: herd.sx, sy: herd.sy, k: 0 });
  });

  it('wounds are stored, follow the herd, and a stronger strike kills sooner', () => {
    const herd = { sx: 1, sy: 2, col: 0, row: 0, species: COW, size: 4 };
    const herds: Herds = { ...noHerds(), pens: new Map([[700, { ...newPen(COW), adults: 3 }]]) };
    expect(strikeAt(herds, { sx: 1, sy: 2, k: 3 }, T0)).toBe(HEALTH - HANDS.harm);
    expect(strikeAt(herds, { sx: 1, sy: 2, k: 3 }, T0, { harm: 25, every: 1 })).toBe(HEALTH - HANDS.harm - 25);
    expect(strikeAt(herds, { pen: 700, x: -7.25, y: 12.03125 }, T0)).toBe(95);
    expect(decodeHerds(encodeHerds(herds, T0))!.wounds).toEqual(herds.wounds);
    takeWild(herds, herd, 1, T0);
    expect(hurtOf(herds, { sx: 1, sy: 2, k: 1 }, T0)).toBe(30);
    expect(strikeTime(HEALTH)).toBe(20);
    expect(strikeTime(HEALTH, { harm: 25, every: 1 })).toBe(4);
    mendWounds(herds, T0 + 5 * 3_600_000);
    expect(herds.wounds).toEqual([]);
  });

  it('is far only out of reach', () => {
    const herd = near(COWS, COW);
    const { town } = run(COWS, {});
    expect(town.herdTrouble(herd.sx, herd.sy)).toBeNull();
    expect(town.herdTrouble(herd.sx + 20, herd.sy)).toBe('far');
  });
});

describe('meat', () => {
  it('is baked as fish and potatoes are', () => {
    expect(WORKSHOP_RECIPES.bakery.find(([from]) => from === MEAT)?.[1] ?? WORKSHOP_RECIPES.bakery).toEqual(BAKED_MEAT);
    expect(WORKSHOP_RECIPES.bakery.map(([from]) => from)).toEqual(expect.arrayContaining([FLOUR, MEAT]));
    expect(BREAD).not.toBe(BAKED_MEAT);
  });
});

describe('carriers with animals', () => {
  /** Logs lying far from a warehouse, with or without horses in the pen. */
  const hauling = (horses: number, seconds: number) => {
    const { zones } = penAt(HORSES);
    for (let dc = 9; dc <= 11; dc++) for (let dr = -1; dr <= 1; dr++) zones[cellIndex(dc, dr)] = WAREHOUSE;
    const what: [number, number, number, number][] = [];
    for (let dr = -4; dr <= 4; dr++) for (let dc = -11; dc <= -9; dc++) what.push([LOG, 1, dc, dr]);
    const t = run(HORSES, { zones, staff: 0, jobs: { transport: 2 }, plan: { species: HORSE, keep: 2 }, pen: { ...newPen(HORSE), adults: horses, feed: horses ? 50 : 0 }, items: lying(...what) });
    let most = 0;
    let out = 0;
    t.go(seconds, () => {
      for (const w of t.town.view(t.state.now).walkers) if (w.beast) (most = Math.max(most, w.more + 1)), (out = Math.max(out, t.town.penAt(t.anchor)!.out));
      return false;
    });
    let home = 0;
    for (let dc = 9; dc <= 11; dc++) for (let dr = -1; dr <= 1; dr++) for (let k = 0; k < 27; k++) if (t.state.items[cellIndex(dc, dr) * (t.state.items.length / zones.length) + k]) home++;
    return { home, most, out, total: totalOf(t.state.items, LOG), carried: t.town.view(t.state.now).walkers.reduce((n, w) => n + (w.load ? 1 + w.more : 0), 0) };
  };

  it('take several things at a time and are done sooner, and nothing is lost', () => {
    const foot = hauling(0, 220);
    const horse = hauling(2, 220);
    expect(horse.most).toBe(4);
    expect(horse.out).toBe(2);
    expect(horse.home).toBeGreaterThan(foot.home * 2);
    expect(horse.total + horse.carried).toBe(27);
    expect(foot.most).toBe(0);
  });
});

describe('riding', () => {
  /** One builder with road to lay at the far end of the country. */
  const building = (horses: number) => {
    const { zones } = penAt(HORSES);
    for (let dr = 3; dr <= 8; dr++) zones[cellIndex(13, dr)] = ROAD_PLAN;
    const t = run(HORSES, { zones, staff: 0, jobs: { transport: 0, build: 1 }, plan: { species: HORSE, keep: 2 }, pen: { ...newPen(HORSE), adults: horses, feed: horses ? 50 : 0 } });
    const there = () => t.town.view(t.state.now).walkers.find((w) => w.x > 12);
    return { ...t, there };
  };

  it('people of other work ride to what is far, get there sooner, and bring the animal back', () => {
    const [foot, horse] = [building(0), building(1)];
    for (const t of [foot, horse]) expect(t.go(60, () => !!t.there())).toBe(true);
    expect(foot.there()!.beast ?? 0).toBe(0);
    expect(horse.there()!.beast).toBe(HORSE);
    expect(horse.state.now).toBeLessThan(foot.state.now);
    expect(horse.town.penAt(horse.anchor)!.out).toBe(1);
    // All laid: the animal is back in its pen.
    expect(horse.go(1200, () => horse.town.penAt(horse.anchor)!.out === 0)).toBe(true);
    expect(horse.town.view(horse.state.now).walkers.every((w) => !w.beast)).toBe(true);
  });

  it('nobody rides a short way', () => {
    const { zones } = penAt(HORSES);
    zones[cellIndex(3, 7)] = ROAD_PLAN;
    const t = run(HORSES, { zones, staff: 0, jobs: { transport: 0, build: 1 }, plan: { species: HORSE, keep: 2 }, pen: { ...newPen(HORSE), adults: 2, feed: 50 } });
    expect(t.go(60, () => t.town.view(t.state.now).walkers.some((w) => w.beast))).toBe(false);
  });
});

describe('what others see', () => {
  it('has the animals with carriers and herders in it', () => {
    const one = { id: 5, x: 1.5, y: -2, job: 1, load: LOG, work: false, inside: 0 };
    const frame = { t: T0, people: [{ ...one, beast: CAMEL, more: 7, lead: 0 }, { ...one, id: 6, load: 0, lead: GOAT }, { ...one, id: 7 }], homes: [], progress: [], ways: [], felling: [], mining: [], itemsText: '' };
    const back = decodeLive(encodeLive(frame as Parameters<typeof encodeLive>[0]))!;
    expect(back.people[0]).toMatchObject({ beast: CAMEL, more: 7 });
    expect(back.people[1]).toMatchObject({ lead: GOAT });
    expect(back.people[2].beast ?? 0).toBe(0);
  });
});

describe('while nobody watches', () => {
  const away = (hall: typeof COWS, plan: PenPlan, pen: Pen | null, items: Items, hours: number, jobs: TownData['jobs'], staff = 1, edit?: (z: ZoneGrid) => void, orders: AnimalOrder[] = [], more: { wild?: NonNullable<Away['herds']>['wild']; folk?: Folk } = {}) => {
    const { zones, anchor } = penAt(hall);
    edit?.(zones);
    const wild = herdsIn(hall.col - 14, hall.row - 14, hall.col + 14, hall.row + 14, FLAT)
      .filter((h) => (h.col - hall.col) ** 2 + (h.row - hall.row) ** 2 < 150 && !drivenOff(h, hall, zones))
      .map((herd) => ({ herd, g: cellIndex(herd.col - hall.col, herd.row - hall.row) }));
    return {
      anchor,
      after: catchUp(
        {
          zones,
          felled: null,
          items,
          staff: new Map([[anchor, staff]]),
          jobs,
          people: 4,
          seed: 1,
          grown: new Uint8Array(zones.length),
          flat: () => true,
          door: cellIndex(0, 2),
          mixed: true,
          start: T0 / 1000,
          herds: { pens: [[anchor, plan, pen ?? newPen(plan.species), false]], caught: [], orders, wild: more.wild ?? wild, land: GRASSLAND },
          folk: more.folk,
        },
        hours * 3600,
      ),
    };
  };

  it('herders catch, feed, breed and slaughter', () => {
    const wheat: [number, number, number, number][] = [];
    for (let dc = -8; dc <= -3; dc++) for (let dr = -4; dr <= -2; dr++) wheat.push([WHEAT, 3, dc, dr]);
    const { after, anchor } = away(COWS, { species: COW, keep: 2 }, null, lying(...wheat), 40, { work: 1 });
    expect(after.changed.herds).toBe(true);
    expect(after.herds!.pens.get(anchor)!.adults).toBeGreaterThanOrEqual(2);
    expect(totalOf(after.items, MEAT)).toBeGreaterThanOrEqual(SPECIES[COW].meat);
    expect(totalOf(after.items, WHEAT)).toBeLessThan(54);
  });

  it('what the player wants done is done', () => {
    const [herd] = herdsIn(COWS.col + 9, COWS.row, COWS.col + 9, COWS.row, FLAT);
    const { anchor } = penAt(COWS);
    const orders: AnimalOrder[] = [
      { kind: LURE, sx: herd.sx, sy: herd.sy, k: 1, pen: anchor, at: T0 },
      { kind: HUNT, sx: herd.sx, sy: herd.sy, k: 0, at: T0 },
      { kind: BUTCHER, pen: anchor, x: 5.5, y: 3.5, at: T0 },
    ];
    const { after } = away(COWS, { species: COW, keep: 9 }, { ...newPen(COW), adults: 4, feed: 3 }, lying([WHEAT, 3, -5, -3]), 0.5, { work: 1 }, 1, undefined, orders);
    expect(after.herds!.orders).toEqual([]);
    expect(after.herds!.caught.length).toBeGreaterThanOrEqual(2);
    expect(totalOf(after.items, MEAT) + after.herds!.pens.get(anchor)!.meat).toBe(2 * SPECIES[COW].kill);
  });

  it('muskoxen turn on those who hunt them, and nobody hurt goes for one', () => {
    const [cows] = herdsIn(COWS.col + 9, COWS.row, COWS.col + 9, COWS.row, FLAT);
    const herd = { ...cows, species: MUSKOX, size: 12 };
    const hunt = (whole: number) => {
      const t = T0 / 1000;
      const folk: Folk = { first: 0, born: [0, 1, 2, 3].map((k) => t - 30 * 3600 + k), fed: [0, 1, 2, 3].map(() => t + 9 * 3600), wounds: new Map(whole ? [0, 1, 2, 3].map((id) => [id, { whole: t + whole, home: false }]) : []) };
      const { after } = away(COWS, { species: COW, keep: 2 }, null, noItems(), 1, { work: 4 }, 0, undefined, [0, 1, 2, 3, 4, 5].map((k) => ({ kind: HUNT, sx: herd.sx, sy: herd.sy, k, at: T0 })), { wild: [{ herd, g: cellIndex(9, 0) }], folk });
      return after;
    };
    const well = hunt(0);
    expect(totalOf(well.items, MEAT)).toBeGreaterThan(0);
    expect(well.folk!.wounds!.size).toBeGreaterThan(0);
    expect(well.changed.meals).toBe(true);
    expect(well.report.diedHunger).toBe(0);
    // All of them hurt badly, for days to come: the herd is left alone.
    const hurt = hunt(900_000);
    expect(totalOf(hurt.items, MEAT)).toBe(0);
    expect(hurt.herds!.orders).toHaveLength(6);
  });

  it('carriers bring more home with animals', () => {
    const logs: [number, number, number, number][] = [];
    for (let dr = -4; dr <= 4; dr++) for (let dc = -11; dc <= -9; dc++) logs.push([LOG, 1, dc, dr]);
    const store = (z: ZoneGrid) => {
      for (let dc = 9; dc <= 11; dc++) for (let dr = -1; dr <= 1; dr++) z[cellIndex(dc, dr)] = WAREHOUSE;
    };
    const home = (horses: number) => {
      const { after } = away(HORSES, { species: HORSE, keep: 2 }, { ...newPen(HORSE), adults: horses, feed: horses ? 20 : 0 }, lying(...logs), 0.05, { transport: 2 }, 0, store);
      expect(totalOf(after.items, LOG)).toBe(27);
      let n = 0;
      for (const [dc, dr] of [9, 10, 11].flatMap((c) => [-1, 0, 1].map((r) => [c, r]))) for (let k = 0; k < 27; k++) if (after.items[cellIndex(dc, dr) * (after.items.length / after.zones.length) + k]) n++;
      return n;
    };
    expect(home(2)).toBeGreaterThan(home(0) * 1.5);
  });

  it('people of other work ride to what is far', () => {
    const laid = (horses: number, hours: number) => {
      const { after } = away(HORSES, { species: HORSE, keep: 2 }, { ...newPen(HORSE), adults: horses, feed: horses ? 50 : 0 }, noItems(), hours, { transport: 0, build: 1 }, 0, (z) => void (z[cellIndex(14, 0)] = ROAD_PLAN));
      return after.zones[cellIndex(14, 0)] === ROAD;
    };
    const first = (horses: number) => {
      let s = 1;
      while (s < 400 && !laid(horses, s / 3600)) s++;
      return s;
    };
    const [foot, horse] = [first(0), first(1)];
    expect(foot).toBeLessThan(400);
    expect(horse).toBeLessThan(foot);
  });
});
