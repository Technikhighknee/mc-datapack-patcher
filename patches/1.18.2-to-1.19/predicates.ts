import {
  type Change,
  type DataObject,
  LOCATION_TRIGGERS,
  moveLocationToPlayer,
  type Reporter,
  type,
} from '#patch-api';

/** Properties of entity predicates that became variants of `type_specific`. */
const TYPE_SPECIFIC: Record<string, string> = {
  player: 'player',
  fishing_hook: 'fishing_hook',
  lightning_bolt: 'lightning',
  catType: 'cat',
};

/** The result is also valid in 1.18.2, so this can run before all other changes. */
export const triggerChanges: Change[] = [
  {
    title: 'The `location` of player triggers is part of the player predicate',
    at: type('AdvancementCriterion'),
    update: moveLocationToPlayer,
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
