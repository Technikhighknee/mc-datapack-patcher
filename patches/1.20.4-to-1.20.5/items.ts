import {
  argument,
  asNumber,
  type Change,
  type DataObject,
  isObject,
  isSameId,
  item,
  parseStructuredArgument,
  replaceProperties,
  type,
  type Usage,
  withoutDefaultNamespace,
} from '#patch-api';
import { testItemWithPredicate } from './enchantment-tests.ts';
import { pathsToLevels } from './identifiers.ts';
import { convertTagTests, type ItemTests, isItemTests } from './item-predicates.ts';
import { convertItemTag, HIDE_FLAGS, ITEM_SPECIFIC_KEYS } from './item-tag.ts';
import { convertSetData } from './loot-tables.ts';
import { reportOmittedDefault } from './omitted-defaults.ts';
import { isMacro, parseData, stringifySnbt, toInteger, toJson } from './snbt.ts';

const ENCHANTMENTS_ADVICE =
  'Enchantments are now a map without an order. Access a level with `components."minecraft:enchantments".levels."minecraft:sharpness"`.';

const FIRST_ENCHANTMENT =
  'Enchantments no longer have an order. This works as before for items with a single enchantment. If there are several, it can be another one than before.';

const DECORATIONS =
  'The decorations of a map are no longer a list. This now reads the one named `+`, which explorer maps have. If you gave the decoration another `id`, use that name.';

/** Where the value of a property can be if the item is unknown. */
function candidatesFor(key: string, component: string, rest: string): string[] {
  // Nested items have a new form as well, which only the author knows.
  if (/\b(?:tag|Count)\b/.test(rest)) return [];
  const customData = `"minecraft:custom_data".${key}${rest}`;
  const isText = (key === 'pages' && /^\[-?\d*\]$/.test(rest)) || key === 'title';
  const path = key === 'Items' || key === 'effects' || key === component ? '' : `.${key}`;
  const components = key === 'pages' ? ['writable_book_content', component] : [component];
  return [
    ...components.map((name) => `"minecraft:${name}"${path}${rest}${isText ? '.raw' : ''}`),
    customData,
  ];
}

export const ITEM_CHANGES: Change[] = [
  {
    title: 'Items store `components` instead of a `tag`, and custom data in one of them',
    at: item(),
    update: convertTag,
    paths: {
      Enchantments: {
        path: '"minecraft:enchantments".levels',
        advice: ENCHANTMENTS_ADVICE,
        isMap: true,
      },
      StoredEnchantments: {
        path: '"minecraft:stored_enchantments".levels',
        advice: ENCHANTMENTS_ADVICE,
        isMap: true,
      },
      'Enchantments[0].lvl': {
        candidates: () => pathsToLevels('enchantments'),
        difference: FIRST_ENCHANTMENT,
        advice: ENCHANTMENTS_ADVICE,
      },
      'StoredEnchantments[0].lvl': {
        candidates: () => pathsToLevels('stored_enchantments'),
        difference: FIRST_ENCHANTMENT,
        advice: ENCHANTMENTS_ADVICE,
      },
      'Enchantments[0].id': {
        candidates: () => pathsToLevels('enchantments'),
        isKey: true,
        difference: FIRST_ENCHANTMENT,
        advice: ENCHANTMENTS_ADVICE,
      },
      'StoredEnchantments[0].id': {
        candidates: () => pathsToLevels('stored_enchantments'),
        isKey: true,
        difference: FIRST_ENCHANTMENT,
        advice: ENCHANTMENTS_ADVICE,
      },
      Unbreakable: { path: '"minecraft:unbreakable"' },
      LodestonePos: { path: '"minecraft:lodestone_tracker".target.pos' },
      'LodestonePos.X': { path: '"minecraft:lodestone_tracker".target.pos[0]' },
      'LodestonePos.Y': { path: '"minecraft:lodestone_tracker".target.pos[1]' },
      'LodestonePos.Z': { path: '"minecraft:lodestone_tracker".target.pos[2]' },
      'BlockEntityTag.Items': { path: '"minecraft:container"' },
      'Decorations[0].x': { path: '"minecraft:map_decorations"."+".x', difference: DECORATIONS },
      'Decorations[0].z': { path: '"minecraft:map_decorations"."+".z', difference: DECORATIONS },
      HideFlags: {
        advice: `\`HideFlags\` was replaced by \`show_in_tooltip\` in the components \`${Object.keys(HIDE_FLAGS).join('`, `')}\`, and by \`hide_additional_tooltip\`.`,
        parts: [
          ...Object.keys(HIDE_FLAGS).map((name) => `"minecraft:${name}".show_in_tooltip`),
          '"minecraft:hide_additional_tooltip"',
        ],
      },
      display: {
        advice:
          '`display` was split into the components `custom_name`, `lore` and `dyed_color`. Access them separately.',
        parts: ['custom_name', 'lore', 'dyed_color', 'map_color'].map(
          (name) => `"minecraft:${name}"`,
        ),
      },
      BlockEntityTag: {
        advice:
          '`BlockEntityTag` was split into components such as `container`, `banner_patterns`, `base_color`, `bees` and `block_entity_data`, which have another structure.',
      },
      Charged: {
        advice:
          'The item property `Charged` became part of the component `minecraft:charged_projectiles`, which has another structure.',
      },
      ...Object.fromEntries(
        Object.entries(ITEM_SPECIFIC_KEYS).map(([key, component]) => [
          key,
          {
            candidates: (rest: string) => candidatesFor(key, component, rest),
            advice: `If \`${key}\` is the item property, use \`components."minecraft:${component}"\`. If it is custom data, use \`components."minecraft:custom_data".${key}\`.`,
          },
        ]),
      ),
    },
    ifUnknown: {
      tag: 'If this storage contains an item, replace `tag` with `components` and custom data with `components."minecraft:custom_data"`.',
      Count: 'If this storage contains an item, replace `Count` with `count`.',
    },
  },
  {
    title: 'Item stacks use `count`, and empty stacks have no content',
    at: type('ItemStackOfComponent'),
    rename: { Count: 'count', tag: 'components' },
    split: convertStack,
  },
  {
    title: 'Hover events show items with components',
    at: type('ShowItem'),
    update: convertShownItem,
  },
  {
    title: 'Commands write items as `item[component=value]`',
    at: argument('item_stack'),
    rewrite: reportUnreadableItem,
  },
  {
    title: 'Commands test items with component predicates such as `item[custom_data~{a:1}]`',
    at: argument('item_predicate'),
    rewrite: writeItemTests,
  },
];

function convertTag(tag: DataObject, usage: Usage): void {
  const holder = usage.parents.at(-1);
  const id = itemOf(usage);
  testItemWithPredicate(tag, usage);
  const isIn = (name: string) => holder?.types.includes(name) ?? false;
  const converted = isIn('ItemPredicate')
    ? convertTagTests(tag, id, usage)
    : isIn('SetNbt')
      ? convertSetData(tag, id, usage)
      : convertItemTag(tag, id, usage);
  replaceProperties(tag, Object.entries(converted));
}

/** The item that the data belongs to. Files name it in different ways. */
function itemOf({ parents }: Usage): string | undefined {
  const holder = parents.at(-1);
  if (!holder) return undefined;
  const { value, types } = holder;
  const entry = types.includes('SetNbt')
    ? parents.findLast(({ value }) => isSameId(value.type, 'item'))?.value.name
    : undefined;
  const items = Array.isArray(value.items) && value.items.length === 1 ? value.items[0] : undefined;
  const id = entry ?? value.id ?? value.item ?? items;
  return typeof id === 'string' && !id.startsWith('#') ? id : undefined;
}

function convertStack(stack: DataObject, usage: Usage): DataObject[] {
  const { id, Count, tag } = stack;
  const isComplete = !usage.isPartial && !usage.isArgument;
  if (isComplete && (isSameId(id, 'air') || asNumber(Count) === 0)) {
    // The game only stored `air` with the number 0, in item displays and suspicious blocks.
    if (usage.isPattern && (asNumber(Count) ?? 0) > 0) {
      usage.report.warning(
        'The game never stores `minecraft:air` with a number above 0, so this test never finds anything. This was the same before.',
      );
    } else if (usage.isPattern) {
      reportOmittedDefault('an empty item stack', usage);
      return [stack];
    }
  }
  if (isComplete && !usage.isPattern && (isSameId(id, 'air') || asNumber(Count) === 0)) {
    const isSlot = 'Slot' in stack;
    replaceProperties(stack, []);
    return isSlot ? [] : [stack];
  }
  if (Count !== undefined) stack.Count = toInteger(Count);
  if (isObject(tag) && Object.keys(tag).length === 0) delete stack.tag;
  if (isMacro(tag)) {
    usage.report.unsupported(
      'The `tag` of an item became `components`, which use a different format. The data in this macro argument must be converted where it is defined.',
    );
  }
  return [stack];
}

function convertShownItem(event: DataObject, { report }: Usage): void {
  const { contents, value } = event;
  if (isObject(contents)) {
    if (typeof contents.id !== 'string' || contents.tag === undefined) return;
    const components = typeof contents.tag === 'string' ? parseData(contents.tag) : undefined;
    if (!isObject(components)) {
      report.unsupported(
        'The item data in this hover event cannot be read. Replace `tag` with `components`.',
      );
      return;
    }
    delete contents.tag;
    if (Object.keys(components).length > 0) contents.components = toJson(components);
    return;
  }
  // The older form is an item stack written as a string.
  const stack = typeof value === 'string' ? parseData(value) : undefined;
  if (!isObject(stack) || stack.id === undefined) return;
  replaceProperties(
    event,
    Object.entries(event).map(([key, child]) =>
      key === 'value' ? ['contents', toJson({ ...stack, count: stack.count ?? 1 })] : [key, child],
    ),
  );
}

function reportUnreadableItem(text: string, { report }: Usage): string {
  const { head, brackets, data } = parseStructuredArgument(text);
  if (/^\$\(\w+\)$/.test(text)) {
    report.warning(
      'This item is inserted by a macro. If it contains item data, the data must use the new form `item[component=value]`.',
    );
  } else if (!brackets && data !== '') {
    report.unsupported(
      `The data of the item \`${head}\` cannot be read. Write it as components: \`${head}[custom_data={...}]\`.`,
    );
  }
  return text;
}

/** `stick{a:1}` becomes `stick[custom_data~{a:1}]`, because it matched items with more data. */
function writeItemTests(text: string, usage: Usage): string {
  const { head, brackets, data } = parseStructuredArgument(text);
  if (brackets || data === '') return reportUnreadableItem(text, usage);
  const tests = parseData(data);
  if (!isObject(tests)) return reportUnreadableItem(text, usage);
  if (!isItemTests(tests)) return text;
  const { exact, partial, existing, excluded } = tests as unknown as ItemTests;
  const write = (components: DataObject, operator: string) =>
    Object.entries(components).map(
      ([id, value]) => withoutDefaultNamespace(id) + operator + stringifySnbt(value!),
    );
  const entries = [
    ...write(exact, '='),
    ...write(partial, '~'),
    ...existing.map(withoutDefaultNamespace),
    ...write(excluded, '=').map((entry) => `!${entry}`),
  ];
  return entries.length === 0 ? head : `${head}[${entries.join(',')}]`;
}
