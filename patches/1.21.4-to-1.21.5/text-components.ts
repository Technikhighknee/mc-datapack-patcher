import {
  type DataObject,
  type DataValue,
  isObject,
  Literal,
  type Reporter,
  withNamespace,
} from '#patch-api';
import { type Place, parseData, visitGameObjects } from './game-data.ts';

/** Text components used to be JSON inside of a string. Now they are part of the data itself. */
export function inlineTextComponents(value: DataValue, place: Place, report: Reporter): DataValue {
  const inline = (text: DataValue): DataValue => inlineText(text, place, report);

  if (place.component) value = inlineInComponent(place.component, value, inline);
  if (place.path && isTextPath(place)) return inlineAll(value, inline);
  if (place.path && isObject(value) && /(?:^|\.)components$/.test(place.path)) {
    inlineInComponents(value, inline);
  }
  if (place.kind === 'block' && isObject(value) && value.custom_name !== undefined) {
    value.custom_name = inline(value.custom_name); // player heads
  }
  return visitGameObjects(value, place.kind === 'entity', (object, isEntity) => {
    for (const property of ['CustomName', 'LastOutput']) {
      if (object[property] !== undefined) object[property] = inline(object[property]);
    }
    if (isEntity && object.text !== undefined) object.text = inline(object.text); // text displays
    for (const side of [object.front_text, object.back_text]) {
      if (isObject(side)) inlineSignText(side, inline);
    }
    if (isObject(object.components)) {
      inlineInComponents(object.components, inline);
    }
  });
}

type Inline = (text: DataValue) => DataValue;

function inlineAll(value: DataValue, inline: Inline): DataValue {
  if (Array.isArray(value)) return value.map(inline);
  return isObject(value) ? value : inline(value);
}

function inlineSignText(side: DataObject, inline: Inline): void {
  for (const property of ['messages', 'filtered_messages']) {
    const messages = side[property];
    if (Array.isArray(messages)) side[property] = messages.map(inline);
  }
}

function inlineInComponents(components: DataObject, inline: Inline): void {
  for (const [id, component] of Object.entries(components)) {
    components[id] = inlineInComponent(withNamespace(id), component!, inline);
  }
}

function inlineInComponent(id: string, value: DataValue, inline: Inline): DataValue {
  switch (id) {
    case 'minecraft:custom_name':
    case 'minecraft:item_name':
      return inline(value);
    case 'minecraft:lore':
      return inlineAll(value, inline);
    case 'minecraft:written_book_content':
      if (isObject(value) && Array.isArray(value.pages)) {
        value.pages = value.pages.map((page) => inlinePage(page, inline));
      }
      return value;
    default:
      return value;
  }
}

function inlinePage(page: DataValue, inline: Inline): DataValue {
  if (!isObject(page)) return inline(page);
  if (page.raw !== undefined) page.raw = inline(page.raw);
  if (page.filtered !== undefined) page.filtered = inline(page.filtered);
  return page;
}

/** Whether `/data modify` writes a text component, or a list of them, to this path. */
function isTextPath({ kind, path = '' }: Place): boolean {
  if (kind === 'storage') return false;
  return (
    /(?:^|\.)(?:CustomName|LastOutput)$/.test(path) ||
    /^(?:text|custom_name)$/.test(path) ||
    isSignPath(path) ||
    /components\.\S*\blore"?\[-?\d+\]$/.test(path) ||
    /written_book_content"?\.pages(?:\[-?\d+\](?:\.(?:raw|filtered))?)?$/.test(path)
  );
}

export function isSignPath(path: string): boolean {
  return /(?:^|\.)(?:front|back)_text\.(?:filtered_)?messages(?:\[-?\d+\])?$/.test(path);
}

export function inlineText(text: DataValue, place: Place, report: Reporter): DataValue {
  if (typeof text !== 'string') return text;
  // A macro inserts JSON here, which is valid SNBT as well.
  if (/^\$\([A-Za-z0-9_]+\)$/.test(text)) return new Literal(text);
  // The game accepted a single unquoted word as text. It keeps its meaning.
  if (!/^\s*[{["']/.test(text)) return text;
  const component = parseData(text);
  if (component === undefined || containsNull(component)) {
    report.unsupported(
      `Text components are no longer JSON inside of a string, but this one cannot be read: ${text}. Write it as data, for example \`{text:"Hello"}\`.`,
    );
    return text;
  }
  const nested: Place = { kind: 'other', mode: 'create', isFile: place.isFile };
  return inlineTextComponents(component, nested, report);
}

function containsNull(value: DataValue): boolean {
  if (Array.isArray(value)) return value.some(containsNull);
  return value === null || (isObject(value) && Object.values(value).some((v) => containsNull(v!)));
}

const TEXT_CONTENT = ['text', 'translate', 'selector', 'score', 'keybind', 'nbt', 'extra'];

/**
 * Storages have no fixed format, but text components in them only work as text if they are written
 * in the current format, both for `interpret` and for copying them to names or lore.
 */
export function inlineTextInStorage(value: DataValue, place: Place, report: Reporter): DataValue {
  if (place.kind !== 'storage' && !isCustomComponent(place)) return value;
  const update = (current: DataValue): DataValue => {
    if (typeof current === 'string') {
      if (/^\s*"(?:\\.|[^"\\])*"\s*$/.test(current)) {
        report.warning(
          `Text components are no longer stored as JSON, so ${current} is displayed with its quotes. Remove them if this is a text component.`,
        );
        return current;
      }
      const text = /^\s*[{[]/.test(current) ? parseData(current) : undefined;
      if (text === undefined || !isTextComponent(text) || containsNull(text)) return current;
      if (place.kind !== 'storage' || place.mode === 'match') {
        report.warning(
          'Custom data contains a text component as a JSON string. If you display or copy it, write it as data instead of a string.',
        );
        return current;
      }
      report.warning(
        'A text component in a storage was converted from a JSON string to data. Check the commands that read it.',
      );
      return inlineTextComponents(text, { kind: 'other', mode: 'create' }, report);
    }
    if (Array.isArray(current)) return current.map(update);
    if (isObject(current)) {
      for (const [key, child] of Object.entries(current)) current[key] = update(child!);
    }
    return current;
  };
  return update(value);
}

function isCustomComponent(place: Place): boolean {
  return place.component === 'minecraft:custom_data';
}

function isTextComponent(value: DataValue): boolean {
  if (Array.isArray(value)) return value.length > 0 && value.some(isTextComponent);
  return isObject(value) && TEXT_CONTENT.some((property) => property in value);
}

/** SNBT has no booleans, so `true` would be displayed as `1`. */
export function keepBooleanArguments(value: DataValue, place: Place): DataValue {
  if (place.isFile) return value;
  return visitGameObjects(value, false, (object) => {
    if (typeof object.translate !== 'string' || !Array.isArray(object.with)) return;
    object.with = object.with.map((item) => (typeof item === 'boolean' ? String(item) : item));
  });
}
