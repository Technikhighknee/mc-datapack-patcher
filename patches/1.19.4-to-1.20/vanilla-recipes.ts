import { type Command, createIdMapper, type DataObject, type DataValue } from '#patch-api';

const COLORS = [
  'black',
  'blue',
  'brown',
  'cyan',
  'gray',
  'green',
  'light_blue',
  'light_gray',
  'lime',
  'magenta',
  'orange',
  'pink',
  'purple',
  'red',
  'yellow',
];

/** Vanilla renamed the recipes that dye wool, beds and carpets, and the advancements for them. */
export const RENAMED_RECIPES: Record<string, string> = {};
export const RENAMED_ADVANCEMENTS: Record<string, string> = {};
for (const color of COLORS) {
  for (const [oldName, newName, category] of [
    [`${color}_wool`, `dye_${color}_wool`, 'building_blocks'],
    [`${color}_bed_from_white_bed`, `dye_${color}_bed`, 'decorations'],
    [`${color}_carpet_from_white_carpet`, `dye_${color}_carpet`, 'decorations'],
  ] as const) {
    RENAMED_RECIPES[`minecraft:${oldName}`] = `minecraft:${newName}`;
    RENAMED_ADVANCEMENTS[`minecraft:recipes/${category}/${oldName}`] =
      `minecraft:recipes/building_blocks/${newName}`;
  }
}

const renameRecipe = createIdMapper(RENAMED_RECIPES);
const renameAdvancement = createIdMapper(RENAMED_ADVANCEMENTS);

export function renameRecipesInAdvancement(object: DataObject): void {
  object.recipe = renameValue(object.recipe);
  object.recipes = renameValue(object.recipes);
}

function renameValue(value: DataValue | undefined): DataValue | undefined {
  if (typeof value === 'string') return renameRecipe(value) ?? value;
  return Array.isArray(value) ? value.map((item) => renameValue(item)!) : value;
}

/** `recipe give <targets> <recipe>` and `advancement grant <targets> only <advancement>`. */
export function renameRecipesInCommand(command: Command): void {
  const isRecipe = command.name === 'recipe';
  const index = isRecipe ? 2 : 3;
  const id = command.args[index];
  if (id === undefined) return;
  command.args[index] = (isRecipe ? renameRecipe(id) : renameAdvancement(id)) ?? id;
}
