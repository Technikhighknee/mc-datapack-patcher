import { type Command, parseStructuredArgument, renderStructuredArgument } from '#patch-api';

/** A value without quotes that starts like a number, between the separators of SNBT. */
const NUMBER_LIKE = /(?<=[:,[]\s*)[0-9.+-][A-Za-z0-9_.+-]*(?=\s*[,}\]])/g;
const INTEGER = /^([+-]?(?:0|[1-9]\d*))([bsl]?)$/i;
const DECIMAL = /^[+-]?(?:\d+\.\d*|\.\d+)(?:e[+-]?\d+)?[fd]?$|^[+-]?\d+(?:e[+-]?\d+)?[fd]$/i;
const INTEGER_BITS: Record<string, bigint> = { b: 8n, s: 16n, '': 32n, l: 64n };
const LARGEST_FLOAT = 3.4028235e38;
const QUOTED = /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/;

/**
 * Text such as `1.21.5` or `1abc` was a string without quotes. Now everything that starts like a
 * number must be a number.
 */
export function quoteNumberLikeStrings(command: Command): void {
  const isData = /^(?:minecraft:)?data$/.test(command.name);
  command.args = command.args.map((argument, index) => {
    if (index >= command.freeTextStart) return argument;
    if (isData && command.args[index - 1] === 'value' && /^[0-9.+-]/.test(argument)) {
      return quoteUnlessNumber(argument);
    }
    if (!/[{[]/.test(argument) || /^["']/.test(argument)) return argument;
    if (argument.startsWith('@')) return quoteInSelector(argument);
    // Names such as `offset[1_to_5]` are no data.
    if (command.parsers?.[index] === 'minecraft:score_holder') return argument;
    return quoteInData(argument);
  });
}

function quoteInData(text: string): string {
  return mapUnquoted(text, (part) => part.replace(NUMBER_LIKE, quoteUnlessNumber));
}

/** Other conditions are not SNBT, for example the identifier in `predicate=example:10percent`. */
function quoteInSelector(selector: string): string {
  const { brackets, ...rest } = parseStructuredArgument(selector);
  return renderStructuredArgument({
    ...rest,
    brackets: brackets?.map((entry) =>
      entry.key.trim() === 'nbt' ? { ...entry, value: quoteInData(entry.value) } : entry,
    ),
  });
}

function quoteUnlessNumber(text: string): string {
  if (DECIMAL.test(text)) return limitDecimal(text);
  return !/^[0-9.+-][A-Za-z0-9_.+-]*$/.test(text) || isNumber(text) ? text : `"${text}"`;
}

/** Numbers that are too large became infinite. Now the game rejects them, so use the largest one. */
function limitDecimal(text: string): string {
  const isFloat = /f$/i.test(text);
  const largest = isFloat ? LARGEST_FLOAT : Number.MAX_VALUE;
  if (Math.abs(Number.parseFloat(text)) <= largest) return text;
  return `${text.startsWith('-') ? '-' : ''}${isFloat ? '3.4028235E38f' : '1.7976931348623157E308d'}`;
}

/** Whether the old parser read the text as a number. Numbers out of range became strings. */
function isNumber(text: string): boolean {
  if (DECIMAL.test(text)) return true;
  const match = INTEGER.exec(text);
  if (!match) return false;
  const value = BigInt(match[1]!.replace('+', ''));
  return BigInt.asIntN(Number(INTEGER_BITS[match[2]!.toLowerCase()]), value) === value;
}

function mapUnquoted(text: string, transform: (text: string) => string): string {
  let result = '';
  let rest = text;
  for (let quoted = QUOTED.exec(rest); quoted; quoted = QUOTED.exec(rest)) {
    result += transform(rest.slice(0, quoted.index)) + quoted[0];
    rest = rest.slice(quoted.index + quoted[0].length);
  }
  return result + transform(rest);
}

/** Commands no longer read text components as JSON, and SNBT does not know the escape `\/`. */
export function removeEscapedSlashes(command: Command): void {
  command.args = command.args.map((argument, index) =>
    index < command.freeTextStart
      ? argument.replace(/\\([\s\S])/g, (sequence, character) =>
          character === '/' ? '/' : sequence,
        )
      : argument,
  );
}
