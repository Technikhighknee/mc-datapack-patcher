import {
  type Command,
  isObject,
  mapFunctionCommands,
  type PatchContext,
  parseCommandLine,
  renderCommandLine,
  updateCommands,
  withNamespace,
} from '#patch-api';

/** Where functions remember the result of a command that may not be the last one. */
const LAST_COMMAND = 'datapack_patcher:last_command';
const REMEMBER = `store result storage ${LAST_COMMAND} result int 1 store success storage ${LAST_COMMAND} success byte 1`;
/** Parts of `execute` after which a command may run several times or not at all. */
const MAY_SKIP = new Set(['if', 'unless', 'as', 'at', 'on', 'entity', 'summon']);

/**
 * In a function, `execute store ... run function` stored the result of the last command that the
 * called function executed. Now it only stores what the function returns, so it has to return the
 * result of this command.
 */
export function returnStoredResults(context: PatchContext): void {
  const pending = new Set(findStoredFunctions(context));
  // Entries that are added during the iteration are visited as well.
  for (const id of pending) {
    for (const { path } of context.resources('functions').filter((file) => file.id === id)) {
      if (!path.endsWith('.mcfunction')) continue;
      const source = context.readText(path);
      const { text, called } = returnLastResult(source, context);
      if (text !== source) context.writeText(path, text);
      for (const { args } of called) {
        for (const name of resolveFunction(args[0]!, context) ?? []) pending.add(name);
      }
    }
  }
}

function findStoredFunctions(context: PatchContext): string[] {
  const found: string[] = [];
  updateCommands({
    title: '',
    commands: 'execute',
    update: ({ args }, { line, report }, next) => {
      const isStored = args.some(
        (argument, index) =>
          argument === 'store' && /^(?:result|success)$/.test(args[index + 1] ?? ''),
      );
      if (!isStored || !isFunctionCall(next)) return;
      const name = next.args[0]!;
      if (line === undefined) {
        report.unsupported(
          `Functions only have a result if they use \`return\`. Nothing is stored here unless \`${name}\` returns a value. Before, a command block stored the number of executed commands.`,
        );
        return;
      }
      const ids = resolveFunction(name, context);
      if (ids) found.push(...ids);
      else {
        report.unsupported(
          `Functions only have a result if they use \`return\`. Before, the result of the last command in \`${name}\` was stored here. Add \`return run\` in front of this command.`,
        );
      }
    },
  }).apply(context);
  return found;
}

/** Returns undefined if several functions are possible. */
function resolveFunction(name: string, context: PatchContext): string[] | undefined {
  if (name.includes('$(')) return undefined;
  if (!name.startsWith('#')) return [withNamespace(name)];
  const id = withNamespace(name.slice(1));
  const entries = context
    .resources('tags/functions')
    .filter((file) => file.id === id && file.path.endsWith('.json'))
    .flatMap(({ path }) => {
      const tag = context.readJson(path);
      return isObject(tag) && Array.isArray(tag.values) ? tag.values : [];
    })
    .map((entry) => String(isObject(entry) ? entry.id : entry));
  if (entries.length > 1) return undefined;
  return entries.flatMap((entry) => (entry.startsWith('#') ? [] : [withNamespace(entry)]));
}

interface Line {
  commands: Command[];
  /** Whether the command runs exactly once. */
  isCertain: boolean;
  isReturn: boolean;
}

function returnLastResult(source: string, context: PatchContext) {
  const options = { joinsLines: true };
  const lines: Line[] = [];
  mapFunctionCommands(
    source,
    ({ text }) => {
      const { commands } = parseCommandLine(text, context.grammars);
      const [first] = commands;
      const isCertain =
        !first!.name.includes('$(') &&
        commands.every(({ name, args }) => name !== 'execute' || !args.some(isCondition));
      lines.push({ commands, isCertain, isReturn: commands.at(-1)!.name === 'return' });
      return text;
    },
    options,
  );
  const start = lines.findLastIndex(({ isCertain }) => isCertain);
  const isSimple = start >= 0 && start === lines.length - 1;
  const relevant = lines.slice(Math.max(start, 0));
  const called = relevant.map(({ commands }) => commands.at(-1)).filter(isFunctionCall);
  // What follows after a certain `return` never runs.
  if (lines.some(({ isCertain, isReturn }) => isCertain && isReturn)) {
    return { text: source, called: [] };
  }

  let index = -1;
  const text = mapFunctionCommands(
    source,
    ({ text }) => {
      index += 1;
      if (index < start || lines[index]!.isReturn) return text;
      const { prefix, commands, suffix } = parseCommandLine(text, context.grammars);
      const command = renderCommandLine({ prefix: '', commands, suffix });
      if (isSimple) return `${prefix}return run ${command}`;
      const isExecute = commands[0]!.name === 'execute';
      const rest = isExecute ? command.replace(/^execute/, '') : ` run ${command}`;
      return `${prefix}execute ${REMEMBER}${rest}`;
    },
    options,
  );
  if (isSimple) return { text, called };
  const lineBreak = source.includes('\r\n') ? '\r\n' : '\n';
  const body = text === '' || /[\r\n]$/.test(text) ? text : text + lineBreak;
  // A function that did nothing was successful and had the result 0.
  if (lines.length === 0) return { text: `${body}return 0${lineBreak}`, called };
  const end = [
    `execute if data storage ${LAST_COMMAND} {success:1b} run return run data get storage ${LAST_COMMAND} result`,
    'return fail',
    '',
  ];
  const reset = `data merge storage ${LAST_COMMAND} {result:0,success:1b}${lineBreak}`;
  return { text: (start < 0 ? reset : '') + body + end.join(lineBreak), called };
}

function isCondition(argument: string): boolean {
  return MAY_SKIP.has(argument);
}

function isFunctionCall(command: Command | undefined): command is Command {
  return (
    command !== undefined && /^(?:minecraft:)?function$/.test(command.name) && !!command.args[0]
  );
}
