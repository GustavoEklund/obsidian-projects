import { t } from '../i18n';
import { h } from './dom';
import {
  CATEGORY_GLYPHS,
  categories,
  emojiName,
  findEmoji,
  searchEmojis,
  type CategoryId,
  type Emoji,
} from './emoji-data';
import { adoptPopover, positionPopover, type Popover } from './popover';

export interface EmojiPickerOptions {
  anchor: HTMLElement;
  /** The emoji chosen now; '' for none. */
  value: string;
  /** Called with the emoji picked, or '' when the person removes it. */
  onPick(emoji: string): void;
}

/** Where the last picks are kept (in the browser's storage, one list for every vault). */
export const RECENT_STORAGE_KEY = 'obsidian-projects:emoji-recent';
const MAX_RECENT = 16;
/** Cells per row; the stylesheet's grid has the same number, and the arrow keys move by it. */
const COLUMNS = 8;
/** The tallest the picker gets (px). */
const MAX_HEIGHT = 420;

/** The emojis picked last, newest first. Storage can be missing, full or hold anything: then there are none. */
function readRecent(): Emoji[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(RECENT_STORAGE_KEY) ?? '[]');
    if (!Array.isArray(raw)) return [];
    const chars = raw.filter((c): c is string => typeof c === 'string');
    return [...new Set(chars)].flatMap((c) => findEmoji(c) ?? []).slice(0, MAX_RECENT);
  } catch {
    return [];
  }
}

function remember(char: string): void {
  try {
    const rest = readRecent()
      .map((e) => e.char)
      .filter((c) => c !== char);
    localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify([char, ...rest].slice(0, MAX_RECENT)));
  } catch {
    // Recent picks are a convenience: without storage the list just stays as it was.
  }
}

/** The emoji cell that `target` is (or is inside of); `document.activeElement` can be null. */
const cellOf = (target: EventTarget | null): HTMLButtonElement | null =>
  (target as Element | null)?.closest<HTMLButtonElement>('.op-emoji-cell') ?? null;

/**
 * Emoji picker, anchored to a control: a search box, the recent picks, one tab per category and the grid, with the
 * name of the emoji under the pointer (or the one chosen now) in the footer. Only one popover is open at a time.
 */
export function openEmojiPicker(opts: EmojiPickerOptions): Popover {
  const recent = readRecent();
  const chosen = findEmoji(opts.value);
  let query = '';
  /** The cells of each section on screen, top to bottom: what the arrow keys walk. */
  let sections: HTMLButtonElement[][] = [];
  /** The one cell that Tab reaches (the others are reached with the arrow keys). */
  let stop: HTMLButtonElement | undefined;

  const search = h('input', {
    class: 'op-emoji-search',
    props: { type: 'search', placeholder: t('emoji.search'), autocomplete: 'off', spellcheck: false },
    attrs: { 'aria-label': t('emoji.search') },
  });

  const tabButtons = categories().map(({ id }) =>
    h('button', {
      class: 'op-emoji-tab',
      text: CATEGORY_GLYPHS[id],
      attrs: { type: 'button', 'aria-label': t(`emoji.cat.${id}`), title: t(`emoji.cat.${id}`), 'data-cat': id },
      on: { click: () => jumpTo(id) },
    }),
  );
  const tabs = h(
    'div',
    { class: 'op-emoji-tabs', attrs: { role: 'toolbar', 'aria-label': t('emoji.categories') } },
    ...tabButtons,
  );

  const body = h('div', { class: 'op-emoji-body', attrs: { role: 'listbox', 'aria-label': t('emoji.title') } });

  const glyph = h('span', { class: 'op-emoji-preview-glyph', attrs: { 'aria-hidden': 'true' } });
  const name = h('span', { class: 'op-emoji-preview-name' });
  const remove = h('button', {
    class: 'op-emoji-remove',
    text: t('emoji.remove'),
    attrs: { type: 'button', hidden: !opts.value },
    on: { click: () => choose('') },
  });
  const foot = h(
    'div',
    { class: 'op-emoji-foot' },
    h('div', { class: 'op-emoji-preview', attrs: { 'aria-live': 'polite' } }, glyph, name),
    remove,
  );

  const pop = h(
    'div',
    { class: 'op-pop op-emoji', attrs: { role: 'dialog', 'aria-label': t('emoji.title') } },
    search,
    tabs,
    body,
    foot,
  );

  // --- what is shown ------------------------------------------------------------------------------------------------

  /** The footer: the emoji pointed at, else the one chosen now, else a hint. */
  const preview = (emoji: Emoji | undefined) => {
    const shown = emoji ?? chosen;
    glyph.textContent = shown ? shown.char : opts.value;
    name.textContent = shown ? emojiName(shown) : opts.value ? '' : t('emoji.hint');
  };

  const setStop = (cell: HTMLButtonElement | undefined) => {
    if (stop) stop.tabIndex = -1;
    stop = cell;
    if (cell) cell.tabIndex = 0;
  };

  const cellButton = (emoji: Emoji) => {
    const on = emoji.char === opts.value;
    return h('button', {
      class: `op-emoji-cell${on ? ' is-on' : ''}`,
      text: emoji.char,
      attrs: {
        type: 'button',
        role: 'option',
        'aria-selected': String(on),
        'aria-label': emojiName(emoji),
        'data-emoji': emoji.char,
        tabindex: -1,
      },
    });
  };

  const section = (id: string, label: string, emojis: readonly Emoji[]) => {
    const cells = emojis.map(cellButton);
    sections.push(cells);
    return h(
      'div',
      { class: 'op-emoji-section', attrs: { role: 'group', 'aria-label': label, 'data-section': id } },
      h('div', { class: 'op-emoji-head', text: label }),
      h('div', { class: 'op-emoji-grid' }, ...cells),
    );
  };

  const render = () => {
    sections = [];
    stop = undefined;
    const text = query.trim();
    const nodes: HTMLElement[] = [];
    if (text) {
      const found = searchEmojis(text);
      nodes.push(
        found.length
          ? section('results', t('emoji.results'), found)
          : h('div', { class: 'op-emoji-empty', text: t('emoji.none') }),
      );
    } else {
      if (recent.length) nodes.push(section('recent', t('emoji.recent'), recent));
      for (const c of categories()) nodes.push(section(c.id, t(`emoji.cat.${c.id}`), c.emojis));
    }
    body.replaceChildren(...nodes);
    tabs.hidden = text !== '';
    // Tab lands on the chosen emoji when it is on screen, else on the first one.
    setStop(sections.flat().find((cell) => cell.dataset.emoji === opts.value) ?? sections[0]?.[0]);
  };

  // --- category tabs ------------------------------------------------------------------------------------------------

  const markTab = (id: CategoryId) => {
    for (const tab of tabButtons) {
      const on = tab.dataset.cat === id;
      tab.classList.toggle('is-on', on);
      tab.tabIndex = on ? 0 : -1;
    }
  };

  const jumpTo = (id: CategoryId) => {
    body.scrollTop = body.querySelector<HTMLElement>(`[data-section="${id}"]`)!.offsetTop;
    markTab(id);
  };

  /** The tab follows the scroll: the last category whose heading has reached the top. */
  body.addEventListener('scroll', () => {
    if (query.trim()) return;
    let current = categories()[0]!.id;
    for (const { id } of categories()) {
      if (body.querySelector<HTMLElement>(`[data-section="${id}"]`)!.offsetTop <= body.scrollTop + 4) current = id;
    }
    markTab(current);
  });

  // --- picking and keys ---------------------------------------------------------------------------------------------

  const choose = (char: string) => {
    if (char) remember(char);
    close();
    opts.onPick(char);
  };

  const focusCell = (s: number, i: number) => {
    const cell = sections[s]![i]!;
    setStop(cell);
    cell.focus();
    cell.scrollIntoView({ block: 'nearest' });
  };

  /** Where an arrow key takes the cell at `i` of section `s`; `'search'` is off the top, `undefined` is the end. */
  const step = (key: string, s: number, i: number): [number, number] | 'search' | undefined => {
    const length = sections[s]!.length;
    const column = i % COLUMNS;
    switch (key) {
      case 'ArrowRight':
        return i + 1 < length ? [s, i + 1] : s + 1 < sections.length ? [s + 1, 0] : undefined;
      case 'ArrowLeft':
        return i > 0 ? [s, i - 1] : s > 0 ? [s - 1, sections[s - 1]!.length - 1] : undefined;
      case 'ArrowDown': {
        if (i + COLUMNS < length) return [s, i + COLUMNS];
        // A short last row: go to its end. Otherwise on to the next section, at the same column when it has one.
        if (Math.floor(i / COLUMNS) < Math.floor((length - 1) / COLUMNS)) return [s, length - 1];
        return s + 1 < sections.length ? [s + 1, Math.min(column, sections[s + 1]!.length - 1)] : undefined;
      }
      default: {
        // ArrowUp
        if (i >= COLUMNS) return [s, i - COLUMNS];
        if (s === 0) return 'search';
        const above = sections[s - 1]!.length;
        return [s - 1, Math.min(Math.floor((above - 1) / COLUMNS) * COLUMNS + column, above - 1)];
      }
    }
  };

  const onCellKey = (e: KeyboardEvent, cell: HTMLButtonElement) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      choose(cell.dataset.emoji!);
      return;
    }
    if (!e.key.startsWith('Arrow')) return;
    e.preventDefault();
    const s = sections.findIndex((cells) => cells.includes(cell));
    const to = step(e.key, s, sections[s]!.indexOf(cell));
    if (to === 'search') search.focus();
    else if (to) focusCell(to[0], to[1]);
  };

  const onSearchKey = (e: KeyboardEvent) => {
    if (e.isComposing) return;
    if (e.key === 'ArrowDown' && sections.length) {
      e.preventDefault();
      focusCell(0, 0);
    } else if (e.key === 'Enter' && sections.length) {
      e.preventDefault();
      choose(sections[0]![0]!.dataset.emoji!);
    }
  };

  const onTabKey = (e: KeyboardEvent) => {
    const move = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!move) return;
    e.preventDefault();
    const at = tabButtons.indexOf(e.target as HTMLButtonElement);
    const next = tabButtons[(at + move + tabButtons.length) % tabButtons.length]!;
    markTab(next.dataset.cat as CategoryId);
    next.focus();
  };

  pop.addEventListener('keydown', (e) => {
    const target = e.target as HTMLElement;
    const cell = cellOf(target);
    if (cell) onCellKey(e, cell);
    else if (target === search) onSearchKey(e);
    else if (tabs.contains(target)) onTabKey(e);
  });

  search.addEventListener('input', () => {
    query = search.value;
    render();
  });

  body.addEventListener('click', (e) => {
    const cell = cellOf(e.target);
    if (cell) choose(cell.dataset.emoji!);
  });
  // The footer names what the pointer is on, or what has the keyboard focus; away from the grid it shows the choice.
  body.addEventListener('mouseover', (e) => preview(findEmoji(cellOf(e.target)?.dataset.emoji ?? '')));
  body.addEventListener('mouseleave', () => preview(findEmoji(cellOf(document.activeElement)?.dataset.emoji ?? '')));
  pop.addEventListener('focusin', (e) => preview(findEmoji(cellOf(e.target)?.dataset.emoji ?? '')));

  // --- closing, placing ---------------------------------------------------------------------------------------------

  const onPointerDown = (e: PointerEvent) => {
    const target = e.target as Node;
    if (!pop.contains(target) && !opts.anchor.contains(target)) close();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      close();
      opts.anchor.focus();
    }
  };
  const onViewportChange = () => positionPopover(pop, opts.anchor, MAX_HEIGHT);

  const close = () => {
    released();
    document.removeEventListener('pointerdown', onPointerDown, true);
    document.removeEventListener('keydown', onKey, true);
    window.removeEventListener('resize', onViewportChange);
    pop.remove();
  };
  const handle: Popover = { close };
  const released = adoptPopover(handle);

  render();
  markTab(categories()[0]!.id);
  preview(undefined);
  document.body.appendChild(pop);
  positionPopover(pop, opts.anchor, MAX_HEIGHT);
  document.addEventListener('pointerdown', onPointerDown, true);
  document.addEventListener('keydown', onKey, true);
  window.addEventListener('resize', onViewportChange);
  search.focus();
  return handle;
}
