import { describe, expect, it } from 'vitest';
import { COW, HORSE } from '../src/animals';
import type { Point } from '../src/buildings';
import { type Handler, HerdWalk, type Led, nextStep, type Paddock } from '../src/herd-walk';
import { MEAT } from '../src/items';
import { gatePoint, type Pasture } from '../src/pasture';

/** A pasture of w × h cells from the hall's centre cell on, its gate in the west of the first; a farm north of it. */
function field(w: number, h: number, feeders: number[] = []): Pasture {
  const cells = Array.from({ length: w * h }, (_, n) => ({ i: n, dc: n % w, dr: Math.floor(n / w), k: -1, feeder: feeders.includes(n), n: 0 }));
  const beside = cells.map(({ dc, dr }) => [dr > 0 ? (dr - 1) * w + dc : -1, dc < w - 1 ? dr * w + dc + 1 : -1, dr < h - 1 ? (dr + 1) * w + dc : -1, dc > 0 ? dr * w + dc - 1 : -1]);
  return { farm: 400, key: 400, n: 0, cells, beside, gate: { at: 0, side: 3 }, apart: [] };
}
const farm = { dc: 0, dr: -2, w: 2, h: 2 };
const pad = (grown: number, over: Partial<Paddock> = {}): Paddock => ({ anchor: 400, species: COW, grown, young: [], pasture: field(3, 3, [4]), farm, door: [1, -2], rest: 0, ...over });
const man = (x: number, y: number, over: Partial<Handler> = {}): Handler => ({ id: 1, x, y, inside: 0, ...over });

/** Plays `at` for so many seconds and returns the last frame; no animal may go further in a frame than one can, nor come or go but by fading. */
function play(walk: HerdWalk, from: number, seconds: number, at: (s: number) => [Paddock[], Handler[]], fastest = 3): Led[] {
  let before: Led[] | null = null;
  const h = 1 / 60;
  for (let s = 0; s <= seconds; s += h) {
    const [pads, people] = at(s);
    const now = walk.town('a', 0, 0, pads, people, from + s);
    expect(new Set(now.map((b) => b.name)).size).toBe(now.length);
    for (const b of now) {
      const was = before?.find((it) => it.name === b.name);
      if (was) expect(Math.hypot(b.x - was.x, b.y - was.y)).toBeLessThan(fastest * h);
      else if (before) expect(b.alpha).toBeLessThan(0.1);
    }
    for (const b of before ?? []) if (!now.some((it) => it.name === b.name)) expect(b.alpha).toBeLessThan(0.1);
    before = now;
  }
  return before!;
}
/** Along a way at a pace, standing at its end. */
const along = (way: Point[], s: number, pace = 1): Point => {
  let left = s * pace;
  for (let n = 1; n < way.length; n++) {
    const [a, b] = [way[n - 1], way[n]];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (left < d) return [a[0] + ((b[0] - a[0]) * left) / d, a[1] + ((b[1] - a[1]) * left) / d];
    left -= d;
  }
  return way[way.length - 1];
};

describe('animals change hands at a walk', () => {
  const IN: Point[] = [[-5, 0.5], [0, 0.5], [0.5, 0.5]];

  it('one brought in goes on from where it stands, and the others keep their places', () => {
    const end = play(new HerdWalk(), 1000, 40, (s) => {
      const [x, y] = along(IN, s);
      const there = s > 6.5;
      return [[pad(there ? 3 : 2, { young: [0.4] })], [man(x, y, there ? {} : { lead: COW })]];
    });
    expect(end).toHaveLength(4);
    expect(end.every((b) => b.pasture && b.by === null)).toBe(true);
  });

  it('goes in by the gate, never over the fence', () => {
    const p = pad(1);
    for (const from of [[-0.5, 0.1], [-1, 2.5], [-0.4, 0.5]] as Point[]) expect(nextStep(p, from[0], from[1], [2.5, 2.5])).toEqual(gatePoint(p.pasture, -0.1));
    const outside = pad(1, { pasture: { ...field(2, 1), gate: null, cells: field(2, 1).cells.map((c) => ({ ...c, dr: -1, k: c.dc + 2 })) } });
    const [x, y] = nextStep(outside, 1, -3, [0.5, -0.5]);
    expect(Math.hypot(x - 1, y + 2)).toBeLessThan(0.3);
  });

  it('one a carrier takes comes to them, and stays when they bring it back', () => {
    const OUT: Point[] = [[2.5, 0.5], [0, 0.5], [-6, 0.5]];
    const end = play(new HerdWalk(), 2000, 60, (s) => {
      const out = s > 3 && s < 30;
      const [x, y] = s < 15 ? along(OUT, Math.max(0, s - 3.5), 1.5) : along([[-6, 0.5], [0, 0.5], [0.5, 0.5]], s - 15);
      return [[pad(out ? 3 : 4, { species: HORSE })], [man(x, y, out ? { beast: HORSE } : {})]];
    }, 6);
    expect(end).toHaveLength(4);
  });

  it('in somebody else’s country the count may come late or early', () => {
    for (const late of [3, -3]) {
      const end = play(new HerdWalk(), 3000, 60, (s) => {
        const [x, y] = along(IN, s);
        return [[pad(s > 7 + late ? 3 : 2)], [man(x, y, s > 7 ? {} : { lead: COW })]];
      });
      expect(end).toHaveLength(3);
    }
  });

  it('born by a grown one, grown up and slaughtered where they stand; more pasture moves nobody at once', () => {
    const end = play(new HerdWalk(), 4000, 60, (s) => {
      const young = s < 5 ? [] : s < 20 ? [s / 25] : [];
      const grown = s < 20 ? 3 : s < 30 ? 4 : 3;
      return [[pad(grown, { young, pasture: s < 40 ? field(3, 3, [4]) : field(4, 3, [5]) })], [man(1.5, 0.5)]];
    });
    expect(end).toHaveLength(3);
  });

  it('a wild one caught goes on from where it was caught; one that got away walks back', () => {
    const walk = new HerdWalk();
    const prey = { x: 8, y: 8, turn: 0, species: COW, sx: 3, sy: 4 };
    expect(walk.town('a', 0, 0, [], [man(7.6, 8, { prey })], 5000)).toHaveLength(0);
    const [led] = walk.town('a', 0, 0, [], [man(7.6, 8, { lead: COW })], 5000.02);
    expect([led.x, led.y]).toEqual([8, 8]);
    // Its herder moved off with it: it comes along at a walk.
    play(walk, 5000.04, 4, (s) => [[], [man(7.6 - s, 8, { lead: COW })]]);
    walk.town('b', 100, 100, [], [man(7, 8, { prey: { ...prey, sx: 5, k: 1 } })], 5010);
    walk.town('b', 100, 100, [], [man(7, 8)], 5010.02);
    const at = (now: number) => walk.herd('5/4', 2, new Set(), () => ({ x: 111, y: 108, turn: 0 }), now);
    expect(at(5010.02)[0].x).toBe(111);
    let last = at(5010.02)[1];
    expect(last.x).toBeCloseTo(108);
    for (let s = 0.02; s < 8; s += 1 / 60) {
      const next = at(5010.02 + s)[1];
      expect(Math.abs(next.x - last.x)).toBeLessThan(0.05);
      last = next;
    }
    expect(last.x).toBe(111);
  });

  it('the last of a herd takes the number of the one that is gone, at a walk; another player\'s dead one does not come back', () => {
    const walk = new HerdWalk();
    const place = (k: number) => ({ x: k * 2, y: 0, turn: 0 });
    const prey = { x: 1, y: 1, turn: 0, species: COW, sx: 1, sy: 1, k: 0 };
    walk.town('a', 0, 0, [], [man(1.3, 1, { prey })], 10);
    expect(walk.herd('1/1', 3, new Set([0]), place, 10).map((b) => b.k)).toEqual([1, 2]);
    // Dead: it fades where it lay, and is counted among the caught only a little later.
    const [dead] = walk.town('a', 0, 0, [], [man(1.3, 1, { load: MEAT })], 10.02);
    expect([dead.x, dead.y]).toEqual([1, 1]);
    expect(walk.herd('1/1', 3, new Set(), place, 10.02).map((b) => b.k)).toEqual([1, 2]);
    // Hidden no more once it is counted.
    walk.herd('1/1', 3, new Set([0]), place, 10.04);
    const told: unknown[] = [];
    walk.onRenumbered = (...what) => void told.push(what);
    const [first, second] = walk.herd('1/1', 2, new Set(), place, 10.06);
    expect(first.x).toBeCloseTo(4, 1);
    expect(second.x).toBe(2);
    expect(told).toEqual([['1/1', 0, 2]]);
  });

  it('one to be slaughtered waits where it was picked, and is the one that goes', () => {
    const walk = new HerdWalk();
    walk.town('a', 0, 0, [pad(3)], [], 100);
    const [, it2] = walk.town('a', 0, 0, [pad(3)], [], 100.02);
    const marks = [{ x: it2.x, y: it2.y }];
    let now = 100.04;
    for (; now < 160; now += 0.1) {
      const marked = walk.town('a', 0, 0, [pad(3, { marks })], [], now).filter((b) => b.marked);
      expect(marked.map((b) => b.name)).toEqual([it2.name]);
      expect(Math.hypot(marked[0].x - it2.x, marked[0].y - it2.y)).toBeLessThan(0.05);
    }
    for (const end = now + 2; now < end; now += 0.1) walk.town('a', 0, 0, [pad(2)], [], now);
    expect(walk.town('a', 0, 0, [pad(2)], [], now).map((b) => b.name)).not.toContain(it2.name);
  });

  it('the very one picked waits, though another is nearer, and only it is wounded, also once it is let go', () => {
    const walk = new HerdWalk();
    const [first, second] = walk.town('a', 0, 0, [pad(3)], [], 100);
    const at = { x: first.x, y: first.y };
    walk.picked(second.name, at);
    let now = 100.02;
    const hurt = (over: Partial<Paddock>) => walk.town('a', 0, 0, [pad(3, over)], [], (now += 0.05)).filter((b) => b.wound).map((b) => b.name);
    const wounds = [{ ...at, hurt: 40 }];
    for (let n = 0; n < 200; n++) expect(hurt({ marks: [at], wounds })).toEqual([second.name]);
    for (let n = 0; n < 400; n++) expect(hurt({ wounds })).toEqual([second.name]);
    // Struck again there: it comes back for that.
    hurt({ marks: [{ ...at, own: true }], wounds });
    expect(hurt({ marks: [{ ...at, own: true }], wounds })).toEqual([second.name]);
    // Dead: its bar is empty as it goes.
    expect(walk.town('a', 0, 0, [pad(2)], [], (now += 0.05)).find((b) => b.name === second.name)!.health).toBe(0);
    expect(hurt({})).toEqual([]);
  });
});
