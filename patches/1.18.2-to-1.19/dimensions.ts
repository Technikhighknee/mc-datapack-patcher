import {
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  type PatchContext,
  type Reporter,
  visitObjects,
} from '#patch-api';

/** Adds the light levels for monsters, which were the same in all dimensions. */
export function convertDimensionType(dimensionType: DataObject): void {
  dimensionType.monster_spawn_block_light_limit = 0;
  dimensionType.monster_spawn_light_level = {
    type: 'minecraft:uniform',
    value: { min_inclusive: 0, max_inclusive: 7 },
  };
}

/** Dimensions can no longer contain their type, so it becomes a file of the same name. */
export function extractDimensionTypes(context: PatchContext): void {
  for (const file of context.resources('dimension')) {
    const dimension = context.readJson(file.path);
    if (!isObject(dimension) || !isObject(dimension.type)) continue;
    const path = file.path.replace(/(^|\/)(data\/[^/]+)\/dimension\//, '$1$2/dimension_type/');
    if (context.exists(path)) {
      context
        .reportAt(file.path)
        .unsupported(
          `The inline dimension type must be a separate file, but \`${path}\` already exists. Move it to a new file in \`dimension_type\` and use its identifier as \`type\`.`,
        );
      continue;
    }
    context.writeJson(path, dimension.type);
    dimension.type = file.id;
    context.writeJson(file.path, dimension);
  }
}

/** All dimensions use the seed of the world now. */
export function removeSeeds(dimension: DataValue, report: Reporter): DataValue {
  let hasSeed = false;
  const converted = visitObjects(dimension, (object) => {
    const isGenerator = isSameId(object.type, 'noise') && object.biome_source !== undefined;
    if (object.seed === undefined || !(isGenerator || isSameId(object.type, 'the_end'))) return;
    delete object.seed;
    hasSeed = true;
  });
  if (hasSeed) {
    report.warning(
      'Dimensions can no longer have their own `seed` and use the seed of the world. New chunks do not match existing ones if the seeds were different.',
    );
  }
  return converted;
}
