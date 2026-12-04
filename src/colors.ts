import type { Rgb } from './renderer';

/** A colour a player can give their country. */
export interface CountryColor {
  hex: string;
  name: string;
}

const HUES: [number, string][] = [
  [0, 'Червоний'],
  [24, 'Помаранчевий'],
  [43, 'Бурштиновий'],
  [56, 'Жовтий'],
  [88, 'Салатовий'],
  [135, 'Зелений'],
  [170, 'Бірюзовий'],
  [195, 'Блакитний'],
  [220, 'Синій'],
  [248, 'Індиго'],
  [280, 'Фіолетовий'],
  [325, 'Рожевий'],
];

// Saturation and lightness of each row, light to dark.
const TONES: [number, number, string][] = [
  [80, 74, 'дуже світлий'],
  [78, 63, 'світлий'],
  [74, 52, 'яскравий'],
  [70, 41, 'темний'],
  [64, 30, 'дуже темний'],
];

const NEUTRALS: CountryColor[] = [
  { hex: '#1f2933', name: 'Чорний' },
  { hex: '#3d4a56', name: 'Графітовий' },
  { hex: '#5f6b77', name: 'Темно-сірий' },
  { hex: '#828d97', name: 'Сірий' },
  { hex: '#a7b0b8', name: 'Світло-сірий' },
  { hex: '#cdd3d8', name: 'Срібний' },
  { hex: '#4b3121', name: 'Темно-коричневий' },
  { hex: '#6f4b31', name: 'Коричневий' },
  { hex: '#916b48', name: 'Горіховий' },
  { hex: '#b38e64', name: 'Пісочний' },
  { hex: '#5b6b2a', name: 'Оливковий' },
  { hex: '#2f4f4f', name: 'Сланцевий' },
];

/** Columns of the palette grid: one per hue. */
export const PALETTE_COLUMNS = HUES.length;

/**
 * The palette a player picks their country's colour from: 12 hues in 5 tones,
 * then greys and earth tones. Lower-case #rrggbb, as the database rules demand.
 */
export const COUNTRY_COLORS: CountryColor[] = [
  ...TONES.flatMap(([s, l, tone]) => HUES.map(([h, name]) => ({ hex: hslHex(h, s, l), name: `${name}, ${tone}` }))),
  ...NEUTRALS,
];

// Hues that stand out on grass, desert and tundra: red, orange, blue, indigo, violet, pink.
const STRIKING_HUES = [0, 1, 8, 9, 10, 11];

/** A random striking colour from the palette, so new players rarely look alike or blend into the land. */
export function randomCountryColor(): string {
  const row = 2 + Math.floor(Math.random() * 2);
  const hue = STRIKING_HUES[Math.floor(Math.random() * STRIKING_HUES.length)];
  return COUNTRY_COLORS[row * PALETTE_COLUMNS + hue].hex;
}

export function hslHex(h: number, s: number, l: number): string {
  const sat = s / 100;
  const light = l / 100;
  const a = sat * Math.min(light, 1 - light);
  const channel = (n: number) => {
    const k = (n + h / 30) % 12;
    const v = light - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(v * 255)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
}

/** '#rrggbb' as 0..1 channels; anything else comes out grey. */
export function hexToRgb(hex: string): Rgb {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return [0.55, 0.58, 0.62];
  const n = parseInt(m[1], 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
