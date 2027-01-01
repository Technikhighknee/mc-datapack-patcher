/** One datapack that is migrated and loaded by the official servers. */
export interface ValidationCase {
  name: string;
  from: string;
  to: string;
  /** Why the migrated datapack is not loaded. Undefined if it is. */
  skipped?: { reason: string; isExpected: boolean };
}

export interface ServerOutcome {
  version: string;
  datapacks: string[];
  hasStarted: boolean;
  problems: string[];
}

export interface ValidationSummary {
  isSuccessful: boolean;
  markdown: string;
}

/**
 * Accounts for every selected case, so that a skipped case is never mistaken for a tested one. A
 * case passes if the servers of both versions accept it. A server loads many datapacks at once and
 * does not always name the one that causes a problem, so a problem counts against all of them.
 */
export function summarizeValidation(
  cases: readonly ValidationCase[],
  outcomes: readonly ServerOutcome[],
): ValidationSummary {
  const failedServers = outcomes.filter((server) => !isAccepted(server));
  const failedVersions = new Set(failedServers.map(({ version }) => version));
  const testedVersions = new Set(outcomes.map(({ version }) => version));
  const attempted = cases.filter((entry) => !entry.skipped);
  const failed = attempted.filter(
    ({ from, to }) =>
      [from, to].some((version) => failedVersions.has(version)) ||
      ![from, to].every((version) => testedVersions.has(version)),
  );
  const skipped = cases.filter((entry) => entry.skipped);
  const unexpected = skipped.filter((entry) => !entry.skipped!.isExpected);

  const lines = [
    '## Server validation',
    '',
    '| Cases | Count |',
    '| --- | --- |',
    `| Selected | ${cases.length} |`,
    `| Loaded before and after the migration | ${attempted.length} |`,
    `| Passed | ${attempted.length - failed.length} |`,
    `| Affected by a server with problems | ${failed.length} |`,
    `| Skipped as expected | ${skipped.length - unexpected.length} |`,
    `| Skipped unexpectedly | ${unexpected.length} |`,
    '',
    `Servers: ${outcomes.length - failedServers.length} of ${outcomes.length} versions accepted all datapacks. This proves that the game loads the files, not that they behave identically.`,
  ];
  for (const { version, hasStarted, problems, datapacks } of failedServers) {
    lines.push('', `### Minecraft ${version}`, '', `Datapacks: ${datapacks.join(', ')}`, '');
    if (!hasStarted) lines.push('The server did not start.', '');
    lines.push('```text', ...problems, '```');
  }
  for (const [title, entries] of [
    ['Skipped unexpectedly', unexpected],
    ['Skipped as expected', skipped.filter((entry) => entry.skipped!.isExpected)],
  ] as const) {
    if (entries.length === 0) continue;
    lines.push('', `### ${title}`, '');
    for (const { name, skipped } of entries) lines.push(`- \`${name}\`: ${skipped!.reason}`);
  }
  return {
    // An empty selection proves nothing, so it must not look like a success.
    isSuccessful:
      cases.length > 0 &&
      failed.length === 0 &&
      failedServers.length === 0 &&
      unexpected.length === 0,
    markdown: `${lines.join('\n')}\n`,
  };
}

export function isAccepted({ hasStarted, problems }: ServerOutcome): boolean {
  return hasStarted && problems.length === 0;
}
