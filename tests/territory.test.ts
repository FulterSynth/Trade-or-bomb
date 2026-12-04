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
import { hexToHsv, hexToRgb, hsvToHex, randomBorderColors } from '../src/colors';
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
  it('gives a town hall 3×3 cells and everything 16 cells around it', () => {
    expect(HALL_SIZE).toBe(3);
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

  it('finds the owner of a cell, land and water alike', () => {
    const halls = [hall(1000, 500, 'a')];
    expect(ownerOf(halls, 1010, 505)?.uid).toBe('a');
    expect(ownerOf(halls, 1016, 500)?.uid).toBe('a');
    expect(ownerOf(halls, 1030, 505)).toBeNull();
  });

  it('finds the hall standing on a cell', () => {
    const halls = [hall(1000, 500, 'a')];
    expect(hallAt(halls, 1001, 499)?.uid).toBe('a');
    expect(hallAt(halls, 1002, 500)).toBeNull();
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
      code: (c: number, r: number) => (c === 1001 && r === 501 ? bad : 1),
      isDetailed: (c: number, r: number) => !(c === 999 && r === 499) || value === 1,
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
  it('converts between the colour wheel and #rrggbb', () => {
    expect(hsvToHex({ h: 0, s: 1, v: 1 })).toBe('#ff0000');
    expect(hsvToHex({ h: 120, s: 1, v: 0.5 })).toBe('#008000');
    expect(hsvToHex({ h: 240, s: 0, v: 1 })).toBe('#ffffff');
    expect(hexToRgb('#ff8000')).toEqual([1, 128 / 255, 0]);
    for (const hex of ['#ff8000', '#18324a', '#45a85a', '#8c58cf', '#ffffff', '#000000']) {
      expect(hsvToHex(hexToHsv(hex))).toBe(hex);
    }
  });

  it('starts a new player with two different colours the database accepts', () => {
    for (let i = 0; i < 50; i++) {
      const { outer, inner } = randomBorderColors();
      expect(outer).toMatch(/^#[0-9a-f]{6}$/);
      expect(inner).toMatch(/^#[0-9a-f]{6}$/);
      expect(outer).not.toBe(inner);
    }
  });
});

describe('admin', () => {
  it('recognises the admin from the technical e-mail', () => {
    expect(emailToNick(nickToEmail(ADMIN_NICK))).toBe(ADMIN_NICK.toLowerCase());
    expect(emailToNick(nickToEmail('Максим'))).toBe('максим');
    expect(emailToNick('someone@example.com')).toBe('');
  });
});
