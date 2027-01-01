import type { DataObject, Usage } from '#patch-api';

const PLACEHOLDER = /%(?:(\d+)\$)?([A-Za-z%]|$)/g;

/**
 * Placeholders without an argument were shown as nothing. Now they prevent the whole text from
 * being formatted. A `fallback` without them keeps the old appearance, and resource packs can
 * still translate the unchanged key.
 */
export function addFallbackForMissingArguments(component: DataObject, { isPattern }: Usage): void {
  const { translate } = component;
  if (isPattern || typeof translate !== 'string' || component.fallback !== undefined) return;
  const placeholders = [...translate.matchAll(PLACEHOLDER)];
  // Texts with other formats such as `%d` or a lone `%` were never formatted.
  const isInvalid = placeholders.some(([text, , format]) => format !== 's' && text !== '%%');
  if (isInvalid || translate.replace(PLACEHOLDER, '').includes('%')) return;

  const argumentCount = Array.isArray(component.with) ? component.with.length : 0;
  let next = 0;
  const fallback = translate.replace(PLACEHOLDER, (text, position: string | undefined) => {
    if (text === '%%') return text;
    const index = position === undefined ? next++ : Number(position) - 1;
    return index < argumentCount ? text : '';
  });
  if (fallback !== translate) component.fallback = fallback;
}
