import { type DataObject, isObject, type Reporter } from '#patch-api';

/** The trigger was replaced by a general one that also reports other uses of the item. */
export function convertHoneyCriterion(
  criterion: DataObject,
  { report }: { report: Reporter },
): void {
  const conditions = isObject(criterion.conditions) ? criterion.conditions : {};
  const { block, item, ...others } = conditions;
  if (item === undefined) {
    report.unsupported(
      'The trigger `safely_harvest_honey` was removed. Its replacement `item_used_on_block` needs an `item`, so split this criterion into one for `minecraft:glass_bottle` and one for `minecraft:shears`.',
    );
    return;
  }
  criterion.trigger = 'minecraft:item_used_on_block';
  criterion.conditions = {
    ...others,
    location: { smokey: true, block: block ?? { tag: 'minecraft:beehives' } },
    item,
  };
}

/** `copy_nbt` reads the profile of player heads from its new field. */
export function convertCopyNbt(lootFunction: DataObject): void {
  if (lootFunction.source !== 'block_entity' || !Array.isArray(lootFunction.ops)) return;
  for (const operation of lootFunction.ops) {
    if (!isObject(operation) || typeof operation.source !== 'string') continue;
    operation.source = operation.source.replace(/^Owner(?=$|\.)/, 'SkullOwner');
  }
}
