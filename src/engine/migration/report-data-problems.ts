import type { DiagnosticLog } from './diagnostics.ts';
import type { DataProblem } from './verify-data.ts';
import type { Workspace } from './workspace.ts';

const MAX_PROBLEMS_PER_FILE = 3;

/** Problems of a datapack before the migration, by the file that contains them. */
export class KnownProblems {
  private readonly byFile = new Map<string, DataProblem[]>();

  constructor(problems: readonly DataProblem[]) {
    for (const problem of problems) {
      const { path } = problem.file;
      this.byFile.set(path, [...(this.byFile.get(path) ?? []), problem]);
    }
  }

  /**
   * Whether the migration is not responsible for a problem. A missing reference stays the same
   * after a migration. Other problems move and change their text, so any earlier mistake in the
   * structure of the file is accepted as the reason.
   */
  explains(problem: DataProblem, origin: string): boolean {
    const earlier = this.byFile.get(origin) ?? [];
    return problem.kind === 'reference'
      ? earlier.some(({ target }) => target === problem.target)
      : earlier.some(({ kind }) => kind !== 'reference');
  }

  get files(): [path: string, problems: DataProblem[]][] {
    return [...this.byFile];
  }
}

/** Mistakes that the datapack already contains. The author should know, but may not care. */
export function reportExistingProblems(
  known: KnownProblems,
  version: string,
  diagnostics: DiagnosticLog,
): void {
  for (const [path, problems] of known.files) {
    const report = diagnostics.reporterFor(path);
    const external = problems.filter((problem) => problem.isExternal);
    const own = problems.filter((problem) => !problem.isExternal);
    if (own.length > 0) {
      report.warning(
        `Minecraft ${version} probably already has problems with this file: ${describe(own)}.`,
      );
    }
    if (external.length > 0) {
      report.warning(describeExternal(external));
    }
  }
}

/** Mistakes that a patch introduced or did not prevent. */
export function reportNewProblems(
  workspace: Workspace,
  problems: readonly DataProblem[],
  known: KnownProblems,
  options: { version: string; diagnostics: DiagnosticLog },
): void {
  const { version, diagnostics } = options;
  const { origins } = workspace;
  const introduced = new Map<string, DataProblem[]>();
  for (const problem of problems) {
    const { path } = problem.file;
    const origin = origins.get(path) ?? path;
    if (known.explains(problem, origin) || diagnostics.hasUnsupportedIn([path, origin])) continue;
    introduced.set(path, [...(introduced.get(path) ?? []), problem]);
  }
  for (const [path, problems] of introduced) {
    const found = problems.filter((problem) => !problem.isExternal);
    if (found.length === 0) {
      workspace.reportAt(path).warning(describeExternal(problems));
      continue;
    }
    workspace
      .reportAt(path)
      .unsupported(
        `Minecraft ${version} probably cannot load this file: ${describe(found)}. The patch does not cover it yet.`,
      );
  }
}

function describeExternal(problems: readonly DataProblem[]): string {
  return `This file needs a mod or another datapack, so it could not be verified: ${describe(problems)}.`;
}

function describe(problems: readonly DataProblem[]): string {
  const texts = problems
    .slice(0, MAX_PROBLEMS_PER_FILE)
    .map(({ path, message }) => (path ? `\`${path}\`: ${message}` : message));
  const others = problems.length - texts.length;
  return texts.join('; ') + (others > 0 ? ` (and ${others} more)` : '');
}
