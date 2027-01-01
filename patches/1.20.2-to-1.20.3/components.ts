import {
  type DataObject,
  type DataValue,
  isObject,
  isSnbt,
  Literal,
  type Reporter,
  type Usage,
} from '#patch-api';

const COLORS =
  'black dark_blue dark_green dark_aqua dark_red dark_purple gold gray dark_gray blue green aqua red light_purple yellow white'.split(
    ' ',
  );
const CLICK_ACTIONS = [
  'open_url',
  'run_command',
  'suggest_command',
  'change_page',
  'copy_to_clipboard',
];
const HOVER_ACTIONS = ['show_text', 'show_item', 'show_entity'];
const TEXT_PROPERTIES =
  'text translate fallback keybind selector nbt block entity storage insertion'.split(' ');
const BOOLEAN_PROPERTIES = 'bold italic underlined strikethrough obfuscated interpret'.split(' ');

/** Corrects text that is not an object, and lists of text. Nobody sees a difference. */
export function normalizeText(text: DataValue): DataValue {
  if (Array.isArray(text)) return text.length === 0 ? '' : text.map(normalizeText);
  return isObject(text) ? text : toText(text);
}

/**
 * Corrects mistakes in a text component that the game used to tolerate. The result looks the same
 * as before: numbers become text, and invalid styles, which had no effect, are removed.
 */
export function normalizeComponent(component: DataObject, { report }: Pick<Usage, 'report'>): void {
  for (const property of TEXT_PROPERTIES) {
    const value = component[property];
    if (value !== undefined) component[property] = toText(value);
  }
  for (const property of BOOLEAN_PROPERTIES) {
    const value = component[property];
    if (typeof value === 'string' && !isMacro(value)) {
      component[property] = value.toLowerCase() === 'true';
    }
  }
  // The property had no meaning before.
  if (typeof component.type === 'string') delete component.type;

  if (component.color !== undefined && !isValidColor(component.color)) delete component.color;
  if (isObject(component.clickEvent)) normalizeClickEvent(component, component.clickEvent);
  if (isObject(component.hoverEvent)) normalizeHoverEvent(component, component.hoverEvent, report);

  if (component.extra !== undefined) component.extra = normalizeText(component.extra);
  if (component.separator !== undefined) component.separator = normalizeText(component.separator);
  if (Array.isArray(component.with)) {
    // Numbers are allowed here.
    component.with = component.with.map((argument) =>
      Array.isArray(argument) ? normalizeText(argument) : argument,
    );
  }
  if (isObject(component.score)) {
    for (const [key, value] of Object.entries(component.score)) {
      if (value !== undefined) component.score[key] = toText(value);
    }
  }
}

function normalizeClickEvent(component: DataObject, event: DataObject): void {
  if (event.value !== undefined) event.value = toText(event.value);
  if (!isKnownAction(event.action, CLICK_ACTIONS) || typeof event.value !== 'string') {
    delete component.clickEvent;
  }
}

function normalizeHoverEvent(component: DataObject, event: DataObject, report: Reporter): void {
  const content = event.contents ?? event.value;
  if (!isKnownAction(event.action, HOVER_ACTIONS) || content === undefined || content === null) {
    delete component.hoverEvent;
    return;
  }
  if (event.action === 'show_text') {
    for (const property of ['contents', 'value']) {
      const text = event[property];
      if (text !== undefined) event[property] = normalizeText(text);
    }
  }
  const { contents } = event;
  // The game showed the item without data that it could not read.
  const tag = isObject(contents) ? contents.tag : undefined;
  if (event.action === 'show_item' && typeof tag === 'string' && !isMacro(tag) && !isSnbt(tag)) {
    delete (contents as DataObject).tag;
    report.repaired(
      `The item data \`${tag}\` is invalid, so the game showed the item without it. Now it would reject the whole text, so the data was removed.`,
    );
  }
  if (event.action === 'show_entity' && isObject(contents) && contents.name !== undefined) {
    contents.name = normalizeText(contents.name);
  }
}

function isKnownAction(action: DataValue | undefined, known: string[]): boolean {
  return typeof action === 'string' && (isMacro(action) || known.includes(action));
}

function isValidColor(color: DataValue): boolean {
  if (isMacro(color)) return true;
  return typeof color === 'string' && (COLORS.includes(color) || /^#[0-9a-f]{1,6}$/i.test(color));
}

/** Placeholders such as `$(color)` are only known when the function runs. */
function isMacro(value: DataValue): boolean {
  const text = value instanceof Literal ? value.text : value;
  return typeof text === 'string' && text.includes('$(');
}

function toText(value: DataValue): DataValue {
  if (value === null) return '';
  if (isMacro(value)) return value;
  if (value instanceof Literal) return value.text;
  return typeof value === 'number' || typeof value === 'boolean' ? String(value) : value;
}
