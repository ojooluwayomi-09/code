import { describe, expect, it } from 'vitest';
import { slugify } from './slugify';

describe('slugify', () => {
  it('lowercases and hyphenates', () => {
    expect(slugify('Amara Okafor')).toBe('amara-okafor');
  });
  it('strips Yoruba/Igbo tone marks and punctuation', () => {
    expect(slugify('Chiamaka Ọ̀kọ́ (B.Ed)')).toBe('chiamaka-oko-bed');
    expect(slugify("Adébáyọ̀ O'Neil")).toBe('adebayo-oneil');
  });
  it('collapses repeated separators', () => {
    expect(slugify('  Queen  --  College ')).toBe('queen-college');
  });
  it('caps the length without a trailing hyphen', () => {
    expect(slugify('a'.repeat(30) + ' ' + 'b'.repeat(30), 31)).toBe('a'.repeat(30));
  });
  it('falls back when nothing usable is left', () => {
    expect(slugify('!!!')).toBe('profile');
  });
});
