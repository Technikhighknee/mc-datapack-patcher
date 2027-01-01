import {
  type Change,
  checkEntity,
  cloneData,
  type DataObject,
  type DataValue,
  isObject,
  LOCATION_TRIGGERS,
  moveLocationToPlayer,
  type Operation,
  type,
  type Usage,
  updateCommands,
  withNamespace,
  withoutDefaultNamespace,
} from '#patch-api';

/**
 * The configured structures of each structure type that data packs could refer to. A type with
 * several configured structures has a vanilla tag of the same name.
 */
const CONFIGURED_STRUCTURES: Record<string, string[]> = {
  bastion_remnant: ['bastion_remnant'],
  buried_treasure: ['buried_treasure'],
  desert_pyramid: ['desert_pyramid'],
  endcity: ['end_city'],
  fortress: ['fortress'],
  igloo: ['igloo'],
  jungle_pyramid: ['jungle_pyramid'],
  mansion: ['mansion'],
  mineshaft: ['mineshaft', 'mineshaft_mesa'],
  monument: ['monument'],
  nether_fossil: ['nether_fossil'],
  ocean_ruin: ['ocean_ruin_cold', 'ocean_ruin_warm'],
  pillager_outpost: ['pillager_outpost'],
  ruined_portal: [
    'ruined_portal',
    'ruined_portal_desert',
    'ruined_portal_jungle',
    'ruined_portal_swamp',
    'ruined_portal_mountain',
    'ruined_portal_ocean',
    'ruined_portal_nether',
  ],
  shipwreck: ['shipwreck', 'shipwreck_beached'],
  stronghold: ['stronghold'],
  swamp_hut: ['swamp_hut'],
  village: [
    'village_plains',
    'village_desert',
    'village_savanna',
    'village_snowy',
    'village_taiga',
  ],
};

/** Vanilla tags that contain exactly the structures of one type. Maps need a tag. */
const MAP_DESTINATIONS: Record<string, string> = {
  buried_treasure: 'on_treasure_maps',
  mansion: 'on_woodland_explorer_maps',
  mineshaft: 'mineshaft',
  monument: 'on_ocean_explorer_maps',
  ocean_ruin: 'ocean_ruin',
  ruined_portal: 'ruined_portal',
  shipwreck: 'shipwreck',
  stronghold: 'eye_of_ender_located',
  village: 'village',
};

const DEFAULT_DESTINATION = 'buried_treasure';

function configuredStructures(type: DataValue | undefined): string[] | undefined {
  if (typeof type !== 'string') return undefined;
  const name = withoutDefaultNamespace(type);
  return Object.hasOwn(CONFIGURED_STRUCTURES, name) ? CONFIGURED_STRUCTURES[name] : undefined;
}

export const locateCommands: Operation = updateCommands({
  title: 'Replace structure types in `/locate` with configured structures or tags',
  commands: 'locate',
  update: ({ args }) => {
    const structures = configuredStructures(args[0]);
    if (structures) args[0] = structures.length > 1 ? `#${args[0]}` : structures[0]!;
  },
});

/**
 * Only the player predicate can have several conditions, which several structures need. The result
 * means the same in 1.18.1, so this can run before all other changes.
 */
export const triggerChanges: Change[] = [
  {
    title: 'The location of triggers can need several conditions',
    at: type('AdvancementCriterion'),
    update: (criterion) => {
      const text = JSON.stringify(criterion);
      const types = [...text.matchAll(/"feature":"([^"]+)"/g)].map(([, type]) => type);
      if (types.some((type) => (configuredStructures(type)?.length ?? 0) > 1)) {
        moveLocationToPlayer(criterion);
      }
    },
    mentions: LOCATION_TRIGGERS,
  },
];

/** Precedes structure types that the surrounding condition has to replace with alternatives. */
const TYPE_MARK = 'type of ';

/**
 * A location can only name one configured structure instead of a structure type. Types with several
 * structures need an alternative for each of them, in the closest place that allows alternatives.
 */
export const locationChanges: Change[] = [
  {
    title: 'The `feature` of locations is a configured structure',
    at: type('LocationPredicate'),
    update: (location) => {
      const structures = configuredStructures(location.feature);
      if (!structures) return;
      // Some structures have the same name as their type, so the type needs a mark.
      location.feature =
        structures.length === 1
          ? `minecraft:${structures[0]}`
          : TYPE_MARK + withoutDefaultNamespace(String(location.feature));
    },
    mentions: ['feature'],
  },
  {
    title: 'Conditions for a type of structure have an alternative for each structure',
    at: type('LootCondition'),
    replace: (condition) => (isObject(condition) ? anyOf(variantsOf(condition)) : condition),
    mentions: ['feature'],
  },
  {
    title: 'Entities in triggers have an alternative for each structure',
    at: type('AdvancementEntityPredicate'),
    replace: (predicate) => {
      const variants = isObject(predicate) ? variantsOf(predicate) : [];
      return variants.length > 1 ? [anyOf(variants.map(checkEntity))] : predicate;
    },
    mentions: ['feature'],
  },
  {
    title: 'Other locations in triggers have a criterion for each structure',
    at: type('Advancement'),
    update: splitCriteria,
    mentions: ['feature'],
  },
];

function anyOf(conditions: DataValue[]): DataValue {
  return conditions.length === 1
    ? conditions[0]!
    : { condition: 'minecraft:alternative', terms: conditions };
}

/** Copies of a value for every combination of the structures that it can mean. */
function variantsOf(value: DataValue): DataValue[] {
  if (Array.isArray(value)) {
    return value.reduce<DataValue[][]>(
      (lists, item) =>
        lists.flatMap((list) => variantsOf(item).map((variant) => [...list, variant])),
      [[]],
    );
  }
  if (!isObject(value)) return [value];
  let variants: DataObject[] = [{}];
  for (const [key, child] of Object.entries(value)) {
    if (child === undefined) continue;
    const isType = key === 'feature' && typeof child === 'string' && child.startsWith(TYPE_MARK);
    const options = isType
      ? configuredStructures(child.slice(TYPE_MARK.length))!.map((name) => withNamespace(name))
      : variantsOf(child);
    variants = variants.flatMap((variant) =>
      options.map((option) => ({ ...variant, [key]: option })),
    );
  }
  return variants;
}

/** Replaces a criterion with one for each structure, of which any is enough. */
function splitCriteria(advancement: DataObject): void {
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
  if (Object.keys(updated).length === replacements.size) return;
  // Without requirements, all criteria are necessary.
  const requirements = Array.isArray(advancement.requirements)
    ? advancement.requirements
    : Object.keys(criteria).map((name) => [name]);
  advancement.criteria = updated;
  advancement.requirements = requirements.map((group) =>
    Array.isArray(group)
      ? group.flatMap((name) => replacements.get(String(name)) ?? [name])
      : group,
  );
}

export const mapChanges: Change[] = [
  {
    title: 'The `destination` of `exploration_map` is a tag, and the function sets no map name',
    at: type('ExplorationMap'),
    split: convertExplorationMap,
    mentions: ['exploration_map'],
  },
];

function convertExplorationMap(map: DataObject, { createTag }: Usage): DataObject[] {
  const { destination, conditions } = map;
  const type = withoutDefaultNamespace(String(destination).toLowerCase());
  const structures = configuredStructures(type);
  // The game used the default for names that it did not know.
  const name = structures ? type : DEFAULT_DESTINATION;
  const tag = MAP_DESTINATIONS[name];
  if (destination !== undefined) {
    map.destination = tag
      ? `minecraft:${tag}`
      : createTag(
          'worldgen/configured_structure_feature',
          structures!.map((structure) => `minecraft:${structure}`),
        ).slice(1);
  }
  const setName: DataObject = {
    function: 'minecraft:set_name',
    name: { translate: `filled_map.${name}` },
  };
  if (conditions !== undefined) setName.conditions = cloneData(conditions);
  return [map, setName];
}
