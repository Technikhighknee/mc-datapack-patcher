import { commandBody } from '../../formats/command.ts';
import type { CommandGrammar } from '../../formats/grammar/command-grammar.ts';
import { skipsIncompleteCommands } from '../../minecraft/tolerances.ts';
import { type CommandLocation, forEachCommandLine } from '../../patch-api/operations/commands.ts';
import type { ResourceFile } from '../../patch-api/patch-context.ts';
import type { CommandVerifier } from './command-verifier.ts';
import type { DiagnosticLog } from './diagnostics.ts';
import { describeRegistry, IsolatedCommands, wasMissingBefore } from './isolate-commands.ts';
import type { Workspace } from './workspace.ts';

const MAX_QUOTED_LENGTH = 60;

/** Commands that the game rejects, identified by their position and by their text. */
export type InvalidCommands = ReadonlySet<string>;

/**
 * Finds commands that the source version already rejects. Migrations are not responsible for
 * them.
 */
export function findInvalidCommands(
  workspace: Workspace,
  verifier: CommandVerifier | undefined,
): InvalidCommands {
  const invalid = new Set<string>();
  if (!verifier) return invalid;
  forEachVerifiedCommand(workspace, verifier, ({ body, position }) => {
    if (verifier.findProblem(body)) invalid.add(position).add(body);
  });
  return invalid;
}

/** Commands that never worked often mean that the wrong source version was selected. */
export function reportInvalidSourceCommands(
  workspace: Workspace,
  version: string,
  verifier: CommandVerifier | undefined,
): void {
  if (!verifier) return;
  forEachVerifiedCommand(workspace, verifier, ({ body, location }) => {
    const error = verifier.findProblem(body);
    if (!error) return;
    const isFunctionCommand = location.line !== undefined && !location.isNested;
    const command = `\`${quote(body, error.position)}\``;
    if (isFunctionCommand && error.isIncomplete && skipsIncompleteCommands(version)) {
      location.report.warning(
        `Minecraft ${version} skips this command, because it is incomplete: ${command}.`,
      );
      return;
    }
    const consequence = isFunctionCommand
      ? 'Otherwise, the function did not work before either.'
      : 'Otherwise, this command did not work before either.';
    if (error.missing) {
      const { id, isKnown, registry } = error.missing;
      const advice =
        isKnown || registry === 'particle_type'
          ? 'Check that you selected the correct original version.'
          : 'If a mod or another datapack provides it, you also need that for the new version.';
      location.report.warning(
        `Minecraft ${version} already rejects this command, because the ${describeRegistry(registry, id)} \`${id}\` does not exist: ${command}. ${advice} ${consequence}`,
      );
      return;
    }
    location.report.warning(
      `Minecraft ${version} already rejects this command: ${command}. Check that you selected the correct original version. ${consequence}`,
    );
  });
}

/** Arguments whose format changes between versions, unlike a number or an id. */
const DATA_ARGUMENTS = new Set([
  'minecraft:nbt_compound_tag',
  'minecraft:component',
  'minecraft:item_stack',
  'minecraft:item_predicate',
]);

/**
 * A macro can insert complete data or commands. Nobody knows their content before the function
 * runs, so the migration must not look complete.
 */
export function reportInsertedData(
  workspace: Workspace,
  grammar: CommandGrammar | undefined,
): void {
  forEachCommandLine(workspace, (line, location) => {
    const body = commandBody(line);
    if (location.isCompared || !body.includes('$(')) return line;
    const [, command] = /(?:^|\brun )(\$\(\w+\))$/.exec(body) ?? [];
    const inserted = command ?? findInsertedData(body, grammar);
    if (!inserted) return line;
    location.report.warning(
      `This macro inserts ${command ? 'a complete command' : 'data'} with \`${inserted}\`. The migration converts only what is written in the files of the datapack. If the inserted text comes from another datapack or is put together from parts, check that it is valid in the new version.`,
    );
    return line;
  });
}

function findInsertedData(body: string, grammar: CommandGrammar | undefined): string | undefined {
  for (const argument of grammar?.tryParse(body)?.flat() ?? []) {
    if (!argument.parser || !DATA_ARGUMENTS.has(argument.parser)) continue;
    const text = body.slice(argument.start, argument.end);
    // An item can consist of a placeholder for its id only, and ids are checked elsewhere.
    const isItem = argument.parser.startsWith('minecraft:item_');
    const [, placeholder] =
      (isItem ? /[[,{]\s*(\$\(\w+\))\s*[\],}]/ : /^(\$\(\w+\))$/).exec(text) ?? [];
    if (placeholder) return placeholder;
  }
  return undefined;
}

/**
 * Checks the result of a patch with the official grammar of its target version. A command that
 * was valid before and is invalid now proves that the patch missed something.
 *
 * The game does not load a function at all if it rejects one of its commands. Such a command
 * becomes a comment, so the others still run and the author finds the original.
 */
export function disableCommandsThatBecameInvalid(
  workspace: Workspace,
  diagnostics: DiagnosticLog,
  options: {
    version: string;
    verifier: CommandVerifier | undefined;
    invalidBefore: InvalidCommands;
  },
): void {
  const { version, verifier, invalidBefore } = options;
  if (!verifier) return;
  const isolated = new IsolatedCommands(version);
  forEachVerifiedCommand(workspace, verifier, ({ body, position, location }) => {
    const wasInvalid = invalidBefore.has(position) || invalidBefore.has(body);
    isolated.plan(body, location, wasInvalid ? undefined : verifier.findProblem(body)?.missing);
  });
  forEachVerifiedCommand(workspace, verifier, ({ line, body, position, location, origin }) => {
    if (invalidBefore.has(position) || invalidBefore.has(body)) return;
    const error = verifier.findProblem(body);
    if (!error) return;
    if (error.missing && wasMissingBefore(error.missing)) {
      if (location.line === undefined || location.isNested) return;
      return isolated.replace(line, body, error.missing, location);
    }
    const isReported = [location.file.path, origin].some((path) =>
      diagnostics.hasUnsupportedAt(path, location.line),
    );
    const isDisabled = location.line !== undefined && !location.isNested;
    if (isReported && !isDisabled) return;
    const reason = error.missing
      ? `, because the ${describeRegistry(error.missing.registry, error.missing.id)} \`${error.missing.id}\` does not exist`
      : '';
    const consequence = isDisabled
      ? 'It is a comment now, because the game would not load the rest of the function.'
      : 'The patch does not cover it yet.';
    location.report[isReported ? 'warning' : 'unsupported'](
      `Minecraft ${version} rejects this command${reason}: \`${quote(body, error.position)}\`. ${consequence}`,
    );
    return isDisabled ? `# ${line.trimStart()}` : undefined;
  });
}

interface VerifiedCommand {
  /** The command as written, with indentation and markers. */
  line: string;
  body: string;
  /** Identifies the command before and after a patch, which may move its file. */
  position: string;
  /** The path of the file before the patch. */
  origin: string;
  location: CommandLocation;
}

/** `visit` can return a line that replaces the command. */
function forEachVerifiedCommand(
  workspace: Workspace,
  verifier: CommandVerifier,
  // biome-ignore lint/suspicious/noConfusingVoidType: most visitors only look at the command
  visit: (command: VerifiedCommand) => string | undefined | void,
): void {
  const origins = workspace.origins;
  const counts = new Map<string, number>();
  const overridden = findOverriddenFiles(workspace);
  forEachCommandLine(workspace, (line, location) => {
    if (overridden.has(location.file.path) || !verifier.readsFile(location.file)) return line;
    const origin = origins.get(location.file.path) ?? location.file.path;
    const index = counts.get(origin) ?? 0;
    counts.set(origin, index + 1);
    if (location.isCompared) return line;
    const position = `${origin}#${index}`;
    const body = commandBody(line);
    // Clicking a text with an empty command does nothing, and no version rejects it.
    if (body.trim() === '') return line;
    return visit({ line, body, position, origin, location }) ?? line;
  });
}

/** The game does not read a file if an active overlay contains one with the same name. */
function findOverriddenFiles(workspace: Workspace): Set<string> {
  const active = new Map<string, ResourceFile>();
  const overridden = new Set<string>();
  for (const file of workspace.resources()) {
    const key = `${file.registry} ${file.id}`;
    const other = active.get(key);
    if (!other) {
      active.set(key, file);
      continue;
    }
    const [lower, upper] = other.layer < file.layer ? [other, file] : [file, other];
    overridden.add(lower.path);
    active.set(key, upper);
  }
  return overridden;
}

/** Shows the command up to the rejected argument, like the messages of the game. */
function quote(command: string, position: number): string {
  const end = command.indexOf(' ', position + 1);
  const stop = end < 0 ? command.length : end;
  const start = Math.max(0, stop - MAX_QUOTED_LENGTH);
  return `${start > 0 ? '…' : ''}${command.slice(start, stop)}${stop < command.length ? '…' : ''}`;
}
