import { describe, expect, it } from 'vitest';
import { ALL_CELLS, CORE_LAND, onLand } from '../src/cells';
import { asleepZones, awakeZones, covered, decodeSeats, landWith, OFFICE_GRACE, Offices, standing, wholeZones } from '../src/districts';
import { REACH_CELLS } from '../src/gather';
import { LOG, noItems, setThings, totalOf } from '../src/items';
import type { CaughtUp } from '../src/offline';
import { Town, type TownData } from '../src/people';
import { cellIndex } from '../src/routes';
import { districtPrice, planSites } from '../src/sites';
import { NO_STORES, type StoreData } from '../src/stores';
import { type Hall, layLands, seatCells } from '../src/territory';
import { applyWork, applyZones, decodeZones, encodeZones, layoutOf, RESIDENTIAL, workAnchor, ZONE_CELLS, type ZoneGrid } from '../src/zones';

// Offices of the border: a city's land grows round one while somebody runs it, with the page open and with it closed.

const T0 = 1_800_000_000;
const at = (dc: number, dr: number) => cellIndex(dc, dr);
const hallAt = (col: number, when: number, seats: [number, number][] = []): Hall => ({ key: `h${col}`, uid: `u${col}`, home: `u${col}`, col, row: 500, at: when, seats: new Map(seats) }) as unknown as Hall;
const sizeOf = (land: Uint8Array | null | undefined) => (land ?? CORE_LAND).reduce((n, v) => n + v, 0);

/** Zones with an office of the border at `cells` (north-west corners), standing. */
function offices(...cells: [number, number][]): ZoneGrid {
  let zones: ZoneGrid = new Uint8Array(ZONE_CELLS);
  for (const [dc, dr] of cells) {
    zones = applyWork(zones, { col: 1000, row: 500, land: new Uint8Array(ALL_CELLS).fill(1) } as never, 1000 + dc, 500 + dr, 2, 2, 2, () => 1, 'district')!;
    zones[at(dc, dr)] = workAnchor('district', true, 2);
  }
  return zones;
}

describe('the land of an office of the border', () => {
  const EAST = at(14, 0);
  it('is the disc of 8 cells round it, added to the land round the hall', () => {
    const a = hallAt(1000, 1, [[EAST, 10]]);
    layLands([a]);
    for (const i of seatCells(EAST)) expect(onLand(a.land, i)).toBe(true);
    expect(onLand(a.land, at(23, 0))).toBe(true);
    expect(onLand(a.land, at(24, 0))).toBe(false);
    expect(onLand(a.land, at(20, 12))).toBe(false);
    // Round, as the hall's: its corners are left out.
    expect(onLand(a.land, at(19, 7))).toBe(true);
    expect(onLand(a.land, at(22, 8))).toBe(false);
    expect(seatCells(EAST).length).toBe(256);
    a.seats = new Map();
    layLands([a]);
    expect(a.land).toBeNull();
  });

  it('goes on from the land of another, and only while that one works', () => {
    const far = at(21, 0);
    const a = hallAt(1000, 1, [[EAST, 10], [far, 5]]);
    layLands([a]);
    expect(onLand(a.land, at(30, 0))).toBe(true);
    a.seats = new Map([[far, 5]]);
    layLands([a]);
    expect(a.land).toBeNull();
  });

  it('never takes what another city has', () => {
    const a = hallAt(1000, 1, [[EAST, 10]]);
    const b = hallAt(1034, 5);
    layLands([a, b]);
    const alone = hallAt(1034, 5);
    layLands([alone]);
    expect(sizeOf(b.land)).toBe(sizeOf(alone.land));
    expect(onLand(a.land, at(23, 0))).toBe(onLand(b.land, at(-11, 0)) ? false : true);
    // A city founded later gets only what is left.
    const late = hallAt(1034, 5000);
    layLands([a, late]);
    expect(onLand(a.land, at(23, 0))).toBe(true);
    expect(onLand(late.land, at(-11, 0))).toBe(false);
  });
});

describe('what stands on lost land', () => {
  const zones = offices([14, 0]);
  const grown = landWith([hallAt(1000, 1)], new Map([[at(14, 0), 10]]));
  const home = applyZones(zones, { col: 1000, row: 500, land: grown } as never, { col0: 1019, row0: 500, col1: 1020, row1: 501 }, RESIDENTIAL, false, () => 1)!;

  it('sleeps, is kept, and wakes with the land', () => {
    expect(home[at(19, 0)]).toBe(RESIDENTIAL);
    expect(awakeZones(home, grown)).toBe(home);
    const on = awakeZones(home, null);
    expect(on[at(19, 0)]).toBe(0);
    expect(on[at(14, 0)]).toBe(home[at(14, 0)]);
    expect(awakeZones(home, null)).toBe(on);
    expect(asleepZones(home, null)![at(19, 0)]).toBe(RESIDENTIAL);
    // Whatever is stored of the rest meanwhile leaves it be.
    expect(wholeZones(on.slice(), home, null)).toEqual(home);
    expect(decodeZones(encodeZones(home))).toEqual(home);
  });

  it('is gone once something else is built over it', () => {
    const edge = offices([16, 0]);
    const on = new Uint8Array(ZONE_CELLS);
    on[at(16, 0)] = RESIDENTIAL;
    const after = covered(on, edge);
    expect(after[at(16, 0)]).toBe(RESIDENTIAL);
    expect(after[at(17, 1)]).toBe(0);
  });
});

describe('who runs an office', () => {
  it('has to have come in first, and may be away a game hour', () => {
    const o = new Offices();
    const built = new Set([7]);
    expect(o.look(0, built, () => true, () => false)).toBe(false);
    expect(o.look(10, built, () => true, () => true)).toBe(true);
    expect(o.active.get(7)).toBe(10);
    // Gone home to sleep: still theirs.
    expect(o.look(5000, built, () => true, () => false)).toBe(false);
    expect(o.look(6000, built, () => false, () => false)).toBe(false);
    expect(o.left(7, 6100)).toBe(OFFICE_GRACE - 100);
    expect(o.look(6000 + OFFICE_GRACE - 1, built, () => false, () => false)).toBe(false);
    expect(o.look(6000 + OFFICE_GRACE, built, () => false, () => false)).toBe(true);
    expect(o.active.size).toBe(0);
  });

  it('gives nothing once it is pulled down', () => {
    const o = new Offices([[7, 1]]);
    expect(o.look(5, new Set(), () => false, () => false)).toBe(true);
    expect(o.active.size).toBe(0);
  });

  it('is read as the server keeps it, and only of those that stand', () => {
    const anchor = at(14, 0);
    const seats = decodeSeats({ [`a${anchor}`]: 5, a99999: 6, b3: 7, a4: 'x' });
    expect([...seats]).toEqual([[anchor, 5]]);
    expect([...standing(seats, offices([14, 0]))]).toEqual([[anchor, 5]]);
    expect(standing(seats, null).size).toBe(0);
    expect(decodeSeats(null).size).toBe(0);
  });
});

it('costs more the more of them there are', () => {
  expect([0, 1, 2, 20].map(districtPrice)).toEqual([1, 2, 3, 9]);
  const planned = offices([14, 0], [-14, 0]);
  planned[at(-14, 0)] = workAnchor('district', false, 2);
  expect(planSites(planned, layoutOf(planned), 0, () => false, () => 0, 1).filter((s) => s.kind === 'district').map((s) => s.each)).toEqual([2]);
});

// ---- The people ----

const hall = { key: '27_13', col: 1000, row: 500 };
const OFFICE = at(13, 0);

function country(staff: number, seats: [number, number][] = []) {
  const claim = { ...hall, uid: 'u', home: 'u', at: 1 } as unknown as Hall;
  const zones = offices([13, 0]);
  const grown = Array.from({ length: 6 }, (_, k) => T0 - 30 * 3600 + k);
  const fed = grown.map(() => T0 + 30 * 3600);
  const items = noItems();
  // Things lying past the disc, on land the office gives.
  setThings(items, at(19, 0), LOG, 3);
  const border = { claims: [claim], asleep: null };
  let data: TownData = {
    zones,
    jobs: { work: 2, transport: 2 },
    founded: (T0 - 90_000) * 1000,
    clock: T0 * 1000,
    folk: { first: 0, born: grown, fed },
    meals: { first: 0, fed } as TownData['meals'],
    staff: new Map([[OFFICE, staff]]),
    items,
    mixed: true,
    woods: true,
    felled: new Uint8Array(REACH_CELLS),
    plans: { plans: new Map(), made: null },
    stores: { ...NO_STORES } as StoreData,
    border,
    seats: new Map(seats.map(([a, since]) => [a, since * 1000])),
    land: seats.length ? landWith([claim], new Map(seats)) : null,
  };
  const town = new Town(hall, true, () => 1, () => {}, undefined, {
    onItems: (next) => void (data = { ...data, items: next.slice() }),
    onSeats: (active, when) => {
      const next = new Map([...active].map((a) => [a, when * 1000]));
      data = { ...data, seats: next, land: landWith([claim], next) };
    },
  });
  town.sync(data, 0);
  town.advance(T0 * 1000);
  const run = (seconds: number, from = 0) => {
    for (let t = 1; t <= seconds; t++) {
      town.sync(data, 0);
      town.advance((T0 + from + t) * 1000);
    }
  };
  return { town, run, now: () => data, set: (more: Partial<TownData>) => void (data = { ...data, ...more }) };
}
const shut = (c: ReturnType<typeof country>, seconds: number) => (c.run(1), c.town as unknown as { catchUp(seconds: number, from: number): CaughtUp }).catchUp(seconds, T0);

describe('the border grows', () => {
  it('while somebody runs the office, watched or not', () => {
    const open = country(1);
    open.run(240);
    expect(open.town.officeAt(OFFICE)).toMatchObject({ active: true, headed: true });
    expect(sizeOf(open.now().land)).toBeGreaterThan(sizeOf(null));
    const after = shut(country(1), 240);
    expect(after.border!.seats).toEqual([OFFICE]);
    expect(sizeOf(after.border!.land)).toBe(sizeOf(open.now().land));
  });

  it('not for an office nobody runs, which says so', () => {
    const open = country(0);
    open.run(240);
    expect(open.now().land).toBeNull();
    expect(open.town.posts().find((p) => p.anchor === OFFICE)).toMatchObject({ headless: true });
    expect(shut(country(0), 240).border?.seats ?? []).toEqual([]);
  });

  it('and is lost a game hour after they leave, watched or not', () => {
    const open = country(0, [[OFFICE, T0 - 1000]]);
    open.run(OFFICE_GRACE - 30);
    expect(open.town.officeAt(OFFICE)).toMatchObject({ active: true, headed: false });
    open.run(60, OFFICE_GRACE - 30);
    expect(open.now().land).toBeNull();
    const after = shut(country(0, [[OFFICE, T0 - 1000]]), OFFICE_GRACE + 60);
    expect(after.border).toMatchObject({ seats: [], land: null });
  });

  it('and takes only one person to run, whatever the slots say', () => {
    const open = country(5);
    open.run(120);
    expect(open.town.workersAt(OFFICE)).toBe(1);
  });

  it('with nothing lost of what lies there', () => {
    const c = country(1);
    c.run(600);
    expect(totalOf(c.town.itemsNow(), LOG)).toBe(3);
    expect(totalOf(shut(country(0, [[OFFICE, T0 - 1000]]), 2 * OFFICE_GRACE).items, LOG)).toBe(3);
  });
});

it('leaves a city whose server keeps no offices as it was', () => {
  const c = country(1);
  c.set({ border: undefined, seats: undefined });
  c.run(200);
  expect(c.now().land).toBeNull();
  expect(layoutOf(c.now().zones).buildings[0].kind).toBe('district');
});
