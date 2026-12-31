/**
 * Ensures that patch contributions stay inside their patch directory.
 *
 *   node scripts/check-contribution-scope.ts <base-ref>
 *
 * Maintainers can add the label `infrastructure` to a pull request that intentionally changes
 * patches together with shared code.
 */
import { execFileSync } from 'node:child_process';
import { classifyChanges } from './lib/contribution-scope.ts';

const base = process.argv[2];
if (!base) throw new Error('Usage: node scripts/check-contribution-scope.ts <base-ref>');

const output = execFileSync(
  'git',
  ['diff', '--name-only', '-z', '--no-renames', `${base}...HEAD`],
  {
    encoding: 'utf8',
  },
);
const scope = classifyChanges(output.split('\0').filter((file) => file !== ''));
const isApproved = process.env.INFRASTRUCTURE_APPROVED === 'true';

if (scope.kind === 'mixed' && !isApproved) {
  console.error(
    `${scope.problem}\n\nA patch contribution must only change its own directory. Please split this pull request. ` +
      'If the changes belong together, a maintainer can add the label "infrastructure".',
  );
  process.exit(1);
}
console.log(
  scope.kind === 'patch' ? `Patch contribution: ${scope.patch}` : 'Infrastructure contribution',
);
