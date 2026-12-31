import {
  type DataObject,
  type DataValue,
  isObject,
  type Reporter,
  renameKey,
  withoutDefaultNamespace,
} from '#patch-api';
import { convertCondition } from './loot-conditions.ts';

/** The trigger fields that accept loot conditions. */
const CONDITION_FIELDS = [
  'player',
  'entity',
  'child',
  'parent',
  'partner',
  'villager',
  'zombie',
  'source',
  'bystander',
  'lightning',
  'projectile',
  'cause',
  'location',
];

const RENAMED_FIELDS: Record<string, [from: string, to: string]> = {
  bee_nest_destroyed: ['block', 'blocks'],
  enter_block: ['block', 'blocks'],
  slide_down_block: ['block', 'blocks'],
  player_generates_container_loot: ['loot_table', 'loot_tables'],
  recipe_crafted: ['recipe_id', 'recipes'],
  crafter_recipe_crafted: ['recipe_id', 'recipes'],
  recipe_unlocked: ['recipe', 'recipes'],
};

export function convertAdvancement(advancement: DataValue, report: Reporter): void {
  if (!isObject(advancement)) return;
  convertDisplay(advancement, report);
  if (!isObject(advancement.criteria)) return;
  for (const criterion of Object.values(advancement.criteria)) {
    if (!isObject(criterion) || !isObject(criterion.conditions)) continue;
    convertTriggerConditions(String(criterion.trigger), criterion.conditions);
  }
}

function convertDisplay(advancement: DataObject, report: Reporter): void {
  const { display, parent } = advancement;
  if (!isObject(display)) return;
  if (parent !== undefined) {
    // It never had an effect outside of root advancements, but is an error now.
    delete display.background;
  } else if (display.background === undefined) {
    report.unsupported(
      'Visible advancements without a `parent` must have a `background`. Add one to `display`, for example "minecraft:block/stone".',
    );
  }
}

function convertTriggerConditions(trigger: string, conditions: DataObject): void {
  for (const field of CONDITION_FIELDS) {
    const value = conditions[field];
    if (value === undefined) continue;
    if (Array.isArray(value) && value.length === 0) delete conditions[field];
    else conditions[field] = convertContextCondition(value);
  }
  if (Array.isArray(conditions.victims)) {
    conditions.victims = conditions.victims.map(convertContextCondition);
  }

  const id = withoutDefaultNamespace(trigger);
  const renamed = RENAMED_FIELDS[id];
  if (renamed) renameKey(conditions, ...renamed);
  if (id === 'brewed_potion' && typeof conditions.potion === 'string') {
    conditions.potion = { potions: conditions.potion };
  }
}

/** Triggers used to accept a list of conditions, or an entity predicate as a short form. */
function convertContextCondition(value: DataValue): DataValue {
  if (Array.isArray(value) && value.length === 1) return convertCondition(value[0]!);
  if (!isObject(value) || typeof value.condition === 'string') return convertCondition(value);
  return { type: 'minecraft:entity_properties', entity: 'this', predicate: value };
}
