import {
  asNumber,
  type Change,
  type DataObject,
  isObject,
  isSameId,
  type PatchContext,
  type Reporter,
  type,
  withNamespace,
} from '#patch-api';

type Dimension = 'overworld' | 'the_nether' | 'the_end';

interface StructureSet {
  /** The structure types whose placement was configured in the noise settings. */
  types: string[];
  /** The vanilla dimensions in which these structures generate. */
  dimensions: Dimension[];
  /** `[spacing, separation, salt]` */
  placement: [number, number, number];
  /** Properties of the placement that did not exist in the noise settings. */
  extra?: DataObject;
  /** Configured structures and their weights. */
  structures: Record<string, number>;
  /** Which of them only generate in the nether, if the others generate elsewhere. */
  inNether?: string[];
}

/** The vanilla structure sets, which contain what was configured in the noise settings before. */
const STRUCTURE_SETS: Record<string, StructureSet> = {
  buried_treasures: {
    types: ['buried_treasure'],
    dimensions: ['overworld'],
    placement: [1, 0, 0],
    extra: { locate_offset: [9, 0, 9] },
    structures: { buried_treasure: 1 },
  },
  desert_pyramids: {
    types: ['desert_pyramid'],
    dimensions: ['overworld'],
    placement: [32, 8, 14357617],
    structures: { desert_pyramid: 1 },
  },
  end_cities: {
    types: ['endcity'],
    dimensions: ['the_end'],
    placement: [20, 11, 10387313],
    extra: { spread_type: 'triangular' },
    structures: { end_city: 1 },
  },
  igloos: {
    types: ['igloo'],
    dimensions: ['overworld'],
    placement: [32, 8, 14357618],
    structures: { igloo: 1 },
  },
  jungle_temples: {
    types: ['jungle_pyramid'],
    dimensions: ['overworld'],
    placement: [32, 8, 14357619],
    structures: { jungle_pyramid: 1 },
  },
  mineshafts: {
    types: ['mineshaft'],
    dimensions: ['overworld'],
    placement: [1, 0, 0],
    structures: { mineshaft: 1, mineshaft_mesa: 1 },
  },
  nether_complexes: {
    types: ['fortress', 'bastion_remnant'],
    dimensions: ['the_nether'],
    placement: [27, 4, 30084232],
    structures: { fortress: 2, bastion_remnant: 3 },
  },
  nether_fossils: {
    types: ['nether_fossil'],
    dimensions: ['the_nether'],
    placement: [2, 1, 14357921],
    structures: { nether_fossil: 1 },
  },
  ocean_monuments: {
    types: ['monument'],
    dimensions: ['overworld'],
    placement: [32, 5, 10387313],
    extra: { spread_type: 'triangular' },
    structures: { monument: 1 },
  },
  ocean_ruins: {
    types: ['ocean_ruin'],
    dimensions: ['overworld'],
    placement: [20, 8, 14357621],
    structures: { ocean_ruin_cold: 1, ocean_ruin_warm: 1 },
  },
  pillager_outposts: {
    types: ['pillager_outpost'],
    dimensions: ['overworld'],
    placement: [32, 8, 165745296],
    structures: { pillager_outpost: 1 },
  },
  ruined_portals: {
    types: ['ruined_portal'],
    dimensions: ['overworld', 'the_nether'],
    placement: [40, 15, 34222645],
    structures: {
      ruined_portal: 1,
      ruined_portal_desert: 1,
      ruined_portal_jungle: 1,
      ruined_portal_swamp: 1,
      ruined_portal_mountain: 1,
      ruined_portal_ocean: 1,
      ruined_portal_nether: 1,
    },
    inNether: ['ruined_portal_nether'],
  },
  shipwrecks: {
    types: ['shipwreck'],
    dimensions: ['overworld'],
    placement: [24, 4, 165745295],
    structures: { shipwreck: 1, shipwreck_beached: 1 },
  },
  swamp_huts: {
    types: ['swamp_hut'],
    dimensions: ['overworld'],
    placement: [32, 8, 14357620],
    structures: { swamp_hut: 1 },
  },
  villages: {
    types: ['village'],
    dimensions: ['overworld'],
    placement: [34, 8, 10387312],
    structures: {
      village_plains: 1,
      village_desert: 1,
      village_savanna: 1,
      village_snowy: 1,
      village_taiga: 1,
    },
  },
  woodland_mansions: {
    types: ['mansion'],
    dimensions: ['overworld'],
    placement: [80, 20, 10387319],
    extra: { spread_type: 'triangular' },
    structures: { mansion: 1 },
  },
};

const DEFAULT_STRONGHOLDS = [32, 3, 128];

/** The nether used other values for ruined portals, which Mojang dropped with structure sets. */
const NETHER_RUINED_PORTALS = [25, 10, 34222645];

/** The vanilla dimensions that use these noise settings. */
const DIMENSIONS: Record<string, Dimension> = {
  'minecraft:overworld': 'overworld',
  'minecraft:large_biomes': 'overworld',
  'minecraft:amplified': 'overworld',
  'minecraft:nether': 'the_nether',
  'minecraft:end': 'the_end',
};

/** The placement of one structure set, or null if the structures were disabled. */
type Placement = number[] | null;

/**
 * Structure placement moved from the noise settings to structure sets, which apply to all
 * dimensions. A dimension can only choose which sets it uses.
 */
export function convertStructurePlacements(context: PatchContext): void {
  const sets = new Map<string, string>();
  for (const file of context.resources('worldgen/noise_settings')) {
    const settings = context.readJson(file.path);
    if (!isObject(settings) || !isObject(settings.structures)) continue;
    const report = context.reportAt(file.path);
    const placements = readPlacements(settings.structures);
    delete settings.structures;
    context.writeJson(file.path, settings);

    const dimension = DIMENSIONS[file.id];
    if (dimension) {
      const root = file.path.slice(0, file.path.indexOf('worldgen/noise_settings'));
      overrideVanillaSets(context, root, dimension, placements, sets, report);
    } else {
      selectSetsInDimensions(context, file.id, placements);
      reportCustomPlacements(placements, report);
    }
  }
}

/** Superflat worlds listed the structures as well. */
export const superflatChanges: Change[] = [
  {
    title: 'Superflat worlds select structure sets',
    at: type('FlatGeneratorSettings'),
    update: (settings, { report }) => {
      if (!isObject(settings.structures)) return;
      const placements = readPlacements(settings.structures);
      delete settings.structures;
      settings.structure_overrides = enabledSets(placements);
      reportCustomPlacements(placements, report);
    },
    mentions: ['structures'],
  },
];

function reportCustomPlacements(placements: Map<string, Placement>, report: Reporter): void {
  for (const [name, placement] of placements) {
    if (placement && !isDefault(name, placement)) {
      report.unsupported(
        `The placement of \`${name}\` (${describe(name, placement)}) can no longer differ between dimensions. Create a structure set in \`worldgen/structure_set\` and add it to \`structure_overrides\` of the dimension generator.`,
      );
    }
  }
}

function enabledSets(placements: Map<string, Placement>): string[] {
  return [...placements].flatMap(([name, placement]) => (placement ? [withNamespace(name)] : []));
}

function readPlacements(structures: DataObject): Map<string, Placement> {
  const configured = isObject(structures.structures) ? structures.structures : {};
  const placements = new Map<string, Placement>();
  for (const [name, set] of Object.entries(STRUCTURE_SETS)) {
    const values = set.types.map((type) =>
      readNumbers(configured[`minecraft:${type}`] ?? configured[type], [
        'spacing',
        'separation',
        'salt',
      ]),
    );
    const changed = values.find((value) => value !== null && !isDefault(name, value));
    placements.set(name, changed ?? values.find((value) => value !== null) ?? null);
  }
  placements.set(
    'strongholds',
    readNumbers(structures.stronghold, ['distance', 'spread', 'count']),
  );
  return placements;
}

function readNumbers(value: unknown, keys: string[]): Placement {
  return isObject(value) ? keys.map((key) => asNumber(value[key]) ?? 0) : null;
}

/** Writes the structure sets for the placements of a vanilla dimension that the datapack changed. */
function overrideVanillaSets(
  context: PatchContext,
  root: string,
  dimension: Dimension,
  placements: Map<string, Placement>,
  sets: Map<string, string>,
  report: Reporter,
): void {
  for (const [name, placement] of placements) {
    const set = STRUCTURE_SETS[name];
    const dimensions = set?.dimensions ?? ['overworld'];
    if (!dimensions.includes(dimension) || isDefault(name, placement)) continue;
    if (dimension === 'the_nether' && String(placement) === String(NETHER_RUINED_PORTALS)) continue;
    const write = (path: string, structureSet: DataObject, isChanged: boolean) => {
      const content = JSON.stringify(structureSet);
      const previous = sets.get(path);
      if (isChanged && previous !== undefined && previous !== content) {
        report.unsupported(
          `Several noise settings place \`${name}\` differently, but only one placement is possible now. Check \`${path}\`.`,
        );
      }
      if (isChanged) sets.set(path, content);
      if (!isChanged || previous === undefined) {
        if (isChanged || !context.exists(path)) context.writeJson(path, structureSet);
      }
    };
    const path = `${root}worldgen/structure_set/${name}.json`;
    if (!set?.inNether) {
      write(path, createStructureSet(name, placement), true);
      continue;
    }
    // Sets apply to all dimensions, but these structures only generate in biomes of their own.
    const isNether = dimension === 'the_nether';
    const { inNether } = set;
    const others = Object.keys(set.structures).filter((structure) => !inNether.includes(structure));
    const netherPath = `${root}worldgen/structure_set/${name}_nether.json`;
    const other = set.placement;
    write(path, createStructureSet(name, isNether ? other : placement, others), !isNether);
    write(netherPath, createStructureSet(name, isNether ? placement : other, inNether), isNether);
  }
}

/** Lets a structure of the datapack generate where others of its type do. */
export function addToStructureSet(context: PatchContext, type: string, structure: string): void {
  const [name, set] =
    Object.entries(STRUCTURE_SETS).find(([, { types }]) => types.includes(type)) ?? [];
  if (!name || !set) return;
  const path = `data/minecraft/worldgen/structure_set/${name}.json`;
  const existing = context.exists(path) ? context.readJson(path) : undefined;
  const content = isObject(existing) ? existing : createStructureSet(name, set.placement);
  const structures = Array.isArray(content.structures) ? content.structures : [];
  context.writeJson(path, { ...content, structures: [...structures, { structure, weight: 1 }] });
}

function createStructureSet(
  name: string,
  placement: Placement,
  members = Object.keys(STRUCTURE_SETS[name]?.structures ?? {}),
): DataObject {
  const set = STRUCTURE_SETS[name];
  if (!set) {
    const [distance, spread, count] = placement ?? DEFAULT_STRONGHOLDS;
    return {
      structures: placement ? [{ structure: 'minecraft:stronghold', weight: 1 }] : [],
      placement: { type: 'minecraft:concentric_rings', distance, spread, count },
    };
  }
  const [spacing, separation, salt] = placement ?? set.placement;
  return {
    structures: placement
      ? members.map((structure) => ({
          structure: `minecraft:${structure}`,
          weight: set.structures[structure],
        }))
      : [],
    placement: { type: 'minecraft:random_spread', spacing, separation, salt, ...set.extra },
  };
}

/** Keeps structures disabled that the noise settings of a custom dimension did not contain. */
function selectSetsInDimensions(
  context: PatchContext,
  settings: string,
  placements: Map<string, Placement>,
): void {
  if (![...placements.values()].includes(null)) return;
  for (const file of context.resources('dimension')) {
    const dimension = context.readJson(file.path);
    const generator = isObject(dimension) ? dimension.generator : undefined;
    if (!isObject(generator) || !isSameId(generator.settings, settings)) continue;
    generator.structure_overrides = enabledSets(placements);
    context.writeJson(file.path, dimension!);
  }
}

function isDefault(name: string, placement: Placement): boolean {
  const defaults = STRUCTURE_SETS[name]?.placement ?? DEFAULT_STRONGHOLDS;
  return String(placement) === String(defaults);
}

function describe(name: string, placement: Placement): string {
  if (!placement) return 'disabled';
  const keys =
    name === 'strongholds' ? ['distance', 'spread', 'count'] : ['spacing', 'separation', 'salt'];
  return keys.map((key, index) => `${key} ${placement[index]}`).join(', ');
}
