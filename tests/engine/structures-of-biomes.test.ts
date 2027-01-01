import { expect, test } from 'vitest';
import { migrateFiles } from '../support/migrate-files.ts';

const DIRECTORY = 'data/a/worldgen';

/** Two patches work together here, because 1.18 and 1.18.1 cannot express it. */
test('structures still generate in the biomes that contained them', () => {
  const { json } = migrateFiles('1.17.1', '1.18.2', {
    [`${DIRECTORY}/configured_structure_feature/harbor.json`]: {
      type: 'minecraft:village',
      config: { start_pool: 'minecraft:village/plains/town_centers', size: 2 },
    },
    [`${DIRECTORY}/biome/bay.json`]: {
      category: 'none',
      precipitation: 'none',
      temperature: 1,
      downfall: 1,
      depth: 0.125,
      scale: 0.05,
      surface_builder: 'minecraft:grass',
      effects: { sky_color: 0, fog_color: 0, water_color: 0, water_fog_color: 0 },
      spawners: {},
      spawn_costs: {},
      carvers: {},
      features: [],
      starts: ['a:harbor', 'minecraft:mineshaft'],
    },
  });
  const structure = json(`${DIRECTORY}/configured_structure_feature/harbor.json`);
  expect(structure.biomes).toBe('#a:has_structure/harbor');
  const tags = 'tags/worldgen/biome/has_structure';
  expect(json(`data/a/${tags}/harbor.json`).values).toEqual(['a:bay']);
  expect(json(`data/minecraft/${tags}/mineshaft.json`).values).toEqual(['a:bay']);
  const set = json('data/minecraft/worldgen/structure_set/villages.json');
  expect(set.structures).toContainEqual({ structure: 'a:harbor', weight: 1 });
  expect(set.structures).toContainEqual({ structure: 'minecraft:village_plains', weight: 1 });
});
