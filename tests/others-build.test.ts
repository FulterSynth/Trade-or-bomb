import { describe, expect, it } from 'vitest';
import { type Items, LOG, noItems, setThings } from '../src/items';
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
  const s = { ...ground(), clock: T0 as number | null };
  const data = (): TownData => ({ zones: s.zones, jobs, founded: OLD, items: s.items, clock: s.clock, ready: true });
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
});
