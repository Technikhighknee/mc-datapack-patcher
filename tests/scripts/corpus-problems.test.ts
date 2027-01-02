import { expect, test } from 'vitest';
import { explainProblems } from '../../scripts/lib/corpus-problems.ts';

const failure = (id: string) => `[12:00:00] [main/ERROR]: Failed to load function ${id}`;

test('a problem is explained if the original has one with the same file', () => {
  expect(explainProblems([failure('a:main/x')], [failure('a:main/x')], [])).toEqual([]);
  expect(explainProblems([failure('a:main/x')], [failure('a:main/y')], [])).toHaveLength(1);
});

test('a problem is explained if the report mentions the file as more than information', () => {
  const entry = { file: 'data/a/function/main/x.mcfunction', message: 'Check this.' };
  const problems = [failure('a:main/x')];
  expect(explainProblems(problems, [], [{ ...entry, severity: 'warning' }])).toEqual([]);
  expect(explainProblems(problems, [], [{ ...entry, severity: 'info' }])).toEqual(problems);
});

test('a problem without a name is never explained', () => {
  const problem = '[12:00:00] [main/ERROR]: Something failed';
  expect(explainProblems([problem], [], [])).toEqual([problem]);
});
