import { execFile } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { downloadServer } from './official-versions.ts';

/**
 * Lets the official server write its reports and its vanilla datapack, and passes the directory to
 * the callback. This does not start a server and requires Java. Set JAVA to select an executable.
 */
export async function withOfficialData(
  version: string,
  read: (output: string) => void,
): Promise<void> {
  const jar = resolve(await downloadServer(version));
  const directory = mkdtempSync(join(tmpdir(), 'minecraft-data-'));
  try {
    await promisify(execFile)(
      process.env.JAVA ?? 'java',
      [
        '-DbundlerMainClass=net.minecraft.data.Main',
        '-jar',
        jar,
        '--reports',
        '--server',
        '--output',
        directory,
      ],
      { cwd: directory, maxBuffer: 1 << 26 },
    );
    read(directory);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}
