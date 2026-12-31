import { type DataValue, isObject, isSameId, type PatchContext, type Reporter } from '#patch-api';

const BLOCK_TAG = 'minecraft:non_flammable_wood';
const ITEM_TAG = 'minecraft:overworld_natural_logs';

/**
 * Reports `{"tag": "..."}` in recipes, loot tables and predicates. Both names still exist in the
 * other registry, so the surrounding property decides what a tag means.
 */
export function reportRemovedTagPredicates(context: PatchContext): void {
  const isRemoved = (registry: string, tag: string) =>
    !context.resources(registry).some((file) => file.id === tag);
  const removedBlockTag = isRemoved('tags/blocks', BLOCK_TAG) ? BLOCK_TAG : undefined;
  const removedItemTag = isRemoved('tags/items', ITEM_TAG) ? ITEM_TAG : undefined;

  const visit = (value: DataValue, property: string, report: Reporter): void => {
    if (Array.isArray(value)) {
      for (const item of value) visit(item, property, report);
    } else if (isObject(value)) {
      const removed = property === 'block' ? removedBlockTag : removedItemTag;
      const isItemEntry = isSameId(value.type, 'tag') && removed !== undefined;
      const tag = isItemEntry ? value.name : value.tag;
      if (removed && isSameId(tag, removed)) {
        report.unsupported(
          `The vanilla ${property === 'block' ? 'block' : 'item'} tag \`#${removed}\` was removed. Define it in your datapack or use another tag.`,
        );
      }
      for (const [key, child] of Object.entries(value)) {
        if (child !== undefined) visit(child, key, report);
      }
    }
  };

  for (const registry of [
    'recipes',
    'advancements',
    'loot_tables',
    'predicates',
    'item_modifiers',
  ]) {
    for (const file of context.resources(registry)) {
      const json = context.readJson(file.path);
      if (json !== undefined) visit(json, '', context.reportAt(file.path));
    }
  }
}
