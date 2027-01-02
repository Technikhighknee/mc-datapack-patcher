import {
  type DataObject,
  type DataValue,
  isObject,
  isTrue,
  type Usage,
  withoutDefaultNamespace,
} from '#patch-api';
import { fullId } from './identifiers.ts';
import { convertItemTag } from './item-tag.ts';
import { isMacro, parseData, stringifySnbt, toInteger } from './snbt.ts';

/** Data that could not be converted has no tests. This was already reported. */
export function isItemTests(data: DataObject): boolean {
  return isObject(data.exact) && Array.isArray(data.existing);
}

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
  usage: Usage,
): ItemTests {
  const tests: ItemTests = { exact: {}, partial: {}, existing: [], excluded: {} };
  const { Enchantments, StoredEnchantments, Damage, RepairCost, display, ...rest } = tag;
  separateDefaults(tests, rest, usage);

  addEnchantments(tests, 'enchantments', Enchantments);
  addEnchantments(tests, 'stored_enchantments', StoredEnchantments);
  // Unlike the data of an item, tests know the default value of a component.
  if (Damage !== undefined) tests.exact['minecraft:damage'] = toInteger(Damage);
  if (RepairCost !== undefined) tests.exact['minecraft:repair_cost'] = toInteger(RepairCost);

  // Tests compare the parsed text, so the name does not need the exact spelling of the game.
  const isWritten = { ...usage, isPattern: false };
  const named = isObject(display) ? convertItemTag({ display }, item, isWritten) : {};
  const { 'minecraft:custom_data': customDisplay, ...displayed } = named;
  if (isObject(customDisplay)) Object.assign(rest, customDisplay);

  const components = {
    ...displayed,
    ...convertItemTag(rest, item, { ...usage, isPattern: true }),
  };
  for (const [key, value] of Object.entries(components)) {
    if (value !== undefined) addTest(tests, withoutDefaultNamespace(key), value, usage);
  }
  return tests;
}

/** Tests for values that the game no longer stores, such as `{Unbreakable:0b}`. */
function separateDefaults(tests: ItemTests, tag: DataObject, { report }: Usage): void {
  const { Unbreakable, Charged, ChargedProjectiles } = tag;
  if (Unbreakable !== undefined && !isTrue(Unbreakable) && !isMacro(Unbreakable)) {
    // Ordinary items never had this value, so the test has to remain one that never matches.
    tests.partial['minecraft:custom_data'] = { Unbreakable };
    delete tag.Unbreakable;
    report.warning(
      'This check only matches items whose `Unbreakable` was explicitly false, and the game no longer stores that. It matches nothing now. To accept all items that can break, use `[!unbreakable]`.',
    );
  }
  if (Charged !== undefined && !isTrue(Charged) && !isMacro(Charged) && !ChargedProjectiles) {
    tests.exact['minecraft:charged_projectiles'] = [];
    delete tag.Charged;
    report.warning(
      'This check now matches all crossbows that are not charged. It used to ignore those that were never charged before.',
    );
  }
}

function addEnchantments(
  tests: ItemTests,
  name: string,
  enchantments: DataValue | undefined,
): void {
  if (!Array.isArray(enchantments) || enchantments.length === 0) return;
  tests.partial[`minecraft:${name}`] = enchantments.filter(isObject).map(({ id, lvl }) => ({
    ...(typeof id === 'string' ? { enchantment: fullId(id) } : {}),
    ...(lvl === undefined ? {} : { levels: toInteger(lvl) }),
  }));
}

function addTest(tests: ItemTests, component: string, value: DataValue, usage: Usage): void {
  const { report } = usage;
  const id = `minecraft:${component}`;
  const contents = convertContents(component, value, usage);
  if (component === 'custom_data') {
    const known = tests.partial[id];
    tests.partial[id] = isObject(known) && isObject(value) ? { ...known, ...value } : value;
  } else if (contents) tests.partial[id] = contents;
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
    // Without a position, this is converted for inventories and reported as invalid elsewhere.
    const isIncomplete = component === 'lodestone_tracker' && !hasPosition(value);
    if (!SIMPLE_COMPONENTS.has(component) && !isIncomplete) {
      report.warning(
        `The \`${component}\` of an item can only be compared completely. This check used to ignore other values and now fails if the item has more than these.`,
      );
    }
    tests.exact[id] = value;
  }
}

const hasPosition = (tracker: DataValue) =>
  isObject(tracker) && isObject(tracker.target) && tracker.target.pos !== undefined;

/** Predicates for components with items or explosions, of which an item only needs some. */
function convertContents(
  component: string,
  value: DataValue,
  usage: Usage,
): DataObject | undefined {
  if (component === 'bundle_contents' && Array.isArray(value)) {
    return { items: { contains: value.map((item) => toItemPredicate(item, usage)) } };
  }
  if (component === 'container' && Array.isArray(value)) {
    const slots = value.filter(isObject);
    if (slots.some(({ slot }) => slot !== undefined)) {
      usage.report.warning(
        'Checks of items no longer know in which slot of a container an item is, so this one accepts any slot.',
      );
    }
    return { items: { contains: slots.map(({ item = {} }) => toItemPredicate(item, usage)) } };
  }
  if (component === 'firework_explosion' && isObject(value)) return toExplosionPredicate(value);
  if (component !== 'fireworks' || !isObject(value)) return undefined;
  const { explosions, flight_duration } = value;
  const contains = asList(explosions).map((explosion) =>
    isObject(explosion) ? toExplosionPredicate(explosion) : undefined,
  );
  if (contains.includes(undefined)) return undefined;
  return {
    ...(contains.length === 0 ? {} : { explosions: { contains: contains as DataObject[] } }),
    ...(flight_duration === undefined ? {} : { flight_duration: toInteger(flight_duration) }),
  };
}

/** Predicates do not know colors. */
function toExplosionPredicate(explosion: DataObject): DataObject | undefined {
  const { colors, fade_colors } = explosion;
  return colors === undefined && fade_colors === undefined ? explosion : undefined;
}

function toItemPredicate(item: DataValue, usage: Usage): DataObject {
  if (!isObject(item)) return {};
  const { id, count, components } = item;
  const tests: ItemTests = { exact: {}, partial: {}, existing: [], excluded: {} };
  for (const [key, value] of Object.entries(isObject(components) ? components : {})) {
    if (value !== undefined) addTest(tests, withoutDefaultNamespace(key), value, usage);
  }
  const { 'minecraft:custom_data': customData, ...partial } = tests.partial;
  // The string keeps the types of numbers in JSON files.
  if (customData !== undefined) {
    partial['minecraft:custom_data'] =
      typeof customData === 'string' ? customData : stringifySnbt(customData);
  }
  for (const name of tests.existing) tests.exact[name] = {};
  return {
    ...(id === undefined ? {} : { items: id }),
    ...(count === undefined ? {} : { count: toInteger(count) }),
    ...(Object.keys(tests.exact).length === 0 ? {} : { components: tests.exact }),
    ...(Object.keys(partial).length === 0 ? {} : { predicates: partial }),
  };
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
