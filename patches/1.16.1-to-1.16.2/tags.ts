import { type Command, createIdMapper, type DataObject, isSameId } from '#patch-api';

export const ITEM_TAGS = {
  'minecraft:furnace_materials': 'minecraft:stone_crafting_materials',
};

const renameTag = createIdMapper(ITEM_TAGS);

/** Renames `#minecraft:furnace_materials`. */
function renameReference(text: string): string {
  const renamed = text.startsWith('#') ? renameTag(text.slice(1)) : undefined;
  return renamed ? `#${renamed}` : text;
}

/** Renames the item tag in ingredients, item predicates, loot entries and other tags. */
export function renameItemTag(object: DataObject): void {
  const { tag, name, values } = object;
  if (typeof tag === 'string') object.tag = renameTag(tag) ?? tag;
  if (isSameId(object.type, 'tag') && typeof name === 'string') {
    object.name = renameTag(name) ?? name;
  }
  if (Array.isArray(values)) {
    object.values = values.map((value) =>
      typeof value === 'string' ? renameReference(value) : value,
    );
  }
}

/** `/clear <targets> <item>` is the only command that accepts item tags. */
export function renameItemTagArgument({ args }: Command): void {
  if (args[1] !== undefined) args[1] = renameReference(args[1]);
}
