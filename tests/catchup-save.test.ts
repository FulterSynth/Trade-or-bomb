import { describe, expect, it, vi } from 'vitest';

const written = vi.hoisted((): string[] => []);
vi.mock('../src/firebase', () => ({ db: {}, auth: {} }));
vi.mock('firebase/database', async (load) => ({ ...(await load<object>()), ref: (_: unknown, path = '') => path, update: (_: unknown, changes: object) => (written.push(...Object.keys(changes)), Promise.resolve()), set: (path: string) => (written.push(path), Promise.resolve()), serverTimestamp: () => 0 }));

import { Game } from '../src/game';
import { noItems } from '../src/items';
import { applyWork, WAREHOUSE, zoneIndex, type ZoneGrid } from '../src/zones';
import type { CaughtUp } from '../src/offline';
import type { Order } from '../src/orders';

describe('storing what was done while nobody watched', () => {
  it('stores buildings before what is fitted out in them, so a new mill keeps its millstones', async () => {
    const done: string[] = [];
    const later = (what: string, ms = 0) => () => new Promise<void>((ok) => setTimeout(() => (done.push(what), ok()), ms));
    const off = { value: false };
    const on = { value: true };
    const game = Object.create(Game.prototype, {
      user: { value: { uid: 'me' } },
      runs: { value: () => true },
      ...Object.fromEntries(['forestReady', 'stoneReady', 'groveReady', 'herdsReady', 'plansReady', 'folkReady', 'mealsReady', 'itemsReady', 'cropsReady', 'waysReady', 'gatherReady', 'storeysReady', 'ovensReady', 'minesReady', 'clockReady'].map((key) => [key, off])),
      zonesReady: on,
      epochs: { value: new Map() },
      itemsEpochOf: { value: () => 0 },
      saveZoneEdits: { value: later('zones', 20) },
      placeOrders: { value: later('ordered') },
      ovenBuilt: { value: later('built') },
      tieBeds: { value: later('beds') },
      placeAfter: { value: later('city') },
    }) as Game;
    const orders: Order[] = [{ kind: 'oven', anchor: 506, k: 0, side: 1 }];
    game.saveCatchUp({ uid: 'me', key: 'k' } as never, { changed: { zones: true }, items: noItems(), orders, ovens: [{ anchor: 506, k: 0, built: true, material: 0 }] } as unknown as CaughtUp);
    await vi.waitFor(() => expect(done).toContain('city'));
    expect(done).toEqual(['zones', 'ordered', 'built', 'beds', 'city']);
  });

  it('keeps the steward\'s ties and commander in another player\'s city this page lives on', async () => {
    written.length = 0;
    const hall = { uid: 'them', home: 'them', key: 'k', col: 100, row: 100 };
    const at = (dc: number, dr: number) => zoneIndex(hall, 100 + dc, 100 + dr);
    let zones = applyWork(null, hall, 104, 100, 2, 2, 2, () => 1, 'mill')! as ZoneGrid;
    zones = applyWork(zones, hall, 104, 104, 2, 2, 2, () => 1, 'barracks')! as ZoneGrid;
    zones[at(7, 0)] = WAREHOUSE;
    const ready = Object.fromEntries(['plansReady', 'bindReady', 'minesReady', 'storesReady'].map((key) => [key, { value: true }]));
    const game = Object.create(Game.prototype, {
      user: { value: { uid: 'me' } },
      holds: { value: () => false },
      runs: { value: () => true },
      looksReady: { value: false },
      zonesOf: { value: () => zones },
      storesOf: { value: () => null },
      herdsOf: { value: () => undefined },
      plansOf: { value: () => undefined },
      ...ready,
    });
    const order = (more: object) => ({ kind: 'city', edits: [], ...more });
    await game.placeAfter(hall, [order({ bind: [at(4, 0), [1]] }), order({ input: [at(4, 0), [1]] }), order({ commander: at(4, 4) }), order({ survey: at(0, 8) })]);
    expect(written.filter((path) => path.startsWith('stores/them/k/b/')).length).toBeGreaterThan(0);
    expect(written).toContain(`plans/them/k/s/a${at(4, 4)}`);
    expect(written).toContain(`stores/them/k/x/a${at(0, 8)}`);
  });
});
