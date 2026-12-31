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

  constructor(name: string, args: string[]) {
    this.name = name;
    this.args = args;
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
}

export function parseCommandLine(line: string): CommandLine {
  const prefix = /^\s*[$/]?/.exec(line)![0];
  const commands: Command[] = [];
  let rest: string | undefined = line.slice(prefix.length);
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
    const run = RUNS_COMMANDS.has(bareName) ? args.indexOf('run') : -1;
    rest = run >= 0 && run < args.length - 1 ? args.splice(run + 1).join(' ') : undefined;
    commands.push(command);
  }
  return { prefix, commands };
}

export function renderCommandLine(line: CommandLine): string {
  return line.prefix + line.commands.join(' ');
}

/** The line without free text such as the message of `/say`. */
export function commandSyntax(line: string): string {
  return parseCommandLine(line)
    .commands.map((command) => command.syntax)
    .join(' ');
}

/** Splits at spaces that are outside quotes and brackets. Joining with a space is lossless. */
export function splitArguments(text: string): string[] {
  return splitTopLevel(text, ' ').map((part) => part.text);
}

export interface TextPart {
  text: string;
  /** The separator that preceded this part, or an empty string for the first one. */
  separator: string;
}

/** Splits text at separator characters that are not nested in quotes or brackets. */
export function splitTopLevel(text: string, separators: string): TextPart[] {
  const parts: TextPart[] = [];
  let depth = 0;
  let start = 0;
  let separator = '';
  for (let index = 0; index < text.length; index++) {
    const character = text[index]!;
    const opensString = (character === '"' || character === "'") && (depth > 0 || index === start);
    if (opensString) index = findClosingQuote(text, index);
    else if ('{['.includes(character)) depth++;
    else if ('}]'.includes(character)) depth = Math.max(0, depth - 1);
    else if (depth === 0 && separators.includes(character)) {
      parts.push({ text: text.slice(start, index), separator });
      separator = character;
      start = index + 1;
    }
  }
  parts.push({ text: text.slice(start), separator });
  return parts;
}

/** Returns the index of the closing quote, or the end of the text if it is unterminated. */
export function findClosingQuote(text: string, start: number): number {
  for (let index = start + 1; index < text.length; index++) {
    if (text[index] === '\\') index++;
    else if (text[index] === text[start]) return index;
  }
  return text.length;
}
