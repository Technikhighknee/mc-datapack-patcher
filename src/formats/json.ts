import { type DataObject, type DataValue, Literal, setProperty } from './data.ts';
import { TextScanner } from './text-scanner.ts';

export interface JsonDocument {
  value: DataValue;
  /** Minecraft tolerates comments, but they cannot be kept when a file is rewritten. */
  hasComments: boolean;
}

export interface JsonParseOptions {
  /** Keep the exact text of numbers such as `1.0`, which SNBT distinguishes from `1`. */
  preserveNumberText?: boolean;
}

const NUMBER = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
const PLAIN_CHARACTERS = /[^"\\\n\r]+/y;
const ESCAPES: Record<string, string> = {
  '"': '"',
  '\\': '\\',
  '/': '/',
  b: '\b',
  f: '\f',
  n: '\n',
  r: '\r',
  t: '\t',
};

/** Parses JSON without losing precision. Comments are tolerated, as they are by the game. */
export function parseJson(text: string, options: JsonParseOptions = {}): JsonDocument {
  const scanner = new TextScanner(text.replace(/^\uFEFF/, ''));
  let hasComments = false;

  const skipIgnored = () => {
    for (;;) {
      scanner.skipWhitespace();
      const comment = scanner.consumeMatch(/\/\/[^\n]*|\/\*[\s\S]*?\*\//y);
      if (comment === '') return;
      hasComments = true;
    }
  };

  const parseString = (): string => {
    scanner.consume('"');
    let result = '';
    for (;;) {
      result += scanner.consumeMatch(PLAIN_CHARACTERS);
      if (scanner.tryConsume('"')) return result;
      if (!scanner.tryConsume('\\')) scanner.fail('unterminated string');
      if (scanner.tryConsume('u')) {
        const digits = scanner.consumeMatch(/[0-9a-fA-F]{4}/y);
        if (digits === '') scanner.fail('invalid unicode escape');
        result += String.fromCharCode(Number.parseInt(digits, 16));
      } else {
        const escaped = ESCAPES[scanner.current];
        if (escaped === undefined) scanner.fail('invalid escape sequence');
        scanner.position++;
        result += escaped;
      }
    }
  };

  const parseNumber = (): DataValue => {
    const source = scanner.consumeMatch(NUMBER);
    if (source === '') scanner.fail('expected a value');
    const number = Number(source);
    const isLossy = /^-?\d+$/.test(source) && !Number.isSafeInteger(number);
    const isReformatted = options.preserveNumberText === true && String(number) !== source;
    return isLossy || isReformatted ? new Literal(source) : number;
  };

  const parseObject = (): DataObject => {
    const object: DataObject = {};
    scanner.consume('{');
    skipIgnored();
    if (scanner.tryConsume('}')) return object;
    for (;;) {
      skipIgnored();
      const key = parseString();
      skipIgnored();
      scanner.consume(':');
      setProperty(object, key, parseValue());
      if (scanner.tryConsume('}')) return object;
      scanner.consume(',');
    }
  };

  const parseArray = (): DataValue[] => {
    const items: DataValue[] = [];
    scanner.consume('[');
    skipIgnored();
    if (scanner.tryConsume(']')) return items;
    for (;;) {
      items.push(parseValue());
      if (scanner.tryConsume(']')) return items;
      scanner.consume(',');
    }
  };

  const parseUnpadded = (): DataValue => {
    if (scanner.current === '{') return parseObject();
    if (scanner.current === '[') return parseArray();
    if (scanner.current === '"') return parseString();
    if (scanner.tryConsume('true')) return true;
    if (scanner.tryConsume('false')) return false;
    if (scanner.tryConsume('null')) return null;
    return parseNumber();
  };

  const parseValue = (): DataValue => {
    skipIgnored();
    const value = parseUnpadded();
    skipIgnored();
    return value;
  };

  const value = parseValue();
  if (!scanner.isAtEnd) scanner.fail('unexpected content');
  return { value, hasComments };
}

/** Serializes a value. An empty indent produces compact, single-line JSON. */
export function stringifyJson(value: DataValue, indent = '  '): string {
  const newline = indent === '' ? '' : '\n';
  const colon = indent === '' ? ':' : ': ';

  const join = (open: string, close: string, items: string[], padding: string) =>
    items.length === 0
      ? open + close
      : open +
        newline +
        items.map((item) => padding + indent + item).join(`,${newline}`) +
        newline +
        padding +
        close;

  const write = (current: DataValue, padding: string): string => {
    if (current instanceof Literal) return current.text;
    if (current === null || typeof current !== 'object') return JSON.stringify(current);
    const inner = padding + indent;
    if (Array.isArray(current)) {
      return join(
        '[',
        ']',
        current.map((item) => write(item, inner)),
        padding,
      );
    }
    const properties = Object.entries(current).flatMap(([key, child]) =>
      child === undefined ? [] : [JSON.stringify(key) + colon + write(child, inner)],
    );
    return join('{', '}', properties, padding);
  };

  return write(value, '');
}

/** Finds the indentation used by an existing document so rewrites keep the author's style. */
export function detectIndent(text: string): string {
  return /^[{[]\s*?\n([ \t]+)\S/.exec(text.trimStart())?.[1] ?? '  ';
}
