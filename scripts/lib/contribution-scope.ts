export type ContributionScope =
  | { kind: 'patch'; patch: string }
  | { kind: 'infrastructure' }
  | { kind: 'mixed'; problem: string };

/**
 * Classifies a pull request by the files it changes. A patch contribution changes one patch
 * directory and nothing else.
 */
export function classifyChanges(files: readonly string[]): ContributionScope {
  const patches = new Set<string>();
  const others: string[] = [];
  for (const file of files) {
    const patch = /^patches\/([^/]+)\//.exec(file)?.[1];
    if (patch) patches.add(patch);
    else others.push(file);
  }
  const [patch, ...morePatches] = patches;
  if (patch === undefined) return { kind: 'infrastructure' };
  if (others.length > 0) {
    return {
      kind: 'mixed',
      problem: `This pull request changes patches and files outside of them: ${others.join(', ')}`,
    };
  }
  if (morePatches.length > 0) {
    return {
      kind: 'mixed',
      problem: `This pull request changes several patches: ${[...patches].join(', ')}`,
    };
  }
  return { kind: 'patch', patch };
}
