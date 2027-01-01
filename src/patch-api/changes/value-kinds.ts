import { type Command, parseCommandLine } from '../../formats/command.ts';
import { type DataValue, isObject, Literal } from '../../formats/data.ts';
import { mapFunctionCommands } from '../../formats/function-file.ts';
import { tryParseSnbt } from '../command-argument.ts';
import { withNamespace } from '../identifiers.ts';
import type { PatchContext } from '../patch-context.ts';
import { type PlainPath, toPlainPath } from './storage-flow.ts';

/** Text, or anything else: numbers, lists and objects. */
export type ValueKind = 'text' | 'other';

/** Data of a storage, or of an entity or block, which is described by a selector or position. */
export interface DataSource {
  kind: 'storage' | 'entity' | 'block';
  target: string;
  path: PlainPath;
}

interface Write {
  target: DataSource;
  value: ValueKind | DataSource;
}

const IS_RELEVANT = /\bdata (?:modify|merge)\b|\bstore (?:result|success)\b/;
const OPERATIONS = ['set', 'append', 'prepend', 'insert', 'merge'];
/** Data that is copied into itself has endless paths. Nobody shows data that deep. */
const MAX_PATH_LENGTH = 16;
const LIST_OPERATIONS = ['append', 'prepend', 'insert'];

/**
 * Tells whether data of the author is text by looking at all commands that write it. Nothing else
 * tells, because the game accepts any value in storages and in the custom data of entities.
 */
export class ValueKinds {
  private readonly context: PatchContext;
  /** What the game defines about the data of entities and blocks. */
  private readonly kindsInGame: (source: DataSource) => readonly ValueKind[];
  private writes: Map<string, Write['value'][]> | undefined;

  constructor(context: PatchContext, kindsInGame: (source: DataSource) => readonly ValueKind[]) {
    this.context = context;
    this.kindsInGame = kindsInGame;
  }

  /** Undefined if nobody writes the value, or if it is sometimes text and sometimes not. */
  kindOf(source: DataSource): ValueKind | undefined {
    const kinds = this.collect(source, new Set());
    return kinds.size === 1 ? [...kinds][0] : undefined;
  }

  private collect(source: DataSource, visited: Set<string>): Set<ValueKind> {
    const key = keyOf(source, source.path);
    if (visited.has(key) || source.path.length > MAX_PATH_LENGTH) return new Set();
    visited.add(key);
    const defined = source.kind === 'storage' ? [] : this.kindsInGame(source);
    if (defined.length > 0) return new Set(defined);
    this.writes ??= this.readWrites();
    const kinds = new Set<ValueKind>();
    for (let length = 0; length <= source.path.length; length++) {
      const rest = source.path.slice(length);
      for (const value of this.writes.get(keyOf(source, source.path.slice(0, length))) ?? []) {
        if (typeof value !== 'string') {
          const copied = { ...value, path: [...value.path, ...rest] };
          for (const kind of this.collect(copied, visited)) kinds.add(kind);
        } else if (rest.length === 0) kinds.add(value);
      }
    }
    return kinds;
  }

  private readWrites(): Map<string, Write['value'][]> {
    const writes = new Map<string, Write['value'][]>();
    for (const { path } of this.context.resources()) {
      if (!path.endsWith('.mcfunction')) continue;
      const source = this.context.readText(path);
      if (!IS_RELEVANT.test(source)) continue;
      mapFunctionCommands(
        source,
        ({ text }) => {
          if (!IS_RELEVANT.test(text)) return text;
          for (const command of parseCommandLine(text, this.context.grammars).commands) {
            for (const { target, value } of writesOf(command)) {
              const key = keyOf(target, target.path);
              writes.set(key, [...(writes.get(key) ?? []), value]);
            }
          }
          return text;
        },
        { joinsLines: true },
      );
    }
    return writes;
  }
}

/** All entities share their custom data, because it is rarely known which one a command means. */
function keyOf({ kind, target }: DataSource, path: PlainPath): string {
  return JSON.stringify([kind, kind === 'storage' ? withNamespace(target) : '', ...path]);
}

function writesOf({ name, args }: Command): Write[] {
  if (name === 'execute') {
    return args.flatMap((argument, index): Write[] => {
      if (argument !== 'store') return [];
      const target = readSource(args, index + 2);
      return target ? [{ target, value: 'other' }] : [];
    });
  }
  if (name !== 'data') return [];
  const target = readSource(args, 1);
  if (!target) return [];
  if (args[0] === 'merge') return writesOfText(args[3], { ...target, path: [] });
  const start = args.findIndex((argument, index) => index > 3 && OPERATIONS.includes(argument));
  if (args[0] !== 'modify' || start < 0) return [];
  const isItem = LIST_OPERATIONS.includes(args[start]!);
  const written = isItem ? { ...target, path: [...target.path, 0 as const] } : target;
  const mode = args[start] === 'insert' ? start + 2 : start + 1;
  if (args[mode] === 'value') return writesOfText(args[mode + 1], written);
  if (args[mode] === 'string') return [{ target: written, value: 'text' }];
  const source = args[mode] === 'from' ? readSource(args, mode + 1) : undefined;
  return source ? [{ target: written, value: source }] : [];
}

/** Reads `storage <id> <path>`, `entity <selector> <path>` or `block <x> <y> <z> <path>`. */
function readSource(args: readonly string[], start: number): DataSource | undefined {
  const kind = args[start];
  if (kind !== 'storage' && kind !== 'entity' && kind !== 'block') return undefined;
  const end = start + (kind === 'block' ? 4 : 2);
  const path = toPlainPath(args[end] ?? '');
  return path && { kind, target: args.slice(start + 1, end).join(' '), path };
}

function writesOfText(text: string | undefined, target: DataSource): Write[] {
  const value = text === undefined ? undefined : tryParseSnbt(text);
  return value === undefined ? [] : writesOfValue(value, target);
}

function writesOfValue(value: DataValue, target: DataSource): Write[] {
  const inside = (key: string | 0): DataSource => ({ ...target, path: [...target.path, key] });
  if (Array.isArray(value)) {
    return [{ target, value: 'other' }, ...value.flatMap((item) => writesOfValue(item, inside(0)))];
  }
  if (isObject(value)) {
    return [
      { target, value: 'other' },
      ...Object.entries(value).flatMap(([key, child]) =>
        child === undefined ? [] : writesOfValue(child, inside(key)),
      ),
    ];
  }
  if (typeof value === 'string') return [{ target, value: 'text' }];
  // Nobody knows what a macro inserts.
  if (value instanceof Literal && value.text.includes('$(')) return [];
  return [{ target, value: 'other' }];
}
