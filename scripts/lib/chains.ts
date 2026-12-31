import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { DatapackFiles } from '../../src/engine/index.ts';
import { readDirectoryFiles } from './directory-files.ts';
import { CHAINS_DIRECTORY } from './paths.ts';

/** A complete datapack that is upgraded across several versions. */
export interface Chain {
  name: string;
  from: string;
  to: string;
  input: DatapackFiles;
  expected: DatapackFiles;
}

export function loadChains(): Chain[] {
  if (!existsSync(CHAINS_DIRECTORY)) return [];
  return readdirSync(CHAINS_DIRECTORY).map((name) => {
    const directory = join(CHAINS_DIRECTORY, name);
    const { from, to } = JSON.parse(readFileSync(join(directory, 'chain.json'), 'utf8')) as {
      from: string;
      to: string;
    };
    return {
      name,
      from,
      to,
      input: readDirectoryFiles(join(directory, 'input')),
      expected: readDirectoryFiles(join(directory, 'expected')),
    };
  });
}
