import {
  type Change,
  type DataObject,
  isObject,
  type Reporter,
  replaceProperties,
  type,
  type Usage,
} from '#patch-api';
import { type ItemTests, isItemTests } from './item-predicates.ts';
import { parseData, stringifySnbt, toJson } from './snbt.ts';

export const PREDICATE_CHANGES: Change[] = [
  {
    title: 'Item predicates test components',
    at: type('ItemPredicate'),
    update: convertItemPredicate,
  },
  {
    title: 'Block predicates have one property for blocks and block tags',
    at: type('BlockPredicate'),
    update: (predicate, usage) => {
      // Worldgen has block predicates of another kind, which did not change.
      if (!('type' in predicate)) convertTaggable(predicate, 'blocks', 'blocks', usage);
    },
  },
  {
    title: 'Fluid predicates have one property for fluids and fluid tags',
    at: type('FluidPredicate'),
    update: (predicate, usage) => convertTaggable(predicate, 'fluid', 'fluids', usage),
  },
  {
    title: 'Location predicates accept several biomes and structures',
    at: type('LocationPredicate'),
    rename: { biome: 'biomes', structure: 'structures' },
  },
  {
    title: 'The entity predicate `any`, which accepted every entity, was removed',
    at: type('OldEntityPredicate'),
    update: (predicate) => {
      const { type_specific } = predicate;
      if (isObject(type_specific) && type_specific.type === 'any') delete predicate.type_specific;
    },
  },
];

/** Converts block and fluid predicates, whose `tag` is now part of the list of identifiers. */
function convertTaggable(
  predicate: DataObject,
  property: string,
  newProperty: string,
  { report }: Usage,
): void {
  const ids = predicate[property];
  const { tag } = predicate;
  if (ids !== undefined && tag !== undefined) {
    reportTagAndIds(report);
    return;
  }
  const { [property]: _ids, tag: _tag, ...rest } = predicate;
  const selected = typeof tag === 'string' ? `#${tag}` : ids;
  const converted = selected === undefined ? rest : { [newProperty]: selected, ...rest };
  replaceProperties(predicate, Object.entries(converted));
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
function convertItemPredicate(predicate: DataObject, { report }: Usage): void {
  const { items, tag, count, durability, nbt, enchantments, stored_enchantments, potion, ...rest } =
    predicate;
  if (items !== undefined && tag !== undefined) {
    reportTagAndIds(report);
    return;
  }
  const converted: DataObject = {};
  if (typeof tag === 'string') converted.items = `#${tag}`;
  else if (items !== undefined) converted.items = items;
  if (count !== undefined) converted.count = count;

  const predicates: DataObject = {};
  if (durability !== undefined) {
    predicates['minecraft:damage'] = { durability };
    report.info(
      'Conditions for the `durability` of an item also match unbreakable tools now. They did not before.',
    );
  }
  const old = { enchantments, stored_enchantments, potion };
  for (const [property, name] of SUB_PREDICATES) {
    const value = old[property as keyof typeof old];
    const isEmpty = value === undefined || (Array.isArray(value) && value.length === 0);
    if (!isEmpty) predicates[`minecraft:${name}`] = value;
  }
  const components: DataObject = {};
  if (typeof nbt === 'string') {
    const tests = parseData(nbt);
    if (!isObject(tests)) {
      report.unsupported('The item data in `nbt` cannot be read. Use `predicates` instead.');
      return;
    }
    if (!isItemTests(tests)) return;
    addTagTests(tests as unknown as ItemTests, { components, predicates }, report);
  }
  if (Object.keys(components).length > 0) converted.components = components;
  if (Object.keys(predicates).length > 0) converted.predicates = predicates;
  replaceProperties(predicate, Object.entries({ ...converted, ...rest }));
}

function addTagTests(
  { exact, partial, existing, excluded }: ItemTests,
  { components, predicates }: Record<'components' | 'predicates', DataObject>,
  report: Reporter,
): void {
  for (const [id, value] of Object.entries(partial)) {
    const other = predicates[id];
    if (id === 'minecraft:custom_data') {
      // The string keeps the types of numbers, which JSON cannot express.
      predicates[id] = stringifySnbt(value!);
    } else if (Array.isArray(other) && Array.isArray(value)) {
      predicates[id] = [...other, ...value.map((item) => toJson(item))];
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
