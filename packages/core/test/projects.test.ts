import { beforeEach, describe, expect, it } from 'vitest';
import { cardFolders, normalizeConfig, projectFolder } from '../src/config';
import { filterCards } from '../src/query';
import { CardService, ValidationError } from '../src/service';
import { MemoryStorage } from '../src/storage';

const config = normalizeConfig({
  projects: [
    { prefix: 'WEB', name: 'Website', emoji: '🌐', color: '#0072b2', pattern: 'dots' },
    { prefix: 'API', name: 'Public API' },
  ],
});
const single = normalizeConfig({ prefix: 'WEB' });

let clock: Date;
beforeEach(() => {
  clock = new Date('2026-10-14T12:00:00.000Z');
});

function setup(c = config) {
  const storage = new MemoryStorage();
  const svc = new CardService(storage, c, {
    now: () => (clock = new Date(clock.getTime() + 1000)),
  });
  return { storage, svc };
}

describe('creating cards in a board with several projects', () => {
  it('numbers each project on its own and keeps every card in the one cards folder', async () => {
    const { storage, svc } = setup();
    const keys = [
      (await svc.create({ title: 'a', project: 'WEB' })).key,
      (await svc.create({ title: 'b', project: 'API' })).key,
      (await svc.create({ title: 'c', project: 'WEB' })).key,
      (await svc.create({ title: 'd', project: 'API' })).key,
    ];
    expect(keys).toEqual(['WEB-1', 'API-1', 'WEB-2', 'API-2']);
    expect([...storage.files.keys()].sort()).toEqual([
      'Cards/API-1.md',
      'Cards/API-2.md',
      'Cards/WEB-1.md',
      'Cards/WEB-2.md',
    ]);
  });

  it('takes the project by key or by name, in any case', async () => {
    const { svc } = setup();
    expect((await svc.create({ title: 'a', project: ' web ' })).key).toBe('WEB-1');
    expect((await svc.create({ title: 'b', project: 'public api' })).key).toBe('API-1');
  });

  it('asks which project when none is given, and lists the options', async () => {
    const { svc } = setup();
    await expect(svc.create({ title: 'a' })).rejects.toThrow(/Which project .* WEB, API/);
    await expect(svc.create({ title: 'a', project: '  ' })).rejects.toBeInstanceOf(ValidationError);
  });

  it('rejects a project the board does not have', async () => {
    const { svc } = setup();
    await expect(svc.create({ title: 'a', project: 'OPS' })).rejects.toThrow('Unknown project "OPS" (valid: WEB, API)');
  });

  it('does not need the project while the board has only one', async () => {
    const { svc } = setup(single);
    expect((await svc.create({ title: 'a' })).key).toBe('WEB-1');
    expect((await svc.create({ title: 'b', project: 'WEB' })).key).toBe('WEB-2');
  });

  it('lets an epic of one project be the parent of a card of another', async () => {
    const { svc } = setup();
    const epic = await svc.create({ title: 'Launch', type: 'epic', project: 'WEB' });
    const card = await svc.create({ title: 'Document it', project: 'API', parent: epic.key });
    expect(card.parent).toBe('WEB-1');
  });
});

describe('card keys in a board with several projects', () => {
  it('accepts a full key in any case', () => {
    const { svc } = setup();
    expect(svc.resolveKey('web-12')).toBe('WEB-12');
    expect(svc.resolveKey(' API-3 ')).toBe('API-3');
  });

  it('does not guess the project for a bare number', () => {
    const { svc } = setup();
    expect(() => svc.resolveKey('12')).toThrow(/could be a card of any project \(WEB, API\).*like WEB-12/);
    expect(() => svc.resolveKey('nope')).toThrow('is not a card key (expected WEB-123)');
  });

  it('still means the only project for a bare number while there is one', () => {
    const { svc } = setup(single);
    expect(svc.resolveKey('12')).toBe('WEB-12');
    expect(() => svc.resolveKey('nope')).toThrow('(expected WEB-123 or 123)');
  });
});

describe('finding cards by project', () => {
  async function board() {
    const { svc } = setup();
    for (const [project, title] of [
      ['WEB', 'Landing page'],
      ['API', 'Rate limits'],
      ['WEB', 'Pricing'],
      ['API', 'Pagination'],
    ] as const)
      await svc.create({ title, project });
    return svc;
  }

  it('returns only the cards of the projects asked for, by key or name', async () => {
    const svc = await board();
    expect((await svc.find({ project: ['WEB'] })).map((c) => c.key)).toEqual(['WEB-1', 'WEB-2']);
    expect((await svc.find({ project: ['public api'] })).map((c) => c.key)).toEqual(['API-1', 'API-2']);
    expect((await svc.find({ project: ['web', 'API'] })).map((c) => c.key).sort()).toEqual([
      'API-1',
      'API-2',
      'WEB-1',
      'WEB-2',
    ]);
  });

  it('returns everything when no project is asked for', async () => {
    const svc = await board();
    expect(await svc.find({})).toHaveLength(4);
    expect(await svc.find({ project: [] })).toHaveLength(4);
  });

  it('rejects an unknown project instead of returning nothing', async () => {
    const svc = await board();
    await expect(svc.find({ project: ['OPS'] })).rejects.toThrow('Unknown project "OPS"');
  });

  it('combines with the other filters', async () => {
    const svc = await board();
    expect((await svc.find({ project: ['API'], text: 'rate' })).map((c) => c.key)).toEqual(['API-1']);
  });

  it('filterCards matches a card of an unknown project only when no project is asked for', async () => {
    const svc = await board();
    const cards = await svc.find({});
    expect(filterCards(cards, { project: ['OPS'] }, config)).toEqual([]);
    expect(filterCards(cards, { project: ['WEB'] }, config).map((c) => c.key)).toEqual(['WEB-1', 'WEB-2']);
    expect(filterCards(cards, {}, config)).toHaveLength(4);
  });
});

describe('projects that keep their cards in a folder of their own', () => {
  const folders = normalizeConfig({
    folder: 'Cards',
    projects: [
      { prefix: 'WEB', name: 'Website', folder: '/Repos/web/board/' },
      { prefix: 'API', name: 'Public API' },
      { prefix: 'OPS', name: 'Ops', folder: 'Cards/ops' },
    ],
  });

  it('normalizes the folder, and leaves a project without one on the default', () => {
    expect(folders.projects.map((p) => p.folder)).toEqual(['Repos/web/board', undefined, 'Cards/ops']);
    expect(folders.projects.map((p) => projectFolder(folders, p))).toEqual(['Repos/web/board', 'Cards', 'Cards/ops']);
    expect(normalizeConfig({ projects: [{ prefix: 'WEB', folder: '  ' }] }).projects[0]).not.toHaveProperty('folder');
    expect(normalizeConfig({ projects: [{ prefix: 'WEB', folder: '../..' }] }).projects[0]).not.toHaveProperty(
      'folder',
    );
  });

  it('lists each folder once and leaves out one that is inside another (listing is recursive)', () => {
    expect(cardFolders(folders)).toEqual(['Cards', 'Repos/web/board']);
    expect(cardFolders(normalizeConfig({}))).toEqual(['Cards']);
    expect(
      cardFolders(
        normalizeConfig({
          folder: 'A',
          projects: [
            { prefix: 'WEB', folder: 'B' },
            { prefix: 'API', folder: 'B' },
          ],
        }),
      ),
    ).toEqual(['A', 'B']);
    // `Cardsx` is not inside `Cards`
    expect(cardFolders(normalizeConfig({ folder: 'Cards', projects: [{ prefix: 'WEB', folder: 'Cardsx' }] }))).toEqual([
      'Cards',
      'Cardsx',
    ]);
  });

  it('creates each card in its project folder, and finds it there and by scanning', async () => {
    const { storage, svc } = setup(folders);
    const web = await svc.create({ title: 'a', project: 'WEB' });
    const api = await svc.create({ title: 'b', project: 'API' });
    const ops = await svc.create({ title: 'c', project: 'OPS' });
    expect([web.path, api.path, ops.path]).toEqual([
      'Repos/web/board/WEB-1.md',
      'Cards/API-1.md',
      'Cards/ops/OPS-1.md',
    ]);
    expect([...storage.files.keys()].sort()).toEqual([
      'Cards/API-1.md',
      'Cards/ops/OPS-1.md',
      'Repos/web/board/WEB-1.md',
    ]);
    expect((await svc.get('web-1')).path).toBe('Repos/web/board/WEB-1.md');
    expect((await svc.find({})).map((c) => c.key).sort()).toEqual(['API-1', 'OPS-1', 'WEB-1']);
  });

  it('reads cards from every folder, even a nested one, once', async () => {
    const { storage, svc } = setup(folders);
    const note = (key: string) =>
      `---\nkey: ${key}\ntitle: ${key}\nstatus: todo\nrank: V\ncreated: 2026-10-01T10:00:00.000Z\nupdated: 2026-10-01T10:00:00.000Z\n---\n`;
    for (const path of ['Repos/web/board/WEB-5.md', 'Cards/API-2.md', 'Cards/ops/deep/OPS-2.md', 'Elsewhere/WEB-9.md'])
      storage.files.set(path, note(path.split('/').pop()!.replace('.md', '')));
    expect((await svc.list()).map((c) => c.key).sort()).toEqual(['API-2', 'OPS-2', 'WEB-5']);
    // numbering goes on from the highest card of the project, wherever it is
    expect((await svc.create({ title: 'next', project: 'WEB' })).key).toBe('WEB-6');
    // a card outside every folder is not on the board, and a direct get does not find it either
    await expect(svc.get('WEB-9')).rejects.toThrow('Card WEB-9 not found');
  });

  it('finds a card whose project is not on the board in the default folder', async () => {
    const { storage, svc } = setup(folders);
    storage.files.set(
      'Cards/OLD-1.md',
      '---\nkey: OLD-1\ntitle: Old\nstatus: todo\nrank: V\ncreated: 2026-10-01T10:00:00.000Z\nupdated: 2026-10-01T10:00:00.000Z\n---\n',
    );
    expect((await svc.get('OLD-1')).path).toBe('Cards/OLD-1.md');
  });
});
