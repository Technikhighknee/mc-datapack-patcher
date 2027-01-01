import { type DataObject, type DataValue, isObject } from '#patch-api';
import { parseData } from './snbt.ts';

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
