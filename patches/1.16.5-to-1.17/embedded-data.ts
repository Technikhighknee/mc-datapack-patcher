import { type DataObject, mapEmbeddedData, type Reporter, visitObjects } from '#patch-api';

/**
 * Transforms SNBT that JSON files contain as text: `tag` of the loot function `set_nbt` and `nbt`
 * of advancement predicates.
 */
export function updateEmbeddedData(
  update: (compound: DataObject, report: Reporter) => void,
): (object: DataObject, location: { report: Reporter }) => void {
  return (object, { report }) => {
    for (const property of ['tag', 'nbt']) {
      const text = object[property];
      if (typeof text !== 'string') continue;
      object[property] = mapEmbeddedData(text, (value) =>
        visitObjects(value, (compound) => update(compound, report)),
      );
    }
  };
}
