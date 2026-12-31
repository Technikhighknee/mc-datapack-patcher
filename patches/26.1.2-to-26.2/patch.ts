import {
  definePatch,
  reportCommands,
  reportObjects,
  updateCommandData,
  updateCommands,
  updateJson,
  updateObjects,
} from '#patch-api';
import { renameConcretePowderTag } from './concrete-powder-tag.ts';
import { convertAdvancement, convertLootCondition } from './entity-predicates.ts';
import { convertColorArgument } from './team-colors.ts';
import { convertFeature, convertWeirdScaledSampler } from './world-generation.ts';

const HURT_TIMESTAMP_REMOVED =
  'The entity field `HurtByTimestamp` was removed. Use `ticks_since_last_hurt_by_mob`, which counts the ticks since the entity was hurt.';

export default definePatch({
  summary:
    'Converts entity predicates to the component-like format and adapts dripstone, lakes and other world generation features.',
  packFormat: { from: [101, 1], to: [107, 1] },
  compatibility: 'partial',
  sources: [
    {
      title: 'Minecraft: Java Edition 26.2 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/28a6efbe05d3b3218794c99361246dfbc0f476a7e2d58fb85759c3e865e25a75.json',
    },
    {
      title: 'Technical changelog of the 26.2 snapshots (misode)',
      url: 'https://github.com/misode/technical-changes/tree/main/26.2',
    },
  ],
  limitations: [
    'Beds are no longer block entities. Commands that read or change block data at the position of a bed are not detected.',
    'Negative values of the attribute `knockback_resistance`, which had no effect before, now increase knockback.',
    'The structure processor `block_rot` now sees the blocks placed by previous processors. Processor lists that depend on the original block are not adapted.',
    'The wind offset of `large_dripstone` features is now limited to the neighboring chunks.',
  ],
  operations: [
    updateJson({
      title: 'Convert entity predicates in advancement triggers',
      in: 'advancement',
      update: (advancement, { report }) => convertAdvancement(advancement, report),
    }),
    updateObjects({
      title: 'Convert entity predicates in loot conditions and damage predicates',
      in: undefined,
      update: (object, { report }) => convertLootCondition(object, report),
    }),
    updateCommandData({
      title: 'Convert entity predicates in inline predicates, item modifiers and loot tables',
      commands: ['execute', 'item', 'loot'],
      update: (object, { report }) => convertLootCondition(object, report),
    }),
    updateCommands({
      title: 'Use the underscore names of team colors in `/team` and `/waypoint`',
      commands: ['team', 'waypoint'],
      update: convertColorArgument,
    }),
    ...renameConcretePowderTag,

    updateObjects({
      title: 'Convert dripstone features and add settings that are no longer hard-coded',
      in: ['worldgen/configured_feature', 'worldgen/placed_feature'],
      update: (feature, { report }) => convertFeature(feature, report),
    }),
    updateObjects({
      title: 'Replace the density function `weird_scaled_sampler` with `interval_select`',
      in: ['worldgen/density_function', 'worldgen/noise_settings'],
      where: { type: 'minecraft:weird_scaled_sampler' },
      update: (sampler, { report }) => convertWeirdScaledSampler(sampler, report),
    }),

    reportCommands({ pattern: /\bHurtByTimestamp\b/, message: HURT_TIMESTAMP_REMOVED }),
    reportObjects({
      in: undefined,
      where: (object) => typeof object.nbt === 'string' && object.nbt.includes('HurtByTimestamp'),
      message: HURT_TIMESTAMP_REMOVED,
    }),
    reportCommands({
      pattern: /\bid:\s*["']?(?:minecraft:)?bed\b(?![a-z0-9_./-])/,
      message:
        'The block entity `minecraft:bed` was removed. Remove the block entity data, because beds no longer store any.',
    }),
  ],
});
