import { asNumber, type DataObject, type DataValue, isObject, replaceProperties } from '#patch-api';

const MOB_SPAWNS = 'minecraft:gameplay/natural_mob_spawns';
const CREATURE_PROBABILITY = 'minecraft:gameplay/creature_world_gen_spawn_probability';

/** Moves the mob spawns of a biome into its environment attributes. */
export function convertBiome(biome: DataValue): void {
  if (!isObject(biome)) return;
  const { spawners, spawn_costs, creature_spawn_probability, ...others } = biome;
  if (spawners === undefined && spawn_costs === undefined) return;
  const attributes: DataObject = isObject(others.attributes) ? others.attributes : {};
  attributes[MOB_SPAWNS] = {
    argument: { spawns_by_category: spawners ?? {}, spawn_costs: spawn_costs ?? {} },
    modifier: 'overlay',
  };
  if (creature_spawn_probability !== undefined) {
    attributes[CREATURE_PROBABILITY] = creature_spawn_probability;
  }
  replaceProperties(biome, Object.entries({ ...others, attributes }));
}

/** Spawn entries occur in biomes and in the spawn overrides of structures. */
export function convertSpawnCount(spawn: DataObject): void {
  const { minCount, maxCount, ...others } = spawn;
  if (minCount === undefined || maxCount === undefined) return;
  const count =
    asNumber(minCount) === asNumber(maxCount)
      ? minCount
      : { type: 'minecraft:uniform', min_inclusive: minCount, max_inclusive: maxCount };
  replaceProperties(spawn, Object.entries({ ...others, count }));
}
