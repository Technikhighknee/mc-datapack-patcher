import { inflateSync } from 'fflate';
import type { DatapackFiles } from '../datapack-files.ts';
import { DatapackError } from '../errors.ts';
import { readCentralDirectory, type ZipEntry } from './central-directory.ts';
import { crc32 } from './crc32.ts';

export interface ArchiveLimits {
  archiveBytes: number;
  extractedBytes: number;
  files: number;
}

const MEBIBYTE = 1024 * 1024;

/** Generous for datapacks, but low enough to protect the browser tab. */
export const DEFAULT_LIMITS: ArchiveLimits = {
  archiveBytes: 128 * MEBIBYTE,
  extractedBytes: 512 * MEBIBYTE,
  files: 50_000,
};

const LOCAL_HEADER_SIGNATURE = 0x04034b50;
const LOCAL_HEADER_SIZE = 30;
const STORED = 0;
const DEFLATED = 8;

/** Extracts a ZIP archive after validating its structure, paths, sizes and checksums. */
export function readArchive(
  bytes: Uint8Array,
  limits: ArchiveLimits = DEFAULT_LIMITS,
): DatapackFiles {
  if (bytes.byteLength > limits.archiveBytes) {
    throw new DatapackError(`The archive is larger than ${formatMebibytes(limits.archiveBytes)}.`);
  }
  const entries = readCentralDirectory(bytes).filter((entry) => !entry.name.endsWith('/'));
  if (entries.length > limits.files) {
    throw new DatapackError(`The archive contains more than ${limits.files} files.`);
  }
  const declaredSize = entries.reduce((total, entry) => total + entry.size, 0);
  if (declaredSize > limits.extractedBytes) {
    throw new DatapackError(
      `The archive would extract to more than ${formatMebibytes(limits.extractedBytes)}.`,
    );
  }

  const files = new Map<string, Uint8Array>();
  for (const entry of entries) {
    assertSafePath(entry.name);
    if (files.has(entry.name)) {
      throw new DatapackError(`The archive contains "${entry.name}" more than once.`);
    }
    files.set(entry.name, extractEntry(bytes, entry));
  }
  return files;
}

export function assertSafePath(path: string): void {
  const isUnsafe =
    path === '' ||
    path.includes('\\') ||
    path.includes('\0') ||
    /^[a-zA-Z]:/.test(path) ||
    path.split('/').some((segment) => segment === '' || segment === '.' || segment === '..');
  if (isUnsafe) throw new DatapackError(`The archive contains an unsafe file path: "${path}".`);
}

/** Extracts one entry. `baseOffset` states where `bytes` begins within the archive. */
export function extractEntry(bytes: Uint8Array, entry: ZipEntry, baseOffset = 0): Uint8Array {
  const damaged = () =>
    new DatapackError(`The archive is damaged: "${entry.name}" cannot be read.`);
  if (entry.isEncrypted) throw new DatapackError('Password-protected archives are not supported.');

  const header = entry.headerOffset - baseOffset;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (
    header + LOCAL_HEADER_SIZE > bytes.byteLength ||
    view.getUint32(header, true) !== LOCAL_HEADER_SIGNATURE
  ) {
    throw damaged();
  }
  const start =
    header +
    LOCAL_HEADER_SIZE +
    view.getUint16(header + 26, true) +
    view.getUint16(header + 28, true);
  const compressed = bytes.subarray(start, start + entry.compressedSize);
  if (compressed.byteLength !== entry.compressedSize) throw damaged();

  const content = decompress(compressed, entry, damaged);
  if (content.byteLength !== entry.size || crc32(content) !== entry.checksum) throw damaged();
  return content;
}

function decompress(compressed: Uint8Array, entry: ZipEntry, damaged: () => Error): Uint8Array {
  if (entry.compressionMethod === STORED) return compressed.slice();
  if (entry.compressionMethod !== DEFLATED) {
    throw new DatapackError(`"${entry.name}" uses an unsupported compression method.`);
  }
  try {
    // The fixed output buffer stops archives that expand beyond their declared size.
    return inflateSync(compressed, { out: new Uint8Array(entry.size) });
  } catch {
    throw damaged();
  }
}

function formatMebibytes(bytes: number): string {
  return `${Math.floor(bytes / MEBIBYTE)} MiB`;
}
