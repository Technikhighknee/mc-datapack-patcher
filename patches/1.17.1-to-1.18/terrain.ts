import {
  asNumber,
  cloneData,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  isTrue,
  type PatchContext,
  type Reporter,
  withNamespace,
  withoutDefaultNamespace,
} from '#patch-api';
import { MERGED_BIOMES, RENAMED_BIOMES } from './biome-ids.ts';
import { createSurfaceRule } from './surface.ts';
import { OVERWORLD_SHAPER, VANILLA_SHAPES, VANILLA_STRUCTURES } from './vanilla-terrain.ts';

/*
 * The height of terrain depended on the `depth` and `scale` of biomes. Now, the noise settings
 * define it, and the climate can change it. The formula stayed the same apart from its units, and
 * `legacy_random_source` keeps the random numbers. So terrain whose biomes have the same height
 * stays the same, block by block. Verified on the official servers.
 */

const SETTINGS = 'worldgen/noise_settings';

/** The game now uses 1 for what was 128 before. */
const DENSITY_UNIT = 128;
/** The game adds this to the `offset` of the `terrain_shaper`, which it did not do before. */
const ADDED_OFFSET = -0.50375;
/** Height has no influence with the factor 0, but then the offset has none either. */
const SMALLEST_FACTOR = 1e-5;
/** What `random_density_offset` added on average. Measured on the official servers. */
const MEAN_RANDOM_OFFSET = -0.0067;
/** The `density_offset` of the vanilla overworld. */
const OVERWORLD_OFFSET = -0.46875;

/** How biomes changed the density of the terrain: `(density + depth) * factor`. */
interface Shape {
  depth: number;
  factor: number;
}

/** Converts noise settings, and gives dimensions their own if their biomes need it. */
export function convertTerrain(context: PatchContext): void {
  const biomes = readBiomes(context);
  const used = findUsedBiomes(context, biomes);
  const handled = new Set<string>();
  for (const file of context.resources(SETTINGS)) {
    const settings = context.readJson(file.path);
    if (!isObject(settings) || !isObject(settings.noise)) continue;
    const users = used.get(file.id) ?? biomesOfVanillaSettings(file.id);
    for (const id of users.ids) handled.add(id);
    convertSettings(settings, users, biomes, context.reportAt(file.path));
    context.writeJson(file.path, settings);
  }
  forgetTerrainOfBiomes(context, biomes, handled);
}

/* --- Biomes ------------------------------------------------------------------------------- */

export interface Biome {
  depth: number;
  scale: number;
  /** The configured surface builder with its type, or the name of a vanilla one. */
  surface: DataValue | undefined;
  path?: string;
}

interface Users {
  ids: ReadonlySet<string>;
  /** Whether the biomes are distributed as in the overworld. */
  isOverworld: boolean;
}

function readBiomes(context: PatchContext): Map<string, Biome> {
  const biomes = new Map<string, Biome>();
  for (const [depth, scale, names] of VANILLA_SHAPES) {
    for (const name of names) biomes.set(`minecraft:${name}`, { depth, scale, surface: undefined });
  }
  const builders = new Map(
    context
      .resources('worldgen/configured_surface_builder')
      .map(({ id, path }) => [id, context.readJson(path)]),
  );
  for (const { id, path } of context.resources('worldgen/biome')) {
    const biome = context.readJson(path);
    if (!isObject(biome)) continue;
    const { depth, scale, surface_builder: surface } = biome;
    const configured =
      typeof surface === 'string' ? (builders.get(withNamespace(surface)) ?? surface) : surface;
    biomes.set(id, {
      depth: asNumber(depth) ?? 0,
      scale: asNumber(scale) ?? 0,
      surface: configured,
      path,
    });
  }
  return biomes;
}

/** Everything about the terrain is part of the noise settings now. */
function forgetTerrainOfBiomes(
  context: PatchContext,
  biomes: ReadonlyMap<string, Biome>,
  handled: ReadonlySet<string>,
): void {
  let isComplete = true;
  const usedBuilders = new Set<string>();
  for (const [id, { path }] of biomes) {
    if (!path) continue;
    if (!handled.has(id) || id.startsWith('minecraft:')) {
      isComplete = false;
      continue;
    }
    const biome = context.readJson(path) as DataObject;
    if (typeof biome.surface_builder === 'string') {
      usedBuilders.add(withNamespace(biome.surface_builder));
    }
    for (const key of ['depth', 'scale', 'surface_builder']) delete biome[key];
    context.writeJson(path, biome);
  }
  if (!isComplete) return;
  for (const { id, path } of context.resources('worldgen/configured_surface_builder')) {
    context.delete(path);
    if (usedBuilders.has(id)) continue;
    context
      .reportAt(path)
      .warning(
        'Surface builders were removed, and no biome of this datapack used this one, so it was removed. If a biome of another datapack used it, add its blocks to the `surface_rule` of the noise settings.',
      );
  }
}

/* --- Dimensions ---------------------------------------------------------------------------- */

/** Finds the biomes that generate with noise settings, by the identifier of the settings. */
function findUsedBiomes(
  context: PatchContext,
  biomes: ReadonlyMap<string, Biome>,
): Map<string, Users> {
  const used = new Map<string, Users>();
  const own = new Set(context.resources(SETTINGS).map(({ id }) => id));
  for (const { id, path } of context.resources('dimension')) {
    const dimension = context.readJson(path);
    const generator = isObject(dimension) ? dimension.generator : undefined;
    if (!isObject(generator) || !isObject(generator.biome_source)) continue;
    if (typeof generator.settings !== 'string') continue;
    const users = biomesOfSource(generator.biome_source, biomes);
    let settings = withNamespace(generator.settings);
    const vanilla = VANILLA_SETTINGS[withoutDefaultNamespace(settings)];
    const needsOwn = [...users.ids].some((biome) => !biome.startsWith('minecraft:'));
    if (vanilla && !own.has(settings) && needsOwn) {
      // The vanilla settings know nothing about the biomes of datapacks.
      context.writeJson(path.replace('/dimension/', `/${SETTINGS}/`), cloneData(vanilla));
      generator.settings = id;
      context.writeJson(path, dimension ?? null);
      context
        .reportAt(path)
        .info(
          `The terrain and the surface of biomes are now part of the noise settings. This dimension used \`${settings}\`, so it got noise settings of its own with its biomes.`,
        );
      settings = id;
    }
    const others = used.get(settings);
    used.set(settings, {
      ids: new Set([...(others?.ids ?? []), ...users.ids]),
      isOverworld: users.isOverworld || others?.isOverworld === true,
    });
  }
  return used;
}

function biomesOfSource(source: DataObject, biomes: ReadonlyMap<string, Biome>): Users {
  const { type } = source;
  if (isSameId(type, 'vanilla_layered')) return biomesOfVanillaSettings('minecraft:overworld');
  if (isSameId(type, 'the_end')) return biomesOfVanillaSettings('minecraft:end');
  if (isSameId(source.preset, 'nether')) return biomesOfVanillaSettings('minecraft:nether');
  const listed = isSameId(type, 'fixed') ? [source.biome] : source.biomes;
  const ids = (Array.isArray(listed) ? listed : []).flatMap((entry) => {
    const biome = isObject(entry) ? entry.biome : entry;
    return typeof biome === 'string' ? [withNamespace(biome)] : [];
  });
  return { ids: new Set(ids.filter((id) => biomes.has(id))), isOverworld: false };
}

const NETHER_BIOMES = [
  'nether_wastes',
  'soul_sand_valley',
  'crimson_forest',
  'warped_forest',
  'basalt_deltas',
];
const END_BIOMES = ['the_end', 'end_highlands', 'end_midlands', 'small_end_islands', 'end_barrens'];

function biomesOfVanillaSettings(id: string): Users {
  const users = (names: string[]) => ({
    ids: new Set(names.map(withNamespace)),
    isOverworld: false,
  });
  if (id === 'minecraft:nether') return users(NETHER_BIOMES);
  if (id === 'minecraft:end') return users(END_BIOMES);
  const others = new Set([...NETHER_BIOMES, ...END_BIOMES, 'the_void']);
  const names = VANILLA_SHAPES.flatMap(([, , biomes]) => biomes);
  return { ...users(names.filter((name) => !others.has(name))), isOverworld: true };
}

/* --- Noise settings ------------------------------------------------------------------------ */

function convertSettings(
  settings: DataObject,
  users: Users,
  biomes: ReadonlyMap<string, Biome>,
  report: Reporter,
): void {
  const noise = settings.noise as DataObject;
  const bedrockRoof = asNumber(settings.bedrock_roof_position);
  settings.surface_rule = createSurfaceRule(settings, renamedBiomes(users.ids, biomes), report);
  for (const key of [
    'bedrock_floor_position',
    'bedrock_roof_position',
    'deepslate_enabled',
    'min_surface_level',
  ]) {
    delete settings[key];
  }
  for (const flag of [
    'aquifers_enabled',
    'noise_caves_enabled',
    'noodle_caves_enabled',
    'ore_veins_enabled',
  ]) {
    settings[flag] = isTrue(settings[flag]);
  }
  settings.legacy_random_source = true;
  const shapes = [...users.ids].map((id) => shapeOf(biomes.get(id)!, isTrue(noise.amplified)));
  noise.terrain_shaper = createShaper(noise, shapes, users.isOverworld, report);
  for (const name of ['top_slide', 'bottom_slide']) {
    const slide = noise[name];
    if (isObject(slide)) slide.target = (asNumber(slide.target) ?? 0) / DENSITY_UNIT;
  }
  if (bedrockRoof !== undefined && bedrockRoof >= 0 && !isSolidAtTop(noise)) {
    report.warning(
      'Bedrock can only replace blocks of the terrain now. The terrain of these noise settings does not reach the highest block, so the roof of bedrock is missing. Increase the `target` of `top_slide` if you need a roof.',
    );
  }
  if (isTrue(noise.random_density_offset)) {
    report.info(
      'The property `random_density_offset` was removed, which made the terrain slightly irregular. Heights can differ by a few blocks.',
    );
  }
  for (const key of [
    'amplified',
    'density_factor',
    'density_offset',
    'random_density_offset',
    'simplex_surface_noise',
  ]) {
    delete noise[key];
  }
}

function isSolidAtTop({ top_slide: slide }: DataObject): boolean {
  return isObject(slide) && (asNumber(slide.target) ?? 0) > 0 && (asNumber(slide.size) ?? 0) > 0;
}

/** Renamed biomes behave like the ones that replaced them. */
function renamedBiomes(
  ids: ReadonlySet<string>,
  biomes: ReadonlyMap<string, Biome>,
): Map<string, Biome> {
  const renamed = new Map<string, Biome>();
  for (const id of ids) {
    const name = withoutDefaultNamespace(id);
    const current = RENAMED_BIOMES[name] ?? MERGED_BIOMES[name] ?? name;
    if (current === name || !renamed.has(withNamespace(current))) {
      renamed.set(withNamespace(current), biomes.get(id)!);
    }
  }
  return renamed;
}

function shapeOf({ depth, scale }: Biome, isAmplified: boolean): Shape {
  const isHigher = isAmplified && depth > 0;
  const [height, variation] = isHigher ? [1 + depth * 2, 1 + scale * 4] : [depth, scale];
  return {
    depth: (height * 0.5 - 0.125) * 0.265625,
    factor: 96 / (variation * 0.9 + 0.1) / DENSITY_UNIT,
  };
}

function createShaper(
  noise: DataObject,
  shapes: readonly Shape[],
  isOverworld: boolean,
  report: Reporter,
): DataObject {
  const ofNoise = asNumber(noise.density_factor) ?? 0;
  const irregularity = isTrue(noise.random_density_offset) ? MEAN_RANDOM_OFFSET * ofNoise : 0;
  const offset = (asNumber(noise.density_offset) ?? 0) + irregularity;
  if (isTrue(noise.island_noise_override)) {
    // The density of islands is between -100 and 80, so small values make no difference.
    if (Math.abs(ofNoise) + Math.abs(offset) >= 1) {
      report.warning(
        'Terrain with `island_noise_override` no longer depends on `density_factor` and `density_offset`, so the islands have another height. Use `top_slide` and `bottom_slide` to move them.',
      );
    }
    return { offset: 0, factor: 1, jaggedness: 0 };
  }
  // Heights were counted in cells. They count in blocks now.
  const cells = 2 / (asNumber(noise.size_vertical) ?? 2);
  const gradient = ofNoise * cells || SMALLEST_FACTOR;
  const constant = offset + ofNoise * (1 - cells);
  const distinct = new Set(shapes.map(({ depth, factor }) => `${depth} ${factor}`));

  if (distinct.size > 1 && isOverworld) {
    report.warning(
      'The terrain no longer depends on the biome, but on the climate. These noise settings now use the shape of the vanilla overworld with your changes to its density.',
    );
    const difference = constant - irregularity - OVERWORLD_OFFSET;
    return {
      offset: mapSpline(OVERWORLD_SHAPER.offset!, 1 / gradient, (value) => {
        return (value + ADDED_OFFSET + difference) / gradient - ADDED_OFFSET;
      }),
      factor: mapSpline(OVERWORLD_SHAPER.factor!, gradient, (value) => value * gradient),
      jaggedness: mapSpline(
        OVERWORLD_SHAPER.jaggedness!,
        1 / gradient,
        (value) => value / gradient,
      ),
    };
  }
  if (distinct.size > 1) {
    report.warning(
      'The terrain no longer depends on the biome, and the biomes of this dimension had different heights. It now has their average height everywhere. Give the `terrain_shaper` values that depend on `continents` or `erosion` for more variety.',
    );
  }
  const average = (values: number[]) =>
    values.reduce((sum, value) => sum + value, 0) / values.length;
  const known =
    shapes.length > 0 ? shapes : [shapeOf({ depth: 0.125, scale: 0.05 } as Biome, false)];
  const isUniform = distinct.size <= 1;
  const depth = isUniform ? known[0]!.depth : average(known.map((shape) => shape.depth));
  const factor = isUniform ? known[0]!.factor : average(known.map((shape) => shape.factor));
  return {
    offset: (constant + depth) / gradient - ADDED_OFFSET,
    factor: gradient * factor,
    jaggedness: 0,
  };
}

/** Changes all values of a spline in the same way. Slopes only change with the factor. */
function mapSpline(
  spline: DataValue,
  factor: number,
  convert: (value: number) => number,
): DataValue {
  const value = asNumber(spline);
  if (value !== undefined) return convert(value);
  if (!isObject(spline) || !Array.isArray(spline.points)) return spline;
  return {
    ...spline,
    points: spline.points.map((point) =>
      isObject(point)
        ? {
            ...point,
            value: mapSpline(point.value!, factor, convert),
            derivative: (asNumber(point.derivative) ?? 0) * factor,
          }
        : point,
    ),
  };
}

/** The noise settings of the game before the update, for dimensions that used them. */
const VANILLA_SETTINGS: Record<string, DataObject> = {
  overworld: vanillaSettings({
    noise: overworldNoise(),
    block: 'stone',
    fluid: 'water',
    seaLevel: 63,
    floor: 0,
  }),
  amplified: vanillaSettings({
    noise: { ...overworldNoise(), amplified: true },
    block: 'stone',
    fluid: 'water',
    seaLevel: 63,
    floor: 0,
  }),
  nether: vanillaSettings({
    noise: netherNoise(0),
    block: 'netherrack',
    fluid: 'lava',
    seaLevel: 32,
    floor: 0,
    roof: 0,
  }),
  caves: vanillaSettings({
    noise: netherNoise(0),
    block: 'stone',
    fluid: 'water',
    seaLevel: 32,
    floor: 0,
    roof: 0,
  }),
  end: vanillaSettings({
    noise: { ...islandNoise(128), island_noise_override: true },
    block: 'end_stone',
    fluid: 'air',
    seaLevel: 0,
  }),
  floating_islands: vanillaSettings({
    noise: islandNoise(128),
    block: 'stone',
    fluid: 'water',
    seaLevel: 0,
  }),
};

interface VanillaSettings {
  noise: DataObject;
  block: string;
  fluid: string;
  seaLevel: number;
  /** The distance of the bedrock from the lowest and the highest block. */
  floor?: number;
  roof?: number;
}

function vanillaSettings({
  noise,
  block,
  fluid,
  seaLevel,
  floor = -10,
  roof = -10,
}: VanillaSettings): DataObject {
  const properties = fluid === 'air' ? {} : { Properties: { level: '0' } };
  return {
    structures: VANILLA_STRUCTURES,
    noise,
    default_block: { Name: `minecraft:${block}` },
    default_fluid: { Name: `minecraft:${fluid}`, ...properties },
    sea_level: seaLevel,
    bedrock_floor_position: floor,
    bedrock_roof_position: roof,
    min_surface_level: 0,
    disable_mob_generation: false,
  };
}

function overworldNoise(): DataObject {
  return {
    min_y: 0,
    height: 256,
    size_horizontal: 1,
    size_vertical: 2,
    density_factor: 1,
    density_offset: OVERWORLD_OFFSET,
    random_density_offset: true,
    sampling: { xz_scale: 1, y_scale: 1, xz_factor: 80, y_factor: 160 },
    top_slide: { target: -10, size: 3, offset: 0 },
    bottom_slide: { target: 15, size: 3, offset: 0 },
  };
}

function netherNoise(minY: number): DataObject {
  return {
    min_y: minY,
    height: 128,
    size_horizontal: 1,
    size_vertical: 2,
    density_factor: 0,
    density_offset: 0.019921875,
    sampling: { xz_scale: 1, y_scale: 3, xz_factor: 80, y_factor: 60 },
    top_slide: { target: 120, size: 3, offset: 0 },
    bottom_slide: { target: 320, size: 4, offset: -1 },
  };
}

function islandNoise(height: number): DataObject {
  return {
    min_y: 0,
    height,
    size_horizontal: 2,
    size_vertical: 1,
    density_factor: 0,
    density_offset: 0,
    sampling: { xz_scale: 2, y_scale: 1, xz_factor: 80, y_factor: 160 },
    top_slide: { target: -3000, size: 64, offset: -46 },
    bottom_slide: { target: -30, size: 7, offset: 1 },
  };
}
