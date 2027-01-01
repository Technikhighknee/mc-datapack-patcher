import { findClosingQuote } from '../../formats/text-splitting.ts';

/** A step of a data path such as `Items[0].tag{a:1}."x y"`. */
export type PathStep =
  | { kind: 'key'; key: string; text: string }
  /** `[0]`, `[]` or `[{...}]`. The text has no brackets. */
  | {
      kind: 'index';
      text: string;
      filter?: string;
      /** Set if the position tells what the entry means, as in `HandItems[1]`. */
      position?: number;
    }
  /** `{...}` after a key or at the start. */
  | { kind: 'filter'; filter: string };

/** Returns undefined if the path is not valid. */
export function parseDataPath(path: string): PathStep[] | undefined {
  const steps: PathStep[] = [];
  let position = 0;
  while (position < path.length) {
    const character = path[position]!;
    if (character === '.') {
      position++;
      continue;
    }
    let end: number;
    if (character === '[' || character === '{') {
      end = endOfBrackets(path, position);
      if (end < 0) return undefined;
      const text = path.slice(position, end);
      const filter = text.slice(1, -1).trim();
      if (character === '{') steps.push({ kind: 'filter', filter: text });
      else steps.push({ kind: 'index', text: filter, ...(filter.startsWith('{') && { filter }) });
    } else {
      const isQuoted = character === '"' || character === "'";
      end = isQuoted
        ? findClosingQuote(path, position) + 1
        : position + /^[^.[{"']+/.exec(path.slice(position))![0].length;
      if (end <= position) return undefined;
      const text = path.slice(position, end);
      const key = isQuoted ? text.slice(1, -1).replace(/\\(.)/g, '$1') : text;
      steps.push({ kind: 'key', key, text });
    }
    position = end;
  }
  return steps;
}

export function renderDataPath(original: string, before: PathStep[], after: PathStep[]): string {
  return renderStart(original, before, after).join('');
}

/** Writes the first steps of a path. Returns them and the rest of the original text. */
export function renderStart(
  original: string,
  before: readonly PathStep[],
  after: readonly PathStep[],
): [start: string, rest: string] {
  let result = '';
  let rest = original;
  before.forEach((step, index) => {
    const text = textOf(step);
    if (text === undefined) return;
    const position = rest.indexOf(text);
    result += rest.slice(0, position) + textOf(after[index]!);
    rest = rest.slice(position + text.length);
  });
  return [result, rest];
}

/** Writes a key so that it can be part of a path. */
export function renderKey(key: string, original: string): string {
  const quote = /^["']/.exec(original)?.[0] ?? (/^[^\s.[\]{}"']+$/.test(key) ? '' : '"');
  return quote && key
    ? quote + key.replace(/[\\"']/g, (c) => (c === quote || c === '\\' ? `\\${c}` : c)) + quote
    : key;
}

function textOf(step: PathStep): string | undefined {
  return step.kind === 'key' ? step.text : step.filter;
}

function endOfBrackets(text: string, start: number): number {
  let depth = 0;
  for (let index = start; index < text.length; index++) {
    const character = text[index]!;
    if (character === '"' || character === "'") index = findClosingQuote(text, index);
    else if ('{['.includes(character)) depth++;
    else if ('}]'.includes(character) && --depth === 0) return index + 1;
  }
  return -1;
}
