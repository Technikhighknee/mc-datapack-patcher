import {
  asNumber,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  type Reporter,
} from '#patch-api';

const NOISES = ['altitude_noise', 'humidity_noise', 'temperature_noise', 'weirdness_noise'];

/** The biome noises that almost every dimension used, which are still the default. */
const DEFAULT_NOISE = JSON.stringify([-7, [1, 1]]);

/** Converts the biome source of a dimension. */
export function convertDimension(dimension: DataValue, report: Reporter): void {
  const generator = isObject(dimension) ? dimension.generator : undefined;
  if (!isObject(generator) || !isObject(generator.biome_source)) return;
  const source = generator.biome_source;
  if (isSameId(source.type, 'vanilla_layered')) {
    generator.biome_source = { type: 'minecraft:multi_noise', preset: 'minecraft:overworld' };
    if (source.large_biomes !== true) return;
    if (isSameId(generator.settings, 'overworld')) {
      generator.settings = 'minecraft:large_biomes';
    } else {
      report.warning(
        'Large biomes are now part of the noise settings. Set `large_biomes` in the `noise` of the noise settings of this dimension.',
      );
    }
  } else if (isSameId(source.type, 'multi_noise')) {
    convertMultiNoise(source, report);
  }
}

function convertMultiNoise(source: DataObject, report: Reporter): void {
  delete source.seed;
  const custom = NOISES.filter((name) => source[name] !== undefined && !isDefault(source[name]));
  for (const name of NOISES) delete source[name];
  if (custom.length > 0) {
    report.unsupported(
      `Biome noises can no longer be set per dimension, so ${custom.map((name) => `\`${name}\``).join(', ')} were removed. Use the files in \`worldgen/noise\`, which apply to all dimensions.`,
    );
  }
  if (!Array.isArray(source.biomes)) return;
  let hasAltitude = false;
  for (const biome of source.biomes) {
    if (!isObject(biome) || !isObject(biome.parameters)) continue;
    const { altitude, ...parameters } = biome.parameters;
    if ((asNumber(altitude) ?? 0) !== 0) hasAltitude = true;
    biome.parameters = { ...parameters, continentalness: 0, erosion: 0, depth: 0 };
  }
  if (hasAltitude) {
    report.warning(
      'The biome parameter `altitude` was removed. Use `continentalness`, `erosion` or `depth` to separate the biomes that depended on it.',
    );
  }
}

function isDefault(noise: DataValue | undefined): boolean {
  if (!isObject(noise) || !Array.isArray(noise.amplitudes)) return false;
  return (
    JSON.stringify([asNumber(noise.firstOctave), noise.amplitudes.map(asNumber)]) === DEFAULT_NOISE
  );
}
