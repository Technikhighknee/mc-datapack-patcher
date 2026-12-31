import {
  type Command,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  type Reporter,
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

/** Vanilla tags that contain exactly the structures of one type. */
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

function configuredStructures(type: DataValue | undefined): string[] | undefined {
  if (typeof type !== 'string') return undefined;
  const name = withoutDefaultNamespace(type);
  return Object.hasOwn(CONFIGURED_STRUCTURES, name) ? CONFIGURED_STRUCTURES[name] : undefined;
}

/** `/locate <structure type>` */
export function convertLocateCommand(command: Command): void {
  const type = command.args[0];
  const structures = configuredStructures(type);
  if (structures) command.args[0] = structures.length > 1 ? `#${type}` : structures[0]!;
}

/** A single location can only name one structure, so several structures need several conditions. */
export function convertLocationCheck(condition: DataObject): DataObject | undefined {
  const { predicate } = condition;
  if (!isObject(predicate)) return undefined;
  const structures = configuredStructures(predicate.feature);
  if (!structures || structures.length === 1) return undefined;
  return {
    condition: 'minecraft:alternative',
    terms: structures.map((structure) => ({
      ...condition,
      predicate: { ...predicate, feature: `minecraft:${structure}` },
    })),
  };
}

export function convertLocationPredicate(location: DataObject, report: Reporter): void {
  const structures = configuredStructures(location.feature);
  if (!structures) return;
  if (structures.length === 1) {
    location.feature = `minecraft:${structures[0]}`;
    return;
  }
  report.unsupported(
    `The location predicate \`feature: "${location.feature}"\` must now name one configured structure. Create one predicate for each of these: ${structures.join(', ')}.`,
  );
}

/** Adds the map name, which `exploration_map` no longer sets, as a separate function. */
export function convertExplorationMaps(value: DataValue, report: Reporter): DataValue {
  if (Array.isArray(value)) {
    return value.flatMap((item) => {
      const converted = convertExplorationMaps(item, report);
      return isExplorationMap(converted) ? withMapName(converted, report) : [converted];
    });
  }
  if (isObject(value)) {
    for (const [key, child] of Object.entries(value)) {
      if (child !== undefined) value[key] = convertExplorationMaps(child, report);
    }
  }
  return value;
}

/** An item modifier can consist of a single function without a list. */
export function convertItemModifier(modifier: DataValue, report: Reporter): DataValue {
  const converted = convertExplorationMaps(modifier, report);
  return isExplorationMap(converted) ? withMapName(converted, report) : converted;
}

function isExplorationMap(value: DataValue): value is DataObject {
  return isObject(value) && isSameId(value.function, 'exploration_map');
}

function withMapName(explorationMap: DataObject, report: Reporter): DataValue[] {
  const { destination = 'buried_treasure', conditions } = explorationMap;
  if (typeof destination !== 'string') return [explorationMap];
  const type = withoutDefaultNamespace(destination);
  const tag = Object.hasOwn(MAP_DESTINATIONS, type) ? MAP_DESTINATIONS[type] : undefined;
  if (tag && explorationMap.destination !== undefined) {
    explorationMap.destination = `minecraft:${tag}`;
  } else if (!tag) {
    report.unsupported(
      `The \`destination\` of an exploration map must now be a tag of configured structures. Create a tag in \`tags/worldgen/configured_structure_feature\` for "${destination}" and use its name.`,
    );
  }
  const setName: DataObject = {
    function: 'minecraft:set_name',
    name: { translate: `filled_map.${type}` },
  };
  if (conditions !== undefined) setName.conditions = structuredClone(conditions);
  return [explorationMap, setName];
}
