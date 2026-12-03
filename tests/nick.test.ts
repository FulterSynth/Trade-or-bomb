import { describe, expect, it } from 'vitest';
import { nickError, nickToEmail } from '../src/nick';

describe('nicknames', () => {
  it('accepts Latin and Cyrillic nicknames', () => {
    expect(nickError('Max_2000')).toBeNull();
    expect(nickError('Максим')).toBeNull();
  });

  it('rejects bad nicknames', () => {
    expect(nickError('ab')).not.toBeNull();
    expect(nickError('a'.repeat(17))).not.toBeNull();
    expect(nickError('has space')).not.toBeNull();
    expect(nickError('bad@nick')).not.toBeNull();
  });

  it('maps a nickname to one technical e-mail, ignoring case', () => {
    expect(nickToEmail('Максим')).toBe(nickToEmail('максим'));
    expect(nickToEmail('Max')).toBe('p6d6178@players.uniquestone.firebaseapp.com');
    expect(nickToEmail('Max')).not.toBe(nickToEmail('Maxx'));
  });
});
