import { splitLine } from '../../formats/command.ts';
import { type DataObject, type DataValue, isObject, renameKey } from '../../formats/data.ts';
import { mapFunctionCommands } from '../../formats/function-file.ts';
import type { ParsedArgument, ParsedCommand } from '../../formats/grammar/command-grammar.ts';
import { parseSnbt, stringifySnbt } from '../../formats/snbt.ts';
import { DataSyntaxError } from '../../formats/text-scanner.ts';
import { currentDirectoryName } from '../../minecraft/registries.ts';
import type { DataPlace, DataSchema, TypedValue } from '../../minecraft/schema/data-schema.ts';
import { schemaOf } from '../../minecraft/schema/official-schema.ts';
import {
  type BracketEntry,
  parseEmbeddedData,
  parseStructuredArgument,
  renderStructuredArgument,
} from '../command-argument.ts';
import type { PatchContext, Reporter, ResourceFile } from '../patch-context.ts';
import { type PathStep, parseDataPath, renderDataPath, renderKey } from './data-path.ts';

/** How data is used at the current position. */
export interface Usage {
  report: Reporter;
  /** Whether the data is only compared with something, as in `@e[nbt={...}]`. */
  isPattern: boolean;
}

/** The types of every possibility. Usually there is only one. */
export type Alternatives = readonly (readonly string[])[];

/** What happens at the typed parts of a datapack. */
export interface Edits {
  /** Modifies an object that the game defines. Its content was visited before. */
  object(value: DataObject, alternatives: Alternatives, usage: Usage): void;
  /** Returns the new name of a property that a data path refers to. */
  pathKey(key: string, owners: Alternatives, usage: Usage): string;
  /** Returns the new identifier of a reference. Tags belong to registries such as `tags/item`. */
  id(registry: string, id: string, usage: Usage): string;
}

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
  'minecraft:loot_modifier': 'item_modifier',
  'minecraft:loot_predicate': 'predicate',
  'minecraft:loot_table': 'loot_table',
};

const TEXT = '::java::util::text::Text';
const COMPONENTS = '::java::world::component::DataComponentPatch';

/** Visits everything in a datapack whose meaning is known, wherever it is written. */
export class TypedEditor {
  private readonly context: PatchContext;
  readonly schema: DataSchema;
  private readonly edits: Edits;

  constructor(context: PatchContext, edits: Edits) {
    this.context = context;
    this.schema = schemaOf(context.versions.from);
    this.edits = edits;
  }

  editFile(file: ResourceFile): void {
    if (file.path.endsWith('.mcfunction')) this.editFunction(file);
    else if (file.path.endsWith('.json')) this.editJson(file);
  }

  private editFunction({ path }: ResourceFile): void {
    const source = this.context.readText(path);
    const [format] = [this.context.sourceFormat].flat();
    const updated = mapFunctionCommands(
      source,
      ({ text, line }) =>
        this.editCommandLine(text, {
          report: this.context.reportAt(path, line),
          isPattern: false,
        }),
      // Minecraft 1.20.2 introduced `\` at the end of a line.
      { joinsLines: format! >= 18 },
    );
    if (updated !== source) this.context.writeText(path, updated);
  }

  private editJson({ path, registry }: ResourceFile): void {
    const json = this.context.readJson(path);
    if (json === undefined) return;
    const usage = { report: this.context.reportAt(path), isPattern: false };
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
      json[key] = entries.map((entry) => {
        if (typeof entry === 'string') return this.editId(registry, entry, usage);
        if (isObject(entry) && typeof entry.id === 'string') {
          entry.id = this.editId(registry, entry.id, usage);
        }
        return entry;
      });
    }
    return json;
  }

  // ---- Data ----

  editData(value: DataValue, place: DataPlace, usage: Usage): DataValue {
    return this.editTyped(this.schema.describe(value, place), usage);
  }

  private editTyped(typed: TypedValue, usage: Usage): DataValue {
    const { value, children, registry, holds } = typed;
    if (typed.isOpaque) return value;
    for (const [key, child] of children) {
      const updated = this.editTyped(child, usage);
      if (updated !== child.value) (value as Record<string | number, DataValue>)[key] = updated;
    }
    if (typeof value === 'string') {
      if (registry) return this.editId(registry, value, usage, typed.tags === 'implicit');
      return holds ? this.editText(value, holds, usage) : value;
    }
    if (isObject(value)) {
      for (const [key, keyRegistry] of typed.keyRegistries ?? []) {
        const updated = this.editId(keyRegistry, key, usage);
        if (updated !== key) renameKey(value, key, updated);
      }
      this.edits.object(value, typed.alternatives ?? [typed.types], usage);
    }
    return value;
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
    usage: Usage,
  ): string {
    switch (format) {
      case 'command':
        return this.editCommandLine(text, usage);
      case 'snbt':
        return place ? this.editEmbedded(text, place, { ...usage, isPattern: true }) : text;
      case 'data-path':
        return place ? this.editPath(text, [place], usage).path : text;
      case 'text-component':
        return this.editEmbedded(text, this.schema.placeOfType(TEXT), usage);
      case 'selector':
        return this.editSelector(text, usage);
    }
  }

  /** Edits JSON or SNBT that is written as text. Unchanged text keeps its formatting. */
  editEmbedded(text: string, place: DataPlace | undefined, usage: Usage): string {
    const data = place && parseEmbeddedData(text);
    if (!data) return text;
    const before = data.stringify(data.value);
    const after = data.stringify(this.editData(data.value, place, usage));
    return before === after ? text : after;
  }

  /** Returns the new path and the places it leads to. */
  editPath(
    path: string,
    start: readonly DataPlace[],
    usage: Usage,
  ): { path: string; places: readonly DataPlace[] } {
    const steps = parseDataPath(path);
    if (!steps) return { path, places: [] };
    let places = start;
    const pattern = { ...usage, isPattern: true };
    const updated = steps.map((step): PathStep => {
      if (step.kind === 'key') {
        const next = this.schema.follow(places, step.key);
        places = next.places;
        if (next.owners.length === 0) return step;
        const key = this.edits.pathKey(step.key, next.owners, usage);
        return key === step.key ? step : { ...step, key, text: renderKey(key, step.text) };
      }
      if (step.kind === 'index') places = this.schema.follow(places, 0).places;
      const [place] = places;
      return step.filter === undefined || !place
        ? step
        : { ...step, filter: this.editEmbedded(step.filter, place, pattern) };
    });
    return { path: renderDataPath(path, steps, updated), places };
  }

  // ---- Commands ----

  /** Edits a command chain. Text that is not a valid command stays as it is. */
  editCommandLine(line: string, usage: Usage): string {
    const { prefix, body, suffix } = splitLine(line);
    for (const grammar of this.context.grammars) {
      const commands = grammar.tryParse(body);
      if (!commands) continue;
      const editor = new ChainEditor(body, this);
      let result = '';
      let position = 0;
      for (const command of commands) {
        command.forEach((argument, index) => {
          result += body.slice(position, argument.start) + editor.edit(command, index, usage);
          position = argument.end;
        });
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
    const isPlayer = /^@[apr]$/.test(head) || !head.startsWith('@');
    return isPlayer && this.schema.hasEntry('minecraft:entity', 'player')
      ? this.schema.placeOf('minecraft:entity', 'player')
      : this.schema.placeOf('minecraft:entity');
  }

  editSelector(text: string, usage: Usage): string {
    if (!text.startsWith('@')) return text;
    const selector = parseStructuredArgument(text);
    for (const entry of selector.brackets ?? []) {
      const [, negation, value] = /^(\s*!?\s*)([\s\S]*)$/.exec(entry.value) as unknown as string[];
      const edited = this.editCondition(entry.key.trim(), value!, text, usage);
      entry.value = negation + edited;
    }
    return renderStructuredArgument(selector);
  }

  private editCondition(key: string, value: string, selector: string, usage: Usage): string {
    if (key === 'type') return this.editId('entity_type', value, usage);
    if (key === 'predicate') return this.editId('predicate', value, usage);
    if (key !== 'nbt') return value;
    return this.editEmbedded(value, this.entityPlace(selector), { ...usage, isPattern: true });
  }

  editItem(text: string, usage: Usage): string {
    const item = parseStructuredArgument(text);
    const id = item.head;
    if (/^#?[a-z0-9_]/.test(id)) item.head = this.editId('item', id, usage);
    item.data = this.editEmbedded(item.data, this.schema.placeOf('minecraft:item', id), usage);
    if (item.brackets) {
      item.brackets = usage.isPattern
        ? item.brackets.map((entry) => this.editComponentTest(entry, usage))
        : this.editComponents(item.brackets, usage);
    }
    return renderStructuredArgument(item);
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
    return Object.entries(components).flatMap(([key, value], index) => {
      if (value === undefined) return [];
      const separator = index === 0 ? '' : ',';
      const known = original.get(key);
      const text = stringifySnbt(value);
      if (known?.text === text) return [{ ...known.entry, separator }];
      const isRemoval = key.startsWith('!');
      return [{ separator, key, operator: isRemoval ? '' : '=', value: isRemoval ? '' : text }];
    });
  }

  private editComponentTest(entry: BracketEntry, usage: Usage): BracketEntry {
    const [, before, key, after] = /^(\s*!?)(.*?)(\s*)$/.exec(entry.key) as unknown as string[];
    const isPartial = entry.operator.includes('~');
    const registry = isPartial ? 'data_component_predicate_type' : 'data_component_type';
    const table = `minecraft:data_component${isPartial ? '_predicate' : ''}`;
    return {
      ...entry,
      key: before + this.editId(registry, key!, usage) + after,
      value: this.editSnbt(entry.value, this.schema.placeOf(table, key), usage),
    };
  }

  editBlock(text: string, usage: Usage): string {
    const block = parseStructuredArgument(text);
    const id = block.head;
    block.head = this.editId('block', id, usage);
    const place = this.schema.placeOf('minecraft:block', id.startsWith('#') ? undefined : id);
    block.data = this.editEmbedded(block.data, place, usage);
    return renderStructuredArgument(block);
  }

  editParticle(text: string, usage: Usage): string {
    const [id] = /^[^\s{]*/.exec(text)!;
    const options = text.slice(id.length);
    return (
      this.editId('particle_type', id, usage) +
      this.editEmbedded(options, this.schema.placeOf('minecraft:particle', id), usage)
    );
  }

  /** Like {@link editEmbedded}, but also for plain values such as `"text"`. */
  editSnbt(text: string, place: DataPlace | undefined, usage: Usage): string {
    if (/^\s*[{[]/.test(text)) return this.editEmbedded(text, place, usage);
    const value = place && tryParseSnbt(text);
    if (typeof value !== 'string') return text;
    const updated = this.editData(value, place!, usage);
    return updated === value ? text : stringifySnbt(updated);
  }
}

/** Edits the arguments of a command chain and remembers what they say about later arguments. */
class ChainEditor {
  private readonly body: string;
  private readonly editor: TypedEditor;
  /** What the next data or data path belongs to, e.g. the target of `data merge entity`. */
  private places: readonly DataPlace[] = [];
  /** The entity that executes the command, if the chain tells it. */
  private self: DataPlace | undefined;

  constructor(body: string, editor: TypedEditor) {
    this.body = body;
    this.editor = editor;
  }

  edit(command: ParsedCommand, index: number, usage: Usage): string {
    const { editor } = this;
    const { schema } = editor;
    const { parser, name, properties } = command[index]!;
    const text = this.textOf(command[index]);
    const before = this.textOf(command[index - 1]);
    switch (parser) {
      case undefined:
        if (text === 'on' && before !== 'store') this.self = undefined;
        return text;
      case 'minecraft:entity':
      case 'minecraft:score_holder':
      case 'minecraft:game_profile': {
        const place = editor.entityPlace(text, this.self);
        if (before === 'entity') this.places = [place];
        if (before === 'as') this.self = place;
        return editor.editSelector(text, usage);
      }
      case 'minecraft:block_pos':
        if (before === 'block') this.places = [schema.placeOf('minecraft:block_entity')];
        return text;
      case 'minecraft:item_stack':
        return editor.editItem(text, usage);
      case 'minecraft:item_predicate':
        return editor.editItem(text, { ...usage, isPattern: true });
      case 'minecraft:block_state':
        return editor.editBlock(text, usage);
      case 'minecraft:block_predicate':
        return editor.editBlock(text, { ...usage, isPattern: true });
      case 'minecraft:component':
        return editor.editEmbedded(text, schema.placeOfType(TEXT), usage);
      case 'minecraft:particle':
        return editor.editParticle(text, usage);
      case 'minecraft:nbt_path': {
        const { path, places } = editor.editPath(text, this.places, usage);
        this.places = places;
        return path;
      }
      case 'minecraft:nbt_compound_tag':
        return editor.editEmbedded(text, schema.anyOf(this.places), usage);
      case 'minecraft:nbt_tag': {
        const isListItem = command.some(
          (part) => !part.parser && /^(?:append|prepend|insert)$/.test(part.name),
        );
        const places = isListItem ? schema.follow(this.places, 0).places : this.places;
        return editor.editSnbt(text, schema.anyOf(places), usage);
      }
    }
    const resource = RESOURCE_OF_PARSER[parser];
    if (resource && text.startsWith('{')) {
      return editor.editEmbedded(text, schema.placeOf('minecraft:resource', resource), usage);
    }
    const registry =
      resource ?? REGISTRY_OF_PARSER[parser] ?? readRegistry(parser, name, properties);
    if (!registry) {
      // The source of the following path is a command storage, whose content is not known.
      if (before === 'storage') this.places = [];
      return text;
    }
    if (registry === 'entity_type') {
      const place = schema.placeOf('minecraft:entity', text);
      if (before === 'summon') [this.places, this.self] = [[place], place];
    }
    return editor.editId(registry, text, usage);
  }

  private textOf(argument: ParsedArgument | undefined): string {
    return argument ? this.body.slice(argument.start, argument.end) : '';
  }
}

function readRegistry(
  parser: string,
  name: string,
  { registry }: ParsedArgument['properties'],
): string | undefined {
  if (typeof registry === 'string') return registry.replace(/^minecraft:/, '');
  return parser.startsWith('minecraft:resource') ? REGISTRY_OF_ARGUMENT[name] : undefined;
}

function tryParseSnbt(text: string): DataValue | undefined {
  try {
    return parseSnbt(text.trim());
  } catch (error) {
    if (error instanceof DataSyntaxError) return undefined;
    throw error;
  }
}
