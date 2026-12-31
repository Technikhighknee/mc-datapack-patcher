import type { DataObject } from '#patch-api';

const BOOLEAN_PROPERTIES = ['announce_to_chat', 'blocked', 'hidden', 'show_toast'];

/** The game used to accept these mistakes and now rejects the whole advancement. */
export function convertLenientAdvancement(object: DataObject): void {
  const { requirements } = object;
  // Without requirements, all criteria are required, which is what an empty list meant.
  if (Array.isArray(requirements) && requirements.length === 0) delete object.requirements;
  for (const property of BOOLEAN_PROPERTIES) {
    if (object[property] === 'true') object[property] = true;
    else if (object[property] === 'false') object[property] = false;
  }
}
