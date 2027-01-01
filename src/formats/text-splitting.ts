/** Splits at spaces that are outside quotes and brackets. Joining with a space is lossless. */
export function splitArguments(text: string): string[] {
  return splitTopLevel(text, ' ').map((part) => part.text);
}

export interface TextPart {
  text: string;
  /** The separator that preceded this part, or an empty string for the first one. */
  separator: string;
}

/** Splits text at separator characters that are not nested in quotes or brackets. */
export function splitTopLevel(text: string, separators: string): TextPart[] {
  const parts: TextPart[] = [];
  let depth = 0;
  let start = 0;
  let separator = '';
  for (let index = 0; index < text.length; index++) {
    const character = text[index]!;
    const opensString = (character === '"' || character === "'") && (depth > 0 || index === start);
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
