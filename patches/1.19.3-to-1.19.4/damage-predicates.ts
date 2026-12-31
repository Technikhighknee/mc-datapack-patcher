import { type DataObject, isObject } from '#patch-api';

/** The damage type tags that took over the behavior of the removed flags. */
const TAGS_BY_FLAG: Record<string, string> = {
  is_projectile: 'minecraft:is_projectile',
  is_explosion: 'minecraft:is_explosion',
  bypasses_armor: 'minecraft:bypasses_armor',
  bypasses_invulnerability: 'minecraft:bypasses_invulnerability',
  bypasses_magic: 'minecraft:bypasses_effects',
  is_fire: 'minecraft:is_fire',
  is_magic: 'minecraft:witch_resistant_to',
  is_lightning: 'minecraft:is_lightning',
};

/** `{ "is_fire": true }` becomes `{ "tags": [{ "id": "minecraft:is_fire", "expected": true }] }`. */
function convertDamageType(type: DataObject): void {
  const tags = Array.isArray(type.tags) ? type.tags : [];
  for (const [flag, id] of Object.entries(TAGS_BY_FLAG)) {
    if (typeof type[flag] === 'boolean') tags.push({ id, expected: type[flag] });
    delete type[flag];
  }
  if (tags.length > 0) type.tags = tags;
}

/** Damage types are described in `damage.type`, `killing_blow` and `damage_source_properties`. */
export function convertDamagePredicates(object: DataObject): void {
  const isDamageCondition = /^(?:minecraft:)?damage_source_properties$/.test(
    String(object.condition),
  );
  const candidates = [
    object.killing_blow,
    isDamageCondition ? object.predicate : undefined,
    isObject(object.damage) ? object.damage.type : undefined,
  ];
  for (const candidate of candidates) if (isObject(candidate)) convertDamageType(candidate);
}
