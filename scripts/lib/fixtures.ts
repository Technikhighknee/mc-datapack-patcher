import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Diagnostic, Patch } from '../../src/engine/index.ts';
import { readDirectoryFiles } from './directory-files.ts';
import { PATCHES_DIRECTORY } from './paths.ts';

const METADATA = 'pack.mcmeta';

/** A before-and-after example inside a patch directory. */
export interface Fixture {
  name: string;
  input: Map<string, Uint8Array>;
  /** Undefined if the migration is expected to fail. */
  expected: Map<string, Uint8Array> | undefined;
  /** Messages only need to contain the expected text. */
  diagnostics: Diagnostic[];
}

export function loadFixtures(patch: Pick<Patch, 'id' | 'packFormat'>): Fixture[] {
  const directory = join(PATCHES_DIRECTORY, patch.id, 'fixtures');
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map(({ name }) => {
      const fixture = join(directory, name);
      const expected = join(fixture, 'expected');
      const diagnostics = join(fixture, 'expected-diagnostics.json');
      if (!existsSync(join(fixture, 'input'))) {
        throw new Error(`patches/${patch.id}/fixtures/${name} has no "input" directory`);
      }
      return {
        name,
        input: withMetadata(readDirectoryFiles(join(fixture, 'input')), patch.packFormat.from),
        expected: existsSync(expected)
          ? withMetadata(readDirectoryFiles(expected), patch.packFormat.to)
          : undefined,
        diagnostics: existsSync(diagnostics) ? JSON.parse(readFileSync(diagnostics, 'utf8')) : [],
      };
    });
}

/** Fixtures may omit `pack.mcmeta` unless it matters for what they demonstrate. */
export function withMetadata(
  files: Map<string, Uint8Array>,
  format: Patch['packFormat']['from'],
): Map<string, Uint8Array> {
  if (files.has(METADATA)) return files;
  const pack =
    typeof format === 'number' && format < 82
      ? { pack_format: format, description: 'Fixture' }
      : { min_format: format, max_format: format, description: 'Fixture' };
  return new Map([[METADATA, new TextEncoder().encode(JSON.stringify({ pack }))], ...files]);
}
