import type {
  SchemaData,
  SchemaField,
  SchemaIndex,
  SchemaType,
  StringContent,
} from '../../src/minecraft/schema/schema-types.ts';

// The names follow the format of `symbols.json` in the `generated` branch of vanilla-mcdoc.
// biome-ignore lint/suspicious/noExplicitAny: an external format that is only read here
type Raw = any;

const STRING_FORMATS: Record<string, StringContent['format']> = {
  command: 'command',
  nbt: 'snbt',
  nbt_path: 'data-path',
  text_component: 'text-component',
  entity: 'selector',
  score_holder: 'selector',
};
const NUMBERS = new Set(['byte', 'short', 'int', 'long', 'float', 'double']);
const ARRAYS = new Set(['byte_array', 'int_array', 'long_array']);
/** Everything about resource packs and the client does not concern datapacks. */
const IRRELEVANT = /::(?:assets|client)::/;

/** Reduces the published schema to what migrations need. */
export function compileSchema(symbols: Raw): SchemaData {
  const mapValues = (object: Raw, transform: (value: Raw) => SchemaType) =>
    Object.fromEntries(Object.entries(object).map(([key, value]) => [key, transform(value)]));
  const types = Object.entries(symbols.mcdoc).filter(([path]) => !IRRELEVANT.test(path));
  return {
    revision: symbols.ref,
    types: mapValues(Object.fromEntries(types), compileType),
    tables: mapValues(
      symbols['mcdoc/dispatcher'],
      (table) => mapValues(table, compileType) as Raw,
    ) as Raw,
  };
}

function compileType(raw: Raw): SchemaType {
  return { ...compileShape(raw), ...compileAttributes(raw.attributes) } as SchemaType;
}

function compileShape(raw: Raw): SchemaType {
  const { kind } = raw;
  if (NUMBERS.has(kind)) return { kind: 'number', size: kind, ...compileRange(raw.valueRange) };
  if (ARRAYS.has(kind)) {
    return { kind: 'list', item: { kind: 'number' }, ...compileRange(raw.lengthRange) };
  }
  switch (kind) {
    case 'boolean':
    case 'string':
    case 'any':
      return { kind };
    case 'literal':
      return { kind, value: raw.value.value };
    case 'enum':
      return {
        kind,
        ...(NUMBERS.has(raw.enumKind) && { size: raw.enumKind }),
        values: raw.values.map((entry: Raw) => entry.value),
      };
    case 'list':
      return { kind, item: compileType(raw.item), ...compileRange(raw.lengthRange) };
    case 'tuple':
      return { kind, items: raw.items.map(compileType) };
    case 'struct':
      return { kind, fields: raw.fields.map(compileField) };
    case 'union':
      return { kind, members: raw.members.map(compileType) };
    case 'reference':
      return { kind, path: raw.path };
    case 'template':
      return {
        kind,
        child: compileType(raw.child),
        parameters: raw.typeParams.map((parameter: Raw) => parameter.path),
      };
    case 'concrete':
      return { kind, child: compileType(raw.child), args: raw.typeArgs.map(compileType) };
    case 'dispatcher':
      return { kind, table: raw.registry, indices: raw.parallelIndices.map(compileIndex) };
    case 'indexed':
      return {
        kind,
        child: compileType(raw.child),
        indices: raw.parallelIndices.map(compileIndex),
      };
    default:
      throw new Error(`The schema uses the unknown type "${kind}"`);
  }
}

function compileField(raw: Raw): SchemaField {
  const { since, until } = compileAttributes(raw.attributes);
  const versions = { ...(since && { since }), ...(until && { until }) };
  if (raw.kind === 'spread') return { ...versions, spread: compileType(raw.type) };
  return {
    ...versions,
    key: typeof raw.key === 'string' ? raw.key : compileType(raw.key),
    type: compileType(raw.type),
    ...(raw.optional && { optional: true }),
  };
}

function compileIndex(raw: Raw): SchemaIndex {
  return raw.kind === 'static' ? raw.value : raw.accessor;
}

/** Bit 1 and 2 of `kind` exclude the lower and the upper limit, which no structure relies on. */
function compileRange(raw: Raw): { min?: number; max?: number } {
  return {
    ...(raw?.min !== undefined && { min: raw.min }),
    ...(raw?.max !== undefined && { max: raw.max }),
  };
}

function compileAttributes(attributes: Raw[] = []): Partial<SchemaType> {
  const result: Partial<SchemaType> = {};
  const literal = (value: Raw) => value?.value?.value;
  for (const { name, value } of attributes) {
    if (name === 'since' || name === 'until') result[name as 'since'] = literal(value);
    if (name in STRING_FORMATS) {
      const type = (name === 'nbt' || name === 'nbt_path') && value && compileType(value);
      result.holds = { format: STRING_FORMATS[name]!, ...(type && { type }) };
    }
    if (name === 'id') {
      result.registry =
        (value?.kind === 'tree' ? literal(value.values.registry) : literal(value)) ?? '';
      const tags = value?.kind === 'tree' ? literal(value.values.tags) : undefined;
      if (tags) result.tags = tags;
      const excluded = value?.kind === 'tree' ? value.values.exclude : undefined;
      if (excluded) result.excluded = Object.values(excluded.values as Raw).map(literal);
    }
  }
  return result;
}
