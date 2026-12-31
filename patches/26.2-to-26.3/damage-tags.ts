import { type DataObject, isObject } from '#patch-api';

/** Adds the `#` that damage tags now need, because entries can also be single damage types. */
export function markDamageTags(damagePredicate: DataObject): void {
  if (!Array.isArray(damagePredicate.tags)) return;
  for (const tag of damagePredicate.tags) {
    if (!isObject(tag) || tag.expected === undefined || typeof tag.id !== 'string') continue;
    if (!tag.id.startsWith('#')) tag.id = `#${tag.id}`;
  }
}
