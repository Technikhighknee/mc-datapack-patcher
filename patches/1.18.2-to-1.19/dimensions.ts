import { type Change, isObject, moveInlineContent, type } from '#patch-api';

export const dimensionChanges: Change[] = [
  {
    title: 'Dimension types define the light levels at which monsters spawn',
    at: type('DimensionType'),
    update: (dimensionType) => {
      // They were the same in all dimensions.
      dimensionType.monster_spawn_block_light_limit = 0;
      dimensionType.monster_spawn_light_level = {
        type: 'minecraft:uniform',
        value: { min_inclusive: 0, max_inclusive: 7 },
      };
    },
  },
  {
    title: 'Dimensions no longer have a `seed` of their own',
    at: [type('chunk_generator/noise'), type('biome_source/the_end')],
    update: (generator, { report }) => {
      if (generator.seed === undefined) return;
      delete generator.seed;
      report.warning(
        'Dimensions can no longer have their own `seed` and use the seed of the world. New chunks do not match existing ones if the seeds were different.',
      );
    },
    mentions: ['seed'],
  },
];

/** Dimensions can no longer contain their type. */
export const extractDimensionTypes = moveInlineContent({
  title: 'Move inline dimension types to separate files',
  in: 'dimension',
  at: ['type'],
  to: 'dimension_type',
});

/** Dimensions can still contain noise settings, but only files get their own density functions. */
export const extractNoiseSettings = moveInlineContent({
  title: 'Move inline noise settings to separate files',
  in: 'dimension',
  at: ['generator', 'settings'],
  to: 'worldgen/noise_settings',
  where: ({ noise }) => isObject(noise),
});
