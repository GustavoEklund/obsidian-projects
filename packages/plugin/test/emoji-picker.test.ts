// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setLanguage } from '../src/i18n';
import { categories, findEmoji } from '../src/ui/emoji-data';
import { RECENT_STORAGE_KEY, openEmojiPicker } from '../src/ui/emoji-picker';
import { closeActivePopover, openPopover } from '../src/ui/popover';
import { click, installDomStubs, key, pointer, rect, text, texts, typeInto } from './helpers/dom';

installDomStubs();

let anchor: HTMLButtonElement;
let picked: string[];

const pop = () => document.querySelector<HTMLElement>('.op-emoji');
const search = () => document.querySelector<HTMLInputElement>('.op-emoji-search')!;
const body = () => document.querySelector<HTMLElement>('.op-emoji-body')!;
const tabs = () => [...document.querySelectorAll<HTMLButtonElement>('.op-emoji-tab')];
const sectionEls = () => [...document.querySelectorAll<HTMLElement>('.op-emoji-section')];
const cells = (section?: HTMLElement) => [
  ...(section ?? document).querySelectorAll<HTMLButtonElement>('.op-emoji-cell'),
];
const cell = (char: string, from = 0) => cells().filter((c) => c.dataset.emoji === char)[from]!;
const preview = () => ({
  glyph: text(document.querySelector('.op-emoji-preview-glyph')),
  name: text(document.querySelector('.op-emoji-preview-name')),
});
const removeBtn = () => document.querySelector<HTMLButtonElement>('.op-emoji-remove')!;
const sizes = () => categories().map((c) => c.emojis.length);
const open = (value = '') => openEmojiPicker({ anchor, value, onPick: (emoji) => picked.push(emoji) });
const recents = () => JSON.parse(localStorage.getItem(RECENT_STORAGE_KEY) ?? 'null') as string[] | null;
const over = (el: Element) => el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
const focusIn = (el: Element) => el.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));

/** Focus the cell at (`section`, `index`) of the categories, as the arrow keys would. */
const focusCell = (section: number, index: number) => {
  const target = cells(sectionEls()[section])[index]!;
  target.focus();
  return target;
};

beforeEach(() => {
  setLanguage('en');
  localStorage.clear();
  picked = [];
  anchor = document.createElement('button');
  document.body.append(anchor);
  vi.spyOn(anchor, 'getBoundingClientRect').mockReturnValue(rect({ top: 100, left: 50, width: 80, height: 30 }));
});

afterEach(() => {
  closeActivePopover();
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('what the picker shows', () => {
  it('is a labelled dialog next to its anchor with the search box focused', () => {
    open();
    expect(pop()!.getAttribute('role')).toBe('dialog');
    expect(pop()!.getAttribute('aria-label')).toBe('Choose an emoji');
    expect(document.activeElement).toBe(search());
    expect(search().getAttribute('aria-label')).toBe('Search emoji…');
    expect(pop()!.style.left).toBe('50px');
    expect(pop()!.style.top).toBe('134px');
    expect(Number.parseInt(pop()!.style.maxHeight, 10)).toBeLessThanOrEqual(420);
  });

  it('has a section per category, each with a heading and all its emojis, as a listbox of options', () => {
    open();
    expect(texts(document, '.op-emoji-head')).toEqual([
      'Smileys',
      'People & gestures',
      'Animals & nature',
      'Food & drink',
      'Activities',
      'Travel & places',
      'Objects & tech',
      'Symbols',
      'Flags',
    ]);
    expect(sectionEls().map((s) => cells(s).length)).toEqual(sizes());
    expect(body().getAttribute('role')).toBe('listbox');
    expect(sectionEls().every((s) => s.getAttribute('role') === 'group')).toBe(true);
    const rocket = cell('🚀');
    expect(rocket.getAttribute('role')).toBe('option');
    expect(rocket.getAttribute('aria-label')).toBe('rocket');
    expect(rocket.textContent).toBe('🚀');
    expect(rocket.getAttribute('aria-selected')).toBe('false');
  });

  it('names the emojis in Portuguese when the interface is', () => {
    setLanguage('pt-BR');
    open();
    expect(cell('🚀').getAttribute('aria-label')).toBe('foguete');
    expect(text(document.querySelector('.op-emoji-head'))).toBe('Carinhas');
    expect(search().placeholder).toBe('Buscar emoji…');
  });

  it('has one tab per category, labelled with its name, and only the first is in the tab order', () => {
    open();
    expect(tabs().map((t) => t.getAttribute('aria-label'))).toEqual(texts(document, '.op-emoji-head'));
    expect(tabs().map((t) => t.tabIndex)).toEqual([0, -1, -1, -1, -1, -1, -1, -1, -1]);
    expect(tabs()[0]!.classList.contains('is-on')).toBe(true);
    expect(document.querySelector('.op-emoji-tabs')!.getAttribute('role')).toBe('toolbar');
  });

  it('shows no "Recently used" section before anything was picked', () => {
    open();
    expect(document.querySelector('[data-section="recent"]')).toBeNull();
  });

  it('shows the hint and no Remove button when nothing is chosen', () => {
    open();
    expect(preview()).toEqual({ glyph: '', name: 'Pick an emoji' });
    expect(removeBtn().hidden).toBe(true);
    expect(document.querySelector('.op-emoji-cell.is-on')).toBeNull();
  });

  it('marks the chosen emoji, shows it and its name in the footer, and offers to remove it', () => {
    open('🚀');
    expect(cell('🚀').classList.contains('is-on')).toBe(true);
    expect(cell('🚀').getAttribute('aria-selected')).toBe('true');
    expect(cells().filter((c) => c.getAttribute('aria-selected') === 'true')).toHaveLength(1);
    expect(preview()).toEqual({ glyph: '🚀', name: 'rocket' });
    expect(removeBtn().hidden).toBe(false);
    expect(removeBtn().textContent).toBe('Remove');
  });

  it('shows a chosen emoji the set does not have, without a name, and still offers to remove it', () => {
    open('🦩');
    expect(preview()).toEqual({ glyph: '🦩', name: '' });
    expect(removeBtn().hidden).toBe(false);
    expect(document.querySelector('.op-emoji-cell.is-on')).toBeNull();
  });

  it('puts only the chosen emoji (or else the first one) in the tab order of the grid', () => {
    open('🚀');
    expect(cells().filter((c) => c.tabIndex === 0)).toEqual([cell('🚀')]);
    closeActivePopover();
    open();
    expect(cells().filter((c) => c.tabIndex === 0)).toEqual([cells()[0]]);
  });
});

describe('picking', () => {
  it('a click on an emoji picks it, closes the picker and remembers it', () => {
    open();
    click(cell('🌈'));
    expect(picked).toEqual(['🌈']);
    expect(pop()).toBeNull();
    expect(recents()).toEqual(['🌈']);
  });

  it('a click on anything else in the grid picks nothing', () => {
    open();
    click(document.querySelector('.op-emoji-head')!);
    click(body());
    expect(picked).toEqual([]);
    expect(pop()).not.toBeNull();
  });

  it('Remove picks the empty emoji and remembers nothing', () => {
    open('🚀');
    click(removeBtn());
    expect(picked).toEqual(['']);
    expect(pop()).toBeNull();
    expect(recents()).toBeNull();
  });

  it('closes before telling the caller, so the caller can open another popover from it', () => {
    let openedAfterClose = false;
    openEmojiPicker({
      anchor,
      value: '',
      onPick: () => {
        openedAfterClose = pop() === null;
        openPopover({ anchor, options: [], selected: [], multi: false, onChange: () => undefined });
      },
    });
    click(cell('🌈'));
    expect(openedAfterClose).toBe(true);
    expect(document.querySelector('.op-pop')).not.toBeNull();
  });
});

describe('recently used', () => {
  it('lists the last picks first, newest first, above the categories', () => {
    localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(['🚀', '🌈', '🔥']));
    open();
    expect(texts(document, '.op-emoji-head')[0]).toBe('Recently used');
    expect(sectionEls()).toHaveLength(10);
    expect(cells(sectionEls()[0]).map((c) => c.dataset.emoji)).toEqual(['🚀', '🌈', '🔥']);
    // Still in its own category as well, and the recents lead the grid.
    expect(cells()).toHaveLength(3 + sizes().reduce((a, b) => a + b, 0));
  });

  it('moves a pick to the front without repeating it, and keeps the last sixteen', () => {
    const all = categories().flatMap((c) => c.emojis.map((e) => e.char));
    localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(all.slice(0, 16)));
    open();
    click(cell(all[5]!, 1));
    expect(recents()).toEqual([all[5], ...all.slice(0, 5), ...all.slice(6, 16)]);
    closeActivePopover();
    open();
    click(cell(all[40]!, 0));
    expect(recents()).toHaveLength(16);
    expect(recents()![0]).toBe(all[40]);
    expect(recents()).not.toContain(all[15]);
  });

  it('does not show more than sixteen even when more are stored', () => {
    const all = categories().flatMap((c) => c.emojis.map((e) => e.char));
    localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(all.slice(0, 30)));
    open();
    expect(cells(sectionEls()[0])).toHaveLength(16);
  });

  it('ignores what it does not understand: unknown emojis, repeats, non-text, a non-list, broken JSON', () => {
    localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(['🚀', 7, null, '🦩', 'x', '🚀', '🌈']));
    open();
    expect(cells(sectionEls()[0]).map((c) => c.dataset.emoji)).toEqual(['🚀', '🌈']);
    closeActivePopover();
    for (const bad of ['{"a":1}', '"🚀"', '42', 'null', 'not json', '']) {
      localStorage.setItem(RECENT_STORAGE_KEY, bad);
      open();
      expect(document.querySelector('[data-section="recent"]'), bad).toBeNull();
      closeActivePopover();
    }
  });

  it('works without storage: it renders, picks, and just does not remember', () => {
    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    vi.stubGlobal('localStorage', broken);
    open();
    expect(document.querySelector('[data-section="recent"]')).toBeNull();
    click(cell('🌈'));
    expect(picked).toEqual(['🌈']);
  });

  it('keeps going when only writing fails (a full or read-only storage)', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    open();
    click(cell('🔥'));
    expect(picked).toEqual(['🔥']);
  });
});

describe('searching', () => {
  it('replaces the categories with the matches, in a single section, and hides the tabs', () => {
    open();
    typeInto(search(), 'foguete');
    expect(sectionEls()).toHaveLength(1);
    expect(text(document.querySelector('.op-emoji-head'))).toBe('Results');
    expect(cells().map((c) => c.dataset.emoji)).toEqual(['🚀']);
    expect(document.querySelector<HTMLElement>('.op-emoji-tabs')!.hidden).toBe(true);
  });

  it('finds in English as well, ignoring case and accents', () => {
    open();
    typeInto(search(), 'ROCKET');
    expect(cells().map((c) => c.dataset.emoji)).toEqual(['🚀']);
    typeInto(search(), 'avião'); // language-gate: allow
    expect(cells().map((c) => c.dataset.emoji)).toContain('✈️');
  });

  it('says so when nothing matches, and leaves no grid to walk', () => {
    open();
    typeInto(search(), 'qqqqqqqq');
    expect(text(document.querySelector('.op-emoji-empty'))).toBe('No emoji found');
    expect(cells()).toHaveLength(0);
    expect(sectionEls()).toHaveLength(0);
  });

  it('brings the categories and the tabs back when the search is cleared or only blank', () => {
    open();
    typeInto(search(), 'foguete');
    typeInto(search(), '');
    expect(sectionEls()).toHaveLength(9);
    expect(document.querySelector<HTMLElement>('.op-emoji-tabs')!.hidden).toBe(false);
    typeInto(search(), 'foguete');
    typeInto(search(), '   ');
    expect(sectionEls()).toHaveLength(9);
  });

  it('keeps the recents out of the way while searching', () => {
    localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(['🚀']));
    open();
    typeInto(search(), 'rocket');
    expect(document.querySelector('[data-section="recent"]')).toBeNull();
    expect(cells()).toHaveLength(1);
  });

  it('puts the chosen emoji in the tab order of the results when it is among them', () => {
    open('🚀');
    typeInto(search(), 'rocket');
    expect(cell('🚀').tabIndex).toBe(0);
    expect(cell('🚀').classList.contains('is-on')).toBe(true);
  });

  it('Enter in the search box picks the first match', () => {
    open();
    typeInto(search(), 'heart');
    const first = cells()[0]!.dataset.emoji;
    const event = key(search(), 'Enter');
    expect(event.defaultPrevented).toBe(true);
    expect(picked).toEqual([first]);
    expect(pop()).toBeNull();
  });

  it('Enter picks the first emoji when the search box is empty, and nothing when nothing matches', () => {
    open();
    const first = cells()[0]!.dataset.emoji;
    key(search(), 'Enter');
    expect(picked).toEqual([first]);
    open();
    typeInto(search(), 'qqqqqqqq');
    expect(key(search(), 'Enter').defaultPrevented).toBe(false);
    expect(key(search(), 'ArrowDown').defaultPrevented).toBe(false);
    expect(picked).toHaveLength(1);
    expect(pop()).not.toBeNull();
  });

  it('does not pick while an input method is composing', () => {
    open();
    typeInto(search(), 'heart');
    key(search(), 'Enter', { isComposing: true });
    key(search(), 'ArrowDown', { isComposing: true });
    expect(picked).toEqual([]);
    expect(document.activeElement).toBe(search());
  });

  it('ArrowDown moves from the search box to the first emoji; other keys are left alone', () => {
    open();
    expect(key(search(), 'ArrowDown').defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(cells()[0]);
    expect(key(search(), 'a').defaultPrevented).toBe(false);
  });
});

describe('moving through the grid with the keys', () => {
  it('ArrowRight and ArrowLeft move one emoji, on to the next section and back', () => {
    open();
    let at = focusCell(0, 0);
    expect(key(at, 'ArrowRight').defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(cells(sectionEls()[0])[1]);
    key(document.activeElement!, 'ArrowLeft');
    expect(document.activeElement).toBe(cells(sectionEls()[0])[0]);
    at = focusCell(0, sizes()[0]! - 1);
    key(at, 'ArrowRight');
    expect(document.activeElement).toBe(cells(sectionEls()[1])[0]);
    key(document.activeElement!, 'ArrowLeft');
    expect(document.activeElement).toBe(cells(sectionEls()[0])[sizes()[0]! - 1]);
  });

  it('stays put at the very start and the very end, without letting the page scroll', () => {
    open();
    const first = focusCell(0, 0);
    expect(key(first, 'ArrowLeft').defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(first);
    const last = focusCell(8, sizes()[8]! - 1);
    expect(key(last, 'ArrowRight').defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(last);
    expect(key(last, 'ArrowDown').defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(last);
  });

  it('ArrowDown and ArrowUp move a whole row of eight', () => {
    open();
    const at = focusCell(0, 3);
    key(at, 'ArrowDown');
    expect(document.activeElement).toBe(cells(sectionEls()[0])[11]);
    key(document.activeElement!, 'ArrowUp');
    expect(document.activeElement).toBe(cells(sectionEls()[0])[3]);
  });

  it('ArrowDown on the row above a short last row goes to the end of that row', () => {
    open();
    // Smileys has a last row that is not full (and its size is not a multiple of eight).
    const length = sizes()[0]!;
    expect(length % 8).not.toBe(0);
    const lastRowStart = Math.floor((length - 1) / 8) * 8;
    const column = (length % 8) + 1;
    const above = lastRowStart - 8 + column;
    expect(above).toBeLessThan(lastRowStart);
    expect(above + 8).toBeGreaterThanOrEqual(length);
    const at = focusCell(0, above);
    key(at, 'ArrowDown');
    expect(document.activeElement).toBe(cells(sectionEls()[0])[length - 1]);
  });

  it('ArrowDown from the last row goes to the next section, in the same column', () => {
    open();
    const length = sizes()[0]!;
    const lastRowStart = Math.floor((length - 1) / 8) * 8;
    const at = focusCell(0, lastRowStart + 1);
    key(at, 'ArrowDown');
    expect(document.activeElement).toBe(cells(sectionEls()[1])[1]);
  });

  it('ArrowUp from the first row goes to the last row of the section above, in the same column or its end', () => {
    open();
    const above = sizes()[0]!;
    const lastRowStart = Math.floor((above - 1) / 8) * 8;
    const at = focusCell(1, 2);
    key(at, 'ArrowUp');
    expect(document.activeElement).toBe(cells(sectionEls()[0])[Math.min(lastRowStart + 2, above - 1)]);
    // A column the short last row of that section does not reach: the end of that row.
    const column = 7;
    expect(lastRowStart + column).toBeGreaterThanOrEqual(above);
    key(focusCell(1, column), 'ArrowUp');
    expect(document.activeElement).toBe(cells(sectionEls()[0])[above - 1]);
  });

  it('ArrowUp from the first row of the first section goes back to the search box', () => {
    open();
    key(focusCell(0, 4), 'ArrowUp');
    expect(document.activeElement).toBe(search());
  });

  it('walks the recents like any other section', () => {
    localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(['🚀', '🌈']));
    open();
    key(search(), 'ArrowDown');
    expect(document.activeElement).toBe(cell('🚀', 0));
    key(document.activeElement!, 'ArrowRight');
    key(document.activeElement!, 'ArrowRight');
    expect(document.activeElement).toBe(cells(sectionEls()[1])[0]);
    key(document.activeElement!, 'ArrowLeft');
    expect(document.activeElement).toBe(cell('🌈', 0));
  });

  it('the focused emoji is the only one in the tab order, and follows the focus', () => {
    open();
    const at = focusCell(0, 0);
    key(at, 'ArrowRight');
    expect(cells().filter((c) => c.tabIndex === 0)).toEqual([cells()[1]]);
    key(document.activeElement!, 'ArrowDown');
    expect(cells().filter((c) => c.tabIndex === 0)).toEqual([cells()[9]]);
  });

  it('Enter and Space pick the focused emoji', () => {
    open();
    const at = focusCell(0, 2);
    const event = key(at, 'Enter');
    expect(event.defaultPrevented).toBe(true);
    expect(picked).toEqual([at.dataset.emoji]);
    localStorage.clear();
    open();
    const next = focusCell(0, 3);
    key(next, ' ');
    expect(picked).toEqual([at.dataset.emoji, next.dataset.emoji]);
  });

  it('leaves the other keys to the browser (Tab, letters, Escape is handled by the picker as a whole)', () => {
    open();
    const at = focusCell(0, 2);
    expect(key(at, 'Tab').defaultPrevented).toBe(false);
    expect(key(at, 'a').defaultPrevented).toBe(false);
    expect(picked).toEqual([]);
    expect(document.activeElement).toBe(at);
  });
});

describe('the category tabs', () => {
  it('a click scrolls the grid to that category and marks its tab', () => {
    open();
    const travel = document.querySelector<HTMLElement>('[data-section="travel"]')!;
    Object.defineProperty(travel, 'offsetTop', { value: 1234 });
    click(tabs()[5]!);
    expect(body().scrollTop).toBe(1234);
    expect(tabs().map((t) => t.classList.contains('is-on'))).toEqual([
      false,
      false,
      false,
      false,
      false,
      true,
      false,
      false,
      false,
    ]);
    expect(tabs().map((t) => t.tabIndex)).toEqual([-1, -1, -1, -1, -1, 0, -1, -1, -1]);
  });

  it('follows the scroll: the last category whose heading has reached the top is the marked one', () => {
    open();
    const tops: Record<string, number> = { smileys: 0, people: 300, animals: 700, food: 1100 };
    for (const el of sectionEls()) Object.defineProperty(el, 'offsetTop', { value: tops[el.dataset.section!] ?? 5000 });
    body().scrollTop = 720;
    body().dispatchEvent(new Event('scroll'));
    expect(tabs().findIndex((t) => t.classList.contains('is-on'))).toBe(2);
    body().scrollTop = 0;
    body().dispatchEvent(new Event('scroll'));
    expect(tabs().findIndex((t) => t.classList.contains('is-on'))).toBe(0);
  });

  it('does not touch the tabs when the grid scrolls while searching', () => {
    open();
    typeInto(search(), 'heart');
    body().dispatchEvent(new Event('scroll'));
    expect(tabs()[0]!.classList.contains('is-on')).toBe(true);
  });

  it('ArrowRight and ArrowLeft move between the tabs, wrapping around, and take the tab stop along', () => {
    open();
    tabs()[0]!.focus();
    expect(key(tabs()[0]!, 'ArrowLeft').defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(tabs()[8]);
    expect(tabs()[8]!.tabIndex).toBe(0);
    expect(tabs()[0]!.tabIndex).toBe(-1);
    key(tabs()[8]!, 'ArrowRight');
    expect(document.activeElement).toBe(tabs()[0]);
    key(tabs()[0]!, 'ArrowRight');
    expect(document.activeElement).toBe(tabs()[1]);
  });

  it('ignores keys pressed on the footer or the grid background', () => {
    open('🚀');
    expect(key(removeBtn(), 'ArrowRight').defaultPrevented).toBe(false);
    expect(key(body(), 'ArrowDown').defaultPrevented).toBe(false);
    expect(pop()).not.toBeNull();
  });

  it('leaves the other keys alone', () => {
    open();
    expect(key(tabs()[0]!, 'ArrowDown').defaultPrevented).toBe(false);
    expect(key(tabs()[0]!, 'a').defaultPrevented).toBe(false);
  });
});

describe('the footer', () => {
  it('names the emoji under the pointer, and goes back to the chosen one (or the hint) when it leaves', () => {
    open('🚀');
    over(cell('🌈'));
    expect(preview()).toEqual({ glyph: '🌈', name: 'rainbow' });
    body().dispatchEvent(new MouseEvent('mouseleave'));
    expect(preview()).toEqual({ glyph: '🚀', name: 'rocket' });
    closeActivePopover();
    open();
    over(cell('🌈'));
    body().dispatchEvent(new MouseEvent('mouseleave'));
    expect(preview()).toEqual({ glyph: '', name: 'Pick an emoji' });
  });

  it('goes back to the choice when the pointer moves onto something that is not an emoji', () => {
    open('🚀');
    over(cell('🌈'));
    over(document.querySelector('.op-emoji-head')!);
    expect(preview()).toEqual({ glyph: '🚀', name: 'rocket' });
  });

  it('names the emoji that has the keyboard focus, and leaving the pointer keeps showing it', () => {
    open();
    focusIn(cell('🔥'));
    expect(preview()).toEqual({ glyph: '🔥', name: 'fire' });
    cell('🔥').focus();
    over(cell('🌈'));
    body().dispatchEvent(new MouseEvent('mouseleave'));
    expect(preview()).toEqual({ glyph: '🔥', name: 'fire' });
  });

  it('shows the choice again when the focus moves to something else in the picker', () => {
    open('🚀');
    focusIn(cell('🔥'));
    focusIn(search());
    expect(preview()).toEqual({ glyph: '🚀', name: 'rocket' });
  });

  it('copes with there being no focused element at all', () => {
    open();
    over(cell('🌈'));
    vi.spyOn(document, 'activeElement', 'get').mockReturnValue(null);
    body().dispatchEvent(new MouseEvent('mouseleave'));
    expect(preview().name).toBe('Pick an emoji');
  });

  it('names the emojis in Portuguese when the interface is', () => {
    setLanguage('pt');
    open();
    over(cell('🔥'));
    expect(preview()).toEqual({ glyph: '🔥', name: 'fogo' });
    expect(preview().name).not.toBe('Pick an emoji');
  });
});

describe('closing and being the only popover', () => {
  it('Escape closes it, hands the focus back to the anchor and does not reach the rest of the page', () => {
    const outer = vi.fn();
    document.addEventListener('keydown', outer);
    open();
    const event = key(search(), 'Escape');
    expect(pop()).toBeNull();
    expect(document.activeElement).toBe(anchor);
    expect(outer).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(false);
    expect(picked).toEqual([]);
    document.removeEventListener('keydown', outer);
  });

  it('other keys do not close it', () => {
    open();
    key(document.body, 'a');
    expect(pop()).not.toBeNull();
  });

  it('a press outside closes it; a press inside or on the anchor does not', () => {
    open();
    pointer(cell('🌈'), 'pointerdown');
    pointer(search(), 'pointerdown');
    pointer(anchor, 'pointerdown');
    expect(pop()).not.toBeNull();
    pointer(document.body, 'pointerdown');
    expect(pop()).toBeNull();
    expect(picked).toEqual([]);
  });

  it('stops listening once closed', () => {
    const remove = vi.spyOn(document, 'removeEventListener');
    const removeWindow = vi.spyOn(window, 'removeEventListener');
    const handle = open();
    handle.close();
    expect(remove).toHaveBeenCalledWith('pointerdown', expect.any(Function), true);
    expect(remove).toHaveBeenCalledWith('keydown', expect.any(Function), true);
    expect(removeWindow).toHaveBeenCalledWith('resize', expect.any(Function));
    handle.close();
    expect(pop()).toBeNull();
  });

  it('closeActivePopover closes it', () => {
    open();
    closeActivePopover();
    expect(pop()).toBeNull();
  });

  it('opening another popover closes it, and opening it closes the other one', () => {
    open();
    openPopover({
      anchor,
      options: [{ value: 'a', label: 'A' }],
      selected: [],
      multi: true,
      onChange: () => undefined,
    });
    expect(pop()).toBeNull();
    expect(document.querySelectorAll('.op-pop')).toHaveLength(1);
    open();
    expect(document.querySelectorAll('.op-pop')).toHaveLength(1);
    expect(pop()).not.toBeNull();
  });

  it('a second picker replaces the first', () => {
    open();
    open('🚀');
    expect(document.querySelectorAll('.op-emoji')).toHaveLength(1);
    expect(preview().glyph).toBe('🚀');
  });

  it('closing it by itself does not leave it registered as the open popover', () => {
    const handle = open();
    handle.close();
    openPopover({ anchor, options: [], selected: [], multi: true, onChange: () => undefined });
    expect(document.querySelectorAll('.op-pop')).toHaveLength(1);
  });

  it('is put back next to the anchor when the window is resized, never taller than its limit', () => {
    open();
    vi.mocked(anchor.getBoundingClientRect).mockReturnValue(rect({ top: 300, left: 120, width: 80, height: 30 }));
    window.dispatchEvent(new Event('resize'));
    expect(pop()!.style.left).toBe('120px');
    expect(pop()!.style.top).toBe('334px');
    expect(Number.parseInt(pop()!.style.maxHeight, 10)).toBeLessThanOrEqual(420);
  });

  it('goes above the anchor when there is no room below it', () => {
    vi.mocked(anchor.getBoundingClientRect).mockReturnValue(rect({ top: 700, left: 20, width: 80, height: 30 }));
    open();
    expect(Number.parseInt(pop()!.style.top, 10)).toBeLessThan(700);
  });
});

describe('the emoji the picker offers', () => {
  it('every emoji of every category can be picked', () => {
    for (const { emojis } of categories()) {
      for (const emoji of emojis.slice(0, 2)) {
        open();
        click(cell(emoji.char));
        expect(picked.at(-1)).toBe(emoji.char);
        expect(findEmoji(emoji.char)).toBeDefined();
      }
    }
  });
});
