import { type DataObject, isObject } from '#patch-api';

/** Structure names in location predicates are lower case now, e.g. `endcity`. */
export function lowerCaseStructure(predicate: DataObject): void {
  if (typeof predicate.feature === 'string') predicate.feature = predicate.feature.toLowerCase();
}

/** A tool breaks when no durability is left. It used to break one use later, at `-1`. */
export function convertBrokenDurability(criterion: DataObject): void {
  const { conditions } = criterion;
  if (!isObject(conditions)) return;
  const { durability } = conditions;
  if (durability === -1) conditions.durability = 0;
  if (isObject(durability) && durability.max === -1) {
    durability.max = 0;
    if (durability.min === -1) durability.min = 0;
  }
}
