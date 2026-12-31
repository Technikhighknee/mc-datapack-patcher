import {
  customOperation,
  definePatch,
  moveResources,
  renameIdentifiers,
  reportCommands,
  reportRemovedTags,
  updateCommands,
  updateJson,
  updateObjects,
} from '#patch-api';
import { convertBlockTriggers } from './advancement-triggers.ts';
import { addSplitDamageTypes, reportChangedDamageTypes } from './damage-types.ts';
import { removeExperimentFlag } from './experiments.ts';
import { convertItemDisplays } from './item-displays.ts';
import { visitCommandObjects, visitNestedObjects } from './nested-data.ts';
import {
  convertMergedSign,
  convertPlacedSigns,
  convertSignItems,
  convertSignItemsInJson,
  convertSignPaths,
  convertSignTextComponent,
} from './signs.ts';
import {
  RENAMED_ADVANCEMENTS,
  RENAMED_RECIPES,
  renameRecipesInAdvancement,
  renameRecipesInCommand,
} from './vanilla-recipes.ts';
import {
  addReplaceableBlocks,
  convertProcessorRule,
  replaceRemovedGameEvents,
  replaceRemovedMusic,
} from './worldgen.ts';

export default definePatch({
  summary:
    'Moves sign text to `front_text`, replaces the `smithing` recipe type and the `alternative` condition, and adapts item displays and advancement triggers.',
  packFormat: { from: 12, to: 15 },
  compatibility: 'partial',
  sources: [
    {
      title: 'Minecraft: Java Edition 1.20 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/5H9cyCzH4WBnbGxXljfxwY.json',
    },
    {
      title: 'Technical changes in 1.20 (misode)',
      url: 'https://github.com/misode/technical-changes/tree/main/1.20',
    },
  ],
  limitations: [
    'Content of the experiment `update_1_20` was renamed. The feature flag is removed and reported, but the renamed items, sounds and particles are not migrated.',
    'Sign text that is prepared in a data storage is not migrated unless it is part of a `BlockEntityTag`.',
    'Display entities apply changes of `transformation` at a slightly different time, and drop the previous values if `interpolation_duration` is 0. This is not reported.',
    'Predicates that detect `/kill` or the world border through damage type tags are only adapted if your datapack defines these tags.',
  ],
  operations: [
    customOperation('Remove the feature flag `update_1_20`', (context) => {
      const metadata = context.readJson('pack.mcmeta');
      if (metadata === undefined) return;
      removeExperimentFlag(metadata, context.reportAt('pack.mcmeta'));
      context.writeJson('pack.mcmeta', metadata);
    }),

    updateCommands({
      title: 'Move the text of signs to `front_text` in `/setblock`, `/fill` and block checks',
      commands: ['setblock', 'fill', 'execute'],
      update: (command, { report }) => convertPlacedSigns(command, report),
    }),
    updateCommands({
      title: 'Move the text of signs to `front_text` in `/data merge block`',
      commands: 'data',
      update: (command, { report }) => convertMergedSign(command, report),
    }),
    updateCommands({
      title: 'Move the text of signs to `front_text` in data paths',
      commands: ['data', 'execute'],
      update: convertSignPaths,
    }),
    updateCommands({
      title: 'Move the text of signs to `front_text` in items and falling blocks',
      update: (command, { report }) => convertSignItems(command, report),
    }),
    updateObjects({
      title: 'Move the text of signs to `front_text` in item data of JSON files',
      in: ['advancements', 'loot_tables', 'predicates', 'item_modifiers'],
      update: (object, { report }) => convertSignItemsInJson(object, report),
    }),
    updateJson({
      title: 'Update text components in JSON files that show the text of signs',
      in: undefined,
      update: (json) => visitNestedObjects(json, convertSignTextComponent),
    }),
    updateCommands({
      title: 'Update text components in commands that show the text of signs',
      update: (command) => visitCommandObjects(command, convertSignTextComponent),
    }),

    updateCommands({
      title: 'Rotate items in `item_display` entities back by 180°',
      commands: ['summon', 'execute', 'data', 'setblock', 'fill', 'give'],
      update: (command, { report }) => convertItemDisplays(command, report),
    }),

    updateObjects({
      title: 'Replace the recipe type `smithing` with `smithing_transform`',
      in: 'recipes',
      where: { type: 'minecraft:smithing' },
      update: (recipe) => {
        recipe.type = 'minecraft:smithing_transform';
        // An empty list requires the slot for the smithing template to be empty.
        recipe.template = [];
      },
    }),
    {
      ...moveResources('recipes', RENAMED_RECIPES),
      title: 'Move overrides of vanilla dyeing recipes such as `black_wool` to `dye_black_wool`',
    },
    {
      ...moveResources('advancements', RENAMED_ADVANCEMENTS),
      title: 'Move overrides of the advancements that unlock vanilla dyeing recipes',
    },
    updateObjects({
      title: 'Rename vanilla dyeing recipes in advancements',
      in: 'advancements',
      update: renameRecipesInAdvancement,
    }),
    updateCommands({
      title: 'Rename vanilla dyeing recipes in `/recipe` and `/advancement`',
      commands: ['recipe', 'advancement'],
      update: renameRecipesInCommand,
    }),

    renameIdentifiers({
      registry: 'loot condition',
      ids: { alternative: 'any_of' },
      properties: ['condition'],
      in: ['advancements', 'loot_tables', 'predicates', 'item_modifiers'],
    }),
    updateObjects({
      title:
        'Convert the conditions of `placed_block`, `item_used_on_block` and `allay_drop_item_on_block`',
      in: 'advancements',
      update: (criterion, { report }) => convertBlockTriggers(criterion, report),
    }),

    updateJson({
      title: 'Add `generic_kill` and `outside_border` to damage type tags',
      in: 'tags/damage_type',
      update: addSplitDamageTypes,
    }),
    customOperation('Report overrides of damage types that were split', reportChangedDamageTypes),
    updateJson({
      title: 'Replace the removed game events for pistons and dispensers',
      in: 'tags/game_events',
      update: replaceRemovedGameEvents,
    }),
    reportRemovedTags({ registry: 'tags/blocks', tags: ['replaceable_plants'] }),
    customOperation('Report changes of the unused block tag `replaceable_plants`', (context) => {
      const path = 'data/minecraft/tags/blocks/replaceable_plants.json';
      if (!context.exists(path)) return;
      context
        .reportAt(path)
        .warning(
          'The game no longer reads the block tag `replaceable_plants`. Add the blocks to `replaceable_by_trees` if growing trees should replace them.',
        );
    }),

    updateObjects({
      title: 'Replace the removed biome music `music.overworld.jungle_and_forest`',
      in: 'worldgen/biome',
      update: (object, { file, report }) => replaceRemovedMusic(object, file.id, report),
    }),
    reportCommands({
      pattern: /\bmusic\.overworld\.jungle_and_forest\b/,
      message:
        'The sound event `music.overworld.jungle_and_forest` was split into one per biome. Use, for example, `music.overworld.forest`.',
    }),
    updateObjects({
      title: 'Convert `output_nbt` of structure processors to `block_entity_modifier`',
      in: 'worldgen/processor_list',
      update: convertProcessorRule,
    }),
    updateObjects({
      title: 'Add the required `replaceable_blocks` to `huge_fungus` features',
      in: ['worldgen/configured_feature', 'worldgen/placed_feature'],
      where: { type: 'minecraft:huge_fungus' },
      update: addReplaceableBlocks,
    }),
  ],
});
