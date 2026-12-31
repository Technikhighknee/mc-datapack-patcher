import { type DataObject, isObject, type Reporter, renameKey } from '#patch-api';

/** `entity_properties` uses the entity predicates of advancements. It only supported `on_fire`. */
export function convertEntityProperties(condition: DataObject, report: Reporter): void {
  const { properties } = condition;
  if (!isObject(properties)) return;
  const unknown = Object.keys(properties).filter(
    (property) => property.replace(/^minecraft:/, '') !== 'on_fire',
  );
  if (unknown.length > 0) {
    report.unsupported(
      `The loot condition \`entity_properties\` has the unknown properties ${unknown.join(', ')}. Rewrite it with an entity \`predicate\`.`,
    );
    return;
  }
  const isOnFire = Object.values(properties)[0];
  condition.properties = isOnFire === undefined ? {} : { flags: { is_on_fire: isOnFire } };
  renameKey(condition, 'properties', 'predicate');
}
