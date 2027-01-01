import {
  cloneData,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  renameKey,
  type Usage,
} from '#patch-api';

/** More conditions for any item would need a criterion for every combination. */
const MAX_CONDITIONS = 3;

/** The enchantments an enchanted book contains are matched by a separate property now. */
export function convertBookPredicate(predicate: DataObject): void {
  if (isSameId(predicate.item, 'enchanted_book') && !('stored_enchantments' in predicate)) {
    renameKey(predicate, 'enchantments', 'stored_enchantments');
  }
}

/** Adds alternative criteria for books to criteria that used to accept books as well. */
export function matchEnchantedBooks(advancement: DataObject, { report }: Usage): void {
  const { criteria } = advancement;
  if (!isObject(criteria)) return;
  const names = Object.keys(criteria);
  for (const name of names) {
    const criterion = criteria[name];
    if (!isObject(criterion) || !isSameId(criterion.trigger, 'inventory_changed')) continue;
    const items = isObject(criterion.conditions) ? criterion.conditions.items : undefined;
    if (!Array.isArray(items)) continue;
    const affected = items.flatMap((item, index) => (matchedBooks(item) ? [index] : []));
    if (affected.length === 0) continue;
    if (affected.length > MAX_CONDITIONS) {
      report.warning(
        'These item conditions no longer match enchanted books, because `enchantments` only refers to the item itself. Add criteria with `stored_enchantments` if books should count.',
      );
      continue;
    }
    const alternatives: string[] = [];
    for (let books = 1; books < 2 ** affected.length; books++) {
      const copy = cloneData(criterion) as DataObject;
      const copiedItems = (copy.conditions as DataObject).items as DataObject[];
      for (const [bit, index] of affected.entries()) {
        if ((books >> bit) % 2 === 0) continue;
        const item = copiedItems[index]!;
        item.item = 'minecraft:enchanted_book';
        renameKey(item, 'enchantments', 'stored_enchantments');
      }
      const alternative = `${name}_enchanted_book${books > 1 ? `_${books}` : ''}`;
      if (alternative in criteria) continue;
      criteria[alternative] = copy;
      alternatives.push(alternative);
    }
    // Without requirements, the advancement requires every criterion.
    advancement.requirements ??= names.map((each) => [each]);
    for (const group of advancement.requirements as DataValue[]) {
      if (Array.isArray(group) && group.includes(name)) group.push(...alternatives);
    }
  }
}

function matchedBooks(item: DataValue): boolean {
  return (
    isObject(item) &&
    item.enchantments !== undefined &&
    item.item === undefined &&
    item.tag === undefined
  );
}
