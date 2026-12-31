import {
  asNumber,
  type DataObject,
  type DataValue,
  isObject,
  type Reporter,
  withNamespace,
} from '#patch-api';

type Location = { report: Reporter };

const INVALID_HEIGHT =
  'The height of the terrain has to be a multiple of 16 now. Change `height` and check the terrain.';

/** Dimension types can be separate files or part of a dimension. */
export function addWorldHeight(type: DataObject): void {
  if (type.logical_height === undefined || type.coordinate_scale === undefined) return;
  type.min_y ??= 0;
  type.height ??= 256;
}

/** Noise settings can be separate files or part of a dimension. */
export function convertNoiseSettings(settings: DataObject, { report }: Location): void {
  const { noise } = settings;
  if (!isObject(noise) || settings.sea_level === undefined) return;
  if ((asNumber(noise.height) ?? 0) % 16 !== 0) report.unsupported(INVALID_HEIGHT);
  noise.min_y ??= 0;
  settings.min_surface_level ??= 0;
  for (const option of ['aquifers', 'noise_caves', 'deepslate', 'ore_veins', 'noodle_caves']) {
    settings[`${option}_enabled`] ??= false;
  }
}

const uniform = (minimum: number, maximum: number): DataObject => ({
  type: 'minecraft:uniform',
  value: { min_inclusive: minimum, max_exclusive: maximum },
});

const biasedHeight = (minimum: number, maximum: number): DataObject => ({
  type: 'minecraft:biased_to_bottom',
  min_inclusive: { absolute: minimum },
  max_inclusive: { absolute: maximum },
  inner: 8,
});

const caveShape = (y: DataObject): DataObject => ({
  y,
  yScale: 0.5,
  horizontal_radius_multiplier: 1,
  vertical_radius_multiplier: 1,
  floor_level: -0.7,
});

const canyonShape = (): DataObject => ({
  y: biasedHeight(20, 67),
  yScale: 3,
  vertical_rotation: uniform(-0.125, 0.125),
  shape: {
    distance_factor: uniform(0.75, 1),
    thickness: { type: 'minecraft:trapezoid', value: { min: 0, max: 6, plateau: 2 } },
    width_smoothness: 3,
    horizontal_radius_factor: uniform(0.75, 1),
    vertical_radius_default_factor: 1,
    vertical_radius_center_factor: 0,
  },
});

/** The shape of carvers was built in. These are the values that Minecraft uses for its own ones. */
function vanillaShape(type: string): DataObject | undefined {
  switch (type) {
    case 'minecraft:cave':
    case 'minecraft:underwater_cave':
      return caveShape(biasedHeight(0, 127));
    case 'minecraft:nether_cave':
      return caveShape({
        type: 'minecraft:uniform',
        min_inclusive: { absolute: 0 },
        max_inclusive: { below_top: 1 },
      });
    case 'minecraft:canyon':
    case 'minecraft:underwater_canyon':
      return canyonShape();
  }
}

export function convertCarver(json: DataValue): void {
  if (!isObject(json) || typeof json.type !== 'string' || !isObject(json.config)) return;
  const shape = vanillaShape(withNamespace(json.type));
  if (!shape || json.config.probability === undefined || json.config.y !== undefined) return;
  Object.assign(json.config, { lava_level: { above_bottom: 10 }, aquifers_enabled: false }, shape);
}

/** Biomes can contain carvers instead of referring to them. */
export function convertBiomeCarvers(biome: DataValue): void {
  if (!isObject(biome) || !isObject(biome.carvers)) return;
  for (const carvers of Object.values(biome.carvers)) {
    if (Array.isArray(carvers)) carvers.forEach(convertCarver);
  }
}

export function reportHeavyTemplates(element: DataObject, { report }: Location): void {
  if (!isObject(element.element) || (asNumber(element.weight) ?? 0) <= 150) return;
  report.unsupported(
    'The `weight` of an element in a template pool is limited to 150. Reduce the weights of all elements proportionally.',
  );
}
