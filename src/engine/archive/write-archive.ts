import { type Zippable, zipSync } from 'fflate';
import type { DatapackFiles } from '../datapack-files.ts';

/** The earliest date a ZIP archive can store. A constant keeps the output reproducible. */
const TIMESTAMP = new Date(1980, 0, 1);

/** Creates a ZIP archive. Identical files always produce identical bytes. */
export function writeArchive(files: DatapackFiles): Uint8Array {
  const entries: Zippable = Object.create(null);
  for (const path of [...files.keys()].sort()) entries[path] = files.get(path)!;
  return zipSync(entries, { mtime: TIMESTAMP, level: 6 });
}
