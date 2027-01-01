import {
  asNumber,
  type Change,
  type DataValue,
  entity,
  Literal,
  type,
  type Usage,
} from '#patch-api';

/** The numeric `CatType` of a cat is its position in this list. */
const CAT_VARIANTS = [
  'tabby',
  'black',
  'red',
  'siamese',
  'british_shorthair',
  'calico',
  'persian',
  'ragdoll',
  'white',
  'jellie',
  'all_black',
];

export const entityDataChanges: Change[] = [
  {
    title: 'The `variant` of a cat replaces the number `CatType`',
    at: entity('cat'),
    rename: { CatType: 'variant' },
    values: {
      CatType: {
        convert: toCatVariant,
        advice:
          '`CatType` was replaced by `variant`, which is a name such as "minecraft:tabby" instead of a number. Adapt the command to names.',
      },
    },
  },
  {
    title: 'The `variant` of a painting replaces `Motive`',
    at: entity('painting'),
    rename: { Motive: 'variant', Facing: 'facing' },
  },
  {
    title: 'The numbers of status effects are integers',
    at: type('EffectId'),
    replace: toInteger,
  },
];

function toCatVariant(type: DataValue, { report }: Usage): DataValue {
  if (type instanceof Literal && type.text.startsWith('$(')) return type;
  const variant = CAT_VARIANTS[asNumber(type) ?? -1];
  if (variant) return `minecraft:${variant}`;
  report.unsupported(
    '`CatType` was replaced by `variant` with a name such as "minecraft:tabby". Replace this value manually.',
  );
  return type;
}

/** Data that is compared must have the right type. */
function toInteger(id: DataValue): DataValue {
  // Bytes are signed, so numbers above 127 were stored as negative numbers.
  return id instanceof Literal && /^-?\d+b$/i.test(id.text) ? asNumber(id)! & 0xff : id;
}
