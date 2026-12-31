import {
  asNumber,
  type DataObject,
  type DataValue,
  isObject,
  type PatchContext,
  type Reporter,
  withNamespace,
  withoutDefaultNamespace,
} from '#patch-api';

const RENAMED_TYPES: Record<string, string> = {
  endcity: 'end_city',
  jungle_pyramid: 'jungle_temple',
  mansion: 'woodland_mansion',
  monument: 'ocean_monument',
};

/** Generation steps that differ from `surface_structures`. */
const STEPS: Record<string, string> = {
  buried_treasure: 'underground_structures',
  fortress: 'underground_decoration',
  mineshaft: 'underground_structures',
  nether_fossil: 'underground_decoration',
};

/** Structure types that were merged into `jigsaw`, with the settings that were hard-coded. */
const JIGSAW_SETTINGS: Record<string, () => DataObject> = {
  bastion_remnant: () => ({ start_height: { absolute: 33 }, use_expansion_hack: false }),
  pillager_outpost: surfaceJigsaw,
  village: surfaceJigsaw,
};

function surfaceJigsaw(): DataObject {
  return {
    start_height: { absolute: 0 },
    project_start_to_heightmap: 'WORLD_SURFACE_WG',
    use_expansion_hack: true,
  };
}

/** Converts a configured structure to the format of `worldgen/structure`. */
export function convertStructure(structure: DataObject): DataObject {
  const oldType = typeof structure.type === 'string' ? structure.type : '';
  const name = withoutDefaultNamespace(oldType);
  const { type: mineshaftType, ...config } = isObject(structure.config) ? structure.config : {};
  // The probability moved to the placement in the structure set.
  if (name === 'mineshaft' || name === 'buried_treasure') delete config.probability;

  const jigsaw = JIGSAW_SETTINGS[name]?.();
  const converted: DataObject = {
    type: jigsaw ? 'minecraft:jigsaw' : withNamespace(RENAMED_TYPES[name] ?? oldType),
    ...config,
    ...jigsaw,
  };
  if (jigsaw) converted.max_distance_from_center = 80;
  if (mineshaftType !== undefined) converted.mineshaft_type = mineshaftType;
  if (name === 'ruined_portal') {
    converted.setups = ruinedPortalSetups(config.portal_type);
    delete converted.portal_type;
  }
  converted.biomes = structure.biomes;
  converted.step = STEPS[name] ?? 'surface_structures';
  if (structure.adapt_noise === true) {
    converted.terrain_adaptation = name === 'stronghold' ? 'bury' : 'beard_thin';
  }
  converted.spawn_overrides = structure.spawn_overrides ?? {};
  return converted;
}

function ruinedPortalSetups(portalType: DataValue | undefined): DataObject[] {
  switch (portalType) {
    case 'desert':
      return [portalSetup('partly_buried', { air_pocket_probability: 0, mossiness: 0 })];
    case 'jungle':
      return [portalSetup('on_land_surface', { mossiness: 0.8, overgrown: true, vines: true })];
    case 'swamp':
      return [
        portalSetup('on_ocean_floor', { air_pocket_probability: 0, mossiness: 0.5, vines: true }),
      ];
    case 'ocean':
      return [
        portalSetup('on_ocean_floor', {
          air_pocket_probability: 0,
          can_be_cold: true,
          mossiness: 0.8,
        }),
      ];
    case 'nether':
      return [portalSetup('in_nether', { mossiness: 0, replace_with_blackstone: true })];
    case 'mountain':
      return undergroundOrSurface('in_mountain');
    default:
      return undergroundOrSurface('underground');
  }
}

function undergroundOrSurface(placement: string): DataObject[] {
  return [
    portalSetup(placement, { air_pocket_probability: 1, can_be_cold: true, weight: 0.5 }),
    portalSetup('on_land_surface', { can_be_cold: true, weight: 0.5 }),
  ];
}

function portalSetup(placement: string, settings: DataObject): DataObject {
  return {
    placement,
    air_pocket_probability: 0.5,
    mossiness: 0.2,
    overgrown: false,
    vines: false,
    can_be_cold: false,
    replace_with_blackstone: false,
    weight: 1,
    ...settings,
  };
}

/** Conditions that some structure types checked themselves, as properties of a placement. */
interface ImplicitPlacement {
  frequency: number;
  frequency_reduction_method: string;
  exclusion_zone?: DataObject;
}

const VANILLA_PROBABILITIES: Record<string, number> = {
  'minecraft:buried_treasure': 0.01,
  'minecraft:mineshaft': 0.004,
  'minecraft:mineshaft_mesa': 0.004,
};

function implicitPlacement(id: string, structure: DataObject | undefined) {
  const type = withoutDefaultNamespace(
    String(structure?.type ?? id.replace(/^minecraft:mineshaft_mesa$/, 'mineshaft')),
  );
  const config = isObject(structure?.config) ? structure.config : {};
  const probability = asNumber(config.probability) ?? VANILLA_PROBABILITIES[id] ?? 0;
  switch (type) {
    case 'mineshaft':
      return placement(probability, 'legacy_type_3');
    case 'buried_treasure':
      return placement(probability, 'legacy_type_2');
    case 'pillager_outpost':
      return {
        ...placement(0.2, 'legacy_type_1'),
        exclusion_zone: { other_set: 'minecraft:villages', chunk_count: 10 },
      };
    default:
      return undefined;
  }
}

function placement(frequency: number, method: string): ImplicitPlacement {
  return { frequency, frequency_reduction_method: method };
}

/**
 * Moves probabilities from structures to the structure sets that contain them. Must run before
 * the structures are converted.
 */
export function convertStructureSets(context: PatchContext): void {
  const structures = new Map<string, DataObject>();
  for (const file of context.resources('worldgen/configured_structure_feature')) {
    const structure = context.readJson(file.path);
    if (isObject(structure)) structures.set(file.id, structure);
  }

  const inSets = new Set<string>();
  for (const file of context.resources('worldgen/structure_set')) {
    const set = context.readJson(file.path);
    if (!isObject(set) || !isObject(set.placement)) continue;
    const members = memberIds(set);
    for (const member of members) inSets.add(member);
    convertPlacement(set.placement, members, structures, context.reportAt(file.path));
    context.writeJson(file.path, set);
  }

  for (const [id, structure] of structures) {
    const vanilla = VANILLA_PROBABILITIES[id];
    const changed = implicitPlacement(id, structure)?.frequency;
    if (vanilla === undefined || changed === vanilla || inSets.has(id)) continue;
    const file = context
      .resources('worldgen/configured_structure_feature')
      .find((resource) => resource.id === id)!;
    context
      .reportAt(file.path)
      .unsupported(
        `The \`probability\` ${changed} of this structure moved to structure sets. Override the vanilla structure set that contains it and set \`frequency\` in its placement.`,
      );
  }
}

function memberIds(set: DataObject): string[] {
  const entries = Array.isArray(set.structures) ? set.structures : [];
  return entries.flatMap((entry) =>
    isObject(entry) && typeof entry.structure === 'string' ? [withNamespace(entry.structure)] : [],
  );
}

function convertPlacement(
  setPlacement: DataObject,
  members: string[],
  structures: Map<string, DataObject>,
  report: Reporter,
): void {
  if (withoutDefaultNamespace(String(setPlacement.type)) === 'concentric_rings') {
    setPlacement.salt = 0;
    setPlacement.preferred_biomes = preferredBiomes(members, structures, report);
  }
  const variants = members.map((id) => implicitPlacement(id, structures.get(id)));
  const [first] = variants;
  if (variants.some((variant) => JSON.stringify(variant) !== JSON.stringify(first))) {
    report.unsupported(
      'The structures in this set had different probabilities, which are now one `frequency` in the placement. Split the set and add `frequency` to each placement.',
    );
  } else if (first) {
    Object.assign(setPlacement, first);
  }
}

/** Rings were moved towards the biomes of their structures, which must now be listed. */
function preferredBiomes(
  members: string[],
  structures: Map<string, DataObject>,
  report: Reporter,
): DataValue {
  const biomes = members.map((id) =>
    id === 'minecraft:stronghold' && !structures.has(id)
      ? '#minecraft:stronghold_biased_to'
      : structures.get(id)?.biomes,
  );
  const [first] = biomes;
  if (
    first !== undefined &&
    biomes.every((other) => JSON.stringify(other) === JSON.stringify(first))
  )
    return first;
  report.unsupported(
    'Placements of the type `concentric_rings` now need `preferred_biomes`. List the biomes of all structures in this set.',
  );
  return [];
}
