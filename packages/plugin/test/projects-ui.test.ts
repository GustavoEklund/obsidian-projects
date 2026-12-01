// @vitest-environment jsdom
import { normalizeConfig, type BoardConfig, type Card } from '@oprojects/core';
import { afterEach, describe, expect, it } from 'vitest';
import { setLanguage } from '../src/i18n';
import { applyProjectColor, applyProjectLook, projectLabel, projectMark } from '../src/ui/card-view';
import { change, click, key, text, texts, typeInto } from './helpers/dom';
import { createSandbox, makeCard, type Sandbox } from './helpers/sandbox';

const config: BoardConfig = normalizeConfig({
  me: 'Ana',
  projects: [
    { prefix: 'WEB', name: 'Website', emoji: '🌐', color: '#0072b2', pattern: 'dots' },
    { prefix: 'API', name: 'Public API', pattern: 'grid' },
    { prefix: 'OPS', name: 'Ops' },
  ],
});
const cards = (): Card[] => [
  makeCard('WEB-1', { title: 'Landing page', rank: 'a' }),
  makeCard('WEB-2', { title: 'Pricing', rank: 'b' }),
  makeCard('API-1', { title: 'Rate limits', rank: 'c' }),
  makeCard('OPS-1', { title: 'Backups', rank: 'd' }),
  makeCard('OLD-1', { title: 'From a removed project', rank: 'e' }),
];

let sb: Sandbox;
afterEach(() => sb.dispose());

const projectPill = () => sb.container.querySelectorAll<HTMLButtonElement>('.op-pill')[0]!;
const shown = () => [...sb.container.querySelectorAll<HTMLElement>('.op-card')].map((c) => c.dataset.key!).sort();
const rows = () => [...document.querySelectorAll<HTMLElement>('.op-pop-item')];
const pick = async (label: string) => {
  click(rows().find((r) => text(r.querySelector('.op-pop-label')) === label)!);
  await sb.settle();
};

describe('a board with several projects', () => {
  it('says in words which project each card is in, with its emoji', async () => {
    sb = await createSandbox({ config, cards: cards() });
    const line = sb.card('WEB-1')!.querySelector('.op-card-project')!;
    expect(text(line)).toBe('🌐Website');
    expect(line.getAttribute('title')).toBe('Website (WEB)');
    expect(text(sb.card('API-1')!.querySelector('.op-card-project'))).toBe('Public API');
    expect(sb.card('API-1')!.getAttribute('aria-label')).toBe('Public API · API-1: Rate limits');
  });

  it('says nothing for a card of a project the board does not have', async () => {
    sb = await createSandbox({ config, cards: cards() });
    expect(sb.card('OLD-1')!.querySelector('.op-card-project')).toBeNull();
    expect(sb.card('OLD-1')!.getAttribute('aria-label')).toBe('OLD-1: From a removed project');
    expect(sb.card('OLD-1')!.classList.contains('op-tinted')).toBe(false);
  });

  it('tints a card with its project colour and draws its pattern', async () => {
    sb = await createSandbox({ config, cards: cards() });
    const web = sb.card('WEB-1')!;
    expect(web.classList.contains('op-tinted')).toBe(true);
    expect(web.style.getPropertyValue('--op-project')).toBe('#0072b2');
    expect(web.classList.contains('op-patterned')).toBe(true);
    expect(web.dataset.pattern).toBe('dots');
    // a pattern without a colour still tells the project apart
    const api = sb.card('API-1')!;
    expect(api.classList.contains('op-tinted')).toBe(false);
    expect(api.dataset.pattern).toBe('grid');
    // a project with neither decoration leaves the card plain
    const ops = sb.card('OPS-1')!;
    expect(ops.classList.contains('op-tinted')).toBe(false);
    expect(ops.classList.contains('op-patterned')).toBe(false);
    expect(ops.dataset.pattern).toBeUndefined();
    expect(ops.style.getPropertyValue('--op-project')).toBe('');
  });

  it('has a project filter, which shows only the projects picked', async () => {
    sb = await createSandbox({ config, cards: cards() });
    expect(projectPill().hidden).toBe(false);
    expect(text(projectPill())).toContain('Project');
    click(projectPill());
    expect(texts(document, '.op-pop-label')).toEqual(['Website', 'Public API', 'Ops']);
    await pick('Public API');
    expect(shown()).toEqual(['API-1']);
    await pick('Website');
    expect(shown()).toEqual(['API-1', 'WEB-1', 'WEB-2']);
    expect(text(projectPill().querySelector('.op-pill-count'))).toBe('2');
    expect(projectPill().classList.contains('is-active')).toBe(true);
    expect(sb.states.at(-1)!.project).toEqual(['API', 'WEB']);
  });

  it('stops naming the project once the board is narrowed to one (it is the same everywhere)', async () => {
    sb = await createSandbox({ config, cards: cards(), state: { project: ['WEB'] } });
    expect(shown()).toEqual(['WEB-1', 'WEB-2']);
    expect(sb.container.querySelector('.op-card-project')).toBeNull();
    expect(sb.card('WEB-1')!.getAttribute('aria-label')).toBe('WEB-1: Landing page');
    // the colour and the pattern stay
    expect(sb.card('WEB-1')!.classList.contains('op-tinted')).toBe(true);
  });

  it('names the project again when two are shown, and "Clear" brings every project back', async () => {
    sb = await createSandbox({ config, cards: cards(), state: { project: ['WEB', 'API'] } });
    expect(shown()).toEqual(['API-1', 'WEB-1', 'WEB-2']);
    expect(sb.container.querySelectorAll('.op-card-project')).toHaveLength(3);
    click(sb.container.querySelector<HTMLButtonElement>('.op-link-btn')!);
    await sb.settle();
    expect(shown()).toEqual(['API-1', 'OLD-1', 'OPS-1', 'WEB-1', 'WEB-2']);
    expect(sb.states.at(-1)!.project).toEqual([]);
  });

  it('combines the project filter with the search', async () => {
    sb = await createSandbox({ config, cards: cards(), state: { project: ['WEB'] } });
    typeInto(sb.container.querySelector<HTMLInputElement>('.op-search-input')!, 'pric');
    await sb.settle();
    expect(shown()).toEqual(['WEB-2']);
  });

  it('forgets a filter on a project that was removed, instead of hiding every card', async () => {
    sb = await createSandbox({ config, cards: cards(), state: { project: ['GONE'] } });
    expect(shown()).toHaveLength(5);
    expect(sb.states.at(-1)!.project).toEqual([]);
    expect(projectPill().classList.contains('is-active')).toBe(false);
  });

  it('keeps the filters it can use when only some of the projects are gone', async () => {
    sb = await createSandbox({ config, cards: cards(), state: { project: ['GONE', 'OPS'] } });
    expect(shown()).toEqual(['OPS-1']);
    expect(sb.states.at(-1)!.project).toEqual(['OPS']);
  });

  it('shows the project in the details panel, in words and in its colour', async () => {
    sb = await createSandbox({ config, cards: cards() });
    sb.ui.openCard('WEB-2');
    const drawer = sb.container.querySelector<HTMLElement>('.op-drawer')!;
    expect(text(drawer.querySelector('.op-drawer-project'))).toBe('🌐Website');
    expect(drawer.classList.contains('op-tinted')).toBe(true);
    expect(drawer.style.getPropertyValue('--op-project')).toBe('#0072b2');
    sb.ui.openCard('OPS-1');
    expect(text(drawer.querySelector('.op-drawer-project'))).toBe('Ops');
    expect(drawer.classList.contains('op-tinted')).toBe(false);
    sb.ui.openCard('OLD-1');
    expect(drawer.querySelector('.op-drawer-project')).toBeNull();
  });
});

describe('creating a card on a board with several projects', () => {
  const select = (col: string) =>
    sb.column(col).querySelector<HTMLSelectElement>('.op-composer-project') as HTMLSelectElement;
  const create = async (col: string, title: string) => {
    typeInto(sb.column(col).querySelector<HTMLTextAreaElement>('.op-composer-input')!, title);
    key(sb.column(col).querySelector('.op-composer-input')!, 'Enter');
    await sb.settle();
  };

  it('asks which project, starting on the first, and creates the card there', async () => {
    sb = await createSandbox({ config, cards: cards() });
    sb.ui.openComposer('todo');
    expect(select('todo').value).toBe('WEB');
    change(select('todo'), 'API');
    await create('todo', 'Pagination');
    expect([...sb.storage.files.keys()].filter((p) => p.startsWith('Cards/API-')).sort()).toContain('Cards/API-2.md');
    expect(sb.card('API-2')).not.toBeNull();
  });

  it('remembers the project from one card to the next, and from one column to the next', async () => {
    sb = await createSandbox({ config, cards: cards() });
    sb.ui.openComposer('todo');
    change(select('todo'), 'OPS');
    sb.ui.openComposer('doing');
    expect(select('doing').value).toBe('OPS');
  });

  it('starts on the project the board is narrowed to', async () => {
    sb = await createSandbox({ config, cards: cards(), state: { project: ['API'] } });
    sb.ui.openComposer('todo');
    expect(select('todo').value).toBe('API');
    await create('todo', 'Another API card');
    expect(sb.card('API-2')).not.toBeNull();
  });

  it('falls back to the first project when the remembered one is gone', async () => {
    sb = await createSandbox({ config, cards: cards() });
    sb.ui.openComposer('todo');
    change(select('todo'), 'OPS');
    sb.config.projects = sb.config.projects.filter((p) => p.prefix !== 'OPS');
    sb.store.touch();
    await sb.settle();
    sb.ui.openComposer('doing');
    expect(select('doing').value).toBe('WEB');
  });

  it('has no project to choose on a board with one project', async () => {
    sb = await createSandbox({ config: normalizeConfig({ prefix: 'OP' }), cards: [makeCard('OP-1')] });
    sb.ui.openComposer('todo');
    expect(select('todo')).toBeNull();
    await create('todo', 'Plain');
    expect(sb.card('OP-2')).not.toBeNull();
    // and nothing on the card says a project either
    expect(sb.container.querySelector('.op-card-project')).toBeNull();
    expect(sb.container.querySelectorAll('.op-pill')[0]!.hasAttribute('hidden')).toBe(true);
  });
});

describe('how a project is drawn', () => {
  const project = { prefix: 'WEB', name: 'Website', emoji: '🌐', color: '#0072b2', pattern: 'waves' as const };

  it('applyProjectLook sets and clears the colour and the pattern', () => {
    const el = document.createElement('div');
    applyProjectLook(el, project);
    expect([el.classList.contains('op-tinted'), el.classList.contains('op-patterned'), el.dataset.pattern]).toEqual([
      true,
      true,
      'waves',
    ]);
    applyProjectLook(el, { prefix: 'API', name: 'API' });
    expect(el.classList.contains('op-tinted') || el.classList.contains('op-patterned')).toBe(false);
    expect(el.dataset.pattern).toBeUndefined();
    expect(el.style.getPropertyValue('--op-project')).toBe('');
    applyProjectLook(el, project);
    applyProjectLook(el, undefined);
    expect(el.className).toBe('');
  });

  it('applyProjectColor only touches the colour', () => {
    const el = document.createElement('div');
    applyProjectColor(el, project);
    expect(el.classList.contains('op-tinted')).toBe(true);
    expect(el.classList.contains('op-patterned')).toBe(false);
  });

  it('projectLabel is the emoji and the name, and just the name without an emoji', () => {
    expect(text(projectLabel(project))).toBe('🌐Website');
    expect(projectLabel({ prefix: 'API', name: 'Public API' }).querySelector('.op-project-emoji')).toBeNull();
    expect(projectLabel(project, 'x').className).toBe('x');
  });

  it('projectMark shows the emoji, else the first letter, on the project look', () => {
    expect(text(projectMark(project))).toBe('🌐');
    const plain = projectMark({ prefix: 'API', name: 'public api', pattern: 'grid' }, 24);
    expect(text(plain)).toBe('P');
    expect(plain.style.getPropertyValue('--op-size')).toBe('24px');
    expect(plain.dataset.pattern).toBe('grid');
    expect(plain.getAttribute('aria-hidden')).toBe('true');
  });
});

describe('in Portuguese', () => {
  it('names the project filter and the project select', async () => {
    setLanguage('pt');
    sb = await createSandbox({ config, cards: cards() });
    expect(text(projectPill().querySelector('span'))).toBe('Projeto');
    sb.ui.openComposer('todo');
    expect(sb.column('todo').querySelector('.op-composer-project')!.getAttribute('aria-label')).toBe('Projeto');
  });
});
