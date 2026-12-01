import { PROJECT_COLORS, PROJECT_PATTERNS, type Project, type ProjectPattern } from '@oprojects/core';

/** The first of `options` that no project uses yet; when all are taken, the least used one (the first on a tie). */
function leastUsed<T>(options: readonly T[], used: readonly (T | undefined)[]): T {
  let best: T = options[0] as T;
  let bestCount = Infinity;
  for (const option of options) {
    const count = used.filter((u) => u === option).length;
    if (count < bestCount) {
      best = option;
      bestCount = count;
    }
  }
  return best;
}

/**
 * A colour and a pattern for a new project: ones the other projects do not use, so a new project is told apart from
 * them at once (and, with the pattern, even by someone who cannot tell its colour from another's).
 */
export function nextLook(projects: readonly Project[]): { color: string; pattern: ProjectPattern } {
  return {
    color: leastUsed(
      PROJECT_COLORS,
      projects.map((p) => p.color),
    ),
    pattern: leastUsed(
      PROJECT_PATTERNS,
      projects.map((p) => p.pattern),
    ),
  };
}

/** A free project key for a new project: `NEW`, then `NEW2`, `NEW3`... */
export function freshKey(projects: readonly Project[]): string {
  const taken = new Set(projects.map((p) => p.prefix));
  for (let n = 1; ; n++) {
    const key = n === 1 ? 'NEW' : `NEW${n}`;
    if (!taken.has(key)) return key;
  }
}
