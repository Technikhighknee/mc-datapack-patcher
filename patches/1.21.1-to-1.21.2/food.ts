import { type DataObject, type DataValue, type ItemComponents, isObject } from '#patch-api';

/**
 * `food` used to make an item edible. It now only holds nutrition values, while `consumable`
 * makes the item edible and `use_remainder` replaces it after eating.
 */
export function convertFood(components: ItemComponents): void {
  if (!components.mentions('food')) return;
  const food = components.get('food');
  if (!isObject(food)) {
    // `!food` made an item inedible, which now requires removing `consumable` as well.
    components.markRemoved('consumable');
    return;
  }
  const { eat_seconds, effects, using_converts_to } = food;
  delete food.eat_seconds;
  delete food.effects;
  delete food.using_converts_to;

  const consumable: DataObject = {};
  if (eat_seconds !== undefined) consumable.consume_seconds = eat_seconds;
  if (Array.isArray(effects) && effects.length > 0) {
    consumable.on_consume_effects = effects.map(convertEffect);
  }
  components.set('consumable', consumable);
  if (using_converts_to !== undefined) components.set('use_remainder', using_converts_to);
}

function convertEffect(entry: DataValue): DataValue {
  if (!isObject(entry) || entry.effect === undefined) return entry;
  const converted: DataObject = { type: 'minecraft:apply_effects', effects: [entry.effect] };
  if (entry.probability !== undefined) converted.probability = entry.probability;
  return converted;
}
