import { commandSyntax } from '../../formats/command.ts';
import { type DataValue, isObject, visitObjects } from '../../formats/data.ts';
import { withNamespace, withoutDefaultNamespace } from '../identifiers.ts';
import type { Severity } from '../patch-context.ts';
import type { Operation } from '../patch-definition.ts';
import { forEachCommandLine } from './commands.ts';
import { forEachJson, type RegistrySelection } from './json.ts';

/**
 * Reports commands that match a pattern but cannot be migrated safely.
 *
 * @example
 * reportCommands({ pattern: /\bShotFromCrossbow\b/, message: 'The field was removed.' })
 */
export function reportCommands(options: {
  pattern: RegExp;
  message: string;
  severity?: Exclude<Severity, 'error'>;
}): Operation {
  return {
    title: `Report commands: ${options.message}`,
    apply(context) {
      forEachCommandLine(context, (line, { report }) => {
        if (commandSyntax(line, context.grammars).search(options.pattern) >= 0) {
          report[options.severity ?? 'unsupported'](options.message);
        }
        return line;
      });
    },
  };
}

/** Reports JSON objects that match `where` but cannot be migrated safely. */
export function reportObjects(options: {
  in: RegistrySelection;
  where: (object: Record<string, DataValue | undefined>) => boolean;
  message: string;
  severity?: Exclude<Severity, 'error'>;
}): Operation {
  return {
    title: `Report: ${options.message}`,
    apply(context) {
      forEachJson(context, options.in, (json, { report }) =>
        visitObjects(json, (object) => {
          if (options.where(object)) report[options.severity ?? 'unsupported'](options.message);
        }),
      );
    },
  };
}

/** Reports uses of vanilla tags that no longer exist, unless the datapack defines them itself. */
export function reportRemovedTags(options: {
  /**
   * The tag directory, e.g. `tags/item`. Only references that start with `#` are found, because
   * `{"tag": "example"}` does not state its registry. Use `reportObjects` for these.
   */
  registry: string;
  tags: string[];
  /** Registries whose JSON may reference these tags. Omit it to search all of them. */
  in?: RegistrySelection;
  /** Only search commands matching this pattern, for tag names that several registries share. */
  commandPattern?: RegExp;
}): Operation {
  const names = options.tags.map(withoutDefaultNamespace).join('|');
  const pattern = new RegExp(`#(?:minecraft:)?(${names})(?![a-z0-9_./-])`);
  return {
    title: `Report uses of removed tags in \`${options.registry}\`: ${options.tags.join(', ')}`,
    apply(context) {
      const defined = new Set(context.resources(options.registry).map((file) => file.id));
      const findRemoved = (text: string) => {
        const tag = pattern.exec(text)?.[1];
        return tag !== undefined && !defined.has(withNamespace(tag)) ? tag : undefined;
      };
      const message = (tag: string) =>
        `The vanilla tag \`#minecraft:${tag}\` in \`${options.registry}\` was removed. Define it in your datapack or use another tag.`;

      forEachJson(context, options.in, (json, { report }) => {
        for (const text of collectStrings(json)) {
          const tag = text.startsWith('#') ? findRemoved(text) : undefined;
          if (tag) report.unsupported(message(tag));
        }
        return json;
      });
      forEachCommandLine(context, (line, { report }) => {
        const isRelevant = options.commandPattern?.test(line) ?? true;
        const tag = isRelevant ? findRemoved(commandSyntax(line, context.grammars)) : undefined;
        if (tag) report.unsupported(message(tag));
        return line;
      });
    },
  };
}

/** Reports experimental feature flags that the target version no longer knows. */
export function reportRemovedFeatureFlag(flag: string): Operation {
  return {
    title: `Report the removed feature flag \`${flag}\``,
    apply(context) {
      const metadata = context.readJson('pack.mcmeta');
      const features = isObject(metadata) ? metadata.features : undefined;
      const enabled = isObject(features) && Array.isArray(features.enabled) ? features.enabled : [];
      if (
        enabled.some((id) => typeof id === 'string' && withNamespace(id) === withNamespace(flag))
      ) {
        context
          .reportAt('pack.mcmeta')
          .unsupported(
            `The feature flag \`${flag}\` was removed because its content is part of the game. Remove it from \`features\`.`,
          );
      }
    },
  };
}

function collectStrings(value: DataValue): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(collectStrings);
  if (!isObject(value)) return [];
  return Object.values(value).flatMap((child) =>
    child === undefined ? [] : collectStrings(child),
  );
}
