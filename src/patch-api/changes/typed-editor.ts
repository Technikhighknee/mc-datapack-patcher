import { splitLine } from '../../formats/command.ts';
import {
  type DataObject,
  type DataValue,
  isObject,
  isTrue,
  Literal,
  renameKey,
  visitObjects,
} from '../../formats/data.ts';
import { mapFunctionCommands } from '../../formats/function-file.ts';
import type { ParsedArgument, ParsedCommand } from '../../formats/grammar/command-grammar.ts';
import { stringifySnbt } from '../../formats/snbt.ts';
import { currentDirectoryName, directoryNames } from '../../minecraft/registries.ts';
import type { DataPlace, DataSchema, TypedValue } from '../../minecraft/schema/data-schema.ts';
import { schemaOf } from '../../minecraft/schema/official-schema.ts';
import { compareVersions } from '../../minecraft/versions.ts';
import {
  type BracketEntry,
  parseEmbeddedData,
  parseStructuredArgument,
  renderStructuredArgument,
  tryParseSnbt,
} from '../command-argument.ts';
import {
  type CreateFunction,
  type CreatePredicate,
  createPredicate,
  functionsFor,
} from '../generated-files.ts';
import { type CreateTag, createTag } from '../generated-tags.ts';
import { isSameId, withNamespace, withoutDefaultNamespace } from '../identifiers.ts';
import type { PatchContext, Reporter, ResourceFile } from '../patch-context.ts';
import {
  type PathStep,
  parseDataPath,
  renderDataPath,
  renderKey,
  renderStart,
} from './data-path.ts';
import { Examples, type Located, readFilter } from './example.ts';
import { ExecutorFlow } from './executor-flow.ts';
import { type PlainPath, readCopy, StorageFlow, toPlainPath } from './storage-flow.ts';
import { type ValueKind, ValueKinds } from './value-kinds.ts';

/** How data is used at the current position. */
export interface Usage {
  report: Reporter;
  /** Whether the data is only compared with something, as in `@e[nbt={...}]`. */
  isPattern: boolean;
  /** The command that contains the data, e.g. `summon`. */
  command?: string;
  /** Whether the data is the content of a JSON file and not SNBT. */
  isFile?: boolean;
  /** Whether existing data keeps what this data does not mention, as in `data merge`. */
  isPartial?: boolean;
  /** Whether the data was written as `item{...}`, where `air` can have data, too. */
  isArgument?: boolean;
  /** Whether the data is an example with `$(example)`, which tells where a value moves. */
  isExample?: boolean;
  /** Creates a tag with several entries and returns a reference to it. */
  createTag: CreateTag;
  /** Creates a function with several commands and returns its identifier. */
  createFunction: CreateFunction;
  /** Creates a predicate and returns its identifier. */
  createPredicate: CreatePredicate;
  /**
   * Runs a command before the one that changes an entity or a block. `@s` stands for the entity or
   * the position of the block. Returns false if that is impossible. Undefined if the data does not belong to such a command.
   */
  runFirst?: ((command: string) => boolean) | undefined;
  /**
   * What a text component with `nbt` shows, by the game or by the commands that write the data.
   * Undefined if nobody knows.
   */
  kindOfShownData?(component: DataObject): ValueKind | undefined;
  /** Whether the datapack itself contains a file, e.g. because it replaces the one of the game. */
  hasFile(registry: string, id: string): boolean;
  /** Called when a part of the data was given up. */
  onLoss?(): void;
  /** Called when it is unknown whether a change applies. Otherwise, this is unsupported. */
  onDoubt?(message: string): void;
  /**
   * Checks a loot condition in addition to the remaining data, for what the data of an entity no
   * longer tells. Undefined where this is impossible, e.g. in data paths.
   */
  checkInstead?: ((condition: DataObject) => void) | undefined;
  /** Whether the changed object certainly has a type, e.g. `ArmorStand`. */
  isA?(type: string): boolean;
  /** The objects around the data with the names of their types, innermost last. */
  parents: readonly Parent[];
}

export interface Parent {
  value: DataObject;
  types: readonly string[];
}

/** An identifier that became several ones. */
export interface Successors {
  ids: readonly string[];
  /** A tag of the game with the same content. Otherwise, the datapack gets one if it needs it. */
  tag?: string;
  /** What is different if an entry of a list is replaced or disappears. */
  difference?: string;
}

/** How the value of a property changed. */
export interface ValueChange {
  /** Returns the new value, or undefined to remove the property. */
  convert(value: DataValue, usage: Usage): DataValue | undefined;
  /** Where the old value is inside of the new one, e.g. `floats[0]`. Commands then read it there. */
  path?: string;
  /** The type of the numbers in this list. Lists of a single type ignore all others. */
  numberType?: 'float' | 'int';
  /** What to do with commands that read the value, if they have to change and there is no `path`. */
  advice?: string;
  /**
   * Whether the old value is text, so that a macro can convert it: commands that copy it from
   * somewhere else insert it into what `convert` returns for a placeholder.
   */
  isText?: boolean;
  /** Whether paths into the value change as well, e.g. from `{X:1}` to `[I;1]`. */
  isStructure?: boolean;
}

/** What a patch knows about the new path of data. */
export interface KnownPath {
  path?: string;
  /** What to do if there is no new path. */
  advice?: string;
  /** Whether a list became an object without an order. */
  isMap?: boolean;
  /** The new paths of the entries, if a list with a fixed length became separate properties. */
  entries?: readonly string[];
  /** What the list contained where there is no property now, `{}` by default. */
  emptyEntry?: DataValue;
  /** Entries that the list no longer contains, and where they are now. */
  movedEntries?: readonly MovedEntry[];
  /**
   * The possible new paths if they depend on something that commands do not tell, such as the item.
   * Only one of them exists, so commands that read or remove the data try all of them. Gets the rest
   * of the path, e.g. `[0]`. Tests use `execute if function`, which exists since 1.20.3.
   */
  candidates?: (rest: string) => readonly string[];
  /**
   * Whether the old value is the last key of the new path, because entries such as
   * `{id:"a",lvl:1}` became properties such as `a:1`. Use it with `candidates`, one for each key.
   * Commands that write the key then rename the property with a macro, which exists since 1.20.2.
   */
  isKey?: boolean;
  /** The new paths of all parts, if an object was split. Commands remove or write all of them. */
  parts?: readonly string[];
  /** What is different although there is a new path. */
  difference?: string;
  /** Whether the data has no replacement. Tests never find it, and there is nothing to remove. */
  isGone?: boolean;
}

/** A known path for a certain use. */
export interface FoundPath extends Omit<KnownPath, 'candidates'> {
  candidates?: readonly string[];
}

/** An entry of a list that became a property of its own, such as the armor in `Inventory`. */
export interface MovedEntry {
  path: string;
  /** The properties that told which entry it was, e.g. `{Slot:103b}`. They are gone now. */
  identity: DataObject;
  /** Whether a filter such as `{id:"stick"}` can mean this entry. */
  canMatch(filter: DataObject): boolean;
}

/** The types of every possibility. Usually there is only one. */
export type Alternatives = readonly (readonly string[])[];

/** What happens at the typed parts of a datapack. */
export interface Edits {
  /** Quickly tells whether a command or JSON file can be affected at all. */
  mayAffect(text: string, isFile: boolean): boolean;
  /**
   * Modifies an object that the game defines. Its content was visited before. Returns objects that
   * replace it, if it became several ones.
   */
  object(value: DataObject, alternatives: Alternatives, usage: Usage): DataObject[] | undefined;
  /**
   * Returns what replaces a value, which can also be a list, a number or text. Its content and its
   * properties were changed before. Undefined removes it from the object around it.
   */
  value(value: DataValue, alternatives: Alternatives, usage: Usage): DataValue | undefined;
  /** Whether only the conversion of an object tells where a property is now. */
  isDerived(key: string, owners: Alternatives, isLast: boolean): boolean;
  /** Reports changes of a property that may apply, if the command does not tell. */
  reportDoubts(key: string, owners: Alternatives, usage: Usage): void;
  /** Returns the new path of a property that the conversion of an object cannot tell. */
  knownPath(path: string, owners: Alternatives): FoundPath | undefined;
  /** Returns the entries that a list possibly lost, by the name of its property. */
  movedEntries(key: string, owners: Alternatives): readonly MovedEntry[];
  /** Returns what to tell about a property in a storage whose content nobody knows. */
  unknownKey(key: string): string | undefined;
  /** Changes the syntax of a command argument whose content was visited before. */
  argument(parser: string, text: string, usage: Usage): string;
  /** Returns the new name of a property that a data path refers to. */
  pathKey(key: string, owners: Alternatives, usage: Usage): string;
  /** Returns how the value at the end of a data path changed. */
  pathValue(key: string, owners: Alternatives): ValueChange | undefined;
  /** Returns the new form of a value that only older versions accept, see `expected`. */
  tolerated(value: DataValue, expected: 'boolean' | 'string'): DataValue;
  /** Returns the content of text, such as JSON inside of a string, if the game no longer wraps it. */
  unwrap(format: TextFormat, text: string, usage: Usage): DataValue;
  /** Whether the game no longer wraps such content in text. */
  unwraps(format: TextFormat): boolean;
  /** Returns the format that text of the author seems to have, if the game no longer wraps it. */
  recognize(text: string): TextFormat | undefined;
  /** Returns the new form of a fixed value such as `killer`, by the names of its types. */
  word(value: string, types: readonly string[]): string;
  /** Returns the new identifier of a reference. Tags belong to registries such as `tags/item`. */
  id(registry: string, id: string, usage: Usage): string;
  /** Warns about text of the author that looks like an identifier that changed. */
  unknownText(text: string, usage: Usage, key: string): void;
  /** Returns what an identifier was split into. */
  successors(registry: string, id: string): Successors | undefined;
}

/** What a string can contain, e.g. a command or a text component. */
export type TextFormat = NonNullable<TypedValue['holds']>['format'];

/** Arguments that are plain identifiers in the command tree of some versions. */
const REGISTRY_OF_ARGUMENT: Record<string, string> = {
  advancement: 'advancement',
  attribute: 'attribute',
  biome: 'worldgen/biome',
  clock: 'world_clock',
  damageType: 'damage_type',
  effect: 'mob_effect',
  enchantment: 'enchantment',
  entity: 'entity_type',
  feature: 'worldgen/configured_feature',
  filter: 'worldgen/biome',
  function: 'function',
  loot_table: 'loot_table',
  modifier: 'item_modifier',
  poi: 'point_of_interest_type',
  pool: 'worldgen/template_pool',
  predicate: 'predicate',
  recipe: 'recipe',
  sound: 'sound_event',
  structure: 'worldgen/structure',
  timeline: 'timeline',
};

const REGISTRY_OF_PARSER: Record<string, string> = {
  'minecraft:dimension': 'dimension',
  'minecraft:entity_summon': 'entity_type',
  'minecraft:function': 'function',
  'minecraft:item_enchantment': 'enchantment',
  'minecraft:mob_effect': 'mob_effect',
};

/** Arguments that are either an identifier or the content of such a file. */
const RESOURCE_OF_PARSER: Record<string, string> = {
  'minecraft:dialog': 'dialog',
  'minecraft:feature': 'worldgen/feature',
  'minecraft:loot_modifier': 'item_modifier',
  'minecraft:loot_predicate': 'predicate',
  'minecraft:loot_table': 'loot_table',
};

/** What the criteria of statistics count, e.g. `mined:stone`. */
const REGISTRY_OF_STATISTIC: Record<string, string> = {
  broken: 'item',
  crafted: 'item',
  custom: 'custom_stat',
  dropped: 'item',
  killed: 'entity_type',
  killed_by: 'entity_type',
  mined: 'block',
  picked_up: 'item',
  used: 'item',
};

/** What the keys of translations name, e.g. `block.minecraft.stone`. */
const REGISTRY_OF_TRANSLATION: Record<string, string> = {
  biome: 'worldgen/biome',
  block: 'block',
  effect: 'mob_effect',
  enchantment: 'enchantment',
  entity: 'entity_type',
  item: 'item',
};

const TELLS_STORAGE = /^[^#]*(?:\bdata (?:modify\b.*\b(?:from|value)|merge storage)|\binterpret)\b/;
const ignore = () => undefined;
const OBSERVATION: Usage = {
  report: { info: ignore, repaired: ignore, warning: ignore, unsupported: ignore, error: ignore },
  isPattern: false,
  createTag: () => '',
  createFunction: () => '',
  createPredicate: () => '',
  kindOfShownData: ignore,
  hasFile: () => false,
  parents: [],
};
const NO_EDITS: Edits = {
  mayAffect: () => true,
  object: ignore,
  value: (value) => value,
  pathKey: (key) => key,
  pathValue: () => undefined,
  tolerated: (value) => value,
  isDerived: () => false,
  reportDoubts: ignore,
  knownPath: ignore,
  movedEntries: () => [],
  unknownKey: ignore,
  argument: (_parser, text) => text,
  unwrap: (_format, text) => text,
  unwraps: () => false,
  recognize: ignore,
  word: (value) => value,
  id: (_registry, id) => id,
  successors: ignore,
  unknownText: ignore,
};

const TEXT = '::java::util::text::Text';
const PARTICLE = '::java::util::particle::Particle';
const COMPONENTS = '::java::world::component::DataComponentPatch';
const ITEM_STACK = '::java::world::item::ItemStack';

/** Where text is stored for a macro that converts it. */
const COPIED_TEXT = 'datapack_patcher:copied';

/** Something that became several ones. They replace it in its list. */
class Several {
  readonly objects: DataValue[];

  constructor(objects: readonly DataValue[]) {
    this.objects = [...objects];
  }
}

/**
 * Replaces references wherever they occur, e.g. `('tags/block', 'example:stones')`. Only reads files
 * and commands that match the pattern.
 */
export function replaceReferences(
  context: PatchContext,
  only: { files: (registry: string) => boolean; text: RegExp; except?: ReadonlySet<string> },
  replace: (registry: string, id: string, usage: Usage, file: ResourceFile) => string,
): void {
  const files = context
    .resources()
    .filter(
      ({ path, registry }) =>
        /\.(?:json|mcfunction)$/.test(path) &&
        only.files(registry) &&
        !only.except?.has(path) &&
        only.text.test(context.readText(path)),
    );
  if (files.length === 0) return;
  const mayAffect = (text: string) => only.text.test(text);
  let current: ResourceFile;
  const editor = new TypedEditor(context, {
    ...NO_EDITS,
    mayAffect,
    id: (registry, id, usage) => replace(registry, id, usage, current),
  });
  for (const file of files) {
    current = file;
    editor.editFile(file);
  }
}

/** Visits everything in a datapack whose meaning is known, wherever it is written. */
export class TypedEditor {
  private readonly context: PatchContext;
  readonly schema: DataSchema;
  private edits: Edits;
  /** What the command storages of the datapack contain. */
  readonly storages: StorageFlow;
  /** Who executes the functions of the datapack, and which entities have a tag. */
  private readonly executors: ExecutorFlow;
  /** Whether data of the author is text. */
  private readonly valueKinds: ValueKinds;
  /** What conditions have to test in addition to the data that they contain. */
  private readonly checks = new WeakMap<DataObject, DataObject[]>();
  private readonly examples: Examples;
  /** The identifiers of the files in the datapack, by registry. */
  private readonly files: Record<string, Set<string>> = {};
  private readonly createTag: CreateTag;
  private readonly createPredicate: CreatePredicate;

  constructor(context: PatchContext, edits: Edits) {
    this.context = context;
    this.createTag = (...tag) => createTag(context, ...tag);
    this.createPredicate = (...predicate) => createPredicate(context, ...predicate);
    this.schema = schemaOf(context.versions.from);
    this.storages = new StorageFlow(this.schema);
    this.executors = new ExecutorFlow(context);
    this.valueKinds = new ValueKinds(context, ({ kind, target, path }) => {
      const place =
        kind === 'entity'
          ? this.entityPlace(target)
          : this.schema.placeOf('minecraft:block_entity');
      const places = path.reduce<readonly DataPlace[]>(
        (current, step) => this.schema.follow(current, step).places,
        [place],
      );
      return this.schema.valueKinds(places);
    });
    this.examples = new Examples(this.schema, (value, place, usage) =>
      this.editData(value, place, usage),
    );
    // The first pass only looks where data is copied to, because storages can be read anywhere.
    this.edits = NO_EDITS;
    for (const file of context.resources()) this.observeCopies(file);
    this.storages.settle();
    this.edits = edits;
  }

  private readonly kindOfShownData = (component: DataObject): ValueKind | undefined => {
    const path = typeof component.nbt === 'string' ? toPlainPath(component.nbt) : undefined;
    const kind = (['storage', 'entity', 'block'] as const).find(
      (name) => typeof component[name] === 'string',
    );
    if (!path || !kind) return undefined;
    return this.valueKinds.kindOf({ kind, target: String(component[kind]), path });
  };

  private readonly hasFile = (registry: string, id: string): boolean => {
    this.files[registry] ??= new Set(
      directoryNames(registry).flatMap((directory) =>
        this.context.resources(directory).map((file) => file.id),
      ),
    );
    return this.files[registry].has(withNamespace(id));
  };

  private observeCopies({ id, path }: ResourceFile): void {
    if (!path.endsWith('.mcfunction')) return;
    const text = this.context.readText(path);
    if (!text.includes('storage')) return;
    const self = this.executorOf(id);
    for (const line of text.split('\n')) {
      if (TELLS_STORAGE.test(line)) this.editCommandLine(line, OBSERVATION, self);
    }
  }

  editFile(file: ResourceFile): void {
    if (file.path.endsWith('.mcfunction')) this.editFunction(file);
    else if (file.path.endsWith('.json')) this.editJson(file);
  }

  /** The entity that executes a function, if the datapack tells it. */
  private executorOf(functionId: string): DataPlace | undefined {
    return this.entityOf(this.executors.typesInFunction(functionId));
  }

  private entityOf(types: readonly string[] | undefined): DataPlace | undefined {
    return this.schema.anyOf(
      (types ?? []).map((type) => this.schema.placeOf('minecraft:entity', type)),
    );
  }

  private editFunction(file: ResourceFile): void {
    const { path } = file;
    const source = this.context.readText(path);
    const [format] = [this.context.sourceFormat].flat();
    const createFunction = functionsFor(this.context, file);
    const self = this.executorOf(file.id);
    const updated = mapFunctionCommands(
      source,
      ({ text, line }) =>
        this.editCommandLine(
          text,
          {
            report: this.context.reportAt(path, line),
            isPattern: false,
            createTag: this.createTag,
            createFunction,
            createPredicate: this.createPredicate,
            kindOfShownData: this.kindOfShownData,
            hasFile: this.hasFile,
            parents: [],
          },
          self,
        ),
      // Minecraft 1.20.2 introduced `\` at the end of a line.
      { joinsLines: format! >= 18 },
    );
    if (updated !== source) this.context.writeText(path, updated);
  }

  private editJson(file: ResourceFile): void {
    const { path, registry } = file;
    const mayAffect = this.edits.mayAffect(this.context.readText(path), true);
    const isRead =
      registry.startsWith('tags/') ||
      this.schema.hasEntry('minecraft:resource', currentDirectoryName(registry));
    if (!mayAffect && !isRead) return;
    // Reading the file reports invalid JSON, even if no change concerns it.
    const json = this.context.readJson(path);
    if (json === undefined || !mayAffect) return;
    const usage: Usage = {
      report: this.context.reportAt(path),
      isPattern: false,
      isFile: true,
      createTag: this.createTag,
      createFunction: functionsFor(this.context, file),
      createPredicate: this.createPredicate,
      kindOfShownData: this.kindOfShownData,
      hasFile: this.hasFile,
      parents: [],
    };
    const directory = currentDirectoryName(registry);
    if (directory.startsWith('tags/')) {
      this.context.writeJson(path, this.editTag(json, directory.slice('tags/'.length), usage));
    } else if (this.schema.hasEntry('minecraft:resource', directory)) {
      const place = this.schema.placeOfFile(directory);
      this.context.writeJson(path, this.editData(json, place, usage));
    }
  }

  private editTag(json: DataValue, registry: string, usage: Usage): DataValue {
    if (!isObject(json)) return json;
    for (const key of ['values', 'remove']) {
      const entries = json[key];
      if (!Array.isArray(entries)) continue;
      const before = JSON.stringify(entries);
      const updated = entries.flatMap((entry): DataValue[] => {
        const id = isObject(entry) ? entry.id : entry;
        if (typeof id !== 'string') return [entry];
        const successors = this.edits.successors(registry, id);
        if (successors?.difference) usage.report.warning(successors.difference);
        const ids = successors?.ids ?? [this.editId(registry, id, usage)];
        return ids.map((name) => (isObject(entry) ? { ...entry, id: name } : name));
      });
      // Several entries can have the same replacement.
      json[key] = before === JSON.stringify(updated) ? updated : withoutRepetitions(updated);
    }
    return json;
  }

  // ---- Data ----

  editData(value: DataValue, place: DataPlace, usage: Usage): DataValue {
    const updated = this.editTyped(this.schema.describe(value, place), usage);
    return updated instanceof Several ? updated.objects : (updated ?? value);
  }

  private editTyped(typed: TypedValue, usage: Usage): DataValue | Several | undefined {
    const checks = this.collectChecks(typed.value, usage);
    const updated = this.editContent(typed, usage);
    if (typed.isOpaque || updated instanceof Several) return updated;
    const result = this.edits.value(updated, typed.alternatives ?? [typed.types], usage);
    return checks?.length && isObject(result) ? this.withChecks(result, checks) : result;
  }

  /** Conditions in files can get further conditions, like selectors: see `checkInstead`. */
  private collectChecks(value: DataValue, { isFile }: Usage): DataObject[] | undefined {
    const isCondition =
      isFile &&
      isObject(value) &&
      isSameId(value.condition, 'entity_properties') &&
      typeof value.entity === 'string' &&
      isObject(value.predicate) &&
      typeof value.predicate.nbt === 'string';
    if (!isCondition) return undefined;
    const checks: DataObject[] = [];
    this.checks.set(value, checks);
    return checks;
  }

  private withChecks(condition: DataObject, checks: readonly DataObject[]): DataObject {
    const { entity, predicate } = condition;
    if (isObject(predicate) && predicate.nbt === '{}') delete predicate.nbt;
    const others: DataObject[] = [];
    for (const check of checks) {
      const test = visitObjects(check, (object) => {
        if (object.entity === 'this') object.entity = entity!;
      }) as DataObject;
      const isSimple = isSameId(test.condition, 'entity_properties') && isObject(test.predicate);
      const merged =
        isSimple && isObject(condition.predicate)
          ? mergeTests(condition.predicate, test.predicate as DataObject)
          : undefined;
      if (merged) condition.predicate = merged;
      else others.push(test);
    }
    const isEmpty = isObject(condition.predicate) && Object.keys(condition.predicate).length === 0;
    const all = [...(isEmpty && others.length > 0 ? [] : [condition]), ...others];
    if (all.length === 1) return all[0]!;
    if (compareVersions(this.context.versions.to, '1.20') >= 0) {
      return { condition: 'minecraft:all_of', terms: all };
    }
    // Older versions only know "or", so nothing may be false.
    const not = (term: DataObject) => ({ condition: 'minecraft:inverted', term });
    return not({ condition: 'minecraft:alternative', terms: all.map(not) });
  }

  private editContent(typed: TypedValue, usage: Usage): DataValue | Several {
    const { value, children, registry, holds } = typed;
    if (typed.isOpaque) return this.editUnknown(value, usage);
    const inner: Usage = isObject(value)
      ? { ...usage, parents: [...usage.parents, { value, types: commonTypes(typed) }] }
      : { ...usage, isPartial: false };
    let isSplit = false;
    const splitIds: [key: string | number, child: TypedValue, successors: Successors][] = [];
    for (const [key, child] of children) {
      const successors = this.successorsOf(child);
      if (successors) {
        if (Array.isArray(value)) {
          isSplit = true;
          if (successors.difference) usage.report.warning(successors.difference);
          (value as (DataValue | Several)[])[Number(key)] = new Several(successors.ids);
        } else splitIds.push([key, child, successors]);
        continue;
      }
      if (child.isIgnored && usage.isFile) {
        // The game does not read this, so the author does not need to check it.
        this.editUnknown(child.value, { ...inner, report: OBSERVATION.report }, String(key));
        continue;
      }
      const updated =
        child.isOpaque && typeof child.value === 'string'
          ? this.editUnknown(child.value, inner, String(key))
          : this.editTyped(child, inner);
      if (updated === child.value) continue;
      if (updated === undefined && isObject(value)) {
        delete value[key];
        continue;
      }
      isSplit ||= updated instanceof Several;
      (value as Record<string | number, DataValue | Several>)[key] =
        updated instanceof Several && !Array.isArray(value) ? updated.objects : updated!;
    }
    if (isSplit && Array.isArray(value)) {
      return (value as (DataValue | Several)[]).flatMap((item) =>
        item instanceof Several ? item.objects : [item],
      );
    }
    if (typed.expected && usage.isFile) return this.edits.tolerated(value, typed.expected);
    if (typeof value === 'string') {
      // Only a value on its own gets here, as in `data modify ... set value "boat"`.
      const successors = this.successorsOf(typed);
      if (successors && typed.tags === 'allowed') {
        return this.tagOf(registry!, value, successors, usage);
      }
      if (successors) reportSplit(value, successors, usage);
      if (registry) return this.editId(registry, value, usage, typed.tags === 'implicit');
      if (!holds) return this.edits.word(value, typed.types);
      return this.edits.unwrap(holds.format, this.editText(value, holds, usage), usage);
    }
    if (isObject(value)) {
      for (const [key, keyRegistry] of typed.keyRegistries ?? []) {
        const updated = this.editId(keyRegistry, key, usage);
        if (updated !== key) renameKey(value, key, updated);
      }
      const alternatives = typed.alternatives ?? [typed.types];
      if (alternatives.some((types) => types.includes('TextObject'))) {
        this.editTranslation(value, usage);
      }
      const objects = this.edits.object(value, alternatives, usage);
      if (objects) return objects.length === 1 ? objects[0]! : new Several(objects);
      for (const [key, child, successors] of splitIds) {
        // Other data of the object may already have told which one it is.
        if (value[key] !== child.value) continue;
        if (child.tags === 'allowed') {
          value[key] = this.tagOf(child.registry!, String(child.value), successors, usage);
        } else reportSplit(String(child.value), successors, usage);
      }
    }
    return value;
  }

  /** The translations of names have keys such as `block.minecraft.chain`. */
  private editTranslation(text: DataObject, usage: Usage): void {
    if (typeof text.translate !== 'string') return;
    const [, type, id] = /^([a-z]+)\.minecraft\.([a-z0-9_]+)$/.exec(text.translate) ?? [];
    const registry = type && REGISTRY_OF_TRANSLATION[type];
    if (!registry || !id) return;
    const updated = this.editId(registry, id, { ...usage, report: OBSERVATION.report });
    text.translate = `${type}.minecraft.${withoutDefaultNamespace(updated)}`;
  }

  private successorsOf({ value, registry, tags }: TypedValue): Successors | undefined {
    if (typeof value !== 'string' || !registry || tags === 'implicit') return undefined;
    return this.edits.successors(currentDirectoryName(registry), value);
  }

  /** A tag that stands for everything that an identifier was split into. */
  private tagOf(registry: string, id: string, { ids, tag }: Successors, usage: Usage): string {
    const name = withoutDefaultNamespace(id).replace(/[:/]/g, '_');
    return tag ? `#${tag}` : usage.createTag(currentDirectoryName(registry), ids, name);
  }

  /**
   * Data of the author stays as it is, except for items and commands: text that is called a command
   * and follows the grammar of the game will be executed sooner or later.
   */
  private editUnknown(value: DataValue, usage: Usage, key = ''): DataValue {
    if (typeof value === 'string') {
      if (/command/i.test(key)) return this.editCommandLine(value, { ...usage, isFile: false });
      const format = this.edits.recognize(value);
      if (format) {
        const content = this.edits.unwrap(format, this.editText(value, { format }, usage), usage);
        if (content === value) return value;
        usage.report.warning(
          'Text that looks like a text component was converted from JSON to data, because the game no longer reads JSON in strings. Check the commands that use it.',
        );
        return content;
      }
      this.edits.unknownText(value, usage, key);
      return value;
    }
    if (Array.isArray(value)) return value.map((item) => this.editUnknown(item, usage, key));
    if (isObject(value)) {
      if (isItemStack(value, this.hasComponents))
        return this.editData(value, this.itemStack, usage);
      for (const [name, child] of Object.entries(value)) {
        if (child !== undefined) value[name] = this.editUnknown(child, usage, name);
      }
    }
    return value;
  }

  /** Whether the value at a place was text with other content, and now is this content. */
  isUnwrapped(place: DataPlace): boolean {
    const { holds } = this.schema.describe('', place);
    return holds !== undefined && this.edits.unwraps(holds.format);
  }

  /** Whether items consist of components instead of a `tag`, which they do since 1.20.5. */
  get hasComponents(): boolean {
    return this.schema.hasEntry('minecraft:data_component', 'custom_data');
  }

  get itemStack(): DataPlace {
    return this.schema.placeOfType(ITEM_STACK);
  }

  editId(registry: string, text: string, usage: Usage, isTag = false): string {
    const name = currentDirectoryName(registry);
    const [, prefix, id] = /^([#!]*)([\s\S]*)$/.exec(text)!;
    const isReference = isTag || prefix!.includes('#');
    return prefix + this.edits.id(isReference ? `tags/${name}` : name, id!, usage);
  }

  private editText(
    text: string,
    { format, place }: NonNullable<TypedValue['holds']>,
    outer: Usage,
  ): string {
    const usage = { ...outer, isFile: false };
    switch (format) {
      case 'command':
        return this.editCommandLine(text, usage);
      case 'snbt':
        return place ? this.editEmbedded(text, place, this.usageInNbt(usage)) : text;
      case 'data-path':
        this.observeInterpretedText(text, place, usage);
        return place
          ? this.editReadPath(text, [place], usage, storageOf(place))
          : this.editSourcePath(text, usage);
      case 'text-component':
        return this.editEmbedded(text, this.schema.placeOfType(TEXT), usage);
      case 'selector':
        return this.editSelector(text, usage);
      case 'block-predicate':
        return this.editBlockPredicate(text, usage);
    }
  }

  private usageInNbt(usage: Usage): Usage {
    const condition = usage.parents.at(-2)?.value;
    const checks = condition && this.checks.get(condition);
    if (!checks) return { ...usage, isPattern: isInPredicate(usage) };
    const checkInstead = (check: DataObject) => checks.push(check);
    return { ...usage, isPattern: true, parents: [], checkInstead };
  }

  /** Loot functions such as `copy_custom_data` say next to their paths where they read data. */
  private editSourcePath(path: string, usage: Usage): string {
    const source = usage.parents.at(-2)?.value.source;
    const isContext = isObject(source) && isSameId(source.type, 'context');
    const target = isContext ? source.target : source;
    if (isObject(target)) {
      const { source: storage } = target;
      return typeof storage === 'string' ? this.editReadPath(path, [], usage, storage) : path;
    }
    if (typeof target !== 'string') return path;
    const table = target === 'block_entity' ? 'block_entity' : 'entity';
    return this.editReadPath(path, [this.schema.placeOf(`minecraft:${table}`)], usage);
  }

  /** A storage contains text components if the game is asked to interpret it. */
  private observeInterpretedText(path: string, place: DataPlace | undefined, usage: Usage): void {
    const { interpret } = usage.parents.at(-1)?.value ?? {};
    const storage = place && storageOf(place);
    const plainPath = toPlainPath(path);
    if (storage === undefined || !plainPath || interpret === undefined || !isTrue(interpret))
      return;
    const { places } = this.schema.follow([this.schema.placeOf('minecraft:entity')], 'CustomName');
    this.storages.addCopy({ storage, path: plainPath }, { places, path: [] });
  }

  /** Edits JSON or SNBT that is written as text. Unchanged text keeps its formatting. */
  editEmbedded(text: string, place: DataPlace | undefined, usage: Usage): string {
    return this.editEntity(undefined, text, place, usage).text;
  }

  /**
   * Edits the data of an entity together with its type, which commands write separately. Changes
   * see both as one object, so the data can tell a new type.
   */
  editEntity(
    id: string | undefined,
    text: string,
    place: DataPlace | undefined,
    usage: Usage,
  ): { id: string | undefined; text: string; isEmpty: boolean } {
    const data = place && parseEmbeddedData(text);
    if (!data) return { id, text, isEmpty: false };
    const before = data.stringify(data.value);
    const isJoined = id !== undefined && isObject(data.value) && !('id' in data.value);
    const value = isJoined ? { id, ...(data.value as DataObject) } : data.value;
    let isIncomplete = false;
    const onLoss = () => {
      isIncomplete = true;
    };
    const edited = this.editData(value, place, { ...usage, onLoss });
    let newId = id;
    if (isJoined && isObject(edited)) {
      newId = String(edited.id);
      delete edited.id;
    }
    const after = data.stringify(edited);
    // A check without the part that cannot be converted would accept too much. Item predicates
    // ignore outdated data as a whole, so the remaining part is better than nothing.
    const keepsRest = usage.parents.at(-1)?.types.includes('ItemPredicate');
    if (usage.isPattern && !keepsRest && isIncomplete) return { id, text, isEmpty: false };
    const isEmpty = isObject(edited) && Object.keys(edited).length === 0;
    return { id: newId, text: before === after ? text : after, isEmpty };
  }

  /** Edits data whose place is not known. Only items and commands in it have a meaning. */
  editAuthorData(text: string, usage: Usage): string {
    const value = /^\s*[{["']/.test(text) ? tryParseSnbt(text) : undefined;
    if (value === undefined) return text;
    const before = stringifySnbt(value);
    const after = stringifySnbt(this.editUnknown(value, usage));
    return before === after ? text : after;
  }

  /** Edits a path whose value is only read. */
  private editReadPath(
    path: string,
    places: readonly DataPlace[],
    usage: Usage,
    storage?: string,
  ): string {
    const result = this.editPath(path, places, usage, { storage });
    if (result.valueChange?.advice !== undefined) {
      usage.report.unsupported(result.valueChange.advice);
    }
    return result.path;
  }

  /** Returns the new path and the places it leads to. */
  editPath(
    path: string,
    start: readonly DataPlace[],
    usage: Usage,
    { storage, isMacroSource, isTest, readsNothing, canSplit, writesValue }: PathUse = {},
  ): EditedPath {
    const steps = parseDataPath(path);
    if (!steps) return { path, places: [] };
    const plainPath: (string | 0)[] = [];
    const placesAfter = (next: readonly DataPlace[]) =>
      storage === undefined ? next : this.storages.placesAt(storage, plainPath);
    let places = storage === undefined ? start : this.storages.placesAt(storage, []);
    let valueChange: ValueChange | undefined;
    const pattern = { ...usage, isPattern: true };
    const updated: PathStep[] = [];
    let { parents } = usage;
    for (const [position, step] of steps.entries()) {
      const isLast = position === steps.length - 1;
      valueChange = undefined;
      if (step.kind === 'key') {
        const next = this.schema.follow(places, step.key);
        const isDerived =
          this.edits.isDerived(step.key, next.owners, isLast) &&
          (this.edits.knownPath(renderPlain(steps.slice(position)), next.owners) !== undefined ||
            !this.examples.isUnchanged(steps.slice(position), this.schema.anyOf(places)!, {
              ...usage,
              parents,
            }));
        if (isDerived) {
          const start = this.schema.anyOf(places)!;
          const use = { isTest, readsNothing, canSplit, writesValue };
          const attempt = collectReports({ ...usage, parents });
          const derived = this.derivePath(
            steps.slice(position),
            next.owners,
            start,
            attempt.usage,
            use,
          );
          if (!derived && !isLast && storage === undefined) {
            const inside = this.editInside(
              steps.slice(position),
              places,
              next,
              usage,
              parents,
              use,
            );
            if (inside) {
              const [before, rest] = renderStart(path, steps.slice(0, position), updated);
              return prefixPaths(inside, before + rest.slice(0, rest.indexOf(step.text)));
            }
          }
          attempt.report();
          const end = this.placesAfter(places, steps.slice(position), { storage, plainPath });
          if (!derived) return { path, places: end, isUnsupported: true };
          const [before, rest] = renderStart(path, steps.slice(0, position), updated);
          const separator = rest.slice(0, rest.indexOf(step.text));
          const { convertValue } = derived;
          const prefix = before + separator;
          if (derived.entries) {
            const entries = derived.entries.map((entry) => prefix + entry);
            return { path, places: end, entries, emptyEntry: derived.emptyEntry };
          }
          if (derived.several) {
            const paths = derived.several.paths.map((entry) => prefix + entry);
            return { path, places: end, several: { ...derived.several, paths } };
          }
          return {
            path: prefix + derived.path,
            places: end,
            ...(convertValue && {
              convertValue: (value, isListItem) =>
                movePath(convertValue(value, isListItem), prefix),
            }),
          };
        }
        plainPath.push(step.key);
        places = placesAfter(next.places);
        // A filter such as `Items[{id:"a"}]` tells more about the objects on the way.
        const previous = steps[position - 1];
        const value = (previous && readFilter(previous)) ?? {};
        parents = [...parents, { value, types: next.owners.flat() }];
        if (next.owners.length === 0 && isItemPath(steps, position, storage !== undefined)) {
          // Steps such as `.tag.Enchantments` tell what an unknown object is.
          places = [this.itemStack];
          plainPath.pop();
          const rest = this.editPath(renderSteps(steps.slice(position)), places, usage, {
            isTest,
            readsNothing,
            canSplit,
            writesValue,
          });
          const [start, old] = renderStart(path, steps.slice(0, position), updated);
          const separator = old.slice(0, old.indexOf(step.text));
          return prefixPaths(rest, start + separator);
        }
        if (next.owners.length === 0) {
          const message = storage !== undefined && this.edits.unknownKey(step.key);
          if (message) usage.report.warning(message);
          updated.push(step);
          continue;
        }
        this.edits.reportDoubts(step.key, next.owners, usage);
        valueChange = this.edits.pathValue(step.key, next.owners);
        const isName = !next.keyRegistry || next.keyRegistry === 'data_component_type';
        const id = next.keyRegistry ? this.editId(next.keyRegistry, step.key, usage) : step.key;
        const key = isName ? this.edits.pathKey(id, next.owners, usage) : id;
        updated.push(key === step.key ? step : { ...step, key, text: renderKey(key, step.text) });
        continue;
      }
      if (step.kind === 'index') {
        plainPath.push(0);
        places = placesAfter(this.schema.follow(places, 0).places);
      }
      const place = this.schema.anyOf(places);
      updated.push(
        step.filter === undefined
          ? step
          : { ...step, filter: this.editFilter(step.filter, place, pattern) },
      );
    }
    if (isMacroSource) {
      const source = this.macroSource(places, usage);
      if (source) return { path: `${renderDataPath(path, steps, updated)}.${source}`, places };
    }
    return {
      path: renderDataPath(path, steps, updated),
      places,
      parents,
      ...(valueChange && { valueChange }),
    };
  }

  /** Edits what follows a key, if the key itself stays the same. */
  private editInside(
    [step, ...inside]: readonly PathStep[],
    places: readonly DataPlace[],
    next: { places: readonly DataPlace[]; owners: Alternatives },
    usage: Usage,
    parents: readonly Parent[],
    use: PathUse,
  ): EditedPath | undefined {
    const [entry] = inside;
    const isEntry = entry?.kind === 'index' && /^-?\d+$/.test(entry.text);
    const rest = isEntry ? inside.slice(1) : inside;
    if (step?.kind !== 'key' || rest[0]?.kind !== 'key') return undefined;
    const located = this.examples.locate([step], this.schema.anyOf(places)!, { ...usage, parents });
    if ('problem' in located || located.value.text !== step.text) return undefined;
    const attempt = collectReports(usage);
    const inner = { value: {}, types: next.owners.flat() };
    const start = isEntry ? this.schema.follow(next.places, 0).places : next.places;
    const edited = this.editPath(
      renderSteps(rest),
      start,
      { ...attempt.usage, parents: [...parents, inner] },
      use,
    );
    // Without a change inside, it is the value of the key that has another structure.
    const isChanged = edited.path !== renderSteps(rest) || edited.entries || edited.several;
    if (!isChanged || edited.isUnsupported || attempt.hasProblem()) return undefined;
    attempt.report();
    return prefixPaths(edited, `${step.text}${isEntry ? `[${entry.text}]` : ''}.`);
  }

  private editFilter(text: string, place: DataPlace | undefined, usage: Usage): string {
    return place ? this.editEmbedded(text, place, usage) : this.editAuthorData(text, usage);
  }

  /** A macro reads values by names that the author chose, so it needs the data of the author. */
  private macroSource(places: readonly DataPlace[], usage: Usage): string | undefined {
    const start = this.schema.anyOf(places);
    const key = 'example_property';
    if (!start || !this.edits.isDerived(key, this.schema.follow(places, key).owners, true)) {
      return undefined;
    }
    const derived = this.examples.locate([{ kind: 'key', key, text: key }], start, usage);
    return 'problem' in derived || !derived.value.text.endsWith(`.${key}`)
      ? undefined
      : derived.value.text.slice(0, -key.length - 1);
  }

  private placesAfter(
    places: readonly DataPlace[],
    steps: readonly PathStep[],
    { storage, plainPath }: { storage: string | undefined; plainPath: PlainPath },
  ): readonly DataPlace[] {
    const keys = steps.flatMap(
      (step): PlainPath => (step.kind === 'key' ? [step.key] : step.kind === 'index' ? [0] : []),
    );
    if (storage !== undefined) return this.storages.placesAt(storage, [...plainPath, ...keys]);
    return keys.reduce<readonly DataPlace[]>(
      (current, key) => this.schema.follow(current, key).places,
      places,
    );
  }

  /** Finds the new form of a path by converting an example. Reports paths without a new form. */
  private derivePath(
    steps: readonly PathStep[],
    owners: Alternatives,
    start: DataPlace,
    usage: Usage,
    { isTest = false, readsNothing = false, canSplit = false, writesValue = false }: PathUse = {},
  ): Pick<EditedPath, 'path' | 'convertValue' | 'entries' | 'emptyEntry' | 'several'> | undefined {
    const original = renderSteps(steps);
    let known = this.edits.knownPath(renderPlain(steps), owners);
    let located: Located;
    /** Where the value is in the list at the new path. */
    let position: number | undefined;
    // The entries are inside of what the list became, so the whole value can be replaced.
    const staysInPlace = known?.entries?.every((entry) => entry.startsWith(`${original}.`));
    if (writesValue && staysInPlace) known = { path: original };
    if (known?.entries) {
      const positioned = withPosition(steps, known.entries.length);
      if (!positioned) {
        const everywhere =
          canSplit && this.deriveEntries(steps, known.entries, owners, start, usage);
        if (everywhere) return { path: original, several: everywhere };
        if (steps.length === 1 && canSplit) {
          return { path: original, entries: known.entries, emptyEntry: known.emptyEntry };
        }
        usage.report.unsupported(
          known.advice ??
            `The list \`${original}\` was split into ${known.entries.map((entry) => `\`${entry}\``).join(', ')}. Use them instead.`,
        );
        return undefined;
      }
      steps = positioned;
    }
    if (known?.isGone && readsNothing) return { path: original };
    const several = canSplit ? severalPaths(known) : undefined;
    const isFound = isTest && known?.path !== undefined;
    if (several && known?.parts && !isFound) return { path: original, several };
    if (known?.difference !== undefined && !several) usage.report.warning(known.difference);
    if (known?.path !== undefined) {
      const parsed = parseDataPath(known.path)!;
      const keys = parsed.flatMap((step) => (step.kind === 'key' ? [step] : []));
      const last = parsed.at(-1);
      if (last?.kind === 'index') position = Number(last.text);
      located = { text: known.path, steps: keys };
    } else {
      const result = this.examples.locate(steps, start, usage);
      if ('problem' in result) {
        const test = isTest ? this.examples.locateTest(steps, start, usage) : undefined;
        if (test !== undefined) return { path: test };
        if (several) return { path: original, several };
        usage.report.unsupported(
          known?.advice ??
            result.problem ??
            `The data at \`${original}\` has another structure now. Adapt this path by hand.`,
        );
        return undefined;
      }
      if (known?.advice !== undefined && result.value.text === original) {
        if (several) return { path: original, several };
        // The conversion does not know this path, but its author does.
        usage.report.unsupported(known.advice);
        return undefined;
      }
      for (const warning of result.warnings) usage.report.warning(warning);
      located = result.value;
    }
    return {
      path: located.text,
      convertValue: (value, isListItem) => {
        const entry: PathStep = { kind: 'index', text: '0' };
        const result = this.examples.convertValue(
          isListItem ? [...steps, entry] : steps,
          value,
          start,
          located.steps,
          usage,
        );
        if ('problem' in result) {
          const isEmpty = Object.keys(value ?? {}).length === 0;
          if (isEmpty && Array.isArray(value) && known?.isMap && !isListItem) return { value: {} };
          const isNothing = isEmpty && isObject(value) && result.problem === undefined;
          if (isNothing && !isListItem) return { value, isRemoval: true, path: located.text };
          const moved = isListItem ? undefined : this.examples.relocate(steps, value, start, usage);
          if (moved) return { value: moved.value, path: moved.text };
          usage.report.unsupported(
            result.problem ??
              `The value of \`${original}\` has another structure now. Adapt it by hand.`,
          );
          return undefined;
        }
        for (const warning of result.warnings) usage.report.warning(warning);
        if (!isListItem) {
          const isInList = position !== undefined && Array.isArray(result.value);
          return { value: isInList ? (result.value as DataValue[])[position!]! : result.value };
        }
        // A list that became an object has no order, so its new entries are merged.
        const converted = Array.isArray(result.value) ? result.value[0] : result.value;
        return converted === undefined
          ? undefined
          : { value: converted, isMerged: !Array.isArray(result.value) };
      },
    };
  }

  /** Edits data that is written into a storage. Only copied data has a known meaning. */
  /** Finds the new paths of all entries for `HandItems[].id` and `HandItems[{id:"a"}]`. */
  private deriveEntries(
    [list, entry, ...rest]: readonly PathStep[],
    entries: readonly string[],
    owners: Alternatives,
    start: DataPlace,
    usage: Usage,
  ): SeveralPaths | undefined {
    if (!list || entry?.kind !== 'index' || (entry.text !== '' && !entry.filter)) return undefined;
    // The list also contained empty entries, which the properties do not.
    if (entry.text === '' && rest.length === 0) return undefined;
    const filter: PathStep[] = entry.filter ? [{ kind: 'filter', filter: entry.filter }] : [];
    const attempt = collectReports(usage);
    const paths = entries.flatMap((_, position) => {
      const index: PathStep = { kind: 'index', text: String(position) };
      const steps = [list, index, ...filter, ...rest];
      return this.derivePath(steps, owners, start, attempt.usage)?.path ?? [];
    });
    if (paths.length < entries.length || attempt.hasProblem()) return undefined;
    return { paths, areParts: false, advice: undefined };
  }

  editStorageData(value: DataValue, storage: string, path: PlainPath, usage: Usage): DataValue {
    const place = this.schema.anyOf(this.storages.placesAt(storage, path));
    if (place) return this.editData(value, place, usage);
    if (
      !this.storages.hasFactsBelow(storage, path) ||
      (isObject(value) && isItemStack(value, this.hasComponents))
    ) {
      return this.editUnknown(value, usage);
    }
    if (Array.isArray(value)) {
      return value.map((item) => this.editStorageData(item, storage, [...path, 0], usage));
    }
    if (isObject(value)) {
      for (const [key, child] of Object.entries(value)) {
        if (child !== undefined) {
          value[key] = this.editStorageData(child, storage, [...path, key], usage);
        }
      }
    }
    return value;
  }

  // ---- Commands ----

  /** Edits a command chain. Text that is not a valid command stays as it is. */
  editCommandLine(line: string, usage: Usage, self?: DataPlace): string {
    if (!this.edits.mayAffect(line, false)) return line;
    const { prefix, body, suffix } = splitLine(line);
    for (const grammar of this.context.grammars) {
      const commands = grammar.tryParse(body);
      if (!commands) continue;
      const editor = new ChainEditor(body, this, commands, self);
      let result = '';
      let position = 0;
      for (const command of commands) {
        result += body.slice(position, command[0]!.start);
        const start = result.length;
        result += editor.edit(command, usage);
        position = command.at(-1)!.end;
        if (editor.preparation?.command === command) editor.preparation.start += start;
      }
      if (editor.preparation) {
        const { start, commands } = editor.preparation;
        const storing = `execute ${result.slice(start)}${body.slice(position)}`;
        const call = `function ${usage.createFunction([...commands, storing])}`;
        const before = result.slice(0, start);
        return prefix + (before === 'execute ' ? call : `${before}run ${call}`) + suffix;
      }
      return prefix + result + body.slice(position) + suffix;
    }
    return line;
  }

  /** An entity, which is `self` or any entity if the selector does not tell its type. */
  entityPlace(selector: string, self?: DataPlace): DataPlace {
    const { head, brackets } = parseStructuredArgument(selector);
    const type = brackets?.find(({ key }) => key.trim() === 'type')?.value.trim();
    const isKnown = type !== undefined && /^[a-z0-9_:]+$/.test(type);
    if (isKnown) return this.schema.placeOf('minecraft:entity', type);
    if (head === '@s' && self) return self;
    if (/^@[ens]$/.test(head)) {
      const tags = (brackets ?? []).flatMap(({ key, value }) =>
        key.trim() === 'tag' && /^\s*[^!\s]/.test(value) ? [value.trim()] : [],
      );
      const tagged = this.entityOf(this.executors.typesWithTags(tags));
      if (tagged) return tagged;
    }
    const isPlayer = /^@[apr]$/.test(head) || !/^@|^[0-9a-f]+(-[0-9a-f]+){4}$|\$\(/i.test(head);
    return isPlayer && this.schema.hasEntry('minecraft:entity', 'player')
      ? this.schema.placeOf('minecraft:entity', 'player')
      : this.schema.placeOf('minecraft:entity');
  }

  /** Selectors also occur in text components, so they have a name of their own for patches. */
  editSelector(text: string, usage: Usage, self?: DataPlace): string {
    if (!text.startsWith('@')) return text;
    return this.edits.argument('selector', this.editSelectorOptions(text, usage, self), usage);
  }

  private editSelectorOptions(text: string, usage: Usage, self?: DataPlace): string {
    const selector = parseStructuredArgument(text);
    if (!selector.brackets) return text;
    const place = this.entityPlace(text, self);
    const conditions = selector.brackets.map((entry) => {
      const [, negation, value] = /^(\s*!?\s*)([\s\S]*)$/.exec(entry.value) as unknown as string[];
      return { entry, key: entry.key.trim(), negation: negation!, value: value! };
    });
    const typed = conditions.find(
      ({ key, negation, value }) =>
        key === 'type' && !negation.includes('!') && !/[#$]/.test(value),
    );
    let type = typed?.value.trim();
    const edited = conditions.flatMap(({ entry, key, negation, value }) => {
      if (key === 'predicate') {
        return [{ ...entry, value: negation + this.editId('predicate', value, usage) }];
      }
      if (key === 'advancements') {
        const edited = this.editAdvancements(value, usage);
        return [edited === value ? entry : { ...entry, value: negation + edited }];
      }
      if (key !== 'nbt') return [entry];
      const checks: string[] = [];
      const result = this.editEntity(typed?.value.trim(), value, place, {
        ...usage,
        isPattern: true,
        // Predicates cannot contain the values of macros.
        checkInstead: value.includes('$(')
          ? undefined
          : (condition) => checks.push(usage.createPredicate('entity', condition)),
      });
      const isRenamed =
        typed && result.id === this.editId('entity_type', typed.value.trim(), usage);
      if (result.id === typed?.value.trim() || isRenamed) {
        const rest = this.extractEntryTests(result.text, place, usage);
        const text = checks.length > 0 && result.isEmpty ? '' : rest.text;
        const predicates = [...rest.predicates, ...checks];
        if (predicates.length === 0) return [{ ...entry, value: negation + text }];
        if (!negation.includes('!')) {
          return [
            ...(text === '' ? [] : [{ ...entry, value: negation + text }]),
            ...predicates.map((id) => ({ ...entry, key: 'predicate', value: id })),
          ];
        }
        // All parts together are excluded, so a single predicate has to combine them.
        const terms = [
          ...(text === ''
            ? []
            : [
                {
                  condition: 'minecraft:entity_properties',
                  entity: 'this',
                  predicate: { nbt: text },
                },
              ]),
          ...predicates.map((name) => ({ condition: 'minecraft:reference', name })),
        ];
        const predicate =
          terms.length === 1 ? predicates[0]! : usage.createPredicate('all', this.allOf(terms));
        return [{ ...entry, key: 'predicate', value: `!${predicate}` }];
      }
      if (!negation.includes('!')) {
        type = result.id;
        return result.isEmpty ? [] : [{ ...entry, value: negation + result.text }];
      }
      // The excluded entities have another type now. An exact type already excludes them, and the
      // game rejects selectors that exclude another type after it.
      const isExcludedByType =
        typed && type === typed.value.trim() && !this.editEntityType(type, usage).startsWith('#');
      if (isExcludedByType) return [];
      if (result.isEmpty) return [{ ...entry, key: 'type', value: `!${result.id}` }];
      usage.report.unsupported(
        'This selector excludes entities by data that now depends on their type. Use `execute unless entity` with a separate selector.',
      );
      return [entry];
    });
    for (const { entry, key, negation, value } of conditions) {
      if (key !== 'type') continue;
      if (entry === typed?.entry && type !== value.trim()) entry.value = negation + type;
      else entry.value = negation + this.editEntityType(value, usage);
    }
    const [first, ...others] = edited;
    for (const entry of others) entry.separator ||= ',';
    if (first) edited[0] = { ...first, separator: selector.brackets[0]!.separator };
    return renderStructuredArgument({ ...selector, brackets: edited });
  }

  /** The entries that a list possibly lost, by the name of its property. */
  movedEntries(key: string, places: readonly DataPlace[]): readonly MovedEntry[] {
    return this.edits.movedEntries(key, this.schema.follow(places, key).owners);
  }

  /**
   * Creates a predicate that finds an entry in a list or where it is now. Returns undefined if the
   * entry cannot have moved.
   */
  createEntryTest(
    key: string,
    filter: DataObject,
    entries: readonly MovedEntry[],
    usage: Usage,
  ): string | undefined {
    const isSpecific = entries.some(({ identity }) =>
      Object.keys(identity).some((name) => name in filter),
    );
    const moved = isSpecific ? [] : entries.filter((entry) => entry.canMatch(filter));
    if (moved.length === 0) return undefined;
    if (stringifySnbt(filter).includes('$(')) {
      usage.report.warning(
        `\`${key}\` no longer contains everything that this command used to test. If it matters, test these as well: ${moved.map(({ path }) => `\`${path}\``).join(', ')}.`,
      );
      return undefined;
    }
    const tests: DataObject[] = [
      { [key]: [filter] },
      ...moved.map(({ path }) =>
        path.split('.').reduceRight<DataObject>((inner, name) => ({ [name]: inner }), filter),
      ),
    ];
    const id = typeof filter.id === 'string' ? withoutDefaultNamespace(filter.id) : 'item';
    return usage.createPredicate(`${key}_${id.replace(/[^a-z0-9_]/g, '_')}`.toLowerCase(), {
      condition: 'minecraft:any_of',
      terms: tests.map((nbt) => ({
        condition: 'minecraft:entity_properties',
        entity: 'this',
        predicate: { nbt: stringifySnbt(nbt) },
      })),
    });
  }

  /** Moves tests for entries that a list possibly lost from `nbt` to predicates. */
  private extractEntryTests(
    text: string,
    place: DataPlace,
    usage: Usage,
  ): { text: string; predicates: string[] } {
    const predicates: string[] = [];
    const data = parseEmbeddedData(text);
    if (!data || !isObject(data.value)) return { text, predicates };
    for (const [key, list] of Object.entries(data.value)) {
      const moved = Array.isArray(list) ? this.movedEntries(key, [place]) : [];
      if (!Array.isArray(list) || moved.length === 0) continue;
      const rest = list.filter((entry) => {
        const predicate = isObject(entry) && this.createEntryTest(key, entry, moved, usage);
        if (predicate) predicates.push(predicate);
        return !predicate;
      });
      if (rest.length > 0) data.value[key] = rest;
      else delete data.value[key];
    }
    if (predicates.length === 0) return { text, predicates };
    const isEmpty = Object.keys(data.value).length === 0;
    return { text: isEmpty ? '' : data.stringify(data.value), predicates };
  }

  /** Edits `{story/smelt_iron=true,story/form_obsidian={foo=true}}`. */
  private editAdvancements(text: string, usage: Usage): string {
    return text.replace(
      /([{,]\s*)([a-z0-9_:/.-]+)(?=\s*=)/g,
      (match, start: string, id: string, offset: number) => {
        const isCriterion =
          text.slice(0, offset + 1).split('{').length -
            text.slice(0, offset + 1).split('}').length >
          1;
        return isCriterion ? match : start + this.editId('advancement', id, usage);
      },
    );
  }

  /** Lists of conditions are older than `all_of`. */
  private allOf(terms: DataObject[]): DataValue {
    const isNew = compareVersions(this.context.versions.to, '1.20') >= 0;
    return isNew ? { condition: 'minecraft:all_of', terms } : terms;
  }

  private editEntityType(type: string, usage: Usage): string {
    const successors = this.edits.successors('entity_type', type.trim());
    return successors
      ? this.tagOf('entity_type', type, successors, usage)
      : this.editId('entity_type', type, usage);
  }

  /** Edits `summon <type> ... <data>`. The data is undefined if the command has none and needs none. */
  editSummon(type: string, data: string | undefined, place: DataPlace, usage: Usage) {
    const { id, text, isEmpty } = this.editEntity(type, data ?? '{}', place, usage);
    const successors = this.edits.successors('entity_type', type);
    if (id === type && successors) reportSplit(type, successors, usage);
    return {
      id: id === type ? this.editId('entity_type', type, usage) : id!,
      data: data === undefined ? (isEmpty ? undefined : toSnbt(text)) : text,
    };
  }

  editArgument(parser: string, text: string, usage: Usage): string {
    return this.edits.argument(parser.replace('minecraft:', ''), text, usage);
  }

  /** The data of a tested item keeps its braces until its syntax is changed as a whole. */
  editItemPredicate(text: string, usage: Usage): string {
    const item = parseStructuredArgument(text);
    const tag = item.data === '' ? undefined : parseEmbeddedData(item.data)?.value;
    let edited = text;
    if (isObject(tag) && !item.brackets) {
      const stack = { id: item.head, tag };
      const parents = [{ value: stack, types: ['ItemPredicate'] }];
      const place = this.schema.placeOf('minecraft:item', item.head);
      const tracked = trackProblems({ ...usage, parents });
      const before = stringifySnbt(tag);
      const after = stringifySnbt(this.editData(tag, place, tracked.usage));
      if (tracked.hasProblem()) return text;
      const data = before === after ? text.slice(item.head.length) : after;
      edited = this.editId('item', item.head, usage) + data;
    } else edited = this.editItem(text, usage);
    return this.editArgument('item_predicate', edited, usage);
  }

  editItem(text: string, usage: Usage): string {
    const item = parseStructuredArgument(text);
    const id = item.head;
    const components = this.toComponents(id, item.data, usage);
    if (components) return components;
    if (/^#?[a-z0-9_]/.test(id)) item.head = this.editId('item', id, usage);
    item.data = this.editEmbedded(item.data, this.schema.placeOf('minecraft:item', id), usage);
    if (item.brackets) {
      item.brackets = usage.isPattern
        ? item.brackets.flatMap((entry, index, all) =>
            this.editComponentTest(entry, all[index + 1]?.separator, usage),
          )
        : this.editComponents(item.brackets, {
            ...usage,
            parents: [...usage.parents, { value: { id }, types: ['ItemStack'] }],
          });
      if (item.brackets.length === 0 && text !== `${id}[]`) item.brackets = undefined;
    }
    return renderStructuredArgument(item);
  }

  /**
   * Items used to be written as `stick{Damage:1}`. If the data of item stacks became components,
   * arguments use them as well: `stick[damage=1]`.
   */
  private toComponents(id: string, data: string, usage: Usage): string | undefined {
    const tag = data === '' ? undefined : parseEmbeddedData(data)?.value;
    if (!isObject(tag) || id.includes('[')) return undefined;
    const stack = { id, Count: 1, tag };
    const edited = this.editData(stack, this.itemStack, { ...usage, isArgument: true });
    if (!isObject(edited) || (!isObject(edited.components) && 'tag' in edited)) return undefined;
    const entries = Object.entries(edited.components ?? {}).map(
      ([key, value]) => `${withoutDefaultNamespace(key)}=${stringifySnbt(value as DataValue)}`,
    );
    const head = String(edited.id);
    return entries.length === 0 ? head : `${head}[${entries.join(',')}]`;
  }

  /** Edits `[damage=1,!food]`, which has the same content as the `components` of an item. */
  private editComponents(entries: BracketEntry[], usage: Usage): BracketEntry[] {
    const original = new Map<string, { entry: BracketEntry; text: string }>();
    const components: DataObject = {};
    for (const entry of entries) {
      const value = entry.operator ? tryParseSnbt(entry.value) : {};
      if (value === undefined) return entries;
      const key = entry.key.trim();
      components[key] = value;
      original.set(key, { entry, text: stringifySnbt(value) });
    }
    this.editData(components, this.schema.placeOfType(COMPONENTS), usage);
    const usesNamespace = entries.some(({ key }) => /^\s*!?minecraft:/.test(key));
    return Object.entries(components).flatMap(([id, value], index) => {
      if (value === undefined) return [];
      const isNew = !original.has(id);
      const key = isNew && !usesNamespace ? id.replace(/^(!?)minecraft:/, '$1') : id;
      const separator = index === 0 ? '' : ',';
      const known = original.get(id);
      const text = stringifySnbt(value);
      if (known?.text === text) return [{ ...known.entry, separator }];
      const isRemoval = key.startsWith('!');
      return [{ separator, key, operator: isRemoval ? '' : '=', value: isRemoval ? '' : text }];
    });
  }

  private editComponentTest(
    entry: BracketEntry,
    nextSeparator: string | undefined,
    usage: Usage,
  ): BracketEntry[] {
    const [, before, key, after] = /^(\s*!?)(.*?)(\s*)$/.exec(entry.key) as unknown as string[];
    const isPartial = entry.operator.includes('~');
    const registry = isPartial ? 'data_component_predicate_type' : 'data_component_type';
    const value = isPartial || !entry.operator ? undefined : tryParseSnbt(entry.value);
    if (!entry.operator && !before!.includes('!')) this.reportRemovedComponent(key!, usage);
    if (value === undefined || before!.includes('!')) {
      const table = `minecraft:data_component${isPartial ? '_predicate' : ''}`;
      const place = this.schema.placeOf(table, key);
      return [
        {
          ...entry,
          key: before + this.editId(registry, key!, usage) + after,
          value: this.editSnbt(entry.value, place, usage),
        },
      ];
    }
    // The component can have become several ones, which the item has to have all.
    const text = stringifySnbt(value);
    const components: DataObject = { [key!]: value };
    this.editData(components, this.schema.placeOfType(COMPONENTS), usage);
    const tests = Object.entries(components).map(([name, updated], index) => {
      const updatedText = stringifySnbt(updated!);
      return {
        ...entry,
        separator: index === 0 ? entry.separator : ',',
        key: before + name + after,
        value: updatedText === text ? entry.value : updatedText,
      };
    });
    const isAlternative = [entry.separator, nextSeparator].some((text) => text?.includes('|'));
    if (tests.length === 1 || !isAlternative) return tests;
    usage.report.unsupported(
      `The component \`${key}\` became several ones: ${tests.map((test) => `\`${test.key}\``).join(', ')}. This test with alternatives cannot be converted. Split it into several commands.`,
    );
    return [entry];
  }

  /** Tests such as `[hide_tooltip]` have no value, but the component can be gone as well. */
  private reportRemovedComponent(key: string, usage: Usage): void {
    const place = this.schema.placeOfType(COMPONENTS);
    const attempt = collectReports(usage);
    this.editData({ [key]: {} }, place, attempt.usage);
    if (attempt.hasProblem()) attempt.report();
  }

  editBlockState(text: string, usage: Usage): string {
    return this.editArgument('block_state', this.editBlock(text, usage), usage);
  }

  editBlockPredicate(text: string, usage: Usage): string {
    const edited = this.editBlock(text, { ...usage, isPattern: true });
    return this.editArgument('block_predicate', edited, usage);
  }

  private editBlock(text: string, usage: Usage): string {
    const block = parseStructuredArgument(text);
    const id = block.head;
    block.head = this.editId('block', id, usage);
    const place = this.blockPlace(id);
    block.data = this.editEmbedded(block.data, place, usage);
    return renderStructuredArgument(block);
  }

  /** Blocks without properties of their own have the data of the block entity with their name. */
  private blockPlace(id: string): DataPlace {
    if (id.startsWith('#')) return this.schema.placeOf('minecraft:block');
    const hasBlock = this.schema.hasEntry('minecraft:block', id);
    const hasEntity = this.schema.hasEntry('minecraft:block_entity', id);
    const table = !hasBlock && hasEntity ? 'minecraft:block_entity' : 'minecraft:block';
    return this.schema.placeOf(table, id);
  }

  editParticle(text: string, usage: Usage): string {
    const [id] = /^[^\s{]*/.exec(text)!;
    const options = text.slice(id.length);
    // Before 1.20.5, the options were separate words, as in `block minecraft:stone`.
    const [, space, content] = /^(\s+)([a-z#][\s\S]*)$/.exec(options) ?? [];
    if (content !== undefined) {
      const isItem = withoutDefaultNamespace(id) === 'item';
      const edited = isItem ? this.editItem(content, usage) : this.editBlockState(content, usage);
      return this.editId('particle_type', id, usage) + space + edited;
    }
    const values = options.trim() === '' ? {} : tryParseSnbt(options);
    if (!isObject(values)) {
      const place = this.schema.placeOf('minecraft:particle', id);
      return this.editId('particle_type', id, usage) + this.editEmbedded(options, place, usage);
    }
    const before = stringifySnbt(values);
    const particle: DataObject = { type: id, ...values };
    const edited = this.editData(particle, this.schema.placeOfType(PARTICLE), usage);
    if (!isObject(edited) || typeof edited.type !== 'string') return text;
    const { type, ...rest } = edited;
    if (stringifySnbt(rest) === before) return type + options;
    return Object.keys(rest).length === 0 ? type : type + stringifySnbt(rest);
  }

  /** Edits criteria of statistics such as `minecraft.mined:minecraft.stone`. */
  editCriterion(text: string, usage: Usage): string {
    const [, prefix, type, value] = /^((?:minecraft\.)?([a-z_]+):)(.+)$/.exec(text) ?? [];
    const registry = type && REGISTRY_OF_STATISTIC[type];
    if (!registry) return text;
    const edited = this.editId(registry, value!.replace('.', ':'), usage);
    return prefix + edited.replace(':', '.');
  }

  /** Like {@link editEmbedded}, but also for plain values such as `"text"`. */
  editSnbt(text: string, place: DataPlace | undefined, usage: Usage): string {
    if (!place) return this.editAuthorData(text, usage);
    if (/^\s*[{[]/.test(text)) return this.editEmbedded(text, place, usage);
    const value = place && tryParseSnbt(text);
    if (typeof value !== 'string') return text;
    const updated = this.editData(value, place!, usage);
    return updated === value ? text : stringifySnbt(updated);
  }
}

/** The names of the types that a value has in any case. */
function commonTypes({ types, alternatives }: TypedValue): readonly string[] {
  const [first, ...others] = alternatives ?? [types];
  return first!.filter((name) => others.every((names) => names.includes(name)));
}

/** Adds predicates to a selector: `@s` becomes `@s[predicate=a:b]`. */
function withPredicates(selector: string, predicates: readonly string[]): string {
  const parsed = parseStructuredArgument(selector);
  const entries = predicates.map((id, index) => ({
    separator: index > 0 || (parsed.brackets?.length ?? 0) > 0 ? ',' : '',
    key: 'predicate',
    operator: '=',
    value: id,
  }));
  return renderStructuredArgument({
    ...parsed,
    brackets: [...(parsed.brackets ?? []), ...entries],
  });
}

/** An empty object does not tell its notation, so data that was added to it can be JSON. */
function toSnbt(text: string): string {
  const data = parseEmbeddedData(text);
  return data ? stringifySnbt(data.value) : text;
}

function reportSplit(id: string, { ids }: Successors, { report }: Usage): void {
  // The identifier still exists, so it is only too narrow for conditions, which `update` changes.
  if (ids.some((name) => isSameId(id, withoutDefaultNamespace(name)))) return;
  report.unsupported(
    `\`${id}\` was split into ${ids.map((name) => `\`${withoutDefaultNamespace(name)}\``).join(', ')}. Choose the one that fits.`,
  );
}

/** Edits the arguments of a command chain and remembers what they say about later arguments. */
class ChainEditor {
  private readonly body: string;
  private readonly editor: TypedEditor;
  /** What the next data or data path belongs to, e.g. the target of `data merge entity`. */
  private places: readonly DataPlace[] = [];
  /** The storage that the next data or path belongs to, and the path to it. */
  private storage: { id: string; path: PlainPath } | undefined;
  /** How the value changed that `data modify ... set value` writes. */
  private valueChange: ValueChange | undefined;
  /** The value that replaces the next one, because its path changed. */
  private replacement: Replacement | undefined;
  /** The data of a summoned entity, which was edited together with its type. */
  private summonedData: string | undefined;
  /** Data that `/summon` needs now but did not have before. */
  private addedData: string | undefined;
  /** Data that an entity of `execute summon` needs now, which has to be set by a command. */
  private dataOfExecutor: string | undefined;
  /** The entity that executes the command, if the chain tells it. */
  private self: DataPlace | undefined;
  /** What surrounds the value that the command writes. */
  private parents: readonly Parent[] = [];
  /** The new arguments of the current command. Undefined arguments disappear. */
  private arguments: (string | undefined)[] = [];
  /** The commands that have to run before the last one, where `@s` is its target, even a block. */
  private readonly first: string[] = [];
  /** The new paths of a list that the command copies, if it was split. */
  private targetEntries: readonly string[] | undefined;
  private sourceEntries: readonly string[] | undefined;
  /** The commands that replace the last one, given its target. */
  private instead: ((target: string) => string[]) | undefined;
  /** Whether several commands replace the last one, and all of them change its target. */
  private changesItself = false;
  /** The new type of the number that `execute store` writes. */
  private storedType: { index: number; name: string } | undefined;
  /** What has to happen before the `store` at this position of the edited command. */
  preparation: { command: ParsedCommand; start: number; commands: string[] } | undefined;
  private readonly commands: readonly ParsedCommand[];

  constructor(
    body: string,
    editor: TypedEditor,
    commands: readonly ParsedCommand[],
    self: DataPlace | undefined,
  ) {
    this.body = body;
    this.self = self;
    this.editor = editor;
    this.commands = commands;
  }

  /** Returns the command, or what replaces it. */
  edit(command: ParsedCommand, usage: Usage): string {
    this.arguments = [];
    for (const index of command.keys()) {
      this.arguments[index] =
        this.storedType?.index === index
          ? this.storedType.name
          : this.editPart(command, index, usage);
    }
    this.storedType = undefined;
    // The position of `store` is only known now, because the arguments before it can change.
    if (this.preparation?.command === command) {
      const rest = command[this.preparation.start]!.start;
      const before = this.render(command.slice(0, this.preparation.start));
      const gap = this.body.slice(command[this.preparation.start - 1]!.end, rest);
      this.preparation.start = before.length + gap.length;
    }
    return command === this.commands.at(-1) ? this.finish(command, usage) : this.render(command);
  }

  private render(command: ParsedCommand, target?: string): string {
    return this.arguments.slice(0, command.length).reduce<string>((text, argument, index) => {
      if (argument === undefined) return text;
      const gap =
        index === 0 ? '' : this.body.slice(command[index - 1]!.end, command[index]!.start);
      return text + gap + (index === 3 && target !== undefined ? target : argument);
    }, '');
  }

  private finish(command: ParsedCommand, usage: Usage): string {
    const call = this.finishAlone(command, usage);
    if (this.dataOfExecutor === undefined) return call;
    const commands = [`data merge entity @s ${this.dataOfExecutor}`, call];
    return `function ${usage.createFunction(commands)}`;
  }

  private finishAlone(command: ParsedCommand, { createFunction }: Usage): string {
    const target = this.arguments[3]!;
    // The first commands could change which entity the selector finds, or whether it finds one.
    const changesEntity = command[2]?.name === 'entity' && /[[,](?:nbt|predicate)=/.test(target);
    if (this.first.length === 0 && !(this.changesItself && changesEntity)) {
      const commands = this.instead?.(target) ?? [this.render(command)];
      return commands.length === 1 ? commands[0]! : `function ${createFunction(commands)}`;
    }
    const isOther =
      command[2]?.name === 'entity' && target !== '@s' && !this.render(command, '').includes('@s');
    const name = isOther ? '@s' : target;
    const commands = [
      ...this.first.map((text) => text.replaceAll('@s', name)),
      ...(this.instead?.(name) ?? [this.render(command, name)]),
    ];
    const call = commands.length === 1 ? commands[0]! : `function ${createFunction(commands)}`;
    return isOther ? `execute as ${target} run ${call}` : call;
  }

  /** Whether several commands can replace the last one without a different result. */
  private canBecomeSeveral(command: ParsedCommand): boolean {
    return (
      command === this.commands.at(-1) &&
      !this.body.includes('$(') &&
      !this.commands.some((part) =>
        part.some(({ parser, name }) => !parser && /^(?:store|return)$/.test(name)),
      )
    );
  }

  private runFirst(command: ParsedCommand): Usage['runFirst'] {
    const changesData =
      command[0]?.name === 'data' &&
      /^(?:merge|modify)$/.test(command[1]?.name ?? '') &&
      /^(?:entity|block)$/.test(command[2]?.name ?? '');
    if (!changesData) return undefined;
    return (text) => {
      const canRun = this.canBecomeSeveral(command);
      if (canRun && !this.first.includes(text)) this.first.push(text);
      return canRun;
    };
  }

  private editPart(command: ParsedCommand, index: number, outer: Usage): string | undefined {
    const usage: Usage = {
      ...outer,
      command: command[0]!.name,
      runFirst: this.runFirst(command),
    };
    const { editor } = this;
    const { schema } = editor;
    const { parser, name, properties } = command[index]!;
    const text = this.textOf(command[index]);
    const before = this.textOf(command[index - 1]);
    if (index === 0) this.observeCopy(command);
    switch (parser) {
      case undefined:
        if (text === 'on' && before !== 'store') this.self = undefined;
        if (this.replacement?.isMerged && LIST_OPERATION.test(text)) return 'merge';
        return text;
      case 'minecraft:entity':
      case 'minecraft:score_holder':
      case 'minecraft:game_profile': {
        const { self } = this;
        const place = editor.entityPlace(text, self);
        if (before === 'entity') [this.places, this.storage] = [[place], undefined];
        // `if entity @s[type=slime]` tells what the rest of the command is about.
        const isCondition = before === 'entity' && this.textOf(command[index - 2]) === 'if';
        if (before === 'as' || (isCondition && text.startsWith('@s['))) this.self = place;
        return editor.editSelector(text, usage, self);
      }
      case 'minecraft:vec3':
        return this.addedData === undefined ? text : `${text} ${this.addedData}`;
      case 'minecraft:block_pos':
        if (before === 'block') {
          [this.places, this.storage] = [[schema.placeOf('minecraft:block_entity')], undefined];
        }
        return text;
      case 'minecraft:item_stack':
        return editor.editArgument(parser, editor.editItem(text, usage), usage);
      case 'minecraft:item_predicate':
        return editor.editItemPredicate(text, { ...usage, isPattern: true });
      case 'minecraft:block_state':
        return editor.editBlockState(text, usage);
      case 'minecraft:block_predicate':
        return editor.editBlockPredicate(text, usage);
      case 'minecraft:component': {
        const edited = editor.editEmbedded(text, schema.placeOfType(TEXT), usage);
        return editor.editArgument(parser, edited, usage);
      }
      case 'minecraft:objective_criteria':
        return editor.editCriterion(text, usage);
      case 'minecraft:particle':
        return editor.editArgument(parser, editor.editParticle(text, usage), usage);
      case 'minecraft:nbt_path': {
        const { storage } = this;
        this.replacement = undefined;
        const value = this.writtenValue(command, index);
        const isTest = command.some(({ parser, name }) => !parser && /^(?:if|unless)$/.test(name));
        const edit = (path: string) => {
          const attempt = collectReports(usage);
          const edited = editor.editPath(path, this.places, attempt.usage, {
            storage: storage?.id,
            isMacroSource: this.textOf(command[index - 3]) === 'with',
            isTest,
            readsNothing: isRemoved(command),
            canSplit: true,
            writesValue: value !== undefined,
          });
          return { attempt, edited };
        };
        let { attempt, edited } = edit(text);
        const parentTest = isTest && attempt.hasProblem() && testParent(text);
        if (parentTest) {
          const other = edit(parentTest);
          if (!other.attempt.hasProblem()) ({ attempt, edited } = other);
        }
        const { path, places, valueChange } = edited;
        const isSplit =
          edited.entries && this.splitCopy(command, index, edited.entries, edited.emptyEntry);
        const isSplitTest =
          !isSplit &&
          edited.entries !== undefined &&
          this.testSeveral(command, index, edited.entries, usage);
        if (isSplitTest) {
          usage.report.warning(
            `The list \`${text}\` always existed, even without items. Now this test only succeeds if at least one of these exists: ${edited.entries!.map((entry) => `\`${entry}\``).join(', ')}.`,
          );
          return undefined;
        }
        if (valueChange?.isText && this.copyText(command, index, path, valueChange, usage)) {
          return path;
        }
        const isConverted =
          !edited.isUnsupported &&
          (!edited.entries || isSplit) &&
          (!edited.several || this.useSeveral(command, index, edited.several, usage)) &&
          (!edited.convertValue || this.replaceValue(command, index, edited.convertValue));
        if (!isConverted && value !== undefined && this.mergeInstead(command, value, usage)) {
          return text;
        }
        attempt.report();
        if (edited.entries && !isSplit) {
          usage.report.unsupported(
            `The list \`${text}\` was split into ${edited.entries.map((entry) => `\`${entry}\``).join(', ')}. Use them instead.`,
          );
        }
        if (edited.several && !isConverted) {
          const { advice } = edited.several;
          usage.report.unsupported(
            advice ?? `The data at \`${text}\` has another structure now. Adapt this path by hand.`,
          );
        }
        if (!isConverted) return text;
        const difference = edited.several?.difference;
        if (difference !== undefined) usage.report.warning(difference);
        if (edited.several && this.textOf(command[index - 3]) === 'data') return undefined;
        if (this.editMoved(command, index, path, usage)) return undefined;
        this.places = places;
        this.parents = edited.parents ?? [];
        if (this.textOf(command[index - 3]) === 'string') {
          this.readText(command, index, places, usage);
        }
        if (storage) this.storage = { ...storage, path: toPlainPath(text) ?? [] };
        const isSet = command[index + 1]?.name === 'set' && command[index + 2]?.name === 'value';
        this.valueChange = isSet ? valueChange : undefined;
        const readsValue = valueChange !== undefined && !isSet && !isRemoved(command);
        if (readsValue && valueChange.path !== undefined) {
          // The game creates missing objects on the way, but no entries of lists.
          const isFilled =
            !writesPath(command, index) ||
            !valueChange.path.includes('[') ||
            this.replaceList(command, index, `${path}.${valueChange.path}`, valueChange) ||
            this.storeInList(command, index, `${path}.${valueChange.path}`, valueChange);
          if (!isFilled) {
            usage.report.warning(
              `The value of \`${path}\` is now in \`${valueChange.path}\`. This command only works if something is already there.`,
            );
          }
          return `${path}.${valueChange.path}`;
        }
        if (readsValue && valueChange.advice !== undefined) {
          usage.report.unsupported(valueChange.advice);
        }
        return (this.replacement as Replacement | undefined)?.path ?? path;
      }
      case 'minecraft:nbt_compound_tag':
        if (this.summonedData !== undefined) return this.summonedData;
        if (command[0]!.name === 'data' && !this.storage)
          return this.mergeData(command, text, usage);
        return this.storage
          ? this.editStorageText(text, this.storage, { ...usage, isPartial: true })
          : editor.editSnbt(text, schema.anyOf(this.places), {
              ...usage,
              isPartial: command[0]!.name === 'data',
            });
      case 'minecraft:nbt_tag': {
        if (before === 'value' && this.textOf(command[index - 2]) === 'merge')
          usage.isPartial = true;
        if (this.replacement) return this.replacement.value;
        if (this.valueChange) {
          const edited = editor.editSnbt(text, schema.anyOf(this.places), usage);
          return convertSnbt(edited, this.valueChange, usage);
        }
        // The path and the value can tell what the data is, e.g. `x.components."minecraft:food"`.
        if (this.storage && this.places.length === 0 && this.storage.path.at(-1) === 'components') {
          const value = tryParseSnbt(text);
          const areComponents = isObject(value) && Object.keys(value).some(isComponentKey);
          if (areComponents) this.places = schema.follow([editor.itemStack], 'components').places;
        }
        const isStorage = this.storage !== undefined && this.places.length === 0;
        if (!isStorage) usage.parents = [...usage.parents, ...this.parents];
        const isListItem = command.some((part) => !part.parser && LIST_OPERATION.test(part.name));
        if (isStorage && this.storage) {
          const path = isListItem ? [...this.storage.path, 0 as const] : this.storage.path;
          return this.editStorageText(text, { ...this.storage, path }, usage);
        }
        const places = isListItem ? schema.follow(this.places, 0).places : this.places;
        return editor.editSnbt(text, schema.anyOf(places), usage);
      }
    }
    const resource = RESOURCE_OF_PARSER[parser];
    if (resource && /^[{[]/.test(text)) {
      return editor.editEmbedded(text, schema.placeOfFile(resource), usage);
    }
    const registry =
      resource ?? REGISTRY_OF_PARSER[parser] ?? readRegistry(parser, name, properties);
    if (!registry) {
      if (before === 'storage') [this.places, this.storage] = [[], { id: text, path: [] }];
      return editor.editArgument(parser, text, usage);
    }
    if (registry === 'entity_type' && before === 'summon') {
      const place = schema.placeOf('minecraft:entity', text);
      [this.places, this.self] = [[place], place];
      const argument = command.find((part) => part.parser === 'minecraft:nbt_compound_tag');
      const data = argument && this.textOf(argument);
      const summoned = editor.editSummon(text, data, place, usage);
      this.summonedData = argument && summoned.data;
      if (argument || summoned.data === undefined) return summoned.id;
      if (command[0]!.name !== 'summon') {
        this.setDataOfExecutor(command, index, summoned.data, usage);
        return summoned.id;
      }
      if (command.length === index + 1) return `${summoned.id} ~ ~ ~ ${summoned.data}`;
      this.addedData = summoned.data;
      return summoned.id;
    }
    return editor.editId(registry, text, usage);
  }

  /** A copied value that is now in a list replaces the whole list, which may not exist yet. */
  private replaceList(
    command: ParsedCommand,
    index: number,
    path: string,
    { path: inside }: ValueChange,
  ): boolean {
    const isCopy =
      command[0]?.name === 'data' &&
      index === 4 &&
      command[5]?.name === 'set' &&
      command[6]?.name === 'from' &&
      command.length === 10;
    if (!isCopy || !inside?.endsWith('[0]') || !this.canBecomeSeveral(command)) return false;
    const list = path.slice(0, -'[0]'.length);
    this.instead = (target) => {
      const source = this.arguments.slice(7).join(' ');
      const modify = `data modify ${this.arguments[2]} ${target} ${list}`;
      return [
        `execute if data ${source} run ${modify} set value []`,
        `${modify} append from ${source}`,
      ];
    };
    return true;
  }

  /** `execute store` can only replace an entry of a list if there is one, and of the same type. */
  private storeInList(
    command: ParsedCommand,
    index: number,
    path: string,
    { path: inside, numberType }: ValueChange,
  ): boolean {
    const start = command.findIndex(({ parser, name }) => !parser && name === 'store');
    const keywords = (parts: ParsedCommand) =>
      parts.flatMap(({ parser, name }) => (parser ? [] : [name]));
    const canPrepare =
      numberType !== undefined &&
      command[0]?.name === 'execute' &&
      start !== -1 &&
      index > start &&
      inside?.endsWith('[0]') &&
      !this.preparation &&
      !this.body.includes('$(') &&
      !this.commands.some((part) => keywords(part).includes('return')) &&
      !keywords(command.slice(start)).some((name) => /^(?:as|at|on|positioned|in)$/.test(name));
    if (!canPrepare) return false;
    const place = `${this.textOf(command[index - 2])} ${this.arguments[index - 1]}`;
    const empty = numberType === 'float' ? '[0.0f]' : '[0]';
    this.storedType = { index: index + 1, name: numberType };
    this.preparation = {
      command,
      start,
      commands: [
        `execute unless data ${place} ${path} run data modify ${place} ${path.slice(0, -'[0]'.length)} set value ${empty}`,
      ],
    };
    return true;
  }

  /** `execute summon` has no place for data, so the entity gets it from a command. */
  private setDataOfExecutor(
    command: ParsedCommand,
    index: number,
    data: string,
    { report }: Usage,
  ): void {
    const isExecutor =
      command === this.commands.at(-2) &&
      !command
        .slice(index + 1)
        .some(({ parser, name }) => !parser && /^(?:as|on|summon)$/.test(name));
    if (isExecutor && this.canBecomeSeveral(this.commands.at(-1)!)) this.dataOfExecutor = data;
    else {
      report.unsupported(
        `The summoned entity needs new data to stay the same: \`${data}\`. Merge it into the entity after this command summoned it.`,
      );
    }
  }

  /** Edits `data merge <target> <data>`, which can become superfluous. */
  private mergeData(command: ParsedCommand, text: string, usage: Usage): string {
    const edited = this.editor.editSnbt(text, this.editor.schema.anyOf(this.places), {
      ...usage,
      isPartial: true,
    });
    if (edited === '{}' && this.first.length > 0 && command === this.commands.at(-1)) {
      this.instead = () => [];
    }
    return edited;
  }

  /** The value of `data modify <target> <path> set value <value>`, if this is the path. */
  private writtenValue(command: ParsedCommand, index: number): DataValue | undefined {
    const isSet = command[index + 1]?.name === 'set' && command[index + 2]?.name === 'value';
    return isSet ? tryParseSnbt(this.textOf(command[index + 3])) : undefined;
  }

  /**
   * Writes a value that belongs to several new properties with `data merge`, which has the same
   * effect if the value is no object.
   */
  private mergeInstead(command: ParsedCommand, value: DataValue, usage: Usage): boolean {
    const steps = parseDataPath(this.textOf(command[4]));
    const place = this.editor.schema.anyOf(this.places);
    const isPossible = steps?.every(({ kind }) => kind === 'key') && place && !this.storage;
    if (!isPossible || isObject(value) || command !== this.commands.at(-1)) return false;
    const data = toPlainPath(this.textOf(command[4]))!.reduceRight<DataValue>(
      (inner, key) => ({ [key]: inner }),
      value,
    );
    const attempt = collectReports(usage);
    const merged = this.editor.editData(data, place, { ...attempt.usage, isPartial: true });
    if (attempt.hasProblem()) return false;
    attempt.report();
    const kind = command[2]!.name;
    const isEmpty = isObject(merged) && Object.keys(merged).length === 0;
    if (isEmpty && this.first.length === 0) return false;
    this.instead = (target) =>
      isEmpty ? [] : [`data merge ${kind} ${target} ${stringifySnbt(merged)}`];
    return true;
  }

  /**
   * Replaces a command whose path became several ones. Commands do nothing where a path does not
   * exist, so reading and removing can try all of them.
   */
  private useSeveral(
    command: ParsedCommand,
    index: number,
    { paths, areParts, isKey }: SeveralPaths,
    usage: Usage,
  ): boolean {
    const [data, action, kind] = command.map(({ name }) => name);
    if (this.testSeveral(command, index, paths, usage)) return true;
    if (data !== 'data' || command !== this.commands.at(-1)) return false;
    if (isKey && action !== 'remove') {
      return this.renameKey(command, index, paths, usage) || this.copyKey(command, index, paths);
    }
    const renderWith = (path: string, target: string) => {
      this.arguments[index] = path;
      return this.render(command, target);
    };
    if (action === 'get' && !areParts && !this.body.includes('$(')) {
      // Returning the value also works for `execute store`.
      this.instead = (target) =>
        paths.map((path, position) => {
          const get = renderWith(path, target);
          const isLast = position === paths.length - 1;
          return isLast
            ? `return run ${get}`
            : `execute if data ${kind} ${target} ${path} run return run ${get}`;
        });
      return true;
    }
    const writesExisting = action === 'modify' && index === 4 && !areParts;
    // Commands never created entries of lists, so only the path that exists has to change.
    if (
      writesExisting &&
      /\[\d+\]/.test(this.textOf(command[index])) &&
      !this.body.includes('$(')
    ) {
      this.instead = (target) => [
        ...paths.map(
          (path) =>
            `execute if data ${kind} ${target} ${path} run return run ${renderWith(path, target)}`,
        ),
        'return fail',
      ];
      return true;
    }
    if (!this.canBecomeSeveral(command)) return false;
    const isSource = action === 'modify' && command[index - 3]?.name === 'from';
    if (action === 'remove' || (isSource && !areParts)) {
      this.changesItself = action === 'remove';
      this.instead = (target) => paths.map((path) => renderWith(path, target));
      return true;
    }
    return areParts && index === 4 && this.writeParts(command, paths, usage);
  }

  /** Writes the name of the property that exists. */
  private copyKey(command: ParsedCommand, index: number, paths: readonly string[]): boolean {
    const isCopy = index === 9 && command[6]?.name === 'from' && command.length === 10;
    if (!isCopy || !this.canBecomeSeveral(command)) return false;
    this.instead = (target) => {
      const [, , kind, , place, operation, , sourceKind, source] = this.arguments;
      return [
        ...paths.map((path) => {
          const last = parseDataPath(path)?.at(-1);
          const key = JSON.stringify(last?.kind === 'key' ? last.key : path);
          const write = `data modify ${kind} ${target} ${place} ${operation} value ${key}`;
          return `execute if data ${sourceKind} ${source} ${path} run return run ${write}`;
        }),
        'return fail',
      ];
    };
    return true;
  }

  /** Gives the property that exists the name that the command writes. */
  private renameKey(
    command: ParsedCommand,
    index: number,
    paths: readonly string[],
    usage: Usage,
  ): boolean {
    const isSet = command[1]?.name === 'modify' && index === 4 && command[5]?.name === 'set';
    if (!isSet || !this.canBecomeSeveral(command)) return false;
    const keys = paths.map((path) => {
      const last = parseDataPath(path)?.at(-1);
      return last?.kind === 'key' ? last : undefined;
    });
    const [first] = keys;
    if (!first || keys.includes(undefined)) return false;
    const map = paths[0]!.slice(0, -`.${first.text}`.length);
    this.instead = (target) => {
      const place = `${this.arguments[2]} ${target}`;
      const [write] = usage
        .createFunction([
          `data modify ${place} ${map}."$(text)" set from storage ${COPIED_TEXT} value`,
        ])
        .split(' ');
      const [rename] = usage
        .createFunction([
          `data modify storage ${COPIED_TEXT} value set from ${place} ${map}."$(key)"`,
          `data remove ${place} ${map}."$(key)"`,
          `function ${write} with storage ${COPIED_TEXT}`,
        ])
        .split(' ');
      return [
        `data remove storage ${COPIED_TEXT} text`,
        `data modify storage ${COPIED_TEXT} text set ${this.arguments.slice(6).join(' ')}`,
        `execute unless data storage ${COPIED_TEXT} text run return fail`,
        ...paths.map(
          (path, position) =>
            `execute if data ${place} ${path} run return run function ${rename} {key:"${keys[position]!.key}"}`,
        ),
        'return fail',
      ];
    };
    return true;
  }

  /** Converts copied text with a macro, because its content is only known in the game. */
  private copyText(
    command: ParsedCommand,
    index: number,
    path: string,
    { convert }: ValueChange,
    usage: Usage,
  ): boolean {
    const isCopy =
      command[0]?.name === 'data' &&
      index === 4 &&
      command[5]?.name === 'set' &&
      command[6]?.name === 'from' &&
      toPlainPath(this.textOf(command[9]))?.at(-1) !== toPlainPath(this.textOf(command[4]))?.at(-1);
    if (!isCopy || !this.canBecomeSeveral(command)) return false;
    const value = convert('$(text)', usage);
    if (value === undefined) return false;
    this.instead = (target) => {
      const source = this.arguments.slice(7).join(' ');
      const write = `data modify ${this.arguments[2]} ${target} ${path} set value ${stringifySnbt(value)}`;
      const [id] = usage.createFunction([write]).split(' ');
      return [
        `data remove storage ${COPIED_TEXT} text`,
        `data modify storage ${COPIED_TEXT} text set from ${source}`,
        `execute if data storage ${COPIED_TEXT} text run function ${id} with storage ${COPIED_TEXT}`,
      ];
    };
    return true;
  }

  /** `execute if data` can only ask for one path, but a function can ask for several ones. */
  private testSeveral(
    command: ParsedCommand,
    index: number,
    paths: readonly string[],
    { createFunction }: Usage,
  ): boolean {
    const [condition, data, kind] = command.slice(Math.max(0, index - 4)).map(({ name }) => name);
    const isTest = index >= 4 && /^(?:if|unless)$/.test(condition!) && data === 'data';
    if (!isTest || this.body.includes('$(')) return false;
    const target = this.arguments[index - 1];
    if (command === this.commands.at(-1) && index === command.length - 1) {
      // `if function` needs a command that follows. Here, the test itself is the result.
      const isNegated = condition === 'unless';
      const lines = paths.map((path) => {
        const test = `execute if data ${kind} ${target} ${path} run return`;
        return `${test} ${isNegated ? 'fail' : `run execute if data ${kind} ${target} ${path}`}`;
      });
      const id = createFunction([...lines, `return ${isNegated ? '1' : 'fail'}`]);
      [this.arguments[index - 4], this.arguments[index - 3]] = ['run', 'function'];
      [this.arguments[index - 2], this.arguments[index - 1]] = [undefined, id];
      return true;
    }
    const id = createFunction([
      ...paths.map((path) => `execute if data ${kind} ${target} ${path} run return 1`),
      'return 0',
    ]);
    [this.arguments[index - 3], this.arguments[index - 2]] = ['function', undefined];
    this.arguments[index - 1] = id;
    return true;
  }

  /** Writes an object that was split by merging it into the object around it. */
  private writeParts(command: ParsedCommand, paths: readonly string[], usage: Usage): boolean {
    const operation = command[5]?.name;
    const [, parent, key] =
      /^(.+)\.([a-zA-Z]+|"[^"]+"|'[^']+')$/.exec(this.textOf(command[4])) ?? [];
    const isWritten = /^(?:set|merge)$/.test(operation ?? '') && command[6]?.name === 'value';
    if (!isWritten || parent === undefined) return false;
    const [, , kind, target, , , , value] = command.map((part) => this.textOf(part));
    const before = `data modify ${kind} ${target} ${parent} merge value {${key}:${value}}`;
    const attempt = collectReports(usage);
    const merged = this.editor.editCommandLine(before, attempt.usage, this.self);
    if (attempt.hasProblem() || merged === before) return false;
    attempt.report();
    this.changesItself = operation === 'set';
    this.instead = (name) => [
      ...(operation === 'set' ? paths.map((path) => `data remove ${kind} ${name} ${path}`) : []),
      merged.replace(`${kind} ${this.arguments[3]} `, () => `${kind} ${name} `),
    ];
    return true;
  }

  /** Replaces `data modify ... set from` if the copied list was split into several properties. */
  private splitCopy(
    command: ParsedCommand,
    index: number,
    entries: readonly string[],
    emptyEntry: DataValue = {},
  ): boolean {
    const from = command.findIndex(({ parser, name }) => !parser && name === 'from');
    const isCopy =
      command[0]?.name === 'data' &&
      command[5]?.name === 'set' &&
      from === 6 &&
      command.length === 10 &&
      this.canBecomeSeveral(command);
    if (!isCopy || (index !== 4 && index !== 9)) return false;
    if (index === 4) this.targetEntries = entries;
    else this.sourceEntries = entries;
    const empty = stringifySnbt(entries.map(() => emptyEntry));
    this.instead = (target) => {
      const [, , kind, , targetPath, , , sourceKind, source, sourcePath] = this.arguments;
      const { targetEntries, sourceEntries } = this;
      const start = targetEntries
        ? targetEntries.map((entry) => `data remove ${kind} ${target} ${entry}`)
        : [`data modify ${kind} ${target} ${targetPath} set value ${empty}`];
      return [
        ...start,
        ...entries.map(
          (_, position) =>
            `data modify ${kind} ${target} ${targetEntries?.[position] ?? `${targetPath}[${position}]`} set from ${sourceKind} ${source} ${sourceEntries?.[position] ?? `${sourcePath}[${position}]`}`,
        ),
      ];
    };
    return true;
  }

  /**
   * Adds the entries that a list such as `Inventory` lost: to copies of the whole list, and to
   * tests for an entry. Returns whether the path disappears.
   */
  private editMoved(command: ParsedCommand, index: number, path: string, usage: Usage): boolean {
    const [list, entry, ...rest] = parseDataPath(path) ?? [];
    if (list?.kind !== 'key' || this.storage) return false;
    const moved = this.editor.movedEntries(list.key, this.places);
    if (moved.length === 0) return false;
    if (!entry) {
      const isCopy =
        index === 9 && this.textOf(command[5]) === 'set' && this.textOf(command[6]) === 'from';
      if (isCopy) this.copyMoved(command, moved, usage);
      return false;
    }
    const filter = readFilter(entry);
    const keyword = this.textOf(command[index - 4]);
    if (!filter || rest.length > 0 || !/^(?:if|unless)$/.test(keyword)) return false;
    const predicate = this.editor.createEntryTest(list.key, filter, moved, usage);
    if (predicate === undefined) return false;
    const selector = this.arguments[index - 1]!;
    if (!selector.startsWith('@')) return false;
    // `if data entity @s Inventory[{...}]` becomes `if entity @s[predicate=...]`.
    this.arguments[index - 1] = withPredicates(selector, [predicate]);
    this.arguments[index - 3] = undefined;
    return true;
  }

  private copyMoved(command: ParsedCommand, moved: readonly MovedEntry[], usage: Usage): void {
    if (!this.canBecomeSeveral(command)) {
      usage.report.unsupported(
        `\`${this.textOf(command[9])}\` no longer contains everything that this command used to copy. Copy these as well: ${moved.map(({ path }) => `\`${path}\``).join(', ')}.`,
      );
      return;
    }
    this.instead = (target) => {
      const [, , kind, , path] = this.arguments;
      const source = `${this.arguments[7]} ${this.arguments[8]}`;
      const copy = `data modify ${kind} ${target} ${path}`;
      return [
        this.render(command, target),
        ...moved.flatMap((entry) => {
          const condition = `execute if data ${source} ${entry.path} run ${copy}`;
          return [
            `${condition} append value ${stringifySnbt(entry.identity)}`,
            `${condition}[-1] merge from ${source} ${entry.path}`,
          ];
        }),
      ];
    };
  }

  /** `data modify ... set string` copies text, which can have become data. */
  private readText(
    command: ParsedCommand,
    index: number,
    places: readonly DataPlace[],
    { report }: Usage,
  ): void {
    const place = this.editor.schema.anyOf(places);
    if (!place || !this.editor.isUnwrapped(place)) return;
    if (command.length === index + 1) this.arguments[index - 3] = 'from';
    else {
      report.unsupported(
        'This text is stored as data now, so the command can no longer read a part of it. Store the part that you need in `custom_data` or a storage instead.',
      );
    }
  }

  /**
   * Converts the value of `data modify ... <path> set value <value>` together with the path.
   * Returns false if that is not possible, so the command has to stay as it is.
   */
  private replaceValue(
    command: ParsedCommand,
    index: number,
    convert: NonNullable<EditedPath['convertValue']>,
  ): boolean {
    const argument = command.slice(index + 1).find(({ parser }) => parser === 'minecraft:nbt_tag');
    if (!argument) return true;
    const operation = command[index + 1]!.name;
    const text = this.textOf(argument);
    const value = tryParseSnbt(text);
    if (value === undefined) return true;
    const before = stringifySnbt(value);
    const isListItem = LIST_OPERATION.test(operation);
    const converted = convert(value, isListItem);
    if (converted?.isRemoval && command === this.commands.at(-1)) {
      const kind = command[2]!.name;
      const { path } = converted;
      this.instead = (target) => [`data remove ${kind} ${target} ${path}`];
      return true;
    }
    const isMisplaced = converted?.path !== undefined && operation !== 'set';
    if (!converted || isMisplaced || (converted.isMerged && operation === 'insert')) {
      // Otherwise the path would fit but the value would not.
      this.replacement = { value: text, isMerged: false };
      return false;
    }
    const after = stringifySnbt(converted.value);
    this.replacement = {
      value: before === after ? text : after,
      isMerged: converted.isMerged ?? false,
      ...(converted.path !== undefined && { path: converted.path }),
    };
    return true;
  }

  private editStorageText(
    text: string,
    { id, path }: { id: string; path: PlainPath },
    usage: Usage,
  ): string {
    const value = tryParseSnbt(text);
    if (value === undefined) return text;
    this.observeItems(value, id, path);
    const before = stringifySnbt(value);
    const after = stringifySnbt(this.editor.editStorageData(value, id, path, usage));
    return before === after ? text : after;
  }

  /** Items that are written into a storage tell what it contains, like copies do. */
  private observeItems(value: DataValue, storage: string, path: PlainPath): void {
    if (Array.isArray(value)) {
      for (const item of value) this.observeItems(item, storage, [...path, 0]);
    } else if (isObject(value)) {
      if (isItemStack(value, this.editor.hasComponents)) {
        const source = { places: [this.editor.itemStack], path: [] };
        this.editor.storages.addCopy({ storage, path }, source);
        return;
      }
      for (const [key, child] of Object.entries(value)) {
        if (child !== undefined) this.observeItems(child, storage, [...path, key]);
      }
    }
  }

  private observeCopy(command: ParsedCommand): void {
    const { storages, schema } = this.editor;
    const copy = readCopy(
      command,
      (argument) => this.textOf(argument),
      (kind, id) => {
        if (kind === 'entity') return this.editor.entityPlace(id, this.self);
        return kind === 'block' ? schema.placeOf('minecraft:block_entity') : undefined;
      },
    );
    if (copy) storages.addCopy(copy.target, copy.source);
  }

  private textOf(argument: ParsedArgument | undefined): string {
    return argument ? this.body.slice(argument.start, argument.end) : '';
  }
}

interface Replacement {
  value: string;
  /** Whether the value is merged into an object instead of added to a list. */
  isMerged: boolean;
  path?: string;
}

const LIST_OPERATION = /^(?:append|prepend|insert)$/;

/** What a command does with a path. */
interface PathUse {
  storage?: string | undefined;
  /** Whether a macro reads the values in it. */
  isMacroSource?: boolean;
  /** Whether it only matters that the path exists. */
  isTest?: boolean;
  /** Whether the command only tests or removes the data. */
  readsNothing?: boolean;
  /** Whether several commands can replace the one with the path. */
  canSplit?: boolean;
  /** Whether the command contains the new value at the path. */
  writesValue?: boolean;
}

interface SeveralPaths {
  paths: readonly string[];
  /** Whether all of them together replace the old path. Otherwise, only one of them exists. */
  areParts: boolean;
  /** Whether the old value is the last key of these paths. */
  isKey?: boolean | undefined;
  /** What is different if commands can use the paths. */
  difference?: string | undefined;
  advice: string | undefined;
}

function severalPaths(known: FoundPath | undefined): SeveralPaths | undefined {
  const paths = known?.parts ?? known?.candidates;
  if (!paths || paths.length === 0) return undefined;
  const { isKey, difference, advice } = known ?? {};
  return { paths, areParts: known?.parts !== undefined, isKey, difference, advice };
}

interface EditedPath {
  path: string;
  /** What a split list contained where there is no property now. */
  emptyEntry?: DataValue | undefined;
  /** What the path leads to, in the format of the source version. */
  places: readonly DataPlace[];
  /** How the value changed, if the path did not. */
  valueChange?: ValueChange;
  /** Converts a value that is written to the path. Reports values without a new form. */
  convertValue?(
    value: DataValue,
    isListItem: boolean,
  ):
    | {
        value: DataValue;
        isMerged?: boolean;
        isRemoval?: boolean;
        path?: string;
      }
    | undefined;
  /** The new paths of the entries of a list, if the path leads to one that was split. */
  entries?: readonly string[];
  /** The paths to choose from, or to all parts of what was split. */
  several?: SeveralPaths;
  /** What surrounds the data at the path. */
  parents?: readonly Parent[];
  /** Whether the path has no new form. This was reported. */
  isUnsupported?: boolean;
}

/** Adds the beginning of a path to everything that was found out about the rest of it. */
function prefixPaths(edited: EditedPath, prefix: string): EditedPath {
  const { entries, several, convertValue } = edited;
  return {
    ...edited,
    path: prefix + edited.path,
    ...(entries && { entries: entries.map((entry) => prefix + entry) }),
    ...(several && { several: { ...several, paths: several.paths.map((path) => prefix + path) } }),
    ...(convertValue && {
      convertValue: (value, isListItem) => movePath(convertValue(value, isListItem), prefix),
    }),
  };
}

/** A converted value can belong to another path, which begins like the original one. */
function movePath<Result extends { path?: string }>(
  result: Result | undefined,
  prefix: string,
): Result | undefined {
  return result?.path === undefined ? result : { ...result, path: prefix + result.path };
}

/**
 * Returns a test of the surrounding object: `tag{display:{Name:"a"}}` for `tag.display{Name:"a"}`.
 * Its conversion can split the property.
 */
function testParent(path: string): string | undefined {
  const steps = parseDataPath(path);
  const [parent, key, filter] = steps?.slice(-3) ?? [];
  if (!parent || key?.kind !== 'key' || filter?.kind !== 'filter') return undefined;
  const end = path.length - filter.filter.length - key.text.length;
  return path.slice(-filter.filter.length) === filter.filter
    ? `${path.slice(0, end).replace(/\.$/, '')}{${key.text}:${filter.filter}}`
    : undefined;
}

const isComponentKey = (key: string) => key.startsWith('minecraft:');

/** Whether an unknown object can only be an item, because of the next steps of a path. */
function isItemPath(steps: readonly PathStep[], position: number, isStorage: boolean): boolean {
  const [step, next] = [steps[position], steps[position + 1]];
  if (position === 0 || step?.kind !== 'key') return false;
  // No other object has components with a namespace.
  if (step.key === 'components' && next?.kind === 'key') return isComponentKey(next.key);
  if (step.key === 'components' && next?.kind === 'filter') {
    return Object.keys(readFilter(next) ?? {}).some(isComponentKey);
  }
  if (step.key === 'tag' && next?.kind === 'key') return !isStorage || isItemProperty(next.key);
  if (step.key === 'tag' && next?.kind === 'filter') {
    return Object.keys(readFilter(next) ?? {}).some(isItemProperty);
  }
  const previous = steps[position - 1]!;
  return (
    !isStorage &&
    step.key === 'Count' &&
    (previous.kind === 'index' || (previous.kind === 'key' && previous.text.includes('$(')))
  );
}

/** Pads `HandItems[1]`, so that the position tells the conversion what the entry means. */
function withPosition(steps: readonly PathStep[], length: number): PathStep[] | undefined {
  const [list, entry, ...rest] = steps;
  if (!list || entry?.kind !== 'index' || !/^-?\d+$/.test(entry.text)) return undefined;
  const index = Number(entry.text);
  const position = index < 0 ? index + length : index;
  if (position < 0 || position >= length) return undefined;
  return [list, { ...entry, position }, ...rest];
}

/** Components can be written with quotes and a namespace, which do not matter for known paths. */
function renderPlain(steps: readonly PathStep[]): string {
  return renderSteps(
    steps.map((step) =>
      step.kind === 'key' && isComponentKey(step.key)
        ? { ...step, text: withoutDefaultNamespace(step.key) }
        : step,
    ),
  );
}

function renderSteps(steps: readonly PathStep[]): string {
  return steps
    .map((step, index) => {
      if (step.kind === 'key') return (index > 0 ? '.' : '') + step.text;
      return step.kind === 'index' ? `[${step.text}]` : step.filter;
    })
    .join('');
}

/** Notices whether something was reported as unsupported. */
function trackProblems(usage: Usage): { usage: Usage; hasProblem: () => boolean } {
  let hasProblem = false;
  const report: Reporter = {
    ...usage.report,
    unsupported(message) {
      hasProblem = true;
      usage.report.unsupported(message);
    },
  };
  // A doubt does not mean that the rest could not be converted.
  const onDoubt = usage.onDoubt ?? usage.report.unsupported;
  return { usage: { ...usage, report, onDoubt }, hasProblem: () => hasProblem };
}

/** Holds back what is reported until the attempt turns out to be useful. */
function collectReports(usage: Usage) {
  const reports: [severity: keyof Reporter, message: string][] = [];
  const collect = (severity: keyof Reporter) => (message: string) =>
    void reports.push([severity, message]);
  return {
    usage: {
      ...usage,
      report: {
        info: collect('info'),
        repaired: collect('repaired'),
        warning: collect('warning'),
        unsupported: collect('unsupported'),
        error: collect('error'),
      },
    },
    hasProblem: () => reports.some(([severity]) => /unsupported|error/.test(severity)),
    report: () => {
      for (const [severity, message] of reports) usage.report[severity](message);
    },
  };
}

/** Predicates compare their data. Everywhere else, the game stores it. */
/** Combines two tests of the same entity, unless both contain different values for something. */
function mergeTests(first: DataObject, second: DataObject): DataObject | undefined {
  const merged = { ...first };
  for (const [key, value] of Object.entries(second)) {
    const other = merged[key];
    if (other === undefined || other === value) merged[key] = value;
    else {
      const both = isObject(other) && isObject(value) ? mergeTests(other, value) : undefined;
      if (!both) return undefined;
      merged[key] = both;
    }
  }
  return merged;
}

function isInPredicate({ parents }: Usage): boolean {
  return parents.at(-1)?.types.some((name) => /Predicate$/.test(name)) ?? false;
}

/** Properties of items that nothing else has, as in `{tag:{CustomModelData:1}}`. */
const isItemProperty = (key: string) =>
  /^(?:AttributeModifiers|BlockEntityTag|CustomModelData|CustomPotionEffects|Damage|Enchantments|EntityTag|HideFlags|RepairCost|SkullOwner|StoredEnchantments|Unbreakable|display)$/.test(
    key,
  );

/** Objects in the data of an author that can only be items. */
function isItemStack(value: DataObject, hasComponents: boolean): boolean {
  const hasId = typeof value.id === 'string' || value.id instanceof Literal;
  // Since 1.20.5, nothing but the lower case tells `{id:"stick",count:1}` from data of the author.
  const isCounted = value.count instanceof Literal || typeof value.count === 'number';
  const isPlain = Object.keys(value).every((key) => /^(?:id|count|components|Slot)$/.test(key));
  if (hasComponents && hasId && isCounted && isPlain) return true;
  const hasCount = value.Count instanceof Literal || typeof value.Count === 'number';
  if (hasId && (hasCount || isObject(value.tag))) return true;
  const { components } = value;
  if (isObject(components) && Object.keys(components).some((key) => /^!?minecraft:/.test(key))) {
    return true;
  }
  const isOnlyItem = Object.keys(value).every((key) => /^(?:id|Count|tag|Slot)$/.test(key));
  return isOnlyItem && isObject(value.tag) && Object.keys(value.tag).some(isItemProperty);
}

/** Whether a command changes the data at a path instead of reading it. */
function writesPath(command: ParsedCommand, index: number): boolean {
  const isTarget = /^(?:set|merge|append|prepend|insert)$/.test(command[index + 1]?.name ?? '');
  return isTarget || command.some(({ parser, name }) => !parser && name === 'store');
}

/** `data remove` and `execute if data` work with any value. */
function isRemoved(command: ParsedCommand): boolean {
  return command.some(({ parser, name }) => !parser && /^(?:remove|if|unless)$/.test(name));
}

function convertSnbt(text: string, change: ValueChange, usage: Usage): string {
  const value = tryParseSnbt(text);
  const converted = value === undefined ? undefined : change.convert(value, usage);
  if (converted === undefined) {
    usage.report.unsupported(change.advice ?? 'The game does not accept this value anymore.');
    return text;
  }
  const updated = stringifySnbt(converted);
  return updated === stringifySnbt(value!) ? text : updated;
}

/** The storage that a text component such as `{"nbt": "a", "storage": "b:c"}` refers to. */
function storageOf({ type, scope }: DataPlace): string | undefined {
  if (type.kind !== 'dispatcher' || type.table !== 'minecraft:storage') return undefined;
  const component = scope.objects.at(-1);
  const id = component?.storage ?? component?.source;
  return typeof id === 'string' ? id : undefined;
}

function readRegistry(
  parser: string,
  name: string,
  { registry }: ParsedArgument['properties'],
): string | undefined {
  if (typeof registry === 'string') return registry.replace(/^minecraft:/, '');
  return parser.startsWith('minecraft:resource') ? REGISTRY_OF_ARGUMENT[name] : undefined;
}

function withoutRepetitions(values: DataValue[]): DataValue[] {
  const known = new Set<string>();
  return values.filter((value) => {
    const id = isObject(value) ? value.id : value;
    const name = withoutDefaultNamespace(String(id));
    return !known.has(name) && known.add(name);
  });
}
