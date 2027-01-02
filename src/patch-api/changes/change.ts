import {
  cloneData,
  type DataObject,
  type DataValue,
  isObject,
  Literal,
  renameKey,
} from '../../formats/data.ts';
import { stringifySnbt } from '../../formats/snbt.ts';
import { directoryNames } from '../../minecraft/registries.ts';
import { defineTag } from '../generated-tags.ts';
import { withNamespace, withoutDefaultNamespace } from '../identifiers.ts';
import { ItemComponents } from '../item-components.ts';
import { moveResources } from '../operations/resources.ts';
import type { PatchContext, Reporter } from '../patch-context.ts';
import type { Operation } from '../patch-definition.ts';
import {
  type Alternatives,
  type KnownPath,
  type Successors,
  type TextFormat,
  TypedEditor,
  type Usage,
  type ValueChange,
} from './typed-editor.ts';

/** Something that the game defines, wherever a datapack uses it. */
export type Place =
  | { kind: 'type'; name: string; description: string }
  | { kind: 'reference'; registry: string }
  | { kind: 'tolerated'; expected: 'boolean' | 'string' }
  | { kind: 'argument'; parser: string }
  | { kind: 'embedded'; format: TextFormat };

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

/** All components of an item together, for changes that move something from one to another. */
export function components(): Place {
  return { kind: 'type', name: 'components', description: 'the components of an item' };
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

/** Strings with other content, such as the JSON of a `text-component` in `CustomName`. */
export function embedded(format: TextFormat): Place {
  return { kind: 'embedded', format };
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
  /**
   * Identifiers that were merged into other ones, which existed before, such as the biome
   * `desert_hills` into `desert`. Files that replace the old one do not replace the other one.
   */
  merged?: Record<string, string>;
  /**
   * Identifiers that became several ones. Lists get all of them, and selectors or predicates a tag.
   * Where only one is possible, `update` of the object around it has to choose, or the author.
   */
  becomes?: Record<string, Successors>;
  /**
   * Tags that the game no longer has, with their last content. A datapack that uses one defines it.
   * The engine already does this for all vanilla tags, so patches rarely need it.
   */
  define?: Record<string, readonly string[]>;
  /**
   * Tags that lost entries, with their previous content. Datapacks that use such a tag mean the
   * previous content. A single `#tag` of the game replaces it, and several entries get a new tag.
   */
  narrowed?: Record<string, readonly string[]>;
  /** What is different although identifiers were renamed, for the closest replacements. */
  difference?: string;
  /**
   * Returns the content of an `embedded` string that the game no longer writes as text. What is
   * inside of the text was already converted.
   */
  unwrap?: (text: string, usage: Usage) => DataValue;
  /** Whether text of the author looks like such a string, e.g. in storages and custom data. */
  recognize?: (text: string) => boolean;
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
   * Returns what replaces a value of the type. Unlike `update`, it also gets lists, numbers and
   * text, and can return them. Undefined removes the property. Runs last, so the properties and
   * the content already have their new form. Commands that address parts of the value do not follow.
   */
  replace?: (value: DataValue, usage: Usage) => DataValue | undefined;
  /** Like `update` for the place `components()`. Identifiers may omit the `minecraft` namespace. */
  updateComponents?: (components: ItemComponents, usage: Usage) => void;
  /**
   * New paths that `update` cannot tell, by their old ones, relative to the object. Only needed for
   * lists and objects that became something completely different. The advice is for authors who use
   * the path, or a path below it, and there is no new one.
   */
  paths?: Record<string, KnownPath>;
  /** Like `update` for objects that can become several ones, which replace them in their list. */
  split?: (object: DataObject, usage: Usage) => DataObject[];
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

/** Applies changes wherever their places occur: in files, commands, selectors, paths and text. */
export function applyChanges(changes: readonly Change[]): Operation {
  const objectChanges = changes.filter((change) => placesOf(change, 'type').length > 0);
  const references = new Map<string, Change[]>();
  for (const change of changes) {
    for (const { registry } of placesOf(change, 'reference')) {
      references.set(registry, [...(references.get(registry) ?? []), change]);
    }
  }
  const argumentChanges = new Map<string, Change[]>();
  for (const change of changes) {
    for (const parser of new Set(placesOf(change, 'argument').map((place) => place.parser))) {
      argumentChanges.set(parser, [...(argumentChanges.get(parser) ?? []), change]);
    }
  }
  const expectations = new Set(
    changes.flatMap((change) => placesOf(change, 'tolerated').map(({ expected }) => expected)),
  );

  const replacing = objectChanges.filter(({ replace }) => replace);
  const unwrapping = changes.filter(({ unwrap }) => unwrap);
  const names = namesIn(changes);

  return {
    title: `Apply ${changes.length} changes of the game`,
    changes: changes.map(({ title }) => title),
    types: objectChanges.flatMap((change) =>
      placesOf(change, 'type').flatMap(({ name }) => (/^[A-Z]/.test(name) ? [name] : [])),
    ),
    apply(context) {
      const defined = new Set<string>();
      const editor = new TypedEditor(context, {
        mayAffect: (text, isFile) =>
          (isFile && expectations.size > 0) || names === undefined || names.test(text),
        object(value, alternatives, usage) {
          let objects: DataObject[] | undefined;
          for (const change of objectChanges) {
            objects = applyToObject(change, value, alternatives, usage) ?? objects;
          }
          return objects;
        },
        value: (value, alternatives, usage) =>
          replacing.reduce<DataValue | undefined>(
            (current, change) =>
              current !== undefined && matches(change, alternatives) === 'yes'
                ? change.replace!(current, usage)
                : current,
            value,
          ),
        isDerived: (key, owners, isLast) =>
          owners.length > 0 &&
          objectChanges.some(
            (change) =>
              (isLast ? needsExample(change, key) : changesValue(change, key)) &&
              matches(change, owners) === 'yes',
          ),
        reportDoubts(key, owners, { report }) {
          for (const change of objectChanges) {
            const { movedEntries, ...known } = change.paths?.[key] ?? {};
            const isMeant =
              Object.keys(known).length > 0 ||
              (change.mentions?.includes(key) && needsExample(change, key));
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
          if (!known) return undefined;
          // Entries that moved do not change the path of the list.
          const { movedEntries, candidates: candidatesFor, ...entry } = known.entry;
          const candidates = candidatesFor?.(known.rest);
          const found = { ...entry, ...(candidates && { candidates }) };
          if (Object.keys(found).length === 0) return undefined;
          if (known.isExact) return found;
          const { advice, entries, isGone } = entry;
          return {
            ...(isGone && { isGone }),
            ...(advice && { advice }),
            ...(entries && { entries }),
            ...(candidates && { candidates }),
          };
        },
        movedEntries: (key, owners) =>
          objectChanges.flatMap((change) =>
            change.paths?.[key]?.movedEntries && matches(change, owners) !== 'no'
              ? change.paths[key].movedEntries
              : [],
          ),
        unknownKey: (key) =>
          objectChanges.find(({ ifUnknown }) => ifUnknown && Object.hasOwn(ifUnknown, key))
            ?.ifUnknown?.[key],
        argument: (parser, text, usage) =>
          (argumentChanges.get(parser) ?? []).reduce(
            (result, { rewrite }) => rewrite?.(result, usage) ?? result,
            text,
          ),
        pathKey: (key, owners, usage) =>
          objectChanges.reduce((name, change) => renamePathKey(change, name, owners, usage), key),
        pathValue(key, owners) {
          // The keys of components have a namespace.
          const name = withoutDefaultNamespace(key);
          const change = objectChanges.find(
            (candidate) => candidate.values?.[name] && matches(candidate, owners) === 'yes',
          );
          return change?.values?.[name];
        },
        tolerated(value, expected) {
          if (!expectations.has(expected)) return value;
          const text = value instanceof Literal ? value.text : String(value);
          return expected === 'string' ? text : text.toLowerCase() === 'true';
        },
        unwrap: (format, text, usage) =>
          unwrapping.find(({ at }) => isFormat(at, format))?.unwrap?.(text, usage) ?? text,
        unwraps: (format) => unwrapping.some(({ at }) => isFormat(at, format)),
        recognize: (text) =>
          unwrapping.flatMap((change) =>
            change.recognize?.(text) ? placesOf(change, 'embedded') : [],
          )[0]?.format,
        word: (value, types) =>
          objectChanges.reduce((word, change) => {
            const name = change.rename?.[word];
            return name !== undefined && matches(change, [types]) === 'yes' ? name : word;
          }, value),
        id(registry, id, { report, createTag }) {
          for (const { rename, merged, removed, define, narrowed, difference } of references.get(
            registry,
          ) ?? []) {
            const name = withoutDefaultNamespace(id);
            const entries = define && Object.hasOwn(define, name) ? define[name] : undefined;
            if (entries && !defined.has(`${registry}/${name}`)) {
              defined.add(`${registry}/${name}`);
              defineTag(context, registry.replace('tags/', ''), name, entries);
            }
            const message = removed?.[name];
            if (message) report.unsupported(message);
            const previous = narrowed?.[name];
            if (previous && !replacesTag(context, registry, name)) {
              const isSingle = previous.length === 1;
              const tag = registry.replace('tags/', '');
              const replacement = isSingle ? previous[0]! : createTag(tag, previous, `old_${name}`);
              return replacement.replace('#', '');
            }
            const replacement = rename?.[name] ?? merged?.[name];
            if (!replacement) continue;
            if (difference) report.warning(difference);
            return id === name ? replacement : `minecraft:${replacement}`;
          }
          return id;
        },
        unknownText(text, { report }, key) {
          if (unwrapping.length > 0 && /^\s*"(?:\\.|[^"\\])*"\s*$/.test(text)) {
            report.warning(
              `Text components are no longer stored as JSON, so ${text} is displayed with its quotes. Remove them if this is a text component.`,
            );
            return;
          }
          // Short names such as `boat` or `stick` are too common to mean the game.
          if (key !== 'id' && !/^(?:minecraft:)?[a-z_]+(?:[./][a-z_]+)+$|^minecraft:/.test(text))
            return;
          const name = withoutDefaultNamespace(text);
          for (const [registry, list] of references) {
            const successor = list
              .map(({ rename, merged }) => rename?.[name] ?? merged?.[name])
              .find(Boolean);
            if (!successor) continue;
            report.warning(
              `"${text}" may refer to the ${describeRegistry(registry)} that is now called "${successor}". Check how the datapack uses this text.`,
            );
            return;
          }
        },
        successors(registry, id) {
          const name = withoutDefaultNamespace(id);
          const change = references.get(registry)?.find(({ becomes }) => becomes?.[name]);
          return change?.becomes?.[name];
        },
      });
      for (const file of context.resources()) editor.editFile(file);
      for (const [registry, list] of references) moveOverrides(context, registry, list);
    },
  };
}

/** Matches text that mentions anything that changed. Undefined if this cannot be told. */
function namesIn(changes: readonly Change[]): RegExp | undefined {
  const names = changes.flatMap(
    ({ mentions, update, updateComponents, replace, split, rewrite, unwrap, ...change }) =>
      (update ?? updateComponents ?? replace ?? split ?? rewrite ?? unwrap) && !mentions
        ? [undefined]
        : [
            ...[
              change.rename,
              change.merged,
              change.removed,
              change.values,
              change.replaced,
              change.becomes,
              change.define,
              change.narrowed,
            ].flatMap((record) => Object.keys(record ?? {})),
            ...(mentions ?? []),
          ],
  );
  if (names.includes(undefined)) return undefined;
  const escaped = names.map((name) => name!.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  // Text with other content is quoted twice, as in `'"Hello"'`.
  const quotes = changes.some(({ unwrap }) => unwrap) ? `|'\\s*"|\\\\"` : '';
  return new RegExp(`(?<![A-Za-z0-9_])(?:${escaped.join('|')})(?![A-Za-z0-9_])${quotes}`);
}

/** Whether the datapack defines a tag without the entries of the game, so it lost nothing. */
function replacesTag(context: PatchContext, registry: string, name: string): boolean {
  return directoryNames(registry)
    .flatMap((directory) => context.resources(directory))
    .filter(({ id }) => id === `minecraft:${name}`)
    .some(({ path }) => {
      const tag = context.readJson(path);
      return isObject(tag) && tag.replace === true;
    });
}

/** Files that replace a renamed entry of the game must follow it. */
function moveOverrides(context: PatchContext, registry: string, changes: readonly Change[]): void {
  const ids = changes.flatMap(({ rename }) => Object.entries(rename ?? {}));
  if (ids.length === 0) return;
  const fullIds = ids.map((pair) => pair.map((id) => `minecraft:${id}`));
  for (const directory of directoryNames(registry)) {
    moveResources(directory, Object.fromEntries(fullIds)).apply(context);
  }
}

/** Finds what is known about a path or the closest part of it. */
function findPath(paths: Record<string, KnownPath>, path: string) {
  if (Object.hasOwn(paths, path)) return { entry: paths[path]!, isExact: true, rest: '' };
  const parent = Object.keys(paths)
    .filter(
      (candidate) => /^[.[{]/.test(path.slice(candidate.length)) && path.startsWith(candidate),
    )
    .sort((left, right) => right.length - left.length)[0];
  if (parent === undefined) return undefined;
  return { entry: paths[parent]!, isExact: false, rest: path.slice(parent.length) };
}

/** Whether a property is not described on its own, so converting an example tells its path. */
function needsExample(
  { update, updateComponents, mentions, rename, values, replaced }: Change,
  key: string,
): boolean {
  // The keys of components have a namespace.
  const isMentioned = (name: string) => name === key || name === withoutDefaultNamespace(key);
  if (mentions && !mentions.some(isMentioned)) return false;
  const isDescribed = [rename, values, replaced].some(
    (names) => names && Object.keys(names).some(isMentioned),
  );
  return (update ?? updateComponents) !== undefined && !isDescribed;
}

/** Whether paths into the value of a property depend on its conversion. */
function changesValue(change: Change, key: string): boolean {
  const value = change.values?.[withoutDefaultNamespace(key)];
  return needsExample(change, key) || (value?.isStructure ?? false);
}

function applyToObject(
  change: Change,
  value: DataObject,
  alternatives: Alternatives,
  usage: Usage,
): DataObject[] | undefined {
  const certainty = matches(change, alternatives);
  const isA = (type: string) => alternatives.every((types) => types.includes(type));
  if (certainty === 'yes') return modify(change, value, { ...usage, isA });
  if (certainty !== 'maybe') return undefined;
  const copy = cloneData(value);
  if (!isObject(copy)) return undefined;
  const trial: Usage = {
    ...usage,
    report: SILENT,
    createTag: () => '',
    createFunction: () => '',
    createPredicate: () => '',
    runFirst: () => true,
  };
  modify(change, copy, trial);
  if (stringifySnbt(copy) !== stringifySnbt(value)) {
    (usage.onDoubt ?? usage.report.unsupported)(describeDoubt(change));
  }
  return undefined;
}

function modify(change: Change, value: DataObject, usage: Usage): DataObject[] | undefined {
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
  if (change.updateComponents) {
    const components = ItemComponents.fromObject(value);
    change.updateComponents(components, { ...usage, report });
    components.writeTo(value);
  }
  const objects = change.split?.(value, { ...usage, report });
  if (isUnsupported && usage.onLoss && before !== stringifySnbt(value)) usage.onLoss();
  if (isUnsupported) return objects;
  for (const [name, { convert }] of Object.entries(change.values ?? {})) {
    const key = name in value ? name : `minecraft:${name}`;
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
  // The keys of components have a namespace.
  const component = key.includes(':') && change.rename?.[withoutDefaultNamespace(key)];
  const name = component ? withNamespace(component) : change.rename?.[key];
  const advice = change.replaced?.[key];
  if (name === undefined && advice === undefined) return key;
  const certainty = matches(change, owners);
  if (advice !== undefined && certainty === 'yes') usage.report.unsupported(advice);
  if (certainty === 'maybe') usage.report.unsupported(describeDoubt(change));
  if (certainty !== 'yes') return key;
  if (change.noteForPaths) usage.report.warning(change.noteForPaths);
  return name ?? key;
}

function isFormat(at: Change['at'], format: TextFormat): boolean {
  return [at].flat().some((place) => place.kind === 'embedded' && place.format === format);
}

function placesOf<Kind extends Place['kind']>({ at }: Change, kind: Kind) {
  return [at]
    .flat()
    .filter((place): place is Extract<Place, { kind: Kind }> => place.kind === kind);
}

const COMPONENTS = new Set(['DataComponentPatch', 'DataComponentExactPredicate']);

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
      (type) =>
        names.has(type) ||
        (names.has('item/*') && type.startsWith('item/')) ||
        (names.has('components') && COMPONENTS.has(type)),
    );
    if (isAffected) count += 1;
  }
  if (count === 0) return 'no';
  return count === alternatives.length ? 'yes' : 'maybe';
}

function describeDoubt(change: Change): string {
  const places = placesOf(change, 'type').map(({ description }) => description);
  // Names such as `ChestedHorse` are from the schema. Authors of datapacks do not know them.
  if (places.some((place) => place.startsWith('`'))) {
    return `The command does not tell what this data belongs to. Check if this change applies to it: ${change.title}.`;
  }
  return `This may be ${places.join(' or ')}, but the command does not tell. If it is, this change applies: ${change.title}.`;
}

/** `tags/item` becomes `item tag`, and `sound_event` becomes `sound event`. */
function describeRegistry(registry: string): string {
  const name = registry.replace(/^.*\//, '').replaceAll('_', ' ');
  return registry.startsWith('tags/') ? `${name} tag` : name;
}

const ignore = () => {};
const SILENT: Reporter = {
  info: ignore,
  repaired: ignore,
  warning: ignore,
  unsupported: ignore,
  error: ignore,
};
