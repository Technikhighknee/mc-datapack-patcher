/**
 * Keeps the GitHub issues about missing transitions up to date: creates one for every transition
 * that has none yet and closes those that a patch has resolved.
 *
 *   node scripts/report-missing-transitions.ts [--dry-run]
 */
import { appendFileSync } from 'node:fs';
import { formatPackFormat } from '../src/engine/index.ts';
import { findGapsToLatest } from '../src/engine/patches/coverage.ts';
import { loadPatches } from './lib/load-patches.ts';
import { loadReleases } from './lib/load-releases.ts';
import { fetchOfficialPackFormat, findPatchNotesUrl } from './lib/official-versions.ts';
import {
  draftIssue,
  findResolvedIssues,
  type IssueDraft,
  type TransitionIssue,
  withoutIssue,
} from './lib/transition-issues.ts';

const LABEL = 'missing-transition';
const isDryRun = process.argv.includes('--dry-run');
const repository = process.env.GITHUB_REPOSITORY ?? 'Technikhighknee/mc-datapack-patcher';

const gaps = findGapsToLatest(await loadPatches(), loadReleases());
const issues = isDryRun ? [] : await fetchIssues();
const unreported = withoutIssue(
  gaps,
  issues.map((issue) => issue.body ?? ''),
);
console.log(`${gaps.length} missing transitions, ${unreported.length} without an issue`);

for (const transition of unreported) {
  const { from, to } = transition;
  const [sourceFormat, targetFormat, patchNotesUrl] = await Promise.all([
    fetchOfficialPackFormat(from.id),
    fetchOfficialPackFormat(to.id),
    findPatchNotesUrl(to.id),
  ]);
  const issue = draftIssue(transition, {
    repository,
    patchNotesUrl,
    formats: { from: formatPackFormat(sourceFormat), to: formatPackFormat(targetFormat) },
  });
  console.log(isDryRun ? `\n# ${issue.title}\n${issue.body}` : `Creating: ${issue.title}`);
  if (!isDryRun) await createIssue(issue);
}
for (const issue of findResolvedIssues(issues, gaps)) {
  console.log(`Closing resolved issue #${issue.number}`);
  await closeIssue(issue);
}
if (process.env.GITHUB_OUTPUT) {
  appendFileSync(process.env.GITHUB_OUTPUT, `created=${unreported.length}\n`);
}

async function fetchIssues(): Promise<TransitionIssue[]> {
  const all: TransitionIssue[] = [];
  for (let page = 1; ; page++) {
    const batch = (await callGitHub(
      'GET',
      `issues?labels=${LABEL}&state=all&per_page=100&page=${page}`,
    )) as TransitionIssue[];
    all.push(...batch);
    if (batch.length < 100) return all;
  }
}

async function createIssue(issue: IssueDraft): Promise<void> {
  await callGitHub('POST', 'issues', { ...issue, labels: [LABEL] });
}

async function closeIssue({ number }: TransitionIssue): Promise<void> {
  await callGitHub('POST', `issues/${number}/comments`, {
    body: 'A patch for this transition is now available. Thank you!',
  });
  await callGitHub('PATCH', `issues/${number}`, { state: 'closed', state_reason: 'completed' });
}

async function callGitHub(
  method: 'GET' | 'POST' | 'PATCH',
  path: string,
  body?: object,
): Promise<unknown> {
  const response = await fetch(`https://api.github.com/repos/${repository}/${path}`, {
    method,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (!response.ok)
    throw new Error(`GitHub responded with ${response.status}: ${await response.text()}`);
  return response.json();
}
