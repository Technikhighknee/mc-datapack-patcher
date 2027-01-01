import {
  asNumber,
  type Change,
  type DataObject,
  isObject,
  replaceProperties,
  type,
} from '#patch-api';

const MOB_SPAWNS = 'minecraft:gameplay/natural_mob_spawns';
const CREATURE_PROBABILITY = 'minecraft:gameplay/creature_world_gen_spawn_probability';

export const environmentChanges: Change[] = [
  {
    title: 'Mob spawns have a single `count` instead of `minCount` and `maxCount`',
    at: type('SpawnerData'),
    update: convertSpawnCount,
    mentions: ['minCount', 'maxCount'],
  },
  {
    title: 'The mob spawns of biomes are environment attributes',
    at: type('Biome'),
    update: convertBiome,
    mentions: ['spawners', 'spawn_costs', 'creature_spawn_probability'],
  },
  {
    title: 'The bed rule `explodes` is called `destroy_on_use`',
    at: type('BedRule'),
    rename: { explodes: 'destroy_on_use' },
  },
  {
    title: 'Colors that change environment attributes need their opacity',
    at: type('LenientStringARGB'),
    replace: (color) => (Array.isArray(color) && color.length === 3 ? [...color, 1] : color),
    mentions: ['attributes', 'tracks'],
  },
];

function convertBiome(biome: DataObject): void {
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

function convertSpawnCount(spawn: DataObject): void {
  const { minCount, maxCount, ...others } = spawn;
  if (minCount === undefined || maxCount === undefined) return;
  const count =
    asNumber(minCount) === asNumber(maxCount)
      ? minCount
      : { type: 'minecraft:uniform', min_inclusive: minCount, max_inclusive: maxCount };
  replaceProperties(spawn, Object.entries({ ...others, count }));
}
