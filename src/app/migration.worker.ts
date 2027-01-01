import {
  DatapackError,
  migrateDatapack,
  readArchive,
  readPackMetadata,
  repairArchive,
  writeArchive,
} from '../engine/index.ts';
import { patches } from './patches.ts';
import type { WorkerRequest, WorkerResponse } from './worker-protocol.ts';

/** Runs the engine off the main thread so the page stays responsive with large datapacks. */
self.onmessage = ({ data }: MessageEvent<WorkerRequest>) => {
  try {
    respond(data.type === 'inspect' ? inspect(data.archive) : migrate(data));
  } catch (error) {
    if (!(error instanceof DatapackError)) console.error(error);
    const message =
      error instanceof DatapackError
        ? error.message
        : `An unexpected error occurred: ${error instanceof Error ? error.message : error}`;
    respond({ type: 'failed', message });
  }
};

function respond(response: WorkerResponse): void {
  self.postMessage(response);
}

function inspect(archive: Uint8Array): WorkerResponse {
  const { files } = repairArchive(readArchive(archive));
  const metadata = readPackMetadata(files);
  return {
    type: 'inspected',
    inspection: {
      fileCount: files.size,
      formats: metadata.range,
      candidates: patches.findSourceCandidates(metadata),
    },
  };
}

function migrate({ archive, from, to }: WorkerRequest & { type: 'migrate' }): WorkerResponse {
  const { report, files } = migrateDatapack({
    files: readArchive(archive),
    from,
    to,
    patches,
    onProgress: (progress) => respond({ type: 'progress', progress }),
  });
  return {
    type: 'migrated',
    output: { report, archive: files && writeArchive(files) },
  };
}
