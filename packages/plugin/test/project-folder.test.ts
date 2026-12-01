import { describe, expect, it } from 'vitest';
import { gitRootName } from '../src/project-folder';

/** A vault whose folders that contain a `.git` are the given ones ('' = the vault itself). */
const vault = (...repos: string[]) => {
  const asked: string[] = [];
  return { hasGit: async (dir: string) => (asked.push(dir), repos.includes(dir)), asked };
};

describe('gitRootName', () => {
  it('names the project after the repository, not after the subfolder that holds the cards', async () => {
    expect(await gitRootName('retro-tech/docs/board', vault('retro-tech').hasGit, 'Vault')).toBe('retro-tech');
  });

  it('is the folder itself when the cards are at the root of the repository', async () => {
    expect(await gitRootName('retro-tech', vault('retro-tech').hasGit, 'Vault')).toBe('retro-tech');
  });

  it('takes the nearest repository when one is inside another', async () => {
    expect(await gitRootName('mono/apps/web/board', vault('mono', 'mono/apps/web').hasGit, 'Vault')).toBe('web');
  });

  it('stops at the first repository it finds, nearest first', async () => {
    const v = vault('a');
    await gitRootName('a/b/c', v.hasGit, 'Vault');
    expect(v.asked).toEqual(['a/b/c', 'a/b', 'a']);
  });

  it('names the vault when the vault itself is the repository', async () => {
    expect(await gitRootName('Cards', vault('').hasGit, 'My Vault')).toBe('My Vault');
    expect(await gitRootName('', vault('').hasGit, 'My Vault')).toBe('My Vault');
    expect(await gitRootName('Cards', vault('').hasGit, '')).toBeUndefined();
  });

  it('is undefined when the folder is not in a repository', async () => {
    expect(await gitRootName('Cards/sub', vault().hasGit, 'Vault')).toBeUndefined();
    expect(await gitRootName('', vault().hasGit, 'Vault')).toBeUndefined();
  });

  it('ignores empty path parts', async () => {
    expect(await gitRootName('/repo//docs/', vault('repo').hasGit, 'Vault')).toBe('repo');
  });
});
