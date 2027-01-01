import { applyChanges, definePatch, reference, reportCommands, type } from '#patch-api';

export default definePatch({
  summary:
    'Removes the unused `name` of template pools and keeps two removed vanilla tags, and reports the changed `/publish` command.',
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
    applyChanges([
      {
        title: 'Template pools no longer have a `name`',
        at: type('TemplatePool'),
        update: (pool) => {
          delete pool.name;
        },
        mentions: ['elements'],
      },
      {
        title: 'The block tag `non_flammable_wood` was removed',
        at: reference('tags/block'),
        define: {
          non_flammable_wood: [
            'warped_stem',
            'stripped_warped_stem',
            'warped_hyphae',
            'stripped_warped_hyphae',
            'crimson_stem',
            'stripped_crimson_stem',
            'crimson_hyphae',
            'stripped_crimson_hyphae',
            'crimson_planks',
            'warped_planks',
            'crimson_slab',
            'warped_slab',
            'crimson_pressure_plate',
            'warped_pressure_plate',
            'crimson_fence',
            'warped_fence',
            'crimson_trapdoor',
            'warped_trapdoor',
            'crimson_fence_gate',
            'warped_fence_gate',
            'crimson_stairs',
            'warped_stairs',
            'crimson_button',
            'warped_button',
            'crimson_door',
            'warped_door',
            'crimson_sign',
            'warped_sign',
            'crimson_wall_sign',
            'warped_wall_sign',
          ],
        },
      },
      {
        title: 'The item tag `overworld_natural_logs` was removed',
        at: reference('tags/item'),
        define: {
          overworld_natural_logs: [
            'acacia_log',
            'birch_log',
            'oak_log',
            'jungle_log',
            'spruce_log',
            'dark_oak_log',
            'mangrove_log',
          ],
        },
      },
    ]),
    reportCommands({
      pattern: /^(?:minecraft:)?publish \d/,
      message:
        'The command `/publish <port>` changed. Use `/publish <allowCommands> <gamemode> <port>`.',
    }),
  ],
});
