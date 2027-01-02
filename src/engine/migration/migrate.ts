import { grammarOf } from '../../formats/grammar/command-grammars.ts';
import { joinsLines } from '../../patch-api/operations/commands.ts';
import type { Severity } from '../../patch-api/patch-context.ts';
import type { Compatibility } from '../../patch-api/patch-definition.ts';
import type { DatapackFiles } from '../datapack-files.ts';
import { DatapackError } from '../errors.ts';
import {
  formatPackFormat,
  formatRange,
  includesFormat,
  isSameFormat,
  METADATA_PATH,
  parsePackMetadata,
  readPackMetadata,
  retargetMetadata,
} from '../pack-metadata.ts';
import {
  type Patch,
  type PatchCollection,
  pathCompatibility,
} from '../patches/patch-collection.ts';
import { repairArchive } from '../repair-archive.ts';
import { defineMissingContent, disableInvalidContent, repairTags } from './broken-content.ts';
import { composeOrigins, type FileChange, findChanges, type Origins } from './changes.ts';
import { CommandVerifier } from './command-verifier.ts';
import { type Diagnostic, DiagnosticLog } from './diagnostics.ts';
import { activeRoots, disableInactiveContent } from './inactive-files.ts';
import { prepareContent } from './prepare-content.ts';
import { References } from './references.ts';
import { defineRemovedTags } from './removed-tags.ts';
import { keepUnknownPlaces, repairSourceMistakes, repairWorldData } from './repair-mistakes.ts';
import {
  KnownProblems,
  reportExistingProblems,
  reportNewProblems,
} from './report-data-problems.ts';
import {
  disableCommandsThatBecameInvalid,
  findInvalidCommands,
  type InvalidCommands,
  reportInsertedData,
  reportInvalidSourceCommands,
} from './verify-commands.ts';
import { type DataProblem, findDataProblems } from './verify-data.ts';
import { Workspace } from './workspace.ts';

export interface MigrationRequest {
  files: DatapackFiles;
  from: string;
  to: string;
  patches: PatchCollection;
  /** Called before each patch. */
  onProgress?: (progress: MigrationProgress) => void;
}

export interface MigrationProgress {
  patch: string;
  /** Number of patches that are already applied. */
  completed: number;
  total: number;
}

export interface StepReport {
  patch: string;
  from: string;
  to: string;
  compatibility: Compatibility;
  status: 'applied' | 'failed' | 'not-run';
  changes: FileChange[];
  diagnostics: Diagnostic[];
}

export interface MigrationReport {
  from: string;
  to: string;
  /**
   * - `completed`: all patches ran and the datapack behaves as before as far as they can tell.
   * - `needs-review`: all patches ran, but something may behave differently.
   * - `needs-attention`: all patches ran, but some constructs need manual work.
   * - `failed`: a patch could not be applied. There is no output.
   */
  outcome: 'completed' | 'needs-review' | 'needs-attention' | 'failed';
  compatibility: Compatibility;
  steps: StepReport[];
  /** Differences between the original and the final datapack. Empty after a failure. */
  changes: FileChange[];
  fileCount: number;
}

export type MigrationResult =
  | {
      report: MigrationReport & { outcome: Exclude<MigrationReport['outcome'], 'failed'> };
      files: DatapackFiles;
    }
  | { report: MigrationReport & { outcome: 'failed' }; files: undefined };

/**
 * Upgrades a datapack by applying all patches between two versions. The input stays unchanged.
 * If any patch fails, the migration stops and no files are returned.
 */
export function migrateDatapack(request: MigrationRequest): MigrationResult {
  const { from, to, patches, onProgress } = request;
  const path = patches.findPath(from, to);
  if (!path) throw new DatapackError(`There is no complete migration path from ${from} to ${to}.`);

  const preparation = new DiagnosticLog();
  const { files, repairs } = repairArchive(request.files);
  for (const message of repairs) preparation.reporterFor(METADATA_PATH).repaired(message);
  const prepared = disableInactiveContent(files, path, preparation);
  let { origins } = prepared;
  let current = prepareContent(prepared.files, {
    from,
    to,
    roots: activeRoots(prepared.files, path[0]!.packFormat.from),
    joinsLines: joinsLines(path[0]!.packFormat.from),
    diagnostics: preparation,
  });
  const steps: StepReport[] = [];
  let hasFailed = false;
  let state: VerifiedState | undefined;

  for (const patch of path) {
    if (hasFailed) {
      steps.push(describeStep(patch, 'not-run'));
      continue;
    }
    onProgress?.({ patch: patch.id, completed: steps.length, total: path.length });
    const diagnostics = steps.length === 0 ? preparation : new DiagnosticLog();
    if (steps.length === 0) checkDeclaredFormat(files, patch, diagnostics);
    const applied = applyPatch(current, patch, diagnostics, state);
    state = applied?.state;
    hasFailed = applied === undefined;
    steps.push({
      ...describeStep(patch, applied ? 'applied' : 'failed'),
      changes: applied
        ? findChanges(steps.length === 0 ? prepared.files : current, applied.files, applied.origins)
        : [],
      diagnostics: diagnostics.all,
    });
    if (applied) {
      current = applied.files;
      origins = composeOrigins(origins, applied.origins);
    }
  }

  const summary = {
    from,
    to,
    compatibility: pathCompatibility(path),
    steps,
    fileCount: files.size,
  };
  if (hasFailed) {
    return { report: { ...summary, outcome: 'failed', changes: [] }, files: undefined };
  }
  const contains = (severity: Severity) =>
    steps.some((step) => step.diagnostics.some((diagnostic) => diagnostic.severity === severity));
  return {
    report: {
      ...summary,
      outcome: contains('unsupported')
        ? 'needs-attention'
        : contains('warning')
          ? 'needs-review'
          : 'completed',
      changes: findChanges(files, current, origins),
    },
    files: current,
  };
}

function describeStep(patch: Patch, status: StepReport['status']): StepReport {
  const { id, from, to, compatibility } = patch;
  return { patch: id, from, to, compatibility, status, changes: [], diagnostics: [] };
}

/** What is wrong with a datapack in one version. */
interface VerifiedState {
  invalidCommands: InvalidCommands;
  dataProblems: DataProblem[];
}

/** `before` is the verified result of the previous patch, or undefined for the first one. */
function applyPatch(
  files: DatapackFiles,
  patch: Patch,
  diagnostics: DiagnosticLog,
  before: VerifiedState | undefined,
): { files: DatapackFiles; origins: Origins; state: VerifiedState } | undefined {
  const { overlays } = readPackMetadata(files);
  const active = overlays.filter((overlay) => includesFormat(overlay.range, patch.packFormat.from));
  const source = grammarOf(patch.from);
  const target = grammarOf(patch.to);
  const workspace = new Workspace({
    files,
    overlays: active.map((overlay) => overlay.directory),
    versions: { from: patch.from, to: patch.to },
    sourceFormat: patch.packFormat.from,
    grammars: [source, target].filter((grammar) => grammar !== undefined),
    diagnostics,
  });
  let state: VerifiedState | undefined;
  try {
    const invalidBefore =
      before?.invalidCommands ??
      findInvalidCommands(workspace, CommandVerifier.of(workspace, patch.from));
    if (!before) {
      reportInvalidSourceCommands(workspace, patch.from, CommandVerifier.of(workspace, patch.from));
      reportInsertedData(workspace, source);
    }
    const step = { from: patch.from, to: patch.to, isFirst: before === undefined };
    if (step.isFirst)
      repairSourceMistakes(workspace.asVersion(patch.from, source ? [source] : []), patch.from);
    repairTags(workspace, step);
    repairWorldData(workspace, step);
    const known = new KnownProblems(
      before?.dataProblems ?? findDataProblems(workspace, patch.from),
    );
    if (step.isFirst) reportExistingProblems(known, patch.from, diagnostics);
    for (const operation of patch.operations) operation.apply(workspace);
    const result = workspace.asVersion(patch.to, target ? [target] : workspace.grammars);
    if (target) {
      defineRemovedTags(result, patch.to);
      keepUnknownPlaces(result, step);
      defineMissingContent(result, step);
    }
    updateMetadata(workspace, patch);
    disableCommandsThatBecameInvalid(workspace, diagnostics, {
      version: patch.to,
      verifier: CommandVerifier.of(result, patch.to),
      invalidBefore,
    });
    const dataProblems = disableInvalidContent(workspace, result, known, step);
    reportNewProblems(workspace, dataProblems, known, {
      version: patch.to,
      diagnostics,
      formerReferences: References.of(result, patch.from),
    });
    state = {
      invalidCommands: findInvalidCommands(workspace, CommandVerifier.of(result, patch.to)),
      dataProblems,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    diagnostics.add({ severity: 'error', message: `The patch ${patch.id} failed: ${message}` });
  }
  return diagnostics.hasErrors || !state
    ? undefined
    : { files: workspace.result, origins: workspace.origins, state };
}

function updateMetadata(workspace: Workspace, patch: Patch): void {
  const { from, to } = patch.packFormat;
  if (isSameFormat(from, to)) return;
  const metadata = workspace.readJson(METADATA_PATH);
  if (metadata === undefined) throw new DatapackError(`${METADATA_PATH} cannot be read.`);

  const report = workspace.reportAt(METADATA_PATH);
  const { range, overlays } = parsePackMetadata(metadata);
  if (range.min[0] !== range.max[0]) {
    report.info(
      `The pack declared support for formats ${formatRange(range)}. The upgraded pack only targets ${patch.to} (format ${formatPackFormat(to)}).`,
    );
  }
  for (const overlay of overlays) {
    if (includesFormat(overlay.range, from)) continue;
    report.warning(
      `The overlay "${overlay.directory}" is not used by ${patch.from} and was not migrated by this patch.`,
    );
  }
  retargetMetadata(metadata, from, to);
  workspace.writeJson(METADATA_PATH, metadata);
}

function checkDeclaredFormat(files: DatapackFiles, first: Patch, log: DiagnosticLog): void {
  const { range } = readPackMetadata(files);
  if (includesFormat(range, first.packFormat.from)) return;
  log
    .reporterFor(METADATA_PATH)
    .warning(
      `The pack declares format ${formatRange(range)}, but ${first.from} uses format ${formatPackFormat(first.packFormat.from)}. Make sure that you selected the correct original version.`,
    );
}
