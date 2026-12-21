import { describe, expect, it } from 'vitest';
import { cellAt } from '../src/routes';
import { POTATO, SEED, totalOf } from '../src/items';
import { Town, type TownData } from '../src/people';
import { potatoLand, wildPotato, wildWheat } from '../src/trees';
import { ZONE_CELLS } from '../src/zones';

// Wild potatoes grow only where they grow wild on Earth (the Americas); a
// worker digs them as wild wheat is gathered, a potato a plant, and they go
// to a bakery's oven before anybody eats them.

const T0 = 1_800_000_000_000;
const OLD = T0 - 3_600_000;
const CELL = 0.003125;
const colOf = (lon: number) => Math.floor((lon + 180) / CELL);
const rowOf = (lat: number) => Math.floor((90 - lat) / CELL);

function run(town: Town, from: number, seconds: number): number {
  let now = from;
  for (let k = 0; k < seconds * 10; k++) {
    now += 100;
    town.advance(now);
  }
  return now;
}

describe('wild potatoes', () => {
  it('grow in the Andes and Mexico, not in Ukraine, Africa or Asia', () => {
    expect(potatoLand(colOf(-72), rowOf(-13))).toBe(true); // Peru
    expect(potatoLand(colOf(-103), rowOf(20))).toBe(true); // Mexico
    expect(potatoLand(colOf(-60), rowOf(-33))).toBe(true); // Argentina
    expect(potatoLand(colOf(25), rowOf(51))).toBe(false); // Ukraine
    expect(potatoLand(colOf(30), rowOf(0))).toBe(false); // Africa
    expect(potatoLand(colOf(100), rowOf(30))).toBe(false); // China
    expect(potatoLand(colOf(-90), rowOf(45))).toBe(false); // North of the US
    // In potato land some wild patches are potatoes, some wheat.
    let potato = 0;
    let wheat = 0;
    for (let c = 0; c < 400; c++)
      for (let r = 0; r < 400; r++) {
        const col = colOf(-72) + c;
        const row = rowOf(-13) + r;
        if (!wildWheat(col, row, 1, 0)) continue;
        if (wildPotato(col, row)) potato++;
        else wheat++;
      }
    expect(potato).toBeGreaterThan(50);
    expect(wheat).toBeGreaterThan(50);
  });

  it('are dug when marked, a potato a plant, and they are not seed', () => {
    // A hall in the Peruvian highlands with wild potatoes near it.
    let hall: { key: string; col: number; row: number } | null = null;
    let town!: Town;
    let data!: TownData;
    let cells: number[] = [];
    for (let k = 0; k < 60 && !hall; k++) {
      const col = colOf(-72) + k * 40;
      const row = rowOf(-13);
      const h = { key: `${Math.floor(col / 36)}_${Math.floor(row / 36)}`, col, row };
      const probe = { zones: new Uint8Array(ZONE_CELLS), jobs: { work: 2 }, founded: OLD, felled: new Uint8Array(ZONE_CELLS), items: null, staff: null } satisfies TownData;
      data = probe;
      const felled = (index: number, grown: number) => {
        const next = (data.felled ?? new Uint8Array(ZONE_CELLS)).slice();
        if (next[index] >= grown) return;
        next[index]++;
        data = { ...data, felled: next };
        town.sync(data, 0);
      };
      town = new Town(h, true, () => 1, () => {}, { grown: () => 0, felled }, {
        onGather: (grid) => {
          data = { ...data, gather: grid };
          town.sync(data, 0);
        },
      });
      town.sync(probe, 0);
      cells = [];
      for (let i = 0; i < ZONE_CELLS && cells.length < 2; i++) {
        const res = town.resourceAt(i);
        if (res.wild && res.potato && Math.hypot(...cellAt(i)) < 10) cells.push(i);
      }
      if (cells.length === 2) hall = h;
    }
    expect(hall).not.toBeNull();
    const plants = cells.map((i) => town.resourceAt(i).tufts);
    const gather = new Uint8Array(ZONE_CELLS);
    for (const i of cells) gather[i] = SEED;
    data = { ...data, gather };
    town.sync(data, 0);
    const now = run(town, T0, 240);
    const view = town.view(now);
    const potatoes = totalOf(view.items, POTATO) + view.walkers.filter((w) => w.load === POTATO).length;
    expect(potatoes).toBe(plants[0] + plants[1]);
    expect(totalOf(view.items, SEED)).toBe(0);
    expect(town.raw).toBe(totalOf(view.items, POTATO));
    expect(town.bread).toBe(0);
  });
});
