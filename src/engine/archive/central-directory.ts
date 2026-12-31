import { DatapackError } from '../errors.ts';

/** An entry as declared by the central directory of a ZIP archive. */
export interface ZipEntry {
  name: string;
  compressionMethod: number;
  isEncrypted: boolean;
  checksum: number;
  compressedSize: number;
  size: number;
  headerOffset: number;
}

const END_RECORD_SIGNATURE = 0x06054b50;
const ENTRY_SIGNATURE = 0x02014b50;
const END_RECORD_SIZE = 22;
const ENTRY_HEADER_SIZE = 46;
const UTF8_FLAG = 0x800;

/**
 * Reads the archive's list of files.
 *
 * @param bytes The archive, or its tail when `baseOffset` states where the tail begins.
 */
export function readCentralDirectory(bytes: Uint8Array, baseOffset = 0): ZipEntry[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const end = findEndRecord(view);
  const count = view.getUint16(end + 10, true);
  const directoryOffset = view.getUint32(end + 16, true);
  if (count === 0xffff || directoryOffset === 0xffffffff) {
    throw new DatapackError('ZIP64 archives are not supported.');
  }

  const entries: ZipEntry[] = [];
  let position = directoryOffset - baseOffset;
  for (let index = 0; index < count; index++) {
    if (
      position < 0 ||
      position + ENTRY_HEADER_SIZE > end ||
      view.getUint32(position, true) !== ENTRY_SIGNATURE
    ) {
      throw new DatapackError('The ZIP archive is damaged: its file list cannot be read.');
    }
    const flags = view.getUint16(position + 8, true);
    const nameLength = view.getUint16(position + 28, true);
    const extraLength = view.getUint16(position + 30, true);
    const commentLength = view.getUint16(position + 32, true);
    const nameStart = position + ENTRY_HEADER_SIZE;
    entries.push({
      name: decodeName(bytes.subarray(nameStart, nameStart + nameLength), flags),
      compressionMethod: view.getUint16(position + 10, true),
      isEncrypted: (flags & 1) !== 0,
      checksum: view.getUint32(position + 16, true),
      compressedSize: view.getUint32(position + 20, true),
      size: view.getUint32(position + 24, true),
      headerOffset: view.getUint32(position + 42, true),
    });
    position = nameStart + nameLength + extraLength + commentLength;
  }
  return entries;
}

/** Returns where the list of files starts. The tail of the archive is sufficient for this. */
export function findCentralDirectory(tail: Uint8Array): number {
  const view = new DataView(tail.buffer, tail.byteOffset, tail.byteLength);
  return view.getUint32(findEndRecord(view) + 16, true);
}

function findEndRecord(view: DataView): number {
  const lowest = Math.max(0, view.byteLength - END_RECORD_SIZE - 0xffff);
  for (let position = view.byteLength - END_RECORD_SIZE; position >= lowest; position--) {
    if (view.getUint32(position, true) === END_RECORD_SIGNATURE) return position;
  }
  throw new DatapackError('This file is not a valid ZIP archive.');
}

function decodeName(bytes: Uint8Array, flags: number): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    if (flags & UTF8_FLAG)
      throw new DatapackError('The ZIP archive contains an invalid file name.');
    return new TextDecoder('latin1').decode(bytes);
  }
}
