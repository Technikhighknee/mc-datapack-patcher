import { useEffect, useRef } from 'preact/hooks';
import {
  DISCLAIMER,
  describeChange,
  describeLocation,
  describeOutcome,
  type FileChange,
  type MigrationReport,
  OUTCOME_LABELS,
  renderReport,
  SEVERITY_LABELS,
  type StepReport,
  sortDiagnostics,
} from '../../engine/index.ts';
import { download, outputName } from '../download.ts';
import type { MigrationOutput } from '../worker-protocol.ts';
import { ProblemReport } from './ProblemReport.tsx';

/** Rendering tens of thousands of list items would freeze the page. The report has all of them. */
const MAX_LISTED = 500;

export function MigrationResult(props: { output: MigrationOutput; fileName: string }) {
  const { report, archive } = props.output;
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);

  return (
    <section class={`result result-${report.outcome}`} aria-labelledby="result-heading">
      <h2 id="result-heading" ref={heading} tabIndex={-1}>
        {OUTCOME_LABELS[report.outcome]}
      </h2>
      <p>{summarize(report)}</p>
      <div class="actions">
        {archive && (
          <button
            type="button"
            class="primary"
            onClick={() =>
              download(archive, outputName(props.fileName, report.to, '.zip'), 'application/zip')
            }
          >
            Download upgraded datapack
          </button>
        )}
        <button
          type="button"
          onClick={() =>
            download(
              renderReport(report),
              outputName(props.fileName, report.to, '-report.md'),
              'text/markdown',
            )
          }
        >
          Download report
        </button>
      </div>
      {archive && <p class="note">{DISCLAIMER}</p>}
      <ProblemReport problem={{ from: report.from, to: report.to, result: report }} />
      {report.steps
        .filter((step) => !isUneventful(step))
        .map((step) => (
          <StepDetails key={step.patch} step={step} />
        ))}
      <UneventfulSteps steps={report.steps.filter(isUneventful)} />
      {report.changes.length > 0 && (
        <details>
          <summary>All changed files ({report.changes.length})</summary>
          <ChangeList changes={report.changes} />
        </details>
      )}
    </section>
  );
}

function summarize(report: MigrationReport): string {
  if (report.outcome === 'failed') {
    return `The datapack could not be upgraded from ${report.from} to ${report.to}. No output was created. Your original file is unchanged.`;
  }
  const changes = `${report.changes.length} of ${report.fileCount} files changed from ${report.from} to ${report.to}.`;
  return `${changes} ${describeOutcome(report)}`;
}

const STATUS_LABELS: Record<StepReport['status'], string> = {
  applied: 'Applied',
  failed: 'Failed',
  'not-run': 'Not run',
};

/** Most steps of a long migration have nothing to do, so they are listed together. */
function isUneventful(step: StepReport): boolean {
  return step.status === 'applied' && step.changes.length === 0 && step.diagnostics.length === 0;
}

function UneventfulSteps({ steps }: { steps: StepReport[] }) {
  if (steps.length === 0) return null;
  return (
    <details>
      <summary>Applied without changes ({steps.length})</summary>
      <ul class="changes">
        {steps.map((step) => (
          <li key={step.patch}>
            {step.from} → {step.to}
          </li>
        ))}
      </ul>
    </details>
  );
}

function StepDetails({ step }: { step: StepReport }) {
  const diagnostics = sortDiagnostics(step.diagnostics);
  const hasFindings = diagnostics.some((diagnostic) => diagnostic.severity !== 'info');
  return (
    <details open={hasFindings}>
      <summary>
        {step.from} → {step.to}: {STATUS_LABELS[step.status]}
        {step.status === 'applied' && `, ${countLabel(step.changes.length, 'file')} changed`}
        {diagnostics.length > 0 && `, ${countLabel(diagnostics.length, 'message')}`}
      </summary>
      {diagnostics.length > 0 && (
        <ul class="diagnostics">
          {diagnostics.slice(0, MAX_LISTED).map((diagnostic) => (
            <li key={JSON.stringify(diagnostic)}>
              <span class={`badge badge-${diagnostic.severity}`}>
                {SEVERITY_LABELS[diagnostic.severity]}
              </span>{' '}
              <code>{describeLocation(diagnostic)}</code>
              <p>{diagnostic.message}</p>
            </li>
          ))}
        </ul>
      )}
      <MoreNotice count={diagnostics.length} />
      <ChangeList changes={step.changes} />
    </details>
  );
}

function ChangeList({ changes }: { changes: FileChange[] }) {
  return (
    <>
      <ul class="changes">
        {changes.slice(0, MAX_LISTED).map((change) => (
          <li key={change.path}>{describeChange(change).replaceAll('`', '')}</li>
        ))}
      </ul>
      <MoreNotice count={changes.length} />
    </>
  );
}

function MoreNotice({ count }: { count: number }) {
  if (count <= MAX_LISTED) return null;
  return <p class="note">{count - MAX_LISTED} more are listed in the downloadable report.</p>;
}

function countLabel(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}
