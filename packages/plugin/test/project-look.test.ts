import { PROJECT_COLORS, PROJECT_PATTERNS, type Project } from '@oprojects/core';
import { describe, expect, it } from 'vitest';
import { freshKey, nextLook } from '../src/project-look';

const project = (prefix: string, extra: Partial<Project> = {}): Project => ({ prefix, name: prefix, ...extra });

describe('nextLook', () => {
  it('starts with the first colour and pattern when nothing is taken', () => {
    expect(nextLook([])).toEqual({ color: PROJECT_COLORS[0], pattern: PROJECT_PATTERNS[0] });
    expect(nextLook([project('AA')])).toEqual({ color: PROJECT_COLORS[0], pattern: PROJECT_PATTERNS[0] });
  });

  it('skips what the other projects already use', () => {
    const taken = [
      project('AA', { color: PROJECT_COLORS[0], pattern: PROJECT_PATTERNS[0] }),
      project('BB', { color: PROJECT_COLORS[1], pattern: PROJECT_PATTERNS[2] }),
    ];
    expect(nextLook(taken)).toEqual({ color: PROJECT_COLORS[2], pattern: PROJECT_PATTERNS[1] });
  });

  it('gives the same look to every project in turn, never twice before all are used', () => {
    const projects: Project[] = [];
    for (let i = 0; i < PROJECT_COLORS.length; i++) {
      const look = nextLook(projects);
      expect(projects.some((p) => p.color === look.color)).toBe(false);
      projects.push(project(`P${i}X`, look));
    }
    expect(new Set(projects.map((p) => p.color)).size).toBe(PROJECT_COLORS.length);
  });

  it('reuses the least used look once every colour and pattern is taken', () => {
    const projects = PROJECT_COLORS.map((color, i) =>
      project(`P${i}X`, { color, pattern: PROJECT_PATTERNS[i % PROJECT_PATTERNS.length] }),
    );
    projects.push(project('EXTRA', { color: PROJECT_COLORS[0], pattern: PROJECT_PATTERNS[0] }));
    const look = nextLook(projects);
    expect(look.color).toBe(PROJECT_COLORS[1]);
    expect(PROJECT_COLORS).toContain(look.color);
    expect(PROJECT_PATTERNS).toContain(look.pattern);
  });
});

describe('freshKey', () => {
  it('is NEW while it is free, then NEW2, NEW3', () => {
    expect(freshKey([])).toBe('NEW');
    expect(freshKey([project('NEW')])).toBe('NEW2');
    expect(freshKey([project('NEW'), project('NEW2'), project('OTHER')])).toBe('NEW3');
  });

  it('always makes a valid key', () => {
    const projects: Project[] = [];
    for (let i = 0; i < 12; i++) projects.push(project(freshKey(projects)));
    expect(projects.map((p) => p.prefix).every((k) => /^[A-Z][A-Z0-9]{1,9}$/.test(k))).toBe(true);
    expect(new Set(projects.map((p) => p.prefix)).size).toBe(12);
  });
});
