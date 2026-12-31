import { describe, expect, it } from 'vitest';
import { ALLIED, ALLY, changesOf, DECLARED, END_WAR, fighting, liveAs, MADE_ALLIANCE, movesOf, NEWS_SLOTS, newsOf, nextSlot, pairOf, PEACE, readRelation, type Move, type Relation, WAR, WAR_BEGAN, WAR_DELAY } from '../src/relations';

/** The database, as far as one relation goes. */
function record() {
  let raw: Record<string, any> = {};
  return {
    get: () => readRelation(raw),
    move(move: Move, me: string, t: number, founded = 0): boolean {
      const stored = readRelation(raw);
      const changes = changesOf(move, liveAs(stored, founded), stored, me, t);
      if (!changes) return false;
      raw = structuredClone(raw);
      for (const [path, v] of Object.entries(changes)) {
        if (path.startsWith('n/')) (raw.n ??= {})[path.slice(2)] = v;
        else if (v === null) delete raw[path];
        else raw[path] = v;
      }
      return true;
    },
  };
}

describe('relations', () => {
  it('are kept once for two players', () => {
    expect(pairOf('b', 'a')).toEqual(['a', 'b']);
    expect(pairOf('a', 'b')).toEqual(['a', 'b']);
  });

  it('take effect as a war an hour after it is declared, and end when both agree', () => {
    const r = record();
    expect(r.move('war', 'a', 1000)).toBe(true);
    expect(fighting(r.get(), 1000 + WAR_DELAY - 1)).toBe(false);
    expect(fighting(r.get(), 1000 + WAR_DELAY)).toBe(true);
    expect(movesOf(r.get(), 'b')).toEqual(['offer-peace']);
    expect(r.move('offer-peace', 'a', 2000)).toBe(true);
    expect(r.move('accept', 'a', 2001)).toBe(false);
    expect(r.get()).toMatchObject({ state: WAR, offer: { what: END_WAR, by: 'a' } });
    expect(r.move('accept', 'b', 2002)).toBe(true);
    expect(r.get()).toMatchObject({ state: PEACE, offer: null });
  });

  it('become an alliance only when the other side agrees, and no war is declared on an ally', () => {
    const r = record();
    r.move('offer-ally', 'a', 1000);
    expect(r.get()).toMatchObject({ state: PEACE, offer: { what: ALLY, by: 'a' } });
    expect(r.move('refuse', 'b', 1100)).toBe(true);
    expect(r.move('offer-ally', 'b', 1200)).toBe(true);
    expect(r.move('accept', 'a', 1300)).toBe(true);
    expect(r.get()!.state).toBe(ALLIED);
    expect(r.move('war', 'a', 1400)).toBe(false);
    expect(r.move('leave', 'a', 1500)).toBe(true);
    expect(r.move('war', 'a', 1600)).toBe(true);
    expect([...r.get()!.news.values()].filter((n) => n.what === MADE_ALLIANCE)).toHaveLength(1);
  });

  it('count for nothing once either founds another country', () => {
    const r = record();
    r.move('war', 'a', 1000);
    expect(liveAs(r.get(), 500, 1500)).toBeNull();
    expect(liveAs(r.get(), 500, undefined)).not.toBeNull();
    expect(r.move('offer-ally', 'b', 2000, 1500)).toBe(true);
    expect(r.get()).toMatchObject({ state: PEACE, at: 2000, offer: { what: ALLY, by: 'b' } });
  });

  it('keep the newest news, and tell when a war took effect', () => {
    const r = record();
    for (let k = 0; k < NEWS_SLOTS; k++) {
      r.move('offer-ally', 'a', 1000 + 10 * k);
      r.move('refuse', 'b', 1001 + 10 * k);
    }
    expect(nextSlot(r.get()!.news)).toBe('0');
    r.move('war', 'a', 5000);
    expect(r.get()!.news.size).toBe(NEWS_SLOTS);
    expect(newsOf(r.get()!, 5000, 6000).map((n) => n.what)).toEqual([DECLARED]);
    expect(newsOf(r.get()!, 5000, 5000 + WAR_DELAY).map((n) => n.what)).toEqual([DECLARED, WAR_BEGAN]);
  });

  it('are not read from nonsense', () => {
    for (const raw of [null, 1, {}, { s: 9, by: 'a', at: 1 }, { s: 1, by: 'a' }]) expect(readRelation(raw)).toBeNull();
    const r: Relation = readRelation({ s: 1, by: 'a', at: 1, o: 7, u: 'a', t: 1, n: { 0: { d: 99, u: 'a', t: 1 }, 1: null } })!;
    expect(r.offer).toBeNull();
    expect(r.news.size).toBe(0);
  });
});
