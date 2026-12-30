import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { noCrops } from '../src/crops';
import { BAKERY, BEDS, CUT, type Deed, DeedBook, deedsOf, deedTexts, encodeDeed, HOME, isDeedPlace, MILL, OVEN, PASTURES, PEOPLE_EVERY, QUARRY, ROADS, type Standing, STEWARD_DID, STONES, STORE, STOREY, TO_BUILD, TO_CARRY } from '../src/deeds';
import { feedFrom, founders, GRACE } from '../src/folk';
import { reachAt, REACH_CELLS } from '../src/gather';
import { LOG, noItems, STONE } from '../src/items';
import { catchUp } from '../src/offline';
import type { Order } from '../src/orders';
import { Town, type TownData } from '../src/people';
import { decodePlansOf, noTally } from '../src/plans';
import { cellIndex } from '../src/routes';
import { NO_STORES, type StoreData } from '../src/stores';
import { applyWork, FIELD, FIELD_TILLED, type FreeWork, HOME as HOME_ZONE, layoutOf, RESIDENTIAL, ROAD, ROAD_PLAN, workAnchor, ZONE_CELLS, type ZoneGrid } from '../src/zones';

// What the leaders of a city did, as the log's «Керівники» tells it.

const hall = { key: '27_13', col: 1000, row: 500 };
const T0 = 1_800_000_000;
const at = (dc: number, dr: number) => cellIndex(dc, dr);
const rule = (() => {
  const rules = JSON.parse(readFileSync('database.rules.json', 'utf8').replace(/^\s*\/\/.*$/gm, ''));
  const text = rules.rules.plans.$uid.$hall.s.$place['.validate'] as string;
  return { text: new RegExp(/newData\.val\(\)\.matches\(\/(.*?)\/\)/.exec(text)![1]), place: new RegExp(/\$place\.matches\(\/(.*?)\/\)/.exec(text)![1]) };
})();
/** Whether the server takes all of these. */
const kept = (texts: ReadonlyMap<number, string>) => [...texts].every(([place, text]) => rule.place.test(`a${place}`) && isDeedPlace(place) && text.length <= 200 && rule.text.test(text));

const town = (built: boolean, ...works: [FreeWork, number, number][]): ZoneGrid => {
  let zones: ZoneGrid = new Uint8Array(ZONE_CELLS);
  for (const [kind, dc, dr] of works) {
    zones = applyWork(zones, hall, hall.col + dc, hall.row + dr, 2, 2, 2, () => 1, kind)!;
    zones[at(dc, dr)] = workAnchor(kind, built, 2);
  }
  return zones;
};
const stands = (zones: ZoneGrid, more: Partial<Standing> = {}): Standing => ({ zones, layout: layoutOf(zones), ties: null, ovens: null, storeys: null, ...more });
const all = (book: DeedBook): Deed[] => deedsOf(book.kept).filter((d) => !d.ordered);
const orders = (book: DeedBook) => deedsOf(book.kept).filter((d) => d.ordered);
const nobody = () => false;

describe('the book of what leaders did', () => {
  it('keeps deeds in a form the server takes, and apart from the plans', () => {
    const deeds: Deed[] = [
      { t: T0, who: STEWARD_DID, sent: [[40, 2], [TO_CARRY, 11], [77, -3]], bosses: [40] },
      { t: T0 + 60, who: 1088, built: { what: BEDS, n: 6, at: 1088 } },
      { t: T0 + 120, who: STEWARD_DID, built: { what: HOME, n: 1, at: -1 } },
    ];
    const texts = new Map(deeds.map((d, k) => [9000 + k * 60, encodeDeed(d)]));
    expect(kept(texts)).toBe(true);
    expect(deedsOf(texts)).toEqual([...deeds].reverse());
    const stored = Object.fromEntries([...texts].map(([place, text]) => [`a${place}`, text]));
    expect(decodePlansOf({ ...stored, a40: 'd.99-1' }).size).toBe(1);
    expect(deedTexts({ ...stored, a40: 'd.99-1' })).toEqual(texts);
  });

  it('says whom the steward sent where, now and then, and goes on after it is read again', () => {
    let book = new DeedBook();
    const post = (people: [number, number][], t: number, bosses: number[] = []) => book.post({ steward: true, people: new Map(people), bosses }, t);
    post([[40, 2], [TO_CARRY, 1]], T0);
    expect(all(book)).toEqual([{ t: T0, who: STEWARD_DID, sent: [[40, 2], [TO_CARRY, 1]] }]);
    post([[40, 3]], T0 + 60);
    expect(all(book).length).toBe(1);
    book = new DeedBook(book.kept);
    post([[40, 3], [TO_BUILD, 1]], T0 + PEOPLE_EVERY, [40]);
    expect(all(book)[0]).toEqual({ t: T0 + PEOPLE_EVERY, who: STEWARD_DID, sent: [[40, 1], [TO_BUILD, 1], [TO_CARRY, -1]], bosses: [40] });
    // Nothing new, nothing written.
    book.takeChanges();
    post([[40, 3], [TO_BUILD, 1]], T0 + 9000, [40]);
    expect(book.takeChanges()).toBeNull();
    // A boss alone: what they took on is theirs.
    book.post({ steward: false, people: new Map([[40, 1]]), bosses: [] }, T0 + 9060);
    expect(all(book)[0]).toEqual({ t: T0 + 9060, who: 40, sent: [[40, 1]] });
    expect(kept(book.kept)).toBe(true);
  });

  it('keeps hundreds of people in many buildings, and the last deeds only', () => {
    const book = new DeedBook();
    for (let k = 0; k < 200; k++) book.post({ steward: true, people: new Map(Array.from({ length: 60 }, (_, j) => [j * 9, 1 + ((j + k) % 150)])), bosses: [] }, T0 + k * PEOPLE_EVERY);
    expect(kept(book.kept)).toBe(true);
    expect(all(book).length).toBe(60);
    expect(all(book)[0].t).toBe(T0 + 199 * PEOPLE_EVERY);
    // Read again, everybody is where they were.
    const again = new DeedBook(book.kept);
    again.post({ steward: true, people: new Map(Array.from({ length: 60 }, (_, j) => [j * 9, 1 + ((j + 199) % 150)])), bosses: [] }, T0 + 9e6);
    expect(again.takeChanges()).toBeNull();
  });

  it('says what was built once it stands, and who had it built', () => {
    const [mill, bakery] = [at(5, 4), at(-4, 4)];
    const empty = stands(town(true));
    let book = new DeedBook();
    book.order([{ kind: 'city', what: 'mill', edits: [{ index: mill, from: 0, to: 1 }] }, { kind: 'city', what: 'store', edits: [], store: 1 }], empty, nobody, T0);
    expect(all(book)).toEqual([{ t: T0, who: STEWARD_DID, built: { what: STORE, n: 1, at: -1 } }]);
    // Only marked so far; the page is closed and opened meanwhile.
    book.settle(stands(town(false, ['mill', 5, 4])), () => false, T0 + 60);
    book = new DeedBook(book.kept);
    book.settle(stands(town(true, ['mill', 5, 4])), () => false, T0 + 600);
    expect(all(book)[0]).toEqual({ t: T0 + 600, who: STEWARD_DID, built: { what: MILL, n: 1, at: mill } });

    // Fitted out: by the boss where there is one.
    const works: [FreeWork, number, number][] = [['mill', 5, 4], ['bakery', -4, 4]];
    const zones = town(true, ...works);
    book.order([{ kind: 'oven', anchor: mill, k: 0, side: 0 }, { kind: 'oven', anchor: bakery, k: 0, side: 0 }], stands(zones), (anchor) => anchor === mill, T0 + 700);
    expect(orders(book).slice(0, 2).map(({ who, ordered }) => [who, ordered])).toEqual(expect.arrayContaining([[mill, { what: STONES, n: 1, at: mill }], [STEWARD_DID, { what: OVEN, n: 1, at: bakery }]]));
    book.settle(stands(zones, { ovens: new Map([[mill, 'p7000'], [bakery, 'p7000']]) }), (anchor) => anchor === mill, T0 + 1200);
    expect(all(book).slice(0, 2).map(({ who, built }) => [who, built])).toEqual(expect.arrayContaining([[mill, { what: STONES, n: 1, at: mill }], [STEWARD_DID, { what: OVEN, n: 1, at: bakery }]]));
    expect(BAKERY).not.toBe(MILL);
  });

  it('counts roads and beds together, homes and storeys too, and forgets what was called off', () => {
    const book = new DeedBook();
    const zones = town(true, ['farm', 5, -9]);
    const beds = [at(5, -6), at(6, -6)];
    const road = [at(0, 5), at(0, 6), at(0, 7)];
    const plot = at(8, 8);
    book.order(
      [
        { kind: 'beds', farm: at(5, -9), cells: beds, sow: false },
        { kind: 'city', what: 'road', edits: road.map((index) => ({ index, from: 0, to: ROAD_PLAN })) },
        { kind: 'city', what: 'home', edits: [{ index: plot, from: 0, to: RESIDENTIAL }] },
        { kind: 'city', what: 'home', edits: [{ index: at(12, 8), from: 0, to: RESIDENTIAL }] },
      ],
      stands(zones),
      nobody,
      T0,
    );
    beds.forEach((i) => (zones[i] = FIELD));
    road.forEach((i) => (zones[i] = ROAD_PLAN));
    zones[plot] = RESIDENTIAL;
    book.settle(stands(zones), () => false, T0 + 10);
    expect(all(book)).toEqual([]);
    zones[beds[0]] = FIELD_TILLED;
    zones[road[0]] = ROAD;
    book.settle(stands(zones), () => false, T0 + 200);
    zones[beds[1]] = FIELD_TILLED;
    zones[road[1]] = ROAD;
    zones[road[2]] = 0;
    zones[plot] = HOME_ZONE;
    book.settle(stands(zones), () => false, T0 + 400);
    book.settle(stands(zones), () => false, T0 + 900);
    const built = all(book).map((d) => d.built);
    expect(built).toHaveLength(3);
    expect(built).toEqual(expect.arrayContaining([{ what: BEDS, n: 2, at: at(5, -9) }, { what: ROADS, n: 2, at: -1 }, { what: HOME, n: 1, at: -1 }]));
    // Nothing is waited for any more.
    expect([...book.kept.keys()].some((place) => place >= 9180 && place < 9200)).toBe(false);
    book.order([{ kind: 'city', what: 'storey', edits: [], storey: plot }], stands(zones), nobody, T0 + 1000);
    book.settle(stands(zones, { storeys: new Map([[plot, '22']]) }), () => false, T0 + 2000);
    expect(all(book)[0].built).toEqual({ what: STOREY + 2, n: 1, at: plot });
  });
});

describe('what was ordered and which zones were marked', () => {
  it('is told at once, once for each thing, and stays after it is built', () => {
    const zones = town(true, ['farm', 5, -9]);
    const farm = at(5, -9);
    const [plot, mill] = [at(8, 8), at(5, 4)];
    const edits = (cells: number[]) => cells.map((index) => ({ index, from: 0, to: 1 }));
    const some: Order[] = [
      { kind: 'city', what: 'mill', edits: edits([mill, mill + 1]) },
      { kind: 'city', what: 'home', edits: edits([plot, plot + 1]) },
      { kind: 'city', what: 'road', edits: edits([at(0, 5), at(0, 6)]) },
      { kind: 'city', what: 'pasture', edits: edits([at(9, -9), at(10, -9)]), ties: [[at(9, -9), farm]] },
      { kind: 'beds', farm, cells: [at(5, -6)], sow: false },
    ];
    const book = new DeedBook();
    book.order(some, stands(zones), nobody, T0);
    book.order(some, stands(zones), nobody, T0 + 5);
    const told = [
      { what: MILL, n: 1, at: mill },
      { what: HOME, n: 1, at: -1 },
      { what: ROADS, n: 2, at: -1 },
      { what: PASTURES, n: 2, at: farm },
      { what: BEDS, n: 1, at: farm },
    ];
    expect(orders(book).map((d) => d.ordered)).toEqual(told);
    expect(all(book)).toEqual([]);
    book.settle(stands(town(true, ['mill', 5, 4])), nobody, T0 + 600);
    expect(all(book)[0].built).toEqual({ what: MILL, n: 1, at: mill });
    expect(orders(new DeedBook(book.kept)).map((d) => d.ordered)).toEqual(told);
    expect(kept(book.kept)).toBe(true);
  });

  it('counts cells to gather on together for half an hour, and never pushes out the rest', () => {
    const book = new DeedBook();
    const empty = stands(town(true));
    book.order([{ kind: 'city', what: 'storey', edits: [], storey: 50 }], empty, nobody, T0 - 60);
    for (let k = 0; k < 600; k++) book.order([{ kind: 'city', what: 'gather', edits: [], marks: [[k, LOG], [k + 1, LOG], [k + 2, STONE]] }], empty, nobody, T0 + k * 600);
    const told = orders(book);
    expect(told.length).toBe(41);
    expect(told.slice(0, 2).map((d) => d.ordered)).toEqual(expect.arrayContaining([{ what: CUT, n: 6, at: -1 }, { what: QUARRY, n: 3, at: -1 }]));
    expect(told.at(-1)!.ordered).toEqual({ what: STOREY + 2, n: 1, at: 50 });
    expect(kept(book.kept)).toBe(true);
  });
});

describe('a city with a steward', () => {
  it('has it all written down while nobody watches', () => {
    const grown = new Uint8Array(REACH_CELLS);
    const rocks = new Uint8Array(REACH_CELLS);
    const wild = new Uint8Array(REACH_CELLS);
    for (let g = 0; g < REACH_CELLS; g++) {
      const [x, y] = reachAt(g);
      if (Math.max(Math.abs(x), Math.abs(y)) <= 2) continue;
      if (x < -7) grown[g] = 1 + (Math.abs(x * 3 + y) % 4);
      else if ((x * 7 + y * 13) % 17 === 0) rocks[g] = 2;
      else if ((x * 5 + y * 3) % 7 === 0) wild[g] = 3;
    }
    const folk = founders(T0);
    feedFrom(folk, null, T0 + GRACE);
    const { deeds, zones } = catchUp(
      {
        zones: new Uint8Array(ZONE_CELLS), felled: null, items: noItems(), staff: null, jobs: { steward: 1 }, people: 4, seed: 1, flat: (i) => i < ZONE_CELLS, door: at(0, 2), mixed: true, start: T0, folk, key: hall.key, ruins: true,
        stores: { ids: new Uint8Array(ZONE_CELLS), quotas: new Map(), fields: new Map(), storeys: new Map(), ovens: new Map() }, plans: { col: hall.col, plans: [], made: noTally(), deeds: [] }, grown, rocks, mined: null, wild, potato: new Uint8Array(REACH_CELLS),
        reach: new Uint8Array(REACH_CELLS).fill(1), night: { col: hall.col, from: T0 + 7200 }, gather: null, looks: null, orders: true, city: { can: { port: true, storeys: true, herds: false }, water: new Uint8Array(ZONE_CELLS) }, crops: noCrops(),
      },
      30 * 3600,
    );
    expect(kept(deeds!.kept)).toBe(true);
    const all = deedsOf(deeds!.kept);
    const built = new Set(all.flatMap((d) => (d.built ? [d.built.what] : [])));
    for (const what of [MILL, BAKERY, HOME, STONES, OVEN, BEDS, STORE]) expect(built).toContain(what);
    const ordered = new Set(all.flatMap((d) => (d.ordered ? [d.ordered.what] : [])));
    for (const what of [MILL, BAKERY, HOME, STONES, OVEN, BEDS, CUT]) expect(ordered).toContain(what);
    // As many homes as there are.
    expect(all.reduce((n, d) => n + (d.built?.what === HOME ? d.built.n : 0), 0)).toBe(layoutOf(zones).buildings.filter((b) => b.kind === 'home' && !b.planned).length);
    expect(all.filter((d) => d.sent).length).toBeGreaterThan(5);
    for (const d of all) expect(d.t).toBeGreaterThanOrEqual(T0 - 60);
  }, 60_000);

  it('has it written down while watched, with everybody the steward sends, whatever the player shared out before', () => {
    const texts = new Map<number, string | null>();
    const folk = founders(T0 - 4000);
    feedFrom(folk, null, T0 - 4000);
    folk.fed = folk.fed!.map(() => T0 + 3600);
    const bakery = at(-4, 4);
    const data: TownData = {
      zones: town(true, ['bakery', -4, 4]), jobs: { steward: 1, transport: 3 }, founded: (T0 - 4000) * 1000, folk, meals: { first: folk.first, fed: folk.fed! } as TownData['meals'], staff: new Map([[bakery, 3]]), items: noItems(), mixed: true,
      stores: { ...NO_STORES } as StoreData, plans: { plans: new Map(), made: null }, orders: true, city: { port: true, storeys: true, herds: false },
    };
    const t = new Town(hall, true, () => 1, () => {}, undefined, { onDeeds: (changes) => changes.forEach((text, place) => texts.set(place, text)), onOrder: () => {} });
    t.sync(data, 0);
    for (let k = 0; k < 100; k++) t.advance(T0 * 1000 + k * 200);
    // Nothing to bake and nothing to carry: of the player's three carriers and three bakers one is kept, to carry what is made next.
    expect(t.bossed[1]).toBe(1);
    expect(t.posts().find((p) => p.anchor === bakery)?.want).toBe(0);
    expect(deedsOf(texts as Map<number, string>).some((d) => d.built?.what === STORE)).toBe(true);
  });
});
