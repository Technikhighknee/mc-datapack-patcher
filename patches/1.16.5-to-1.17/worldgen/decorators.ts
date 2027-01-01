import {
  asNumber,
  type Change,
  type DataObject,
  type DataValue,
  isObject,
  type Reporter,
  type,
  withNamespace,
} from '#patch-api';

type Decorator = { config: DataObject; type: string };

const SQUARE = decorator('square', {});

function decorator(type: string, config: DataObject): Decorator {
  return { config, type: `minecraft:${type}` };
}

/** Applies decorators one after the other. The first one is applied first. */
export function chain(first: Decorator, ...rest: Decorator[]): Decorator {
  const [next, ...others] = rest;
  if (!next) return first;
  return decorator('decorated', { outer: first, inner: chain(next, ...others) });
}

export function heightmap(name: string): Decorator {
  return decorator('heightmap', { heightmap: name });
}

export function waterDepthThreshold(maximum: DataValue): Decorator {
  return decorator('water_depth_threshold', { max_water_depth: maximum });
}

function range(height: DataObject): Decorator {
  return decorator('range', { height });
}

function uniformHeight(minimum: number, maximum: number): DataObject {
  return {
    type: 'minecraft:uniform',
    min_inclusive: { absolute: minimum },
    max_inclusive: { absolute: maximum },
  };
}

export function uniformInteger(minimum: number, maximum: number): DataObject {
  return {
    type: 'minecraft:uniform',
    value: { min_inclusive: minimum, max_inclusive: maximum },
  };
}

export const decoratorChanges: Change[] = [
  {
    title: 'Random numbers in features are number providers',
    at: type('UniformInt'),
    replace: convertRandomNumber,
    mentions: ['base', 'spread'],
  },
  {
    title: 'Decorators were removed and have other settings',
    at: type('ConfiguredDecorator'),
    replace: (decorator, { report }) =>
      isObject(decorator) ? (convertDecorator(decorator, report) ?? decorator) : decorator,
    mentions: ['config'],
  },
];

/** Random numbers were written as `{ "base": 1, "spread": 2 }`. */
function convertRandomNumber(value: DataValue): DataValue {
  if (!isObject(value)) return value;
  const base = asNumber(value.base);
  const spread = asNumber(value.spread);
  if (base === undefined || spread === undefined) return value;
  return uniformInteger(base, base + spread);
}

/** Converts a decorator that was removed or that has other settings now. */
function convertDecorator(object: DataObject, report: Reporter): DataObject | undefined {
  const { type, config } = object;
  if (typeof type !== 'string' || !isObject(config)) return;
  switch (withNamespace(type)) {
    case 'minecraft:range':
    case 'minecraft:range_biased':
    case 'minecraft:range_very_biased':
      return convertRange(withNamespace(type), config);
    case 'minecraft:depth_average':
      return convertDepthAverage(config);
    case 'minecraft:heightmap':
    case 'minecraft:heightmap_spread_double':
      config.heightmap ??= 'MOTION_BLOCKING';
      return;
    case 'minecraft:top_solid_heightmap':
      return heightmap('OCEAN_FLOOR_WG');
    case 'minecraft:heightmap_world_surface':
      return heightmap('WORLD_SURFACE_WG');
    case 'minecraft:count':
      return convertNegativeCount(config);
    case 'minecraft:carving_mask':
      return convertCarvingMask(config);
    case 'minecraft:water_lake':
      return chain(decorator('chance', { chance: config.chance ?? 1 }), SQUARE, fullHeight());
    case 'minecraft:lava_lake':
      return convertLavaLake(config);
    case 'minecraft:dark_oak_tree':
      return chain(decorator('dark_oak_tree', {}), heightmap('MOTION_BLOCKING'));
    case 'minecraft:end_gateway':
      return chain(
        decorator('chance', { chance: 700 }),
        SQUARE,
        heightmap('MOTION_BLOCKING'),
        decorator('end_gateway', {}),
      );
    case 'minecraft:end_island':
      return chain(
        decorator('chance', { chance: 14 }),
        decorator('count_extra', { count: 1, extra_chance: 0.25, extra_count: 1 }),
        SQUARE,
        range(uniformHeight(55, 70)),
      );
    case 'minecraft:emerald_ore':
      return chain(
        decorator('count', { count: uniformInteger(3, 8) }),
        SQUARE,
        range(uniformHeight(4, 31)),
      );
    case 'minecraft:magma':
      report.warning(
        'The decorator `magma` was removed. It was replaced with the heights 27 to 36, which match the sea level of the Nether. Adjust them if this feature generates in a dimension with another sea level.',
      );
      return range(uniformHeight(27, 36));
    case 'minecraft:fire':
    case 'minecraft:glowstone':
      return convertNetherCount(withNamespace(type), config, report);
  }
}

function convertRange(type: string, config: DataObject): DataObject | undefined {
  const maximum = asNumber(config.maximum);
  if (maximum === undefined) return;
  const bottom = asNumber(config.bottom_offset) ?? 0;
  const highest = bottom + maximum - (asNumber(config.top_offset) ?? 0) - 1;
  if (type === 'minecraft:range') return range(uniformHeight(bottom, highest));
  return range({
    ...uniformHeight(0, highest),
    type:
      type === 'minecraft:range_biased'
        ? 'minecraft:biased_to_bottom'
        : 'minecraft:very_biased_to_bottom',
    inner: bottom,
  });
}

function convertDepthAverage(config: DataObject): DataObject | undefined {
  const baseline = asNumber(config.baseline);
  const spread = asNumber(config.spread);
  if (baseline === undefined || spread === undefined) return;
  return range({
    ...uniformHeight(baseline - spread, baseline + spread - 2),
    type: 'minecraft:trapezoid',
  });
}

/** Negative numbers counted as zero before. They are an error now. */
function convertNegativeCount(config: DataObject): undefined {
  const { count } = config;
  if ((asNumber(count) ?? 0) < 0) config.count = 0;
  if (!isObject(count) || !isObject(count.value)) return;
  const minimum = asNumber(count.value.min_inclusive);
  const maximum = asNumber(count.value.max_inclusive);
  if (minimum === undefined || maximum === undefined || minimum >= 0) return;
  config.count = {
    type: 'minecraft:clamped',
    value: { source: count, min_inclusive: 0, max_inclusive: Math.max(0, maximum) },
  };
}

function convertCarvingMask(config: DataObject): DataObject | undefined {
  const { probability, step } = config;
  if (probability === undefined || step === undefined) return;
  return chain(
    decorator('carving_mask', { step }),
    decorator('count_extra', { count: 0, extra_chance: probability, extra_count: 1 }),
  );
}

function fullHeight(): Decorator {
  return range({
    type: 'minecraft:uniform',
    min_inclusive: { above_bottom: 0 },
    max_inclusive: { below_top: 0 },
  });
}

function convertLavaLake(config: DataObject): DataObject | undefined {
  const chance = asNumber(config.chance);
  if (chance === undefined || chance < 10) return;
  return chain(
    decorator('chance', { chance: Math.floor(chance / 10) }),
    SQUARE,
    range({
      type: 'minecraft:biased_to_bottom',
      min_inclusive: { above_bottom: 0 },
      max_inclusive: { below_top: 0 },
      inner: 8,
    }),
    decorator('lava_lake', { chance }),
  );
}

function convertNetherCount(
  type: string,
  config: DataObject,
  report: Reporter,
): DataObject | undefined {
  const count = averageOf(config.count);
  if (count === undefined) return;
  if (isObject(config.count)) {
    report.warning(
      `The decorator \`${type}\` was removed. The decorators that replace it cannot choose a random limit, so they use the average ${count} of its \`count\`.`,
    );
  }
  // Minecraft replaced its own fires in the same way.
  const amount =
    type === 'minecraft:fire'
      ? uniformInteger(0, Math.floor(count / 2))
      : { ...uniformInteger(0, count - 1), type: 'minecraft:biased_to_bottom' };
  return chain(decorator('count', { count: amount }), SQUARE, range(uniformHeight(4, 123)));
}

/** The average of a number provider, as whole number that is at least one. */
function averageOf(count: DataValue | undefined): number | undefined {
  const limits = isObject(count) && isObject(count.value) ? count.value : undefined;
  const minimum = asNumber(limits ? limits.min_inclusive : count);
  const maximum = asNumber(limits ? limits.max_inclusive : count);
  if (minimum === undefined || maximum === undefined) return;
  return Math.max(1, Math.round((minimum + maximum) / 2));
}
