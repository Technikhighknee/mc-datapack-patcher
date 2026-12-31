import { type DataValue, isObject, type PatchContext } from '#patch-api';
import { currentItemId, RENAMED_ITEM_TAGS } from './identifiers.ts';

const FORMER_TOOLS = [
  '#minecraft:swords',
  '#minecraft:axes',
  '#minecraft:pickaxes',
  '#minecraft:shovels',
  '#minecraft:hoes',
  'minecraft:trident',
];

/** Renames items in tags, and moves files that extend a renamed vanilla tag. */
export function convertItemTags(context: PatchContext): void {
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
  for (const file of context.resources('tags/items')) {
    updateValues(context, file.path, (value) => {
      if (typeof value === 'string') return [currentItemId(value)];
      if (isObject(value) && typeof value.id === 'string') value.id = currentItemId(value.id);
      return [value];
    });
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
