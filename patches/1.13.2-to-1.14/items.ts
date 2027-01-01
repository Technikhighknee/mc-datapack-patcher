import { type Change, type DataValue, isObject, type } from '#patch-api';

export const itemChanges: Change[] = [
  {
    title: 'Every line of item lore is a text component',
    at: type('Display'),
    values: {
      Lore: { convert: (lore) => (Array.isArray(lore) ? lore.map(toTextComponent) : lore) },
    },
  },
];

function toTextComponent(line: DataValue): DataValue {
  return typeof line === 'string' && !isTextComponent(line) ? JSON.stringify({ text: line }) : line;
}

/** Versions 1.13 to 1.14.4 share a pack format, so a datapack may already use text components. */
function isTextComponent(line: string): boolean {
  try {
    return isObject(JSON.parse(line));
  } catch {
    return false;
  }
}
