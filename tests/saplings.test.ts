import { describe, expect, it } from 'vitest';
import { type GatherGrid, REACH_CELLS, SAPLINGS_MARK } from '../src/gather';
import { noGrove } from '../src/grove';
import { FIR_LOG, FIR_SAPLING, isSapling, LOG, OAK_SAPLING, PALM_LOG, PALM_SAPLING, STACK, thingsOn, totalOf } from '../src/items';
import { catchUp } from '../src/offline';
import { Town, type TownData } from '../src/people';
import { cellIndex } from '../src/routes';
import { treeKindOf, woodOfTree } from '../src/trees';
import { ZONE_CELLS, zoneIndex } from '../src/zones';

const hall = { key: '27_13', col: 1000, row: 500 };
const T0 = 1_800_000_000_000;
const OLD = T0 - 3_600_000;
const code = () => 1;
/** Two wild trees on one cell east of the hall, none elsewhere. */
const TREE = { col: 1005, row: 503 };
const treesOf = (col: number, row: number) => (col === TREE.col && row === TREE.row ? 2 : 0);
const at = (col: number, row: number) => zoneIndex(hall, col, row);
const cell = at(TREE.col, TREE.row);

/** A town whose saplings taken, felled trees and marks go straight into its data, as the database would have them. */
function liveTown(gather: GatherGrid, saplings: boolean) {
  const state = { dug: new Uint8Array(REACH_CELLS), felled: new Uint8Array(REACH_CELLS), gather: gather as GatherGrid | null };
  const data = (): TownData => ({
    zones: new Uint8Array(ZONE_CELLS),
    jobs: { work: 2 },
    founded: OLD,
    felled: state.felled,
    items: null,
    staff: null,
    woods: true,
    grove: noGrove(),
    dug: state.dug,
    saplings,
    gather: state.gather,
  });
  const town: Town = new Town(
    hall,
    true,
    code,
    () => {},
    {
      grown: treesOf,
      felled: (index) => {
        state.felled = state.felled.slice();
        state.felled[index]++;
        town.sync(data(), 0);
      },
      dug: (index) => {
        state.dug = state.dug.slice();
        state.dug[index]++;
        town.sync(data(), 0);
      },
    },
    {
      onGather: (marks) => {
        state.gather = marks;
        town.sync(data(), 0);
      },
    },
  );
  town.sync(data(), 0);
  return { town, state };
}

function run(town: Town, seconds: number): number {
  let now = T0;
  for (let k = 0; k < seconds * 10; k++) {
    now += 100;
    town.advance(now);
  }
  return now;
}

describe('taking saplings from a tree', () => {
  it('a marked cell gives three saplings a tree, of its wood; the bare trunks stand on, and the mark goes', () => {
    const gather = new Uint8Array(ZONE_CELLS);
    gather[cell] = SAPLINGS_MARK;
    const { town, state } = liveTown(gather, true);
    expect(town.saplingsAt(cell)).toBe(6);
    const now = run(town, 900);
    expect(state.dug[cell]).toBe(6);
    // Nothing felled: the trunks stand, wood to fell like any tree.
    expect(state.felled[cell]).toBe(0);
    expect(town.resourceAt(cell).trees).toBe(2);
    expect(town.saplingsAt(cell)).toBe(0);
    expect(state.gather?.[cell] ?? 0).toBe(0);
    const view = town.view(now);
    const kinds: number[] = view.walkers.filter((w) => isSapling(w.load)).map((w) => w.load);
    for (let i = 0; i < ZONE_CELLS; i++) kinds.push(...view.items.subarray(i * STACK, i * STACK + thingsOn(view.items, i)).filter(isSapling));
    expect(kinds.length).toBe(6);
    // Each of the wood of the tree it was cut from: the first tree's three, then the second's.
    const sapling = (k: number) => [OAK_SAPLING, FIR_SAPLING, PALM_SAPLING][woodIndexOf(k) - 1];
    const want = [0, 0, 0, 1, 1, 1].map(sapling).sort();
    expect(kinds.sort()).toEqual(want);
  });

  it('no more than four a cell while the server keeps a digit 0-4 a cell', () => {
    const gather = new Uint8Array(ZONE_CELLS);
    gather[cell] = SAPLINGS_MARK;
    const { town, state } = liveTown(gather, false);
    expect(town.saplingsAt(cell)).toBe(4);
    run(town, 900);
    expect(state.dug[cell]).toBe(4);
    expect(state.gather?.[cell] ?? 0).toBe(0);
  });

  it('while away, too', () => {
    const gather = new Uint8Array(REACH_CELLS);
    gather[cell] = SAPLINGS_MARK;
    const grown = new Uint8Array(REACH_CELLS);
    grown[cell] = 2;
    const after = catchUp(
      {
        zones: new Uint8Array(ZONE_CELLS),
        felled: null,
        items: null,
        staff: null,
        jobs: { work: 2 },
        people: 4,
        seed: 7,
        grown,
        flat: () => true,
        door: cellIndex(0, 2),
        gather,
        woodAt: (dc, dr, k) => woodOfTree(treeKindOf(hall.col + dc, hall.row + dr, 1, k)),
        grove: noGrove(),
        dug: new Uint8Array(REACH_CELLS),
        saplings: true,
      },
      2 * 3600,
    );
    expect(after.dug![cell]).toBe(6);
    expect(after.felled[cell]).toBe(0);
    expect(after.gather?.[cell] ?? 0).toBe(0);
    expect(totalOf(after.items, OAK_SAPLING) + totalOf(after.items, FIR_SAPLING) + totalOf(after.items, PALM_SAPLING)).toBe(6);
  });
});

/** Which wood (1 oak, 2 fir, 3 palm) tree k of the cell is of. */
function woodIndexOf(k: number): number {
  const log = woodOfTree(treeKindOf(TREE.col, TREE.row, 1, k));
  return [LOG, FIR_LOG, PALM_LOG].indexOf(log) + 1;
}
