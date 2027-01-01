import {
  type Change,
  customOperation,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  type,
  withNamespace,
  withoutDefaultNamespace,
} from '#patch-api';

/** Vanilla features by type that datapacks can refer to. */
const VANILLA_DISKS: Record<string, string> = {
  'minecraft:disk_clay': 'disk',
  'minecraft:disk_gravel': 'disk',
  'minecraft:disk_sand': 'disk',
  'minecraft:ice_patch': 'ice_patch',
};

/** Conditions that features checked at their origin before, as placement modifiers. */
const ORIGIN_CONDITIONS: Record<string, () => DataObject[]> = {
  disk: () => [onlyAt({ type: 'minecraft:matching_fluids', fluids: 'minecraft:water' })],
  ice_patch: () => [
    { type: 'minecraft:random_offset', xz_spread: 0, y_spread: -1 },
    onlyAt({ type: 'minecraft:matching_blocks', blocks: 'minecraft:snow_block' }),
  ],
};

function onlyAt(predicate: DataObject): DataObject {
  return { type: 'minecraft:block_predicate_filter', predicate };
}

export const featureChanges: Change[] = [
  {
    title: 'Ice patches are disks, and disks use a block state provider and a block predicate',
    at: type('ConfiguredFeature'),
    update: convertDisk,
    mentions: ['disk', 'ice_patch'],
  },
  {
    title: 'The feature `multiface_growth` replaces `glow_lichen`',
    at: type('ConfiguredFeature'),
    update: (feature) => {
      if (!isSameId(feature.type, 'glow_lichen')) return;
      feature.type = 'minecraft:multiface_growth';
      if (isObject(feature.config)) {
        feature.config = { block: 'minecraft:glow_lichen', ...feature.config };
      }
    },
    mentions: ['glow_lichen'],
  },
  {
    title: 'Vines on leaves have a `probability`',
    at: type('LeaveVineTreeDecorator'),
    update: (decorator) => {
      // It was hard-coded.
      decorator.probability = 0.25;
    },
  },
  {
    title: 'Carvers define their `replaceable` blocks',
    at: type('ConfiguredCarver'),
    update: ({ type, config }) => {
      if (!isObject(config)) return;
      // They were hard-coded per carver type.
      const dimension = isSameId(type, 'nether_cave') ? 'nether' : 'overworld';
      config.replaceable = `#minecraft:${dimension}_carver_replaceables`;
    },
  },
];

/**
 * Disks only generated in water, and ice patches only on snow. This is now up to the placement.
 * Must run before the configured features are converted.
 */
export const addDiskPlacements = customOperation(
  'Limit the placement of disks to water and ice patches to snow',
  (context) => {
    const types = new Map(Object.entries(VANILLA_DISKS));
    for (const file of context.resources('worldgen/configured_feature')) {
      types.set(file.id, featureType(context.readJson(file.path)));
    }
    for (const file of context.resources('worldgen/placed_feature')) {
      const placed = context.readJson(file.path);
      if (!isObject(placed) || !Array.isArray(placed.placement)) continue;
      const { feature, placement } = placed;
      const type =
        typeof feature === 'string' ? types.get(withNamespace(feature)) : featureType(feature);
      const conditions = ORIGIN_CONDITIONS[type ?? '']?.();
      if (!conditions) continue;
      const last = placement.at(-1);
      const endsWithBiome = isObject(last) && isSameId(last.type, 'biome');
      placement.splice(endsWithBiome ? -1 : placement.length, 0, ...conditions);
      context.writeJson(file.path, placed);
    }
  },
);

function featureType(feature: DataValue | undefined): string {
  return isObject(feature) && typeof feature.type === 'string'
    ? withoutDefaultNamespace(feature.type)
    : '';
}

/** Falling blocks above air were replaced, so that they do not collapse. */
const SUPPORTED_BY: Record<string, string> = {
  sand: 'sandstone',
  red_sand: 'red_sandstone',
};

function convertDisk(feature: DataObject): void {
  const { type, config } = feature;
  if (!isSameId(type, 'disk') && !isSameId(type, 'ice_patch')) return;
  if (!isObject(config) || config.state === undefined) return;
  feature.type = 'minecraft:disk';
  const { state, targets, ...others } = config;
  feature.config = {
    state_provider: { fallback: simpleState(state), rules: supportRules(state) },
    target: { type: 'minecraft:matching_blocks', blocks: blockIds(targets) },
    ...others,
  };
}

function supportRules(state: DataValue): DataObject[] {
  const block = isObject(state) && typeof state.Name === 'string' ? state.Name : '';
  const support = SUPPORTED_BY[withoutDefaultNamespace(block)];
  if (!support) return [];
  return [
    {
      if_true: {
        type: 'minecraft:matching_blocks',
        offset: [0, -1, 0],
        blocks: 'minecraft:air',
      },
      // biome-ignore lint/suspicious/noThenProperty: the game defines this name
      then: simpleState({ Name: `minecraft:${support}` }),
    },
  ];
}

function simpleState(state: DataValue): DataObject {
  return { type: 'minecraft:simple_state_provider', state };
}

/** Only the block of a target was compared, not its properties. */
function blockIds(targets: DataValue | undefined): DataValue[] {
  if (!Array.isArray(targets)) return [];
  const ids = targets.flatMap((target) =>
    isObject(target) && typeof target.Name === 'string' ? [withNamespace(target.Name)] : [],
  );
  return [...new Set(ids)];
}
