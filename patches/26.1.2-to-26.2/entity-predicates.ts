import {
  type DataObject,
  type DataValue,
  isObject,
  type Reporter,
  replaceProperties,
  type Usage,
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

export function convertEntityPredicate(predicate: DataObject, { report }: Usage): void {
  replaceProperties(
    predicate,
    Object.entries(predicate).flatMap(([field, value]) => {
      if (value === undefined) return [];
      if (!FIELDS.has(field)) {
        report.repaired(
          `The unknown field \`${field}\` of an entity predicate had no effect and is now an error, so it was removed. Check whether another field was intended.`,
        );
        return [];
      }
      if (field === 'type') return [['minecraft:entity_type', value]];
      if (field === 'type_specific') return [convertTypeSpecific(value, report)];
      return [[field, value]];
    }),
  );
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
  return [id, value];
}
