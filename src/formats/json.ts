import { type DataObject, type DataValue, Literal, setProperty } from './data.ts';
import { TextScanner } from './text-scanner.ts';

export interface JsonDocument {
  value: DataValue;
  /** Minecraft tolerates comments, but they cannot be kept when a file is rewritten. */
  hasComments: boolean;
  /** What is not allowed in JSON, although some Minecraft versions accept it. */
  deviations: ReadonlySet<JsonDeviation>;
}

/** Spellings with a clear meaning that are not allowed in JSON. */
export type JsonDeviation =
  | 'comments'
  | 'unusual-quotes'
  | 'unusual-separators'
  | 'trailing-commas'
  | 'missing-commas'
  | 'line-breaks'
  | 'escaped-apostrophes'
  | 'trailing-content';

export interface JsonParseOptions {
  /** Keep the exact text of numbers such as `1.0`, which SNBT distinguishes from `1`. */
  preserveNumberText?: boolean;
  /** Accept everything with a clear meaning, and tell what deviates from the standard. */
  isTolerant?: boolean;
}

const NUMBER = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
const PLAIN_CHARACTERS = /[^"\\\n\r]+/y;
const PLAIN_CHARACTERS_IN_SINGLE_QUOTES = /[^'\\\n\r]+/y;
const COMMENT = /\/\/[^\n]*|\/\*[\s\S]*?\*\//y;
const ANY_COMMENT = /(?:\/\/|#)[^\n]*|\/\*[\s\S]*?\*\//y;
const UNQUOTED_TEXT = /[A-Za-z_][\w.+-]*/y;
const CONSTANTS: Record<string, boolean | null> = { true: true, false: false, null: null };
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
  const { isTolerant = false } = options;
  const deviations = new Set<JsonDeviation>();

  const skipIgnored = () => {
    for (;;) {
      scanner.skipWhitespace();
      const comment = scanner.consumeMatch(isTolerant ? ANY_COMMENT : COMMENT);
      if (comment === '') return;
      deviations.add('comments');
    }
  };

  const parseString = (): string => {
    const quote = isTolerant && scanner.current === "'" ? "'" : '"';
    if (quote === "'") deviations.add('unusual-quotes');
    const plainCharacters = quote === '"' ? PLAIN_CHARACTERS : PLAIN_CHARACTERS_IN_SINGLE_QUOTES;
    scanner.consume(quote);
    let result = '';
    for (;;) {
      result += scanner.consumeMatch(plainCharacters);
      if (scanner.tryConsume(quote)) return result;
      const lineBreak = isTolerant ? scanner.consumeMatch(/[\r\n]+/y) : '';
      if (lineBreak !== '') {
        deviations.add('line-breaks');
        result += lineBreak;
        continue;
      }
      if (!scanner.tryConsume('\\')) scanner.fail('unterminated string');
      if (scanner.tryConsume('u')) {
        const digits = scanner.consumeMatch(/[0-9a-fA-F]{4}/y);
        if (digits === '') scanner.fail('invalid unicode escape');
        result += String.fromCharCode(Number.parseInt(digits, 16));
      } else {
        const isApostrophe = scanner.current === "'";
        if (isApostrophe) deviations.add('escaped-apostrophes');
        const escaped = isApostrophe ? "'" : ESCAPES[scanner.current];
        if (escaped === undefined) scanner.fail('invalid escape sequence');
        scanner.position++;
        result += escaped;
      }
    }
  };

  const parseName = (): string => {
    const name = isTolerant ? scanner.consumeMatch(UNQUOTED_TEXT) : '';
    if (name === '') return parseString();
    deviations.add('unusual-quotes');
    return name;
  };

  const consumeSeparator = (usual: string, unusual: string): boolean => {
    if (scanner.tryConsume(usual)) return true;
    if (!isTolerant || !scanner.tryConsume(unusual)) return false;
    deviations.add('unusual-separators');
    return true;
  };

  /** Consumes the comma between two entries. A new line also tells that an entry starts. */
  const consumeComma = (entry: RegExp): boolean => {
    if (consumeSeparator(',', ';')) return true;
    const startsLine = /\n\s*$/.test(scanner.text.slice(0, scanner.position));
    if (!isTolerant || !startsLine || !entry.test(scanner.current)) return false;
    deviations.add('missing-commas');
    return true;
  };

  /** Whether the list or object ends here, although a comma announced another entry. */
  const endsAfterComma = (end: string): boolean => {
    if (!isTolerant) return false;
    skipIgnored();
    if (!scanner.tryConsume(end)) return false;
    deviations.add('trailing-commas');
    return true;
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
      const key = parseName();
      skipIgnored();
      if (!consumeSeparator(':', '=')) scanner.fail('expected ":"');
      setProperty(object, key, parseValue());
      if (scanner.tryConsume('}')) return object;
      if (!consumeComma(/"/)) scanner.fail('expected ","');
      if (endsAfterComma('}')) return object;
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
      if (!consumeComma(/["{[\d-]/)) scanner.fail('expected ","');
      if (endsAfterComma(']')) return items;
    }
  };

  const parseUnpadded = (): DataValue => {
    if (scanner.current === '{') return parseObject();
    if (scanner.current === '[') return parseArray();
    if (scanner.current === '"' || (isTolerant && scanner.current === "'")) return parseString();
    if (scanner.consumeMatch(/true(?![\w])/y) !== '') return true;
    if (scanner.consumeMatch(/false(?![\w])/y) !== '') return false;
    if (scanner.consumeMatch(/null(?![\w])/y) !== '') return null;
    const word = isTolerant ? scanner.consumeMatch(UNQUOTED_TEXT) : '';
    if (word !== '') {
      deviations.add('unusual-quotes');
      const constant = CONSTANTS[word.toLowerCase()];
      return constant === undefined ? word : constant;
    }
    return parseNumber();
  };

  const parseValue = (): DataValue => {
    skipIgnored();
    const value = parseUnpadded();
    skipIgnored();
    return value;
  };

  const value = parseValue();
  if (!scanner.isAtEnd) {
    // Only complete objects and lists: `tru` and `1 2` are more likely other mistakes.
    if (!isTolerant || value === null || typeof value !== 'object') {
      scanner.fail('unexpected content');
    }
    deviations.add('trailing-content');
  }
  return { value, hasComments: deviations.has('comments'), deviations };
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
