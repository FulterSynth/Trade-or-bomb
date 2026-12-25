import type { Palette, Rgb } from './renderer';

const rgb = (n: number): Rgb => [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];

/**
 * The colours of the map. Kept here, not read from the page's styles: Safari
 * may run the game before the styles have loaded (webkit.org/b/261655), and
 * on a slow connection the land then stayed without its colours. The buttons
 * and windows use the same ones as --map-… in style.css.
 */
export const PALETTE: Palette = {
  space: rgb(0x5aa8bd),
  sea: rgb(0x74c3d5),
  grass: rgb(0xa3cf7d),
  desert: rgb(0xead49a),
  tundra: rgb(0xdfe8e3),
  hover: rgb(0xffffff),
};
