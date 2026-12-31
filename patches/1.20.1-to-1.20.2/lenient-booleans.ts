import type { DataObject } from '#patch-api';

const BOOLEAN_PROPERTIES = [
  'add',
  'append',
  'expand',
  'raining',
  'replace',
  'show_notification',
  'thundering',
  'treasure',
];

/** The game accepted booleans that were written as text and now ignores or rejects them. */
export function convertTextBooleans(object: DataObject): void {
  for (const property of BOOLEAN_PROPERTIES) {
    if (object[property] === 'true') object[property] = true;
    else if (object[property] === 'false') object[property] = false;
  }
}
