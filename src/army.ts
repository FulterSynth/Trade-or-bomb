// Barracks and their soldiers: how many each barracks wants (its cells in
// staff/, as workers of a working building), and what the soldiers do about
// raids (see raids in people.ts and game-ui.ts): one of them runs to each
// robbed cell, nothing more is given away while they are at it, and once
// the thieves come they are driven off.

import { isDoomed } from './sites';
import type { Jobs } from './work';
import type { Layout } from './zones';

/** How near a robbed cell (cells) its guard stands, and how near it thieves must come to be driven off. */
export const GUARD_NEAR = 2.2;
export const THIEF_NEAR = 4;
/** Soldiers run to a robbed cell this much faster than people walk. */
export const RUN = 1.6;
/** A guard drives off thieves nobody saw come (their country is not shown here) once they had the time to: this many seconds, and one more for each cell of the way. */
export const UNSEEN = 20;

/** A country robbed: who robs it, and the cell of its square they take from. */
export interface Alarm {
  id: string;
  cell: number;
}

/** Soldiers wanted in each barracks that stands (by its north-west cell), those marked to pull down left out. */
export function garrisons(layout: Layout, staff: ReadonlyMap<number, number> | null | undefined, doomed: ((i: number) => boolean) | null): Map<number, number> {
  const out = new Map<number, number>();
  for (const b of layout.buildings) {
    if (b.kind !== 'barracks' || b.planned || isDoomed(b, doomed)) continue;
    const want = staff?.get(b.anchor) ?? 0;
    if (want > 0) out.set(b.anchor, want);
  }
  return out;
}

/** The jobs a country's player shared out, with the soldiers its barracks want. */
export function withArmy(jobs: Partial<Jobs> | null, posts: ReadonlyMap<number, number>): Partial<Jobs> | null {
  let army = 0;
  for (const n of posts.values()) army += n;
  return army ? { ...jobs, army } : jobs;
}

/** What a guard makes of a raid: nobody is there to stop it, someone runs there, or they stand by the cell. */
export type Watch = 'none' | 'coming' | 'there';

/** Whether a guard by the robbed cell drives the thieves off now: `near` how far the nearest thief is from it (null when their country is not shown here), `way` how far the thieves' town hall is, `age` how long the raid has gone on (seconds). */
export const drivesOff = (near: number | null, way: number, age: number): boolean => (near !== null && near <= THIEF_NEAR) || age >= UNSEEN + way * (near === null ? 1 : 3);
