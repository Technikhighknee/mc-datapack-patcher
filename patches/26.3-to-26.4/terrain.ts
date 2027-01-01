import {
  asNumber,
  type Change,
  customOperation,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  type Reporter,
  replaceProperties,
  type,
  withNamespace,
} from '#patch-api';

const MAX_CELL_SIZE = 64;
/** The game stores climate parameters as whole numbers with this factor. */
const PRECISION = 10_000;

const CLIMATE_PARAMETERS = [
  'temperature',
  'humidity',
  'continentalness',
  'erosion',
  'depth',
  'weirdness',
];

export const terrainChanges: Change[] = [
  {
    title: 'The density function `upscale` replaces `interpolated`',
    at: type('Interpolated'),
    update: (density, { report }) => convertInterpolation(density, report),
  },
  {
    title: 'The material rule of noise settings places the default block',
    at: type('NoiseGeneratorSettings'),
    update: moveDefaultBlock,
  },
  {
    title: 'The feature `large_dripstone` is called `large_speleothem` and has a block',
    at: type('ConfiguredFeature'),
    update: convertLargeDripstone,
    mentions: ['large_dripstone'],
  },
  {
    title: 'Biome sources cannot assign different biomes to the same climate',
    at: type('DirectMultiNoise'),
    update: (source, { report }) => {
      const changed = separateOverlappingBiomes(source);
      if (changed.length === 0) return;
      report.warning(
        `This biome source assigned different biomes to the same climate, which the game no longer accepts. Where both fit equally well, the one that comes first in the list is now used. For this, the offset of ${changed.map((biome) => `\`${biome}\``).join(', ')} changed by the smallest possible step. Borders of these biomes may move slightly.`,
      );
    },
  },
];

export const completeVanillaRules = customOperation(
  'Place the default block in datapack versions of vanilla material rules',
  (context) => {
    for (const { id, path } of context.resources('worldgen/material_rule')) {
      const block = DEFAULT_BLOCKS_OF_VANILLA_RULES[id];
      const rule = block && context.readJson(path);
      if (rule) context.writeJson(path, withFallback(rule, block));
    }
  },
);

function convertInterpolation(density: DataObject, report: Reporter): void {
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
  if (block === undefined || rule === undefined) return;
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

interface ClimateEntry {
  biome: string;
  parameters: DataObject;
  offset: number;
  ranges: [number, number][];
}

/** Returns the biomes whose offset had to change. */
function separateOverlappingBiomes(source: DataObject): string[] {
  if (!Array.isArray(source.biomes)) return [];
  const changed = new Set<string>();
  const byOffset = new Map<number, ClimateEntry[]>();
  for (const entry of source.biomes.flatMap((biome) => readClimateEntry(biome) ?? [])) {
    const original = entry.offset;
    while (byOffset.get(entry.offset)?.some((other) => isConflict(entry, other))) {
      entry.offset = nextOffset(entry.offset);
    }
    byOffset.set(entry.offset, [...(byOffset.get(entry.offset) ?? []), entry]);
    if (entry.offset === original) continue;
    entry.parameters.offset = entry.offset / PRECISION;
    changed.add(entry.biome);
  }
  return [...changed];
}

/** Skips numbers that the game would round to another one. The largest offset is 1. */
function nextOffset(offset: number): number {
  const step = offset < PRECISION / 2 ? 1 : -1;
  let next = offset + step;
  while (quantize(next / PRECISION) !== next) next += step;
  return next;
}

function isConflict(entry: ClimateEntry, other: ClimateEntry): boolean {
  return (
    other.biome !== entry.biome &&
    other.ranges.every((range, axis) => areOverlapping(range, entry.ranges[axis]!))
  );
}

function readClimateEntry(entry: unknown): ClimateEntry | undefined {
  if (!isObject(entry) || !isObject(entry.parameters)) return undefined;
  const { parameters } = entry;
  if (typeof entry.biome !== 'string') return undefined;
  return {
    biome: withNamespace(entry.biome),
    parameters,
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
  return Math.trunc(Math.fround(Math.fround(Number(value)) * PRECISION));
}

function areOverlapping([min, max]: [number, number], [otherMin, otherMax]: [number, number]) {
  const areEqual = min === otherMin && max === otherMax;
  // Ranges that only touch each other do not overlap.
  return areEqual || Math.max(min, otherMin) < Math.min(max, otherMax);
}
