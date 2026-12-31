import type { DataObject, DataValue } from '#patch-api';

/**
 * The density functions of 1.18.2 whose result depended on the noise settings that used them.
 * Taken from the generated data of 1.18.2.
 */
export const VANILLA_FUNCTIONS: Record<string, DataValue> = {
  'minecraft:overworld/base_3d_noise': { type: 'minecraft:old_blended_noise' },
  'minecraft:end/sloped_cheese': {
    type: 'minecraft:add',
    argument1: { type: 'minecraft:end_islands' },
    argument2: 'minecraft:overworld/base_3d_noise',
  },
  ...terrain('minecraft:overworld'),
  ...terrain('minecraft:overworld_large_biomes'),
};

function terrain(directory: string): Record<string, DataValue> {
  return {
    [`${directory}/depth`]: {
      type: 'minecraft:add',
      argument1: {
        type: 'minecraft:y_clamped_gradient',
        from_y: -64,
        to_y: 320,
        from_value: 1.5,
        to_value: -1.5,
      },
      argument2: blended(
        { type: 'minecraft:blend_offset' },
        terrainSpline(directory, 'offset', -0.81, 2.5),
      ),
    },
    [`${directory}/factor`]: blended(10, terrainSpline(directory, 'factor', 0, 8)),
    [`${directory}/sloped_cheese`]: {
      type: 'minecraft:add',
      argument1: {
        type: 'minecraft:mul',
        argument1: 4,
        argument2: {
          type: 'minecraft:quarter_negative',
          argument: {
            type: 'minecraft:mul',
            argument1: {
              type: 'minecraft:add',
              argument1: `${directory}/depth`,
              argument2: {
                type: 'minecraft:mul',
                argument1: blended(0, terrainSpline(directory, 'jaggedness', 0, 1.28)),
                argument2: {
                  type: 'minecraft:half_negative',
                  argument: {
                    type: 'minecraft:noise',
                    noise: 'minecraft:jagged',
                    xz_scale: 1500,
                    y_scale: 0,
                  },
                },
              },
            },
            argument2: `${directory}/factor`,
          },
        },
      },
      argument2: 'minecraft:overworld/base_3d_noise',
    },
  };
}

function terrainSpline(directory: string, spline: string, min: number, max: number): DataObject {
  return {
    type: 'minecraft:terrain_shaper_spline',
    spline,
    min_value: min,
    max_value: max,
    continentalness: `${directory}/continents`,
    erosion: `${directory}/erosion`,
    weirdness: 'minecraft:overworld/ridges',
  };
}

/** Blends new terrain with the terrain of old chunks: `old * (1 - alpha) + spline * alpha` */
function blended(old: DataValue, spline: DataObject): DataObject {
  const alpha: DataObject = {
    type: 'minecraft:cache_once',
    argument: { type: 'minecraft:blend_alpha' },
  };
  return {
    type: 'minecraft:flat_cache',
    argument: {
      type: 'minecraft:cache_2d',
      argument: {
        type: 'minecraft:add',
        argument1: {
          type: 'minecraft:mul',
          argument1: old,
          argument2: {
            type: 'minecraft:add',
            argument1: 1,
            argument2: { type: 'minecraft:mul', argument1: -1, argument2: alpha },
          },
        },
        argument2: { type: 'minecraft:mul', argument1: spline, argument2: alpha },
      },
    },
  };
}
