import {
  type Command,
  type DataObject,
  type DataValue,
  isObject,
  mapEmbeddedData,
  type Reporter,
  replaceProperties,
  visitObjects,
} from '#patch-api';
import { mapDataPaths } from './data-paths.ts';

const LINES = ['Text1', 'Text2', 'Text3', 'Text4'];
const EMPTY_LINE = '{"text":""}';
/** Properties of items and falling blocks that hold the data of a block. */
const BLOCK_DATA_KEYS = ['BlockEntityTag', 'TileEntityData'];

const PATH =
  /^((?:.*\.)?(?:BlockEntityTag|TileEntityData)\.)?(Text[1-4]|Color|GlowingText)(?![\w-])/;

/** Data is either written to a new block, or compared with an existing one. */
type Usage = 'write' | 'compare';

function isSign(data: DataObject): boolean {
  return (
    LINES.some((line) => line in data) || 'GlowingText' in data || typeof data.Color === 'string'
  );
}

/** Lines that are not valid text components were empty. */
function toValidLine(line: DataValue | undefined): string {
  if (typeof line !== 'string') return EMPTY_LINE;
  try {
    const component: unknown = JSON.parse(line);
    const isEmpty = component === null || (Array.isArray(component) && component.length === 0);
    return isEmpty ? EMPTY_LINE : line;
  } catch {
    return EMPTY_LINE;
  }
}

/** Moves the text of a sign to its front side. */
function convertSign(data: DataObject, usage: Usage, report: Reporter): void {
  if (!isSign(data)) return;
  const frontText: DataObject = {};
  if (usage === 'write') {
    // The game discards the text if the list does not have exactly four valid lines.
    frontText.messages = LINES.map((line) => toValidLine(data[line]));
    report.info(
      'Players can now edit placed signs that contain plain text. Add `is_waxed:1b` to the sign to prevent this.',
    );
  } else {
    const lines = LINES.map((line) => data[line]).filter((text) => text !== undefined);
    if (lines.length > 0) {
      frontText.messages = lines;
      report.warning(
        'The lines of a sign are now a list. This check matches the text in any line. To check a certain line, use `execute if data block <pos> front_text.messages[<index>]`.',
      );
    }
  }
  if (data.Color !== undefined) frontText.color = data.Color;
  if (data.GlowingText !== undefined) frontText.has_glowing_text = data.GlowingText;

  const remaining = Object.entries(data).filter(
    ([key]) => !LINES.includes(key) && key !== 'Color' && key !== 'GlowingText',
  );
  replaceProperties(data, [...remaining, ['front_text', frontText]]);
}

/** Converts signs that are stored in items or falling blocks. */
export function convertSignItems(command: Command, report: Reporter): void {
  const isCondition = command.name === 'execute' || command.name === 'clear';
  command.args = command.args.map((argument) => {
    const usage = isCondition || argument.startsWith('@') ? 'compare' : 'write';
    return mapEmbeddedData(argument, (value) => convertNestedSigns(value, usage, report));
  });
}

/** Converts items in the string properties `nbt` (predicates) and `tag` (loot functions). */
export function convertSignItemsInJson(object: DataObject, report: Reporter): void {
  for (const [key, usage] of [
    ['nbt', 'compare'],
    ['tag', 'write'],
  ] as const) {
    const text = object[key];
    if (typeof text !== 'string') continue;
    object[key] = mapEmbeddedData(text, (value) => convertNestedSigns(value, usage, report));
  }
}

function convertNestedSigns(value: DataValue, usage: Usage, report: Reporter): DataValue {
  return visitObjects(value, (object) => {
    for (const key of BLOCK_DATA_KEYS) {
      const data = object[key];
      if (isObject(data)) convertSign(data, usage, report);
    }
  });
}

/** Converts the block data of `/setblock`, `/fill` and `execute if block`. */
export function convertPlacedSigns(command: Command, report: Reporter): void {
  const usage = command.name === 'execute' ? 'compare' : 'write';
  const convert = (value: DataValue): DataValue => {
    if (isObject(value)) convertSign(value, usage, report);
    return value;
  };
  command.args = command.args.map((argument) =>
    argument.startsWith('@') ? argument : mapEmbeddedData(argument, convert),
  );
}

/** `data merge block` only replaces the given lines, but a list can only be replaced completely. */
export function convertMergedSign(command: Command, report: Reporter): void {
  const [action, target] = command.args;
  if (target !== 'block' || !/^(?:merge|modify)$/.test(action ?? '')) return;
  const dataIndex = action === 'merge' ? 5 : command.args.indexOf('value') + 1;
  const data = command.args[dataIndex];
  if (data === undefined) return;
  let singleLine: [index: number, text: string] | undefined;
  command.args[dataIndex] = mapEmbeddedData(data, (value) => {
    if (!isObject(value) || !isSign(value)) return value;
    const lines = LINES.filter((line) => line in value);
    if (lines.length === 4) convertSign(value, 'write', report);
    else if (lines.length === 0) convertSign(value, 'compare', report);
    else if (action === 'merge' && lines.length === 1 && Object.keys(value).length === 1) {
      const text = value[lines[0]!];
      singleLine = [LINES.indexOf(lines[0]!), toValidLine(text)];
    } else {
      report.unsupported(
        'The lines of a sign are now stored in the list `front_text.messages`, which cannot be merged partially. Use one command per line: `data modify block <pos> front_text.messages[0] set value ...`.',
      );
    }
    return value;
  });
  if (singleLine) {
    const [index, text] = singleLine;
    const position = command.args.slice(2, 5);
    command.args = ['modify', 'block', ...position, linePath(index), 'set', 'value', quote(text)];
  }
}

export function convertSignPaths(command: Command): void {
  mapDataPaths(command, (path, target) => {
    const updated = convertSignPath(path);
    // Other entities and storages can have a `Color` of their own.
    return target === 'block' || /BlockEntityTag|TileEntityData/.test(path) ? updated : path;
  });
  // Without one of its four lines, the whole text would be invalid.
  if (command.args[0] === 'remove' && /front_text\.messages\[\d\]$/.test(command.args.at(-1)!)) {
    command.args = ['modify', ...command.args.slice(1), 'set', 'value', quote(EMPTY_LINE)];
  }
}

/** Converts text components that show data of a block. */
export function convertSignTextComponent(component: DataObject): void {
  if (typeof component.nbt === 'string' && typeof component.block === 'string') {
    component.nbt = convertSignPath(component.nbt);
  }
}

function convertSignPath(path: string): string {
  return path.replace(PATH, (_match, prefix: string | undefined, key: string) => {
    const line = LINES.indexOf(key);
    const property = key === 'Color' ? 'front_text.color' : 'front_text.has_glowing_text';
    return (prefix ?? '') + (line >= 0 ? linePath(line) : property);
  });
}

function linePath(index: number): string {
  return `front_text.messages[${index}]`;
}

function quote(text: string): string {
  return `'${text.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`;
}
