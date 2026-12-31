import {
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  type Reporter,
  withoutDefaultNamespace,
} from '#patch-api';
import { convertCompletely } from './conversion.ts';
import { convertPath, convertTagPath, customDataPath, type PathKind } from './data-paths.ts';
import { currentEnchantmentId, currentItemId } from './identifiers.ts';
import { convertItemTag, HIDE_FLAGS } from './item-tag.ts';
import { parsePath } from './path-syntax.ts';
import { dependsOnNumberTypes, parseData, stringifySnbt, toFlags, toJson } from './snbt.ts';

const ATTRIBUTE_OPERATIONS: Record<string, string> = {
  addition: 'add_value',
  multiply_base: 'add_multiplied_base',
  multiply_total: 'add_multiplied_total',
};

/** Block entity data that the game copied to items, by the component that replaced it. */
const COPIED_BLOCK_DATA: Record<string, [target: string, component: string]> = {
  Bees: ['BlockEntityTag.Bees', 'bees'],
  CustomName: ['display.Name', 'custom_name'],
  Items: ['BlockEntityTag.Items', 'container'],
  Lock: ['BlockEntityTag.Lock', 'lock'],
  LootTable: ['BlockEntityTag.LootTable', 'container_loot'],
  LootTableSeed: ['BlockEntityTag.LootTableSeed', 'container_loot'],
  Patterns: ['BlockEntityTag.Patterns', 'banner_patterns'],
  SkullOwner: ['SkullOwner', 'profile'],
  note_block_sound: ['BlockEntityTag.note_block_sound', 'note_block_sound'],
  sherds: ['BlockEntityTag.sherds', 'pot_decorations'],
};

/** Converts the functions and entries of loot tables and item modifiers. */
export function convertLoot(json: DataValue, report: Reporter): DataValue {
  // An item modifier is a single function or a list of functions.
  if (Array.isArray(json)) return convertFunctions(json, undefined, report);
  if (!isObject(json)) return json;
  if (json.function === undefined) return convertLootObject(json, undefined, report);
  const functions = convertFunctions([json], undefined, report);
  return functions.length === 1 ? functions[0]! : functions;
}

function convertLootObject(
  object: DataObject,
  outerItem: string | undefined,
  report: Reporter,
): DataObject {
  let item = outerItem;
  if (isSameId(object.type, 'item') && typeof object.name === 'string') {
    object.name = currentItemId(object.name);
    item = object.name;
  }
  if (isSameId(object.type, 'loot_table') && typeof object.name === 'string') {
    object.value = object.name;
    delete object.name;
  }
  for (const [key, child] of Object.entries(object)) {
    if (key === 'functions' && Array.isArray(child)) {
      object[key] = convertFunctions(child, item, report);
    } else if (Array.isArray(child)) {
      object[key] = child.map((element) =>
        isObject(element) ? convertLootObject(element, item, report) : element,
      );
    } else if (isObject(child)) {
      object[key] = convertLootObject(child, item, report);
    }
  }
  return object;
}

/** Converts a list of functions. Nested lists are no longer allowed. */
function convertFunctions(
  functions: DataValue[],
  item: string | undefined,
  report: Reporter,
): DataValue[] {
  return functions.flatMap((lootFunction): DataValue[] => {
    if (Array.isArray(lootFunction)) return convertFunctions(lootFunction, item, report);
    if (!isObject(lootFunction)) return [lootFunction];
    return convertFunction(convertLootObject(lootFunction, item, report), item, report);
  });
}

function convertFunction(
  lootFunction: DataObject,
  item: string | undefined,
  report: Reporter,
): DataObject[] {
  switch (withoutDefaultNamespace(String(lootFunction.function))) {
    case 'copy_nbt':
      return convertCopyNbt(lootFunction, report);
    case 'set_nbt':
      return convertSetNbt(lootFunction, item, report);
    case 'set_attributes':
      convertAttributes(lootFunction.modifiers);
      break;
    case 'set_contents':
      delete lootFunction.type;
      lootFunction.component = 'minecraft:container';
      break;
    case 'set_lore':
      lootFunction.mode = lootFunction.replace === true ? 'replace_all' : 'append';
      delete lootFunction.replace;
      break;
    case 'set_enchantments':
      renameEnchantmentKeys(lootFunction);
      break;
    case 'set_potion':
      if (isSameId(lootFunction.id, 'empty')) {
        report.unsupported(
          'The potion `minecraft:empty` was removed. Use `set_components` with an empty `minecraft:potion_contents` instead.',
        );
      }
      break;
  }
  return [lootFunction];
}

function renameEnchantmentKeys(lootFunction: DataObject): void {
  if (!isObject(lootFunction.enchantments)) return;
  lootFunction.enchantments = Object.fromEntries(
    Object.entries(lootFunction.enchantments).map(([id, level]) => [
      currentEnchantmentId(id),
      level,
    ]),
  );
}

function convertAttributes(modifiers: DataValue | undefined): void {
  for (const modifier of Array.isArray(modifiers) ? modifiers : []) {
    if (!isObject(modifier) || typeof modifier.operation !== 'string') continue;
    modifier.operation = ATTRIBUTE_OPERATIONS[modifier.operation] ?? modifier.operation;
  }
}

/** Splits `set_nbt` into functions for game data, custom data and hidden tooltips. */
function convertSetNbt(
  lootFunction: DataObject,
  item: string | undefined,
  report: Reporter,
): DataObject[] {
  const tag = typeof lootFunction.tag === 'string' ? parseData(lootFunction.tag) : undefined;
  if (!isObject(tag)) {
    report.unsupported(
      'The `tag` of this `set_nbt` function cannot be read. Use `set_components` and `set_custom_data`.',
    );
    return [lootFunction];
  }
  const { function: _name, tag: _tag, ...common } = lootFunction;
  const flags = ownHideFlags(tag);
  const { 'minecraft:custom_data': customData, ...components } = convertItemTag(
    { ...tag, HideFlags: flags },
    item,
    { report },
  );
  const toggles = hiddenTooltips(toFlags(tag.HideFlags), components);
  if (
    [components['minecraft:entity_data'], components['minecraft:block_entity_data']].some(
      dependsOnNumberTypes,
    )
  ) {
    report.warning(
      'JSON cannot store the types of numbers in lists. Check the lists and arrays in the entity data of this function.',
    );
  }

  const functions: DataObject[] = [];
  if (Object.keys(components).length > 0) {
    functions.push({ function: 'minecraft:set_components', components: toJson(components) });
  }
  if (Object.keys(toggles).length > 0) {
    functions.push({ function: 'minecraft:toggle_tooltips', toggles });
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

/** Splits `copy_nbt` into functions for block entity components and custom data. */
function convertCopyNbt(lootFunction: DataObject, report: Reporter): DataObject[] {
  const { function: _name, source, ops, ...common } = lootFunction;
  const operations = Array.isArray(ops) ? ops.filter(isObject) : [];
  const context = isObject(source) && isSameId(source.type, 'context') ? source.target : source;
  const isBlockEntity = context === 'block_entity';
  const kind: PathKind = isBlockEntity
    ? 'block'
    : isObject(source) && isSameId(source.type, 'storage')
      ? 'storage'
      : 'entity';

  const copied = new Set<string>();
  const customOperations: DataObject[] = [];
  for (const operation of operations) {
    const from = String(operation.source);
    const to = String(operation.target);
    const known =
      isBlockEntity && Object.hasOwn(COPIED_BLOCK_DATA, from) && COPIED_BLOCK_DATA[from];
    if (known && known[0] === to && operation.op === 'replace') {
      copied.add(`minecraft:${known[1]}`);
      // The name of ominous banners used to be a custom name and is now stored separately.
      if (from === 'Patterns') {
        copied.add('minecraft:item_name').add('minecraft:hide_additional_tooltip');
      }
      continue;
    }
    const target = convertCustomTarget(to, report);
    const converted = convertCompletely(report, (pathReport) =>
      convertPath(from, kind, pathReport),
    );
    if (!converted) return [lootFunction];
    if (target === undefined || converted.hasNewStructure) {
      report.unsupported(
        `This \`copy_nbt\` function copies \`${from}\` to \`${to}\`, which is no longer custom data. Use \`copy_components\` or an item modifier for the component.`,
      );
      return [lootFunction];
    }
    customOperations.push({ ...operation, source: converted.path, target });
  }

  const functions: DataObject[] = [];
  if (copied.size > 0) {
    functions.push({
      function: 'minecraft:copy_components',
      source: 'block_entity',
      include: [...copied],
    });
  }
  if (customOperations.length > 0 || copied.size === 0) {
    functions.push({ function: 'minecraft:copy_custom_data', source, ops: customOperations });
  }
  return functions.map((converted) => ({ ...converted, ...common }));
}

function convertCustomTarget(path: string, report: Reporter): string | undefined {
  const converted = convertTagPath(parsePath(path) ?? [], report);
  return converted && customDataPath(converted.nodes);
}
