import type { Reporter, Severity } from '../../patch-api/patch-context.ts';

export interface Diagnostic {
  severity: Severity;
  message: string;
  file?: string;
  line?: number;
}

export const SEVERITIES: readonly Severity[] = [
  'error',
  'unsupported',
  'warning',
  'repaired',
  'info',
];

/** Collects diagnostics and drops exact repetitions. */
export class DiagnosticLog {
  private readonly entries = new Map<string, Diagnostic>();

  get all(): Diagnostic[] {
    return [...this.entries.values()];
  }

  get hasErrors(): boolean {
    return this.all.some((diagnostic) => diagnostic.severity === 'error');
  }

  /** Whether something at this position already needs manual work. */
  hasUnsupportedAt(file: string, line: number | undefined): boolean {
    return this.all.some(
      (entry) => entry.severity === 'unsupported' && entry.file === file && entry.line === line,
    );
  }

  /** Whether anything in one of the files already needs manual work. */
  hasUnsupportedIn(files: readonly string[]): boolean {
    return this.all.some(
      ({ severity, file }) =>
        severity === 'unsupported' && file !== undefined && files.includes(file),
    );
  }

  add(diagnostic: Diagnostic): void {
    const { severity, file, line, message } = diagnostic;
    const key = JSON.stringify([severity, file, line, message]);
    if (!this.entries.has(key)) this.entries.set(key, diagnostic);
  }

  reporterFor(file?: string, line?: number): Reporter {
    const report = (severity: Severity) => (message: string) =>
      this.add({
        severity,
        message,
        ...(file === undefined ? {} : { file }),
        ...(line === undefined ? {} : { line }),
      });
    return {
      info: report('info'),
      repaired: report('repaired'),
      warning: report('warning'),
      unsupported: report('unsupported'),
      error: report('error'),
    };
  }
}
