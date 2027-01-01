import { customOperation, isObject, type PatchContext } from '#patch-api';

const WATER = [
  'plays_underwater_music',
  'required_ocean_monument_surrounding',
  'water_on_map_outlines',
];

/** The biome tags that took over the behavior of each category. */
const CATEGORY_TAGS: Record<string, string[]> = {
  desert: ['only_allows_snow_and_gold_rabbits'],
  mushroom: ['without_patrol_spawns', 'without_zombie_sieges'],
  ocean: WATER,
  river: [...WATER, 'reduce_water_ambient_spawns'],
  swamp: ['water_on_map_outlines'],
};

/** Biomes of the game that are already in the right tags. */
const VANILLA_BIOMES: Record<string, RegExp> = {
  desert: /^minecraft:desert$/,
  mushroom: /^minecraft:mushroom_fields$/,
  ocean: /^minecraft:(?:[a-z_]+_)?ocean$/,
  river: /^minecraft:(?:frozen_)?river$/,
  swamp: /^minecraft:swamp$/,
};

export const replaceBiomeCategories = customOperation(
  'Replace the `category` of biomes with tags',
  (context) => {
    for (const file of context.resources('worldgen/biome')) {
      const biome = context.readJson(file.path);
      if (!isObject(biome) || biome.category === undefined) continue;
      const category = String(biome.category);
      const tags = CATEGORY_TAGS[category] ?? [];
      delete biome.category;
      context.writeJson(file.path, biome);
      if (VANILLA_BIOMES[category]?.test(file.id)) continue;
      for (const tag of tags) addToTag(context, tag, file.id);
    }
  },
);

function addToTag(context: PatchContext, name: string, biome: string): void {
  const path = `data/minecraft/tags/worldgen/biome/${name}.json`;
  const existing = context.exists(path) ? context.readJson(path) : undefined;
  const tag = isObject(existing) ? existing : { values: [] };
  const values = Array.isArray(tag.values) ? tag.values : [];
  if (!values.includes(biome)) values.push(biome);
  context.writeJson(path, { ...tag, values });
}
