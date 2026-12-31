import {
  asNumber,
  customOperation,
  type DataObject,
  isSameId,
  type Operation,
  replaceProperties,
} from '#patch-api';

/**
 * Dimensions were stored as `data/minecraft/dimension/<namespace>/<path>.json`. They follow the
 * pattern of all other resources now: `data/<namespace>/dimension/<path>.json`.
 */
export function moveToOwnNamespace(registry: 'dimension' | 'dimension_type'): Operation {
  return customOperation(
    `Move \`data/minecraft/${registry}/<namespace>\` to \`data/<namespace>/${registry}\``,
    (context) => {
      for (const file of context.resources(registry)) {
        const match = /^(.*)data\/minecraft\/([^/]+)\/([^/]+)\/(.+)$/.exec(file.path);
        // Files in other namespaces were ignored, so they already target the new version.
        if (!match) continue;
        const [, root, , namespace, path] = match;
        const destination = `${root}data/${namespace}/${registry}/${path}`;
        if (context.exists(destination)) {
          context.delete(file.path);
          context
            .reportAt(destination)
            .warning(
              `The datapack already contained this file in the layout of the new version, so \`${file.path}\` was removed. Check that nothing is missing.`,
            );
        } else {
          context.move(file.path, destination);
        }
      }
    },
  );
}

/** Dimension types can be separate files or part of a dimension. */
export function convertCoordinateScale(type: DataObject): void {
  if (typeof type.shrunk !== 'boolean' || type.logical_height === undefined) return;
  const scale = type.shrunk ? 8 : 1;
  replaceProperties(
    type,
    Object.entries(type).map(([key, value]) =>
      key === 'shrunk' ? ['coordinate_scale', scale] : [key, value],
    ),
  );
}

const NOISES = ['temperature_noise', 'humidity_noise', 'altitude_noise', 'weirdness_noise'];

/** The noise of custom biome layouts is configurable now. These values were built in before. */
export function addBiomeNoise(biomeSource: DataObject): void {
  if (!isSameId(biomeSource.type, 'multi_noise') || !Array.isArray(biomeSource.biomes)) return;
  if (asNumber(biomeSource.seed) === undefined) return;
  for (const noise of NOISES) {
    biomeSource[noise] ??= { firstOctave: -7, amplitudes: [1, 1] };
  }
}
