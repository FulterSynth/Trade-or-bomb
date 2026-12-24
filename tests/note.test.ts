import { describe, expect, it } from 'vitest';
import { foldText } from '../src/note';

describe('hints and messages on a phone', () => {
  it('parts the short hint from the rest at the line break', () => {
    expect(foldText('Дорога: проведіть.\n Далі буде.\nІ ще.')).toEqual(['Дорога: проведіть.', 'Далі буде. І ще.']);
  });
  it('keeps a short message whole', () => {
    expect(foldText('Склад прибрано. Готово.')).toEqual(['Склад прибрано. Готово.', '']);
  });
  it('parts a long message after its first sentence', () => {
    const [brief, rest] = foldText('Ваш народ вимер. Без людей місто занепадає й за кілька днів стане руїнами. Оберіть місце.');
    expect(brief).toBe('Ваш народ вимер.');
    expect(rest).toBe('Без людей місто занепадає й за кілька днів стане руїнами. Оберіть місце.');
  });
  it('leaves one long sentence as it is', () => {
    const text = 'слово '.repeat(20).trim() + '.';
    expect(foldText(text)).toEqual([text, '']);
  });
});
