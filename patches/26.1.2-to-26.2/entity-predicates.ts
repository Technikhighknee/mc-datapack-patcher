import {
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  type Reporter,
  replaceProperties,
  withoutDefaultNamespace,
} from '#patch-api';

/** The fields of entity predicates in 26.1.2. All of them became sub-predicate identifiers. */
const FIELDS = new Set([
  'components',
  'distance',
  'effects',
  'equipment',
  'flags',
  'location',
  'movement',
  'movement_affected_by',
  'nbt',
  'passenger',
  'periodic_tick',
  'predicates',
  'slots',
  'stepping_on',
  'targeted_entity',
  'team',
  'type',
  'type_specific',
  'vehicle',
]);

const TYPE_SPECIFIC: Record<string, string> = {
  fishing_hook: 'minecraft:type_specific/fishing_hook',
  lightning: 'minecraft:type_specific/lightning',
  player: 'minecraft:type_specific/player',
  raider: 'minecraft:type_specific/raider',
  sheep: 'minecraft:type_specific/sheep',
  slime: 'minecraft:type_specific/cube_mob',
};

const NESTED_PREDICATES = [
  'vehicle',
  'passenger',
  'targeted_entity',
  'entity_struck',
  'looking_at',
];

/** Trigger conditions that may hold an entity predicate instead of a list of loot conditions. */
const ADVANCEMENT_ENTITIES = [
  'bystander',
  'cause',
  'child',
  'entity',
  'lightning',
  'parent',
  'partner',
  'player',
  'projectile',
  'source',
  'victims',
  'villager',
  'zombie',
];

/** Converts the entity predicates that a loot condition or damage predicate contains. */
export function convertLootCondition(object: DataObject, report: Reporter): void {
  if (isSameId(object.condition, 'entity_properties')) {
    convertEntityPredicate(object.predicate, report);
  }
  convertEntityPredicate(object.direct_entity, report);
  convertEntityPredicate(object.source_entity, report);
}

export function convertAdvancement(advancement: DataValue, report: Reporter): void {
  if (!isObject(advancement) || !isObject(advancement.criteria)) return;
  for (const criterion of Object.values(advancement.criteria)) {
    if (!isObject(criterion) || !isObject(criterion.conditions)) continue;
    for (const field of ADVANCEMENT_ENTITIES) {
      for (const entity of [criterion.conditions[field]].flat()) {
        // Lists of loot conditions are handled by `convertLootCondition`.
        if (isObject(entity) && entity.condition === undefined) {
          convertEntityPredicate(entity, report);
        }
      }
    }
  }
}

function convertEntityPredicate(predicate: DataValue | undefined, report: Reporter): void {
  if (!isObject(predicate)) return;
  replaceProperties(
    predicate,
    Object.entries(predicate).flatMap(([field, value]) => {
      if (value === undefined) return [];
      if (!FIELDS.has(field)) {
        report.warning(
          `The unknown field \`${field}\` of an entity predicate had no effect and is now an error, so it was removed. Check whether another field was intended.`,
        );
        return [];
      }
      if (field === 'type') return [['minecraft:entity_type', value]];
      if (field === 'type_specific') return [convertTypeSpecific(value, report)];
      return [[field, value]];
    }),
  );
  convertNestedPredicates(predicate, report);
}

function convertTypeSpecific(value: DataValue, report: Reporter): [string, DataValue] {
  const type = isObject(value) && typeof value.type === 'string' ? value.type : '';
  const id = TYPE_SPECIFIC[withoutDefaultNamespace(type)];
  if (!isObject(value) || !id) {
    report.unsupported(
      'This `type_specific` predicate has an unknown type. Replace it with one of the `minecraft:type_specific/...` sub-predicates.',
    );
    return ['type_specific', value];
  }
  delete value.type;
  convertNestedPredicates(value, report);
  return [id, value];
}

function convertNestedPredicates(object: DataObject, report: Reporter): void {
  for (const field of NESTED_PREDICATES) convertEntityPredicate(object[field], report);
}
