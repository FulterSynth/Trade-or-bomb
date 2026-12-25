import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { PALETTE } from '../src/palette';

it('the map has the same colours as the buttons and windows', () => {
  const css = readFileSync('src/style.css', 'utf8');
  for (const name of ['sea', 'grass', 'desert', 'tundra'] as const) {
    const hex = PALETTE[name].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
    expect(css).toContain(`--map-${name}: #${hex};`);
  }
});
