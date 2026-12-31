import {
  type Command,
  createIdMapper,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  parseStructuredArgument,
  renderStructuredArgument,
} from '#patch-api';

const renameItem = createIdMapper({
  sign: 'oak_sign',
  stone_slab: 'smooth_stone_slab',
  rose_red: 'red_dye',
  cactus_green: 'green_dye',
  dandelion_yellow: 'yellow_dye',
});

const renameBlock = createIdMapper({
  sign: 'oak_sign',
  wall_sign: 'oak_wall_sign',
  stone_slab: 'smooth_stone_slab',
});

const renameItemOrBlock = (id: string) => renameItem(id) ?? renameBlock(id);

export const RECIPES = {
  'minecraft:sign': 'minecraft:oak_sign',
  'minecraft:cactus_green': 'minecraft:green_dye',
  'minecraft:light_blue_dye_from_lapis_bonemeal': 'minecraft:light_blue_dye_from_blue_white_dye',
  'minecraft:light_gray_dye_from_gray_bonemeal': 'minecraft:light_gray_dye_from_gray_white_dye',
  'minecraft:light_gray_dye_from_ink_bonemeal': 'minecraft:light_gray_dye_from_black_white_dye',
  'minecraft:magenta_dye_from_lapis_ink_bonemeal': 'minecraft:magenta_dye_from_blue_red_white_dye',
  'minecraft:magenta_dye_from_lapis_red_pink': 'minecraft:magenta_dye_from_blue_red_pink',
  'minecraft:pink_dye_from_red_bonemeal': 'minecraft:pink_dye_from_red_white_dye',
};

export const LOOT_TABLES = {
  'minecraft:chests/village_blacksmith': 'minecraft:chests/village/village_weaponsmith',
  'minecraft:entities/mushroom_cow': 'minecraft:entities/mooshroom',
};

const renameRecipe = createIdMapper(RECIPES);
const renameLootTable = createIdMapper(LOOT_TABLES);

type Rename = (id: string) => string | undefined;

/** Renames identifiers at every position where a command expects an item, block or recipe. */
export function renameInCommand(command: Command): void {
  const { args } = command;
  switch (command.name.replace(/^minecraft:/, '')) {
    case 'give':
    case 'clear':
      renameArgument(args, 1, renameItem);
      break;
    case 'replaceitem':
      renameArgument(args, args[0] === 'block' ? 5 : 3, renameItem);
      break;
    case 'setblock':
      renameArgument(args, 3, renameBlock);
      break;
    case 'fill':
      renameArgument(args, 6, renameBlock);
      if (args[7] === 'replace') renameArgument(args, 8, renameBlock);
      break;
    case 'clone':
      if (args[9] === 'filtered') renameArgument(args, 10, renameBlock);
      break;
    case 'execute':
      args.forEach((argument, index) => {
        const isCondition = args[index - 1] === 'if' || args[index - 1] === 'unless';
        if (argument === 'block' && isCondition) renameArgument(args, index + 4, renameBlock);
      });
      break;
    case 'particle':
      renameArgument(args, 1, renameItemOrBlock);
      break;
    case 'recipe':
      renameArgument(args, 2, renameRecipe);
      break;
    case 'scoreboard':
      if (args[0] === 'objectives' && args[1] === 'add') args[3] = renameCriterion(args[3] ?? '');
      break;
  }
}

function renameArgument(args: string[], index: number, rename: Rename): void {
  const argument = args[index];
  if (argument === undefined) return;
  const structured = parseStructuredArgument(argument);
  structured.head = rename(structured.head) ?? structured.head;
  args[index] = renderStructuredArgument(structured);
}

/** Statistics are written as `minecraft.used:minecraft.sign`. */
function renameCriterion(criterion: string): string {
  const match =
    /^((?:minecraft\.)?(?:mined|crafted|used|broken|picked_up|dropped):)([a-z0-9_.]+)$/.exec(
      criterion,
    );
  const renamed = match && renameItemOrBlock(match[2]!.replace('.', ':'));
  return renamed ? match[1] + renamed.replace(':', '.') : criterion;
}

/** Renames identifiers in recipes, loot tables and advancements. */
export function renameInJson(object: DataObject): void {
  renameProperties(object, ['item', 'result'], renameItem);
  renameProperties(object, ['block'], renameBlock);
  renameProperties(object, ['recipe', 'recipes'], renameRecipe);
  renameProperties(object, ['loot'], renameLootTable);
  if (isSameId(object.type, 'item')) renameProperties(object, ['name'], renameItem);
  if (isSameId(object.type, 'loot_table')) renameProperties(object, ['name'], renameLootTable);
}

/** Renames identifiers in item, block and entity data. */
export function renameInData(compound: DataObject): void {
  // The block entity of a sign is still called `sign`.
  const isSignBlockEntity =
    'x' in compound || Object.keys(compound).some((key) => /^Text[1-4]$/.test(key));
  if (!isSignBlockEntity) renameProperties(compound, ['id'], renameItem);
  renameProperties(compound, ['CanPlaceOn', 'CanDestroy'], renameBlock);
  const isBlockState = Object.keys(compound).every((key) => key === 'Name' || key === 'Properties');
  if (isBlockState) renameProperties(compound, ['Name'], renameBlock);
  renameProperties(compound, ['LootTable', 'DeathLootTable'], renameLootTable);
}

export function renameTagEntries(json: DataValue): void {
  if (isObject(json)) renameProperties(json, ['values'], renameItemOrBlock);
}

function renameProperties(object: DataObject, properties: string[], rename: Rename): void {
  const renameValue = (value: DataValue): DataValue => {
    if (Array.isArray(value)) return value.map(renameValue);
    if (typeof value !== 'string') return value;
    // `CanPlaceOn` may contain block states such as `sign[rotation=4]`.
    const [id] = /^[^[]*/.exec(value)!;
    return (rename(id) ?? id) + value.slice(id.length);
  };
  for (const property of properties) {
    const value = object[property];
    if (value !== undefined) object[property] = renameValue(value);
  }
}
