import { describe, expect, it } from 'vitest';
import { animalSize, animalTrunk } from '../src/animal-art';
import { CAMEL, COW, GOAT, HORSE, LLAMA, MUSKOX, REINDEER, SHEEP } from '../src/animals';
import { WALL_THICK } from '../src/buildings';
import { type Block, keepOut, LINE, type Stance } from '../src/herd-bounds';
import { type Body, HerdRoom } from '../src/herd-room';
import { type Handler, HerdWalk } from '../src/herd-walk';
import { middleOf, type Pasture } from '../src/pasture';

const KINDS = [COW, HORSE, GOAT, CAMEL, MUSKOX, REINDEER, SHEEP, LLAMA];
const farm = { dc: 0, dr: 0, w: 2, h: 2 };
const AROUND = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const inFarm = (c: number, r: number) => c >= 0 && r >= 0 && c < farm.w && r < farm.h;

/** A pasture of the cells given (column, row, whether a feeder), by a farm of 2 × 2 cells: those within it are inside. */
function pasture(list: [number, number, boolean?][], gate: Pasture['gate'] = null): Pasture {
  const cells = list.map(([dc, dr, feeder], i) => ({ i, dc, dr, k: inFarm(dc, dr) ? dr * farm.w + dc : -1, feeder: !!feeder, n: 0 }));
  const beside = cells.map((c) => AROUND.map(([x, y]) => cells.findIndex((o) => o.dc === c.dc + x && o.dr === c.dr + y)));
  return { farm: 400, key: 400, n: 0, cells, beside, gate, apart: [] };
}

/** Whether a point is on the ground between the fence and the walls, give or take a hair. */
function free(p: Pasture, x: number, y: number, slack = 0.012): boolean {
  const has = (c: number, r: number) => p.cells.some((o) => o.dc === c && o.dr === r);
  return p.cells.some(({ dc, dr, k }) => {
    const [n, e, s, w] = AROUND.map(([ax, ay], side) => {
      const [c, r] = [dc + ax, dr + ay];
      if (has(c, r)) return 0;
      if (k >= 0) return inFarm(c, r) ? 0 : 0.1 + WALL_THICK;
      return inFarm(c, r) ? (side ? -0.1 : 0) : LINE[side];
    });
    return x >= dc + w - slack && x <= dc + 1 - e + slack && y >= dr + n - slack && y <= dr + 1 - s + slack;
  });
}

/** The edge of a body all round. */
function outline({ x, y, turn, trunk: t }: Stance): [number, number][] {
  const out: [number, number][] = [];
  for (let n = 0; n <= 4; n++) {
    const along = t.back + ((t.front - t.back) * n) / 4;
    for (let a = 0; a < 12; a++) {
      const way = (a * Math.PI) / 6;
      out.push([x + Math.cos(turn) * along + Math.cos(way) * t.r, y + Math.sin(turn) * along + Math.sin(way) * t.r]);
    }
  }
  return out;
}

const PLACES: [string, Pasture, number][] = [
  ['one cell by the wall', pasture([[2, 0]]), 3],
  ['round the corner of the farm', pasture([[2, 0], [2, 1], [2, 2], [1, 2], [0, 2], [3, 1]]), 9],
  ['inside and outside', pasture([[1, 0], [1, 1], [2, 0], [2, 1], [3, 0], [3, 1, true]]), 10],
  ['inside only', pasture([[0, 0], [1, 0], [0, 1, true]]), 6],
];

describe.each(PLACES)('a pasture %s', (_name, p, n) => {
  it.each(KINDS)('has all of each animal of kind %i on it', (species) => {
    const [walk, room] = [new HerdWalk(), new HerdRoom()];
    let halves = 0;
    let seen = 0;
    let out = 0;
    for (let s = 0; s < 60; s += 1 / 15) {
      const pad = { anchor: 400, species, grown: n, young: [0, 0.5], pasture: p, farm, door: [1, 1.83] as [number, number], rest: Math.max(0, Math.min(1, (s - 40) / 10)) };
      const bodies = walk.town('a', 0, 0, [pad], [], 3000 + s).map((b): Body => ({ ...b, trunk: animalTrunk(species, 0, animalSize(b.grown)), field: b.pasture && { pasture: b.pasture, col: 0, row: 0, farm } }));
      room.makeRoom(bodies, 3000 + s);
      for (const b of bodies) {
        const edge = outline(b);
        seen++;
        if (!edge.every(([x, y]) => free(p, x, y, 0.03))) out++;
        // One that is not on its way through an opening does not stand in it.
        const within = edge.filter(([x, y]) => x > 0.1 && y > 0.1 && x < 1.9 && y < 1.9).length;
        if (b.stays && within > 8 && within < edge.length - 8) halves++;
      }
    }
    expect(out).toBe(0);
    expect(halves / seen).toBeLessThan(0.01);
  });
});

it.each(KINDS)('one of kind %i brought in comes through the gate, not through the fence', (species) => {
  const p = pasture([[2, 0], [2, 1], [3, 0], [3, 1]], { at: 3, side: 1 });
  const [walk, room] = [new HerdWalk(), new HerdRoom()];
  const pad = (grown: number) => ({ anchor: 400, species, grown, young: [], pasture: p, farm, door: [1, 1.83] as [number, number], rest: 0 });
  let out = 0;
  let seen = 0;
  let last: Stance | null = null;
  for (let s = 0; s < 25; s += 1 / 30) {
    const there = s > 7;
    const [mx, my] = middleOf(p.cells[3]);
    const man: Handler = { id: 1, x: Math.max(mx, 8 - s), y: my, inside: 0, ...(there ? {} : { lead: species }) };
    const bodies = walk.town('a', 0, 0, [pad(there ? 1 : 0)], [man], 100 + s).map((b): Body => ({ ...b, trunk: animalTrunk(species, 0, 1), field: b.pasture && { pasture: b.pasture, col: 0, row: 0, farm } }));
    room.makeRoom(bodies, 100 + s);
    for (const b of bodies) {
      seen++;
      if (last) expect(Math.hypot(b.x - last.x, b.y - last.y)).toBeLessThan(0.12);
      if (!outline(b).every(([x, y]) => free(p, x, y, 0.03) || x > 4 - LINE[1] - 0.05 || Math.abs(y - my) < 0.24)) out++;
      last = { ...b };
    }
  }
  expect(out / seen).toBeLessThan(0.02);
  expect(last!.x).toBeLessThan(4);
});

it.each(KINDS)('one of kind %i with a carrier stays out of the buildings it goes by', (species) => {
  const mill: Block = { x0: 0.1, y0: 0.1, x1: 1.9, y1: 1.9 };
  for (const [x, y, turn] of [[2.05, 1, 0], [2.1, 1, Math.PI], [1, -0.1, Math.PI / 2], [2, 2, -2.3]]) {
    const one: Stance = { x, y, turn, trunk: animalTrunk(species, 0, 1) };
    keepOut(one, [mill], 30);
    expect(outline(one).every(([ox, oy]) => ox < 0.11 || oy < 0.11 || ox > 1.89 || oy > 1.89)).toBe(true);
  }
});
