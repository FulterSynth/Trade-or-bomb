import { describe, expect, it } from 'vitest';
import { fight, FIELD_FROM, groundText, postsRound, seenAt, type Fighter } from '../src/battle';
import { type City, Land, wayBetween } from '../src/march';
import { SPEAR, SWORD } from '../src/items';
import { doneAt, encodeFates, encodeFighters, figuresOf, homeAt, readBattle } from '../src/war';
import { HOME_BIG, HOME_PART, layoutOf, PASTURE, ZONE_CELLS, zoneIndex } from '../src/zones';

const hall = { key: '1_1', col: 1000, row: 1000 };
/** Rows of homes round the hall with streets one cell wide between them. */
function builtUp(): Uint8Array {
  const z = new Uint8Array(ZONE_CELLS);
  for (let y = -13; y <= 11; y += 3)
    for (let x = -13; x <= 11; x += 3) {
      if ((Math.abs(x + 0.5) < 5 && Math.abs(y + 0.5) < 5) || Math.hypot(Math.abs(x + 0.5) + 0.5, Math.abs(y + 0.5) + 0.5) > 15.5) continue;
      for (const [dx, dy] of [[1, 0], [0, 1], [1, 1]]) z[zoneIndex(hall, hall.col + x + dx, hall.row + y + dy)] = HOME_PART;
      z[zoneIndex(hall, hall.col + x, hall.row + y)] = HOME_BIG;
    }
  return z;
}
const zones = builtUp();
const cities: City[] = [
  { dc: 0, dr: 0, zones },
  { dc: 45, dr: 10, zones },
  { dc: 90, dr: 20, zones },
];
const land = new Land(cities, () => 1);
const inWall = (x: number, y: number) => land.cost(Math.floor(x), Math.floor(y)) === 0;
const men = (n: number, arm: number, first: number): Fighter[] => Array.from({ length: n }, (_, k) => ({ id: first + k, hp: 100, arm, x: 0.5 + (k % 5) - 2, y: 3.5, leads: k === 0 }));

describe('an army on its way', () => {
  it('has homes standing in it, or this tests nothing', () => {
    expect(layoutOf(zones).buildings.filter((b) => b.kind === 'home').length).toBeGreaterThan(15);
    let crossed = 0;
    for (let k = 0; k <= 900; k++) if (inWall(90 * (k / 900), 20 * (k / 900))) crossed++;
    expect(crossed).toBeGreaterThan(50);
  });

  it('goes round every building between two places', () => {
    const line = wayBetween(land, [90.5, 23.5], [0.5, 3.5]);
    for (let i = 1; i < line.length; i++)
      for (let k = 0; k <= 40; k++) expect(inWall(line[i - 1][0] + ((line[i][0] - line[i - 1][0]) * k) / 40, line[i - 1][1] + ((line[i][1] - line[i - 1][1]) * k) / 40)).toBe(false);
  });

  it('goes round water where that is not far, and over it where there is no other way', () => {
    const lake = new Land([], (c, r) => (Math.abs(c - 25) < 5 && Math.abs(r) < 10 ? 0 : 1));
    const line = wayBetween(lake, [0.5, 0.5], [50.5, 0.5]);
    expect(Math.max(...line.map(([, y]) => Math.abs(y)))).toBeGreaterThanOrEqual(9);
    const sea = new Land([], (c) => (c > 100 && c < 900 ? 0 : 1));
    expect(wayBetween(sea, [0.5, 0.5], [1000.5, 0.5]).at(-1)).toEqual([1000.5, 0.5]);
  });

  it('never has anybody in a wall: marching, fighting, staying and going home', () => {
    const T0 = 1_790_000_000_000;
    const [army, foes] = [men(24, SWORD, 1), men(6, SPEAR, 100)];
    const ground = groundText(zones);
    const gap = { dx: 90, dy: 20 };
    const c = fight(army, foes, ground, Math.atan2(gap.dy, gap.dx), false, 'x');
    const raw = { u: 'a', f: '1_1', v: 'b', h: '2_2', s: T0, m: 60_000, a: encodeFighters(army), d: encodeFighters(foes), g: ground, e: encodeFates(c) };
    let walls = 0;
    let seen = 0;
    const look = (b: NonNullable<ReturnType<typeof readBattle>>, from: number, to: number, step: number, stay: Parameters<typeof figuresOf>[3] = null) => {
      for (let t = from; t < to; t += step)
        for (const f of figuresOf(b, gap, t, stay, land)) {
          seen++;
          if ([-0.1, 0.1].every((d) => inWall(f.x + d, f.y) && inWall(f.x, f.y + d))) walls++;
        }
    };
    const b = readBattle('x', raw)!;
    look(b, T0, doneAt(b), 500);
    look(b, doneAt(b), homeAt(b), 500);
    const posts = postsRound(ground);
    const stays = readBattle('y', { ...raw, k: 1, d: undefined, g: undefined, e: undefined })!;
    look(stays, T0 + 60_000, T0 + 300_000, 700, { posts, from: 0, gone: new Set() });
    const back = readBattle('y', { ...raw, k: 1, d: undefined, g: undefined, e: undefined, z: T0 + 100_000 })!;
    look(back, T0 + 100_000, T0 + 170_000, 500, { posts, from: 0, gone: new Set() });
    expect(seen).toBeGreaterThan(5000);
    expect(walls).toBe(0);
  });

  it('moves without leaps', () => {
    const T0 = 1_790_000_000_000;
    const b = readBattle('z', { u: 'a', f: '1_1', v: 'b', h: '2_2', s: T0, m: 60_000, a: encodeFighters(men(24, SWORD, 1)) })!;
    let last = figuresOf(b, { dx: 90, dy: 20 }, T0, null, land);
    let most = 0;
    for (let t = T0 + 100; t < T0 + 60_000; t += 100) {
      const now = figuresOf(b, { dx: 90, dy: 20 }, t, null, land);
      now.forEach((f, k) => (most = Math.max(most, Math.hypot(f.x - last[k].x, f.y - last[k].y))));
      last = now;
    }
    // About 100 cells in 60 seconds.
    expect(most).toBeLessThan(0.8);
  });

  it('fights round fences and water too', () => {
    const z = new Uint8Array(ZONE_CELLS);
    for (let y = -8; y <= 8; y++) for (let x = 6; x <= 8; x++) z[zoneIndex(hall, hall.col + x, hall.row + y)] = PASTURE;
    const c = fight(men(6, SWORD, 1), men(3, SPEAR, 50), groundText(z, (_, dr) => (dr < -9 ? 0 : 1)), 0, false, 'f');
    expect(FIELD_FROM).toBeGreaterThan(16);
    for (let t = 0; t < c.seconds; t += 0.5)
      for (let k = 0; k < 9; k++) {
        const { x, y } = seenAt(c, k, t);
        expect(x >= 6 && x < 9 && Math.abs(y - 0.5) < 8.4).toBe(false);
      }
  });
});
