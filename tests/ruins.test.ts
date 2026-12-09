import { describe, expect, it } from 'vitest';
import { censusOf, decodeFolk, extinctAt, type Folk, founders, GROW_UP, LIE, lifeOf, nextId } from '../src/folk';
import { REACH_CELLS } from '../src/gather';
import { catchUp, MAX_AWAY } from '../src/offline';
import { Town, type TownData } from '../src/people';
import { cellIndex } from '../src/routes';
import { ABANDONED_AFTER, abandonedFall, agoText, DECAY_AT, decayOf, nextDecay, RUINS } from '../src/ruins';
import { HOME, RESIDENTIAL, ZONE_CELLS, type ZoneGrid, zoneIndex } from '../src/zones';

// A country whose people all died falls into ruins: its last person's death
// is the moment it fell, live or reckoned for the time away, and its
// buildings fall apart from then on, the same for everyone.

const hall = { key: '27_13', col: 1000, row: 500 };
const code = (col: number) => (col < 1008 ? 1 : 0);
const T0 = 1_800_000_000_000;
const NOW = T0 / 1000;
const OLD = T0 - 3_600_000;
const HOUR = 3600;

/** When the last of those listed dies. */
const lastDeath = (f: Folk) => Math.max(...f.born.map((born, k) => born + lifeOf(hall.key, f.first + k)));

function run(town: Town, from: number, seconds: number): number {
  let now = from;
  for (let k = 0; k < seconds * 10; k++) {
    now += 100;
    town.advance(now);
  }
  return now;
}

/** The owner's town of a country, its record as the database has it, and what it told: births stored, and when it fell. */
function ownTown(record: Folk, ruins: boolean, zones: ZoneGrid | null = null) {
  const state = { folk: record as Folk | null, stored: [] as string[], fell: [] as number[] };
  const data = (): TownData => ({ zones, jobs: null, founded: OLD, items: null, folk: state.folk, ruins });
  const town: Town = new Town(hall, true, code, () => {}, undefined, {
    onFolk: (text) => {
      state.stored.push(text);
      state.folk = decodeFolk(text);
      town.sync(data(), 0);
    },
    onFell: (at) => state.fell.push(at),
  });
  town.sync(data(), 0);
  return { town, state };
}

describe('dying out', () => {
  it('is when the last one listed died, once nobody is left (or still to be born)', () => {
    const f = founders(NOW);
    expect(extinctAt(f, hall.key, NOW)).toBeNull();
    const end = lastDeath(f);
    expect(extinctAt(f, hall.key, end - 1)).toBeNull();
    expect(extinctAt(f, hall.key, end)).toBe(end);
    expect(extinctAt(f, hall.key, end + 100 * HOUR)).toBe(end);
    // A child still to be born: not yet.
    expect(extinctAt({ first: 0, born: [...f.born, end + 10] }, hall.key, end + 1)).toBeNull();
  });

  it('the owner’s browser tells once that the country fell, and brings in nobody', () => {
    const record = founders(NOW - 100 * HOUR);
    const { town, state } = ownTown(record, true);
    run(town, T0, 3);
    expect(state.fell).toEqual([lastDeath(record)]);
    expect(state.stored).toEqual([]);
    expect(town.snapshot().length).toBe(0);
    run(town, T0 + 3000, 3);
    expect(state.fell.length).toBe(1);
  });

  it('where the server keeps no ruins, settlers come as before', () => {
    const { town, state } = ownTown(founders(NOW - 100 * HOUR), false);
    run(town, T0, 3);
    expect(state.fell).toEqual([]);
    expect(decodeFolk(state.stored[0])!.born.length).toBe(4);
  });

  it('the last one dies before the eyes of the owner: the country falls that moment, and they lie where they fell', () => {
    // One person left, a minute from the end of their life.
    const life = lifeOf(hall.key, 3);
    const record = { first: 3, born: [NOW - life + 60] };
    const { town, state } = ownTown(record, true);
    let now = run(town, T0, 30);
    expect(state.fell).toEqual([]);
    expect(town.snapshot().length).toBe(1);
    now = run(town, now, 40);
    expect(state.fell).toEqual([NOW + 60]);
    expect(town.view(now).dead.length).toBe(1);
    // Still there in the town as last seen, until LIE is up.
    expect(town.view(T0 + (60 + LIE - 5) * 1000).dead.length).toBe(1);
    expect(town.view(T0 + (60 + LIE + 5) * 1000).dead.length).toBe(0);
  });
});

describe('dying out while nobody watches', () => {
  function away(zones: ZoneGrid, folk: Folk, seconds: number, ruins = true) {
    return catchUp(
      {
        zones,
        felled: null,
        items: null,
        staff: null,
        jobs: { transport: 2 },
        people: 4,
        seed: 7,
        grown: new Uint8Array(REACH_CELLS),
        flat: () => true,
        door: cellIndex(0, 2),
        folk,
        key: hall.key,
        start: NOW,
        ruins,
      },
      seconds,
    );
  }
  const at = (col: number, row: number) => zoneIndex(hall, col, row);

  it('a country with no homes dies out with its founders, and nothing more happens there', () => {
    const f = founders(NOW);
    const after = away(new Uint8Array(ZONE_CELLS), f, 6 * 24 * HOUR);
    expect(after.fell).toBe(lastDeath(f));
    expect(after.changed.folk).toBe(false);
    // Reckoned up to the fall, not on to the end of the time away.
    expect(NOW + after.seconds).toBeLessThan(lastDeath(f) + 120);
  });

  it('where the server keeps no ruins, settlers come instead', () => {
    const after = away(new Uint8Array(ZONE_CELLS), founders(NOW), 6 * 24 * HOUR, false);
    expect(after.fell).toBeNull();
    expect(nextId(after.folk!)).toBeGreaterThanOrEqual(8);
  });

  it('a country where children are born lives on while they are', () => {
    const zones: ZoneGrid = new Uint8Array(ZONE_CELLS);
    for (const [col, row] of [
      [994, 504],
      [996, 504],
      [994, 506],
      [996, 506],
    ])
      zones[at(col, row)] = HOME;
    for (const [col, row] of [
      [998, 504],
      [998, 506],
      [998, 508],
    ])
      zones[at(col, row)] = RESIDENTIAL;
    const after = away(zones, founders(NOW), 2 * 24 * HOUR);
    expect(after.fell).toBeNull();
    expect(after.folk!.born.length).toBeGreaterThan(4);
  });

  it('a town whose homes are all full renews itself, and lives through a whole week away', () => {
    const zones: ZoneGrid = new Uint8Array(ZONE_CELLS);
    for (const [col, row] of [
      [994, 504],
      [996, 504],
      [994, 506],
      [996, 506],
    ])
      zones[at(col, row)] = HOME;
    const after = away(zones, founders(NOW), MAX_AWAY);
    expect(after.fell).toBeNull();
    // Room for four young ones, and the old living out their days besides.
    const c = censusOf(after.folk!, hall.key, NOW + after.seconds);
    expect(c.living - c.old).toBeGreaterThan(0);
    expect(c.living - c.old).toBeLessThanOrEqual(4);
  });

  it('one already dead when the time away began fell when they died', () => {
    const f = { first: 9, born: [NOW - 90 * HOUR] };
    const after = away(new Uint8Array(ZONE_CELLS), f, HOUR);
    expect(after.fell).toBe(lastDeath(f));
  });
});

describe('falling apart', () => {
  it('goes by the hours since the fall: 1, 6, 14, a day, three days, then ruins for good', () => {
    expect(DECAY_AT).toEqual([HOUR, 6 * HOUR, 14 * HOUR, 24 * HOUR, 72 * HOUR]);
    expect([0, HOUR - 1, HOUR, 6 * HOUR - 1, 6 * HOUR, 14 * HOUR, 24 * HOUR, 72 * HOUR - 1, 72 * HOUR, 1000 * HOUR].map(decayOf)).toEqual([0, 0, 1, 1, 2, 3, 4, 4, 5, 5]);
    expect(RUINS).toBe(5);
    expect(nextDecay(0)).toBe(HOUR);
    expect(nextDecay(7 * HOUR)).toBe(7 * HOUR);
    expect(nextDecay(80 * HOUR)).toBe(Infinity);
  });

  it('a country whose player never came back is surely dead after ABANDONED_AFTER, the same for everyone', () => {
    const longest = Math.max(...Array.from({ length: 5000 }, (_, id) => lifeOf(hall.key, id)));
    expect(ABANDONED_AFTER).toBeGreaterThanOrEqual(MAX_AWAY + longest + GROW_UP / 10);
    expect(abandonedFall(T0, OLD)).toBe(T0 + ABANDONED_AFTER * 1000);
    expect(abandonedFall(null, OLD)).toBe(OLD + ABANDONED_AFTER * 1000);
  });

  it('says how long ago in words', () => {
    expect([30, 60, 5 * 60, 2 * HOUR, 21 * HOUR, 25 * HOUR, 3 * 24 * HOUR, 11 * 24 * HOUR].map(agoText)).toEqual([
      'щойно',
      '1 хвилину тому',
      '5 хвилин тому',
      '2 години тому',
      '21 годину тому',
      '1 день тому',
      '3 дні тому',
      '11 днів тому',
    ]);
  });
});
