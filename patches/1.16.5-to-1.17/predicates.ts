import {
  type DataObject,
  type DataValue,
  isObject,
  replaceProperties,
  visitObjects,
} from '#patch-api';

/** Item and block predicates accept lists: `"item": "stick"` is `"items": ["stick"]` now. */
export function convertPredicates(json: DataValue): void {
  // The icon of an advancement also has the property `item`, but it is not a predicate.
  const root = isObject(json) && isObject(json.criteria) ? json.criteria : json;
  visitObjects(root, convertPredicate);
}

function convertPredicate(object: DataObject): void {
  convertToList(object, 'item', 'items');
  if (isObject(object.block)) convertToList(object.block, 'block', 'blocks');
}

function convertToList(object: DataObject, from: string, to: string): void {
  const id = object[from];
  if (typeof id !== 'string') return;
  replaceProperties(
    object,
    Object.entries(object).map(([key, value]) => (key === from ? [to, [id]] : [key, value])),
  );
}
