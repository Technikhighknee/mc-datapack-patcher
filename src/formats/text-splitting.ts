/** Splits at spaces that are outside quotes and brackets. Joining with a space is lossless. */
export function splitArguments(text: string): string[] {
  return splitTopLevel(text, ' ').map((part) => part.text);
}

export interface TextPart {
  text: string;
  /** The separator that preceded this part, or an empty string for the first one. */
  separator: string;
}

/**
 * Splits text at separator characters that are not nested in quotes or brackets. A quote only opens
 * a string at the start of a part or after one of the `operators`, because words such as `Bob's`
 * can contain it.
 */
export function splitTopLevel(text: string, separators: string, operators = ''): TextPart[] {
  const parts: TextPart[] = [];
  let depth = 0;
  let start = 0;
  let separator = '';
  for (let index = 0; index < text.length; index++) {
    const character = text[index]!;
    const canOpenString = depth > 0 || index === start || operators.includes(text[index - 1]!);
    const opensString = (character === '"' || character === "'") && canOpenString;
    if (opensString) index = findClosingQuote(text, index);
    else if ('{['.includes(character)) depth++;
    else if ('}]'.includes(character)) depth = Math.max(0, depth - 1);
    else if (depth === 0 && separators.includes(character)) {
      parts.push({ text: text.slice(start, index), separator });
      separator = character;
      start = index + 1;
    }
  }
  parts.push({ text: text.slice(start), separator });
  return parts;
}

/** Returns the index of the closing quote, or the end of the text if it is unterminated. */
export function findClosingQuote(text: string, start: number): number {
  for (let index = start + 1; index < text.length; index++) {
    if (text[index] === '\\') index++;
    else if (text[index] === text[start]) return index;
  }
  return text.length;
}
