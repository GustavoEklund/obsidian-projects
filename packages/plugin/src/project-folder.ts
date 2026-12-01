/**
 * The name of the git repository that holds `folder`: the folder itself, or the nearest folder above it inside the
 * vault, that has a `.git`. A project whose cards live in a subfolder of a repository (`my-app/docs/board`) is named
 * after the repository (`my-app`), not after that subfolder. When the repository is the vault itself it is named
 * `vaultName`. Undefined when `folder` is not in a repository.
 *
 * `hasGit(dir)` says whether the vault-relative `dir` ('' = the vault) contains a `.git`.
 */
export async function gitRootName(
  folder: string,
  hasGit: (dir: string) => Promise<boolean>,
  vaultName: string,
): Promise<string | undefined> {
  const parts = folder.split('/').filter(Boolean);
  for (let n = parts.length; n >= 1; n--) {
    // oxlint-disable-next-line no-await-in-loop -- walking up one folder at a time, stopping at the first repository
    if (await hasGit(parts.slice(0, n).join('/'))) return parts[n - 1];
  }
  return (await hasGit('')) ? vaultName || undefined : undefined;
}
