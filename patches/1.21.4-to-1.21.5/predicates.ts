import {
  type Change,
  type DataObject,
  isObject,
  type Reporter,
  renameKey,
  type,
  withoutDefaultNamespace,
} from '#patch-api';

/** Entity sub-predicates that were replaced by a component, with the component of the variant. */
const VARIANT_COMPONENTS: Record<string, string> = {
  axolotl: 'axolotl/variant',
  cat: 'cat/variant',
  fox: 'fox/variant',
  frog: 'frog/variant',
  horse: 'horse/variant',
  llama: 'llama/variant',
  mooshroom: 'mooshroom/variant',
  painting: 'painting/variant',
  parrot: 'parrot/variant',
  rabbit: 'rabbit/variant',
  salmon: 'salmon/size',
  tropical_fish: 'tropical_fish/pattern',
  villager: 'villager/variant',
  wolf: 'wolf/variant',
};

export const PREDICATE_CHANGES: Change[] = [
  {
    title: 'Variants of entities are tested as components',
    at: type('OldEntityPredicate'),
    update: (predicate, { report }) => {
      if (isObject(predicate.type_specific)) {
        convertVariant(predicate, predicate.type_specific, report);
      }
    },
    mentions: ['type_specific'],
  },
  {
    title: 'The slot `horse.saddle` is called `saddle` in predicates',
    at: type('OldEntityPredicate'),
    update: ({ slots }) => {
      if (isObject(slots) && !('saddle' in slots)) renameKey(slots, 'horse.saddle', 'saddle');
    },
    mentions: ['horse.saddle'],
  },
];

function convertVariant(predicate: DataObject, specific: DataObject, report: Reporter): void {
  const type = typeof specific.type === 'string' ? withoutDefaultNamespace(specific.type) : '';
  const isSheep = type === 'sheep';
  const component = isSheep ? 'sheep/color' : VARIANT_COMPONENTS[type];
  const property = isSheep ? 'color' : 'variant';
  const value = specific[property];
  if (component === undefined || value === undefined) return;

  const variant = Array.isArray(value) && value.length === 1 ? value[0]! : value;
  if (Array.isArray(variant) || (typeof variant === 'string' && variant.startsWith('#'))) {
    report.unsupported(
      `The entity sub-predicate \`${type}\` was removed. The component \`minecraft:${component}\` only matches one variant, so combine one predicate per variant with \`any_of\`.`,
    );
    return;
  }
  const components = isObject(predicate.components) ? predicate.components : {};
  predicate.components = { ...components, [`minecraft:${component}`]: variant };
  delete specific[property];
  if (!isSheep || specific.sheared === undefined) delete predicate.type_specific;
}
