import type { Diagnostic } from '../../src/engine/index.ts';

/** Files that the game ignores in every version, and hints that do not prevent anything. */
const HARMLESS =
  /in namespace|Invalid path in (?:data)?pack|Condition is always (?:true|false) in context/;
const ID = /(?<![\w.-])[a-z0-9_.-]+:([a-z0-9_./-]*[a-z0-9_/-])/g;

/** Returns the problems of a migrated datapack that neither the original nor the report explains. */
export function explainProblems(
  after: readonly string[],
  before: readonly string[],
  diagnostics: readonly Pick<Diagnostic, 'severity' | 'file' | 'message'>[],
): string[] {
  const known = [
    ...before,
    ...diagnostics
      .filter(({ severity }) => severity !== 'info')
      .map(({ file, message }) => `${file ?? ''} ${message}`),
  ].join('\n');
  return after.filter((problem) => {
    if (HARMLESS.test(problem)) return false;
    const names = namesIn(problem.split('\n')[0]!);
    const affected = names.length > 0 ? names : namesIn(problem);
    // A time such as `12:30` is no name, and a problem without any name cannot be explained.
    return affected.length === 0 || affected.some((name) => !known.includes(name));
  });
}

/** Names without their namespace, because reports contain paths of files. */
function namesIn(text: string): string[] {
  const withoutTime = text.replace(/^\[\d\d:\d\d:\d\d\] /, '');
  return [...withoutTime.matchAll(ID)]
    .filter(([id]) => !/^(?:\d+:\d+|minecraft:tags\b)/.test(id))
    .map(([, name]) => name!.replace(/^tags\/[a-z_]+\//, '').replace(/\.json$/, ''));
}
