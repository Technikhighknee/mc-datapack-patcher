import {
  asNumber,
  type DataObject,
  type DataValue,
  isObject,
  type Reporter,
  withoutDefaultNamespace,
} from '#patch-api';

const RENAMED: Record<string, string> = {
  carving_mask: 'carving_mask',
  chance: 'rarity_filter',
  count: 'count',
  count_multilayer: 'count_on_every_layer',
  count_noise: 'noise_threshold_count',
  count_noise_biased: 'noise_based_count',
  heightmap: 'heightmap',
  range: 'height_range',
  square: 'in_square',
  water_depth_threshold: 'surface_water_depth_filter',
};

/** Decorators that chose a random height around the surface and no longer exist. */
const RANDOM_HEIGHT = ['heightmap_spread_double', 'spread_32_above'];

export function placementModifier(type: string, config: DataObject = {}): DataObject {
  return { type: `minecraft:${type}`, ...config };
}

/** Converts a decorator to a list of placement modifiers in the order in which they apply. */
export function convertDecorator(decorator: DataValue | undefined, report: Reporter): DataObject[] {
  if (!isObject(decorator) || typeof decorator.type !== 'string') return [];
  const type = withoutDefaultNamespace(decorator.type);
  const config = isObject(decorator.config) ? decorator.config : {};
  const renamed = Object.hasOwn(RENAMED, type) ? RENAMED[type] : undefined;
  if (renamed) return [placementModifier(renamed, config)];

  switch (type) {
    case 'decorated':
      return [...convertDecorator(config.outer, report), ...convertDecorator(config.inner, report)];
    case 'count_extra':
      return [placementModifier('count', { count: countWithExtra(config) })];
    case 'heightmap_spread_double':
      return [placementModifier('heightmap', config)];
    case 'nope':
    case 'spread_32_above':
      return [];
    case 'dark_oak_tree':
      return [placementModifier('count', { count: 16 }), placementModifier('in_square')];
    case 'iceberg':
      return [placementModifier('in_square')];
    case 'cave_surface':
      return caveSurface(config);
    case 'end_gateway':
      return [
        placementModifier('random_offset', {
          xz_spread: 0,
          y_spread: {
            type: 'minecraft:uniform',
            value: { min_inclusive: 3, max_inclusive: 9 },
          },
        }),
      ];
    default:
      report.unsupported(
        `The decorator \`${type}\` was removed and left out. Add placement modifiers that replace it to \`worldgen/placed_feature\`.`,
      );
      return [];
  }
}

/** Whether a decorator placed the feature at a random height that the new placement ignores. */
export function hasRandomHeight(decorator: DataValue | undefined): boolean {
  if (!isObject(decorator) || typeof decorator.type !== 'string') return false;
  const { config } = decorator;
  return (
    RANDOM_HEIGHT.includes(withoutDefaultNamespace(decorator.type)) ||
    (isObject(config) && (hasRandomHeight(config.outer) || hasRandomHeight(config.inner)))
  );
}

/** `count` plus `extra_count` with a probability of `extra_chance` */
function countWithExtra(config: DataObject): DataObject {
  const count = asNumber(config.count) ?? 0;
  const extra = asNumber(config.extra_count) ?? 0;
  const likely = Math.round((asNumber(config.extra_chance) ?? 0) * 1000);
  const divisor = greatestCommonDivisor(1000, likely);
  return {
    type: 'minecraft:weighted_list',
    distribution: [
      { data: count, weight: (1000 - likely) / divisor },
      { data: count + extra, weight: likely / divisor },
    ].filter(({ weight }) => weight > 0),
  };
}

function greatestCommonDivisor(left: number, right: number): number {
  return right === 0 ? left : greatestCommonDivisor(right, left % right);
}

/** Searches the ceiling or floor of a cave and places the feature in the air next to it. */
function caveSurface(config: DataObject): DataObject[] {
  const isCeiling = config.surface === 'ceiling';
  return [
    placementModifier('environment_scan', {
      direction_of_search: isCeiling ? 'up' : 'down',
      target_condition: { type: 'minecraft:solid' },
      allowed_search_condition: { type: 'minecraft:matching_blocks', blocks: ['minecraft:air'] },
      max_steps: config.floor_to_ceiling_search_range ?? 12,
    }),
    placementModifier('random_offset', { xz_spread: 0, y_spread: isCeiling ? -1 : 1 }),
  ];
}
