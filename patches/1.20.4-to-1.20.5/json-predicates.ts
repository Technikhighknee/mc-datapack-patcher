import { type DataObject, type DataValue, isObject, isSameId, type Reporter } from '#patch-api';
import { convertFilterText } from './game-data.ts';
import { currentItemId, currentItemTag } from './identifiers.ts';
import { convertTagTests } from './item-predicates.ts';
import { parseData, stringifySnbt, toJson } from './snbt.ts';

/** Properties of advancements and predicates that hold item predicates. */
const ITEM_PROPERTIES = new Set([
  'chest',
  'feet',
  'head',
  'ingredients',
  'item',
  'items',
  'legs',
  'mainhand',
  'offhand',
  'rod',
]);

/** Converts all predicates in a JSON file. */
export function convertPredicates(value: DataValue, report: Reporter, property = ''): DataValue {
  if (Array.isArray(value)) {
    return value.map((item) => convertPredicates(item, report, property));
  }
  if (!isObject(value)) return value;
  if (ITEM_PROPERTIES.has(property)) return convertItemPredicate(value, report);
  if (property === 'block') return convertTaggable(value, 'blocks', 'blocks', report);
  if (property === 'fluid') return convertTaggable(value, 'fluid', 'fluids', report);

  const isItemMatch = isSameId(value.condition, 'match_tool');
  for (const [key, child] of Object.entries(value)) {
    if (child === undefined) continue;
    const childProperty = isItemMatch && key === 'predicate' ? 'item' : key;
    value[key] = convertPredicates(child, report, childProperty);
  }
  renameLocationProperties(value);
  // An older sub-predicate that accepted every entity and never had an effect.
  if (isObject(value.type_specific) && value.type_specific.type === 'any') {
    delete value.type_specific;
  }
  if (typeof value.nbt === 'string' && !isDisplayedPath(value)) {
    value.nbt = convertFilterText(value.nbt, { report });
  }
  return value;
}

/** Text components also have a property `nbt`, which holds a data path. */
function isDisplayedPath(object: DataObject): boolean {
  return ['entity', 'block', 'storage'].some((source) => typeof object[source] === 'string');
}

function renameLocationProperties(location: DataObject): void {
  if (typeof location.biome === 'string') {
    location.biomes = location.biome;
    delete location.biome;
  }
  // Loot functions and structure sets use the same word for other things.
  if (typeof location.structure === 'string' && !('function' in location)) {
    location.structures = location.structure;
    delete location.structure;
  }
}

/** Converts block and fluid predicates, whose `tag` is now part of the list of identifiers. */
function convertTaggable(
  predicate: DataObject,
  property: string,
  newProperty: string,
  report: Reporter,
): DataObject {
  const ids = predicate[property];
  const { tag } = predicate;
  if (ids !== undefined && tag !== undefined) {
    reportTagAndIds(report);
    return predicate;
  }
  const { [property]: _ids, tag: _tag, ...rest } = predicate;
  const selected = typeof tag === 'string' ? `#${tag}` : ids;
  const converted: DataObject =
    selected === undefined ? rest : { [newProperty]: selected, ...rest };
  if (typeof converted.nbt === 'string') {
    converted.nbt = convertFilterText(converted.nbt, { report });
  }
  return converted;
}

function reportTagAndIds(report: Reporter): void {
  report.unsupported(
    'This predicate requires both a tag and a list of identifiers, which is no longer possible. Create a tag for the common entries.',
  );
}

const SUB_PREDICATES: [property: string, predicate: string][] = [
  ['enchantments', 'enchantments'],
  ['stored_enchantments', 'stored_enchantments'],
  ['potion', 'potion_contents'],
];

/** Converts `tag`, `nbt` and other tests of an item predicate. */
export function convertItemPredicate(predicate: DataObject, report: Reporter): DataObject {
  const { items, tag, count, durability, nbt, enchantments, stored_enchantments, potion, ...rest } =
    predicate;
  if (items !== undefined && tag !== undefined) {
    reportTagAndIds(report);
    return predicate;
  }
  const converted: DataObject = {};
  if (typeof tag === 'string') converted.items = `#${currentItemTag(tag)}`;
  else if (Array.isArray(items)) {
    converted.items = items.map((item) => (typeof item === 'string' ? currentItemId(item) : item));
  } else if (items !== undefined) converted.items = items;
  if (count !== undefined) converted.count = count;

  const predicates: DataObject = {};
  if (durability !== undefined) predicates['minecraft:damage'] = { durability };
  const old = { enchantments, stored_enchantments, potion };
  for (const [property, name] of SUB_PREDICATES) {
    const value = old[property as keyof typeof old];
    const isEmpty = value === undefined || (Array.isArray(value) && value.length === 0);
    if (!isEmpty) predicates[`minecraft:${name}`] = value;
  }
  const components: DataObject = {};
  if (typeof nbt === 'string') {
    const data = parseData(nbt);
    if (!isObject(data)) {
      report.unsupported('The item data in `nbt` cannot be read. Use `predicates` instead.');
      return predicate;
    }
    addTagTests(data, singleItem(converted.items), { components, predicates }, report);
  }
  if (Object.keys(components).length > 0) converted.components = components;
  if (Object.keys(predicates).length > 0) converted.predicates = predicates;
  return Object.assign(converted, rest);
}

function singleItem(items: DataValue | undefined): string | undefined {
  const [item, ...others] = Array.isArray(items) ? items : [];
  return typeof item === 'string' && others.length === 0 ? item : undefined;
}

function addTagTests(
  tag: DataObject,
  item: string | undefined,
  { components, predicates }: Record<'components' | 'predicates', DataObject>,
  report: Reporter,
): void {
  const { exact, partial, existing, excluded } = convertTagTests(tag, item, { report });
  for (const [id, value] of Object.entries(partial)) {
    const other = predicates[id];
    if (id === 'minecraft:custom_data') {
      // The string keeps the types of numbers, which JSON cannot express.
      predicates[id] = stringifySnbt(value!);
    } else if (Array.isArray(other) && Array.isArray(value)) {
      predicates[id] = [...other, ...value.map(toJson)];
    } else {
      predicates[id] = toJson(value!);
    }
  }
  for (const [id, value] of Object.entries(exact)) components[id] = toJson(value!);
  if (existing.includes('minecraft:unbreakable')) {
    report.warning(
      'JSON predicates cannot test whether an item is unbreakable. This one now only accepts items whose `unbreakable` component has no hidden tooltip.',
    );
  }
  for (const id of existing) components[id] = {};
  if (Object.keys(excluded).length > 0) {
    report.unsupported(
      'JSON predicates cannot test whether a crossbow is charged. Use `execute if items ... crossbow[!charged_projectiles=[]]` in a function.',
    );
  }
}
