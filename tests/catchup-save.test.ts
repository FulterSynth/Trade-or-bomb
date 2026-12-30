import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/firebase', () => ({ db: {}, auth: {} }));
vi.mock('firebase/database', async (load) => ({ ...(await load<object>()), ref: (_: unknown, path = '') => path, update: () => Promise.resolve(), serverTimestamp: () => 0 }));

import { Game } from '../src/game';
import { noItems } from '../src/items';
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
});
