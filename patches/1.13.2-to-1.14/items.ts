import { type DataObject, isObject } from '#patch-api';

/** Item lore was plain text and is now a text component in every line. */
export function convertLore(compound: DataObject): void {
  const display = compound.display;
  if (!isObject(display) || !Array.isArray(display.Lore)) return;
  display.Lore = display.Lore.map((line) =>
    typeof line === 'string' && !isTextComponent(line) ? JSON.stringify({ text: line }) : line,
  );
}

/** Versions 1.13 to 1.14.4 share a pack format, so a datapack may already use text components. */
function isTextComponent(line: string): boolean {
  try {
    const value: unknown = JSON.parse(line);
    return typeof value === 'object' && value !== null;
  } catch {
    return false;
  }
}
