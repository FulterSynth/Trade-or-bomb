import type { Rgb } from './renderer';

/** A colour as hue (degrees), saturation and value (0..1): what the colour wheel works in. */
export interface Hsv {
  h: number;
  s: number;
  v: number;
}

/** A country's two border colours: the outer side of the border and the inner side. */
export interface BorderColors {
  outer: string;
  inner: string;
}

/** One 0..255 channel of a colour: n is 5 for red, 3 for green, 1 for blue. */
export function hsvChannel(n: number, h: number, s: number, v: number): number {
  const k = (n + h / 60) % 6;
  const c = v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  return Math.round(Math.min(1, Math.max(0, c)) * 255);
}

/** Lower-case #rrggbb, as the database rules demand. */
export function hsvToHex({ h, s, v }: Hsv): string {
  const hex = (n: number) => hsvChannel(n, h, s, v).toString(16).padStart(2, '0');
  return `#${hex(5)}${hex(3)}${hex(1)}`;
}

export function hexToHsv(hex: string): Hsv {
  const [r, g, b] = hexToRgb(hex);
  const v = Math.max(r, g, b);
  const d = v - Math.min(r, g, b);
  let h = 0;
  if (d > 0) {
    if (v === r) h = 60 * (((g - b) / d + 6) % 6);
    else if (v === g) h = 60 * ((b - r) / d + 2);
    else h = 60 * ((r - g) / d + 4);
  }
  return { h, s: v > 0 ? d / v : 0, v };
}

/** '#rrggbb' as 0..1 channels; anything else comes out grey. */
export function hexToRgb(hex: string): Rgb {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return [0.55, 0.58, 0.62];
  const n = parseInt(m[1], 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/**
 * Colours a new player starts with: a strong colour outside and a lighter one
 * of the same hue inside. Hues that blend into grass and sand are skipped.
 */
export function randomBorderColors(): BorderColors {
  const hues = [0, 15, 25, 200, 215, 230, 250, 270, 290, 315, 335];
  const h = hues[Math.floor(Math.random() * hues.length)];
  return { outer: hsvToHex({ h, s: 0.85, v: 0.8 }), inner: hsvToHex({ h, s: 0.35, v: 1 }) };
}
