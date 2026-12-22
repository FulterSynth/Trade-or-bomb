import { describe, expect, it } from 'vitest';
import { shouldReload, versionOf } from '../src/update';

describe('updates', () => {
  it('reads the version of a page', () => {
    expect(versionOf('<head><meta name="game-version" content="a1b2c3"></head>')).toBe('a1b2c3');
    expect(versionOf('<head><title>502</title></head>')).toBeNull();
  });

  it('loads again only for another version', () => {
    expect(shouldReload('a', 'b', null, 0)).toBe(true);
    expect(shouldReload('a', 'a', null, 0)).toBe(false);
    expect(shouldReload('a', null, null, 0)).toBe(false);
  });

  it('never goes round in circles', () => {
    const last = { from: 'a', to: 'b', at: 1000 };
    // Still on the old page after loading again, or handed the old page once on the new one.
    expect(shouldReload('a', 'b', last, 5000)).toBe(false);
    expect(shouldReload('b', 'a', last, 5000)).toBe(false);
    // A newer version still comes right away, and the same one after a while.
    expect(shouldReload('b', 'c', last, 5000)).toBe(true);
    expect(shouldReload('a', 'b', last, 1000 + 11 * 60_000)).toBe(true);
  });
});
