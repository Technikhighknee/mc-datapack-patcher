import { type Change, type DataObject, type DataValue, isObject, type } from '#patch-api';

const TRIGGER = /^(?:minecraft:)?(?:placed_block|item_used_on_block|allay_drop_item_on_block)$/;

export const blockTriggerChange: Change = {
  title:
    'The triggers `placed_block`, `item_used_on_block` and `allay_drop_item_on_block` check loot conditions',
  at: type('AdvancementCriterion'),
  update: convertBlockTriggers,
  mentions: ['placed_block', 'item_used_on_block', 'allay_drop_item_on_block'],
};

/** Collapses the conditions about the block and the item into a list of loot conditions. */
function convertBlockTriggers(criterion: DataObject): void {
  if (typeof criterion.trigger !== 'string' || !TRIGGER.test(criterion.trigger)) return;
  const conditions = isObject(criterion.conditions) ? criterion.conditions : {};
  if (Array.isArray(conditions.location)) return;
  const { block, state, location, item, ...remaining } = conditions;

  const checks: DataValue[] = [];
  if (typeof block === 'string') {
    checks.push({
      condition: 'minecraft:block_state_property',
      block,
      ...(isObject(state) && { properties: state }),
    });
  } else if (isObject(state)) {
    // `block_state_property` needs a block, but this checks the block at the same position.
    checks.push({ condition: 'minecraft:location_check', predicate: { block: { state } } });
  }
  if (isObject(location)) {
    checks.push({ condition: 'minecraft:location_check', predicate: location });
  }
  if (isObject(item)) checks.push({ condition: 'minecraft:match_tool', predicate: item });
  // The game rejects these triggers without a `location`, even if it is empty.
  criterion.conditions = { ...remaining, location: checks };
}
