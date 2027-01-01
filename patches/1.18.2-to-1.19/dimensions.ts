import {
  type Change,
  customOperation,
  type DataObject,
  type DataValue,
  isObject,
  type PatchContext,
  type ResourceFile,
  type,
} from '#patch-api';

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

/**
 * Dimensions can no longer contain their type. Noise settings still can be inline, but as files
 * they can get their own copies of density functions. Must run before both are converted.
 */
export const extractInlineContent = customOperation(
  'Move inline dimension types and noise settings to separate files',
  (context) => {
    for (const file of context.resources('dimension')) {
      const dimension = context.readJson(file.path);
      if (!isObject(dimension)) continue;
      const { type: dimensionType, generator } = dimension;
      if (isObject(dimensionType)) {
        dimension.type = extract(context, file, 'dimension_type', dimensionType);
      }
      if (isObject(generator) && isNoiseSettings(generator.settings)) {
        generator.settings = extract(context, file, 'worldgen/noise_settings', generator.settings);
      }
      context.writeJson(file.path, dimension);
    }
  },
);

function isNoiseSettings(settings: DataValue | undefined): settings is DataObject {
  return isObject(settings) && isObject(settings.noise);
}

/** Writes the content to a file that is named after the dimension, and returns its identifier. */
function extract(
  context: PatchContext,
  { id, path }: ResourceFile,
  directory: string,
  content: DataObject,
): string {
  const base = path
    .replace(/(^|\/)(data\/[^/]+)\/dimension\//, `$1$2/${directory}/`)
    .replace(/\.json$/, '');
  let suffix = '';
  while (context.exists(`${base}${suffix}.json`)) suffix += '_inline';
  context.writeJson(`${base}${suffix}.json`, content);
  return id + suffix;
}
