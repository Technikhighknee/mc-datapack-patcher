import {
  customOperation,
  definePatch,
  isObject,
  mapEmbeddedData,
  moveResources,
  renameDirectories,
  reportObjects,
  updateCommands,
  updateJson,
  updateObjects,
} from '#patch-api';
import { replaceBiomeCategories } from './biomes.ts';
import { convertLocate, convertPlaceFeature, convertVibrationParticle } from './commands.ts';
import { convertDimensionType, extractDimensionTypes, removeSeeds } from './dimensions.ts';
import { convertEffectPath, convertEncodedData, convertEntityData } from './entity-data.ts';
import {
  addDiskPlacements,
  convertCarver,
  convertDisk,
  convertGlowLichen,
  convertLeaveVine,
} from './features.ts';
import { convertNoiseSettings } from './noise-settings.ts';
import {
  convertEntityPredicate,
  convertLocationPredicate,
  convertTriggerLocation,
} from './predicates.ts';
import { convertStructure, convertStructureSets } from './structures.ts';
import {
  convertGameEventTag,
  convertTagArgument,
  convertTagProperties,
  convertTagReferences,
  convertWorldgenTags,
  MOVED_BLOCK_TAGS,
  MOVED_ITEM_TAGS,
  reportRemovedPointsOfInterest,
} from './tags.ts';

const PREDICATE_REGISTRIES = ['advancements', 'loot_tables', 'predicates', 'item_modifiers'];
const FEATURE_REGISTRIES = [
  'worldgen/configured_feature',
  'worldgen/placed_feature',
  'worldgen/biome',
];

export default definePatch({
  summary:
    'Moves `/locate` and `/placefeature` to their new syntax and converts predicates, cat and painting data, structures, noise settings and other world generation files.',
  packFormat: { from: 9, to: 10 },
  compatibility: 'partial',
  sources: [
    {
      title: 'Minecraft: Java Edition 1.19 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/5vQ489dqQwvW27RqQ4IDiQ.json',
    },
    {
      title: 'Technical changes in the snapshots of 1.19 (misode)',
      url: 'https://github.com/misode/technical-changes',
    },
  ],
  limitations: [
    'Dimensions with inline noise settings are reported, not migrated.',
    'Structure files (`.nbt`) are not converted. The game updates cats, paintings and effects in them when it loads them.',
    'In NBT paths, for example in `/data get`, only the identifiers of status effects are converted. `CatType` and `Motive` are reported.',
    'Noise settings get their own copies of the density functions they use. The generated terrain was not compared block by block.',
    'Changed categories of overridden vanilla biomes are not converted to tags.',
  ],
  operations: [
    updateCommands({
      title: 'Convert `/locate` and `/locatebiome` to `/locate structure` and `/locate biome`',
      commands: ['locate', 'locatebiome'],
      update: convertLocate,
    }),
    updateCommands({
      title: 'Convert `/placefeature` to `/place feature`',
      commands: 'placefeature',
      update: convertPlaceFeature,
    }),
    updateCommands({
      title: 'Remove the origin of the particle `vibration`',
      commands: 'particle',
      update: (command, { report }) => convertVibrationParticle(command, report),
    }),

    updateCommands({
      title: 'Convert the data of cats, paintings and status effects in commands',
      update: (command, { report }) => {
        const end = command.freeTextStart;
        command.args = command.args.map((argument, index) =>
          index < end
            ? mapEmbeddedData(argument, (value) => convertEntityData(value, report))
            : argument,
        );
      },
    }),
    updateCommands({
      title: 'Convert status effects in NBT paths and report renamed cat and painting data',
      commands: ['data', 'execute'],
      update: (command, { report }) => {
        command.args = command.args.map(convertEffectPath);
        if (command.args.some((argument) => /(?:^|[.\]])(?:CatType|Motive)\b/.test(argument))) {
          report.unsupported(
            'This NBT path uses `CatType` or `Motive`, which were renamed to `variant`. Cat variants are names such as "minecraft:tabby" now.',
          );
        }
      },
    }),
    updateObjects({
      title: 'Convert the data of cats, paintings and status effects in JSON files',
      in: PREDICATE_REGISTRIES,
      update: (object, { report }) => convertEncodedData(object, report),
    }),

    updateObjects({
      title: 'Move the `location` of player triggers to the player predicate',
      in: 'advancements',
      update: (criterion, { report }) => convertTriggerLocation(criterion, report),
    }),
    updateObjects({
      title: 'Convert `player`, `fishing_hook`, `lightning_bolt` and `catType` to `type_specific`',
      in: PREDICATE_REGISTRIES,
      update: (predicate, { report }) => convertEntityPredicate(predicate, report),
    }),
    updateObjects({
      title: 'Rename `feature` to `structure` in location predicates',
      in: PREDICATE_REGISTRIES,
      update: convertLocationPredicate,
    }),

    moveResources('tags/blocks', MOVED_BLOCK_TAGS),
    moveResources('tags/items', MOVED_ITEM_TAGS),
    updateJson({
      title: 'Rename block tags in block tags',
      in: 'tags/blocks',
      update: (tag) => convertTagReferences(tag, false),
    }),
    updateJson({
      title: 'Rename item tags in item tags',
      in: 'tags/items',
      update: (tag) => convertTagReferences(tag, true),
    }),
    updateJson({
      title: 'Rename block and item tags in recipes, loot tables and predicates',
      in: [...PREDICATE_REGISTRIES, 'recipes'],
      update: (json) => convertTagProperties(json),
    }),
    updateCommands({
      title: 'Rename block and item tags in commands',
      commands: ['clear', 'clone', 'execute', 'fill'],
      update: (command) => {
        const isItemTag = command.name.endsWith('clear');
        command.args = command.args.map((argument) => convertTagArgument(argument, isItemTag));
      },
    }),
    updateJson({
      title: 'Rename block tags in world generation files',
      in: 'worldgen',
      update: convertWorldgenTags,
    }),
    updateJson({
      title: 'Rename game events in tags',
      in: 'tags/game_events',
      update: (tag, { report }) => convertGameEventTag(tag, report),
    }),
    customOperation('Report removed points of interest', reportRemovedPointsOfInterest),

    customOperation('Move the probability of structures to structure sets', convertStructureSets),
    updateJson({
      title: 'Convert configured structures to structures',
      in: 'worldgen/configured_structure_feature',
      update: (structure) => (isObject(structure) ? convertStructure(structure) : undefined),
    }),
    renameDirectories({
      'worldgen/configured_structure_feature': 'worldgen/structure',
      'tags/worldgen/configured_structure_feature': 'tags/worldgen/structure',
      'tags/motive': 'tags/painting_variant',
    }),

    customOperation(
      'Move slides, sampling and terrain shapers from noise settings to density functions',
      convertNoiseSettings,
    ),
    customOperation('Move inline dimension types to separate files', extractDimensionTypes),
    updateJson({
      title: 'Add the light levels at which monsters spawn to dimension types',
      in: 'dimension_type',
      update: (dimensionType) => {
        if (isObject(dimensionType)) convertDimensionType(dimensionType);
      },
    }),
    updateJson({
      title: 'Remove the `seed` of dimensions',
      in: 'dimension',
      update: (dimension, { report }) => removeSeeds(dimension, report),
    }),
    customOperation('Replace the `category` of biomes with tags', replaceBiomeCategories),

    customOperation(
      'Limit the placement of disks to water and ice patches to snow',
      addDiskPlacements,
    ),
    updateObjects({
      title: 'Convert the blocks of `disk` features',
      in: FEATURE_REGISTRIES,
      where: { type: 'minecraft:disk' },
      update: convertDisk,
    }),
    updateObjects({
      title: 'Convert `ice_patch` features to `disk`',
      in: FEATURE_REGISTRIES,
      where: { type: 'minecraft:ice_patch' },
      update: convertDisk,
    }),
    updateObjects({
      title: 'Convert `glow_lichen` features to `multiface_growth`',
      in: FEATURE_REGISTRIES,
      where: { type: 'minecraft:glow_lichen' },
      update: convertGlowLichen,
    }),
    updateObjects({
      title: 'Add the `probability` of vines on leaves',
      in: FEATURE_REGISTRIES,
      where: { type: 'minecraft:leave_vine' },
      update: convertLeaveVine,
    }),
    updateJson({
      title: 'Add the `replaceable` blocks of carvers',
      in: 'worldgen/configured_carver',
      update: (carver) => {
        if (isObject(carver)) convertCarver(carver);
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
