import {
  asNumber,
  customOperation,
  type DataObject,
  type DataValue,
  isObject,
  type PatchContext,
  type Reporter,
  type ResourceFile,
  renameKey,
  visitObjects,
  withNamespace,
} from '#patch-api';
import { type CellSize, convertDensityFunction, usesInterpolation } from './density-functions.ts';
import { createOreVeinRules } from './ore-veins.ts';

/** The cell size of the vanilla Overworld and Nether. */
const DEFAULT_CELL_SIZE: CellSize = { xz: 4, y: 8 };

const AQUIFER_FUNCTIONS = ['barrier', 'fluid_level_floodedness', 'fluid_level_spread', 'lava'];
const ORE_VEIN_FUNCTIONS = ['vein_toggle', 'vein_ridged', 'vein_gap'];

/** The axes of a spawn target and the density function of the noise router they refer to. */
const SPAWN_TARGET_AXES: Record<string, string> = {
  temperature: 'temperature',
  humidity: 'vegetation',
  continentalness: 'continents',
  erosion: 'erosion',
  weirdness: 'ridges',
};

/**
 * Noise settings and density functions are converted together, because the cell size of
 * `interpolated` moved from the noise settings into the density functions.
 */
export const convertNoiseSettingsAndDensityFunctions = customOperation(
  'Convert noise settings and density functions',
  (context) => {
    const cellSizes = findCellSizes(context);
    for (const file of context.resources('worldgen/density_function')) {
      const report = context.reportAt(file.path);
      updateJsonFile(context, file, (json) => {
        const sizes = cellSizes.get(file.id) ?? [];
        if (sizes.length !== 1 && usesInterpolation(json)) {
          report.warning(describeUncertainCellSize(file.id, sizes));
        }
        return convertDensityFunction(json, sizes[0] ?? vanillaCellSize(file.id));
      });
    }
    for (const file of settingsFiles(context)) {
      const report = context.reportAt(file.path);
      updateJsonFile(context, file, (json) =>
        visitObjects(json, (object) => {
          if (!isObject(object.noise_router)) return;
          convertNoiseSettings(object, report, (axis, density) =>
            createDensityFunction(context, file, axis, density),
          );
        }),
      );
    }
  },
);

/** Dimensions and world presets may contain noise settings instead of referring to them. */
function settingsFiles(context: PatchContext): ResourceFile[] {
  return ['worldgen/noise_settings', 'dimension', 'worldgen/world_preset'].flatMap((registry) =>
    context.resources(registry),
  );
}

function updateJsonFile(
  context: PatchContext,
  file: ResourceFile,
  update: (json: DataValue) => DataValue,
): void {
  const json = context.readJson(file.path);
  if (json !== undefined) context.writeJson(file.path, update(json));
}

/** Finds which cell sizes apply to each density function, following references between them. */
function findCellSizes(context: PatchContext): Map<string, CellSize[]> {
  const functions = new Map<string, DataValue>();
  for (const file of context.resources('worldgen/density_function')) {
    const json = context.readJson(file.path);
    if (json !== undefined) functions.set(file.id, json);
  }
  const cellSizes = new Map<string, CellSize[]>();
  const assign = (value: DataValue, size: CellSize): void => {
    for (const text of stringsIn(value)) {
      const id = withNamespace(text);
      const target = functions.get(id);
      const known = cellSizes.get(id) ?? [];
      if (target === undefined || known.some(({ xz, y }) => xz === size.xz && y === size.y)) {
        continue;
      }
      cellSizes.set(id, [...known, size]);
      assign(target, size);
    }
  };
  for (const file of settingsFiles(context)) {
    visitObjects(context.readJson(file.path) ?? null, (settings) => {
      if (isObject(settings.noise_router)) assign(settings.noise_router, readCellSize(settings));
    });
  }
  return cellSizes;
}

function readCellSize(settings: DataObject): CellSize {
  const noise = isObject(settings.noise) ? settings.noise : {};
  return {
    xz: 4 * (asNumber(noise.size_horizontal) ?? 1),
    y: 4 * (asNumber(noise.size_vertical) ?? 2),
  };
}

function vanillaCellSize(id: string): CellSize {
  return id.startsWith('minecraft:end/') ? { xz: 8, y: 4 } : DEFAULT_CELL_SIZE;
}

function describeUncertainCellSize(id: string, sizes: CellSize[]): string {
  const { xz, y } = sizes[0] ?? vanillaCellSize(id);
  const reason =
    sizes.length === 0
      ? 'no noise settings in this datapack use this function'
      : 'noise settings with different cell sizes use this function';
  return `The density function \`interpolated\` now needs a cell size. ${xz}×${y} blocks were used, but ${reason}. Check \`cell_size_xz\` and \`cell_size_y\`.`;
}

function convertNoiseSettings(
  settings: DataObject,
  report: Reporter,
  createFunction: (axis: string, density: DataValue) => string,
): void {
  const router = convertDensityFunction(settings.noise_router!, readCellSize(settings));
  if (!isObject(router)) return;
  settings.noise_router = router;

  renameKey(settings, 'surface_rule', 'material_rule');
  if (settings.ore_veins_enabled === true) {
    settings.material_rule = {
      type: 'minecraft:sequence',
      sequence: [...createOreVeinRules(router), settings.material_rule ?? null],
    };
  }
  if (settings.aquifers_enabled === true) settings.aquifers = createAquifers(router);
  convertRouter(router);
  delete settings.aquifers_enabled;
  delete settings.ore_veins_enabled;
  if (isObject(settings.noise)) {
    delete settings.noise.size_horizontal;
    delete settings.noise.size_vertical;
  }
  convertSpawnTargets(settings, router, report, createFunction);
}

function createAquifers(router: DataObject): DataObject {
  return {
    ...Object.fromEntries(AQUIFER_FUNCTIONS.map((name) => [name, router[name] ?? 0])),
    surface_level: structuredClone(router.preliminary_surface_level ?? 0),
    exclusion: createDeepDarkExclusion(router),
  };
}

/** Aquifers in the deep dark used to be empty: `erosion < -0.225 && depth > 0.9`. */
function createDeepDarkExclusion(router: DataObject): DataObject {
  return {
    type: 'minecraft:min',
    left: {
      type: 'minecraft:sub',
      left: -0.225,
      right: structuredClone(router.erosion ?? 0),
    },
    right: {
      type: 'minecraft:max',
      left: {
        type: 'minecraft:sub',
        left: structuredClone(router.depth ?? 0),
        right: 0.9,
      },
      right: 0,
    },
  };
}

function convertRouter(router: DataObject): void {
  for (const name of [...AQUIFER_FUNCTIONS, ...ORE_VEIN_FUNCTIONS]) delete router[name];
  renameKey(router, 'preliminary_surface_level', 'chunk_surface_level');
  const surfaceLevel = router.chunk_surface_level;
  if (surfaceLevel !== undefined && asNumber(surfaceLevel) === undefined) {
    // The game used to interpolate the surface level between the corners of a chunk.
    router.chunk_surface_level = {
      type: 'minecraft:interpolated',
      cell_size_xz: 16,
      cell_size_y: 1,
      input: surfaceLevel,
    };
  }
  if (router.final_density !== undefined) {
    // The game used to add the terrain adaptation of structures itself.
    router.final_density = {
      type: 'minecraft:add',
      left: router.final_density,
      right: { type: 'minecraft:beardifier' },
    };
  }
}

function convertSpawnTargets(
  settings: DataObject,
  router: DataObject,
  report: Reporter,
  createFunction: (axis: string, density: DataValue) => string,
): void {
  if (!Array.isArray(settings.spawn_target)) return;
  const targets = settings.spawn_target.filter(isObject);
  if (targets.length === 0) return;

  const axes = Object.entries(SPAWN_TARGET_AXES).flatMap(([axis, name]) => {
    const density = router[name];
    // Constant functions do not influence which position is the best.
    if (density === undefined || asNumber(density) !== undefined) return [];
    if (typeof density !== 'string') router[name] = createFunction(name, density);
    return [{ axis, id: withNamespace(String(router[name])) }];
  });
  if (targets.some((target) => !includesZero(target.depth) || !includesZero(target.offset))) {
    report.warning(
      'The fields `depth` and `offset` of `spawn_target` no longer exist and were removed. Check where players spawn in this dimension.',
    );
  }
  settings.spawn_target = targets.map((target) =>
    Object.fromEntries(axes.map(({ axis, id }) => [id, target[axis] ?? 0])),
  );
}

function includesZero(range: DataValue | undefined): boolean {
  if (range === undefined) return true;
  const [min, max] = Array.isArray(range) ? range : [range, range];
  return (asNumber(min) ?? 0) <= 0 && (asNumber(max) ?? 0) >= 0;
}

/** Spawn targets can only refer to density functions by their identifier. */
function createDensityFunction(
  context: PatchContext,
  settingsFile: ResourceFile,
  name: string,
  density: DataValue,
): string {
  const [namespace, settingsPath] = settingsFile.id.split(':') as [string, string];
  const packRoot = settingsFile.path.slice(0, settingsFile.path.indexOf(`data/${namespace}/`));
  const pathOf = (path: string) =>
    `${packRoot}data/${namespace}/worldgen/density_function/${path}.json`;
  let path = `${settingsPath}/${name}`;
  while (context.exists(pathOf(path))) path += '_axis';
  context.writeJson(pathOf(path), density);
  return `${namespace}:${path}`;
}

function* stringsIn(value: DataValue | undefined): Generator<string> {
  if (typeof value === 'string') yield value;
  else if (Array.isArray(value)) for (const item of value) yield* stringsIn(item);
  else if (isObject(value)) for (const child of Object.values(value)) yield* stringsIn(child);
}
