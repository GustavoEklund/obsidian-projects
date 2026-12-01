// Conformance cases for the board configuration (packages/core/src/config.ts), ported by packages/mcp/src/config.rs.
import {
  columnById,
  displayColumn,
  isDoneStatus,
  isMultiProject,
  isValidPrefix,
  cardFolders,
  keyPrefix,
  normalizeConfig,
  normalizeFolder,
  projectFolder,
  projectOf,
  resolveColumn,
  resolveProject,
  slugifyColumnId,
} from '@oprojects/core';
import { chance, int, pick, rng, type Case, type FixtureFile, type Random } from './lib';

export const name = 'config';

const ALNUM = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const NAME_PIECES = [
  'é',
  'ü',
  'ñ',
  'ç',
  'Å',
  'ǅ',
  'ß',
  'İ',
  'ı',
  'Ω',
  '日',
  '本',
  '🙂',
  '_',
  '-',
  ' ',
  '/',
  '.',
  '!',
  '́',
  'ﬁ',
  'Ⅷ',
  '①',
  ' ',
  '\t',
  ...'abcXYZ019',
];
const TRICKY_SPACE = ['\u0085', '﻿', ' ', '　', ' ', '​', ' ', '\t'];

function piecesString(r: Random, pieces: string[], max: number): string {
  return Array.from({ length: int(r, 0, max) }, () => pick(r, pieces)).join('');
}

/** A value of any JSON type, biased towards the ones a hand-edited settings file really contains. */
function junk(r: Random): unknown {
  return pick(r, [
    null,
    true,
    false,
    0,
    1,
    -1,
    2.5,
    7.9,
    1e6,
    '',
    ' ',
    'text',
    ' padded ',
    [],
    {},
    [1, 2],
    { a: 1 },
    ['x', 3, null],
    'WEB',
    'web',
    '../..',
    '/Work\\Board/',
    42,
  ]);
}

function padded(r: Random, s: string): string {
  return chance(r, 0.3) ? `${pick(r, TRICKY_SPACE)}${s}${pick(r, TRICKY_SPACE)}` : s;
}

function rawColumn(r: Random): unknown {
  if (chance(r, 0.08)) return junk(r);
  const column: Record<string, unknown> = {};
  const label = padded(
    r,
    chance(r, 0.6)
      ? piecesString(r, NAME_PIECES, 6)
      : pick(r, ['Backlog', 'To do', 'In Review', 'Done', 'QA', 'Café', 'todo', 'doing']),
  );
  if (chance(r, 0.85)) column.name = label;
  if (chance(r, 0.7))
    column.id = chance(r, 0.5)
      ? pick(r, ['todo', 'doing', 'done', 'review', 'a', 'qa', 'UPPER', 'Needs Review!', '-bad', '_bad', 'ok-id_1', ''])
      : piecesString(r, NAME_PIECES, 5);
  if (chance(r, 0.4)) column.done = chance(r, 0.6) ? true : junk(r);
  if (chance(r, 0.4)) column.wip = chance(r, 0.6) ? pick(r, [1, 2, 3, 4.7, 0.5, 0, -3, 100]) : junk(r);
  if (chance(r, 0.05)) column.extra = junk(r);
  return column;
}

const EMOJIS = ['🌐', '🚀', '👨‍👩‍👧‍👦', '🇧🇷', '❤️', ' 🌐 ', '', ' ', 'ab', '1'.repeat(12), '1'.repeat(13), '日本', 'é'];
const COLORS = ['#0072b2', '#0072B2', '#fff', '#12345g', 'red', '', ' #0072b2 ', '0072b2', '#0072b2ff', '#E69F00'];
const PATTERNS = ['dots', 'grid', 'hexagons', 'Dots', 'plaid', '', ' dots ', 'stripes'];

function rawProject(r: Random): unknown {
  if (chance(r, 0.1)) return junk(r);
  const project: Record<string, unknown> = {};
  if (chance(r, 0.9))
    project.prefix = chance(r, 0.7)
      ? padded(r, pick(r, ['WEB', 'web', 'API', 'OPS', 'A', '1AB', 'A B', 'TOOLONGPREFIX', 'x9', 'ß', '']))
      : junk(r);
  if (chance(r, 0.7))
    project.name = chance(r, 0.7) ? padded(r, pick(r, ['Website', 'Public API', ' Zoë ', 'Café', '', ' '])) : junk(r);
  if (chance(r, 0.5)) project.emoji = chance(r, 0.8) ? pick(r, EMOJIS) : junk(r);
  if (chance(r, 0.5)) project.color = chance(r, 0.8) ? pick(r, COLORS) : junk(r);
  if (chance(r, 0.5)) project.pattern = chance(r, 0.8) ? pick(r, PATTERNS) : junk(r);
  if (chance(r, 0.4))
    project.folder = chance(r, 0.75)
      ? padded(
          r,
          pick(r, ['Cards', 'Work/Web', '/Work\\Api/', 'Cards/sub', 'Cards/sub/deep', '../..', '', ' ', 'Zoë/Ünï']),
        )
      : junk(r);
  if (chance(r, 0.05)) project.extra = junk(r);
  return project;
}

function rawConfig(r: Random): unknown {
  if (chance(r, 0.06)) return junk(r);
  const config: Record<string, unknown> = {};
  const maybe = (key: string, p: number, value: () => unknown) => {
    if (chance(r, p)) config[key] = value();
  };
  maybe('folder', 0.7, () =>
    chance(r, 0.6)
      ? padded(
          r,
          pick(r, [
            'Cards',
            'Work/Board',
            '/Work\\Board/',
            '../../etc/./passwd',
            'a//b///c',
            '..',
            '',
            ' ',
            'Zoë/Ünïcode',
          ]),
        )
      : junk(r),
  );
  maybe('prefix', 0.8, () =>
    chance(r, 0.6)
      ? padded(r, pick(r, ['OP', 'web', 'WEB', 'A', '1AB', 'A B', 'TOOLONGPREFIX', 'ABCDEFGHIJ', 'x9', 'ß', '']))
      : junk(r),
  );
  maybe('projects', 0.55, () => (chance(r, 0.9) ? Array.from({ length: int(r, 0, 4) }, () => rawProject(r)) : junk(r)));
  maybe('columns', 0.8, () => (chance(r, 0.9) ? Array.from({ length: int(r, 0, 6) }, () => rawColumn(r)) : junk(r)));
  maybe('hideDoneAfterDays', 0.6, () => (chance(r, 0.6) ? pick(r, [0, 1, 7, 14, 7.9, -1, 365, 1e5]) : junk(r)));
  maybe('me', 0.6, () => (chance(r, 0.6) ? padded(r, pick(r, ['Ana', 'Zoë', ' Bruno ', ''])) : junk(r)));
  maybe('members', 0.6, () =>
    chance(r, 0.85)
      ? Array.from({ length: int(r, 0, 6) }, () =>
          chance(r, 0.8) ? padded(r, pick(r, ['Ana', 'Bruno', 'Ana', 'Carla', '', ' ', 'Zoë'])) : junk(r),
        )
      : junk(r),
  );
  maybe('version', 0.3, () => 1);
  maybe('unknown', 0.2, () => junk(r));
  return config;
}

export function generate(): FixtureFile {
  const r = rng(424242);
  const cases: Case[] = [];

  // --- isValidPrefix -------------------------------------------------------------------------------------------------
  const prefixes = [
    'OP',
    'AB',
    'WEB',
    'A1',
    'ABCDEFGHIJ',
    'X9Y8Z7',
    '',
    'A',
    'a1',
    'op',
    '1AB',
    'ABCDEFGHIJK',
    'A-B',
    'A B',
    'AÉ',
    '_AB',
    'AB\n',
    ' AB',
    'AB ',
  ];
  for (let i = 0; i < 150; i++)
    prefixes.push(
      chance(r, 0.7)
        ? Array.from({ length: int(r, 0, 12) }, () => pick(r, [...ALNUM])).join('')
        : piecesString(r, [...ALNUM, 'a', '-', ' ', 'É'], 11),
    );
  prefixes.forEach((s, i) => cases.push({ id: `prefix:${i}`, input: s, expected: isValidPrefix(s) }));

  // --- slugifyColumnId --------------------------------------------------------------------------------------------------
  const names = [
    'In Review',
    '  Zoë  Müller!! ',
    'Café / Bar',
    'WIP_2',
    '',
    '   ',
    '!!!',
    '日本語',
    '---',
    '🙂',
    'ÀÉÎÓÜ',
    'İstanbul',
    'Straße',
    'ﬁne',
    'Ⅷ ①',
    'áb',
    'x--y',
    '-lead',
    'trail-',
  ];
  for (let i = 0; i < 220; i++) names.push(piecesString(r, NAME_PIECES, 10));
  names.forEach((s, i) => cases.push({ id: `slug:${i}`, input: s, expected: slugifyColumnId(s) }));

  // --- normalizeFolder -------------------------------------------------------------------------------------------------
  const folders = [
    '/Cards/',
    'Work\\Board',
    '../../etc/./passwd',
    'a//b///c',
    '..',
    '',
    '.',
    '/',
    '\\',
    'a/./b/../c',
    ' spaced / dir ',
    'Zoë/Ünïcode',
  ];
  for (let i = 0; i < 120; i++)
    folders.push(piecesString(r, ['a', 'b', '/', '\\', '.', '..', '/', ' ', 'é', 'Cards'], 9));
  folders.forEach((s, i) => cases.push({ id: `folder:${i}`, input: s, expected: normalizeFolder(s) }));

  // --- normalizeConfig --------------------------------------------------------------------------------------------------
  const raws: unknown[] = [
    undefined,
    null,
    0,
    1,
    'text',
    true,
    [],
    [1, 2],
    {},
    { prefix: 'web' },
    { prefix: '  web  ' },
    {
      projects: [
        { prefix: 'web', name: ' Website ', emoji: ' 🌐 ', color: '#0072B2', pattern: 'grid' },
        { prefix: 'API' },
      ],
    },
    { projects: [{ prefix: 'WEB' }, { prefix: 'web', name: 'Again' }, null, 3, { name: 'No key' }] },
    {
      projects: [
        { prefix: 'WEB', folder: '/Repos/web/docs/board/' },
        { prefix: 'API', folder: 'Cards/api' },
        { prefix: 'OPS', folder: '' },
      ],
    },
    { projects: [], prefix: 'old' },
    { projects: 'nope', prefix: 'old' },
    { projects: [{ prefix: 'bad key' }], prefix: 'old' },
    { folder: '/Work\\Board/' },
    { hideDoneAfterDays: 7.9 },
    { hideDoneAfterDays: 0 },
    { hideDoneAfterDays: -1 },
    { me: '  Ana ' },
    { members: [' Ana ', 'Ana', 'Bruno', '', '  ', 3, null, 'Bruno '] },
    { columns: [{ id: 'qa' }, { name: 'Ready to ship' }] },
    {
      columns: [
        { id: 'a', name: 'A', done: true, wip: 4.7 },
        { id: 'b', name: 'B', done: 'true', wip: 0 },
        { id: 'c', name: 'C', wip: 0.5 },
      ],
    },
    {
      columns: [
        { id: 'Needs Review!', name: 'Needs review' },
        { id: 'todo', name: 'To do' },
        { id: 'todo', name: 'Duplicate' },
        { name: 'Backlog items' },
        { id: 'UPPER', name: 'Upper' },
      ],
    },
    JSON.parse('{"__proto__": {"polluted": true}, "constructor": {"x": 1}, "extra": 1, "prefix": "OK"}'),
  ];
  for (let i = 0; i < 420; i++) raws.push(rawConfig(r));
  raws.forEach((raw, i) =>
    cases.push({ id: `normalize:${i}`, input: raw === undefined ? null : raw, expected: normalizeConfig(raw) }),
  );

  // --- column helpers ---------------------------------------------------------------------------------------------------
  const boards = [
    {
      columns: [
        { id: 'todo', name: 'To Do' },
        { id: 'in-review', name: 'In Review' },
        { id: 'done', name: 'Done', done: true },
      ],
    },
    {
      columns: [
        { id: 'a', name: 'Alpha' },
        { id: 'b', name: 'Beta' },
      ],
    },
    {},
  ];
  const needles = [
    'todo',
    'TODO',
    'To Do',
    'in-review',
    '  IN REVIEW ',
    'done',
    'DONE',
    'ghost',
    '',
    ' todo ',
    'a',
    'Beta',
    'Alpha',
    'doing',
    'In Progress',
  ];
  boards.forEach((raw, b) => {
    const config = normalizeConfig(raw);
    needles.forEach((needle, n) => {
      const out = (op: string, expected: unknown) =>
        cases.push({ id: `helper:${op}:${b}:${n}`, input: { raw, needle }, expected: expected ?? null });
      out('by-id', columnById(config, needle));
      out('display', displayColumn(config, needle));
      out('is-done', isDoneStatus(config, needle));
      out('resolve', resolveColumn(config, needle));
    });
  });

  // --- project helpers ---------------------------------------------------------------------------------------------
  const projectBoards = [
    {},
    { prefix: 'WEB' },
    { projects: [{ prefix: 'WEB', name: 'Website' }, { prefix: 'API', name: 'Café API' }, { prefix: 'OPS' }] },
  ];
  const keys = [
    'WEB-1',
    'API-12',
    'OPS-3',
    'OP-1',
    'web-1',
    'WEB-',
    'WEB',
    '',
    'not a key',
    'WEB-1x',
    'A-1',
    'ABCDEFGHIJK-1',
  ];
  const projectNames = [
    'web',
    ' WEB ',
    'website',
    'CAFÉ api',
    'cafe api',
    'api',
    'OPS',
    'ops',
    'nope',
    '',
    ' ',
    'Website ',
  ];
  projectBoards.forEach((raw, b) => {
    const config = normalizeConfig(raw);
    cases.push({ id: `project:multi:${b}`, input: { raw }, expected: isMultiProject(config) });
    keys.forEach((key, n) => {
      cases.push({ id: `project:prefix:${b}:${n}`, input: { raw, key }, expected: keyPrefix(key) ?? null });
      cases.push({ id: `project:of:${b}:${n}`, input: { raw, key }, expected: projectOf(config, key) ?? null });
    });
    projectNames.forEach((needle, n) =>
      cases.push({
        id: `project:resolve:${b}:${n}`,
        input: { raw, needle },
        expected: resolveProject(config, needle) ?? null,
      }),
    );
  });

  // --- where the cards live ------------------------------------------------------------------------------------------
  const folderBoards: unknown[] = [
    {},
    { folder: 'Work' },
    { projects: [{ prefix: 'WEB', folder: 'Work/Web' }, { prefix: 'API' }] },
    {
      folder: 'Cards',
      projects: [
        { prefix: 'WEB', folder: 'Cards/web' },
        { prefix: 'API', folder: 'Cards' },
      ],
    },
    {
      folder: 'Cards',
      projects: [
        { prefix: 'WEB', folder: 'Cards/web' },
        { prefix: 'API', folder: 'Cards/web/deep' },
      ],
    },
    {
      folder: 'Cards',
      projects: [
        { prefix: 'WEB', folder: 'Cardsx' },
        { prefix: 'API', folder: 'Cards' },
      ],
    },
    {
      folder: 'A',
      projects: [
        { prefix: 'WEB', folder: 'B' },
        { prefix: 'API', folder: 'B' },
        { prefix: 'OPS', folder: 'C/d' },
      ],
    },
  ];
  folderBoards.forEach((raw, b) => {
    const config = normalizeConfig(raw);
    cases.push({ id: `folders:all:${b}`, input: { raw }, expected: cardFolders(config) });
    config.projects.forEach((project, n) =>
      cases.push({
        id: `folders:of:${b}:${n}`,
        input: { raw, prefix: project.prefix },
        expected: projectFolder(config, project),
      }),
    );
  });
  for (let i = 0; i < 80; i++) {
    const raw = rawConfig(r);
    const config = normalizeConfig(raw);
    cases.push({ id: `folders:all:random:${i}`, input: { raw }, expected: cardFolders(config) });
  }

  return {
    description:
      'normalizeConfig and its helpers: tolerant parsing of a hand-edited settings object, projects (and where their cards live), column lookups, prefix/folder/slug rules.',
    cases,
  };
}
