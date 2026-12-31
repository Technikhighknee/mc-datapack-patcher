/**
 * Creates one GitHub issue for every missing transition that has none yet.
 *
 *   node scripts/report-missing-transitions.ts [--dry-run]
 */
import { appendFileSync } from 'node:fs';
import { formatPackFormat } from '../src/engine/index.ts';
import { findGapsToLatest } from '../src/engine/patches/coverage.ts';
import { loadPatches } from './lib/load-patches.ts';
import { loadReleases } from './lib/load-releases.ts';
import { fetchOfficialPackFormat, findPatchNotesUrl } from './lib/official-versions.ts';
import { draftIssue, type IssueDraft, withoutIssue } from './lib/transition-issues.ts';

const LABEL = 'missing-transition';
const isDryRun = process.argv.includes('--dry-run');
const repository = process.env.GITHUB_REPOSITORY ?? 'Technikhighknee/mc-datapack-patcher';

const gaps = findGapsToLatest(await loadPatches(), loadReleases());
const unreported = withoutIssue(gaps, isDryRun ? [] : await fetchIssueBodies());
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
if (process.env.GITHUB_OUTPUT) {
  appendFileSync(process.env.GITHUB_OUTPUT, `created=${unreported.length}\n`);
}

async function fetchIssueBodies(): Promise<string[]> {
  const bodies: string[] = [];
  for (let page = 1; ; page++) {
    const issues = (await callGitHub(
      `issues?labels=${LABEL}&state=all&per_page=100&page=${page}`,
    )) as { body: string | null }[];
    bodies.push(...issues.map((issue) => issue.body ?? ''));
    if (issues.length < 100) return bodies;
  }
}

async function createIssue(issue: IssueDraft): Promise<void> {
  await callGitHub('issues', { ...issue, labels: [LABEL] });
}

async function callGitHub(path: string, body?: object): Promise<unknown> {
  const response = await fetch(`https://api.github.com/repos/${repository}/${path}`, {
    method: body ? 'POST' : 'GET',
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
