import { type DataObject, type DataValue, isObject } from '../formats/data.ts';
import { withoutDefaultNamespace } from './identifiers.ts';

/** Triggers with a location of the player, which was no part of the player predicate until 1.19. */
export const LOCATION_TRIGGERS = [
  'location',
  'slept_in_bed',
  'hero_of_the_village',
  'voluntary_exile',
];

/**
 * Moves the location of {@link LOCATION_TRIGGERS} to the `player` predicate. It means the same in
 * all versions since 1.16, but predicates of players can have more than one condition.
 */
export function moveLocationToPlayer(criterion: DataObject): void {
  const { trigger, conditions } = criterion;
  if (typeof trigger !== 'string' || !isObject(conditions)) return;
  if (!LOCATION_TRIGGERS.includes(withoutDefaultNamespace(trigger))) return;
  const { player, ...others } = conditions;
  if (Object.keys(others).length === 0) return;
  // Without `location`, the game read the conditions themselves as the location.
  const location = conditions.location ?? others;
  criterion.conditions = { player };
  addPlayerLocation(criterion.conditions, location);
}

/** Lets the `player` of a trigger also check a location, in addition to what it checks already. */
export function addPlayerLocation(conditions: DataObject, location: DataValue): void {
  const { player } = conditions;
  const hasConditions = Array.isArray(player);
  if (hasConditions || (isObject(player) && player.location !== undefined)) {
    const existing = hasConditions ? player : [checkEntity(player!)];
    conditions.player = [...existing, checkEntity({ location })];
  } else {
    conditions.player = { ...(isObject(player) ? player : {}), location };
  }
}

/** The condition of a loot table or predicate that is equal to an entity predicate. */
export function checkEntity(predicate: DataValue): DataObject {
  return { condition: 'minecraft:entity_properties', entity: 'this', predicate };
}

/**
 * Replaces criteria with several ones, of which any is enough. For triggers that cannot express a
 * condition in a single criterion anymore.
 */
export function splitCriteria(
  advancement: DataObject,
  variantsOf: (criterion: DataValue) => DataValue[],
): void {
  const { criteria } = advancement;
  if (!isObject(criteria)) return;
  const replacements = new Map<string, string[]>();
  const updated: DataObject = {};
  for (const [name, criterion] of Object.entries(criteria)) {
    const variants = variantsOf(criterion ?? {});
    const names = variants.map((_, index) => (index === 0 ? name : `${name}_${index + 1}`));
    for (const [index, variant] of variants.entries()) updated[names[index]!] = variant;
    replacements.set(name, names);
  }
  advancement.criteria = updated;
  if (Object.keys(updated).length === replacements.size) return;
  // Without requirements, all criteria are necessary.
  const requirements = Array.isArray(advancement.requirements)
    ? advancement.requirements
    : Object.keys(criteria).map((name) => [name]);
  advancement.requirements = requirements.map((group) =>
    Array.isArray(group)
      ? group.flatMap((name) => replacements.get(String(name)) ?? [name])
      : group,
  );
}
