import { compareVersions } from '../../src/minecraft/versions.ts';

/**
 * Directories that datapacks could use before Minecraft 1.21.2, which is the first version whose
 * data generator lists them (`datapack.json`). This is history and never needs an update. A test
 * compares it with the vanilla datapacks of these versions.
 */
const LEGACY_DIRECTORIES: Record<string, [since: string, until?: string]> = {
  advancements: ['1.13', '1.21'],
  functions: ['1.13', '1.21'],
  loot_tables: ['1.13', '1.21'],
  recipes: ['1.13', '1.21'],
  structures: ['1.13', '1.21'],
  'tags/blocks': ['1.13', '1.21'],
  'tags/fluids': ['1.13', '1.21'],
  'tags/functions': ['1.13', '1.21'],
  'tags/items': ['1.13', '1.21'],
  'tags/entity_types': ['1.14', '1.21'],
  predicates: ['1.15', '1.21'],
  dimension: ['1.16'],
  dimension_type: ['1.16'],
  'worldgen/biome': ['1.16.2'],
  'worldgen/configured_carver': ['1.16.2'],
  'worldgen/configured_feature': ['1.16.2'],
  'worldgen/configured_structure_feature': ['1.16.2', '1.19'],
  'worldgen/configured_surface_builder': ['1.16.2', '1.18'],
  'worldgen/noise_settings': ['1.16.2'],
  'worldgen/processor_list': ['1.16.2'],
  'worldgen/template_pool': ['1.16.2'],
  item_modifiers: ['1.17', '1.21'],
  'tags/game_events': ['1.17', '1.21'],
  'worldgen/noise': ['1.18'],
  'worldgen/placed_feature': ['1.18'],
  'worldgen/density_function': ['1.18.2'],
  'worldgen/structure_set': ['1.18.2'],
  chat_type: ['1.19'],
  'worldgen/flat_level_generator_preset': ['1.19'],
  'worldgen/structure': ['1.19'],
  'worldgen/world_preset': ['1.19'],
  damage_type: ['1.19.4'],
  trim_material: ['1.19.4'],
  trim_pattern: ['1.19.4'],
  'worldgen/multi_noise_biome_source_parameter_list': ['1.19.4'],
  banner_pattern: ['1.20.5'],
  wolf_variant: ['1.20.5'],
  advancement: ['1.21'],
  enchantment: ['1.21'],
  enchantment_provider: ['1.21'],
  function: ['1.21'],
  item_modifier: ['1.21'],
  jukebox_song: ['1.21'],
  loot_table: ['1.21'],
  painting_variant: ['1.21'],
  predicate: ['1.21'],
  recipe: ['1.21'],
  structure: ['1.21'],
  'tags/block': ['1.21'],
  'tags/entity_type': ['1.21'],
  'tags/fluid': ['1.21'],
  'tags/function': ['1.21'],
  'tags/game_event': ['1.21'],
  'tags/item': ['1.21'],
};

/** Tags for all other registries exist since Minecraft 1.18.2. */
const FIRST_VERSION_WITH_ALL_TAGS = '1.18.2';

const RENAMED_TAGS = ['block', 'entity_type', 'fluid', 'function', 'game_event', 'item'];

export function legacyDirectories(version: string, registries: readonly string[]): string[] {
  const directories = Object.entries(LEGACY_DIRECTORIES)
    .filter(
      ([, [since, until]]) =>
        compareVersions(version, since) >= 0 && (!until || compareVersions(version, until) < 0),
    )
    .map(([directory]) => directory);
  if (compareVersions(version, FIRST_VERSION_WITH_ALL_TAGS) < 0) return directories;
  const others = [...registries, ...directories]
    .filter((name) => !name.startsWith('tags/') && !RENAMED_TAGS.includes(name.replace(/s$/, '')))
    .map((name) => `tags/${name}`);
  return [...new Set([...directories, ...others])];
}
