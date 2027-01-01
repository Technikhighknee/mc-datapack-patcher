import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { downloadServer } from './official-versions.ts';

/**
 * Lets the official server write its command tree. This does not start a server and requires
 * Java. Set JAVA to select an executable.
 */
export async function generateCommandTree(version: string): Promise<unknown> {
  const jar = resolve(await downloadServer(version));
  const directory = mkdtempSync(join(tmpdir(), 'minecraft-reports-'));
  try {
    await promisify(execFile)(
      process.env.JAVA ?? 'java',
      [
        '-DbundlerMainClass=net.minecraft.data.Main',
        '-jar',
        jar,
        '--reports',
        '--output',
        directory,
      ],
      { cwd: directory, maxBuffer: 1 << 26 },
    );
    return JSON.parse(readFileSync(join(directory, 'reports', 'commands.json'), 'utf8'));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}
