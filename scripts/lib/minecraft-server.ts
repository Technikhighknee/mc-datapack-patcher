import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { type AddressInfo, createServer } from 'node:net';
import { join, resolve } from 'node:path';
import { type DatapackFiles, writeArchive } from '../../src/engine/index.ts';
import { downloadServer } from './official-versions.ts';
import { CACHE_DIRECTORY } from './paths.ts';

export interface ServerRun {
  version: string;
  /** Datapacks by name. */
  datapacks: Map<string, DatapackFiles>;
}

export interface ServerResult {
  hasStarted: boolean;
  problems: string[];
}

const STARTUP_TIMEOUT = 240_000;

/** Messages that occur without any datapack. */
const UNRELATED =
  /No key (?:layers|biome) in MapLike|Unknown biome, defaulting to plains|PDH |query Paging File|server\.properties|Ambiguity between arguments|Can't keep up|usercache|OSHI|SLF4J/;

const STACK_TRACE = /^\s*(?:at |\.\.\. \d+ (?:more|common frames))/;
const MAX_DETAILS = 40;

/** Starts an official server with the datapacks in a new world and collects what it complains about. */
export async function runServer({ version, datapacks }: ServerRun): Promise<ServerResult> {
  const { jar, directory } = await prepareServer(version, datapacks);
  const functions = listFunctions(datapacks);
  const commands = ['datapack list enabled', ...functions.map((id) => probeFunction(version, id))];
  let { log, hasStarted, failure } = await startServer(jar, directory, commands);
  // Some versions ignore the dimensions of datapacks while they create a new world.
  if (hasStarted && hasDimensions(datapacks)) {
    ({ log, hasStarted, failure } = await startServer(jar, directory, commands));
  }
  finishRun(directory, log);
  return {
    hasStarted,
    problems: [
      ...(failure ? [failure] : []),
      ...findProblems(log),
      ...findMissingPacks(log, datapacks),
      ...(hasStarted ? findMissingFunctions(log, functions) : []),
    ],
  };
}

/** Entities get random ones. */
const UUID = /\b[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\b/g;

const LISTS = {
  objectives: ['scoreboard objectives list', /There are \d+ objectives?(?:\(s\))?: (.*)/],
  'score holders': [
    'scoreboard players list',
    /There are \d+ tracked entit(?:ies|y)(?:\/entities)?: (.*)/,
  ],
  teams: ['team list', /There are \d+ teams?(?:\(s\))?: (.*)/],
  'boss bars': ['bossbar list', /There are \d+ custom bossbars?(?:\(s\))? active: (.*)/],
} as const;

/** Lets datapacks run for some seconds and returns the names of what they created in the world. */
export async function observeWorld(
  { version, datapacks }: ServerRun,
  seconds: number,
): Promise<Record<string, string[]>> {
  const { jar, directory } = await prepareServer(version, datapacks);
  const commands = Object.values(LISTS).map(([command]) => command);
  const { log } = await startServer(jar, directory, commands, seconds * 1000);
  finishRun(directory, log);
  return readLists(log);
}

/** Reads the names of objectives and others from the answers of the commands. */
export function readLists(log: string): Record<string, string[]> {
  return Object.fromEntries(
    Object.entries(LISTS).map(([name, [, pattern]]) => {
      const answer = (pattern.exec(log)?.[1]?.trim() ?? '').replace(UUID, '<UUID>');
      // Names in brackets can contain commas, others cannot.
      const names = answer.startsWith('[') ? answer.split(/(?<=\]), (?=\[)/) : answer.split(', ');
      return [name, names.filter(Boolean).sort()];
    }),
  );
}

/**
 * Lets a datapack run for some seconds and returns what it then wrote into a command storage, or
 * undefined if there is nothing.
 */
export async function observeStorage(
  { version, datapacks }: ServerRun,
  storage: string,
  seconds: number,
): Promise<{ content: string | undefined; problems: string[] }> {
  const { jar, directory } = await prepareServer(version, datapacks);
  const { log, failure } = await startServer(
    jar,
    directory,
    ['datapack list enabled', `data get storage ${storage}`],
    seconds * 1000,
  );
  finishRun(directory, log);
  return {
    content: new RegExp(`Storage ${storage} has the following contents: (.*)`).exec(log)?.[1],
    problems: [
      ...(failure ? [failure] : []),
      ...findProblems(log),
      ...findMissingPacks(log, datapacks),
    ],
  };
}

function findFreePort(): Promise<number> {
  return new Promise((done, fail) => {
    const server = createServer();
    server.once('error', fail);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as AddressInfo;
      server.close(() => done(port));
    });
  });
}

/** Creates the directory of a server with a new world that contains the datapacks. */
async function prepareServer(
  version: string,
  datapacks: Map<string, DatapackFiles>,
): Promise<{ jar: string; directory: string }> {
  const jar = resolve(await downloadServer(version));
  const port = await findFreePort();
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
  return { jar, directory };
}

/** Keeps the log. Everything else of a run takes about 100 MB. */
function finishRun(directory: string, log: string): void {
  rmSync(directory, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  mkdirSync(directory, { recursive: true });
  writeFileSync(join(directory, 'output.log'), log);
}

/** Starts the server, runs the commands when the world is ready, and stops it. */
async function startServer(
  jar: string,
  directory: string,
  commands: string[],
  delay = 0,
): Promise<{ log: string; hasStarted: boolean; failure: string | undefined }> {
  const java = process.env.JAVA ?? 'java';
  const server = spawn(java, ['-Xmx1G', '-jar', jar, 'nogui'], { cwd: directory });
  let log = '';
  let hasStarted = false;
  const onOutput = (chunk: Buffer) => {
    log += chunk;
    if (!hasStarted && /Done \([\d.,]+s\)!/.test(log)) {
      hasStarted = true;
      setTimeout(() => server.stdin.write([...commands, 'stop', ''].join('\n')), delay);
    }
  };
  // The server can end before it gets the commands.
  server.stdin.on('error', () => {});
  server.stdout.on('data', onOutput);
  server.stderr.on('data', onOutput);
  let isTooSlow = false;
  const timeout = setTimeout(() => {
    isTooSlow = true;
    server.kill('SIGKILL');
  }, STARTUP_TIMEOUT);
  const exit = await new Promise<string>((done, fail) => {
    server.on('close', (code, signal) => done(signal ?? `code ${code}`));
    server.on('error', fail);
  });
  clearTimeout(timeout);
  const failure = isTooSlow
    ? `The server was stopped because it did not finish within ${STARTUP_TIMEOUT / 1000} seconds.`
    : hasStarted
      ? undefined
      : `The server ended before the world was ready (${exit}).`;
  return { log, hasStarted, failure };
}

function hasDimensions(datapacks: Map<string, DatapackFiles>): boolean {
  return [...datapacks.values()].some((files) =>
    [...files.keys()].some((path) => /(?:^|\/)data\/[^/]+\/dimension\//.test(path)),
  );
}

/** Collects warnings and errors together with their details, but without stack traces. */
export function findProblems(log: string): string[] {
  const entries = log.split(/\r?\n(?=\[\d\d:\d\d:\d\d\])/);
  return entries.flatMap((entry) => {
    const [message = '', ...details] = entry.split(/\r?\n/);
    if (!/\/(?:ERROR|WARN|FATAL)\]/.test(message) || UNRELATED.test(message)) return [];
    const relevant = details.filter((line) => line.trim() !== '' && !STACK_TRACE.test(line));
    if (areHarmless(relevant)) return [];
    return [
      [message, ...relevant.slice(0, MAX_DETAILS).map((line) => `    ${line.trim()}`)].join('\n'),
    ];
  });
}

/**
 * The game mentions conditions that cannot be true where a loot table is used. Patches add such
 * conditions on purpose, and everything is loaded. Anything else in the same message counts.
 */
function areHarmless(details: readonly string[]): boolean {
  const findings = details.filter((line) => !/^\s*[\w.[\]]+:$/.test(line));
  return (
    findings.length > 0 &&
    findings.every((line) => /^\s*\[Warning\] Condition is always false in context/.test(line))
  );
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
