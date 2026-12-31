import {
  asNumber,
  type DataObject,
  type DataValue,
  isObject,
  type PatchContext,
  renameKey,
} from '#patch-api';

const OLD_RABBIT_TAG = /#(minecraft:)?only_allows_snow_and_gold_rabbits(?![\w./-])/g;

/** Behavior that depended on the climate of a biome and now depends on a biome tag. */
const CLIMATE_TAGS: { tag: string; includes: (biome: DataObject) => boolean }[] = [
  { tag: 'spawns_white_rabbits', includes: (biome) => biome.precipitation === 'snow' },
  { tag: 'spawns_snow_foxes', includes: (biome) => biome.precipitation === 'snow' },
  { tag: 'snow_golem_melts', includes: (biome) => (asNumber(biome.temperature) ?? 0) > 1 },
  { tag: 'increased_fire_burnout', includes: (biome) => (asNumber(biome.downfall) ?? 0) > 0.85 },
];

export function addBiomesToClimateTags(context: PatchContext): void {
  const biomes = context.resources('worldgen/biome').flatMap(({ id, path }) => {
    const biome = path.endsWith('.json') ? context.readJson(path) : undefined;
    return isObject(biome) ? [{ id, biome }] : [];
  });
  for (const { tag, includes } of CLIMATE_TAGS) {
    const ids = biomes.filter(({ biome }) => includes(biome)).map(({ id }) => id);
    if (ids.length === 0) continue;
    const path = `data/minecraft/tags/worldgen/biome/${tag}.json`;
    const existing = context.exists(path) ? context.readJson(path) : { values: [] };
    if (!isObject(existing) || !Array.isArray(existing.values)) continue;
    existing.values.push(...ids.filter((id) => !(existing.values as DataValue[]).includes(id)));
    context.writeJson(path, existing);
  }
}

export function convertPrecipitation(biome: DataValue): void {
  if (!isObject(biome) || typeof biome.precipitation !== 'string') return;
  // Biomes that already support both versions keep their own value.
  if (biome.has_precipitation !== undefined) return;
  const hasPrecipitation = biome.precipitation !== 'none';
  renameKey(biome, 'precipitation', 'has_precipitation');
  biome.has_precipitation = hasPrecipitation;
}

export function renameRabbitTag(text: string): string {
  return text.replace(OLD_RABBIT_TAG, '#$1spawns_gold_rabbits');
}

export function renameRabbitTagInJson(value: DataValue): DataValue {
  if (typeof value === 'string') return renameRabbitTag(value);
  if (Array.isArray(value)) return value.map(renameRabbitTagInJson);
  if (isObject(value)) {
    for (const [key, child] of Object.entries(value)) {
      if (child !== undefined) value[key] = renameRabbitTagInJson(child);
    }
  }
  return value;
}
