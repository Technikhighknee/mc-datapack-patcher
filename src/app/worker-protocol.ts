import type { MigrationProgress, MigrationReport } from '../engine/index.ts';
import type { FormatRange } from '../engine/pack-metadata.ts';

export type WorkerRequest =
  | { type: 'inspect'; archive: Uint8Array }
  | { type: 'migrate'; archive: Uint8Array; from: string; to: string };

export interface PackInspection {
  fileCount: number;
  formats: FormatRange;
  /** Versions whose pack format matches the metadata. */
  candidates: string[];
}

export interface MigrationOutput {
  report: MigrationReport;
  /** Undefined if the migration failed. */
  archive: Uint8Array | undefined;
}

export type WorkerResponse =
  | { type: 'inspected'; inspection: PackInspection }
  | { type: 'progress'; progress: MigrationProgress }
  | { type: 'migrated'; output: MigrationOutput }
  | { type: 'failed'; message: string };
