import { describe, expect, it } from 'vitest';
import { noCrops } from '../src/crops';
import { reachAt, REACH_CELLS } from '../src/gather';
import { type City, type CityOrder, cityOrders } from '../src/mayor';
import { bedsFor, type Estate, type Leaders } from '../src/orders';
import { BOUND, STORE } from '../src/deeds';
import { setOutBindsInMap } from '../src/stores';
import { cellAt, cellIndex } from '../src/routes';
import { blockOf, isLot, isStreet, lotOf, LOTS, lotsIn } from '../src/streets';
import { gapTo, layoutOf, RESIDENTIAL, ROAD, WAREHOUSE, workAnchor, WORK_PART_N, WORK_PART_W, ZONE_CELLS, type FreeWork, type ZoneGrid } from '../src/zones';

// The plan the steward builds a city to: streets, blocks and lots, and what goes where.

const at = (dc: number, dr: number) => cellIndex(dc, dr);
const open = new Uint8Array(REACH_CELLS);
for (let g = 0; g < REACH_CELLS; g++) open[g] = Math.max(...reachAt(g).map(Math.abs)) > 1 ? 1 : 0;

const leaders = (rocks: ReadonlySet<number> = new Set()): Leaders => ({ led: () => true, plan: () => undefined, day: 0, tasks: new Map(), clear: (i) => (rocks.has(i) ? -1 : 0), doors: new Set(), planned: true });
const estate = (zones: ZoneGrid): Estate => ({ zones, layout: layoutOf(zones), ties: null, ovens: null, doomed: null, crops: noCrops(), people: 4, nights: true, have: [], sow: 0, fishers: () => 0, pens: () => [] });
const city = (more: Partial<City> = {}): City => ({
  fed: 2, hungry: 0, people: 4, room: 0, storeys: null, sites: [], fuel: 0, door: at(0, 2), reach: (g) => open[g] === 1, water: () => false, trees: () => 0, rocks: () => 0, saplings: () => 0, planted: 0, wild: () => 0,
  marks: null, stores: new Uint8Array(ZONE_CELLS), stored: 0, held: () => 0, binds: null, inStore: () => 0, quotas: () => false, owns: () => false, looks: null, can: { port: false, storeys: true, herds: false }, wilds: () => [], surveys: null, trade: null, under: () => 4, spared: () => false, jobless: 0, children: 0, ...more,
});
const put = (zones: ZoneGrid, kind: FreeWork, dc: number, dr: number, door = 2) => {
  for (const [k, i] of [at(dc, dr), at(dc + 1, dr), at(dc, dr + 1), at(dc + 1, dr + 1)].entries()) zones[i] = !k ? workAnchor(kind, true, door) : k < 2 ? WORK_PART_W : WORK_PART_N;
};
const cellsOf = (orders: CityOrder[], what: string) => orders.filter((o) => o.what === what).map((o) => o.edits.map((e) => e.index));

/** A city grown by its steward, everything marked standing at once. */
function grown(steps: number, start: ZoneGrid = new Uint8Array(ZONE_CELLS), rocks: ReadonlySet<number> = new Set()): ZoneGrid {
  const zones = start.slice();
  const stores = new Uint8Array(ZONE_CELLS);
  const binds = new Map<number, number>();
  const own = new Set<string>();
  for (let k = 0; k < steps; k++) {
    const room = layoutOf(zones).buildings.filter((b) => b.kind === 'home').length * 4 + zones.filter((z) => z === RESIDENTIAL).length;
    const orders = cityOrders(estate(zones), leaders(rocks), city({ people: room + 8, fed: 2, room: 0, stores, stored: k % 3 ? 0 : 1e6, rocks: (g) => (rocks.has(g) ? 1 : 0), binds, owns: (what, i) => own.has(`${what}/${i}`) }));
    for (const o of orders) {
      if (o.bind) {
        setOutBindsInMap(binds, ...o.bind);
        own.add(`${BOUND}/${o.bind[0]}`);
      }
      if (o.store) own.add(`${STORE}/${o.edits[0].index}`);
      for (const { index, to } of o.edits) {
        expect(zones[index]).toBe(0);
        zones[index] = to;
        if (o.store) stores[index] = o.store;
      }
    }
    for (const b of layoutOf(zones).buildings) if (b.planned) zones[b.anchor] += 4;
  }
  return zones;
}

describe('the plan of a city', () => {
  it('has streets crossing at the town hall and blocks of four lots between them', () => {
    expect([at(0, 9), at(-12, 0), at(3, 5), at(-8, 6)].every(isStreet)).toBe(true);
    expect([at(4, 4), at(7, 7), at(-9, 12)].some(isStreet)).toBe(false);
    expect(lotsIn(blockOf(at(5, 5))).length).toBe(4);
    for (const { cells } of LOTS) {
      expect(isLot(cells) && !cells.some(isStreet)).toBe(true);
      // A street runs along two sides at least.
      const beside = cells.flatMap((i) => [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([x, y]) => at(cellAt(i)[0] + x, cellAt(i)[1] + y))).filter((i) => i >= 0 && isStreet(i));
      expect(beside.length).toBeGreaterThanOrEqual(2);
    }
    // The same on all four sides.
    for (let i = 0; i < ZONE_CELLS; i++) expect(isStreet(i)).toBe(isStreet(at(-cellAt(i)[0], cellAt(i)[1])));
  });
});

describe('a city its steward builds', () => {
  const zones = grown(36);
  const { buildings } = layoutOf(zones);
  const block = (i: number) => blockOf(i);

  it('stands on lots, with nothing on its streets', () => {
    expect(buildings.length).toBeGreaterThan(2);
    for (const b of buildings) expect(isLot(b.cells)).toBe(true);
    for (let i = 0; i < ZONE_CELLS; i++) if (isStreet(i)) expect([0, ROAD, 4]).toContain(zones[i]);
  });

  it('keeps homes and work in blocks of their own, and a lot by the workplaces open', () => {
    const plots = [...zones.keys()].filter((i) => zones[i] === RESIDENTIAL);
    expect(plots.length).toBeGreaterThan(40);
    const work = new Set([...buildings.filter((b) => b.kind !== 'home').flatMap((b) => b.cells), ...[...zones.keys()].filter((i) => zones[i] === WAREHOUSE)].map(block));
    for (const i of plots) expect(work.has(block(i))).toBe(false);
    for (const id of work) expect(lotsIn(id).some((l) => l.cells.every((i) => zones[i] === 0))).toBe(true);
  });

  it('finishes a block of homes before it begins the next', () => {
    const begun = LOTS.filter((l) => l.cells.every((i) => zones[i] === RESIDENTIAL)).map((l) => l.block);
    const part = [...new Set(begun)].filter((id) => begun.filter((x) => x === id).length < lotsIn(id).filter((l) => l.cells.every((i) => Math.hypot(...cellAt(i)) < 16.5)).length);
    expect(part.length).toBeLessThanOrEqual(2);
  });

  it('puts a warehouse by the workplaces', () => {
    const start: ZoneGrid = new Uint8Array(ZONE_CELLS);
    put(start, 'farm', 9, -5);
    put(start, 'bakery', -5, 4);
    const orders = cityOrders(estate(start), leaders(), city({ people: 0 }));
    // In the block of the bakery and the mill, or right across the street.
    const [bakery] = estate(start).layout.buildings.filter((b) => b.kind === 'bakery');
    expect(block(cellsOf(orders, 'mill')[0][0])).toBe(block(bakery.anchor));
    expect(Math.min(...cellsOf(orders, 'store')[0].map((i) => gapTo(bakery, i)))).toBeLessThanOrEqual(2);
  });

  it('puts homes by homes', () => {
    // (Every block of homes touches another, a street between them.)
    const quarters = [...new Set([...zones.keys()].filter((i) => zones[i] === RESIDENTIAL).map(block))];
    const middle = (id: number) => cellAt(LOTS.find((l) => l.block === id)!.anchor);
    for (const id of quarters) expect(quarters.some((other) => other !== id && Math.hypot(middle(other)[0] - middle(id)[0], middle(other)[1] - middle(id)[1]) < 8)).toBe(true);
  });

  it('goes on beside what the player built off the plan, a way left round it', () => {
    const start: ZoneGrid = new Uint8Array(ZONE_CELLS);
    put(start, 'farm', 7, 7);
    put(start, 'mill', 2, 5);
    const more = grown(6, start);
    for (const i of [at(6, 7), at(9, 8), at(4, 5), at(2, 7)]) expect([0, ROAD, 4]).toContain(more[i]);
    expect(layoutOf(more).buildings.filter((b) => b.kind === 'bakery').every((b) => isLot(b.cells))).toBe(true);
  });

  it('lays its beds in whole blocks, off the streets and the farmyard', () => {
    const start: ZoneGrid = new Uint8Array(ZONE_CELLS);
    put(start, 'farm', 9, -5, 0);
    const e = estate(start);
    const [farm] = e.layout.buildings;
    const beds = bedsFor(e, leaders(), farm, [], 16);
    expect(beds.length).toBe(16);
    // One block is full before the next is begun.
    const [first, ...others] = [...new Set(beds.map(block))];
    expect(others.length).toBeLessThanOrEqual(1);
    expect([...zones.keys()].filter((i) => block(i) === first && Math.hypot(...cellAt(i)) < 16 && !beds.includes(i))).toEqual([]);
    expect(beds.some((i) => isStreet(i) || block(i) === block(farm.anchor))).toBe(false);
    // One its player put off the plan has them close round it, as before.
    const off: ZoneGrid = new Uint8Array(ZONE_CELLS);
    put(off, 'farm', 8, -6, 0);
    const o = estate(off);
    expect(bedsFor(o, leaders(), o.layout.buildings[0], [], 16)).toEqual(bedsFor(o, { ...leaders(), planned: false }, o.layout.buildings[0], [], 16));
  });

  it('lays its roads along the streets, breaking up a boulder in the way', () => {
    const start: ZoneGrid = new Uint8Array(ZONE_CELLS);
    put(start, 'farm', 9, -5);
    put(start, 'mill', 4, -5);
    put(start, 'bakery', 4, 9);
    put(start, 'sawmill', -10, 9);
    const rocks = new Set([at(3, 5), at(0, 3), at(0, 5)]);
    const road = cellsOf(cityOrders(estate(start), leaders(rocks), city({ people: 4, room: 8, fed: 1, stored: 0, stores: new Uint8Array(ZONE_CELLS).fill(1, 0, 4), rocks: (g) => (rocks.has(g) ? 1 : 0) })), 'road').flat();
    expect(road.length).toBeGreaterThan(3);
    expect(road.every(isStreet)).toBe(true);
    expect(lotOf(road[0])).toBe(-1);
  });
});
