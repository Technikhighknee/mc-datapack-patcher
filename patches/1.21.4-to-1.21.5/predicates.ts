import {
  type Change,
  cloneData,
  type DataObject,
  isObject,
  renameKey,
  replaceProperties,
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

/** Places with a single entity predicate instead of a list of conditions. */
const DAMAGE = /^(?:Damage|DamageSource|LightningBolt)Predicate$/;

export const PREDICATE_CHANGES: Change[] = [
  {
    title: 'Variants of entities are tested as components',
    at: type('OldEntityPredicate'),
    update: (predicate, { parents, report }) => {
      if (!isObject(predicate.type_specific)) return;
      const isConverted = convertVariant(predicate, predicate.type_specific);
      const isInDamage = parents.some(({ types }) => types.some((name) => DAMAGE.test(name)));
      if (!isConverted && isInDamage) {
        report.unsupported(
          'The entity sub-predicates for variants were replaced by components, which only match one variant. Use one criterion or predicate per variant.',
        );
      }
    },
    mentions: ['type_specific'],
  },
  {
    title: 'Conditions for one of several variants have one term per variant',
    at: type('EntityProperties'),
    update: (condition) => {
      if (!isObject(condition.predicate)) return;
      const alternatives = separateVariants(condition.predicate);
      if (!alternatives) return;
      const terms = alternatives.map((predicate) => ({ ...condition, predicate }));
      replaceProperties(condition, Object.entries({ condition: 'minecraft:any_of', terms }));
    },
    mentions: ['type_specific'],
  },
  {
    title: 'Criteria for one of several variants have one term per variant',
    at: type('AdvancementEntityPredicate'),
    replace: (predicate) => {
      const alternatives = isObject(predicate) ? separateVariants(predicate) : undefined;
      if (!alternatives) return predicate;
      const terms = alternatives.map((alternative) => ({
        condition: 'minecraft:entity_properties',
        entity: 'this',
        predicate: alternative,
      }));
      return [{ condition: 'minecraft:any_of', terms }];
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

/** Returns `false` if the predicate accepts several variants, which a component cannot do. */
function convertVariant(predicate: DataObject, specific: DataObject): boolean {
  const variants = readVariants(specific);
  if (!variants) return true;
  const { property, component, value } = variants;
  if (Array.isArray(value)) return false;
  const components = isObject(predicate.components) ? predicate.components : {};
  predicate.components = { ...components, [`minecraft:${component}`]: value };
  delete specific[property];
  if (Object.keys(specific).every((key) => key === 'type' || component !== 'sheep/color')) {
    delete predicate.type_specific;
  }
  return true;
}

function readVariants(specific: DataObject) {
  const type = typeof specific.type === 'string' ? withoutDefaultNamespace(specific.type) : '';
  const isSheep = type === 'sheep';
  const component = isSheep ? 'sheep/color' : VARIANT_COMPONENTS[type];
  const property = isSheep ? 'color' : 'variant';
  const value = specific[property];
  if (component === undefined || value === undefined) return undefined;
  return {
    property,
    component,
    value: Array.isArray(value) && value.length === 1 ? value[0]! : value,
  };
}

/** One predicate per variant if the predicate or one inside it accepts several variants. */
function separateVariants(predicate: DataObject): DataObject[] | undefined {
  const specific = predicate.type_specific;
  const own = isObject(specific) ? readVariants(specific)?.value : undefined;
  if (isObject(specific) && Array.isArray(own)) {
    return own.flatMap((variant) => {
      const copy = cloneData(predicate) as DataObject;
      const copied = copy.type_specific as DataObject;
      copied[readVariants(copied)!.property] = variant;
      convertVariant(copy, copied);
      return separateVariants(copy) ?? [copy];
    });
  }
  for (const [key, child] of Object.entries(predicate)) {
    const alternatives = isObject(child) ? separateVariants(child) : undefined;
    if (alternatives) {
      return alternatives.flatMap((alternative) => {
        const copy = { ...predicate, [key]: alternative };
        return separateVariants(copy) ?? [copy];
      });
    }
  }
  return undefined;
}
