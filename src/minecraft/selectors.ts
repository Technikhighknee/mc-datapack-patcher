import { findClosingQuote, splitTopLevel } from '../formats/text-splitting.ts';
import { compareVersions } from './versions.ts';

/**
 * Reads entity selectors like the game. The command tree of Mojang only says that an argument is a
 * selector, so these rules were measured with about 180 selectors on eight servers from 1.16.5 to
 * 26.4.1.
 */
export interface SelectorRules {
  /** `@n` exists since 1.21. */
  hasNearestEntity: boolean;
  /**
   * Since 26.2, exact values of `type` and `team` cannot follow another one, but tags of types can,
   * and selectors for players can have a type.
   */
  isStrictAboutRepetition: boolean;
}

export interface SelectorOption {
  name: string;
  isNegated: boolean;
  value: string;
}

export interface Selector {
  /** The letter after `@`. */
  kind: string;
  options: SelectorOption[];
}

export function selectorRulesOf(version: string): SelectorRules {
  return {
    hasNearestEntity: compareVersions(version, '1.21') >= 0,
    isStrictAboutRepetition: compareVersions(version, '26.2') >= 0,
  };
}

const WORD = /^[\w.+-]*$/;
const INTEGER = /^-?\d+$/;
const DECIMAL = /^-?(?:\d+\.?\d*|\.\d+)$/;
const IDENTIFIER = /^(?:[0-9a-z_.-]*:)?[0-9a-z_./-]*$/;
const MAX_INTEGER = 2 ** 31 - 1;
const SORTINGS = ['nearest', 'furthest', 'random', 'arbitrary'];
const GAME_MODES = ['survival', 'creative', 'adventure', 'spectator'];
/** Only players have these, so the game does not look at other entities. */
const PLAYER_OPTIONS = ['gamemode', 'level', 'advancements'];
const ONCE =
  'distance level x y z dx dy dz x_rotation y_rotation limit sort scores advancements'.split(' ');

/** Returns undefined if the text is not written like a selector. */
export function parseSelector(text: string): Selector | undefined {
  const [, kind, content] = /^@([a-z])(?:\[([\s\S]*)\])?$/.exec(text) ?? [];
  if (!kind) return undefined;
  const options = splitEntries(content ?? '').map((entry) => {
    const [, name, negation, value] = /^\s*(\w+)\s*=\s*(!?)\s*([\s\S]*?)\s*$/.exec(entry) ?? [];
    return name === undefined ? undefined : { name, isNegated: negation === '!', value: value! };
  });
  return options.includes(undefined) ? undefined : { kind, options: options as SelectorOption[] };
}

export function renderSelector({ kind, options }: Selector): string {
  const entries = options.map(({ name, isNegated, value }) => {
    return `${name}=${isNegated ? '!' : ''}${value}`;
  });
  return `@${kind}${entries.length > 0 ? `[${entries.join(',')}]` : ''}`;
}

/** Explains why the game would reject a selector, or returns undefined if it is valid. */
export function findSelectorError(text: string, rules: SelectorRules): string | undefined {
  const selector = parseSelector(text);
  if (!selector) return 'this is not a selector';
  const { kind, options } = selector;
  if (!'aeprs'.includes(kind) && !(kind === 'n' && rules.hasNearestEntity)) {
    return `\`@${kind}\` does not exist`;
  }
  for (const [index, option] of options.entries()) {
    const earlier = options.slice(0, index).filter(({ name }) => name === option.name);
    const problem = findOptionError(option, earlier, kind, rules);
    if (problem) return problem;
  }
  return undefined;
}

/** Whether a version of the game accepts a selector. Names of players are valid as well. */
export function isValidSelector(text: string, version: string): boolean {
  return !text.startsWith('@') || findSelectorError(text, selectorRulesOf(version)) === undefined;
}

/** Some commands only accept one entity, no matter how many exist. */
export function selectsSeveral(text: string): boolean {
  const { kind = '', options = [] } = parseSelector(text) ?? {};
  const limit = options.find(({ name }) => name === 'limit');
  return limit ? Number(limit.value) > 1 : kind === 'a' || kind === 'e';
}

/** Some commands only accept players. `@s` is checked when the command runs. */
export function selectsOtherEntities(text: string): boolean {
  const { kind = '', options = [] } = parseSelector(text) ?? {};
  const isPlayer = options.some(
    ({ name, isNegated, value }) =>
      PLAYER_OPTIONS.includes(name) || (name === 'type' && !isNegated && isSameId(value, 'player')),
  );
  return (kind === 'e' || kind === 'n') && !isPlayer;
}

function isSameId(id: string, name: string): boolean {
  return id.replace(/^minecraft:/, '') === name;
}

function findOptionError(
  { name, isNegated, value }: SelectorOption,
  earlier: readonly SelectorOption[],
  kind: string,
  rules: SelectorRules,
): string | undefined {
  const repeated = `\`${name}\` cannot be used again here`;
  const invalid = `\`${value}\` is not a valid value of \`${name}\``;
  if (ONCE.includes(name)) {
    if (isNegated) return `\`${name}\` cannot be negated`;
    if (earlier.length > 0) return repeated;
  }
  const exact = earlier.some((option) => !option.isNegated);
  switch (name) {
    case 'x':
    case 'y':
    case 'z':
    case 'dx':
    case 'dy':
    case 'dz':
      return DECIMAL.test(value) ? undefined : invalid;
    case 'distance':
      return isRange(value, DECIMAL, { isOrdered: true, min: 0 }) ? undefined : invalid;
    case 'level':
      return isRange(value, INTEGER, { isOrdered: true, min: 0 }) ? undefined : invalid;
    case 'x_rotation':
    case 'y_rotation':
      return isRange(value, DECIMAL, { isOrdered: false }) ? undefined : invalid;
    case 'limit':
      if (kind === 's') return '`@s` cannot have a limit';
      return INTEGER.test(value) && Number(value) >= 1 && Number(value) <= MAX_INTEGER
        ? undefined
        : invalid;
    case 'sort':
      if (kind === 's') return '`@s` cannot be sorted';
      return SORTINGS.includes(value) ? undefined : invalid;
    case 'gamemode':
      if (exact || (!isNegated && earlier.length > 0)) return repeated;
      return GAME_MODES.includes(value) ? undefined : invalid;
    case 'name':
      if (exact || (!isNegated && earlier.length > 0)) return repeated;
      return isText(value) ? undefined : invalid;
    case 'team':
      if (exact || (rules.isStrictAboutRepetition && !isNegated && earlier.length > 0)) {
        return repeated;
      }
      return WORD.test(value) ? undefined : invalid;
    case 'type':
      return findTypeError({ name, isNegated, value }, earlier, kind, rules);
    case 'tag':
      return WORD.test(value) ? undefined : invalid;
    case 'predicate':
      return IDENTIFIER.test(value) ? undefined : invalid;
    case 'nbt':
      return value.startsWith('{') && value.endsWith('}') ? undefined : invalid;
    case 'scores':
      return isMap(value, (score) => isRange(score, INTEGER, { isOrdered: true }))
        ? undefined
        : invalid;
    case 'advancements':
      return isMap(value, (state) => isBoolean(state) || isMap(state, isBoolean))
        ? undefined
        : invalid;
    default:
      return `the option \`${name}\` does not exist`;
  }
}

function findTypeError(
  { isNegated, value }: SelectorOption,
  earlier: readonly SelectorOption[],
  kind: string,
  { isStrictAboutRepetition }: SelectorRules,
): string | undefined {
  if (!isStrictAboutRepetition && 'apr'.includes(kind)) return `\`@${kind}\` cannot have a type`;
  const isTag = value.startsWith('#');
  if (!IDENTIFIER.test(isTag ? value.slice(1) : value)) return `\`${value}\` is not a valid type`;
  const isExact = (option: SelectorOption) => !option.isNegated && !option.value.startsWith('#');
  const isAfterExact = earlier.some(isExact);
  const isLimited = isStrictAboutRepetition
    ? !isNegated && !isTag && earlier.length > 0
    : !isNegated && earlier.some((option) => option.isNegated);
  return isAfterExact || isLimited ? '`type` cannot be used again here' : undefined;
}

function splitEntries(content: string): string[] {
  const entries = splitTopLevel(content, ',', '=! ').map((part) => part.text);
  // One comma at the end is allowed.
  if (entries.length > 0 && entries.at(-1)!.trim() === '') entries.pop();
  return entries;
}

function isMap(text: string, isValue: (value: string) => boolean): boolean {
  if (!text.startsWith('{') || !text.endsWith('}')) return false;
  return splitEntries(text.slice(1, -1)).every((entry) => {
    const [, value] = /^\s*[\w.+:/-]+\s*=\s*([\s\S]*?)\s*$/.exec(entry) ?? [];
    return value !== undefined && isValue(value);
  });
}

function isBoolean(text: string): boolean {
  return text === 'true' || text === 'false';
}

function isText(text: string): boolean {
  if (!/^["']/.test(text)) return WORD.test(text);
  return findClosingQuote(text, 0) === text.length - 1;
}

function isRange(
  text: string,
  number: RegExp,
  { isOrdered, min = -Infinity }: { isOrdered: boolean; min?: number },
): boolean {
  const separator = text.indexOf('..');
  const ends = separator < 0 ? [text, text] : [text.slice(0, separator), text.slice(separator + 2)];
  if (ends.every((end) => end === '')) return false;
  if (!ends.every((end) => end === '' || (number.test(end) && Number(end) >= min))) return false;
  return !isOrdered || ends.includes('') || Number(ends[0]) <= Number(ends[1]);
}
