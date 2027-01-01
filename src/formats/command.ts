import type { CommandGrammar, ParsedArgument } from './grammar/command-grammar.ts';
import { splitArguments } from './text-splitting.ts';

/** Commands whose trailing argument is free text and must never be interpreted. */
const FREE_TEXT_AFTER: Record<string, number> = {
  say: 0,
  me: 0,
  teammsg: 0,
  tm: 0,
  msg: 1,
  tell: 1,
  w: 1,
};

/** Commands that can run another command after a `run` argument. */
const RUNS_COMMANDS = new Set(['execute', 'return']);

/** One command. Modify `name` and `args` directly; the surrounding line is rebuilt from them. */
export class Command {
  name: string;
  args: string[];
  /**
   * The official parser of each argument before any modification, e.g. `minecraft:item_stack`.
   * Keywords have none. Undefined if the command does not follow the grammar of the version.
   */
  readonly parsers: readonly (string | undefined)[] | undefined;

  constructor(name: string, args: string[], parsers?: readonly (string | undefined)[]) {
    this.name = name;
    this.args = args;
    this.parsers = parsers;
  }

  /** The index from which arguments are free text, or `args.length` if there is none. */
  get freeTextStart(): number {
    return FREE_TEXT_AFTER[this.name.replace(/^minecraft:/, '')] ?? this.args.length;
  }

  /** The command without free text, for searching it without matching chat messages. */
  get syntax(): string {
    return [this.name, ...this.args.slice(0, this.freeTextStart)].join(' ');
  }

  toString(): string {
    return [this.name, ...this.args].join(' ');
  }
}

/** A line of a function: a command chain such as `execute ... run give ...`. */
export interface CommandLine {
  /** Indentation and the marker of macro lines (`$`) or of commands in text (`/`). */
  prefix: string;
  commands: Command[];
  /** Spaces after the last command, which the game ignores. */
  suffix: string;
}

/**
 * Splits a line into commands and arguments. The boundaries are those of the first grammar that
 * accepts the command. Commands that all grammars reject, for example those of mods, are split by
 * their spelling.
 */
export function parseCommandLine(line: string, grammars: readonly CommandGrammar[]): CommandLine {
  const { prefix, body, suffix } = splitLine(line);
  for (const grammar of grammars) {
    const commands = grammar.tryParse(body)?.map((parts) => createCommand(body, parts));
    if (commands) return { prefix, commands, suffix };
  }
  const isCommandName = (name: string) =>
    grammars.length === 0 || grammars.some((grammar) => grammar.hasCommand(name));
  const commands = splitCommands(body, isCommandName);
  return { prefix, commands, suffix };
}

/** Commands without a name disappear, for example because the one before replaces them. */
export function renderCommandLine(line: CommandLine): string {
  const commands = line.commands.filter(({ name }) => name !== '');
  return line.prefix + commands.join(' ') + line.suffix;
}

/** The command text of a line without indentation, markers and trailing spaces. */
export function commandBody(line: string): string {
  return splitLine(line).body;
}

/** Separates the command text from indentation, markers and trailing spaces. */
export function splitLine(line: string): { prefix: string; body: string; suffix: string } {
  const prefix = /^\s*[$/]?/.exec(line)![0];
  const body = line.slice(prefix.length).trimEnd();
  return { prefix, body, suffix: line.slice(prefix.length + body.length) };
}

function createCommand(text: string, [name, ...parts]: ParsedArgument[]): Command {
  const args: string[] = [];
  const parsers: (string | undefined)[] = [];
  for (const { parser, start, end, isFreeText } of parts) {
    const argument = text.slice(start, end);
    // Coordinates and similar arguments consist of several words.
    const words = isFreeText ? [argument] : splitArguments(argument);
    args.push(...words);
    parsers.push(...words.map(() => parser));
  }
  return new Command(text.slice(name!.start, name!.end), args, parsers);
}

/** Finds commands by their spelling. A `run` that is an argument is not followed by a command. */
function splitCommands(body: string, isCommandName: (name: string) => boolean): Command[] {
  const commands: Command[] = [];
  let rest: string | undefined = body;
  while (rest !== undefined) {
    const [name = '', ...args] = splitArguments(rest);
    const command = new Command(name, args);
    const bareName = name.replace(/^minecraft:/, '');
    if (command.freeTextStart < args.length) {
      command.args = [
        ...args.slice(0, command.freeTextStart),
        args.slice(command.freeTextStart).join(' '),
      ];
    }
    const run = RUNS_COMMANDS.has(bareName)
      ? args.findIndex((argument, index) => {
          const next = args[index + 1];
          return argument === 'run' && next !== undefined && isCommandName(next);
        })
      : -1;
    rest = run >= 0 ? args.splice(run + 1).join(' ') : undefined;
    commands.push(command);
  }
  return commands;
}

/** The line without free text such as the message of `/say`. */
export function commandSyntax(line: string, grammars: readonly CommandGrammar[]): string {
  return parseCommandLine(line, grammars)
    .commands.map((command) => command.syntax)
    .join(' ');
}
