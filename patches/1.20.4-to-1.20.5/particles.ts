import {
  asNumber,
  createIdMapper,
  type DataObject,
  type DataValue,
  isObject,
  Literal,
  parseStructuredArgument,
  type Usage,
  withNamespace,
  withoutDefaultNamespace,
} from '#patch-api';
import { fullId, RENAMED_ITEMS } from './identifiers.ts';
import { convertItemTag } from './item-tag.ts';
import { parseData } from './snbt.ts';

/** The number of space-separated options that followed the particle. */
const OPTION_COUNTS: Record<string, number> = {
  block: 1,
  block_marker: 1,
  dust: 4,
  dust_color_transition: 7,
  falling_dust: 1,
  item: 1,
  sculk_charge: 1,
  shriek: 1,
  vibration: 4,
};

export function optionCount(particle: string): number {
  return OPTION_COUNTS[withoutDefaultNamespace(particle)] ?? 0;
}

/**
 * Converts the options that followed a particle. Returns undefined if the particle has none.
 * Reports options that cannot be understood.
 */
export function convertParticleOptions(
  particle: string,
  options: string[],
  usage: Usage,
): DataObject | undefined {
  const count = optionCount(particle);
  if (count === 0) return undefined;
  if (options.length < count) {
    usage.report.unsupported(
      `The options of the particle \`${particle}\` are incomplete. Write them in the new format, for example \`dust{color:[1.0,0.0,0.0],scale:1.0}\`.`,
    );
    return undefined;
  }
  switch (withoutDefaultNamespace(particle)) {
    case 'dust':
      return { color: toFloats(options.slice(0, 3)), scale: toScale(options[3]!) };
    case 'dust_color_transition':
      return {
        from_color: toFloats(options.slice(0, 3)),
        scale: toScale(options[3]!),
        to_color: toFloats(options.slice(4, 7)),
      };
    case 'sculk_charge':
      return { roll: toFloat(options[0]!) };
    case 'shriek':
      return { delay: new Literal(options[0]!) };
    case 'vibration':
      return {
        destination: { type: 'minecraft:block', pos: options.slice(0, 3).map(toBlockCoordinate) },
        arrival_in_ticks: new Literal(options[3]!),
      };
    case 'item':
      return { item: toItem(options[0]!, usage) };
    default:
      return { block_state: toBlockState(options[0]!) };
  }
}

/** Converts a particle that is stored as text, for example `block stone`. */
export function convertParticle(text: string, usage: Usage): DataObject | undefined {
  const [particle, ...options] = text.trim().split(/ (?![^{[]*[}\]])/);
  if (!particle) return undefined;
  const converted = convertParticleOptions(particle, options, usage);
  return { type: withNamespace(particle), ...converted };
}

function toBlockState(block: string): DataValue {
  const { head, brackets = [] } = parseStructuredArgument(block);
  if (brackets.length === 0) return head;
  return {
    Name: fullId(head),
    Properties: Object.fromEntries(brackets.map(({ key, value }) => [key.trim(), value.trim()])),
  };
}

function toItem(item: string, usage: Usage): DataValue {
  const { head, brackets, data } = parseStructuredArgument(item);
  const id = createIdMapper(RENAMED_ITEMS)(head) ?? head;
  const tag = parseData(data);
  // Items in commands were already converted to `stick[custom_model_data=4]`.
  const components = brackets
    ? Object.fromEntries(
        brackets.map(({ key, value }) => [
          withNamespace(key.trim()),
          parseData(value) ?? new Literal(value),
        ]),
      )
    : isObject(tag)
      ? convertItemTag(tag, id, usage)
      : {};
  return Object.keys(components).length === 0 ? id : { id: fullId(id), components };
}

const toFloats = (options: string[]) => options.map(toFloat);

/** Lists cannot mix number types, so every number needs a decimal point or a suffix. */
function toFloat(option: string): Literal {
  if (option.includes('$(')) return new Literal(`${option}d`);
  return new Literal(/^[+-]?\d+$/.test(option) ? `${option}.0` : option);
}

/** The game used to limit the size silently and now rejects other values. */
function toScale(option: string): Literal {
  const scale = asNumber(new Literal(option));
  if (scale === undefined || (scale >= 0.01 && scale <= 4)) return toFloat(option);
  return toFloat(String(Math.min(Math.max(scale, 0.01), 4)));
}

function toBlockCoordinate(option: string): DataValue {
  const coordinate = asNumber(new Literal(option));
  return coordinate === undefined ? new Literal(option) : Math.floor(coordinate);
}

/** Converts particle options in JSON, which had the new structure but other names. */
export function convertParticleJson(options: DataObject): void {
  const type = typeof options.type === 'string' ? withoutDefaultNamespace(options.type) : '';
  const { value } = options;
  if (['block', 'block_marker', 'falling_dust'].includes(type) && value !== undefined) {
    delete options.value;
    options.block_state = value;
  } else if (type === 'item' && value !== undefined) {
    delete options.value;
    options.item = value;
  } else if (type === 'dust_color_transition') {
    const { fromColor, toColor } = options;
    delete options.fromColor;
    delete options.toColor;
    if (fromColor !== undefined) options.from_color = fromColor;
    if (toColor !== undefined) options.to_color = toColor;
  }
}
