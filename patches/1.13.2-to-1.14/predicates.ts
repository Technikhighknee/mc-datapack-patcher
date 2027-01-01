import { type Change, type DataObject, isObject, renameKey, type, type Usage } from '#patch-api';

export const predicateChanges: Change[] = [
  {
    title: 'The names of structures are written in lower case',
    at: type('LocationPredicate'),
    values: {
      feature: {
        convert: (name) => (typeof name === 'string' ? name.toLowerCase() : name),
      },
    },
  },
  {
    title: 'A tool breaks when its durability is `0` instead of `-1`',
    at: type('AdvancementCriterion'),
    update: convertBrokenDurability,
    mentions: ['item_durability_changed'],
  },
  {
    title: 'The loot condition `entity_properties` uses entity predicates',
    at: type('EntityProperties'),
    update: convertEntityProperties,
    mentions: ['properties'],
  },
];

function convertBrokenDurability({ trigger, conditions }: DataObject): void {
  if (!String(trigger).endsWith('item_durability_changed') || !isObject(conditions)) return;
  const { durability } = conditions;
  if (durability === -1) conditions.durability = 0;
  if (isObject(durability) && durability.max === -1) {
    durability.max = 0;
    if (durability.min === -1) durability.min = 0;
  }
}

/** It only supported `on_fire`. */
function convertEntityProperties(condition: DataObject, { report }: Usage): void {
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
