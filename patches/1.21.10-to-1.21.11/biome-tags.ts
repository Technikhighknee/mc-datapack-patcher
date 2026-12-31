import { isObject, type PatchContext, withNamespace, withoutDefaultNamespace } from '#patch-api';

const DIRECTORY = 'tags/worldgen/biome';

/** Vanilla biome tags of 1.21.10 that this patch evaluates. */
const VANILLA_TAGS: Record<string, string[]> = {
  has_closer_water_fog: ['swamp', 'mangrove_swamp'],
  increased_fire_burnout: [
    'bamboo_jungle',
    'mushroom_fields',
    'mangrove_swamp',
    'snowy_slopes',
    'frozen_peaks',
    'jagged_peaks',
    'swamp',
    'jungle',
  ],
  plays_underwater_music: ['#is_ocean', '#is_river'],
  snow_golem_melts: [
    'badlands',
    'basalt_deltas',
    'crimson_forest',
    'desert',
    'eroded_badlands',
    'nether_wastes',
    'savanna',
    'savanna_plateau',
    'soul_sand_valley',
    'warped_forest',
    'windswept_savanna',
    'wooded_badlands',
  ],
  without_patrol_spawns: ['mushroom_fields'],
  is_deep_ocean: ['deep_frozen_ocean', 'deep_cold_ocean', 'deep_ocean', 'deep_lukewarm_ocean'],
  is_end: ['the_end', 'end_highlands', 'end_midlands', 'small_end_islands', 'end_barrens'],
  is_nether: [
    'nether_wastes',
    'soul_sand_valley',
    'crimson_forest',
    'warped_forest',
    'basalt_deltas',
  ],
  is_ocean: [
    '#is_deep_ocean',
    'frozen_ocean',
    'ocean',
    'cold_ocean',
    'lukewarm_ocean',
    'warm_ocean',
  ],
  is_river: ['river', 'frozen_river'],
};

/** Tags that were replaced with environment attributes. */
export const REMOVED_TAGS = [
  'has_closer_water_fog',
  'increased_fire_burnout',
  'plays_underwater_music',
  'snow_golem_melts',
  'without_patrol_spawns',
];

/** The biomes of a tag, combined from the game and the datapack. */
export function biomesInTag(context: PatchContext, tag: string): Set<string> {
  const biomes = new Set<string>();
  collect(withNamespace(tag), new Set());
  return biomes;

  function collect(id: string, visited: Set<string>): void {
    if (visited.has(id)) return;
    visited.add(id);
    const definitions = readDefinitions(context, id);
    const isReplaced = definitions.some((definition) => definition.replaces);
    const known = VANILLA_TAGS[withoutDefaultNamespace(id)];
    if (!known && definitions.length === 0) biomes.add(`#${id}`); // Its biomes are unknown.
    const vanilla = isReplaced ? [] : (known ?? []);
    for (const entry of [...vanilla, ...definitions.flatMap((definition) => definition.entries)]) {
      if (entry.startsWith('#')) collect(withNamespace(entry.slice(1)), visited);
      else biomes.add(withNamespace(entry));
    }
  }
}

function readDefinitions(context: PatchContext, id: string) {
  return context
    .resources(DIRECTORY)
    .filter((file) => file.id === id)
    .map((file) => {
      const tag = context.readJson(file.path);
      const values = isObject(tag) && Array.isArray(tag.values) ? tag.values : [];
      return {
        replaces: isObject(tag) && tag.replace === true,
        entries: values
          .map((value) => (isObject(value) ? value.id : value))
          .filter((value) => typeof value === 'string'),
      };
    });
}

/** Only biomes of the datapack can receive attributes. All others need the attention of the user. */
export function reportUnreachableBiomes(context: PatchContext): void {
  const ownBiomes = new Set(context.resources('worldgen/biome').map((file) => file.id));
  for (const file of context.resources(DIRECTORY)) {
    const tag = REMOVED_TAGS.find((name) => file.id === `minecraft:${name}`);
    if (!tag) continue;
    const vanilla = new Set(
      VANILLA_TAGS[tag]!.flatMap((entry) =>
        entry.startsWith('#') ? [...biomesInTag(context, entry.slice(1))] : [withNamespace(entry)],
      ),
    );
    const biomes = biomesInTag(context, tag);
    const changed = [
      ...[...biomes].filter((biome) => !vanilla.has(biome)),
      ...[...vanilla].filter((biome) => !biomes.has(biome)),
    ].filter((biome) => !ownBiomes.has(biome));
    if (changed.length === 0) continue;
    context
      .reportAt(file.path)
      .unsupported(
        `The biome tag \`${tag}\` was replaced with an environment attribute of the biome. This datapack does not contain these biomes, so they could not be updated: ${changed.join(', ')}.`,
      );
  }
}
