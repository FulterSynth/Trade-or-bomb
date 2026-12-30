import { describe, expect, it } from 'vitest';
import { animalTrunk } from '../src/animal-art';
import { CAMEL, COW, GOAT, HORSE, LLAMA, MUSKOX, REINDEER, SHEEP, SPECIES, wander } from '../src/animals';
import { type Body, gapOf, HerdRoom, keptIn } from '../src/herd-room';
import { graze, type Pasture } from '../src/pasture';

const KINDS = [COW, HORSE, GOAT, CAMEL, MUSKOX, REINDEER, SHEEP, LLAMA];
const body = (name: string, x: number, y: number, turn = 0, species = COW, field: Body['field'] = null): Body => ({ name, x, y, turn, trunk: animalTrunk(species, 0, 1), field });
const worst = (bodies: Body[]) => {
  let most = 0;
  for (let i = 0; i < bodies.length; i++) for (let j = 0; j < i; j++) most = Math.max(most, -gapOf(bodies[i], bodies[j]).gap);
  return most;
};
/** How many pairs stand well into each other. */
const met = (bodies: Body[]) => bodies.reduce((n, a, i) => n + bodies.slice(0, i).filter((b) => gapOf(a, b).gap < -0.04).length, 0);
/** A pasture of w × h cells, a feeder on the cells given. */
function field(w: number, h: number, feeders: number[] = []): Pasture {
  const cells = Array.from({ length: w * h }, (_, n) => ({ i: n, dc: n % w, dr: Math.floor(n / w), k: -1, feeder: feeders.includes(n), n: 0 }));
  const beside = cells.map(({ dc, dr }) => [dr > 0 ? (dr - 1) * w + dc : -1, dc < w - 1 ? dr * w + dc + 1 : -1, dr < h - 1 ? (dr + 1) * w + dc : -1, dc > 0 ? dr * w + dc - 1 : -1]);
  return { farm: 400, key: 400, n: 0, cells, beside, gate: null, apart: [] };
}

describe('animals keep out of each other', () => {
  it('tells bodies along and across', () => {
    expect(gapOf(body('a', 0, 0), body('b', 0, 1)).gap).toBeCloseTo(1 - 2 * animalTrunk(COW, 0, 1).r);
    expect(gapOf(body('a', 0, 0), body('b', 0.05, 0, Math.PI / 2)).gap).toBeLessThan(0);
  });

  it('those met on top of each other are apart at once when first seen', () => {
    const two = [body('a', 5, 5), body('b', 5, 5)];
    new HerdRoom().makeRoom(two, 100);
    expect(worst(two)).toBe(0);
  });

  it('two walking face to face get by, and come back onto their way', () => {
    const room = new HerdRoom();
    let deepest = 0;
    let end: Body[] = [];
    for (let s = 0; s <= 12; s += 1 / 60) {
      const x = Math.min(2, s * 0.35);
      end = [body('a', x, 0, 0), body('b', 2 - x, 0, Math.PI)];
      room.makeRoom(end, 50 + s);
      deepest = Math.max(deepest, worst(end));
    }
    expect(deepest).toBeLessThan(0.06);
    expect(Math.abs(end[0].y)).toBeLessThan(0.02);
    expect(Math.abs(end[1].y)).toBeLessThan(0.02);
  });

  it('those standing close stand still', () => {
    const room = new HerdRoom();
    let before: Body[] | null = null;
    for (let s = 0; s < 6; s += 1 / 60) {
      const now = [body('a', 0, 0), body('b', 0.1, 0.1), body('c', 0.2, -0.05, 1)];
      room.makeRoom(now, 10 + s);
      if (s > 4 && before) now.forEach((b, k) => expect(Math.hypot(b.x - before![k].x, b.y - before![k].y)).toBeLessThan(0.0005));
      before = now;
    }
    expect(worst(before!)).toBeLessThan(0.01);
  });

  it('a fence between them keeps them apart already', () => {
    const p = { pasture: field(1, 1), col: 0, row: 0 };
    const two = [body('a', 0.5, 0.5, 0, COW, p), body('b', 0.5, 0.5)];
    const alone = body('a', 0.5, 0.5, 0, COW, p);
    new HerdRoom().makeRoom(two, 1);
    new HerdRoom().makeRoom([alone], 1);
    expect([two[0].x, two[1].x]).toEqual([alone.x, 0.5]);
  });

  it('nobody is pushed over the fence or onto a feeder', () => {
    const p = field(2, 1, [1]);
    expect(keptIn(p, -0.4, 0.5)).toEqual([0.14, 0.5]);
    expect(keptIn(p, 1.4, 0.5)[0]).toBe(1);
  });

  it.each(KINDS)('a herd of kind %i by day and by night', (species) => {
    for (const rest of [0, 1]) {
      const room = new HerdRoom();
      let sum = 0;
      let n = 0;
      for (let s = 0; s < 60; s += 1 / 15) {
        const size = SPECIES[species].herd[1];
        const herd = Array.from({ length: size }, (_, k) => {
          const at = wander(31, 44, k, 5000 + s, 2.4, rest, size);
          return body(`${k}`, at.x, at.y, at.turn, species);
        });
        room.makeRoom(herd, 5000 + s);
        sum += met(herd);
        n += size;
      }
      // Hardly ever, for each of them: a larger herd has more to brush by.
      expect(sum / n).toBeLessThan(0.025);
    }
  });

  it.each(KINDS)('a full pasture of kind %i', (species) => {
    const p = field(3, 2, [2]);
    const at = { pasture: p, col: 10, row: 20 };
    for (const rest of [0, 1]) {
      const room = new HerdRoom();
      let pairs = 0;
      let raw = 0;
      for (let s = 0; s < 60; s += 1 / 15) {
        const herd = Array.from({ length: 15 }, (_, k) => {
          const g = graze(p, k, 9000 + s, rest);
          return body(`${k}`, 10 + g.x, 20 + g.y, g.turn, species, at);
        });
        raw += met(herd);
        room.makeRoom(herd, 9000 + s);
        pairs += met(herd);
        for (const b of herd) expect(b.x > 10 && b.x < 13 && b.y > 20 && b.y < 22).toBe(true);
      }
      // As full as it can be they still brush by one another now and then.
      expect(pairs).toBeLessThanOrEqual(raw * 0.15);
    }
  });
});
