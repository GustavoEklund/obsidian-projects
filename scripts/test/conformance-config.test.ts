import { describe, expect, it } from 'vitest';
import { generate } from '../conformance/config.fixture';
import { render } from '../conformance/lib';

describe('the config conformance generator', () => {
  it('is deterministic', () => {
    expect(render(generate())).toBe(render(generate()));
  });

  it('is substantial and covers every group of case', () => {
    const { cases } = generate();
    expect(cases.length).toBeGreaterThan(1000);
    for (const group of ['prefix', 'slug', 'folder', 'normalize', 'helper'])
      expect(cases.some((c) => c.id.startsWith(`${group}:`))).toBe(true);
  });

  it('produces both default and customised boards, and rejected and accepted prefixes', () => {
    const { cases } = generate();
    const prefixes = cases.filter((c) => c.id.startsWith('prefix:')).map((c) => c.expected);
    expect(prefixes).toContain(true);
    expect(prefixes).toContain(false);
    const normalized = cases
      .filter((c) => c.id.startsWith('normalize:'))
      .map((c) => (c.expected as { projects: { prefix: string }[] }).projects.map((p) => p.prefix).join());
    expect(new Set(normalized).size).toBeGreaterThan(3);
  });

  it('covers projects: several of them, every decoration, and the helpers that look one up', () => {
    const { cases } = generate();
    const boards = cases
      .filter((c) => c.id.startsWith('normalize:'))
      .map((c) => (c.expected as { projects: { emoji?: string; color?: string; pattern?: string }[] }).projects);
    expect(boards.some((projects) => projects.length > 1)).toBe(true);
    expect(boards.flat().some((p) => p.emoji)).toBe(true);
    expect(boards.flat().some((p) => p.color)).toBe(true);
    expect(boards.flat().some((p) => p.pattern)).toBe(true);
    for (const group of ['multi', 'prefix', 'of', 'resolve'])
      expect(cases.some((c) => c.id.startsWith(`project:${group}:`))).toBe(true);
  });
});
