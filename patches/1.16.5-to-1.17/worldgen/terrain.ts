import {
  asNumber,
  type Change,
  type DataObject,
  isObject,
  type Reporter,
  type,
  type Usage,
  withNamespace,
} from '#patch-api';

export const terrainChanges: Change[] = [
  {
    title: 'Dimension types have a lowest block and a height',
    at: type('DimensionType'),
    update: (dimension) => {
      dimension.min_y ??= 0;
      dimension.height ??= 256;
    },
  },
  {
    title: 'Noise settings have options for caves, and their height is a multiple of 16',
    at: type('NoiseGeneratorSettings'),
    update: convertNoiseSettings,
  },
  {
    title: 'Carvers describe their shape',
    at: type('ConfiguredCarver'),
    update: convertCarver,
  },
  {
    title: 'The weights in template pools are limited to 150',
    at: type('TemplatePool'),
    update: limitWeights,
    mentions: ['weight'],
  },
];

function convertNoiseSettings(settings: DataObject, { report }: Usage): void {
  const { noise } = settings;
  if (!isObject(noise)) return;
  roundHeight(settings, noise, report);
  noise.min_y ??= 0;
  settings.min_surface_level ??= 0;
  for (const option of ['aquifers', 'noise_caves', 'deepslate', 'ore_veins', 'noodle_caves']) {
    settings[`${option}_enabled`] ??= false;
  }
}

/** The game generated whole cells of noise and ignored the rest of the height. */
function roundHeight(settings: DataObject, noise: DataObject, report: Reporter): void {
  const height = asNumber(noise.height) ?? 0;
  if (height % 16 === 0) return;
  const cell = 4 * (asNumber(noise.size_vertical) ?? 1);
  const generated = Math.floor(height / cell) * cell;
  const rounded = Math.ceil(generated / 16) * 16;
  noise.height = rounded;
  // The distance of the bedrock roof starts at the height.
  const roof = asNumber(settings.bedrock_roof_position);
  if (roof !== undefined) settings.bedrock_roof_position = roof + rounded - height;
  if (rounded === generated) return;
  report.warning(
    `The height of the terrain has to be a multiple of 16 now, so it is ${rounded} instead of ${generated}. Check the top of the terrain.`,
  );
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

function convertCarver({ type, config }: DataObject): void {
  if (typeof type !== 'string' || !isObject(config)) return;
  const shape = vanillaShape(withNamespace(type));
  if (!shape || config.y !== undefined) return;
  Object.assign(config, { lava_level: { above_bottom: 10 }, aquifers_enabled: false }, shape);
}

const MAXIMUM_WEIGHT = 150;

/** Keeps the proportions of the weights, because only they matter. */
function limitWeights({ elements }: DataObject, { report }: Usage): void {
  if (!Array.isArray(elements)) return;
  const entries = elements.filter(isObject);
  const weights = entries.map(({ weight }) => asNumber(weight) ?? 1);
  const largest = Math.max(...weights);
  if (largest <= MAXIMUM_WEIGHT) return;
  const divisor = weights.reduce(greatestCommonDivisor);
  const isExact = largest / divisor <= MAXIMUM_WEIGHT;
  const scale = isExact ? 1 / divisor : MAXIMUM_WEIGHT / largest;
  for (const [index, entry] of entries.entries()) {
    entry.weight = Math.max(1, Math.round(weights[index]! * scale));
  }
  if (isExact) return;
  report.warning(
    `The \`weight\` of elements in template pools is limited to ${MAXIMUM_WEIGHT} now, so the weights of this pool were reduced. Their proportions can differ slightly.`,
  );
}

function greatestCommonDivisor(left: number, right: number): number {
  return right === 0 ? left : greatestCommonDivisor(right, left % right);
}
