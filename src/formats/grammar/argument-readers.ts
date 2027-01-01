import {
  findSelectorError,
  type SelectorRules,
  selectsOtherEntities,
  selectsSeveral,
} from '../../minecraft/selectors.ts';
import { parseJson } from '../json.ts';
import { findClosingQuote } from '../text-splitting.ts';

export type ArgumentProperties = Readonly<Record<string, unknown>>;

/** What a reader has to know about the argument and the version it belongs to. */
export interface ReadRequest {
  text: string;
  start: number;
  properties: ArgumentProperties;
  /** Before 1.20.5, the options of particles were separate arguments instead of `{...}`. */
  isBeforeComponents: boolean;
  /** Which mistakes the version forgives and how it writes text. */
  textRules: TextRules;
}

/** How a version reads text components in commands. */
export interface TextRules {
  /** Text components are JSON instead of SNBT. */
  isJson: boolean;
  /** One character after a text component is ignored, as in `{"text":"a"}}`. */
  ignoresCharacterAfter: boolean;
  selectors: SelectorRules;
}

/**
 * Returns the positions at which the argument can end. More than one is only possible if a macro
 * placeholder hides how many words it inserts. An empty list means that the text does not match.
 */
type Reader = (request: ReadRequest) => number[];

const PLACEHOLDER = /\$\([^)]*\)/;
const IDENTIFIER = /^(?:[0-9a-z_.-]*:)?[0-9a-z_./-]+$/;
const NUMBER = /^-?(?:\d+\.?\d*|\.\d+)$/;
const LEGACY_COLORS =
  /^(?:black|dark_?blue|dark_?green|dark_?aqua|dark_?red|dark_?purple|gold|gray|dark_?gray|blue|green|aqua|red|light_?purple|yellow|white|reset)$/i;
const TEAM_COLORS =
  /^(?:black|dark_blue|dark_green|dark_aqua|dark_red|dark_purple|gold|gray|dark_gray|blue|green|aqua|red|light_purple|yellow|white|reset)$/;

/**
 * Finds the end of the word at a position. Spaces inside quotes, brackets and macro placeholders
 * belong to the word.
 */
export function endOfWord(text: string, start: number): number {
  let depth = 0;
  for (let index = start; index < text.length; index++) {
    const character = text[index]!;
    if ((character === '"' || character === "'") && (depth > 0 || index === start)) {
      index = findClosingQuote(text, index);
    } else if (character === '$' && text[index + 1] === '(') {
      const end = text.indexOf(')', index);
      if (end < 0) return text.length;
      index = end;
    } else if (character === '{' || character === '[') depth++;
    else if (character === '}' || character === ']') depth = Math.max(0, depth - 1);
    else if (character === ' ' && depth === 0) return index;
  }
  return text.length;
}

export function hasPlaceholder(text: string): boolean {
  return PLACEHOLDER.test(text);
}

/** Reads one word that fulfils the condition, or that contains a macro placeholder. */
function word(
  isValid: (text: string, properties: ArgumentProperties, rules: TextRules) => boolean,
): Reader {
  return ({ text, start, properties, textRules }) => {
    const end = endOfWord(text, start);
    const value = text.slice(start, end);
    if (value === '') return [];
    return hasPlaceholder(value) || isValid(value, properties, textRules) ? [end] : [];
  };
}

/** Reads several words such as coordinates. A placeholder can insert more than one of them. */
function words(count: number, pattern: RegExp): Reader {
  return ({ text, start }) => {
    const ends: number[] = [];
    let position = start;
    for (let index = 0; index < count; index++) {
      const end = endOfWord(text, position);
      const value = text.slice(position, end);
      const isPlaceholder = hasPlaceholder(value);
      if (!isPlaceholder && !pattern.test(value)) return ends;
      if (isPlaceholder || index === count - 1) ends.unshift(end);
      if (index === count - 1 || text[end] !== ' ') return ends;
      position = end + 1;
    }
    return ends;
  };
}

/** The game skips spaces before data, unlike before other arguments. */
const SKIP_SPACES_BEFORE = new Set([
  'minecraft:component',
  'minecraft:nbt_compound_tag',
  'minecraft:nbt_tag',
]);

const anything = word(() => true);
const identifier = word((value) => IDENTIFIER.test(value));
const identifierOrTag = word((value) => IDENTIFIER.test(value.replace(/^#/, '')));
const data = word((value) => !/^[{["']/.test(value) || isClosed(value));
const resourceOrData = word((value) => isResourceOrData(value));
const selector = word((value, { amount, type }, { selectors }) =>
  value.startsWith('@')
    ? findSelectorError(value, selectors) === undefined &&
      !(amount === 'single' && selectsSeveral(value)) &&
      !(type === 'players' && selectsOtherEntities(value))
    : value !== '*' && !/[[\]{}]/.test(value),
);
/** `stone[lit=true]{...}`: an identifier, pattern or tag with optional states, components and data. */
const withOptions = word((value) => {
  const [head] = /^[^[{]*/.exec(value)!;
  return (head === '*' || IDENTIFIER.test(head.replace(/^#/, ''))) && isClosed(value);
});

function numberWord(pattern: RegExp): Reader {
  return word((value, { min, max }) => {
    if (!pattern.test(value)) return false;
    return !(Number(value) < Number(min ?? -Infinity) || Number(value) > Number(max ?? Infinity));
  });
}

const greedy: Reader = ({ text, start }) => (start < text.length ? [text.length] : []);

const quotable = word((value) => /^(?:"[\s\S]*"|'[\s\S]*'|[0-9A-Za-z_\-.+]+)$/.test(value));

const string: Reader = (request) => {
  const { type } = request.properties;
  if (type === 'greedy') return greedy(request);
  return type === 'phrase' ? quotable(request) : simpleWord(request);
};
const simpleWord = word((value) => /^[0-9A-Za-z_\-.+]+$/.test(value));

const integer = numberWord(/^-?\d+$/);
const decimal = numberWord(NUMBER);
/** `2.0000001` is 2 in this precision, and the limits apply to the rounded number. */
const float = word((value, { min, max }) => {
  const number = Math.fround(Number(value));
  return (
    NUMBER.test(value) && !(number < Number(min ?? -Infinity) || number > Number(max ?? Infinity))
  );
});
const range = word((value) => {
  const [, minimum, maximum] = /^(.*?)(?:\.\.(.*))?$/.exec(value)!;
  const isBound = (bound: string) => bound === '' || NUMBER.test(bound);
  return value !== '..' && isBound(minimum!) && isBound(maximum ?? '');
});

/** The number of additional words of each particle before 1.20.5. */
const LEGACY_PARTICLE_OPTIONS: Record<string, number | readonly number[]> = {
  dust: 4,
  dust_color_transition: 7,
  block: 1,
  block_marker: 1,
  falling_dust: 1,
  item: 1,
  sculk_charge: 1,
  shriek: 1,
  // Until 1.18.2 with the origin of the vibration, then only its destination.
  vibration: [7, 4],
};

function skipWords(text: string, start: number, count: number): number | undefined {
  let position = start;
  for (let index = 0; index < count; index++) {
    if (text[position] !== ' ') return undefined;
    position = endOfWord(text, position + 1);
  }
  return position;
}

/** Particles that need options in braces since 1.20.5. */
const PARTICLES_WITH_OPTIONS = new Set([
  ...Object.keys(LEGACY_PARTICLE_OPTIONS),
  'dust_pillar',
  'entity_effect',
]);

const particle: Reader = (request) => {
  const { text, isBeforeComponents } = request;
  const ends = withOptions(request);
  const end = ends[0];
  if (end === undefined) return ends;
  const name = text.slice(request.start, end).replace(/^minecraft:/, '');
  if (!isBeforeComponents) return PARTICLES_WITH_OPTIONS.has(name) ? [] : ends;
  return [LEGACY_PARTICLE_OPTIONS[name] ?? 0]
    .flat()
    .map((count) => skipWords(text, end, count))
    .filter((position) => position !== undefined);
};

/** Items have components in brackets since 1.20.5, and no longer data in braces. */
const item: Reader = (request) => {
  const { text, start, isBeforeComponents } = request;
  const hasData = /^[^[{]*(?:\[[\s\S]*\])?\{/.test(text.slice(start, endOfWord(text, start)));
  return hasData && !isBeforeComponents ? [] : withOptions(request);
};

const coordinates = /^(?:[~^]-?[\d.]*|-?[\d.]+)$/;
const blockCoordinates = /^(?:[~^]-?[\d.]*|-?\d+)$/;

const component: Reader = (request) => {
  const { text, start, textRules } = request;
  const end = endOfWord(text, start);
  const value = text.slice(start, end);
  if (!textRules.isJson || hasPlaceholder(value)) return data(request);
  if (isTextComponent(value)) return [end];
  return textRules.ignoresCharacterAfter && isTextComponent(value.slice(0, -1)) ? [end] : [];
};

function isTextComponent(value: string): boolean {
  if (!/^["{[]/.test(value)) return /^(?:true|false|null|-?\d+(?:\.\d+)?)$/.test(value);
  try {
    const { deviations } = parseJson(value);
    return [...deviations].every((deviation) => deviation === 'escaped-apostrophes');
  } catch {
    return false;
  }
}

const READERS: Record<string, Reader> = {
  'brigadier:bool': word((value) => value === 'true' || value === 'false'),
  'brigadier:double': decimal,
  'brigadier:float': float,
  'brigadier:integer': integer,
  'brigadier:long': integer,
  'brigadier:string': string,
  'minecraft:angle': words(1, coordinates),
  'minecraft:block_pos': words(3, blockCoordinates),
  'minecraft:block_predicate': withOptions,
  'minecraft:block_state': withOptions,
  'minecraft:bool': word((value) => value === 'true' || value === 'false'),
  'minecraft:color': word((value) => LEGACY_COLORS.test(value)),
  'minecraft:column_pos': words(2, blockCoordinates),
  'minecraft:component': component,
  'minecraft:context_float_provider': word(
    (value) => NUMBER.test(value) || isResourceOrData(value),
  ),
  'minecraft:context_int_provider': word((value) => NUMBER.test(value) || isResourceOrData(value)),
  'minecraft:dialog': resourceOrData,
  'minecraft:dimension': identifier,
  'minecraft:double': decimal,
  'minecraft:entity': selector,
  'minecraft:entity_anchor': word((value) => value === 'eyes' || value === 'feet'),
  'minecraft:entity_summon': identifier,
  'minecraft:feature': resourceOrData,
  'minecraft:float': float,
  'minecraft:float_range': range,
  'minecraft:function': identifierOrTag,
  'minecraft:game_profile': selector,
  'minecraft:gamemode': word((value) => /^(?:survival|creative|adventure|spectator)$/.test(value)),
  'minecraft:greedy_string': greedy,
  'minecraft:hex_color': word((value) => /^[0-9a-f]{3}(?:[0-9a-f]{3})?$/i.test(value)),
  'minecraft:int_range': range,
  'minecraft:integer': integer,
  'minecraft:item_enchantment': identifier,
  'minecraft:item_predicate': item,
  'minecraft:item_stack': item,
  'minecraft:loot_modifier': resourceOrData,
  'minecraft:loot_predicate': resourceOrData,
  'minecraft:loot_table': resourceOrData,
  'minecraft:message': greedy,
  'minecraft:mob_effect': identifier,
  'minecraft:nbt_compound_tag': word((value) => value.startsWith('{') && isClosed(value)),
  'minecraft:nbt_tag': data,
  'minecraft:operation': word((value) => /^(?:[-+*/%]?=|<|>|><)$/.test(value)),
  'minecraft:particle': particle,
  'minecraft:quoted_string': quotable,
  'minecraft:resource': identifier,
  'minecraft:resource_key': identifier,
  'minecraft:resource_location': identifier,
  'minecraft:resource_or_tag': identifierOrTag,
  'minecraft:resource_or_tag_key': identifierOrTag,
  'minecraft:rotation': words(2, coordinates),
  'minecraft:score_holder': word(
    (value, { amount }, { selectors }) =>
      !value.startsWith('@') ||
      (findSelectorError(value, selectors) === undefined &&
        !(amount === 'single' && selectsSeveral(value))),
  ),
  // Slot ranges such as `container.*` are still allowed besides registered slot sources.
  'minecraft:slot_source': word((value) => /^[a-z_.]+\.\*$/.test(value) || isResourceOrData(value)),
  'minecraft:swizzle': word((value) => /^(?!.*(.).*\1)[xyz]{1,3}$/.test(value)),
  'minecraft:team_color': word((value) => TEAM_COLORS.test(value)),
  'minecraft:time': word((value) => /^(?:\d+\.?\d*|\.\d+)[dst]?$/.test(value)),
  'minecraft:uuid': word((value) => /^[0-9a-f]+(?:-[0-9a-f]+){4}$/i.test(value)),
  'minecraft:vec2': words(2, coordinates),
  'minecraft:vec3': words(3, coordinates),
  'minecraft:word': simpleWord,
};

/** Where an argument starts after a space. */
export function startOfArgument(parser: string, text: string, position: number): number {
  if (!SKIP_SPACES_BEFORE.has(parser)) return position;
  let start = position;
  while (text[start] === ' ') start++;
  return start;
}

/** Reads an argument. Parsers of newer versions that are not known yet accept any word. */
export function readArgument(parser: string, request: ReadRequest): number[] {
  return (READERS[parser] ?? anything)(request);
}

function isResourceOrData(value: string): boolean {
  return IDENTIFIER.test(value) || (/^[{["']/.test(value) && isClosed(value));
}

/** Whether all brackets and quotes are closed, and nothing follows the last one. */
function isClosed(text: string): boolean {
  const open: string[] = [];
  for (let index = 0; index < text.length; index++) {
    const character = text[index]!;
    if (character === '"' || character === "'") {
      index = findClosingQuote(text, index);
      if (index >= text.length) return false;
    } else if (character === '{') open.push('}');
    else if (character === '[') open.push(']');
    else if (character === '}' || character === ']') {
      if (open.pop() !== character) return false;
    }
  }
  return open.length === 0;
}
