import { cloneData, type DataObject, isObject, Literal, renameKey } from '../../formats/data.ts';
import { stringifySnbt } from '../../formats/snbt.ts';
import { withoutDefaultNamespace } from '../identifiers.ts';
import { moveResources } from '../operations/resources.ts';
import type { PatchContext, Reporter } from '../patch-context.ts';
import type { Operation } from '../patch-definition.ts';
import { type Alternatives, TypedEditor, type Usage, type ValueChange } from './typed-editor.ts';

/** Something that the game defines, wherever a datapack uses it. */
export type Place =
  | { kind: 'type'; name: string; description: string }
  | { kind: 'reference'; registry: string }
  | { kind: 'tolerated'; expected: 'boolean' | 'string' };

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

/**
 * Values in JSON files that only older versions accept: `"true"` instead of a boolean, or numbers
 * and booleans instead of text.
 */
export function tolerated(expected: 'boolean' | 'string'): Place {
  return { kind: 'tolerated', expected };
}

/** One change of Minecraft. Everything refers to the format of the source version. */
export interface Change {
  title: string;
  /** Where it applies. Several places can share a change. */
  at: Place | Place[];
  /** New names of properties, or of identifiers if the place is a reference. */
  rename?: Record<string, string>;
  /** Identifiers without a replacement, and what the author of the datapack can do. */
  removed?: Record<string, string>;
  /**
   * Changes an object. Runs before its properties are renamed. If it reports the object as
   * unsupported, the properties keep their names, so the author finds the original content.
   */
  update?: (object: DataObject, usage: Usage) => void;
  /** Properties with a new kind of value, by their old names. They can be renamed as well. */
  values?: Record<string, ValueChange>;
  /**
   * Properties that `update` replaces, and what to do with commands that address them on their
   * own, as in `data get entity @s EffectId`.
   */
  replaced?: Record<string, string>;
  /** Names without which `update` has nothing to do. They only make the migration faster. */
  mentions?: string[];
  /** What authors should know if a command reads or writes a renamed property on its own. */
  noteForPaths?: string;
}

/** Applies changes wherever their places occur: in files, commands, selectors, paths and text. */
export function applyChanges(changes: readonly Change[]): Operation {
  const objectChanges = changes.filter((change) => placesOf(change, 'type').length > 0);
  const references = new Map<string, Change[]>();
  for (const change of changes) {
    for (const { registry } of placesOf(change, 'reference')) {
      references.set(registry, [...(references.get(registry) ?? []), change]);
    }
  }
  const expectations = new Set(
    changes.flatMap((change) => placesOf(change, 'tolerated').map(({ expected }) => expected)),
  );

  const names = namesIn(changes);

  return {
    title: `Apply ${changes.length} changes of the game`,
    changes: changes.map(({ title }) => title),
    apply(context) {
      const editor = new TypedEditor(context, {
        mayAffect: (text, isFile) =>
          (isFile && expectations.size > 0) || names === undefined || names.test(text),
        object(value, alternatives, usage) {
          for (const change of objectChanges) applyToObject(change, value, alternatives, usage);
        },
        pathKey: (key, owners, usage) =>
          objectChanges.reduce((name, change) => renamePathKey(change, name, owners, usage), key),
        pathValue(key, owners) {
          const change = objectChanges.find(
            (candidate) => candidate.values?.[key] && matches(candidate, owners) === 'yes',
          );
          return change?.values?.[key];
        },
        tolerated(value, expected) {
          if (!expectations.has(expected)) return value;
          const text = value instanceof Literal ? value.text : String(value);
          return expected === 'string' ? text : text.toLowerCase() === 'true';
        },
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

/** Matches text that mentions anything that changed. Undefined if this cannot be told. */
function namesIn(changes: readonly Change[]): RegExp | undefined {
  const names = changes.flatMap(({ rename, removed, values, replaced, mentions, update }) =>
    update && !mentions
      ? [undefined]
      : [
          ...[rename, removed, values, replaced].flatMap((record) => Object.keys(record ?? {})),
          ...(mentions ?? []),
        ],
  );
  if (names.includes(undefined)) return undefined;
  const escaped = names.map((name) => name!.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return new RegExp(`(?<![A-Za-z0-9_])(?:${escaped.join('|')})(?![A-Za-z0-9_])`);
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
  for (const [key, { convert }] of Object.entries(change.values ?? {})) {
    const original = value[key];
    if (original === undefined) continue;
    const converted = convert(original, usage);
    if (converted === undefined) delete value[key];
    else value[key] = converted;
  }
  for (const [from, to] of Object.entries(change.rename ?? {})) {
    if (value[from] === undefined) continue;
    // The game ignored the new name before, so it must not replace the value now.
    delete value[to];
    renameKey(value, from, to);
  }
}

function renamePathKey(change: Change, key: string, owners: Alternatives, usage: Usage): string {
  const name = change.rename?.[key];
  const advice = change.replaced?.[key];
  if (name === undefined && advice === undefined) return key;
  const certainty = matches(change, owners);
  if (advice !== undefined && certainty === 'yes') usage.report.unsupported(advice);
  if (certainty === 'maybe') usage.report.unsupported(describeDoubt(change));
  if (certainty !== 'yes') return key;
  if (change.noteForPaths) usage.report.warning(change.noteForPaths);
  return name ?? key;
}

function placesOf<Kind extends Place['kind']>({ at }: Change, kind: Kind) {
  return [at]
    .flat()
    .filter((place): place is Extract<Place, { kind: Kind }> => place.kind === kind);
}

function matches(change: Change, alternatives: Alternatives): 'yes' | 'no' | 'maybe' {
  const names = placesOf(change, 'type').map(({ name }) => name);
  const count = alternatives.filter((types) => names.some((name) => types.includes(name))).length;
  if (count === 0) return 'no';
  return count === alternatives.length ? 'yes' : 'maybe';
}

function describeDoubt(change: Change): string {
  const places = placesOf(change, 'type').map(({ description }) => description);
  return `This may be ${places.join(' or ')}, but the command does not tell. If it is, this change applies: ${change.title}.`;
}

const ignore = () => {};
const SILENT: Reporter = { info: ignore, warning: ignore, unsupported: ignore, error: ignore };
