import type { MigrationProgress } from '../engine/index.ts';
import type {
  MigrationOutput,
  PackInspection,
  WorkerRequest,
  WorkerResponse,
} from './worker-protocol.ts';

export async function inspectArchive(archive: Uint8Array): Promise<PackInspection> {
  const response = await runWorker({ type: 'inspect', archive });
  if (response.type !== 'inspected') throw new Error('Unexpected response');
  return response.inspection;
}

export async function migrateArchive(
  request: { archive: Uint8Array; from: string; to: string },
  onProgress: (progress: MigrationProgress) => void,
): Promise<MigrationOutput> {
  const response = await runWorker({ type: 'migrate', ...request }, onProgress);
  if (response.type !== 'migrated') throw new Error('Unexpected response');
  return response.output;
}

/** Each request gets its own worker, so its memory is released as soon as it is done. */
function runWorker(
  request: WorkerRequest,
  onProgress?: (progress: MigrationProgress) => void,
): Promise<WorkerResponse> {
  const worker = new Worker(new URL('./migration.worker.ts', import.meta.url), { type: 'module' });
  return new Promise<WorkerResponse>((resolve, reject) => {
    worker.onmessage = ({ data }: MessageEvent<WorkerResponse>) => {
      if (data.type === 'progress') onProgress?.(data.progress);
      else if (data.type === 'failed') reject(new Error(data.message));
      else resolve(data);
    };
    worker.onerror = (event) =>
      reject(new Error(event.message || 'The datapack could not be processed.'));
    worker.postMessage(request);
  }).finally(() => worker.terminate());
}
