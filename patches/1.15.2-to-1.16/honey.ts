import {
  type Change,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  splitCriteria,
  type,
} from '#patch-api';

const HARVESTING_ITEMS = ['minecraft:glass_bottle', 'minecraft:shears'];

export const honeyChanges: Change[] = [
  {
    title: 'The trigger `item_used_on_block` replaces `safely_harvest_honey`',
    at: type('Advancement'),
    update: (advancement) => splitCriteria(advancement, convertHoneyCriterion),
    mentions: ['safely_harvest_honey'],
  },
];

/** The new trigger also reports other items, so each item that harvests honey needs a criterion. */
function convertHoneyCriterion(criterion: DataValue): DataValue[] {
  if (!isObject(criterion) || !isSameId(criterion.trigger, 'safely_harvest_honey')) {
    return [criterion];
  }
  const conditions = isObject(criterion.conditions) ? criterion.conditions : {};
  const { block, item, ...others } = conditions;
  const checked: DataObject = isObject(item) ? item : {};
  const isKnown = checked.item !== undefined || checked.tag !== undefined;
  const items = isKnown
    ? [checked]
    : HARVESTING_ITEMS.map((id): DataObject => ({ ...checked, item: id }));
  return items.map((predicate) => ({
    ...criterion,
    trigger: 'minecraft:item_used_on_block',
    conditions: {
      ...others,
      location: { smokey: true, block: block ?? { tag: 'minecraft:beehives' } },
      item: predicate,
    },
  }));
}
