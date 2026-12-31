import {
  customOperation,
  definePatch,
  isObject,
  reportCommands,
  reportRemovedTags,
  updateJson,
} from '#patch-api';
import { reportRemovedTagPredicates } from './removed-tags.ts';

export default definePatch({
  summary:
    'Removes the unused `name` of template pools and reports two removed vanilla tags and the changed `/publish` command.',
  packFormat: { from: 10, to: 10 },
  compatibility: 'verified',
  sources: [
    {
      title: 'Minecraft: Java Edition 1.19.3 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/2YFfvT2BxrbAduVtyASX2T.json',
    },
    {
      title: 'Technical changes in the snapshots of 1.19.3 (misode)',
      url: 'https://github.com/misode/technical-changes',
    },
  ],
  limitations: [
    'Recipes without a `category` appear in the miscellaneous tab of the recipe book. The category is optional and not added.',
  ],
  operations: [
    updateJson({
      title: 'Remove the unused property `name` of template pools',
      in: 'worldgen/template_pool',
      update: (pool) => {
        if (isObject(pool)) delete pool.name;
      },
    }),
    reportRemovedTags({
      registry: 'tags/blocks',
      tags: ['non_flammable_wood'],
      in: 'tags/blocks',
      commandPattern: /\b(?:block|fill|clone)\b/,
    }),
    reportRemovedTags({
      registry: 'tags/items',
      tags: ['overworld_natural_logs'],
      in: 'tags/items',
      commandPattern: /\bclear\b/,
    }),
    customOperation(
      'Report recipes, loot tables and predicates that use removed tags',
      reportRemovedTagPredicates,
    ),
    reportCommands({
      pattern: /^(?:minecraft:)?publish \d/,
      message:
        'The command `/publish <port>` changed. Use `/publish <allowCommands> <gamemode> <port>`.',
    }),
  ],
});
