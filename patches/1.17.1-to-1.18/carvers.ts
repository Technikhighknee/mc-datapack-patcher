import { customOperation, isObject, isSameId } from '#patch-api';

const UNDERWATER_CARVERS = ['underwater_canyon', 'underwater_cave'];

/** Caves below the sea level are filled by aquifers instead. Biomes lose these carvers as well. */
export const removeUnderwaterCarvers = customOperation('Remove underwater carvers', (context) => {
  const removed = new Set(UNDERWATER_CARVERS.map((name) => `minecraft:${name}`));
  for (const file of context.resources('worldgen/configured_carver')) {
    const carver = context.readJson(file.path);
    if (!isObject(carver)) continue;
    if (!UNDERWATER_CARVERS.some((name) => isSameId(carver.type, name))) continue;
    context
      .reportAt(file.path)
      .warning(
        'Underwater carvers were removed, because aquifers fill ordinary caves with water. This file was removed, so caves below the sea level follow the noise settings now.',
      );
    removed.add(file.id);
    context.delete(file.path);
  }
  for (const file of context.resources('worldgen/biome')) {
    const biome = context.readJson(file.path);
    if (!isObject(biome) || !isObject(biome.carvers)) continue;
    const { air } = biome.carvers;
    delete biome.carvers.liquid;
    if (Array.isArray(air)) {
      biome.carvers.air = air
        .filter((carver) => ![...removed].some((id) => isSameId(carver, id)))
        .map((carver) => (isSameId(carver, 'ocean_cave') ? 'minecraft:cave' : carver));
    }
    context.writeJson(file.path, biome);
  }
});
