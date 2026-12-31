import {
  type Command,
  createIdMapper,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  parseStructuredArgument,
  renderStructuredArgument,
  withoutDefaultNamespace,
} from '#patch-api';

export const LOOT_TABLES = { 'minecraft:blocks/grass_path': 'minecraft:blocks/dirt_path' };

export const RECIPES = {
  'minecraft:coal_from_blasting': 'minecraft:coal_from_blasting_coal_ore',
  'minecraft:coal_from_smelting': 'minecraft:coal_from_smelting_coal_ore',
  'minecraft:diamond_from_blasting': 'minecraft:diamond_from_blasting_diamond_ore',
  'minecraft:diamond_from_smelting': 'minecraft:diamond_from_smelting_diamond_ore',
  'minecraft:emerald_from_blasting': 'minecraft:emerald_from_blasting_emerald_ore',
  'minecraft:emerald_from_smelting': 'minecraft:emerald_from_smelting_emerald_ore',
  'minecraft:gold_ingot': 'minecraft:gold_ingot_from_smelting_gold_ore',
  'minecraft:gold_ingot_from_blasting': 'minecraft:gold_ingot_from_blasting_gold_ore',
  'minecraft:iron_ingot': 'minecraft:iron_ingot_from_smelting_iron_ore',
  'minecraft:iron_ingot_from_blasting': 'minecraft:iron_ingot_from_blasting_iron_ore',
  'minecraft:lapis_from_blasting': 'minecraft:lapis_lazuli_from_blasting_lapis_ore',
  'minecraft:lapis_from_smelting': 'minecraft:lapis_lazuli_from_smelting_lapis_ore',
  'minecraft:mossy_cobblestone': 'minecraft:mossy_cobblestone_from_vine',
  'minecraft:mossy_stone_bricks': 'minecraft:mossy_stone_bricks_from_vine',
  'minecraft:redstone_from_blasting': 'minecraft:redstone_from_blasting_redstone_ore',
  'minecraft:redstone_from_smelting': 'minecraft:redstone_from_smelting_redstone_ore',
};

function recipeAdvancements(): [string, string][] {
  return Object.entries(RECIPES).map(([from, to]) => {
    const name = withoutDefaultNamespace(from);
    let folder = 'misc';
    if (name.startsWith('mossy')) folder = 'building_blocks';
    if (name.startsWith('redstone')) folder = 'redstone';
    const pathOf = (id: string) => `minecraft:recipes/${folder}/${withoutDefaultNamespace(id)}`;
    return [pathOf(from), pathOf(to)];
  });
}

export const ADVANCEMENTS: Record<string, string> = {
  ...Object.fromEntries(recipeAdvancements()),
  'minecraft:recipes/decorations/honey_block': 'minecraft:recipes/redstone/honey_block',
  'minecraft:recipes/decorations/slime_block': 'minecraft:recipes/redstone/slime_block',
};

const renamePath = createIdMapper({ grass_path: 'dirt_path' });
const renameLootTable = createIdMapper(LOOT_TABLES);
const renameRecipe = createIdMapper(RECIPES);
const renameAdvancement = createIdMapper(ADVANCEMENTS);
const renameStatistic = createIdMapper({ play_one_minute: 'play_time' });
const renameSound = createIdMapper({
  'item.sweet_berries.pick_from_bush': 'block.sweet_berry_bush.pick_berries',
});

type Rename = (id: string) => string | undefined;

/** Renames identifiers at every position where a command expects them, except for blocks. */
export function renameInCommand({ name, args }: Command): void {
  const renameArgument = (index: number, rename: Rename) => {
    if (args[index] !== undefined) args[index] = renameHead(args[index], rename);
  };
  switch (withoutDefaultNamespace(name)) {
    case 'give':
    case 'clear':
      renameArgument(1, renamePath);
      break;
    case 'replaceitem':
      renameArgument(args[0] === 'block' ? 5 : 3, renamePath);
      break;
    case 'playsound':
      renameArgument(0, renameSound);
      break;
    case 'stopsound':
      renameArgument(2, renameSound);
      break;
    case 'recipe':
      renameArgument(2, renameRecipe);
      break;
    case 'advancement':
      if (args[2] !== 'everything') renameArgument(3, renameAdvancement);
      break;
    case 'particle':
      if (args[0] !== undefined && isSameId(args[0], 'item')) renameArgument(1, renamePath);
      break;
    case 'loot':
      args.forEach((argument, index) => {
        if (argument === 'loot' || argument === 'fish') renameArgument(index + 1, renameLootTable);
      });
      break;
    case 'scoreboard':
      if (args[0] === 'objectives' && args[1] === 'add') args[3] = renameCriterion(args[3] ?? '');
      break;
  }
}

function renameHead(argument: string, rename: Rename): string {
  const structured = parseStructuredArgument(argument);
  structured.head = rename(structured.head) ?? structured.head;
  return renderStructuredArgument(structured);
}

/** Statistics are written as `minecraft.custom:minecraft.play_one_minute`. */
function renameCriterion(criterion: string): string {
  const match = /^((?:minecraft\.)?([a-z_]+):)([a-z0-9_.]+)$/.exec(criterion);
  if (!match) return criterion;
  const [, prefix, type, name] = match;
  const rename = type === 'custom' ? renameStatistic : renamePath;
  const renamed = rename(name!.replace('.', ':'));
  return renamed ? prefix + renamed.replace(':', '.') : criterion;
}

/** Renames identifiers in recipes, loot tables, predicates and advancements. */
export function renameInJson(object: DataObject): void {
  renameProperties(object, ['item', 'result', 'block'], renamePath);
  renameProperties(object, ['loot'], renameLootTable);
  renameProperties(object, ['recipe', 'recipes'], renameRecipe);
  if (isSameId(object.type, 'item')) renameProperties(object, ['name'], renamePath);
  if (isSameId(object.type, 'loot_table')) renameProperties(object, ['name'], renameLootTable);
  if (object.stat !== undefined) {
    const isCustom = isSameId(object.type, 'custom');
    renameProperties(object, ['stat'], isCustom ? renameStatistic : renamePath);
  }
}

/** Renames the parent of an advancement and the advancements that a player predicate checks. */
export function renameAdvancementReferences(object: DataObject): void {
  renameProperties(object, ['parent'], renameAdvancement);
  if (!isObject(object.advancements)) return;
  object.advancements = Object.fromEntries(
    Object.entries(object.advancements).map(([id, progress]) => [
      renameAdvancement(id) ?? id,
      progress,
    ]),
  );
}

/** Renames identifiers in item, block and entity data. */
export function renameInData(compound: DataObject): void {
  renameProperties(compound, ['id', 'Name'], renamePath);
  renameProperties(compound, ['DeathLootTable', 'LootTable'], renameLootTable);
  renameProperties(compound, ['SoundEvent'], renameSound);
}

/** Renames the states of blocks in world generation files. */
export function renameBlockState(object: DataObject): void {
  renameProperties(object, ['Name', 'block'], renamePath);
}

export function renameTagEntries(json: DataValue): void {
  if (isObject(json)) renameProperties(json, ['values'], renamePath);
}

function renameProperties(object: DataObject, properties: string[], rename: Rename): void {
  const renameValue = (value: DataValue): DataValue => {
    if (Array.isArray(value)) return value.map(renameValue);
    return typeof value === 'string' ? (rename(value) ?? value) : value;
  };
  for (const property of properties) {
    const value = object[property];
    if (value !== undefined) object[property] = renameValue(value);
  }
}
