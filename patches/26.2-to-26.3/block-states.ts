import { type Change, reference, type } from '#patch-api';

export const blockStateChanges: Change[] = [
  {
    title: 'The fields of block states and fluid states are called `id` and `properties`',
    at: [type('BlockState'), type('FluidState')],
    rename: { Name: 'id', Properties: 'properties' },
  },
  {
    title: 'The names of block state providers are shorter',
    at: reference('worldgen/block_state_provider_type'),
    rename: {
      dual_noise_provider: 'dual_noise',
      noise_provider: 'noise',
      noise_threshold_provider: 'noise_threshold',
      randomized_int_state_provider: 'randomized_int',
      rotated_block_provider: 'rotated',
      rule_based_state_provider: 'rule_based',
      simple_state_provider: 'simple',
      weighted_state_provider: 'weighted',
    },
  },
];
