import {
  asNumber,
  customOperation,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  type Operation,
  type PatchContext,
  type Reporter,
  replaceProperties,
  reportObjects,
  updateCommandData,
  updateObjects,
  withNamespace,
} from '#patch-api';

const MAX_CELL_SIZE = 64;

const CLIMATE_PARAMETERS = [
  'temperature',
  'humidity',
  'continentalness',
  'erosion',
  'depth',
  'weirdness',
];

const WORLD_GENERATION = [
  'worldgen',
  // Dimensions may contain noise settings.
  'dimension',
];

export const convertTerrain: Operation[] = [
  updateObjects({
    title: 'Replace the density function `interpolated` with `upscale`',
    in: WORLD_GENERATION,
    update: (density, { report }) => convertInterpolation(density, report),
  }),
  updateObjects({
    title: 'Move the default block of noise settings into the material rule',
    in: WORLD_GENERATION,
    update: moveDefaultBlock,
  }),
  customOperation(
    'Place the default block in datapack versions of vanilla material rules',
    completeVanillaRules,
  ),
  updateObjects({
    title: 'Rename the feature `large_dripstone` and set its block',
    in: 'worldgen',
    update: convertLargeDripstone,
  }),
  updateCommandData({
    title: 'Rename the feature `large_dripstone` in commands',
    commands: ['place'],
    update: convertLargeDripstone,
  }),
  reportObjects({
    in: WORLD_GENERATION,
    where: hasOverlappingBiomes,
    message:
      'This biome source assigns different biomes to overlapping climate parameters with the same offset, which the game no longer accepts. Change the parameters or the offset of one of the biomes.',
  }),
];

function convertInterpolation(density: DataObject, report: Reporter): void {
  if (!isSameId(density.type, 'interpolated')) return;
  const { cell_size_xz, cell_size_y, input = 0 } = density;
  const horizontal = asNumber(cell_size_xz);
  const vertical = asNumber(cell_size_y);
  if (horizontal === undefined || vertical === undefined) return;
  if (Math.max(horizontal, vertical) > MAX_CELL_SIZE) {
    report.unsupported(
      `The density function \`upscale\` replaces \`interpolated\`, but its cells are limited to ${MAX_CELL_SIZE} blocks. Choose a smaller cell size.`,
    );
    return;
  }
  const axis = (cellSize: number) => ({ mode: 'interpolate_linear', cell_size: cellSize });
  replaceProperties(
    density,
    Object.entries({
      type: 'minecraft:upscale',
      input,
      x: axis(horizontal),
      y: axis(vertical),
      z: axis(horizontal),
    }),
  );
}

/** Terrain is made of air now unless the material rule sets another block. */
function moveDefaultBlock(settings: DataObject): void {
  const { default_block: block, material_rule: rule } = settings;
  if (block === undefined || rule === undefined || !isObject(settings.noise_router)) return;
  delete settings.default_block;
  const id = isObject(block) ? block.id : block;
  settings.material_rule = isSameId(id, 'air') ? rule : withFallback(rule, block);
}

/** Lets a material rule place a block wherever it did not place any. */
function withFallback(rule: DataValue, block: DataValue): DataValue {
  if (isUnconditional(rule)) return rule;
  const fallback = { type: 'minecraft:block', result_state: block };
  return isObject(rule) && isSameId(rule.type, 'sequence') && Array.isArray(rule.sequence)
    ? { ...rule, sequence: [...rule.sequence, fallback] }
    : { type: 'minecraft:sequence', sequence: [rule, fallback] };
}

function isUnconditional(rule: unknown): boolean {
  if (!isObject(rule)) return false;
  if (isSameId(rule.type, 'block')) return true;
  return (
    isSameId(rule.type, 'sequence') &&
    Array.isArray(rule.sequence) &&
    isUnconditional(rule.sequence.at(-1))
  );
}

function convertLargeDripstone(feature: DataObject): void {
  if (!isSameId(feature.type, 'large_dripstone')) return;
  feature.type = 'minecraft:large_speleothem';
  feature.base_block = 'minecraft:dripstone_block';
}

/** The vanilla noise settings rely on these rules to place their default block. */
const DEFAULT_BLOCKS_OF_VANILLA_RULES: Record<string, string> = {
  'minecraft:end': 'minecraft:end_stone',
  'minecraft:nether': 'minecraft:netherrack',
  'minecraft:overworld': 'minecraft:stone',
  'minecraft:overworld_caves': 'minecraft:stone',
  'minecraft:overworld_floating_islands': 'minecraft:stone',
};

function completeVanillaRules(context: PatchContext): void {
  for (const { id, path } of context.resources('worldgen/material_rule')) {
    const block = DEFAULT_BLOCKS_OF_VANILLA_RULES[id];
    const rule = block && context.readJson(path);
    if (rule) context.writeJson(path, withFallback(rule, block));
  }
}

interface ClimateEntry {
  biome: string;
  offset: number;
  ranges: [number, number][];
}

function hasOverlappingBiomes(source: DataObject): boolean {
  if (!isSameId(source.type, 'multi_noise') || !Array.isArray(source.biomes)) return false;
  const entries = source.biomes.flatMap((entry) => readClimateEntry(entry) ?? []);
  return entries.some((entry, index) =>
    entries
      .slice(index + 1)
      .some(
        (other) =>
          other.biome !== entry.biome &&
          other.offset === entry.offset &&
          other.ranges.every((range, axis) => areOverlapping(range, entry.ranges[axis]!)),
      ),
  );
}

function readClimateEntry(entry: unknown): ClimateEntry | undefined {
  if (!isObject(entry) || !isObject(entry.parameters)) return undefined;
  const { parameters } = entry;
  if (typeof entry.biome !== 'string') return undefined;
  return {
    biome: withNamespace(entry.biome),
    offset: quantize(parameters.offset),
    ranges: CLIMATE_PARAMETERS.map((name) => {
      const value = parameters[name];
      const [min, max] = Array.isArray(value) ? value : [value, value];
      return [quantize(min), quantize(max)];
    }),
  };
}

/** The game compares climate parameters with four decimal places. */
function quantize(value: unknown): number {
  return Math.trunc(Math.fround(Math.fround(Number(value)) * 10_000));
}

function areOverlapping([min, max]: [number, number], [otherMin, otherMax]: [number, number]) {
  const areEqual = min === otherMin && max === otherMax;
  // Ranges that only touch each other do not overlap.
  return areEqual || Math.max(min, otherMin) < Math.min(max, otherMax);
}
