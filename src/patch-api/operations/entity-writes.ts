import type { Command } from '../../formats/command.ts';
import { type DataObject, type DataValue, isObject } from '../../formats/data.ts';
import { stringifySnbt } from '../../formats/snbt.ts';
import { mapEmbeddedData } from '../command-argument.ts';
import type { PatchContext } from '../patch-context.ts';
import { type CommandLocation, updateCommands } from './commands.ts';

export interface EntityWrites {
  /** The property of the entity, e.g. `power`. */
  property: string;
  /**
   * The length of the list if the property is one. Datapacks often calculate its items with one
   * command each. They are only understood if the commands follow each other.
   */
  length?: number;
  /** The storage that receives the value under the name of the property. */
  storage: string;
  /** The function that reads the storage and changes the entity, which is `@s`. */
  handler: string;
  /** Whether to convert `/data merge` with these properties. By default, it is always converted. */
  convertsMerge?: (value: DataValue, others: DataObject) => boolean;
  /** Called for every converted command, e.g. to report a difference. */
  onConverted?: (location: CommandLocation) => void;
}

interface Write {
  /** The subcommands of `execute` that select who changes what. */
  modifiers: string;
  target: string;
  /** The index of the item, or undefined if the command changes the whole property. */
  index: string | undefined;
  /** The command without the modifiers. It writes to the storage instead. */
  toStorage: string;
}

interface Group {
  lines: number[];
  writes: Write[];
}

/**
 * Converts commands that change a property of existing entities that the game does not know
 * anymore. They write to a storage instead, and then a function calculates the new data from it.
 * Returns whether there were such commands, so the function is necessary.
 *
 * Commands that read the property, change only some items of a list, or contain arguments of macros
 * stay as they are.
 */
export function redirectEntityWrites(context: PatchContext, options: EntityWrites): boolean {
  const { property, storage, handler } = options;
  const mentions = new RegExp(`\\b${property}\\b`);
  const files = context.resources('function');
  if (!files.some(({ path }) => mentions.test(context.readText(path)))) return false;

  const applyTo = (target: string) =>
    target === '@s' ? `function ${handler}` : `execute as ${target} run function ${handler}`;
  const groups = findGroups(context, options);
  let isUsed = false;
  visitChains(context, (chain, location) => {
    const merge = splitMerge(chain.at(-1)!, options);
    const group = groups.get(positionOf(location));
    if (merge) {
      const call = location.createFunction([
        ...merge.others,
        `data modify storage ${storage} ${property} set value ${merge.value}`,
        applyTo(merge.target),
      ]);
      replace(chain.slice(-1), `function ${call}`);
    } else if (!group) {
      return;
    } else if (group.lines[0] !== location.line) {
      replace(chain, '');
      return;
    } else {
      const { modifiers, target, index } = group.writes[0]!;
      const call = location.createFunction([
        index === undefined
          ? `data remove storage ${storage} ${property}`
          : `data modify storage ${storage} ${property} set value [${group.writes.map(() => '0.0d')}]`,
        ...group.writes.map(({ toStorage }) => toStorage),
        applyTo(target),
      ]);
      replace(chain, `${modifiers && `execute ${modifiers} run `}function ${call}`);
    }
    isUsed = true;
    options.onConverted?.(location);
  });
  return isUsed;
}

function findGroups(context: PatchContext, options: EntityWrites): Map<string, Group> {
  const groups = new Map<string, Group>();
  let current: (Group & { path: string }) | undefined;
  visitChains(context, (chain, { file, line }) => {
    const write = readWrite(chain, options);
    if (!write || line === undefined) {
      current = undefined;
      return;
    }
    const first = current?.writes[0];
    const continues =
      write.index !== undefined &&
      current?.path === file.path &&
      first?.modifiers === write.modifiers &&
      first.target === write.target &&
      current.writes.every(({ index }) => index !== write.index);
    if (!continues) current = { path: file.path, lines: [], writes: [] };
    current!.lines.push(line);
    current!.writes.push(write);
    if (write.index !== undefined && current!.writes.length < options.length!) return;
    for (const part of current!.lines) groups.set(`${file.path}#${part}`, current!);
    current = undefined;
  });
  return groups;
}

/** Visits every line of a function with all commands that `run` connects. */
function visitChains(
  context: PatchContext,
  visit: (chain: Command[], location: CommandLocation) => void,
): void {
  let chain: Command[] = [];
  updateCommands({
    title: '',
    update: (command, location, next) => {
      chain.push(command);
      if (next) return;
      const complete = chain;
      chain = [];
      if (!location.isNested && location.line !== undefined) visit(complete, location);
    },
  }).apply(context);
}

function readWrite(chain: readonly Command[], options: EntityWrites): Write | undefined {
  const { property, storage } = options;
  const text = chain.join(' ');
  if (text.includes('$(')) return undefined;
  const paths = [...text.matchAll(/\bentity \S+ (\S+)/g)].map(([, path]) => path!);
  const uses = paths.filter((path) => new RegExp(`^${property}\\b`).test(path));
  // Another use reads the property, which no longer exists.
  if (uses.length !== 1) return undefined;
  const path = uses[0]!;
  const index = new RegExp(`^${property}\\[(\\d+)\\]$`).exec(path)?.[1];
  const isItem = index !== undefined && Number(index) < (options.length ?? 0);
  if (path !== property && !isItem) return undefined;

  const [first, ...others] = chain;
  const last = chain.at(-1)!;
  if (last.name === 'data') {
    const [action, kind, target, writtenPath, ...rest] = last.args;
    if (action === 'modify' && kind === 'entity' && writtenPath === path && rest[0] === 'set') {
      if (chain.length > 2 || first!.args.includes('store')) return undefined;
      const modifiers = chain.length === 2 ? first!.args.slice(0, -1).join(' ') : '';
      const toStorage = `data modify storage ${storage} ${path} ${rest.join(' ')}`;
      return { modifiers, target: target!, index, toStorage };
    }
  }
  const start = first!.name === 'execute' ? first!.args.indexOf('store') : -1;
  const [, result, kind, target, writtenPath, ...rest] = first!.args.slice(start);
  if (start === -1 || kind !== 'entity' || writtenPath !== path) return undefined;
  return {
    modifiers: first!.args.slice(0, start).join(' '),
    target: target!,
    index,
    toStorage: `execute store ${result} storage ${storage} ${path} ${[...rest, ...others].join(' ')}`,
  };
}

/** Takes the property out of `/data merge`. */
function splitMerge(
  { name, args }: Command,
  { property, convertsMerge }: EntityWrites,
): { target: string; value: string; others: string[] } | undefined {
  const [action, kind, target, text] = args;
  if (name !== 'data' || action !== 'merge' || kind !== 'entity' || !target || !text) return;
  if (args.some((argument) => argument.includes('$('))) return;
  let value: DataValue | undefined;
  let isEmpty = false;
  const others = mapEmbeddedData(text, (data) => {
    if (!isObject(data) || data[property] === undefined) return data;
    const { [property]: written, ...rest } = data;
    if (convertsMerge && !convertsMerge(written!, rest as DataObject)) return data;
    value = written;
    isEmpty = Object.keys(rest).length === 0;
    return rest as DataObject;
  });
  if (value === undefined) return undefined;
  return {
    target,
    value: stringifySnbt(value),
    others: isEmpty ? [] : [`data merge entity ${target} ${others}`],
  };
}

/** Replaces connected commands with a single one, or removes them. */
function replace([first, ...others]: readonly Command[], text: string): void {
  for (const command of others) command.name = '';
  first!.name = text;
  first!.args = [];
}

function positionOf({ file, line }: CommandLocation): string {
  return `${file.path}#${line}`;
}
