import { type Command, parseCommandLine, renderCommandLine } from '../../formats/command.ts';
import { type DataObject, type DataValue, visitObjects } from '../../formats/data.ts';
import { mapFunctionCommands } from '../../formats/function-file.ts';
import type { CommandGrammar } from '../../formats/grammar/command-grammar.ts';
import { mapEmbeddedData } from '../command-argument.ts';
import {
  type CreateFunction,
  type CreatePredicate,
  createPredicate,
  functionsFor,
} from '../generated-files.ts';
import { type CreateTag, createTag } from '../generated-tags.ts';
import { withoutDefaultNamespace } from '../identifiers.ts';
import { mapNestedCommands, mayContainCommands } from '../nested-commands.ts';
import type { PatchContext, Reporter, ResourceFile } from '../patch-context.ts';
import type { Operation, PackFormat } from '../patch-definition.ts';

/** Minecraft 1.20.2 introduced `\` at the end of a line. */
const FIRST_FORMAT_WITH_JOINED_LINES = 18;

/** Whether `\` at the end of a line continues the command in the next one. */
export function joinsLines(format: PackFormat): boolean {
  return [format].flat()[0]! >= FIRST_FORMAT_WITH_JOINED_LINES;
}

export interface CommandLocation {
  file: ResourceFile;
  /** One-based line in a function file. Undefined for commands in JSON files. */
  line?: number;
  /** Whether the command is stored in data, e.g. in a command block, and not a line itself. */
  isNested?: boolean;
  /** Whether the command is only compared with others, e.g. by `if block ~ ~ ~ *{Command:""}`. */
  isCompared?: boolean;
  report: Reporter;
  /** Creates a tag with several entries and returns a reference to it. */
  createTag: CreateTag;
  /** Creates a function with several commands and returns its identifier. */
  createFunction: CreateFunction;
  /** Creates a predicate and returns its identifier. */
  createPredicate: CreatePredicate;
}

/**
 * Transforms commands in functions, including those nested in `execute ... run`.
 *
 * Modify `command.name` and `command.args`. Arguments are already split correctly, so
 * `give @s stick[custom_name='"a b"'] 1` has the arguments `@s`, `stick[...]` and `1`.
 */
export function updateCommands(options: {
  title: string;
  /** Only visit these commands, e.g. `attribute`. Omit it to visit all commands. */
  commands?: string | string[];
  /** `next` is the command that `execute ... run` executes, if there is one. */
  update: (command: Command, location: CommandLocation, next?: Command) => void;
}): Operation {
  const names = options.commands === undefined ? undefined : [options.commands].flat();
  return {
    title: options.title,
    apply(context) {
      forEachCommandLine(
        context,
        (line, location) => {
          const parsed = parseCommandLine(line, context.grammars);
          for (const [index, command] of parsed.commands.entries()) {
            if (names && !names.includes(withoutDefaultNamespace(command.name))) continue;
            options.update(command, location, parsed.commands[index + 1]);
          }
          return renderCommandLine(parsed);
        },
        (text) => !names || names.some((name) => text.includes(name)),
      );
    },
  };
}

/**
 * Transforms every compound (`{...}`) written in commands: entity data, block data, item data,
 * and data inside target selectors.
 */
export function updateCommandData(options: {
  title: string;
  commands?: string | string[];
  // biome-ignore lint/suspicious/noConfusingVoidType: transformations that only mutate return nothing
  update: (compound: DataObject, location: CommandLocation) => DataValue | void;
}): Operation {
  return updateCommands({
    title: options.title,
    commands: options.commands,
    update: (command, location) =>
      mapCommandData(command, (value) =>
        visitObjects(value, (compound) => options.update(compound, location)),
      ),
  });
}

/** Applies a transformation to all JSON and SNBT in the arguments of a command. */
export function mapCommandData(command: Command, transform: (value: DataValue) => DataValue): void {
  const end = command.freeTextStart;
  command.args = command.args.map((argument, index) =>
    index < end ? mapEmbeddedData(argument, transform) : argument,
  );
}

/**
 * Visits all commands: the lines of functions, and commands stored in command blocks or in the
 * click events of text components, at any depth. Parsing takes time, so `mayAffect` skips files and
 * lines that do not contain anything of interest, not even in stored commands.
 */
export function forEachCommandLine(
  context: PatchContext,
  transform: (line: string, location: CommandLocation) => string,
  mayAffect: (text: string) => boolean = () => true,
): void {
  for (const file of context.resources()) {
    if (!/\.(?:mcfunction|json)$/.test(file.path)) continue;
    if (!mayAffect(context.readText(file.path))) continue;
    const createFunction = functionsFor(context, file);
    if (file.path.endsWith('.mcfunction')) {
      const source = context.readText(file.path);
      const updated = mapFunctionCommands(
        source,
        ({ text, line }) =>
          !mayAffect(text)
            ? text
            : transformLine(
                text,
                {
                  file,
                  line,
                  report: context.reportAt(file.path, line),
                  createTag: (...tag) => createTag(context, ...tag),
                  createFunction,
                  createPredicate: (...predicate) => createPredicate(context, ...predicate),
                },
                transform,
                context.grammars,
              ),
        { joinsLines: joinsLines(context.sourceFormat) },
      );
      if (updated !== source) context.writeText(file.path, updated);
    } else if (file.path.endsWith('.json') && mayContainCommands(context.readText(file.path))) {
      const json = context.readJson(file.path);
      if (json === undefined) continue;
      const location: CommandLocation = {
        file,
        report: context.reportAt(file.path),
        createTag: (...tag) => createTag(context, ...tag),
        createFunction,
        createPredicate: (...predicate) => createPredicate(context, ...predicate),
      };
      const updated = mapNestedCommands(json, (line) =>
        transformLine(line, location, transform, context.grammars),
      );
      context.writeJson(file.path, updated);
    }
  }
}

/** Arguments whose data is only compared with the data of entities, blocks and items. */
const COMPARING_PARSERS = new Set([
  'minecraft:block_predicate',
  'minecraft:entity',
  'minecraft:item_predicate',
]);

function transformLine(
  line: string,
  location: CommandLocation,
  transform: (line: string, location: CommandLocation) => string,
  grammars: readonly CommandGrammar[],
): string {
  const updated = transform(line, location);
  const isComment = updated.trimStart().startsWith('#');
  if (isComment || !mayContainCommands(updated)) return updated;
  const parsed = parseCommandLine(updated, grammars);
  for (const command of parsed.commands) {
    command.args = command.args.map((argument, index) => {
      if (index >= command.freeTextStart) return argument;
      const isCompared =
        location.isCompared || COMPARING_PARSERS.has(command.parsers?.[index] ?? '');
      const nestedLocation = { ...location, isNested: true, isCompared };
      return mapEmbeddedData(argument, (value) =>
        mapNestedCommands(value, (nested) =>
          transformLine(nested, nestedLocation, transform, grammars),
        ),
      );
    });
  }
  return renderCommandLine(parsed);
}
