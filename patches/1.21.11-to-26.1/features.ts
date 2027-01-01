import {
  type Change,
  type DataObject,
  type DataValue,
  isObject,
  replaceProperties,
  type,
  withoutDefaultNamespace,
} from '#patch-api';

/** Conditions that were hardcoded, with the values of the vanilla features. */
export const featureChanges: Change[] = [
  {
    title: 'Rocks, ice spikes, huge mushrooms, disks and trees state where they can be placed',
    at: type('ConfiguredFeature'),
    update: convertFeature,
    mentions: [
      'forest_rock',
      'ice_spike',
      'huge_brown_mushroom',
      'huge_red_mushroom',
      'disk',
      'tree',
    ],
  },
  {
    title: 'The tree decorator `alter_ground` replaces any block, so the previous ones are stated',
    at: type('AlterGroundTreeDecorator'),
    update: (decorator) => {
      if (decorator.provider === undefined) return;
      decorator.provider = onlyWhere(
        inBlockTag('beneath_tree_podzol_replaceable'),
        decorator.provider,
      );
    },
    mentions: ['alter_ground'],
  },
];

function convertFeature(feature: DataObject): void {
  const { config } = feature;
  if (typeof feature.type !== 'string' || !isObject(config)) return;
  switch (withoutDefaultNamespace(feature.type)) {
    case 'forest_rock':
      config.can_place_on ??= inBlockTag('forest_rock_can_place_on');
      feature.type = 'minecraft:block_blob';
      break;
    case 'ice_spike':
      replaceProperties(feature, [
        ['type', 'minecraft:spike'],
        ['config', structuredClone(ICE_SPIKE)],
      ]);
      break;
    case 'huge_brown_mushroom':
      config.can_place_on ??= inBlockTag('huge_brown_mushroom_can_place_on');
      break;
    case 'huge_red_mushroom':
      config.can_place_on ??= inBlockTag('huge_red_mushroom_can_place_on');
      break;
    case 'disk':
      convertDisk(config);
      break;
    case 'tree':
      convertTree(config);
      break;
  }
}

const ICE_SPIKE: DataObject = {
  state: { Name: 'minecraft:packed_ice' },
  can_place_on: { type: 'minecraft:matching_blocks', blocks: 'minecraft:snow_block' },
  can_replace: inBlockTag('ice_spike_replaceable'),
};

function inBlockTag(tag: string): DataObject {
  return { type: 'minecraft:matching_block_tag', tag: `minecraft:${tag}` };
}

function onlyWhere(predicate: DataObject, provider: DataValue): DataObject {
  return {
    type: 'minecraft:rule_based_state_provider',
    // biome-ignore lint/suspicious/noThenProperty: the game requires this name
    rules: [{ if_true: predicate, then: provider }],
  };
}

/** The state provider of a disk is a normal provider now and needs a type. */
function convertDisk(config: DataObject): void {
  const provider = config.state_provider;
  if (!isObject(provider) || provider.type !== undefined) return;
  const hasRules = Array.isArray(provider.rules) && provider.rules.length > 0;
  config.state_provider = hasRules
    ? { type: 'minecraft:rule_based_state_provider', ...provider }
    : provider.fallback;
}

/** Trees only replaced the block below the trunk if it was not dirt, unless this was forced. */
function convertTree(config: DataObject): void {
  const { dirt_provider, force_dirt } = config;
  delete config.dirt_provider;
  delete config.force_dirt;
  if (dirt_provider === undefined || config.below_trunk_provider !== undefined) return;
  config.below_trunk_provider =
    force_dirt === true
      ? dirt_provider
      : onlyWhere(
          {
            type: 'minecraft:not',
            predicate: inBlockTag('cannot_replace_below_tree_trunk'),
          },
          dirt_provider,
        );
}
