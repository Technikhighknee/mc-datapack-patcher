import {
  type Command,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  mapEmbeddedData,
  type Reporter,
  visitObjects,
} from '#patch-api';
import { normalizeComponent } from './components.ts';

/** Finds the argument that holds a text component, if the command has one. */
function findComponentArgument({ name, args }: Command): number | undefined {
  const [first = '', second = '', third = ''] = args;
  if (name === 'tellraw') return 1;
  if (name === 'title') return /^(?:title|subtitle|actionbar)$/.test(second) ? 2 : undefined;
  if (name === 'bossbar') {
    if (first === 'add') return 2;
    return first === 'set' && third === 'name' ? 3 : undefined;
  }
  if (name === 'team') {
    if (first === 'add') return 2;
    const isText = /^(?:displayName|prefix|suffix)$/.test(third);
    return first === 'modify' && isText ? 3 : undefined;
  }
  if (name === 'scoreboard' && first === 'objectives') {
    if (second === 'add') return 4;
    return second === 'modify' && args[3] === 'displayname' ? 4 : undefined;
  }
  return undefined;
}

export function normalizeTextInCommand(command: Command, report: Reporter): void {
  const componentIndex = findComponentArgument(command);
  if (componentIndex !== undefined) {
    const component = command.args[componentIndex];
    if (component) command.args[componentIndex] = normalizeJson(component);
    return;
  }
  // These commands can clear the name of an existing entity, which has no equivalent.
  const canClearName = command.name === 'data';
  const end = command.freeTextStart;
  command.args = command.args.map((argument, index) => {
    if (index >= end) return argument;
    if (isTextValue(command, index)) {
      return mapQuotedString(argument, (text) =>
        text.trim() === '' ? reportClearedName(report) : normalizeJson(text),
      );
    }
    return mapEmbeddedData(argument, (value) =>
      visitObjects(value, (object) => {
        const isTextDisplay =
          command.name === 'summon' && isSameId(command.args[0], 'text_display');
        if (isTextDisplay && object === value) normalizeProperty(object, 'text');
        normalizeTextInData(object, canClearName ? report : undefined);
      }),
    );
  });
}

/** `data modify entity @s CustomName set value '...'` */
function isTextValue(command: Command, index: number): boolean {
  if (command.name !== 'data' || command.args[index - 1] !== 'value') return false;
  const path = command.args.slice(0, index).find((argument, position) => {
    const isPath = position >= 3 && command.args[1] !== 'storage';
    return (
      isPath &&
      /(?:^|\.)(?:CustomName|display\.Name|Lore|messages|text)(?:\[-?\d*\])?$/.test(argument)
    );
  });
  return path !== undefined;
}

/** Normalizes the names, texts and lore in entity, item and block data. */
export function normalizeTextInData(object: DataObject, clearedNameReport?: Reporter): void {
  if (typeof object.CustomName === 'string') {
    const isEmpty = /^\s*(?:null|\[\s*\])?\s*$/.test(object.CustomName);
    if (!isEmpty) normalizeProperty(object, 'CustomName');
    else if (clearedNameReport) object.CustomName = reportClearedName(clearedNameReport);
    else delete object.CustomName;
  }
  if (isObject(object.display)) {
    normalizeProperty(object.display, 'Name');
    normalizeList(object.display, 'Lore');
  }
  for (const side of [object.front_text, object.back_text]) {
    if (isObject(side)) {
      normalizeList(side, 'messages');
      normalizeList(side, 'filtered_messages');
    }
  }
  // Pages of a book and quill are plain text. Only signed books have an author.
  if (object.author !== undefined || object.title !== undefined) normalizeList(object, 'pages');
  if (isSameId(object.id, 'text_display')) normalizeProperty(object, 'text');
}

function reportClearedName(report: Reporter): string {
  report.warning(
    'An empty text no longer removes a custom name. The entity now gets an empty name instead.',
  );
  return '""';
}

function normalizeProperty(object: DataObject, property: string): void {
  const text = object[property];
  if (typeof text === 'string' && text !== '') object[property] = normalizeJson(text);
}

function normalizeList(object: DataObject, property: string): void {
  const list = object[property];
  if (!Array.isArray(list)) return;
  object[property] = list.map((text) => (typeof text === 'string' ? normalizeJson(text) : text));
}

/** Normalizes a text component that is written as JSON. */
function normalizeJson(json: string): string {
  const text = json.trim();
  if (/^(?:true|false|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)$/.test(text)) return `"${text}"`;
  if (/^(?:null|\[\s*\])$/.test(text)) return '""';
  // Placeholders outside of quotes cannot be parsed as JSON, and must not be rewritten as SNBT.
  return isJson(text) ? mapEmbeddedData(text, normalizeComponent) : json;
}

function isJson(text: string): boolean {
  try {
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
}

function mapQuotedString(argument: string, transform: (text: string) => string): string {
  if (!/^["']/.test(argument)) return argument;
  // The API only parses lists and compounds, so the string is wrapped in a list.
  const list = mapEmbeddedData(`[${argument}]`, (value) =>
    Array.isArray(value)
      ? value.map((text): DataValue => (typeof text === 'string' ? transform(text) : text))
      : value,
  );
  return list.slice(1, -1);
}
