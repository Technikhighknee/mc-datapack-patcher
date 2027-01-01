import { expect, test } from 'vitest';
import { createIssue, issueUrl, type Problem } from '../../src/app/issue.ts';
import { migrateFiles } from '../support/migrate-files.ts';

const SECRET = 'my_secret_project';
const upgrade = (count: number): Problem => ({
  from: '1.21.1',
  to: '1.21.2',
  result: migrateFiles(
    '1.21.1',
    '1.21.2',
    Object.fromEntries(
      Array.from({ length: count }, (_, index) => [
        `data/${SECRET}/function/f${index}.mcfunction`,
        `data modify storage ${SECRET}:${index} value set value "generic.max_health"\n${SECRET}${index} x`,
      ]),
    ),
  ).report,
});
const options = { revision: 'abc123', description: '', includesContent: false };

test('nothing from the datapack is included without consent', () => {
  const problem = upgrade(3);
  const issue = createIssue(problem, options);
  expect(JSON.stringify(problem)).toContain(SECRET);
  expect(JSON.stringify(issue)).not.toContain(SECRET);
  expect(issue.body).toContain('1.21.1 → 1.21.2');
  expect(issue.body).toContain('`1.21.1-to-1.21.2` (applied)');
  expect(issue.body).toContain('abc123');
  const failure = { from: '', to: '', result: { error: `${SECRET} is broken` } };
  expect(JSON.stringify(createIssue(failure, options))).not.toContain(SECRET);
});

test('messages are included with consent', () => {
  const { body } = createIssue(upgrade(3), { ...options, includesContent: true });
  expect(body).toContain(`data/${SECRET}/function/f0.mcfunction:2`);
});

test('the link stays short enough for GitHub and says what is missing', () => {
  const issue = createIssue(upgrade(300), { ...options, includesContent: true });
  expect(issueUrl(issue).length).toBeLessThanOrEqual(7500);
  expect(issue.body).toMatch(/\d+ more messages are in the report/);
});
