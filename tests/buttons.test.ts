import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// A button's click reads what its HTML put in data-…: a name changed on one
// side only gives undefined there, and the button does nothing or fails (the
// general could not be hired so).
const src = readdirSync('src').filter((name) => name.endsWith('.ts')).map((name) => readFileSync(`src/${name}`, 'utf8')).join('\n');
const all = src + readFileSync('app/index.html', 'utf8');

describe('data of buttons', () => {
  it('is written wherever it is read', () => {
    const read = new Set([...src.matchAll(/\.dataset\.(\w+)/g)].map((m) => m[1]));
    expect(read.size).toBeGreaterThan(10);
    const missing = [...read].filter((key) => {
      const name = key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
      return !new RegExp(`\\bdata-${name}(?![\\w-])|\\.dataset\\.${key} = `).test(all);
    });
    expect(missing).toEqual([]);
  });
});
