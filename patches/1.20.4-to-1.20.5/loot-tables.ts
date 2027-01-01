import {
  type Change,
  type ConvertPath,
  type DataObject,
  isObject,
  isSameId,
  type,
  type Usage,
} from '#patch-api';
import { convertItemTag, HIDE_FLAGS } from './item-tag.ts';
import { dependsOnNumberTypes, parseData, stringifySnbt, toFlags, toJson } from './snbt.ts';

const ATTRIBUTE_OPERATIONS: Record<string, string> = {
  addition: 'add_value',
  multiply_base: 'add_multiplied_base',
  multiply_total: 'add_multiplied_total',
};

/** Block entity data that the game copied to items, by the component that replaced it. */
const COPIED_BLOCK_DATA: Record<string, string> = {
  Bees: 'bees',
  CustomName: 'custom_name',
  Items: 'container',
  Lock: 'lock',
  LootTable: 'container_loot',
  LootTableSeed: 'container_loot',
  Patterns: 'banner_patterns',
  SkullOwner: 'profile',
  note_block_sound: 'note_block_sound',
  sherds: 'pot_decorations',
};

export const LOOT_CHANGES: Change[] = [
  {
    title: 'Entries that refer to a loot table store it in `value`',
    at: type('LootTablePoolEntry'),
    rename: { name: 'value' },
  },
  {
    title: 'The loot function `set_contents` names a component instead of a block entity',
    at: type('SetContents'),
    update: (lootFunction) => {
      delete lootFunction.type;
      lootFunction.component = 'minecraft:container';
    },
  },
  {
    title: 'The loot function `set_lore` has a `mode` instead of `replace`',
    at: type('SetLore'),
    update: (lootFunction) => {
      lootFunction.mode = lootFunction.replace === true ? 'replace_all' : 'append';
      delete lootFunction.replace;
    },
  },
  {
    title: 'The operations of attribute modifiers have new names',
    at: type('SetAttributes'),
    update: ({ modifiers }) => {
      for (const modifier of Array.isArray(modifiers) ? modifiers : []) {
        if (!isObject(modifier) || typeof modifier.operation !== 'string') continue;
        modifier.operation = ATTRIBUTE_OPERATIONS[modifier.operation] ?? modifier.operation;
      }
    },
  },
  {
    title: 'The potion `minecraft:empty` was removed',
    at: type('SetPotion'),
    update: ({ id }, { report }) => {
      if (!isSameId(id, 'empty')) return;
      report.unsupported(
        'The potion `minecraft:empty` was removed. Use `set_components` with an empty `minecraft:potion_contents` instead.',
      );
    },
  },
  {
    title: 'The loot function `set_nbt` was replaced by `set_components` and `set_custom_data`',
    at: type('SetNbt'),
    split: convertSetNbt,
  },
  {
    title: 'The loot function `copy_nbt` was replaced by `copy_components` and `copy_custom_data`',
    at: type('CopyNbt'),
    split: convertCopyNbt,
  },
];

/** What `set_nbt` changes, as far as its functions need to know it. */
interface SetData {
  components: DataObject;
  hidden: DataObject;
}

/** Converts the data of `set_nbt`. */
export function convertSetData(tag: DataObject, item: string | undefined, usage: Usage): SetData {
  const components = convertItemTag({ ...tag, HideFlags: ownHideFlags(tag) }, item, usage);
  return { components, hidden: hiddenTooltips(toFlags(tag.HideFlags), components) };
}

/** Splits `set_nbt` into functions for game data, custom data and hidden tooltips. */
function convertSetNbt(lootFunction: DataObject, { report }: Usage): DataObject[] {
  const { function: _name, tag, ...common } = lootFunction;
  const data = typeof tag === 'string' ? parseData(tag) : undefined;
  if (!isObject(data)) {
    report.unsupported(
      'The `tag` of this `set_nbt` function cannot be read. Use `set_components` and `set_custom_data`.',
    );
    return [lootFunction];
  }
  const { components: all, hidden } = data as unknown as Partial<SetData>;
  // What could not be converted was already reported.
  if (!all || !hidden) return [lootFunction];
  const { 'minecraft:custom_data': customData, ...components } = all;
  const placed = ['minecraft:entity_data', 'minecraft:block_entity_data'];
  if (placed.some((component) => dependsOnNumberTypes(components[component]))) {
    report.warning(
      'JSON cannot store the types of numbers in lists. Check the lists and arrays in the entity data of this function.',
    );
  }
  const functions: DataObject[] = [];
  if (Object.keys(components).length > 0) {
    functions.push({ function: 'minecraft:set_components', components: toJson(components) });
  }
  if (Object.keys(hidden).length > 0) {
    functions.push({ function: 'minecraft:toggle_tooltips', toggles: hidden });
  }
  if (customData !== undefined) {
    functions.push({ function: 'minecraft:set_custom_data', tag: stringifySnbt(customData) });
  }
  return functions.map((converted) => ({ ...converted, ...common }));
}

/**
 * Without the data that this function sets, `HideFlags` hid the data of other functions or the
 * default attributes. Components for it would replace them, so they become tooltip settings.
 */
function ownHideFlags(tag: DataObject): number {
  let flags = toFlags(tag.HideFlags);
  if (tag.Enchantments === undefined) flags &= ~HIDE_FLAGS.enchantments!;
  if (tag.AttributeModifiers === undefined) flags &= ~HIDE_FLAGS.attribute_modifiers!;
  return flags;
}

function hiddenTooltips(flags: number, components: DataObject): DataObject {
  const hidden = Object.entries(HIDE_FLAGS)
    .filter(([_component, flag]) => (flags & flag) !== 0)
    .map(([component]) => `minecraft:${component}`)
    .filter((component) => !(component in components));
  return Object.fromEntries(hidden.map((component) => [component, false]));
}

const CUSTOM_DATA = /^"?minecraft:custom_data"?\.(?=.)/;

/**
 * Splits `copy_nbt` into functions for block entity components, names and custom data. The game
 * rejects files with `copy_nbt`, so everything that can be converted is kept without the rest.
 */
function convertCopyNbt(
  lootFunction: DataObject,
  { report }: Usage,
  convertPath: ConvertPath,
): DataObject[] {
  const { function: _name, source, ops, ...common } = lootFunction;
  const operations = Array.isArray(ops) ? ops.filter(isObject) : [];
  const context = isObject(source) && isSameId(source.type, 'context') ? source.target : source;
  const kind =
    isObject(source) && isSameId(source.type, 'storage')
      ? { storage: String(source.source) }
      : context === 'block_entity'
        ? 'block'
        : 'entity';

  const copied = new Set<string>();
  const customOperations: DataObject[] = [];
  let copiesName = false;
  for (const operation of operations) {
    // The target is a path in an item, so it was already converted.
    const { source: from, target: to } = {
      source: String(operation.source),
      target: String(operation.target),
    };
    const component =
      kind === 'block' && Object.hasOwn(COPIED_BLOCK_DATA, from)
        ? COPIED_BLOCK_DATA[from]
        : undefined;
    if (
      component &&
      [`"minecraft:${component}"`, `"minecraft:block_entity_data".${from}`].some((path) =>
        to.startsWith(path),
      ) &&
      operation.op === 'replace'
    ) {
      copied.add(`minecraft:${component}`);
      // The name of ominous banners used to be a custom name and is now stored separately.
      if (from === 'Patterns') {
        copied.add('minecraft:item_name').add('minecraft:hide_additional_tooltip');
      }
      continue;
    }
    if (kind === 'entity' && from === 'CustomName' && to === '"minecraft:custom_name"') {
      copiesName = true;
      continue;
    }
    const path = convertPath(from, kind);
    if (path === undefined) {
      report.unsupported(
        `This loot function does not copy \`${from}\` to \`${to}\` anymore, because the value has another structure now.`,
      );
      continue;
    }
    if (to === '{}') {
      // Custom data is all that can be copied from a whole item or from other data.
      const isItem = /(?:^|\.)components$/.test(path);
      report.unsupported(
        `This loot function only copies custom data from \`${from}\`, and no other components such as names or enchantments. The game has no function for them.`,
      );
      const data = isItem ? `${path}."minecraft:custom_data"` : path;
      customOperations.push({ ...operation, source: data, target: to });
      continue;
    }
    if (!CUSTOM_DATA.test(to)) {
      report.unsupported(
        `This loot function does not copy \`${from}\` to \`${to}\` anymore, because the game can only copy to custom data. Use \`copy_components\` or \`/data modify\` instead.`,
      );
      continue;
    }
    customOperations.push({ ...operation, source: path, target: to.replace(CUSTOM_DATA, '') });
  }

  const functions: DataObject[] = [];
  if (copied.size > 0) {
    functions.push({
      function: 'minecraft:copy_components',
      source: 'block_entity',
      include: [...copied],
    });
  }
  if (copiesName) functions.push({ function: 'minecraft:copy_name', source });
  if (customOperations.length > 0) {
    functions.push({ function: 'minecraft:copy_custom_data', source, ops: customOperations });
  }
  return functions.map((converted) => ({ ...converted, ...common }));
}
