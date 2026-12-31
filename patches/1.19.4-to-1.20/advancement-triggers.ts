import { type DataObject, type DataValue, isObject, type Reporter } from '#patch-api';

const TRIGGER = /^(?:minecraft:)?(?:placed_block|item_used_on_block|allay_drop_item_on_block)$/;

/** Collapses the conditions about the block and the item into a list of loot conditions. */
export function convertBlockTriggers(criterion: DataObject, report: Reporter): void {
  if (typeof criterion.trigger !== 'string' || !TRIGGER.test(criterion.trigger)) return;
  const conditions = isObject(criterion.conditions) ? criterion.conditions : {};
  if (Array.isArray(conditions.location)) return;
  const { block, state, location, item, ...remaining } = conditions;

  if (typeof block !== 'string' && isObject(state)) {
    report.unsupported(
      'The block state of this trigger can only be checked together with a block. Replace `state` with a list in `location` that contains a `minecraft:block_state_property` condition.',
    );
    return;
  }
  const checks: DataValue[] = [];
  if (typeof block === 'string') {
    checks.push({
      condition: 'minecraft:block_state_property',
      block,
      ...(isObject(state) && { properties: state }),
    });
  }
  if (isObject(location)) {
    checks.push({ condition: 'minecraft:location_check', predicate: location });
  }
  if (isObject(item)) checks.push({ condition: 'minecraft:match_tool', predicate: item });
  // The game rejects these triggers without a `location`, even if it is empty.
  criterion.conditions = { ...remaining, location: checks };
}
