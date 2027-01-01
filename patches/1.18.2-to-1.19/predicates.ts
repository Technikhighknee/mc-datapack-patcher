import {
  type Change,
  type DataObject,
  type DataValue,
  isObject,
  type Reporter,
  type,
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

/** The result is also valid in 1.18.2, so this can run before all other changes. */
export const triggerChanges: Change[] = [
  {
    title: 'The `location` of player triggers is part of the player predicate',
    at: type('AdvancementCriterion'),
    update: convertTriggerLocation,
    mentions: LOCATION_TRIGGERS,
  },
];

export const predicateChanges: Change[] = [
  {
    title: 'The properties for certain entities are part of `type_specific`',
    at: type('OldEntityPredicate'),
    update: (predicate, { report }) => convertEntityPredicate(predicate, report),
    mentions: Object.keys(TYPE_SPECIFIC),
  },
  {
    title: 'The `feature` of locations is called `structure`',
    at: type('LocationPredicate'),
    rename: { feature: 'structure' },
  },
];

function convertEntityPredicate(predicate: DataObject, report: Reporter): void {
  const present = Object.keys(TYPE_SPECIFIC).filter((key) => predicate[key] !== undefined);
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
      ? { type, variant: catVariant(String(predicate.catType), report) }
      : { type, ...(predicate[key] as DataObject) };
  delete predicate[key];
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
function convertTriggerLocation(criterion: DataObject): void {
  const { trigger, conditions } = criterion;
  if (typeof trigger !== 'string' || !isObject(conditions)) return;
  if (!LOCATION_TRIGGERS.includes(withoutDefaultNamespace(trigger))) return;
  // Without `location`, the game read the conditions themselves as the location.
  const { player, ...others } = conditions;
  const location = conditions.location ?? others;
  if (Object.keys(others).length === 0) return;
  const hasConditions = Array.isArray(player);
  if (hasConditions || (isObject(player) && player.location !== undefined)) {
    const existing = hasConditions ? player : [checkPlayer(player!)];
    criterion.conditions = { player: [...existing, checkPlayer({ location })] };
  } else {
    criterion.conditions = { player: { ...(isObject(player) ? player : {}), location } };
  }
}

function checkPlayer(predicate: DataValue): DataObject {
  return { condition: 'minecraft:entity_properties', entity: 'this', predicate };
}
