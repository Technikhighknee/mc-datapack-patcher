import { type DataObject, type DataValue, Literal, setProperty } from './data.ts';
import { TextScanner } from './text-scanner.ts';

/** Unquoted text, optionally containing function macro placeholders. */
const UNQUOTED = /(?:[A-Za-z0-9_.+-]|\$\([A-Za-z0-9_]+\))+/y;
const TYPED_ARRAY = /\[\s*[BIL]\s*;[^\]]*\]/y;
const NUMERIC = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?[bslfd]?$/i;
const ESCAPES: Record<string, string> = {
  '\\': '\\',
  '"': '"',
  "'": "'",
  n: '\n',
  t: '\t',
  r: '\r',
  b: '\b',
  f: '\f',
  s: ' ',
};

/** Parses stringified NBT, including unresolved macro placeholders. */
export function parseSnbt(text: string): DataValue {
  const scanner = new TextScanner(text);

  const parseQuoted = (): string => {
    const quote = scanner.current;
    scanner.position++;
    let result = '';
    while (!scanner.tryConsume(quote)) {
      if (scanner.isAtEnd) scanner.fail('unterminated string');
      if (!scanner.tryConsume('\\')) {
        result += scanner.current;
        scanner.position++;
        continue;
      }
      const codePoint = scanner.consumeMatch(/x[0-9a-fA-F]{2}|u[0-9a-fA-F]{4}/y);
      if (codePoint !== '') {
        result += String.fromCharCode(Number.parseInt(codePoint.slice(1), 16));
        continue;
      }
      const escaped = ESCAPES[scanner.current];
      if (escaped === undefined) scanner.fail('invalid escape sequence');
      scanner.position++;
      result += escaped;
    }
    return result;
  };

  const isQuote = () => scanner.current === '"' || scanner.current === "'";

  const parseUnquoted = (): string => {
    const source = scanner.consumeMatch(UNQUOTED);
    return source === '' ? scanner.fail('expected a value') : source;
  };

  const parseScalar = (): DataValue => {
    const source = parseUnquoted();
    if (source === 'true') return true;
    if (source === 'false') return false;
    if (source.includes('$(')) return new Literal(source);
    if (!NUMERIC.test(source)) return source;
    const number = Number(source);
    return String(number) === source && Number.isSafeInteger(number) ? number : new Literal(source);
  };

  const parseCompound = (): DataObject => {
    const compound: DataObject = {};
    scanner.consume('{');
    scanner.skipWhitespace();
    while (!scanner.tryConsume('}')) {
      const key = isQuote() ? parseQuoted() : parseUnquoted();
      scanner.skipWhitespace();
      scanner.consume(':');
      setProperty(compound, key, parseValue());
      if (scanner.current !== '}') scanner.consume(',');
      scanner.skipWhitespace();
    }
    return compound;
  };

  const parseList = (): DataValue => {
    const typedArray = scanner.consumeMatch(TYPED_ARRAY);
    if (typedArray !== '') return new Literal(typedArray);
    const items: DataValue[] = [];
    scanner.consume('[');
    scanner.skipWhitespace();
    while (!scanner.tryConsume(']')) {
      items.push(parseValue());
      if (scanner.current !== ']') scanner.consume(',');
      scanner.skipWhitespace();
    }
    return items;
  };

  const parseValue = (): DataValue => {
    scanner.skipWhitespace();
    let value: DataValue;
    if (scanner.current === '{') value = parseCompound();
    else if (scanner.current === '[') value = parseList();
    else if (isQuote()) value = parseQuoted();
    else value = parseScalar();
    scanner.skipWhitespace();
    return value;
  };

  const value = parseValue();
  if (!scanner.isAtEnd) scanner.fail('unexpected content');
  return value;
}

export function isSnbt(text: string): boolean {
  try {
    parseSnbt(text);
    return true;
  } catch {
    return false;
  }
}

export function stringifySnbt(value: DataValue): string {
  if (value instanceof Literal) return value.text;
  if (value === null) throw new Error('SNBT cannot represent null');
  if (typeof value === 'string') return quote(value);
  if (typeof value !== 'object') return String(value);
  if (Array.isArray(value)) return `[${value.map(stringifySnbt).join(',')}]`;
  const properties = Object.entries(value).flatMap(([key, child]) =>
    child === undefined ? [] : [`${stringifyKey(key)}:${stringifySnbt(child)}`],
  );
  return `{${properties.join(',')}}`;
}

function stringifyKey(key: string): string {
  return /^(?:[A-Za-z0-9_.+-]|\$\([A-Za-z0-9_]+\))+$/.test(key) ? key : quote(key);
}

/** Picks the quote character that needs fewer escapes. */
function quote(text: string): string {
  const mark = text.includes('"') && !text.includes("'") ? "'" : '"';
  const escaped = text
    .replaceAll('\\', '\\\\')
    .replaceAll(mark, `\\${mark}`)
    .replaceAll('\n', '\\n')
    .replaceAll('\r', '\\r');
  return mark + escaped + mark;
}
