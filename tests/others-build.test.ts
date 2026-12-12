import { describe, expect, it } from 'vitest';
import { type Items, LOG, noItems, setThings } from '../src/items';
import { decodeLive, LIVE_DELAY, type LiveFrame } from '../src/live';
import { Town, type TownData } from '../src/people';
import { applyZones, layoutOf, RESIDENTIAL, WAREHOUSE, type ZoneGrid, zoneIndex } from '../src/zones';

// Someone else's country is built by its owner's browser: elsewhere a home
// goes up only as the owner's builders put it up, never on its own.

const hall = { key: '27_13', col: 1000, row: 500 };
// Flat land with a sea east of column 1008.
const code = (col: number) => (col < 1008 ? 1 : 0);
const T0 = 1_800_000_000_000;
const OLD = T0 - 3_600_000;
const at = (col: number, row: number) => zoneIndex(hall, col, row);
const homes = (zones: ZoneGrid) => layoutOf(zones).buildings.filter((b) => b.kind === 'home').length;

/** Four plots for one home of 2 × 2, a warehouse with five logs. */
function ground(): { zones: ZoneGrid; items: Items } {
  let zones = applyZones(null, hall, { col0: 1004, row0: 503, col1: 1005, row1: 504 }, RESIDENTIAL, false, code);
  zones = applyZones(zones, hall, { col0: 994, row0: 503, col1: 995, row1: 503 }, WAREHOUSE, false, code);
  const items = noItems();
  setThings(items, at(994, 503), LOG, 5);
  return { zones, items };
}

/** The owner's town and someone else's view of it, which takes up whatever the owner stores. */
function watched(jobs: TownData['jobs']) {
  const s = { ...ground(), clock: T0 as number | null, live: undefined as LiveFrame[] | undefined };
  const data = (): TownData => ({ zones: s.zones, jobs, founded: OLD, items: s.items, clock: s.clock, ready: true, live: s.live });
  const viewer = new Town(hall, false, code, () => {}, undefined, {});
  const owner: Town = new Town(
    hall,
    true,
    code,
    (changes) => {
      const next = s.zones.slice();
      for (const { index, to } of changes) next[index] = to;
      s.zones = next;
      owner.sync(data(), 0);
      viewer.sync(data(), 0);
    },
    undefined,
    {
      onItems: (items) => {
        s.items = items;
        viewer.sync(data(), 0);
      },
    },
  );
  owner.sync(data(), 0);
  viewer.sync(data(), 0);
  return { owner, viewer, s };
}

describe('someone else’s country', () => {
  it('builds no home its owner’s builders are not building: the bar stays empty', () => {
    const { zones, items } = ground();
    const viewer = new Town(hall, false, code, () => {}, undefined, {});
    // The owner's builders are at other work: nothing is ever brought to the plots.
    viewer.sync({ zones, jobs: { build: 2 }, founded: OLD, items, clock: T0, ready: true }, 0);
    let now = T0;
    let most = 0;
    for (let k = 0; k < 3000; k++) {
      now += 100;
      viewer.advance(now);
      for (const site of viewer.view(now).homeSites) most = Math.max(most, site.progress);
    }
    expect(most).toBe(0);
  });

  it('a home goes up as the owner builds it, and stands once the owner stores it', () => {
    const { owner, viewer, s } = watched({ build: 2 });
    let now = T0;
    let ahead = 0;
    let builtAt = 0;
    for (let k = 0; k < 2000; k++) {
      now += 100;
      owner.advance(now);
      viewer.advance(now);
      const mine = owner.view(now).homeSites[0]?.progress ?? 1;
      const theirs = viewer.view(now).homeSites[0]?.progress ?? 1;
      if (!homes(s.zones) && theirs >= 1 && mine < 1) ahead++;
      if (!builtAt && homes(s.zones)) builtAt = now;
    }
    expect(builtAt).toBeGreaterThan(0);
    // Never shown as done before the owner has it done.
    expect(ahead).toBe(0);
    expect(viewer.view(now).homeSites).toHaveLength(0);
  });

  it('shows the owner’s people where the owner’s browser has them, a moment behind, and the work as far along', () => {
    const { owner, viewer, s } = watched({ build: 2 });
    const frames: LiveFrame[] = [];
    const seen = new Map<number, { x: number; y: number }[]>();
    const homeAt = new Map<number, number>();
    let now = T0;
    let worst = 0;
    let compared = 0;
    let progressOff = 0;
    for (let k = 0; k < 1200; k++) {
      now += 100;
      owner.advance(now);
      const mine = owner.view(now);
      seen.set(now, mine.walkers.map((w) => ({ x: w.x, y: w.y })));
      homeAt.set(now, mine.homeSites[0]?.progress ?? -1);
      // The owner's browser stores what it shows once a second; the viewer hears it.
      if (k % 10 === 0) {
        const frame = decodeLive(owner.liveText(now));
        expect(frame).not.toBeNull();
        frames.push(frame!);
        s.live = frames.slice(-8);
        viewer.sync({ zones: s.zones, jobs: { build: 2 }, founded: OLD, items: s.items, clock: T0, ready: true, live: s.live }, 0);
      }
      viewer.advance(now);
      const theirs = viewer.view(now);
      const then = seen.get(now - LIVE_DELAY);
      if (k > 40 && then && frames.length > 3) {
        expect(theirs.walkers).toHaveLength(then.length);
        theirs.walkers.forEach((w, i) => {
          worst = Math.max(worst, Math.hypot(w.x - then[i].x, w.y - then[i].y));
        });
        compared++;
        const was = homeAt.get(now - LIVE_DELAY) ?? -1;
        const shown = theirs.homeSites[0]?.progress ?? -1;
        if (was >= 0 && shown >= 0) progressOff = Math.max(progressOff, Math.abs(was - shown));
      }
    }
    expect(compared).toBeGreaterThan(500);
    // Drawn between frames a second apart: never far from where the owner had them.
    expect(worst).toBeLessThan(0.6);
    expect(progressOff).toBeLessThan(0.03);
  });

  it('carries on by itself once the owner is gone', () => {
    const { owner, viewer, s } = watched({ build: 2 });
    let now = T0;
    owner.advance(now);
    const frame = decodeLive(owner.liveText(now))!;
    viewer.sync({ zones: s.zones, jobs: { build: 2 }, founded: OLD, items: s.items, clock: T0, ready: true, live: [frame] }, 0);
    for (let k = 0; k < 600; k++) {
      now += 100;
      viewer.advance(now);
    }
    // Long after the last frame the people walk about as this browser works them out.
    const a = viewer.view(now).walkers.map((w) => [w.x, w.y]);
    for (let k = 0; k < 50; k++) {
      now += 100;
      viewer.advance(now);
    }
    const b = viewer.view(now).walkers.map((w) => [w.x, w.y]);
    expect(a.some(([x, y], i) => x !== b[i][0] || y !== b[i][1])).toBe(true);
  });
});
