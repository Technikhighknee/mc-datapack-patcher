import {
  type Command,
  type DataObject,
  type DataValue,
  isObject,
  Literal,
  mapEmbeddedData,
  type Operation,
  parseStructuredArgument,
  type Reporter,
  renderStructuredArgument,
  updateCommands,
  updateJson,
  withNamespace,
  withoutDefaultNamespace,
} from '#patch-api';
import { findDataAccesses, mapPathFilters } from './data-access.ts';

/** Where a piece of JSON or SNBT was found, which decides how it must be interpreted. */
export interface Place {
  kind: 'entity' | 'block' | 'storage' | 'component' | 'other';
  /**
   * - `create`: describes a new entity or block completely.
   * - `update`: is merged into existing data.
   * - `match`: is compared with existing data.
   */
  mode: 'create' | 'update' | 'match';
  /** The entity type without the default namespace, if it is known. */
  entityType?: string;
  /** The component whose value this is. */
  component?: string;
  /** The data path that is written, for values of `/data modify`. */
  path?: string;
  /** Files hold plain JSON, which has no typed numbers or arrays. */
  isFile?: boolean;
}

export type UpdateData = (value: DataValue, place: Place, report: Reporter) => DataValue;

/**
 * Transforms game data wherever a datapack can contain it: in the arguments of commands, in JSON
 * files, in SNBT strings of predicates, and in selectors of text components.
 */
export function updateGameData(options: { title: string; update: UpdateData }): Operation {
  const updateDeep: UpdateData = (value, place, report) => {
    const update = (current: DataValue, currentPlace: Place) =>
      options.update(current, currentPlace, report);
    return updateSelectorsInText(update(value, place), update);
  };
  const inFiles = updateJson({
    title: options.title,
    in: undefined,
    update: (json, { report }) => {
      const place: Place = { kind: 'other', mode: 'create', isFile: true };
      return updateNbtStrings(updateDeep(json, place, report), (value, stringPlace) =>
        updateDeep(value, stringPlace, report),
      );
    },
  });
  const inCommands = updateCommands({
    title: options.title,
    update: (command, { report }) =>
      mapCommandData(command, (value, place) => updateDeep(value, place, report)),
  });
  return {
    title: options.title,
    apply(context) {
      inFiles.apply(context);
      inCommands.apply(context);
    },
  };
}

/** Transforms data written as text. Text that did not change or cannot be parsed is kept. */
export function mapDataText(text: string, update: (value: DataValue) => DataValue): string {
  // The list allows scalars such as `5` and `"text"`, which are not data on their own.
  const list = mapEmbeddedData(`[${text}]`, (value) =>
    Array.isArray(value) && value.length === 1 ? [update(value[0]!)] : value,
  );
  return list.slice(1, -1);
}

/** Parses JSON or SNBT, including scalars. Returns undefined if the text is neither. */
export function parseData(text: string): DataValue | undefined {
  let parsed: DataValue | undefined;
  mapDataText(text, (value) => {
    parsed = value;
    return value;
  });
  return parsed;
}

type UpdateValue = (value: DataValue, place: Place) => DataValue;

function mapCommandData(command: Command, update: UpdateValue): void {
  const name = withoutDefaultNamespace(command.name);
  const places = new Map<number, Place>();
  const paths = new Map<number, Place>();
  for (const access of findDataAccesses(command)) {
    const { kind, pathIndex, valueIndex } = access;
    const entityType = kind === 'entity' ? selectorType(access.target) : undefined;
    if (access.isMerge) {
      places.set(pathIndex, { kind, mode: 'update', entityType });
      continue;
    }
    const path = command.args[pathIndex] ?? '';
    const isRoot = path.startsWith('{') || kind === 'storage';
    paths.set(pathIndex, { kind: isRoot ? kind : 'other', mode: 'match' });
    if (valueIndex !== undefined) places.set(valueIndex, placeOfPath(kind, path));
  }
  if (name === 'summon') {
    const entityType = withoutDefaultNamespace(command.args[0] ?? '');
    places.set(4, { kind: 'entity', mode: 'create', entityType });
  }

  command.args = command.args.map((argument, index) => {
    if (index >= command.freeTextStart) return argument;
    if (argument.startsWith('@')) return mapSelectorData(argument, update);
    const place = places.get(index);
    if (place) return mapDataText(argument, (value) => update(value, place));
    const pathPlace = paths.get(index);
    if (pathPlace) {
      return mapPathFilters(argument, (filter) =>
        mapDataText(filter, (value) => update(value, pathPlace)),
      );
    }
    return mapStructuredData(argument, placeOfArgument(name, index, argument), update);
  });
}

/** Transforms `stick[component=...]`, `chest[...]{...}` and bare `{...}` or `[...]`. */
function mapStructuredData(argument: string, place: Place, update: UpdateValue): string {
  if (argument.startsWith('[')) return mapDataText(argument, (value) => update(value, place));
  const structured = parseStructuredArgument(argument);
  for (const entry of structured.brackets ?? []) {
    if (entry.operator.trim() !== '=') continue;
    const component = withNamespace(entry.key.trim());
    entry.value = mapDataText(entry.value, (value) =>
      update(value, { kind: 'component', mode: 'update', component }),
    );
  }
  if (structured.data !== '') {
    structured.data = mapDataText(structured.data, (value) => update(value, place));
  }
  return renderStructuredArgument(structured);
}

function placeOfArgument(command: string, index: number, argument: string): Place {
  const isBlockCommand = ['setblock', 'fill', 'clone', 'execute'].includes(command);
  if (!isBlockCommand || argument.startsWith('{')) return { kind: 'other', mode: 'create' };
  const isPlaced = (command === 'setblock' && index === 3) || (command === 'fill' && index === 6);
  return { kind: 'block', mode: isPlaced ? 'create' : 'match' };
}

function placeOfPath(target: 'entity' | 'block' | 'storage', path: string): Place {
  const place = { mode: 'update', path } as const;
  if (isCustomDataPath(path)) return { kind: 'storage', ...place };
  if (/(?:^|\.)(?:SpawnData|data)\.entity$|(?:^|\.)Passengers(?:\[-?\d*\])?$/.test(path)) {
    return { kind: 'entity', path, mode: 'create' };
  }
  const component = /(?:^|\.)components\.(?:"([^"]+)"|([a-z_]+))$/.exec(path);
  if (component) {
    return { kind: 'component', ...place, component: withNamespace(component[1] ?? component[2]!) };
  }
  if (target === 'storage' || path === '{}') return { kind: target, ...place };
  return { kind: 'other', ...place };
}

/** Transforms the `nbt` filters of a selector such as `@e[type=pig,nbt={...}]`. */
export function mapSelectorData(selector: string, update: UpdateValue): string {
  const structured = parseStructuredArgument(selector);
  const place: Place = { kind: 'entity', mode: 'match', entityType: selectorType(selector) };
  for (const entry of structured.brackets ?? []) {
    if (entry.key.trim() !== 'nbt') continue;
    const [, negation, data] = /^(!?)([\s\S]*)$/.exec(entry.value)!;
    entry.value = negation + mapDataText(data!, (value) => update(value, place));
  }
  return renderStructuredArgument(structured);
}

function selectorType(selector: string): string | undefined {
  const entries = parseStructuredArgument(selector).brackets ?? [];
  const type = entries.find((entry) => entry.key.trim() === 'type')?.value.trim();
  return type && /^[a-z0-9_:]+$/.test(type) ? withoutDefaultNamespace(type) : undefined;
}

/** Entity and block predicates in JSON files hold NBT as a string. */
function updateNbtStrings(json: DataValue, update: UpdateValue): DataValue {
  return visitGameObjects(json, false, (object) => {
    if (typeof object.nbt !== 'string' || !object.nbt.startsWith('{')) return;
    const isBlock = 'blocks' in object || 'state' in object;
    const place: Place = { kind: isBlock ? 'block' : 'entity', mode: 'match' };
    object.nbt = mapDataText(object.nbt, (value) => update(value, place));
  });
}

function updateSelectorsInText(value: DataValue, update: UpdateValue): DataValue {
  const updateSelector = (object: DataObject, key: string) => {
    const selector = object[key];
    if (typeof selector === 'string' && selector.startsWith('@')) {
      object[key] = mapSelectorData(selector, update);
    }
  };
  return visitGameObjects(value, false, (object) => {
    updateSelector(object, 'selector');
    if (typeof object.nbt === 'string') updateSelector(object, 'entity');
    if (isObject(object.score)) updateSelector(object.score, 'name');
  });
}

/** Properties that hold a whole entity, e.g. in spawners, items and riding entities. */
const ENTITY_PROPERTIES = new Set([
  'Entity',
  'Passengers',
  'entity',
  'entity_data',
  'minecraft:entity_data',
]);

export function isCustomData(component: string): boolean {
  return withNamespace(component) === 'minecraft:custom_data';
}

/** Data below such a path has no format defined by the game. */
export function isCustomDataPath(path: string): boolean {
  return /custom_data\b|^data(?![a-zA-Z_]|\.entity\b)/.test(path);
}

/**
 * Visits every object whose format is defined by the game, innermost first. Custom data of
 * authors is skipped because its properties can have any meaning.
 */
export function visitGameObjects(
  value: DataValue,
  isEntity: boolean,
  // biome-ignore lint/suspicious/noConfusingVoidType: visitors that only mutate return nothing
  visit: (object: DataObject, isEntity: boolean, property?: string) => DataValue | void,
  /** The property that holds the value, for nested objects. */
  property?: string,
): DataValue {
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      value[index] = visitGameObjects(item, isEntity, visit, property);
    });
    return value;
  }
  if (!isObject(value)) return value;
  for (const [key, child] of Object.entries(value)) {
    if (child === undefined || isCustomData(key) || (isEntity && key === 'data')) continue;
    value[key] = visitGameObjects(child, ENTITY_PROPERTIES.has(key), visit, key);
  }
  return visit(value, isEntity, property) ?? value;
}

/** Whether a value is `true`, `1` or `1b`. Undefined if it is only known when a macro runs. */
export function asBoolean(value: DataValue | undefined): boolean | undefined {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  if (!(value instanceof Literal) || value.text.includes('$')) return undefined;
  return Number.parseFloat(value.text) !== 0;
}
