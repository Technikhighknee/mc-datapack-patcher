import { cloneData, type DataValue } from '../formats/data.ts';
import { parseJson, stringifyJson } from '../formats/json.ts';
import { parseSnbt, stringifySnbt } from '../formats/snbt.ts';
import { DataSyntaxError } from '../formats/text-scanner.ts';
import { findClosingQuote, splitTopLevel } from '../formats/text-splitting.ts';

/** JSON or SNBT inside a command argument. */
export interface EmbeddedData {
  value: DataValue;
  stringify(value: DataValue): string;
}

/**
 * Every operation looks at every command, so the same text is parsed many times. The cache is
 * emptied when it is full, which keeps the memory of large migrations limited.
 */
const parsedTexts = new Map<string, EmbeddedData | undefined>();
const MAX_PARSED_TEXTS = 20_000;

/** Parses a compound or list written as JSON or SNBT. Returns undefined for anything else. */
export function parseEmbeddedData(text: string): EmbeddedData | undefined {
  if (!parsedTexts.has(text)) {
    if (parsedTexts.size >= MAX_PARSED_TEXTS) parsedTexts.clear();
    parsedTexts.set(text, parseUncached(text));
  }
  const data = parsedTexts.get(text);
  return data && { ...data, value: cloneData(data.value) };
}

function parseUncached(text: string): EmbeddedData | undefined {
  if (!/^[{[]/.test(text)) return undefined;
  try {
    const { value } = parseJson(text, { preserveNumberText: true });
    return { value, stringify: toJson };
  } catch {
    // Not strict JSON, so it is SNBT or not data at all.
  }
  try {
    const value = parseSnbt(text);
    return { value, stringify: isJsonWithPlaceholders(text) ? toJson : stringifySnbt };
  } catch {
    return undefined;
  }
}

function toJson(value: DataValue): string {
  return stringifyJson(value, '');
}

/** Macros can contain `{"text":$(count)}`, which is JSON as soon as the placeholder is replaced. */
function isJsonWithPlaceholders(text: string): boolean {
  if (!text.includes('$(')) return false;
  try {
    parseJson(text.replace(/\$\(\w+\)/g, '0'));
    return true;
  } catch {
    return false;
  }
}

/** A `key=value` pair inside brackets, e.g. `damage=5`, `nbt=!{...}`, `damage~{...}` or `!food`. */
export interface BracketEntry {
  separator: string;
  key: string;
  operator: string;
  value: string;
}

/**
 * An argument such as `stick[damage=1]{...}`, `@e[type=pig]`, `chest[facing=north]{...}` or a
 * bare `{...}`, split into its syntactic parts.
 */
export interface StructuredArgument {
  /** Everything before the brackets, e.g. an item or block id, or a selector such as `@e`. */
  head: string;
  /** Undefined if the argument has no brackets. */
  brackets: BracketEntry[] | undefined;
  /** Trailing block or entity data including its braces, or an empty string. */
  data: string;
}

export function parseStructuredArgument(argument: string): StructuredArgument {
  const plain: StructuredArgument = { head: argument, brackets: undefined, data: '' };
  if (/^["'[]/.test(argument)) return plain;
  const [head] = /^[^[{]*/.exec(argument)!;
  let rest = argument.slice(head.length);
  let brackets: BracketEntry[] | undefined;
  if (rest.startsWith('[')) {
    const end = findClosingBracket(rest);
    if (end < 0) return plain;
    brackets = parseBracketEntries(rest.slice(1, end));
    rest = rest.slice(end + 1);
  }
  if (rest !== '' && !rest.startsWith('{')) return plain;
  return { head, brackets, data: rest };
}

export function renderStructuredArgument(argument: StructuredArgument): string {
  const brackets = argument.brackets?.map(
    (entry) => entry.separator + entry.key + entry.operator + entry.value,
  );
  return argument.head + (brackets ? `[${brackets.join('')}]` : '') + argument.data;
}

function parseBracketEntries(text: string): BracketEntry[] {
  if (text.trim() === '') return [];
  return splitTopLevel(text, ',|', '=~! ').map((part) => {
    const match = /^(\s*!?[^=~{["']+?)(\s*[=~]\s*)([\s\S]*)$/.exec(part.text);
    return match
      ? { separator: part.separator, key: match[1]!, operator: match[2]!, value: match[3]! }
      : { separator: part.separator, key: part.text, operator: '', value: '' };
  });
}

function findClosingBracket(text: string): number {
  let depth = 0;
  for (let index = 0; index < text.length; index++) {
    const character = text[index]!;
    if (character === '"' || character === "'") index = findClosingQuote(text, index);
    else if ('{['.includes(character)) depth++;
    else if ('}]'.includes(character) && --depth === 0) return index;
  }
  return -1;
}

/**
 * Passes every piece of JSON or SNBT inside an argument to the callback and returns the updated
 * argument. Text that did not change is kept exactly as written.
 */
export function mapEmbeddedData(
  argument: string,
  transform: (value: DataValue) => DataValue,
): string {
  const mapText = (text: string): string => {
    const data = parseEmbeddedData(text);
    if (!data) return text;
    const before = data.stringify(data.value);
    const after = data.stringify(transform(data.value));
    return before === after ? text : after;
  };

  if (argument.startsWith('[')) return mapText(argument);
  const structured = parseStructuredArgument(argument);
  for (const entry of structured.brackets ?? []) {
    const [, negation, value] = /^(!?)([\s\S]*)$/.exec(entry.value)!;
    entry.value = negation + mapText(value!);
  }
  structured.data = mapText(structured.data);
  return renderStructuredArgument(structured);
}

/** Returns undefined for text that is not valid SNBT. */
export function tryParseSnbt(text: string): DataValue | undefined {
  try {
    return parseSnbt(text.trim());
  } catch (error) {
    if (error instanceof DataSyntaxError) return undefined;
    throw error;
  }
}
