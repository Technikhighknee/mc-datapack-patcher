import { type DataObject, isObject, isSameId, type Reporter, renameKey } from '#patch-api';

/** The enchantments an enchanted book contains are matched by a separate property now. */
export function convertBookPredicate(predicate: DataObject): void {
  if (isSameId(predicate.item, 'enchanted_book') && !('stored_enchantments' in predicate)) {
    renameKey(predicate, 'enchantments', 'stored_enchantments');
  }
}

/** A predicate without an item used to match enchanted books as well. */
export function reviewAnyItemPredicates(criterion: DataObject, report: Reporter): void {
  const items = isObject(criterion.conditions) ? criterion.conditions.items : undefined;
  const matchesAnyItem = (Array.isArray(items) ? items : []).some(
    (item) => isObject(item) && item.enchantments !== undefined && item.item === undefined,
  );
  if (matchesAnyItem) {
    report.warning(
      'This item condition no longer matches enchanted books, because `enchantments` only refers to the item itself. Add a second criterion with `stored_enchantments` if books should count.',
    );
  }
}
