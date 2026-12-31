import {
  customOperation,
  type DataObject,
  isObject,
  type ResourceFile,
  visitObjects,
} from '#patch-api';

const THE_END = 'minecraft:the_end';

/** Dimension types are files or are written directly into dimensions and world presets. */
const REGISTRIES = ['dimension_type', 'dimension', 'worldgen/world_preset'];

export const migrateDimensionTypes = customOperation(
  'Add the clock, the ender dragon fight and the ambient light color to dimension types',
  (context) => {
    for (const file of REGISTRIES.flatMap((registry) => context.resources(registry))) {
      const json = context.readJson(file.path);
      if (json === undefined) continue;
      const updated = visitObjects(json, (object) => {
        // Both fields are required and only exist together in dimension types.
        if ('infiniburn' in object && 'logical_height' in object) convertType(object, file);
      });
      context.writeJson(file.path, updated);
    }
  },
);

function convertType(type: DataObject, file: ResourceFile): void {
  const isTheEnd = file.registry === 'dimension_type' && file.id === THE_END;
  // The dragon used to appear in the dimension type `minecraft:the_end` only.
  type.has_ender_dragon_fight ??= isTheEnd;
  type.default_clock ??= isTheEnd ? THE_END : 'minecraft:overworld';
  type.attributes = {
    'minecraft:visual/ambient_light_color': ambientLightColor(type),
    ...(isObject(type.attributes) ? type.attributes : {}),
  };
}

/** The default is black. These colors belonged to the light of each dimension before. */
function ambientLightColor(type: DataObject): string {
  if (type.skybox === 'end') return '#3f473f';
  return type.cardinal_light === 'nether' ? '#302821' : '#0a0a0a';
}
