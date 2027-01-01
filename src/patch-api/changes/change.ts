import { cloneData, type DataObject, isObject, renameKey } from '../../formats/data.ts';
import { stringifySnbt } from '../../formats/snbt.ts';
import { withoutDefaultNamespace } from '../identifiers.ts';
import { moveResources } from '../operations/resources.ts';
import type { PatchContext, Reporter } from '../patch-context.ts';
import type { Operation } from '../patch-definition.ts';
import { type Alternatives, TypedEditor, type Usage } from './typed-editor.ts';

/** Something that the game defines, wherever a datapack uses it. */
export type Place =
  { kind: 'type'; name: string; description: string } | { kind: 'reference'; registry: string };

/** The data of an entity: when it is summoned, changed, selected or read. */
export function entity(id: string): Place {
  return { kind: 'type', name: `entity/${id}`, description: `the entity \`${id}\`` };
}

/** An item component in commands, recipes, loot tables and entities. */
export function component(id: string): Place {
  return { kind: 'type', name: `data_component/${id}`, description: `the component \`${id}\`` };
}

/** Any other object, by the name of its type in the schema, e.g. `DimensionType`. */
export function type(name: string): Place {
  return { kind: 'type', name, description: `\`${name}\`` };
}

/** Identifiers that refer to an entry of a registry, e.g. `sound_event` or `tags/block`. */
export function reference(registry: string): Place {
  return { kind: 'reference', registry };
}

/** One change of Minecraft. Everything refers to the format of the source version. */
export interface Change {
  title: string;
  at: Place;
  /** New names of properties, or of identifiers if the place is a reference. */
  rename?: Record<string, string>;
  /** Identifiers without a replacement, and what the author of the datapack can do. */
  removed?: Record<string, string>;
  /**
   * Changes an object. Runs before its properties are renamed. If it reports the object as
   * unsupported, the properties keep their names, so the author finds the original content.
   */
  update?: (object: DataObject, usage: Usage) => void;
  /** What authors should know if a command reads or writes a renamed property on its own. */
  noteForPaths?: string;
}

/** Applies changes wherever their places occur: in files, commands, selectors, paths and text. */
export function applyChanges(changes: readonly Change[]): Operation {
  const objectChanges = changes.filter(({ at }) => at.kind === 'type');
  const references = new Map<string, Change[]>();
  for (const change of changes) {
    if (change.at.kind !== 'reference') continue;
    const { registry } = change.at;
    references.set(registry, [...(references.get(registry) ?? []), change]);
  }

  return {
    title: `Apply ${changes.length} changes of the game`,
    changes: changes.map(({ title }) => title),
    apply(context) {
      const editor = new TypedEditor(context, {
        object(value, alternatives, usage) {
          for (const change of objectChanges) applyToObject(change, value, alternatives, usage);
        },
        pathKey: (key, owners, usage) =>
          objectChanges.reduce((name, change) => renamePathKey(change, name, owners, usage), key),
        id(registry, id, { report }) {
          for (const { rename, removed } of references.get(registry) ?? []) {
            const name = withoutDefaultNamespace(id);
            const message = removed?.[name];
            if (message) report.unsupported(message);
            const replacement = rename?.[name];
            if (replacement) return id === name ? replacement : `minecraft:${replacement}`;
          }
          return id;
        },
      });
      for (const file of context.resources()) editor.editFile(file);
      for (const [registry, list] of references) moveOverrides(context, registry, list);
    },
  };
}

/** Files that replace a renamed entry of the game must follow it. */
function moveOverrides(context: PatchContext, registry: string, changes: readonly Change[]): void {
  const ids = changes.flatMap(({ rename }) => Object.entries(rename ?? {}));
  if (ids.length === 0) return;
  const withNamespace = ids.map((pair) => pair.map((id) => `minecraft:${id}`));
  moveResources(registry, Object.fromEntries(withNamespace)).apply(context);
}

function applyToObject(
  change: Change,
  value: DataObject,
  alternatives: Alternatives,
  usage: Usage,
): void {
  const certainty = matches(change, alternatives);
  if (certainty === 'yes') modify(change, value, usage);
  if (certainty !== 'maybe') return;
  const copy = cloneData(value);
  if (!isObject(copy)) return;
  modify(change, copy, { ...usage, report: SILENT });
  if (stringifySnbt(copy) !== stringifySnbt(value)) usage.report.unsupported(describeDoubt(change));
}

function modify(change: Change, value: DataObject, usage: Usage): void {
  let isUnsupported = false;
  const report: Reporter = {
    ...usage.report,
    unsupported(message) {
      isUnsupported = true;
      usage.report.unsupported(message);
    },
  };
  change.update?.(value, { ...usage, report });
  if (isUnsupported) return;
  for (const [from, to] of Object.entries(change.rename ?? {})) {
    if (value[from] === undefined) continue;
    // The game ignored the new name before, so it must not replace the value now.
    delete value[to];
    renameKey(value, from, to);
  }
}

function renamePathKey(change: Change, key: string, owners: Alternatives, usage: Usage): string {
  const name = change.rename?.[key];
  if (name === undefined) return key;
  const certainty = matches(change, owners);
  if (certainty === 'maybe') usage.report.unsupported(describeDoubt(change));
  if (certainty !== 'yes') return key;
  if (change.noteForPaths) usage.report.warning(change.noteForPaths);
  return name;
}

function matches({ at }: Change, alternatives: Alternatives): 'yes' | 'no' | 'maybe' {
  if (at.kind !== 'type') return 'no';
  const count = alternatives.filter((types) => types.includes(at.name)).length;
  if (count === 0) return 'no';
  return count === alternatives.length ? 'yes' : 'maybe';
}

function describeDoubt({ at, title }: Change): string {
  const place = at.kind === 'type' ? at.description : at.registry;
  return `This may be ${place}, but the command does not tell. If it is, this change applies: ${title}.`;
}

const ignore = () => {};
const SILENT: Reporter = { info: ignore, warning: ignore, unsupported: ignore, error: ignore };
