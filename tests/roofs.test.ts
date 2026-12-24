import { expect, it } from 'vitest';
import { animalTrunk } from '../src/animal-art';
import { CAMEL, COW, GOAT, HORSE, LLAMA, MUSKOX, REINDEER, SHEEP } from '../src/animals';
import { type Roof, roofsOver, showsUnder } from '../src/roofs';

/** A farm of 2 × 2 cells, open onto its pasture by its north-east cell, its door in the middle of the south wall. */
const farm: Roof = { x: 0.1, y: 0.1, w: 1.8, h: 1.8, ways: [{ x: 1, y: 1.83, reach: 0.3 }, { x: 2, y: 0.5, reach: 0.5 }] };
const KINDS = [COW, HORSE, GOAT, CAMEL, MUSKOX, REINDEER, SHEEP, LLAMA];
const one = (species: number, x: number, y: number, turn = 0) => ({ x, y, turn, trunk: animalTrunk(species, 0, 1) });

it.each(KINDS)('lays the roof over an animal of kind %i that reaches under it from outside', (species) => {
  for (const b of [one(species, 2.05, 1.5, Math.PI), one(species, -0.05, 1, 0), one(species, 1, 0.02, Math.PI / 2), one(species, 1, 2, -Math.PI / 2)]) {
    expect(showsUnder([farm], b)).toBe(true);
    expect(roofsOver([farm], [b])).toEqual([farm]);
  }
  expect(roofsOver([farm], [one(species, 3, 1)])).toEqual([]);
});

it.each(KINDS)('shows an animal of kind %i that is indoors only where it comes out by an opening or the door', (species) => {
  expect(showsUnder([farm], one(species, 1, 1))).toBe(false);
  // Out by the opening, head first and hind quarters first.
  expect(showsUnder([farm], one(species, 1.85, 0.5))).toBe(true);
  expect(showsUnder([farm], one(species, 1.85, 0.5, Math.PI))).toBe(true);
  expect(showsUnder([farm], one(species, 1, 1.85, Math.PI / 2))).toBe(true);
  // Not through a wall.
  expect(showsUnder([farm], one(species, 1.85, 1.5))).toBe(false);
  expect(showsUnder([farm], one(species, 0.15, 0.5, Math.PI))).toBe(false);
});
