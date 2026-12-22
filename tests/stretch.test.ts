import { describe, expect, it } from 'vitest';
import { stretch } from '../src/stretch';
import { applyWork, layoutOf, workAnchor, WORK_MAX, type ZoneGrid, zoneIndex } from '../src/zones';

// Working buildings of 1 × 1 to 9 × 9 cells, stretched out while they are placed.

const one = { x0: 0, y0: 0, x1: 0, y1: 0 };
const open = () => true;

describe('stretching a working building', () => {
  it('starts as one cell and grows the way it is pulled, nine cells at most', () => {
    expect(stretch(one, 0, 0, open)).toEqual({ span: one, limits: [] });
    expect(stretch(one, 3, 0, open)).toEqual({ span: { ...one, x1: 3 }, limits: [{ side: 1, at: 8 }] });
    expect(stretch(one, -20, 0, open)).toEqual({ span: { ...one, x0: -8 }, limits: [{ side: 3, at: -8 }] });
    expect(stretch(one, 1, -6, open)).toEqual({ span: { x0: 0, y0: -6, x1: 1, y1: 0 }, limits: [{ side: 1, at: 8 }, { side: 0, at: -8 }] });
  });

  it('stops where it cannot go on, and says so', () => {
    // A wall four cells east, and one cell further down three cells east.
    const ok = (x: number, y: number) => x < 4 && !(x === 3 && y === 2);
    expect(stretch(one, 7, 0, ok)).toEqual({ span: { ...one, x1: 3 }, limits: [{ side: 1, at: 3 }] });
    expect(stretch(one, 7, 5, ok)).toEqual({ span: { x0: 0, y0: 0, x1: 3, y1: 1 }, limits: [{ side: 1, at: 3 }, { side: 2, at: 1 }] });
    expect(stretch(one, 1, 5, ok)).toEqual({ span: { x0: 0, y0: 0, x1: 1, y1: 5 }, limits: [{ side: 1, at: 2 }, { side: 2, at: 8 }] });
  });

  it('put down already, a side is pulled out from it, or pushed in', () => {
    // 3 × 2, taken hold of at its east side.
    const put = { x0: -2, y0: 0, x1: 0, y1: 1 };
    expect(stretch(put, 2, 0, open).span).toEqual({ ...put, x1: 2 });
    expect(stretch(put, -1, 0, open)).toEqual({ span: { ...put, x1: -1 }, limits: [{ side: 1, at: 6 }] });
    // Past its far side it goes on that way.
    expect(stretch(put, -4, 0, open).span).toEqual({ ...put, x0: -4 });
    // Its middle: nothing moves until the drag is past a side.
    const mid = { x0: -1, y0: -1, x1: 1, y1: 1 };
    expect(stretch(mid, 1, 0, open)).toEqual({ span: mid, limits: [] });
    expect(stretch(mid, 3, 0, open).span).toEqual({ ...mid, x1: 3 });
  });
});

describe('working buildings of any size on the grid', () => {
  const hall = { key: '27_13', col: 1000, row: 500 };
  const at = (col: number, row: number) => zoneIndex(hall, col, row);
  const put = (zones: ZoneGrid | null, col: number, row: number, w: number, h: number, kind: 'mill' | 'farm' | 'sawmill') => {
    const out = applyWork(zones, hall, col, row, w, h, 2, () => 1, kind)!;
    out[at(col, row)] = workAnchor(kind, true, 2);
    return out;
  };

  it('take up to nine cells each way, side by side too', () => {
    expect(WORK_MAX).toBe(9);
    let zones = put(null, 1002, 502, 9, 9, 'mill');
    zones = put(zones, 1002, 495, 2, 7, 'farm');
    zones = put(zones, 1004, 495, 7, 7, 'sawmill');
    zones = put(zones, 1001, 502, 1, 1, 'farm');
    const read = layoutOf(zones).buildings.map((b) => [b.kind, b.w, b.h, b.cells.length]);
    expect(read).toHaveLength(4);
    expect(read).toEqual(expect.arrayContaining([['mill', 9, 9, 81], ['farm', 2, 7, 14], ['sawmill', 7, 7, 49], ['farm', 1, 1, 1]]));
    expect(applyWork(null, hall, 1002, 495, 10, 1, 2, () => 1, 'mill')).toBeNull();
  });

  it('a pier as long as that too', () => {
    // Water from column 1003 on.
    const sea = (col: number) => (col >= 1003 ? 0 : 1);
    const zones = applyWork(null, hall, 1003, 503, 9, 4, 3, sea, 'port')!;
    expect(layoutOf(zones).buildings[0]).toMatchObject({ kind: 'port', w: 9, h: 4, shore: 3 });
  });
});
