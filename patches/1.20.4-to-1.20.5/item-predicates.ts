import { type DataObject, type DataValue, isObject, withoutDefaultNamespace } from '#patch-api';
import type { Conversion } from './conversion.ts';
import { currentEnchantmentId, fullId } from './identifiers.ts';
import { convertItemTag } from './item-tag.ts';
import { parseData, toInteger } from './snbt.ts';

/** Tests that replace the partial comparison of an item's former `tag`. */
export interface ItemTests {
  /** Components that must have exactly this value. */
  exact: DataObject;
  /** Component predicates, which only compare the given properties. */
  partial: DataObject;
  /** Components that only have to exist. */
  existing: string[];
  /** Components that must not have this value. */
  excluded: DataObject;
}

/** Components with a single value, where an exact comparison is the same as before. */
const SIMPLE_COMPONENTS = new Set([
  'base_color',
  'custom_model_data',
  'custom_name',
  'damage',
  'debug_stick_state',
  'instrument',
  'item_name',
  'lock',
  'map_color',
  'map_id',
  'note_block_sound',
  'pot_decorations',
  'repair_cost',
]);

/** Converts item data that an item had to contain to the new item tests. */
export function convertTagTests(
  tag: DataObject,
  item: string | undefined,
  { report }: Conversion,
): ItemTests {
  const tests: ItemTests = { exact: {}, partial: {}, existing: [], excluded: {} };
  const { Enchantments, StoredEnchantments, Damage, RepairCost, display, ...rest } = tag;

  addEnchantments(tests, 'enchantments', Enchantments);
  addEnchantments(tests, 'stored_enchantments', StoredEnchantments);
  // Unlike the data of an item, tests know the default value of a component.
  if (Damage !== undefined) tests.exact['minecraft:damage'] = toInteger(Damage);
  if (RepairCost !== undefined) tests.exact['minecraft:repair_cost'] = toInteger(RepairCost);

  // Tests compare the parsed text, so the name does not need the exact spelling of the game.
  const isWritten = { report };
  const named = isObject(display) ? convertItemTag({ display }, item, isWritten) : {};
  const { 'minecraft:custom_data': customDisplay, ...displayed } = named;
  if (isObject(customDisplay)) Object.assign(rest, customDisplay);

  const components = {
    ...displayed,
    ...convertItemTag(rest, item, { report, isFilter: true }),
  };
  for (const [key, value] of Object.entries(components)) {
    if (value !== undefined) addTest(tests, withoutDefaultNamespace(key), value, { report });
  }
  return tests;
}

function addEnchantments(
  tests: ItemTests,
  name: string,
  enchantments: DataValue | undefined,
): void {
  if (!Array.isArray(enchantments) || enchantments.length === 0) return;
  tests.partial[`minecraft:${name}`] = enchantments.filter(isObject).map(({ id, lvl }) => ({
    ...(typeof id === 'string' ? { enchantment: fullId(currentEnchantmentId(id)) } : {}),
    ...(lvl === undefined ? {} : { levels: toInteger(lvl) }),
  }));
}

function addTest(
  tests: ItemTests,
  component: string,
  value: DataValue,
  { report }: Conversion,
): void {
  const id = `minecraft:${component}`;
  if (component === 'custom_data') tests.partial[id] = value;
  else if (component === 'unbreakable' || component === 'hide_additional_tooltip')
    tests.existing.push(id);
  else if (component === 'charged_projectiles' && isAnyItem(value)) tests.excluded[id] = [];
  else if (component === 'trim' && isObject(value)) {
    const { material, pattern } = value;
    tests.partial[id] = {
      ...(material === undefined ? {} : { material }),
      ...(pattern === undefined ? {} : { pattern }),
    };
  } else if (isObject(value) && Object.hasOwn(PARTIAL_PREDICATES, component)) {
    tests.partial[id] = PARTIAL_PREDICATES[component]!(value);
  } else if (component === 'potion_contents' && isObject(value) && isOnlyPotion(value)) {
    tests.partial[id] = value.potion;
  } else {
    if (!SIMPLE_COMPONENTS.has(component)) {
      report.warning(
        `The \`${component}\` of an item can only be compared completely. This check used to ignore other values and now fails if the item has more than these.`,
      );
    }
    tests.exact[id] = value;
  }
}

/** Conversions of components to predicates that ignore additional data, as `tag` did. */
const PARTIAL_PREDICATES: Record<string, (component: DataObject) => DataObject> = {
  attribute_modifiers: ({ modifiers }) => ({
    modifiers: {
      contains: asList(modifiers).map((modifier) => {
        if (!isObject(modifier)) return modifier;
        const { type, uuid, ...rest } = modifier;
        return {
          ...(type === undefined ? {} : { attribute: type }),
          ...(uuid === undefined ? {} : { id: uuid }),
          ...rest,
        };
      }),
    },
  }),
  writable_book_content: ({ pages }) => ({ pages: { contains: asList(pages).map(rawText) } }),
  written_book_content: ({ title, pages, ...rest }) => ({
    ...rest,
    ...(title === undefined ? {} : { title: rawText(title) }),
    ...(pages === undefined ? {} : { pages: { contains: asList(pages).map(rawComponent) } }),
  }),
};

const asList = (value: DataValue | undefined): DataValue[] => (Array.isArray(value) ? value : []);

/** The game stores texts together with a filtered version: `{raw:"Text"}`. */
function rawText(text: DataValue): DataValue {
  return isObject(text) && text.raw !== undefined ? text.raw : text;
}

/** Predicates contain the text component itself instead of a JSON string. */
function rawComponent(page: DataValue): DataValue {
  const text = rawText(page);
  if (typeof text !== 'string') return text;
  return toTextObject(parseData(text) ?? text.trim().replace(/^"([\s\S]*)"$/, '$1'));
}

/** Writes texts and lists as objects, because lists in commands cannot mix them with objects. */
function toTextObject(component: DataValue): DataValue {
  if (Array.isArray(component)) {
    const [first = '', ...siblings] = component;
    const parent = toTextObject(first);
    if (siblings.length === 0 || !isObject(parent)) return parent;
    return { ...parent, extra: [...asList(parent.extra), ...siblings.map(toTextObject)] };
  }
  if (!isObject(component)) return { text: component };
  const converted = { ...component };
  for (const key of ['extra', 'with']) {
    const children = converted[key];
    if (Array.isArray(children)) converted[key] = children.map(toTextObject);
  }
  return converted;
}

function isAnyItem(value: DataValue): boolean {
  return Array.isArray(value) && value.some((item) => isObject(item) && !Object.keys(item).length);
}

function isOnlyPotion(contents: DataObject): boolean {
  return typeof contents.potion === 'string' && Object.keys(contents).length === 1;
}
