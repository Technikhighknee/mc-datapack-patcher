import { expect, test } from 'vitest';
import { describeOutcome, type MigrationReport } from '../../src/engine/index.ts';
import { migrateFiles } from '../support/migrate-files.ts';

const outcomeOf = (from: string, to: string, files: Record<string, unknown>): MigrationReport =>
  migrateFiles(from, to, files).report;
const FUNCTION = 'data/a/function/f.mcfunction';

test('a migration without messages is complete', () => {
  const report = outcomeOf('1.21.1', '1.21.2', { [FUNCTION]: 'say hello' });
  expect(report.outcome).toBe('completed');
  expect(describeOutcome(report)).toBe('The patches found nothing that behaves differently.');
});

test('a possible difference asks for a review', () => {
  const command = 'data modify storage a:b c set value "minecraft:generic.max_health"';
  const report = outcomeOf('1.21.1', '1.21.2', { [FUNCTION]: command });
  expect(report.outcome).toBe('needs-review');
  expect(describeOutcome(report)).toContain('Check the items marked "review"');
});

test('a repair is mentioned, but does not ask for a review', () => {
  const report = outcomeOf('1.21.1', '1.21.2', { [FUNCTION]: '\ufeffsay hello' });
  expect(report.outcome).toBe('completed');
  expect(describeOutcome(report)).toContain('marked "repaired"');
});
