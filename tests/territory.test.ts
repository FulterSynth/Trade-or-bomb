import { describe, expect, it } from 'vitest';
import {
  ADMIN_NICK,
  CHUNK_COLS,
  CHUNK_ROWS,
  CLAIM_CHUNK,
  GRID_COLS,
  HALL_SIZE,
  MIN_HALL_DIST2,
  TERRITORY_R2,
  TERRITORY_RADIUS,
} from '../src/config';
import { COUNTRY_COLORS, hexToRgb, hslHex } from '../src/colors';
import { emailToNick, nickToEmail } from '../src/nick';
import {
  type Hall,
  type MapLookup,
  claimChunk,
  hallAt,
  hallDist2,
  inDisc,
  ownerOf,
  placementProblem,
  wrapDx,
} from '../src/territory';

const flat: MapLookup = { code: () => 1, isDetailed: () => true };

function hall(col: number, row: number, uid = 'u'): Hall {
  const { cx, cy, key } = claimChunk(col, row);
  return { key, uid, col, row, cx, cy };
}

describe('territory', () => {
  it('gives a town hall 9×9 cells and land 16 cells around it', () => {
    expect(HALL_SIZE).toBe(9);
    expect(TERRITORY_RADIUS).toBe(16);
    const h = { col: 1000, row: 500 };
    expect(inDisc(h, 1016, 500)).toBe(true);
    expect(inDisc(h, 1000, 484)).toBe(true);
    expect(inDisc(h, 1017, 500)).toBe(false);
    expect(inDisc(h, 1012, 512)).toBe(false); // 12² + 12² = 288 > 272
    expect(TERRITORY_R2).toBe(272);
  });

  it('wraps distances around the date line', () => {
    expect(wrapDx(GRID_COLS - 3)).toBe(-3);
    expect(hallDist2({ col: 2, row: 10 }, { col: GRID_COLS - 2, row: 10 })).toBe(16);
  });

  it('gives water no owner, and finds the owner of land', () => {
    const halls = [hall(1000, 500, 'a')];
    expect(ownerOf(halls, 1010, 505, true)?.uid).toBe('a');
    expect(ownerOf(halls, 1010, 505, false)).toBeNull();
    expect(ownerOf(halls, 1030, 505, true)).toBeNull();
  });

  it('finds the hall standing on a cell', () => {
    const halls = [hall(1000, 500, 'a')];
    expect(hallAt(halls, 1004, 496)?.uid).toBe('a');
    expect(hallAt(halls, 1005, 500)).toBeNull();
  });

  it('keeps territories of neighbours from ever touching', () => {
    const r = TERRITORY_RADIUS + 1;
    for (let dy = 0; dy <= 2 * r; dy++) {
      for (let dx = 0; dx <= 2 * r; dx++) {
        if (dx * dx + dy * dy < MIN_HALL_DIST2) continue;
        const a = { col: 0, row: 0 };
        const b = { col: dx, row: dy };
        for (let y = -r; y <= r; y++) {
          for (let x = -r; x <= r; x++) {
            if (inDisc(a, x, y) && inDisc(b, x, y)) throw new Error(`overlap at offset ${dx},${dy}`);
          }
        }
      }
    }
    // Any two halls farther apart than one claim chunk are far enough apart,
    // so the database rules only need to look at the 8 chunks around a hall.
    expect(CLAIM_CHUNK * CLAIM_CHUNK).toBeGreaterThanOrEqual(MIN_HALL_DIST2);
  });

  it('accepts flat free land', () => {
    expect(placementProblem(1000, 500, [], flat)).toBeNull();
  });

  it('refuses places near the poles and the date line', () => {
    expect(placementProblem(10, 500, [], flat)).not.toBeNull();
    expect(placementProblem(GRID_COLS - 10, 500, [], flat)).not.toBeNull();
    expect(placementProblem(1000, 10, [], flat)).not.toBeNull();
    expect(placementProblem(1000, CHUNK_ROWS * CLAIM_CHUNK - 10, [], flat)).not.toBeNull();
    expect(placementProblem((CHUNK_COLS - 2) * CLAIM_CHUNK, 500, [], flat)).toBeNull();
  });

  it('needs flat, loaded land under the whole hall', () => {
    const at = (bad: number, value: number) => ({
      code: (c: number, r: number) => (c === 1004 && r === 504 ? bad : 1),
      isDetailed: (c: number, r: number) => !(c === 996 && r === 496) || value === 1,
    });
    expect(placementProblem(1000, 500, [], at(0, 1))).toMatch(/вода/);
    expect(placementProblem(1000, 500, [], at(5, 1))).toMatch(/гори/);
    expect(placementProblem(1000, 500, [], at(2, 0))).toMatch(/довантажується/);
    expect(placementProblem(1000, 500, [], at(3, 1))).toBeNull(); // tundra is fine
  });

  it('refuses a place in a taken chunk or too close to a neighbour', () => {
    // Opposite corners of one claim chunk: far enough apart, but one hall per chunk.
    const corner = hall(27 * CLAIM_CHUNK, 13 * CLAIM_CHUNK);
    expect(hallDist2(corner, { col: corner.col + 35, row: corner.row + 35 })).toBeGreaterThan(MIN_HALL_DIST2);
    expect(placementProblem(corner.col + 35, corner.row + 35, [corner], flat)).not.toBeNull();
    expect(placementProblem(corner.col + 36, corner.row + 35, [corner], flat)).toBeNull();

    const halls = [hall(1000, 500)];
    expect(placementProblem(1030, 500, halls, flat)).not.toBeNull();
    expect(placementProblem(1023, 523, halls, flat)).not.toBeNull();
    expect(placementProblem(1034, 500, halls, flat)).toBeNull();
  });
});

describe('country colours', () => {
  it('offers a large palette of distinct #rrggbb colours the database accepts', () => {
    expect(COUNTRY_COLORS.length).toBe(72);
    for (const { hex, name } of COUNTRY_COLORS) {
      expect(hex).toMatch(/^#[0-9a-f]{6}$/);
      expect(name.length).toBeGreaterThan(2);
    }
    expect(new Set(COUNTRY_COLORS.map((c) => c.hex)).size).toBe(72);
  });

  it('converts colours', () => {
    expect(hslHex(0, 100, 50)).toBe('#ff0000');
    expect(hslHex(120, 100, 25)).toBe('#008000');
    expect(hexToRgb('#ff8000')).toEqual([1, 128 / 255, 0]);
  });
});

describe('admin', () => {
  it('recognises the admin from the technical e-mail', () => {
    expect(emailToNick(nickToEmail(ADMIN_NICK))).toBe(ADMIN_NICK.toLowerCase());
    expect(emailToNick(nickToEmail('Максим'))).toBe('максим');
    expect(emailToNick('someone@example.com')).toBe('');
  });
});
