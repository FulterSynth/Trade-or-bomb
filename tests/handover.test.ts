import { afterEach, describe, expect, it } from 'vitest';
import { type Items, LOG, noItems, setThings } from '../src/items';
import { decodeLive, LIVE_DELAY, type LiveFrame, playAt } from '../src/live';
import { setCrowd, Sim, type SimHooks, type Town, type TownData } from '../src/people';
import { NO_STORES } from '../src/stores';
import { applyZones, RESIDENTIAL, WAREHOUSE, type ZoneGrid, zoneIndex } from '../src/zones';

// Everyone is drawn where they are, whoever's browser runs their country:
// nobody leaps as it passes from one to another, or in a doorway.

const hall = { key: '27_13', col: 1000, row: 500 };
const code = () => 1;
const T0 = 1_800_000_000_000;
const OLD = T0 - 90_000_000;
/** As far as anyone walks in a tenth of a second, pushed aside or hurrying to where they should be. */
const STEP = 0.45;

/** One country as the database has it, and browsers looking at it. */
function world() {
  let zones: ZoneGrid | null = applyZones(null, hall, { col0: 1004, row0: 503, col1: 1007, row1: 506 }, RESIDENTIAL, false, code);
  zones = applyZones(zones, hall, { col0: 992, row0: 503, col1: 995, row1: 505 }, WAREHOUSE, false, code);
  const items = noItems();
  for (let k = 0; k < 12; k++) setThings(items, zoneIndex(hall, 990 + k, 508), LOG, 3);
  const db = { zones, items: items as Items, clock: T0 as number | null, live: null as string | null };
  const browser = () => {
    let frames: LiveFrame[] = [];
    const data = (leads: boolean): TownData => ({
      zones: db.zones,
      jobs: { build: 6, transport: 6 } as TownData['jobs'],
      founded: OLD,
      items: db.items,
      clock: db.clock,
      ready: true,
      mixed: true,
      stores: NO_STORES,
      live: leads ? null : frames,
      awaited: !leads,
    });
    let town: Town;
    const hooks: SimHooks = {
      complete: (_key, changes) => {
        const next = db.zones!.slice();
        for (const { index, to } of changes) next[index] = to;
        db.zones = next;
        town.sync(data(true), 0);
      },
      items: (_key, things) => void (db.items = things),
      lastLive: () => decodeLive(db.live),
    };
    const sim = new Sim(code, hooks);
    let drawn = new Map<number, [number, number]>();
    let at = 0;
    return {
      worst: 0,
      count: 0,
      /** One frame drawn at `now`, by a browser that runs the country or only shows it. */
      draw(now: number, leads: boolean) {
        town = sim.town(hall, leads, now);
        town.sync(data(leads), 0);
        town.advance(now);
        const { walkers } = town.view(now);
        const next = new Map(walkers.map((w): [number, [number, number]] => [w.id, [w.x, w.y]]));
        if (now - at <= 100) {
          for (const [id, [x, y]] of next) {
            const was = drawn.get(id);
            if (was) this.worst = Math.max(this.worst, Math.hypot(x - was[0], y - was[1]));
          }
        }
        drawn = next;
        at = now;
        this.count = walkers.length;
        return next;
      },
      show(now: number) {
        db.live = town.liveText(now);
        db.clock = now;
      },
      hear() {
        const frame = decodeLive(db.live);
        if (frame && frame.t > (frames[frames.length - 1]?.t ?? 0)) frames = [...frames.filter((f) => frame.t - f.t < 8000), frame];
      },
    };
  };
  return { db, browser };
}

describe('a country passing from one browser to another', () => {
  afterEach(() => setCrowd(null));

  it('has its people go on from where they were, seen by both', () => {
    setCrowd(16);
    const { browser } = world();
    const owner = browser();
    const guest = browser();
    let now = T0;
    const play = (seconds: number, runs: 'owner' | 'guest' | null) => {
      for (let k = 0; k < seconds * 10; k++) {
        now += 100;
        const one = owner.draw(now, runs === 'owner');
        const other = guest.draw(now, runs === 'guest');
        const runner = runs === 'owner' ? owner : runs === 'guest' ? guest : null;
        if (runner && k % 10 === 0) runner.show(now);
        if (k % 10 === 3) {
          if (runs !== 'owner') owner.hear();
          if (runs !== 'guest') guest.hear();
        }
        expect(one).toBeDefined();
        expect(other).toBeDefined();
      }
    };
    play(40, 'owner');
    expect(guest.count).toBe(16);
    owner.worst = guest.worst = 0;
    // The owner leaves; for a while nobody runs it, then the guest does; then the owner is back.
    play(8, null);
    play(40, 'guest');
    play(40, 'owner');
    play(20, 'guest');
    expect(owner.count).toBe(16);
    expect(guest.count).toBe(16);
    expect(owner.worst).toBeLessThan(STEP);
    expect(guest.worst).toBeLessThan(STEP);
  });

  it('is opened anew with its people where they were shown last, not spread about', () => {
    setCrowd(16);
    const { browser } = world();
    const owner = browser();
    let now = T0;
    let last = new Map<number, [number, number]>();
    for (let k = 0; k < 400; k++) last = owner.draw((now += 100), true);
    owner.show(now);
    const again = browser();
    now += 100;
    const first = again.draw(now, true);
    expect(first.size).toBe(16);
    // (Those indoors may stand in another spot of the room.)
    for (const [id, [x, y]] of first) expect(Math.hypot(x - last.get(id)![0], y - last.get(id)![1])).toBeLessThan(1.6);
  });

  it('shows nobody made up while whoever runs it is waited for, and its own people once nobody comes', () => {
    setCrowd(8);
    const { browser } = world();
    const guest = browser();
    let now = T0;
    for (let k = 0; k < 200; k++) expect(guest.draw((now += 100), false).size).toBe(0);
    for (let k = 0; k < 100; k++) guest.draw((now += 100), false);
    expect(guest.count).toBe(8);
  });
});

describe('the moment drawn', () => {
  it('stays behind the frames, waits for late ones and drifts back without a leap', () => {
    let at: number | null = null;
    let before = 0;
    const run = (from: number, to: number, last: (now: number) => number) => {
      let most = 0;
      for (let now = from; now <= to; now += 100) {
        const next = playAt(at, before, now, last(now));
        if (at !== null) most = Math.max(most, next - at);
        at = next;
        before = now;
      }
      return most;
    };
    run(10_000, 20_000, (now) => now - 300);
    expect(at).toBe(20_000 - LIVE_DELAY);
    // None for 5 s: it waits at the last, then goes a little faster until it is back in place.
    run(20_100, 25_000, () => 19_700);
    expect(at).toBe(19_700);
    expect(run(25_100, 60_000, (now) => now - 300)).toBeLessThanOrEqual(125);
    expect(Math.abs(at! - (60_000 - LIVE_DELAY))).toBeLessThan(50);
  });
});
