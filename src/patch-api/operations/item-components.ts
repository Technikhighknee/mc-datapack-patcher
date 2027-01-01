import { type Command, parseCommandLine, renderCommandLine } from '../../formats/command.ts';
import { type DataValue, isObject, visitObjects } from '../../formats/data.ts';
import { stringifySnbt } from '../../formats/snbt.ts';
import {
  type BracketEntry,
  parseEmbeddedData,
  parseStructuredArgument,
  renderStructuredArgument,
} from '../command-argument.ts';
import { withNamespace, withoutDefaultNamespace } from '../identifiers.ts';
import { type ComponentEntry, ItemComponents } from '../item-components.ts';
import type { Reporter } from '../patch-context.ts';
import type { Operation } from '../patch-definition.ts';
import { forEachCommandLine, mapCommandData } from './commands.ts';
import { forEachJson } from './json.ts';

/**
 * Transforms item components wherever they occur: JSON resources, item arguments
 * (`stick[food={...}]`) and item data (`{id:"stick",components:{...}}`) in commands.
 *
 * Mentions that cannot be understood, such as data paths, are reported automatically.
 *
 * @example
 * updateItemComponent({
 *   component: 'fire_resistant',
 *   title: 'Replace `fire_resistant` with `damage_resistant`',
 *   update: (components) => { ... },
 * })
 */
export function updateItemComponent(options: {
  title: string;
  component: string;
  /** Called for every item that sets or removes the component. */
  update: (components: ItemComponents, report: Reporter) => void;
}): Operation {
  const id = withNamespace(options.component);
  const unparsedMention = createMentionPattern(id);

  const updateValue = (value: DataValue, report: Reporter, onMatch: () => void): DataValue =>
    visitObjects(value, (object) => {
      if (!isObject(object.components)) return;
      const components = ItemComponents.fromObject(object.components);
      if (!components.mentions(id)) return;
      onMatch();
      options.update(components, report);
      components.writeTo(object.components);
    });

  const updateItemArguments = (command: Command, report: Reporter, onMatch: () => void) => {
    command.args = command.args.map((argument, index) => {
      if (index >= command.freeTextStart || argument.startsWith('@')) return argument;
      const structured = parseStructuredArgument(argument);
      if (!structured.brackets?.some((entry) => isEntryFor(entry, id))) return argument;
      onMatch();
      const updated = updateBrackets(structured.brackets, (components) =>
        options.update(components, report),
      );
      if (!updated) {
        report.unsupported(
          `The \`${options.component}\` component in \`${structured.head}[...]\` uses syntax that cannot be migrated.`,
        );
        return argument;
      }
      return renderStructuredArgument({ ...structured, brackets: updated });
    });
  };

  return {
    title: options.title,
    apply(context) {
      forEachJson(context, undefined, (json, { report }) => updateValue(json, report, () => {}));
      forEachCommandLine(context, (line, { report }) => {
        const parsed = parseCommandLine(line, context.grammars);
        for (const command of parsed.commands) {
          let isUnderstood = false;
          const onMatch = () => {
            isUnderstood = true;
          };
          const original = command.syntax;
          updateItemArguments(command, report, onMatch);
          mapCommandData(command, (value) => updateValue(value, report, onMatch));
          if (!isUnderstood && unparsedMention.test(original)) {
            report.unsupported(
              `This command refers to the \`${options.component}\` component in a way that cannot be migrated automatically.`,
            );
          }
        }
        return renderCommandLine(parsed);
      });
    },
  };
}

function isEntryFor(entry: BracketEntry, id: string): boolean {
  return withNamespace(entry.key.trim().replace(/^!/, '')) === id && entry.operator.trim() !== '~';
}

/** Returns undefined if the entries cannot be represented as a list of components. */
function updateBrackets(
  brackets: BracketEntry[],
  update: (components: ItemComponents) => void,
): BracketEntry[] | undefined {
  if (brackets.some((entry) => entry.separator === '|')) return undefined;
  const originalText = new Map<string, string>();
  const passThrough: BracketEntry[] = [];
  const entries: ComponentEntry[] = [];
  for (const entry of brackets) {
    const key = entry.key.trim();
    if (entry.operator.trim() === '~' || (entry.operator === '' && !key.startsWith('!'))) {
      passThrough.push(entry);
      continue;
    }
    const value = entry.operator === '' ? {} : parseBracketValue(entry.value);
    if (value === undefined) return undefined;
    entries.push({ key, value });
    originalText.set(stringifySnbt(value), entry.value);
  }
  const components = new ItemComponents(entries);
  update(components);
  const updated = components.toEntries().map(({ key, value }): BracketEntry => {
    if (key.startsWith('!')) return { separator: ',', key, operator: '', value: '' };
    const text = stringifySnbt(value);
    return { separator: ',', key, operator: '=', value: originalText.get(text) || text };
  });
  return [...updated, ...passThrough].map((entry, index) => ({
    ...entry,
    separator: index === 0 ? '' : ',',
  }));
}

function parseBracketValue(text: string): DataValue | undefined {
  // Wrapping the value lets scalars such as `5` and `"text"` share the compound parser.
  const wrapped = parseEmbeddedData(`{value:${text}}`)?.value;
  return isObject(wrapped) ? wrapped.value : undefined;
}

/** Matches fully qualified ids and data paths such as `SelectedItem.components."minecraft:food"`. */
function createMentionPattern(id: string): RegExp {
  const name = withoutDefaultNamespace(id).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`minecraft:${name}(?![a-z0-9_./-])|components\\S*\\b${name}\\b`);
}
