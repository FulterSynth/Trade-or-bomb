import { describe, expect, it } from 'vitest';
import { animalTrunk } from '../src/animal-art';
import { type Herd, SPECIES, wander } from '../src/animals';
import type { Block } from '../src/herd-bounds';
import { type Body, HerdRoom } from '../src/herd-room';
import { HerdWalk } from '../src/herd-walk';
import { roam, standingIn, wayRound, type Yard, yardOf } from '../src/herd-way';

// Cells from the herd's own: two buildings, one of them right beside it.
const BUILT = [{ c: 1, r: -1, w: 2, h: 2 }, { c: -3, r: 1, w: 2, h: 3 }];
const stands = (c: number, r: number) => BUILT.some((b) => c >= b.c && r >= b.r && c < b.c + b.w && r < b.r + b.h);
/** Whether a place (from the middle of the herd's cell) is within walls. */
const walled = (x: number, y: number) => BUILT.some((b) => x > b.c - 0.4 && y > b.r - 0.4 && x < b.c + b.w - 0.6 && y < b.r + b.h - 0.6);
const land = () => true;
const REACH = 2.4;
const herds = Array.from({ length: 24 }, (_, n): Herd => ({ sx: 300 + n * 7, sy: 90 + n, col: 0, row: 0, species: 1 + (n % 8), size: SPECIES[1 + (n % 8)].herd[1] }));
const awake = () => 0;

describe('wild herds go round buildings', () => {
  it('in the open they go as ever', () => {
    expect(yardOf(herds[0], () => false, land)).toBeNull();
    expect(roam(herds[0], 2, 500, REACH, awake, null)).toEqual(wander(herds[0].sx, herds[0].sy, 2, 500, REACH, 0, herds[0].size));
  });

  it('none is ever in a wall, nor jumps', () => {
    let before = 0;
    for (const herd of herds) {
      const yard = yardOf(herd, stands, land)!;
      for (let k = 0; k < herd.size; k++) {
        let last: { x: number; y: number } | null = null;
        for (let s = 0; s < 300; s += 0.25) {
          const rest = (t: number) => Math.max(0, Math.min(1, (t - 150) / 60));
          const at = roam(herd, k, s, REACH, rest, yard);
          const open = wander(herd.sx, herd.sy, k, s, REACH, rest(s), herd.size);
          if (walled(open.x, open.y)) before++;
          expect(walled(at.x, at.y)).toBe(false);
          if (last) expect(Math.hypot(at.x - last.x, at.y - last.y)).toBeLessThan(0.6);
          last = at;
        }
      }
    }
    expect(before).toBeGreaterThan(1000);
  });

  it('they keep to their side of a wall with no way round it', () => {
    const yard = yardOf(herds[1], (c) => c === 1, land)!;
    for (let s = 0; s < 400; s += 1) for (let k = 0; k < 4; k++) expect(roam(herds[1], k, s, REACH, awake, yard).x).toBeLessThan(0.5);
  });

  it('a way goes round, not through', () => {
    const yard = yardOf(herds[2], stands, land)!;
    const way = wayRound(yard, [0, 0], [3.2, 0]);
    expect(way.length).toBeGreaterThan(2);
    for (let i = 1; i < way.length; i++) for (let g = 0; g <= 1; g += 0.02) expect(walled(way[i - 1][0] + (way[i][0] - way[i - 1][0]) * g, way[i - 1][1] + (way[i][1] - way[i - 1][1]) * g)).toBe(false);
  });

  it('as drawn, no part of a body is in a wall', () => {
    const blocks: Block[] = BUILT.map((b) => ({ x0: b.c - 0.4, y0: b.r - 0.4, x1: b.c + b.w - 0.6, y1: b.r + b.h - 0.6 }));
    let seen = 0;
    let out = 0;
    for (const herd of herds.slice(0, 8)) {
      const yard = yardOf(herd, stands, land)!;
      const [walk, room] = [new HerdWalk(), new HerdRoom()];
      const trunk = animalTrunk(herd.species, 0, 1);
      for (let s = 0; s < 120; s += 1 / 15) {
        const bodies = walk.herd('h', herd.size, new Set(), (k) => roam(herd, k, s, REACH, awake, yard), s).map((b): Body => ({ ...b, name: `${b.k}`, trunk, field: null, blocks }));
        room.makeRoom(bodies, s);
        for (const b of bodies) {
          seen++;
          expect(walled(b.x, b.y)).toBe(false);
          if ([trunk.back, 0, trunk.front].some((d) => walled(b.x + Math.cos(b.turn) * d, b.y + Math.sin(b.turn) * d))) out++;
        }
      }
    }
    expect(out / seen).toBeLessThan(0.001);
  });

  it('when a building goes up on its place, one walks out of the way', () => {
    const [herd, walk] = [herds[3], new HerdWalk()];
    const now: Yard = yardOf(herd, stands, land)!;
    const last = new Map<number, { x: number; y: number }>();
    for (let s = 0; s < 60; s += 1 / 30) {
      const yard = s < 20 ? null : now;
      for (const b of walk.herd('h', herd.size, new Set(), (k) => roam(herd, k, s, REACH, awake, yard), s)) {
        const was = last.get(b.k);
        if (was) expect(Math.hypot(b.x - was.x, b.y - was.y)).toBeLessThan(0.3);
        last.set(b.k, b);
      }
    }
    for (const b of last.values()) expect(walled(b.x, b.y)).toBe(false);
  });
});

it('the hall stands in their way, open land does not', () => {
  const at = standingIn(null);
  expect(at(0, 0)).toBe(true);
  expect(at(5, 5)).toBe(false);
});
