import {
  applyChanges,
  argument,
  components,
  definePatch,
  isObject,
  isSameId,
  reference,
  reportCommands,
  type,
} from '#patch-api';
import { convertEntityPredicate } from './entity-predicates.ts';
import { keepExactOption } from './selectors.ts';
import { spellColor } from './team-colors.ts';
import { convertFeature, convertWeirdScaledSampler } from './world-generation.ts';

const HURT_TIMESTAMP_REMOVED =
  'The entity field `HurtByTimestamp` was removed. Use `ticks_since_last_hurt_by_mob`, which counts the ticks since the entity was hurt and only exists for a few seconds.';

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
    applyChanges([
      {
        title: 'Entity predicates are maps of sub-predicates',
        at: type('OldEntityPredicate'),
        update: convertEntityPredicate,
      },
      {
        title: 'The block tag `concrete_powder` is called `concrete_powders`',
        at: reference('tags/block'),
        rename: { concrete_powder: 'concrete_powders' },
      },
      {
        title: 'Team colors must be written with underscores',
        at: argument('color'),
        rewrite: spellColor,
      },
      {
        title: 'An exact `type` or `team` cannot follow other ones in a selector',
        at: argument('selector'),
        rewrite: keepExactOption,
        mentions: ['type', 'team'],
      },
      {
        title: 'Settings of features are no longer hard-coded, and dripstone became speleothem',
        at: type('ConfiguredFeature'),
        update: convertFeature,
      },
      {
        title: 'The density function `interval_select` replaces `weird_scaled_sampler`',
        at: type('DensityFunction'),
        update: convertWeirdScaledSampler,
      },
      {
        title: '`HurtByTimestamp` was removed',
        at: type('LivingEntity'),
        update: (entity, { isPattern, report }) => {
          if (entity.HurtByTimestamp === undefined) return;
          if (isPattern) {
            report.unsupported(HURT_TIMESTAMP_REMOVED);
            return;
          }
          // The game already replaced the value with the one from `ticks_since_last_hurt_by_mob`.
          delete entity.HurtByTimestamp;
          report.warning(
            'The entity field `HurtByTimestamp` was removed. Minecraft 26.1.2 already ignored it if the entity was hurt, so this command no longer sets it. To forget who hurt an entity, set `ticks_since_last_hurt_by_mob` to a large number such as 1000000.',
          );
        },
        replaced: { HurtByTimestamp: HURT_TIMESTAMP_REMOVED },
      },
      {
        title: 'Beds are no longer block entities',
        at: components(),
        updateComponents: (components) => {
          const data = components.get('block_entity_data');
          if (isObject(data) && isSameId(data.id, 'bed')) components.delete('block_entity_data');
        },
      },
    ]),
    reportCommands({
      pattern: /\bid:\s*["']?(?:minecraft:)?bed\b(?![a-z0-9_./-])/,
      message:
        'The block entity `minecraft:bed` was removed. Remove the block entity data, because beds no longer store any.',
    }),
  ],
});
