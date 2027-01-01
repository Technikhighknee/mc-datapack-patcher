import { useRef, useState } from 'preact/hooks';
import { DEFAULT_LIMITS, type MigrationProgress } from '../../engine/index.ts';
import { inspectArchive, migrateArchive } from '../migration-client.ts';
import { patches } from '../patches.ts';
import type { MigrationOutput, PackInspection } from '../worker-protocol.ts';
import { FileInput } from './FileInput.tsx';
import { Layout } from './Layout.tsx';
import { MigrationPath } from './MigrationPath.tsx';
import { MigrationResult } from './MigrationResult.tsx';
import { ProblemReport } from './ProblemReport.tsx';
import { initialSelection, type Selection, VersionSelection } from './VersionSelection.tsx';

interface LoadedPack {
  name: string;
  archive: Uint8Array;
  inspection: PackInspection;
}

export function PatcherPage() {
  const [pack, setPack] = useState<LoadedPack>();
  const [selection, setSelection] = useState<Selection>({ from: '', to: '' });
  const [progress, setProgress] = useState<MigrationProgress>();
  const [output, setOutput] = useState<MigrationOutput>();
  const [error, setError] = useState<string>();
  const [isBusy, setIsBusy] = useState(false);
  /** Results of a request are ignored once the user has started another one. */
  const latestRequest = useRef(0);

  const run = async (task: (isCurrent: () => boolean) => Promise<void>) => {
    const request = ++latestRequest.current;
    const isCurrent = () => request === latestRequest.current;
    setIsBusy(true);
    setError(undefined);
    setOutput(undefined);
    setProgress(undefined);
    try {
      await task(isCurrent);
    } catch (problem) {
      if (isCurrent()) setError(problem instanceof Error ? problem.message : String(problem));
    } finally {
      if (isCurrent()) setIsBusy(false);
    }
  };

  const selectFile = (file: File) =>
    run(async (isCurrent) => {
      setPack(undefined);
      if (file.size > DEFAULT_LIMITS.archiveBytes) {
        throw new Error(`${file.name} is too large to be processed in the browser.`);
      }
      const archive = new Uint8Array(await file.arrayBuffer());
      const inspection = await inspectArchive(archive);
      if (!isCurrent()) return;
      setPack({ name: file.name, archive, inspection });
      setSelection(initialSelection(inspection));
    });

  const migrate = ({ archive }: LoadedPack) =>
    run(async (isCurrent) => {
      const result = await migrateArchive({ archive, ...selection }, (update) => {
        if (isCurrent()) setProgress(update);
      });
      if (isCurrent()) setOutput(result);
    });

  const { versions } = patches;
  const isReady = selection.from !== '' && selection.to !== '';

  return (
    <Layout page="patcher">
      <h1>Upgrade a datapack</h1>
      <p class="lead">
        Converts Minecraft Java Edition datapacks from {versions[0]} or later to versions up to{' '}
        {versions.at(-1)}. Your files are processed in this browser and never uploaded.
      </p>

      <p class="note">
        <strong>Experimental.</strong> Migrations can miss required changes or change gameplay, even
        when no problems are reported. Keep your original datapack and test the result in the target
        game before using it in an important world or publishing it.
      </p>

      <section aria-labelledby="step-file">
        <h2 id="step-file">1. Datapack</h2>
        <FileInput fileName={pack?.name} onSelect={selectFile} />
      </section>

      {pack && (
        <section aria-labelledby="step-versions">
          <h2 id="step-versions">2. Versions</h2>
          <VersionSelection
            inspection={pack.inspection}
            value={selection}
            onChange={(value) => {
              setSelection(value);
              setOutput(undefined);
            }}
          />
        </section>
      )}

      {pack && isReady && (
        <section aria-labelledby="step-path">
          <h2 id="step-path">3. Migration path</h2>
          <MigrationPath selection={selection} />
          <button type="button" class="primary" disabled={isBusy} onClick={() => migrate(pack)}>
            Upgrade to {selection.to}
          </button>
        </section>
      )}

      <div role="status">
        {isBusy && (
          <p>
            {progress
              ? `Applying ${progress.patch} (${progress.completed + 1} of ${progress.total})`
              : 'Reading the datapack'}
          </p>
        )}
        {isBusy && progress && (
          <progress
            aria-label="Migration progress"
            value={progress.completed}
            max={progress.total}
          />
        )}
      </div>
      {error && (
        <div role="alert" class="result result-failed">
          <h2>The datapack cannot be processed</h2>
          <p>{error}</p>
          <ProblemReport problem={{ ...selection, result: { error } }} />
        </div>
      )}
      {pack && output && <MigrationResult output={output} fileName={pack.name} />}
    </Layout>
  );
}
