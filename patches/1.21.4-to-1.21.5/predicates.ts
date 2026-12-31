import {
  type Command,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  parseStructuredArgument,
  type Reporter,
  renameKey,
  renderStructuredArgument,
  withoutDefaultNamespace,
} from '#patch-api';
import { type Place, visitGameObjects } from './game-data.ts';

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

export function convertEntityPredicates(
  value: DataValue,
  _place: Place,
  report: Reporter,
): DataValue {
  return visitGameObjects(value, false, (object) => {
    if (isObject(object.slots) && !('saddle' in object.slots)) {
      renameKey(object.slots, 'horse.saddle', 'saddle');
    }
    if (isObject(object.type_specific)) convertVariant(object, object.type_specific, report);
  });
}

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

const POTION_TYPES = ['minecraft:splash_potion', 'minecraft:lingering_potion'];

/** Splits the entity type `potion` in predicates, tags and entity data. */
export function convertPotionEntities(value: DataValue, place: Place, report: Reporter): DataValue {
  return visitGameObjects(value, place.kind === 'entity', (object, isEntity) => {
    if (isEntity && isSameId(object.id, 'potion')) object.id = potionType(object);
    if (typeof object.selector === 'string') {
      object.selector = convertPotionSelector(object.selector, report);
    }
    if (!place.isFile && place.kind !== 'other') return;
    if (isSameId(object.type, 'potion')) object.type = [...POTION_TYPES];
    else if (Array.isArray(object.type)) object.type = object.type.flatMap(splitPotion);
  });
}

export function convertPotionTag(tag: DataValue): void {
  if (isObject(tag) && Array.isArray(tag.values)) tag.values = tag.values.flatMap(splitPotion);
}

function splitPotion(entry: DataValue): DataValue[] {
  const id = isObject(entry) ? entry.id : entry;
  if (!isSameId(id, 'potion')) return [entry];
  return isObject(entry) ? POTION_TYPES.map((type) => ({ ...entry, id: type })) : POTION_TYPES;
}

function potionType(entity: DataObject): string {
  const isLingering = isObject(entity.Item) && isSameId(entity.Item.id, 'lingering_potion');
  return `minecraft:${isLingering ? 'lingering' : 'splash'}_potion`;
}

/** Splits the entity type `potion` in `/summon`, `/execute summon` and selectors. */
export function convertPotionCommand(command: Command, { report }: { report: Reporter }): void {
  const { args } = command;
  const name = withoutDefaultNamespace(command.name);
  const summoned = name === 'summon' ? 0 : name === 'execute' ? args.indexOf('summon') + 1 : -1;
  const isSummoned = name === 'summon' || summoned > 0;
  if (isSummoned && isSameId(args[summoned], 'potion')) {
    const isLingering = name === 'summon' && /\bItem:.*lingering_potion/.test(args[4] ?? '');
    args[summoned] = `minecraft:${isLingering ? 'lingering' : 'splash'}_potion`;
  }
  command.args = args.map((argument, index) =>
    index < command.freeTextStart && argument.startsWith('@')
      ? convertPotionSelector(argument, report)
      : argument,
  );
}

function convertPotionSelector(selector: string, report: Reporter): string {
  const structured = parseStructuredArgument(selector);
  if (!structured.brackets) return selector;
  structured.brackets = structured.brackets.flatMap((entry) => {
    const type = entry.value.trim();
    if (entry.key.trim() !== 'type' || !isSameId(type.replace(/^!/, ''), 'potion')) return [entry];
    if (type.startsWith('!')) {
      return POTION_TYPES.map((id, index) => ({
        ...entry,
        separator: index === 0 ? entry.separator : ',',
        value: `!${id}`,
      }));
    }
    report.unsupported(
      'The entity type `potion` was split into `splash_potion` and `lingering_potion`. Select one of them, or create an entity type tag with both and use `type=#...`.',
    );
    return [entry];
  });
  return renderStructuredArgument(structured);
}
