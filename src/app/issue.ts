import {
  describeLocation,
  type MigrationReport,
  OUTCOME_LABELS,
  SEVERITY_LABELS,
  sortDiagnostics,
} from '../engine/index.ts';
import { REPOSITORY_URL } from './project-links.ts';

/** What the user wants to report: the result of an upgrade, or why there is none. */
export interface Problem {
  from: string;
  to: string;
  result: MigrationReport | { error: string };
}

export interface IssueOptions {
  /** The commit that the website was built from. */
  revision: string;
  description: string;
  /** Messages can quote commands and file names, so the user decides about them. */
  includesContent: boolean;
}

export interface Issue {
  title: string;
  body: string;
}

/** GitHub rejects longer URLs. */
const MAX_URL_LENGTH = 7500;

/** Contains as many messages as a link can hold, starting with the most important ones. */
export function createIssue(problem: Problem, options: IssueOptions): Issue {
  const messages = options.includesContent ? listMessages(problem) : [];
  let count = messages.length;
  let issue = renderIssue(problem, options, messages);
  while (count > 0 && issueUrl(issue).length > MAX_URL_LENGTH) {
    count--;
    issue = renderIssue(problem, options, messages, count);
  }
  return issue;
}

export function issueUrl({ title, body }: Issue): string {
  return `${REPOSITORY_URL}/issues/new?${new URLSearchParams({ title, body })}`;
}

function renderIssue(
  problem: Problem,
  options: IssueOptions,
  messages: readonly string[],
  count = messages.length,
): Issue {
  const { from, to } = problem;
  const versions = from && to ? `${from} → ${to}` : undefined;
  const omitted = messages.length - count;
  const sections = [
    '## What went wrong?',
    options.description.trim() ||
      '<!-- What did you expect, and what happened in the game instead? -->',
    '## Upgrade',
    [
      ...(versions ? [`- Versions: ${versions}`] : []),
      `- Result: ${'error' in problem.result ? 'The datapack could not be processed' : OUTCOME_LABELS[problem.result.outcome]}`,
      `- Patcher revision: ${options.revision}`,
    ].join('\n'),
    ...('error' in problem.result ? [] : summarizeSteps(problem.result)),
    ...(count > 0 ? ['## Messages', messages.slice(0, count).join('\n')] : []),
    ...(omitted > 0 ? [`${omitted} more messages are in the report. Please attach it.`] : []),
    ...(options.includesContent ? [] : ['The messages of the patcher were not included.']),
  ];
  return {
    title: versions ? `Problem with the upgrade ${versions}` : 'A datapack cannot be processed',
    body: sections.join('\n\n'),
  };
}

/** Numbers only, because nothing else is certain to be free of content from the datapack. */
function summarizeSteps({ steps }: MigrationReport): string[] {
  const rows = steps.flatMap(({ patch, status, diagnostics }) => {
    const counts = Object.entries(SEVERITY_LABELS).flatMap(([severity, label]) => {
      const count = diagnostics.filter((entry) => entry.severity === severity).length;
      return count > 0 ? [`${count} × ${label}`] : [];
    });
    return counts.length > 0 || status !== 'applied'
      ? [`- \`${patch}\` (${status}): ${counts.join(', ') || 'no messages'}`]
      : [];
  });
  return rows.length > 0 ? ['## Patches with messages', rows.join('\n')] : [];
}

function listMessages({ result }: Problem): string[] {
  if ('error' in result) return [`- ${result.error}`];
  const entries = result.steps.flatMap(({ patch, diagnostics }) =>
    diagnostics.map((diagnostic) => ({ ...diagnostic, patch })),
  );
  const unique = new Map<string, { line: string; repetitions: number }>();
  for (const entry of sortDiagnostics(entries) as typeof entries) {
    const key = JSON.stringify([entry.patch, entry.severity, entry.message]);
    const known = unique.get(key);
    if (known) {
      known.repetitions++;
      continue;
    }
    const location = describeLocation(entry);
    unique.set(key, {
      line: `- **${SEVERITY_LABELS[entry.severity]}** (${entry.patch})${location && ` \`${location}\``}: ${entry.message}`,
      repetitions: 0,
    });
  }
  return [...unique.values()].map(({ line, repetitions }) =>
    repetitions > 0 ? `${line} (and ${repetitions} more places)` : line,
  );
}
