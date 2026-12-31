import type { FileChange } from './changes.ts';
import { type Diagnostic, SEVERITIES } from './diagnostics.ts';
import type { MigrationReport, StepReport } from './migrate.ts';

export const OUTCOME_LABELS: Record<MigrationReport['outcome'], string> = {
  completed: 'Migration completed',
  'needs-attention': 'Migration completed, manual work required',
  failed: 'Migration failed',
};

const STATUS_LABELS: Record<StepReport['status'], string> = {
  applied: 'applied',
  failed: 'failed',
  'not-run': 'not run',
};

export const DISCLAIMER =
  'This report lists what the patches changed and what they recognized as unsupported. It does not prove that the datapack behaves identically. Test it in the game before you publish it.';

/** Renders a report as Markdown for sharing and archiving. */
export function renderReport(report: MigrationReport): string {
  return `${[
    `# Datapack migration ${report.from} → ${report.to}`,
    `**${OUTCOME_LABELS[report.outcome]}**`,
    report.outcome === 'failed'
      ? 'No upgraded datapack was produced.'
      : `${report.changes.length} files changed. The original pack contains ${report.fileCount} files.`,
    DISCLAIMER,
    ...report.steps.map(renderStep),
    ...(report.changes.length > 0
      ? [
          '## All changed files',
          report.changes.map((change) => `- ${describeChange(change)}`).join('\n'),
        ]
      : []),
  ].join('\n\n')}\n`;
}

export function describeChange(change: FileChange): string {
  if (change.kind !== 'moved') return `${change.kind}: \`${change.path}\``;
  const suffix = change.isModified ? ' and modified' : '';
  return `moved${suffix}: \`${change.previousPath}\` → \`${change.path}\``;
}

export function sortDiagnostics(diagnostics: readonly Diagnostic[]): Diagnostic[] {
  return diagnostics.toSorted(
    (left, right) => SEVERITIES.indexOf(left.severity) - SEVERITIES.indexOf(right.severity),
  );
}

export function describeLocation({ file, line }: Diagnostic): string {
  if (file === undefined) return '';
  return line === undefined ? file : `${file}:${line}`;
}

function renderStep(step: StepReport): string {
  const lines = [
    `## ${step.from} → ${step.to}`,
    `Status: ${STATUS_LABELS[step.status]}. Patch compatibility: ${step.compatibility}. Files changed: ${step.changes.length}.`,
  ];
  if (step.diagnostics.length > 0) {
    lines.push(
      sortDiagnostics(step.diagnostics)
        .map((diagnostic) => {
          const location = describeLocation(diagnostic);
          return `- **${diagnostic.severity}**${location ? ` \`${location}\`` : ''}: ${diagnostic.message}`;
        })
        .join('\n'),
    );
  }
  return lines.join('\n\n');
}
