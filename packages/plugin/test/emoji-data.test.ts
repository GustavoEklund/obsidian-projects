import { afterEach, describe, expect, it } from 'vitest';
import { setLanguage } from '../src/i18n';
import {
  CATEGORY_GLYPHS,
  CATEGORY_IDS,
  categories,
  emojiName,
  findEmoji,
  parseEmoji,
  searchEmojis,
} from '../src/ui/emoji-data';

afterEach(() => setLanguage('en'));

const all = () => categories().flatMap((c) => c.emojis);
const chars = (query: string) => searchEmojis(query).map((e) => e.char);

describe('the emoji set', () => {
  it('has every category, in order, each with emojis and a glyph for its tab', () => {
    expect(categories().map((c) => c.id)).toEqual([...CATEGORY_IDS]);
    for (const category of categories()) {
      expect(category.emojis.length, category.id).toBeGreaterThan(5);
      expect(CATEGORY_GLYPHS[category.id], category.id).toBeTruthy();
    }
  });

  it('is a curated set, not all of Unicode', () => {
    expect(all().length).toBeGreaterThan(300);
    expect(all().length).toBeLessThan(500);
  });

  it('never repeats an emoji, within or across categories', () => {
    const seen = all().map((e) => e.char);
    expect(new Set(seen).size).toBe(seen.length);
  });

  it('gives every emoji both names and something to search', () => {
    for (const emoji of all()) {
      expect(emoji.char, emoji.en).toBeTruthy();
      expect(emoji.en.trim(), emoji.char).toBeTruthy();
      expect(emoji.pt.trim(), emoji.char).toBeTruthy();
      expect(emoji.haystack, emoji.char).toContain(emoji.en.toLowerCase().normalize('NFD').replace(/\p{M}/gu, ''));
      expect(emoji.haystack, emoji.char).toBe(emoji.haystack.toLowerCase());
    }
  });

  it('holds real emoji: each one is drawn as an emoji, text-style pictographs carrying their variation selector', () => {
    const pictograph = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;
    for (const { char } of all()) {
      expect(pictograph.test(char), char).toBe(true);
      expect(/\p{Emoji_Presentation}/u.test(char) || char.includes('️'), `${char} needs U+FE0F`).toBe(true);
      expect(/[\s|]/u.test(char), char).toBe(false);
    }
  });

  it('uses the same glyph for the tab as the category shows, as a real emoji', () => {
    for (const glyph of Object.values(CATEGORY_GLYPHS)) expect(/\p{Extended_Pictographic}/u.test(glyph)).toBe(true);
  });
});

describe('parseEmoji', () => {
  it('splits a line into the emoji, both names and a search text without accents or capitals', () => {
    expect(parseEmoji('🚀|Rocket|Fôguete|launch espaço')).toEqual({
      char: '🚀',
      en: 'Rocket',
      pt: 'Fôguete',
      haystack: 'rocket foguete launch espaco',
    });
  });
});

describe('findEmoji', () => {
  it('finds an emoji by its exact character, and nothing else', () => {
    expect(findEmoji('🚀')?.en).toBe('rocket');
    expect(findEmoji('❤️')?.en).toBe('red heart');
    expect(findEmoji('🧑‍💻')?.en).toBe('technologist');
    expect(findEmoji('🏳️‍🌈')?.en).toBe('rainbow flag');
    expect(findEmoji('x')).toBeUndefined();
    expect(findEmoji('')).toBeUndefined();
    expect(findEmoji('🚀🚀')).toBeUndefined();
  });
});

describe('emojiName', () => {
  it('is the Portuguese name when the interface is Portuguese, English otherwise', () => {
    const rocket = findEmoji('🚀')!;
    expect(emojiName(rocket)).toBe('rocket');
    setLanguage('pt-BR');
    expect(emojiName(rocket)).toBe('foguete');
    setLanguage('de');
    expect(emojiName(rocket)).toBe('rocket');
  });

  it('keeps the accents in Portuguese names', () => {
    setLanguage('pt');
    expect(emojiName(findEmoji('✈️')!)).toBe('avião'); // language-gate: allow
    expect(emojiName(findEmoji('❤️')!)).toBe('coração vermelho'); // language-gate: allow
  });
});

describe('searchEmojis', () => {
  it('finds the rocket by its English or its Portuguese name, and by a keyword', () => {
    expect(chars('rocket')).toContain('🚀');
    expect(chars('foguete')).toContain('🚀');
    expect(chars('startup')).toEqual(['🚀']);
    expect(chars('lancar')).toEqual(['🚀']);
  });

  it('ignores case and accents, in the query and in the data', () => {
    expect(chars('coração')).toEqual(chars('coracao')); // language-gate: allow
    expect(chars('CORAÇÃO')).toEqual(chars('coracao')); // language-gate: allow
    expect(chars('coracao').length).toBeGreaterThan(3);
    expect(chars('avião')).toContain('✈️'); // language-gate: allow
    expect(chars('AVIAO')).toContain('✈️');
    expect(chars('café')).toContain('☕');
    expect(chars('cafe')).toContain('☕');
  });

  it('needs every word of the query, in any order', () => {
    expect(chars('red heart')).toEqual(['❤️']);
    expect(chars('heart red')).toEqual(['❤️']);
    expect(chars('coracao vermelho')).toEqual(['❤️']);
    expect(chars('  heart   red  ')).toEqual(['❤️']);
    expect(chars('heart zzzz')).toEqual([]);
  });

  it('matches part of a word', () => {
    expect(chars('rock')).toContain('🚀');
    expect(chars('foguet')).toContain('🚀');
  });

  it('returns nothing for a blank query or one that matches nothing', () => {
    expect(searchEmojis('')).toEqual([]);
    expect(searchEmojis('   ')).toEqual([]);
    expect(searchEmojis('qqqqqqqq')).toEqual([]);
  });

  it('puts the emojis named after the query before the ones that only have it as a keyword', () => {
    const found = chars('star');
    expect(found.indexOf('⭐')).toBeGreaterThanOrEqual(0);
    expect(found.indexOf('💫')).toBeGreaterThanOrEqual(0);
    expect(found.indexOf('⭐')).toBeLessThan(found.indexOf('💫'));
    // Within the same kind of match the set's own order is kept.
    expect(found.indexOf('🤩')).toBeLessThan(found.indexOf('⭐'));
  });

  it('every emoji can be found by its own English and Portuguese name', () => {
    for (const emoji of all()) {
      expect(
        searchEmojis(emoji.en).map((e) => e.char),
        emoji.en,
      ).toContain(emoji.char);
      expect(
        searchEmojis(emoji.pt).map((e) => e.char),
        emoji.pt,
      ).toContain(emoji.char);
    }
  });
});
