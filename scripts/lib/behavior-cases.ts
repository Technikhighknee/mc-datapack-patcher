import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { DatapackFiles } from '../../src/engine/index.ts';
import type { PackFormat } from '../../src/patch-api/patch-definition.ts';
import { readDirectoryFiles } from './directory-files.ts';
import { withMetadata } from './fixtures.ts';
import { BEHAVIOR_DIRECTORY } from './paths.ts';

/** A datapack that writes what it observes in the game into the storage `behavior:result`. */
export interface BehaviorCase {
  name: string;
  description: string;
  from: string;
  /** Versions between the original and the newest one that are checked as well. */
  via: readonly string[];
  /** How long the datapack needs. */
  seconds: number;
  input: DatapackFiles;
}

export function loadBehaviorCases(formatOf: (version: string) => PackFormat): BehaviorCase[] {
  if (!existsSync(BEHAVIOR_DIRECTORY)) return [];
  return readdirSync(BEHAVIOR_DIRECTORY).map((name) => {
    const directory = join(BEHAVIOR_DIRECTORY, name);
    const {
      description,
      from,
      via = [],
      seconds = 5,
    } = JSON.parse(readFileSync(join(directory, 'case.json'), 'utf8')) as Omit<
      BehaviorCase,
      'name' | 'input'
    >;
    const files = readDirectoryFiles(join(directory, 'input'));
    return { name, description, from, via, seconds, input: withMetadata(files, formatOf(from)) };
  });
}
