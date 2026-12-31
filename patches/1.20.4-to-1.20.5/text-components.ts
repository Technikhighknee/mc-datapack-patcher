import {
  type DataObject,
  type DataValue,
  isObject,
  mapEmbeddedData,
  replaceProperties,
  visitObjects,
} from '#patch-api';
import type { Conversion } from './conversion.ts';
import { convertPath, type PathKind } from './data-paths.ts';
import { convertGameData } from './game-data.ts';
import { currentItemId } from './identifiers.ts';
import { convertItemTag } from './item-tag.ts';
import { parseData, toInteger, toJson } from './snbt.ts';

const PATH_KINDS: PathKind[] = ['entity', 'block', 'storage'];

/** Converts items in hover events and data paths in a text component. */
export function convertText(component: DataValue, conversion: Conversion): DataValue {
  return visitObjects(component, (object) => {
    if (object.action === 'show_item') convertShownItem(object, conversion);
    convertDisplayedPath(object, conversion);
  });
}

/** Converts a text component that is stored as a JSON string. */
export function convertTextString(text: string, conversion: Conversion): string {
  if (!/show_item|"nbt"/.test(text) || !/^\s*[{[]/.test(text)) return text;
  return mapEmbeddedData(text, (component) => convertText(component, conversion));
}

/** `{ "nbt": "SelectedItem.tag.example", "entity": "@s" }` */
export function convertDisplayedPath(object: DataObject, { report }: Conversion): void {
  if (typeof object.nbt !== 'string') return;
  const kind = PATH_KINDS.find((property) => typeof object[property] === 'string');
  if (kind) object.nbt = convertPath(object.nbt, kind, report).path;
}

function convertShownItem(event: DataObject, conversion: Conversion): void {
  const { contents, value } = event;
  if (isObject(contents)) {
    if (typeof contents.id !== 'string') return;
    const tag = typeof contents.tag === 'string' ? parseData(contents.tag) : undefined;
    if (contents.tag !== undefined && !isObject(tag)) {
      conversion.report.unsupported(
        'The item data in this hover event cannot be read. Replace `tag` with `components`.',
      );
      return;
    }
    contents.id = currentItemId(contents.id);
    delete contents.tag;
    if (!isObject(tag)) return;
    const components = convertItemTag(tag, contents.id, conversion);
    if (Object.keys(components).length > 0) contents.components = toJson(components);
    return;
  }
  // The older form is an item stack written as a string.
  const stack = typeof value === 'string' ? parseData(value) : undefined;
  if (!isObject(stack)) return;
  const converted = convertGameData(stack, conversion);
  if (!isObject(converted) || converted.id === undefined) return;
  replaceProperties(
    event,
    Object.entries(event).map(([key, child]) =>
      key === 'value'
        ? ['contents', toJson({ ...converted, count: toInteger(converted.count ?? 1) })]
        : [key, child],
    ),
  );
}

const JSON_STRING = /^\s*(?:"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|[^\s"'{}[\]:;,=#\\]+)\s*$/;

/** Whether the game accepts a string as a text component. A macro argument may make it valid. */
export function isValidText(text: string): boolean {
  if (text.includes('$(')) return true;
  return /^\s*[{[]/.test(text) ? parseData(text) !== undefined : JSON_STRING.test(text);
}

/**
 * Writes a text component like the game stores it in item components: with sorted properties and
 * without redundant objects. Returns undefined for components whose stored form is not obvious.
 */
export function storedItemText(text: string): string | undefined {
  const component = /^\s*[{[]/.test(text) ? parseData(text) : parseString(text);
  if (component === undefined) return undefined;
  const simplified = simplifyText(component);
  return simplified === undefined ? undefined : JSON.stringify(simplified);
}

function parseString(text: string): string | undefined {
  try {
    const value: unknown = JSON.parse(text);
    return typeof value === 'string' ? value : undefined;
  } catch {
    return undefined;
  }
}

const PLAIN_PROPERTIES = new Set(
  'text translate fallback keybind color bold italic underlined strikethrough obfuscated font insertion'.split(
    ' ',
  ),
);

function simplifyText(component: DataValue): DataValue | undefined {
  if (typeof component === 'string') return component;
  if (Array.isArray(component)) {
    const [first, ...siblings] = component;
    const parent = first === undefined ? undefined : simplifyText(first);
    if (parent === undefined || siblings.length === 0) return parent;
    const object: DataObject = isObject(parent) ? parent : { text: parent };
    const own = Array.isArray(object.extra) ? object.extra : [];
    return simplifyText({ ...object, extra: [...own, ...siblings] });
  }
  if (!isObject(component)) return undefined;
  const simplified: DataObject = {};
  for (const key of Object.keys(component).sort()) {
    const value = component[key]!;
    if (key === 'extra' || key === 'with') {
      const children = Array.isArray(value) ? value.map(simplifyText) : [undefined];
      if (children.includes(undefined)) return undefined;
      simplified[key] = children as DataValue[];
    } else if (!PLAIN_PROPERTIES.has(key) || typeof value === 'object') {
      return undefined;
    } else {
      simplified[key] = key === 'color' ? storedColor(String(value)) : value;
    }
  }
  const isPlain = Object.keys(simplified).length === 1 && typeof simplified.text === 'string';
  return isPlain ? simplified.text : simplified;
}

function storedColor(color: string): string {
  return color.startsWith('#') ? color.toUpperCase() : color;
}
