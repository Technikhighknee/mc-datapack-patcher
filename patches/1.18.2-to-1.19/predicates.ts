import {
  type DataObject,
  type DataValue,
  isObject,
  type Reporter,
  withoutDefaultNamespace,
} from '#patch-api';

/** Properties of entity predicates that became variants of `type_specific`. */
const TYPE_SPECIFIC: Record<string, string> = {
  player: 'player',
  fishing_hook: 'fishing_hook',
  lightning_bolt: 'lightning',
  catType: 'cat',
};

/** Triggers whose location is now part of the player predicate. */
const LOCATION_TRIGGERS = ['location', 'slept_in_bed', 'hero_of_the_village', 'voluntary_exile'];

/**
 * Converts entity predicates. Trigger conditions and damage predicates also have a property named
 * `player`, so only the known content of these properties is accepted.
 */
export function convertEntityPredicate(predicate: DataObject, report: Reporter): void {
  const present = Object.keys(TYPE_SPECIFIC).filter((key) => isTypeSpecific(key, predicate[key]));
  if (present.length === 0) return;
  if (present.length > 1) {
    report.unsupported(
      `An entity can only have one \`type_specific\` condition now, but this predicate has ${present.map((key) => `\`${key}\``).join(' and ')}. Split it into several predicates.`,
    );
    return;
  }
  const key = present[0]!;
  const type = TYPE_SPECIFIC[key]!;
  predicate.type_specific =
    key === 'catType'
      ? { type, variant: catVariant(predicate.catType as string, report) }
      : { type, ...(predicate[key] as DataObject) };
  delete predicate[key];
}

const PLAYER_PROPERTIES = ['level', 'gamemode', 'stats', 'recipes', 'advancements', 'looking_at'];

function isTypeSpecific(key: string, value: DataValue | undefined): boolean {
  if (key === 'catType') return typeof value === 'string';
  if (!isObject(value)) return false;
  if (key === 'fishing_hook') return 'in_open_water' in value;
  if (key === 'lightning_bolt') return 'blocks_set_on_fire' in value || 'entity_struck' in value;
  return PLAYER_PROPERTIES.some((property) => property in value);
}

function catVariant(texture: string, report: Reporter): string {
  const name = /^(?:minecraft:)?textures\/entity\/cat\/([a-z_]+)\.png$/.exec(texture)?.[1];
  if (name) return `minecraft:${name}`;
  report.unsupported(
    `The cat texture "${texture}" is not a vanilla variant. Replace it with the name of a cat variant.`,
  );
  return texture;
}

/** Moves the `location` of some triggers to the player predicate, which was equivalent. */
export function convertTriggerLocation(criterion: DataObject, report: Reporter): void {
  const { trigger, conditions } = criterion;
  if (typeof trigger !== 'string' || !isObject(conditions)) return;
  if (!LOCATION_TRIGGERS.includes(withoutDefaultNamespace(trigger))) return;
  const { location, player } = conditions;
  if (location === undefined) return;
  if (Array.isArray(player)) {
    conditions.player = [
      ...player,
      {
        condition: 'minecraft:entity_properties',
        entity: 'this',
        predicate: { location },
      },
    ];
  } else if (isObject(player) && player.location !== undefined) {
    report.unsupported(
      'This criterion has two locations: `location` and `player.location`. The first one no longer exists. Combine them in `player.location`.',
    );
    return;
  } else {
    conditions.player = { ...(isObject(player) ? player : {}), location };
  }
  delete conditions.location;
}

/** Renames the structure of location predicates, which contain no other property of this name. */
export function convertLocationPredicate(object: DataObject): void {
  if (typeof object.feature !== 'string' || object.structure !== undefined) return;
  object.structure = object.feature;
  delete object.feature;
}
