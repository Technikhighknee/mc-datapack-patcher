/** The public interface of the engine. It has no dependency on the browser or the website. */
export { DEFAULT_LIMITS, readArchive } from './archive/read-archive.ts';
export { writeArchive } from './archive/write-archive.ts';
export type { DatapackFiles } from './datapack-files.ts';
export { DatapackError } from './errors.ts';
export type { FileChange } from './migration/changes.ts';
export type { Diagnostic } from './migration/diagnostics.ts';
export {
  type MigrationProgress,
  type MigrationReport,
  type MigrationResult,
  migrateDatapack,
  type StepReport,
} from './migration/migrate.ts';
export {
  DISCLAIMER,
  describeChange,
  describeLocation,
  describeOutcome,
  OUTCOME_LABELS,
  renderReport,
  SEVERITY_LABELS,
  sortDiagnostics,
} from './migration/render-report.ts';
export { formatPackFormat, formatRange, readPackMetadata } from './pack-metadata.ts';
export { type Patch, PatchCollection, pathCompatibility } from './patches/patch-collection.ts';
export { repairArchive } from './repair-archive.ts';
