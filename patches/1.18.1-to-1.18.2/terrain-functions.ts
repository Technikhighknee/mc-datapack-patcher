import {
  asNumber,
  type DataObject,
  type DataValue,
  isObject,
  type PatchContext,
  withNamespace,
} from '#patch-api';
import { combine, wrap } from './noise-router.ts';

/** What the vanilla density functions allow for the values of the `terrain_shaper`. */
const VANILLA_LIMITS: Record<string, [min: number, max: number]> = {
  offset: [-0.81, 2.5],
  factor: [0, 8],
  jaggedness: [0, 1.28],
};
/** The largest number that density functions support. */
const LIMIT = 1_000_000;

/**
 * The vanilla density functions limit the values of the `terrain_shaper`, which the game did not
 * do before. Noise settings with other values get density functions of their own without limits.
 * Returns their directory.
 */
export function createTerrainFunctions(
  context: PatchContext,
  settings: string,
  noise: DataObject,
): string | undefined {
  const shaper = isObject(noise.terrain_shaper) ? noise.terrain_shaper : {};
  const isVanilla = Object.entries(VANILLA_LIMITS).every(([name, [min, max]]) =>
    valuesOf(shaper[name]).every((value) => value >= min && value <= max),
  );
  if (isVanilla) return undefined;

  const climate = noise.large_biomes === true ? 'overworld_large_biomes' : 'overworld';
  const directory = `${withNamespace(settings)}/terrain`;
  const functions: Record<string, DataValue> = {
    depth: combine(
      'add',
      {
        type: 'minecraft:y_clamped_gradient',
        from_y: -64,
        to_y: 320,
        from_value: 1.5,
        to_value: -1.5,
      },
      blended({ type: 'minecraft:blend_offset' }, spline('offset', climate)),
    ),
    factor: blended(10, spline('factor', climate)),
    sloped_cheese: slopedCheese(directory, climate),
  };
  const [namespace, name] = directory.split(':');
  for (const [file, definition] of Object.entries(functions)) {
    context.writeJson(
      `data/${namespace}/worldgen/density_function/${name}/${file}.json`,
      definition,
    );
  }
  return directory;
}

/** All values of a number or spline. */
function valuesOf(spline: DataValue | undefined): number[] {
  const value = asNumber(spline);
  if (value !== undefined) return [value];
  if (!isObject(spline) || !Array.isArray(spline.points)) return [];
  return spline.points.flatMap((point) => (isObject(point) ? valuesOf(point.value) : []));
}

function slopedCheese(directory: string, climate: string): DataObject {
  const jagged = { type: 'minecraft:noise', noise: 'minecraft:jagged', xz_scale: 1500, y_scale: 0 };
  const depth = combine(
    'add',
    `${directory}/depth`,
    combine('mul', blended(0, spline('jaggedness', climate)), wrap('half_negative', jagged)),
  );
  const density = combine('mul', depth, `${directory}/factor`);
  return combine(
    'add',
    combine('mul', 4, wrap('quarter_negative', density)),
    'minecraft:overworld/base_3d_noise',
  );
}

function spline(name: string, climate: string): DataObject {
  return {
    type: 'minecraft:terrain_shaper_spline',
    spline: name,
    min_value: -LIMIT,
    max_value: LIMIT,
    continentalness: `minecraft:${climate}/continents`,
    erosion: `minecraft:${climate}/erosion`,
    weirdness: 'minecraft:overworld/ridges',
  };
}

/** Next to chunks of older versions, the terrain changes gradually. */
function blended(old: DataValue, density: DataValue): DataObject {
  const alpha = wrap('cache_once', { type: 'minecraft:blend_alpha' });
  const isOld = combine('add', 1, combine('mul', -1, alpha));
  const mixed = combine('add', combine('mul', old, isOld), combine('mul', density, alpha));
  return wrap('flat_cache', wrap('cache_2d', mixed));
}
