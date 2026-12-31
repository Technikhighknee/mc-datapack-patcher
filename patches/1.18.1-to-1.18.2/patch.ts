import {
  customOperation,
  definePatch,
  isObject,
  reportObjects,
  updateCommands,
  updateJson,
  updateObjects,
} from '#patch-api';
import { convertConfiguredStructure } from './configured-structures.ts';
import { convertNoiseSettings, convertStoneDepth } from './noise-settings.ts';
import {
  convertExplorationMaps,
  convertItemModifier,
  convertLocateCommand,
  convertLocationCheck,
  convertLocationPredicate,
} from './structure-ids.ts';
import { convertStructurePlacements } from './structure-sets.ts';
import { prefixBlockTags, prefixTag } from './tag-references.ts';

const PREDICATE_REGISTRIES = ['loot_tables', 'predicates', 'item_modifiers', 'advancements'];

export default definePatch({
  summary:
    'Replaces structure types with configured structures, moves structure placement to structure sets, and makes cave generation explicit in noise settings.',
  packFormat: { from: 8, to: 9 },
  compatibility: 'verified',
  sources: [
    {
      title: 'Minecraft: Java Edition 1.18.2 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/39m7WEAgS3iYVmXlgKUxry.json',
    },
    {
      title: 'Technical changes in the snapshots of 1.18.2 (misode)',
      url: 'https://github.com/misode/technical-changes',
    },
  ],
  limitations: [
    'Dimensions with inline noise settings are reported, not migrated.',
    'Structure sets apply to all dimensions. Placements in custom noise settings that differ from vanilla are reported, not migrated.',
    'The noise router reproduces the vanilla terrain of the enabled flags. The generated terrain was not compared block by block.',
    'Maps of `exploration_map` are also named when no structure was found. Random conditions of the function are evaluated separately for the name.',
  ],
  operations: [
    updateCommands({
      title: 'Replace structure types in `/locate` with configured structures or tags',
      commands: 'locate',
      update: convertLocateCommand,
    }),
    updateObjects({
      title: 'Split location checks for structure types with several configured structures',
      in: PREDICATE_REGISTRIES,
      where: { condition: 'minecraft:location_check' },
      update: convertLocationCheck,
    }),
    updateObjects({
      title: 'Replace structure types in location predicates with configured structures',
      in: PREDICATE_REGISTRIES,
      update: (location, { report }) => convertLocationPredicate(location, report),
    }),
    updateJson({
      title: 'Convert the `destination` of `exploration_map` and set the map name explicitly',
      in: 'loot_tables',
      update: (json, { report }) => convertExplorationMaps(json, report),
    }),
    updateJson({
      title: 'Convert `exploration_map` in item modifiers',
      in: 'item_modifiers',
      update: (json, { report }) => convertItemModifier(json, report),
    }),

    updateObjects({
      title: 'Prefix block tags in configured features and processors with `#`',
      in: [
        'worldgen/configured_feature',
        'worldgen/placed_feature',
        'worldgen/processor_list',
        'worldgen/template_pool',
        'worldgen/biome',
      ],
      update: prefixBlockTags,
    }),
    updateObjects({
      title: 'Prefix the `infiniburn` tag of dimension types with `#`',
      in: ['dimension_type', 'dimension'],
      update: (object) => prefixTag(object, 'infiniburn'),
    }),
    customOperation(
      'Move structure placement from noise settings to structure sets',
      convertStructurePlacements,
    ),
    updateObjects({
      title: 'Replace `add_surface_secondary_depth` in surface rules with a range',
      in: ['worldgen/noise_settings', 'dimension'],
      where: { type: 'minecraft:stone_depth' },
      update: convertStoneDepth,
    }),
    updateJson({
      title: 'Replace the cave flags of noise settings with a `noise_router`',
      in: 'worldgen/noise_settings',
      update: (settings) => {
        if (isObject(settings)) convertNoiseSettings(settings);
      },
    }),
    updateJson({
      title: 'Add `biomes`, `adapt_noise` and `spawn_overrides` to configured structures',
      in: 'worldgen/configured_structure_feature',
      update: (structure, { file, report }) => {
        if (isObject(structure)) convertConfiguredStructure(structure, file.id, report);
      },
    }),
    reportObjects({
      in: 'dimension',
      where: ({ settings }) => isObject(settings) && isObject(settings.noise),
      message:
        'Inline noise settings are not migrated. Move `settings` to a file in `worldgen/noise_settings`, use its identifier instead, and migrate the datapack again.',
    }),
  ],
});
