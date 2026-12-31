import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { type DatapackFiles, writeArchive } from '../../src/engine/index.ts';
import { downloadServer } from './official-versions.ts';
import { CACHE_DIRECTORY } from './paths.ts';

export interface ServerRun {
  version: string;
  /** Datapacks by name. */
  datapacks: Map<string, DatapackFiles>;
  port: number;
}

export interface ServerResult {
  hasStarted: boolean;
  problems: string[];
}

const STARTUP_TIMEOUT = 240_000;

/** Messages that occur without any datapack. */
const UNRELATED =
  /No key (?:layers|biome) in MapLike|Unknown biome, defaulting to plains|PDH Counter|query Paging File|server\.properties|Ambiguity between arguments|Can't keep up|usercache|OSHI|SLF4J/;

/** Starts an official server with the datapacks in a new world and collects what it complains about. */
export async function runServer({ version, datapacks, port }: ServerRun): Promise<ServerResult> {
  const jar = resolve(await downloadServer(version));
  const directory = join(CACHE_DIRECTORY, 'runs', `${version}-${port}`);
  rmSync(directory, { recursive: true, force: true });
  mkdirSync(join(directory, 'world', 'datapacks'), { recursive: true });
  writeFileSync(join(directory, 'eula.txt'), 'eula=true\n');
  writeFileSync(
    join(directory, 'server.properties'),
    [
      `server-port=${port}`,
      'server-ip=127.0.0.1',
      'level-type=flat',
      'generate-structures=false',
      'view-distance=2',
      'simulation-distance=2',
      'sync-chunk-writes=false',
    ].join('\n'),
  );
  for (const [name, files] of datapacks) {
    writeFileSync(join(directory, 'world', 'datapacks', `${name}.zip`), writeArchive(files));
  }

  const functions = listFunctions(datapacks);
  const commands = ['datapack list enabled', ...functions.map((id) => probeFunction(version, id))];
  let { log, hasStarted } = await startServer(jar, directory, commands);
  // Some versions ignore the dimensions of datapacks while they create a new world.
  if (hasStarted && hasDimensions(datapacks)) {
    ({ log, hasStarted } = await startServer(jar, directory, commands));
  }
  writeFileSync(join(directory, 'output.log'), log);
  return {
    hasStarted,
    problems: [
      ...findProblems(log),
      ...findMissingPacks(log, datapacks),
      ...(hasStarted ? findMissingFunctions(log, functions) : []),
    ],
  };
}

/** Starts the server, runs the commands as soon as the world is ready, and stops it. */
async function startServer(
  jar: string,
  directory: string,
  commands: string[],
): Promise<{ log: string; hasStarted: boolean }> {
  const java = process.env.JAVA ?? 'java';
  const server = spawn(java, ['-Xmx1G', '-jar', jar, 'nogui'], { cwd: directory });
  let log = '';
  let hasStarted = false;
  const onOutput = (chunk: Buffer) => {
    log += chunk;
    if (!hasStarted && /Done \([\d.,]+s\)!/.test(log)) {
      hasStarted = true;
      server.stdin.write([...commands, 'stop', ''].join('\n'));
    }
  };
  server.stdout.on('data', onOutput);
  server.stderr.on('data', onOutput);
  const timeout = setTimeout(() => server.kill('SIGKILL'), STARTUP_TIMEOUT);
  await new Promise<void>((done, fail) => {
    server.on('close', () => done());
    server.on('error', fail);
  });
  clearTimeout(timeout);
  return { log, hasStarted };
}

function hasDimensions(datapacks: Map<string, DatapackFiles>): boolean {
  return [...datapacks.values()].some((files) =>
    [...files.keys()].some((path) => /(?:^|\/)data\/[^/]+\/dimension\//.test(path)),
  );
}

function findProblems(log: string): string[] {
  const lines = log.split(/\r?\n/);
  return lines.flatMap((line, index) => {
    if (!/\/(?:ERROR|WARN|FATAL)\]/.test(line) || UNRELATED.test(line)) return [];
    const isDetail = (text: string | undefined) =>
      text !== undefined && /^\S.*(?:Exception|Error)\b/.test(text);
    const detail = lines[index + 1];
    return [isDetail(detail) ? `${line}\n    ${detail}` : line];
  });
}

/** An incompatible datapack is skipped by the game, which must not count as success. */
function findMissingPacks(log: string, datapacks: Map<string, DatapackFiles>): string[] {
  const enabled = /data packs?(?:\(s\))? enabled: .*/.exec(log)?.[0] ?? '';
  return [...datapacks.keys()]
    .filter((name) => !enabled.includes(`file/${name}.zip`))
    .map((name) => `The datapack "${name}" was not enabled`);
}

/** Function identifiers by path, independent of the directory name the version expects. */
function listFunctions(datapacks: Map<string, DatapackFiles>): string[] {
  const ids = [...datapacks.values()].flatMap((files) =>
    [...files].flatMap(([path, content]) => {
      // Macro functions are only checked when they run, and the game refuses to schedule them.
      if (/^\s*\$/m.test(new TextDecoder().decode(content))) return [];
      const match = /^data\/([^/]+)\/functions?\/(.+)\.mcfunction$/.exec(path);
      return match ? [`${match[1]}:${match[2]}`] : [];
    }),
  );
  return [...new Set(ids)];
}

/** Scheduling a function proves that it exists without running it. 1.13 can only run it. */
function probeFunction(version: string, id: string): string {
  return /^1\.13(?:\.|$)/.test(version) ? `function ${id}` : `schedule function ${id} 1000d`;
}

/**
 * The game ignores unknown directories without a message. Scheduling every function proves that
 * the files were found and that all their commands are valid.
 */
function findMissingFunctions(log: string, functions: string[]): string[] {
  return functions
    .filter((id) => !new RegExp(`(?:Scheduled|Executed .* from) function '${id}'`).test(log))
    .map((id) => `The function "${id}" was not loaded`);
}
