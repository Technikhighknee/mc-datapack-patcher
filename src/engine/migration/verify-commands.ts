import { commandBody } from '../../formats/command.ts';
import type { CommandGrammar } from '../../formats/grammar/command-grammar.ts';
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
    location.report.warning(
      `Minecraft ${version} already rejects this command: \`${quote(body, error.position)}\`. Check that you selected the correct original version. Otherwise, the function did not work before either.`,
    );
  });
}

/**
 * Checks the result of a patch with the official grammar of its target version. A command that
 * was valid before and is invalid now proves that the patch missed something.
 */
export function reportCommandsThatBecameInvalid(
  workspace: Workspace,
  diagnostics: DiagnosticLog,
  options: {
    version: string;
    grammar: CommandGrammar | undefined;
    invalidBefore: InvalidCommands;
  },
): void {
  const { version, grammar, invalidBefore } = options;
  forEachVerifiedCommand(workspace, ({ body, position, location, origin }) => {
    if (invalidBefore.has(position) || invalidBefore.has(body)) return;
    const error = grammar?.findError(body);
    if (!error) return;
    const isReported = [location.file.path, origin].some((path) =>
      diagnostics.hasUnsupportedAt(path, location.line),
    );
    if (isReported) return;
    location.report.unsupported(
      `Minecraft ${version} rejects this command: \`${quote(body, error.position)}\`. The patch does not cover it yet.`,
    );
  });
}

interface VerifiedCommand {
  body: string;
  /** Identifies the command before and after a patch, which may move its file. */
  position: string;
  /** The path of the file before the patch. */
  origin: string;
  location: CommandLocation;
}

function forEachVerifiedCommand(
  workspace: Workspace,
  visit: (command: VerifiedCommand) => void,
): void {
  const origins = workspace.origins;
  const counts = new Map<string, number>();
  forEachCommandLine(workspace, (line, location) => {
    const origin = origins.get(location.file.path) ?? location.file.path;
    const index = counts.get(origin) ?? 0;
    counts.set(origin, index + 1);
    visit({ body: commandBody(line), position: `${origin}#${index}`, origin, location });
    return line;
  });
}

/** Shows the command up to the rejected argument, like the messages of the game. */
function quote(command: string, position: number): string {
  const end = command.indexOf(' ', position + 1);
  const stop = end < 0 ? command.length : end;
  const start = Math.max(0, stop - MAX_QUOTED_LENGTH);
  return `${start > 0 ? '…' : ''}${command.slice(start, stop)}${stop < command.length ? '…' : ''}`;
}
