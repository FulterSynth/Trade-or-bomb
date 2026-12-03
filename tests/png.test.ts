import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { encodeGrayPng } from '../scripts/png';
import { parseGrayPng, unfilterGray } from '../src/png';

describe('browser PNG decoder', () => {
  it('reads back what the map builder writes', () => {
    const width = 9;
    const height = 5;
    const pixels = new Uint8Array(width * height).map((_, i) => (i * 37) % 251);
    const { width: w, height: h, zlib } = parseGrayPng(new Uint8Array(encodeGrayPng(pixels, width, height)));
    expect([w, h]).toEqual([width, height]);
    expect(unfilterGray(new Uint8Array(inflateSync(zlib)), w, h)).toEqual(pixels);
  });

  it('undoes the Sub and Paeth filters', () => {
    // Row 0 with Sub (1): 10, +5, +5 -> 10, 15, 20. Row 1 with Paeth (4): deltas 1, 1, 1.
    const raw = new Uint8Array([1, 10, 5, 5, 4, 1, 1, 1]);
    // Paeth row 1: x0 = 1 + b(10) = 11; x1 = 1 + paeth(a=11, b=15, c=10) -> p=16 picks b=15 -> 16; x2 = 1 + paeth(16, 20, 15) -> p=21 picks 20 -> 21.
    expect(Array.from(unfilterGray(raw, 3, 2))).toEqual([10, 15, 20, 11, 16, 21]);
  });
});
