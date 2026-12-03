import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CODES, GRID_COLS, GRID_ROWS, LAND_MASK_FILE } from '../src/config';
import { cellAtLonLat } from '../src/grid';
import { DESERT, GRASS, TUNDRA } from '../scripts/biomes';
import { decodeGrayPng, encodeGrayPng } from '../scripts/png';
import { rasterizeLand, unwrapRing } from '../scripts/rasterize';

const file = new URL(`../public/world/${LAND_MASK_FILE}`, import.meta.url);
const { width, height, pixels } = decodeGrayPng(readFileSync(file));
const mask = pixels.map((v) => v % CODES);
const levelAt = (lat: number, lon: number) => {
  const { col, row } = cellAtLonLat(lon, lat);
  return Math.floor(pixels[row * width + col] / CODES);
};
const codeAt = (lat: number, lon: number) => {
  const { col, row } = cellAtLonLat(lon, lat);
  return mask[row * width + col];
};
const biomeAt = (lat: number, lon: number) => {
  const code = codeAt(lat, lon);
  return code > 3 ? code - 3 : code;
};
const mountainAt = (lat: number, lon: number) => codeAt(lat, lon) > 3;
const isLand = (lat: number, lon: number) => biomeAt(lat, lon) !== 0;

describe('land mask asset', () => {
  it('matches the grid size', () => {
    expect(width).toBe(GRID_COLS);
    expect(height).toBe(GRID_ROWS);
  });

  it.each([
    ['Kyiv', 50.45, 30.52],
    ['Sahara', 23, 13],
    ['Amazon', -5, -60],
    ['Siberia', 65, 120],
    ['Chukotka, east of the date line', 66, -173],
    ['Antarctica', -80, 0],
    ['South Pole', -89.9, 45],
    ['Madagascar', -19, 47],
    ['Big Island of Hawaii', 19.6, -155.5],
  ])('%s is land', (_name, lat, lon) => {
    expect(isLand(lat, lon)).toBe(true);
  });

  it.each([
    ['Mid-Atlantic', 30, -40],
    ['Pacific', 0, -150],
    ['Black Sea', 43.5, 34],
    ['Mediterranean', 35, 18],
    ['Caspian Sea', 42, 51],
    ['North Pole', 89.9, 0],
  ])('%s is water', (_name, lat, lon) => {
    expect(isLand(lat, lon)).toBe(false);
  });

  it('gives mountains, and only mountains, a height', () => {
    expect(pixels.every((v) => (v % CODES > 3) === v >= CODES)).toBe(true);
  });

  it('makes the Himalaya taller than the Appalachians', () => {
    expect(levelAt(28, 86)).toBeGreaterThan(levelAt(37, -81));
    expect(levelAt(37, -81)).toBeGreaterThan(0);
  });

  it.each([
    ['Alps', 46.5, 10, GRASS],
    ['Himalaya', 28, 86, GRASS],
    ['Andes', -15, -73, GRASS],
    ['Hejaz', 21, 39.8, DESERT],
    ['Brooks Range', 68.3, -150, TUNDRA],
  ])('%s are mountains', (_name, lat, lon, biome) => {
    expect(mountainAt(lat, lon)).toBe(true);
    expect(biomeAt(lat, lon)).toBe(biome);
  });

  it.each([
    ['Kyiv', 50.45, 30.52],
    ['Sahara', 23, 13],
    ['Siberian plain', 60, 75],
  ])('%s is flat', (_name, lat, lon) => {
    expect(mountainAt(lat, lon)).toBe(false);
  });

  it.each([
    ['Kyiv', 50.45, 30.52, GRASS],
    ['Amazon', -5, -60, GRASS],
    ['central Sahara', 23, 13, DESERT],
    ['Rub al Khali', 20, 50, DESERT],
    ['Gobi', 43, 105, DESERT],
    ['Australian outback', -25, 130, DESERT],
    ['Taymyr', 74, 100, TUNDRA],
    ['Antarctica', -80, 0, TUNDRA],
    ['Greenland', 72, -40, TUNDRA],
  ])('%s has the right biome', (_name, lat, lon, biome) => {
    expect(biomeAt(lat, lon)).toBe(biome);
  });

  it('has a plausible share of land cells', () => {
    const land = mask.reduce((n, v) => n + (v ? 1 : 0), 0) / mask.length;
    expect(land).toBeGreaterThan(0.25);
    expect(land).toBeLessThan(0.4);
  });
});

describe('rasterizer', () => {
  it('round-trips the PNG encoding', () => {
    const m = new Uint8Array(13 * 5).map((_, i) => (i * 37) % 256);
    const decoded = decodeGrayPng(encodeGrayPng(m, 13, 5));
    expect(decoded.width).toBe(13);
    expect(decoded.height).toBe(5);
    expect([...decoded.pixels]).toEqual([...m]);
  });

  it('fills a square and leaves its hole empty', () => {
    const outer = [[-90, 45], [90, 45], [90, -45], [-90, -45], [-90, 45]];
    const hole = [[-30, 15], [30, 15], [30, -15], [-30, -15], [-30, 15]];
    const m = rasterizeLand([outer, hole], { cols: 36, rows: 18, supersample: 2, threshold: 0.5 });
    const at = (lat: number, lon: number) => m[Math.floor((90 - lat) / 10) * 36 + Math.floor((lon + 180) / 10)];
    expect(at(30, -60)).toBe(255);
    expect(at(0, 0)).toBe(0);
    expect(at(60, 0)).toBe(0);
  });

  it('draws an island that crosses the date line on both edges', () => {
    const island = [[170, 10], [-170, 10], [-170, -10], [170, -10], [170, 10]];
    const m = rasterizeLand([island], { cols: 36, rows: 18, supersample: 2, threshold: 0.5 });
    const row = 8; // 10°N to 0°
    expect(m[row * 36 + 35]).toBe(255); // 170°E..180°
    expect(m[row * 36 + 0]).toBe(255); // 180°..170°W
    expect(m[row * 36 + 18]).toBe(0); // Greenwich stays water
  });

  it('closes a ring around the south pole through the pole', () => {
    const ring = [[-180, -60], [-90, -62], [0, -60], [90, -62], [180, -60]];
    const points = unwrapRing(ring);
    expect(points.at(-1)).toEqual([-180, -90]);
    const m = rasterizeLand([ring], { cols: 36, rows: 18, supersample: 2, threshold: 0.5 });
    expect(m[17 * 36 + 5]).toBe(255); // 80°S..90°S
    expect(m[10 * 36 + 5]).toBe(0); // 10°S..20°S
  });
});
