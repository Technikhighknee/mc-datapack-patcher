import { customOperation, type DataValue, isObject, type PatchContext } from '#patch-api';
import { RENAMED_ITEM_TAGS } from './identifiers.ts';

const FORMER_TOOLS = [
  '#minecraft:swords',
  '#minecraft:axes',
  '#minecraft:pickaxes',
  '#minecraft:shovels',
  '#minecraft:hoes',
  'minecraft:trident',
];

export const moveItemTags = customOperation(
  'Move the item tags `axolotl_tempt_items` and `tools`',
  moveFiles,
);

/** Moves files that extend a renamed vanilla tag. */
function moveFiles(context: PatchContext): void {
  // `breaks_decorated_pots` contained `tools`. With the new name it would contain itself.
  updateValues(context, tagPath('breaks_decorated_pots'), (value) =>
    entryId(value) === '#minecraft:tools' ? toolValues(context) : [value],
  );
  for (const [from, to] of Object.entries(RENAMED_ITEM_TAGS)) {
    const source = tagPath(from);
    if (!context.exists(source)) continue;
    if (!context.exists(tagPath(to))) context.move(source, tagPath(to));
    else {
      context
        .reportAt(source)
        .unsupported(
          `The vanilla tag \`${from}\` was renamed to \`${to}\`, which this datapack also defines. Merge both files.`,
        );
    }
  }
}

const tagPath = (name: string) => `data/minecraft/tags/items/${name}.json`;

const entryId = (value: DataValue) => (isObject(value) ? value.id : value);

/** The content of `tools` in this datapack, or in the game if it is not changed. */
function toolValues(context: PatchContext): DataValue[] {
  const tools = context.exists(tagPath('tools')) ? context.readJson(tagPath('tools')) : undefined;
  return isObject(tools) && Array.isArray(tools.values) ? tools.values : FORMER_TOOLS;
}

function updateValues(
  context: PatchContext,
  path: string,
  update: (value: DataValue) => DataValue[],
): void {
  const tag = context.exists(path) ? context.readJson(path) : undefined;
  if (!isObject(tag) || !Array.isArray(tag.values)) return;
  tag.values = tag.values.flatMap(update);
  context.writeJson(path, tag);
}
