import { commandBody } from '../../formats/command.ts';
import type { CommandGrammar } from '../../formats/grammar/command-grammar.ts';
import { skipsIncompleteCommands } from '../../minecraft/tolerances.ts';
import { type CommandLocation, forEachCommandLine } from '../../patch-api/operations/commands.ts';
import type { DiagnosticLog } from './diagnostics.ts';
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
  grammar: CommandGrammar | undefined,
): InvalidCommands {
  const invalid = new Set<string>();
  if (!grammar) return invalid;
  forEachVerifiedCommand(workspace, ({ body, position }) => {
    if (grammar.findError(body)) invalid.add(position).add(body);
  });
  return invalid;
}

/** Commands that never worked often mean that the wrong source version was selected. */
export function reportInvalidSourceCommands(
  workspace: Workspace,
  version: string,
  grammar: CommandGrammar | undefined,
): void {
  forEachVerifiedCommand(workspace, ({ body, location }) => {
    const error = grammar?.findError(body);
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
    location.report.warning(
      `Minecraft ${version} already rejects this command: ${command}. Check that you selected the correct original version. ${consequence}`,
    );
  });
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
    grammar: CommandGrammar | undefined;
    invalidBefore: InvalidCommands;
  },
): void {
  const { version, grammar, invalidBefore } = options;
  forEachVerifiedCommand(workspace, ({ line, body, position, location, origin }) => {
    if (invalidBefore.has(position) || invalidBefore.has(body)) return;
    const error = grammar?.findError(body);
    if (!error) return;
    const isReported = [location.file.path, origin].some((path) =>
      diagnostics.hasUnsupportedAt(path, location.line),
    );
    const isDisabled = location.line !== undefined && !location.isNested;
    if (isReported && !isDisabled) return;
    const consequence = isDisabled
      ? 'It is a comment now, because the game would not load the rest of the function.'
      : 'The patch does not cover it yet.';
    location.report[isReported ? 'warning' : 'unsupported'](
      `Minecraft ${version} rejects this command: \`${quote(body, error.position)}\`. ${consequence}`,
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
  // biome-ignore lint/suspicious/noConfusingVoidType: most visitors only look at the command
  visit: (command: VerifiedCommand) => string | undefined | void,
): void {
  const origins = workspace.origins;
  const counts = new Map<string, number>();
  forEachCommandLine(workspace, (line, location) => {
    const origin = origins.get(location.file.path) ?? location.file.path;
    const index = counts.get(origin) ?? 0;
    counts.set(origin, index + 1);
    if (location.isCompared) return line;
    const position = `${origin}#${index}`;
    return visit({ line, body: commandBody(line), position, origin, location }) ?? line;
  });
}

/** Shows the command up to the rejected argument, like the messages of the game. */
function quote(command: string, position: number): string {
  const end = command.indexOf(' ', position + 1);
  const stop = end < 0 ? command.length : end;
  const start = Math.max(0, stop - MAX_QUOTED_LENGTH);
  return `${start > 0 ? '…' : ''}${command.slice(start, stop)}${stop < command.length ? '…' : ''}`;
}
