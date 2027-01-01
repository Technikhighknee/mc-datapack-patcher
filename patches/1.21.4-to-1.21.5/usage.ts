import { type DataObject, isSameId, type Usage } from '#patch-api';

/** Items merge the data of `entity_data` into the entity that they create. */
export function isStoredInItem({ parents }: Usage): boolean {
  return parents.at(-1)?.types.includes('DataComponentPatch') ?? false;
}

/** Whether the data describes a new entity of this type completely, so it gets defaults. */
export function isNew({ id }: DataObject, type: string, usage: Usage): boolean {
  return isSameId(id, type) && isComplete(usage);
}

/** Whether the data describes a new entity or block completely. */
export function isComplete(usage: Usage): boolean {
  return !usage.isPattern && !usage.isPartial && !usage.isExample && !isStoredInItem(usage);
}
