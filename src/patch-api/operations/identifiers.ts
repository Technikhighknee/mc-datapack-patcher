import { commandSyntax, parseCommandLine, renderCommandLine } from '../../formats/command.ts';
import { type DataValue, visitObjects } from '../../formats/data.ts';
import { createIdMapper, withoutDefaultNamespace } from '../identifiers.ts';
import type { Operation } from '../patch-definition.ts';
import { forEachCommandLine, mapCommandData } from './commands.ts';
import { forEachJson, type RegistrySelection } from './json.ts';

/**
 * Renames identifiers of one registry. Because the same text can mean different things, you state
 * where these identifiers occur. Remaining mentions in commands are reported automatically.
 *
 * @example
 * renameIdentifiers({
 *   registry: 'attribute',
 *   ids: { 'generic.max_health': 'max_health' },
 *   properties: ['attribute', 'type'],
 *   commandArguments: { attribute: 1 },
 * })
 */
export function renameIdentifiers(options: {
  /** Used in documentation and messages, e.g. `attribute`. */
  registry: string;
  ids: Record<string, string>;
  /** JSON and SNBT properties that hold these identifiers. */
  properties: string[];
  /** Zero-based argument index per command. `/attribute <target> <attribute>` is `1`. */
  commandArguments?: Record<string, number>;
  /** Limits the JSON files that are updated. */
  in?: RegistrySelection;
}): Operation {
  const rename = createIdMapper(options.ids);
  const remaining = createAnyIdPattern(Object.keys(options.ids));

  const renameIn = (value: DataValue): DataValue =>
    visitObjects(value, (object) => {
      for (const property of options.properties) {
        const id = object[property];
        if (typeof id === 'string') object[property] = rename(id) ?? id;
        else if (Array.isArray(id)) {
          object[property] = id.map((item) =>
            typeof item === 'string' ? (rename(item) ?? item) : item,
          );
        }
      }
    });

  return {
    title: `Rename ${Object.keys(options.ids).length} ${options.registry} identifiers`,
    apply(context) {
      forEachJson(context, options.in, renameIn);
      forEachCommandLine(context, (line, { report }) => {
        const parsed = parseCommandLine(line, context.grammars);
        for (const command of parsed.commands) {
          const index = options.commandArguments?.[withoutDefaultNamespace(command.name)];
          const id = index === undefined ? undefined : command.args[index];
          if (id !== undefined) command.args[index!] = rename(id) ?? id;
          mapCommandData(command, renameIn);
        }
        const updated = renderCommandLine(parsed);
        const mention = remaining.exec(commandSyntax(updated, context.grammars))?.[0];
        if (mention) {
          report.warning(
            `"${mention}" may refer to the ${options.registry} that was renamed to "${rename(mention)}". Check this command.`,
          );
        }
        return updated;
      });
    },
  };
}

function createAnyIdPattern(ids: string[]): RegExp {
  const names = ids
    .map((id) => withoutDefaultNamespace(id).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .sort((left, right) => right.length - left.length);
  const otherNamespace = '(?:^|[\\s"\'=[#!])(?!minecraft:)[a-z0-9_.-]+:';
  return new RegExp(
    `(?<![a-z0-9_./-]|${otherNamespace})(?:${names.join('|')})(?![a-z0-9_/-]|\\.[a-z0-9])`,
  );
}
