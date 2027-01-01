import { cloneData, type DataObject, isObject, Literal, renameKey } from '../../formats/data.ts';
import { stringifySnbt } from '../../formats/snbt.ts';
import { withoutDefaultNamespace } from '../identifiers.ts';
import { moveResources } from '../operations/resources.ts';
import type { PatchContext, Reporter } from '../patch-context.ts';
import type { Operation } from '../patch-definition.ts';
import {
  type Alternatives,
  type KnownPath,
  TypedEditor,
  type Usage,
  type ValueChange,
} from './typed-editor.ts';

/** Something that the game defines, wherever a datapack uses it. */
export type Place =
  | { kind: 'type'; name: string; description: string }
  | { kind: 'reference'; registry: string }
  | { kind: 'tolerated'; expected: 'boolean' | 'string' }
  | { kind: 'argument'; parser: string };

/** The data of an entity: when it is summoned, changed, selected or read. */
export function entity(id: string): Place {
  return { kind: 'type', name: `entity/${id}`, description: `the entity \`${id}\`` };
}

/** The data that an item stores, before it became components in 1.20.5. */
export function item(): Place {
  return { kind: 'type', name: 'item/*', description: 'the data of an item' };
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

/** A command argument whose syntax changed, by the name of its parser, e.g. `item_predicate`. */
export function argument(parser: string): Place {
  return { kind: 'argument', parser };
}

/** One change of Minecraft. Everything refers to the format of the source version. */
export interface Change {
  title: string;
  /** Where it applies. Several places can share a change. */
  at: Place | Place[];
  /**
   * New names of properties, of identifiers if the place is a reference, or of fixed values if the
   * type lists them, such as `killer` in `EntityTarget`.
   */
  rename?: Record<string, string>;
  /** Identifiers without a replacement, and what the author of the datapack can do. */
  removed?: Record<string, string>;
  /**
   * Changes an object. Runs before its properties are renamed. If it reports the object as
   * unsupported, the properties keep their names, so the author finds the original content.
   *
   * Data paths and values in commands follow automatically: the change is tried on an example with
   * the placeholder `$(example)`. So keep placeholders such as `$(name)`, which macros contain.
   */
  update?: (object: DataObject, usage: Usage) => void;
  /**
   * New paths that `update` cannot tell, by their old ones, relative to the object. Only needed for
   * lists and objects that became something completely different. The advice is for authors who use
   * the path, or a path below it, and there is no new one.
   */
  paths?: Record<string, KnownPath>;
  /** Like `update` for objects that can become several ones, which replace them in their list. */
  split?: (object: DataObject, usage: Usage, convertPath: ConvertPath) => DataObject[];
  /** What to tell about properties in command storages whose content is not known. */
  ifUnknown?: Record<string, string>;
  /** Changes the syntax of an argument. Its content was already converted. */
  rewrite?: (argument: string, usage: Usage) => string;
  /** Properties with a new kind of value, by their old names. They can be renamed as well. */
  values?: Record<string, ValueChange>;
  /**
   * Properties that `update` replaces, and what to do with commands that address them on their
   * own, as in `data get entity @s EffectId`.
   */
  replaced?: Record<string, string>;
  /** Names without which `update` has nothing to do. */
  mentions?: string[];
  /** What authors should know if a command reads or writes a renamed property on its own. */
  noteForPaths?: string;
}

/** Converts a data path in a property that does not tell what the path belongs to. */
export type ConvertPath = (
  path: string,
  kind: 'entity' | 'block' | { storage: string },
) => string | undefined;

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
          let objects: DataObject[] | undefined;
          for (const change of objectChanges) {
            objects =
              applyToObject(change, value, alternatives, usage, (path, kind) =>
                editor.convertPath(path, kind, usage),
              ) ?? objects;
          }
          return objects;
        },
        isDerived: (key, owners, isLast) =>
          owners.length > 0 &&
          objectChanges.some(
            (change) =>
              (isLast ? needsExample(change, key) : changesValue(change, key)) &&
              matches(change, owners) === 'yes',
          ),
        reportDoubts(key, owners, { report }) {
          for (const change of objectChanges) {
            const isMeant = change.mentions?.includes(key) && needsExample(change, key);
            if (isMeant && matches(change, owners) === 'maybe')
              report.warning(describeDoubt(change));
          }
        },
        knownPath(path, owners) {
          const change = objectChanges.find(
            ({ paths, ...rest }) =>
              paths && findPath(paths, path) && matches(rest, owners) === 'yes',
          );
          const known = findPath(change?.paths ?? {}, path);
          return known && (known.isExact ? known.entry : { advice: known.entry.advice });
        },
        unknownKey: (key) =>
          objectChanges.find(({ ifUnknown }) => ifUnknown && Object.hasOwn(ifUnknown, key))
            ?.ifUnknown?.[key],
        argument: (parser, text, usage) =>
          changes
            .filter((change) =>
              placesOf(change, 'argument').some((place) => place.parser === parser),
            )
            .reduce((result, { rewrite }) => rewrite?.(result, usage) ?? result, text),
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
        word: (value, types) =>
          objectChanges.reduce((word, change) => {
            const name = change.rename?.[word];
            return name !== undefined && matches(change, [types]) === 'yes' ? name : word;
          }, value),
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
  const names = changes.flatMap(({ rename, removed, values, replaced, mentions, update, split }) =>
    (update ?? split) && !mentions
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

/** Finds what is known about a path or the closest part of it. */
function findPath(paths: Record<string, KnownPath>, path: string) {
  if (Object.hasOwn(paths, path)) return { entry: paths[path]!, isExact: true };
  const parent = Object.keys(paths)
    .filter(
      (candidate) => /^[.[{]/.test(path.slice(candidate.length)) && path.startsWith(candidate),
    )
    .sort((left, right) => right.length - left.length)[0];
  return parent === undefined ? undefined : { entry: paths[parent]!, isExact: false };
}

/** Whether a property is not described on its own, so converting an example tells its path. */
function needsExample(
  { update, mentions, rename, values, replaced }: Change,
  key: string,
): boolean {
  if (mentions && !mentions.includes(key)) return false;
  const isDescribed = [rename, values, replaced].some(
    (names) => names && Object.hasOwn(names, key),
  );
  return update !== undefined && !isDescribed;
}

/** Whether paths into the value of a property depend on its conversion. */
function changesValue(change: Change, key: string): boolean {
  return needsExample(change, key) || (change.values?.[key]?.isStructure ?? false);
}

function applyToObject(
  change: Change,
  value: DataObject,
  alternatives: Alternatives,
  usage: Usage,
  convertPath: ConvertPath,
): DataObject[] | undefined {
  const certainty = matches(change, alternatives);
  if (certainty === 'yes') return modify(change, value, usage, convertPath);
  if (certainty !== 'maybe') return undefined;
  const copy = cloneData(value);
  if (!isObject(copy)) return undefined;
  modify(change, copy, { ...usage, report: SILENT }, convertPath);
  if (stringifySnbt(copy) !== stringifySnbt(value)) {
    (usage.onDoubt ?? usage.report.unsupported)(describeDoubt(change));
  }
  return undefined;
}

function modify(
  change: Change,
  value: DataObject,
  usage: Usage,
  convertPath: ConvertPath,
): DataObject[] | undefined {
  let isUnsupported = false;
  const report: Reporter = {
    ...usage.report,
    unsupported(message) {
      isUnsupported = true;
      usage.report.unsupported(message);
    },
  };
  const before = usage.onLoss && stringifySnbt(value);
  change.update?.(value, { ...usage, report });
  const objects = change.split?.(value, { ...usage, report }, convertPath);
  if (isUnsupported && usage.onLoss && before !== stringifySnbt(value)) usage.onLoss();
  if (isUnsupported) return objects;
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
  return objects;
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

/** The names of the types that changes apply to, because this is asked for every object. */
const typeNames = new WeakMap<Change['at'], Set<string>>();

function typeNamesOf(change: Change): Set<string> {
  const known = typeNames.get(change.at);
  if (known) return known;
  const names = new Set(placesOf(change, 'type').map(({ name }) => name));
  typeNames.set(change.at, names);
  return names;
}

function matches(change: Change, alternatives: Alternatives): 'yes' | 'no' | 'maybe' {
  const names = typeNamesOf(change);
  let count = 0;
  for (const types of alternatives) {
    // `item/stick` also has the name `item/*`, which stands for the data of any item.
    const isAffected = types.some(
      (type) => names.has(type) || (names.has('item/*') && type.startsWith('item/')),
    );
    if (isAffected) count += 1;
  }
  if (count === 0) return 'no';
  return count === alternatives.length ? 'yes' : 'maybe';
}

function describeDoubt(change: Change): string {
  const places = placesOf(change, 'type').map(({ description }) => description);
  return `This may be ${places.join(' or ')}, but the command does not tell. If it is, this change applies: ${change.title}.`;
}

const ignore = () => {};
const SILENT: Reporter = { info: ignore, warning: ignore, unsupported: ignore, error: ignore };
